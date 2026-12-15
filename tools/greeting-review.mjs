// node tools/greeting-review.mjs --dev --full
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const full=process.argv.includes('--full'),dev=process.argv.includes('--dev'),collect=process.argv.includes('--collect')
const folder=resolve('output/playwright/signes')
const release=resolve('release/Apercus')
const url=dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const actors=['Kiba','Smog','Echo','Oni']
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
await mkdir(folder,{recursive:true})
if(collect)await mkdir(release,{recursive:true})
async function run(width,height,density){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:density})
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const log=(...args)=>console.log(width+'×'+height,...args)
  const to=id=>page.locator('[data-cmd="'+id+'"]:visible').first()
  await page.addInitScript(()=>{
    let id=0,now=1350
    const frames=new Map()
    const original=performance.now.bind(performance)
    const raf=requestAnimationFrame
    let last=0
    Object.defineProperty(performance,'now',{value:()=>now})
    window.requestAnimationFrame=cb=>{frames.set(++id,cb);return id}
    window.cancelAnimationFrame=key=>frames.delete(key)
    window.nextImage=async n=>{
      for(let i=0;i<n;++i){
        now+=1000/30
        for(const [key,cb] of [...frames]){
          if(frames.delete(key))cb(now)
        }
        if(original()-last>85){await new Promise(r=>raf(r));last=original()}
      }
    }
  })
  const advance=n=>page.evaluate(n=>window.nextImage(n),n)
  const snap=async (name,final)=>{
    const data=await page.screenshot({path:folder+'/'+width+'-'+name+'.png'})
    if(final&&collect&&width>height)await writeFile(release+'/'+final+'.png',data)
    return data
  }
  const pos=(x,y)=>width<height?[Math.round(width*(1-y)),Math.round(height*x)]:[Math.round(width*x),Math.round(height*y)]
  const ink=()=>page.locator('#poster-ink').count()
  const tap=async who=>{
    const loc=await to(who).boundingBox()
    assert(loc,who)
    await page.touchscreen.tap(loc.x+loc.width*.5,loc.y+loc.height*.5)
  }
  await page.goto(url,{waitUntil:'load'})
  await advance(6)
  await page.evaluate(()=>document.fonts.ready)
  await advance(42)
  for(const [i,name] of actors.entries()){
    if(i>0){await tap('next');await advance(45)}
    assert.equal(await ink(),0)
    const atRest=await snap(name+'-repos','Accueil-'+name)
    await page.touchscreen.tap(...pos(.66,.527))
    await advance(1)
    assert.equal(await ink(),1,'Le geste doit lancer une impression')
    const peak=[10,14,9,11][i]
    await advance(peak-1)
    const active=await snap(name+'-actif','Signe-'+name)
    assert(!active.equals(atRest))
    await advance(8)
    await snap(name+'-suite')
    await advance(49)
    assert.equal(await ink(),0)
    log(name,'salut puis retour')
  }
  await page.keyboard.press('v')
  await advance(3)
  assert.equal(await ink(),1)
  await tap('play')
  await advance(37)
  assert(await to('arcade').isVisible())
  assert.equal(await ink(),0)
  await tap('back')
  await advance(27)
  const [x,y]=pos(.64,.47)
  await page.mouse.move(x,y);await page.mouse.down()
  await page.mouse.move(...pos(.78,.5),{steps:10})
  await page.mouse.up();await advance(1)
  assert.equal(await ink(),0,'La rotation doit rester possible')
  await page.close()
}
try{
  await run(872,402,collect?2:1)
  if(full){await run(393,852,1);await run(531,489,1)}
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  if(errors.length)console.error(errors.slice(0,3))
}
