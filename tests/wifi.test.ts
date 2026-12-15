import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {NativeRoom,type WifiBridge} from '../src/wifi.ts'
import {LanClient,reasons} from '../src/lan.ts'
import {clientPacket,serverPacket} from '../src/lan-validation.ts'

// Deux bus indépendants simulent les événements du pont Android. Aucun port,
// accès réseau, détecteur de proximité ou stockage système n'est utilisé.
const code='0074'
const waiting={type:'waiting',code,direct:'0074012',nsd:true}
const pair={type:'pair',code,proof:'013582'}
const open={type:'open',code}
const flush=async()=>{for(let i=0;i<16;i++)await Promise.resolve()}
class View extends EventTarget{
  visibilityState='visible'
  hide(){
    this.visibilityState='hidden'
    this.dispatchEvent(new Event('visibilitychange'))
  }
}

function phone(t:TestContext,host:boolean,overrides:Partial<WifiBridge>={},bus=new EventTarget()){
  const view=new View()
  const log={hosts:[] as number[],joins:[] as string[],accepted:[] as number[],closed:[] as number[],
    sent:[] as string[],admitted:0,redrawn:0}
  const api:WifiBridge={
    host:id=>{log.hosts.push(id);return true},
    join:(_,s)=>{log.joins.push(s);return true},
    accept:id=>{log.accepted.push(id);return true},
    send:(_,text)=>{log.sent.push(text);return true},
    close:id=>{log.closed.push(id)},
    ...overrides
  }
  const room=new NativeRoom(host,()=>log.redrawn++,()=>log.admitted++,api,bus,view as unknown as Document)
  function signal(detail:object){
    bus.dispatchEvent(new CustomEvent('androidwifi',{detail:{id:room.id,...detail}}))
  }
  const client=new LanClient({
    id:host?1:3,skin:host?3:2,stage:host?3:0,onChange:()=>{},onEvents:()=>{},onStart:()=>{}
  },room)
  t.after(()=>{client.leave();room.leave()})
  const start=(input=code)=>room.start(host?'':input)
  const approve=()=>{
    start()
    signal(pair)
    room.accept()
    signal(open)
  }
  return {room,log,api,client,view,start,signal,approve}
}

test('Un lancement par écran et conservation des zéros initiaux des trois formats de code',t=>{
  for(const entry of ['00 74','0074 012','0074 0102 0304']){
    const p=phone(t,false)
    p.start(entry)
    p.start('1234')
    assert.deepEqual(p.log.joins,[entry.replaceAll(' ','')])
    assert.equal(p.room.code,code)
    assert.equal(p.room.state,'connecting')
  }
  for(const entry of ['','000','0074 1','12x3','0074012345678']){
    const p=phone(t,false)
    p.start(entry)
    assert.equal(p.room.state,'error')
    assert.equal(p.log.joins.length,0)
    assert.equal(p.log.closed.length,1)
  }
  const p=phone(t,true)
  p.start()
  p.start()
  p.signal(waiting)
  assert.deepEqual(p.log.hosts,[p.room.id])
  assert.equal(p.room.direct,'0074012')
  assert.equal(p.room.short,true)
  p.signal({...waiting,nsd:false,direct:'007401020304'})
  assert.equal(p.room.direct,'007401020304')
  assert.equal(p.room.short,false)
})

test('Une salve retardée de l’ancien salon ne peut pas ouvrir ou fermer le suivant',t=>{
  const bus=new EventTarget()
  const old=phone(t,true,{},bus)
  old.start()
  old.signal(waiting)
  old.room.leave()
  old.room.leave()
  assert.deepEqual(old.log.closed,[old.room.id])
  const current=phone(t,true,{},bus)
  assert.notEqual(current.room.id,old.room.id)
  current.start()
  for(const packet of [waiting,pair,open,{type:'message',data:'{'},{type:'close',reason:'hidden'}]){
    old.signal(packet)
    current.signal({...packet,id:String(current.room.id)})
  }
  assert.equal(old.room.state,'closed')
  assert.equal(current.room.state,'connecting')
  assert.equal(current.log.closed.length,0)
  assert.equal(current.log.admitted,0)
  current.signal(waiting)
  current.signal(pair)
  assert.equal(current.room.state,'pair')
  assert.equal(current.room.proof,pair.proof)
})

test('Échec fermé pour les numéros incohérents, les confirmations hors ordre et les données de jeu précoces',t=>{
  for(const invalid of [
    {...waiting,direct:74120},{...waiting,nsd:1},{...waiting,direct:'1234123'},
    {...waiting,direct:'0074'},{...waiting,code:74},{...pair,proof:123456},
    {...pair,proof:'0000'},{...pair,proof:['012345']},{...pair,code:'００７４'},
    {type:'inconnu',code},open,{type:'message',data:'{}'}
  ]){
    const p=phone(t,true)
    p.start()
    p.signal(invalid)
    assert.equal(p.room.state,'error',JSON.stringify(invalid))
    assert.equal(p.log.admitted,0)
    assert.equal(p.log.sent.length,0)
    assert.deepEqual(p.log.closed,[p.room.id])
    assert.throws(()=>p.room.connect())
  }
  for(const invalid of [waiting,{...pair,code:'7456'},open,{type:'message',data:'[]'}]){
    const p=phone(t,false)
    p.start()
    p.signal(invalid)
    assert.equal(p.room.state,'error')
    assert.equal(p.log.admitted,0)
  }
  for(const invalid of [open,pair,{type:'message',data:'{}'}]){
    const p=phone(t,true)
    p.start()
    p.signal(pair)
    p.signal(invalid)
    assert.equal(p.room.state,'error')
    assert.equal(p.log.admitted,0)
  }
  const p=phone(t,false)
  p.start()
  p.signal(pair)
  p.room.accept()
  p.signal({...open,code:'0075'})
  assert.equal(p.room.state,'error')
  assert.equal(p.log.admitted,0)
})

test('Fermer, refuser ou mettre en veille pendant la comparaison ne laisse aucun accès au jeu',t=>{
  for(const status of ['connecting','waiting','pair','approving'])for(const action of ['hide','leave','close']){
    const p=phone(t,true)
    p.start()
    if(status!=='connecting')p.signal(waiting)
    if(status==='pair'||status==='approving')p.signal(pair)
    if(status==='approving')p.room.accept()
    assert.equal(p.room.state,status)
    if(action==='hide')p.view.hide()
    if(action==='leave')p.room.leave()
    if(action==='close')p.signal({type:'close',reason:'left'})
    p.signal(open)
    p.room.accept()
    assert.throws(()=>p.room.connect())
    assert.equal(p.log.admitted,0)
    assert.deepEqual(p.log.closed,[p.room.id])
    assert.equal(p.log.sent.length,0)
    assert.equal(p.room.state,action==='leave'?'closed':'error')
  }
})

test('La confirmation des deux écrans précède les commandes, même si J2 demande le duel en premier',async t=>{
  const a=phone(t,true),b=phone(t,false)
  const routes=[a,b]
  for(const [i,p] of routes.entries()){
    p.api.send=(id,data)=>{
      if(id!==p.room.id)return false
      p.log.sent.push(data)
      queueMicrotask(()=>routes[1-i].signal({type:'message',data}))
      return true
    }
    p.start()
    p.room.accept()
    assert.equal(p.log.accepted.length,0)
    if(i===0)p.signal(waiting)
    p.signal(pair)
  }
  b.room.accept()
  b.room.accept()
  assert.equal(b.room.state,'approving')
  assert.equal(a.room.state,'pair')
  for(const p of routes){
    assert.throws(()=>p.room.connect())
    assert.equal(p.log.admitted,0)
    assert.equal(p.log.sent.length,0)
  }
  a.room.accept()
  for(const p of routes){
    assert.deepEqual(p.log.accepted,[p.room.id])
    p.signal(open)
    assert.equal(p.log.admitted,1)
    assert.equal(p.log.sent.length,0)
  }
  b.client.join(code)
  await flush()
  assert.deepEqual(b.log.sent.map(m=>JSON.parse(m).t),['join','ping'])
  assert.deepEqual(a.log.sent.map(m=>JSON.parse(m).t),['pong'])
  assert.equal(b.client.status,'connecting')
  a.client.host()
  await flush()
  for(const p of routes){
    assert.equal(p.client.status,'ready')
    assert.deepEqual(p.client.match,{p1:{id:1,skin:3},p2:{id:3,skin:2},stage:3})
    assert.throws(()=>p.room.connect())
    p.client.setReady()
  }
  await flush()
  assert.equal(a.client.status,'playing')
  assert.equal(b.client.status,'playing')
  b.view.hide()
  await flush()
  assert.equal(a.client.status,'closed')
  assert.equal(a.client.message,reasons.hidden)
  assert.equal(b.client.status,'closed')
  for(const p of routes)assert.deepEqual(p.log.closed,[p.room.id])
  assert.ok(a.log.sent.every(m=>serverPacket(JSON.parse(m))))
  assert.ok(b.log.sent.every(m=>clientPacket(JSON.parse(m))))
})

test('Si le pont refuse une commande ou ne répond plus, la fermeture ne laisse pas de fil actif',async t=>{
  const broken=():never=>{throw Error('Pont détaché')}
  for(const failed of [broken,()=>false]){
    const a=phone(t,true,{host:failed})
    a.start()
    assert.equal(a.room.state,'error')
    const b=phone(t,false,{join:failed})
    b.start()
    assert.equal(b.room.state,'error')
    const c=phone(t,true,{accept:failed})
    c.start()
    c.signal(pair)
    c.room.accept()
    assert.equal(c.room.state,'error')
    const d=phone(t,false,{send:failed,close:broken})
    d.approve()
    d.client.join(code)
    await flush()
    assert.equal(d.room.state,'error')
    assert.equal(d.client.status,'closed')
    assert.equal(d.client.message,reasons.offline)
  }
})

test('Le pont filtre le format extérieur et le client refuse une identité ou un JSON altérés',async t=>{
  for(const data of [null,{},' '.repeat(32769),'[',JSON.stringify({t:'room',side:0,code,match:null,ready:[false,false]})]){
    const p=phone(t,false)
    p.approve()
    p.client.join(code)
    await flush()
    p.signal({type:'message',data})
    await flush()
    const malformed=typeof data!=='string'||data.length>32768
    assert.equal(p.client.status,malformed?'closed':'error')
    assert.equal(p.client.message,malformed?reasons.invalid:reasons.incompatible)
    assert.deepEqual(p.log.closed,[p.room.id])
  }
  for(const reason of [null,'constructor','__proto__',['hidden'],{toString:{}}]){
    const p=phone(t,true)
    p.start()
    p.signal({type:'close',reason})
    assert.equal(p.room.failure,reasons.offline)
    assert.equal(p.room.state,'error')
  }
})
