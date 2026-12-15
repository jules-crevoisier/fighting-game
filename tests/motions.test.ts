import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build,type BuildOptions} from 'esbuild'
import {Matrix4,Quaternion,Vector3} from 'three'
import {Combat,HZ,INTRO_FRAMES,KO_FRAMES,move,type Action,type Attack,type Input} from '../src/combat.ts'
import {cast} from '../src/data.ts'
import {entrance,motion,untilLanding} from '../src/motions.ts'
import {display,oppositePose,ready,type Pose} from '../src/pose.ts'

// Le même chargement binaire que le jeu vérifie les vrais maillages et leurs
// morphs. Seul le décodage des textures par le navigateur est remplacé ici.
const configPath='../tools/config.mjs'
const {config}=await import(configPath) as {config:BuildOptions}
const samplePath='../tools/essayage.mjs'
const {samplePlugins}=await import(samplePath) as {samplePlugins:BuildOptions['plugins']}
const rig=await build({
  stdin:{
    resolveDir:fileURLToPath(new URL('../',import.meta.url)),
    contents:`
      import {Texture,TextureLoader} from 'three'
      TextureLoader.prototype.load=(_,done)=>{
        const t=new Texture()
        queueMicrotask(()=>done?.(t))
        return t
      }
      export {Performer} from './src/performer'
      export {model} from './src/wardrobe'
      export {Animator} from './src/direction'
    `
  },
  // L'animateur fait partie du réalisateur, qui peut aussi lire la taille
  // d'écran et les préférences d'accessibilité. Aucun écran n'est créé ici.
  define:{document:'testDocument',matchMedia:'testMedia'},
  banner:{js:'const testDocument={getElementById:()=>null}, testMedia=()=>({matches:false})'},
  bundle:true,platform:'node',format:'esm',target:'es2022',write:false,loader:config.loader,plugins:samplePlugins
})
type Rig=typeof import('../src/performer.ts') & typeof import('../src/wardrobe.ts') & typeof import('../src/direction.ts')
const address='data:text/javascript;base64,'+Buffer.from(rig.outputFiles[0].contents).toString('base64')
const {Performer,model,Animator}=await import(address) as Rig
const actors=cast.map((_,id)=>new Performer(id))
after(()=>actors.forEach(m=>m.dispose()))

// Les tolérances sont exprimées en mètres locaux. On laisse 2 cm de marge
// pour les épaisseurs de semelles et les accessoires. La rotation maximale
// de 145° en un pas accepte une frappe accentuée, mais détecte une inversion
// de l'axe du coude ou du genou. Le rythme des poses au repos reste libre.
const floorSlack=.02
const rotationLimit=145*Math.PI/180
// Un ellipsoïde par masque, mesuré dans le repère du crâne. Il exclut
// volontairement les pointes des capuches et les cornes. Le test signale
// les pénétrations franches au-delà de 10 % du rayon, sans interdire un salut.
const masks=[[.173,.224,.233],[.196,.237,.248],[.184,.251,.237],[.215,.264,.245]]
const hands=actors.map(m=>{
  const {rig,position,curl,knuckle,section}=model(m.index).g.attributes
  const vertices:{base:Vector3,curl:Vector3,arc:Vector3,bone:number}[]=[]
  for(let i=0;i<rig.count;i+=11){
    const bone=rig.getX(i)
    if(bone!==5&&bone!==11)continue
    // Même forme fermée et même arc des doigts que le shader de couture.
    const bend=section.getX(i)===1?new Vector3().fromBufferAttribute(curl,i).multiplyScalar(1.335/800):new Vector3()
    const arc=new Vector3().fromBufferAttribute(knuckle,i).multiplyScalar(1.335/2500)
    vertices.push({base:new Vector3().fromBufferAttribute(position,i),curl:bend,arc,bone})
  }
  assert.ok(vertices.some(v=>v.curl.lengthSq()>0))
  return vertices
})
class Probe {
  actor:InstanceType<typeof Performer>
  private previous:Quaternion[]=[]
  private matrix=new Matrix4()
  private point=new Vector3()
  constructor(readonly id:number){this.actor=actors[id]}
  sample(p:Pose,t:number,context:string,maxRotation=rotationLimit){
    this.actor.pose(p,t)
    this.measure(p,context,maxRotation)
  }
  // Après Animator.update, conserver les matrices réelles du duel, y compris
  // le changement d’épaule de Kiba et d’Echo.
  measure(p:Pose,context:string,maxRotation=rotationLimit,swapped=false){
    const m=this.actor
    if(swapped&&this.previous.length){
      // Comparer la même articulation physique dans le nouveau repère.
      this.previous=this.previous.map((_,i)=>{
        const q=this.previous[i>=9?i-6:i>=3?i+6:i]
        return new Quaternion(q.x,-q.y,-q.z,q.w)
      })
    }
    assert.ok(p.grip>=0&&p.grip<=1,context+' · doigts')
    for(let i=0;i<m.bones.length;i++){
      const bone=m.bones[i]
      assert.ok(bone.elements.every(Number.isFinite)&&bone.determinant()>.04,context+' · matrice '+i)
      const q=new Quaternion().setFromRotationMatrix(this.matrix.extractRotation(bone)).normalize()
      const last=this.previous[i]
      if(last)assert.ok(last.angleTo(q)<maxRotation,context+' · rotation os '+i)
      this.previous[i]=q
    }
    // La tête peut accompagner la rotation d'un direct ou regarder en
    // hauteur sans imposer au cou un demi-tour par rapport à la poitrine.
    assert.ok(this.previous[1].angleTo(this.previous[2])<107*Math.PI/180,context+' · torsion du cou')
    // Deux articulations voisines doivent partager le même point à 0,1 mm.
    for(const i of [3,4,6,7,9,10,12,13]){
      const a=m.bind[i+1].clone().applyMatrix4(m.bones[i])
      const b=m.bind[i+1].clone().applyMatrix4(m.bones[i+1])
      assert.ok(a.distanceTo(b)<.0001,context+' · continuité os '+i)
    }
    const [rx,ry,rz]=masks[this.id],inv=this.matrix.copy(m.bones[2]).invert()
    const bend=4*p.grip*(1-p.grip)
    let nearest=Infinity
    for(const vertex of hands[this.id]){
      const v=this.point.copy(vertex.base).addScaledVector(vertex.curl,p.grip).addScaledVector(vertex.arc,bend)
        .applyMatrix4(m.bones[vertex.bone]).applyMatrix4(inv).sub(m.bind[2])
      nearest=Math.min(nearest,(v.x/rx)**2+(v.y/ry)**2+((v.z-.018)/rz)**2)
    }
    assert.ok(nearest>=.9**2,context+' · gant dans le masque')
  }
  floor(context:string){
    const m=this.actor
    const {position,rig,section}=model(this.id).g.attributes
    let min=Infinity
    // Échantillonnage des pièces rigides. Le drapé et les phalanges
    // déformés dans le shader restent à contrôler visuellement au sol.
    for(let i=0;i<position.count;i+=13){
      if(section.getX(i)!==0)continue
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const a=m.bones[rig.getX(i)].elements,b=m.bones[rig.getY(i)].elements
      const v=x*a[1]+y*a[5]+z*a[9]+a[13]
      const w=x*b[1]+y*b[5]+z*b[9]+b[13]
      min=Math.min(min,v+(w-v)*(rig.getZ(i)/255))
    }
    assert.ok(Number.isFinite(min)&&min>=-floorSlack,context+' · sol '+min.toFixed(3))
  }
}

test('Sélection et garde durant 180 images sur chaque modèle',()=>{
  assert.equal(actors.length,4)
  for(const [id,d] of cast.entries())for(const pose of [display,ready]){
    const probe=new Probe(id),m=probe.actor
    const feet:Vector3[]=[]
    const initial=new Vector3()
    let travel=0
    for(let n=0;n<180;n++){
      const t=n/HZ,context=d.name+' · '+pose.name+' '+n
      probe.sample(pose(t,id),t,context,Math.PI/4)
      if(n%12===0)probe.floor(context)
      if(n===0){
        feet.push(...m.joints.feet.map(v=>v.clone()))
        initial.copy(m.joints.head)
      }
      travel=Math.max(travel,initial.distanceTo(m.joints.head))
      for(const i of [0,1]){
        assert.ok(feet[i].distanceTo(m.joints.feet[i])<floorSlack,context+' · appui')
        assert.ok(Math.abs(m.joints.feet[i].y-m.bind[8+6*i].y)<floorSlack,context+' · semelle')
      }
    }
    assert.ok(travel>.005,d.name+' · respiration absente')
  }
})

test('Chaque salut pose ses deux appuis et se raccorde à la garde avant le signal',()=>{
  for(const [id,d] of cast.entries())for(const round of [1,2])for(const offset of [0,.56]){
    const probe=new Probe(id),m=probe.actor
    const feet:(Vector3|undefined)[]=[]
    let lifted=0
    for(let n=0;n<INTRO_FRAMES;n++){
      const t=n/HZ+offset,context=d.name+' · salut '+round+' · '+n
      const p=entrance(id,n,round,t)
      probe.sample(p,t,context,Math.PI*.56)
      if(n%4===0)probe.floor(context)
      for(const i of [0,1]){
        const cur=m.joints.feet[i],h=cur.y-m.bind[8+6*i].y
        if(h>.025)lifted|=1<<i
        const previous=feet[i]
        if(previous&&h<.003)assert.ok(cur.distanceTo(previous)<.01,context+' · appui')
        feet[i]=h<.003?cur.clone():undefined
      }
      if(n>=INTRO_FRAMES-15)assert.deepEqual(p,ready(t,id),context+' · garde')
    }
    assert.equal(lifted,round===1?3:0)
  }
})

test('Les attaques et les réactions restent articulées pendant leur durée réelle',()=>{
  const attacks:Attack[]=['jab','cross','hook','uppercut','throw','kick','sweep','airPunch','airKick','skill','super']
  const reactions:Partial<Record<Action,number>>={
    guard:24,lowGuard:24,crouch:24,hit:19,stun:39,block:9,parry:12,down:18,rise:13,ko:KO_FRAMES,win:KO_FRAMES
  }
  for(const [id,d] of cast.entries()){
    const f=new Combat({p1:id,p2:0,mode:'training'}).fighters[0]
    for(const action of [...attacks,...Object.keys(reactions) as Action[]]){
      const probe=new Probe(id)
      f.action=action
      f.duration=move(id,action)?.duration??reactions[action]!
      f.onGround=action!=='airPunch'&&action!=='airKick'
      f.y=f.onGround?0:1
      for(f.age=0;f.age<f.duration;f.age++){
        const t=f.age/HZ,context=d.name+' · '+action+' '+f.age
        probe.sample(motion(f,t),t,context)
        if(f.onGround&&f.age%3===0)probe.floor(context)
      }
    }
  }
})

test('Chaque masque encaisse différemment sans prolonger le recul',()=>{
  const impacts=cast.map((d,id)=>{
    const f=new Combat({p1:id,p2:(id+1)%4,mode:'training'}).fighters[0]
    f.action='hit'
    // Le même coup de pied laisse trois pas d’étourdissement de plus à Oni.
    f.duration=move(0,'kick')!.hits[0].stun+(id===3?3:0)
    f.age=4
    const peak=motion(f,f.age/HZ)
    f.age=f.duration-1
    const t=f.age/HZ,end=motion(f,t),guard=ready(t,id)
    for(const k of ['body','head','near','far','hip'] as const){
      const error=new Vector3(...end[k]).distanceTo(new Vector3(...guard[k]))
      assert.ok(error<.001,d.name+' · retour en garde · '+k)
    }
    return peak
  })
  // Seules les directions dominantes comptent. Les angles, les doigts et la
  // trajectoire précise peuvent encore changer avec la sculpture des tenues.
  const [kiba,smog,echo,oni]=impacts
  assert.ok(kiba.head[2]>.2&&kiba.far[1]>.58&&kiba.fl[1]>.2,'Kiba garde la détente du bras avant')
  assert.ok(smog.near[1]<.5&&smog.far[1]<.5&&smog.grip>.6,'Smog se referme sur son plastron')
  assert.ok(echo.near[1]>.66&&echo.near[0]<-.35&&echo.grip<.4,'Echo ramène sa main ouverte au casque')
  assert.ok(oni.hip[1]<.84&&oni.nl[1]<.16&&oni.fl[1]<.16,'Oni amortit sur ses deux appuis')
})

test('Un contre, une saisie et une relance ne retournent pas les coudes pendant la chute',()=>{
  // Toute hauteur de reprise peut changer la durée du vol d’un seul pas.
  // Les bras ne doivent pas franchir leur axe même entre deux durées types.
  const limit=108*Math.PI/180
  for(const [id,d] of cast.entries()){
    const f=new Combat({p1:id,p2:(id+1)%4,mode:'training'}).fighters[0]
    for(const action of ['hit','stun','launch','ko'] as const){
      const airborne=action==='launch'||action==='ko'
      const lengths=airborne?Array.from({length:59},(_,i)=>6+i):
        action==='stun'?[22,39]:Array.from({length:19},(_,i)=>10+i)
      for(const length of lengths){
        const shot=new Probe(id)
        f.action=action
        f.duration=action==='ko'?KO_FRAMES:airborne?0:length
        f.y=0
        f.onGround=!airborne
        // Une demi-image de marge évite les arrondis près de la réception.
        f.vy=airborne?24.9*(length+.5)/(2*HZ):0
        for(f.age=0;f.age<length;f.age++){
          const t=f.age/HZ,context=d.name+' · '+action+' · '+f.age+'/'+length
          if(airborne)assert.equal(untilLanding(f),length-f.age,context)
          const p=motion(f,t)
          shot.actor.duelPose(p,t)
          shot.measure(p,context,limit)
          if(airborne){
            f.vy-=24.9/HZ
            f.y+=f.vy/HZ
          }
        }
      }
    }
  }
})

test('À portée minimale l’allonge se raccourcit sans rabattre la main sur le masque',()=>{
  const attacks:Attack[]=['jab','cross','hook','uppercut','kick','sweep','airPunch','airKick','skill','super']
  for(const [id,d] of cast.entries())for(const [target,enemy] of cast.entries()){
    const [f,b]=new Combat({p1:id,p2:target,mode:'training'}).fighters
    const distance=.43*(d.body+enemy.body)
    f.x=0
    for(const action of attacks){
      const def=move(id,action)!
      const probe=new Probe(id)
      f.action=action
      f.duration=def.duration
      f.onGround=!action.startsWith('air')
      f.y=f.onGround?0:.32
      for(f.age=0;f.age<f.duration;f.age++){
        const t=f.age/HZ,context=d.name+' contre '+enemy.name+' · '+action+' '+f.age
        b.x=distance
        const near=motion(f,t,b)
        probe.sample(near,t,context)
        if(f.onGround&&f.age===def.hits[0].from)probe.floor(context)
        if(action==='kick'&&f.age===def.hits[0].from){
          b.x=3
          const free=motion(f,t)
          assert.deepEqual(motion(f,t,b),free,context+' · portée libre')
          assert.ok(near.fl[0]<free.fl[0]-.08,context+' · genou')
          assert.ok(Math.abs(near.fl[0]*d.scale-distance)<.2,context+' · impact')
          assert.deepEqual(near.nl,free.nl,context+' · appui')
        }
      }
    }
  }
})

test('Un anti-air et une poursuite en vol visent la hauteur de la cible',()=>{
  for(const [id,d] of cast.entries())for(const direction of [-1,1] as const){
    for(const action of ['uppercut','airPunch','airKick'] as const){
      const [f,b]=new Combat({p1:id,p2:(id+1)%cast.length,mode:'training'}).fighters
      const probe=new Probe(id),m=probe.actor
      const def=move(id,action)!,high=action==='uppercut',dive=action==='airKick'
      f.x=0;f.facing=direction;f.action=action;f.duration=def.duration
      f.y=high?0:dive?1.55:1;f.onGround=high
      b.x=direction*(high?.093:.93);b.y=high?1.55:dive?.493:2.31
      b.action=high?'jump':'launch';b.onGround=false
      const contact=dive?m.joints.feet[1]:m.joints.hands[high?0:1]
      for(f.age=0;f.age<f.duration;f.age++){
        const t=f.age/HZ,context=d.name+' · '+action+' · '+direction+' · '+f.age
        probe.sample(motion(f,t,b),t,context)
        if(f.age!==def.hits[0].from)continue
        const target=contact.clone()
        m.pose(motion(f,t),t)
        // Un changement de direction doit être visible, sans figer la
        // courbe de chaque héros ni imposer le point exact de contact.
        assert.ok((target.y-contact.y)*(dive?-1:1)>.24,context)
        if(high)assert.ok(target.x<contact.x-.24,context)
      }
    }
  }
})

test('Les appuis ne glissent pas pendant la marche, le recul et les deux ruées',()=>{
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const action of ['walk','back','dash','backdash'] as const){
    const game=new Combat({rules,p1:id,p2:0,mode:'local',intro:false})
    const [f,b]=game.fighters
    f.x=0
    b.x=3.65
    const forward=action==='walk'||action==='dash'
    const probe=new Probe(id)
    const last:(Vector3|undefined)[]=[]
    let planted=0
    for(let n=0;n<26;n++){
      game.step({right:forward,left:!forward,dash:n===0&&(action==='dash'||action==='backdash')})
      if(f.action!==action)break
      const t=n/HZ,context=d.name+' · règles '+rules+' · '+action+' '+n
      probe.sample(motion(f,t),t,context)
      for(const i of [0,1]){
        const foot=probe.actor.joints.feet[i]
        if(Math.abs(foot.y-probe.actor.bind[8+6*i].y)>.003){last[i]=undefined;continue}
        const world=foot.clone().multiplyScalar(d.scale)
        world.x+=f.x
        const before=last[i]
        if(before){
          assert.ok(before.distanceTo(world)<floorSlack,context+' · pied '+i)
          planted++
        }
        last[i]=world
      }
    }
    assert.ok(planted>0,d.name+' · '+action+' sans appui mesuré')
  }
})

test('Les attentes prolongées et la garde gardent les pieds plantés et les mains hors du masque',()=>{
  for(const [id,d] of cast.entries())for(const action of ['idle','guard','lowGuard'] as const){
    const game=new Combat({p1:id,p2:0,mode:'local',intro:false})
    const [f]=game.fighters
    const probe=new Probe(id),m=probe.actor
    const initial:Vector3[]=[]
    const first=m.joints.hands.map(()=>new Vector3())
    let reach=0
    for(let n=0;n<360;n++){
      game.step({guard:action!=='idle',down:action==='lowGuard'})
      const t=n/HZ+.56,context=d.name+' · '+action+' · '+n
      probe.sample(motion(f,t),t,context,Math.PI/3)
      if(n%20===0)probe.floor(context)
      for(const i of [0,1]){
        if(!n){
          initial.push(m.joints.feet[i].clone())
          first[i].copy(m.joints.hands[i])
        }
        assert.ok(initial[i].distanceTo(m.joints.feet[i])<floorSlack,context+' · appui')
        reach=Math.max(reach,first[i].distanceTo(m.joints.hands[i]))
      }
    }
    assert.ok(reach>.03,d.name+' · '+action+' sans mouvement des bras')
  }
})

test('Changement de sens, arrêt, garde et esquive depuis chaque phase du pas',()=>{
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const forward of [false,true]){
    for(let swap=1;swap<=30;swap++)for(const target of ['idle','reverse','guard','dash']){
      const game=new Combat({rules,p1:id,p2:(id+1)%4,mode:'local',intro:false})
      const [f,b]=game.fighters
      f.x=-.1;b.x=3.65
      const m=actors[id],anim=new Animator(m,0,id)
      const last:(Vector3|undefined)[]=[]
      for(let n=-4;n<swap+16;n++){
        const input:Input=n<0?{}:n<swap?{right:forward,left:!forward}
          :target==='reverse'?{right:!forward,left:forward}
          :target==='dash'?{left:forward,dash:n===swap}:{guard:target==='guard'}
        game.step(input)
        const context=d.name+' · '+target+' · '+swap+' · '+n
        anim.update(f,n/HZ+swap*.3,1/HZ,0,b)
        let support=0
        for(const i of [0,1]){
          const v=m.joints.feet[i],h=v.y-m.bind[8+6*i].y
          if(h<.02)support++
          if(h>=.006){last[i]=undefined;continue}
          // Résoudre l'appui dans le repère du ring. Chez Echo et Kiba,
          // le bras de tête a changé et l'axe du costume s'inverse.
          const point=v.clone().applyMatrix4(m.root.matrixWorld)
          const prior=last[i]
          if(prior)assert.ok(prior.distanceTo(point)<floorSlack,context+' · glissement du pied '+i)
          last[i]=point
        }
        if(f.action!=='dash'&&f.action!=='backdash')assert.ok(support,context+' · aucun appui')
      }
    }
  }
})

test('Une marche bloquée au bord de l’arène repose le pied libre',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:id,p2:0,mode:'local',intro:false})
    const [f,b]=game.fighters
    f.x=-2.87
    const m=actors[id],anim=new Animator(m,0,id)
    for(let n=0;n<70;n++){
      game.step({left:n>0})
      anim.update(f,n/HZ,1/HZ,0,b)
      if(n<50)continue
      for(const i of [0,1])assert.ok(Math.abs(m.joints.feet[i].y-m.bind[8+6*i].y)<floorSlack,d.name+' · mur')
    }
    assert.equal(f.x,-3.65)
  }
})

test('Après un arrêt prolongé au mur, chaque cheville revient en garde sans perdre les deux appuis',()=>{
  for(const [id,d] of cast.entries())for(const start of [-3.47,-3.01,-2.62]){
    const game=new Combat({p1:id,p2:0,mode:'local',intro:false})
    const [f,b]=game.fighters
    const anim=new Animator(actors[id],0,id),target=ready(0,id)
    f.x=start
    let stopped=0
    for(let n=0;n<64;n++){
      const previous=f.x
      game.step({left:n>0})
      anim.update(f,n/HZ,1/HZ,0,b)
      if(previous!==f.x||f.x!==-3.65)continue
      const p=anim.prev!
      const label=d.name+' · '+start+' · arrêt '+(++stopped)
      assert.ok(Math.min(p.fl[1],p.nl[1])<.144,label+' · aucun appui')
      if(stopped>=9){
        assert.deepEqual(p.fl,target.fl,label+' · avant')
        assert.deepEqual(p.nl,target.nl,label+' · arrière')
      }
    }
    assert.ok(stopped>=10)
  }
})

test('La poussée au corps à corps conserve les deux masques, la cadence et les pieds d’appui',()=>{
  const mirrors=cast.map((_,id)=>new Performer(id))
  try{
    for(const [id,d] of cast.entries())for(const [foe,rival] of cast.entries())for(const interval of [1,2,3]){
      const game=new Combat({p1:id,p2:foe,mode:'local',intro:false})
      const views=[new Animator(actors[id],0,3),new Animator(mirrors[foe],1,3)]
      const lifted=[0,0],previous:Vector3[][]=[[],[]]
      for(let n=0;n<224;n++){
        game.step({right:n>0},{left:n>0})
        if(n%interval)continue
        const label=d.name+' / '+rival.name+' · '+HZ/interval+' Hz · '+n
        const heads=views.map((view,i)=>{
          const m=view.hero
          view.update(game.fighters[i],n/HZ,interval/HZ,0,game.fighters[1-i])
          const feet=m.joints.feet.map(p=>p.clone().applyMatrix4(m.root.matrixWorld))
          if(n>=50){
            // Une semelle immobile dans la salle ne glisse pas avec le
            // bassin. À 20 ou 30 Hz le relais des deux pieds peut avoir
            // lieu entre deux poses affichées.
            let planted=false
            for(const j of [0,1]){
              if(m.joints.feet[j].y-m.bind[8+6*j].y>.018)lifted[i]|=1<<j
              const distance=feet[j].distanceTo(previous[i][j])
              assert.ok(distance<.05*interval,label+' · saut de cheville')
              if(distance<.002)planted=true
            }
            if(interval===1)assert.ok(planted,label+' · dérive simultanée')
          }
          previous[i]=feet
          return m.joints.head.clone().applyMatrix4(m.root.matrixWorld)
        })
        assert.ok(heads[1].x-heads[0].x>.49,label+' · superposition des masques')
      }
      if(id===foe)assert.deepEqual(lifted,[0,0],'À poussée égale, les deux adversaires restent sur place')
      else assert.deepEqual(lifted,[3,3],'Chaque adversaire doit reposer ses deux pieds à tour de rôle')
    }
  }finally{mirrors.forEach(m=>m.dispose())}
})

test('Un combattant en garde accompagne de petits pas le déplacement imposé par son rival',()=>{
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const low of [false,true]){
    const game=new Combat({rules,p1:(id+1)%4,p2:id,mode:'local',intro:false})
    const [a,b]=game.fighters
    const m=actors[id],anim=new Animator(m,1,1)
    let lifted=0,steps=0,previous:Vector3[]=[]
    for(let n=0;n<126;n++){
      const x=b.x
      game.step({right:true},{guard:true,down:low})
      anim.update(b,n/HZ,1/HZ,0,a)
      const feet=m.joints.feet.map(v=>v.clone().applyMatrix4(m.root.matrixWorld))
      // Le rival atteint le bord plus tôt avec la nouvelle vitesse.
      if(n>=(rules===3?45:65)&&b.x-x>.015){
        steps++
        assert.ok(feet.some((p,i)=>p.distanceTo(previous[i])<.003),d.name+' · glissement en garde '+n)
        for(const i of [0,1])if(m.joints.feet[i].y-m.bind[8+6*i].y>.025)lifted|=1<<i
      }
      previous=feet
    }
    assert.ok(steps>=12)
    assert.equal(lifted,3,d.name+' · garde')
  }
})

test('À la réception, les genoux amortissent le poids avant le retour en garde',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:id,p2:0,mode:'local',intro:false})
    const [f,b]=game.fighters
    const probe=new Probe(id),anim=new Animator(probe.actor,0,id)
    const height:number[]=[]
    for(let n=0;n<64;n++){
      game.step({up:n===0})
      anim.update(f,n/HZ,1/HZ,0,b)
      if(!f.onGround)continue
      const pose=anim.prev!
      probe.floor(d.name+' · réception '+n)
      height.push(pose.hip[1])
      if(f.age>=14)assert.deepEqual(pose,motion(f,n/HZ,b))
    }
    const min=Math.min(...height),at=height.indexOf(min)
    assert.ok(at>=1&&at<=6&&min<height[0]-.025,d.name+' · amorti')
    assert.ok(height[14]>min+.09,d.name+' · redressement')
  }
})

test('Un saut peut être interrompu sur chacune des 42 images en vol',()=>{
  for(const [id,d] of cast.entries()){
    for(const direction of [-1,0,1])for(const button of ['','light','heavy'] as const){
      for(let delay=1;delay<=(button?42:1);delay++){
        const game=new Combat({p1:id,p2:(id+1)%cast.length,mode:'local',intro:false})
        const [f,b]=game.fighters
        f.x=0
        b.x=3.65
        const probe=new Probe(id)
        const anim=new Animator(probe.actor,0,id)
        anim.update(f,-1/HZ,1/HZ,0,b)
        let turned=false,pressed=false
        for(let n=0;n<58;n++){
          const events=game.step({
            up:n===0,left:direction<0&&n<42,right:direction>0&&n<42,
            heavy:button==='heavy'&&n===delay,light:button==='light'&&n===delay
          })
          const t=n/HZ
          anim.update(f,t,1/HZ,0,b)
          const last=anim.prev!
          probe.sample(last,t,d.name+' · '+button+' '+delay+' · '+n)
          if(Math.abs(last.turn??0)>Math.PI*.9)turned=true
          // Une commande au dernier pas du saut se lance puis atterrit
          // durant le même pas. L'événement reste observable dans ce cas.
          if(events.some(e=>e.type==='swing'&&(e.action==='airPunch'||e.action==='airKick')))pressed=true
        }
        assert.ok(f.onGround&&f.y===0)
        assert.equal(pressed,!!button)
        if(id===2&&!button)assert.ok(turned)
      }
    }
  }
})

test('Une projection courte, une relance du dojo puis un K.-O. aérien',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:0,p2:id,mode:'training'})
    const [a,b]=game.fighters
    a.x=-.5
    b.x=.5
    const probe=new Probe(id)
    let flight=0
    for(let n=0;n<75;n++){
      game.step(n===0?{down:true,heavy:true}:{})
      if(b.action!=='launch'&&b.action!=='down')continue
      probe.sample(motion(b,n/HZ),n/HZ,d.name+' · balayette '+n)
      if(b.action==='launch')flight++
    }
    assert.ok(flight>0)
    game.resetTraining()
    assert.equal(b.action,'idle')
    probe.actor.pose(motion(b,0),0)
    probe.floor(d.name+' · retour au dojo')

    const duel=new Combat({p1:0,p2:id,mode:'local',intro:false,wins:1})
    const [attacker,victim]=duel.fighters
    attacker.x=-.5
    victim.x=.5
    victim.hp=1
    const ko=new Probe(id)
    let apex=0
    for(let n=0;n<KO_FRAMES+30;n++){
      duel.step(n===0?{down:true,light:true}:{})
      if(victim.action!=='ko')continue
      ko.sample(motion(victim,n/HZ),n/HZ,d.name+' · K.-O. en hauteur '+n)
      apex=Math.max(apex,victim.y)
      if(duel.phase==='end')break
    }
    assert.equal(duel.phase,'end')
    assert.ok(apex>.5&&victim.onGround)
    ko.floor(d.name+' · réception')
  }
})

test('Deux manches complètes par combattant, avec enchaînement aérien, chute et K.-O.',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:id,p2:(id+1)%cast.length,mode:'local'})
    const views=game.fighters.map(f=>({
      probe:new Probe(f.id),last:display(0,f.id),from:display(0,f.id),action:f.action,age:0
    }))
    let opener=-1,rounds=0
    const states=new Set<Action>()
    while(game.phase!=='end'&&game.frame<6000){
      const [a,b]=game.fighters
      const distance=Math.abs(a.x-b.x)
      const toward=b.x>a.x?{right:true}:{left:true}
      let input:Input={}
      if(game.phase==='fight'){
        if(opener<0&&distance<1)opener=0
        if(opener<0)input=toward
        else if(opener<100){
          input=opener<7?{down:true,light:true}:opener<14?{up:true}:opener<26?{light:true}:{heavy:true}
          opener++
        }else if(distance>1.02)input=toward
        else if((a.action==='idle'||a.action==='walk')&&game.frame%4===0)input={heavy:true}
      }
      for(const event of game.step(input))if(event.type==='round'){opener=-1;rounds++}
      const t=game.frame/HZ
      game.fighters.forEach((f,i)=>{
        const view=views[i]
        states.add(f.action)
        const p=motion(f,t,game.fighters[1-i])
        // Transition de référence sur trois images. Pas d'interpolation à
        // la réinitialisation d'une manche, qui est une coupe de caméra.
        if(f.action!==view.action||f.age<view.age){
          view.action=f.action
          view.from=view.last
          if(game.phase==='intro'){
            view.probe=new Probe(f.id)
            view.from=p
          }
        }
        view.age=f.age
        view.last=game.phase!=='intro'&&f.age<3?view.probe.actor.transition(view.from,p,(f.age+1)/4):p
        view.probe.sample(view.last,t,d.name+' · '+game.frame+' · '+f.action+' '+f.age)
        if(f.action==='ko'&&f.age>=KO_FRAMES-2){
          assert.ok(view.probe.actor.joints.head.y<.85,d.name+' · chute inachevée')
        }
      })
    }
    assert.equal(game.phase,'end')
    assert.equal(rounds,2)
    for(const a of ['airPunch','airKick','launch','down','rise','win','ko'] as const)assert.ok(states.has(a),d.name+' · '+a)
  }
})

// Suivre la même chronologie que Director. Les commandes et les événements
// viennent du moteur, y compris les pas où le gel maintient le même âge.
function filmed(game:Combat){
  const views=game.fighters.map((f,i)=>new Animator(actors[f.id],i,0))
  const probes=game.fighters.map(f=>new Probe(f.id))
  let t=0
  const tick=(one:Input={},two:Input={})=>{
    if(!game.freeze||game.phase!=='fight')t+=1/HZ
    const events=game.step(one,two)
    for(const e of events){
      if(e.type!=='hit'&&e.type!=='parry')continue
      const i=e.type==='parry'?1-e.player:e.player
      views[i].contact(e,game.fighters[i],game.fighters[1-i],views[1-i])
    }
    game.fighters.forEach((f,i)=>{
      const view=views[i],before=view.face
      view.update(f,t,1/HZ,0,game.fighters[1-i])
      const context=cast[f.id].name+' · '+game.frame+' · '+f.action+' '+f.age
      probes[i].measure(view.prev!,context,rotationLimit,!!before&&before!==view.face)
      if(f.onGround&&(f.age===0||f.age===19))probes[i].floor(context)
    })
    return events
  }
  return {views,tick,time:()=>t}
}

test('Deux dashes de face et les feintes d’attente laissent de la place aux masques',()=>{
  // Smog avance le col à la 67e image de sa respiration. Oni plonge à la
  // 69e. Varier la date de départ pour couvrir aussi les feintes de Kiba.
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const [rival,r] of cast.entries()){
    const other=new Performer(rival)
    try{
    for(const style of ['idle','guard','low','dash'])for(const wait of [35,59]){
      const game=new Combat({rules,p1:id,p2:rival,mode:'local',intro:false})
      const [a,b]=game.fighters
      const views=[new Animator(actors[id],0,0),new Animator(other,1,0)]
      const context=d.name+' / '+r.name+' · '+style+' · '+wait
      let close=false
      for(let n=-wait;n<(rules===3?11:13);n++){
        const two=style==='dash'?{dash:n===0}:{guard:style!=='idle',down:style==='low'}
        game.step({right:n>=-9,dash:n===0},two)
        const heads=views.map((view,i)=>{
          view.update(game.fighters[i],game.frame/HZ,1/HZ,0,game.fighters[1-i])
          const m=view.hero
          // Copier avant la pose suivante, y compris dans le duel miroir.
          return m.joints.head.clone().applyMatrix4(m.root.matrixWorld)
        })
        if(n<0)continue
        assert.equal(a.action,'dash',context)
        if(style==='dash')assert.equal(b.action,'dash',context)
        if(b.x-a.x<1.25)close=true
        assert.ok(heads[0].distanceTo(heads[1])>.42,context+' · masques confondus au pas '+n)
      }
      assert.ok(close,context+' · approche manquée')
    }
    }finally{other.dispose()}
  }
})

test('La saisie retient le corps puis libère progressivement la tête, y compris au K.-O.',()=>{
  for(const [id,d] of cast.entries())for(const direction of [1,-1]){
    for(const ko of [false,true])for(const down of [false,true]){
      const game=new Combat({p1:(id+3)%4,p2:id,mode:'local',intro:false,wins:1})
      const [a,b]=game.fighters
      a.x=-.465*direction;b.x=.465*direction
      if(ko)b.hp=1
      const {tick,views,time}=filmed(game),m=views[1].hero
      const context=d.name+' · '+(down?'bas':'haut')+' · '+(ko?'K.-O.':'saisie')
      let previous:Vector3|undefined,held=0,received=false
      for(let n=-13;n<26;n++){
        const events=tick(n===0?{heavy:true,right:direction===1,left:direction===-1}:{},{down})
        const head=m.joints.head.clone().applyMatrix4(m.root.matrixWorld)
        const hit=events.some(e=>e.type==='hit'&&e.action==='throw')
        if(hit)received=true
        if(received){
          assert.equal(b.action,ko?'ko':'launch',context)
          const delta=head.distanceTo(previous!)
          if(b.age===0&&!hit){
            held++
            assert.ok(delta<.0001,context+' · gel')
          }
          // Sur le premier pas la racine est déjà montée de près de 9 cm.
          // L’impulsion et le déplié du dos doivent rester deux gestes.
          assert.ok(delta<(b.age===1?.19:.29),context+' · déplacement du masque '+b.age)
          if(b.age===8){
            assert.deepEqual(views[1].prev,motion(b,time()+.56,a),context+' · poursuite en vol')
            break
          }
        }
        previous=head
      }
      assert.ok(received&&b.age===8,context)
      assert.equal(held,ko?0:move(a.id,'throw')!.hits[0].stop,context)
    }
  }
})

test('Un changement de repère conserve le masque, les gants et les deux chaussures',()=>{
  for(const [id,d] of cast.entries()){
    const m=actors[id],f=new Combat({p1:id,p2:0,mode:'local'}).fighters[0]
    for(const action of ['guard','lowGuard','uppercut','super','jump','rise'] as const){
      f.action=action
      f.duration=move(id,action)?.duration??(action==='rise'?13:21)
      f.vy=action==='jump'?6.5:0
      f.onGround=action!=='jump'
      f.y=f.onGround?0:1.28
      for(f.age=0;f.age<f.duration;f.age++){
        const p=motion(f,f.age/HZ),context=d.name+' · '+action+' '+f.age
        m.pose(p,f.age/HZ)
        const before=[m.joints.head,...m.joints.hands,...m.joints.feet].map(v=>v.clone())
        m.pose(oppositePose(p),f.age/HZ)
        const after=[m.joints.head,m.joints.hands[1],m.joints.hands[0],m.joints.feet[1],m.joints.feet[0]]
        for(let i=0;i<before.length;i++){
          before[i].x*=-1
          // Au sol, la ceinture asymétrique de Kiba peut relever le bassin
          // de 27 mm. C'est pour cette période que le pivot est différé.
          const tolerance=action==='rise'&&f.age<6?.03:.001
          assert.ok(Math.hypot(before[i].x-after[i].x,before[i].z-after[i].z)<.001,context+' · axe '+i)
          assert.ok(Math.abs(before[i].y-after[i].y)<tolerance,context+' · hauteur '+i)
        }
      }
    }
  }
})

test('Un franchissement retourne les deux combattants sans inverser genoux et coudes',()=>{
  for(const [id,d] of cast.entries())for(const gap of [1.13,1.66])for(const button of ['','light','heavy']){
    const game=new Combat({p1:id,p2:(id+2)%cast.length,mode:'local',intro:false})
    const [a,b]=game.fighters
    a.x=-gap/2;b.x=gap/2
    const {tick,views}=filmed(game)
    const attack=Math.floor(gap*HZ/(3.94*d.speed))
    const previous:Vector3[][]=[[],[]]
    let turns=0
    for(let n=0;n<56;n++){
      const was=views.map(view=>view.face)
      tick({up:n===0,right:n<38,light:button==='light'&&n===attack,heavy:button==='heavy'&&n===attack},{left:true})
      for(const [side,v] of views.entries()){
        const hero=v.hero
        const points=[hero.joints.head,...hero.joints.hands,...hero.joints.feet]
          .map(point=>point.clone().applyMatrix4(hero.root.matrixWorld))
        if(was[side]&&was[side]!==v.face){
          const before=previous[side]
          for(const [i,j] of [0,2,1,4,3].entries()){
            // Une frappe peut déjà commencer au moment du franchissement.
            // Laisser 45 cm au masque et 70 cm aux extrémités, en projection.
            const x=points[i].x-before[j].x,y=points[i].y-before[j].y
            assert.ok(Math.hypot(x,y)<(i===0?.45:.7),d.name+' · '+button+' · '+side+' · '+n+' · '+i)
          }
          turns|=1<<side
        }
        previous[side]=points
      }
    }
    assert.equal(turns,3,d.name+' · '+button+' · aucun franchissement')
  }
})

test('Après un uppercut esquivé par-dessus, les coudes contournent le plastron',()=>{
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const direction of [1,-1])for(const reaction of ['hit','launch','ko']){
    const game=new Combat({rules,p1:id,p2:id===0?2:0,mode:'local',intro:false,wins:1})
    const [a,b]=game.fighters
    a.x=0
    // Les vitesses en l’air varient. Régler la distance de façon à franchir
    // l’adversaire juste après le début du coup de poing montant.
    b.x=(rules===3?[3.35,2.88,3.075,2.815]:[2.275,1.731,2.08,1.731])[id]*direction
    if(reaction==='ko')a.hp=1
    const forward=direction>0?'right':'left',back=direction>0?'left':'right'
    const {tick,views}=filmed(game)
    const m=views[0].hero
    const context=d.name+' · '+direction+' · '+reaction
    let stages=0
    for(let n=0;n<55;n++){
      tick({[forward]:n<9,guard:n>=9&&n<22,light:n===22,down:n===22},
        {up:n===0,[back]:n<27,[forward]:n>=27&&n<33,light:n===33&&reaction==='hit',heavy:n===31&&reaction!=='hit'})
      if(n===36){
        assert.equal(a.action,'uppercut',context)
        assert.equal(a.facing,direction,context)
      }
      if(a.action!==reaction||a.age>3)continue
      assert.equal(a.facing,-direction,context)
      const inv=m.bones[1].clone().invert()
      for(const i of [4,10]){
        const elbow=m.bind[i].clone().applyMatrix4(m.bones[i]).applyMatrix4(inv).sub(m.bind[0])
        // La mesure se fait dans le repère du thorax, même vu de dos.
        assert.ok((i===4?-1:1)*elbow.x>.26,context+' · coude '+i+' · '+a.age)
      }
      stages|=1<<a.age
    }
    assert.equal(stages,15,context+' · les quatre premiers pas doivent rester visibles')
  }
})

test('Un pivot en garde pose un appui avant de lever le suivant',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:(id+1)%4,p2:id,mode:'local',intro:false})
    const [a,b]=game.fighters
    a.x=-.689;b.x=.689
    const {tick,views}=filmed(game)
    const view=views[1],m=view.hero
    let prior:Vector3[]=[],start=-1,lifted=0
    for(let n=0;n<45;n++){
      const face=view.face
      tick({right:true,up:n===0},{guard:true})
      if(face&&view.face!==face){
        start=n
        prior.reverse()
      }
      const feet=m.joints.feet.map(v=>v.clone().applyMatrix4(m.root.matrixWorld))
      if(start>=0){
        let support=false
        for(const [i,v] of feet.entries()){
          const height=v.y/d.scale-m.bind[8+6*i].y
          if(height>.025)lifted|=1<<i
          if(height<.005&&v.distanceTo(prior[i])<.01)support=true
        }
        assert.ok(support,d.name+' · appui · '+n)
        if(n-start===5)break
      }
      prior=feet
    }
    assert.equal(lifted,3,d.name+' · les deux pieds doivent pivoter')
  }
})

test('Le poing en descente vise le dos du rival penché après le franchissement',()=>{
  for(const [id,d] of cast.entries()){
    const [a,b]=new Combat({p1:id,p2:3,mode:'local',intro:false}).fighters
    a.x=0;a.y=.651;a.vy=-5;a.action='airPunch';a.onGround=false
    a.duration=move(id,a.action)!.duration
    b.x=1.35;b.facing=1;b.action='super';b.age=23
    const probe=new Probe(id),m=probe.actor
    for(a.age=0;a.age<a.duration;a.age++){
      const t=a.age/HZ
      probe.sample(motion(a,t,b),t,d.name+' · poing en descente · '+a.age)
      if(a.age===move(id,a.action)!.hits[0].from){
        const glove=m.joints.hands[1]
        const height=a.y+d.scale*glove.y
        assert.ok(height>1&&height<1.53,d.name+' · hauteur du poing')
        assert.ok(Math.abs(d.scale*glove.x-b.x)<.17,d.name+' · portée du poing')
      }
    }
  }
})

test('La relance suit une chute basse et le deuxième impact du super vise une cible haute',()=>{
  for(const [id,d] of cast.entries()){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    a.x=0;a.action='uppercut'
    const attack=move(id,a.action)!
    a.age=attack.hits[0].from;a.duration=attack.duration
    b.x=.43*(d.body+cast[2].body);b.y=.072;b.onGround=false;b.action='launch'
    const m=actors[id]
    m.pose(motion(a,a.age/HZ,b),a.age/HZ)
    const glove=m.joints.hands[0]
    // À quelques centimètres du sol, le bassin de la cible remonte avant
    // le haut du corps. Le gant doit passer sous l'ancienne ligne d'épaule.
    assert.ok(glove.y*d.scale<1.05&&glove.y*d.scale>.7,d.name+' · relance basse')
    assert.ok(Math.abs(glove.x*d.scale-b.x)<.18,d.name+' · allonge de la relance')
    if(id===0){
      a.action='super'
      const combo=move(id,a.action)!
      a.age=combo.hits[1].from;a.duration=combo.duration
      b.y=1.439
      m.pose(motion(a,a.age/HZ),a.age/HZ)
      const height=m.joints.feet[1].y
      m.pose(motion(a,a.age/HZ,b),a.age/HZ)
      assert.ok(m.joints.feet[1].y>height+.08,'Kiba · deuxième impact en hauteur')
    }
  }
})

test('La relance remonte après le gel sans confondre une chute basse et un saut tardif',()=>{
  for(const [id,d] of cast.entries()){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    a.x=0;a.action='uppercut';a.duration=move(id,'uppercut')!.duration
    b.x=1.174;b.onGround=false;b.action='launch'
    for(const origin of [.035,.4,0]){
      const probe=new Probe(id),heights:number[]=[]
      b.y=origin;b.vy=8.6;b.age=0
      for(a.age=7;a.age<=10;a.age++){
        const t=a.age/HZ
        probe.sample(motion(a,t,b),t,d.name+' · poursuite '+origin+' · '+a.age)
        heights.push(probe.actor.joints.hands[0].y*d.scale)
        b.age++;b.vy-=24.9/HZ;b.y+=b.vy/HZ
      }
      if(origin){
        assert.ok(heights[0]<origin+1.05,d.name+' · relance en chute')
        assert.ok(heights[1]>heights[0]&&heights[1]-heights[0]<.57,d.name+' · remontée progressive')
      }else assert.ok(heights[0]>1.5&&heights[1]>heights[0],d.name+' · pas de replongée après le décollage')
      assert.ok(heights[3]>1.9,d.name+' · bras déployé')
    }
    // Le saut commence sur la dernière partie de la fenêtre active.
    // Il faut conserver l'allonge horizontale du coup déjà parti.
    a.age=10;b.y=.145;b.age=0;b.x=1.353;b.vy=8.6
    actors[id].pose(motion(a,1,b),1)
    assert.ok(actors[id].joints.hands[0].x*d.scale>1.17,d.name+' · saut tardif')
  }
})

test('Le crochet de Smog suit le corps projeté, du ras du sol à la verticale',()=>{
  const [a,b]=new Combat({p1:1,p2:0,mode:'local',intro:false}).fighters
  const attack=move(a.id,'skill')!
  a.x=0;a.action='skill';a.duration=attack.duration
  b.action='launch';b.onGround=false
  for(const high of [false,true]){
    const probe=new Probe(a.id)
    b.x=high?-.018:.923
    b.y=high?1.49:.041
    for(a.age=0;a.age<a.duration;a.age++){
      const t=a.age/HZ
      probe.sample(motion(a,t,b),t,'Smog · crochet · '+b.y+' · '+a.age)
      if(a.age!==attack.hits[1].from)continue
      const {hands,head}=probe.actor.joints
      if(high){
        assert.ok(hands[0].y>head.y+.3&&hands[0].x<.58,'Au-dessus de la tête')
      }else{
        assert.ok(hands[0].y<1.09&&Math.abs(hands[0].x-b.x)<.22,'Sous la garde')
      }
    }
  }
})

test('Le crochet d’Oni suit la diagonale au-dessus des cornes, même après un croisement',()=>{
  const [a,b]=new Combat({p1:3,p2:2,mode:'local',intro:false}).fighters
  const attack=move(a.id,'hook')!
  a.action='hook';a.x=0;a.duration=attack.duration
  b.action='launch';b.onGround=false
  for(const [x,y] of [[-.0073,1.5266],[-.0053,1.4218]]){
    const probe=new Probe(a.id)
    b.x=x;b.y=y
    for(a.age=0;a.age<a.duration;a.age++){
      const t=a.age/HZ
      probe.sample(motion(a,t,b),t,'Oni · crochet diagonal · '+y+' · '+a.age)
      if(a.age!==attack.hits[0].from)continue
      const {hands,head}=probe.actor.joints
      assert.ok(hands[1].y>head.y+.22,'Le gant actif monte au-dessus du crâne')
      assert.ok(hands[1].x<.8&&hands[1].x>.24,'La diagonale reste lisible sur le côté')
    }
  }
})

test('Poing aérien de Kiba, le dégel après croisement conserve la courbe du gant et du regard',()=>{
  // Trajectoires relevées dans le coin droit. Les hauteurs se croisent
  // sous le seuil de séparation dès que le gel de quatre images se termine.
  const [a,b]=new Combat({p1:0,p2:2,mode:'local',intro:false}).fighters
  a.action='airPunch';a.duration=move(a.id,a.action)!.duration
  a.onGround=b.onGround=false;b.action='launch'
  const hero=actors[0],view=new Animator(hero,0,2),probe=new Probe(0)
  let prev:Vector3[]|undefined
  for(let n=0;n<14;n++){
    const k=n<=3?n:n<=7?3:n-4
    a.age=1+k;b.age=k>=3?k-3:12+k
    a.x=k<=3?3.09+.0666*k:3.65
    a.y=[1.24,1.33,1.40,1.48,1.54,1.60,1.65,1.70,1.73,1.76][k]
    b.x=k<=3?3.19+.0233*k:2.833
    b.y=[2.40,2.47,2.52,2.5683,2.58,2.59,2.60,2.60,2.59,2.57][k]
    view.update(a,k/HZ,1/HZ,0,b)
    probe.measure(view.prev!,'Kiba · dégel · '+n)
    const now=[hero.joints.hands[1],hero.joints.head].map(j=>j.clone().applyMatrix4(hero.root.matrixWorld))
    if(n===3)assert.ok(now[0].y>now[1].y+.3,'La main monte au point de contact')
    if(prev&&n>3){
      const held=n<=7
      assert.ok(prev[0].distanceTo(now[0])<(held?.0001:.68),'Distance du poing · '+n)
      assert.ok(prev[1].distanceTo(now[1])<(held?.0001:.38),'Distance du regard · '+n)
    }
    prev=now
  }
})

test('Les trois frappes du super suivent une cible lancée à la verticale',()=>{
  for(const id of [0,1]){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    const attack=move(id,'super')!
    a.x=0;a.action='super';a.duration=attack.duration
    b.x=-.02;b.y=1.55;b.onGround=false;b.action='launch'
    const probe=new Probe(id)
    let impact=0
    for(a.age=0;a.age<a.duration;a.age++){
      const t=a.age/HZ
      const context=cast[id].name+' · super vertical · '+a.age
      probe.sample(motion(a,t,b),t,context)
      if(a.age!==attack.hits[impact]?.from)continue
      const {hands,feet,head}=probe.actor.joints
      if(id===0&&impact===1){
        assert.ok(feet[1].y>1.8&&Math.abs(feet[1].x)<.65,context+' · talon')
      }else{
        const glove=hands[(id===0?impact===0:impact===1)?0:1]
        assert.ok(glove.y>head.y+.28&&Math.abs(glove.x)<.61,context+' · gant')
      }
      impact++
    }
    assert.equal(impact,3)
  }
})

test('Les frappes plongeantes descendent vers une cible qui frôle le sol',()=>{
  for(const [id,action,idx,y,gap] of [
    [1,'airKick',0,1.48,.867],[3,'airPunch',0,.246,1.281],[0,'super',1,0,1.45]
  ] as const){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    const attack=move(id,action)!
    a.x=0;a.y=y;a.onGround=y===0;a.action=action;a.duration=attack.duration
    b.x=gap;b.y=.04;b.action='launch';b.onGround=false
    const probe=new Probe(id)
    for(a.age=0;a.age<=attack.hits[idx].from;a.age++){
      const t=a.age/HZ
      probe.sample(motion(a,t,b),t,cast[id].name+' · '+action+' · '+a.age)
    }
    const {feet,hands}=probe.actor.joints
    const tip=action==='airPunch'?hands[1]:feet[1]
    assert.ok(y+cast[id].scale*tip.y<1.09,action+' · hauteur')
    assert.ok(Math.abs(gap-cast[id].scale*tip.x)<.25,action+' · portée')
  }
})

test('Le pied accompagne une cible haute, debout et au croisement de deux sauts',()=>{
  for(const [id,action,altitude,rise,gap] of [
    [0,'kick',0,1.402,.638],[3,'airKick',1.64,1.154,-.046]
  ] as const){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    const attack=move(id,action)!
    a.x=0;a.y=altitude;a.onGround=altitude===0;a.action=action;a.duration=attack.duration
    b.x=gap;b.y=altitude+rise;b.onGround=false;b.action='jump'
    const probe=new Probe(id)
    for(a.age=0;a.age<=attack.hits[0].from;a.age++){
      const t=a.age/HZ
      probe.sample(motion(a,t,b),t,cast[id].name+' · pied haut · '+a.age)
    }
    const tip=probe.actor.joints.feet[1]
    assert.ok(tip.y*cast[id].scale>rise+.2,action+' · allonge verticale')
    if(gap<0)assert.ok(tip.x<.8,'Le genou reste fléchi au croisement')
  }
})

test('Le genou du pied sauté contourne le thorax quand les deux sauts se croisent',()=>{
  for(const [id,{name,scale}] of cast.entries()){
    const [a,b]=new Combat({p1:id,p2:2,mode:'local',intro:false}).fighters
    a.x=0;a.y=.56;a.vy=-2;a.onGround=false;a.action='airKick';a.duration=move(id,a.action)!.duration
    b.onGround=false;b.action='jump';b.vy=2
    for(const rise of [.74,.82,.94,1.06,1.15,1.26,1.38])for(const gap of [-.35,-.18,-.045,.12,.25,.32,.4,.46,.54,.67]){
      b.x=gap*scale;b.y=a.y+rise*scale
      const probe=new Probe(id),m=probe.actor
      const leg=m.lead<0?6:12
      for(a.age=3;a.age<=15;a.age++){
        const t=a.age/HZ,p=motion(a,t,b),context=name+' · pied en vol · '+[gap,rise,a.age].join(' / ')
        m.duelPose(p,t)
        probe.measure(p,context)
        // Le repère du thorax suit la rotation du combattant. Sa zone
        // rigide s’étend entre 31 et 62 cm au-dessus du bassin.
        const up=new Vector3(0,1,0).transformDirection(m.bones[1])
        const base=m.bind[0].clone().applyMatrix4(m.bones[1])
        const hip=m.bind[leg].clone().applyMatrix4(m.bones[leg])
        const knee=m.bind[leg+1].clone().applyMatrix4(m.bones[leg+1])
        const height=Math.max(.31,Math.min(.62,knee.clone().sub(base).dot(up)))
        assert.ok(base.addScaledVector(up,height).distanceTo(knee)*scale>.3,context+' · genou dans le thorax')
        assert.ok(knee.sub(hip).angleTo(up)>23*Math.PI/180,context+' · cuisse contre le torse')
        if(rise<.78||gap>.65)assert.equal(p.fk[2],motion(a,t).fk[2],context+' · genou hors du croisement')
      }
    }
  }
})

test('Le relevé dans l’autre sens garde la tête du même côté jusqu’à la poussée des deux mains',()=>{
  for(const rules of [2,3] as const){
  const game=new Combat({rules,p1:0,p2:1,mode:'local',intro:false})
  const [a,b]=game.fighters
  a.x=0;b.x=1.01
  const {tick,views}=filmed(game)
  let started=false,turned=false
  for(let n=0;n<(rules===3?84:75);n++){
    tick(n===0?{down:true,light:true}:{right:true,up:a.onGround&&(rules===2||n>=33),heavy:!a.onGround&&a.age>=3})
    if(b.action!=='rise'||b.facing!==1)continue
    if(b.age===0){
      assert.equal(views[1].face,-1)
      started=true
    }
    if(b.age===12){
      assert.equal(views[1].face,1)
      turned=true
    }
  }
  assert.ok(started&&turned)
  }
})

test('Au mur, la séparation est progressive et le poing aérien retrouve la cible sur l’image active',()=>{
  for(const rules of [2,3] as const)for(const contact of [false,true]){
    const game=new Combat({rules,p1:1,p2:contact?0:3,mode:'local',intro:false})
    const [a,b]=game.fighters
    a.x=1.91;b.x=2.92
    const {tick,views}=filmed(game)
    let separated=false,hit=false,previous=a.x
    const hero=views[0].hero
    for(let n=0;n<76;n++){
      const x=a.x
      const events=tick(n===0?{down:true,heavy:true}:
        {right:true,up:n>=27&&a.onGround,light:contact&&!a.onGround&&a.age>=(rules===3?12:3)})
      if(Math.abs(x-a.x)>.8)separated=true
      if(n>50){
        assert.ok(Math.abs(hero.root.position.x-previous)<.34,'Déplacement du bassin à l’image '+n)
        if(events.some(e=>e.type==='hit'&&e.action==='airPunch')){
          hit=true
          assert.equal(hero.root.position.x,a.x)
          assert.equal(views[1].hero.root.position.x,b.x)
        }
      }
      previous=hero.root.position.x
    }
    assert.ok(separated)
    assert.equal(hit,contact)
    assert.equal(hero.root.position.x,a.x)
  }
})

test('La réaction reste sur la même image de contact à 20, 30, 60 et 120 Hz',()=>{
  for(const [id,d] of cast.entries())for(const action of ['hit','launch','ko','stun','parry','block'] as const){
    let standard:Pose|undefined
    for(const fps of [60,30,20,120]){
      const [a,b]=new Combat({p1:id,p2:(id+1)%4,mode:'local',intro:false}).fighters
      const view=new Animator(actors[id],0,0)
      const context=d.name+' · '+action+' · '+fps+' Hz'
      view.update(a,1-1/HZ,1/HZ,0,b)
      a.action=action;a.age=0;a.duration=action==='ko'?KO_FRAMES:17
      if(action==='launch'){a.onGround=false;a.vy=6.2}
      view.update(a,1,1/fps,0,b)
      standard??=view.prev!
      assert.deepEqual(view.prev,standard,context+' · premier rendu')
      view.update(a,1,1/90,0,b)
      assert.deepEqual(view.prev,standard,context+' · temps de pose figé')
      a.age++
      view.update(a,1+1/HZ,1/fps,0,b)
      assert.notDeepEqual(view.prev,standard,context+' · recul')
    }
  }
})

test('Une charge ou une frappe au sol interceptée redresse le buste sur plusieurs pas',()=>{
  // Kiba interrompt l'épaule de Smog et le poing d'Oni avec une onde,
  // ou échange un uppercut avec leur spécial sur la même image active.
  for(const rules of [2,3] as const)for(const [id,gap,at,shot] of [
    [3,2.83,0,true],[1,1.95,-8,true],[3,1.01,11,false],[1,1.01,0,false]
  ] as const)for(const fatal of [false,true]){
    const game=new Combat({rules,p1:id,p2:0,mode:'local',intro:false,wins:1})
    const [a,b]=game.fighters
    a.x=-gap/2;b.x=gap/2
    if(fatal)a.hp=1
    const {tick,views}=filmed(game),m=views[0].hero
    const context=cast[id].name+' · '+(shot?'onde':'échange')+' · '+(fatal?'K.-O.':'relance')
    // En règles 3, l'onde de Kiba garde la cible debout pour le Super.
    const reaction=fatal?'ko':rules===3&&shot?'hit':'launch'
    let previous:Vector3|undefined,seen=0
    for(let n=-13;n<60&&seen<9;n++){
      const freeze=game.freeze
      const events=tick({skill:n===0},n===at?shot?{skill:true}:{down:true,light:true}:{})
      const head=m.joints.head.clone().applyMatrix4(m.root.matrixWorld)
      if(a.action==='launch'||a.action==='ko'||a.action==='hit'){
        if(!seen){
          assert.ok(events.some(e=>e.type==='hit'&&e.player===1),context)
          assert.equal(events.some(e=>e.type==='hit'&&e.player===0),!shot,context)
        }
        assert.equal(a.action,reaction,context)
        // Le mouvement comprend aussi le déplacement vertical de la frappe.
        // Un redressement du torse en un seul pas dépassait ici 80 cm.
        assert.ok(head.distanceTo(previous!)<(freeze?.0001:.6),context+' · image '+a.age)
        if(!freeze)seen++
      }
      previous=head
    }
    assert.equal(seen,9,context)
  }
})

test('La pose du coup fatal reste lisible et la victoire commence au sol',()=>{
  for(const rules of [2,3] as const)for(const [id,d] of cast.entries())for(const air of rules===3?['ground','short','duo']:['ground','duo']){
    const game=new Combat({rules,p1:id,p2:(id+1)%cast.length,mode:'local',intro:false,wins:1})
    const [f,b]=game.fighters
    f.x=-.56;b.x=.56;b.hp=1
    const {tick,views,time}=filmed(game)
    let impact:Pose|undefined,landing=-1
    for(let n=0;n<KO_FRAMES+40&&game.phase!=='end';n++){
      const flight=air!=='ground'
      const events=tick({up:flight&&n===0,heavy:n===(flight?1:0)}, {up:rules===3&&air==='duo'&&n===0})
      if(f.action!=='win')continue
      const p=views[0].prev!
      if(f.age===0){
        assert.ok(events.some(e=>e.type==='hit'&&e.action===(flight?'airKick':'kick')))
        assert.ok(p.fl[0]>.78&&p.fl[1]>.22,d.name+' · dernier coup')
        impact=p
      }
      if(f.age<=4)assert.deepEqual(p,impact,d.name+' · maintien du contact')
      if(f.onGround&&landing<0)landing=f.age
      if(f.age>=20&&!f.onGround)assert.deepEqual(p,motion({...f,action:'fall'},time(),b),d.name+' · descente')
      if(landing>=0&&f.age>=landing+20)assert.deepEqual(p,motion({...f,age:f.age-landing},time(),b),d.name+' · victoire')
    }
    assert.ok(impact&&game.phase==='end')
    assert.ok(air==='short'?landing===10:air==='duo'?landing>20:landing===0,d.name+' · réception')
  }
})

test('Un coup de pied fatal trois pas avant le sol touche encore au rendu à 20 Hz',()=>{
  for(const [id,d] of cast.entries())for(const fps of [20,30,60]){
    const game=new Combat({p1:id,p2:id===0?2:0,mode:'local',intro:false,wins:1})
    const [a,b]=game.fighters
    a.x=-.41;b.x=.41;b.hp=1
    const views=game.fighters.map((f,i)=>new Animator(actors[f.id],i,0))
    const hero=views[0].hero
    const label=d.name+' · '+fps+' Hz'
    let impact=-1
    for(let n=0;n<48;n++){
      const events=game.step({up:n===0,heavy:n===33},{up:n===1,heavy:n===34})
      for(const e of events)if(e.type==='hit'){
        assert.equal(e.action,'airKick')
        impact=game.frame
        views[0].contact(e,a,b,views[1])
      }
      if(game.frame%(HZ/fps))continue
      for(const i of [0,1])views[i].update(game.fighters[i],game.frame/HZ,1/fps,0,game.fighters[1-i])
      // L'image 42 est la première visible après l'impact à 20 Hz. La
      // cheville offensive reste au-dessus du bas de la silhouette adverse.
      if(game.frame===42){
        assert.equal(impact,40)
        assert.equal(a.action,'win')
        assert.ok(!a.onGround&&!b.onGround,label)
        const boot=hero.joints.feet[1].clone().applyMatrix4(hero.root.matrixWorld)
        assert.ok(boot.y>b.y+.19&&boot.x>b.x-.33,label+' · pied en retrait')
      }
    }
    const heel=hero.joints.feet[0].clone().applyMatrix4(hero.root.matrixWorld)
    assert.ok(a.onGround&&heel.y<.19,label+' · retour sur le talon arrière')
  }
})

test('Parade et double K.-O. gardent les frappes de contact durant le gel',()=>{
  for(const parry of [false,true]){
    const game=new Combat({p1:0,p2:3,mode:'local',intro:false,wins:1})
    const [a,b]=game.fighters
    a.x=-.58;b.x=.58;a.hp=b.hp=1
    const {tick,views}=filmed(game)
    for(let n=0;n<5;n++)tick({light:n===0},{light:!parry&&n===0,guard:parry&&n>=3})
    assert.equal(game.phase,'fight')
    assert.ok(game.freeze>0)
    assert.equal(game.overtime,!parry)
    assert.equal(a.action,parry?'stun':'hit')
    assert.equal(b.action,parry?'parry':'hit')
    const poses=views.map(v=>v.prev!)
    const active=parry?[0]:[0,1]
    for(const i of active)assert.ok(poses[i].far[0]>.81)
    while(game.freeze>0){
      tick()
      for(const i of active)assert.deepEqual(views[i].prev,poses[i])
    }
    for(let frame=0;frame<32;frame++)tick()
    for(const view of views)assert.equal(view.last,'idle')
    assert.equal(game.winner,-1)
  }
})

test('Lors d’un échange fatal le coup du perdant reste visible sur le prochain rendu à 20 Hz',()=>{
  const game=new Combat({p1:0,p2:1,mode:'local',intro:false,wins:1})
  const [a,b]=game.fighters
  a.x=-.56;b.x=.56;b.hp=1
  const {tick,views}=filmed(game)
  tick({light:true},{light:true})
  for(let n=0;n<3;n++)tick()
  assert.equal(tick().filter(e=>e.type==='hit').length,2)
  assert.equal(a.action,'win')
  assert.equal(b.action,'ko')
  const impact=views[1].prev!
  assert.ok(impact.far[0]>.81)
  for(let frame=1;frame<=2;frame++){
    tick()
    assert.deepEqual(views[1].prev,impact)
  }
  tick()
  assert.notDeepEqual(views[1].prev,impact)
})

test('Un projectile lointain ou le chrono ne ramènent aucun coup ancien',()=>{
  for(const timeout of [false,true]){
    const game=new Combat({p1:0,p2:2,mode:'local',intro:false,wins:1})
    const [a,b]=game.fighters
    a.x=-3.2;b.x=3.2;b.hp=1
    if(timeout)while(game.time>1)game.step()
    const {views,tick,time}=filmed(game)
    let impact=false
    for(let n=0;n<120&&game.phase==='fight';n++){
      const events=tick({skill:!timeout&&n===0})
      if(events.some(e=>e.type==='hit'))impact=true
    }
    assert.equal(game.phase,'ko')
    assert.equal(game.winner,0)
    assert.equal(impact,!timeout)
    for(let n=0;n<5;n++)tick()
    assert.deepEqual(views[0].prev,motion(a,time(),b))
  }
})
test('Le changement d’épaule conserve les appuis, les mains actives et les optiques dans le ring',()=>{
  let max=0
  for(const [id,d] of cast.entries()){
    const src=new Performer(id),dst=new Performer(id)
    assert.equal(dst.lead,id===0||id===2?-1:1)
    try{
      const combat=new Combat({p1:id,p2:(id+1)%4,mode:'training'})
      for(const facing of [-1,1])for(const action of ['idle','walk','jab','kick','uppercut','guard','super','win'] as Action[]){
        const duration=move(id,action)?.duration??80
        for(let i=0;i<duration;i+=2){
          const t=i/HZ
          const p=motion({...combat.fighters[0],age:i,action,duration},t)
          src.root.scale.set(facing*d.scale,d.scale,d.scale)
          dst.root.scale.setScalar(d.scale)
          src.pose(p,t)
          src.root.updateMatrixWorld()
          dst.duelPose(p,t,0,facing)
          const markers=(m:typeof src)=>[m.joints.head,...m.joints.hands,...m.joints.feet].map(v=>v.clone().applyMatrix4(m.root.matrixWorld))
          const a=markers(src),b=markers(dst)
          for(let j=0;j<a.length;j++){
            const dist=a[j].distanceTo(b[j])
            max=Math.max(dist,max)
            assert.ok(dist<.012,d.name+' · '+action+' · image '+i+' · repère '+j+' · '+dist+' m')
          }
        }
      }
    }finally{src.dispose();dst.dispose()}
  }
  assert.ok(Number.isFinite(max))
})
