// Le Studio public, y compris les gestes et l'export, sur le jeu distribué.
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const source=process.argv.includes('--dev')?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const save=process.argv.includes('--collect')
const dir='output/playwright/studio/'
const out=save?'release/Apercus/':dir
await Promise.all([mkdir(dir,{recursive:true}),mkdir(out,{recursive:true})])
const issues=[],checks=[],images=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
const heroes=['Kiba','Smog','Echo','Oni']
let page
async function menu(key){
  return page.locator(`[data-cmd="${key}"]`).first().tap({timeout:4000})
}
const later=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
async function shot(name){
  await later()
  await page.screenshot({path:dir+name+'.png'})
}
async function clip(n){
  await menu('ph:list:move')
  await menu('ph:select:'+n)
  assert.equal(await page.locator('#strip').count(),n?1:0)
}
async function download(name){
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:14000}),menu('ph:save')])
  const path=out+name+'.png'
  await file.saveAs(path)
  const data=await readFile(path)
  const w=data.readUInt32BE(16),h=data.readUInt32BE(20)
  assert(data.length>80000)
  assert(file.suggestedFilename().endsWith('.png'))
  const check=await page.evaluate(async data=>{
    const img=new Image()
    img.src='data:image/png;base64,'+data
    await img.decode()
    const c=document.createElement('canvas'),s=c.getContext('2d')
    c.width=216;c.height=127
    s.drawImage(img,0,0,c.width,c.height)
    return [0,1,2].map(n=>{
      const rgba=s.getImageData(n*72,11,72,102).data
      let min=255,max=0,alpha=0
      for(let i=0;i<rgba.length;i+=4){
        max=Math.max(max,rgba[i])
        min=Math.min(min,rgba[i])
        alpha+=rgba[i+3]
      }
      return [min,max,alpha]
    })
  },data.toString('base64'))
  for(const [a,b,x] of check){
    assert(b-a>60)
    if(name.endsWith('-Alpha'))assert(x>110000&&x<1370000,'Vérifier le détourage de '+name+' · '+x)
    else assert(x>1800000)
  }
  images.push({path,bytes:data.length,w,h,check})
  console.log(name,w,h,data.length)
}
async function bounds(label){
  const list=await page.evaluate(()=>{
    const misses=[]
    for(const node of document.querySelectorAll('button:not(:disabled),input[type=range]')){
      if(!node.getClientRects().length)continue
      const {x,y,width,height}=node.getBoundingClientRect()
      const x0=x+width*.5,y0=y+height*.5
      const got=document.elementFromPoint(x0,y0)
      if(!node.contains(got))misses.push([node.dataset.cmd||node.id,got?.outerHTML.slice(0,83),x0,y0])
    }
    return misses
  })
  if(list.length)issues.push([label,list])
  checks.push(label)
}
async function tablet(width,height){
  await page.setViewportSize({width,height})
  await later()
  await bounds(width+'x'+height+'-sheet')
  await menu('ph:sheet')
  await clip(2)
  await menu('ph:play')
  await shot('move-'+width)
  await bounds(width+'x'+height+'-move')
  await menu('ph:frame:1')
  await menu('ph:frame:-1')
  const clipName=await page.locator('.photo-value').first().innerText()
  assert.match(clipName.toLowerCase(),/présentation/)
  await menu('ph:sheet')
  await bounds(width+'x'+height+'-move-sheet')
  await clip(0)
}
try{
  page=await browser.newPage({viewport:{width:938,height:466},isMobile:true,hasTouch:true,deviceScaleFactor:1.55,acceptDownloads:true})
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await page.goto(source)
  await menu('gallery')
  for(const [i,name] of heroes.entries()){
    await menu('pick:'+i)
    await menu('photo')
    await menu('ph:sheet')
    await download(name+'-Encre')
    await menu('ph:list:material');await menu('ph:select:1')
    await download(name+'-Argile')
    await menu('ph:list:material');await menu('ph:select:2')
    await download(name+'-Patrons')
    await menu('ph:list:material');await menu('ph:select:0')
    await menu('ph:list:set');await menu('ph:select:7')
    await download(name+'-Alpha')
    await menu('ph:list:set');await menu('ph:select:0')
    if(i===3)break
    await menu('back')
  }
  for(const dims of [[896,414],[616,462],[553,319],[414,896],[762,762]])await tablet(...dims)
  await page.setViewportSize({width:867,height:400})
  await menu('ph:sheet')
  // Liste complète, cadre joué, arrêt, recul et avance d'une image.
  for(let n=1;n<=32;n++){
    await clip(n)
    await menu('ph:play')
    await page.locator('#strip').fill('0')
    await menu('ph:frame:1')
    assert.equal(await page.locator('#strip').inputValue(),'1')
    await menu('ph:frame:-1')
    assert.equal(await page.locator('#strip').inputValue(),'0')
    checks.push('clip-'+n)
  }
  await clip(0)
  for(let n=1;n<=8;n++){
    await menu('ph:set:1')
    await shot('set-'+n)
  }
  await menu('ph:focus')
  await menu('ph:clear')
  assert(await page.locator('main.blind').count())
  await page.touchscreen.tap(420,191)
  assert(!await page.locator('main.blind').count())
  await menu('ph:reset')
  const cdp=await page.context().newCDPSession(page)
  const send=(type,...pos)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pos.map(([x,y],id)=>({x,y,id}))})
  await send('touchStart',[390,194],[442,194])
  for(let i=0;i<=6;i++)await send('touchMove',[390-i*6,194+i*5],[442+i*6,194+i*5])
  await send('touchEnd')
  await shot('pinch')
  await menu('back')
  assert(await page.locator('main.gallery').count())
}finally{
  await browser.close()
  await writeFile(dir+'audit.json',JSON.stringify({source,issues,checks,images},null,2))
  console.log({issues:issues.length,checks:checks.length,images:images.length})
  if(issues.length)console.log(JSON.stringify(issues.slice(0,3)))
}
assert(!issues.length)
