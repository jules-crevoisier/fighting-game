import {AudioEngine} from './audio'
import {Career,type Replay} from './career'
import {accent,isSkin,price} from './dyes'
import {Interlude} from './interlude'
import {Lookbook} from './lookbook'
import {icon} from './marks'
import {lobby} from './home'
import {collectWardrobe,model} from './wardrobe'
import {GpuRelease} from './gpu-release'
import {print,wakeInk} from './poster'
import {clamp} from './mesh'
import {cast,stages} from './data'
import {preferences as pref,savePreferences} from './preferences'
import {viewport as v,$,ui,game,overlay,local,makeRenderer,resize,toggleFullscreen,mobileFullscreen,updateControls} from './viewport'
import {Location,betweenFrames} from './direction'
import {Photo} from './photo'
import {MenuNavigator} from './navigator'
import {mountKeys} from './key-editor'
import {Session,type Final,sideColors} from './session'
import {type Page,type Modal,type Setup,type Mode,chapterStages,dummies,ladder,hasLan,localWifi} from './routes'
import {NativeRoom} from './wifi'
import {lanRoom,gameModes,gallery,roster,chapter,result,stageSelect} from './screens'
import {profile,missions} from './records'
import {mountTransfer} from './career-transfer'
import {dialog} from './dialogs'
import {analysis} from './analysis'
import {mountPadEditor} from './pad-editor'
import {LanClient} from './lan'
import {lessons} from './lessons'
import {trials} from './trials'
import type {Action,Dummy} from './combat'
import {governor} from './governor'

const makeSetup=(id:number,mode:Mode='duel'):Setup=>({
  mode,dualTouch:mode==='local'&&v.touch,hero:id,rival:(id+1)%4,side:0,stage:pref.stage,rounds:pref.rounds===1?1:2,
  difficulty:pref.difficulty as 0|1|2,skin:0,dummy:'idle',lesson:-1,progress:0,route:ladder(id)
})
type Cursor={id:number,x:number,y:number,t:number,velocity:number,target:string,travel:number,since:number}
type Travel={page:Page,tab:number}
export class App {
  renderer=makeRenderer()
  audio=new AudioEngine()
  career=new Career()
  book=new Lookbook(this.renderer)
  hero=pref.last
  private last=0
  private notice=0
  private drag?:Cursor
  private page:Page='home'
  private trail:Travel[]=[]
  private dialogs:Modal[]=[]
  private tab=0
  private guide=0
  private archive?:number
  private dye=0
  private g:Setup=makeSetup(this.hero)
  private tour?:Location
  private scout?:Location
  private interlude?:Interlude
  private photo?:Photo
  private menus=new MenuNavigator(game,()=>this.back(),()=>this.audio.sfx('hover'))
  private session?:Session
  private final?:Final
  private focus=0
  private closeKeys?:()=>void
  private closePad?:()=>void
  private recap?:{outcome:Final,settings:Setup}
  private peer?:LanClient
  private radio?:NativeRoom
  private clip?:Replay
  private inactive=false
  private booted=false
  private generation=0
  private get panel(){return this.dialogs[this.dialogs.length-1]??''}
  private get skin(){return this.career.profile.heroes[this.hero].skin}
  private get online(){return !!this.peer&&this.g.mode==='lan'&&!this.clip}
  constructor(){
    this.layout()
    this.sound()
    this.audio.music('menu')
    window.addEventListener('resize',()=>this.layout())
    governor.onChange(()=>this.layout())
    document.addEventListener('visibilitychange',()=>this.background(document.hidden))
    window.addEventListener('androidpause',()=>this.background(true))
    window.addEventListener('androidresume',()=>this.background(false))
    window.addEventListener('androidback',()=>this.back())
    game.addEventListener('click',e=>{
      const key=(e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')?.dataset.cmd
      if(!key)return
      this.audio.unlock()
      this.command(key)
    })
    game.addEventListener('pointerover',e=>{
      if(e.pointerType==='mouse'&&(e.target as HTMLElement).matches('button:not(:disabled)'))this.audio.sfx('hover')
    })
    game.addEventListener('input',e=>{
      const node=e.target as HTMLInputElement
      if(node.id==='strip'){this.photo?.seek(Number(node.value));return}
      const k=node.dataset.option as keyof typeof pref
      if(!k||typeof pref[k]!=='number')return
      Object.assign(pref,{[k]:Number(node.value)})
      node.parentNode!.querySelector('output')!.textContent=node.value+' %'
      if(k==='sfx'||k==='music'){pref.mute=false;this.sound()}
      savePreferences();updateControls()
    })
    game.addEventListener('change',e=>{
      const el=e.target as HTMLInputElement
      if(el.dataset.option==='sfx')this.audio.sfx('equip')
    })
    game.addEventListener('pointerdown',this.pointerDown)
    window.addEventListener('pointermove',this.pointerMove)
    window.addEventListener('pointerup',this.pointerEnd)
    window.addEventListener('pointercancel',this.pointerEnd)
    window.addEventListener('keydown',this.keyDown)
    window.addEventListener('contextmenu',e=>e.preventDefault())
    window.addEventListener('dragstart',e=>e.preventDefault())
    window.addEventListener('wheel',e=>{
      if(this.photo){this.photo.wheel(e);return}
      const d=this.session?.director
      if(d?.inspect&&!this.panel)this.session?.theatre?.zoom(e.deltaY*.00071)
      else if(d?.free)d.zoom=clamp(d.zoom+e.deltaY*.001,.51,1.52)
      else if(this.page==='gallery'&&!this.panel)this.book.zoom=clamp(this.book.zoom-e.deltaY*.001)
    })
    this.renderer.domElement.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.background(true);this.toast('Récupération du rendu 3D…')
      const batch=new GpuRelease()
      this.book.collectGPU(batch)
      this.photo?.collectGPU(batch)
      this.tour?.collectGPU(batch)
      this.scout?.collectGPU(batch)
      this.interlude?.collectGPU(batch)
      this.session?.director.collectGPU(batch)
      collectWardrobe(batch)
      batch.release()
    })
    this.renderer.domElement.addEventListener('webglcontextrestored',()=>{
      this.background(false);this.layout()
    })
  }
  async start(fonts:Promise<unknown>){
    await Promise.all([fonts,model(this.hero).ready])
    document.getElementById('boot')?.remove()
    this.booted=true
    this.home()
    this.tick(performance.now())
    if(!this.career.saved)this.toast('Stockage local indisponible')
  }
  private sound(){this.audio.volume(pref.mute?0:pref.music/100,pref.mute?0:pref.sfx/100)}
  private background(hidden:boolean){
    this.inactive=hidden
    this.photo?.clear()
    this.audio.pause(hidden)
    this.last=0;this.drag=undefined
    if(hidden&&this.page==='match'&&!this.panel&&!this.online&&!this.session?.director.free)this.pause()
  }
  private layout(){
    resize(this.renderer,governor.cap)
    if(!this.booted)return
    if(this.session){
      this.session.controls.rotated=v.rotated
      if(this.session.paused)this.session.director.render(0,0,'draw')
    }else if(this.photo)this.photo.resize()
    else if(!this.tour)this.present()
  }
  private feature(id:number,skin:number,pose=false){
    const y=[1.842,1.821,1.876,1.904][id]
    const height=Math.max([1.62,1.63,1.645,1.76][id],2.42/v.ratio)
    this.book.open(id,skin,pose?
      {x:.684,y:1.662,height:Math.max(1.885,2.54/v.ratio),angle:-.55,tilt:-.14,style:'display'}:
      {x:.673,y,height,angle:[-.255,-.27,-.32,-.33][id],tilt:-.12,attitude:1,turn:-.058,style:'cover'})
    print('lobby',id,skin)
  }
  private location(stage:number){
    const place=this.scout
    this.scout=undefined
    if(place?.index===stage)return place
    place?.dispose()
    return new Location(this.renderer,stage)
  }
  private present(){
    const {g,page,book,hero,skin}=this
    if(page==='home'||page==='play')this.feature(hero,skin,page==='play')
    if(page==='gallery'){
      const tech=this.tab===1
      book.open(hero,this.dye,{x:tech?.399:.425-clamp((1.3-v.ratio)*.093)*.95,y:1.215,height:Math.max(tech?3.02:2.901,(hero===3?3.617:3.298)/v.ratio),angle:tech?-.21:-.16,attitude:tech?.24:.57})
      print('codex',hero,this.dye)
    }
    if(page==='lan')this.feature(hero,this.career.profile.heroes[hero].skin,true)
    if(page==='arcade'){
      const id=g.rival,s=this.career.profile.heroes[id].skin
      book.open(id,s,{x:.695,y:1.591,height:Math.max(2.15,2.44/v.ratio),angle:-.48,tilt:-.065,style:'display'})
      if(!this.interlude){
        const place=this.location(g.stage)
        place.prepare([g.hero,g.rival],sideColors(g,this.career))
        this.interlude=new Interlude(place,accent(id,s),false)
      }
    }
    if(page==='roster'){
      const id=g.side?g.rival:g.hero,s=sideColors(g,this.career)[g.side]
      book.open(id,s,{x:.256,y:1.317,height:3.027,angle:-.086,style:'display'})
      print('draft',id,s)
    }
    if(page==='result'&&this.final){
      const f=this.final,ending=this.panel==='ending'
      const i=f.winner.winner===-1?0:f.winner.winner
      const id=f.winner.fighters[i].id,s=f.skins[i]
      // Laisser passer le poing levé de Kiba sous le bandeau. Sur un
      // écran carré le recul du cadre donne déjà toute la marge voulue.
      const salutation=id===0?.158*Math.min(1,Math.max(0,(v.ratio-1.09)/.31)):0
      book.open(id,s,ending?
        {x:.7,y:1.562,height:Math.max(2.12,2.41/v.ratio),angle:-.36,tilt:-.088,attitude:.91}:
        {x:.244,y:id===3?1.547:1.492+salutation,height:Math.max(id===3?2.708:2.48,2.913/v.ratio),angle:.32,tilt:-.045,style:'win'})
      if(!this.interlude){
        const place=new Location(this.renderer,ending?3:g.stage)
        if(ending||g.mode==='arcade'&&i===0)place.stage.relay(accent(id,s),true)
        this.interlude=new Interlude(place,accent(id,s),!ending)
      }
    }
    if(page==='profile'&&this.tab===2){
      const who=this.archive??hero,tone=this.career.profile.heroes[who].skin
      const height=Math.max(2.27,4/v.ratio)
      book.open(who,tone,{x:.824,y:2.536-height*.341,height,angle:-.44,tilt:-.1,attitude:.89})
      print('archive',who,tone)
    }else if(page==='profile'||page==='missions'){print('page',hero);this.renderer.clear()}
  }
  private paint(){
    const {page,hero,g,career:c,tab}=this
    let body=''
    ui.className=page
    switch(page){
      case 'photo':
        this.photo??=new Photo(this.renderer,hero,this.dye,message=>this.toast(message))
        this.photo.paint();return
      case 'home':body=lobby(c,hero);break
      case 'play':body=gameModes(hero);break
      case 'gallery':body=gallery(c,hero,this.dye,tab);break
      case 'roster':body=roster(g,c);break
      case 'arcade':body=chapter(g,c);break
      case 'stages':
        if(!this.tour||this.tour.index!==g.stage){
          const previous=this.tour
          this.tour=this.location(g.stage)
          if(g.mode!=='lan')this.tour.prepare([g.hero,g.rival],sideColors(g,c),g.mode!=='dojo',previous)
          previous?.dispose()
          this.audio.sfx('arena',0,g.stage)
        }
        body='<div class="arena-drag" data-orbit="stage"></div>'+stageSelect(g);break
      case 'missions':body=missions(c,tab);break
      case 'profile':body=profile(c,hero,tab,this.archive);break
      case 'lan':body=lanRoom(g,this.peer,this.radio);break
      case 'result':if(this.final)body=result(this.final,g,!!this.clip,this.online);break
      default:return
    }
    ui.innerHTML=body
    this.present()
    this.refreshTools()
  }
  private refreshTools(){
    if(this.page!=='gallery')return
    const {zoom,clay,auto}=this.book
    for(const [key,value] of Object.entries({zoom:zoom>.45,clay,auto})){
      const node=ui.querySelector('[data-cmd='+key+']')
      node?.classList.toggle('active',value);node?.setAttribute('aria-pressed',String(value))
    }
  }
  private panelContent(){
    this.closeKeys?.();this.closeKeys=undefined
    this.closePad?.();this.closePad=undefined
    const id=this.session?.combat.fighters[this.session.side].id??(this.page==='roster'&&this.g.side?this.g.rival:this.hero)
    overlay.innerHTML=this.panel==='analysis'&&this.final?analysis(this.final,this.g,this.focus,this.online):dialog(this.panel,this.career,this.g,id,this.guide,!!this.clip,this.peer?.message,this.dye)
    if(this.panel==='training')this.session?.trainingPanel()
    if(this.panel==='moves'&&this.guide===3)this.closeKeys=mountKeys($('bindings'),saved=>{
      this.guide=0
      this.panelContent()
      this.session?.controls.refreshKeys()
      this.audio.sfx('equip')
      this.toast(saved?'Clavier enregistré':'Clavier configuré pour cette session')
    })
    if(this.panel==='transfer')mountTransfer(overlay,this.career,()=>{
      this.dye=this.skin
      this.paint()
    })
    ui.inert=!!this.panel
    const ending=this.panel==='ending'
    if(ending!==ui.classList.contains('after-story')){
      ui.classList.toggle('after-story',ending)
      this.interlude?.dispose();this.interlude=undefined
      this.book.reset()
      this.present()
    }
    if(this.panel==='edit'){$<HTMLInputElement>('nickname').focus();$<HTMLInputElement>('nickname').select()}
  }
  private clearNotice(){
    if(this.notice){clearTimeout(this.notice);this.notice=0;$('toast').classList.remove('show')}
  }
  private show(key:Modal){
    this.clearNotice()
    this.dialogs.push(key)
    if(key==='moves')this.guide=0
    this.panelContent()
  }
  private hide(){
    this.closeKeys?.();this.closeKeys=undefined
    this.closePad?.();this.closePad=undefined
    this.dialogs=[]
    ui.inert=false
    overlay.innerHTML=''
  }
  private setPage(page:Page,remember=true,tab=0){
    this.generation++
    this.clearNotice()
    this.hide()
    this.drag=undefined
    if(this.photo&&page!=='photo'){this.photo.dispose();this.photo=undefined}
    if(this.tour&&page!=='stages'){this.tour.dispose();this.tour=undefined}
    if(this.scout&&page!=='stages'&&page!=='arcade'){this.scout.dispose();this.scout=undefined}
    this.interlude?.dispose();this.interlude=undefined
    if(this.session){
      if(page==='result'&&this.final){
        const f=this.final,i=Math.max(f.winner.winner,0)
        // Le fond animé est conservé. Ses lumières conservent l'heure et
        // l'état du dernier impact, y compris au moment d'ouvrir un relais.
        const place=new Location(this.renderer,this.g.stage,this.session.director)
        this.interlude=new Interlude(place,accent(f.winner.fighters[i].id,f.skins[i]),true)
        if(!this.clip&&(this.g.mode==='duel'||this.g.mode==='local'))
          place.prepare(f.winner.fighters.map(j=>j.id),f.skins)
      }
      this.session.dispose();this.session=undefined
    }
    if(remember&&page!==this.page&&this.page!=='match')this.trail.push({page:this.page,tab:this.tab})
    this.career.refresh()
    if(page==='gallery'&&this.page!=='photo')this.dye=this.skin
    this.page=page;this.tab=tab
    this.book.reset()
    if(page!=='result')this.audio.music('menu')
    this.paint()
    // Profiter d'une pause sur la sélection pour décoder uniquement le rival
    // proposé. Un retour immédiat annule ce travail avant toute allocation.
    if(page==='roster'){
      const pass=this.generation
      betweenFrames(()=>{
        if(pass!==this.generation||this.inactive)return
        const {hero,difficulty,rounds,stage,mode}=this.g
        const id=mode==='arcade'?chapterStages[this.career.checkpoint(hero,difficulty,rounds)]:stage
        this.scout=new Location(this.renderer,id)
        this.scout.preload(mode!=='dojo')
      })
    }
    if(page==='roster'&&this.g.mode!=='lan'&&this.g.mode!=='arcade'){
      const step=this.generation
      const prepare=()=>{
        if(step===this.generation&&!this.inactive)void model(this.g.rival).ready.catch(()=>{})
      }
      if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:350})
      else window.setTimeout(prepare,80)
    }
  }
  private home(){
    this.recap=undefined
    this.closeLan()
    this.clip=undefined
    this.final=undefined
    this.trail=[]
    this.setPage('home',false)
  }
  private choose(id:number){
    const {g,page}=this
    id=(id+4)%4
    if(page==='roster'&&g.side)g.rival=id
    else{
      if(id!==g.hero&&g.trial){g.trial=undefined;g.dummy='idle'}
      this.hero=pref.last=g.hero=id
      g.route=ladder(id)
      this.dye=this.skin
      savePreferences()
    }
    this.audio.sfx('select',0,id)
    if(page==='home'){
      this.present()
      const tmp=document.createElement('template')
      tmp.innerHTML=lobby(this.career,id)
      for(const selector of ['.hero-switch','.profile','.skybits']){
        const next=tmp.content.querySelector(selector)!
        ui.querySelector(selector)?.replaceWith(next)
      }
    }else this.paint()
  }
  private selectMode(mode:Mode){
    if(mode==='lan'&&!hasLan()){this.show('wifi');return}
    this.g=makeSetup(this.hero,mode)
    this.clip=undefined;this.final=undefined
    this.setPage('roster')
  }
  private advance(){
    const {g}=this
    g.rival=g.route[g.progress]
    g.stage=chapterStages[g.progress]
    g.side=0
    this.setPage('arcade',false)
  }
  private pointerDown=(e:PointerEvent)=>{
    this.audio.unlock()
    const target=(e.target as HTMLElement).dataset.orbit
    if(target==='studio'){this.photo?.start(e);return}
    if(!target||this.drag)return
    const p=local(e.clientX,e.clientY)
    this.drag={id:e.pointerId,x:p.x,y:p.y,t:e.timeStamp,target,velocity:0,travel:0,since:e.timeStamp}
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  private pointerMove=(e:PointerEvent)=>{
    if(this.photo){this.photo.move(e);return}
    const d=this.drag
    if(!d||d.id!==e.pointerId)return
    const p=local(e.clientX,e.clientY),dx=(p.x-d.x)/v.h*5.2
    d.travel+=Math.hypot(p.x-d.x,p.y-d.y)
    d.velocity=dx*1000/Math.max(14,e.timeStamp-d.t)
    if(d.target==='actor')this.book.drag(dx)
    if(d.target==='stage')this.tour?.pan(-dx*.25)
    if(d.target==='camera'&&this.session){
      const view=this.session.director
      view.angle=clamp(view.angle-dx*.29,-.61,.61)
      view.lift=clamp(view.lift+(p.y-d.y)/v.h*3,-.56,1.26)
    }
    d.x=p.x;d.y=p.y;d.t=e.timeStamp
  }
  private pointerEnd=(e:PointerEvent)=>{
    if(this.photo){this.photo.end(e);return}
    const d=this.drag
    if(!d||d.id!==e.pointerId)return
    if(d.target==='actor'){
      const tap=e.type==='pointerup'&&e.button===0&&d.travel<Math.max(9,v.h*.021)&&e.timeStamp-d.since<526
      this.book.drag(tap||e.timeStamp-d.t>66?0:d.velocity,true)
      if(tap)this.greet()
    }
    this.drag=undefined
  }
  private greet(){
    if(this.panel||this.page!=='home'||!this.book.greet())return
    this.audio.sfx('salute',.185,this.hero,1)
    wakeInk(this.hero,this.skin)
  }
  private keyDown=(e:KeyboardEvent)=>{
    if(e.defaultPrevented||!this.booted)return
    if(this.session?.theatre&&!this.panel&&this.session.theatre.key(e))return
    if(!e.repeat)this.audio.unlock()
    if(this.menus.press(e,this.page,this.panel,v.rotated)||e.repeat)return
    if(e.key==='Escape'){e.preventDefault();this.back();return}
    if(this.photo&&!(e.target instanceof HTMLInputElement)&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
      if(!(e.target instanceof HTMLButtonElement&&e.code==='Space'))this.photo.key(e)
      return
    }
    if(e.target instanceof HTMLInputElement){
      if(e.key==='Enter')this.command(e.target.id==='code'?'join':'saveName')
      return
    }
    if(this.panel||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
    if(this.page==='match'){
      if(this.g.mode==='dojo'&&this.g.lesson>=0&&!this.session?.director.free){
        if(e.code==='KeyR'){e.preventDefault();this.command('reset')}
        if(e.key==='Enter'){
          const next=ui.querySelector<HTMLButtonElement>('#lesson .lesson-done + .action')
          if(next){e.preventDefault();next.click()}
        }
      }
      return
    }
    if(e.code==='KeyV'&&this.page==='home'){this.greet();return}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const step=e.key==='ArrowLeft'?-1:1
      if(this.page==='stages')this.command('stage:'+((this.g.stage+step+stages.length)%stages.length))
      else if(['home','gallery','roster'].includes(this.page))this.command(step<0?'prev':'next')
    }
    if(e.key==='Enter'&&document.activeElement?.tagName!=='BUTTON'){
      const key:Partial<Record<Page,string>>={home:'play',gallery:'play',play:'arcade',roster:'accept',stages:'go',arcade:'go'}
      if(key[this.page])this.command(key[this.page]!)
    }
  }
  private toast(message:string){
    const toast=$('toast');toast.textContent=message
    toast.classList.add('show')
    clearTimeout(this.notice)
    this.notice=window.setTimeout(()=>this.clearNotice(),2450)
  }
  private pause(){
    if(this.panel||this.session?.director.free){this.back();return}
    this.session?.pause(true);this.show('pause');this.audio.sfx('pause')
  }
  private resume(){
    this.hide()
    this.session?.pause(false)
    this.audio.sfx('resume')
  }
  private back(){
    this.audio.sfx('back')
    if(this.closePad){this.panelContent();return}
    if(this.panel){
      if(this.panel==='pause'){this.resume();return}
      if(this.panel==='disconnect'){this.home();return}
      this.dialogs.pop()
      if(!this.panel&&this.session?.paused)this.resume()
      else this.panelContent()
      return
    }
    if(this.photo?.back())return
    if(this.page==='match'){
      if(this.session?.director.free){this.session.camera(false);this.pause();return}
      this.pause();return
    }
    if(this.page==='result'){if(this.recap)this.report();else if(this.clip)this.history();else this.home();return}
    if(this.page==='arcade'){
      if(this.g.fromArchive)this.setPage('profile',false,2)
      else if(this.g.progress===0||!this.final)this.setPage('roster',false)
      else this.home()
      return
    }
    if(this.page==='lan')this.closeLan()
    const prev=this.trail.pop()
    if(prev)this.setPage(prev.page,false,prev.tab)
    else if(this.page!=='home')this.home()
    else this.book.reset()
  }
  private report(){
    const pair=this.recap
    if(!pair)return
    this.g=pair.settings
    this.final=pair.outcome
    this.recap=undefined
    this.clip=undefined
    this.setPage('result',false)
    this.audio.music('result',this.g.stage)
  }
  private jumpFromReport(replay:boolean){
    const f=this.final
    if(!f||this.online||this.clip||this.page!=='result')return
    const a=f.tips?.[this.focus]
    const film=f.film
    if(replay?!film:!a)return
    const g=makeSetup(replay?film!.options.p1:a!.hero,replay?film!.mode:'dojo')
    g.afterMatch=true
    g.stage=this.g.stage
    if(!replay&&a){
      g.rival=a.rival
      g.sessionDyes=[f.skins[this.focus],f.skins[1-this.focus]]
      g.lesson=a.lesson
      if(a.trial)g.trial={...a.trial}
      g.dummy=g.trial?trials(g.hero)[g.trial.index].tiers[g.trial.tier].dummy:lessons[g.lesson]?.dummy??'idle'
    }
    void this.begin({g,clip:replay?film:undefined,source:f})
  }
  private history(){
    this.clip=undefined;this.final=undefined
    this.trail=[{page:'home',tab:0}];this.setPage('profile',false,1)
  }
  private closeLan(){
    const peer=this.peer
    this.peer=undefined
    peer?.leave()
    this.radio?.leave()
    this.radio=undefined
  }
  private connect(asHost:boolean){
    const code=$<HTMLInputElement>('code')?.value||''
    this.closeLan()
    if(!localWifi()){
      this.client(asHost,code)
      return
    }
    const radio:NativeRoom=new NativeRoom(asHost,()=>{
      if(this.radio===radio&&this.page==='lan')this.paint()
    },()=>{
      if(this.radio===radio&&this.page==='lan')this.client(asHost,radio.code,radio)
      else radio.leave()
    })
    this.radio=radio
    radio.start(code)
  }
  private client(asHost:boolean,code:string,transport?:NativeRoom){
    const peer:LanClient=new LanClient({
      id:this.g.hero,skin:this.skin,stage:this.g.stage,
      onStart:async(combat,match)=>{
        if(this.peer!==peer)return
        this.g.stage=match.stage
        this.g.hero=match.p1.id;this.g.rival=match.p2.id
        return this.begin()
      },
      onEvents:events=>{if(this.peer===peer)this.session?.events(events)},
      onChange:()=>{
        if(this.peer!==peer)return
        if(this.page==='lan')this.paint()
        if((this.page==='match'||this.page==='result')&&['error','closed'].includes(peer.status)){
          this.session?.pause(true)
          this.hide();this.show('disconnect')
        }
      }
    },transport)
    this.peer=peer
    if(asHost)peer.host()
    else peer.join(code)
  }
  private async begin(next?:{g:Setup,clip?:Replay,source?:Final}){
    const run=++this.generation
    mobileFullscreen()
    // Les portraits sont livrés avec le jeu. Seuls les deux combattants
    // du match doivent avoir terminé le décodage de leurs atlas 3D.
    const g=next?.g??this.g,lan=this.peer?.match,replay=(next?next.clip:this.clip)?.options
    const a=lan?.p1.id??replay?.p1??g.hero,b=lan?.p2.id??replay?.p2??g.rival
    try {await Promise.all([model(a).ready,model(b).ready])}
    catch {
      if(run===this.generation)this.toast('Chargement du combattant impossible')
      return
    }
    if(run!==this.generation||(this.peer&&this.peer.status!=='playing'))return
    if(next){
      if(next.source){
        if(this.panel!=='analysis'||next.source!==this.final)return
        this.recap={outcome:next.source,settings:this.g}
      }
      this.clip=next.clip
      this.g=next.g
    }
    this.drag=undefined;this.hide()
    const repeat=this.page==='result'&&(g.mode==='local'||g.mode==='duel'||g.mode==='dojo')
    const preview=this.tour??(this.page==='arcade'||repeat?this.interlude?.place:undefined)
    if(repeat)preview?.stage.rewind(0,1)
    const previous=this.interlude
    this.interlude=undefined
    this.tour=undefined
    this.session?.dispose()
    this.book.dispose()
    this.clearNotice()
    this.page='match'
    this.final=undefined
    this.session=new Session(this.renderer,this.g,this.career,this.audio,this.finish,()=>this.pause(),this.clip,this.peer,preview)
    governor.begin()
    previous?.dispose()
    this.last=0
  }
  private finish=(f:Final)=>{
    this.final=f
    this.focus=0
    this.setPage('result',false)
    const won=f.winner.winner===f.side
    this.audio.sfx(won?'victory':'defeat')
    this.audio.music('result',this.g.stage)
    if(f.reward?.levelUp)this.audio.sfx('levelup')
    if(!this.career.saved)this.toast('Sauvegarde indisponible, progression en mémoire')
    else if(this.career.limited)this.toast('Espace limité, replay non garanti')
  }
  private command(key:string){
    const [cmd,arg]=key.split(':')
    const n=Number(arg),{g,book,career:c,page}=this
    const d=this.session?.director
    if(cmd==='back'){this.back();return}
    if(!['next','prev','pick','resume','pause','move','audio'].includes(cmd))this.audio.sfx('click')
    switch(cmd){
      case 'audio':
        pref.mute=!pref.mute;savePreferences();this.sound()
        document.querySelectorAll<HTMLButtonElement>('[data-cmd="audio"]').forEach(el=>{
          el.innerHTML=icon(pref.mute?'muted':'sound')
          el.setAttribute('aria-label',pref.mute?'Activer le son':'Couper le son')
        });if(!pref.mute)this.audio.sfx('equip');break
      case 'fullscreen':toggleFullscreen();break
      case 'home':this.home();break
      case 'ph':this.photo?.command(arg,key.split(':')[2]);break
      case 'play':case 'missions':case 'gallery':case 'profile':case 'photo':this.setPage(cmd);break
      case 'openHero':this.hero=n;this.setPage('gallery');break
      case 'closet':this.setPage('gallery',true,2);break
      case 'next':case 'prev':this.choose((page==='roster'&&g.side?g.rival:this.hero)+(cmd==='prev'?-1:1));break
      case 'pick':this.choose(n);break
      case 'auto':book.auto=!book.auto;this.refreshTools();break
      case 'clay':book.clay=!book.clay;this.refreshTools();break
      case 'zoom':book.zoom=book.zoom>.45?0:1;this.refreshTools();break
      case 'resetView':book.reset();this.refreshTools();break
      case 'archive':
        this.archive=n;this.paint()
        this.audio.sfx('select',0,n)
        break
      case 'ascent':{
        const [,,level,count]=key.split(':')
        const setup=makeSetup(n,'arcade')
        this.hero=pref.last=n;this.dye=this.skin
        setup.difficulty=Number(level) as 0|1|2
        setup.rounds=Number(count) as 1|2
        setup.progress=c.checkpoint(n,setup.difficulty,setup.rounds)
        this.clip=undefined;this.final=undefined
        setup.fromArchive=true
        this.g=setup
        savePreferences()
        this.advance()
        break
      }
      case 'book':case 'goals':case 'career':
        this.tab=n;book.reset();if(cmd!=='book')this.dye=this.skin;this.paint();break
      case 'move':
        book.play(arg as Action);this.refreshTools()
        this.audio.sfx(arg==='kick'?'heavy':arg==='win'?'victory':arg,0,this.hero);break
      case 'dye':if(isSkin(n)){this.dye=n;book.clay=false;this.paint()}break
      case 'unlock':
        if(c.profile.coins<price(this.dye)){this.toast('Il te manque '+(price(this.dye)-c.profile.coins)+' crédits');this.audio.sfx('deny')}
        else this.show('confirm');break
      case 'purchase':case 'equip':
        if(cmd==='purchase'&&!c.unlock(this.hero,this.dye)){this.hide();this.toast('Crédits insuffisants');return}
        if(c.equip(this.hero,this.dye)){
          this.hide();this.audio.sfx(cmd==='purchase'?'unlock':'equip',0,this.hero);this.paint();this.toast('Tenue équipée')
        }
        break
      case 'claim':{
        const list=ui.querySelector('.list-scroll')!
        const y=list.scrollTop
        if(c.claim(arg)){
          this.audio.sfx('reward');this.toast('Récompense obtenue')
          this.paint();ui.querySelector('.list-scroll')!.scrollTop=y
        }
        break
      }
      case 'transfer':if(page==='profile'&&!this.panel)this.show(cmd);break
      case 'edit':case 'settings':case 'moves':case 'wifi':case 'about':case 'cancel':this.show(cmd);break
      case 'toDojo':this.selectMode('dojo');this.show('masks');break
      case 'lessons':case 'masks':
        if(this.session&&!this.panel)this.session.pause(true)
        if(this.panel==='lessons'||this.panel==='masks'){
          this.dialogs[this.dialogs.length-1]=cmd
          this.panelContent()
        }else this.show(cmd)
        break
      case 'tier':
        if(!g.trial)break
        if(g.trial.tier<2)this.command('test:'+g.trial.index+':'+(g.trial.tier+1))
        else if(g.trial.index<3)this.command('test:'+(g.trial.index+1)+':0')
        else this.command('masks')
        break
      case 'test':{
        const tier=Number(key.split(':')[2])
        const goal=trials(g.hero)[n]?.tiers[tier]
        if(!goal||g.mode!=='dojo')break
        g.trial={index:n,tier}
        g.lesson=-1;g.dummy=goal.dummy
        if(this.session){this.session.reset();this.resume()}
        else{this.hide();this.paint()}
        break
      }
      case 'demo':case 'again':this.session?.reset(cmd==='demo');if(this.panel)this.resume();break
      case 'tape':{
        const next=this.session?.tape(arg,message=>this.toast(message))
        if(next==='resume')this.resume()
        else if(next==='refresh')this.panelContent()
        break
      }
      case 'training':
        if(!this.panel)this.pause()
        this.show('training');break
      case 'saveName':if(c.rename($<HTMLInputElement>('nickname').value)){this.hide();this.paint()}else this.toast('Pseudo invalide');break
      case 'guide':this.guide=n;this.panelContent();break
      case 'quality':pref.quality=n;this.layout();savePreferences();this.panelContent();break
      case 'toggle':{
        const k=arg as keyof typeof pref
        if(typeof pref[k]!=='boolean')return
        Object.assign(pref,{[k]:!pref[k]})
        if(k==='mute'&&page==='home')this.paint()
        this.sound();savePreferences();updateControls();this.panelContent()
        break
      }
      case 'duel':case 'arcade':case 'local':case 'dojo':case 'lan':this.selectMode(cmd);break
      case 'level':pref.difficulty=g.difficulty=n as 0|1|2;savePreferences();this.paint();break
      case 'pads':g.dualTouch=n===1;this.paint();break
      case 'rounds':pref.rounds=g.rounds=n?2:1;savePreferences();this.paint();break
      case 'side':g.side=n as 0|1;this.paint();break
      case 'random':g.rival=(g.hero+1+Math.floor(Math.random()*3))%4;g.side=1;this.paint();break
      case 'dummy':case 'setDummy':{
        const list=Object.keys(dummies) as Dummy[]
        g.lesson=-1;g.trial=undefined
        g.dummy=cmd==='dummy'?list[(list.indexOf(g.dummy)+1)%list.length]:arg as Dummy
        if(this.session){this.session.reset();this.panelContent()}else this.paint()
        break
      }
      case 'lesson':g.trial=undefined;g.lesson=n;g.dummy=lessons[n]?.dummy??'idle'
        if(this.session){this.session.reset();this.resume()}
        else{this.hide();this.paint()}break
      case 'startOver':case 'accept':
        g.side=0
        if(g.mode==='arcade'){g.progress=cmd==='startOver'?0:c.checkpoint(g.hero,g.difficulty,g.rounds);this.advance()}
        else this.setPage('stages');break
      case 'randomArena':case 'stage':
        pref.stage=g.stage=cmd==='stage'?n:(g.stage+1+Math.floor(Math.random()*(stages.length-1)))%stages.length
        savePreferences();this.paint();break
      case 'go':if(g.mode==='lan')this.setPage('lan');else void this.begin();break
      case 'host':case 'join':this.connect(cmd==='host');break
      case 'pair':this.radio?.accept();break
      case 'hangup':this.closeLan();this.paint();break
      case 'leave':this.closeLan();this.home();break
      case 'ready':if(this.peer)this.peer.setReady(!this.peer.ready[this.peer.side]);break
      case 'revanche':this.setPage('lan',false);this.peer?.setReady();break
      case 'pause':this.pause();break
      case 'resume':this.resume();break
      case 'camera':this.hide();this.session?.camera(true);break
      case 'standard':this.session?.camera(true);break
      case 'exitCamera':this.session?.camera(false);this.pause();break
      case 'minus':case 'plus':if(d)d.zoom=clamp(d.zoom+(cmd==='plus'?-.13:.13),.51,1.52);break
      case 'reset':this.session?.reset(false);this.resume();break
      case 'rewind':
        if(this.session?.theatre){
          if(this.panel)this.resume()
          this.session.theatre.command('rewind')
        }else void this.begin()
        break
      case 'retry':void this.begin();break
      case 'continue':if(g.progress===2)this.show('ending');else{g.progress++;this.advance()}break
      case 'reselect':this.trail=[{page:'home',tab:0}];this.selectMode(g.mode);this.trail.pop();break
      case 'cut':this.session?.theatre?.command(arg,message=>this.toast(message));break
      case 'speed':this.session?.changeSpeed();break
      case 'padEditor':
        if(this.panel!=='settings'||this.closePad)break
        this.closePad=mountPadEditor(overlay,result=>{
          this.closePad=undefined
          this.panelContent()
          if(result==='saved')this.audio.sfx('equip')
          if(result==='temporary')this.toast('Disposition conservée pour cette session')
        })
        break
      case 'analysis':this.focus=0;this.show('analysis');break
      case 'point':this.focus=n===1?1:0;this.panelContent();break
      case 'practice':this.jumpFromReport(false);break
      case 'film':this.jumpFromReport(true);break
      case 'report':this.report();break
      case 'history':if(this.recap)this.report();else this.history();break
      case 'replay':{
        const clip=c.profile.replays.find(x=>x.id===arg)
        if(clip){
          const setup=makeSetup(clip.options.p1,clip.mode);setup.stage=clip.stage
          void this.begin({g:setup,clip})
        }
        break
      }
    }
  }
  private tick=(now:number)=>{
    requestAnimationFrame(this.tick)
    if(this.inactive)return
    const dt=this.last?Math.min(.1,(now-this.last)/1000):1/60
    if(dt<.001)return
    this.last=now
    this.menus.tick(now,this.page,this.panel,v.rotated,!!this.session?.director.free,!!this.clip)
    if(this.session){
      if(!this.session.paused&&!this.clip)governor.sample(dt,now)
      this.session.tick(dt)
    }
    else if(this.tour)this.tour.preview(dt)
    else if(this.interlude)this.interlude.draw(this.renderer,this.book,dt)
    else if(this.photo)this.photo.draw(dt)
    else if(this.page!=='missions'&&(this.page!=='profile'||this.tab===2))this.book.draw(dt,v.ratio)
  }
}
