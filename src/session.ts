import type {WebGLRenderer} from 'three'
import {Combat,HZ,type Side,type CombatOptions,type CombatEvent} from './combat'
import {type Career,type Rank,type Reward,type Replay,type Recording,playbackOptions} from './career'
import {Director,type Location} from './direction'
import {Coach,type Advice} from './coach'
import {saluteFrames} from './faceoff'
import {Theatre} from './theatre'
import {Controls} from './controls'
import {Hud} from './hud'
import type {AudioEngine} from './audio'
import {clamp} from './mesh'
import {Cadence} from './tween'
import {preferences as pref} from './preferences'
import {type Setup,dummies} from './routes'
import {lessons,lessonStart} from './lessons'
import {TrialRun} from './trials'
import {ChallengeBar,resetTrial} from './challenges'
import {Drill} from './drill'
import {DrillBar} from './drill-ui'
import {accent} from './dyes'
import type {LanClient} from './lan'
import {viewport as v,$,ui} from './viewport'

export type Final={
  winner:Combat,side:Side,reward?:Reward&{before:Rank,after:Rank},skins:number[],replay?:Replay
  film?:Replay,tips?:(Advice|undefined)[]
}
export function sideColors(g:Setup,c:Career){
  if(g.sessionDyes)return g.sessionDyes
  const tone=c.profile.heroes[g.hero].skin,alt=c.profile.heroes[g.rival].skin
  return [tone,g.hero===g.rival?(tone^1):alt]
}
// Images clés de l'entrée et de la pose finale de chaque masque.
const salut=[25,17,16,21],appui=[55,49,48,54],triomphe=[47,33,34,45]

export class Session {
  readonly combat:Combat
  readonly controls:Controls
  readonly director:Director
  readonly hud:Hud
  readonly side:Side
  readonly skins:number[]
  private record?:Recording
  private coaches?:Coach[]
  readonly theatre?:Theatre
  private store=0
  private cadence=new Cadence()
  private priorTime=0
  private lastStep=-1
  private ended=false
  private lessonDone=false
  private challenge?:ChallengeBar
  private drill?:DrillBar
  private career:Career
  get speed(){return this.theatre?.rate??this.drill?.run.rate??1}
  paused=false
  constructor(
    renderer:WebGLRenderer,readonly g:Setup,c:Career,private audio:AudioEngine,
    private onEnd:(final:Final)=>void,onPause:()=>void,readonly replay?:Replay,readonly peer?:LanClient,preview?:Location
  ){
    this.career=c
    this.side=peer?.side||0
    const l=peer?.match
    const opts:CombatOptions=replay?playbackOptions(replay):{
      p1:l?.p1.id??g.hero,p2:l?.p2.id??g.rival,
      mode:g.mode==='dojo'?'training':g.mode==='local'||peer?'local':'cpu',
      wins:peer?2:g.rounds,difficulty:g.difficulty,
      seed:Math.floor(Math.random()*0x7fffffff),dummy:g.dummy
    }
    const combat=this.combat=peer?.combat??new Combat(opts)
    this.skins=replay?.skins??(l?[l.p1.skin,l.p2.skin]:sideColors(g,c))
    if(!replay&&g.mode!=='dojo'){
      this.record=c.begin(g.mode,opts,g.stage,this.skins,g.progress)
      this.coaches=g.mode==='local'?[new Coach(0),new Coach(1)]:[new Coach(this.side)]
    }
    else if(g.mode==='dojo'&&!g.trial){
      lessonStart(combat,g.lesson)
      g.dummy=combat.dummy
    }
    this.controls=new Controls(onPause,g.mode!=='local')
    this.hud=new Hud(g,this.side,combat,!!replay,!!peer,this.skins)
    if(g.mode==='dojo'&&g.trial)this.prepareChallenge()
    this.director=new Director(renderer,g.stage,combat,this.skins,preview)
    if((replay?.mode??g.mode)==='arcade')this.director.stage.relay(accent(combat.fighters[0].id,this.skins[0]))
    this.controls.rotated=v.rotated
    if(replay)this.theatre=new Theatre(replay,this.director,this.hud,renderer,this.events)
    else this.controls.attach(ui)
    if(g.mode==='dojo')this.prepareDrill()
    audio.intensity(0)
    audio.music(g.mode==='dojo'?'dojo':'fight',g.stage)
    if(g.mode==='dojo')audio.sfx('versus')
    this.priorTime=combat.time
    this.director.render(0,0)
    if(peer)peer.onSample=this.sample
  }
  // Le serveur envoie un instantané par pas. Une rafale de plusieurs
  // paquets prépare plusieurs poses, sans appeler le rendu de la scène.
  private sample=(advance:boolean)=>{
    if(this.ended)return
    this.gestures()
    this.director.render(1/HZ,advance?1/HZ:0,'step')
  }
  private prepareChallenge(demo?:boolean){
    const {index,tier}=this.g.trial!
    const auto=demo??this.career.seal(this.g.hero,index)<=tier
    const run=new TrialRun(this.combat,index,tier,auto)
    this.g.dummy=this.combat.dummy
    this.challenge=new ChallengeBar(run)
  }
  private prepareDrill(){
    if(this.g.lesson>=0||this.g.trial||this.replay||this.peer)return
    const drill=new Drill(this.combat,auto=>{
      this.resetView(auto)
      this.director.effects.rewind(this.combat)
      if(!auto)this.store=0
    })
    this.drill=new DrillBar(drill,this.controls,this.hud)
  }
  trainingPanel(){this.drill?.panel()}
  tape(cmd:string,notify:(message:string)=>void){
    if(!this.drill||this.director.free)return 'none'
    const result=this.drill.command(cmd,notify)
    if(this.drill.run.held)this.store=0
    return result
  }
  reset(demo?:boolean){
    const c=this.combat
    if(this.g.mode!=='dojo')return
    this.drill?.dispose()
    this.drill=undefined
    c.dummy=this.g.dummy
    this.lessonDone=false
    if(this.g.trial)this.prepareChallenge(demo)
    else{
      this.challenge=undefined
      lessonStart(c,this.g.lesson)
      this.g.dummy=c.dummy
      resetTrial()
      this.hud.teach(false)
    }
    this.resetView()
    this.prepareDrill()
    this.store=0
  }
  private resetView(keepInputs=false){
    this.drill?.monitor.clear()
    this.lastStep=-1
    this.hud.reset()
    this.hud.update(this.combat,0)
    if(!keepInputs)this.controls.reset()
    this.director.reset()
  }
  camera(turnOn:boolean){
    const d=this.director
    d.free=turnOn
    d.freeX=d.angle=d.lift=0;d.zoom=1
    this.hud.free(turnOn)
    this.pause(turnOn)
  }
  pause(p:boolean){
    this.paused=p
    if(!p)this.controls.refreshKeys()
    this.controls.reset()
    this.drill?.sync()
    if(!pref.trace)this.drill?.monitor.clear()
    this.store=0
    ui.classList.toggle('silent',!pref.assist)
  }
  changeSpeed(){
    this.theatre?.command('speed')
  }
  events=(list:CombatEvent[])=>{
    const c=this.combat
    if(!this.peer)this.gestures()
    if(this.coaches)for(const coach of this.coaches)coach.observe(c,list)
    for(const e of list){
      this.hud.event(e,c)
      this.director.event(e)
      this.foley(e)
      if(this.g.mode==='dojo'&&!this.lessonDone&&lessons[this.g.lesson]?.test(e)){
        this.lessonDone=true
        this.career.learn(this.g.lesson)
        this.audio.sfx('unlock')
        this.hud.teach(true)
      }
    }
  }
  // Un son au pas qui marque le geste. Au Théâtre, la lecture ralentie
  // conserve le raccord et une recherche muette n'appelle pas cette voie.
  private gestures(){
    const c=this.combat,t=c.phaseFrame
    const fresh=t!==this.lastStep
    this.lastStep=t
    if(fresh&&c.phase==='fight'&&!c.freeze)for(const f of c.fighters){
      if(f.age===0&&['walk','back','guard','lowGuard','crouch'].includes(f.action))
        this.audio.sfx('step',clamp(f.x*.27,-.78,.78),f.id,f.facing,{action:f.action,tick:t})
    }
    if(c.phase==='intro'&&c.round===1&&c.mode!=='training'){
      for(const f of c.fighters){
        if(t===salut[f.id])this.audio.sfx('salute',0,f.id,f.facing)
        if(t===appui[f.id])this.audio.sfx('settle',0,f.id,f.facing)
      }
      if(t===saluteFrames&&!pref.reduced)this.audio.sfx('curtain')
    }else if(c.phase==='ko'&&c.winner!==-1){
      const f=c.fighters[c.winner]
      if(t===triomphe[f.id])this.audio.sfx('flourish',0,f.id,f.facing)
      if(t===68&&f.hp===f.maxHp)this.audio.sfx('perfect')
    }
  }
  private foley(e:CombatEvent){
    const {player,type,action}=e,f=this.combat.fighters[player]
    const pan=clamp(e.x*.27,-.78,.78)
    const sfx=(sound:string)=>this.audio.sfx(sound,pan,f.id,f.facing,e)
    const haptic=(ms:number)=>{
      if(!pref.vibration||this.replay||!v.touch)return
      this.controls.vibrate(ms)
    }
    if(type==='swing'){
      if(action==='super')return
      sfx(action==='skill'||action==='throw'?action:['jab','cross','airPunch'].includes(action)?'light':'heavy')
    }else if(type==='hit'){
      sfx(action==='super'?'hitSuper':action==='skill'?'hitSkill':e.damage>85?'hitHeavy':'hit')
      if(e.combo===3||e.combo>4&&e.combo%3===0)sfx('combo')
      if(e.damage>=102)this.audio.sfx('hurt',pan,this.combat.fighters[1-player].id,this.combat.fighters[1-player].facing)
      haptic(player===this.side?13:22)
    }else if(type==='break'){sfx('guardBreak');haptic(45)}
    else if(type==='parry'||type==='ko'||type==='super'){sfx(type);haptic(type==='ko'?84:30)}
    else if(type==='dash')sfx(action==='backdash'?'dodge':'dash')
    else if(type==='round'||type==='fight'){
      if(this.g.mode!=='dojo')sfx(type)
    }else if(type!=='end')sfx(type)
  }
  private soundtrack(){
    const c=this.combat
    if(c.time!==this.priorTime&&c.time<=10&&c.phase==='fight')this.audio.sfx('countdown')
    this.priorTime=c.time
    const [f,o]=c.fighters
    this.audio.intensity(clamp(1.11-Math.min(f.hp/f.maxHp,o.hp/o.maxHp)+Math.max(f.combo,o.combo)*.065))
  }
  tick(dt:number){
    const d=this.director,c=this.combat
    if(this.ended)return
    this.controls.rotated=v.rotated
    if(d.free){d.render(0,0,'draw');return}
    if(this.paused&&!this.peer)return
    if(this.theatre){
      const ended=this.theatre.tick(dt)
      if(!this.theatre.held)this.soundtrack()
      else this.priorTime=c.time
      if(ended){
        this.ended=true
        this.onEnd({winner:c,side:this.side,skins:this.skins,replay:this.replay})
      }
      return
    }
    let hudTime=dt*this.speed
    if(this.peer){
      this.peer.input(this.paused?{}:this.controls.read(0))
      const ping=$('ping')
      if(ping)ping.textContent=this.peer.ping+' ms'
    }else{
      const drill=this.drill?.run
      this.drill?.poll()
      if(drill?.locked){
        this.store=0
        hudTime=0
      }else if(drill?.held){
        this.store=1
        hudTime=1/HZ
      }else{
        const rate=this.speed*(this.challenge?.run.status==='demo'?.72:1)
        this.cadence.sample(dt)
        // Écran à 60 Hz : un rafraîchissement = un pas, sans les 0 ou 2 pas
        // que produit la gigue de l'horloge du navigateur.
        if(rate===1&&this.cadence.locked(dt))this.store=Math.floor(this.store)+1
        else this.store=Math.min(this.store+dt*HZ*rate,12)
      }
      // Au ralenti, à l'arrêt ou sur un écran rapide, une pression peut
      // commencer et finir entre deux pas. La garder jusqu'au prochain.
      if(c.mode==='training'&&this.store<1){
        this.controls.capture()
        if(this.paused)return
      }
      while(this.store>=1&&c.phase!=='end'){
        this.store-=1
        const pair=[this.controls.read(0),this.controls.read(1)]
        if(this.paused)return
        let animated=!c.freeze||c.phase!=='fight'?1/HZ:0
        const run=this.challenge?.run
        const events=run?run.step(pair[0]):drill?drill.tick(pair[0]):c.step(pair[0],pair[1])
        if(drill?.locked)this.store=0
        if(!events)continue
        if(this.drill&&pref.trace)this.drill.monitor.step(pair[0],this.drill.run.taking?1:0,events)
        if(run?.restarted){
          this.resetView()
          this.audio.sfx('resume')
          animated=0
        }
        if(run?.earned){
          const gained=this.career.prove(this.g.hero,run.index,run.earned)
          this.challenge!.update(gained)
          this.audio.sfx(gained?'unlock':'equip')
        }
        this.record?.push(pair[0],c.mode==='cpu'?c.cpuInput:pair[1])
        this.events(events)
        // À 30 Hz, un geste peut être interrompu sur une image non dessinée.
        // Résoudre tout de même les deux squelettes et le gel à chaque pas,
        // comme au Théâtre. Le GPU reçoit seulement l'image la plus récente.
        d.render(1/HZ,animated,'step')
      }
    }
    this.soundtrack()
    d.blend=this.cadence.fast&&!this.drill?.run.held&&!this.drill?.run.locked?clamp(this.store,0,1):1
    d.render(0,0,d.actors[0].prev?'draw':'live')
    this.challenge?.update()
    this.drill?.update()
    this.hud.update(c,hudTime)
    if(c.phase==='end'){
      this.ended=true
      const before=this.career.rank
      const gain=this.record?.finish(c,this.g.mode==='arcade'&&this.g.progress===2,this.side)
      // Le bilan reste celui du match si une épreuve est validée au Dojo
      // avant d'y revenir. La carrière, elle, affiche déjà le nouveau palier.
      const reward=gain?{...gain,before,after:this.career.rank}:undefined
      this.controls.detach()
      const tips=this.coaches?.map((t,j)=>t.advice(c,i=>this.career.seal(c.fighters[this.g.mode==='local'?j:this.side].id,i)))
      const record=this.career.profile.history[0]
      const film=reward&&record?this.career.profile.replays.find(f=>f.id===record.id):undefined
      this.onEnd({winner:c,side:this.side,reward,skins:this.skins,replay:this.replay,film,tips})
    }
  }
  dispose(){
    this.ended=true
    if(this.peer?.onSample===this.sample)this.peer.onSample=undefined
    this.drill?.dispose()
    this.controls.detach()
    this.director.dispose()
  }
}
