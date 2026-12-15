import {Controls} from './controls'
import {inputDeck,tabs} from './hud'
import {icon} from './marks'
import {preferences as pref} from './preferences'
import {game,local,onPadLayout,viewport as v} from './viewport'
import css from './pad-editor.css'

type Point={x:number,y:number}
type Block='stick'|'bank'
type Layout={stick:Point,bank:Point,order:number[]}
type Result='saved'|'temporary'|'cancel'
type Rail={min:number,home:number,max:number}
type Zone={x:Rail,y:Rail,right:boolean,w:number,h:number}
type Bounds=Record<Block,Zone>
type Drag={id:number,at:Point,moved:boolean,button:number,block?:Block,start?:Point}
const key='fangshift.layout.1'
const blocks=['stick','bank'] as const
const fresh=():Layout=>({stick:{x:0,y:0},bank:{x:0,y:0},order:tabs.map((_,i)=>i)})
const copy=(a:Layout):Layout=>({stick:{...a.stick},bank:{...a.bank},order:[...a.order]})
const original=(a:Layout)=>blocks.every(k=>!a[k].x&&!a[k].y)&&a.order.every((n,i)=>n===i)
function load():Layout{
  try{
    const data=JSON.parse(localStorage.getItem(key)||'null')
    if(!data||!Array.isArray(data.order)||data.order.length!==tabs.length||
      !tabs.every((_,i)=>data.order.includes(i)))return fresh()
    for(const k of blocks)for(const a of [data[k]?.x,data[k]?.y]){
      if(!Number.isFinite(a)||Math.abs(a)>1)return fresh()
    }
    return copy(data)
  }catch{return fresh()}
}
let saved=load()
let refresh:(()=>void)|undefined

// 0 garde la position d'origine. Les deux extrémités suivent l'espace libre,
// même si le joueur change la taille ou le côté de ses commandes après coup.
const place=(axis:Rail,t:number)=>axis.home+t*(t<0?axis.home-axis.min:axis.max-axis.home)
function amount(axis:Rail,value:number){
  const d=value-axis.home,space=d<0?axis.home-axis.min:axis.max-axis.home
  return space<.01?0:Math.max(-1,Math.min(1,d/space))
}
function bounds():Bounds{
  const style=getComputedStyle(game)
  const inset=(s:string)=>Math.max(0,parseFloat(style.getPropertyValue('--safe'+s))||0)
  const safeL=inset('L'),safeR=inset('R'),safeT=inset('T'),safeB=inset('B')
  const unit=v.unit*(v.touch?1:.81)*pref.buttons/100
  const rail=(min:number,home:number,max:number):Rail=>({
    min,home:Math.min(Math.max(min,max),Math.max(min,home)),max:Math.max(min,max)
  })
  const zone=(stick:boolean):Zone=>{
    const right=stick===pref.left
    const edge=right?safeR:safeL
    const w=unit*(stick?224:343),h=unit*224
    const x0=Math.max(edge,v.w*(stick?.046:.03)),y0=Math.max(safeB,v.h*.04)
    // Garder un passage central pour le Dojo et le témoin réseau, ainsi
    // qu'une bande supérieure pour les jauges et les actions de l'éditeur.
    const gap=Math.min(v.w*.16,Math.max(63,176*v.unit))
    const x1=Math.min(v.w*.5-w-6,Math.max(x0,v.w*.5-w-gap))
    const top=safeT+Math.max(Math.min(101,v.h*.49),v.h*.36)
    return {
      x:rail(edge+(stick?0:4*unit),x0,x1),
      y:rail(safeB,y0,v.h-top-h-(stick?0:8*unit)),
      w,h,right
    }
  }
  return {stick:zone(true),bank:zone(false)}
}

// Centres et tailles du panneau original de 343 × 224 unités. Deux cases
// voisines acceptent indépendamment le plus grand bouton après permutation.
const slots=[
  [64.22,164.04,101,102],[178.88,176.5,95,95],[295.5,151.86,95,95],
  [55.72,57.68,84,84],[162.05,57.68,84,84],[274.92,43.02,95,95]
]
function arrange(root:HTMLElement,a:Layout){
  a.order.forEach((slot,i)=>{
    const [x,y]=slots[slot],w=slots[i][2],h=slots[i][3]
    root.style.setProperty('--solo-'+tabs[i],((y-h/2)/224*100)+'% auto auto '+((x-w/2)/343*100)+'%')
  })
}
function position(root:HTMLElement,a:Layout,b:Bounds,k:Block){
  const z=b[k],x=place(z.x,a[k].x),y=place(z.y,a[k].y)
  const left=z.right?v.w-z.w-x:x
  root.style.setProperty('--solo-'+k,'auto auto '+y+'px '+left+'px')
  if(root===game)root.style.setProperty(z.right?'--solo-right':'--solo-left',x+z.w+12*v.unit+'px')
}
function apply(){
  const active=!original(saved)
  game.classList.toggle('pad-placed',active)
  if(active){
    const b=bounds()
    for(const k of blocks)position(game,saved,b,k)
    arrange(game,saved)
  }
  refresh?.()
}
onPadLayout(apply)
function save(a:Layout):Result{
  saved=copy(a)
  apply()
  try{
    if(original(a))localStorage.removeItem(key)
    else localStorage.setItem(key,JSON.stringify(saved))
    return 'saved'
  }catch{return 'temporary'}
}

const button=(id:string,label:string,mark:string)=>
  `<button type="button" data-layout="${id}" aria-label="${label}">${icon(mark)}<span>${label}</span></button>`
function screen(){
  return `<style>${css}</style>
    <div class="pe-print" aria-hidden="true">${icon('wolf')}</div>
    <header>
      ${button('cancel','Annuler','back')}
      <h2 id="pe-title">Disposition</h2><i>Solo</i>
      ${button('reset','Réinitialiser','retry')}
      ${button('test','Essayer','play')}
      ${button('save','Valider','check')}
    </header>
    <div class="pe-hint" role="status" aria-live="polite"></div>
    ${blocks.map(k=>`<div class="pe-range" data-range="${k}" aria-hidden="true"></div>
      ${button(k,k==='stick'?'Stick':'Boutons','pan')}`).join('')}
    ${inputDeck().replace(' id="load"','')}`
}

/** Un seul éditeur est monté dans la modale Réglages. Le brouillon et le
 * lecteur tactile d'essai n'agissent jamais sur une partie en pause. */
export function mountPadEditor(host:HTMLElement,done:(result:Result)=>void):()=>void{
  const root=document.createElement('section')
  root.className='pad-edit'
  root.setAttribute('role','dialog')
  root.setAttribute('aria-modal','true')
  root.setAttribute('aria-labelledby','pe-title')
  root.innerHTML=screen()
  host.replaceChildren(root)
  const el=(selector:string)=>root.querySelector<HTMLElement>(selector)!
  const action=(id:string)=>el('[data-layout="'+id+'"]')
  const hint=el('.pe-hint'),test=action('test')
  const buttons=tabs.map(id=>el('[data-pad="'+id+'"]'))
  const label=(index:number)=>buttons[index].getAttribute('aria-label')!
  const handle={stick:action('stick'),bank:action('bank')}
  const guides={stick:el('[data-range="stick"]'),bank:el('[data-range="bank"]')}
  const controls=new Controls(()=>{})
  let draft=copy(saved),b=bounds(),drag:Drag|undefined
  let selected=-1,active:Block|undefined,over=-1
  let testing=false,disposed=false,frame=0
  const px=(n:number)=>n+'px'
  function say(message:string){
    if(hint.textContent!==message)hint.textContent=message
  }
  function announce(){
    if(testing)return
    if(active&&handle[active].dataset.menuFocus==='true')say('Déplace avec la croix ou le stick. A ou Croix pour relâcher.')
    else if(active)say(active==='stick'?'Fais glisser le stick dans la zone.':'Glisse la poignée pour déplacer les six boutons.')
    else if(selected>=0)say(label(selected)+' · Choisis un autre bouton pour les échanger.')
    else say('Glisse les poignées. Touche deux boutons pour les échanger.')
  }
  function select(index=-1,block?:Block){
    selected=index;active=block;over=-1
    for(const [i,p] of buttons.entries()){
      p.classList.toggle('pe-source',i===selected)
      p.classList.remove('pe-target')
      p.setAttribute('aria-pressed',String(i===selected))
    }
    for(const k of blocks){
      handle[k].setAttribute('aria-pressed',String(k===block))
      guides[k].classList.toggle('pe-on',k===block)
    }
    announce()
  }
  function move(k:Block){
    position(root,draft,b,k)
    const z=b[k],x=Math.max(z.x.min+Math.max(42,94*v.unit),place(z.x,draft[k].x)+z.w*.5)
    handle[k].style.left=px(z.right?v.w-x:x)
    handle[k].style.bottom=px(place(z.y,draft[k].y)+z.h+(k==='stick'?3*v.unit:8*z.h/224)+4)
  }
  function paint(){
    for(const k of blocks)move(k)
    arrange(root,draft)
    action('reset').toggleAttribute('disabled',original(draft))
  }
  function layout(){
    abort()
    b=bounds()
    controls.rotated=v.rotated
    controls.reset()
    root.classList.toggle('silent',testing&&v.touch&&!pref.assist)
    for(const k of blocks){
      const z=b[k],s=guides[k].style
      s.left=px(z.right?v.w-z.x.max-z.w:z.x.min);s.bottom=px(z.y.min)
      s.width=px(z.w+z.x.max-z.x.min);s.height=px(z.h+z.y.max-z.y.min)
    }
    paint()
  }
  function exchange(i:number,j:number){
    if(i===j){select();return}
    const t=draft.order[i]
    draft.order[i]=draft.order[j];draft.order[j]=t
    select();paint()
    say(label(i)+' et '+label(j)+' ont échangé leurs places.')
  }
  function tap(i:number){
    if(selected<0)select(i)
    else exchange(selected,i)
  }
  function shift(k:Block,x:number,y:number){
    draft[k].x=amount(b[k].x,x)
    draft[k].y=amount(b[k].y,y)
    move(k)
    action('reset').toggleAttribute('disabled',original(draft))
  }
  function release(){
    if(!drag)return
    const id=drag.id
    drag=undefined
    if(root.hasPointerCapture?.(id))root.releasePointerCapture(id)
    root.classList.remove('pe-drag')
  }
  function abort(){
    if(!drag)return
    const {block,start}=drag
    if(block&&start){draft[block]=start;paint()}
    release();select()
  }
  function down(e:PointerEvent){
    if(testing||e.button!==0||drag||!(e.target instanceof Element))return
    const t=e.target,block=blocks.find(k=>handle[k].contains(t))??(t.closest('.joy')?'stick':undefined)
    const i=buttons.findIndex(p=>p.contains(t))
    if(!block&&i<0){
      if(!t.closest('button'))select()
      return
    }
    e.preventDefault()
    drag={id:e.pointerId,at:local(e.clientX,e.clientY),moved:false,button:i,block,start:block?{...draft[block]}:undefined}
    if(block)select(-1,block)
    try{root.setPointerCapture(e.pointerId)}catch{ /* écoute globale de secours */ }
  }
  function track(e:PointerEvent){
    if(!drag||e.pointerId!==drag.id)return
    const to=local(e.clientX,e.clientY),dx=to.x-drag.at.x,dy=to.y-drag.at.y
    if(!drag.moved){
      if(Math.hypot(dx,dy)<Math.max(4,7*v.unit))return
      drag.moved=true
      if(!drag.block)select(drag.button)
      root.classList.add('pe-drag')
    }
    const {block,start}=drag
    if(block&&start){
      const z=b[block]
      shift(block,place(z.x,start.x)+(z.right?-dx:dx),place(z.y,start.y)-dy)
    }else{
      const t=document.elementFromPoint(e.clientX,e.clientY)
      const i=buttons.findIndex(p=>p.contains(t))
      if(i===over)return
      if(over>=0)buttons[over].classList.remove('pe-target')
      over=i
      if(i>=0&&i!==selected)buttons[i].classList.add('pe-target')
    }
  }
  function end(e:PointerEvent){
    if(!drag||drag.id!==e.pointerId)return
    if(e.type!=='pointerup'){abort();return}
    track(e)
    const {moved,block,button:i}=drag
    release()
    if(block){select();return}
    if(!moved)tap(i)
    else if(over>=0)exchange(i,over)
    else select()
  }
  function read(){
    if(!testing||disposed)return
    const a=controls.read(0)
    const arrows=(a.left?'←':'')+(a.right?'→':'')+(a.up?'↑':'')+(a.down?'↓':'')
    const names=buttons.map((_,i)=>a[tabs[i] as keyof typeof a]?label(i):'').filter(Boolean)
    say([arrows,...names].filter(Boolean).join(' + ')||'Essaie les commandes avec tes deux pouces.')
    frame=requestAnimationFrame(read)
  }
  function preview(on:boolean){
    abort();select()
    testing=on
    root.classList.toggle('testing',on)
    root.classList.toggle('silent',on&&v.touch&&!pref.assist)
    test.innerHTML=icon(on?'edit':'play')+'<span>'+(on?'Modifier':'Essayer')+'</span>'
    test.setAttribute('aria-label',on?'Modifier':'Essayer')
    test.setAttribute('aria-pressed',String(on))
    if(on){controls.attach(root,true);read()}
    else{cancelAnimationFrame(frame);controls.detach();announce()}
  }
  function click(e:MouseEvent){
    e.stopPropagation()
    if(drag||!(e.target instanceof Element))return
    const node=e.target.closest('button')
    if(!node)return
    const cmd=node.dataset.layout
    if(cmd==='cancel'){close();done('cancel')}
    else if(cmd==='save'){close();done(save(draft))}
    else if(cmd==='test')preview(!testing)
    else if(cmd==='reset'){
      if(testing)preview(false)
      draft=fresh();select();paint()
    }else if(!testing&&!e.detail){
      if(cmd==='stick'||cmd==='bank')select(-1,active===cmd?undefined:cmd)
      else if(node.dataset.pad)tap(buttons.indexOf(node))
    }
  }
  function arrows(e:KeyboardEvent){
    if(testing||drag)return
    const k=blocks.find(k=>e.target===handle[k])
    if(!k)return
    const dx=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
    const dy=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
    if(!dx&&!dy)return
    e.preventDefault();e.stopPropagation()
    const z=b[k],step=e.shiftKey?1:Math.max(4,v.unit*12)
    select(-1,k)
    shift(k,place(z.x,draft[k].x)+(z.right?-dx:dx)*step,place(z.y,draft[k].y)-dy*step)
  }
  function close(){
    if(disposed)return
    disposed=true
    abort()
    cancelAnimationFrame(frame)
    controls.detach()
    if(refresh===layout)refresh=undefined
    window.removeEventListener('pointermove',track,true)
    window.removeEventListener('pointerup',end,true)
    window.removeEventListener('pointercancel',end,true)
    window.removeEventListener('blur',abort)
    document.removeEventListener('visibilitychange',abort)
    root.remove()
  }
  root.addEventListener('pointerdown',down)
  root.addEventListener('lostpointercapture',end)
  root.addEventListener('click',click)
  root.addEventListener('keydown',arrows)
  window.addEventListener('pointermove',track,true)
  window.addEventListener('pointerup',end,true)
  window.addEventListener('pointercancel',end,true)
  window.addEventListener('blur',abort)
  document.addEventListener('visibilitychange',abort)
  refresh=layout
  layout();select()
  return close
}
