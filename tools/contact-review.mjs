// Échantillonnage CPU du rendu latéral. Les règles de collision restent celles
// de Combat. Aucune fenêtre, ressource distante ou sortie du jeu n'est requise.
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {Matrix4,Quaternion,Vector3} from 'three'
import {config} from './config.mjs'
import {samplePlugins} from './essayage.mjs'

const options=process.argv.slice(2)
if(options.some(x=>!/^--(?:fps=(?:20|30|60)|duel=\d{1,3}|seed=\d{1,8}|extended|skeleton|json)$/.test(x))||
   new Set(options.map(x=>x.split('=')[0])).size!==options.length){
  throw Error('Usage · node tools/contact-review.mjs [--fps=20|30|60] [--duel=0..111] [--seed=n|--extended] [--skeleton] [--json]')
}
const fps=Number(options.find(x=>x.startsWith('--fps='))?.slice(6)??60)
const duel=Number(options.find(x=>x.startsWith('--duel='))?.slice(7)??-1)
const choice=options.find(x=>x.startsWith('--seed='))
const skeleton=options.includes('--skeleton')
const extended=options.includes('--extended')
if(extended&&choice)throw Error('Choisir soit une série précise, soit les huit séries.')
if(skeleton&&fps!==60)throw Error('La revue des articulations demande un échantillonnage à 60 images/s.')
const seeds=extended?[0,91,1234,10072,2643,442,78123,7761]:[Number(choice?.slice(7)??0)]
if(duel>111)throw Error('Choisir un duel entre 0 et 111.')
const entry=await build({
  stdin:{
    resolveDir:fileURLToPath(new URL('../',import.meta.url)),
    contents:[
      "import {Texture,TextureLoader} from 'three'",
      "TextureLoader.prototype.load=()=>new Texture()",
      "export {Combat,HZ,INTRO_FRAMES,move} from './src/combat'",
      "export {Rival} from './src/combat-ai'",
      "export {Animator} from './src/direction'",
      "export {Performer} from './src/performer'",
      "export {model} from './src/wardrobe'"
    ].join('\n')
  },
  define:{document:'testDocument',matchMedia:'testMedia'},
  banner:{js:'const testDocument={getElementById:()=>null}, testMedia=()=>({matches:false})'},
  footer:{js:'//# sourceURL=fangshift-contact-review.js'},
  bundle:true,platform:'node',format:'esm',target:'es2022',write:false,loader:config.loader,plugins:samplePlugins
})
const address='data:text/javascript;base64,'+Buffer.from(entry.outputFiles[0].contents).toString('base64')
const {Combat,Rival,Animator,Performer,model,HZ,INTRO_FRAMES,move}=await import(address)
const actors=[0,1,2,3].map(id=>new Performer(id))
const interval=HZ/fps
const sides=[0,1]
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const mm=x=>Math.round(x*1000)

// L'armure et un échantillon de phalanges suffisent au contour de travail.
// Les tissus et les accessoires pilotés par le shader sont laissés à la revue vidéo.
function prepare(id,stride=7){
  const {rig,position,section,curl,knuckle}=model(id).g.attributes
  const samples=[]
  for(let i=0;i<rig.count;i+=stride){
    const part=section.getX(i)
    if(part>1)continue
    const base=new Vector3().fromBufferAttribute(position,i)
    const close=new Vector3(),arc=new Vector3()
    if(part===1){
      close.fromBufferAttribute(curl,i).multiplyScalar(1.335/800)
      arc.fromBufferAttribute(knuckle,i).multiplyScalar(1.335/2500)
    }
    samples.push({bone:rig.getX(i),other:rig.getY(i),weight:rig.getZ(i)/255,base,close,arc})
  }
  return samples
}
const samples=actors.map(m=>prepare(m.index)),detailed=[]
const point=new Vector3(),other=new Vector3()
const limb=new Float32Array(225),body=new Float32Array(225),target=new Float32Array(225)
const resolution=40
function contactKind(id,action,age){
  if(action==='skill'||action==='super'){
    const {hits}=move(id,action)
    if(hits[0].shot)return
    if(id===1){
      if(age<=hits[0].to)return 'charge'
      return 'poing'
    }
    if(id!==0||action!=='super')return
    return age>=hits[1].from&&age<=hits[1].to?'pied':'poing'
  }
  return action==='kick'||action==='airKick'||action==='sweep'?'pied':'poing'
}
// Un gant en garde ne doit pas valider le contact du bras opposé. Seule
// la saisie admet les deux mains. Les Supers de Kiba et de Smog frappent
// du bras proche avant de terminer avec le bras éloigné de la caméra.
function strikingArm(hero,action,age){
  if(action==='throw')return 0
  const near=action==='uppercut'||action==='cross'||action==='skill'||
    action==='super'&&age<move(hero.index,action).hits[2].from
  return near===(hero.lead>0)?4:10
}
function trace(m,cx,cy,sign,kind,full=false,arm=0){
  const grip=m.mat.uniforms.grip.value
  const bend=4*grip*(1-grip)
  const silhouette=kind?body:target
  silhouette.fill(-Infinity)
  if(kind)limb.fill(-Infinity)
  const points=full?(detailed[m.index]??=prepare(m.index,1)):samples[m.index]
  for(const sample of points){
    const {bone,base,close,arc,weight}=sample
    point.copy(base).addScaledVector(close,grip).addScaledVector(arc,bend)
    if(weight)other.copy(point).applyMatrix4(m.bones[sample.other])
    point.applyMatrix4(m.bones[bone])
    if(weight)point.lerp(other,weight)
    point.applyMatrix4(m.root.matrixWorld)
    const zoom=6.9/(6.9-point.z)
    const x=(point.x-cx)*zoom*sign
    const row=Math.round(((point.y-cy)*zoom+cy)*resolution)+12
    if(row<0||row>=silhouette.length)continue
    if(x>silhouette[row])silhouette[row]=x
    if(!kind)continue
    if(kind==='pied'&&(m.lead<0?bone!==7&&bone!==8:bone!==13&&bone!==14))continue
    if(kind==='poing'&&bone!==4&&bone!==5&&bone!==10&&bone!==11)continue
    if(arm&&bone!==arm&&bone!==arm+1)continue
    if(kind==='charge'&&bone>5&&(bone<9||bone>11))continue
    if(x>limb[row])limb[row]=x
  }
}

// Les profils se font face dans un repère centré sur les deux bassins.
// Une bande fait 25 mm. On mesure aussi la distance entre deux bandes
// distinctes quand la cible passe juste au-dessus ou en dessous du coup.
function gap(profile){
  let nearest=Infinity
  for(let i=0;i<profile.length;i++){
    if(!Number.isFinite(profile[i]))continue
    for(let j=0;j<target.length;j++){
      if(!Number.isFinite(target[j]))continue
      const dy=(j-i)/resolution
      const dx=Math.max(0,-profile[i]-target[j])
      nearest=Math.min(nearest,dx*dx+dy*dy)
      if(!nearest)return 0
    }
  }
  if(!Number.isFinite(nearest))throw Error('Contour vide ou hors de la zone de mesure.')
  return mm(Math.sqrt(nearest))
}

const result={
  fps,seeds,duels:0,steps:0,contacts:0,byMove:{},maxGapMm:0,maxLimbGapMm:0,
  maxRootStepMm:0,largeRootSteps:0,turns:0,maxHeadTurnMm:0,rootOffsets:0,
  errors:0,examples:[]
}
// Ces trois contrôles complémentaires sont destinés aux raccords. Les cornes,
// capuches et rubans restent à inspecter sur les prises de vue en mouvement.
const limits=[[.173,.224,.233],[.196,.237,.248],[.184,.251,.237],[.215,.264,.245]]
const degrees=180/Math.PI
const matrix=new Matrix4(),left=new Matrix4(),right=new Matrix4(),old=new Quaternion()
const geometry=skeleton?actors.map(actor=>{
  const {rig,position,section,curl,knuckle}=model(actor.index).g.attributes
  const soles=[],fingers=[]
  let count=0
  for(let i=0;i<rig.count;i++){
    const bone=rig.getX(i)
    if(i%37===0&&section.getX(i)===0&&rig.getZ(i)===0){
      soles.push({bone,x:position.getX(i),y:position.getY(i),z:position.getZ(i)})
    }
    if((bone===5||bone===11)&&count++%43===0){
      const base=new Vector3().fromBufferAttribute(position,i)
      const close=new Vector3().fromBufferAttribute(curl,i).multiplyScalar(section.getX(i)===1?1.335/800:0)
      const arc=new Vector3().fromBufferAttribute(knuckle,i).multiplyScalar(1.335/2500)
      fingers.push({bone,base,close,arc})
    }
  }
  return {soles,fingers}
}):[]
const joints=skeleton?result.skeleton={
  samples:0,maxTurn:0,maxNeck:0,minMaskRatio:Infinity,minHeightMm:Infinity,errors:0,examples:[]
}:undefined
function inspect(seed,index,game,side,view,prior){
  const actor=view.hero,f=game.fighters[side],bones=actor.bones
  const {soles,fingers}=geometry[actor.index]
  // Après un changement de côté, on compare les mêmes membres physiques.
  if(prior.face&&prior.face!==view.face){
    prior.rot=prior.rot.map((_,j)=>{
      const q=prior.rot[j>=9?j-6:j>=3?j+6:j]
      return new Quaternion(q.x,-q.y,-q.z,q.w)
    })
  }
  let turn=0,at=-1
  for(let j=0;j<bones.length;j++){
    const q=prior.rot[j]??=new Quaternion()
    old.copy(q)
    q.setFromRotationMatrix(matrix.extractRotation(bones[j])).normalize()
    if(!prior.face)continue
    const angle=q.angleTo(old)*degrees
    if(angle>turn){turn=angle;at=j}
  }
  const neck=prior.rot[1].angleTo(prior.rot[2])*degrees
  const [rx,ry,rz]=limits[actor.index]
  const grip=actor.mat.uniforms.grip.value,arc=4*grip*(1-grip)
  matrix.copy(bones[2]).invert()
  left.multiplyMatrices(matrix,bones[5]);right.multiplyMatrices(matrix,bones[11])
  let mask=Infinity,height=Infinity
  for(const sample of fingers){
    point.copy(sample.base).addScaledVector(sample.close,grip).addScaledVector(sample.arc,arc)
      .applyMatrix4(sample.bone===5?left:right).sub(actor.bind[2])
    mask=Math.min(mask,(point.x/rx)**2+(point.y/ry)**2+((point.z-.018)/rz)**2)
  }
  mask=Math.sqrt(mask)
  if(f.y<.31&&f.age<28){
    for(const {bone,x,y,z} of soles){
      const e=bones[bone].elements
      height=Math.min(height,e[1]*x+e[5]*y+e[9]*z+e[13])
    }
    height=f.y+height*actor.d.scale
  }
  joints.samples++
  joints.maxTurn=Math.max(turn,joints.maxTurn)
  joints.maxNeck=Math.max(neck,joints.maxNeck)
  joints.minMaskRatio=Math.min(mask,joints.minMaskRatio)
  joints.minHeightMm=Math.min(mm(height),joints.minHeightMm)
  if(turn>=145||neck>=107||mask<.9||height<-.02){
    result.errors++;joints.errors++
    if(joints.examples.length<20)joints.examples.push({
      seed,duel:index,frame:game.frame,side,id:f.id,action:f.action,age:f.age,at,
      turn:Math.round(turn),neck:Math.round(neck),mask:mask.toFixed(3),
      heightMm:Number.isFinite(height)?mm(height):null
    })
  }
}
function measure(seed,index,game,views,record){
  const {frame,side,action,kind,type,age}=record
  const a=game.fighters[side],b=game.fighters[1-side]
  const lead=views[side].hero,foe=views[1-side].hero
  const sign=a.x<b.x?1:-1,cx=(a.x+b.x)*.5,cy=1.245+Math.max(a.y,b.y)*.49
  const arm=kind==='poing'?strikingArm(lead,action,age):0
  trace(lead,cx,cy,sign,kind,false,arm)
  trace(foe,cx,cy,-sign)
  let gapMm=gap(body),limbMm=gap(limb)
  // Un échantillon peut manquer la pointe d’une semelle. Si les profils
  // sont disjoints, reprendre tous les sommets avant de publier l’écart.
  // Les sommets supplémentaires ne peuvent que réduire cet écart.
  if(gapMm||limbMm){
    trace(lead,cx,cy,sign,kind,true,arm)
    trace(foe,cx,cy,-sign,undefined,true)
    gapMm=gap(body);limbMm=gap(limb)
  }
  const offsetMm=mm(Math.max(Math.abs(lead.root.position.x-a.x),Math.abs(foe.root.position.x-b.x)))
  result.contacts++
  result.maxGapMm=Math.max(result.maxGapMm,gapMm)
  result.maxLimbGapMm=Math.max(result.maxLimbGapMm,limbMm)
  if(offsetMm)result.rootOffsets++
  const counts=result.byMove[action]??={contacts:0,maxGapMm:0,maxLimbGapMm:0}
  counts.contacts++
  counts.maxGapMm=Math.max(counts.maxGapMm,gapMm)
  counts.maxLimbGapMm=Math.max(counts.maxLimbGapMm,limbMm)
  if(gapMm>45||limbMm>105||offsetMm>1)result.errors++
  if((limbMm>45||gapMm>45||offsetMm>1)&&result.examples.length<20){
    result.examples.push({seed,duel:index,frame,display:game.frame,side,id:a.id,foe:b.id,type,action,kind,gapMm,limbMm,offsetMm})
  }
}

function review(seed,index){
  const id=index%4,foe=(id+1+Math.floor(index/4)%3)%4
  const game=new Combat({p1:id,p2:foe,mode:'cpu',difficulty:2,seed:123+seed+31*index+4*id})
  const pilot=new Rival(8192+seed+id+71*index,2)
  const views=game.fighters.map((f,i)=>new Animator(actors[f.id],i,index%4))
  const positions=views.map(()=>({x:0,face:0,head:new Vector3(),rot:[]}))
  let command={},round=0,time=0
  const pending=[]
  while(game.phase!=='end'&&game.frame<7500){
    if(!game.freeze&&game.phase==='fight'){
      const incoming=game.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0}))
      command=pilot.think(...game.fighters,incoming)
    }
    const dt=!game.freeze||game.phase!=='fight'?1/HZ:0
    const ages=game.fighters.map(f=>f.age)
    game.step(command)
    if(round!==game.round){
      time=0
      round=game.round
      for(const i of sides){views[i].reset();positions[i].face=0}
      pilot.reset()
    }
    time+=dt
    for(const event of game.events){
      const {type,action,player}=event
      if(!['hit','block','break','parry'].includes(type))continue
      const side=type==='parry'?1-player:player
      const a=game.fighters[side],b=game.fighters[1-side]
      if(type==='hit'||type==='parry')views[side].contact(event,a,b,views[1-side])
      const age=a.action===action?a.age:ages[side]+1
      const kind=contactKind(a.id,action,age)
      // Les projectiles et les ondes sismiques ont leur propre volume.
      if(kind)pending.push({frame:game.frame,side,type,action,kind,age})
    }
    // Comme Session, résoudre chaque geste à 60 Hz. Si le GPU saute le
    // contact, mesurer ensuite sa première image affichée, souvent en gel.
    const visible=game.frame%interval===0||game.phase==='end'
    const intro=game.phase==='intro'
    for(const i of sides){
      const view=views[i],actor=view.hero,prior=positions[i]
      view.update(game.fighters[i],time,1/HZ,intro?1-smooth(game.phaseFrame/INTRO_FRAMES*1.55):0,
        game.fighters[1-i],intro?game.phaseFrame:undefined,round)
      if(!visible)continue
      const x=actor.root.position.x
      point.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld)
      if(prior.face){
        const delta=mm(Math.abs(prior.x-x))
        result.maxRootStepMm=Math.max(result.maxRootStepMm,delta)
        if(delta>300)result.largeRootSteps++
        if(view.face!==prior.face){
          result.turns++
          result.maxHeadTurnMm=Math.max(result.maxHeadTurnMm,mm(Math.hypot(prior.head.x-point.x,prior.head.y-point.y)))
        }
      }
      prior.head.copy(point)
      prior.x=x
      if(skeleton)inspect(seed,index,game,i,view,prior)
      prior.face=view.face
    }
    if(!visible)continue
    for(const record of pending)measure(seed,index,game,views,record)
    pending.length=0
  }
  if(game.phase!=='end')throw Error('Le duel '+index+' dépasse 7 500 pas.')
  result.duels++
  result.steps+=game.frame
}

try{
  for(const seed of seeds){
    if(duel>=0)review(seed,duel)
    else for(let i=0;i<112;i++)review(seed,i)
  }
  if(!result.contacts)throw Error('Aucun contact direct mesurable.')
  if(options.includes('--json'))console.log(JSON.stringify(result))
  else{
    console.log(result.duels+' duels · '+result.steps+' pas · '+result.contacts+' contacts directs · '+fps+' images/s')
    console.table(result.byMove)
    console.log(result.turns+' pivots · écart maximal de la tête '+result.maxHeadTurnMm+' mm')
    console.log(result.largeRootSteps+' déplacements de plus de 300 mm · maximum '+result.maxRootStepMm+' mm')
    console.log('Écart maximal des silhouettes '+result.maxGapMm+' mm · des frappes '+result.maxLimbGapMm+' mm')
    if(result.examples.length)console.table(result.examples)
    if(joints){
      console.log(joints.samples+' poses · rotation maximale '+joints.maxTurn.toFixed(1)+'° · cou '+joints.maxNeck.toFixed(1)+'°')
      console.log('Marge au masque '+joints.minMaskRatio.toFixed(3)+' rayon · hauteur minimale '+joints.minHeightMm+' mm')
      if(joints.examples.length)console.table(joints.examples)
    }
    console.log(result.errors+' anomalies · '+result.rootOffsets+' décalages de position à l’impact')
  }
  if(result.errors)process.exitCode=1
}finally{
  for(const actor of actors)actor.dispose()
}
