/**
 * Validation de la version Web compilée. Deux contextes isolés en boucle
 * locale. Le serveur ne reçoit que les commandes du jeu.
 * npm run build puis node --import tsx tools/lan-review.mjs [--captures]
 */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright'
import Ws from 'ws'
import {startLan} from './lan.mjs'
import {cast,stages} from '../src/data.ts'
import {LanClient} from '../src/lan.ts'
import {LAN_VERSION,LAN_LEGACY_VERSION,LAN_PATH} from '../src/lan-types.ts'
import {clientPacket,serverPacket} from '../src/lan-validation.ts'

const captures=process.argv.includes('--captures')
const faults=[]
const versions=new Set()
const viewports=[{width:844,height:390},{width:915,height:412}]
const cmd=(page,name)=>page.locator('[data-cmd="'+name+'"]')
const press=(page,name)=>cmd(page,name).tap()
const log=(msg)=>console.log('  ✓ '+msg)
const app=await startLan({host:'127.0.0.1',port:5480})
const [origin]=app.urls
let browser

// Les observations WebSocket ne pilotent jamais le duel. L'empreinte inclut
// toutes les positions, les ressources et les événements de la partie.
async function phone(viewport,i){
  const context=await browser.newContext({
    isMobile:true,hasTouch:true,viewport,deviceScaleFactor:1,locale:'fr-FR'
  })
  const page=await context.newPage()
  page.setDefaultTimeout(16000)
  page.on('pageerror',err=>faults.push('J'+(i+1)+' · '+err.message))
  page.on('console',message=>{
    if(message.type()==='error')faults.push('J'+(i+1)+' · '+message.text())
  })
  const games=[]
  page.on('websocket',ws=>{
    ws.on('framesent',({payload})=>{
      const packet=JSON.parse(payload.toString())
      if(!clientPacket(packet))faults.push('J'+(i+1)+' · commande invalide')
      if(packet.t==='host'||packet.t==='join')versions.add(packet.v)
    })
    ws.on('framereceived',({payload})=>{
      const packet=JSON.parse(payload.toString())
      if(!serverPacket(packet))faults.push('J'+(i+1)+' · réponse invalide')
      if(packet.t==='start'){
        games.push({number:packet.game,hash:createHash('sha256'),count:0,hits:[0,0],kos:0,match:packet.match})
      }
      if(packet.t!=='f')return
      const g=games.at(-1)
      if(!g||packet.game!==g.number||packet.f[0]!==g.count+1){
        if(!faults.length)faults.push('J'+(i+1)+' · instantané manquant ou hors séquence')
        return
      }
      g.count++
      g.hash.update(payload)
      for(const e of packet.e){
        if(e.type==='hit')g.hits[e.player]++
        if(e.type==='ko')g.kos++
      }
    })
  })
  await page.goto(origin)
  await cmd(page,'play').waitFor()
  return {page,games}
}

async function setup(page,id,stage){
  for(const key of ['play','lan','pick:'+id,'accept','stage:'+stage,'go'])await press(page,key)
  await cmd(page,'host').waitFor()
}
async function join(page,code){
  await page.locator('#code').fill(code)
  await press(page,'join')
}
async function fight(page,i,id){
  await page.waitForFunction(()=>Number(document.querySelector('#timer')?.textContent)<80)
  const panel=page.locator('.m'+i+' .health-label')
  assert.equal(await panel.locator('b').textContent(),'Toi')
  assert.equal(await panel.locator('strong').textContent(),cast[id].name)
  assert.match(await page.locator('#ping').textContent(),/^\d+ ms$/)
}
async function photo(page,name){
  if(!captures)return
  await page.waitForFunction(()=>![...document.querySelectorAll('.enter')].some(el=>
    el.getAnimations().some(a=>a.playState==='running'&&a.effect?.getTiming().iterations===1)
  ))
  await page.screenshot({path:'output/playwright/lan-'+name+'.png'})
}
const roomCode=async page=>(await page.locator('.room h2').filter({hasText:/\d{4}/}).textContent()).match(/\d{4}/)[0]
// Le partenaire de test utilise le vrai client, sans intervenir dans le
// profil du navigateur ni modifier les ressources du personnage à l'écran.
async function palette({page,games},skin){
  const phoneSide=skin===2?1:0
  const peer=new LanClient({
    id:0,skin,stage:0,onStart(){},onEvents(){},
    onChange(){if(peer.status==='error')faults.push('Partenaire · '+peer.message)}
  },{url:origin.replace('http:','ws:')+LAN_PATH,connect:url=>new Ws(url,{origin})})
  const wait=async status=>{
    const end=Date.now()+6500
    while(peer.status!==status){
      assert.ok(peer.status!=='error'&&Date.now()<end,peer.message)
      await delay(8)
    }
  }
  try{
    await setup(page,0,0)
    if(phoneSide===1){
      peer.host()
      await wait('waiting')
      await join(page,peer.code)
    }else{
      await press(page,'host')
      peer.join(await roomCode(page))
    }
    await wait('ready')
    peer.setReady()
    await page.locator('.checkin .ink').waitFor()
    await press(page,'ready')
    await fight(page,phoneSide,0)
    assert.deepEqual(games.at(-1).match,peer.match)
    assert.equal(peer.match[phoneSide===1?'p1':'p2'].skin,skin)
    assert.equal(peer.match[phoneSide===1?'p2':'p1'].skin,0)
    await photo(page,'livree-'+skin)
    peer.input({skill:true})
    peer.input({})
    await page.waitForFunction(side=>parseInt(document.querySelector('#hp'+side)?.textContent)<100,phoneSide)
    peer.leave()
    await page.getByText('Salon fermé').waitFor()
    await press(page,'leave')
    await cmd(page,'play').waitFor()
  }finally{peer.leave()}
}
async function chrome(){
  try{return await chromium.launch({channel:'chrome'})}
  catch{return chromium.launch()}
}

try{
  assert.equal(origin,'http://127.0.0.1:5480')
  assert.equal((await fetch(origin,{method:'HEAD'})).status,200,'Exécute npm run build avant le contrôle.')
  if(captures)await mkdir('output/playwright',{recursive:true})
  browser=await chrome()
  console.log('FANGSHIFT · '+browser.version()+' · '+origin)
  const users=await Promise.all(viewports.map(phone))
  const [a,b]=users.map(x=>x.page)
  await Promise.all([setup(a,0,1),setup(b,2,2)])
  await press(a,'host')
  const code=await roomCode(a)
  await join(b,'0000')
  await b.getByText(/Code inconnu/).waitFor()
  await join(b,code)
  for(const [i,p] of [a,b].entries()){
    await cmd(p,'ready').waitFor()
    assert.deepEqual(await p.locator('.checkin h3').allTextContents(),[cast[0].name,cast[2].name])
    assert.ok((await p.locator('.room').textContent()).includes(stages[1].name+' · Tu joues en J'+(i+1)))
  }
  log('Sélection, refus d’un code inconnu, code valide, arène de l’hôte et côtés')
  await press(a,'ready')
  await b.locator('.checkin .ink').waitFor()
  await press(a,'ready')
  await b.locator('.checkin .ink').waitFor({state:'hidden'})
  await press(b,'ready')
  await a.locator('.checkin .ink').waitFor()
  await photo(b,'salon')
  await press(a,'ready')
  await Promise.all([fight(a,0,0),fight(b,1,2)])
  log('Validation et annulation de disponibilité, lancement et HUD sur les deux écrans')

  // Les deux joueurs doivent toucher leur adversaire avec les commandes
  // tactiles. Echo peut ensuite terminer les deux manches à distance.
  await a.locator('[data-pad=skill]').tap()
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>parseInt(document.querySelector('#hp1')?.textContent)<100)))
  // Croc solaire envoie Echo au sol. Attendre qu'elle se relève avant
  // de demander la riposte, faute de quoi sa commande expire à terre.
  const impact=Number(await b.locator('#timer').textContent())
  await b.waitForFunction(t=>Number(document.querySelector('#timer')?.textContent)<=t-2,impact)
  await b.locator('[data-pad=skill]').tap()
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>parseInt(document.querySelector('#hp0')?.textContent)<100)))
  await Promise.all([photo(a,'match-j1'),photo(b,'match-j2')])
  log('Impacts réciproques avec les boutons tactiles')
  const deadline=Date.now()+115000
  while(!await b.locator('.result-pane').isVisible()){
    assert.ok(Date.now()<deadline,'Délai de fin de partie dépassé')
    const pad=await b.waitForFunction(()=>{
      if(document.querySelector('.result-pane'))return 'end'
      const timer=Number(document.querySelector('#timer')?.textContent)
      if(!(timer<80)||document.querySelector('#hp0')?.textContent==='0 %')return false
      if(document.querySelector('.pad.super.ready'))return 'super'
      if(document.querySelector('.pad.skill:not(.loading)'))return 'skill'
      return false
    })
    const key=await pad.jsonValue()
    await pad.dispose()
    if(key==='end')break
    await b.locator('[data-pad='+key+']').tap()
    // Laisser le serveur enregistrer l'impulsion même si elle se produit
    // pendant la fin d'un coup précédent et doit être répétée.
    await b.waitForTimeout(210)
  }
  for(const [i,p] of [a,b].entries()){
    const title=await p.locator('.result-pane h1').textContent()
    assert.equal(title,i?'Victoire':'Défaite')
    assert.equal((await p.locator('.score-final span').textContent()).replace(/\s/g,''),i?'2/0':'0/2')
    await p.locator('.payout').waitFor()
    await photo(p,'resultat-j'+(i+1))
  }
  const [first,second]=users.map(u=>u.games[0])
  assert.equal(first.hash.digest('hex'),second.hash.digest('hex'))
  assert.equal(first.count,second.count)
  assert.equal(first.kos,2)
  assert.ok(first.hits.every(n=>n>0))
  log(first.count+' états identiques, '+first.hits.join(' et ')+' impacts, deux K.-O. et récompenses')

  await press(a,'revanche')
  await a.locator('.checkin .ink').waitFor()
  await press(b,'revanche')
  await Promise.all([fight(a,0,0),fight(b,1,2)])
  for(const user of users){
    assert.equal(user.games.length,2)
    assert.deepEqual(user.games[1].match,first.match)
  }
  await press(b,'pause')
  await cmd(b,'resume').waitFor()
  const before=await a.locator('#timer').textContent()
  await a.waitForFunction(t=>document.querySelector('#timer')?.textContent!==t,before)
  await press(b,'leave')
  await a.getByText('Salon fermé').waitFor()
  await press(a,'leave')
  await Promise.all([a,b].map(p=>cmd(p,'play').waitFor()))
  const lastStage=stages.length-1
  await setup(a,0,lastStage)
  await join(a,code)
  await a.getByText(/Code inconnu/).waitFor()
  log('Revanche, temps continu sous la pause, abandon, retour à l’accueil et invalidation du code')

  // Nouveau salon. Le même héros doit conserver deux tenues distinctes.
  // Le premier écran est en portrait pour contrôler la rotation du jeu.
  await a.setViewportSize({width:390,height:844})
  await a.locator('#game.rotated').waitFor()
  await press(a,'host')
  await setup(b,0,2)
  await join(b,await roomCode(a))
  await Promise.all([press(a,'ready'),press(b,'ready')])
  await Promise.all([fight(a,0,0),fight(b,1,0)])
  for(const user of users){
    const {p1,p2,stage}=user.games[2].match
    assert.equal(stage,lastStage)
    assert.equal(p1.id,p2.id)
    assert.notEqual(p1.skin,p2.skin)
  }
  await a.locator('[data-pad=skill]').tap()
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>parseInt(document.querySelector('#hp1')?.textContent)<100)))
  await photo(a,'portrait')
  await b.reload()
  await a.getByText('Salon fermé').waitFor()
  await press(a,'leave')
  await Promise.all([a,b].map(p=>cmd(p,'play').waitFor()))
  log('Duel miroir, tenue distincte, commande en portrait et déconnexion par rechargement')
  assert.equal(versions.size,1)
  if(versions.has(LAN_VERSION)){
    await palette(users[1],2)
    await palette(users[1],3)
    log('Protocole '+LAN_VERSION+', livrées 2 et 3 reçues depuis chaque côté et impacts de contrôle')
  }else{
    assert.ok(versions.has(LAN_LEGACY_VERSION))
    log('Compatibilité de la version Web historique, limitée aux deux premières livrées')
  }
  assert.deepEqual(faults,[])
}catch(error){
  if(faults.length)console.error(faults.slice(0,5))
  if(captures&&browser){
    await Promise.allSettled(browser.contexts().map((c,i)=>photo(c.pages()[0],'echec-j'+(i+1))))
  }
  throw error
}finally{
  try{await browser?.close()}finally{await app.close()}
}
