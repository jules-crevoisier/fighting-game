// Atelier local des arènes, par exemple /?i=3&t=7.6&battle&a=0&b=3&angle=25
// window.auditStages({quality:0}) teste le catalogue à la résolution de la
// page. window.verifyImpulse() compare le même cadre avec et sans réaction.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {config} from './config.mjs'
const code=`
import * as T from 'three'
import {Stage} from './src/stage'
import {Painting} from './src/stage-kit'
import {Performer} from './src/performer'
import {ready} from './src/pose'
import {Contact} from './src/contact'
import {model} from './src/wardrobe'
import {stages} from './src/data'
import {preferences} from './src/preferences'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),alpha:true,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.08,128)
let stage,contact,fighters=[],live=0
function clear(){
  cancelAnimationFrame(live)
  for(const f of fighters)f.dispose()
  fighters=[]
  contact?.dispose()
  contact=null
  stage?.dispose()
  stage=null
}
function frame(q,time) {
  const num=(key,fallback)=>q.has(key)?Number(q.get(key)):fallback
  if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==innerHeight)renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.fov=num('fov',30)
  camera.updateProjectionMatrix()
  const x=num('x',0),y=num('y',1.43),z=num('z',6.9),angle=num('angle',0)*Math.PI/180
  camera.position.set(x+Math.sin(angle)*z,y,Math.cos(angle)*z)
  camera.lookAt(x,num('target',1.22),0)
  camera.updateMatrixWorld()
  fighters.forEach(f=>f.pose(ready(time,f.index),time))
  contact?.update(fighters,time,camera)
  stage.update(time,camera)
  fighters.forEach(f=>Stage.illuminate(f,stage))
  renderer.render(scene,camera)
}
window.stageView=async query=>{
  clear()
  const q=new URLSearchParams(query)
  const id=Number(q.get('i')||0)
  preferences.quality=Number(q.get('quality')||1)
  preferences.reduced=q.has('reduced')
  const start=performance.now()
  const instance=stage=new Stage(scene,id)
  if(q.has('relay')){
    stage.relay('#'+(q.get('relay')||'ff3269'),!q.has('pulse'))
    stage.update(Number(q.get('t')||0)-Number(q.get('age')||0),camera)
  }
  const generation=performance.now()-start
  if(q.has('battle')){
    const heroes=[Number(q.get('a')||0),Number(q.get('b')||0)]
    await Promise.all(heroes.map(id=>model(id).ready))
    if(instance!==stage)return
    fighters=heroes.map((id,i)=>{
      const s=i===0?-1:1
      const f=new Performer(id,i?Number(q.get('skin')||0):Number(q.get('first')||0))
      scene.add(f.root)
      f.root.position.x=s*Number(q.get('spacing')||1.35)+Number(q.get('x')||0)
      f.root.scale.set(-s*f.d.scale,f.d.scale,f.d.scale)
      return f
    })
    contact=new Contact(scene,id)
  }
  const initial=performance.now()
  if(q.has('pulse')){
    const when=Number(q.get('t')||0)-Number(q.get('pulse')||.23)
    stage.event({type:'ko',player:0,x:Number(q.get('hitx')||0)},{fighters:[{facing:1}],winner:0,wins:[2,0],target:2})
    stage.update(when,camera)
  }
  function paint(){
    frame(q,q.has('t')?Number(q.get('t')):(performance.now()-initial)/1000)
    if(!q.has('t'))live=requestAnimationFrame(paint)
  }
  paint()
  document.title=stages[id].name
  return {id,generation:+generation.toFixed(2),draws:renderer.info.render.calls,tris:renderer.info.render.triangles,
    textures:renderer.info.memory.textures,meshes:renderer.info.memory.geometries}
}
// Simuler une nouvelle demande de pixels sans perdre le contexte utilisé
// par les contrôles suivants. La mise à jour en place de mipmaps existantes
// peut arrondir légèrement différemment du premier transfert.
window.verifyPaintings=async()=>{
  const gl=renderer.getContext(),reports=[]
  const capture=()=>{
    const data=new Uint8Array(4*innerWidth*innerHeight)
    gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Erreur GL')
    return data
  }
  try{
    for(let id=0;id<stages.length;id++)for(const quality of [0,1]){
      const query='i='+id+'&t=7.14&quality='+quality+'&angle=27&x=1.5&y=2.3'
      await window.stageView(query)
      const maps=[]
      scene.traverse(obj=>{
        const map=obj.material?.map
        if(map instanceof Painting)maps.push(map)
      })
      if(maps.length!==2)throw Error('Peintures manquantes')
      const before=capture()
      const previous=maps.map(m=>m.source.data)
      const check=()=>{
        for(const m of maps){
          if(m.source.data.width||m.source.data.height)throw Error('Source encore en mémoire')
          if(m.width!==(quality?2560:1600)||m.height!==(quality?1024:640))throw Error('Mauvaises dimensions')
        }
      }
      check()
      frame(new URLSearchParams(query),7.14)
      check()
      if(maps.some((m,i)=>m.source.data!==previous[i]))throw Error('Source redessinée en cours de jeu')
      for(const m of maps)m.needsUpdate=true
      frame(new URLSearchParams(query),7.14)
      check()
      if(maps.some((m,i)=>m.source.data===previous[i]))throw Error('Source non restaurée')
      const after=capture()
      let peak=0,error=0
      for(let i=0;i<before.length;i++){
        const d=Math.abs(after[i]-before[i])
        peak=Math.max(peak,d)
        error+=d
      }
      if(peak>3||error>before.length*.05)throw Error('Différence après restauration '+id)
      reports.push({id,quality,peak,released:maps.reduce((n,m)=>n+m.width*m.height*4,0)})
    }
    return reports
  }finally{clear()}
}
// Contrôle des positions mises à jour, des arêtes à l'écran et des ressources
// libérées lors des changements de scène. Les ressources déjà en cache des
// personnages ne font pas partie de la mesure.
window.auditStages=async({quality=1,reduced=false}={})=>{
  clear()
  const gl=renderer.getContext()
  const baseline={...renderer.info.memory},reports=[]
  for(let id=0;id<stages.length;id++){
    const report=await window.stageView('i='+id+'&t=1&quality='+quality+(reduced?'&reduced':''))
    report.textures-=baseline.textures
    report.meshes-=baseline.geometries
    report.gaps=0
    report.vertices=0
    let bytes=0
    const maps=new Set()
    scene.traverse(obj=>{
      if(!obj.geometry)return
      const g=obj.geometry,n=g.attributes.position.count
      report.vertices+=n
      bytes+=g.index?.array.byteLength||0
      const map=obj.material.map
      if(map&&!maps.has(map)){
        maps.add(map)
        bytes+=map.width*map.height*4*4/3
      }
      for(const attr of Object.values(g.attributes)){
        if(attr.count!==n||attr.array.some(v=>!Number.isFinite(v)))throw Error('Attribut invalide '+obj.name)
        bytes+=attr.array.byteLength
      }
      if(g.index?.array.some(i=>i<0||i>=n))throw Error('Index invalide '+obj.name)
    })
    report.estMiB=+(bytes/1048576).toFixed(2)
    const pixels=new Uint8Array(innerWidth*innerHeight*4)
    for(const angle of [-40,-30,-16,0,16,30,40]){
      for(const x of [-2.7,2.7])for(const y of [.6,2.4]){
        frame(new URLSearchParams('angle='+angle+'&x='+x+'&y='+y+'&z='+(y===.6?5.8:9.1)),angle+59.5+y)
        gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let gaps=0
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]<204)gaps++
        report.gaps=Math.max(gaps,report.gaps)
        if(gaps>0)throw Error('Pixels sans décor '+JSON.stringify({id,angle,x,y,gaps}))
      }
    }
    const start=performance.now()
    for(let i=0;i<480;i++)stage.update(i/60,camera)
    report.updateMs=+((performance.now()-start)/480).toFixed(4)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Erreur GL '+id)
    clear()
    if(scene.children.length||renderer.info.memory.geometries!==baseline.geometries||renderer.info.memory.textures!==baseline.textures)
      throw Error('Ressources non libérées pour '+stages[id].name)
    reports.push(report)
  }
  return reports
}
window.verifyImpulse=async()=>{
  clear()
  const gl=renderer.getContext()
  const capture=()=>{
    const p=new Uint8Array(4*innerWidth*innerHeight)
    gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Erreur GL')
    return p
  }
  const diff=(a,b)=>{
    let count=0
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>6)count++
    }
    return count
  }
  const reports=[]
  for(let id=0;id<stages.length;id++){
    const query='i='+id+'&z=7.95&y=1.79'
    const q=new URLSearchParams(query)
    await window.stageView(query+'&t=5.81')
    const normal=capture()
    frame(q,6.27)
    const travel=diff(normal,capture())
    frame(q,5.81)
    const repeat=diff(normal,capture())
    await window.stageView(query+'&t=5.81&pulse=.26')
    const wave=diff(normal,capture())
    await window.stageView(query+'&t=2.41&reduced')
    const frozen=capture()
    stage.event({type:'ko',player:0,x:0},{fighters:[{facing:1}]})
    frame(q,8.56)
    frame(q,8.77)
    const drift=diff(frozen,capture())
    const report={id,travel,repeat,wave,drift}
    if(!travel||!wave||repeat||drift)throw Error('Animation '+JSON.stringify(report))
    clear()
    reports.push(report)
  }
  return reports
}
window.verifyRelay=async()=>{
  clear()
  const gl=renderer.getContext(),initial={...renderer.info.memory},reports=[]
  const capture=()=>{
    const data=new Uint8Array(4*innerWidth*innerHeight)
    gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Erreur GL')
    return data
  }
  const diff=(a,b)=>a.reduce((n,x,i)=>n+(Math.abs(x-b[i])>3?1:0),0)
  for(let id=0;id<stages.length;id++)for(const reduced of [false,true]){
    const query='i='+id+'&t=7.23'+(reduced?'&reduced':'')
    const q=new URLSearchParams(query)
    const {draws}=await window.stageView(query)
    const original=capture()
    stage.relay('#ff3263',id===3)
    frame(q,7.23)
    const cue=stage.motion.relay
    const armed=renderer.info.render.calls
    if(id!==3){
      if(armed!==draws||diff(original,capture()))throw Error('Relais avant victoire')
      for(const [winner,wins] of [[1,[0,2]],[0,[1,1]],[0,[2,1]]]){
        stage.event({type:'ko',player:winner,x:0},{fighters:[{facing:1},{facing:-1}],winner,wins,target:2})
        frame(q,7.23)
        if(cue.active!==(wins[0]===2))throw Error('Mauvais relais '+id)
      }
    }
    frame(q,8.71)
    const open=capture(),end=renderer.info.render.calls
    if(!cue.active||cue.level<.99||!diff(original,open))throw Error('Relais inactif '+id)
    frame(q,9.12)
    const travel=diff(open,capture())
    if(reduced?travel!==0:travel===0)throw Error('Animation du relais '+id)
    scene.traverse(obj=>{
      if(!obj.geometry)return
      const {geometry:g}=obj
      for(const attr of Object.values(g.attributes)){
        if(attr.count!==g.attributes.position.count||attr.array.some(v=>!Number.isFinite(v)))throw Error('Attribut invalide '+obj.name)
      }
    })
    clear()
    if(scene.children.length||renderer.info.memory.geometries!==initial.geometries||renderer.info.memory.textures!==initial.textures)throw Error('Ressources du relais '+id)
    reports.push({id,reduced,draws,armed,end,travel})
  }
  return reports
}
window.stageView(location.search).then(report=>console.log(JSON.stringify(report)))
window.addEventListener('resize',()=>window.stageView(location.search))
`
const port=5187
createServer(async(req,res)=>{
  try{
    if(req.url.startsWith('/preview.js')){
      const result=await build({...config,entryPoints:[],stdin:{contents:code,resolveDir:process.cwd()},write:false})
      res.setHeader('content-type','text/javascript;charset=utf-8');res.end(result.outputFiles[0].contents)
    }else if(req.url==='/favicon.ico'){res.writeHead(204);res.end()}
    else { res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Stages</title><body style="margin:0;overflow:hidden;background:#222"><canvas></canvas><script src="/preview.js"></script>') }
  }catch(e){res.writeHead(500);res.end(String(e))}
}).listen(port,'127.0.0.1',()=>console.log('Stage audit http://127.0.0.1:'+port,process.pid))
