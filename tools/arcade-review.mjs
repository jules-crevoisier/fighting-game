/**
 * Contrôle en navigateur des leçons, des épreuves et de trois parcours Arcade.
 * node --import tsx tools/arcade-review.mjs [--captures] [--dojo | --arcade | --archive | --analysis | --trials | --touch | --dual | --drill] [--level=0|1|2]
 * Toutes les actions passent par le tactile ou le clavier. L'horloge, les
 * entrées de l'IA et le score sont exclusivement ceux du jeu.
 */
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {config} from './config.mjs'
import {samplePlugins} from './essayage.mjs'
import {dualPath} from './dual-path.mjs'
import {drillPath} from './drill-path.mjs'
import {cast,stages} from '../src/data.ts'
import {chapterStages,endings,ladder,levels,rounds,passages} from '../src/routes.ts'
import {lessons} from '../src/lessons.ts'
import {trials} from '../src/trials.ts'
import {SEAL_CREDITS,SEAL_XP} from '../src/career.ts'
import {Combat} from '../src/combat.ts'
import {Coach} from '../src/coach.ts'
import {playback,playbackOptions} from '../src/career-replay.ts'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const flags=process.argv.slice(2)
const captures=flags.includes('--captures')
const dojo=flags.includes('--dojo'),arcade=flags.includes('--arcade'),masks=flags.includes('--trials')
const touch=flags.includes('--touch'),dual=flags.includes('--dual'),archive=flags.includes('--archive')
const analysis=flags.includes('--analysis'),drill=flags.includes('--drill')
const level=flags.find(v=>v.startsWith('--level='))?.split('=')[1]
if([dojo,masks,touch,dual,archive,analysis,drill,arcade||level!==undefined].filter(Boolean).length>1||flags.some(v=>!/^--(dojo|arcade|archive|analysis|trials|touch|dual|drill|captures|level=[012])$/.test(v))){
  throw Error('Combinaisons prévues · --captures · --dojo | --trials | --touch | --dual | --drill | --archive | --analysis | --arcade [--level=0|1|2]')
}
if(captures)await mkdir('output/playwright',{recursive:true})

// Même compilation que la distribution, entièrement en mémoire, sans charger
// d'ancienne copie du cache ni lancer de serveur accessible sur le réseau.
const bundle=await build({...config,plugins:[...(config.plugins??[]),...samplePlugins],write:false,define:{__DEV__:'false'},minify:true,legalComments:'inline',treeShaking:true})
const origin='http://127.0.0.1:5482'
const files=new Map([
  ['/',{contentType:'text/html; charset=utf-8',body:await readFile('index.html')}],
  ['/icon.svg',{contentType:'image/svg+xml',body:await readFile('icon.svg')}],
  ['/manifest.webmanifest',{contentType:'application/manifest+json',body:await readFile('manifest.webmanifest')}],
  ['/game.js',{contentType:'text/javascript; charset=utf-8',body:Buffer.from(bundle.outputFiles[0].contents)}]
])
const landscape={width:844,height:390}
const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
const errors=[]
let page
const log=message=>console.log('  · '+message)
const command=name=>page.locator('[data-cmd="'+name+'"]')
const press=async (...names)=>{for(const name of names)await command(name).tap()}
const title=async selector=>(await page.locator(selector).textContent()).trim()
const wait=ms=>page.waitForTimeout(ms)
async function photo(name){
  if(!captures)return
  await wait(340)
  await page.screenshot({path:'output/playwright/arcade-'+name+'.png'})
}
async function start(){
  const context=await browser.newContext({viewport:landscape,isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'fr-FR',serviceWorkers:'block'})
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url())
    const file=url.origin===origin&&files.get(url.pathname)
    if(file)await route.fulfill(file)
    else await route.abort()
  })
  page=await context.newPage()
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.setDefaultTimeout(14000)
  await page.goto(origin)
  await command('play').waitFor()
}

// Deux contacts physiques sont nécessaires pour Bas+Pied, Avant+Pied et
// Bas+Poing. Les coordonnées sont recalculées après la rotation de l'écran.
async function touchControls(){
  const cdp=await page.context().newCDPSession(page)
  return async (button,ms=145,direction)=>{
    const points=[]
    if(direction){
      const stick=await page.locator('[data-stick]').boundingBox()
      const portrait=await page.locator('#game.rotated').count()
      const [x,y]=direction
      points.push({id:1,x:stick.x+stick.width*(.5+.312*(portrait?-y:x)),
        y:stick.y+stick.height*(.5+.312*(portrait?x:y))})
    }
    if(button){
      const pad=await page.locator('[data-pad="'+button+'"]').boundingBox()
      points.push({id:2,x:pad.x+pad.width/2,y:pad.y+pad.height/2})
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
    try{
      if(typeof ms==='function')await ms()
      else await wait(ms)
    }finally{
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
  }
}

async function practice(){
  const hold=await touchControls()
  await press('dojo','pick:0','side:1','pick:3','lessons','lesson:0','accept','stage:1','go')
  await page.locator('[data-pad=light]').waitFor()
  const done=page.locator('.lesson-done')
  const actions=[
    ()=>hold('dash'),
    ()=>hold('light',735),
    ()=>hold('heavy',170,[0,1]),
    async n=>{await hold('',185,[0,-1]);await wait([286,328,255][n%3]);await hold('heavy')},
    ()=>hold('heavy',130,[1,0]),
    ()=>hold('light',150,[0,1]),
    ()=>hold('skill'),
    ()=>hold('guard',2200),
    async()=>{
      for(let j=0;j<35&&!await done.count();j++){
        await hold('guard',105)
        await wait(81+j%4*11)
      }
    },
    ()=>hold('super')
  ]
  assert.equal(lessons.length,actions.length)
  for(const [index,perform] of actions.entries()){
    if(index===5){
      await page.setViewportSize({width:390,height:844})
      await page.locator('#game.rotated').waitFor()
    }
    const label=lessons[index].name
    assert.ok((await title('.instruction')).includes(label))
    if(index===0||index===5)await photo('dojo-'+(index+1))
    let pass=false
    for(let n=0;n<4&&!pass;n++){
      if(n)await press('reset')
      await perform(n)
      pass=await done.waitFor({timeout:1350}).then(()=>true,()=>false)
    }
    assert.ok(pass,'Leçon à revoir · '+label)
    assert.equal(await page.locator('.pad.held').count(),0)
    log('Leçon '+(index+1)+' · '+label)
    await press('lesson:'+(index+1===actions.length?-1:index+1))
  }
  await command('training').waitFor()
  await press('lessons')
  assert.equal(await page.locator('.lesson-list button .ic').count(),lessons.length)
  await photo('lecons-validees')
  await press('back')
  await page.setViewportSize(landscape)
  await page.locator('#game:not(.rotated)').waitFor()
  await press('pause','cancel','home')
  await command('play').waitFor()
}

// La lecture de sauvegarde se limite au profil éphémère. Le test ne règle
// ni les compteurs, ni la progression, ni la vitesse de la simulation.
async function progress(id){
  const profile=await page.evaluate(()=>{
    const entry=JSON.parse(localStorage.getItem('fangshift.career')??'null')
    return entry?JSON.parse(entry.data).profile:null
  })
  return {xp:profile?.xp??0,coins:profile?.coins??250,hero:profile?.heroes[id].xp??0,seals:profile?.heroes[id].seals??0}
}
async function compact(selector){
  const errors=await page.locator(selector).evaluate(node=>{
    const warnings=[]
    const range=document.createRange()
    for(const child of node.querySelectorAll('button,b,span,strong,p,em,h3')){
      if(!child.textContent.trim()||child.clientHeight<1)continue
      const box=child.getBoundingClientRect()
      // Les pseudo-éléments de hit-test des boutons dépassent volontairement
      // le fond. Mesurer les glyphes et leurs descendants sans cette marge.
      range.selectNodeContents(child)
      const ink=range.getBoundingClientRect()
      if(box.left<-.6||box.top<-.6||box.right>innerWidth+.6||box.bottom>innerHeight+.6||
         ink.width>box.width+3||ink.height>box.height+3){
        warnings.push([child.textContent.trim(),Math.round(box.width),Math.round(box.height),Math.round(ink.width),Math.round(ink.height)])
      }
    }
    return warnings
  })
  assert.deepEqual(errors,[],'Libellés tronqués · '+JSON.stringify(errors))
}

async function maskRun(id){
  const name=cast[id].name,trial=trials(id)[0]
  const hold=await touchControls()
  if(id!==0){
    await page.setViewportSize([landscape,{width:390,height:844},{width:640,height:360},{width:360,height:720}][id])
    await page.locator(id%2?'#game.rotated':'#game:not(.rotated)').waitFor()
  }
  async function enter(fromBook=false){
    if(fromBook){
      await page.getByRole('button',{name:'Combattants',exact:true}).tap()
      await press('pick:'+id,'book:0')
      assert.ok((await title('[data-cmd=toDojo]')).includes('1 / 12'),name+' · maîtrise du masque')
      await press('toDojo')
      assert.ok((await title('.dojo-guide strong')).includes(name))
    }else await press('dojo','pick:'+id,'side:1','pick:'+((id+1)%4),'lessons','masks')
    assert.equal(await page.locator('.dojo-row').count(),trials(id).length)
    assert.equal(await page.locator('[data-cmd^="test:"]').count(),12)
    await photo('epreuves-'+name)
    await compact('.dojo-book')
    await press('test:0:0','accept','stage:'+id,'go')
    await page.locator('[data-pad=light]').waitFor()
    assert.equal(await title('.m0 .health-label strong'),name)
    await page.locator('#lesson').getByText(trial.name,{exact:false}).first().waitFor()
  }
  async function shown(){
    await page.locator('#lesson[data-phase=shown]').waitFor()
    assert.equal(await title('.test-task'),'À toi de jouer')
    await page.locator('#lesson[data-phase=play]').waitFor()
    assert.equal(await command('tier').count(),0)
  }
  const verify=async tier=>{
    const rule=trial.tiers[tier]
    const pane=page.locator('#lesson')
    await pane.getByText(rule.text,{exact:false}).first().waitFor()
    await compact('#lesson')
  }
  const before=await progress(id)
  await enter()
  await page.locator('#lesson[data-phase=demo]').waitFor()
  await photo('demo-'+name)
  await shown()
  await verify(0)
  assert.deepEqual(await progress(id),before,name+' · gain en regardant')
  if(id===0){
    await hold('heavy')
    await page.getByText('Geste attendu',{exact:false}).first().waitFor()
    await photo('erreur-'+name)
    await page.getByText('Geste attendu',{exact:false}).first().waitFor({state:'hidden'})
    await press('demo')
    await shown()
    assert.deepEqual(await progress(id),before)
  }
  await press('again')
  await hold('skill')
  await command('tier').waitFor()
  await photo('sceau-'+name)
  const reward=await progress(id)
  assert.deepEqual(reward,{xp:before.xp+SEAL_XP,coins:before.coins+SEAL_CREDITS,hero:before.hero+SEAL_XP,seals:1},
    name+' · premier sceau')
  await press('tier')
  await verify(1)
  await photo('deuxieme-'+name)
  await page.reload()
  await command('play').waitFor()
  assert.deepEqual(await progress(id),reward,name+' · gain perdu au rechargement')
  await enter(true)
  await page.locator('#lesson[data-phase=play]').waitFor()
  await press('again')
  await hold('skill')
  await command('tier').waitFor()
  assert.deepEqual(await progress(id),reward,name+' · gain doublé')
  log(name+' · geste tactile, passage au deuxième sceau et premier gain unique')
  // Les onze autres consignes traversent le même écran et utilisent les
  // commandes du lecteur de démonstration. La simulation reste en temps réel.
  for(const [index,entry] of trials(id).entries())for(const [tier,rule] of entry.tiers.entries()){
    if(index===0&&tier===0)continue
    await press('masks','test:'+index+':'+tier)
    await page.locator('#lesson[data-phase=demo]').waitFor()
    assert.ok((await title('.test-hint strong')).includes(entry.name))
    assert.deepEqual(await page.locator('.test-combo b').allTextContents(),rule.steps)
    await compact('#lesson')
    if(index===2&&tier===2)await photo('defi-'+name)
    await page.locator('#lesson[data-phase=shown]').waitFor()
    assert.equal(await page.locator('.test-combo b.done').count(),rule.steps.length)
    assert.deepEqual(await progress(id),reward,name+' · gain indu pour '+entry.name)
  }
  log(name+' · douze démonstrations validées')
  if(id===0){
    // Sans prérequis, réussir directement le troisième niveau paie les
    // trois sceaux. Le seul repère de synchronisation est le HUD visible.
    await press('masks','test:3:2','again')
    let won=false
    // Lire le changement de couleur à chaque rendu, sans perdre la fenêtre
    // entre le troisième Poing et le Pied en attendant un délai arbitraire.
    const reached=count=>page.waitForFunction(n=>
      document.querySelectorAll('.test-combo b.done').length>=n||
      document.querySelector('#lesson').dataset.phase==='failed',count,{polling:'raf',timeout:2500})
    for(let n=0;n<5&&!won;n++){
      if(n)await press('again')
      await hold('light',()=>reached(1))
      await hold('heavy',()=>reached(2))
      await hold('super',133)
      await reached(3)
      won=await command('tier').isVisible()
      if(!won)log('Nouvel essai · '+await title('.test-task'))
    }
    assert.ok(won,'Lune écarlate · sept frappes au tactile')
    assert.deepEqual(await progress(id),{
      xp:reward.xp+3*SEAL_XP,coins:reward.coins+3*SEAL_CREDITS,hero:reward.hero+3*SEAL_XP,seals:1|(3<<6)
    })
    await photo('trois-sceaux')
    await press('tier')
    assert.equal(await page.locator('.dojo-seal.stamped').count(),4)
    await press('lesson:-1')
    await command('training').waitFor()
    assert.equal(await page.locator('.pad.guided,.pad.held').count(),0)
    log(name+' · sept frappes tactiles, trois sceaux et retour au dojo libre')
  }
  await press('pause','cancel','home')
  await command('play').waitFor()
  await page.setViewportSize(landscape)
  await page.locator('#game:not(.rotated)').waitFor()
}

// Le clic doit arriver au bouton visé, même quand les commandes occupent
// toute la largeur autorisée. Un simple contrôle de rectangle ignorerait
// les zones tactiles transparentes et le changement de repère en portrait.
async function touchLayout(){
  await press('settings')
  const size=page.locator('[data-option="buttons"]')
  await size.press('End')
  assert.equal(await size.inputValue(),'124')
  await page.locator('.settings footer [data-cmd=back]').tap()
  await press('dojo','pick:0','side:1','pick:1','lessons','masks','test:3:2','accept','stage:0','go')
  await page.locator('[data-pad=light]').waitFor()
  await press('again')
  const sizes=[[640,360],[568,320],[320,568],[720,360],[844,390],[740,480],[1024,768]]
  for(const left of [false,true]){
    if(left){
      await press('pause','settings','toggle:left')
      await page.locator('.settings footer [data-cmd=back]').tap()
      await press('resume')
    }
    for(const mode of ['epreuve','lecon','libre']){
      if(mode==='lecon')await press('masks','lessons','lesson:2')
      if(mode==='libre')await press('lessons','lesson:-1')
      if(mode==='epreuve'&&left)await press('lessons','masks','test:3:2','again')
      for(const [w,h] of sizes){
        await page.setViewportSize({width:w,height:h})
        await page.waitForFunction(([w,h])=>{
          const game=document.getElementById('game')
          return game.offsetWidth===Math.max(w,h)&&game.offsetHeight===Math.min(w,h)&&game.classList.contains('rotated')===(w<h)
        },[w,h])
        const blocked=await page.locator('#lesson button,[data-pad],[data-stick]').evaluateAll(nodes=>{
          const key=node=>node?.dataset.cmd??node?.dataset.pad??(node?'stick':'vide')
          const errors=[]
          for(const node of nodes){
            const r=node.getBoundingClientRect()
            for(const u of [.25,.5,.75])for(const v of [.25,.5,.75]){
              const hit=document.elementFromPoint(r.x+r.width*u,r.y+r.height*v)
                ?.closest('[data-cmd],[data-pad],[data-stick]')
              if(hit!==node)errors.push([key(node),key(hit),u,v])
            }
          }
          return errors
        })
        assert.deepEqual(blocked,[],mode+' · '+w+'×'+h+' · '+(left?'gaucher':'droitier')+' · '+JSON.stringify(blocked))
        await compact('#lesson')
        if(w===640&&mode!=='libre')await photo('tactile-'+mode+(left?'-g':'-d'))
      }
    }
  }
  log((sizes.length*6)+' configurations tactiles à 124 % · leçon, épreuve et libre')
}

// L'Arcade conserve le tirage aléatoire du jeu. On entre au contact, puis
// on alterne directs, pied et spécial, avec le Super dès que le HUD l'indique.
// Une défaite exige une vraie revanche, et reste inscrite dans le bilan.
async function fight(difficulty,attempt){
  const keys=page.keyboard
  const patterns=[['j','j','j','k','l'],['j','j','l'],['l','j','j','j','k']]
  const plan=attempt%3===2?patterns[(difficulty+1)%3]:patterns[difficulty]
  const beat=[188,202,157][difficulty]+(attempt%4)*4
  const timeout=Date.now()+135000
  const result=page.locator('.score-final')
  await page.locator('#banner .message.fight').waitFor()
  // Vérifier aussi la ruée suivie d'une série contre un adversaire mobile.
  // Changer de stratégie après une défaite, sans modifier l'adversaire.
  const rush=difficulty===2?attempt%4!==1:attempt%2===1
  // Après deux revers, resserrer la cadence à environ 40 images par
  // série. Laisser une centaine de millisecondes pour relâcher le poing.
  const period=attempt<2?700:660+attempt%3*6
  if(!rush){
    await keys.press('Space',{delay:83})
    await wait(55)
    await keys.down('u')
  }
  try{
    for(let i=0;!await result.count();i++){
      assert.ok(Date.now()<timeout,'Manche trop longue')
      if(errors.length)throw Error(errors.join(' · '))
      const start=Date.now()
      if(rush){
        await keys.down('Space')
        await keys.down('j')
        await wait(90)
        await keys.up('Space')
        await wait(period-192)
        await keys.up('j')
        await wait(Math.max(66,period-(Date.now()-start)))
        continue
      }
      const superReady=await page.locator('.pad.super.ready').count()
      const key=superReady?'o':plan[i%plan.length]
      await keys.press(key,{delay:68})
      await wait(Math.max(32,beat-(Date.now()-start)))
    }
  }finally{
    if(rush){
      await keys.up('Space')
      await keys.up('j')
    }else await keys.up('u')
  }
  await result.waitFor()
  await page.locator('.payout').waitFor()
  await checkArcadeReplay(rush)
}

// Le compteur de série disparaît rapidement. Rejouer le dernier duel depuis
// les entrées réellement reçues, y compris les défaites et les revanches.
async function checkArcadeReplay(rush){
  const tape=await page.evaluate(()=>JSON.parse(localStorage.getItem('fangshift.career.replays'))[0])
  assert.equal(tape.mode,'arcade')
  const c=new Combat(playbackOptions(tape)),next=playback(tape)
  let together=false
  for(let n=0;n<tape.frames;n++){
    const pair=next()
    if(pair[0].dash&&pair[0].light)together=true
    c.step(...pair)
  }
  assert.equal(c.phase,'end')
  assert.deepEqual(c.wins,tape.score)
  const s=c.stats[0]
  assert.deepEqual(s,tape.stats)
  const values=await page.locator('.result-pane .figures b').allTextContents()
  assert.deepEqual(values.map(v=>Number(v.replace(/\s/g,''))),[s.damage,s.maxCombo,s.hits,s.parries])
  if(rush){
    assert.ok(together,'Espace et J doivent parvenir ensemble à la simulation')
    assert.ok(s.dashes>0,'La ruée doit avoir démarré')
    log('Espace + J · '+s.dashes+' ruées · série max. '+s.maxCombo+' · film conforme au bilan')
  }
}

const savedCareer=()=>page.evaluate(()=>{
  const raw=JSON.parse(localStorage.getItem('fangshift.career')??'null')
  const profile=raw?JSON.parse(raw.data).profile:null
  const films=JSON.parse(localStorage.getItem('fangshift.career.replays')??'[]')
  return {profile,films:films.map(m=>({id:m.id,level:m.options.difficulty,rounds:m.options.wins}))}
})
// Recalculer les faits à partir du film stocké, indépendamment de la vue du
// bilan. Le navigateur n'expose ni Combat ni les compteurs d'expérience.
async function reviewPoint(side,tape){
  const c=new Combat(playbackOptions(tape))
  const coach=new Coach(side),next=playback(tape)
  const {profile}=await savedCareer()
  const actor=c.fighters[side].id
  for(let n=0;n<tape.frames;n++)coach.observe(c,c.step(...next()))
  assert.equal(c.phase,'end')
  const advice=coach.advice(c,index=>((profile.heroes[actor].seals??0)>>(2*index))&3)
  assert.ok(advice)
  const box=page.getByRole('dialog')
  await press('point:'+side)
  await box.waitFor()
  const rendered=(await box.textContent()).replace(/\s+/g,' ')
  for(const key of ['fact','tip','label'])assert.ok(rendered.includes(advice[key]),key+' · '+advice[key]+' · '+rendered)
  assert.equal(await command('point:'+side).getAttribute('aria-pressed'),'true')
  const fields=['damage','hits','maxCombo','specials','supers','dashes','throws','blocks','parries']
  const values=await box.locator('.review-bars b').evaluateAll(nodes=>nodes.map(el=>Number(el.textContent.replace(/\s/g,''))))
  assert.deepEqual(values,fields.flatMap(key=>c.stats.map(row=>row[key])))
  return advice
}
async function analyse(){
  for(const [index,driver,side] of [[0,0,0],[1,1,1],[2,1,0]]){
    const game='analyse-'+index
    await press('play','local','pick:0','side:1','pick:2','rounds:0','pads:1','accept','stage:1','go')
    await page.locator('#banner .message.fight').waitFor()
    // Un seul joueur emploie ses ondes à distance. Le bilan devra
    // distinguer son Super disponible des impacts reçus par le rival.
    const button=page.locator('[data-player="'+driver+'"][data-pad=skill]')
    const timeout=Date.now()+64000
    while(!await page.locator('#banner .ko,.score-final').count()){
      assert.ok(Date.now()<timeout,'Fin de duel attendue')
      if(!await button.evaluate(n=>n.classList.contains('loading')))await button.tap()
      await wait(215)
    }
    await command('analysis').waitFor()
    const before=await savedCareer()
    const tape=await page.evaluate(()=>JSON.parse(localStorage.getItem('fangshift.career.replays'))[0])
    assert.equal(tape.id,before.profile.history[0].id)
    assert.equal(tape.won,driver===0)
    const headline=await title('.result-pane h1')
    const results=await page.locator('.result-pane .figures b').allTextContents()
    await press('analysis')
    const other=await reviewPoint(1-side,tape)
    const advice=await reviewPoint(side,tape)
    assert.notEqual(advice.hero,other.hero)
    assert.notEqual(advice.key,other.key)
    assert.equal(advice.key,side===driver?'meter':'projectiles')
    await photo(game+'-conseil')
    if(index===0){
      await page.getByRole('dialog').locator('[data-cmd=back]').first().tap()
      assert.equal(await title('.result-pane h1'),headline)
      assert.deepEqual(await savedCareer(),before)
      await press('analysis','film')
      await command('speed').waitFor()
      assert.equal(Number(await page.locator('#rail').getAttribute('aria-valuemax')),tape.frames)
      await press('pause','report')
      assert.equal(await title('.result-pane h1'),headline)
      await press('analysis','film')
      await press('speed')
      await page.locator('.score-final').waitFor({timeout:60000})
      assert.equal(await title('.result-pane h1'),'Fin du replay')
      assert.deepEqual(await page.locator('.result-pane .figures b').allTextContents(),results)
      await press('history')
      assert.equal(await title('.result-pane h1'),headline)
      assert.deepEqual(await savedCareer(),before)
      await press('home')
      log('Conseil des deux joueurs · bilan, film direct à ×2 et profil inchangé')
    }else{
      await press('practice')
      await page.locator('#lesson').waitFor()
      assert.equal(await title('#timer'),'∞')
      assert.equal(await title('.m0 .health-label strong'),cast[advice.hero].name)
      assert.equal(await title('.m1 .health-label strong'),cast[advice.rival].name)
      assert.equal(await page.locator('[data-stick]').count(),1)
      const after=structuredClone(before)
      const hold=await touchControls()
      if(advice.trial){
        assert.ok((await title('#lesson')).includes(advice.tip))
        const phase=await page.locator('#lesson').getAttribute('data-phase')
        assert.ok(['demo','shown','play'].includes(phase),phase)
        assert.deepEqual(advice.trial,{index:3,tier:0})
        await page.locator('#lesson[data-phase=play]').waitFor()
        assert.deepEqual(await savedCareer(),before,'Aucun gain pendant la démonstration')
        const p=after.profile,h=p.heroes[advice.hero]
        p.coins+=SEAL_CREDITS
        p.xp+=SEAL_XP
        h.xp+=SEAL_XP
        h.seals=(h.seals??0)|(1<<(2*advice.trial.index))
        for(let n=0;n<2;n++){
          await press('again')
          await hold('super',130)
          await page.locator('#lesson[data-phase=won]').waitFor()
          assert.deepEqual(await savedCareer(),after,'Un seul gain pour Basse fréquence I avec J2')
        }
      }else{
        assert.ok((await title('#lesson .instruction')).includes(lessons[advice.lesson].name))
        await hold('guard',1600)
        await page.locator('.lesson-done').waitFor()
      }
      await photo(game+'-dojo')
      await press('pause','report')
      assert.equal(await title('.result-pane h1'),headline)
      assert.deepEqual(await page.locator('.result-pane .figures b').allTextContents(),results)
      await press('home')
      assert.deepEqual(await savedCareer(),after)
      log('J'+(side+1)+' · '+advice.fact+' · '+advice.label+' au dojo')
    }
    await command('play').waitFor()
  }
}

async function tower(hero,difficulty,wins,progress,finished=false){
  await command('profile').first().tap()
  await press('career:2','archive:'+hero)
  assert.equal(await title('.dispatch p'),finished?endings[hero]:cast[hero].lore)
  assert.equal(await title('.dispatch .micro.quiet'),(hero+Number(finished))+' / 4 récits')
  const choice='ascent:'+hero+':'+difficulty+':'+wins
  assert.equal(await page.locator('.climb').count(),6)
  assert.equal(await page.locator('.climb .lit').count(),progress)
  assert.equal(await command(choice).locator('.lit').count(),progress)
  const label=await command(choice).getAttribute('aria-label')
  assert.ok(label.includes(finished?'Rejouer':progress?'Reprendre · '+(progress+1)+'/3':'Démarrer'),label)
  if(finished)await photo('archive-'+hero)
  else await press(choice)
}
async function history(hero,score,stats){
  await press('career:1')
  const before=await savedCareer()
  const {profile,films}=before
  assert.equal(profile.arcadeWins,hero+1)
  const rows=page.locator('.fights .rec')
  assert.equal(await rows.count(),Math.min(profile.matches,24))
  assert.equal(await rows.locator('button').count(),3)
  assert.deepEqual(films.map(m=>m.id),profile.history.slice(0,3).map(m=>m.id))
  const visible=await rows.evaluateAll(nodes=>nodes.map(row=>({
    players:Array.from(row.querySelectorAll('img'),img=>Number(img.dataset.portrait)),
    mode:row.querySelector('p').textContent,score:row.querySelector('b').textContent,
    result:row.querySelector('h3.ink,h3.hot').textContent,
    tape:row.querySelector('button')?.dataset.cmd??''
  })))
  assert.deepEqual(visible,profile.history.map((m,i)=>({
    players:[m.hero,m.opponent],mode:'Arcade · '+stages[m.stage].name,
    score:m.score.join(' – '),result:m.won?'Victoire':'Défaite',tape:i<3?'replay:'+m.id:''
  })))
  await photo('historique-'+hero)
  await press('replay:'+films[0].id,'speed')
  await page.locator('.score-final').waitFor({timeout:135000})
  assert.equal(await title('.result-pane h1'),'Fin du replay')
  assert.equal((await title('.score-final span')).replace(/\s/g,''),score)
  assert.deepEqual(await page.locator('.result-pane .figures b').allTextContents(),stats)
  await press('history')
  assert.equal(await rows.count(),visible.length)
  assert.deepEqual(await savedCareer(),before)
  log(visible.length+' résultats · trois replays · finale à ×2 sans nouveau crédit')
  await press('back')
}
async function tour(difficulty,hero=[0,1,3][difficulty],wins=1){
  const name=archive?cast[hero].name:levels[difficulty],route=ladder(hero)
  log('Arcade '+levels[difficulty]+' · '+cast[hero].name+' · '+wins+' manche'+(wins===1?'':'s'))
  if(archive)await tower(hero,difficulty,wins,0)
  else{
    await press('play','arcade','pick:'+hero,'level:'+difficulty,'rounds:0')
    assert.equal(await command('level:'+difficulty).getAttribute('aria-pressed'),'true')
    assert.equal(await command('rounds:0').getAttribute('aria-pressed'),'true')
    await press('accept')
  }
  let finalScore,stats
  let defeats=0
  for(const [index,opponent] of route.entries()){
    const stage=stages[chapterStages[index]].name
    const rival=cast[opponent].name
    if(archive&&index>0){
      // Recharger depuis le premier relais, puis revenir à La Tour par la
      // croix du second. Les cinq autres formats doivent rester vierges.
      if(index===1)await page.reload()
      else await press('back','back')
      await command('play').waitFor()
      await tower(hero,difficulty,wins,index)
    }
    assert.equal(await title('.chapter h1'),rounds[index])
    assert.equal(await title('.chapter p'),passages[hero][index])
    assert.equal(await title('.chapter .tagline'),stage)
    assert.equal(await title('.chapter .rival h2'),rival)
    assert.equal(await page.locator('.chapter .road.done').count(),index)
    if(index===0)await photo(name+'-parcours')
    await press('go')
    for(let attempt=0;;attempt++){
      await page.locator('#timer').waitFor()
      assert.equal(await title('.m0 .health-label strong'),cast[hero].name)
      assert.equal(await title('.m1 .health-label strong'),rival)
      await fight(difficulty,attempt)
      const score=(await title('.score-final span')).replace(/\s/g,'')
      const status=await title('.result-pane h1')
      log(stage+' · '+rival+' · '+score+' · '+status)
      const points=score.split('/').map(Number)
      assert.equal(Math.max(...points),wins)
      if(archive){
        const {profile,films}=await savedCareer()
        const m=profile.history[0]
        assert.deepEqual([m.hero,m.opponent,m.stage,m.score],[hero,opponent,chapterStages[index],points])
        assert.deepEqual(films[0],{id:m.id,level:difficulty,rounds:wins})
      }
      if(points[0]===wins){
        assert.equal(status,index===2?'Tour libérée':'Victoire')
        if(index===2){
          finalScore=score
          stats=await page.locator('.result-pane .figures b').allTextContents()
          await photo(name+'-victoire')
        }
        break
      }
      assert.equal(points[1],wins)
      assert.equal(status,'Défaite')
      assert.ok(attempt<14,'Quinze défaites consécutives face à '+rival)
      defeats++
      await press('retry')
    }
    await press('continue')
  }
  const ending=page.getByRole('dialog',{name:'Épilogue'})
  await ending.waitFor()
  assert.equal((await ending.locator('p').textContent()).trim(),endings[hero])
  log(name+' · trois relais libérés · '+defeats+' revanche(s) · épilogue vérifié')
  await photo(name+'-epilogue')
  await ending.locator('[data-cmd=home]').tap()
  await command('play').waitFor()
  if(archive){
    await tower(hero,difficulty,wins,3,true)
    await history(hero,finalScore,stats)
  }
}

try {
  console.log('FANGSHIFT · '+browser.version()+' · commandes tactiles et clavier')
  await start()
  if(analysis)await analyse()
  else if(archive){
    for(const [hero,difficulty,wins] of [[0,0,1],[1,1,1],[2,0,2],[3,2,1]])await tour(difficulty,hero,wins)
  }else if(dual)await dualPath({page,command,press,title,photo,wait,log})
  else if(drill)await drillPath({page,command,press,title,photo,wait,log,compact,touchControls})
  else if(masks||touch){
    if(masks)for(const id of cast.keys())await maskRun(id)
    await touchLayout()
  }else{
    if(!arcade&&level===undefined)await practice()
    if(!dojo)for(const d of level===undefined?[0,1,2]:[Number(level)])await tour(d)
  }
  assert.deepEqual(errors,[])
  console.log('Parcours vérifié')
}catch(error){
  if(page&&captures)await photo('echec').catch(()=>{})
  if(errors.length)console.error(errors)
  throw error
}finally{await browser.close()}
