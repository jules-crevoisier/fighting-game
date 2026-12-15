import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import Ws from 'ws'
import {Combat,type CombatEvent} from '../src/combat.ts'
import {stages} from '../src/data.ts'
import {LanClient,type LanClientOptions,type LanTransport,type LanPlayer} from '../src/lan.ts'
import {encodeInput,decodeInput,INPUT_LIMIT,LAN_PATH,LAN_VERSION,LAN_LEGACY_VERSION,packFrame,readFrame} from '../src/lan-types.ts'
import {clientPacket,serverPacket} from '../src/lan-validation.ts'

type Server={port:number;urls:string[];close:()=>Promise<void>}
type ServerParams={port:number;host:'127.0.0.1';schedule?:(step:()=>void)=>()=>void}
const serverPath='../tools/lan.mjs'
const {startLan}=await import(serverPath) as {startLan:(params:ServerParams)=>Promise<Server>}

async function until(check:()=>boolean,message='Réponse du salon attendue',timeout=2900){
  const before=performance.now()
  while(!check()){
    assert.ok(performance.now()-before<timeout,message)
    await delay(4)
  }
}
class Visibility extends EventTarget {
  visibilityState:DocumentVisibilityState='visible'
  hide(){
    this.visibilityState='hidden'
    this.dispatchEvent(new Event('visibilitychange'))
  }
}
async function harness(t:TestContext,realtime=false){
  let tick=()=>{}
  const params:ServerParams={host:'127.0.0.1',port:0}
  if(!realtime) params.schedule=step=>{ tick=step; return ()=>{tick=()=>{}} }
  const server=await startLan(params)
  assert.deepEqual(server.urls,['http://127.0.0.1:'+server.port])
  const origin=server.urls[0],url=origin.replace('http:','ws:')+LAN_PATH
  const players:LanClient[]=[]
  t.after(async()=>{
    for(const c of players) c.leave()
    await server.close()
  })
  function player(changes:Partial<LanClientOptions>={}){
    const events:CombatEvent[]=[],games:Combat[]=[]
    const view=new Visibility()
    const transport:LanTransport={view,url,connect:address=>new Ws(address,{origin}) as unknown as WebSocket}
    const client=new LanClient({
      id:0,skin:0,stage:2,onChange:()=>{},onEvents:e=>events.push(...e),onStart:game=>{games.push(game)},
      ...changes
    },transport)
    players.push(client)
    return {client,view,events,games}
  }
  async function paired(stage=2,p1:LanPlayer={id:0,skin:0},p2:LanPlayer={id:0,skin:0}){
    const a=player({...p1,stage}),b=player({...p2,stage:(stage+1)%stages.length})
    a.client.host()
    await until(()=>a.client.status==='waiting')
    b.client.join(a.client.code)
    await until(()=>a.client.status==='ready'&&b.client.status==='ready')
    return {a,b}
  }
  function advance(n:number){for(let i=0;i<n;i++) tick()}
  async function raw(){
    const s=new Ws(url,{origin})
    await once(s,'open')
    t.after(()=>s.close())
    return s
  }
  return {origin,url,player,paired,advance,raw}
}

async function exchange(socket:Ws,packet:unknown){
  const pending=once(socket,'message')
  socket.send(JSON.stringify(packet))
  const [data]=await pending
  const response:unknown=JSON.parse(data.toString())
  assert.ok(serverPacket(response))
  return response
}

test('Les 1 024 combinaisons de boutons ont un encodage réversible',()=>{
  for(let n=0;n<INPUT_LIMIT;n++) assert.equal(encodeInput(decodeInput(n)),n)
})

test('Chaque arène sélectionnée par l’hôte est conservée au lancement des deux côtés',async t=>{
  const h=await harness(t)
  for(const [stage,arena] of stages.entries()){
    const {a,b}=await h.paired(stage)
    for(const p of [a,b]){
      assert.equal(p.client.match?.stage,stage,arena.name)
      p.client.setReady()
    }
    await until(()=>a.client.status==='playing'&&b.client.status==='playing')
    for(const p of [a,b])assert.equal(p.client.match?.stage,stage,arena.name)
    a.client.leave()
    await until(()=>b.client.status==='closed')
  }
})

test('Un instantané ne contient pas les commandes privées et préserve les références du HUD',()=>{
  const make=()=>new Combat({p1:0,p2:2,mode:'local',intro:false})
  const server=make(),client=make()
  const a=client.fighters[0],stats=client.stats[0]
  for(let n=0;n<80;n++){
    const events=server.step({skill:true})
    const data=JSON.parse(JSON.stringify(packFrame(server,1,events)))
    assert.ok(serverPacket(data)&&data.t==='f')
    assert.equal(readFrame(client,data),true)
    assert.equal(readFrame(client,data),false)
    assert.deepEqual(packFrame(client,1,events),data)
    assert.doesNotMatch(JSON.stringify(data),/queue|parryDelay|lastInput/)
    assert.equal(a,client.fighters[0])
    assert.equal(stats,client.stats[0])
  }
})

test('Le serveur local limite les réponses HTTP à la version distribuée',async t=>{
  const {origin}=await harness(t)
  for(const path of ['/src/combat.ts','/.git/config','/package.json','/tools/lan.mjs','/node_modules/ws/index.js','/game.js.map','/dist/index.html','/%2e%2e%2fpackage.json']){
    const data=await fetch(origin+path)
    assert.equal(data.status,404,path)
    await data.text()
  }
  assert.equal((await fetch(origin,{method:'POST'})).status,405)
  assert.equal((await fetch(origin,{headers:{Origin:'https://example.invalid'}})).status,403)
  const page=await fetch(origin)
  assert.ok(page.status===200||page.status===404)
  if(page.status===200){
    assert.match(await page.text(),/FANGSHIFT/i)
    const credits=await fetch(origin+'/licences.txt')
    assert.match(credits.headers.get('Content-Type')??'',/^text\/plain/)
    assert.equal(credits.status,200)
    assert.match(await credits.text(),/three/)
    const game=await fetch(origin+'/game.js',{method:'HEAD'})
    assert.equal(game.status,200)
    assert.match(game.headers.get('Content-Type')??'',/^text\/javascript/)
    assert.ok(Number(game.headers.get('Content-Length'))>0)
    assert.equal((await game.text()).length,0)
  }
  assert.equal(page.headers.get('X-Content-Type-Options'),'nosniff')
})

test('Une origine différente ne peut pas ouvrir de salon',async t=>{
  const {url}=await harness(t)
  const socket=new Ws(url,{origin:'https://example.invalid'})
  const [error]=await once(socket,'error')
  assert.match(error.message,/403/)
})

test('Deux places par code, choix de l’hôte et seconde couleur en cas de doublon',async t=>{
  const h=await harness(t)
  const {a,b}=await h.paired()
  assert.match(a.client.code,/^\d{4}$/)
  assert.equal(a.client.code,b.client.code)
  assert.deepEqual([a.client.side,b.client.side],[0,1])
  assert.deepEqual(a.client.match,{p1:{id:0,skin:0},p2:{id:0,skin:1},stage:2})
  assert.deepEqual(a.client.match,b.client.match)
  const c=h.player().client
  c.join(a.client.code)
  await until(()=>c.status==='error')
  assert.match(c.message,/deux joueurs/)
  a.client.setReady()
  await until(()=>b.client.ready[0])
  assert.equal(b.client.status,'ready')
  b.client.setReady()
  await until(()=>a.client.status==='playing'&&b.client.status==='playing')
  assert.equal(a.games.length,1)
  assert.equal(b.games.length,1)
})

test('Les seize paires de livrées restent lisibles sur les deux écrans',async t=>{
  for(const skin of [0,1,2,3] as const){
    const h=await harness(t)
    for(const other of [0,1,2,3] as const){
      const {a,b}=await h.paired(3,{id:2,skin},{id:2,skin:other})
      const expected={p1:{id:2,skin},p2:{id:2,skin:skin===other?[1,0,3,2][skin]:other},stage:3}
      for(const {client} of [a,b]){
        assert.deepEqual(client.match,expected)
        client.setReady()
      }
      await until(()=>a.client.status==='playing'&&b.client.status==='playing')
      for(const {client} of [a,b])assert.deepEqual(client.match,expected)
      b.client.leave()
      await until(()=>a.client.status==='closed')
    }
    const {a,b}=await h.paired(1,{id:0,skin},{id:3,skin})
    assert.equal(a.client.match?.p2.skin,skin)
    assert.deepEqual(b.client.match,a.client.match)
  }
})

test('Un hôte en version 1 peut encore jouer avec un invité récent en livrée classique',async t=>{
  const h=await harness(t),old=await h.raw()
  const room=await exchange(old,{t:'host',v:LAN_LEGACY_VERSION,id:2,skin:1,stage:0})
  assert.ok(room.t==='room')
  const extra=h.player({id:3,skin:3}).client
  extra.join(room.code)
  await until(()=>extra.status==='error')
  assert.match(extra.message,/incompatible/)
  const guest=h.player({id:2,skin:1}).client
  const joined=once(old,'message')
  guest.join(room.code)
  await joined
  await until(()=>guest.status==='ready')
  assert.deepEqual(guest.match,{p1:{id:2,skin:1},p2:{id:2,skin:0},stage:0})
  const ready=await exchange(old,{t:'ready',value:true})
  assert.ok(ready.t==='room'&&ready.ready[0])
  const launch=once(old,'message')
  guest.setReady()
  const [payload]=await launch
  assert.deepEqual(JSON.parse(payload.toString()),{t:'start',game:1,match:guest.match})
  old.send(JSON.stringify({t:'loaded',game:1}))
  await until(()=>{h.advance(1);return !!guest.combat?.frame})
  assert.equal(guest.status,'playing')
})

test('La présence d’une nouvelle livrée bloque seulement l’invité incompatible',async t=>{
  const h=await harness(t),host=h.player({id:1,skin:2}).client
  host.host()
  await until(()=>host.status==='waiting')
  for(const v of [LAN_LEGACY_VERSION,LAN_VERSION+1]){
    const response=await exchange(await h.raw(),{t:'join',v,id:0,skin:0,code:host.code})
    assert.deepEqual(response,{t:'error',reason:'incompatible'})
    assert.equal(host.status,'waiting')
  }
  const guest=h.player({id:1,skin:2}).client
  guest.join(host.code)
  await until(()=>guest.status==='ready')
  assert.equal(guest.match?.p2.skin,3)
})

test('Le démarrage attend les ressources du deuxième écran avant d’avancer',async t=>{
  const h=await harness(t)
  let release!:()=>void
  const loaded=new Promise<void>(resolve=>{release=resolve})
  const host=h.player().client,guest=h.player({onStart:()=>loaded,id:2}).client
  host.host()
  await until(()=>host.status==='waiting')
  host.setReady()
  guest.join(host.code)
  await until(()=>guest.status==='ready')
  guest.setReady()
  await until(()=>guest.status==='playing'&&host.status==='playing')
  h.advance(50)
  await delay(16)
  assert.equal(host.combat?.frame,0)
  assert.equal(guest.combat?.frame,0)
  release()
  await until(()=>{h.advance(1);return !!guest.combat?.frame})
  await until(()=>host.combat?.frame===guest.combat?.frame)
  assert.equal(guest.match?.p2.id,2)
})

test('Deux écrans reçoivent les mêmes impacts, la fin de match et la revanche',async t=>{
  const h=await harness(t),{a,b}=await h.paired(2,{id:0,skin:3},{id:0,skin:3})
  const host=a.client,guest=b.client
  const initial={p1:{id:0,skin:3},p2:{id:0,skin:2},stage:2}
  assert.deepEqual(host.match,initial)
  host.setReady()
  guest.setReady()
  await until(()=>host.status==='playing'&&guest.status==='playing')
  await until(()=>{h.advance(1);return !!host.combat?.frame})
  const first=host.combat!
  const batch=async(n:number)=>{
    const goal=first.frame+n
    h.advance(n)
    await until(()=>first.frame>=goal||first.phase==='end','Le serveur a cessé de transmettre')
    await until(()=>guest.combat?.frame===first.frame)
  }
  await batch(76)
  assert.equal(first.phase,'fight')
  // Pression et relâchement entre deux pas de simulation.
  host.input({skill:true})
  host.input({})
  await until(()=>{h.advance(1);return a.events.some(e=>e.type==='swing')})
  await batch(68)
  assert.ok(first.stats[0].damage>0)
  assert.equal(first.stats[1].damage,0)
  for(let n=0;n<34&&host.status!=='result';n++){
    host.input({skill:true})
    host.input({})
    await delay(4)
    await batch(85)
  }
  await until(()=>host.status==='result'&&guest.status==='result')
  assert.equal(first.phase,'end')
  assert.equal(first.winner,0)
  assert.deepEqual(first.wins,[2,0])
  assert.deepEqual(a.events,b.events)
  assert.equal(a.events.filter(e=>e.type==='end').length,1)
  assert.deepEqual(packFrame(first,1,[]),packFrame(guest.combat!,1,[]))
  guest.setReady()
  await until(()=>host.ready[1])
  assert.equal(host.status,'result')
  host.setReady()
  await until(()=>a.games.length===2&&b.games.length===2)
  assert.notEqual(host.combat,first)
  assert.deepEqual(host.combat?.wins,[0,0])
  assert.equal(host.combat?.stats[0].damage,0)
  assert.equal(host.status,'playing')
  assert.deepEqual(host.match,initial)
  assert.deepEqual(guest.match,initial)
})

test('Quitter ou masquer la page ferme les deux côtés et invalide le code',async t=>{
  const h=await harness(t)
  for(const hiding of [false,true]){
    const {a,b}=await h.paired()
    const code=a.client.code
    if(hiding) b.view.hide()
    else b.client.leave()
    await until(()=>b.client.status==='closed'&&a.client.status==='closed')
    assert.match(a.client.message,hiding?/écran/:/salon/)
    assert.equal(b.client.combat,null)
    const guest=h.player().client
    guest.join(code)
    await until(()=>guest.status==='error')
    assert.match(guest.message,/inconnu/)
  }
})

test('Le serveur ignore toute proposition de score et rejette les messages invalides',async t=>{
  const {origin,url}=await harness(t)
  for(const packet of [
    {t:'host',v:LAN_VERSION,stage:0,id:32,skin:1},
    {t:'host',v:LAN_LEGACY_VERSION,stage:0,id:1,skin:2},
    {t:'host',v:LAN_VERSION,stage:0,id:0,skin:2,winner:1},
    ...[-1,.5,4,'3',null,false].flatMap(skin=>[
      {t:'host',v:LAN_VERSION,stage:0,id:0,skin},
      {t:'join',v:LAN_VERSION,code:'4567',id:0,skin}
    ]),
    ...[-1,.5,stages.length].map(stage=>({t:'host',v:LAN_VERSION,stage,id:0,skin:0})),
    {t:'result',hp:0,winner:1},{t:'join',v:LAN_VERSION,code:42,id:2,skin:0}
  ]){
    const socket=new Ws(url,{origin})
    await once(socket,'open')
    socket.send(JSON.stringify(packet))
    const [data]=await once(socket,'message')
    assert.deepEqual(JSON.parse(data.toString()),{t:'error',reason:'invalid'})
    socket.close()
  }
})

test('Le serveur valide chaque commande après l’entrée au salon',async t=>{
  const h=await harness(t)
  for(const packet of [
    {t:'ready',value:1},{t:'loaded',game:1.5},{t:'input',game:0,bits:0},
    {t:'input',game:1,bits:INPUT_LIMIT},{t:'input',game:1,bits:0,skin:3},
    {t:'ping',v:-1},{t:'leave',reason:'error'}
  ]){
    assert.equal(clientPacket(packet),false)
    const s=await h.raw()
    const room=await exchange(s,{t:'host',v:LAN_VERSION,id:1,skin:3,stage:2})
    assert.equal(room.t,'room')
    assert.deepEqual(await exchange(s,packet),{t:'error',reason:'invalid'})
  }
})

test('Le navigateur refuse un salon ou un instantané mal formé avant écriture',()=>{
  const match={p1:{id:0,skin:2},p2:{id:1,skin:3},stage:1}
  const room={t:'room',side:0,code:'4456',match,ready:[false,false]}
  const start={t:'start',game:1,match}
  const game=new Combat({p1:0,p2:1,mode:'local'})
  const frame=packFrame(game,1,game.step())
  const [a,b]=frame.a
  for(const packet of [
    null,[],{t:'pong',v:-1},{t:'bye',reason:'constructor'},
    {...room,code:'<img>'},{...room,side:2},{...room,ready:[1,false]},
    {...start,match:{...match,p2:match.p1}},
    {...start,match:{...match,p2:{id:1,skin:4}}},
    {...start,match:{...match,stage:stages.length}},
    {...frame,f:[...frame.f,'extra']},{...frame,a:[a]},
    {...frame,a:[[...a.slice(0,15),'toString',...a.slice(16)],b]},
    {...frame,a:[[a[0],Infinity,...a.slice(2)],b]},
    {...frame,s:[frame.s[0],[...frame.s[1],0]]},
    {...frame,e:[{...frame.e[0],action:'???'}]},
    {...frame,p:[[1,0,2,2,0,0,.2,'oui']]}
  ])assert.equal(serverPacket(packet),false)
  for(const malformed of [
    {...room,code:'5567'},
    {...start,match:{...match,p2:{id:1,skin:1}}},
    {...frame,a:[[3,...a.slice(1)],b]},
    {...frame,a:[a,[...b.slice(0,6),-10,...b.slice(7)]]}
  ]){
    let active:Combat|undefined
    const socket={readyState:1,send(){},close(){}} as unknown as WebSocket
    const client=new LanClient({
      id:0,skin:2,stage:1,onChange(){},onStart(c){active=c},onEvents(){assert.fail('Événement dupliqué')}
    },{url:'ws://127.0.0.1/duel',connect:()=>socket})
    const receive=(packet:unknown)=>socket.onmessage!({data:JSON.stringify(packet)} as MessageEvent)
    try{
      client.host()
      receive(room)
      if(malformed.t==='f')receive(start)
      receive(malformed)
      assert.equal(client.status,'error')
      assert.match(client.message,/incompatible/)
      if(active){
        assert.equal(active.frame,0)
        assert.equal(active.fighters[0].id,0)
      }
    }finally{client.leave()}
  }
})

test('Le serveur temps réel transmet les mêmes impacts aux deux écrans',async t=>{
  const h=await harness(t,true),{a,b}=await h.paired()
  a.client.setReady()
  b.client.setReady()
  await until(()=>a.client.combat?.phase==='fight'&&b.client.combat?.phase==='fight','Le décompte n’a pas démarré',5000)
  b.client.input({skill:true})
  await until(()=>a.events.some(e=>e.type==='hit')&&b.events.some(e=>e.type==='hit'))
  assert.ok(a.client.combat!.frame>=75)
  const impact=a.events.find(e=>e.type==='hit')
  assert.equal(impact?.player,1)
  assert.deepEqual(impact,b.events.find(e=>e.type==='hit'))
})
