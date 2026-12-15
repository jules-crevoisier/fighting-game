import type {LanSocket,LanTransport,LanReason} from './lan'
import {reasons} from './lan'
import {Referee} from './lan-referee'

export interface WifiBridge{
  host(id:number):boolean
  join(id:number,code:string):boolean
  accept(id:number):boolean
  send(id:number,text:string):boolean
  close(id:number):void
}
type WifiWindow=Window&{FangshiftWifi?:WifiBridge}
export function bridge(){
  return (window as WifiWindow).FangshiftWifi
}
export type NativeState='connecting'|'waiting'|'pair'|'approving'|'open'|'error'|'closed'
export type Radio={id:number}&(
  |{type:'waiting',code:string,direct:string,nsd:boolean}
  |{type:'pair',code:string,proof:string}
  |{type:'open',code:string}
  |{type:'message',data:string}
  |{type:'close',reason:LanReason}
)
let serial=0
const valid=(s:string)=>/^[0-9]{4}(?:[0-9]{3}|[0-9]{8})?$/.test(s)

/** Le navigateur ne voit aucune adresse ni clé. La découverte et l'accord
 * des deux invités précèdent toute commande de jeu. L'hôte arbitre ensuite
 * sur la même horloge pour les deux participants. */
export class NativeRoom implements LanTransport{
  readonly id=serial=serial%2147483647+1
  readonly url='fangshift:duel'
  state:NativeState='connecting'
  code=''
  direct=''
  proof=''
  failure=''
  short=true
  private ref?:Referee
  private wire?:LanSocket
  private ended=false
  private started=false
  constructor(readonly host:boolean,private changed:()=>void,private admit:()=>void,
    private api:WifiBridge=bridge()!,private bus:EventTarget=window,readonly view:Document=document){}
  start(input:string=''){
    if(this.ended||this.started||this.state!=='connecting')return
    this.started=true
    const code=input.replace(/\s/g,'')
    if(!this.host&&!valid(code)){
      this.abort('Entre les 4 chiffres du salon ou le code direct de 7 ou 12 chiffres.')
      return
    }
    if(!this.host)this.code=code.slice(0,4)
    this.bus.addEventListener('androidwifi',this.receive)
    this.view.addEventListener('visibilitychange',this.hide)
    try{
      const started=this.host?this.api.host(this.id):this.api.join(this.id,code)
      if(!started){this.abort('Vérifie que les deux appareils sont sur le même Wi-Fi.');return}
      this.changed()
    }catch{this.abort(reasons.offline)}
  }
  accept(){
    if(this.ended||this.state!=='pair')return
    this.state='approving'
    try{
      if(!this.api.accept(this.id)){this.abort('Invitation expirée. Réessaie avec un nouveau salon.');return}
      this.changed()
    }catch{this.abort(reasons.offline)}
  }
  private hide=()=>{
    if(this.view.visibilityState==='hidden'&&this.state!=='open')this.abort('Le salon se ferme quand tu quittes l’écran.')
  }
  private receive=(event:Event)=>{
    const data=(event as CustomEvent<Radio>).detail
    if(!data||data.id!==this.id||this.ended)return
    if(data.type==='close'){
      const cause=typeof data.reason==='string'&&Object.prototype.hasOwnProperty.call(reasons,data.reason)?data.reason:'offline'
      this.abort(reasons[cause],cause)
      return
    }
    if(data.type==='message'){
      if(this.state!=='open'||typeof data.data!=='string'||data.data.length>32768){this.abort(reasons.invalid,'invalid');return}
      if(this.host)this.ref?.receive(1,data.data)
      else this.message(data.data)
      return
    }
    if(typeof data.code!=='string'||!/^\d{4}$/.test(data.code)||(this.code&&data.code!==this.code)){
      this.abort('Ce numéro de salon a changé. Vérifie le code.')
      return
    }
    this.code=data.code
    if(data.type==='waiting'&&this.host&&(this.state==='connecting'||this.state==='waiting')){
      if(typeof data.direct!=='string'||typeof data.nsd!=='boolean'||(data.direct!==''&&
          (!data.direct.startsWith(data.code)||!valid(data.direct)||data.direct.length<=4))){
        this.abort('Invitation non reconnue. Crée un nouveau salon.')
        return
      }
      this.short=data.nsd
      this.direct=data.direct
      this.state='waiting'
    }else if(data.type==='pair'&&(this.state==='connecting'||this.state==='waiting')&&typeof data.proof==='string'&&/^\d{6}$/.test(data.proof)){
      this.proof=data.proof
      this.state='pair'
    }else if(data.type==='open'&&this.state==='approving'){
      this.state='open'
      if(this.host){
        this.ref=new Referee(this.code,(to,text)=>{
          if(to===0)this.message(text)
          else if(!this.remote(text))throw Error('Wi-Fi fermé')
        },reason=>this.abort(reasons[reason],reason))
      }
      this.admit()
      return
    }else{
      this.abort('Invitation non reconnue. Crée un nouveau salon.')
      return
    }
    this.changed()
  }
  private remote(text:string){
    try{return !this.ended&&this.api.send(this.id,text)}catch{return false}
  }
  private message(text:string){
    queueMicrotask(()=>{
      if(!this.ended)this.wire?.onmessage?.(new MessageEvent('message',{data:text}))
    })
  }
  connect():LanSocket{
    if(this.state!=='open'||this.wire||this.ended)throw Error('Pas de partie disponible')
    const room=this
    const socket:LanSocket={
      get readyState(){return room.ended?3:1},
      bufferedAmount:0,onopen:null,onmessage:null,onerror:null,onclose:null,
      send:text=>{
        if(this.ended)return
        if(this.host)this.ref?.receive(0,text)
        else if(!this.remote(text))queueMicrotask(()=>this.abort(reasons.offline))
      },
      close:()=>this.leave()
    }
    this.wire=socket
    queueMicrotask(()=>{if(!this.ended)socket.onopen?.(new Event('open'))})
    return socket
  }
  private abort(message:string,reason:LanReason='offline'){
    if(this.ended)return
    const old=this.wire
    this.failure=message
    this.leave()
    this.state='error'
    if(old)old.onmessage?.(new MessageEvent('message',{data:JSON.stringify({t:'bye',reason})}))
    else this.changed()
  }
  leave(){
    if(this.ended)return
    this.ended=true
    this.state='closed'
    this.bus.removeEventListener('androidwifi',this.receive)
    this.view.removeEventListener('visibilitychange',this.hide)
    this.ref?.dispose()
    this.ref=undefined
    this.wire=undefined
    try{this.api.close(this.id)}catch{ /* La tâche Android a déjà quitté. */ }
  }
}
