// Diagnostic local des quatre livrées. Exemple /?id=1&skins=0,1,2,3&angle=.42
// window.auditDyes() compare les sorties de la galerie et du mannequin en pose A.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {config} from './config.mjs'
const code=`
import * as T from 'three'
import {Performer} from './src/performer'
import {ready,display} from './src/pose'
import {model} from './src/wardrobe'
import {paletteUniforms} from './src/palette'
import {materials,slots} from './src/palette-data'
import {accent} from './src/dyes'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
const gl=renderer.getContext()
function hash(w=innerWidth,h=innerHeight,x=0){
  const px=new Uint8Array(w*h*4)
  gl.readPixels(x,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px)
  let result=2166136261
  for(const v of px)result=Math.imul(result^v,16777619)
  return (result>>>0).toString(16)
}
window.dyes=async query=>{
  const q=new URLSearchParams(query)
  const n=(key,defaultValue=0)=>q.has(key)?Number(q.get(key)):defaultValue
  const list=(key,defaults)=>q.has(key)?q.get(key).split(',').map(Number):defaults
  const skins=list('skins',[0,1,2,3]),heroes=list('ids',[n('id')]),angles=list('angles',[n('angle',0)])
  const pose=q.get('pose')||'rest',t=n('t',1.23)
  await Promise.all(heroes.map(id=>model(id).ready))
  const width=innerWidth,height=innerHeight
  const rows=angles.length*heroes.length,cols=skins.length
  if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height)
  renderer.setClearColor(parseInt(q.get('bg')||'e8e7e6',16))
  const fighters=[]
  const h=n('h',2.8),w=h*width/height*rows/cols
  camera.top=h/2;camera.bottom=-camera.top
  camera.right=w/2;camera.left=-camera.right
  camera.position.set(n('x'),n('y',1.28),6.25)
  camera.updateProjectionMatrix()
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const id=heroes[Math.floor(y/angles.length)],skin=skins[x]
    const f=new Performer(id,q.has('swap')?0:skin),g=model(id).g
    if(q.has('swap')){
      for(const s of [3,0,1,3,2,1,0,3,skin])f.dye(s)
    }
    scene.add(f.root)
    fighters.push(f)
    f.root.rotation.y=angles[y%angles.length]
    f.root.visible=false
    if(pose!=='rest')f.pose(pose==='ready'?ready(t,id):display(t,id),t)
    const uniforms=f.mat.uniforms
    if(q.has('verify')){
      if(uniforms.pigment.value!==paletteUniforms(g,skin).pigment.value)throw Error('Table inadéquate '+id+' / '+skin)
      if(uniforms.pigment.value.length!==slots*12)throw Error('Capacité de la table')
      if(skin>0&&'#'+uniforms.hue.value.getHexString(T.LinearSRGBColorSpace)!==accent(id,skin))throw Error('Accent incohérent '+id+' / '+skin)
      for(let j=0;j<materials[id].length;j++){
        const a=uniforms.pigment.value.subarray(j*12,(j+1)*12)
        if(a.some(v=>!Number.isFinite(v)||v<0)||a[7]>=a[11]||a[11]>1||a[7]<.04)throw Error('Pigments invalides '+id+' / '+skin+' / '+materials[id][j])
      }
    }
  }
  renderer.setScissorTest(true)
  let calls=0,tris=0
  fighters.forEach((f,i)=>{
    const x=i%cols,y=rows-1-Math.floor(i/cols)
    const a=Math.round(x*width/cols),b=Math.round(y*height/rows)
    const c=Math.round((x+1)*width/cols)-a,d=Math.round((y+1)*height/rows)-b
    renderer.setScissor(a,b,c,d)
    renderer.setViewport(a,b,c,d)
    f.root.visible=true
    renderer.render(scene,camera)
    f.root.visible=false
    calls+=renderer.info.render.calls
    tris+=renderer.info.render.triangles
  })
  renderer.setScissorTest(false)
  renderer.setViewport(0,0,width,height)
  const result=q.has('hash')?hash():{cells:fighters.length,calls,tris}
  for(const f of fighters)f.dispose()
  const e=gl.getError()
  if(e)throw Error('WebGL '+e)
  return result
}
window.auditDyes=async (skins='0,1,2,3',swap=false)=>{
  const cases={}
  let count=0
  for(const id of [0,1,2,3])for(const options of ['','angle=3.14159','pose=display','pose=ready&angle=-.5']){
    const names=[]
    for(const skin of skins.split(',')){
      const key=id+'_'+skin+'_'+options
      const result=await window.dyes('id='+id+'&skins='+skin+'&'+options+'&hash&verify'+(swap?'&swap':''))
      cases[key]=result
      if(names.includes(result))throw Error('Livrées identiques '+key+' '+result)
      names.push(result)
      ++count
    }
  }
  return {count,hashes:cases}
}
window.compareDyes=async()=>{
  const direct=await window.auditDyes(),changed=await window.auditDyes('0,1,2,3',true)
  for(const key of Object.keys(direct.hashes)){
    if(direct.hashes[key]!==changed.hashes[key])throw Error('Changement de tenue différent '+key)
  }
  return {frames:direct.count+changed.count,switches:changed.count*9}
}
window.addEventListener('resize',()=>window.dyes(location.search))
window.dyes(location.search).then(()=>document.title='Livrées')
`
const full=process.argv.includes('--full')
const port=full?0:5187
const server=createServer(async(req,res)=>{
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
      res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Chargement</title><style>body{margin:0;overflow:hidden}canvas{display:block}</style><canvas></canvas><script src="/preview.js"></script>')
    }
  }catch(e){res.writeHead(500);res.end(String(e))}
})
await new Promise(r=>server.listen(port,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port
if(!full)console.log('Atelier des livrées',url,process.pid)
else{
  let browser
  try{
    const {chromium}=await import('playwright')
    browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
    const page=await browser.newPage({viewport:{width:490,height:410}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(url)
    await page.waitForFunction(()=>document.title==='Livrées')
    const result=await page.evaluate(()=>window.compareDyes())
    if(errors.length)throw Error(errors.join('\n'))
    console.log(result.frames,'vues comparées,',result.switches,'changements identiques sur les quatre livrées')
  }finally{if(browser)await browser.close();server.close()}
}
