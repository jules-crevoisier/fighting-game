/**
 * node --import tsx tests/shadows-review.mjs [--full]
 * FANGSHIFT_TRIAL=1 pour les modèles d'essayage. Tous les contrôles,
 * y compris les exports PNG, restent en mémoire et hors du jeu lancé.
 * --full vérifie chaque arène aux trois qualités, les quatre planches
 * du Studio et les quatre gros plans.
 */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {config} from '../tools/config.mjs'
import {samplePlugins} from '../tools/essayage.mjs'
import {versus} from './scrubber-fixtures.ts'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const full=process.argv.includes('--full')
const code=`
import * as T from 'three'
import {Combat} from './src/combat'
import {Director} from './src/direction'
import {Theatre} from './src/theatre'
import {Hud} from './src/hud'
import {playbackOptions} from './src/career-replay'
import {fx,resize} from './src/viewport'
import {styling} from './src/styling'
import {model} from './src/wardrobe'
import {Performer} from './src/performer'
import {wear} from './src/lookbook'
import {Exhibit} from './src/exhibit'
import {SelfShadow} from './src/self-shadow'
import {preferences as pref} from './src/preferences'

const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true})
const gl=renderer.getContext()
const passes=[]
const draw=renderer.render.bind(renderer)
renderer.render=(...args)=>{
  const target=renderer.getRenderTarget()
  if(target?.depthTexture?.compareFunction===T.LessEqualCompare)passes.push(target.height)
  return draw(...args)
}
document.querySelector('#boot').remove()
pref.quality=1;pref.reduced=false
resize(renderer)
window.ready=Promise.all([styling(),...[0,1,2,3].map(id=>model(id).ready)])
const check=(condition,text)=>{if(!condition)throw Error(text)}
const pixels=()=>{
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,out=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out)
  check(gl.getError()===gl.NO_ERROR,'Erreur WebGL')
  return out
}
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])

// Isoler l'émission avec les vrais masques du fragment. Aucune retouche
// des textures, des formes ou des sources du shader sur disque.
window.costumes=()=>{
  const scene=new T.Scene(),shadow=new SelfShadow()
  const w=728,h=450,y=2.08
  renderer.setSize(w,h,false)
  const camera=new T.OrthographicCamera(-.38*w/h,.38*w/h,.38,-.38,.08,128)
  let lamps=0
  for(let id=0;id<4;id++){
    const actor=new Performer(id,0),u=actor.mat.uniforms
    const aim=id===3?2.16:y
    camera.position.set(0,aim-.17,8);camera.lookAt(0,aim,0)
    camera.updateMatrixWorld()
    scene.add(actor.root)
    actor.root.rotation.y=-.117
    wear(actor,3.15,1)
    actor.mat.fragmentShader=actor.mat.fragmentShader.replace('gl_FragColor=vec4(finalColor,1.);',
      'gl_FragColor=flash<-.5?vec4(light,lamp,0.,1.):vec4(finalColor,1.);')
    const solo=()=>shadow.solo(renderer,actor,camera,.76,0,aim)
    const frame=()=>{renderer.render(scene,camera);return pixels()}
    u.flash.value=-1
    const regions=frame()
    u.flash.value=0
    check(regions.some((v,i)=>i%4===1&&v>246),'Masque lumineux absent de '+id)
    passes.length=0
    for(let skin=0;skin<4;skin++){
      actor.dye(skin)
      u.shadeOpts.value.x=0
      const a=frame()
      solo()
      const b=frame()
      let changed=0
      for(let i=0;i<a.length;i+=4){
        check(a[i+3]===b[i+3],'La projection épaissit le contour')
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(d>3)changed++
        if(regions[i+1]>246||regions[i]>232){
          lamps++
          check(d<=1,'Modification de la lumière du masque '+id+' / '+skin)
        }
      }
      check(changed>350,'Projection absente de '+id+' / '+skin)
      solo()
      check(same(b,frame()),'Cache instable')
    }
    check(same(passes,[512]),'La teinte seule invalide la profondeur')
    u.clay.value=1
    const clay=frame()
    solo()
    check(u.shadeOpts.value.x>0&&same(clay,frame()),'Instabilité du relief sur la vue argile')
    u.shadeOpts.value.x=0
    check(!same(clay,frame()),'Les ombres ne suivent pas la sculpture')
    solo()
    check(same(clay,frame())&&same(passes,[512]),'Le passage en argile invalide la profondeur')
    u.clay.value=0
    u.fingersB.value.z+=.09;solo()
    u.opening.value.x+=.04;solo()
    u.expression.value.y-=.03;solo()
    check(same(passes,[512,512,512,512]),'Main, manche ou expression non prise en compte')
    actor.dispose()
  }
  shadow.dispose()
  resize(renderer)
  return lamps
}

// La passerelle native de test ne crée aucun fichier.
let png=0
window.FangshiftAndroid={savePng(name,url){
  check(url.startsWith('data:image/png;base64,')&&url.length>30000,'Capture vide')
  png++
  window.dispatchEvent(new CustomEvent('androidpng',{detail:{status:'saved',name}}))
  return true
}}
const copy=document.createElement('canvas'),probe=copy.getContext('2d',{willReadFrequently:true})
function ink(){
  // Ne pas faire basculer le canevas animé de Chrome vers un tracé CPU
  // en l'interrogeant par getImageData plusieurs fois par seconde.
  copy.width=fx.width;copy.height=fx.height
  probe.drawImage(fx,0,0)
  return probe.getImageData(0,0,fx.width,fx.height).data
}
const size=()=>[renderer.domElement.width,renderer.domElement.height,fx.width,fx.height,
  renderer.getScissorTest(),...renderer.getViewport(new T.Vector4()).toArray(),renderer.autoClear]
const snap=(id,fn)=>{
  const count=png,w=size()
  passes.length=0
  fn()
  check(count+1===png,id+' · export absent')
  check(passes.includes(768),id+' · projection de 768 absente')
  check(renderer.getRenderTarget()===null&&same(w,size()),id+' · état WebGL non restauré')
}
window.studio=async(id,full)=>{
  const view=new Exhibit(renderer,id,0)
  await model(id).ready
  pref.reduced=true
  let shots=0
  for(const sheet of full?[false,true]:[id%2===0]){
    view.sheet=sheet;view.reset()
    if(!sheet)view.closeup()
    view.clean=true
    view.draw(0,true)
    const before=pixels()
    snap('Studio '+id,()=>view.save(()=>{}))
    view.draw(0,true)
    check(same(before,pixels()),'Retour du Studio '+id)
    check(passes.at(-1)===(pref.quality===0?384:512),'Qualité non restaurée au Studio')
    shots++
  }
  view.dispose()
  pref.reduced=false
  return shots
}
window.theatre=(film,stage,quality)=>{
  pref.quality=quality;resize(renderer)
  const c=new Combat(playbackOptions(film))
  const hud=new Hud({mode:film.mode,hero:film.hero,rival:film.opponent,stage},0,c,true,false,film.skins)
  const d=new Director(renderer,stage,c,film.skins)
  const t=new Theatre(film,d,hud,renderer,events=>{for(const e of events){hud.event(e,c);d.event(e)}})
  const deck=t.deck
  deck.prepare(deck.length)
  const cue=deck.marks.find(m=>m.type==='super'&&m.portrait)?.frame
  const ko=deck.marks.find(m=>m.type==='ko')?.frame
  check(cue&&ko,'Le duel témoin requiert un Super et un K.-O.')
  const state=()=>[deck.frame,c.clock,c.phase,c.phaseFrame,deck.time,deck.elapsed,d.elapsed,d.actionTime,
    t.held,t.rate,d.inspect,d.cleanPlate,d.zoom,d.freeX,d.lift,d.angle,
    ...[0,1].flatMap(i=>[...d.screenCamera(i).matrixWorld.elements,...d.screenCamera(i).projectionMatrix.elements]),
    ...d.team.flatMap(f=>[...f.root.matrixWorld.elements,...f.bones.flatMap(b=>b.elements)])]
  let shots=0
  for(const [n,manual=false,quiet=false] of [
    [16],[58],[cue+3],[cue+18],[cue+18,true],[cue+18,true,true],[ko+6],[deck.length-3]
  ]){
    if(d.inspect!==manual)t.command('orbit')
    if(manual){d.zoom=.647;d.freeX=.358;d.lift=.26;d.angle=-.516}
    if(d.cleanPlate!==quiet)t.command('fx')
    t.go(n);t.tick(0)
    const before=state(),surface=pixels(),overlay=ink()
    const label='Arène '+stage+' · image '+n
    if(manual)check(overlay.some(v=>v>0)!==quiet,label+' · interrupteur des effets')
    snap(label,()=>t.command('print',()=>{}))
    check(same(before,state()),label+' · caméra, pose ou horloge')
    check(same(surface,pixels()),label+' · image différente au retour')
    check(same(overlay,ink()),label+' · lavis différent au retour')
    check(passes.at(-1)===(manual?512:[192,256,320][quality]),label+' · qualité non restaurée')
    shots++
  }
  d.dispose()
  return shots
}
`
const {outputFiles}=await build({...config,write:false,plugins:samplePlugins,entryPoints:[],
  stdin:{contents:code,resolveDir:process.cwd(),loader:'ts'}})
const html=await readFile('index.html','utf-8')
const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
try{
  const page=await browser.newPage({viewport:{width:728,height:344},isMobile:true,hasTouch:true})
  const faults=[]
  page.on('console',m=>{if(m.type()==='error'||(m.type()==='warning'&&m.text().includes('WebGL')))faults.push(m.text())})
  page.on('pageerror',err=>faults.push(err.message))
  await page.setContent(html.replace(/<script[^>]*>.*?<\/script>/g,'').replace(/<link[^>]*>/g,''))
  await page.addScriptTag({content:outputFiles[0].text})
  await page.evaluate(()=>window.ready)
  const run=async(name,...args)=>{
    const value=await page.evaluate(([n,a])=>window[n](...a),[name,args])
    assert.deepEqual(faults,[])
    return value
  }
  const lamps=await run('costumes')
  console.log('16 livrées · '+lamps+' pixels lumineux · cache, doigts, manches, expression et argile')
  let studio=0,duels=0
  const sizes=[[390,844],[764,358],[898,438],[636,432]]
  for(let id=0;id<4;id++){
    studio+=await run('studio',id,full)
    const [width,height]=sizes[id]
    await page.setViewportSize({width,height})
    const film=versus(id)
    for(const quality of full?[0,1,2]:[[0,1,2,1][id]])duels+=await run('theatre',film,id,quality)
  }
  console.log(studio+' captures Studio · '+duels+' captures Théâtre · silhouettes, caméra, temps et effets restaurés')
}finally{
  await browser.close()
}
