// Contrôle visuel d'une partie complète sur http://127.0.0.1:5187/?i=3&a=1&b=2&seed=7
// matchStart(query) et seekMatch(frame) reproduisent les choix de deux IA à pas fixe.
// Entre deux prises de vue, les joints, la caméra, le décor et les effets évoluent
// normalement. Seule la soumission des images intermédiaires au GPU est omise.
// L'option ?live dessine chaque image. Utiliser alors la vue comme test visuel,
// et non pour mesurer la cadence de rendu d'un appareil.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {config} from './config.mjs'
const code=`
import * as T from 'three'
import {Director} from './src/direction'
import {Rival} from './src/combat-ai'
import {Combat,HZ} from './src/combat'
import {Hud} from './src/hud'
import {preferences} from './src/preferences'
import {accent} from './src/dyes'
import {model} from './src/wardrobe'
import {styling} from './src/styling'
import {viewport,resize,game,ui} from './src/viewport'
const fonts=styling()
const renderer=new T.WebGLRenderer({canvas:document.getElementById('view'),alpha:true,antialias:true,preserveDrawingBuffer:true})
const render=renderer.render.bind(renderer)
const gl=renderer.getContext()
let skip=false,current=null,session=0,timer=0
renderer.render=(...args)=>{if(!skip)render(...args)}
function setup(query){
  const q=new URLSearchParams(query)
  const n=(name,fallback)=>q.has(name)?Number(q.get(name)):fallback
  const i=n('i',0),a=n('a',i),b=n('b',(i+1)%4),seed=n('seed',19+i)
  const skins=[n('skin',0),n('alt',0)],wins=n('wins',2),difficulty=n('difficulty',2)
  const opts={p1:a,p2:b,mode:'cpu',seed,wins,difficulty,intro:true}
  return {query,q,i,a,b,opts,skins,left:n('left',2),step:n('step',1),quality:n('quality',1)}
}
function players(settings){
  const {opts,left}=settings
  return {c:new Combat(opts),bot:new Rival(opts.seed^0x528aa7b,left),frame:0}
}
function play(sim){
  const {c,bot}=sim
  const p1=c.phase==='fight'&&!c.freeze?bot.think(c.fighters[0],c.fighters[1],c.projectiles):{}
  sim.frame++
  return c.step(p1)
}
function scan(settings){
  const sim=players(settings),events=[],{c}=sim
  while(sim.frame<24000&&c.phase!=='end'){
    const list=play(sim)
    for(const ev of list){
      if(ev.type==='swing')continue
      events.push({n:sim.frame,r:c.round,p:ev.player,type:ev.type,action:ev.action,x:ev.x})
    }
  }
  if(c.phase!=='end')throw Error('Durée de duel inattendue')
  const times=t=>events.filter(e=>e.type===t).map(e=>e.n)
  return {end:sim.frame,rounds:c.round,wins:c.wins,events,ko:times('ko'),super:times('super'),fight:times('fight')}
}
window.planMatch=query=>scan(setup(query))
window.findDuel=(query,rounds=3)=>{
  for(let seed=1;seed<50;seed++){
    const s=setup('seed='+seed+'&'+query),plan=scan(s)
    const who=new Set(plan.events.filter(e=>e.type==='super').map(e=>e.p))
    if(plan.rounds===rounds&&who.size===2){
      const {ko,super:power,fight,end,wins}=plan
      return {query:s.query,ko,power,fight,end,wins}
    }
  }
}
function resizeView(){
  resize(renderer)
  game.classList.toggle('touch',!current?.q.has('desktop'))
}
window.addEventListener('resize',resizeView)
function uiTime(sim){
  if(sim.q.has('live'))return
  const {began,frame}=sim
  for(const a of ui.getAnimations({subtree:true})){
    if(!began.has(a)){
      began.set(a,frame)
      a.pause()
    }
    const age=(frame-began.get(a))*1000/HZ
    a.currentTime=age
  }
}
window.matchStart=async query=>{
  const id=++session
  cancelAnimationFrame(timer)
  const s=setup(query),{i,a,b,opts,skins,q}=s
  if(current){current.d.dispose();current=null}
  preferences.quality=s.quality
  preferences.reduced=q.has('reduced')
  await Promise.all([model(a).ready,model(b).ready,fonts])
  if(id!==session)return
  const plan=scan(s),sim=players(s),{c}=sim
  const d=new Director(renderer,i,c,skins)
  d.free=q.has('free')
  if(q.has('arcade'))d.stage.relay(accent(a,skins[0]),q.has('open'))
  const hud=new Hud({mode:'duel',p1:a,p2:b,skins,stage:i,difficulty:opts.difficulty},0,c,false,false,skins)
  ui.style.visibility=q.has('clean')?'hidden':'visible'
  current={...sim,...s,plan,d,hud,began:new WeakMap(),offscreen:0,animated:0,last:0,track:[]}
  resizeView()
  d.render(0,0)
  document.title='Duel '+i
  if(q.has('live')){
    const tick=()=>{
      if(current.frame>=plan.end)return
      advance(current,current.frame+current.step)
      timer=requestAnimationFrame(tick)
    }
    timer=requestAnimationFrame(tick)
  }
  return {end:plan.end,ko:plan.ko,super:plan.super,fight:plan.fight,wins:plan.wins}
}
const world=new T.Vector3()
function screen(p,cam){
  world.copy(p).project(cam)
  return [Math.round(500*(1+world.x)),Math.round(500*(1-world.y))]
}
function sample(s){
  const {c,frame,d,track}=s
  const heads=d.team.map(actor=>screen(world.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld),d.camera))
  const center=screen(world.set(0,1.52,-8),d.camera)
  const cut=d.signature.start>=0?d.signature.side:-1
  if(cut>=0&&(!c.freeze||c.fighters[cut].age>0||s.q.has('reduced')||s.q.has('free')))throw Error('Plan inopportun '+frame)
  if(d.team.some(t=>!t.root.visible))throw Error('Acteur masqué '+frame)
  const faces=cut<0?heads:[heads[cut]]
  if(faces.some(([x,y])=>x<0||y<0||x>1000||y>1000))s.offscreen++
  track.push({frame,heads,faces,cut,center,phase:c.phase,round:c.round,active:c.fighters.map(f=>f.action)})
}
function advance(s,target){
  const {c,d,hud,step}=s
  target=Math.min(target,s.plan.end)
  while(s.frame<target){
    if(!c.freeze||c.phase!=='fight')s.animated+=1/HZ
    const list=play(s)
    for(const e of list){
      hud.event(e,c)
      d.event(e)
    }
    if(s.frame%step!==0&&s.frame!==target)continue
    skip=s.frame!==target
    const dt=(s.frame-s.last)/HZ
    d.render(dt,s.animated)
    if(!skip||list.length||s.frame%6===0){
      hud.update(c,(s.frame-(s.uiFrame??0))/HZ)
      s.uiFrame=s.frame
      uiTime(s)
    }
    s.animated=0
    s.last=s.frame
    sample(s)
  }
  skip=false
  if(gl.getError()!==gl.NO_ERROR)throw Error('WEBGL | '+s.frame)
  const {calls,triangles}=renderer.info.render
  return {n:s.frame,round:c.round,phase:c.phase,time:c.time,hp:c.fighters.map(f=>f.hp),offscreen:s.offscreen,
    heads:s.track.at(-1)?.heads,calls,triangles,score:c.wins,relay:d.stage.motion.relay.active}
}
window.seekMatch=async frame=>{
  if(frame<current.frame)await window.matchStart(current.query)
  return advance(current,frame)
}
window.inspectMatch=()=>{
  const {plan,offscreen,frame,track,c}=current
  const unsafe=track.filter(p=>p.phase==='fight'&&p.faces.some(([x,y])=>y<123||x<51||x>949))
  const ranges=(values)=>[Math.min(...values),Math.max(...values)]
  const y=track.flatMap(p=>p.faces.map(h=>h[1]))
  const x=track.flatMap(p=>p.faces.map(h=>h[0]))
  const cuts=track.filter((p,i)=>p.cut>=0&&track[i-1]?.cut!==p.cut).map(p=>[p.cut,p.frame])
  if(new Set(cuts.map(c=>c[0])).size!==cuts.length)throw Error('Annonce répétée')
  const jumps=[]
  for(let i=1;i<track.length;i++){
    if(track[i-1].cut!==track[i].cut)continue
    const prev=track[i-1].center,point=track[i].center
    const jump=Math.hypot(point[0]-prev[0],point[1]-prev[1])
    if(jump>49)jumps.push({frame:track[i].frame,distance:jump})
  }
  if(frame===plan.end&&plan.wins.join()!==c.wins.join())throw Error('Écart avec la simulation sans rendu')
  return {frame,cuts,offscreen,unsafe:unsafe.length,firstUnsafe:unsafe[0],unsafeEnd:unsafe.at(-1),x:ranges(x),y:ranges(y),jumps:jumps.slice(0,3),
    totalJumps:jumps.length,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}
}
window.sceneTime=()=>current.d.elapsed
window.currentMatch=()=>current.plan
// Douze manches, de l'entrée en scène à la remise en garde puis au K.-O.
window.auditDuels=async (options='')=>{
  const result=[]
  const queries=['seed=3&i=0&a=0&b=3','seed=3&i=1&a=1&b=2&skin=2&alt=3',
    'seed=1&i=2&a=2&b=0&alt=1','seed=4&i=3&a=3&b=1&skin=2&alt=1']
  for(const query of queries){
    const plan=await window.matchStart(query+'&'+options)
    const events=[19,...plan.fight.map(n=>n+31),...plan.super.map(n=>n+27),...plan.ko.map(n=>n+2),plan.end]
    let maxCalls=0,maxTriangles=0
    for(const n of [...new Set(events)].sort((a,b)=>a-b)){
      const {calls,triangles}=await window.seekMatch(n)
      maxCalls=Math.max(maxCalls,calls)
      maxTriangles=Math.max(maxTriangles,triangles)
    }
    const report=window.inspectMatch()
    if(report.offscreen)throw Error('Centre du masque hors champ '+query+' '+report.offscreen)
    result.push({...report,query,rounds:plan.ko.length,maxCalls,maxTriangles})
  }
  return result
}
// Pendant huit pas d'arrêt uniquement, le masque possède son propre cadre.
// Les scripts de combat jumeaux sans rendu permettent de contrôler que cette
// présentation ne modifie aucun événement ni aucune articulation de jeu.
window.verifySignature=async ()=>{
  cancelAnimationFrame(timer)
  if(current){current.d.dispose();current=null}
  await Promise.all([0,1,2,3].map(id=>model(id).ready))
  const results=[]
  const check=(ok,name)=>{if(!ok)throw Error('Signature | '+name)}
  const reduced=preferences.reduced
  for(const sampleCase of [
    ...[0,1,2,3].flatMap(id=>[0,1].map(side=>({id,side,step:1+side}))),
    ...['reduced','training','free','double','switch'].map(test=>({id:3,side:0,step:1,test}))
  ]){
    const {id,side,step,test}=sampleCase,options={mode:test==='training'?'training':'local',
      p1:side?3-id:id,p2:side?id:3-id,seed:197,intro:false}
    preferences.reduced=test==='reduced'
    const c=new Combat(options),reference=new Combat(options)
    for(const combat of [c,reference]){
      combat.fighters[0].x=side?2.45:-3.55
      combat.fighters[1].x=side?3.55:-2.45
      for(const fighter of combat.fighters)fighter.meter=100
    }
    const d=new Director(renderer,id,c,[id,3-id])
    d.free=test==='free'
    const lights=d.team.map(actor=>actor.mat.uniforms.amb.value)
    const state=combat=>JSON.stringify([combat.frame,combat.freeze,combat.fighters,combat.wins,combat.stats])
    let active=0,poses=0,contact=0,opens=0,dt=0,clock=0
    try{
      d.render(0,0)
      for(let n=1;n<=30;n++){
        const one=n===1&&(!side||test==='double')?{super:true}:{}
        const two=n===1&&(side||test==='double')?{super:true}:{}
        if(!c.freeze)clock+=1/HZ
        const events=c.step(one,two),compare=reference.step(one,two)
        check(JSON.stringify(events)===JSON.stringify(compare),'événements / '+n)
        for(const e of events){
          if(e.type==='super')opens++
          if(e.type==='hit'&&!contact)contact=n
          d.event(e)
        }
        dt+=1/HZ
        if(n%step)continue
        if(test==='switch'&&n===4)d.free=true
        skip=n!==4&&n!==10&&n!==contact
        d.render(dt,clock)
        dt=clock=0
        const cut=d.signature.start>=0
        const expected=!test?n<=8:test==='switch'&&n<4
        check(cut===expected,'fenêtre / '+test+' / '+side+' / '+n)
        if(cut){
          check(c.freeze>0&&d.signature.side===side&&!contact,'joueur et instant')
          active++
        }
        for(const [i,actor] of d.team.entries()){
          check(actor.root.visible&&actor.mat.uniforms.amb.value===lights[i],'restitution')
          if(cut&&i!==side)continue
          const [x,y]=screen(world.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld),d.camera)
          check(x>=0&&x<=1000&&y>=0&&y<=1000,'masque / '+i+' / '+n)
          poses++
        }
        check(state(c)===state(reference),'simulation / '+n)
      }
      check(opens===(test==='double'?2:1),'déclenchement')
      if(!test)check(contact>8&&active===8/step,'première touche / '+id+' / '+side)
      check(gl.getError()===gl.NO_ERROR,'WebGL')
      results.push({...sampleCase,active,poses,contact})
    }finally{
      skip=false
      d.dispose()
      preferences.reduced=reduced
    }
  }
  return results
}
window.matchStart(location.search).then(()=>{
  const q=new URLSearchParams(location.search)
  if(q.has('t')&&!q.has('live'))return window.seekMatch(Number(q.get('t')))
})
`
const html=(await readFile('index.html','utf8')).replace(/<div id="boot">.*?<\/div>/,'').replace(/<link.*?>/g,'')
createServer(async(req,res)=>{
  try{
    if(req.url.startsWith('/game.js')){
      const result=await build({...config,entryPoints:[],stdin:{contents:code,resolveDir:process.cwd()},define:{__DEV__:'true'},write:false})
      res.setHeader('content-type','text/javascript;charset=utf-8')
      res.end(result.outputFiles[0].contents)
    }else if(req.url==='/favicon.ico'){
      res.writeHead(204)
      res.end()
    }else{
      res.setHeader('Content-Type','text/html;charset=utf-8')
      res.end(html)
    }
  }catch(e){res.writeHead(500);res.end(String(e))}
}).listen(5187,'127.0.0.1',()=>console.log('Atelier des duels http://127.0.0.1:5187',process.pid))
