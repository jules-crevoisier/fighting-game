// Le faux pont ne teste pas le Wi-Fi Android. Il vérifie le protocole de
// l'application et deux vrais clients du jeu dans des navigations isolées.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
const dir='output/playwright/transport/'
const url=process.argv.includes('--dev')?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const screens=[],keys=[],accept=new Set(),reports=[],errors=[],packets=[0,0]
const code='0372',direct='0372012',proof='027461'
const tag=(i,k)=>screens[i].locator(`[data-cmd="${k}"]`).first()
const tap=(i,k)=>tag(i,k).tap({timeout:3800})
const snap=(i,k)=>screens[i].screenshot({path:dir+k+'.png'})
const fire=(i,detail)=>screens[i].evaluate(data=>window.dispatchEvent(new CustomEvent('androidwifi',{detail:data})),{id:keys[i],...detail})
let running=false
async function socket(i,t,id,data){
  if(t==='host'){
    accept.clear()
    keys[0]=id
    await fire(0,{type:'waiting',code,direct,nsd:true})
  }else if(t==='join'){
    keys[1]=id
    if(![code,direct,'037201621576'].includes(data)){
      await fire(1,{type:'close',reason:'missing'})
      return
    }
    await Promise.all([0,1].map(n=>fire(n,{type:'pair',proof,code})))
  }else if(t==='accept'){
    accept.add(i)
    if(accept.size===2){
      running=true
      await Promise.all([0,1].map(n=>fire(n,{type:'open',code})))
    }
  }else if(t==='send'){
    packets[i]++
    if(running)await fire(1-i,{type:'message',data})
  }else if(t==='close'&&keys[i]===id&&accept.size===2){
    running=false;accept.clear()
    await fire(1-i,{type:'close',reason:'left'})
  }
}
async function phone(i){
  const viewport=i?{width:374,height:747}:{width:852,height:393}
  const page=screens[i]=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1.42})
  page.setDefaultTimeout(5800)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.exposeFunction('emit',(t,id,payload)=>socket(i,t,id,payload))
  await page.addInitScript(()=>{
    window.FangshiftWifi=Object.fromEntries(['host','join','accept','send','close'].map(key=>[key,(id,payload)=>{
      window.emit(key,id,payload)
      return true
    }]))
  })
  await page.goto(url)
  for(const key of ['play','lan','pick:'+(i?2:0),'accept','stage:'+(i?1:0),'go'])await tap(i,key)
}
async function send(n){
  await screens[1].locator('#code').fill(n)
  await tap(1,'join')
}
const pads=async()=>Promise.all(screens.map(p=>p.waitForFunction(()=>Number(document.querySelector('#timer')?.textContent)<80)))
try{
  await Promise.all([phone(0),phone(1)])
  const [a,b]=screens
  await tap(0,'host')
  await a.getByText('0372',{exact:true}).waitFor()
  await snap(0,'salon')
  await send('222')
  await b.getByText(/4 chiffres du salon/).waitFor()
  await send('0000')
  await b.getByText(/Code inconnu/).waitFor()
  await send(direct)
  await Promise.all(screens.map(p=>p.getByText('027 461',{exact:true}).waitFor()))
  await snap(1,'approbation')
  await tap(1,'pair')
  await b.getByText(/On attend/).waitFor()
  assert.equal(accept.size,1)
  await tap(0,'pair')
  for(const i of [0,1]){
    await tag(i,'ready').waitFor()
    assert.match(await screens[i].locator('.chapter').textContent(),/Viaduc Zéro/)
    await tap(i,'ready')
  }
  await pads()
  reports.push('Invitation, erreur de code, code direct, confirmation sur deux écrans et choix de l’hôte')
  await a.locator('[data-pad=skill]').tap()
  await Promise.all(screens.map(p=>p.waitForFunction(()=>parseInt(document.querySelector('#hp1')?.textContent)<100)))
  const clock=Number(await b.locator('#timer').textContent())
  await b.waitForFunction(at=>Number(document.querySelector('#timer')?.textContent)<=at-2,clock)
  await b.locator('[data-pad=skill]').tap()
  await Promise.all(screens.map(p=>p.waitForFunction(()=>parseInt(document.querySelector('#hp0')?.textContent)<100)))
  await Promise.all(screens.map((p,i)=>snap(i,'partie-'+i)))
  reports.push('Commandes tactiles et impacts, portrait et paysage')
  if(!process.argv.includes('--brief')){
    const until=Date.now()+120000
    while(!await b.locator('.result-pane').isVisible()){
      assert(Date.now()<until)
      const input=await b.evaluate(()=>{
        if(document.querySelector('.pad.super.ready'))return 'super'
        if(document.querySelector('.pad.skill:not(.loading)'))return 'skill'
      })
      if(input)await b.locator('[data-pad='+input+']').tap({timeout:800}).catch(()=>{})
      await b.waitForTimeout(213)
    }
    for(const i of [0,1]){
      const title=await screens[i].locator('.result-pane h1').textContent()
      assert.equal(title,i?'Victoire':'Défaite')
      await tap(i,'revanche')
    }
    await pads()
    reports.push('Résultat et revanche')
  }
  await tap(1,'pause');await tap(1,'leave')
  await a.getByText('Salon fermé').waitFor()
  await tap(0,'leave')
  reports.push('Fin propre')
}catch(e){
  await Promise.all(screens.map((p,i)=>snap(i,'echec-'+i)))
  errors.push(e.stack)
}finally{
  await browser.close()
  const report={packets,reports,errors}
  await writeFile(dir+'audit.json',JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
  if(errors.length)process.exitCode=1
}
