import {cast} from './data'
import {Rival} from './combat-ai'
import {activeMove,move,skillDelays,type Hit} from './combat-moves'
import type {Action,Attack,CombatOptions,CombatEvent,Direction,Dummy,FighterState,Input,Mode,Phase,Projectile,Side,Stats} from './combat-types'

export * from './combat-types'
export {move,skillDelays,type Hit,type Move} from './combat-moves'

/** Toutes les décisions de jeu sont prises ici, indépendamment du rendu et du temps réel. */
export const HZ=60, LIMIT=3.65, ROUND_SECONDS=80, INTRO_FRAMES=75, KO_FRAMES=110
export const GRAVITY=24.9, INPUT_WINDOW=8, GUARD_RECOVERY=50
export const keys=['super','skill','heavy','light','up','dash'] as const
export const sides=[0,1] as const
export const opposite=(i:Side):Side=>i===0?1:0
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max))
export const toward=(a:Body,b:Body):Direction=>a.x===b.x?a.facing:a.x<b.x?1:-1
export const axis=(input:Input)=>Number(!!input.right)-Number(!!input.left)
export const neutral=(a:Action)=>a==='idle'||a==='walk'||a==='back'||a==='crouch'||a==='guard'||a==='lowGuard'
export const aerial=(a:Action)=>a==='jump'||a==='fall'
export const reeling=(a:Action)=>a==='hit'||a==='stun'||a==='launch'
export const crouching=(a:Action)=>a==='crouch'||a==='lowGuard'||a==='sweep'
const invulnerable=(b:Body)=>{
  if(b.action==='down'||b.action==='rise') return true
  if(b.action==='backdash'&&b.age<5) return true
  const frames=activeMove(b)?.invincible
  return !!frames&&b.age<frames
}

export interface Command {
  key:typeof keys[number]
  remaining:number
  dir:number
  low:boolean
  // Les doubles directions ne doivent jamais devancer un bouton explicite.
  tap?:boolean
  stamp?:number
  wake?:boolean
  afterLight?:boolean
}
export interface Body extends FighterState {
  last:Input
  queue:Command[]
  connected:boolean
  hitMask:number
  armorSpent:boolean
  chain:number
  parryTime:number
  parryDelay:number
  guardDelay:number
  throwDelay:number
  landing:number
  lastLeft:number
  lastRight:number
  trainingRest:number
  lowBlock:boolean
  impulse:number
  airGuard:boolean
  extension:boolean
  airborneDash:boolean
  lastDash:number
  protection:number
  guardIntent:number
  movement:number
  wakeDirection:number
}
export interface Wave extends Projectile {
  hit:Hit
  source:'skill'|'super'
  born:number
}
export interface Impact {
  player:Side
  source:Attack
  facing:Direction
  hit:Hit
  contactX:number
  contactY:number
  guard:'parry'|'block'|'none'
  counter:boolean
  continuing:boolean
  armored:boolean
  punish?:boolean
}
function makeBody(id:number,i:Side,meter:number):Body{
  const hp=cast[id].life
  return {
    id,hp,maxHp:hp,meter,guard:100,skillCooldown:0,skillMax:skillDelays[id],combo:0,comboDamage:0,comboTimer:0,
    x:i===0?-1.35:1.35,y:0,vx:0,vy:0,facing:i===0?1:-1,action:'idle',age:0,duration:0,onGround:true,armored:false,
    last:{},queue:[],connected:false,hitMask:0,armorSpent:false,chain:0,parryTime:0,parryDelay:0,guardDelay:0,
    throwDelay:0,landing:0,lastLeft:-99,lastRight:-99,trainingRest:0,lowBlock:false,
    impulse:0,airGuard:false,extension:false,airborneDash:false,lastDash:-99,protection:0,guardIntent:0,movement:0,wakeDirection:0
  }
}
function emptyStats():Stats {
  return {hits:0,damage:0,maxCombo:0,blocks:0,parries:0,supers:0,throws:0,specials:0,dashes:0}
}
export function setAction(b:Body,action:Action,duration=0){
  if(b.action===action&&!duration){
    // En plein vol, chaque nouvel impact relance la réaction visuelle.
    if(action==='launch') b.age=0
    return
  }
  b.action=action
  if(b.escapeLocked)b.escapeLocked=false
  if(b.variant)b.variant='ground'
  if(b.contact)b.contact=undefined
  b.impulse=0
  b.airborneDash=false
  b.airGuard=false
  b.age=0
  b.duration=duration
  b.connected=false
  b.hitMask=0
  b.armorSpent=false
  b.armored=false
}
export function gain(b:Body,amount:number){ b.meter=clamp(b.meter+amount,0,100) }

export abstract class Circuit {
  readonly mode:Mode
  readonly difficulty:0|1|2
  readonly target:1|2
  readonly fighters:[FighterState,FighterState]
  readonly stats:[Stats,Stats]=[emptyStats(),emptyStats()]
  readonly wins:[number,number]=[0,0]
  readonly projectiles:Projectile[]
  dummy:Dummy
  phase:Phase
  phaseFrame=0
  frame=0
  round=1
  winner:-1|Side=-1
  time=ROUND_SECONDS
  freeze=0
  /** À égalité exacte au gong ou sur double K.-O., le prochain coup tranche. */
  overtime=false

  protected readonly bodies:[Body,Body]
  protected readonly waves:Wave[]=[]
  protected readonly ai:Rival
  readonly current:boolean
  protected readonly legacy:boolean
  protected readonly intro:boolean
  protected nextId=1
  protected activeFrame=0
  protected clock=ROUND_SECONDS*HZ
  protected events:CombatEvent[]=[]

  constructor(options:CombatOptions) {
    const {p1,p2,mode='cpu',difficulty=1,wins=2,seed=0x44f62c8b,dummy='idle',intro=mode!=='training'}=options
    if(!Number.isInteger(p1)||!cast[p1]||!Number.isInteger(p2)||!cast[p2])
      throw new RangeError('Combattant inconnu')
    this.mode=mode
    this.difficulty=difficulty
    this.target=wins
    this.dummy=dummy
    this.intro=intro
    this.phase=intro?'intro':'fight'
    this.legacy=!!options.legacyAI
    this.current=!this.legacy&&options.rules!==2
    this.ai=new Rival(seed,difficulty,this.legacy)
    const meter=mode==='training'?100:30
    this.bodies=[makeBody(p1,0,meter),makeBody(p2,1,meter)]
    this.fighters=this.bodies
    this.projectiles=this.waves
  }

  protected pilot(me:Body,foe:Body):Input{return this.ai.think(me,foe,this.waves)}

  /** Après chaque step. Pendant les gels d'impact le second pilote conserve
   * son dernier masque sans nouvel appui, comme en lecture locale à deux. */
  get cpuInput():Input {return {...this.bodies[1].last}}

  protected notify(type:CombatEvent['type'],player:Side,extra:Partial<CombatEvent>={}){
    const b=this.bodies[player]
    this.events.push({type,player,action:b.action,x:b.x,y:b.y+1.23,damage:0,combo:0,counter:false,...extra})
  }

  protected onReset(){}
  protected resetRound(){
    for(const i of sides){
      const b=this.bodies[i]
      // Conserver l'identité des deux objets, y compris pour le HUD.
      Object.assign(b,makeBody(b.id,i,this.mode==='training'?100:Math.max(30,b.meter)))
    }
    this.ai.reset()
    this.onReset()
    this.waves.length=0
    this.winner=-1
    this.freeze=0
    this.clock=ROUND_SECONDS*HZ
    this.time=ROUND_SECONDS
    this.phase=this.intro?'intro':'fight'
    this.phaseFrame=0
    this.overtime=false
  }

  /** Replace le duo sans détruire la vue du dojo. */
  resetTraining(){
    if(this.mode!=='training') return
    this.resetRound()
    this.phase='fight'
    for(const s of this.stats) Object.assign(s,emptyStats())
  }

  /** Un et un seul pas de 1/60 s. Une liste d'événements neuve est renvoyée à chaque pas. */
  step(p1:Input={},p2:Input={},manualDummy=false):CombatEvent[]{
    this.events=[]
    if(this.phase==='end') return this.events
    this.frame++
    if(this.phase==='intro') {
      if(this.phaseFrame===0) this.notify('round',0)
      // Le dernier appui avant le signal est une intention de premier geste.
      if(this.current&&this.phaseFrame>=INTRO_FRAMES-8){
        this.read(0,p1)
        if(this.mode==='local'||this.mode==='training'&&manualDummy)this.read(1,p2)
      }
      this.phaseFrame++
      if(this.phaseFrame>=INTRO_FRAMES){
        this.phase='fight'
        this.phaseFrame=0
        this.notify('fight',0)
      }
      return this.events
    }
    if(this.phase==='ko'){
      this.phaseFrame++
      for(const b of this.bodies){
        b.age++
        if(!b.onGround){
          b.vy-=GRAVITY/HZ
          b.y=Math.max(0,b.y+b.vy/HZ)
          if(!b.y){ b.vy=0; b.onGround=true }
        }
        b.x=clamp(b.x+b.vx/HZ,-LIMIT,LIMIT)
        b.vx*=.9
      }
      if(this.phaseFrame>=KO_FRAMES&&this.winner!==-1){
        if(this.wins[this.winner]>=this.target){
          this.phase='end'
          this.phaseFrame=0
          this.notify('end',this.winner)
        }else{
          this.round++
          this.resetRound()
        }
      }
      return this.events
    }
    if(this.phaseFrame===0&&!this.intro) this.notify('fight',0)
    if(this.freeze>0){
      this.freeze--
      this.read(0,p1)
      if(this.mode==='local'||this.mode==='training'&&manualDummy) this.read(1,p2)
      return this.events
    }
    this.phaseFrame++
    this.activeFrame++
    const [a,b]=this.bodies
    for(const i of sides) this.advance(i)
    if(this.mode==='cpu')p2=this.pilot(b,a)
    if(this.mode==='training'&&!manualDummy) p2=this.ai.practice(this.dummy,b,a)
    this.read(0,p1)
    this.read(1,p2)
    this.prepare()
    for(const i of sides) this.control(i)
    for(const i of sides) this.motion(i)
    this.separate()
    for(const i of sides) this.emit(i)
    this.fly()
    const first=this.contact(0),second=this.contact(1)
    // Deux projections normales peuvent se défaire jusqu'au premier
    // contact. La saisie spéciale d'Oni garde sa propre fenêtre.
    const tech=this.current&&(first?.source==='throw'&&b.action==='throw'&&b.age<5||
      second?.source==='throw'&&a.action==='throw'&&a.age<5)
    if(tech||first&&second&&first.hit.height==='throw'&&second.hit.height==='throw'){
      for(const i of sides) {
        const f=this.bodies[i]
        setAction(f,'parry',11)
        f.vx=-3.6*f.facing
        f.throwDelay=18
        this.notify('parry',i,{action:'throw'})
      }
      this.freeze=5
    }else{
      // Les deux collisions sont calculées AVANT de modifier les états.
      // Un échange simultané est possible et les frappes priment sur les saisies.
      if(first&&!(second&&first.hit.height==='throw')) this.resolve(first)
      if(second&&!(first&&second.hit.height==='throw')) this.resolve(second)
    }
    this.endStep()
    return this.events
  }

  protected advance(i:Side){
    const b=this.bodies[i],foe=this.bodies[opposite(i)]
    b.age++
    if(b.duration&&b.age>=b.duration){
      if(b.action==='down') setAction(b,'rise',13)
      else {
        if(b.action==='rise') b.throwDelay=9
        if(b.action==='block'||b.action==='hit') b.throwDelay=5
        if(b.action==='stun') b.guard=Math.max(55,b.guard)
        setAction(b,b.onGround?'idle':b.vy>0?'jump':'fall')
      }
    }
    if(neutral(b.action)||aerial(b.action)||b.action==='rise') b.facing=toward(b,foe)
    if(b.comboTimer>0&&--b.comboTimer===0) b.combo=b.comboDamage=0
    if(b.skillCooldown) b.skillCooldown--
    if(b.protection)b.protection--
    if(b.guardIntent)b.guardIntent--
    if(b.parryTime) b.parryTime--
    if(b.parryDelay) b.parryDelay--
    if(b.throwDelay) b.throwDelay--
    if(b.landing) b.landing--
    if(b.guardDelay) b.guardDelay--
    else if(b.guard<100&&b.action!=='stun') b.guard=Math.min(100,b.guard+(b.action==='guard'||b.action==='lowGuard'?.31:.57))
    for(const cmd of b.queue) cmd.remaining--
    if(b.queue.length) b.queue=b.queue.filter(cmd=>cmd.remaining>0)
  }


  // Les deux générations de commandes partagent les mêmes étapes, calculs
  // de contact et phases de manche. Le pilote historique reste figé.
  protected abstract read(i:Side,input:Input):void
  protected abstract control(i:Side):void
  protected abstract motion(i:Side):void
  protected prepare(){}

  protected separate(){
    const [a,b]=this.bodies
    if(Math.abs(a.y-b.y)>1.08) return
    const left=toward(a,b)===1?a:b,right=left===a?b:a
    const gap=.43*(cast[left.id].body+cast[right.id].body)
    if(right.x-left.x<gap){
      const center=clamp((left.x+right.x)/2,-LIMIT+gap/2,LIMIT-gap/2)
      left.x=center-gap/2
      right.x=center+gap/2
    }
  }

  protected emit(i:Side){
    const b=this.bodies[i]
    if(b.action!=='skill'&&b.action!=='super') return
    const data=activeMove(b)!
    for(const h of data.hits){
      if(!h.shot||h.from!==b.age) continue
      const x=b.x+b.facing*h.reach*cast[b.id].scale,y=b.y+h.y*cast[b.id].scale
      this.waves.push({id:this.nextId++,owner:i,x,y,vx:h.shot*b.facing,vy:h.drop??0,radius:h.radius,super:b.action==='super',hit:h,source:b.action,born:this.activeFrame})
      this.notify('projectile',i,{x,y,...(h.variant?{variant:h.variant}:{})})
    }
  }

  protected fly(){
    for(let n=this.waves.length-1;n>=0;n--){
      const p=this.waves[n]
      if(p.born!==this.activeFrame) {
        p.x+=p.vx/HZ
        p.y+=p.vy/HZ
      }
      if(Math.abs(p.x)>LIMIT+.9||p.y<0&&p.vy<0) this.waves.splice(n,1)
    }
  }

  protected contact(i:Side):Impact|undefined{
    const a=this.bodies[i],b=this.bodies[opposite(i)]
    if(b.protection||invulnerable(b)) return
    const body=cast[b.id]
    const low=crouching(b.action)||(b.action==='block'&&b.lowBlock)
      ||b.variant==='low'&&(b.id===0&&b.age>=3&&b.age<=10||b.id===2&&b.age>=3&&b.age<=12)
    const top=b.y+(low?1.39:2.08)*body.scale
    const bottom=b.y+.035
    const width=.32*body.body
    for(let n=0;n<this.waves.length;n++){
      const p=this.waves[n]
      if(p.owner!==i||Math.abs(p.x-b.x)>p.radius+width||p.y-p.radius>top||p.y+p.radius<bottom) continue
      this.waves.splice(n,1)
      return this.impact(i,p.source,p.hit,p.vx>0?1:-1,p.x,clamp(p.y,bottom,top))
    }
    const data=activeMove(a)
    if(!data) return
    const scale=cast[a.id].scale
    const distance=(b.x-a.x)*a.facing
    if(distance<-.08) return
    for(let j=0;j<data.hits.length;j++){
      const h=data.hits[j]
      if(h.variant==='air'&&a.id===3&&j===1&&(a.hitMask&1))continue
      if(h.shot||a.age<h.from||a.age>h.to||(a.hitMask&(1<<j))) continue
      if(distance>h.reach*scale+width) continue
      const y=a.y+h.y*scale
      if(y+h.radius<bottom||y-h.radius>top) continue
      if(h.height==='throw'&&(!b.onGround||b.throwDelay||reeling(b.action)||b.action==='block'||b.action==='parry')) continue
      if(b.action==='uppercut'&&b.age<=9&&!a.onGround) continue
      a.hitMask|=1<<j
      return this.impact(i,a.action as Attack,h,a.facing,b.x-width*.71*a.facing,clamp(y,bottom,top))
    }
  }

  protected impact(player:Side,source:Attack,hit:Hit,facing:Direction,contactX:number,contactY:number):Impact{
    const b=this.bodies[opposite(player)]
    const attack=activeMove(b)
    const counter=!!(attack&&b.age<attack.hits[0].from)
    const low=b.action==='lowGuard'||(b.action==='block'&&!!b.last.down)
    const stance=b.action==='guard'||b.action==='lowGuard'||b.action==='back'||b.action==='block'||b.action==='parry'
    const matches=hit.height!=='throw'&&!(hit.height==='low'&&!low)&&!(hit.height==='overhead'&&low)
    let guard:Impact['guard']='none'
    if(stance&&matches) guard=b.parryTime>0||b.action==='parry'?'parry':'block'
    // Une parade ou une rupture de garde ouvre une nouvelle série. L'ancien
    // compteur pouvait rester à l'écran bien après la reprise du contrôle.
    const continuing=this.legacy?reeling(b.action):b.action==='hit'||b.action==='launch'
    return {player,source,facing,hit,contactX,contactY,guard,counter,continuing,armored:b.armored&&hit.height!=='throw'&&source!=='super'}
  }

  protected resolve(event:Impact){
    const {player:i,source,hit:h,facing,guard,counter,continuing,armored}=event
    const j=opposite(i)
    const a=this.bodies[i],b=this.bodies[j]
    const stats=this.stats[i],defense=this.stats[j]
    const contact={x:event.contactX,y:event.contactY,action:source,...(h.variant?{variant:h.variant}:{})}
    if(guard==='parry'){
      defense.parries++
      gain(b,19)
      b.guard=Math.min(100,b.guard+24)
      b.parryTime=0
      b.vx=0
      setAction(b,'parry',12)
      if(!h.shot&&a.onGround){
        a.vx=-facing*1.95
        setAction(a,'stun',22)
      }
      this.freeze=Math.max(this.freeze,8)
      this.notify('parry',j,contact)
      return
    }
    if(a.action===source&&(!h.variant||a.variant===h.variant))a.connected=true
    if(guard==='block'){
      const broken=b.guard<=h.pressure
      defense.blocks++
      b.guard=Math.max(0,b.guard-h.pressure)
      b.guardDelay=GUARD_RECOVERY
      b.lowBlock=!!b.last.down
      b.vx=facing*Math.max(1.7,h.push*.68)
      b.parryTime=0
      setAction(b,broken?'stun':'block',broken?39:clamp(h.stun-6,7,13))
      const chip=h.shot||source==='skill'||source==='super'?Math.round(h.damage*.088):0
      const damage=Math.min(b.hp-1,chip)
      b.hp-=damage
      stats.damage+=damage
      gain(b,3)
      if(source!=='super') gain(a,a.id===1?8:3)
      this.freeze=Math.max(this.freeze,broken?10:3)
      this.notify(broken?'break':'block',i,{...contact,damage})
      return
    }
    const count=continuing?a.combo+1:1
    const scale=Math.max(.44,Math.pow(a.id===0?.96:.89,count-1))
    const bonus=counter?1.18:1
    const damage=Math.min(b.hp,Math.max(1,Math.round(h.damage*cast[a.id].power*scale*bonus*(armored?.68:1))))
    b.hp-=damage
    a.combo=count
    a.comboTimer=75
    a.comboDamage=(continuing?a.comboDamage:0)+damage
    stats.hits++
    stats.maxCombo=Math.max(stats.maxCombo,count)
    stats.damage+=damage
    if(h.height==='throw')stats.throws++
    const passive=(a.id===0&&count>1?5:0)+(a.id===2&&(source==='airPunch'||source==='airKick')?8:0)
    if(source!=='super') gain(a,5+Math.round(damage/22)+(counter?4:0)+passive)
    gain(b,b.id===3?1+Math.round(damage/21):3+Math.round(damage/14))
    if(armored){
      b.armored=false
      b.armorSpent=true
    }else{
      b.parryTime=0
      b.guardDelay=GUARD_RECOVERY
      b.chain=continuing?b.chain+1:1
      b.vx=facing*(h.push+Math.max(0,b.chain-4)*.43)
      b.facing=facing===1?-1:1
      if(h.lift||!b.onGround){
        b.onGround=false
        // Une seule relance haute. La gravité reprend le dessus sur les longues séries.
        const impulse=h.lift||Math.max(1.5,b.vy*.5)
        b.vy=b.chain>7?-4.4:impulse-(b.chain>3?.59*(b.chain-3):0)
        if(h.lift<0&&b.y===0) b.vy=2.35
        setAction(b,'launch')
      }else{
        setAction(b,'hit',Math.max(10,h.stun+(counter?4:0)+(b.id===3?3:0)-Math.max(0,b.chain-5)*2))
      }
    }
    this.freeze=Math.max(this.freeze,h.stop+(counter?2:0))
    this.notify('hit',i,{...contact,counter,damage,combo:count})
  }

  protected endStep(){
    const [a,b]=this.bodies
    if(this.mode==='training'){
      for(const f of this.bodies){
        if(f.hp<=0) f.hp=f.maxHp
        if(f.action!=='super') f.meter=100
        if(reeling(f.action)||f.action==='down'||f.action==='block'||f.action==='rise'||f.hp===f.maxHp) f.trainingRest=0
        else if(++f.trainingRest>=67){
          f.hp=f.maxHp
          f.trainingRest=0
        }
      }
      return
    }
    if(!this.overtime){
      this.clock--
      this.time=Math.ceil(this.clock/HZ)
    }
    if(a.hp>0&&b.hp>0&&(this.overtime||this.clock>0)) return
    const lead=a.hp*b.maxHp-b.hp*a.maxHp
    if(lead===0){
      this.overtime=true
      this.time=0
      a.hp=b.hp=1
      this.waves.length=0
      return
    }
    this.winner=lead>0?0:1
    this.wins[this.winner]++
    this.phase='ko'
    this.phaseFrame=0
    this.freeze=0
    this.waves.length=0
    for(const i of sides){
      const f=this.bodies[i]
      setAction(f,i===this.winner?'win':'ko',KO_FRAMES)
      if(i===this.winner) f.vx=0
      f.queue.length=0
    }
    this.notify('ko',this.winner)
  }
}
