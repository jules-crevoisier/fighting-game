import type {WebGLRenderer} from 'three'
import type {GpuRelease} from './gpu-release'
import {Exhibit} from './exhibit'
import {sets} from './cyclorama'
import {icon,ib,btn} from './marks'
import {local,ui,viewport as v,$} from './viewport'
import {clamp} from './mesh'
import {cast,pad} from './data'

const materials=['Encre','Argile','Découpe']
const lights=['Naturelle','Latérale','Zénith','Frontale']
const speeds=[1,.5,.25,.125]
const options=[
  ['move','replay','Pose'],['material','clay','Matière'],['set','backdrop','Fond'],['sun','lightbox','Lumière']
]
type Choice=typeof options[number]
type Point={x:number,y:number,startX:number,startY:number,time:number}

function chip(key:string,picto:string,label:string,active=false){
  return btn('ph:'+key,icon(picto)+label,'photo-chip'+(active?' active':''),label)
}
function tool(key:string,picto:string,label:string,active=false){
  return ib('ph:'+key,picto,label,active?'active':'')
}
function spec(kit:Choice,label:string){
  const [key,picto,title]=kit
  return `<div class="setting">${btn('ph:list:'+key,icon(picto)+'<span><small>'+title+'</small>'+label+'</span>','photo-value',title+' · '+label)}
    ${tool(key+':-1','prev',title+' précédent')}${tool(key+':1','next',title+' suivant')}</div>`
}
export class Photo {
  private view:Exhibit
  private blind=false
  private menu=''
  private events=new Map<number,Point>()
  private lastTap=-400
  private metric=-1
  constructor(renderer:WebGLRenderer,id:number,skin:number,private toast:(s:string)=>void){
    this.view=new Exhibit(renderer,id,skin)
  }
  get hidden(){return this.blind}
  private names(key:string){
    const p=this.view
    if(key==='move')return p.study.clips.map(t=>t.label)
    if(key==='material')return materials
    if(key==='set')return sets
    return lights
  }
  private index(key:string){
    const p=this.view
    return key==='move'?p.study.index:key==='material'?p.materials:key==='set'?p.floor:p.light
  }
  private chooser(){
    const t=this.menu
    const index=this.index(t)
    const [,picto,title]=options.find(([x])=>x===t)!
    const names=this.names(t)
    return `<div class="photo-mask" data-cmd="ph:cancel"></div><section class="takes enter" role="dialog" aria-label="${title}">
      <header class="spread"><h2>${icon(picto)}${title}</h2>${tool('cancel','close','Fermer')}</header>
      <div class="take-list ${names.length>12?'long':''}">${names.map((label,i)=>btn('ph:select:'+i,`<em>${pad(i+1)}</em>${label}${i===index?icon('check'):''}`,'take'+(index===i?' sel':''))).join('')}</div>
    </section>`
  }
  private bar(){
    const s=this.view.study
    if(s.static)return ''
    return `<div class="timeline">
      ${tool('play',s.playing?'pause':'play',s.playing?'Pause':'Lecture')}
      ${tool('frame:-1','prev','Image précédente')}
      <label class="rail">
        <i>${s.take.hits.map(n=>`<b style="left:${100*n/(s.take.count-1)}%"></b>`).join('')}</i>
        <input id="strip" type="range" min="0" max="${s.take.count-1}" step="1" value="${s.frame}" aria-label="Image du mouvement">
      </label>
      ${tool('frame:1','next','Image suivante')}
      <output id="counter"></output>
      ${btn('ph:speed',s.speed.toLocaleString('fr-FR')+'×','rate','Vitesse de lecture')}
      ${tool('repeat','loop','Boucle',s.cycle)}
    </div>`
  }
  paint(){
    const p=this.view,s=p.study
    p.clean=this.blind
    ui.className='photo'+(this.blind?' blind':'')+(p.sheet?' sheet':'')+(s.static?'':' motion-clip')
    const left=options.map(k=>spec(k,this.names(k[0])[this.index(k[0])])).join('')
    ui.innerHTML=`<div class="orbit-surface" data-orbit="studio"></div>`+(this.blind?'':`
      <header class="photo-cap">
        <div class="label-studio">${ib('back','back','Retour aux combattants')}<h1>Studio <i>/</i> ${cast[p.hero.index].name}</h1></div>
        <div class="photo-settings">
         ${chip('sheet','film',p.sheet?'Vue unique':'Planche',p.sheet)}
         ${tool('clear','off','Masquer les commandes')}
         ${chip('save','camera','Capturer',true)}
        </div>
      </header>
      <div class="photo-settings-left">${left}</div>
      <nav class="photo-nav">
        ${tool('focus','zoom','Cadrer le masque',p.portrait)}
        ${tool('zoom:1','plus','Rapprocher')}
        ${tool('zoom:-1','minus','Éloigner')}
        ${tool('pan','pan','Déplacer le cadre',p.horizontal)}
        ${tool('auto','orbit','Rotation automatique',p.auto)}
        ${tool('reset','retry','Recentrer')}
      </nav>
      ${s.static?`<div class="photo-help"><span>${icon(p.horizontal?'pan':'orbit')}${p.horizontal?'Déplacer':'Pivoter et incliner'}</span><span>${icon('zoom')}Pincer pour zoomer</span></div>`:this.bar()}`+(this.menu?this.chooser():''))
    this.metric=-1
    this.readTime()
    ui.querySelector('.take.sel')?.scrollIntoView({block:'nearest',inline:'nearest'})
    p.invalidate()
  }
  private readTime(){
    const s=this.view.study
    if(this.blind||s.static||s.frame===this.metric)return
    this.metric=s.frame
    const ruler=$<HTMLInputElement>('strip')
    if(!ruler)return
    ruler.value=String(s.frame)
    ruler.style.setProperty('--pos',(100*s.frame/(s.take.count-1))+'%')
    $('counter').textContent=pad(s.frame+1)+' / '+pad(s.take.count)
    const button=ui.querySelector<HTMLButtonElement>('[data-cmd="ph:play"]')
    if(button&&!!button.querySelector('.ic-play')===s.playing){
      button.innerHTML=icon(s.playing?'pause':'play')
      button.setAttribute('aria-label',s.playing?'Pause':'Lecture')
    }
  }
  private change(key:string,n:number){
    const p=this.view
    if(key==='move')p.choose(n)
    if(key==='material'){
      p.materials=n
      if(p.materials>0&&p.floor===0)p.changeFloor(1)
      if(!p.materials&&p.floor===1)p.changeFloor(0)
    }
    if(key==='set')p.changeFloor(n)
    if(key==='sun')p.light=n
  }
  command(key:string,arg:string){
    const p=this.view,s=p.study
    const n=Number(arg)
    switch(key){
      case 'save':p.save(this.toast);return
      case 'clear':
        if(!this.blind)this.toast('Touche l’écran ou utilise Retour')
        this.blind=!this.blind;break
      case 'list':this.menu=arg;break
      case 'cancel':this.menu='';break
      case 'select':this.change(this.menu,n);this.menu='';break
      case 'play':
        if(!s.static){
          if(!s.playing&&s.frame===s.take.count-1)s.age=0
          s.playing=!s.playing
        }else p.auto=!p.auto
        break
      case 'repeat':s.cycle=!s.cycle;break
      case 'auto':p.auto=!p.auto;break
      case 'pan':p.horizontal=!p.horizontal;break
      case 'frame':s.seek(s.frame+n);break
      case 'speed':s.speed=speeds[(speeds.indexOf(s.speed)+1)%speeds.length];break
      case 'reset':p.reset();break
      case 'focus':p.closeup();break
      case 'zoom':p.magnify(n===1?1.267:.79);return
      case 'sheet':p.sheet=!p.sheet;p.reset();break
      default:{
        const count=this.names(key).length
        this.change(key,(this.index(key)+n+count)%count)
      }
    }
    this.paint()
  }
  seek(n:number){
    this.view.study.seek(n)
    this.metric=-1
    this.readTime()
    this.view.invalidate()
  }
  key(e:KeyboardEvent){
    const p=this.view
    if(this.menu)return
    const act=(key:string,arg='')=>{e.preventDefault();this.command(key,arg)}
    if(e.code==='Space')act('play')
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      const n=e.key==='ArrowRight'?1:-1
      if(e.shiftKey)act('move',String(n))
      else if(!p.study.static)act('frame',String(n))
      else{p.angle+=.136*n;p.auto=false;p.invalidate()}
    }
    if(e.key==='ArrowDown'||e.key==='ArrowUp')act('move',e.key==='ArrowUp'?'-1':'1')
    if(e.code==='KeyH')act('clear')
    if(e.code==='KeyP')act('save')
    if(e.code==='KeyR')act('reset')
  }
  back(){
    if(!this.blind&&!this.menu)return false
    this.menu='';this.blind=false;this.paint()
    return true
  }
  wheel(e:WheelEvent){
    if(this.menu)return
    if(e.shiftKey){this.view.pitch=clamp(this.view.pitch+e.deltaY*.0017,-.79,.85);this.view.invalidate()}
    else this.view.magnify(Math.exp(-e.deltaY*.00165))
  }
  start(e:PointerEvent){
    const p=local(e.clientX,e.clientY)
    this.events.set(e.pointerId,{...p,startX:p.x,startY:p.y,time:e.timeStamp})
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    if(this.events.size>1)for(const d of this.events.values())d.time=-9999
  }
  move(e:PointerEvent){
    const d=this.events.get(e.pointerId)
    if(!d)return
    const p=this.view
    const q=local(e.clientX,e.clientY)
    const dx=(q.x-d.x)/v.h,dy=(q.y-d.y)/v.h
    if(Math.hypot(q.x-d.startX,q.y-d.startY)>6)d.time=-9999
    if(this.events.size===2){
      const other=Array.from(this.events.values()).find(x=>x!==d)!
      const a=Math.hypot(other.x-d.x,other.y-d.y)
      const b=Math.hypot(other.x-q.x,other.y-q.y)
      if(a>14&&b>14)p.magnify(b/a)
      p.drag(dx*.5,dy*.5,true)
    }else if(e.shiftKey||e.buttons===2){
      p.pitch=clamp(p.pitch+dy*2,-.79,.85)
      p.angle+=dx*4
      p.invalidate()
    }else p.drag(dx,dy,false)
    if(!p.auto)ui.querySelector('[data-cmd="ph:auto"]')?.classList.remove('active')
    d.x=q.x;d.y=q.y
  }
  end(e:PointerEvent){
    const d=this.events.get(e.pointerId)
    if(!d)return
    this.events.delete(e.pointerId)
    if(e.type==='pointercancel'||e.timeStamp-d.time>343)return
    if(this.blind){this.blind=false;this.paint();return}
    if(e.timeStamp-this.lastTap<310){this.command('focus','');this.lastTap=-400}
    else this.lastTap=e.timeStamp
  }
  clear(){this.events.clear()}
  resize(){this.view.invalidate()}
  draw(dt:number){
    const elapsed=this.menu?0:dt
    this.view.draw(elapsed)
    this.readTime()
  }
  collectGPU(batch:GpuRelease){this.view.collectGPU(batch)}
  dispose(){this.clear();this.view.dispose()}
}
