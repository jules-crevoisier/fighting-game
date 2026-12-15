import {cast} from './data'
import {move} from './combat-moves'
import type {Action,FighterState,Input,Projectile} from './combat-types'

const standing=(a:Action)=>a==='walk'||a==='back'||a==='guard'||a==='lowGuard'||a==='crouch'||a==='idle'
const guarding=(a:Action)=>a==='guard'||a==='lowGuard'||a==='back'
type Route='body'|'rush'|'air'|'none'

/** Décisions à partir des gestes visibles. Le pilote ne consulte ni les touches
 * adverses, ni la file d'attente, ni les résultats des collisions à venir. */
export class Tactics {
  private seed:number
  private opening:Action='idle'
  private repeats=0
  private memory=0
  private reaction=0
  private defend=0
  private low=false
  private punish=0
  private closeIn=0
  private route:Route='none'
  private next?:Input
  private last:Input={}

  constructor(seed:number,private expert:boolean){
    // Tirages séparés des décisions de placement du pilote de base.
    this.seed=(seed^0x21c19a5f)||0xda0ce1
  }
  reset(){
    this.opening='idle'
    this.memory=this.repeats=this.reaction=this.defend=this.punish=this.closeIn=0
    this.low=false
    this.route='none'
    this.last={}
    this.next=undefined
  }
  private random(){
    this.seed=Math.imul(this.seed,1664525)+1013904223|0
    return (this.seed>>>0)/4294967296
  }
  think(me:FighterState,foe:FighterState,shots:Projectile[],basic:Input):Input {
    const input=this.decide(me,foe,shots)??basic
    this.last=input
    return input
  }

  private decide(me:FighterState,foe:FighterState,shots:Projectile[]):Input|undefined {
    const a=me.action,b=foe.action,expert=this.expert
    const dist=Math.abs(me.x-foe.x)
    const forward=me.facing===1?'right':'left'
    const attack=move(foe.id,b)
    if(--this.memory<=0)this.repeats=0
    if(foe.age===1&&attack&&b!=='cross'&&b!=='hook'&&b!=='airKick'&&b!=='airPunch'){
      this.repeats=b===this.opening?Math.min(4,this.repeats+1):1
      this.opening=b
      this.memory=139
    }
    const predictable=this.repeats>=2
    --this.punish
    --this.reaction
    --this.closeIn
    --this.defend
    if(a==='hit'||a==='launch'||a==='down'||a==='stun'){
      this.defend=this.punish=this.closeIn=0
      this.next=undefined
      this.route='none'
      return
    }
    if(a==='block'||a==='parry'){
      // Ne pas rendre la main entre les deux frappes d'un spécial.
      this.punish=a==='parry'?23:17
      this.closeIn=0
      if(a==='block')return {guard:true,down:this.low}
    }
    if(a==='rise'&&me.age<8)return
    if(this.next){
      const command=this.next
      this.next=undefined
      return command
    }
    if(a==='jump'&&this.route==='air'&&me.age===1&&b==='launch')return {light:true}
    if(!standing(a)&&a!=='rise'&&a!=='parry'){
      // Un contact confirmé précède chaque annulation. Aucun enchaînement
      // automatique si le coup rate ou rencontre la garde.
      // L'avancement du moteur a déjà débité le premier pas hors gel.
      if(me.combo>0&&foe.age===1&&(b==='hit'||b==='launch'))return this.confirm(me,dist)
      // Une annulation déjà prévue attend son contact. Un changement d'avis
      // prématuré laisserait deux boutons concurrents dans la file d'entrées.
      if(this.route!=='none'&&me.age<=(move(me.id,a)?.hits[0].to??0))return {}
      return
    }
    if(a==='parry'&&me.age<2)return
    this.route='none'
    // La frappe d'Oni arme lentement sa main. Si la garde basse a déjà été
    // choisie, la garder jusqu'au contact au lieu de la lâcher à mi-geste.
    if(b==='skill'&&foe.id===3&&foe.age<=21&&dist<2.73&&a==='lowGuard'){
      this.low=true
      return {guard:true,down:true}
    }
    const shot=attack?.hits[0].shot
    let eta=Infinity
    // Préparation visible d'une onde, puis position de l'onde en vol. Le
    // pilote ne devine jamais l'entrée du joueur avant le début du geste.
    if(attack&&shot&&foe.age>=(expert?4:8)){
      const radius=.32*cast[me.id].body
      for(const h of attack.hits){
        if(h.from<foe.age)continue
        const space=Math.max(0,dist-h.reach*cast[foe.id].scale-h.radius-radius)
        eta=Math.min(eta,h.from-foe.age+Math.ceil(space*60/h.shot))
      }
    }
    for(const p of shots)if(p.owner===0&&(p.x-me.x)*p.vx<0){
      const space=Math.abs(p.x-me.x)-p.radius-.32*cast[me.id].body
      eta=Math.min(eta,Math.ceil(space*60/Math.abs(p.vx)))
    }
    // Une seule décision par menace. Une erreur de lecture reste punissable.
    if(foe.id===0&&eta>=24&&eta<=29&&a!=='rise'&&this.reaction<=0){
      // En avançant, la rencontre se fait plus tôt que l'estimation au sol.
      // Un saut tardif retomberait sur le projectile à hauteur des chevilles.
      this.reaction=6
      if(this.random()<(expert?.53:.18)){
        this.defend=0
        return {up:true,[forward]:true}
      }
    }else if(eta<=20&&this.reaction<=0){
      this.reaction=21
      const chance=expert?(predictable?.94:.71):(predictable?.53:.23)
      if(this.random()<chance){
        this.low=false
        this.defend=eta+(foe.id===2?10:4)
      }
    }else if(predictable&&attack&&!shot&&this.reaction<=0&&foe.age>=(expert?4:8)){
      const h=attack.hits[0]
      if(h.to>=foe.age&&dist<h.reach*cast[foe.id].scale+.66){
        this.reaction=17
        if(this.random()<(expert?.81:.37)){
          if(h.height==='throw')return {up:true}
          this.low=h.height==='low'
          this.defend=Math.max(4,h.from-foe.age+4)
        }
      }
    }
    if(this.defend>0)return {guard:true,down:this.low}
    if(a==='rise')return
    if(this.punish>0&&eta>8&&b!=='down'&&b!=='rise'){
      this.punish=0
      if(this.random()<(expert?.84:.31)){
        const scale=cast[me.id].scale
        const reach=1.1*scale+.32*cast[foe.id].body
        if(dist<=reach){
          if(guarding(b)&&dist<1)return {heavy:true,[forward]:true}
          return {light:true}
        }
        if(me.meter>=100&&dist<2.1)return {super:true}
        if(dist<1.46*scale+.32*cast[foe.id].body)return {heavy:true}
        if(me.id===1&&!me.skillCooldown&&dist<2.72)return {skill:true}
        this.closeIn=15
        return {dash:true,[forward]:true}
      }
    }
    if(this.closeIn>0&&eta>8){
      if(dist>1.3)return {[forward]:true}
      this.closeIn=0
      if(guarding(b))return {heavy:true,down:dist>1,[forward]:true}
      return {light:true}
    }
  }

  /** Les gants rapides de Kiba privilégient les séries longues, Smog annule
   * volontiers en charge, Echo cherche le bonus aérien et Oni finit au pied. */
  private confirm(me:FighterState,dist:number):Input|undefined {
    const id=me.id,a=me.action
    if(a==='jab'){
      const roll=this.random()
      if(roll>(this.expert?.67:.19))this.route='none'
      else if(this.random()<[.23,.14,.67,.11][id])this.route='air'
      else if(id===1&&this.random()<.55)this.route='rush'
      else this.route='body'
    }else if(a==='uppercut'&&this.random()<(this.expert?.82:.31))this.route='air'
    if(this.route==='none')return
    const power=me.meter>=100,ready=!me.skillCooldown
    if(a==='uppercut')return {up:true}
    if(a==='airPunch'||a==='hook')return {heavy:true}
    if(a==='kick'||a==='skill'){
      if(power&&dist<2.48)return {super:true}
      if(a==='kick'&&ready)return {skill:true}
      return
    }
    if(a!=='jab'&&a!=='cross')return
    if(this.route==='rush'&&ready)return {skill:true}
    const command={light:true,down:this.route==='air'}
    // Même contrainte de relâchement qu'au clavier ou sur l'écran tactile.
    if(this.last.light){
      this.next=command
      return {}
    }
    return command
  }
}
