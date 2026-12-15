import type { Input, Side } from './combat-types'
import {keyNames as keys,physicalKey as codeOf,resolveKey,detectLayout,directionLabel,inputBit as bit,keyName,shortcuts,formatKey,compactKey} from './keys'

type Key = typeof keys[number]
type Command = Exclude<Key,'left'|'right'|'up'|'down'>
const LEFT=bit('left'), RIGHT=bit('right'), UP=bit('up'), DOWN=bit('down')
const LIGHT=bit('light'), HEAVY=bit('heavy'), SKILL=bit('skill')
const GUARD=bit('guard'), DASH=bit('dash'), SUPER=bit('super')
const START=1 << keys.length
const commands:Command[]=['light','heavy','skill','guard','dash','super']
function editable(t:EventTarget|null) {
  return t instanceof HTMLElement && (t.isContentEditable || !!t.closest('input,textarea,select'))
}

// Mémoire des fronts montants entre deux pas de jeu. Un appui complet très
// bref dure au moins un pas. Deux appuis sur le même bouton gardent un pas
// de relâchement entre eux, indispensable aux doubles directions et combos.
class Sample {
  held=0
  private last=0
  private pending:{rise:number,state:number}[]=[]
  set(mask:number,cancel=0){
    const rising=mask & ~this.held
    const discard=cancel & ~mask
    if(discard){
      for(const entry of this.pending){
        entry.rise&=~discard
        entry.state&=~discard
      }
      this.pending=this.pending.filter(entry=>entry.rise!==0)
    }
    if(rising){
      const back=this.pending[this.pending.length-1]
      // Des commandes réellement simultanées partagent leur direction.
      // Un glissement rapide poing → pied, en revanche, respecte cet ordre.
      if(back && !(back.rise & (~mask | rising))){
        back.rise|=rising
        back.state=mask
      }else{
        if(this.pending.length>=4)this.pending.shift()
        this.pending.push({rise:rising,state:mask})
      }
    }
    this.held=mask
  }
  next():Input {
    const input:Input={},first=this.pending[0]
    let emitted=this.held
    if(first){
      if(this.last & first.rise)emitted=this.last & first.state & ~first.rise
      else {
        emitted=first.state
        this.pending.shift()
      }
    }
    for(let i=0;i<keys.length;i++)if(emitted&(1<<i))input[keys[i]]=true
    this.last=emitted
    return input
  }
  reset(){
    this.last=this.held=0
    this.pending.length=0
  }
}

function directions(x:number,y:number,old:number,dead:number) {
  const horizontal=(old&(LEFT|RIGHT))?dead*.72:dead
  const vertical=(old&(UP|DOWN))?dead*.72:dead
  return (x < -horizontal ? LEFT : x > horizontal ? RIGHT : 0)
    | (y < -vertical ? UP : y > vertical ? DOWN : 0)
}
function controller(p:Gamepad,old:number) {
  const pushed=(n:number)=>!!p.buttons[n]?.pressed || (p.buttons[n]?.value??0)>.54
  let mask=directions(p.axes[0]||0,p.axes[1]||0,old,.44)
  if(pushed(14))mask|=LEFT
  if(pushed(15))mask|=RIGHT
  if(pushed(12)||pushed(0))mask|=UP
  if(pushed(13))mask|=DOWN
  if(pushed(2))mask|=LIGHT
  if(pushed(3))mask|=HEAVY
  if(pushed(1))mask|=SKILL
  if(pushed(6)||pushed(4))mask|=GUARD
  if(pushed(5))mask|=DASH
  if(pushed(7))mask|=SUPER
  if(pushed(9))mask|=START
  return mask
}
function pads(): (Gamepad|null)[] {
  try {return navigator.getGamepads?.()??[]} catch {return []}
}

type Stick={el:HTMLElement,side:Side,knob:HTMLElement|null,translate:string,caps:HTMLElement[]}
type Contact={node:HTMLElement,side:Side,stick?:Stick,value:number,claimed:number}
type Button={el:HTMLElement,side:Side,value:number}
const owner=(el:HTMLElement):Side=>el.dataset.player==='1'?1:0
type Android=Window & {FangshiftAndroid?:{vibrate:(ms:number)=>void}}
export class Controls {
  private root:HTMLElement|null=null
  private sticks:Stick[]=[]
  private buttons:Button[]=[]
  private contacts=new Map<number,Contact>()
  private pressed=new Map<string,[Side,number]>()
  private caps:string[]=[]
  private sample=[new Sample(),new Sample()]
  private slots=[-1,-1]
  private game=[0,0]
  private suppress=[0,0]
  private portrait=false
  private touchOnly=false
  private keyboard=false
  constructor(private readonly onPause:()=>void,private readonly solo=false){}
  get rotated(){ return this.portrait }
  set rotated(value:boolean){
    if(value!==this.portrait){
      this.portrait=value
      if(this.root)this.reset()
    }
  }

  attach(root:HTMLElement,touchOnly=false){
    this.detach()
    this.touchOnly=touchOnly
    this.root=root
    for(const el of root.querySelectorAll<HTMLElement>('[data-stick]')){
      const knob=el.querySelector<HTMLElement>('.knob')
      const caps=Array.from(el.querySelector<HTMLElement>('.key-grid')?.children??[]) as HTMLElement[]
      this.sticks.push({el,side:owner(el),knob,translate:knob?.style.translate??'',caps})
    }
    for(const el of root.querySelectorAll<HTMLElement>('[data-pad]')){
      const id=el.dataset.pad as Command
      if(commands.includes(id))this.buttons.push({el,side:owner(el),value:bit(id)})
    }
    this.refreshKeys()
    this.reset()
    if(!touchOnly){
      window.addEventListener('keydown',this.keyDown,true)
      window.addEventListener('keyup',this.keyUp,true)
      window.addEventListener('gamepaddisconnected',this.disconnected)
    }
    root.addEventListener('pointerdown',this.pointerDown,{passive:false})
    root.addEventListener('lostpointercapture',this.pointerEnd,true)
    window.addEventListener('pointermove',this.pointerMove,{capture:true,passive:false})
    window.addEventListener('pointerup',this.pointerEnd,true)
    window.addEventListener('pointercancel',this.pointerEnd,true)
    window.addEventListener('blur',this.reset)
    window.addEventListener('orientationchange',this.reset)
    window.addEventListener('pagehide',this.reset)
    document.addEventListener('visibilitychange',this.reset)
  }
  detach(){
    if(!this.root)return
    window.removeEventListener('keydown',this.keyDown,true)
    window.removeEventListener('keyup',this.keyUp,true)
    this.root.removeEventListener('pointerdown',this.pointerDown)
    this.root.removeEventListener('lostpointercapture',this.pointerEnd,true)
    window.removeEventListener('pointermove',this.pointerMove,true)
    window.removeEventListener('pointerup',this.pointerEnd,true)
    window.removeEventListener('pointercancel',this.pointerEnd,true)
    window.removeEventListener('blur',this.reset)
    window.removeEventListener('orientationchange',this.reset)
    window.removeEventListener('pagehide',this.reset)
    document.removeEventListener('visibilitychange',this.reset)
    window.removeEventListener('gamepaddisconnected',this.disconnected)
    this.reset()
    this.root.classList.remove('uses-keys')
    this.keyboard=false
    this.root=null
    this.sticks=[]
    this.buttons=[]
    this.slots.fill(-1)
  }
  refreshKeys(){
    for(const s of this.sticks)for(let k=0;k<s.caps.length;k++){
      const index=k+s.side*10
      const label=s.caps[k].querySelector('b')
      if(label){label.textContent=directionLabel(index);label.classList.toggle("long",label.textContent.length>1)}
    }
    for(const b of this.buttons){
      const label=b.el.querySelector('span')
      if(!label)continue
      const index=Math.log2(b.value)+b.side*10
      label.textContent=keyName(index,true)
      label.classList.toggle('long',label.textContent.length>1)
      const alt=b.el.querySelector('kbd')
      if(alt){
        const alias=shortcuts(index)[0]
        alt.textContent=alias?formatKey(alias).replace('Maj G','Maj'):''
      }
    }
  }
  reset=()=>{
    this.pressed.clear()
    this.caps=[]
    const active=Array.from(this.contacts)
    this.contacts.clear()
    for(const [id,c] of active)this.release(c.node,id)
    for(const stick of this.sticks){
      stick.el.classList.remove('held')
      this.centre(stick)
      for(const cap of stick.caps)cap.classList.remove('held')
    }
    for(const b of this.buttons)b.el.classList.remove('held')
    this.sample[0].reset();this.sample[1].reset()
    this.game.fill(0)
    this.suppress.fill(0)
    // Une touche de manette déjà enfoncée en revenant d'une pause doit
    // d'abord être relâchée, y compris Start.
    if(this.root&&!this.touchOnly)this.poll(true)
  }
  /** Échantillonne la manette pendant un arrêt sur image sans consommer les pressions. */
  capture(){
    if(this.root&&!document.hidden&&!this.touchOnly)this.poll(false)
  }
  /** Select, L3 et R3, indépendants du masque de combat. */
  utilities(){
    const pad=pads()[this.slots[0]]
    if(!pad)return 0
    return Number(!!pad.buttons[8]?.pressed)+2*Number(!!pad.buttons[10]?.pressed)+4*Number(!!pad.buttons[11]?.pressed)
  }
  read(side:Side):Input {
    if(!this.root || document.hidden)return {}
    if(!this.touchOnly&&this.poll(false))return {}
    return this.sample[side].next()
  }
  /** Libellé de la touche réellement utilisée, y compris les raccourcis. */
  cap(index:number){
    if(!this.keyboard)return ''
    return this.caps[index]??keyName(index,true)
  }
  vibrate(ms:number){
    if(!Number.isFinite(ms)||ms<=0)return
    const duration=Math.max(1,Math.min(1000,Math.round(ms)))
    try {
      const bridge=(window as Android).FangshiftAndroid
      if(typeof bridge?.vibrate==='function'){bridge.vibrate(duration);return}
    } catch { /* Pont Android indisponible. */ }
    try {navigator.vibrate?.(duration)} catch { /* Vibration facultative. */ }
  }

  private keyDown=(e:KeyboardEvent)=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||this.root?.inert||editable(e.target))return
    const code=codeOf(e)
    if(code==='Escape'){
      e.preventDefault()
      if(!e.repeat&&!this.pressed.has(code)){
        this.pressed.set(code,[0,0])
        this.onPause()
      }
      return
    }
    const binding=resolveKey(code,this.solo)
    if(!binding)return
    if(detectLayout(e))this.refreshKeys()
    if(!this.keyboard&&this.root){
      this.keyboard=true
      this.root.classList.add('uses-keys')
    }
    e.preventDefault()
    if(e.repeat||this.pressed.has(code))return
    if(binding[0]===0)this.caps[Math.log2(binding[1])]=compactKey(formatKey(code))
    this.pressed.set(code,binding)
    this.combine(binding[0])
  }
  private keyUp=(e:KeyboardEvent)=>{
    const code=codeOf(e),binding=this.pressed.get(code)
    if(!binding)return
    e.preventDefault()
    this.pressed.delete(code)
    this.combine(binding[0])
  }

  private combine(side:Side,cancel=0){
    let mask=this.game[side]&~START
    for(const [player,value] of this.pressed.values())if(player===side)mask|=value
    for(const contact of this.contacts.values())if(contact.side===side)mask|=contact.value
    if(mask===this.sample[side].held&&!cancel)return
    this.sample[side].set(mask,cancel)
    for(const b of this.buttons)if(b.side===side)b.el.classList.toggle('held',!!(b.value&mask))
    for(const s of this.sticks)if(s.side===side){
      for(let k=0;k<s.caps.length;k++)s.caps[k].classList.toggle('held',!!(mask&(1<<k)))
      if(![...this.contacts.values()].some(p=>p.stick===s)){
        const dx=Number(!!(mask&RIGHT))-Number(!!(mask&LEFT))
        const dy=Number(!!(mask&DOWN))-Number(!!(mask&UP))
        s.el.classList.toggle('held',!!(dx||dy))
        if(!dx&&!dy)this.centre(s)
        else if(s.knob){
          const n=60/Math.hypot(dx,dy)
          s.knob.style.translate=dx*n+'% '+dy*n+'%'
        }
      }
    }
  }
  private removeSlot(side:Side){
    const previous=this.game[side]
    this.slots[side]=-1
    this.game[side]=this.suppress[side]=0
    if(previous)this.combine(side,previous)
  }
  private disconnected=(e:GamepadEvent)=>{
    const slot=this.slots.indexOf(e.gamepad.index)
    if(slot>=0)this.removeSlot(slot as Side)
  }
  private poll(initial:boolean):boolean {
    const list=pads()
    for(let i=0;i<2;i++){
      const index=this.slots[i]
      if(index>=0 && (!list[index] || list[index]?.connected===false))this.removeSlot(i as Side)
    }
    for(const pad of list){
      if(!pad || pad.connected===false)continue
      let i=this.slots.indexOf(pad.index)
      if(i<0){
        i=this.slots.indexOf(-1)
        if(i<0)continue
        this.slots[i]=pad.index
      }
      const prev=this.game[i],value=controller(pad,prev)
      if(initial)this.suppress[i]=value
      this.suppress[i]&=value
      const next=value&~this.suppress[i]
      if(next===prev)continue
      this.game[i]=next
      this.combine(i as Side)
      if((next&START)&&!(prev&START)){
        this.onPause()
        return true
      }
    }
    return false
  }

  private release(el:HTMLElement,id:number){
    try {if(el.hasPointerCapture?.(id))el.releasePointerCapture(id)} catch { /* Contact déjà perdu. */ }
  }
  private centre(stick:Stick){
    if(stick.knob)stick.knob.style.translate=stick.translate
  }
  private pointerDown=(e:PointerEvent)=>{
    if(e.button!==0 || this.contacts.has(e.pointerId) || !(e.target instanceof Element))return
    const target=e.target
    const stick=this.sticks.find(s=>s.el.contains(target))
    const button=stick?undefined:this.buttons.find(b=>b.el.contains(target))
    const control=stick??button
    if(!control)return
    const {el:node,side}=control
    if(e.cancelable)e.preventDefault()
    if(stick)for(const p of this.contacts.values())if(p.stick===stick)return
    if(e.pointerType==='touch'&&this.keyboard){
      this.root?.classList.remove('uses-keys')
      this.keyboard=false
    }
    const contact:Contact={node,side,stick,value:button?.value??0,claimed:0}
    this.contacts.set(e.pointerId,contact)
    try {node.setPointerCapture?.(e.pointerId)} catch { /* Écoute globale en secours. */ }
    if(stick){
      node.classList.add('held')
      this.moveStick(contact,e.clientX,e.clientY)
    }
    contact.claimed=contact.value
    this.combine(side)
  }
  private pointerMove=(e:PointerEvent)=>{
    const contact=this.contacts.get(e.pointerId)
    if(!contact)return
    if(e.pointerType==='mouse'&&e.buttons===0){this.pointerEnd(e);return}
    if(e.cancelable)e.preventDefault()
    if(contact.stick)this.moveStick(contact,e.clientX,e.clientY)
    else {
      // La cible de l'événement reste le bouton capturé. Le point physique
      // permet de glisser vers un autre geste de son propre groupe.
      // Un geste traversant l'écran ne change jamais de joueur.
      const current=document.elementFromPoint(e.clientX,e.clientY)
      contact.value=this.buttons.find(b=>b.side===contact.side&&b.el.contains(current))?.value??0
    }
    contact.claimed|=contact.value
    this.combine(contact.side)
  }
  private pointerEnd=(e:PointerEvent)=>{
    const contact=this.contacts.get(e.pointerId)
    if(!contact)return
    this.contacts.delete(e.pointerId)
    this.release(contact.node,e.pointerId)
    if(contact.stick){
      contact.node.classList.remove('held')
      this.centre(contact.stick)
    }
    this.combine(contact.side,e.type==='pointerup'?0:contact.claimed)
  }
  private moveStick(contact:Contact,x:number,y:number){
    const stick=contact.stick!
    const {el,knob}=stick,rect=el.getBoundingClientRect()
    if(!rect.width||!rect.height){contact.value=0;this.centre(stick);return}
    const dx=(x-rect.left)/rect.width-.5,dy=(y-rect.top)/rect.height-.5
    if(stick.caps.length&&stick.caps[0].offsetWidth){
      const cap=stick.caps.findIndex(el=>{
        const area=el.getBoundingClientRect()
        return x>=area.left&&x<=area.right&&y>=area.top&&y<=area.bottom
      })
      if(cap>=0){contact.value=1<<cap;return}
    }
    // Inverse de la rotation CSS de 90° autour du centre du jeu.
    const u=this.portrait?dy:dx,v=this.portrait?-dx:dy
    const r=Math.max(.365,Math.hypot(u,v))
    contact.value=directions(u/r,v/r,contact.value,.393)
    if(knob){
      const size=Math.min(el.offsetWidth||rect.width,el.offsetHeight||rect.height)
      const reach=Math.max(0,(size-(knob.offsetWidth||size*.355))*.486)
      knob.style.translate=(reach*u/r).toFixed(2)+'px '+(reach*v/r).toFixed(2)+'px'
    }
  }
}
