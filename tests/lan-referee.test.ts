import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,HZ,type Side,type CombatEvent} from '../src/combat.ts'
import {LanClient,type LanClientOptions,type LanReason,type LanSocket,type LanTransport} from '../src/lan.ts'
import {LAN_VERSION,encodeInput,packFrame,type ServerPacket} from '../src/lan-types.ts'
import {serverPacket} from '../src/lan-validation.ts'
import {Referee,type RefereeClock} from '../src/lan-referee.ts'

const code='0074'
const host={t:'host',v:LAN_VERSION,id:0,skin:3,stage:3}
const join={t:'join',v:LAN_VERSION,id:2,skin:0,code}
const ready={t:'ready',value:true}
const loaded={t:'loaded',game:1}
const ping={t:'ping',v:5}
const sides=[0,1] as const
const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()}

class Clock implements RefereeClock{
  private t=0
  private timers=new Set<{period:number,next:number,run:()=>void}>()
  now(){return this.t}
  get count(){return this.timers.size}
  every(period:number,run:()=>void){
    const timer={period,next:this.t+period,run}
    this.timers.add(timer)
    return ()=>{this.timers.delete(timer)}
  }
  advance(ms:number){
    const goal=this.t+ms
    do{
      this.t=Math.min(goal,...[...this.timers].map(timer=>timer.next))
      for(const timer of this.timers)if(timer.next<=this.t){
        timer.next+=timer.period
        timer.run()
      }
    }while(this.t<goal)
  }
  // Le système peut suspendre l'exécution, puis livrer les réveils en retard.
  suspend(ms:number){
    this.t+=ms
    for(const timer of this.timers)if(timer.next<=this.t){
      timer.next=this.t+timer.period
      timer.run()
    }
  }
}

class View extends EventTarget{
  visibilityState:DocumentVisibilityState='visible'
  hide(){
    this.visibilityState='hidden'
    this.dispatchEvent(new Event('visibilitychange'))
  }
}
class Link implements LanSocket{
  readyState=0
  bufferedAmount=0
  onopen:LanSocket['onopen']=null
  onmessage:LanSocket['onmessage']=null
  onclose:LanSocket['onclose']=null
  onerror:LanSocket['onerror']=null
  constructor(readonly send:(data:string)=>void){}
  open(){this.readyState=1;this.onopen?.(new Event('open'))}
  close(){this.readyState=3}
  message(data:string){if(this.readyState===1)this.onmessage?.(new MessageEvent('message',{data}))}
}

function salon(t:TestContext){
  const clock=new Clock()
  const sent:[ServerPacket[],ServerPacket[]]=[[],[]]
  const failed:LanReason[]=[]
  const sockets:Link[]=[]
  const active:LanClient[]=[]
  const referee=new Referee(code,(side,data)=>{
    const packet:unknown=JSON.parse(data)
    if(!serverPacket(packet))throw Error('Paquet invalide')
    sent[side].push(packet)
    queueMicrotask(()=>sockets[side]?.message(data))
  },reason=>failed.push(reason),clock)
  t.after(()=>{
    referee.dispose()
    for(const client of active)client.leave()
    assert.equal(clock.count,0)
  })
  const feed=(side:Side,packet:unknown)=>referee.receive(side,JSON.stringify(packet))
  const both=(packet:unknown)=>{for(const side of sides)feed(side,packet)}
  function player(side:Side,overrides:Partial<LanClientOptions>={}){
    const view=new View(),events:CombatEvent[]=[],games:Combat[]=[]
    const link=new Link(data=>referee.receive(side,data))
    sockets[side]=link
    const transport:LanTransport={view,url:'memory',connect:()=>link}
    const client=new LanClient({
      id:side?2:0,skin:side?0:3,stage:side?0:3,
      onEvents:batch=>events.push(...batch),onStart:game=>{games.push(game)},onChange:()=>{},...overrides
    },transport)
    active.push(client)
    function open(){
      if(side===0)client.host()
      else client.join(code)
      link.open()
    }
    return {client,open,events,games,view}
  }
  function playing(){
    feed(0,host)
    feed(1,join)
    both(ready)
    both(loaded)
  }
  return {clock,referee,player,sent,failed,feed,both,playing}
}

test('J2 rejoint avant J1, attend son chargement puis reçoit exactement les mêmes 60 pas',async t=>{
  const {clock,player,sent,failed,feed}=salon(t)
  let release!:()=>void
  const wait=new Promise<void>(resolve=>{release=resolve})
  const a=player(0,{id:2,skin:3,onStart:()=>wait}),b=player(1,{id:2,skin:3})
  b.open()
  await flush()
  assert.deepEqual(sent[1].map(p=>p.t),['pong'])
  assert.equal(sent[0].length,0)
  clock.advance(2400)
  a.open()
  await flush()
  for(const p of [a,b]){
    assert.equal(p.client.status,'ready')
    assert.equal(p.client.code,code)
    assert.deepEqual(p.client.match,{p1:{id:2,skin:3},p2:{id:2,skin:2},stage:3})
    p.client.setReady()
  }
  await flush()
  assert.equal(a.client.status,'playing')
  assert.equal(b.client.status,'playing')
  feed(0,{t:'loaded',game:2})
  feed(1,loaded)
  b.client.input({right:true})
  clock.advance(8000)
  assert.equal(a.client.combat?.frame,0)
  assert.equal(b.client.combat?.frame,0)
  assert.equal(clock.count,1)
  release()
  await flush()
  assert.equal(clock.count,2)
  clock.advance(16)
  await flush()
  assert.equal(a.client.combat?.frame,0)
  clock.advance(984)
  await flush()
  const frames=sent.map(batch=>batch.filter(p=>p.t==='f'))
  assert.deepEqual(frames[0],frames[1])
  assert.deepEqual(frames[0].map(p=>p.f[0]),Array.from({length:HZ},(_,i)=>i+1))
  assert.equal(a.client.combat?.frame,HZ)
  assert.equal(b.client.combat?.frame,HZ)
  clock.suspend(1400)
  await flush()
  assert.equal(a.client.combat?.frame,HZ+1)
  assert.equal(failed.length,0)
})

test('Deux LanClient jouent une partie complète puis la revanche, jusque dans les statistiques et les événements',async t=>{
  const {clock,player,sent,failed,both,feed}=salon(t)
  const a=player(0),b=player(1),players=[a,b]
  a.open()
  await flush()
  assert.equal(a.client.status,'waiting')
  assert.equal(sent[1].length,0)
  a.client.setReady()
  b.open()
  await flush()
  assert.deepEqual(b.client.ready,[true,false])
  a.client.setReady(false)
  await flush()
  assert.deepEqual(b.client.ready,[false,false])

  for(const side of sides){
    const id=side+1
    const reference=new Combat({p1:0,p2:2,mode:'local',wins:2})
    for(const p of players){p.events.length=0;p.client.setReady()}
    await flush()
    const ranAt=clock.now(),log:CombatEvent[]=[]
    while(reference.phase!=='end'&&reference.frame<3600){
      const {frame,fighters}=reference
      if(frame%60===0)both(ping)
      if(id===2&&frame===120){
        // Un ancien message de la première partie ne doit plus rien faire.
        feed(0,{t:'input',game:1,bits:encodeInput({up:true})})
      }
      const d=fighters[1-side].x-fighters[side].x
      const attack={right:d>0,left:d<0,light:frame%2===0}
      const inputs=side?[{},attack]:[attack,{}]
      for(const i of sides)players[i].client.input(inputs[i])
      const events=reference.step(...inputs)
      log.push(...events)
      const expected=JSON.stringify(packFrame(reference,id,events))
      clock.advance(ranAt+Math.ceil(reference.frame*1000/HZ/8)*8-clock.now())
      await flush()
      for(const i of sides){
        const c=players[i].client.combat!
        assert.equal(c.frame,reference.frame)
        assert.equal(JSON.stringify(sent[i].at(-1)),expected)
        assert.equal(JSON.stringify(packFrame(c,id,events)),expected)
      }
    }
    assert.equal(reference.phase,'end')
    assert.equal(reference.winner,side)
    for(const p of players){
      assert.equal(p.client.status,'result')
      assert.deepEqual(p.client.ready,[false,false])
      assert.deepEqual(p.events,log)
      assert.equal(p.events.filter(e=>e.type==='end').length,1)
      assert.equal(p.games.length,id)
      assert.deepEqual(p.client.combat?.stats,reference.stats)
      assert.deepEqual(p.client.combat?.wins,reference.wins)
    }
    const length=sent[0].length
    clock.advance(3000)
    assert.equal(sent[0].length,length)
    assert.equal(clock.count,1)
  }
  b.client.leave()
  await flush()
  assert.deepEqual(failed,['left'])
  assert.equal(clock.count,0)
  assert.equal(a.client.status,'closed')
  assert.equal(b.client.status,'closed')
})

test('Une pression brève entre deux pas est jouée, une commande muette est relâchée',t=>{
  const {playing,clock,feed,sent}=salon(t)
  playing()
  clock.advance(1400)
  const input=(bits:number)=>feed(0,{t:'input',game:1,bits})
  input(encodeInput({light:true}))
  input(0)
  clock.advance(400)
  const swings=sent[1].flatMap(p=>p.t==='f'?p.e:[]).filter(e=>e.type==='swing')
  assert.equal(swings.length,1)
  assert.equal(swings[0].action,'jab')
  input(encodeInput({guard:true}))
  clock.advance(720)
  const guarded=sent[1].at(-1)
  assert.ok(guarded?.t==='f'&&guarded.a[0][15]==='guard')
  clock.advance(80)
  const idle=sent[1].at(-1)
  assert.ok(idle?.t==='f'&&idle.a[0][15]==='idle')
  for(let n=0;n<40;n++)input(n%2?0:encodeInput({guard:true}))
  clock.advance(200)
  const tail=sent[1].at(-1)
  assert.ok(tail?.t==='f'&&tail.a[0][15]==='idle')
})

test('Masquer le jeu met fin au duel et libère les deux horloges, même à la sortie du chargement',async t=>{
  const {player,clock,failed,referee,sent}=salon(t)
  const a=player(0),b=player(1)
  a.open()
  b.open()
  await flush()
  a.client.setReady()
  b.client.setReady()
  await flush()
  clock.advance(120)
  await flush()
  a.view.hide()
  await flush()
  assert.equal(b.client.status,'closed')
  assert.match(b.client.message,/écran/)
  assert.deepEqual(failed,['hidden'])
  assert.equal(clock.count,0)
  const count=sent[0].length
  referee.receive(0,'null')
  clock.advance(24000)
  assert.equal(sent[0].length,count)
})

test('Version v2, rôles, code, volume et schéma sont vérifiés avant le premier instantané',async t=>{
  assert.throws(()=>new Referee('12',()=>{},()=>{}),RangeError)
  const bad:[Side,string,LanReason][]=[
    [0,JSON.stringify(join),'invalid'],[1,JSON.stringify(host),'invalid'],
    [1,JSON.stringify({...join,v:1}),'incompatible'],[0,JSON.stringify({...host,v:LAN_VERSION+1}),'incompatible'],
    [1,JSON.stringify({...join,code:'0075'}),'missing'],[0,JSON.stringify({...host,stage:4}),'invalid'],
    [0,JSON.stringify({...host,skin:4}),'invalid'],[1,JSON.stringify({...join,id:-1}),'invalid'],
    [0,JSON.stringify({...host,side:1}),'invalid'],[1,JSON.stringify(ready),'invalid'],
    [0,' '.repeat(512)+JSON.stringify(host),'invalid'],[1,'{','invalid'],[0,'null','invalid']
  ]
  for(const [side,data,reason] of bad){
    const {referee,sent,failed,clock}=salon(t)
    referee.receive(side,data)
    await flush()
    assert.deepEqual(sent[side],[{t:'error',reason}])
    assert.equal(sent[1-side].length,0)
    assert.deepEqual(failed,[reason])
    assert.equal(clock.count,0)
  }
  for(const packet of [join,{t:'input',bits:1024,game:1},{t:'loaded',game:0},{t:'ready',value:1}]){
    const {playing,feed,sent,failed,clock}=salon(t)
    playing()
    feed(1,packet)
    await flush()
    assert.deepEqual(sent[1].at(-1),{t:'error',reason:'invalid'})
    assert.deepEqual(sent[0].at(-1),{t:'bye',reason:'offline'})
    assert.deepEqual(failed,['invalid'])
    assert.equal(clock.count,0)
  }
})

test('Le quota est indépendant par joueur et la récupération suit une horloge monotone',async t=>{
  const {playing,feed,both,clock,failed,sent}=salon(t)
  playing()
  for(let i=0;i<140;i++)both(ping)
  clock.advance(1000)
  for(let i=0;i<140;i++)both(ping)
  assert.equal(failed.length,0)
  for(let i=0;i<60;i++)feed(1,ping)
  await flush()
  assert.deepEqual(failed,['slow'])
  assert.deepEqual(sent[1].at(-1),{t:'error',reason:'slow'})
  assert.deepEqual(sent[0].at(-1),{t:'bye',reason:'offline'})
  assert.equal(clock.count,0)
})

test('Aucune dérive à 60 Hz en prolongation, même si le téléphone est allumé depuis plus de 24 heures',t=>{
  const clock=new Clock()
  clock.advance(100_000_000)
  let count=0
  const ref=new Referee(code,(side,data)=>{
    if(side===0&&JSON.parse(data).t==='f')count++
  },assert.fail,clock)
  t.after(()=>ref.dispose())
  ref.receive(0,JSON.stringify(host))
  ref.receive(1,JSON.stringify(join))
  for(const packet of [ready,loaded])for(const side of sides)ref.receive(side,JSON.stringify(packet))
  for(let second=1;second<=900;second++){
    for(const side of sides)ref.receive(side,JSON.stringify(ping))
    clock.advance(1000)
    assert.equal(count,second*HZ)
  }
})

test('Les deux pings ne prolongent pas indéfiniment le chargement, le salon ou un duel',async t=>{
  for(const state of ['silence','chargement','salon','duel']){
    const {feed,both,failed,clock}=salon(t)
    feed(1,join)
    feed(0,host)
    if(state==='chargement'||state==='duel'){both(ready);feed(1,loaded)}
    if(state==='duel')feed(0,loaded)
    const seconds=state==='silence'?14:state==='chargement'?19:state==='salon'?480:900
    for(let i=0;i<seconds;i++){
      if(state!=='silence')both(ping)
      clock.suspend(1000)
    }
    await flush()
    assert.equal(failed.length,0)
    clock.advance(1000)
    await flush()
    assert.deepEqual(failed,[state==='silence'?'offline':'expired'])
    assert.equal(clock.count,0)
  }
})

test('Fermeture silencieuse, erreur du transport et fin en microtâche après les deux derniers messages',async t=>{
  const order:string[]=[]
  const clock=new Clock()
  const ref=new Referee(code,(to,data)=>{
    if(to===1)throw Error('Liaison terminée')
    queueMicrotask(()=>order.push(JSON.parse(data).t))
  },reason=>order.push(reason),clock)
  ref.receive(0,JSON.stringify(host))
  ref.receive(1,JSON.stringify(join))
  assert.equal(order.length,0)
  await flush()
  assert.deepEqual(order,['room','room','bye','offline'])
  assert.equal(clock.count,0)
  for(const closing of [false,true]){
    const {playing,clock,referee,failed,sent,feed}=salon(t)
    playing()
    if(closing)feed(1,{t:'leave',reason:'left'})
    referee.dispose()
    referee.dispose()
    const count=sent[0].length
    feed(0,host)
    clock.advance(20000)
    await flush()
    assert.equal(sent[0].length,count)
    assert.equal(failed.length,0)
    assert.equal(clock.count,0)
  }
})
