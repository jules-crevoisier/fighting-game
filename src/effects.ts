import * as T from 'three'
import {HZ,move,special as timing,type Action,type Combat,type CombatEvent,type FighterState,type Side} from './combat'
import type {Performer} from './performer'
import {clamp,frost,gold,paint,shotPaint,type Burst,type Paint} from './effects-style'
import {Space} from './effects-space'
import {Ink} from './effects-ink'
import {Trails} from './effects-trails'
import {blades,finisher,pressure,pulse,quake,seal,spray} from './effects-pressure'
import {closingStrike,finale} from './effects-finale'
import {anticipate,impactPaint,note} from './effects-prelude'
import {decay,residueLife} from './effects-decay'
import {Footfalls} from './effects-deck'
import {rush} from './effects-rush'
import {alternate,echoPulse,elbow,special,stomp} from './effects-special'

const sides=[0,1] as const
const baseSize={dash:.82,jump:.91,land:.73,projectile:.56,hit:.77,block:.91,parry:1.04,break:1.11,super:1,ko:1.48,quake:1.16,jet:1,crescent:1}
const life={dash:.245,jump:.32,land:.31,projectile:.19,hit:.29,block:.185,parry:.258,break:.32,super:.58,ko:.67,quake:.54,jet:.303,crescent:.24}
const signature=(id:number)=>id===0?'crescent':id===1?'jet':id===3?'quake':null
// Même ordre que les rubans. Les mains sont suivies des deux chevilles.
const contactLimb:Partial<Record<Action,number>>={jab:1,cross:0,hook:1,uppercut:0,airPunch:1,kick:3,airKick:3,sweep:3}
const windupFrames:Partial<Record<Action,number>>={kick:4,sweep:4,uppercut:3,hook:2,airKick:3,throw:2}
/** Interface graphique indépendante du moteur à pas fixe, sans écriture sur
 * les états de combat ni sur les articulations des modèles. */
export class Effects {
  reduced=false
  private space:Space
  private ink:Ink
  private floor:Footfalls
  private bursts:Burst[]=[]
  private hands=[new Trails(),new Trails()]
  private center=new T.Vector3()
  private tip=new T.Vector3()
  private action=['','']
  private age=[-1,-1]
  private grounded=[false,false]
  private madeContact=[false,false]
  private elapsed=0
  private round=0
  private previous:Combat|null=null
  constructor(scene:T.Scene,fx:HTMLCanvasElement){
    this.space=new Space(scene)
    const surface=scene.children.find(o=>Number.isInteger(o.userData.surface))?.userData.surface??0
    this.ink=new Ink(fx,surface)
    this.floor=new Footfalls(surface)
  }
  /** Inclure la pose à l'origine de chaque appui encore visible. */
  get floorHistory(){return this.reduced?0:Math.ceil(this.floor.lifetime*HZ)}
  private clear(combat:Combat){
    this.previous=combat
    this.round=combat.round
    this.elapsed=0
    this.bursts.length=0
    this.floor.clear()
    for(const i of sides){
      this.hands[i].reset()
      this.action[i]=''
      this.age[i]=-1
      this.grounded[i]=false
      this.madeContact[i]=false
    }
  }
  /** Écarter les marques de l'ancienne image, même si on reste sur la
   * même instance et la même manche pendant un retour arrière. */
  rewind(combat:Combat){
    this.clear(combat)
    this.elapsed=combat.frame/HZ
    this.blank()
  }
  /** Masquer les effets sur une prise de vue, sans toucher à la chronologie. */
  blank(){
    this.space.clear()
    this.ink.clear()
  }
  private add(type:Burst['type'],f:FighterState,side:Side,p:Paint,x:number,y:number,frame:number,action:Action=f.action){
    if(this.bursts.length>=32)this.bursts.shift()
    const burst:Burst={
      type,id:f.id,side,p,x,y,action,dir:f.facing,t:0,life:life[type],size:baseSize[type],counter:false,fresh:true,
      seed:frame*313+(side+1)*177+type.charCodeAt(0)*72
    }
    this.bursts.push(burst)
    return burst
  }
  event(event:CombatEvent,combat:Combat,team:Performer[]){
    if(this.previous!==combat||this.round!==combat.round||event.type==='round')this.clear(combat)
    const {type,player:i,x,y,action}=event
    if(type==='fight'||type==='round'||type==='swing'||type==='end')return
    const f=combat.fighters[i],other=combat.fighters[1-i]
    // Une brise coupe tout l'échange. Une prolongation libère seulement
    // les rubans de l'attaquant. Leurs particules finissent de se dissiper
    // sur les côtés, sans recouvrir le départ du mouvement suivant.
    if(type==='dash'&&(event.cancel||event.burst)){
      this.hands[i].reset()
      if(event.burst)this.hands[1-i].reset()
      for(const m of this.bursts){
        if(m.fresh||!event.burst&&m.side!==i)continue
        if(m.type==='hit'||m.type==='parry'||m.type==='block'||m.type==='jet'||
           m.type==='crescent'||m.type==='quake'||m.type==='projectile'){
          m.t=Math.max(m.t,.83*residueLife(m,false))
        }
      }
    }
    // Chaque joueur est informé de la saisie déjouée. Les deux signaux
    // décrivent un seul contact et une seule libération des avant-bras.
    const tech=type==='parry'&&action==='throw'
    if(tech&&this.bursts.some(m=>m.fresh&&m.type==='parry'&&m.action==='throw'))return
    const p=type==='block'?frost:type==='parry'?gold:type==='break'?frost:paint(f.id,team[i].skin)
    const b=this.add(type,f,i,p,x,y,combat.frame,action)
    if(event.variant==='low'||event.variant==='air')b.variant=event.variant
    if(type==='projectile'&&f.id===2&&action==='super')b.p=impactPaint(team[i],y)
    if(type==='dash'){
      b.air=event.air;b.cancel=event.cancel;b.escape=event.escape;b.burst=event.burst
      b.y=b.burst?f.y+1.16:b.air?f.y:.038
      if(action==='backdash')b.dir*=-1
    }else if(type==='land'&&action==='skill'&&b.variant==='air'&&f.id===3){
      // Le talon a pu toucher avant la dalle. Dans ce cas, ne pas annoncer
      // une seconde portée de frappe, même si le gel a duré plusieurs pas.
      const [heel,wave]=timing(3,'air').hits,k=team[i].d.scale
      const q=this.add('quake',f,i,p,f.x+heel.reach*f.facing*k,.033,combat.frame,'skill')
      q.variant='air'
      q.reach=this.madeContact[i]?.19:(wave.reach-heel.reach)*k
      q.size=this.madeContact[i]?.683:1
      q.life=.318
    }else if(type==='hit'){
      b.counter=event.counter
      b.punish=event.punish
      b.size=(.56+clamp(event.damage/144)*.44)*(event.counter?1.19:event.punish?1.17:1)
      if(action==='jab'||action==='cross'||action==='airPunch')b.life=(event.counter||event.punish)?.256:.218
      if(action==='super'){
        b.closing=closingStrike(f,other)
        if(f.id===2&&!b.closing)b.p=impactPaint(team[i],y)
        b.size=b.closing?1.08:.87
        b.life=b.closing?(f.id===3?.52:.449):.324
      }
      if(action==='skill'&&b.variant){
        const air=b.variant==='air'
        // Les ondes d'Echo et le siphon de Smog touchent à distance.
        // Les autres variantes frappent directement avec un membre.
        if(f.id===0)b.limb=air||f.age<timing(0,'low').hits[1].from?3:0
        if(f.id===1&&air)b.limb=0
        if(f.id===3&&(!air||!f.onGround))b.limb=air?3:1
        if(f.id===0&&!air&&b.limb===3)b.life=.188
      }else if(action==='skill'||action==='super')this.signature(i,f,p,combat.frame,action,team[i].d.scale)
    }else if(type==='parry'){
      b.dir*=-1
      if(tech){
        b.x=(f.x+other.x)*.5;b.y=(f.y+other.y)*.5+1.26
        b.dir=1;b.size=.89;b.life=.229
      }
    }else if(type==='ko'){
      // Le moteur désigne le gagnant. Le trait final se cale sur le dernier
      // contact, ou sur le perdant en cas de décision au chronomètre.
      // Une onde de sol ou un jet peut avoir été ajouté par la frappe.
      // Chercher son contact, même si ce n'est plus l'entrée précédente.
      let last:Burst|undefined
      for(let j=this.bursts.length-2;j>=0;j--){
        const source=this.bursts[j]
        if(source.t>=.055)break
        if(source.type==='hit'&&source.side===i){last=source;break}
      }
      if(last){
        b.x=last.x;b.y=last.y
        last.size=1.36;last.life=.46
      }else{
        b.x=other.x;b.y=other.y+1.23
        b.size=1
      }
    }
  }
  /** Déclenche aussi sur un coup manqué. Les âges proviennent des mêmes
   * fenêtres de frappe que la simulation, même à cadence irrégulière. */
  private signature(i:Side,f:FighterState,p:Paint,frame:number,action:Action,scale:number){
    const type=signature(f.id)
    if(!type||f.id===0&&action!=='super')return
    if(f.action!==action&&f.action!=='win')return
    const superMove=action==='super'
    const hits=move(f.id,action)!.hits
    const from=this.action[i]===action?this.age[i]:-1
    for(const h of hits){
      if(from>=h.from||f.action===action&&(f.age<h.from||f.age>h.to+2))continue
      if(this.bursts.some(b=>b.type===type&&b.side===i&&b.t<.073))continue
      if(superMove&&type!=='quake'&&this.bursts.some(b=>b.closing&&b.side===i&&b.t<.13))continue
      const x=f.x+(type==='quake'?(superMove?1.2:1.06):type==='jet'?.25:.58)*scale*f.facing
      const y=type==='quake'?.057:f.y+h.y*scale
      const b=this.add(type,f,i,p,x,y,frame,action)
      if(type==='quake')b.size=superMove?1.59:1.06
      if(type==='jet')b.size=superMove?1.19:.91
      if(type==='crescent')b.size=h.damage>100?1.28:.97
    }
  }
  private landed(i:Side,f:FighterState){
    return f.action==='ko'&&f.age>=20&&f.onGround&&(this.age[i]<20||this.action[i]!=='ko'||!this.grounded[i])
  }
  /** Le point de collision logique peut rester en bas du volume adverse
   * quand le gant remonte jusqu'au buste d'une cible en l'air. Prendre le
   * contact de la pose résolue une seule fois, avant le recul. Conserver
   * l'ancrage en coordonnées du monde, y compris pour la caméra du Théâtre. */
  private align(team:Performer[]){
    for(const b of this.bursts){
      if(!b.fresh||b.type!=='hit')continue
      const joint=b.limb??contactLimb[b.action]
      if(joint===undefined)continue
      const i=1-b.side,other=team[i],j=this.hands[i].joints
      const points=this.hands[b.side].joints
      const tip=b.limb!==undefined&&b.id===1?elbow(team[b.side],this.tip):
        b.id===3&&b.variant==='low'?this.tip.copy(points[0]).lerp(points[1],.5):points[joint]
      const head=this.center.copy(other.joints.head).applyMatrix4(other.root.matrixWorld)
      const bottom=Math.max(.07,Math.min(j[2].y,j[3].y,head.y)-.052)
      const top=Math.max(j[2].y,j[3].y,head.y)+.093
      // Quand une cible passe au-dessus du combattant, le bord proche
      // de sa zone peut se retrouver derrière la hanche de l'attaquant.
      // À cette distance, projeter le coup sur la surface la plus proche
      // du membre tendu. Ne rien déplacer au-delà d'une demi-foulée.
      const depth=(b.x-team[b.side].root.position.x)*b.dir
      if(depth<.44){
        const x=other.root.position.x,r=.32*other.d.body
        const touch=Math.max(x-r,Math.min(x+r,tip.x))
        b.x+=(touch-b.x)*clamp(1-depth/.44)
      }
      const dx=tip.x-b.x,dy=Math.max(bottom,Math.min(top,tip.y))-b.y
      // Garder le noyau sur la surface frappée si le poing la traverse.
      // Pour les grands écarts verticaux, privilégier nettement le gant.
      const k=clamp((dy*dy+.25*dx*dx-.016)*4.2)
      b.x+=dx*(.34+.42*k)
      b.y+=dy*(.66+.29*k)
      b.z=.09+(tip.z-.09)*(.44+.42*k)
      // La balafre finale part exactement du même contact.
      for(const end of this.bursts)if(end.fresh&&end.type==='ko'&&end.side===b.side){
        end.x=b.x;end.y=b.y
      }
    }
  }
  private actor(i:Side,actor:Performer,f:FighterState,combat:Combat,dt:number,opponent:Performer,draw:boolean,enabled:boolean){
    const p=paint(f.id,actor.skin)
    if(draw&&f.id===3&&(f.action==='skill'||f.action==='super'))this.space.reserve(opponent)
    if(enabled)this.hands[i].update(draw?this.space:undefined,f,actor,p,dt,combat.frame)
    else this.hands[i].reset()
    const frames=draw&&windupFrames[f.action]
    if(frames){
      const n=move(f.id,f.action)!.hits[0].from-f.age
      if(n>0&&n<=frames)this.ink.windup(this.hands[i].joints[contactLimb[f.action]??1],f.action,p,f.facing,1-(n-1)/frames)
    }
    if(f.action==='skill'||f.action==='super'){
      const variation=alternate(f)
      if(!variation)this.signature(i,f,p,combat.frame,f.action,actor.d.scale)
      if(draw){
        if(opponent.root.visible)this.ink.protect(this.center.copy(opponent.joints.head).applyMatrix4(opponent.root.matrixWorld))
        if(variation)special(this.space,this.ink,f,actor,this.hands[i].joints,this.center,p,this.elapsed)
        else anticipate(this.ink,f,actor,this.hands[i].joints,this.center,p,this.elapsed)
      }
    }
    if(this.landed(i,f)){
      const b=this.add('land',f,i,p,f.x,0,combat.frame)
      b.size=1.46;b.life=.44
    }
    this.action[i]=f.action
    this.age[i]=f.age
    this.grounded[i]=f.onGround
    this.madeContact[i]=!!f.contact&&f.action==='skill'&&f.variant==='air'
  }
  /** Un pas de relecture, après les événements et la pose éventuelle.
   * Sans pose, ne jamais réutiliser les coordonnées d'une autre image.
   * Les marques au sol exigent les pieds aux réceptions et démarrages.
   * Les traînées se reconstruisent sur les dernières images du geste. */
  warmup(dt:number,combat:Combat,team:Performer[],portrait=false,enabled=true){
    this.advance(dt,combat,team,portrait,enabled)
  }
  update(dt:number,combat:Combat,team:Performer[],camera:T.PerspectiveCamera,portrait?:T.Vector3){
    this.advance(dt,combat,team,!!portrait,true,camera,portrait)
  }
  private advance(dt:number,combat:Combat,team:Performer[],portrait:boolean,enabled:boolean,camera?:T.PerspectiveCamera,head?:T.Vector3){
    if(this.previous!==combat||this.round!==combat.round)this.clear(combat)
    const delta=Math.min(.09,Math.max(0,dt))
    const speed=combat.freeze?.34:1
    if(camera){
      this.elapsed+=delta
      camera.updateMatrixWorld()
      this.space.begin(this.reduced,camera)
      this.ink.begin(camera,this.reduced)
    }else this.elapsed=combat.frame/HZ
    // L'âge désigne l'image déjà peinte. En pause ou en caméra libre, un
    // nouvel appel sans délai conserve les mêmes traits et les mêmes sommets.
    for(const b of this.bursts)if(!b.fresh)b.t+=delta
    // Une seule vignette si les deux supers sont déclenchés ensemble.
    if(camera)for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i]
      if(b.type==='super'||b.type==='ko'){this.ink.focus(b,head);break}
    }
    for(const i of sides){
      // Ne pas raccorder le ruban du coup précédent à la pose du masque.
      if(portrait){
        this.hands[i].reset()
        if(enabled&&!team[i].root.visible)continue
      }
      this.actor(i,team[i],combat.fighters[i],combat,delta*speed,team[1-i],!!camera,enabled)
    }
    if(enabled&&!portrait)this.align(team)
    // Les débris au sol continuent de retomber pendant l'annonce du Super,
    // même si le cadrage du masque les laisse momentanément hors champ.
    this.floor.update(camera&&!portrait?this.space:undefined,this.bursts,this.hands,team,combat,delta,this.reduced,enabled&&!portrait)
    if(camera&&!portrait)for(const shot of combat.projectiles){
      const actor=team[shot.owner],id=actor.index,tone=note(id,shot.id,shot.super,shot.radius)
      const p=shotPaint(id,actor.skin,tone,shot.super)
      // L'onde d'Echo se déroule une fois sortie des mains. Le rayon de la
      // note reste strictement celui utilisé pendant la simulation.
      const gap=Math.abs(shot.x-combat.fighters[shot.owner].x)
      const tail=id===2?.459+.541*clamp((gap/shot.radius-2.37)*.363):1
      this.space.reflected(shot.x,shot.y,.32+shot.radius*1.38,p,.95)
      const echo=id===2&&!shot.super&&(shot.vy<0||shot.y<.55)
      if(echo)echoPulse(this.space,shot,p,this.elapsed,tail)
      else pulse(this.space,shot,p,id,this.elapsed,tail)
      const tilt=echo&&shot.vy<0?Math.atan2(-shot.vy,Math.abs(shot.vx)):0
      this.ink.shot(shot.x,shot.y,Math.sign(shot.vx),shot.radius,p,id,this.elapsed,tone,tail,tilt)
    }
    let count=0
    for(const b of this.bursts){
      b.fresh=false
      if(portrait&&b.type!=='super'){this.bursts[count++]=b;continue}
      const end=camera?decay(this.space,b):residueLife(b,this.reduced)
      if(camera&&b.t<b.life){
        if(b.type==='dash')rush(this.space,b,combat.fighters[b.side])
        if(!b.air&&!b.burst)this.drawBurst(b)
      }
      if(b.t<end)this.bursts[count++]=b
    }
    this.bursts.length=count
    if(camera){
      this.space.send()
      this.ink.finish(portrait?undefined:team,this.bursts)
    }
  }
  private drawBurst(b:Burst){
    if(b.type==='hit'||b.type==='super'||b.type==='quake'||b.type==='ko'){
      this.space.reflected(b.x,b.y,.86*b.size,b.p,1-b.t/b.life)
    }
    if(b.closing)finale(this.space,b)
    else if(b.type==='super')seal(this.space,b)
    else if(b.type==='ko')finisher(this.space,b)
    else if(b.type==='jet')pressure(this.space,b)
    else if(b.type==='crescent')blades(this.space,b)
    else if(b.type==='quake'){
      if(b.variant==='air')stomp(this.space,b)
      else quake(this.space,b)
    }
    else if(b.type==='dash'||b.type==='jump'||b.type==='land'){
      const u=b.t/b.life
      this.space.wake(b.x,0,b.size*(.26+u),b.p,.74*(1-u),.8*u)
    }
    if(b.type!=='jet'&&b.type!=='crescent')spray(this.space,b)
    if(b.type!=='super'&&b.type!=='ko'&&b.type!=='crescent')this.ink.burst(b)
  }
  dispose(){
    this.floor.clear()
    this.space.dispose()
    this.ink.clear()
    this.previous=null
    this.bursts.length=0
  }
}
