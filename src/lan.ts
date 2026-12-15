import {Combat,type Input,type CombatEvent,type Side} from './combat'
import {
  LAN_PATH,LAN_VERSION,encodeInput,readFrame,guestSkin,
  type ClientPacket,type ServerPacket,type LanMatch,type LanPlayer,type LanReason,type LanStatus
} from './lan-types'
import {clientPacket,serverPacket} from './lan-validation'
export type {LanMatch,LanPlayer,LanReason,LanStatus,LanSkin} from './lan-types'

export interface LanClientOptions extends LanPlayer {
  stage:number
  onChange:()=>void
  onEvents:(events:CombatEvent[])=>void
  onStart:(combat:Combat,config:LanMatch)=>void|Promise<void>
}
/** Canal fiable ordonné. WebSocket dans le navigateur, pont TLS dans l'édition Wi-Fi. */
export interface LanSocket{
  readonly readyState:number
  readonly bufferedAmount:number
  send(data:string):void
  close(code?:number):void
  onopen:((e:Event)=>void)|null
  onerror:((e:Event)=>void)|null
  onclose:((e:CloseEvent)=>void)|null
  onmessage:((e:MessageEvent)=>void)|null
}
export interface LanTransport {
  url:string
  connect:(url:string)=>LanSocket
  view?:Pick<Document,'visibilityState'|'addEventListener'|'removeEventListener'>
}

export const reasons:Record<LanReason,string>={
  left:'L’autre joueur a quitté le salon.',
  hidden:'L’autre joueur a quitté l’écran de jeu.',
  offline:'Connexion perdue. Vérifie le Wi-Fi et recrée un salon.',
  expired:'Le salon a expiré. Crée un nouveau code.',
  missing:'Code inconnu. Vérifie le code du salon.',
  full:'Ce salon compte déjà deux joueurs.',
  busy:'Trop de tentatives. Réessaie dans une minute.',
  invalid:'Demande de duel invalide.',
  slow:'Liaison trop lente. Rapproche les téléphones du point Wi-Fi.',
  incompatible:'Version incompatible. Recharge la page sur les deux appareils.'
}

function browserTransport():LanTransport{
  const protocol=location.protocol==='https:'?'wss:':'ws:'
  return {url:protocol+'//'+location.host+LAN_PATH,connect:url=>new WebSocket(url),view:document}
}

/**
 * Un client par écran. Le serveur arbitre les deux côtés. L'interface lit
 * "combat" comme en solo et appelle uniquement input() à chaque rafraîchissement.
 */
export class LanClient {
  status:LanStatus='idle'
  message=''
  code=''
  side:Side=0
  match:LanMatch|null=null
  combat:Combat|null=null
  ready:[boolean,boolean]=[false,false]
  ping=0
  /** Uniquement après un instantané accepté et ses événements. Le gel du
   * pas précédent décide si l'horloge des articulations doit avancer. */
  onSample?:(advance:boolean)=>void

  private socket:LanSocket|null=null
  private game=0
  private bits=-1
  private sentAt=0
  private lastPacket=0
  private expectedCode=''
  private pulse?:ReturnType<typeof setInterval>
  private readonly hide=()=>{
    if(this.transport.view?.visibilityState==='hidden') this.stop('closed','Salon quitté pendant la mise en veille.','hidden')
  }

  constructor(private readonly options:LanClientOptions,private readonly transport:LanTransport=browserTransport()){}

  host(){
    const {id,skin,stage}=this.options
    this.side=0
    this.enter({t:'host',v:LAN_VERSION,id,skin,stage})
  }
  join(code:string){
    const {id,skin}=this.options
    this.side=1
    code=code.trim()
    if(!/^\d{4}$/.test(code)){
      this.stop('error','Saisis un code de quatre chiffres.','left')
      return
    }
    this.enter({t:'join',v:LAN_VERSION,id,skin,code})
  }
  setReady(value=true){
    if(this.status==='waiting'||this.status==='ready'||this.status==='result') this.send({t:'ready',value})
  }
  input(input:Input){
    if(this.status!=='playing'||!this.socket) return
    const bits=encodeInput(input),now=performance.now()
    if(bits===this.bits&&now-this.sentAt<160) return
    this.bits=bits
    this.sentAt=now
    this.send({t:'input',game:this.game,bits})
  }
  leave(){
    if(!this.socket&&this.status==='closed') return
    this.stop('closed','Salon quitté.','left')
  }

  private send(packet:ClientPacket){
    if(this.socket?.readyState!==1) return
    if(this.socket.bufferedAmount>65536){
      this.stop('error',reasons.slow)
      return
    }
    this.socket.send(JSON.stringify(packet))
  }
  private enter(request:Extract<ClientPacket,{t:'host'|'join'}>){
    this.detach('left')
    if(!clientPacket(request)){
      this.stop('error',reasons.invalid)
      return
    }
    this.status='connecting'
    this.message='Connexion au salon…'
    this.match=this.combat=null
    this.game=this.ping=0
    this.code=''
    this.expectedCode=request.t==='join'?request.code:''
    this.ready=[false,false]
    this.lastPacket=performance.now()
    let socket:LanSocket
    try {
      socket=this.transport.connect(this.transport.url)
    }catch{
      this.stop('error',reasons.offline)
      return
    }
    this.socket=socket
    this.transport.view?.addEventListener('visibilitychange',this.hide)
    socket.onopen=()=>{
      if(socket!==this.socket) return
      this.send(request)
      this.send({t:'ping',v:Math.round(performance.now())})
    }
    socket.onmessage=event=>{
      if(socket!==this.socket) return
      this.lastPacket=performance.now()
      try{
        if(typeof event.data!=='string'||event.data.length>32768)throw Error('Format')
        const packet:unknown=JSON.parse(event.data)
        if(!serverPacket(packet))throw Error('Version')
        this.receive(packet)
      }catch{
        this.stop('error',reasons.incompatible)
      }
    }
    socket.onclose=socket.onerror=()=>{
      if(socket===this.socket) this.stop('error',reasons.offline)
    }
    this.pulse=setInterval(()=>{
      if(socket!==this.socket) return
      const now=performance.now()
      if(now-this.lastPacket>9000){
        this.stop('error',reasons.offline)
        return
      }
      this.send({t:'ping',v:Math.round(now)})
    },1200)
    this.options.onChange()
  }

  private checkMatch(match:LanMatch){
    const {p1,p2,stage}=match,prior=this.match
    // L'hôte garde son arène et sa tenue. La seule substitution permise
    // est la livrée complémentaire du second joueur en duel miroir.
    if(this.side===0){
      if(this.options.id!==p1.id||this.options.skin!==p1.skin||this.options.stage!==stage)return false
    }else if(this.options.id!==p2.id||guestSkin(p1,this.options)!==p2.skin)return false
    return !prior||prior.stage===stage&&prior.p1.id===p1.id&&prior.p1.skin===p1.skin
      &&prior.p2.id===p2.id&&prior.p2.skin===p2.skin
  }
  private receive(packet:ServerPacket){
    switch(packet.t){
      case 'pong':
        this.ping=Math.max(0,Math.round(performance.now()-packet.v))
        break
      case 'error':
      case 'bye':
        this.stop(packet.t==='error'?'error':'closed',reasons[packet.reason]??reasons.offline)
        break
      case 'room':
        if(packet.side!==this.side||this.status==='playing'||(this.expectedCode&&packet.code!==this.expectedCode)
          ||(packet.match?!this.checkMatch(packet.match):!!this.match))throw Error('Salon')
        this.expectedCode=packet.code
        this.code=packet.code
        this.match=packet.match
        this.ready=packet.ready
        if(this.status!=='result') this.status=this.match?'ready':'waiting'
        this.message=!this.match?'En attente du deuxième joueur…':this.ready[this.side]?'En attente de l’autre joueur…':this.status==='result'?'Une revanche ?':'Les deux joueurs sont connectés.'
        this.options.onChange()
        break
      case 'start': {
        if(!this.match||!this.checkMatch(packet.match)||packet.game!==this.game+1
          ||(this.status!=='ready'&&this.status!=='result'))throw Error('Duel')
        this.status='playing'
        this.message=''
        this.game=packet.game
        this.match=packet.match
        this.bits=-1
        this.sentAt=0
        this.ready=[true,true]
        const {p1,p2}=this.match
        const local=new Combat({p1:p1.id,p2:p2.id,mode:'local',wins:2})
        this.combat=local
        // Le duel n'avance qu'après la préparation des deux jeux de maillages.
        Promise.resolve(this.options.onStart(local,this.match)).then(()=>{
          if(this.combat===local&&this.status==='playing') this.send({t:'loaded',game:packet.game})
        }).catch(()=>{
          if(this.combat===local) this.stop('error','Préparation du duel impossible.','left')
        })
        this.options.onChange()
        break
      }
      case 'f': {
        if(this.status!=='playing'||!this.combat||packet.game!==this.game) return
        if(packet.a[0][0]!==this.combat.fighters[0].id||packet.a[1][0]!==this.combat.fighters[1].id)throw Error('Duo')
        const advance=!this.combat.freeze||this.combat.phase!=='fight'
        if(!readFrame(this.combat,packet)) return
        const complete=this.combat.phase==='end'
        if(complete){
          this.status='result'
          this.ready=[false,false]
          this.message='Une revanche ?'
        }
        if(packet.e.length) this.options.onEvents(packet.e)
        this.onSample?.(advance)
        if(complete) this.options.onChange()
        break
      }
      default:
        this.stop('error',reasons.incompatible)
    }
  }

  private detach(reason?:'left'|'hidden'){
    const socket=this.socket
    this.socket=null
    if(this.pulse!==undefined) clearInterval(this.pulse)
    this.pulse=undefined
    this.transport.view?.removeEventListener('visibilitychange',this.hide)
    if(!socket) return
    if(reason&&socket.readyState===1) socket.send(JSON.stringify({t:'leave',reason}))
    if(socket.readyState<2) socket.close(1000)
  }
  private stop(status:'closed'|'error',message:string,reason?:'left'|'hidden'){
    this.detach(reason)
    this.status=status
    this.message=message
    this.ready=[false,false]
    this.combat=this.match=null
    this.options.onChange()
  }
}
