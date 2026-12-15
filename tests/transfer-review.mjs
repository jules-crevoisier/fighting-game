/**
 * node tests/transfer-review.mjs
 * L'application, le stockage et le presse-papiers de cet essai sont isolés.
 * Le bundle en mémoire n'écrit aucun fichier et toutes les URL sont interceptées.
 */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {config} from '../tools/config.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const inspect={name:'profil-test',setup(b){
  b.onLoad({filter:/src[\\/]main\.ts$/},async({path})=>({
    loader:'ts',contents:(await readFile(path,'utf8')).replace('const app=new App()', 'const app=window.gameInstance=new App()')
  }))
}}
const {outputFiles}=await build({...config,write:false,define:{__DEV__:'false'},minify:true,plugins:[inspect]})
const html=await readFile('index.html','utf8')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
  const p=await context.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname
    if(file==='/game.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:Buffer.from(outputFiles[0].contents)})
    if(file==='/')return route.fulfill({contentType:'text/html;charset=utf-8',body:html})
    return route.fulfill({status:204})
  })
  await p.addInitScript(()=>{
    window.mock={grant:true,value:'',calls:0,quota:false}
    const access=()=>{mock.calls++;if(!mock.grant)throw Error('refus')}
    Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async t=>{access();mock.value=t},readText:async()=>{access();return mock.value}
    }})
    document.execCommand=()=>false
    Object.defineProperty(navigator,'vibrate',{value:()=>false})
    Object.defineProperty(document,'fullscreenEnabled',{value:false})
    if(!localStorage.getItem('fangshift.options.1'))localStorage.setItem('fangshift.options.1',
      JSON.stringify({quality:0,seen:true,mute:true,vibration:false,reduced:true,lessons:13}))
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
      if(mock.quota&&k==='fangshift.career')throw new DOMException('quota','QuotaExceededError')
      return write.call(this,k,v)
    }
  })
  const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const button=k=>p.locator('[data-cmd="'+k+'"]:visible:not([inert] *)').first()
  const tap=async(...keys)=>{for(const k of keys){await button(k).tap({timeout:8000});await frame()}}
  const code=p.locator('#port-code')
  const note=()=>p.locator('#port-note').innerText()
  const owner=()=>p.evaluate(()=>gameInstance.career.exportCode())
  const selected=()=>code.evaluate(el=>document.activeElement===el&&el.selectionStart===0&&el.selectionEnd===el.value.length)
  const open=async()=>{await button('settings').waitFor({state:'visible',timeout:20000});await tap('profile','transfer')}
  await p.goto('http://127.0.0.1:5480/',{waitUntil:'domcontentloaded'})
  await open()
  const original=await owner()
  const incoming=await p.evaluate(()=>{
    const c=new gameInstance.career.constructor(null)
    c.rename('Éclat·acier')
    for(let i=0;i<4;i++){for(let j=0;j<4;j++)c.prove(i,j,3);c.learn(i)}
    c.unlock(0,1);c.equip(0,1);c.unlock(2,2);c.equip(2,2);c.claim('a-style')
    return c.exportCode()
  })
  assert.equal(await code.inputValue(),original)
  assert.equal(await p.evaluate(()=>mock.calls),0)
  assert.ok(await button('port:undo').isDisabled())
  await tap('port:copy')
  assert.equal(await p.evaluate(()=>mock.value),original)
  await p.evaluate(()=>mock.grant=false)
  await tap('port:copy')
  assert.ok(await selected())
  assert.match(await note(),/sélectionné/)
  assert.ok(await code.evaluate(el=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))))
  await tap('port:in','port:paste')
  assert.match(await note(),/Maintiens/)
  assert.ok(await selected())
  assert.ok(await code.evaluate(el=>{
    const d=new DataTransfer()
    d.setData('text/plain','A'.repeat(2049))
    return !el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}))
  }))
  assert.match(await note(),/long/)
  await code.fill(incoming.slice(0,-2))
  await tap('port:preview')
  assert.equal(await button('port:apply').count(),0)
  assert.equal(await owner(),original)
  await code.fill(incoming)
  await tap('port:preview')
  assert.equal(await p.evaluate(()=>gameInstance.career.rescueCode),undefined)
  assert.equal(await p.evaluate(()=>document.activeElement?.dataset.cmd),'port:cancel')
  await tap('port:cancel')
  assert.equal(await code.inputValue(),incoming)
  await p.evaluate(s=>{mock.value=s;mock.grant=true;mock.quota=true},incoming)
  await code.fill('')
  await tap('port:paste')
  assert.equal(await code.inputValue(),incoming)
  await tap('port:preview','port:apply')
  assert.match(await note(),/Espace insuffisant/)
  assert.equal(await owner(),original)
  await p.evaluate(()=>mock.quota=false)
  await tap('port:preview','port:apply')
  assert.equal(await owner(),incoming)
  assert.equal(await p.evaluate(()=>gameInstance.career.rescueCode),original)
  await p.reload({waitUntil:'domcontentloaded'})
  await open()
  assert.equal(await owner(),incoming)
  await tap('port:undo')
  await p.keyboard.press('Escape')
  assert.equal(await owner(),incoming)
  await tap('transfer','port:undo','port:apply')
  assert.equal(await owner(),original)
  assert.equal(await p.evaluate(()=>gameInstance.career.rescueCode),incoming)
  const fit=async(width,height,phase)=>{
    const clipped=await p.evaluate(()=>{
      const panel=document.querySelector('.port'),bounds=panel.getBoundingClientRect()
      const list=panel.querySelectorAll('button,h2,h3,label,.port-grid strong,.port-grid span,.port-id>div>div')
      return [...list].filter(el=>{
        const b=el.getBoundingClientRect()
        return b.left<bounds.left-1||b.right>bounds.right+1||b.bottom>bounds.bottom+1||b.top<bounds.top-1||el.scrollWidth>el.clientWidth+6
      }).map(el=>el.textContent)
    })
    assert.deepEqual(clipped,[],width+' × '+height+' · '+phase)
  }
  for(const [w,h] of [[568,320],[480,280],[390,844],[640,488],[544,554],[375,667],[932,430],[320,320],[1366,768]]){
    await p.setViewportSize({width:w,height:h})
    await frame();await frame()
    await fit(w,h,'export')
    await tap('port:in')
    await code.fill(incoming)
    await tap('port:preview')
    await fit(w,h,'aperçu')
    await tap('port:cancel','port:out')
  }
  assert.equal(await owner(),original)
  assert.deepEqual(errors,[])
  console.log('Transfert validé sur 9 formats tactiles, avec et sans presse-papiers, quota, redémarrage et retour au profil initial.')
}finally{await browser.close()}
