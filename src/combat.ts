import {cast} from './data'
import {CURRENT_RULES} from './combat-types'
import {ClassicControls} from './classic-controls'
import {
  type Side,type Input,type CombatOptions,type Attack,type Body,type Command,
  type Impact,type Direction,type Hit,neutral,aerial,opposite,setAction,sides,reeling,
  clamp,toward,gain,move,HZ,GRAVITY,LIMIT
} from './circuit'
import {CPU} from './duel-ai'
import {activeMove,special} from './combat-moves'
import {launchCancel,siphon,dart,jumpSpecial,airImpulse} from './special'
import {readIntent,atImpact,extendable,dashCost,runIn,BUFFER} from './intent'
import {canEscape,trapped} from './defense'

export * from './combat-types'
export {special,activeMove} from './combat-moves'
export { HZ, LIMIT, ROUND_SECONDS, INTRO_FRAMES, KO_FRAMES, move, skillDelays, type Hit, type Move } from './circuit'

type Maneuver=Attack|'jump'|'dash'|'backdash'
const airSteps=(id:number)=>id===2?2:1
const maxDelay=[36,39,42,45]
const forward=(b:Body)=>b.action==='dash'
const retreat=(b:Body)=>b.action==='backdash'

/** Règles des parties neuves. Les anciennes commandes sont toujours lues
 * par ClassicControls quand un film porte le numéro de règles 1 ou 2. */
export class Combat extends ClassicControls{
  private readonly cpu?:CPU
  private readonly rules:number
  private readonly origins=[0,0]
  private readonly velocities=[0,0]
  private readonly grounded=[true,true]

  constructor(options:CombatOptions){
    super(options)
    this.rules=options.rules??CURRENT_RULES
    if(this.current&&this.mode==='cpu')this.cpu=new CPU(options.seed??0x44f62c8b,this.difficulty)
    this.onReset()
  }
  protected override onReset(){
    if(!this.current)return
    this.cpu?.reset()
    for(const b of this.bodies){
      b.airSteps=airSteps(b.id)
      b.skillMax=maxDelay[b.id]
      b.burst=100
      b.escapeLocked=false
      b.contact=undefined
      b.variant='ground'
    }
  }
  protected override pilot(me:Body,foe:Body){
    return this.cpu?this.cpu.think(me,foe,this.waves):super.pilot(me,foe)
  }

  /** Uniquement au Dojo. Le joueur peut vérifier la commande en attente
   * sans exposer la file de son adversaire pendant une partie. */
  trainingInput(side:Side){
    if(this.mode!=='training')return
    const b=this.bodies[side]
    return {direction:b.movement,queued:b.queue[0]?.key,then:b.queue[1]?.key,more:b.queue.length>2,landing:b.landing,
      canJump:b.contact==='hit'&&launchCancel(b),canExtend:extendable(b)}
  }

  protected override read(i:Side,input:Input){
    if(!this.current)return super.read(i,input)
    readIntent(this.bodies[i],input,this.activeFrame,i!==1||this.mode!=='training',this.rules)
  }

  protected override prepare(){
    if(!this.current)return
    // Les décisions réciproques n'utilisent que les états du début du pas.
    for(const i of sides){
      const b=this.bodies[i],a=this.bodies[opposite(i)]
      this.origins[i]=b.x
      this.velocities[i]=b.vx
      this.grounded[i]=b.onGround
      if(!reeling(a.action)&&a.action!=='block')b.extension=false
      if(b.action==='down'&&b.age>=3&&b.wakeDirection){
        const dir=b.wakeDirection
        setAction(b,'rise',7)
        b.vx=dir*9.5
        b.wakeDirection=0
        b.facing=toward(b,a)
        b.queue=b.queue.filter(c=>!c.tap&&c.key!=='dash')
        this.notify('dash',i,{action:dir===b.facing?'dash':'backdash',escape:true,y:.12})
      }
    }
    const canBurst=(b:Body)=>canEscape(b)&&!!(b.last.guard||b.guardIntent)&&
      b.queue.some(c=>c.key==='dash'&&!c.tap)
    const [a,b]=this.bodies
    const l=canBurst(a),r=canBurst(b)
    if(!l&&!r)return
    this.waves.length=0
    this.freeze=Math.max(this.freeze,4)
    for(const i of sides){
      const p=this.bodies[i],source=i===0?l:r
      p.queue.length=0
      p.facing=toward(p,this.bodies[opposite(i)])
      p.vx=-p.facing*(source?8:12)
      p.vy=p.onGround?0:Math.min(p.vy,-.8)
      p.combo=p.comboTimer=p.comboDamage=0
      p.throwDelay=20
      p.protection=source?13:7
      p.guard=Math.max(p.guard,45)
      p.wakeDirection=0
      setAction(p,source?'parry':'block',source?9:14)
      if(!source)continue
      p.burst=0
      this.stats[i].dashes++
      this.notify('dash',i,{burst:true,air:!p.onGround,action:'backdash'})
    }
  }

  protected override choose(i:Side,c:Command):Maneuver|undefined{
    if(!this.current)return super.choose(i,c)
    const b=this.bodies[i],foe=this.bodies[opposite(i)],a=b.action
    if(!b.onGround){
      const loose=aerial(a)||b.airborneDash&&b.age>=2
      if(c.key==='dash'&&b.airSteps&&
           (aerial(a)||a==='airPunch'&&atImpact(b)||b.airborneDash&&b.age>=5||dart(b)))
        return c.dir===-b.facing?'backdash':'dash'
      if(c.key==='skill'&&!b.skillCooldown&&(loose||a==='airPunch'&&atImpact(b)))return 'skill'
      if(c.key==='light'&&loose)return 'airPunch'
      if(c.key==='heavy'&&(loose||a==='airPunch'&&atImpact(b)))return 'airKick'
      return
    }
    const rush=forward(b),evade=retreat(b)
    const free=neutral(a)||siphon(b)&&b.age>=18||rush&&b.age>=2||evade&&b.age>=6||a==='parry'&&b.age>=2&&!b.protection
    const cancel=atImpact(b),fist=a==='jab'||a==='cross'
    const chain=cancel&&(fist||a==='hook'||a==='kick'||a==='uppercut'||a==='sweep')
    if(c.key==='up'&&(free||rush||evade&&b.age>=5||cancel&&launchCancel(b)&&b.contact==='hit'))return 'jump'
    if(c.key==='dash'){
      if(c.tap&&!neutral(a))return
      // Les deux premières images de préparation du poing acceptent aussi
      // J puis Dash. Aucune relance payante avant que le poing ne touche.
      if(this.rules>=5&&a==='jab'&&b.age<=2&&!b.impulse&&!b.connected&&!c.tap&&!c.low&&
          c.dir!==-b.facing&&!b.last.guard&&
          this.activeFrame-b.lastDash>=6)return 'dash'
      if(extendable(b)&&!c.tap)return 'dash'
      if((neutral(a)||a==='parry'&&!b.protection||rush&&b.age>=6&&c.dir===-b.facing)&&this.activeFrame-b.lastDash>=6)
        return c.dir===-b.facing?'backdash':'dash'
      return
    }
    if(!free&&!cancel)return
    if(c.key==='super'&&b.meter>=100&&(free||chain||(cancel&&a==='skill')))return 'super'
    if(c.key==='skill'&&!b.skillCooldown&&(free||chain))return 'skill'
    if(c.key==='light'){
      if(!free&&!fist&&a!=='hook')return
      if(c.low)return 'uppercut'
      if(a==='jab')return 'cross'
      if(a==='cross')return 'hook'
      if(a==='hook')return 'kick'
      if(runIn(b,foe,c))return
      return 'jab'
    }
    if(c.key==='heavy'&&(free||fist||a==='hook')){
      if(c.low)return 'sweep'
      const reach=.765*cast[b.id].scale+.32*cast[foe.id].body
      const grounded=this.grounded[opposite(i)]
      if(free&&c.dir===b.facing&&Math.abs(b.x-foe.x)<=reach&&grounded&&!foe.throwDelay)return 'throw'
      return 'kick'
    }
  }

  protected override execute(i:Side,action:Maneuver,dir:number,low=false){
    if(!this.current)return super.execute(i,action,dir)
    const b=this.bodies[i],p=cast[b.id],foe=this.bodies[opposite(i)]
    const rush=forward(b),speed=b.vx
    b.parryTime=b.guardIntent=0
    if(action==='jump'){
      const follow=launchCancel(b)
      b.facing=toward(b,foe)
      const chase=this.velocities[opposite(i)]+clamp((foe.x-b.x)*.45,-1,1)
      b.vx=follow&&dir!==-b.facing?chase:dir*5.15*p.speed
      if(rush&&!follow&&dir!==-b.facing)b.vx=b.facing*5.86*p.speed
      b.vy=follow?9.27:9.35
      b.onGround=false
      b.airSteps=airSteps(b.id)
      b.wakeDirection=0
      setAction(b,'jump')
      this.notify('jump',i,{y:0})
    }else if(action==='dash'||action==='backdash'){
      const air=!b.onGround,cancel=extendable(b)
      if(cancel){
        b.extension=true
        gain(b,-dashCost)
      }
      b.facing=toward(b,foe)
      setAction(b,action,air?9:action==='dash'?11:12)
      b.lastDash=this.activeFrame
      if(air){
        b.airborneDash=true
        b.airSteps=Math.max(0,(b.airSteps??0)-1)
        b.vy=clamp(b.vy,-1.3,1.3)
      }
      this.stats[i].dashes++
      this.notify('dash',i,{y:b.y+.09,...(air?{air:true}:{}),...(cancel?{cancel:true}:{})})
    }else{
      const variant=action==='skill'?(!b.onGround?'air':low?'low':'ground'):'ground'
      const data=action==='skill'?special(b.id,variant):move(b.id,action)!
      const quick=action==='jab'?2:action==='cross'||action==='hook'?1:action==='kick'||action==='sweep'?2:0
      setAction(b,action,data.duration-quick)
      if(b.onGround){
        b.vx=0
        if(rush&&action!=='throw'&&action!=='super'&&action!=='skill'){
          b.impulse=clamp(Math.abs(speed),8.6,11.3)*b.facing
        }
      }else if(variant==='air'){
        jumpSpecial(b)
      }else if(this.grounded[opposite(i)]&&b.vy>0){
        // Petit saut offensif. Le premier coup bascule le poids vers l'avant
        // au lieu de passer au-dessus de la tête d'une cible debout.
        b.vy*=.34
        b.vx=clamp(speed,-4.7,4.7)
      }else if(rush)b.vx=clamp(speed,-4.5,4.5)
      if(action==='super'){
        b.meter=0
        this.stats[i].supers++
        this.freeze=Math.max(this.freeze,8)
        this.notify('super',i)
      }else if(action==='skill'){
        b.variant=variant
        b.skillCooldown=b.skillMax
        this.stats[i].specials++
      }
      this.notify('swing',i,variant==='ground'?{}:{variant})
    }
  }
  protected override control(i:Side){
    if(!this.current)return super.control(i)
    const b=this.bodies[i],input=b.last,dir=b.movement
    const a=b.action
    if(b.onGround&&(forward(b)||retreat(b)&&b.age>=5)){
      if(input.guard||b.guardIntent||forward(b)&&dir===-b.facing&&b.age>=2&&!input.dash){
        setAction(b,'idle')
        b.vx=0
      }
    }
    if(!b.landing){
      for(let j=0;j<b.queue.length;j++){
        const c=b.queue[j]
        // Les deux touches de Saut + attaque arrivées juste avant le
        // contact du sol appartiennent au saut à venir.
        if(this.rules>=4&&aerial(b.action)&&c.key!=='up'&&
            b.queue.some(lead=>lead.key==='up'&&lead.stamp===c.stamp))continue
        if(c.afterLight&&b.queue.some((lead,k)=>k<j&&lead.key==='light'))continue
        const action=this.choose(i,c)
        if(!action)continue
        b.queue.splice(j,1)
        if(this.rules>=5&&action==='dash'&&b.action==='jab'&&!b.connected)
          b.queue.unshift({...c,key:'light',remaining:BUFFER+1})
        this.execute(i,action,c.dir,c.low)
        return
      }
      if(b.connected&&input.light&&!input.guard&&
          (a==='jab'||a==='cross')&&b.age>=(a==='jab'?7:9)){
        this.execute(i,a==='jab'?'cross':'hook',dir)
        return
      }
      if(b.contact==='hit'&&input.up&&launchCancel(b)&&b.age>=8){
        this.execute(i,'jump',dir)
        return
      }
    }
    if(!b.onGround){
      if(aerial(b.action))b.airGuard=!!input.guard||dir===-b.facing
      return
    }
    if(neutral(b.action)){
      b.vx=0
      if(input.guard||b.guardIntent&&b.parryTime||input.down&&dir===-b.facing)
        setAction(b,input.down?'lowGuard':'guard')
      else if(input.down)setAction(b,'crouch')
      else if(dir){
        const ahead=dir===b.facing
        setAction(b,ahead?'walk':'back')
        b.vx=dir*(ahead?input.dash?6.24:4.65:3.75)*cast[b.id].speed
      }else setAction(b,'idle')
    }
  }

  protected override motion(i:Side){
    if(!this.current)return super.motion(i)
    const b=this.bodies[i],foe=this.bodies[opposite(i)]
    const data=activeMove(b),p=cast[b.id]
    const facing=b.facing,a=b.action
    const gap=(this.origins[opposite(i)]-b.x)*facing
    b.armored=!!(data?.armor&&!b.armorSpent&&b.age>=data.armor[0]&&b.age<=data.armor[1])
    if(forward(b)||retreat(b)){
      const air=b.airborneDash
      const speed=(forward(b)?air?11.8:10.1:air?-9.2:-7.1)*(.5+.5*p.speed)
      b.vx=facing*speed*(.77+.39*Math.sin(Math.PI*(b.age+.5)/b.duration))
      if(b.onGround&&forward(b)&&gap>0&&gap<1.17)b.vx*=clamp((gap-.8)*2.5,.15,1)
    }
    if(!b.onGround){
      if(aerial(a)){
        const key=b.movement
        if(key){
          b.vx+=clamp(key*5.15*p.speed-b.vx,-.44,.44)
        }else b.vx*=.949
        if(b.vy<=0&&a==='jump')setAction(b,'fall')
      }
      if(b.variant==='air')airImpulse(b,gap)
      b.vy-=GRAVITY/HZ*(b.airborneDash?.28:1)
      b.y+=b.vy/HZ
      if(b.y<=0){
        const fell=b.action==='launch',variant=b.variant
        b.y=0
        b.onGround=true
        b.vy=0
        b.airSteps=airSteps(b.id)
        b.landing=data&&!b.connected?3:1
        if(fell)setAction(b,'down',11)
        else if(variant==='air'&&b.id===3){
          b.age=15
          b.duration=b.connected?25:31
          b.facing=gap<0?facing===1?-1:1:facing
        }else if(b.action!=='block'&&b.action!=='hit'&&b.action!=='parry'){
          if(variant==='air')b.landing=b.contact==='hit'?2:7
          setAction(b,'idle')
        }
        b.vx*=fell?.65:.28
        this.notify('land',i,variant==='air'?{y:0,variant,action:'skill'}:{y:0})
      }
    }else if(data){
      b.vx=0
      if(data.stride){
        const [start,end,distance]=data.stride
        if(b.age>=start&&b.age<=end){
          const n=end-start+1,t=(b.age-start)/n
          b.vx=distance*facing*HZ*.5*(Math.cos(Math.PI*t)-Math.cos(Math.PI*(t+1/n)))
        }
      }
      if(b.impulse&&b.age<=data.hits[0].from){
        const drift=b.impulse*Math.pow(.9,b.age)
        const room=Math.max(0,gap-.91)*HZ
        b.vx+=facing*Math.min(room,Math.abs(drift))
      }
    }else if(!neutral(a)&&!forward(b)&&!retreat(b)){
      if(a==='hit'&&b.vx*facing>0){
        // L'aspiration s'arrête au contact. Elle ne peut pas faire reculer
        // son auteur ni provoquer une traversée au centre du terrain.
        const space=Math.max(0,gap-.46*(p.body+cast[foe.id].body))
        b.vx=facing*Math.min(space*HZ,Math.max(5,space*17))
      }else b.vx*=a==='rise'?.957:.885
    }
    b.x=clamp(b.x+b.vx/HZ,-LIMIT,LIMIT)
  }

  protected override impact(i:Side,source:Attack,hit:Hit,facing:Direction,x:number,y:number):Impact{
    const event=super.impact(i,source,hit,facing,x,y)
    if(!this.current)return event
    const a=this.bodies[i],b=this.bodies[opposite(i)],m=activeMove(b)
    if(b.airGuard&&hit.height!=='throw')event.guard='block'
    if(m&&b.age>m.hits[m.hits.length-1].to&&!b.connected)event.punish=true
    if(a.id===0&&source==='skill'&&!hit.variant&&hit.shot)
      event.hit={...hit,lift:0,push:2.86,stun:23}
    return event
  }

  protected override resolve(event:Impact){
    if(!this.current)return super.resolve(event)
    const i=event.player,a=this.bodies[i],b=this.bodies[opposite(i)]
    super.resolve(event)
    if(trapped(b))b.escapeLocked=event.source==='super'||event.hit.height==='throw'
    if(a.connected&&a.action===event.source&&event.guard!=='parry')a.contact=event.guard==='block'?'block':'hit'
    if(a.id===0&&a.variant==='air'&&a.action==='skill'&&event.guard!=='parry'){
      a.vx=-a.facing*(event.guard==='block'?1.58:2.31)
      a.vy=event.guard==='block'?2.23:4.68
      a.duration=Math.min(a.duration,a.age+9)
    }
    if(event.guard==='none'&&!event.armored){
      // Un Pied qui termine la série laisse toujours la possibilité de
      // garder le prochain Poing. Le Spécial en annulation reste accessible.
      if(event.source==='kick'&&a.combo>=4&&b.action==='hit')b.duration=Math.min(20,b.duration)
      b.wakeDirection=b.movement
      b.queue=b.queue.filter(c=>c.key==='dash'&&!c.tap&&!!b.last.guard)
      if(event.punish)this.events[this.events.length-1].punish=true
    }
  }
}
