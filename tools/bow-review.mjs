// Projection du salut réel, sans l'arène, sur le gabarit du bandeau de résultat.
// Le rendu WebGL prend en compte bras, mains, capuches et pièces en mouvement.
// L'instrumentation est intégrée à cette compilation locale, jamais au jeu.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {config} from './config.mjs'
const body=`
  import {App} from './src/app'
  import {styling} from './src/styling'
  import {Combat} from './src/combat'
  import {preferences} from './src/preferences'
  import {viewport as v} from './src/viewport'
  import * as T from 'three'
  const app=new App()
  app.tick=()=>{}
  preferences.mute=true
  window.ready=app.start(styling())
  window.openBilan=async id=>{
    if(app.page!=='home')app.home()
    const rival=(id+1)%4
    app.g={...app.g,mode:'local',hero:id,rival,rounds:1,stage:0,sessionDyes:[0,0],dualTouch:false}
    const c=new Combat({mode:'local',p1:id,p2:rival})
    c.winner=0;c.phase='end';c.wins[0]=1
    app.final={winner:c,side:0,skins:[0,0]}
    app.setPage('result',false)
    app.book.reveal=0
  }
  function layout(){
    app.layout()
    for(const a of document.getAnimations())if(isFinite(a.effect?.getTiming().iterations))a.finish()
    const b=app.book
    b.current={...b.frame}
    b.reveal=b.spin=b.actual=b.velocity=b.zoom=0
    return b
  }
  window.proof=(time)=>{
    const b=layout()
    b.clock=b.start+time/60
    app.interlude.age=1
    app.interlude.draw(app.renderer,b,0)
  }
  window.sample=(times)=>{
    const b=layout(),r=app.renderer
    const row=document.querySelector('.result .top .row'),rect=row.getBoundingClientRect()
    const h=296,w=Math.round(v.ratio*h)
    const ry=Math.ceil(rect.bottom*h/v.h)
    const rx=Math.ceil((rect.right+50*v.unit)*w/v.w)
    const blank=new T.WebGLRenderTarget(w,h)
    const heightToScan=Math.floor(h*.55)
    const pixels=new Uint8Array(w*heightToScan*4)
    const clear=r.getClearAlpha(),auto=r.autoClear
    const gaps=[]
    try{
      r.setRenderTarget(blank)
      r.setClearAlpha(0)
      r.autoClear=true
      for(const [t,reduced] of times){
        preferences.reduced=!!reduced
        b.clock=b.start+t/60
        b.draw(0,v.ratio)
        r.readRenderTargetPixels(blank,0,h-heightToScan,w,heightToScan,pixels)
        let y=0
        search:for(;y<heightToScan;y++)for(let x=0;x<Math.min(rx,w);x++)
          if(pixels[4*(w*(heightToScan-y-1)+x)+3]>128)break search
        gaps.push({t,reduced,gap:Number(((y-ry)*v.h/h).toFixed(1))})
      }
    }finally{
      r.setRenderTarget(null)
      r.autoClear=auto;r.setClearAlpha(clear)
      blank.dispose();preferences.reduced=false
    }
    const worst=gaps.reduce((a,b)=>a.gap<=b.gap?a:b)
    return {worst,high:Math.max(...gaps.map(x=>x.gap)),rect:[rx,ry],ratio:v.ratio}
  }
`
const folder='output/playwright/bilan-gestes'
await mkdir(folder,{recursive:true})
const bundle=await build({...config,write:false,define:{__DEV__:'false'},minify:true,entryPoints:[],stdin:{contents:body,resolveDir:process.cwd(),loader:'ts'}})
const origin='http://127.0.0.1:5489'
const files=new Map([['/',{body:await readFile('index.html'),contentType:'text/html; charset=utf-8'}],
 ['/game.js',{body:Buffer.from(bundle.outputFiles[0].contents),contentType:'application/javascript; charset=utf-8'}],
 ['/manifest.webmanifest',{body:await readFile('manifest.webmanifest'),contentType:'application/manifest+json'}],
 ['/icon.svg',{body:await readFile('icon.svg'),contentType:'image/svg+xml'}]])
const full=process.argv.includes('--full'),shots=process.argv.includes('--captures')
const layouts=full?[[844,390],[534,534],[600,450],[568,320],[1180,504],[1024,664],[800,390]]:[[844,390],[534,534],[568,320]]
const times=[...Array.from({length:full?95:20},(_,i)=>[i*(full?1:5),0]),[155,0],[189,0],[247,0],[0,1]]
const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
const errors=[],checks=[]
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,locale:'fr-FR',serviceWorkers:'block'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.origin===origin&&files.get(url.pathname)
    return file?route.fulfill(file):route.abort()
  })
  await page.goto(origin,{timeout:65000,waitUntil:'domcontentloaded'})
  if(errors.length)throw Error(errors.join('\n'))
  await page.evaluate(()=>window.ready)
  for(const id of [0,1,2,3]){
    await page.evaluate(id=>window.openBilan(id),id)
    for(const [width,height] of layouts){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const result=await page.evaluate(t=>window.sample(t),times)
      const {gap,t}=result.worst
      checks.push({width,height,id,...result})
      if(shots&&[844,534,568].includes(width)){
        await page.evaluate(t=>window.proof(t),t)
        await page.screenshot({path:folder+'/'+id+'-'+width+'.png'})
      }
      if(errors.length)throw Error(errors.join('\n'))
    }
    console.log(id,checks.filter(x=>x.id===id).map(x=>x.width+' '+x.worst.gap+'px @'+x.worst.t).join(' / '))
  }
}finally{await browser.close()}
await writeFile(folder+'/controle.json',JSON.stringify({checks,errors},null,2))
const bad=checks.filter(x=>x.worst.gap<2)
console.log(checks.length*times.length,'saluts',bad.length,'dispositions à reprendre')
if(bad.length||errors.length)process.exitCode=1
