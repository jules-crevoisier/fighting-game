import {Combat,HZ,type Side} from './combat'
import {
  LAN_VERSION,guestSkin,decodeInput,packFrame,
  type LanPlayer,type LanMatch,type LanReason,type ServerPacket
} from './lan-types'
import {clientPacket} from './lan-validation'

/** Le pont n'a pas accès à l'horloge de jeu. Le banc de tests peut injecter
 * une horloge monotone en millisecondes et faire avancer les deux écrans. */
export interface RefereeClock {
  now:()=>number
  every:(period:number,run:()=>void)=>()=>void
}
const clock:RefereeClock={
  now:()=>performance.now(),
  every:(ms,fn)=>{
    const timer=setInterval(fn,ms)
    return ()=>clearInterval(timer)
  }
}

const sides=[0,1] as const
const STEP=1000/HZ
type Phase='lobby'|'loading'|'playing'|'result'
class Peer{
  player?:LanPlayer
  loaded=false
  lastInput=-Infinity
  held=0
  queue:number[]=[]
  tokens=180
  constructor(public lastPacket:number){}

  load(){
    this.loaded=false
    this.queue.length=0
    this.held=0
    this.lastInput=-Infinity
  }
  push(time:number,bits:number){
    this.lastInput=time
    if(bits===(this.queue.at(-1)??this.held))return
    // Un toucher et son relâchement entre deux images produisent au moins
    // une impulsion. En cas de rafale, ne garder que les derniers gestes.
    if(this.queue.length>=8)this.queue.splice(0,this.queue.length-1)
    this.queue.push(bits)
  }
  consume(time:number){
    if(time-this.lastInput>740){
      this.held=0
      this.queue.length=0
    }else if(this.queue.length)this.held=this.queue.shift()!
    return decodeInput(this.held)
  }
}

/**
 * Un seul salon, sans socket, découverte réseau, rendu ni stockage de carrière.
 * Le numéro de côté provient du transport, jamais du JSON reçu. Le pont livre
 * les réponses aux LanClient par microtâche, comme deux sockets indépendantes.
 */
export class Referee {
  private readonly peers:[Peer,Peer]
  private readonly ready:[boolean,boolean]=[false,false]
  private state:Phase='lobby'
  private stage=0
  private since:number
  private game=0
  private match?:LanMatch
  private combat?:Combat
  private stopWatch?:()=>void
  private stopPlay?:()=>void
  private closed=false
  private disposed=false

  constructor(
    private readonly code:string,
    private readonly send:(to:Side,data:string)=>void,
    private readonly failed:(reason:LanReason)=>void,
    private readonly time:RefereeClock=clock
  ){
    if(typeof code!=='string'||!/^\d{4}$/.test(code))throw new RangeError('Code de salon invalide')
    this.since=time.now()
    this.peers=[new Peer(this.since),new Peer(this.since)]
    this.stopWatch=time.every(1000,()=>this.watch())
  }

  private halt(){
    this.closed=true
    this.stopPlay?.()
    this.stopWatch?.()
    this.stopPlay=this.stopWatch=undefined
    this.combat=undefined
    for(const peer of this.peers)peer.load()
  }
  /** Fermeture demandée par le pont, sans notification ni travail différé. */
  dispose(){
    this.disposed=true
    if(!this.closed)this.halt()
  }
  private end(side:Side,reason:LanReason,error=false){
    if(this.closed)return
    this.halt()
    for(const i of sides){
      if(this.disposed)return
      if(i!==side&&!this.peers[i].player)continue
      const last:ServerPacket={t:error&&side===i?'error':'bye',reason:error&&side!==i?'offline':reason}
      try{this.send(i,JSON.stringify(last))}catch{ /* Une liaison peut déjà être fermée. */ }
    }
    // Les deux messages de fin sont en file avant la fermeture du pont.
    queueMicrotask(()=>{if(!this.disposed)this.failed(reason)})
  }
  private emit(side:Side,data:ServerPacket|string){
    if(this.closed)return
    try{this.send(side,typeof data==='string'?data:JSON.stringify(data))}
    catch{this.end(side,'offline')}
  }
  private lobby(){
    for(const side of sides){
      if(!this.peers[side].player||side===1&&!this.match)continue
      this.emit(side,{t:'room',side,code:this.code,match:this.match??null,ready:this.ready})
    }
  }
  private load(match:LanMatch){
    this.state='loading'
    this.since=this.time.now()
    this.game++
    this.combat=new Combat({p1:match.p1.id,p2:match.p2.id,mode:'local',wins:2})
    for(const peer of this.peers)peer.load()
    for(const side of sides)this.emit(side,{t:'start',game:this.game,match})
  }
  private play(now:number){
    this.state='playing'
    this.since=now
    let last=now,budget=0
    this.stopPlay=this.time.every(Math.floor(STEP/2),()=>{
      const time=this.time.now()
      // Garder le reste en millièmes de pas. Additionner 16,666… à un
      // temps absolu décale certaines secondes après une longue session.
      budget+=(time-last)*HZ
      last=time
      // Une reprise après suspension ne doit pas simuler tout le temps
      // perdu. Le rythme des paquets reçus ne détermine jamais la cadence.
      if(budget>7000)budget=1000
      while(!this.closed&&this.state==='playing'&&budget+1e-7>=1000){
        budget-=1000
        this.tick(time)
      }
    })
  }
  private tick(time:number){
    const c=this.combat!
    const events=c.step(this.peers[0].consume(time),this.peers[1].consume(time))
    const frame=JSON.stringify(packFrame(c,this.game,events))
    if(c.phase==='end'){
      this.state='result'
      this.since=time
      this.ready.fill(false)
      this.stopPlay?.()
      this.stopPlay=undefined
    }
    for(const side of sides)this.emit(side,frame)
  }
  private watch(){
    if(this.closed)return
    const now=this.time.now()
    for(const i of sides){
      const p=this.peers[i]
      if(p.player&&now-p.lastPacket>14000)return this.end(i,'offline')
    }
    const limit=this.state==='loading'?19000:this.state==='playing'?15*60000:8*60000
    if(now-this.since>limit)this.end(0,'expired')
  }

  receive(side:Side,data:string):void{
    if(this.closed)return
    if(side!==0&&side!==1)return this.end(0,'invalid',true)
    const peer=this.peers[side],now=this.time.now()
    peer.tokens=Math.min(180,peer.tokens+(now-peer.lastPacket)*.14)-1
    peer.lastPacket=now
    if(peer.tokens<0)return this.end(side,'slow',true)
    if(typeof data!=='string'||data.length>512)return this.end(side,'invalid',true)
    let packet:unknown
    try{packet=JSON.parse(data)}catch{return this.end(side,'invalid',true)}
    if(!clientPacket(packet))return this.end(side,'invalid',true)
    if(packet.t==='leave')return this.end(side,packet.reason)
    if(!peer.player){
      if((packet.t!=='host'&&packet.t!=='join')||side!==(packet.t==='host'?0:1))return this.end(side,'invalid',true)
      if(packet.v!==LAN_VERSION)return this.end(side,'incompatible',true)
      if(packet.t==='join'&&packet.code!==this.code)return this.end(side,'missing',true)
      if(packet.t==='host')this.stage=packet.stage
      peer.player={id:packet.id,skin:packet.skin}
      this.since=now
      const host=this.peers[0].player,guest=this.peers[1].player
      if(host&&guest)this.match={p1:host,p2:{id:guest.id,skin:guestSkin(host,guest)},stage:this.stage}
      // Le message join peut précéder host sur une liaison déjà établie.
      // J2 reçoit ses pong mais attend la vraie arène et le choix de J1.
      return this.lobby()
    }
    switch(packet.t){
      case 'ping':
        return this.emit(side,{t:'pong',v:packet.v})
      case 'ready':
        if(this.state!=='lobby'&&this.state!=='result'||side===1&&!this.match)return
        if(this.ready[side]===packet.value)return
        this.ready[side]=packet.value
        if(this.match&&this.ready.every(Boolean))this.load(this.match)
        else this.lobby()
        return
      case 'loaded':
        if(this.state!=='loading'||packet.game!==this.game)return
        peer.loaded=true
        if(this.peers.every(p=>p.loaded))this.play(now)
        return
      case 'input':
        if(this.state==='playing'&&packet.game===this.game)peer.push(now,packet.bits)
        return
      default:
        return this.end(side,'invalid',true)
    }
  }
}
