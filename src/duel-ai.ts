import {cast} from './data'
import {activeMove,move} from './combat-moves'
import {canEscape} from './defense'
import type {Action,FighterState,Input,Projectile} from './combat-types'
import {Scout,away,blocking,free,grounded,hurt,settings,styles,toward,type Level} from './duel-plan'

type View=ReturnType<Scout['see']>
type Route='body'|'rush'|'air'|'short'
export interface CPUOptions {
  burst?:boolean
  airDash?:boolean
  extension?:boolean
  variations?:boolean
}

/** Le joueur simulé ne reçoit que l'état public. Aucune commande adverse,
 * aucune collision future, pas d'horloge réelle. Une décision rend un masque
 * de touches ordinaire, soumis aux mêmes délais et annulations que le joueur. */
export class CPU {
  private readonly scout:Scout
  private readonly cfg:typeof settings[number]
  private seed:number
  private clock=0
  private held:Input={}
  private until=0
  private lastAction:Action='idle'
  private lastHit=0
  private lastHealth=0
  private hurtCount=0
  private opening=0
  private answer=0
  private threat=-1
  private wave=0
  private breathe=0
  private bait=0
  private next=0
  private finish?:Input
  private route:Route='short'
  private landed=false
  private air=false
  private dashed=false
  private extended=false
  private dashAge=0

  constructor(seed:number,private level:Level,private options:CPUOptions={}){
    this.cfg=settings[level]
    this.scout=new Scout(this.cfg.lag)
    this.seed=seed|0
  }
  reset(){
    this.scout.reset()
    this.clock=this.until=this.lastHit=this.lastHealth=this.hurtCount=this.answer=0
    this.wave=this.breathe=this.bait=this.next=this.dashAge=this.opening=0
    this.held={}
    this.lastAction='idle'
    this.landed=this.air=this.dashed=this.extended=false
    this.threat=-1
    this.route='short'
    this.finish=undefined
  }
  private random(){
    // Les graines voisines produisent elles aussi des entames distinctes.
    let x=this.seed=this.seed+0x9e3779b9|0
    x=Math.imul(x^(x>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return ((x^(x>>>15))>>>0)/4294967296
  }
  private odds(p:number){return this.random()<p}
  private span(min:number,extra:number){return min+Math.floor((extra+1)*this.random())}
  private hold(input:Input,duration:number){
    this.until=this.clock+duration
    this.held=input
    return input
  }

  think(me:FighterState,foe:FighterState,waves:Projectile[]):Input{
    const v=this.scout.see(me,foe,waves)
    const d=this.scout.range(me,v)
    const a=me.action,prev=this.lastAction
    const landed=me.contact==='hit'&&me.comboTimer>this.lastHit
    const damage=me.hp<this.lastHealth
    this.lastAction=a
    this.lastHit=me.comboTimer
    this.lastHealth=me.hp
    this.clock++
    if(this.clock===1)return this.open(me)
    if(me.onGround)this.dashed=false
    if(hurt(a)||grounded(a)){
      this.until=this.answer=this.breathe=this.opening=0
      this.landed=this.air=this.extended=false
      this.finish=undefined
      if(damage)this.hurtCount++
      return this.recover(me,v)
    }
    this.hurtCount=0
    if(a==='block'||a==='parry'){
      this.until=this.breathe=this.opening=0
      this.answer=this.clock+(a==='parry'?23:17)
      if(a==='block'&&me.age===4&&me.guard<=28&&canEscape(me)&&this.options.burst!==false&&this.odds(this.cfg.read))
        return {guard:true,dash:true}
      const double=v.id===2&&v.action==='skill'||v.action==='super'
      if(a==='block'||me.age<3||double&&me.age<9)return {guard:true,down:!!this.held.down}
    }
    if(move(me.id,a)){
      this.until=0
      if(landed){
        this.landed=true
        this.finish=this.confirm(me,d)
        this.next=this.clock+this.span([3,1,0][this.level],[4,3,2][this.level])
      }
      if(this.finish&&this.clock>=this.next){
        const cmd=this.finish
        this.finish=undefined
        return cmd
      }
      return {}
    }
    if(!me.onGround)return this.airborne(me,v,d)
    if(a==='dash'){
      const defense=this.extended?undefined:this.defend(me,v,d)
      if(defense)return defense
      if(me.age<this.dashAge)return {}
      this.dashAge=99
      if(this.extended)return {light:true}
      return this.strike(me,v,d)
    }
    if(!free(a)&&a!=='parry')return {}
    if(move(me.id,prev)||this.air){
      // Le rival ne redémarre jamais une longue série au retour de la
      // précédente. Il reprend sa distance ou surveille la riposte.
      const rest=this.landed?this.cfg.rest:Math.ceil(.5*this.cfg.think)
      this.breathe=this.clock+this.span(rest,this.cfg.think)
      this.landed=this.air=this.extended=false
      this.finish=undefined
      this.answer=this.until=0
    }
    if(hurt(prev)||grounded(prev)){
      const read=this.scout.repeats>=2
      if(read&&me.meter>=100&&d<=2.18&&this.odds(this.cfg.read))return {super:true}
      if(this.level&&read&&this.scout.opening==='jab'&&d<=2.25&&this.odds(this.cfg.read)){
        // Démarrer la défense à la sortie d'étourdissement pour tenter
        // une parade, au risque de subir une saisie si le joueur patiente.
        return this.hold({guard:true},this.span(10,6))
      }
      if(this.odds(this.cfg.guard+(read?.12:-.14))){
        if(this.level&&read&&this.odds(.16))return {dash:true,[away(me)]:true}
        const low=this.scout.opening==='sweep'||v.id===3&&this.scout.opening==='skill'
        return this.hold({guard:true,down:low},this.span(7,11))
      }
    }
    if(prev==='block'&&this.level){
      // Tenter de reprendre le tour en fin de crochet, plus volontiers
      // après plusieurs séries identiques. Une variation peut battre cette
      // lecture, qui reste limitée à l'image retardée.
      const boxing=this.scout.opening==='jab'&&this.scout.repeats>=2
      if((v.action==='hook'||v.action==='kick'&&boxing)&&this.odds(boxing?this.cfg.guard:this.cfg.punish)){
        this.answer=0
        if(d<=this.reach(me,v,'jab')+.17)return {light:true}
        if(d<=this.reach(me,v,'kick'))return {heavy:true}
      }
      const multi=v.action==='jab'||v.action==='cross'||v.action==='super'||v.action==='skill'&&(v.id===1||v.id===2)
      if(multi&&this.odds(this.cfg.guard)&&this.scout.arrival(me,v,d)<=8)return this.hold({guard:true},8)
      const string=v.action==='jab'||v.action==='cross'||v.action==='hook'&&this.scout.repeats>=2
      if(string&&this.odds(this.cfg.guard))return this.hold({guard:true},8)
    }
    const guard=this.defend(me,v,d)
    if(guard)return guard
    if(this.clock<this.until)return this.held
    if(this.clock<this.opening)return this.hold(this.odds(.5)?{guard:true}:{},this.opening-this.clock)
    if(this.clock<this.breathe||grounded(v.action)||v.action==='launch'&&v.vy<0)return this.resetRange(me,d)
    if(this.answer>this.clock){
      this.answer=0
      if(this.odds(this.cfg.punish+(a==='parry'?.13:0))){
        if(this.zoning(v)&&d>2.16&&this.odds(.75))return {up:true,[toward(me)]:true}
        if(d<=this.reach(me,v,'jab')-.16)return {light:true}
        if(d<2.46&&this.level===2&&this.scout.opening==='jab')return this.dash(me,d)
        if(d<this.reach(me,v,'kick'))return {heavy:true}
        if(me.id===1&&!me.skillCooldown&&d<2.63)return {skill:true}
        if(d<3.1)return this.dash(me,d)
      }
    }
    return this.footwork(me,v,d)
  }

  private open(me:FighterState){
    const t=this.span(this.cfg.opening,this.cfg.think)
    this.opening=this.clock+t
    const r=this.random()
    if(r<.25)return this.hold({[away(me)]:true},Math.min(t,13))
    if(r<.53)return this.hold(r<.40?{}:{guard:true},t)
    return this.hold({[toward(me)]:true},Math.min(t,Math.round(17/cast[me.id].speed)))
  }

  private recover(me:FighterState,v:View):Input{
    if(this.options.burst!==false&&canEscape(me)&&
        this.hurtCount>=[4,3,2][this.level]&&me.hp<me.maxHp*[.27,.49,.68][this.level]&&me.age===3){
      if(this.odds([.25,.62,.86][this.level])){
        return {guard:true,dash:true}
      }
    }
    if(me.action==='down'&&me.age===5&&this.odds([.16,.52,.79][this.level])){
      return {[this.odds(.75)?away(me):toward(me)]:true}
    }
    if(this.level&&me.age+3>=me.duration&&this.scout.repeats<2&&v.action!=='throw')
      return {guard:true,down:v.action==='sweep'}
    return {}
  }

  private reach(me:FighterState,v:View,a:'jab'|'kick'|'throw'|'uppercut'){
    const m=move(me.id,a)!
    return m.hits[0].reach*cast[me.id].scale+.32*cast[v.id].body+(a==='throw'?0:m.stride?.[2]??0)
  }

  private zoning(v:View){
    return (v.id===0||v.id===2)&&this.scout.opening==='skill'&&this.scout.repeats>=2
  }

  private defend(me:FighterState,v:View,d:number):Input|undefined{
    const a=v.action
    const attack=activeMove(v)
    const age=v.age+this.scout.lag
    const eta=this.scout.arrival(me,v,d)
    const pattern=this.scout.repeats>=2
    const chance=this.cfg.guard+(pattern?.12:0)
    if(eta<=20&&this.wave<=this.clock){
      this.wave=this.clock+22
      if(this.odds(chance)){
        if(eta>=16&&a!=='super'&&this.odds(.42))return {up:true,[toward(me)]:true}
        return this.hold({guard:true,down:v.id===2&&v.variant==='low'},Math.max(3,eta)+(v.id===2?11:6))
      }
    }
    if(this.threat===this.scout.serial)return
    const repeated=pattern&&this.scout.opening==='jab'
    if((a==='walk'||a==='dash')&&d<(repeated?2.16:1.8)&&this.level){
      this.threat=this.scout.serial
      if(this.clock<this.opening){
        if(this.odds(this.cfg.read*.75))return this.hold({guard:true},this.span(8,7))
        return
      }
      if(repeated&&this.odds(this.cfg.read)){
        if(a==='walk'&&d>=1.59&&d<=1.92)return {light:true}
        if(a==='walk'&&d>1.92)return {heavy:true}
        return this.hold({guard:true},this.span(10,6))
      }
      if(this.odds(this.cfg.read*.42)){
        if(this.odds(.43)&&d<this.reach(me,v,'jab')+.25)return {light:true}
        return this.hold({guard:true},this.span(7,7))
      }
    }else if(!v.onGround&&!hurt(a)&&d<1.78&&v.y>.15){
      this.threat=this.scout.serial
      if(this.odds(chance)){
        if(d<1.5&&this.odds(.66))return {down:true,light:true}
        return this.hold({guard:true},this.span(12,9))
      }
    }else if(attack){
      const h=attack.hits.find(hit=>!hit.shot&&age<=hit.to)
      if(!h||d>h.reach*cast[v.id].scale+.58+(attack.stride?.[2]??0))return
      this.threat=this.scout.serial
      if(this.odds(chance)){
        if(h.height==='throw')return {up:true}
        const down=h.height==='low'&&this.odds([.38,.69,.94][this.level])
        return this.hold({guard:true,down},Math.max(6,h.to-age+4))
      }
    }
  }

  private resetRange(me:FighterState,d:number){
    const t=this.span(6,7)
    if(d<1.76&&Math.abs(me.x)<3.41&&this.odds(.71))return this.hold({[away(me)]:true},t)
    if(d>2.65&&this.odds(.56))return this.hold({[toward(me)]:true},t)
    return this.hold(this.odds(this.cfg.guard)?{guard:true}:{},t)
  }

  private dash(me:FighterState,d:number){
    this.dashAge=Math.max(2,Math.min(10,Math.round((d-1.42)/(.165*cast[me.id].speed))))
    return {dash:true,[toward(me)]:true}
  }

  private footwork(me:FighterState,v:View,d:number):Input{
    const style=styles[me.id]
    const t=this.span(this.cfg.think,8)
    const repeats=this.scout.repeats
    const predictable=repeats>=2&&this.odds(this.cfg.read)
    const pressing=this.scout.advanceTime>=6
    const guarding=this.scout.guardTime>=10
    if(this.zoning(v)&&d>2.14&&this.odds(this.cfg.read))return {up:true,[toward(me)]:true}
    if(predictable&&this.scout.opening==='jab'&&!this.scout.advancing&&!guarding){
      // Un poing jeté à l'arrêt se punit hors de portée. En avançant,
      // l'adversaire peut au contraire intercepter ce coup de pied.
      if(me.meter>=100&&d<2.1)return {super:true}
      if(d>1.57&&d<=this.reach(me,v,'kick'))return {heavy:true}
      if(d>1.66&&!me.skillCooldown&&(me.id!==1||d<=2.68))return {skill:true}
      if(d>1.91)return this.hold({[toward(me)]:true},Math.max(3,Math.round((d-1.79)*13)))
    }
    if(this.clock>=this.bait&&!guarding&&d<2.7){
      if(predictable||this.odds(style.feint+(pressing?.18:0))){
        this.bait=this.clock+this.span(39,30)
        if(this.scout.opening==='throw'&&predictable)return {up:true}
        if(this.level&&predictable&&this.scout.opening==='jab'&&d<2.34){
          if(d<1.59)return {light:true}
          if(d<=this.reach(me,v,'kick')+.1)return {heavy:true}
        }
        if(d>1.47&&d<2.34&&predictable&&this.scout.opening==='jab')return this.dash(me,d)
        if(d<1.65&&this.odds(.19))return {dash:true,[away(me)]:true}
        const down=this.scout.opening==='sweep'||v.id===3&&this.scout.opening==='skill'
        return this.hold({guard:true,down},this.span(7,9))
      }
    }
    if(!this.level&&this.odds(.21))return this.hold({},t)
    if(!me.skillCooldown&&this.options.variations!==false&&v.onGround&&this.level){
      // Distance et garde proviennent de l'image retardée, comme pour les
      // coups normaux. Une feinte ou un saut tardif peut faire rater la prise.
      const useful=me.id===0?d>1.55&&d<2.86&&v.action!=='lowGuard':
        me.id===1?d>1.83&&d<2.72:
        me.id===2?d>2.43&&v.action!=='lowGuard':guarding&&d<1.96
      if(useful&&this.odds(guarding?.44:style.skill*.5))return {down:true,skill:true}
    }
    if(d<=style.range+.20||d<=1.84&&pressing)return this.strike(me,v,d)
    const ranged=me.id===0||me.id===2
    if(!me.skillCooldown&&(ranged||d<(me.id===1?2.77:2.44))&&this.odds(style.skill))return {skill:true}
    if(d<3.4&&this.odds(style.jump+(guarding?.12:0)))return {up:true,[toward(me)]:true}
    if(d>2.08&&d<3.43&&this.odds(style.dash))return this.dash(me,d)
    const walk=Math.round((d-style.range)*60/(4.65*cast[me.id].speed))
    return this.hold({[toward(me)]:true},Math.min(t,Math.max(4,walk)))
  }

  private strike(me:FighterState,v:View,d:number):Input{
    const style=styles[me.id]
    const guarded=blocking(v.action)||this.scout.guardTime>=8
    if(this.scout.repeats>=2&&this.scout.opening==='jab'&&this.odds(this.cfg.read)){
      if(me.meter>=100&&this.level)return {super:true}
      if(me.id===3&&!me.skillCooldown&&d>1.3)return {skill:true}
      return d<(me.action==='dash'?1.91:1.6)?{light:true}:{heavy:true}
    }
    if(guarded&&this.level){
      if(d<=this.reach(me,v,'throw')&&this.odds(.66))return {heavy:true,[toward(me)]:true}
      if(v.action!=='lowGuard'&&this.odds(.57))return {down:true,heavy:true}
      if(this.odds(.33))return {up:true}
    }
    if(me.meter>=100&&this.odds(me.hp<me.maxHp*.27?.48:.12))return {super:true}
    if(!me.skillCooldown&&this.odds(style.skill*.38))return {skill:true}
    if(d>this.reach(me,v,'jab'))return {heavy:true,down:this.odds(.23)}
    if(this.odds(style.jab))return {light:true}
    if(d<=this.reach(me,v,'throw')&&this.odds(style.throw))return {heavy:true,[toward(me)]:true}
    if(this.odds(.3))return {light:true,down:true}
    return {heavy:true,down:this.odds(.48)}
  }

  private airborne(me:FighterState,v:View,d:number):Input{
    this.air=true
    if(this.route==='air'&&this.landed&&me.action==='jump')return {light:true}
    if(this.zoning(v)&&d>1.55&&v.action==='skill'&&me.y<1.5)return {guard:true,[toward(me)]:true}
    if(this.level&&this.options.variations!==false&&!me.skillCooldown&&me.age>=4&&me.y>.52&&me.vy>-4.5){
      const reach=me.id===0?d>1.15&&d<2.52:me.id===1?d<2.62&&me.y<1.02:
        me.id===2?d>1.54&&d<3.36:d<1.95
      if(reach&&this.odds(me.id===2?.14:.075))return {skill:true}
    }
    if(!this.dashed&&this.options.airDash!==false&&me.airSteps&&me.age>=4&&me.vy>-.5&&d>1.98&&
        this.odds(me.id===2?.22:.075)){
      this.dashed=true
      return {dash:true,[toward(me)]:true}
    }
    if(d<1.82&&(me.vy<.6||me.action==='dash'&&me.age>=2)&&me.y<1.41){
      return this.odds(.73)?{heavy:true}:{light:true}
    }
    if(move(v.id,v.action)&&d<1.9&&me.vy<0)return {guard:true}
    return d>1.12?{[toward(me)]:true}:{}
  }

  private confirm(me:FighterState,d:number):Input|undefined{
    const a=me.action
    if(a==='jab'&&!this.extended){
      if(!this.odds(this.cfg.confirm)){
        this.route='short'
        return
      }
      if(!this.level)this.route='short'
      else if(this.odds(styles[me.id].air))this.route='air'
      else if(this.odds(me.id===1?.59:.16))this.route='rush'
      else this.route='body'
    }
    if(a==='uppercut'||a==='skill'&&me.variant==='low'&&(me.id===3||me.id===0&&me.age>=14)){
      if(this.route!=='air'&&!this.odds(this.cfg.confirm))return
      this.route='air'
      return {up:true}
    }
    if(a==='airPunch'||a==='hook')return {heavy:true}
    if(a==='jab'||a==='cross'){
      if(this.route==='short'&&a==='cross')return
      if(this.route==='rush'&&!me.skillCooldown)return {skill:true}
      return {light:true,down:this.route==='air'&&a==='cross'}
    }
    if(a==='skill'||a==='kick'){
      if(me.meter>=100&&d<2.48&&this.odds(this.cfg.confirm))return {super:true}
      if(a==='kick'&&this.level===2&&!this.extended&&this.options.extension!==false&&me.meter>=25&&me.meter<100&&me.combo<=4&&this.odds(me.id===0?.48:.25)){
        this.extended=true
        this.dashAge=2
        return {dash:true,[toward(me)]:true}
      }
      if(a==='kick'&&!me.skillCooldown&&this.odds(this.cfg.confirm))return {skill:true}
    }
  }
}
