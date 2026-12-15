/** Atelier local des effets. Par exemple /?act=super&id=3&stage=1&t=28
 * t = pas de simulation, spacing = demi-distance, reduced = mouvements réduits.
 * Tests de garde via ?guard=block, ?guard=parry, ?guard=break et de K.-O. via ?ko.
 * ?director utilise la caméra, l'éclairage et les transitions du jeu.
 * ?director&samples=2 simule deux rendus entre les pas, comme un ralenti ×0,5.
 * window.verifyEffects(true), window.verifyTiming() et window.verifyContact()
 * contrôlent respectivement les tampons, les phases des gestes et les ombres.
 * window.verifyFootfalls() contrôle l'interaction avec les quatre sols. */
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {config} from './config.mjs'
const code=`
import * as T from 'three'
import {Effects} from './src/effects'
import {Contact} from './src/contact'
import {Performer} from './src/performer'
import {motion} from './src/motions'
import {model} from './src/wardrobe'
import {Stage} from './src/stage'
import {Combat} from './src/combat'
import {stages,cast} from './src/data'
import {Director} from './src/direction'
import {viewport} from './src/viewport'
import {preferences} from './src/preferences'
import {note} from './src/effects-prelude'

const canvas=document.getElementById('game'),overlay=document.getElementById('fx')
overlay.getContext('2d',{alpha:true,willReadFrequently:true})
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.1,100)
let effects,team=[],stage,contact,director,background=-1,live=0
async function show(query){
  cancelAnimationFrame(live)
  const q=new URLSearchParams(query)
  const n=(name,fallback)=>q.has(name)?Number(q.get(name)):fallback
  const p1=n('id',0),p2=n('other',(p1+1)%4),idx=n('stage',0)
  const action=q.get('act')||'skill',guard=q.get('guard'),pitch=n('y',1.43)
  document.title='Chargement'
  await Promise.all([model(p1).ready,model(p2).ready])
  renderer.setSize(innerWidth,innerHeight)
  overlay.width=innerWidth;overlay.height=innerHeight
  const angle=n('angle',0)*Math.PI/180,z=n('z',6.9),x=n('x',0)
  camera.aspect=innerWidth/innerHeight
  camera.fov=n('fov',30);camera.updateProjectionMatrix()
  camera.position.set(x+Math.sin(angle)*z,pitch,Math.cos(angle)*z)
  camera.lookAt(x,n('target',1.22),0)
  camera.updateMatrixWorld()
  if(director){
    director.dispose()
    director=null
  }else{
    for(const a of team)a.dispose()
    effects?.dispose()
    contact?.dispose()
  }
  const c=new Combat({mode:'local',p1,p2,intro:q.has('intro'),wins:q.has('rematch')?2:1})
  const [a,b]=c.fighters,d=q.has('mirror')?-1:1
  const spacing=n('spacing',action==='throw'?.43:action==='super'?.88:action==='skill'?(p1===3?1.13:p1===1?.92:1.9):.62)
  a.x=-spacing*d;b.x=spacing*d
  a.facing=d;b.facing=-d
  a.meter=b.meter=100
  if(q.has('ko'))b.hp=1
  if(guard==='break')b.guard=1
  if(q.has('director')){
    stage?.dispose()
    stage=null;background=-1
    viewport.ratio=innerWidth/innerHeight
    preferences.reduced=q.has('reduced')
    director=new Director(renderer,idx,c,[n('skin',0),n('alt',0)])
    director.angle=angle
    director.zoom=n('zoom',1)
    director.lift=n('lift',0)
    director.freeX=x
    team=director.team
  }else{
    if(idx!==background){
      stage?.dispose()
      stage=new Stage(scene,idx)
      background=idx
    }
    contact=q.has('noContact')?null:new Contact(scene,idx)
    effects=new Effects(scene,overlay)
    effects.reduced=q.has('reduced')
    team=[new Performer(p1,n('skin',0)),new Performer(p2,n('alt',0))]
    for(const a of team)scene.add(a.root)
  }
  const events=[],step=n('step',1),duration=n('t',22),speed=n('speed',1)
  const samples=Math.max(1,Math.min(8,Math.floor(n('samples',1))))
  let animated=0,rendered=0
  let frame=0,total=0,max=0,cost=0,shadowCost=0,prepare=0
  const check=q.has('check')
  const state=()=>JSON.stringify([c.fighters,c.projectiles,c.stats,c.frame,c.phase,team.map(actor=>actor.joints)])
  function pose(){
    for(let i=0;i<2;i++){
      const actor=team[i],state=c.fighters[i],s=actor.d.scale
      actor.root.position.set(state.x,state.y,0)
      actor.root.scale.set(s*state.facing,s,s)
      actor.pose(motion(state,frame/60),frame/60,state.vx*.12)
    }
  }
  function advance(){
    frame++
    let input={}
    if(action==='airKick'||action==='airPunch'){
      if(frame===1)input.up=true
      if(frame===15)input[action==='airKick'?'heavy':'light']=true
    }else if(action==='light')input.light=true
    else if(c.phase==='fight'&&c.phaseFrame===0){
      if(action==='kick')input.heavy=true
      else if(action==='sweep')input={heavy:true,down:true}
      else if(action==='uppercut')input={light:true,down:true}
      else if(action==='throw')input={heavy:true,[d===1?'right':'left']:true}
      else if(action==='jump')input.up=true
      else if(action==='jab')input.light=true
      else input[action]=true
    }
    const opponent={guard:guard==='parry'?frame>=n('hold',10):!!guard}
    if(frame===1&&q.has('double'))opponent.super=true
    if(!c.freeze||c.phase!=='fight')animated+=1/60
    const list=c.step(input,opponent)
    const before=check&&list.length?state():''
    for(const ev of list){
      events.push(ev.type+' '+ev.action+'@'+frame)
      if(director)director.event(ev)
      else effects.event(ev,c,team)
    }
    if(before&&before!==state())throw Error('État modifié par event à '+frame)
    if(frame%step===0||frame===duration){
      if(director){
        const dt=((frame-1)%step+1)/(60*speed*samples)
        for(let i=0;i<samples;i++){
          director.render(dt,i===0?animated:0)
          rendered++
        }
        animated=0
        return
      }
      pose()
      const joints=check?state():''
      const start=performance.now()
      if(!q.has('noFX'))effects.update(step/(60*speed),c,team,camera)
      cost+=performance.now()-start
      const beforeGround=performance.now()
      contact?.update(q.has('singleShadow')?[team[0]]:q.has('doubleShadow')?[team[0],team[0]]:team,frame/60,camera)
      if(!total)prepare=performance.now()-beforeGround
      else shadowCost+=performance.now()-beforeGround
      total++
      const obj=scene.getObjectByName('Énergie')
      if(obj.visible)max=Math.max(max,obj.geometry.drawRange.count)
      if(check){
        if(joints!==state())throw Error('État modifié par update à '+frame)
        const n=obj.visible?obj.geometry.drawRange.count:0
        const positions=obj.geometry.getAttribute('position')
        if(n>=positions.count||n%3!==0)throw Error('Tampon saturé à '+frame)
        for(let i=0;i<3*n;i++)if(!Number.isFinite(positions.array[i]))throw Error('Position invalide à '+frame)
        const ground=scene.getObjectByName('Appuis')
        if(ground){
          const inputs=ground.material.uniforms
          for(const sample of inputs.sole.value){
            if(!Number.isFinite(sample.x+sample.y+sample.z+sample.w)||sample.z<=0)throw Error('Appui invalide à '+frame)
          }
          for(const child of scene.children)if(child.name==='Ombre portée'){
            const plane=child.material.uniforms.plane.value
            if(!Number.isFinite(plane.x+plane.y+plane.z))throw Error('Projection invalide à '+frame)
          }
        }
      }
    }
  }
  function draw(){
    if(director)return
    stage.update(n('offset',.77)+frame/60,camera)
    renderer.render(scene,camera)
  }
  if(q.has('live')){
    const tick=()=>{advance();if(frame%step===0)draw();live=requestAnimationFrame(tick)}
    tick()
  }else{
    for(let j=0;j<duration;j++)advance()
    draw()
  }
  document.title='Effets '+frame
  if(director)return {events,phase:c.phase,age:a.age,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,rendered}
  const report={events,phase:c.phase,age:a.age,projectiles:c.projectiles.length,calls:renderer.info.render.calls,
    cost:+(cost/total).toFixed(3),maxVertices:max,meshes:renderer.info.memory.geometries,
    prepare:+prepare.toFixed(3),shadows:+(shadowCost/Math.max(1,total-1)).toFixed(4),
    shadowTris:scene.children.reduce((sum,o)=>sum+(o.name==='Ombre portée'?o.geometry.index.count/3:0),0)}
  if(q.has('probe')){
    const g=overlay.getContext('2d')
    const read=()=>g.getImageData(0,0,innerWidth,innerHeight).data
    const data=read(),space=effects.space
    const vertices=space.xyz.slice(0,space.n*3),colors=space.rgba.slice(0,space.n*4)
    const active=effects.bursts.map(b=>({type:b.type,x:b.x,y:b.y,age:b.t,life:b.life}))
    const notes=c.projectiles.map(s=>[s.owner,note(team[s.owner].index,s.id,s.super,s.radius)])
    let coverage=0
    for(let i=3;i<data.length;i+=4)if(data[i]>32)coverage++
    effects.update(0,c,team,camera)
    const still=read()
    const overlayChanged=data.some((v,i)=>Math.abs(v-still[i])>2)
    const geometryChanged=space.n*3!==vertices.length||vertices.some((v,i)=>v!==space.xyz[i])||colors.some((v,i)=>v!==space.rgba[i])
    let signature=2166136261
    for(const channel of colors)signature=Math.imul(signature^channel,16777619)
    const marks=effects.floor.marks.map(m=>[m.x,m.z,m.t])
    report.probe={active,coverage,notes,overlayChanged,geometryChanged,signature,marks}
  }
  if(check){
    effects.dispose()
    contact?.dispose()
    if(scene.getObjectByName('Ombre portée')||scene.getObjectByName('Appuis'))throw Error('Ombre persistante après dispose')
    if(scene.getObjectByName('Énergie'))throw Error('Géométrie persistante après dispose')
    if(q.has('pixels')){
      const rgba=overlay.getContext('2d').getImageData(0,0,innerWidth,innerHeight).data
      if(rgba.some(v=>v!==0))throw Error('Canvas encore visible après dispose')
    }
  }
  return report
}
window.show=show
window.verifyFootfalls=async()=>{
  const gl=renderer.getContext()
  let cases=0,steps=0,maxVertices=0
  const imprints=new Set()
  for(let stage=0;stage<stages.length;stage++)for(let id=0;id<cast.length;id++){
    const common='stage='+stage+'&id='+id+'&spacing=1.44&check'
    const resolution=await show(common+'&act=jump&t=165&probe')
    if(resolution.probe.marks.length)throw Error('Trace persistante '+common)
    const landing=resolution.events.find(e=>e.startsWith('land '))
    if(!landing)throw Error('Réception absente '+common)
    const inputs=[['dash',5],['jump',5],['jump',Number(landing.split('@')[1])+3]]
    if(id===3)inputs.push(['skill',22],['super',29])
    for(const [act,n] of inputs)for(const reduced of [false,true]){
      const q=common+'&act='+act+'&t='+n+'&probe'+(reduced?'&reduced':'')
      const report=await show(q)
      const {marks,signature,overlayChanged,geometryChanged}=report.probe
      if(reduced!==!marks.length||marks.length>6)throw Error('Traces inadéquates '+q)
      if(marks.some(([x,z,t])=>!Number.isFinite(x+z+t)||Math.abs(z)>1.96))throw Error('Appui hors du plan de jeu '+q)
      if(overlayChanged||geometryChanged)throw Error('Dérive à l’arrêt '+q)
      if(id===0&&act==='dash'&&!reduced)imprints.add(signature)
      maxVertices=Math.max(maxVertices,report.maxVertices)
      steps+=n;cases++
    }
  }
  if(imprints.size!==stages.length||gl.getError()!==gl.NO_ERROR)throw Error('Signature des sols')
  return {cases,steps,maxVertices,surfaces:imprints.size}
}
window.verifyTiming=async()=>{
  const gl=renderer.getContext()
  const reports=[]
  const sample=async query=>{
    const r=await show(query+'&probe&check')
    if(r.probe.overlayChanged||r.probe.geometryChanged)throw Error('Pause instable '+query+' '+JSON.stringify(r.probe))
    return r
  }
  for(let id=0;id<4;id++)for(const act of ['skill','super']){
    const special=act==='skill'
    const spacing=(special?[1.9,.92,1.9,1.13]:[.86,1.10,1.30,1.19])[id]
    const base='act='+act+'&stage='+id+'&id='+id+'&spacing='+spacing
    const result=await sample(base+'&t=138')
    const hits=result.events.filter(s=>s.startsWith('hit ')).map(s=>Number(s.split('@')[1]))
    if(!hits.length||result.probe.active.length)throw Error('Séquence non terminée '+base)
    const first=hits[0],last=hits[hits.length-1],charge=special?[9,5,6,11][id]:14
    for(let reduced=0;reduced<2;reduced++){
      const suffix=reduced?'&reduced&mirror&skin=1':''
      const q=base+suffix
      const ready=await sample(q+'&t='+charge)
      const stamp=await sample(q+'&t='+first)
      const finish=await sample(q+'&t='+last)
      const lethal=await sample(q+'&ko&t='+first)
      const hit=lethal.probe.active.find(b=>b.type==='hit')
      const ko=lethal.probe.active.find(b=>b.type==='ko')
      if(!hit||!ko||hit.x!==ko.x||hit.y!==ko.y)throw Error('K.-O. décalé '+JSON.stringify(lethal.probe))
      if(!ready.probe.coverage||!stamp.probe.coverage||!finish.probe.coverage)throw Error('Phase illisible '+q)
      const tail=await sample(q+'&t='+(last+(special?19:id===3?33:28)))
      const fading=tail.probe.active.some(b=>b.type==='hit'&&b.age>=b.life)
      if(fading===!!reduced)throw Error('Dissipation inattendue '+q)
      const slow=await show(q+'&director&samples=2&check&t='+(last+2))
      const impacts=slow.events.filter(s=>s.startsWith('hit ')).map(s=>Number(s.split('@')[1]))
      if(impacts.join()!==hits.join()||slow.rendered!==2*(last+2))throw Error('Ralenti '+q)
      reports.push({id,act,reduced,hits,charge:ready.probe.coverage,impact:stamp.probe.coverage,final:finish.probe.coverage})
    }
  }
  const duel=await sample('act=super&double&id=2&other=2&spacing=3.24&t=32')
  for(const side of [0,1]){
    const notes=duel.probe.notes.filter(row=>row[0]===side).map(row=>row[1])
    if(notes.join()!=='1,2,3,4')throw Error('Fréquences du miroir '+JSON.stringify(duel.probe.notes))
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Erreur GL')
  return reports
}
// Sur une même pose, la superposition de deux projections identiques doit
// produire les mêmes pixels que la première projection seule.
window.verifyContact=async()=>{
  const gl=renderer.getContext()
  const read=async q=>{
    await show(q)
    const data=new Uint8Array(canvas.width*canvas.height*4)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
    return data
  }
  const results=[]
  for(let stage=0;stage<stages.length;stage++){
    const query='stage='+stage+'&id='+(stage%cast.length)+'&act=rest&t=13&spacing=1.28&angle='+[-25,0,25,-31][stage%4]+'&y=2.26'
    const off=await read(query+'&noContact'),one=await read(query+'&singleShadow'),two=await read(query+'&doubleShadow')
    let pixels=0,overlap=0,maxDelta=0
    for(let i=0;i<one.length;i+=4){
      const shade=Math.abs(one[i]-off[i])+Math.abs(one[i+1]-off[i+1])+Math.abs(one[i+2]-off[i+2])
      const delta=Math.abs(two[i]-one[i])+Math.abs(two[i+1]-one[i+1])+Math.abs(two[i+2]-one[i+2])
      if(shade>3)pixels++
      if(delta>3)overlap++
      maxDelta=Math.max(maxDelta,delta)
    }
    if(!pixels||overlap>pixels*.005)throw Error('Couverture inattendue '+JSON.stringify({stage,pixels,overlap,maxDelta}))
    results.push({stage,pixels,overlap,maxDelta})
  }
  return results
}
window.verifyEffects=async(stress=false)=>{
  const moves=['jab','light','kick','uppercut','throw','sweep','airPunch','airKick','jump','dash','skill','super']
  const events=new Set(),queries=[]
  for(let id=0;id<cast.length;id++){
    for(const act of moves)queries.push('act='+act+'&id='+id+'&stage='+id%stages.length+'&t=84')
    for(const step of [1,2,3,4]){
      queries.push('act=super&id='+id+'&t=96&step='+step+'&double&other='+id+'&spacing='+(id===2?3.5:1))
    }
    queries.push('act=super&id='+id+'&t=39&skin=1&mirror&angle=-24&stage=1&reduced')
    queries.push('act=kick&id='+id+'&ko&t=41&angle=24&stage=2')
    if(stress)for(let other=0;other<cast.length;other++){
      for(const spacing of [.7,1.3,3.55])for(const speed of [1,2,3]){
        queries.push('act=super&double&t=95&id='+id+'&other='+other+'&spacing='+spacing+'&speed='+speed+'&step='+(speed===3?3:1))
      }
    }
  }
  for(const guard of ['block','parry','break'])queries.push('act=kick&guard='+guard+'&t=22')
  queries.push('act=kick&ko&intro&t=243','act=kick&ko&rematch&t=143')
  queries.push('act=super&id=2&other=2&double&t=64&speed=2&step=2&spacing=3.62')
  queries.push('act=super&id=2&other=2&double&t=64&speed=2&step=1&spacing=3.62')
  queries.push('act=super&id=2&other=2&double&t=33&pixels&spacing=3')
  let max=0,steps=0,maxMeshes=0
  for(const query of queries){
    const info=await show(query+'&check')
    steps+=Number(new URLSearchParams(query).get('t'))
    max=Math.max(max,info.maxVertices)
    maxMeshes=Math.max(maxMeshes,info.meshes)
    for(const e of info.events)events.add(e.split(' ')[0])
  }
  for(const name of ['round','fight','swing','hit','parry','block','break','jump','dash','land','super','ko','projectile','end']){
    if(!events.has(name))throw Error('Événement non rencontré '+name)
  }
  return {cases:queries.length,steps,events:[...events],maxVertices:max,maxMeshes}
}
window.addEventListener('resize',()=>show(location.search))
show(location.search).then(r=>console.log(JSON.stringify(r)))
`
const port=5187
createServer(async(req,res)=>{
  try{
    if(req.url.startsWith('/preview.js')){
      const result=await build({...config,entryPoints:[],stdin:{contents:code,resolveDir:process.cwd()},write:false})
      res.setHeader('content-type','text/javascript;charset=utf-8')
      res.end(result.outputFiles[0].contents)
    }else if(req.url==='/favicon.ico'){
      res.writeHead(204)
      res.end()
    }else{
      res.setHeader('Content-Type','text/html;charset=utf-8')
      res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Chargement</title><style>body{margin:0;overflow:hidden;background:#222}canvas{position:absolute;inset:0}</style><canvas id="game"></canvas><canvas id="fx"></canvas><script src="/preview.js"></script>')
    }
  }catch(e){res.writeHead(500);res.end(String(e))}
}).listen(port,'127.0.0.1',()=>console.log('Atelier des effets http://127.0.0.1:'+port,process.pid))
