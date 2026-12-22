import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import {Contact} from './contact'
import {SelfShadow} from './self-shadow'
import {cast} from './data'
import {Stage} from './stage'
import {Lens} from './lens'
import {Signature} from './signature'
import {Faceoff,saluteFrames,split} from './faceoff'
import {Effects} from './effects'
import {Performer} from './performer'
import {type Action, type Combat, type CombatEvent, type FighterState, HZ,INTRO_FRAMES,KO_FRAMES,LIMIT,activeMove} from './combat'
import {display,oppositePose,type Pose} from './pose'
import {motion,entrance,untilLanding,Footwork} from './motions'
import {ClipRig} from './clip-player'
import {loadClips,loadKata} from './clips'
import {gestes} from './persos'
import {clamp,mix} from './mesh'
import {preferences as pref} from './preferences'
import {viewport as v,fx} from './viewport'

const clipsOff=typeof location!=='undefined'&&new URLSearchParams(location.search).has('ik')
const damp=(a:number,b:number,k:number,dt:number)=>mix(a,b,1-Math.exp(-k*dt))
function smooth(x:number){x=clamp(x);return x*x*(3-2*x)}
// Raccord « dead blending » (D. Holden, d'après l'inertialisation de
// Gears of War) : la pose quittée continue sur sa lancée, freinée par un
// amortissement, pendant que la nouvelle action prend le relais. La vitesse
// des membres reste continue au changement d'action, sans arrêt sec.
type Velocity=Record<string,number[]|number>
const POSE_KEYS=['hip','body','head','far','near','fl','nl','fp','np','ft','nt','fr','nr','fk','nk','waist','tilt','grip'] as const
function poseVelocity(a:Pose,b:Pose,dt:number,cap=7):Velocity{
  const v:Velocity={}
  for(const k of POSE_KEYS){
    const x=a[k],y=b[k]
    if(typeof x==='number')v[k]=clamp((x-(y as number))/dt,-cap,cap)
    else v[k]=x.map((n,i)=>clamp((n-(y as number[])[i])/dt,-cap,cap))
  }
  return v
}
function coast(p:Pose,v:Velocity,t:number,halflife:number):Pose{
  const lambda=Math.LN2/halflife,d=(1-Math.exp(-lambda*t))/lambda
  const out={...p} as Pose
  for(const k of POSE_KEYS){
    const x=p[k],dv=v[k]
    if(dv===undefined)continue
    if(typeof x==='number')(out as any)[k]=x+(dv as number)*d
    else (out as any)[k]=x.map((n,i)=>n+(dv as number[])[i]*d)
  }
  return out
}
const easeOut=(x:number)=>{x=clamp(x);return 1-(1-x)**3}
const dist=(height:number)=>height/(2*Math.tan(Math.PI/12))
type Waiting={team:Performer[],contact:Contact,shadow:SelfShadow,ready?:Promise<void>}
// Une tâche par image pour laisser passer les gestes sur le sélecteur. Les
// callbacks sont annulés logiquement si la scène change de propriétaire.
export function betweenFrames(work:()=>void,delay=125){
  requestAnimationFrame(()=>{
    if(window.requestIdleCallback)window.requestIdleCallback(work,{timeout:delay})
    else window.setTimeout(work,12)
  })
}
function releaseWaiting(w?:Waiting){
  if(!w)return
  // Un retour immédiat au roster peut interrompre la compilation parallèle
  // des deux shaders d'ombre. Laisser finir leur lien avant la suppression.
  const release=()=>{w.shadow.dispose();w.contact.dispose()}
  if(w.ready)w.ready.then(release,release)
  else release()
  w.team.forEach(actor=>actor.dispose())
}
export class Location {
  protected scene:T.Scene
  protected camera=new T.PerspectiveCamera(30,1,.08,128)
  readonly stage:Stage
  protected elapsed=0
  private readonly eco=pref.quality===0
  private active=true
  private waiting?:Waiting
  protected opening?:Faceoff
  protected vfx?:Effects
  private loaded=false
  private onAir=false
  private orbit=0
  private fade=0
  constructor(protected renderer:T.WebGLRenderer,public readonly index:number,preview?:Location){
    // Au passage en combat, la scène et ses textures déjà en mémoire GPU
    // changent de propriétaire. La caméra repart sur celle du réalisateur.
    if(preview?.active&&preview.index===index&&preview.renderer===renderer&&preview.eco===this.eco){
      this.scene=preview.scene
      this.stage=preview.stage
      this.elapsed=preview.elapsed
      this.waiting=preview.waiting
      this.opening=preview.opening
      this.vfx=preview.vfx
      preview.opening=preview.vfx=preview.waiting=undefined
      preview.active=false
    }else{
      preview?.dispose()
      this.scene=new T.Scene()
      this.stage=new Stage(this.scene,index)
    }
  }
  private canPrepare(){
    return this.active&&!document.hidden&&!this.renderer.getContext().isContextLost()
  }
  /** Préparer les programmes du décor pendant le choix du combattant.
   * compile amorce les liens WebGL sans interroger leur résultat (le coût
   * de l'attente reviendrait sinon dans le même rappel). Les atlas du
   * décor sont transférés un à un et restent ceux de la partie. */
  preload(duel:boolean){
    if(this.loaded||!this.canPrepare())return
    this.loaded=true
    if(duel&&!pref.reduced){
      this.opening??=new Faceoff(fx)
      this.opening.prepare(this.renderer)
    }
    this.vfx??=new Effects(this.scene,fx)
    this.renderer.compile(this.scene,this.camera)
    if(this.onAir)return
    const images:T.Texture[]=[]
    this.scene.traverse(obj=>{
      if(obj instanceof T.Mesh&&obj.material.map)images.push(obj.material.map)
    })
    images.sort((a,b)=>a.width*a.height-b.width*b.height)
    const upload=()=>{
      if(this.onAir||!images.length||!this.canPrepare())return
      this.renderer.initTexture(images.pop()!)
      if(images.length)betweenFrames(upload)
    }
    betweenFrames(upload)
  }
  // Sur une arène que l'on prend le temps de regarder, préparer les appuis
  // un personnage à la fois, sans dessiner une image de combat.
  prepare(ids:number[],skins:number[],duel=true,previous?:Location){
    if(previous?.active&&previous!==this&&previous.renderer===this.renderer&&previous.eco===this.eco){
      const prepared=previous.waiting
      if(prepared?.team.every((f,i)=>f.index===ids[i]&&f.skin===skins[i])){
        previous.waiting=undefined
        this.waiting=prepared
        prepared.contact.relocate(this.scene,this.index)
      }
      if(duel&&!pref.reduced&&!this.opening&&previous.opening){
        this.opening=previous.opening
        previous.opening=undefined
      }
      // Three réutilise les programmes tant qu'un matériau les référence.
      // Enregistrer ceux du prochain décor avant de libérer le précédent.
      // Les nouvelles textures ne partent qu'au rendu ou au prochain rappel.
      this.preload(duel)
    }
    let cursor=0
    const next=()=>{
      if(!this.canPrepare())return
      const w:Waiting=this.waiting??={team:[],contact:new Contact(this.scene,this.index),shadow:new SelfShadow()}
      const i=cursor++
      const actor=w.team[i]??=new Performer(ids[i],skins[i])
      actor.quality(pref.quality===0)
      w.contact.update(w.team,0,this.camera)
      w.contact.update([],0,this.camera) // Masquer les ombres tant que l'arène est vide.
      this.renderer.compile(actor.root,this.camera,this.scene)
      if(i===0)w.shadow.prepare(this.renderer,actor)
      const u=actor.mat.uniforms
      const transfer=(tex:T.Texture<HTMLImageElement>)=>{
        if(this.canPrepare()&&tex?.image?.width)this.renderer.initTexture(tex)
      }
      betweenFrames(()=>{
        transfer(u.atlas.value)
        betweenFrames(()=>transfer(u.ma.value))
      })
      if(i===0)betweenFrames(next)
      else w.ready??=this.renderer.compileAsync(this.scene,this.camera).then(()=>{})
    }
    betweenFrames(()=>{if(this.active){this.preload(duel);betweenFrames(next)}})
  }
  protected takeTeam(combat:Combat,skins:number[]){
    const w=this.waiting
    this.waiting=undefined
    if(w&&w.team.every((f,i)=>f.index===combat.fighters[i].id&&f.skin===skins[i]))return w
    releaseWaiting(w)
  }
  pan(amount:number){this.orbit=clamp(this.orbit+amount,-.54,.54)}
  preview(dt:number){
    if(!this.active)return
    this.onAir=true
    this.elapsed+=dt
    this.fade+=dt
    const t=pref.reduced?0:this.elapsed
    let a=this.orbit+.174*Math.cos(t*.32+this.index*2.08)
    const z=8.24+Math.sin(t*.51)*.43+(pref.reduced?0:Math.pow(1-clamp(this.fade*1.52),3)*1.71)
    const x=.86*Math.sin(t*.2)
    this.camera.position.set(x+Math.sin(a)*z,1.96+.47*Math.cos(t*.417),Math.cos(a)*z)
    this.camera.lookAt(x,1.53,0)
    this.draw()
  }
  protected draw(){
    const camera=this.camera
    if(camera.aspect!==v.ratio){camera.aspect=v.ratio;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    this.stage.update(this.elapsed,camera)
    this.renderer.render(this.scene,camera)
  }
  collectGPU(batch:GpuRelease){
    this.waiting?.shadow.collectGPU(batch)
    batch.collect(this.scene)
    this.opening?.collectGPU(batch)
    for(const f of this.waiting?.team??[])batch.collect(f.root)
  }
  dispose(){
    if(!this.active)return
    this.active=false
    releaseWaiting(this.waiting)
    this.opening?.dispose()
    this.vfx?.dispose()
    this.opening=this.vfx=this.waiting=undefined
    this.stage.dispose()
  }
}
// Une correction de position peut s'étaler sur quelques images, mais la
// première image active, les réactions et un contact sous armure ont priorité.
function freeShift(f:FighterState){
  if(f.armored||f.age===0&&['hit','ko','stun','launch','block','parry','win'].includes(f.action))return 0
  const attack=activeMove(f)
  if(attack)for(const h of attack.hits)if(h.from>=f.age)return clamp((h.from-f.age)/2)
  return 1
}

// Dans un coin, les deux adversaires peuvent se retrouver à la verticale.
// Préparer l'écart avant la séparation pour une frappe en descente ou une
// poursuite dans les airs. La chute discrète suit Combat.motion.
function cornerStep(f:FighterState,foe:FighterState){
  if(foe.x*f.facing<LIMIT-.01||foe.armored)return 0
  const gap=.43*(cast[f.id].body+cast[foe.id].body)
  const shift=Math.max(0,gap-(foe.x-f.x)*f.facing)*f.facing
  if(!shift)return 0
  const drop=(n:number)=>.5*24.9*n*(n+1)/HZ**2
  if(f.y>1.08&&f.vy<0&&foe.onGround&&foe.age>0&&
      (f.action==='airKick'||f.action==='airPunch')){
    for(let n=1;n<5;n++)if(f.y+f.vy*n/HZ-drop(n)<=1.08)return shift*Math.min((f.age+1)/4,1-n/5)
  }
  if(foe.action!=='launch'||foe.age===0||foe.y-f.y<=1.08)return 0
  const next=activeMove(f)?.hits.find(h=>h.to>=f.age)
  if(!next||next.shot)return 0
  const n=next.from-f.age
  if(n<=0||n>=5)return 0
  if(foe.y-f.y+(foe.vy-f.vy)*n/HZ-(f.onGround?drop(n):0)>1.08)return 0
  return shift*(1-n/5)
}

type Pivot={from:Pose,start:number,frames:number}
export class Animator {
  prev?:Pose
  from?:Pose
  last:Action='idle'
  start=0
  flash=0
  face=0
  wind=0
  lastAge=0
  private impact?:{state:Action,pose:Pose,hold:number,recover:number}
  private time=0
  private victoryStart=0
  private unfold=0
  private feet=new Footwork()
  private pivot?:Pivot
  private reverseSpin=false
  private spring?:{offset:number,start:number,frames:number}
  private anchor=0
  private velocity?:Velocity
  private clips?:ClipRig
  private clipsAsked=false
  private launch?:Velocity
  // Inertie du haut du corps : le buste puis la tête traînent derrière les
  // accélérations du bassin et les rattrapent avec un léger dépassement.
  private sway={x:NaN,vx:0,ax:0,lean:0,vl:0,nod:0,vn:0}
  constructor(readonly hero:Performer,readonly side:number,stage:number){
    const u=hero.mat.uniforms
    u.tint.value.set(['#ffa658','#79e3ff','#76ffbc','#ffe2aa'][stage])
    u.amb.value=[.43,.57,.53,.44][stage]
  }
  reset(){
    this.last='idle';this.from=this.prev=undefined;this.face=this.flash=this.wind=0
    this.impact=undefined;this.time=this.lastAge=this.victoryStart=this.unfold=0
    this.pivot=this.spring=this.velocity=this.launch=undefined;this.anchor=0;this.sway={x:NaN,vx:0,ax:0,lean:0,vl:0,nod:0,vn:0};this.reverseSpin=false
    this.feet=new Footwork()
  }
  private turn(f:FighterState,goal:Pose,pivot:Pivot,t:number){
    const elapsed=(t-pivot.start)*HZ
    const hit=activeMove(f)?.hits[0].from
    const length=hit===undefined?pivot.frames:Math.min(pivot.frames,elapsed+hit-f.age)
    if(elapsed+.0001>=length){
      this.pivot=this.from=undefined
      return goal
    }
    const u=elapsed/length,k=Math.sin(Math.PI*u),a=pivot.from
    const p=this.hero.transition(a,goal,smooth(u))
    // Deux pôles presque opposés feraient passer le genou par sa
    // singularité pendant un changement en plein saut. Décrire un arc.
    if(!f.onGround&&a.nk[0]*goal.nk[0]+a.nk[2]*goal.nk[2]<-.72)p.nk[2]+=.385*k
    if(f.onGround&&Math.max(a.nl[1],a.fl[1],goal.nl[1],goal.fl[1])<.24){
      // Le pied le plus bas soutient le premier demi-pas, puis cède le
      // poids à l'autre. Le talon et les orteils tournent pendant la levée.
      for(const near of [false,true]){
        const foot=near?'nl':'fl',rot=near?'nt':'ft'
        const support=near===(a.nl[1]<=a.fl[1])
        const w=clamp(2*u-(support?1:0)),weight=smooth(w)
        for(let j=0;j<3;j++){
          p[foot][j]=mix(a[foot][j],goal[foot][j],weight)
          p[rot][j]=mix(a[rot][j],goal[rot][j],weight)
        }
        p[foot][1]+=.092*Math.sin(Math.PI*w)
      }
    }
    // Un contre dans le dos fait passer les gants de part et d'autre du
    // masque, notamment en sortie d'uppercut.
    if(f.action==='hit'||f.action==='launch'||f.action==='ko'){
      // Tant qu'un pied porte le poids du corps, les bras suivent le
      // thorax. Travailler dans son repère et écarter les coudes au milieu
      // du pivot évite de traverser le plastron quand les épaules tournent.
      if(!a.turn&&Math.min(a.fl[1],a.nl[1])<.2){
        const angle=new T.Euler(0,0,0,'ZXY')
        const rotation=(v:Pose['body'])=>new T.Quaternion().setFromEuler(angle.set(...v))
        const before=rotation(a.body).invert(),after=rotation(goal.body).invert()
        const current=rotation(p.body),start=new T.Vector3(),end=new T.Vector3()
        for(const key of ['near','far','np','fp'] as const){
          end.fromArray(goal[key]).applyQuaternion(after)
          start.fromArray(a[key]).applyQuaternion(before).lerp(end,smooth(u))
          if(key==='np')start.x-=.63*k
          if(key==='fp')start.x+=.63*k
          start.applyQuaternion(current).toArray(p[key])
        }
        return p
      }
      // En vol, laisser les bras déjà lancés continuer leur arc initial.
      p.far[0]-=(.427-.131*smooth((p.far[0]-.29)/.48))*k
      const raised=smooth((p.near[1]-.43)/.153)
      p.near[2]+=(.216+.202*raised)*k
      p.near[0]+=(.096+.05*raised)*k
    }
    return p
  }
  private place(f:FighterState,foe:FighterState|undefined,t:number,step:number){
    // Seule la correction qui dépasse la vitesse normale est amortie.
    // Pendant le gel de l'impact, l'horloge de pose t reste inchangée.
    const offset=this.hero.root.position.x+f.vx*step-f.x
    if(this.face&&step>0&&Math.abs(f.x-this.anchor)>.175&&Math.abs(offset)>.175&&Math.abs(offset)<1.36){
      this.spring={offset,start:t-step,frames:clamp(Math.abs(offset)*3.54,2,4)}
    }
    this.anchor=f.x
    const spring=this.spring
    if(!spring)return foe?f.x-cornerStep(f,foe):f.x
    const k=Math.min(1-(t-spring.start)*HZ/spring.frames,freeShift(f),foe?freeShift(foe):1)
    if(k>.001)return f.x+spring.offset*k
    this.spring=undefined
    return f.x
  }
  // La saisie arrive au bassin. Les deux avant-bras se referment sur les
  // mains adverses avant que le buste ne se déploie dans les airs.
  private caught(f:FighterState){
    const from=this.prev,state=f.action
    if(!from||state!=='launch'&&state!=='ko')return
    const base=motion(f,this.time+1/HZ+this.side*.56)
    const brace:Pose={...base,grip:.324,
      hip:[-.043,.867,.01],body:[.183,1.19,.208],head:[.21,1.039,.289],
      near:[.278,.206,.415],far:[.438,.279,-.347],
      np:[-.849,-.264,.708],fp:[.17,-.611,-.892],
      fl:[.53,.174,-.207],ft:[-.014,1.295,.113]}
    const pose=this.hero.transition(from,brace,.365)
    this.impact={state,pose,hold:0,recover:7}
  }
  /** Une parade, un échange ou le K.-O. remplace le geste dans le même
   * pas que le contact. Conserver sa clé active rend le choc visible, même
   * quand le rendu saute une image. L'âge de la réaction pilote le raccord. */
  contact(e:CombatEvent,f:FighterState,foe:FighterState,other:Animator|Action){
    if(e.type!=='hit'&&e.type!=='parry')return
    // Dans le studio d'étude d'un geste isolé, seul le nom du geste
    // adverse est disponible. En duel on peut aussi animer sa réception.
    if(e.type==='hit'&&(e.action==='throw'||e.action==='skill'&&e.variant==='low'&&f.id===3)&&typeof other!=='string')other.caught(foe)
    const previous=typeof other==='string'?other:other.last
    const state=f.action
    if(state!=='win'&&state!=='ko'&&state!=='stun'&&state!=='hit'&&state!=='launch')return
    const data=activeMove({id:f.id,action:e.action,variant:e.variant})
    if(!data||data.hits[0].shot)return
    const age=this.last===e.action?this.lastAge+1:0
    const h=data.hits.find(part=>part.to>=age)??data.hits[data.hits.length-1]
    const air=e.action==='airPunch'||e.action==='airKick'||e.variant==='air'&&!f.onGround
    const attack={...f,action:e.action,variant:e.variant,duration:data.duration,age:clamp(age,h.from,h.to),onGround:!air}
    const target={...foe,action:previous}
    const pose=motion(attack,this.time+1/HZ+this.side*.56,target)
    // Une double touche peut aussi mettre l'attaquant K.-O. avant le
    // prochain rendu. Les deux pas de maintien couvrent un affichage à 20 Hz.
    let hold=state==='win'?clamp(h.stop,4,8):state==='ko'?2:0
    let recover=state==='win'?10:state==='stun'||state==='launch'?5:4
    // Dans un échange, le bras qui touche reste en place au premier pas.
    // Une charge très basse doit ensuite déplier tout le dos avant la chute.
    if(state==='launch'||state==='ko'||state==='hit')recover=Math.max(recover,clamp(2-6*pose.body[2],4,8))
    if(air&&state==='win'){
      // Garder le pied de frappe devant le corps jusqu'à la réception.
      // Même à 20 Hz, il doit rester lisible si le dernier coup est parti
      // trois pas avant le sol. Le talon arrière amortit alors la chute.
      const land=untilLanding(f)
      hold=Math.min(hold,Math.max(0,land-4))
      recover=clamp(land-hold,e.action==='airKick'?4:3,recover)
    }
    this.impact={state,pose,hold,recover}
  }
  update(f:FighterState,t:number,dt:number,intro:number,foe?:FighterState,arrival?:number,round=1){
    const hero=this.hero,d=hero.d
    const step=clamp(t-this.time,0,4/HZ)
    this.time=t
    const changed=this.last!==f.action||f.age<this.lastAge
    if(changed)this.victoryStart=0
    // Même si le dernier coup est un projectile, une victoire en plein
    // saut doit finir sa descente avant de se tourner vers les gradins.
    let visual=f,landing=false
    if(f.action==='win'){
      if(!f.onGround){
        this.victoryStart=-1
        visual={...f,action:'fall'}
      }else if(this.victoryStart){
        if(this.victoryStart<0){
          this.victoryStart=f.age
          this.impact=undefined
          landing=true
        }
        visual={...f,age:f.age-this.victoryStart}
      }
    }
    // Au relevé, laisser d'abord les deux mains pousser contre le sol.
    const facing=f.action==='rise'&&f.age<6&&this.face?this.face:f.facing
    const previous=this.face===facing?this.prev:undefined
    this.feet.begin(f,this.last,previous,changed,this.lastAge)
    let pose=motion(visual,t+this.side*.56,foe,this.feet)
    if(changed||landing){
      this.from=this.prev
      this.launch=this.velocity
      this.last=f.action
      this.start=t
    }
    // Echo garde le sens de sa pirouette même s'il survole son rival.
    if(!pose.turn||changed)this.reverseSpin=false
    else if(!previous&&this.prev?.turn)this.reverseSpin=!this.reverseSpin
    if(this.reverseSpin&&pose.turn)pose.turn=-pose.turn
    if(changed&&this.pivot&&(t-this.pivot.start)*HZ>=this.pivot.frames-1.0001)this.pivot=undefined
    if(!previous&&this.prev){
      this.from=undefined
      const frames=f.action==='hit'||f.action==='launch'||f.action==='ko'?5:6
      this.pivot={from:oppositePose(this.prev),start:t-1/HZ,frames}
    }
    this.lastAge=f.age
    const fast=['hit','down','parry','block','launch','jab','airPunch','cross','hook','ko'].includes(f.action)
    // Au ralenti ou à 30 Hz, le premier rendu d'une réaction montre le
    // même contact qu'à 60 Hz. Le recul continue quand le gel se termine.
    const recoil=f.action==='hit'||f.action==='launch'||f.action==='ko'||f.action==='stun'||f.action==='parry'||f.action==='block'
    // Raccords plus longs qu'avant (3 à 5 images), mais la pose quittée
    // garde son élan : une attaque part tout de suite, une marche s'arrête
    // en douceur au lieu de sauter vers la garde.
    const fastTime=recoil?.07:fast?.1:.17
    const elapsed=t-this.start+(recoil?1/HZ:Math.max(dt,.008))
    let tr=(fast||recoil?easeOut:smooth)(elapsed/fastTime)
    // Une interruption à pleine extension (poing d’Oni au sol, charge de
    // Smog) peut retourner le torse de plus de 90°. Mesurer l’arc une fois
    // à la touche. Après le gel, répartir sa course restante sur quatre pas
    // sans changer l’image de contact ni le temps de jeu.
    if(changed){
      this.unfold=this.from&&(f.action==='hit'||f.action==='launch'||f.action==='ko')
        ?smooth((Math.abs(this.from.body[2]-pose.body[2])-.55)/.54):0
    }
    if(this.unfold&&f.age>0&&f.age<4){
      const first=smooth(1/(HZ*fastTime))
      tr=mix(tr,mix(first,1,f.age/4),this.unfold)
    }
    const contact=this.impact
    if(contact&&contact.state===f.action&&f.age<contact.hold+contact.recover){
      this.pivot=undefined
      const u=smooth((f.age-contact.hold)/contact.recover)
      pose=hero.transition(contact.pose,pose,u)
      // Lors d'une double touche, le bras qui remonte après une frappe
      // au sol doit passer devant la visière pendant la chute.
      if(contact.state==='launch'&&u>0)pose.near[2]+=.31*Math.sin(Math.PI*u)
    }else{
      this.impact=undefined
      if(this.pivot)pose=this.turn(f,pose,this.pivot,t)
      else if(this.from&&tr<1){
        const source=this.launch?coast(this.from,this.launch,elapsed,recoil?.03:.06):this.from
        pose=hero.transition(source,pose,tr)
        // À la sortie d'un uppercut, libérer le profil du masque pendant
        // le croisement des mains, sans changer l'instant du premier coup.
        if(f.action==='super'&&f.id===1)pose.near[1]-=.135*Math.sin(Math.PI*tr)
        if(f.action==='super'&&f.id===0)pose.far[1]-=.157*Math.sin(Math.PI*tr)*smooth((pose.far[2]+.051)/.24)
      }
    }
    if(arrival!==undefined)pose=entrance(hero.index,arrival,round,t+this.side*.56)
    else if(intro>0)pose=hero.transition(pose,display(t+this.side,hero.index),intro)
    else if(previous&&!this.pivot)this.feet.align(f,pose,previous)
    if(step>0&&!pref.reduced){
      const w=this.sway
      if(!Number.isFinite(w.x)||Math.abs(f.x-w.x)>1)w.x=f.x
      const speed=(f.x-w.x)/step*facing
      const accel=clamp((speed-w.vx)/step,-60,60)
      w.x=f.x;w.vx=speed
      const free=f.onGround&&!['hit','launch','ko','down','rise','stun','win'].includes(f.action)
      const target=free?clamp(accel*.0042,-.2,.2):0
      // Ressort amorti (≈ 6 Hz, dépassement modéré) pour le buste, la
      // tête suit le buste avec un second ressort plus lent.
      const k=1420,c=38,kn=900,cn=36
      for(let n=Math.ceil(step*240),h=step/n;n>0;n--){
        w.vl+=(k*(target-w.lean)-c*w.vl)*h;w.lean+=w.vl*h
        w.vn+=(kn*(w.lean-w.nod)-cn*w.vn)*h;w.nod+=w.vn*h
      }
      w.ax=accel
    }
    if(Math.abs(this.sway.lean)+Math.abs(this.sway.nod)>1e-4){
      const w=this.sway
      pose={...pose,body:[pose.body[0],pose.body[1],pose.body[2]+w.lean],head:[pose.head[0],pose.head[1],pose.head[2]+w.nod*.8]}
    }
    if(this.prev&&previous&&step>0)this.velocity=poseVelocity(pose,this.prev,step)
    else if(!previous)this.velocity=undefined
    this.prev=pose
    const x=this.place(f,foe,t,step)
    this.face=facing
    this.flash=Math.max(0,this.flash-dt*3.4)
    this.wind=damp(this.wind,clamp(f.vx*f.facing/6,-1.15,1.1),17,dt)
    hero.root.scale.set(facing*d.scale,d.scale,d.scale)
    hero.root.position.set(x,f.y,this.side===0?.105:-.105)
    hero.root.rotation.y=0
    hero.mat.uniforms.flash.value=pref.reduced?0:this.flash
    hero.duelPose(pose,t,this.wind,facing)
    // Modèles générés : les clips capturés pilotent directement le squelette.
    const r=hero.rig
    if(r&&!this.clipsAsked&&!clipsOff){
      this.clipsAsked=true
      ;(hero.peint?gestes(hero.index).then(g=>[[],g] as T.AnimationClip[][]):Promise.all([loadClips(hero.index),hero.index===0?loadKata():Promise.resolve([])])).then(([list,kata])=>{
        this.clips=new ClipRig(r.root,new Map(list.map(c=>[Number(c.userData.meshyAction),c])),kata)
      }).catch(e=>console.error(e))
    }
    if(r&&this.clips&&(arrival===undefined||hero.peint)){
      r.driven=false
      this.clips.update(visual,t)
      if(hero.peint)hero.relever()
    }
    hero.express(t+this.side*.56,pref.reduced,visual,arrival!==undefined?'intro':'fight',arrival,round)
  }
}
export class Director extends Location {
  readonly team:Performer[]
  readonly actors:Animator[]
  readonly effects:Effects
  readonly contact:Contact
  private head=new T.Vector3()
  private currentX=0
  private currentY=1.255
  private height=3.64
  private hit=0
  private lens=new Lens()
  private signature=new Signature()
  private shadow:SelfShadow
  screenCamera(i:number){
    return this.opening&&split(this.combat)&&!this.inspect&&!pref.reduced&&!this.free?this.opening.cameras[i]:this.camera
  }
  private punch=0
  private age=0
  private actionTime=0
  private round=0
  free=false
  inspect=false
  cleanPlate=false
  angle=0
  zoom=1
  lift=0
  freeX=0
  constructor(renderer:T.WebGLRenderer,stage:number,readonly combat:Combat,skins:number[],preview?:Location){
    super(renderer,stage,preview)
    const prepared=this.takeTeam(combat,skins)
    this.team=combat.fighters.map((f,i)=>prepared?.team[i]??new Performer(f.id,skins[i]))
    this.actors=this.team.map((hero,i)=>new Animator(hero,i,stage))
    for(const f of this.team)this.scene.add(f.root)
    this.contact=prepared?.contact??new Contact(this.scene,stage)
    this.shadow=prepared?.shadow??new SelfShadow()
    this.effects=this.vfx??new Effects(this.scene,fx)
    this.vfx=undefined
  }
  reset(){
    this.actors.forEach(a=>a.reset())
    this.lens.reset()
    this.currentX=this.punch=this.hit=this.actionTime=0
    this.currentY=1.255;this.height=3.64
  }
  event(e:CombatEvent){
    const {type,player,action}=e
    if(type==='round')this.reset()
    if(type==='hit'||type==='parry'){
      const i=type==='parry'?1-player:player,duo=this.combat.fighters
      this.actors[i].contact(e,duo[i],duo[1-i],this.actors[1-i])
    }
    if(type==='hit'||type==='break'||type==='block'||type==='parry'){
      const force=type==='block'?.024:type==='parry'?.073:clamp(e.damage*.00045,.022,.097)
      this.punch=force
      this.hit=force*2.37
      if(type==='hit')this.actors[1-player].flash=.412
      if(type==='parry')this.actors[player].flash=.267
    }
    this.lens.on(e,this.combat)
    this.signature.event(e,this.combat,pref.reduced||this.free||this.inspect)
    this.stage.event(e,this.combat)
    if(type==='ko')this.hit=.17
    this.effects.event(e,this.combat,this.team)
  }
  rewind(time:number,elapsed:number,used:number){
    this.reset()
    this.round=this.combat.round
    this.age=this.elapsed=elapsed
    this.actionTime=time
    this.signature.rewind(used)
    this.stage.rewind(elapsed,this.round)
    this.effects.rewind(this.combat)
    this.effects.reduced=pref.reduced
  }
  // Avancer en temps fixe sans rien envoyer au GPU. Une seule image est
  // dessinée si plusieurs pas se succèdent dans le même rafraîchissement.
  advance(time:number,elapsed:number,animated:number,pose:boolean,first=false){
    const c=this.combat,dt=first?0:1/HZ
    this.stage.warmup(elapsed)
    if(this.round!==c.round){this.round=c.round;this.reset()}
    this.actionTime=time-animated
    this.age=this.elapsed=elapsed-dt
    if(pose)this.render(dt,animated,'step')
    else{
      this.age=this.elapsed=elapsed
      this.actionTime=time
      this.effects.warmup(dt,c,this.team,false,false)
      this.punch=this.hit=0
      this.currentX=(c.fighters[0].x+c.fighters[1].x)*.5
      this.height=Math.max(3.75,Math.abs(c.fighters[1].x-c.fighters[0].x)/v.ratio+1.25)
      this.lens.frame(c,dt,this.currentX,this.currentY,this.height,v.ratio,true)
    }
  }
  render(dt:number,animated:number,pass:'live'|'step'|'draw'='live',printing=false){
    const c=this.combat,cam=this.camera
    const [a,b]=c.fighters
    const w=clamp(v.ratio,1,2.65)
    const span=Math.abs(a.x-b.x)
    // Anticiper la montée de quatre pas. À la descente, l'amortissement
    // garde le sol dans le cadre sans reprendre chaque changement de pose.
    const high=Math.max(a.y+Math.max(0,a.vy)*.065,b.y+Math.max(0,b.vy)*.065)
    const reduced=pref.reduced||this.inspect
    this.age+=dt
    this.elapsed+=dt
    if(this.round!==c.round){this.round=c.round;this.reset()}
    this.actionTime+=animated
    this.hit=damp(this.hit,0,13,dt)
    this.punch=damp(this.punch,0,24,dt)
    const intro=c.phase==='intro'?1-smooth(c.phaseFrame/INTRO_FRAMES*1.55):0
    // La dernière image de l'arène est aussi celle que le Théâtre arrête
    // sur « Fin ». Conserver le plan du vainqueur jusqu'à la coupe du bilan.
    const ko=c.phase==='end'?1:c.phase==='ko'?smooth(c.phaseFrame/KO_FRAMES*1.82):0
    if(pass!=='draw'){
      for(let i=0;i<2;i++)this.actors[i].update(c.fighters[i],this.actionTime,dt,intro,c.fighters[1-i],c.phase==='intro'?c.phaseFrame:undefined,c.round)
    }
    // À la réception d'une projection le masque peut être à un mètre du
    // bassin. Composer le plan sur les poses déjà résolues, en incluant la
    // profondeur vers la caméra, laisse aussi une marge aux oreilles.
    const ah=this.head.copy(this.team[0].joints.head).applyMatrix4(this.team[0].root.matrixWorld)
    const ax=ah.x,az=ah.z
    const bh=this.head.copy(this.team[1].joints.head).applyMatrix4(this.team[1].root.matrixWorld)
    const x1=Math.min(a.x-.474,b.x-.474,ax-.202-Math.max(0,az)*.245,bh.x-.202-Math.max(0,bh.z)*.245)
    const x2=Math.max(a.x+.474,b.x+.474,ax+.202+Math.max(0,az)*.245,bh.x+.202+Math.max(0,bh.z)*.245)
    const mid=mix((a.x+b.x)*.5,(x1+x2)*.5,.57)
    const hysteresis=Math.max(3.47+Math.min(.41,span*.077),.02+(span+2.18)/w,3.54+high*1.111,(x2-x1)*1.324/w)
    const oniY=Math.max(a.id===3?a.y:0,b.id===3?b.y:0)
    const important=Math.max(0,high)*.559+oniY*.039
    this.height=damp(this.height,hysteresis,this.height<hysteresis?18:5.1,dt)
    this.height=Math.max(this.height,(span+1.68)/w)
    this.currentX=damp(this.currentX,mid,12.4,dt)
    this.currentY=damp(this.currentY,1.245+important,13,dt)
    const focus=this.lens.frame(c,dt,this.currentX,this.currentY,this.height,w,reduced||this.free)
    // Réserver la hauteur des cornes pendant tout le duel, plutôt que
    // d'osciller à chaque frappe. Rendre la main aux plans de Super.
    const crown=(a.id===3||b.id===3) ? .142*(1-intro)*(1-ko)*smooth((focus.height/this.height-.84)*6.25) : 0
    const targetY=focus.y+crown+this.lift+(reduced?0:.109*intro-.122*ko)+.055*clamp((1.53-w)*2)
    const power=reduced?0:this.punch
    const offset=reduced?0:this.hit
    const shakeX=Math.sin(this.age*218)*power
    const shakeY=Math.sin(this.age*175)*power*.65
    const baseAngle=this.angle+focus.yaw+(reduced||this.free?0:((c.round%2?.237:-.237)*intro+.114*ko))
    const minH=(x2-x1)*1.257/w
    const filled=focus.height*(1-offset*.318-(reduced||this.free?0:ko*.061+intro*.048))
    const height=Math.max(minH,filled)
    const space=height*w*.399
    const pivot=clamp(focus.x,x2-space,x1+space)+this.freeX
    // Le plateau continue derrière les masques. Sur les côtés, l'angle
    // diminue avant que la caméra puisse passer derrière un pilier.
    const manual=this.free||this.inspect
    const targetX=manual?clamp(pivot,-LIMIT,LIMIT):pivot
    const edge=manual?smooth((Math.sign(baseAngle)*targetX-2.6)/(LIMIT-2.6)):0
    const cap=mix(.82,.62,edge)
    const yaw=manual?clamp(baseAngle,-cap,cap):baseAngle
    const z=dist(height)*this.zoom
    cam.position.set(targetX+Math.sin(yaw)*z+shakeX,targetY+.235+shakeY+focus.offset+(reduced||this.free?0:.71*intro-.32*ko),Math.cos(yaw)*z)
    cam.lookAt(targetX+shakeX,targetY+shakeY,0)
    cam.rotation.z+=reduced||this.free?0:focus.roll+.024*intro-.022*ko
    cam.aspect=v.ratio
    cam.updateProjectionMatrix()
    const portrait=this.signature.frame(cam,c,this.team,reduced||this.free)
    // À la reprise, rattacher les mains à la pose du masque. Le geste
    // précédent est parfois encore présent après une annulation de coup.
    if(portrait&&pass!=='draw')this.actors[portrait.side].from=portrait.pose
    try{
      if(pass==='step'){
        this.effects.reduced=pref.reduced
        this.effects.warmup(dt,c,this.team,!!portrait)
        return
      }
      cam.updateMatrixWorld()
      for(const actor of this.team)actor.quality(pref.quality===0)
      this.contact.update(this.team,this.elapsed,cam,!!portrait)
      this.effects.reduced=pref.reduced
      if(pass==='draw'){
        for(const actor of this.actors)actor.hero.mat.uniforms.flash.value=pref.reduced||this.cleanPlate?0:actor.flash
      }
      this.opening?.clear()
      if(pass==='draw'&&this.cleanPlate)this.effects.blank()
      else this.effects.update(dt,c,this.team,cam,portrait?.head)
      const greeting=c.phase==='intro'&&c.round===1&&c.mode!=='training'&&c.phaseFrame<saluteFrames+5&&!reduced&&!this.free
      const separate=greeting&&split(c)
      this.stage.update(this.elapsed,cam)
      for(const actor of this.team)Stage.illuminate(actor,portrait||separate?undefined:this.stage)
      if(!separate){
        this.shadow.duel(this.renderer,this.team,cam,portrait?undefined:this.contact,printing?'print':this.inspect?'inspect':'game')
        this.renderer.render(this.scene,cam)
      }
      if(greeting){
        const shot=this.opening??=new Faceoff(fx)
        shot.draw(this.renderer,this.team,c,this.cleanPlate,this.shadow,printing)
      }
    }finally{
      this.signature.restore()
    }
  }
  collectGPU(batch:GpuRelease){
    this.shadow.collectGPU(batch)
    super.collectGPU(batch)
  }
  dispose(){
    this.shadow.dispose()
    super.dispose()
    this.effects.dispose()
    this.contact.dispose()
    this.team.forEach(f=>f.dispose())
    fx.getContext('2d')?.clearRect(0,0,fx.width,fx.height)
  }
}
