// node --import tsx tools/theatre-review.mjs [--dev] [--collect]
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {Combat} from '../src/combat.ts'
import {Rival} from '../src/combat-ai.ts'
import {Career} from '../src/career.ts'
import {ReplayDeck} from '../src/scrubber.ts'
const dev=process.argv.includes('--dev'),collect=process.argv.includes('--collect')
const url=dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const root='output/playwright/theatre/'
await mkdir(root,{recursive:true})
const db={}
const storage={getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v,removeItem:k=>delete db[k]}
const career=new Career(storage)
function example(hero,stage){
  const opts={p1:hero,p2:(hero+1)%4,difficulty:2,seed:123+hero*71,mode:'cpu',wins:2}
  const combat=new Combat(opts),write=career.begin('duel',opts,stage,[0,0])
  const player=new Rival(7583+hero,2)
  let pad={},round=0
  while(combat.phase!=='end'&&combat.frame<=30000){
    if(combat.round!==round){round=combat.round;player.reset();pad={}}
    if(combat.phase==='fight'&&!combat.freeze){
      const threats=combat.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0}))
      pad=player.think(...combat.fighters,threats)
    }
    combat.step(pad,{})
    write.push(pad,combat.cpuInput)
  }
  write.finish(combat)
  const deck=new ReplayDeck(career.profile.replays[0])
  deck.prepare(deck.length)
  return deck
}
const deck=example(0,0)
const errors=[],checks=[],records=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1.75,acceptDownloads:true})
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const later=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
const sel=key=>page.locator(`[data-cmd="${key}"]`).first()
const tap=async key=>{await sel(key).tap({timeout:3800});await later()}
const shot=async n=>{await later();await page.screenshot({path:root+n+'.png'})}
const frame=async()=>Number(await page.locator('#rail').getAttribute('aria-valuenow',{timeout:1400}))
const max=()=>page.locator('#rail').getAttribute('aria-valuemax')
async function jump(n){
  const box=await page.locator('#film').boundingBox()
  const rotated=box.height>box.width
  const p={x:box.x+(rotated?.5:n/deck.length)*box.width,y:box.y+(rotated?n/deck.length:.5)*box.height}
  await page.touchscreen.tap(p.x,p.y);await later()
  let at=await frame()
  const error=Math.abs(at-n)
  assert.ok(error<deck.length/Math.max(box.width,box.height)*1.6+1,`Saut ${at} ≠ ${n}${rotated?' portrait':''}`)
  checks.push('curseur '+(rotated?'portrait':'paysage')+' vers '+n+' ±'+error)
  // Les points intermédiaires sont aussi accessibles avec les touches.
  for(let k=0;k<error;k++)await page.keyboard.press(at>n?'ArrowLeft':'ArrowRight')
  await later()
  assert.equal(await frame(),n)
}
async function photograph(n){
  const get=page.waitForEvent('download',{timeout:7000})
  await tap('cut:print')
  const download=await get
  await download.saveAs(root+n+'.png')
  const png=await readFile(root+n+'.png')
  assert.equal(png.toString('ascii',1,4),'PNG')
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20)
  assert.ok(w*h>=1400000&&png.length>51200)
  records.push([n,w,h,png.length])
}
async function dimensions(w,h){
  await page.setViewportSize({width:w,height:h})
  await later()
  const stats=await page.evaluate(()=>{
    let lost=[],min=1000
    const buttons=Array.from(document.querySelectorAll('.theatre button,#focus-strip button'))
    for(const n of buttons){
      const r=n.getBoundingClientRect()
      if(!r.height)continue
      const center=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)?.closest('button')
      if(center!==n||r.top<0||r.left<0||r.right>innerWidth||r.bottom>innerHeight)lost.push(n.dataset.cmd)
      min=Math.min(min,r.width,r.height)
    }
    return {lost,min}
  })
  assert.deepEqual(stats.lost,[],w+'x'+h+' · '+stats.lost)
  assert.ok(stats.min>28)
  checks.push([w,h,stats.min])
  await shot('cadre-'+w)
}
try{
  await page.addInitScript(entries=>{for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v)},db)
  await page.goto(url)
  await tap('profile');await tap('career:1');await tap('replay:'+career.profile.replays[0].id)
  await tap('cut:run')
  const first=await frame()
  assert.equal(await max(),String(deck.length))
  await later();assert.equal(await frame(),first)
  await tap('cut:after');assert.equal(await frame(),first+1)
  await tap('cut:before');assert.equal(await frame(),first)
  checks.push('Lecture, arrêt et pas à pas')
  await tap('cut:right')
  assert.equal(await frame(),deck.marks.find(m=>m.frame>first).frame)
  await tap('cut:left')
  await tap('speed')
  assert.equal(await sel('speed').innerText(),'× 2')
  await tap('speed');assert.equal(await sel('speed').innerText(),'× 0,25')
  checks.push('Repères et vitesses')
  const superCut=deck.marks.find(x=>x.type==='super')
  const ko=deck.marks.find(x=>x.type==='ko')
  const combo=deck.marks.find(x=>x.type==='combo')
  assert.ok(ko&&combo)
  if(superCut){
    await jump(superCut.frame+3);await shot('signature')
    await photograph('super')
  }
  await jump(combo.frame);await shot('combo')
  await jump(ko.frame);await shot('impact')
  await photograph('ko')
  await tap('cut:orbit')
  await page.mouse.move(364,180)
  await page.mouse.down()
  await page.mouse.move(278,136,{steps:5})
  await page.mouse.up()
  await tap('cut:in')
  await shot('manuel')
  await photograph('orbite')
  await tap('cut:fx')
  await photograph('personnages')
  await tap('cut:fx')
  assert.equal(await frame(),ko.frame)
  for(const [w,h] of [[844,390],[390,844],[720,540],[568,320],[480,270],[390,390],[1280,720]]){
    await dimensions(w,h)
    if(w===390&&h===844)await jump(combo.frame)
  }
  await tap('cut:reset');await tap('cut:orbit')
  await tap('pause');await tap('resume')
  await page.keyboard.press('End');await later();assert.equal(await frame(),deck.length)
  await page.keyboard.press('Home');await later();assert.equal(await frame(),0)
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>Number(document.getElementById('rail')?.getAttribute('aria-valuenow'))>0,{},{timeout:2000})
  assert.ok(await frame()>0)
  await tap('cut:run')
  await jump(deck.length-5)
  await tap('cut:run')
  await sel('history').waitFor({state:'visible',timeout:3900})
  await tap('history')
  const p=await page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('fangshift.career')).data).profile)
  assert.equal(p.matches,1);assert.equal(p.xp,career.profile.xp)
  checks.push('Fin et sortie sans double récompense')
  if(collect){
    await mkdir('release/Apercus',{recursive:true})
    for(const [name] of records)await copyFile(root+name+'.png','release/Apercus/Combat-'+name+'.png')
  }
}catch(e){
  await shot('failure').catch(()=>{})
  errors.push(e.stack)
  process.exitCode=1
}finally{
  await browser.close()
  const report={frames:deck.length,marks:deck.marks.length,records,checks,errors}
  await writeFile(root+'rapport.json',JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
  if(errors.length)process.exitCode=1
}
