/** Contrôle clavier seul, du menu à la dernière leçon. Aucun appel interne au jeu. */
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dev=process.argv.includes('--dev')
const browser=await chromium.launch({channel:'chrome',headless:true})
const dest='output/jouabilite/lecons'+(dev?'-dev':'')
await mkdir(dest,{recursive:true})
const p=await browser.newPage({viewport:{width:1280,height:720},locale:'fr-FR'})
const errors=[]
p.on('pageerror',e=>errors.push(String(e)))
const key=k=>p.keyboard.press(k)
const focus=name=>p.locator('[data-menu-focus][data-cmd="'+name+'"]').waitFor({timeout:2600})
const shot=name=>p.screenshot({path:dest+'/'+name+'.png'})
const done=p.locator('.lesson-done')
const hint=p.locator('.instruction .lesson-key')
const wait=async n=>p.waitForTimeout(n)
const hold=async(k,ms)=>{
  await p.keyboard.down(k)
  try{await wait(ms)}finally{await p.keyboard.up(k)}
}
const inputs=[
  ['I / ESP',()=>key('Space')],
  ['J tenu',()=>hold('j',715)],
  ['S + K',()=>key('s+k')],
  ['Z → K',()=>key('z+k')],
  ['D + K',()=>key('d+k')],
  ['S + J',()=>key('s+j')],
  ['L',()=>key('l')],
  ['U / ⇧G',()=>hold('ShiftLeft',640)],
  ['U / ⇧G',async()=>{
    // La seconde série du mannequin repart après une courte pause.
    for(let n=0;n<36&&!await done.count();n++){
      await hold('u',65)
      await wait(86+n%4*17)
    }
  }],
  ['O',()=>key('o')]
]
try{
  await p.goto(dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href)
  await p.locator('[data-cmd=dojo]').waitFor()
  await key('s');await focus('dojo');await key('Enter')
  await focus('accept');await key('w');await focus('dummy');await key('z');await focus('lessons')
  await key('Enter');await focus('lesson:0');await key('Enter');await focus('lessons')
  await key('s');await focus('dummy');await key('ArrowDown');await focus('accept')
  await key('Enter');await focus('go');await key('Enter')
  for(const [i,[expected,perform]] of inputs.entries()){
    await hint.waitFor({timeout:6500})
    assert.equal(await hint.textContent(),expected)
    assert.equal(await p.locator('[data-menu-focus]').count(),0)
    if(i===2){
      await key('Escape')
      await p.locator('[data-cmd=resume]').waitFor()
      await key('ArrowDown');await focus('training')
      await key('ArrowUp');await focus('resume');await key('Enter')
      await p.locator('[data-cmd=resume]').waitFor({state:'hidden'})
      await key('r')
      await p.setViewportSize({width:1000,height:800})
    }
    if(i===4)await p.setViewportSize({width:568,height:320})
    if(i===6)await p.setViewportSize({width:1280,height:720})
    await wait(60)
    const free=await p.evaluate(()=>{
      const pos=selector=>document.querySelector(selector).getBoundingClientRect()
      const left=pos('.joy'),right=pos('.buttons'),hint=pos('.instruction')
      const reset=pos('#lesson [data-cmd=reset]')
      return Math.min(reset.left-left.right,right.left-hint.right)
    })
    assert.ok(free>=2,'Consigne trop proche des touches · '+(i+1)+' · '+free)
    if([0,2,4,5,8].includes(i))await shot('lecon-'+(i+1))
    let pass=false
    for(let attempt=0;attempt<(i===8?4:1);attempt++){
      if(attempt)await key('r')
      await perform()
      pass=await done.waitFor({timeout:1550}).then(()=>true,()=>false)
      if(pass)break
    }
    assert.ok(pass,'Leçon '+(i+1))
    assert.equal(await p.locator('.pad.held,.dir-key.held').count(),0)
    if(!i){
      await key('r')
      await hint.waitFor()
      await key('i')
      await done.waitFor()
      await shot('suivant')
    }
    console.log('Leçon',i+1,expected)
    await key('Enter')
  }
  await p.locator('[data-cmd=training]').waitFor({timeout:4000})
  assert.deepEqual(errors,[])
  console.log('Retour en entraînement libre')
}catch(e){
  await shot('echec')
  if(errors.length)console.error(errors)
  throw e
}finally{await browser.close()}
