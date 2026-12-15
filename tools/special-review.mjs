import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {config} from './config.mjs'
const source=`import * as T from 'three'
import {HZ} from './src/combat'
import {Session} from './src/session'
import {Career} from './src/career'
import {preferences as pref} from './src/preferences'
import {resize} from './src/viewport'
import {styling} from './src/styling'
import {model} from './src/wardrobe'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true,preserveDrawingBuffer:true})
const gl=renderer.getContext()
document.querySelector('#boot').remove()
pref.vibration=false
pref.mute=true
const fonts=styling()
resize(renderer)
window.addEventListener('resize',()=>resize(renderer))
const audio={sfx(){},music(){},intensity(){}}
let run,events=[]
window.setup=async hero=>{
 if(run)run.dispose()
 const rival=(hero+1)%4
 await Promise.all([fonts,model(hero).ready,model(rival).ready])
 const g={mode:'dojo',hero,rival,stage:hero,rounds:2,difficulty:1,sessionDyes:[0,0],dummy:'idle',lesson:-1}
 run=new Session(renderer,g,new Career(null),audio,()=>{},()=>{})
 const handle=run.director.event.bind(run.director)
 run.director.event=e=>{events.push(e);handle(e)}
}
window.place=distance=>{
 run.combat.resetTraining()
 run.combat.fighters[0].x=-distance/2
 run.combat.fighters[1].x=distance/2
 events=[]
}
window.advance=n=>{
 run.tick(n/HZ)
 const c=run.combat,me=c.fighters[0]
 return {attack:me.action,variant:me.variant,age:me.age,combo:me.combo,damage:me.comboDamage,
         error:gl.getError(),events:events.filter(e=>e.type==='hit').map(e=>[e.action,e.variant,e.damage])}
}
`
const {outputFiles}=await build({...config,write:false,entryPoints:[],stdin:{loader:'ts',contents:source,resolveDir:process.cwd()},define:{__DEV__:'false'},minify:true})
const html=await readFile('index.html','utf8')
const browser=await chromium.launch({channel:'chrome',headless:true})
const w=1024,h=520
const context=await browser.newContext({viewport:{width:w,height:h},locale:'fr-FR',deviceScaleFactor:1,serviceWorkers:'block'})
const p=await context.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-175))})
await p.route('**/*',route=>{
 const file=new URL(route.request().url()).pathname
 if(file==='/game.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:Buffer.from(outputFiles[0].contents)})
 if(file==='/')return route.fulfill({contentType:'text/html;charset=utf-8',body:html})
 return route.fulfill({status:204})
})
const folder='output/jouabilite/speciaux'
await mkdir(folder,{recursive:true})
const rows=[]
async function advance(n){
 const data=await p.evaluate(n=>window.advance(n),n)
 assert.equal(data.error,0)
 return data
}
try{
 await p.goto('http://localhost/')
 await p.waitForFunction(()=>typeof window.setup==='function')
 for(let hero=0;hero<4;hero++){
  await p.evaluate(n=>window.setup(n),hero)
  for(const [k,v] of ['low','air'].entries()){
   const gap=(k?[2.1,2.1,2.65,2.12]:[2.30,2.45,3.35,1.66])[hero]
   await p.evaluate(d=>window.place(d),gap)
   await advance(3)
   if(k){
    await p.keyboard.down('d')
    await p.keyboard.down('z')
    await advance(7)
    await p.keyboard.up('z')
    await p.keyboard.up('d')
   }else await p.keyboard.down('s')
   await p.keyboard.down('l')
   const state=await advance((k?[6,8,9,7]:[8,14,14,13])[hero])
   await p.keyboard.up('l')
   if(!k)await p.keyboard.up('s')
   await p.screenshot({path:folder+'/'+(hero*2+k)+'.png'})
   let outcome=state
   for(let j=0;j<5;j++)outcome=await advance(12)
   const hit=outcome.events.some(([a,b])=>a==='skill'&&b===v)
   rows.push({hero,v,age:state.age,variant:state.variant,attack:state.attack,hit,events:outcome.events})
  }
 }
 console.table(rows.map(({events,...r})=>({...r,impacts:events.length})))
 await writeFile(folder+'/controle.json',JSON.stringify({rows,errors},null,2))
 const sheet=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',folder+'/%d.png','-vf','scale=600:-1,tile=2x4:padding=3','-frames:v','1',folder+'/planche.png'],{windowsHide:true})
 if(sheet.error?.code!=='ENOENT')assert.equal(sheet.status,0,sheet.stderr?.toString())
 assert.deepEqual(errors,[])
 assert(rows.every(r=>r.attack==='skill'&&r.variant===r.v&&r.hit))
}finally{await browser.close()}
