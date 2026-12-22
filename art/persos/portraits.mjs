// Portraits des combattants peints, tirés du modèle du jeu sur fond transparent.
//   node art/persos/portraits.mjs 0 drisse      (indice dans la distribution, nom)
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {config} from '../../tools/config.mjs'
const [id,nom]=[Number(process.argv[2]),process.argv[3]]
const code=`
import * as T from 'three'
import {Performer} from './src/performer'
import {gestes} from './src/persos'
import {ClipRig} from './src/clip-player'
import {asseoir} from './src/rigged'
window.portrait=async(id,skin)=>{
  const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(1024,1024);r.outputColorSpace=T.LinearSRGBColorSpace
  const s=new T.Scene(),p=new Performer(id,skin);await p.rigReady
  s.add(p.root);p.rig.driven=false;p.root.scale.x=p.lead
  const f={id,action:'idle',age:0,vx:0,onGround:true,hp:1,facing:1}
  const clips=new ClipRig(p.rig.root,new Map(),await gestes(id));clips.update(f,.2);clips.update(f,2)
  p.root.updateMatrixWorld(true);asseoir(p.rig)
  p.rig.root.traverse(o=>{if(o.name==='Ombre portée')o.visible=false})
  const box=new T.Vector3(),h=p.rig.bones.find(b=>b.name.endsWith('Head')).getWorldPosition(box)
  // La tête suit le corps de garde : tourner autour d'elle jusqu'aux trois quarts.
  const c=new T.PerspectiveCamera(10.5,1,.1,50),a=1.02
  c.position.set(h.x+Math.sin(a)*3.1,h.y+.16,h.z+Math.cos(a)*3.1);c.lookAt(h.x+.01,h.y+.13,h.z)
  r.render(s,c)
  return r.domElement.toDataURL('image/png')
}`
const js=await build({...config,entryPoints:[],outfile:undefined,stdin:{contents:code,resolveDir:process.cwd()},define:{__DEV__:'false'},write:false})
const html=(await import('node:fs')).readFileSync('index.html','utf8').replace(/<script.*?<\/script>/gs,'')
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/opt/pw-browsers/chromium',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']})
const page=await b.newPage();page.on('pageerror',e=>console.error(e.message))
await page.setContent(html);await page.addScriptTag({content:js.outputFiles[0].text})
for(let k=0;k<4;k++){
  const d=await page.evaluate(([i,k])=>window.portrait(i,k),[id,k]),png=`/tmp/portrait-${nom}${k}.png`
  await writeFile(png,Buffer.from(d.split(',')[1],'base64'))
  execFileSync('python3',['-c',`from PIL import Image;Image.open('${png}').resize((512,512),3).save('assets/persos/portraits/${nom}${k||''}.webp',quality=88,method=6)`])
}
await b.close()
