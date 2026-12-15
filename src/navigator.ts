import type {Modal,Page} from './routes'

// Les indices suivent la disposition « standard » de Gamepad. Le combat
// conserve ses propres commandes et son attribution indépendante de J1/J2.
const down=(pad:Gamepad,index:number)=>!!pad.buttons[index]?.pressed||(pad.buttons[index]?.value??0)>.54
type Direction='left'|'right'|'up'|'down'
type Motion=Direction|'previous'|'next'
type Key=Motion|'accept'|'back'|'start'
// Les deux groupes de lettres restent disponibles dans les menus, même
// quand le joueur a choisi une autre configuration pour le combat.
function menuKey(e:KeyboardEvent):Key|undefined{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  switch(e.code||e.key){
    case 'ArrowUp':case 'KeyW':case 'KeyZ':return 'up'
    case 'ArrowLeft':case 'KeyA':case 'KeyQ':return 'left'
    case 'ArrowDown':case 'KeyS':return 'down'
    case 'ArrowRight':case 'KeyD':return 'right'
    case 'Enter':case 'NumpadEnter':case 'Space':return 'accept'
  }
}
type State={move?:Motion,held:number,since:number,repeat:number}
type Box={x:number,y:number,w:number,h:number}
const textField=(el:Element|null)=>el instanceof HTMLElement&&(
  el.isContentEditable||el.matches('textarea,select,input:not([type=range])')
)
function pads(){
  try{return navigator.getGamepads?.()??[]}catch{return []}
}
function motion(p:Gamepad,old?:Motion):Motion|undefined{
  if(down(p,4)!==down(p,5))return down(p,4)?'previous':'next'
  if(down(p,14)!==down(p,15))return down(p,14)?'left':'right'
  if(down(p,12)!==down(p,13))return down(p,12)?'up':'down'
  const x=p.axes[0]||0,y=p.axes[1]||0,a=Math.abs(x),b=Math.abs(y)
  // Deux seuils évitent une rafale à la limite de la zone morte. Une
  // diagonale garde son axe initial jusqu'à une inflexion nette du stick.
  if(Math.max(a,b)<(old?.39:.57))return
  const lateral=old==='left'||old==='right'
  if(a>b+(old?(lateral?-.105:.105):0))return x<0?'left':'right'
  return y<0?'up':'down'
}
function rect(el:HTMLElement,rotated:boolean):Box{
  const r=el.getBoundingClientRect()
  return rotated?{x:r.top,y:innerWidth-r.right,w:r.height,h:r.width}
    :{x:r.left,y:r.top,w:r.width,h:r.height}
}
function nearest(current:HTMLElement,options:HTMLElement[],dir:Direction,rotated:boolean){
  const origin=rect(current,rotated)
  const x=dir==='right'||dir==='left',sign=dir==='right'||dir==='down'?1:-1
  let score=Infinity,best:HTMLElement|undefined
  for(const node of options){
    if(node===current)continue
    const r=rect(node,rotated)
    const dx=r.x-origin.x+(r.w-origin.w)/2,dy=r.y-origin.y+(r.h-origin.h)/2
    const ahead=sign*(x?dx:dy),side=Math.abs(x?dy:dx)
    const length=x?r.w+origin.w:r.h+origin.h
    const across=x?r.h+origin.h:r.w+origin.w
    if(ahead<Math.max(1,.17*(x?Math.min(r.w,origin.w):Math.min(r.h,origin.h))))continue
    const gap=Math.max(0,ahead-length/2),miss=Math.max(0,side-across/2)
    const cost=gap+.3*ahead+.4*side+2.6*miss+2.1*Math.min(miss,Math.max(0,side-ahead))
    if(cost<score){score=cost;best=node}
  }
  return best
}
const defaults:Record<string,string>={
  home:'[data-cmd=play]',play:'[data-cmd=arcade]',roster:'[data-cmd=accept]',
  gallery:'.book-info .option.active',stages:'[data-cmd=go]',arcade:'[data-cmd=go]',
  profile:'.slat .active',missions:'.slat .active',photo:'[data-cmd="ph:list:move"]',
  takes:'.take.sel',result:'.primary',lan:'.room button',pause:'[data-cmd=resume]',
  settings:'[data-cmd="toggle:mute"]',moves:'.slat .active',training:'.dummy-choices .active',
  lessons:'.lesson-list .current',edit:'[data-cmd=saveName]',
  masks:'.dojo-seal.selected',
  layout:'[data-layout=stick],[data-layout=test][aria-pressed=true]',
  analysis:'.review-mask.focus,[data-cmd=practice],.advice footer [data-cmd=back]',
  cancel:'[data-cmd=resume]',confirm:'.end [data-cmd=back]',ending:'.primary',
  disconnect:'[data-cmd=leave]',replay:'[data-cmd=speed]',camera:'[data-cmd=plus]'
}
function keyOf(node:HTMLElement){
  return node.dataset.cmd||node.dataset.option||node.dataset.layout||node.dataset.pad||node.id||node.classList[0]
}
function entries(root:HTMLElement){
  const all=root.querySelectorAll<HTMLElement>(root.matches('.pad-edit')?
    'button[data-layout],.buttons button[data-pad]':'button[data-cmd],input,#rail[role=slider],.list-scroll>.objective,.list-scroll>.rec')
  return Array.from(all).filter(el=>{
    if(el.matches(':disabled,[type=hidden]')||el.closest('[hidden],[inert],[aria-hidden=true]'))return false
    if(el.dataset.pad&&root.matches('.testing'))return false
    if(el.matches('.objective,.rec')&&el.querySelector('button:not(:disabled)'))return false
    return el.offsetWidth>0&&el.offsetHeight>0&&getComputedStyle(el).visibility!=='hidden'
  })
}

/** Navigation spatiale des menus, dans le repère du jeu même en portrait.
 * Un curseur visuel distinct du focus natif évite l'ouverture intempestive
 * du clavier Android quand la croix passe sur un champ de texte. */
export class MenuNavigator{
  private states=new Map<number,State>()
  private memory=new Map<string,{key:string,rank:number}>()
  private cursor?:HTMLElement
  private ring:HTMLDivElement
  private view=''
  private enabled=false
  private keyboard=false
  private repeatAt=0
  private rotated=false
  private ready=false
  private padStroke?:KeyboardEvent
  constructor(private game:HTMLElement,private back:()=>void,private hover:()=>void=()=>{}){
    const ring=this.ring=document.createElement('div')
    ring.setAttribute('aria-hidden','true')
    ring.style.cssText='position:absolute;pointer-events:none;z-index:31;border:2px solid var(--acid);box-shadow:0 0 0 1.5px #090915,inset 0 0 0 1.5px #090915;will-change:transform'
    ring.hidden=true
    game.appendChild(ring)
    game.addEventListener('pointerdown',this.quiet,true)
    window.addEventListener('keydown',this.quiet,true)
    window.addEventListener('blur',this.reset)
    document.addEventListener('visibilitychange',this.reset)
  }
  private clear(){
    this.cursor?.removeAttribute('data-menu-focus')
    this.cursor=undefined
    if(!this.ring.hidden)this.ring.hidden=true
  }
  private quiet=(event?:Event)=>{
    if(event&&event===this.padStroke)return
    if(this.keyboard&&event instanceof KeyboardEvent&&menuKey(event))return
    this.clear();this.enabled=this.keyboard=false
    for(const state of this.states.values())state.repeat=Infinity
  }
  private reset=()=>{this.quiet();this.states.clear();this.ready=false}
  dispose(){
    this.reset()
    this.game.removeEventListener('pointerdown',this.quiet,true)
    window.removeEventListener('keydown',this.quiet,true)
    window.removeEventListener('blur',this.reset)
    document.removeEventListener('visibilitychange',this.reset)
    this.ring.remove()
  }
  private read(now:number,active:boolean):Key|undefined{
    const list=pads()
    for(const id of this.states.keys())if(!list[id]||list[id]?.connected===false)this.states.delete(id)
    let result:Key|undefined
    for(const pad of list){
      if(!pad||pad.connected===false)continue
      let state=this.states.get(pad.index)
      if(!state){
        this.states.set(pad.index,state={held:0,since:now,repeat:0})
        if(active)this.enabled=true
      }
      const buttons=Number(down(pad,0))+2*Number(down(pad,1))+4*Number(down(pad,9))
      const pressed=buttons&~state.held
      state.held=buttons
      const move=motion(pad,state.move)
      let key:Key|undefined=pressed&2?'back':pressed&4?'start':pressed&1?'accept':undefined
      if(state.move!==move){
        state.move=move;state.since=now;state.repeat=now+334
        key??=move
      }else if(move&&now>=state.repeat){
        const rail=this.cursor?.matches('input[type=range],#rail[role=slider]')
        state.repeat=now+(rail?64:now-state.since>1100?80:122)
        key??=move
      }
      if(!active||!this.ready)state.repeat=Infinity
      else result??=key
    }
    this.ready=true
    if(!this.states.size&&this.enabled&&!this.keyboard)this.quiet()
    return result
  }
  private mark(node:HTMLElement,nodes:HTMLElement[]){
    this.clear()
    this.cursor=node
    node.dataset.menuFocus='true'
    const key=keyOf(node)
    this.memory.set(this.view,{key,rank:nodes.filter(n=>keyOf(n)===key).indexOf(node)})
    const scroll=node.closest<HTMLElement>('.list-scroll,.take-list')
    if(scroll){
      const a=rect(node,this.rotated),b=rect(scroll,this.rotated)
      const offset=a.y-b.y
      if(offset<4)scroll.scrollTop+=offset-4
      else if(offset+a.h>b.h-4)scroll.scrollTop+=offset+a.h-b.h+4
    }
  }
  private draw(){
    if(!this.cursor?.isConnected){this.clear();return}
    const {x,y,w,h}=rect(this.cursor,this.rotated)
    const style=this.ring.style
    const tilt=this.cursor.matches('.lobbynav button')?-11:
      this.cursor.matches('.primary,.action,.lane,.option')?-9:
      this.cursor.matches('.tile,.iconbtn,.switch,.photo-value,[data-layout]')?-7:0
    style.transform='translate3d('+Math.round(x-4)+'px,'+Math.round(y-4)+'px,0) skewX('+tilt+'deg)'
    style.width=Math.round(w+8)+'px';style.height=Math.round(h+8)+'px'
    this.ring.hidden=false
  }
  private adjust(input:HTMLInputElement,direction:number){
    const steps=input.id==='strip'?1:5
    const before=input.value
    input.stepUp(steps*direction)
    if(input.value===before)return
    input.dispatchEvent(new Event('input',{bubbles:true}))
    input.dispatchEvent(new Event('change',{bubbles:true}))
  }
  private slide(node:HTMLElement,direction:Direction){
    // Même déplacement, mêmes bornes que les flèches du clavier. La
    // capture globale doit garder le cadre jaune pour répéter ce geste.
    const key='Arrow'+direction[0].toUpperCase()+direction.slice(1)
    this.padStroke=new KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true})
    try{node.dispatchEvent(this.padStroke)}finally{this.padStroke=undefined}
  }
  /** Navigation au clavier hors du combat. Les champs et raccourcis du
   * Studio, du Théâtre et de l'éditeur conservent leurs touches. */
  press(e:KeyboardEvent,page:Page,panel:Modal,rotated:boolean){
    if(e===this.padStroke||e.defaultPrevented||document.hidden||textField(document.activeElement)||
        e.target instanceof HTMLInputElement||!panel&&(page==='match'||page==='photo'))return false
    const key=menuKey(e)
    if(!key)return false
    if(!this.keyboard&&!this.cursor){
      // Les flèches latérales feuillettent toujours le choix de masque
      // ou d'arène tant que le curseur n'a pas été appelé.
      if(!panel&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&
          ['home','gallery','roster','stages'].includes(page))return false
      if(key==='accept'&&(e.target instanceof HTMLButtonElement||e.code==='Space'||
          !panel&&['home','gallery','play','roster','stages','arcade'].includes(page)))return false
    }
    e.preventDefault()
    const now=performance.now()
    if(e.repeat&&(key==='accept'||now<this.repeatAt))return true
    this.repeatAt=now+(e.repeat?94:315)
    if(!this.keyboard&&document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
    this.keyboard=this.enabled=true
    this.navigate(key,page,panel,rotated,false)
    return true
  }
  tick(now:number,page:Page,panel:Modal,rotated:boolean,free=false,replay=false){
    const active=!!panel||page!=='match'||free||replay
    const key=this.read(now,active)
    if(!active||document.hidden){
      if(this.keyboard)this.quiet()
      else this.clear()
      this.view=''
      return
    }
    if(textField(document.activeElement)){
      this.clear()
      if(key==='back'&&!('FangshiftAndroid' in window))(document.activeElement as HTMLElement).blur()
      return
    }
    if(key){this.enabled=true;this.keyboard=false}
    if(this.enabled)this.navigate(key,page,panel,rotated,free)
  }
  private navigate(key:Key|undefined,page:Page,panel:Modal,rotated:boolean,free:boolean){
    this.rotated=rotated
    const scope=this.game.querySelector<HTMLElement>(panel?'#overlay':'#ui')
    if(!scope)return
    const takes=page==='photo'&&!panel?scope.querySelector<HTMLElement>('.takes'):null
    const camera=free&&!panel?scope.querySelector<HTMLElement>('#camera-mode'):null
    const editor=panel==='settings'?scope.querySelector<HTMLElement>('.pad-edit'):null
    const root=editor??takes??camera??scope
    const kind=editor?'layout':panel||(takes?'takes':free?'camera':page==='match'?'replay':page)
    const view=page+'/'+kind+(takes?'/'+takes.getAttribute('aria-label'):'')
    if(this.view!==view){
      // Une nouvelle pause commence sur Reprendre. La fermeture d’un
      // sous-menu, elle, retrouve la commande d’où l’on vient.
      if(kind==='pause'&&(!this.view||this.view==='match/replay'))this.memory.delete(view)
      this.clear();this.view=view
      // Le profil actif ou le sceau proposé peut changer d'une visite
      // à l'autre. Suivre la sélection du jeu quand le panneau s'ouvre.
      if(kind==='masks'||kind==='analysis'||kind==='layout')this.memory.delete(view)
      for(const state of this.states.values())state.repeat=Infinity
    }
    if(key==='back'){this.clear();this.back();return}
    if(!key&&this.cursor?.isConnected&&root.contains(this.cursor)&&!this.cursor.matches(':disabled')){this.draw();return}
    const nodes=entries(root)
    if(!nodes.length){this.clear();return}
    let current=this.cursor
    if(!current||!nodes.includes(current)){
      const last=this.memory.get(view)
      const found=last&&nodes.filter(node=>keyOf(node)===last.key)[last.rank]
      const preferred=defaults[kind]
      current=found||(preferred&&nodes.find(node=>node.matches(preferred)))||
        (kind==='masks'&&(nodes.find(node=>node.matches('.dojo-seal:not(.stamped)'))||
          nodes.find(node=>node.matches('.dojo-seal'))))||
        (kind==='lessons'&&nodes.find(node=>node.matches('.lesson-list button')))||nodes[0]
      this.mark(current,nodes)
    }
    const moving=editor&&current.matches(':is([data-layout=stick],[data-layout=bank])[aria-pressed=true]')
    if(key==='accept'||key==='start'){
      const primary=key==='start'&&kind!=='confirm'?
        nodes.find(n=>n.matches(kind==='replay'?'[data-cmd=pause]':'.primary')):undefined
      const chosen=primary??current
      if(textField(chosen))chosen.focus({preventScroll:true})
      else if(chosen.id==='strip')root.querySelector<HTMLButtonElement>('[data-cmd="ph:play"]')?.click()
      else if(chosen.id==='rail')root.querySelector<HTMLButtonElement>('[data-cmd="cut:run"]')?.click()
      else if(chosen instanceof HTMLButtonElement)chosen.click()
    }else if(key){
      const scrub=current.id==='rail'&&(key==='left'||key==='right')
      if((moving||scrub)&&key!=='previous'&&key!=='next'){
        this.slide(current,key)
      }else if(current instanceof HTMLInputElement&&current.type==='range'&&(key==='left'||key==='right')){
        this.adjust(current,key==='left'?-1:1)
      }else{
        if(moving)current.click()
        const delta=key==='previous'?-1:key==='next'?1:0
        const next=key==='previous'||key==='next'?
          nodes[(nodes.indexOf(current)+delta+nodes.length)%nodes.length]:nearest(current,nodes,key,rotated)
        if(next&&next!==current){this.mark(next,nodes);this.hover()}
      }
    }
    this.draw()
  }
}
