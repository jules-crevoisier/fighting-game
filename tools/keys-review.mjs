/** Navigation, vrais événements clavier Playwright, changements sans instrumentation du jeu. */
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dev=process.argv.includes('--dev'),full=process.argv.includes('--all')
const url=dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const out='output/jouabilite/clavier'+(dev?'-dev':'')
await mkdir(out,{recursive:true})
const results=[],errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
async function run(w,h,locale){
  const p=await browser.newPage({viewport:{width:w,height:h},locale})
  const id=w+'-'+h+'-'+locale
  const c=k=>p.locator('[data-cmd="'+k+'"]').first()
  const shot=name=>p.screenshot({path:out+'/'+id+'-'+name+'.png',animations:name.startsWith('guide')?'disabled':'allow'})
  const click=async(...args)=>{for(const k of args)await c(k).click({timeout:5000})}
  const key=p.keyboard
  const directions=['q','d','z','s','a','w','ArrowLeft','ArrowUp','ArrowRight','ArrowDown']
  const order=[0,1,2,3,0,2,0,2,1,3]
  const caps=p.locator('.key-grid .dir-key')
  const down=async k=>key.down(k)
  const up=async k=>key.up(k)
  const release=async(...a)=>{for(const k of a)await up(k)}
  let completed=false
  try{
    p.on('pageerror',e=>errors.push(id+' '+e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(id+' '+m.text().slice(0,140))})
    await p.goto(url)
    await click('dojo','accept','go')
    await c('pause').waitFor()
    await p.waitForFunction(()=>document.querySelector('#hp1')?.textContent==='100 %')
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    assert.equal(await caps.count(),4)
    // AZERTY système (les codes physiques W et A portent Z et Q).
    // Envoyer chaque front au navigateur, y compris les diagonales et le
    // relâchement d'un seul doigt. Le jeu reste sans instrumentation.
    const session=await p.context().newCDPSession(p)
    const native=async(type,code,k)=>session.send('Input.dispatchKeyEvent',{type,code,key:k})
    const labels=async()=>Promise.all([0,2].map(n=>p.locator('.key-grid .d'+n+' b').textContent()))
    for(const [codeA,a,codeW,b] of [['KeyA','q','KeyW','z'],['KeyQ','a','KeyZ','w'],
        ['KeyQ','q','KeyZ','z'],['KeyA','a','KeyW','w']]){
      await native('keyDown',codeA,a)
      await native('keyDown',codeW,b)
      assert.deepEqual(await labels(),[a.toUpperCase(),b.toUpperCase()])
      assert.equal(await p.locator('.key-grid .held').count(),2)
      await native('keyUp',codeW,b)
      assert.equal(await p.locator('.key-grid .d0.held').count(),1)
      await native('keyUp',codeA,a)
      assert.equal(await p.locator('.key-grid .held').count(),0)
    }
    await session.detach()
    // Les lettres de l'affichage suivent aussi les touches alternatives.
    for(let i=0;i<directions.length;i++){
      const k=directions[i]
      await down(k)
      assert.equal(await p.locator('.key-grid .d'+order[i]+'.held').count(),1,k)
      if(i<6)assert.equal(await p.locator('.key-grid .d'+order[i]+' b').textContent(),k.toUpperCase())
      await up(k)
      assert.equal(await p.locator('.key-grid .held').count(),0)
    }
    for(const k of ['j','k','l','u','i','o','ShiftLeft','Space']){
      await down(k)
      assert.equal(await p.locator('.buttons>.held').count(),1,k)
      await up(k)
      assert.equal(await p.locator('.buttons>.held').count(),0)
    }
    if(locale.startsWith('fr'))await key.press('z')
    await click('reset')
    const start=await p.evaluate(()=>performance.now())
    await down('Space');await down('j')
    await p.waitForFunction(()=>document.querySelector('#hp1').textContent!=='100 %',null,{timeout:2600})
    const first=await p.evaluate(()=>performance.now())
    await p.waitForFunction(()=>document.querySelector('#combo0 b')?.textContent==='3',null,{timeout:2600})
    const last=await p.evaluate(()=>performance.now())
    const hp=await p.locator('#hp1').textContent()
    assert.ok(parseInt(hp)<90,hp)
    await shot('serie')
    await release('j','Space')
    assert.match(await p.locator('.input-monitor').textContent(),/J/)
    if(w===1280){
      await key.press('r')
      await p.waitForFunction(()=>document.querySelector('#hp1')?.textContent==='100 %')
      await key.press('p')
      await p.locator('#lesson[data-held="true"]').waitFor()
      const step=async()=>{
        const n=await p.locator('#tape-count').textContent()
        await key.press('Period')
        await p.waitForFunction(last=>document.querySelector('#tape-count')?.textContent!==last,n,{timeout:1600})
      }
      await down('s');await down('l')
      await step()
      assert.equal(await p.locator('.input-monitor b').textContent(),'Griffe montante')
      await release('s','l')
      await down('j');await step();await up('j')
      assert.equal(await p.locator('.input-monitor span').textContent(),'En attente · Poing')
      await shot('suivi')
      await click('tape:close')
      // Appuis distincts en trois pas. Dans l'ordre réel J puis Espace
      // puis K, relâchés immédiatement. Les deux frappes doivent toucher.
      await key.press('r')
      await key.press('p')
      await p.locator('#lesson[data-held="true"]').waitFor()
      for(const k of ['j','Space','k']){await key.press(k);await step()}
      assert.equal(await p.locator('.input-monitor b').textContent(),'Ruée')
      assert.equal(await p.locator('.input-monitor span').textContent(),'Suite · Poing → Pied')
      await shot('entree-rapide')
      const poses=new Set()
      for(let f=0;f<34;f++){
        await step()
        poses.add(await p.locator('.input-monitor b').textContent())
        if(await p.locator('#combo0 b').textContent()==='2')break
      }
      assert.ok(poses.has('Poing')&&poses.has('Pied'),[...poses].join(', '))
      assert.equal(await p.locator('#combo0 b').textContent(),'2')
      await shot('confirmation')
      await click('tape:close')
    }
    await key.press('Escape')
    await click('moves')
    for(const n of [0,1,2,4]){
      if(n)await click('guide:'+n)
      const guide=p.locator('.guide')
      assert(await guide.evaluate(el=>el.clientHeight+2>=el.scrollHeight&&el.clientWidth+2>=el.scrollWidth),'Disposition du guide '+n+' · '+id)
      if(n===4)assert.match(await guide.innerText(),/Garde \+ Dash/i)
      if(n===2)assert.match(await guide.innerText(),/Piqué/i)
      if(w===1280||w===568)await shot('guide-'+n)
    }
    await click('guide:3','bind:2')
    await key.press('Escape')
    assert.equal(await p.locator('.bind-keys .listening').count(),0)
    await click('bind:2')
    await key.press('Space')
    assert.match(await c('bind:2').innerText(),/espace/i)
    assert.doesNotMatch(await c('bind:8').innerText(),/espace/i)
    await click('pilot:1','bind:14')
    await key.press('j')
    await click('pilot:0')
    assert.match(await c('bind:4').innerText(),/pavé 1/i)
    await click('bindDefault','bind:2')
    await key.press('Space')
    await shot('clavier')
    await click('bindDone','back','resume')
    await down('Space')
    assert.equal(await p.locator('.key-grid .d2.held').count(),1)
    assert.equal(await p.locator('.pad.dash.held').count(),0)
    await up('Space')
    await p.reload()
    await click('dojo','accept','go')
    await c('pause').waitFor()
    await down('Space');await down('d')
    assert.equal(await p.locator('.key-grid .held').count(),2)
    await shot('saut')
    await release('d','Space')
    await key.press('Escape')
    await click('moves','guide:3','bindDefault','bindDone','back','resume')
    await down('Space')
    assert.equal(await p.locator('.pad.dash.held').count(),1)
    await up('Space')
    results.push({id,firstHitMs:Math.round(first-start),thirdHitMs:Math.round(last-start),hp})
    completed=true
  }finally{
    if(!completed)await shot('echec')
    await p.close()
  }
}
try{
  const viewports=[[1280,720,'fr-FR'],[892,412,'en-US']]
  if(full)viewports.push([1000,800,'fr-FR'],[711,432,'fr-BE'],[568,320,'en-US'])
  for(const v of viewports)await run(...v)
  assert.deepEqual(errors,[])
  console.log(results)
}finally{
  await writeFile(out+'/bilan.json',JSON.stringify({results,errors},null,2))
  await browser.close()
}
