/**
 * node --import tsx tests/theatre-review.mjs [--full] [--effects]
 * Comparer les squelettes du Théâtre en lecture normale, en recherche arrière
 * et aux trois autres vitesses. --full contrôle chaque image de chaque film.
 * Sans ce drapeau, tester chaque événement, ses reprises et un pas sur 17.
 * En direct et via le transport Wi-Fi simulé, comparer aux mêmes images,
 * y compris après un arrêt sur le contact ou une rafale d'instantanés.
 * --effects ajoute le contrôle des contacts, de la géométrie des traînées
 * et de l'encre après recherche, masquage et relecture de cinq combats.
 */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {config} from '../tools/config.mjs'
import {samplePlugins} from '../tools/essayage.mjs'
import {Combat} from '../src/combat.ts'
import {Career} from '../src/career.ts'
import {Rival} from '../src/combat-ai.ts'
import {legacy,versus,local,aerialVictory,crossing,record} from './scrubber-fixtures.ts'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const full=process.argv.includes('--full')
const effectsOnly=process.argv.includes('--effects-only')
const checkEffects=effectsOnly||process.argv.includes('--effects')
function impactFilm(p1,p2,stage,seed){
  const options={p1,p2,mode:'cpu',seed,difficulty:2,wins:2}
  const cpu=new Rival(seed^0x528aa7b,2),c=new Combat(options),owner=new Career(null)
  const tape=owner.begin('duel',options,stage,[stage%4,2])
  while(c.phase!=='end'&&c.frame<24000){
    const first=c.phase==='fight'&&!c.freeze?cpu.think(c.fighters[0],c.fighters[1],c.projectiles):{}
    c.step(first)
    tape.push(first,c.cpuInput)
  }
  tape.finish(c)
  assert.ok(owner.profile.replays[0])
  return owner.profile.replays[0]
}
const films=[...legacy,...[0,1,2,3].map(versus),local(),local(false),crossing(),...[0,1,2,3].map(aerialVictory)]
// Les deux prolongations suivent une égalité au gong et un double K.-O.
// Dans le dernier duel, une onde bloquée suffit à départager les adversaires.
const clockFilms=[0,1,2].map(mode=>record({p1:0,p2:mode===2?3:0,mode:'local',intro:false,wins:1},c=>{
  if(mode===2)return [{skill:c.frame===0},{guard:true}]
  const attack=c.frame%12===0
  if(c.overtime)return [{right:true,light:attack},{}]
  return mode?[{right:true,light:attack},{left:true,light:attack}]:[{},{}]
}))
const source=`
import * as T from 'three'
import {Combat,HZ} from './src/combat'
import {Director} from './src/direction'
import {Session} from './src/session'
import {Faceoff} from './src/faceoff'
import {LanClient} from './src/lan'
import {Career} from './src/career'
import {Theatre} from './src/theatre'
import {Hud} from './src/hud'
import {playback,playbackOptions} from './src/career-replay'
import {packFrame,readFrame} from './src/lan-types'
import {preferences as pref} from './src/preferences'
import {fx,resize} from './src/viewport'
import {styling} from './src/styling'
import {model} from './src/wardrobe'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true,preserveDrawingBuffer:false})
document.querySelector('#boot').remove()
pref.vibration=false
window.ready=Promise.all([styling(),...[0,1,2,3].map(id=>model(id).ready)])
resize(renderer)
let draws=0
renderer.render=Faceoff.prototype.draw=()=>{draws++}
function sampleEffects(d,frames){
  const paint=d.effects.update.bind(d.effects)
  d.effects.update=(...args)=>{if(frames?.has(d.combat.frame))paint(...args)}
}
function opened(film,samples){
  const c=new Combat(playbackOptions(film))
  const hud=new Hud({mode:film.mode,hero:film.hero,rival:film.opponent,stage:film.stage},0,c,true,false,film.skins)
  const d=new Director(renderer,film.stage,c,film.skins)
  // Les matrices sont lues avant l'envoi au GPU. Toute la mise en scène,
  // les contacts et les raccords passent par les vraies classes du jeu.
  d.stage.update=()=>{}
  sampleEffects(d,samples)
  d.contact.update=()=>{}
  const t=new Theatre(film,d,hud,renderer,events=>{for(const e of events){hud.event(e,c);d.event(e)}})
  d.render(0,0)
  return {d,t,c}
}
window.verifyHud=(film,mode)=>{
  const text=sel=>document.querySelector(sel)?.textContent
  const expect=(ok,note)=>{if(!ok)throw Error('Chrono '+mode+' · '+note)}
  const end=mode===2?'Temps !':'K.O.'
  for(const network of [false,true]){
    const game=new Combat(playbackOptions(film)),next=playback(film)
    const c=network?new Combat(playbackOptions(film)):game
    const hud=new Hud({mode:network?'lan':'local',hero:film.hero,rival:film.opponent,stage:film.stage},0,c,false,network,film.skins)
    let seen,waiting=false,ready=false,blocked=false
    while(game.frame<film.frames){
      const events=game.step(...next())
      // Simuler le rendu de plusieurs instantanés au cours d'une même
      // image. L'égalité au gong n'émet aucun événement.
      if(network){
        if(!events.length&&game.frame%3)continue
        readFrame(c,JSON.parse(JSON.stringify(packFrame(game,1,events))))
      }
      for(const event of events)hud.event(event,c)
      hud.update(c,(network?3:1)/HZ)
      if(c.overtime&&c.phase==='fight'){
        const banner=document.querySelector('#banner b')
        expect(banner?.textContent==='Point décisif'&&text('#timer')==='!','point décisif')
        expect(text('#hp0')==='1 PV'&&text('#hp1')==='1 PV','vie décisive')
        for(const i of [0,1])expect(document.querySelector('#old'+i).style.transform===
          document.querySelector('#life'+i).style.transform,'traîne de vie en prolongation')
        expect(!seen||seen===banner,'annonce répétée')
        seen=banner
      }
      if(c.phase==='ko')expect(text('#banner .ko b')===end,'verdict')
      if(events.some(e=>e.type==='block')){
        expect(text('#hp1')==='99 %','dégâts partiels de garde')
        blocked=true
      }
      const cooldown=c.fighters[0].skillCooldown
      if(cooldown>0&&cooldown<=6){
        expect(text('#load')==='0,1','dernière fraction de recharge')
        waiting=true
      }
      if(waiting&&!cooldown){
        expect(text('#load')===''&&!document.querySelector('.pad.skill.loading'),'fin de recharge')
        ready=true
      }
    }
    expect(mode===2?blocked&&ready&&!seen:!!seen,'cas attendu')
  }
  const {d,t,c}=opened(film)
  let onset=0
  try{
    while(c.frame<film.frames){
      t.tick(1/HZ)
      if(!onset&&c.overtime){
        onset=c.frame
        expect(text('#banner b')==='Point décisif','point en relecture')
      }
      if(c.phase==='ko')expect(text('#banner .ko b')===end,'verdict en relecture')
    }
    if(onset){
      t.go(onset+2);t.tick(0)
      expect(!text('#banner')&&text('#timer')==='!','annonce périmée après recherche')
      t.go(onset-2);t.tick(0)
      t.command('run');t.tick(2/HZ)
      expect(c.frame===onset&&text('#banner b')==='Point décisif','reprise avant le point')
    }
  }finally{d.dispose()}
}
function snapshot(d){
  return d.team.map(m=>{
    const world=m.root.matrixWorld
    return {
      matrices:m.bones.map(b=>b.clone().premultiply(world)),
      joints:[m.joints.head,...m.joints.hands,...m.joints.feet].map(v=>v.clone().applyMatrix4(world)),
      grip:m.mat.uniforms.grip.value,wind:m.mat.uniforms.motion.value.y,
      eyes:m.mat.uniforms.expression.value.clone()
    }
  })
}
// Une partie locale et son équivalent réseau rejouent les deux entrées
// enregistrées. Les instantanés passent par le décodeur du client à chaque
// pas, même lorsque plusieurs d'entre eux arrivent avant le prochain dessin.
function live(film,compare,cadence,network,samples){
  const {hero,opponent:rival,stage,skins}=film
  const g={mode:network?'lan':'local',hero,rival,stage,sessionDyes:skins,rounds:2,difficulty:2}
  const audio={sfx(){},music(){},intensity(){}}
  const next=playback(film)
  let session,peer,packet,authority,keys,ended=false
  const name=(network?'Wi-Fi ':'local ')+cadence.join('/')
  if(network){
    authority=new Combat(playbackOptions(film))
    const socket={readyState:1,bufferedAmount:0,send(){},close(){this.readyState=3}}
    const side=hero%2
    const match={stage,p1:{id:hero,skin:skins[0]},p2:{id:rival,skin:skins[1]}}
    peer=new LanClient({
      ...[match.p1,match.p2][side],stage,onStart(){},onChange(){},onEvents:e=>session.events(e)
    },{url:'memory',connect:()=>socket})
    if(side)peer.join('2468')
    else peer.host()
    socket.onopen()
    packet=data=>socket.onmessage({data:JSON.stringify(data)})
    packet({t:'room',side,code:'2468',ready:[true,true],match})
    packet({t:'start',game:1,match})
    if(peer.status!=='playing')throw Error('Ouverture du duel Wi-Fi')
  }
  session=new Session(renderer,g,new Career(null),audio,()=>{ended=true},()=>{},undefined,peer)
  if(!network)session.controls.read=i=>{
    if(i===0)keys=next()
    return keys[i]
  }
  const {director:d,combat:c}=session
  d.stage.update=d.contact.update=()=>{}
  sampleEffects(d,samples)
  let n=0,suspended=false
  try{
    while(c.frame<film.frames){
      const step=cadence[n++%cadence.length]
      if(n>4*film.frames)throw Error(name+' · fin non atteinte')
      if(network){
        const previous=draws
        for(let i=0;i<step&&authority.phase!=='end';i++){
          const events=authority.step(...next())
          const frame=packFrame(authority,1,events)
          packet(frame)
          if(authority.frame%73===0)packet(frame)
        }
        if(draws!==previous)throw Error(name+' · dessin prématuré de la scène')
        if(c.frame!==authority.frame)throw Error(name+' · instantané perdu')
      }
      session.tick(network?1/HZ:step/HZ)
      compare(d,c.frame,name)
      if(session.paused)session.pause(false)
      if(!suspended&&c.freeze>0&&!c.fighters.some(f=>f.action==='super')){
        const before=c.frame
        suspended=true
        session.pause(true)
        session.tick(3)
        if(c.frame!==before)throw Error(name+' · pause ignorée')
        compare(d,before,name+' · pause')
        if(!network){
          session.camera(true)
          session.tick(.5)
          compare(d,before,name+' · caméra')
          session.camera(false)
        }
        // Un menu Wi-Fi laisse le duel avancer dès le prochain paquet.
      }
    }
    if(!ended||!suspended||c.frame!==film.frames)throw Error(name+' · issue ou pause')
  }finally{
    session.dispose()
    if(peer?.onSample)throw Error('Écoute Wi-Fi encore attachée')
    peer?.leave()
  }
}
// Comparer le dessin de référence, le retour arrière et la partie locale
// au même pas. Sur le GPU, on lirait également le décor et les personnages.
// Ici on compare directement le lot 3D transparent et l'encre du premier plan.
window.verifyEffects=(film,reduced)=>{
  pref.reduced=reduced
  pref.quality=reduced?0:1
  const samples=new Set(),sim=new Combat(playbackOptions(film)),next=playback(film)
  while(sim.frame<film.frames){
    for(const e of sim.step(...next())){
      if(!['hit','block','break','parry','super','ko','land'].includes(e.type))continue
      const times=e.type==='super'||e.type==='ko'?[0,5,12,24]:[0,4]
      for(const dt of times)if(sim.frame+dt<film.frames)samples.add(sim.frame+dt)
    }
  }
  const {d,t,c}=opened(film,samples),reference=new Map()
  const canvas=document.createElement('canvas')
  canvas.width=112;canvas.height=52
  const g=canvas.getContext('2d',{willReadFrequently:true})
  const tips={jab:1,cross:0,hook:1,uppercut:0,airPunch:1,kick:3,airKick:3,sweep:3}
  let contacts=0,maxMiss=0,maxPos=0,maxColor=0,maxInk=0,comparisons=0
  function picture(d){
    const {space:s,bursts}=d.effects
    g.clearRect(0,0,112,52)
    g.drawImage(fx,0,0,112,52)
    const ink=g.getImageData(0,0,112,52).data
    // L'équivalence des couleurs transparentes est évaluée en alpha prémultiplié.
    for(let i=3;i<ink.length;i+=4)for(let k=i-3;k<i;k++)ink[k]*=ink[i]/255
    return {xyz:s.xyz.slice(0,3*s.n),tint:s.rgba.slice(0,4*s.n),ink,
      events:bursts.map(b=>[b.type,b.action,b.seed,b.x,b.y,b.z??.09])}
  }
  function compare(d,frame,kind='saut'){
    const a=reference.get(frame)
    if(!a||kind.includes('caméra'))return
    const b=picture(d),label=kind+' · image '+frame
    comparisons++
    if(JSON.stringify(a.events)!==JSON.stringify(b.events))throw Error(label+' · contact décalé')
    if(a.xyz.length!==b.xyz.length)throw Error(label+' · géométrie '+a.xyz.length+' / '+b.xyz.length)
    for(let i=0;i<a.xyz.length;i++)maxPos=Math.max(maxPos,Math.abs(a.xyz[i]-b.xyz[i]))
    for(let i=0;i<a.tint.length;i++)maxColor=Math.max(maxColor,Math.abs(a.tint[i]-b.tint[i]))
    let ink=0
    for(let i=0;i<a.ink.length;i++)ink+=Math.abs(a.ink[i]-b.ink[i])
    maxInk=Math.max(maxInk,ink/a.ink.length)
    if(!(maxPos<.002&&maxColor<=1&&maxInk<.35))throw Error(label+' · trait '+[maxPos,maxColor,maxInk])
  }
  try{
    while(c.frame<film.frames){
      t.tick(1/HZ)
      if(!samples.has(c.frame))continue
      for(const b of d.effects.bursts){
        if(b.t||b.type!=='hit'||tips[b.action]===undefined)continue
        const tip=d.effects.hands[b.side].joints[tips[b.action]]
        const delta=Math.hypot(tip.x-b.x,tip.y-b.y)
        if(!(delta<.32))throw Error(b.action+' · impact à '+delta+' du gant ou du pied à '+c.frame+' · '+JSON.stringify({x:b.x,y:b.y,tip}))
        maxMiss=Math.max(maxMiss,delta)
        contacts++
      }
      reference.set(c.frame,picture(d))
    }
    let toggle=true
    for(const frame of [...samples].sort((a,b)=>b-a)){
      t.go(frame)
      t.tick(0)
      compare(d,frame)
      if(toggle&&d.effects.bursts.some(b=>b.type==='hit'&&!b.t)){
        toggle=false
        t.command('fx');t.tick(0)
        if(d.effects.space.n||picture(d).ink.some(v=>v))throw Error('Effet encore visible sur le plan nu')
        t.command('fx');t.tick(0)
        compare(d,frame,'réactivation')
      }
    }
  }finally{d.dispose()}
  live(film,compare,[2],false,samples)
  if(!contacts||comparisons<samples.size)throw Error('Échantillon incomplet')
  return {contacts,maxMiss,maxPos,maxColor,maxInk,comparisons}
}
window.analyze=(film,full)=>{
  const {d,t,c}=opened(film)
  const {deck}=t
  const queue=new Set([0,1,film.frames])
  const keep=new Map([[0,snapshot(d)]])
  let positions=0,maxWind=0
  while(c.frame<deck.length){
    const was=c.frame
    const cut=was===deck.length-1?d.camera.position.clone():null
    t.tick(1/HZ)
    if(c.frame!==was+1)throw Error('Cadence interrompue')
    // À la dernière image, le vainqueur reste en place jusqu'à la coupe
    // du bilan. Tolérer 2 cm de mouvement résiduel de la caméra.
    if(cut&&c.phase==='end'&&cut.distanceTo(d.camera.position)>.02)throw Error('Saut de caméra au bilan')
    for(const e of deck.events){
      const samples=e.type==='ko'?[0,1,2,4,8,12,16,24,32,46,48,54,60,67,75,90,103,109]:
        e.type==='super'?[0,1,5,7,8,10,14,19,25,32]:[0,1,5,8]
      for(const dt of samples)queue.add(c.frame+dt)
    }
    if(full||queue.has(c.frame)||c.frame%17===0)keep.set(c.frame,snapshot(d))
  }
  function compare(d,frame,rate='saut'){
    const original=keep.get(frame)
    if(!original)return
    positions++
    const actual=snapshot(d)
    for(const i of [0,1]){
      const before=original[i],now=actual[i],f=d.combat.fighters[i]
      const context=rate+' · image '+frame+' · J'+(i+1)+' · '+f.action+'+'+f.age
      for(const [j,l] of before.matrices.entries()){
        if(!l.equals(now.matrices[j]))throw Error(context+' · matrice '+j)
      }
      for(const [j,p] of before.joints.entries()){
        if(!p.equals(now.joints[j]))throw Error(context+' · articulation '+j)
      }
      if(before.grip!==now.grip||!before.eyes.equals(now.eyes))throw Error(context+' · main ou regard')
      // Le drapé suit un amortisseur continu. Sa queue exponentielle après
      // 48 pas représente moins de 2 millionièmes de la commande de vent.
      maxWind=Math.max(maxWind,Math.abs(before.wind-now.wind))
      if(!(maxWind<2e-6))throw Error(context+' · vent '+maxWind)
    }
  }
  for(const frame of [...keep.keys()].reverse()){
    t.go(frame)
    t.tick(0)
    if(deck.frame!==frame)throw Error('Image non atteinte')
    compare(d,frame)
  }
  d.dispose()
  for(const [delta,speed] of [[1,2],[.5,.5],[.5,.25]]){
    const {d,t,c}=opened(film)
    for(let i=0;i<4&&t.rate!==speed;i++)t.command('speed')
    if(t.rate!==speed)throw Error('Vitesse indisponible')
    for(let steps=0;c.frame<film.frames;steps++){
      const last=c.frame
      t.tick(delta/HZ)
      if(last!==c.frame)compare(d,c.frame,speed)
      if(steps>film.frames*8)throw Error('Lecture interrompue')
    }
    d.dispose()
  }
  const screens=positions
  if(film.version===2&&film.options.intro!==false){
    const rates=full?[[3],[2],[1],[.5],[1,2,1,3,1,2]]:[[1,2,1,3,1,2]]
    for(const cadence of rates)live(film,compare,cadence,false)
    // Zéro signifie qu'aucun instantané n'est arrivé. Une reprise chargée
    // de 24 pas doit retrouver la pose correcte sans 24 passes GPU.
    live(film,compare,[1,0,2,1,3,0,1,24,1,2],true)
  }
  return {positions:screens,live:positions-screens,maxWind,seeks:keep.size}
}
`
const {outputFiles}=await build({...config,plugins:samplePlugins,write:false,entryPoints:[],
  stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'}})
const html=await readFile('index.html','utf-8')
const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
try{
  const page=await browser.newPage({viewport:{width:896,height:414},isMobile:true,hasTouch:true})
  const faults=[]
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text())})
  page.on('pageerror',err=>faults.push(err.message))
  await page.setContent(html.replace(/<script[^>]*>.*?<\/script>/g,'').replace(/<link[^>]*>/g,''))
  await page.addScriptTag({content:outputFiles[0].text})
  assert.deepEqual(faults,[])
  await page.evaluate(()=>window.ready)
  for(const [mode,film] of clockFilms.entries()){
    await page.evaluate(([film,mode])=>window.verifyHud(film,mode),[film,mode])
    assert.deepEqual(faults,[])
  }
  console.log('Chrono, prolongations, dégâts bloqués et recharge · direct, instantanés Wi-Fi et relecture')
  let positions=0,seeks=0,live=0
  if(!effectsOnly)for(const film of films){
    const report=await page.evaluate(([film,full])=>window.analyze(film,full),[film,full])
    if(full)assert.equal(report.seeks,film.frames+1)
    assert.deepEqual(faults,[])
    positions+=report.positions
    live+=report.live
    seeks+=report.seeks
    console.log('Film v'+film.version+' · '+film.hero+' / '+film.opponent+' · '+film.frames+' images · '+report.seeks+' sauts')
  }
  if(!effectsOnly){
    console.log(films.length+' films · '+seeks+' sauts · '+positions*2+' squelettes strictement identiques')
    assert.ok(live>0)
    console.log('Direct et Wi-Fi · '+live*2+' squelettes identiques aux films')
  }
  if(checkEffects){
    const examples=[[0,1,0,3],[1,2,1,3],[2,3,2,5],[3,0,3,4],[3,1,3,4]]
    for(const [a,b,stage,seed] of examples){
      const film=impactFilm(a,b,stage,seed)
      for(const reduced of [false,true]){
        const report=await page.evaluate(([film,r])=>window.verifyEffects(film,r),[film,reduced])
        assert.deepEqual(faults,[])
        console.log('Effets · '+a+' / '+b+' · '+(reduced?'réduits':'normaux'),report)
      }
    }
  }
}finally{
  await browser.close()
}
