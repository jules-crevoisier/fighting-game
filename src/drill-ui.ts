import type {Controls} from './controls'
import type {Hud} from './hud'
import {Drill,MAX_TAKE} from './drill'
import {HZ} from './combat'
import {cast} from './data'
import {btn,ib,icon} from './marks'
import {InputMonitor} from './dojo-inputs'
import {preferences as pref} from './preferences'
import {$,overlay,ui} from './viewport'

const seconds=(n:number)=>(n/HZ).toFixed(1).replace('.',',')+' s'
const speed=(n:number)=>'× '+String(n).replace('.',',')
const option=(key:string,name:string,on=false,disabled=false)=>
  btn('tape:'+key,name,'option'+(on?' active':''),'',disabled?'disabled':'')
type Next='none'|'refresh'|'resume'

/** Panneau de pause et commandes de terrain, uniquement au Dojo libre. */
export class DrillBar {
  readonly monitor:InputMonitor
  private host=$('lesson')
  private last=''
  private pad=0
  private count=0
  private confirm=false
  private open=false
  private name:string
  constructor(readonly run:Drill,private controls:Controls,private hud:Hud){
    this.monitor=new InputMonitor(run.combat,controls)
    this.name=cast[run.rival].name
    window.addEventListener('keydown',this.key)
    this.host.addEventListener('pointerdown',this.contact)
    this.sync()
  }
  dispose(){
    this.monitor.dispose()
    window.removeEventListener('keydown',this.key)
    this.host.removeEventListener('pointerdown',this.contact)
    this.hud.trainingSide(0)
    this.clear()
  }
  private clear(){
    this.last=''
    this.host.classList.remove('in-drill')
    this.host.style.removeProperty('--progress')
    delete this.host.dataset.tape
    delete this.host.dataset.held
    this.hud.trainingLead(0)
  }
  private press(key:string){
    this.host.querySelector<HTMLButtonElement>('[data-cmd="tape:'+key+'"]')?.click()
  }
  private action(){this.press(this.run.taking?'finish':'play')}
  private key=(e:KeyboardEvent)=>{
    if(e.defaultPrevented||ui.inert||ui.classList.contains('free-camera')||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    if(e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.closest('input,textarea,select')))return
    if(!['KeyP','KeyR','Period','NumpadDecimal'].includes(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(!this.last){
      if(e.code==='KeyR')this.host.querySelector<HTMLButtonElement>('[data-cmd="reset"]')?.click()
      else{
        this.command('hold',()=>{})
        if(e.code!=='KeyP')this.run.advance()
      }
    }else if(e.code==='KeyR')this.action()
    else this.press(e.code==='KeyP'?'hold':'step')
  }
  // Android n'envoie pas de clic pour l'index si les pouces sont déjà
  // posés sur le stick et une touche. Réserver ce geste aux boutons de jeu.
  private contact=(e:PointerEvent)=>{
    if(e.pointerType!=='touch'||e.isPrimary||!(e.target instanceof Element))return
    const button=e.target.closest<HTMLButtonElement>('.drill-actions button')
    if(!button||button.disabled)return
    e.preventDefault()
    button.click()
  }
  sync(){
    this.run.cancelSteps()
    this.pad=this.controls.utilities()
  }
  poll(){
    if(!this.last)return
    const now=this.controls.utilities(),pressed=now&~this.pad
    this.pad=now
    if(pressed&1)this.press('hold')
    else if(pressed&2)this.action()
    else if(pressed&4)this.press('step')
  }
  panel(){
    const box=overlay.querySelector('.dojo-window')
    if(!box)return
    box.classList.add('with-drill')
    box.querySelector('.drill-panel')?.remove()
    box.querySelector('.drill-help')?.remove()
    const d=this.run,take=d.draft??d.saved,review=d.phase==='review'
    const status=take?`${seconds(take.keys.length)} · ${d.gap.toFixed(2).replace('.',',')} m${d.volatile?' · temporaire':''}`:'10 s max.'
    let buttons='',help=''
    if(this.confirm&&d.saved){
      buttons=option('keep','Annuler',true)+option('confirm','Effacer la prise')
      help='Effacer la séquence de '+this.name+' sur cet appareil ?'
    }else if(d.taking){
      const label=d.saved?'Remplacer':'Conserver'
      buttons=(review?option('save',label,true):option('finish','Terminer',true,!d.cursor))+option('discard','Abandonner')
      help=review?(d.saved?'Remplace la prise ou garde la précédente.':'Conserve cette prise sur ton appareil.'):'Tes commandes pilotent le mannequin.'
    }else{
      buttons=option('record',icon('replay')+'Enregistrer',!d.saved)+option('play',icon('play')+'Rejouer',!!d.saved,!d.saved)
      help=d.saved?'La lecture replace les deux combattants.':'Avant la prise, choisis ta distance. Tu piloteras le mannequin.'
    }
    const erase=d.saved&&!d.taking&&!this.confirm?option('erase','Effacer'):''
    box.querySelector('footer')?.insertAdjacentHTML('beforebegin',`<section class="drill-panel">
      <h3>Séquence · ${this.name}<span>${status}</span></h3>
      <div class="drill-main">${buttons}</div>
      <p>${help}</p>
      <div class="drill-speed">
        ${option('speed',speed(d.rate),d.rate!==1)}
        ${option('hold',d.held?'Défiler':'Pas à pas',d.held,review)}
        ${option('loop','Boucle',d.loop)}
      </div>
      <div class="drill-bottom">${btn('toggle:trace',pref.trace?'Suivi activé':'Suivi des coups','option'+(pref.trace?' active':''),'Afficher les commandes et le geste en cours','aria-pressed="'+pref.trace+'"')}${erase}${this.last&&!d.taking?option('close','Mode libre'):''}</div>
    </section>`)
    box.querySelector('footer')?.insertAdjacentHTML('afterbegin',`<aside class="drill-help">
      <span class="tip-pad">Select · Pause &nbsp; R3 · Une image &nbsp; L3 · Fin ou relance</span>
      <span class="tip-key">P · Pause &nbsp; Point · Une image &nbsp; R · ${this.last?'Fin ou relance':'Replacer'}</span>
      <span class="tip-hand">Touche le bandeau sous le duel pour revenir ici.</span>
    </aside>`)
    this.confirm=false
  }
  command(cmd:string,notify:(message:string)=>void):Next{
    const panel=overlay.querySelector('.dojo-window'),d=this.run
    if(panel&&!panel.querySelector('[data-cmd="tape:'+cmd+'"]:not(:disabled)'))return 'none'
    let resume=false
    switch(cmd){
      case 'record':d.record();resume=true;break
      case 'finish':d.finish();break
      case 'save':{
        const durable=d.save()
        if(durable===false)notify('Séquence gardée pour cette session seulement')
        resume=true;break
      }
      case 'discard':case 'close':d.close();this.open=false;resume=true;break
      case 'play':d.play();resume=true;break
      case 'speed':d.speed();this.open=true;break
      case 'hold':d.hold();this.open=true;resume=true;break
      case 'step':d.advance();break
      case 'loop':d.loop=!d.loop;break
      case 'erase':this.confirm=!!panel;return 'refresh'
      case 'keep':return 'refresh'
      case 'confirm':{
        if(!panel?.querySelector('[data-cmd="tape:confirm"]'))return 'none'
        const durable=d.erase()
        if(durable!==undefined)notify(durable?'Séquence effacée':'Effacée pour cette session seulement')
        this.open=false
        break
      }
      default:return 'none'
    }
    this.update()
    return !panel?'none':resume?'resume':'refresh'
  }
  update(){
    const d=this.run,host=this.host
    if(!d.visible&&!this.open){
      if(this.last){
        this.clear()
        this.hud.trainingSide(0)
        this.hud.teach(false)
      }
      return
    }
    const review=d.phase==='review',armed=d.phase==='armed',taking=d.taking
    const state=[d.phase,d.held,d.rate,d.loop,!!d.saved].join('/')
    if(state!==this.last){
      if(!this.last)this.sync()
      this.last=state
      this.hud.trainingSide(taking?1:0)
      host.classList.add('in-drill')
      host.dataset.tape=d.phase
      host.dataset.held=String(d.held||review)
      const status=armed?'Pilote '+this.name:review?'Valider la prise':taking?'● '+this.name:
        d.phase==='off'?'Libre':d.phase==='play'?(d.loop?'Boucle':'Lecture'):
        d.cursor?d.loop?'Riposte':'Terminé':d.volatile?'Temporaire':'Enregistré'
      const replay=d.saved&&!taking?ib('tape:play','retry','Rejouer depuis le début'):''
      const close=ib(taking?'tape:discard':'tape:close','close',taking?'Abandonner':'Retour au mode libre')
      const stop=btn('tape:finish','Fin','drill-text')
      const choices=review?btn('tape:discard','Annuler','drill-text')+btn('tape:save',d.saved?'Remplacer':'Conserver','drill-text hot'):
        (armed?close:taking?stop:replay)+btn('tape:speed',speed(d.rate),'drill-text','Vitesse')+
        ib('tape:hold',d.held?'play':'pause',d.held?'Défiler':'Arrêt sur image')+
        ib('tape:step','frameRight','Avancer d’une image')+(taking?'':close)
      host.innerHTML=btn('training',`<span>${status}</span><b id="tape-count"></b>`,'drill-label','Entraînement')+
        `<div class="drill-actions">${choices}</div>`
      this.count=-1
    }
    const count=d.lead?-d.lead:d.phase==='off'?d.combat.frame:d.cursor+d.after
    if(this.count===count)return
    this.count=count
    this.hud.trainingLead(d.lead)
    const total=taking?MAX_TAKE:d.phase==='off'?0:d.saved?.keys.length??0
    $('tape-count').textContent=armed?'1er geste':d.lead?String(Math.ceil(d.lead/14)):review?seconds(count):d.after?'+'+d.after+' i':
      total?count+' / '+total:count+' i'
    host.style.setProperty('--progress',(total?Math.min(1,Math.max(0,count)/total)*100:0)+'%')
  }
}
