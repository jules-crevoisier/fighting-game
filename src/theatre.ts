import type {WebGLRenderer} from 'three'
import {type CombatEvent,HZ} from './combat'
import type {Replay} from './career'
import {ReplayDeck,type ReplayMark} from './scrubber'
import type {Director} from './direction'
import type {Hud} from './hud'
import {printFrame} from './capture'
import {ui,$,fx,local,viewport as v} from './viewport'
import {btn,ib,icon} from './marks'
import {clamp} from './mesh'

const two=(n:number)=>String(n).padStart(2,'0')
function clock(frame:number){
  return Math.floor(frame/(HZ*60))+'∶'+two(Math.floor(frame/HZ)%60)
}
function describe(m:ReplayMark){
  const who='J'+(1+m.player)
  switch(m.type){
    case 'round':return 'Manche '+m.round
    case 'super':return 'Super  ·  '+who
    case 'ko':return 'K.O.  ·  '+who
    case 'combo':return who+'  ·  '+m.hits+' coups  ·  '+m.damage+' dég.'
  }
}
export function transport(){
  return `<div id="scrim"></div>
  <div id="focus-strip">
    ${ib('cut:out','minus','Éloigner')}${ib('cut:in','zoom','Rapprocher')}${ib('cut:reset','retry','Recentrer la caméra')}
    ${ib('cut:fx','lightbox','Masquer les effets','ink-switch')}
  </div>
  <section class="theatre" aria-label="Commandes de relecture">
    <strong id="moment"></strong>
    <div id="rail" role="slider" aria-label="Image du combat" tabindex="0" aria-valuemin="0">
      <div id="film"><i id="track"></i><div id="cues"></div><i id="shuttle"></i></div>
    </div>
    <div class="transport">
      <div class="counter-time"><small>${icon('replay')} Replay</small><span><b id="where">0∶00</b><em id="duration"></em></span><i id="frame-no"></i></div>
      ${ib('rewind','retry','Revenir au début','rewind')}
      ${ib('cut:left','prev','Repère précédent','jump-mark')}
      ${ib('cut:before','frameLeft','Reculer d’une image')}
      ${ib('cut:run','pause','Suspendre la lecture','play-switch')}
      ${ib('cut:after','frameRight','Avancer d’une image')}
      ${ib('cut:right','next','Repère suivant','jump-mark')}
      ${btn('speed','× 1','iconbtn rate','Vitesse de lecture')}
      ${ib('cut:orbit','orbit','Caméra libre','camera-switch')}
      ${ib('cut:print','camera','Enregistrer une image sans interface')}
    </div>
  </section>`
}

export class Theatre{
  readonly deck:ReplayDeck
  private where=$('where')
  private frameNo=$('frame-no')
  private stamp=$('moment')
  private track=$('track')
  private shuttle=$('shuttle')
  private rail=$('rail')
  private run=ui.querySelector<HTMLButtonElement>('.play-switch')!
  private cam=ui.querySelector<HTMLButtonElement>('.camera-switch')!
  private target=-1
  private markCount=-1
  private marked?:ReplayMark
  private pointer=-1
  private press=new Map<number,{x:number,y:number}>()
  private pinch?:{x:number,y:number,r:number}
  private take=ui.querySelector<HTMLButtonElement>('.ink-switch')!
  private pristine=true
  private lastFrame=-1
  private _held=false
  private _rate=1
  private budget=0
  get held(){return this._held}
  get rate(){return this._rate}
  constructor(clip:Replay,private d:Director,private hud:Hud,private renderer:WebGLRenderer,
    private notify:(events:CombatEvent[])=>void){
    const deck=this.deck=new ReplayDeck(clip,d.combat)
    this.rail.setAttribute('aria-valuemax',String(deck.length))
    $('duration').textContent=' / '+clock(deck.length)
    this.rail.addEventListener('pointerdown',this.start)
    this.rail.addEventListener('pointermove',this.slide)
    this.rail.addEventListener('pointerup',this.stop)
    this.rail.addEventListener('pointercancel',this.stop)
    this.rail.addEventListener('lostpointercapture',this.stop)
    this.cam.setAttribute('aria-pressed','false')
    this.take.setAttribute('aria-pressed','true')
    const area=$('scrim')
    area.addEventListener('pointerdown',this.fingers)
    area.addEventListener('pointermove',this.fingers)
    area.addEventListener('lostpointercapture',this.release)
    area.addEventListener('pointercancel',this.release)
    area.addEventListener('pointerup',this.release)
    for(const node of ui.querySelectorAll<HTMLButtonElement>('.theatre button,#focus-strip button')){
      node.title=node.getAttribute('aria-label')||''
    }
    this.display()
  }
  private start=(e:PointerEvent)=>{
    if(this.pointer!==-1||e.button!==0)return
    this.pointer=e.pointerId
    this.rail.setPointerCapture(e.pointerId)
    this.hold(true)
    this.slide(e)
  }
  private slide=(e:PointerEvent)=>{
    if(this.pointer!==e.pointerId)return
    const r=$('film').getBoundingClientRect()
    // La page reste en paysage sur un téléphone tenu verticalement.
    const u=v.rotated?(e.clientY-r.top)/Math.max(1,r.height):(e.clientX-r.left)/Math.max(1,r.width)
    this.go(Math.round(clamp(u)*this.deck.length))
  }
  private stop=(e:PointerEvent)=>{
    if(this.pointer===e.pointerId)this.pointer=-1
  }
  private release=(e:PointerEvent)=>{
    this.press.delete(e.pointerId)
    this.pinch=undefined
  }
  private fingers=(e:PointerEvent)=>{
    if(!this.d.inspect)return
    if(e.type==='pointerdown'){
      if(this.press.size>=2)return
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }else if(!this.press.has(e.pointerId))return
    const here=local(e.clientX,e.clientY)
    const previous=this.press.get(e.pointerId)
    this.press.set(e.pointerId,here)
    if(this.press.size===2){
      const [a,b]=this.press.values()
      const current={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,r:Math.max(14,Math.hypot(a.x-b.x,a.y-b.y))}
      if(this.pinch){
        this.zoom(this.d.zoom*(this.pinch.r/current.r-1))
        const k=this.d.zoom*3.48/v.h
        this.d.freeX=clamp(this.d.freeX+(this.pinch.x-current.x)*k,-3.23,3.23)
        this.d.lift=clamp(this.d.lift+(current.y-this.pinch.y)*k,-.91,1.56)
      }
      this.pinch=current
    }else if(previous){
      const dx=(here.x-previous.x)/v.h,dy=(here.y-previous.y)/v.h
      if(e.shiftKey){
        this.d.freeX=clamp(this.d.freeX-dx*3.48*this.d.zoom,-3.23,3.23)
        this.d.lift=clamp(this.d.lift+dy*3.48*this.d.zoom,-.91,1.56)
      }else this.pan(dx,dy)
    }
  }
  private hold(on:boolean){
    this._held=on
    this.budget=0
    ui.classList.toggle('still',on)
    this.run.innerHTML=icon(on?'play':'pause')
    this.run.title=on?'Reprendre la lecture':'Suspendre la lecture'
    this.run.setAttribute('aria-label',this.run.title)
  }
  private go(frame:number){
    if(!this.held)this.hold(true)
    this.target=clamp(frame,0,this.deck.length)
  }
  private jump(dir:-1|1){
    const deck=this.deck
    if(dir>0&&deck.prepared<deck.length)deck.prepare(deck.length)
    let stop=dir===1?deck.length:0
    const current=this.target<0?deck.frame:this.target
    for(const m of deck.marks){
      if(dir===1&&m.frame>current){stop=m.frame;break}
      if(dir===-1&&m.frame<current)stop=m.frame
    }
    this.go(stop)
  }
  private setRate(k:number){
    this._rate=k
    const node=ui.querySelector<HTMLButtonElement>('.theatre .rate')!
    node.textContent='× '+k.toLocaleString('fr-FR')
    node.setAttribute('aria-label','Vitesse de lecture '+node.textContent)
  }
  private orbit(on:boolean){
    this.d.inspect=on
    if(!on)this.effects(true)
    this.pinch=undefined
    this.press.clear()
    ui.classList.toggle('manual-shot',on)
    this.cam.setAttribute('aria-pressed',String(on))
    this.cam.title=on?'Caméra du combat':'Caméra libre'
    this.cam.setAttribute('aria-label',this.cam.title)
    this.d.angle=this.d.lift=this.d.freeX=0
    this.d.zoom=1
    this.pristine=false
    if(this.target<0)this.target=this.deck.frame
  }
  private effects(visible:boolean){
    this.d.cleanPlate=!visible
    this.take.setAttribute('aria-pressed',String(visible))
    this.take.setAttribute('aria-label',visible?'Masquer les effets':'Afficher les effets')
    this.take.title=this.take.getAttribute('aria-label')!
  }
  private pan(x:number,y:number){
    if(!this.d.inspect)return
    this.d.angle=clamp(this.d.angle-x*1.27,-.82,.82)
    this.d.lift=clamp(this.d.lift+y*2.64,-.91,1.56)
  }
  zoom(amount:number){
    if(!this.d.inspect)return
    this.d.zoom=clamp(this.d.zoom+amount,.34,1.4)
  }
  command(key:string,toast?:(text:string)=>void){
    const deck=this.deck,now=this.target<0?deck.frame:this.target
    switch(key){
      case 'run':
        if(this.held&&now===deck.length)this.go(0)
        this.hold(!this.held)
        break
      case 'rewind':this.go(0);this.hold(false);break
      case 'before':this.go(now-1);break
      case 'after':this.go(now+1);break
      case 'left':this.jump(-1);break
      case 'right':this.jump(1);break
      case 'speed':this.setRate(this.rate===2?.25:this.rate*2);break
      case 'orbit':this.orbit(!this.d.inspect);break
      case 'reset':this.orbit(true);break
      case 'fx':this.effects(this.d.cleanPlate);break
      case 'out':this.zoom(.119);break
      case 'in':this.zoom(-.119);break
      case 'print':
        if(!toast)return
        this.hold(true)
        this.flush()
        printFrame(this.renderer,'M'+deck.combat.round+'-'+deck.frame,printing=>this.d.render(0,0,'draw',printing),toast,fx)
        break
    }
  }
  key(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey)return false
    const code=e.code
    if(code==='Space'){
      if(!e.repeat)this.command('run')
    }else if(code==='Home')this.go(0)
    else if(code==='End')this.go(this.deck.length)
    else if(code==='ArrowLeft'||code==='ArrowRight'){
      const d=code==='ArrowLeft'?-1:1
      if(e.shiftKey)this.jump(d)
      else this.go((this.target<0?this.deck.frame:this.target)+d)
    }else if(code==='KeyC'){if(!e.repeat)this.command('orbit')}
    else return false
    e.preventDefault()
    return true
  }
// Les marqueurs sont produits par la même simulation que le match.
  private display(){
    const {deck}=this,at=deck.frame
    if(deck.marks.length!==this.markCount){
      this.markCount=deck.marks.length
      $('cues').innerHTML=deck.marks.map(m=>`<i class="cue ${m.type}" style="left:${100*m.frame/deck.length}%"></i>`).join('')
    }
    if(at===this.lastFrame)return
    this.lastFrame=at
    this.where.textContent=clock(at)
    this.frameNo.textContent='IMAGE '+String(at).padStart(4,'0')
    this.rail.setAttribute('aria-valuenow',String(at))
    this.rail.setAttribute('aria-valuetext',clock(at)+' · Image '+at)
    const frac=at/Math.max(1,deck.length)
    this.track.style.transform='scaleX('+frac+')'
    this.shuttle.style.left=frac*100+'%'
    let m:ReplayMark|undefined
    for(const cue of deck.marks){
      if(cue.frame>at)break
      if(cue.end+31>=at)m=cue
    }
    if(this.marked!==m){
      this.marked=m
      this.stamp.className=m?m.type:''
      this.stamp.textContent=m?describe(m):''
    }
  }
  private flush(){
    const {deck,d}=this,n=this.target
    if(n===-1)return
    this.target=-1
    if(n===deck.frame&&this.pristine)return
    this.hud.reset()
    if(this.pristine&&n===deck.frame+1){
      for(const event of deck.step())d.event(event)
      d.advance(deck.time,deck.elapsed,deck.animated,true)
    }else{
      // À l'aller comme au retour, reconstruire le sol et les effets encore
      // visibles, sans réémettre le son ou accorder des récompenses.
      // Même remontée à toutes les qualités. Le ressort de la caméra et
      // les poussières du dernier appui ont plus de mémoire que le geste.
      const poses=Math.max(deck.poseHistory(n,d.effects.floorHistory),94)
      deck.seek(n,Math.max(120,poses),(p,first)=>{
        const remaining=n-p.frame
        if(first){
          let used=0
          for(const cue of deck.marks){
            if(cue.frame>=p.frame)break
            if(cue.type==='super'&&cue.portrait)used|=1<<cue.player
          }
          d.rewind(p.time,p.elapsed,used)
        }
        for(const e of p.events)d.event(e)
        const pose=remaining<=poses
        d.advance(p.time,p.elapsed,p.animated,pose,first)
      })
    }
    this.pristine=true
    this.hud.update(deck.combat,5)
    this.display()
  }
  tick(dt:number){
    const deck=this.deck
    if(deck.prepared<deck.length)deck.prepare(156)
    const seek=this.target>=0
    this.flush()
    if(!this.held&&!seek){
      this.budget=Math.min(12,this.budget+dt*this.rate*HZ)
      while(this.budget>=1&&deck.frame<deck.length){
        this.budget--
        this.notify(deck.step())
        this.d.advance(deck.time,deck.elapsed,deck.animated,true)
      }
    }
    this.display()
    this.d.render(0,0,'draw')
    this.hud.update(deck.combat,this.held?0:dt*this.rate)
    return !this.held&&deck.frame>=deck.length
  }
}
