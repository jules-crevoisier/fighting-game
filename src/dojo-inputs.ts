import type {Combat,Action,CombatEvent,Input,Side} from './combat'
import type {Controls} from './controls'
import {activeMove} from './combat-moves'
import {inputBit,keyNames} from './keys'
import {encodeInput} from './lan-types'
import {cast} from './data'
import {canEscape} from './defense'
import {ui} from './viewport'

const moves:Record<Action,string>={
  idle:'Libre',walk:'Marche',back:'Recul',crouch:'Accroupi',guard:'Garde',lowGuard:'Garde basse',
  jump:'Saut',fall:'Descente',dash:'Ruée',backdash:'Esquive',jab:'Poing',cross:'Direct',hook:'Crochet',
  kick:'Pied',sweep:'Balayage',uppercut:'Uppercut',airPunch:'Poing sauté',airKick:'Pied sauté',
  throw:'Saisie',skill:'Spécial',super:'Super',hit:'Touché',launch:'Projeté',down:'À terre',rise:'Relevé',
  parry:'Parade',block:'Blocage',stun:'Étourdi',ko:'K.-O.',win:'Victoire'
}
const queueName={light:'Poing',heavy:'Pied',skill:'Spécial',dash:'Dash',super:'Super',up:'Saut'}
const low=['Griffe montante','Aspiration','Onde rase','Étau']
const air=['Piqué','Réacteur','Retour','Séisme']
const pads=['','','','','Poing','Pied','Spé','Garde','Dash','Super']
const skillBit=inputBit('skill'),dashBit=inputBit('dash'),superBit=inputBit('super')
const arrows=['↖','↑','↗','←','','→','↙','↓','↘']
const write=(node:HTMLElement,v:string)=>{if(node.textContent!==v)node.textContent=v}
const remaining=(frames:number)=>(Math.ceil(frames/6)/10).toFixed(1).replace('.',',')+' s'

/** Le suivi est alimenté après chaque pas de Dojo et non par les
 * événements DOM. Il couvre donc aussi les films du mannequin, les
 * touches relâchées entre deux images et les commandes de manette. */
export class InputMonitor {
  private host=document.createElement('aside')
  private last=0
  private items:string[]=[]
  private keys:HTMLElement[]
  private title:HTMLElement
  private hint:HTMLElement
  private age:HTMLElement
  private until=0
  private note=''
  private expiry=0
  private lastSide:Side=0
  constructor(private c:Combat,private controls:Controls){
    const e=this.host
    e.className='input-monitor'
    e.setAttribute('aria-label','Suivi des coups')
    e.hidden=true
    e.innerHTML='<div><kbd></kbd><kbd></kbd><kbd></kbd><kbd></kbd></div><b></b><small></small><span></span>'
    this.keys=[...e.querySelectorAll('kbd')]
    this.title=e.querySelector('b')!
    this.hint=e.querySelector('span')!
    this.age=e.querySelector('small')!
    ui.append(e)
  }
  clear(){
    this.items.length=0
    this.host.hidden=true
    this.last=this.until=this.expiry=0
    this.note=''
  }
  dispose(){this.host.remove()}
  private remember(direction:number,input:Input){
    const chord=[]
    const d=arrows[4+direction+3*(Number(!!input.down)-Number(!!input.up))]
    if(d)chord.push(d)
    for(let i=4;i<keyNames.length;i++){
      if(input[keyNames[i]])chord.push(this.controls.cap(i)||pads[i])
    }
    const label=chord.join('+')
    if(!label)return
    this.items.push(label)
    if(this.items.length>4)this.items.shift()
    for(let j=0;j<4;j++){
      const text=this.items[this.items.length-4+j]??''
      write(this.keys[j],text)
      this.keys[j].classList.toggle('long',text.length>4)
    }
  }
  step(input:Input,side:Side,events:CombatEvent[]){
    if(this.lastSide!==side){this.clear();this.lastSide=side}
    const c=this.c,b=c.fighters[side],f=c.frame
    const info=c.trainingInput(side)
    if(!info)return
    const bits=encodeInput(input),pressed=bits&~this.last
    this.last=bits
    if(pressed||bits||events.some(e=>e.player===side))this.until=f+100
    if(f>this.until){if(!this.host.hidden)this.clear();return}
    if(pressed){
      this.remember(info.direction,input)
      this.note=''
      if((pressed&superBit)&&b.meter<100&&b.action!=='super')this.note='Super incomplet'
      if((pressed&skillBit)&&b.skillCooldown&&!(b.action==='skill'&&b.age===0))
        this.note='Recharge du spécial'
      if((pressed&dashBit)&&!b.onGround&&!b.airSteps&&!['dash','backdash','parry'].includes(b.action))
        this.note='Ruées épuisées'
      this.expiry=f+32
    }
    for(const e of events)if(e.player===side){
      if(e.type==='swing'||e.type==='jump'||e.type==='dash')this.note=''
      if(e.type==='dash'&&(e.burst||e.cancel||e.escape)){
        this.note=e.burst?'Évasion':e.cancel?'Relance':'Relevé rapide'
        this.expiry=f+24
      }
    }
    const action=b.action,m=activeMove(b)
    const title=action==='skill'?(b.variant==='air'?air[b.id]:b.variant==='low'?low[b.id]:cast[b.id].skill):
      action==='super'?cast[b.id].ult:moves[action]
    let tip='Prêt',tone='ready'
    if(f<this.expiry&&this.note){
      tip=this.note
      tone='note'
    }else if(info.queued){
      tip=info.then?'Suite · '+queueName[info.queued]+' → '+queueName[info.then]+(info.more?'…':''):
        'En attente · '+queueName[info.queued]
      tone='wait'
    }else if(info.canJump){
      tip='Saute pour suivre'
    }else if(canEscape(b)){
      tip='Évasion · Garde + Dash'
    }else if(b.contact==='hit'){
      tip=info.canExtend?'Touché · Relance possible':'Touché'
    }else if(b.contact==='block'){
      tip='Coup bloqué'
      tone='wait'
    }else if(m){
      const live=m.hits.some(h=>b.age>=h.from&&b.age<=h.to)
      const next=m.hits.find(h=>h.from>b.age)
      const wave=m.hits.some(h=>h.shot)&&c.projectiles.some(p=>p.owner===side)
      tip=live?'Actif':wave?'Onde en vol':next?'Préparation':'Récupération'
      tone=live||wave?'ready':'wait'
    }else if(info.landing||b.duration&&b.action!=='dash'&&b.action!=='backdash'){
      tip='Reprise dans '+remaining(Math.max(info.landing,b.duration-b.age))
      tone='wait'
    }else if(b.skillCooldown){
      tip='Spécial dans '+remaining(b.skillCooldown)
      tone='wait'
    }
    if(this.host.hidden)this.host.hidden=false
    write(this.title,title)
    write(this.age,m||b.duration?(b.age+1)+' i':'')
    write(this.hint,tip)
    if(this.host.dataset.tone!==tone)this.host.dataset.tone=tone
  }
}
