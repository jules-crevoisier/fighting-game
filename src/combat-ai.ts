import {cast} from './data'
import {move} from './combat-moves'
import {Tactics} from './combat-plan'
import type {Dummy,FighterState,Input,Projectile} from './combat-types'

/** Pas d'horloge ni de Math.random. Le même flux d'entrées reproduit le même duel. */
export class Rival {
  private remaining=0
  private count=0
  private held:Input={}
  private bait=0
  private seen=0
  private retry=0
  private guardAfterHit=0
  private repeatedJabs=0
  private seed:number
  private readonly tactics?:Tactics
  constructor(seed:number,private difficulty:0|1|2,legacy=false) {
    this.seed=seed|0 || 0x7abace01
    // Les replays v1 et le niveau d'initiation conservent le pilote d'origine.
    if(!legacy&&difficulty)this.tactics=new Tactics(this.seed,difficulty===2)
  }
  private random(){
    let x=this.seed
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5
    this.seed=x
    return (x>>>0)/4294967296
  }
  reset(){
    this.remaining=this.count=this.bait=this.seen=this.retry=0
    this.guardAfterHit=this.repeatedJabs=0
    this.held={}
    this.tactics?.reset()
  }
  private intent(input:Input,duration:number){
    this.remaining=duration
    this.held=input
    return input
  }
  practice(dummy:Dummy,me:FighterState,foe:FighterState):Input{
    if(dummy!=='react') this.guardAfterHit=0
    switch(dummy){
      case 'guard': return {guard:true}
      case 'crouch': return {guard:true,down:true}
      case 'jump': return {up:me.onGround}
      case 'react': {
        if(['hit','launch','block','stun'].includes(me.action)) this.guardAfterHit=40
        if(this.guardAfterHit>0){ this.guardAfterHit--; return {guard:true} }
        return {}
      }
      case 'attack': {
        if(Math.abs(me.x-foe.x)>1.24){
          this.count=0
          return {[me.facing===1?'right':'left']:true}
        }
        const d=this.count++%104
        // Une ouverture rapide, puis une attaque plus lente à interrompre.
        // Le mannequin ne renouvelle jamais le geste sur maintien.
        return d<4?{light:true}:d===7?{heavy:true}:{}
      }
      default:return {}
    }
  }
  think(me:FighterState,foe:FighterState,shots:Projectile[]):Input{
    const basic=this.approach(me,foe,shots)
    return this.tactics?.think(me,foe,shots,basic)??basic
  }
  /** Pilotage d'origine. Le flux aléatoire doit rester identique pour les replays v1. */
  private approach(me:FighterState,foe:FighterState,shots:Projectile[]):Input{
    const difficulty=this.difficulty
    const dist=Math.abs(me.x-foe.x)
    const forward=me.facing===1?'right':'left'
    const away=me.facing===1?'left':'right'
    const profile=me.id
    const reach=cast[profile].scale
    const ready=me.skillCooldown===0
    const action=me.action
    const attacking=move(foe.id,foe.action)
    const age=foe.age
    if(foe.action==='jab'&&age===1) this.repeatedJabs=Math.min(4,this.repeatedJabs+1)
    if(attacking&&age===1&&!['jab','cross','hook'].includes(foe.action)) this.repeatedJabs=0
    const dangerous=(attacking&&attacking.hits.some(h=>!h.shot&&age<=h.to&&h.reach+.59>dist))||
      shots.some(p=>p.owner===0 && (p.x-me.x)*p.vx<0 && Math.abs(me.x-p.x)<1.86)
    this.seen=dangerous?this.seen+1:0
    this.retry--
    this.bait--
    const helpless=action==='hit'||action==='stun'||action==='launch'||action==='down'||action==='rise'
    if(helpless) {
      this.remaining=0
      if(action==='rise'&&me.age>7&&difficulty>0) return {guard:true}
      return {}
    }
    const foeDown=foe.action==='down'||foe.action==='rise'
    const inAir=!me.onGround
    const readingJab=difficulty>0&&this.repeatedJabs>=3&&foe.action==='jab'
    if(!inAir && this.retry<0 && this.seen===(readingJab?4:[14,8,4][difficulty])){
      this.retry=[34,24,16][difficulty]
      if(this.random()<(readingJab?.84:[.21,.56,.79][difficulty])){
        if(foe.action==='throw') return this.intent({up:true,[away]:true},7)
        if(foe.y>.52&&dist<1.38&&this.random()<.54) return this.intent({light:true,down:true},5)
        const low=(foe.action==='sweep'||(foe.id===3&&foe.action==='skill'))&&this.random()<[.25,.57,.86][difficulty]
        return this.intent({guard:true,down:low},[17,15,12][difficulty])
      }
    }
    // Pendant une intention, les boutons sont tenus comme au pouce.
    if(--this.remaining>0) return this.held
    const mix=this.random()
    const waiting=[26,14,9][difficulty]+Math.floor(6*this.random())
    const desperate=me.hp/me.maxHp<.34
    const defending=['guard','lowGuard','block','back'].includes(foe.action)
    if(inAir){
      if(dist<1.88 && me.y<1.3 && (me.vy<.8||foe.y>.38)) return this.intent(mix<.63?{heavy:true}:{light:true},7)
      return this.intent({[forward]:true},6)
    }
    // Pas de nouvelle décision sur chaque image d'une attaque ou d'une projection.
    if(action==='jab'||action==='cross'||action==='hook'||action==='kick'||action==='uppercut'){
      const hit=me.combo>0&&me.comboTimer>48
      if(hit&&me.meter>=100&&mix<[.2,.64,.91][difficulty]) return this.intent({super:true},5)
      if(hit&&action==='uppercut'&&difficulty>0) return this.intent({up:true,[forward]:true},8)
      if((action==='jab'||action==='cross')&&mix>.33) return this.intent({light:true},9)
      if(hit&&ready&&difficulty>0) return this.intent({skill:true},6)
      return this.intent({},5)
    }
    if(move(profile,action)||action==='dash'||action==='backdash') return this.intent({},3)
    if(!foeDown && me.meter>=100 && dist<(profile===2?3.5:2.1) && mix<(desperate?.85:.46)){
      return this.intent({super:true},8)
    }
    if(!foeDown&&foe.y>.48&&dist<1.38 && mix<[.3,.64,.86][difficulty]) return this.intent({light:true,down:true},9)
    if(difficulty===0&&mix<.22) return this.intent({},26)
    if(dist>1.41*reach || foeDown){
      if(!foeDown&&ready&&mix<(profile===2?.55:profile===0?.35:.23)&&
          (profile===0||profile===2||dist<(profile===1?2.54:2.25))) return this.intent({skill:true},waiting)
      if(foeDown&&dist<1.5) return this.intent({[away]:true},10)
      if(!foeDown&&mix>.81&&dist<3.25) return this.intent({[forward]:true,up:true},15)
      if(dist>2.12&&mix>.54) return this.intent({[forward]:true,dash:true},10)
      return this.intent({[forward]:true},Math.min(waiting,Math.max(5,Math.round((dist-1.11)*19))))
    }
    if(defending&&difficulty>0){
      if(dist<1.04&&mix<.64) return this.intent({heavy:true,[forward]:true},9)
      if(mix<.42&&foe.action!=='lowGuard') return this.intent({down:true,heavy:true},11)
      if(mix>.71) return this.intent({[forward]:true,up:true},14)
    }
    if(this.bait<0&&mix>.83) {
      this.bait=76
      return this.intent(mix>.94?{dash:true,[away]:true}:{guard:true},waiting)
    }
    if(ready&&mix<.18) return this.intent({skill:true},waiting)
    if(mix<.37) return this.intent({heavy:true,down:mix<.26},waiting)
    if(mix<.51&&profile!==2) return this.intent({[forward]:true,heavy:true},waiting)
    if(mix<.71||difficulty===2) return this.intent({light:true},[10,20,14][difficulty])
    return this.intent({[away]:true},waiting)
  }
}
