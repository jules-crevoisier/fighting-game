import type {Combat,CombatEvent} from './combat'
import {split} from './faceoff'
import {directionLabel,keyName,shortcuts,formatKey,compactKey,resolveKey} from './keys'
import {canEscape} from './defense'
import {cast,pad} from './data'
import {transport} from './theatre'
import {accent} from './dyes'
import {lessons} from './lessons'
import {icon,ib,btn,face} from './marks'
import {preferences as pref} from './preferences'
import {type Setup,dummies} from './routes'
import {ui,$} from './viewport'

export const tabs=['light','heavy','skill','guard','dash','super']
const commands=['Poing','Pied','Spécial','Garde','Dash','Super']
const keys=['J','K','L','U','I','O']
export function inputDeck(dual=false){
  function deck(side:0|1){
    const tag=dual?` data-player="${side}"`:''
    const name=dual?'J'+(side+1)+' · ':''
    const pads=tabs.map((x,i)=>`<button type="button" class="pad ${x}" aria-label="${name}${commands[i]}" data-pad="${x}"${tag}>
      ${icon(x)}<b>${commands[i]}</b><span>${side?i+1:keys[i]}</span>${i===2?'<strong id="'+(side?'load2':'load')+'"></strong>':''}
      <kbd></kbd></button>`).join('')
    const controls=`<div class="joy" data-stick${tag} aria-label="${name}Déplacement">
        <div class="plate"><i></i><i></i><i></i><i></i><div class="knob">${dual?'J'+(side+1):''}</div></div>
        <div class="key-grid">${['←','→','↑','↓'].map((a,i)=>`<kbd class="dir-key d${i}"><i>${a}</i><b></b></kbd>`).join('')}</div>
        <b>${side?'← ↑ → ↓':'ZQSD'}</b>
      </div>
      <div class="buttons"${tag}>${pads}</div>`
    return dual?`<section class="dual-zone" aria-label="Commandes de J${side+1}"${tag}>${controls}</section>`:controls
  }
  return dual?deck(0)+deck(1):deck(0)
}
const tokens=(n:number,kind:string)=>Array.from({length:n},()=>'<i class="'+kind+'"></i>').join('')
function namebar(c:Combat,i:number,online:boolean,side:number,mode:Setup["mode"],skin:number){
  const f=c.fighters[i],h=cast[f.id]
  const title=i===1&&c.mode==='training'?'Cible':i===1&&(mode==='arcade'||mode==='duel')?'IA':online&&side===i?'Toi':'J'+(i+1)
  return `<div class="meter m${i}">
    <div class="vignette">${face(f.id,skin)}</div>
    <div class="vitals">
      <div class="health-label"><b>${title}</b><strong>${h.name}</strong><i></i><span id="burst${i}" class="evasion" ${c.current?'':'hidden'}>Évasion</span>
        <div class="pips" id="pips${i}">${tokens(c.target,'gem')}</div><em id="hp${i}">100 %</em></div>
      <div class="health"><ins id="old${i}"></ins><i id="life${i}"></i></div>
      <div class="shield"><i id="guard${i}"></i></div>
      <div class="gauge" id="meter${i}"><i id="fill${i}"></i><strong>${icon('super')}</strong></div>
    </div>
    </div>`
}
function overlay(i:number){
  return `<aside class="counter slot${i}"><div id="combo${i}" class="combo"><b></b><small>COUPS<em></em></small></div>
    <div class="shout" id="shout${i}"></div><div class="exit-tip" id="exitTip${i}" hidden></div></aside>`
}
function plate(c:Combat,g:Setup,replay:boolean,online:boolean,side:number,skins:readonly number[]){
  const dojo=g.mode==='dojo'
  const head=namebar(c,0,online,side,g.mode,skins[0])+namebar(c,1,online,side,g.mode,skins[1])+
    btn('pause',`<span class="timer"><b id="timer">${dojo?'∞':pad(c.time)}</b></span>`+icon('pause'),'pause-btn','Pause')
  const core=`<div class="match-top">${head}</div>${overlay(0)}${overlay(1)}<div id="banner" aria-live="polite"></div><div id="technique"></div>`
  const demo=replay?transport():inputDeck(g.mode==='local'&&!!g.dualTouch)
  const teach=dojo?`<section class="dojo-tools" id="lesson"></section>`:''
  const connection=online?`<div class="ping">${icon('lan')}<span id="ping">–</span></div>`:''
  return core+demo+teach+connection+`<div id="camera-mode"></div>`
}
// Le nom d'une action reste commun à tous les périphériques. Au clavier
// on montre également le geste complet, avec les affectations du joueur.
function lessonChord(n:number,face:number){
  const k=(i:number)=>i<4?directionLabel(i):keyName(i,true)
  const either=(i:number)=>{
    const alt=shortcuts(i)[0]
    return k(i)+(alt?' / '+compactKey(formatKey(alt)):'')
  }
  switch(n){
    case 0:return either(8)
    case 1:return k(4)+' tenu'
    case 2:return k(3)+' + '+k(5)
    case 3:return k(2)+' → '+k(5)
    case 4:return k(face===1?1:0)+' + '+k(5)
    case 5:return k(3)+' + '+k(4)
    case 6:return k(6)
    case 7:case 8:return either(7)
    case 9:return k(9)
    default:return ''
  }
}
function showLesson(g:Setup,passed:boolean){
  const n=g.lesson,a=lessons[n]
  if(!a)return `${ib('reset','retry','Replacer')}${btn('training',dummies[g.dummy],'action')}${ib('lessons','dojo','Exercices')}`
  return passed?`<div class="lesson-done">${icon('check')} Réussi</div>${btn('lesson:'+(n===lessons.length-1?-1:n+1),(n===lessons.length-1?'Libre':'Suivant')+(resolveKey('Enter',true)?'':'<kbd class="lesson-key">↵</kbd>')+icon('next'),'action')}`:
    `${ib('reset','retry','Replacer')}${btn('lessons',`<b>${pad(n+1)} &nbsp; ${a.name}<kbd class="lesson-key"></kbd></b>${a.text}`,'instruction')}`
}
const write=(el:HTMLElement,str:string)=>{if(el.textContent!==str)el.textContent=str}
const scale=(el:HTMLElement,n:number)=>{
  const t='scaleX('+n.toFixed(5)+')'
  if(t!==el.style.transform)el.style.transform=t
}
type Gauge={
  hp:HTMLElement,old:HTMLElement,life:HTMLElement,guard:HTMLElement,meter:HTMLElement,fill:HTMLElement,pips:HTMLElement,
  burst:HTMLElement,exitTip:HTMLElement,shout:HTMLElement,combo:HTMLElement,count:HTMLElement,damage:HTMLElement,prev:number,last:number
}
function gauge(i:number):Gauge{
  const combo=$('combo'+i)
  return {
    hp:$('hp'+i),old:$('old'+i),life:$('life'+i),guard:$('guard'+i),meter:$('meter'+i),fill:$('fill'+i),pips:$('pips'+i),
    burst:$('burst'+i),exitTip:$('exitTip'+i),shout:$('shout'+i),combo,count:combo.querySelector('b')!,damage:combo.querySelector('em')!,prev:1,last:0
  }
}
function refresh(el:HTMLElement){
  for(const a of el.getAnimations()){a.currentTime=0;a.play()}
}
type Deck={side:number,charge:HTMLElement,special:HTMLElement,load:HTMLElement,cool:number}
export class Hud {
  private panels:Gauge[]
  private timer:HTMLElement
  private decks:Deck[]
  private banner:HTMLElement
  private tech:HTMLElement
  private overtime?:boolean
  private chord:HTMLElement|null=null
  constructor(private g:Setup,private side:number,c:Combat,readonly replay:boolean,online:boolean,private skins:readonly number[]=[0,0]){
    ui.className='match '+(replay?'replaying':'')+(pref.assist?'':' silent')
    ui.innerHTML=plate(c,g,replay,online,side,skins)
    this.panels=[gauge(0),gauge(1)]
    // Un écran distant peut être celui de J2 avec un seul jeu de boutons.
    // En face-à-face chaque groupe suit la jauge de son propre personnage.
    this.decks=[...ui.querySelectorAll<HTMLElement>('.buttons')].map(zone=>({
      side:zone.dataset.player===undefined?this.side:Number(zone.dataset.player),
      charge:zone.querySelector<HTMLElement>('.pad.super')!,
      special:zone.querySelector<HTMLElement>('.pad.skill')!,
      load:zone.querySelector<HTMLElement>('.pad.skill strong')!,cool:-1
    }))
    this.timer=$('timer')
    this.banner=$('banner')
    this.tech=$('technique')
    if(g.mode==='dojo')this.teach(false)
    this.update(c,0)
  }
  reset(){
    // Au retour sur une image du Théâtre la première mesure est un état
    // de référence. Elle ne doit pas rejouer une annonce déjà passée.
    this.overtime=undefined
    this.panels.forEach(p=>{
      p.prev=1;p.last=0
      p.exitTip.hidden=true
      p.shout.classList.remove('show');p.shout.textContent=''
      p.combo.classList.remove('on')
      p.count.textContent=p.damage.textContent=''
    })
    this.tech.replaceChildren();this.banner.replaceChildren()
    for(const deck of this.decks)deck.cool=-1
  }
  teach(won:boolean){
    const lesson=$('lesson')
    lesson.innerHTML=showLesson(this.g,won)
    this.chord=lesson.querySelector('.instruction .lesson-key')
  }
  trainingSide(side:0|1){
    if(this.g.mode!=='dojo')return
    for(let i=0;i<2;i++){
      const label=this.panels[i].hp.parentElement?.querySelector('b')
      if(label)write(label,side===i?(side?'Toi':'J1'):'Cible')
    }
    for(const deck of this.decks)if(deck.side!==side){
      deck.side=side
      deck.cool=-1
    }
  }
  trainingLead(ticks:number){
    if(this.g.mode==='dojo')write(this.timer,ticks?String(Math.ceil(ticks/14)):'∞')
  }
  private announce(kind:string,word:string,sub=''){
    this.banner.innerHTML=`<div class="message ${kind}">${sub?'<small>'+sub+'</small>':''}<b>${word}</b></div>`
  }
  free(active:boolean){
    ui.classList.toggle('free-camera',active)
    $('camera-mode').innerHTML=active?`<div class="arena-drag" data-orbit="camera"></div>
      <nav class="shot-tools">${ib('minus','prev','Éloigner')}${ib('plus','zoom','Rapprocher')}${ib('standard','retry','Recentrer')}${btn('exitCamera',icon('back')+'Retour','action')}</nav>`:''
  }
  event(e:CombatEvent,c:Combat){
    const {type,player:i,action}=e
    const shout=(n:number,word:string)=>{
      const el=this.panels[n].shout
      write(el,word);el.className='shout show';refresh(el)
    }
    switch(type){
      case 'round':
        this.reset()
        this.announce('round',c.target>1&&c.round===3?'Dernière manche':'Manche '+c.round);break
      case 'fight':
        if(c.mode!=='training'&&!c.overtime)this.announce('fight','Allez !')
        break
      case 'parry':shout(i,action==='throw'?'Dégagement':'Parade !');break
      case 'dash':
        if(e.burst)shout(i,'Évasion !')
        else if(e.cancel)shout(i,'Relance !')
        break
      case 'hit':
        if(e.punish)shout(i,'Punition !')
        else if(e.counter)shout(i,'Contre !')
        else if(action==='throw')shout(i,'Saisie !')
        break
      case 'break':shout(i,'Garde brisée !');break
      case 'block':if(pref.assist)shout(1-i,'Bloqué');break
      case 'super':{
        if(this.banner.querySelector('.fight'))this.banner.replaceChildren()
        const h=cast[c.fighters[i].id]
        this.tech.innerHTML=`<span class="art a${i}" style="--ink:${this.skins[i]?accent(c.fighters[i].id,this.skins[i]):h.light}">${h.ult}</span>`
        break
      }
      case 'ko':{
        const loserLeft=c.fighters[i].x>c.fighters[1-i].x
        const timed=c.time===0&&!c.overtime&&c.fighters[1-i].hp>0
        this.announce('ko '+(loserLeft?'west':'east'),timed?'Temps !':'K.O.',c.fighters[i].hp===c.fighters[i].maxHp?'Parfait !':'');break
      }
    }
  }
  update(c:Combat,dt:number){
    if(this.chord?.isConnected)write(this.chord,lessonChord(this.g.lesson,c.fighters[0].facing))
    const poster=!pref.reduced&&split(c)
    ui.classList.toggle('salute',poster)
    ui.classList.toggle('arrival',poster||!pref.reduced&&c.phase==='intro'&&c.phaseFrame<32)
    ui.classList.toggle('finish',c.phase==='end'||c.phase==='ko'&&c.phaseFrame>=16)
    for(let i=0;i<2;i++){
      const p=this.panels[i],f=c.fighters[i],fraction=f.hp/f.maxHp
      write(p.hp,c.overtime&&f.hp===1?'1 PV':(f.hp===f.maxHp?100:Math.min(99,Math.ceil(fraction*100)))+' %')
      scale(p.life,fraction)
      p.prev=c.overtime?fraction:Math.max(fraction,p.prev-dt*.24)
      scale(p.old,p.prev)
      scale(p.guard,f.guard/100)
      scale(p.fill,f.meter/100)
      if(c.current){
        const usable=canEscape(f)
        p.burst.classList.toggle('empty',f.burst!==100)
        p.burst.classList.toggle('open',usable)
        const cue=usable&&pref.assist&&!this.replay&&c.phase==='fight'&&
          (this.g.mode==='local'||this.decks[0]?.side===i)&&
          (f.action==='block'?f.guard<=30:c.fighters[1-i].combo>=2)
        if(p.exitTip.hidden===cue)p.exitTip.hidden=!cue
        if(cue){
          const k=this.g.mode==='local'&&i===1?10:0
          const how=ui.classList.contains('uses-keys')?keyName(k+7,true)+' + '+keyName(k+8,true):'Garde + Dash'
          write(p.exitTip,how+'  ·  Évasion')
        }
      }
      p.meter.classList.toggle('full',f.meter>=100)
      p.hp.classList.toggle('hot',fraction<=.21)
      for(let j=0;j<c.target;j++)p.pips.children[j].classList.toggle('won',j<c.wins[i])
      const show=f.comboTimer>0&&f.combo>1
      p.combo.classList.toggle('on',show)
      if(show&&f.combo!==p.last){
        p.last=f.combo;write(p.count,String(f.combo));write(p.damage,f.comboDamage+' DÉG.')
        refresh(p.combo)
      }
      if(!show)p.last=0
    }
    if(c.mode!=='training'){
      // Une égalité au gong et le double K.-O. enchaînent sur la même
      // manche, sans second événement fight. Le Wi-Fi peut grouper les pas.
      if(this.overtime===false&&c.overtime&&c.phase==='fight')this.announce('fight decider','Point décisif')
      this.overtime=c.overtime
      write(this.timer,c.overtime?'!':pad(c.time))
      this.timer.classList.toggle('urgent',c.time<11)
    }
    for(const deck of this.decks){
      const me=c.fighters[deck.side]
      deck.charge.classList.toggle('ready',me.meter>=100)
      if(deck.cool===me.skillCooldown)continue
      deck.cool=me.skillCooldown
      deck.special.classList.toggle('loading',deck.cool>0)
      // Ne pas promettre « 0,0 » pendant les deux derniers pas de recharge.
      write(deck.load,deck.cool>0?(Math.ceil(deck.cool/6)/10).toFixed(1).replace('.',','):'')
    }
  }
}
