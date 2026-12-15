// node --import tsx tools/game-review.mjs [--dev] [--captures] [--all]
// Les sauvegardes et les commandes de test sont confinées à des contextes
// Playwright jetables. Aucun accès au profil de jeu du poste.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {Combat} from '../src/combat.ts'
import {Rival} from '../src/combat-ai.ts'
import {Career} from '../src/career.ts'
import {ladder,chapterStages} from '../src/routes.ts'

const dev=process.argv.includes('--dev'),all=process.argv.includes('--all')
const url=dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const root='output/playwright/bilan/'
const captures=process.argv.includes('--captures')
await mkdir(root,{recursive:true})
const db={}
function slot(object){
  return new Career({getItem:k=>object[k]??null,setItem:(k,v)=>object[k]=v,removeItem:k=>delete object[k]})
}
const career=slot(db)
function duel(hero,chapter){
  const arena=chapterStages[chapter],p2=ladder(hero)[chapter]
  for(let turn=0;turn<32;turn++){
    const seed=800+hero*71+chapter*303+turn
    const opts={p1:hero,p2,difficulty:0,seed,mode:'cpu',wins:1}
    const combat=new Combat(opts),write=career.begin('arcade',opts,arena,[0,0],chapter)
    const player=new Rival(seed*71,2)
    let pad={}
    while(combat.phase!=='end'&&combat.frame<=30000){
      if(combat.phase==='fight'&&!combat.freeze){
        const threats=combat.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0}))
        pad=player.think(...combat.fighters,threats)
      }
      combat.step(pad,{})
      write.push(pad,combat.cpuInput)
    }
    if(combat.winner!==0)continue
    write.finish(combat,chapter===2,0)
    return
  }
  throw Error('Aucun gagnant')
}
// Huit parcours complétés, avec une seconde montée de Kiba au 3e acte.
// Acquérir les crédits via les combats pour vérifier aussi le registre.
for(let i=0;i<2;i++)for(let id=0;id<4;id++)for(let chapter=0;chapter<=2;chapter++)duel(id,chapter)
duel(0,0);duel(0,1)
assert.equal(career.checkpoint(0,0,1),2)
assert.equal(career.profile.matches,26)
assert.equal(career.profile.arcadeWins,8)
assert.equal(career.profile.replays.length,3)
console.log('Préparation',career.profile.matches,'combats',career.profile.coins,'crédits')
const checked=[],errors=[],layouts=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
async function inspect(w,h,density=1.5,wet=false){
  const head=w+'x'+h
  const p=await browser.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:density})
  p.on('pageerror',e=>errors.push(head+' '+e))
  p.on('console',m=>{if(m.type()==='error')errors.push(head+' '+m.text())})
  const frames=(n=2)=>p.evaluate(n=>new Promise(r=>{const step=()=>--n?requestAnimationFrame(step):r();requestAnimationFrame(step)}),n)
  const click=k=>p.locator(`[data-cmd="${k}"]:visible:not([inert] *)`).first()
  const options=()=>p.evaluate(()=>JSON.parse(localStorage['fangshift.options.1']||'{}'))
  const read=async()=>slot(await p.evaluate(()=>Object.fromEntries(Object.entries(localStorage))))
  const writes=[]
  const hit=async(...keys)=>{
    for(const k of keys){
      writes.push(k)
      if(k==='ESC'){await p.keyboard.press('Escape')}
      else await click(k).tap({timeout:4000})
      await frames()
    }
  }
  async function check(name,allow=[]){
    await frames(4)
    if(captures)await p.screenshot({path:root+head+'-'+name+'.png'})
    const bad=await p.evaluate(()=>{
      const body=document.querySelector('#game')||document.body
      const issues=[]
      for(const node of body.querySelectorAll('button[data-cmd]')){
        if(node.closest('[inert]')||node.disabled||!node.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue
        const rect=node.getBoundingClientRect()
        let outside=false
        for(let parent=node.parentElement;parent&&parent!==body;parent=parent.parentElement){
          if(!['auto','scroll'].includes(getComputedStyle(parent).overflowY))continue
          const a=parent.getBoundingClientRect()
          if(rect.left<a.left-2||rect.right>a.right+2||rect.top<a.top-2||rect.bottom>a.bottom+2)outside=true
        }
        if(outside||!rect.width)continue
        const key=node.dataset.cmd,pt=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
        if(!node.contains(pt))issues.push([key,pt?.closest('[data-cmd]')?.dataset.cmd||pt?.className||'-'])
      }
      return issues
    })
    for(const i of bad)if(!allow.includes(i[0]))layouts.push([head,name,...i])
    checked.push(head+' '+name)
  }
  async function inject(){
    await p.evaluate(s=>{localStorage.clear();Object.assign(localStorage,s)},db)
    await p.reload()
    await click('play').waitFor({timeout:8500})
  }
  try{
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await click('play').waitFor({timeout:8500})
    await frames(15)
    await check('accueil')
    await hit('gallery','book:2','dye:1','unlock')
    assert((await p.locator('#toast').textContent()).includes('200'))
    await hit('back','settings','quality:0','toggle:reduced','toggle:left','toggle:assist')
    for(const [name,value] of [['buttons',124],['opacity',38],['music',52],['sfx',95]]){
      const field=p.locator('[data-option="'+name+'"]')
      await field.fill(String(value))
    }
    await check('reglages')
    await hit('moves','guide:1','guide:2')
    await check('manuel')
    await hit('ESC','about','ESC','ESC')
    await p.reload()
    await click('play').waitFor()
    const prefs=await options()
    for(const [k,v] of Object.entries({quality:0,left:true,reduced:true,assist:false,buttons:124,opacity:38,music:52,sfx:95}))
      assert.equal(prefs[k],v,k)
    await inject()
    await hit('profile','edit')
    await p.locator('#nickname').fill('Nébuleuse 04')
    await hit('saveName')
    assert.equal((await read()).profile.name,'NÉBULEUSE 04')
    await check('profil')
    await hit('career:1')
    await check('historique')
    await hit('career:2')
    await check('archive')
    await hit('archive:3')
    await check('oni')
    await hit('archive:0','ascent:0:0:1')
    await check('acte')
    await hit('back','career:0','missions')
    await check('quotidiennes')
    const snapshots=await read()
    let coins=snapshots.profile.coins
    for(const task of snapshots.daily.filter(g=>g.ready)){
      await hit('claim:'+task.id)
      assert.equal((await read()).profile.coins,coins+=task.coins)
    }
    await hit('goals:1')
    await check('defis')
    for(const task of snapshots.achievements.filter(g=>g.ready)){
      await hit('claim:'+task.id)
      assert.equal((await read()).profile.coins,coins+=task.coins)
    }
    await hit('back','back','gallery','book:2')
    for(let i=0;i<4;i++){
      await hit('pick:'+i)
      if(wet)await hit('auto','zoom','clay','resetView')
      for(const skin of [3,0,2,1]){
        await hit('dye:'+skin)
        if(skin===i)await check('choix-'+i)
        if(skin===(await read()).profile.heroes[i].skin)continue
        if(skin===0)await hit('equip')
        else{
          await hit('unlock')
          if(i===1&&skin===3)await check('achat')
          await hit('purchase')
          coins-=300+skin*150
        }
        const now=(await read()).profile
        assert.equal(now.heroes[i].skin,skin)
        assert.equal(now.coins,coins)
        if(!wet)break
      }
    }
    await hit('book:1','move:skill','move:super')
    await check('techniques')
    await hit('book:0','dojo','dummy','accept','stage:3','go')
    await click('pause').waitFor()
    await frames(32)
    await check('dojo')
    await hit('pause','training','setDummy:guard','resume','pause','camera','plus')
    await check('camera')
    await hit('exitCamera','settings','quality:2','back','cancel','home')
    await hit('play','duel','rounds:1','level:2','side:1','pick:0')
    await check('rival')
    await hit('accept','randomArena')
    await check('arenes')
    await hit('back','back','back')
    await click('play').waitFor({timeout:3000})
    await p.reload()
    await click('play').waitFor({timeout:8000})
    const after=await read()
    assert.equal(after.profile.coins,coins)
    assert.equal(after.profile.matches,26)
    assert.equal(after.profile.name,'NÉBULEUSE 04')
    assert.equal(after.profile.replays.length,3)
    assert(after.profile.heroes.every(a=>a.skin===(wet?1:3)))
    assert.equal((await options()).quality,2)
    assert.equal((await options()).rounds,2)
    console.log(head,writes.length,'actions',coins,'crédits restants')
  }catch(e){
    await p.screenshot({path:root+head+'-echec.png'}).catch(()=>{})
    console.log(head,writes.slice(-6),String(e).slice(0,740))
    throw e
  }finally{await p.close()}
}
try{
  await inspect(844,390,1.75,true)
  if(all)for(const d of [[375,667],[620,498],[568,320],[1080,505],[812,375],[640,640]])await inspect(...d)
}finally{
  await browser.close()
  await writeFile(root+'bilan.json',JSON.stringify({checked,layouts,errors},null,2))
}
console.log(checked.length,'écrans',layouts.length,'centres inaccessibles',errors.length,'erreurs')
assert.deepEqual(errors,[])
assert.deepEqual(layouts,[])
