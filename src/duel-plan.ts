import {cast} from './data'
import {activeMove,move} from './combat-moves'
import type {Action,FighterState,Projectile} from './combat-types'

export type Level=0|1|2
export const free=(a:Action)=>a==='idle'||a==='guard'||a==='lowGuard'||a==='walk'||a==='back'||a==='crouch'
export const blocking=(a:Action)=>a==='guard'||a==='lowGuard'||a==='block'||a==='back'
export const grounded=(a:Action)=>a==='down'||a==='rise'
export const hurt=(a:Action)=>a==='stun'||a==='hit'||a==='launch'
export const toward=(f:FighterState)=>f.facing===1?'right':'left'
export const away=(f:FighterState)=>f.facing===1?'left':'right'

/** Préférences à distance comparable. Un profil n'obtient aucun bonus de jeu. */
export const styles=[
  // Kiba aime provoquer un coup dans le vide puis revenir dans les gants.
  {range:1.20,jab:.64,throw:.29,dash:.42,jump:.14,skill:.30,air:.25,feint:.26},
  // Smog avance derrière sa charge et varie avec la saisie.
  {range:1.26,jab:.58,throw:.50,dash:.28,jump:.15,skill:.48,air:.12,feint:.13},
  // Echo joue plus loin, change d'étage et privilégie la poursuite aérienne.
  {range:1.47,jab:.62,throw:.19,dash:.28,jump:.34,skill:.49,air:.72,feint:.28},
  // Oni marche, profite de son allonge au pied et cherche le bas avec armure.
  {range:1.56,jab:.38,throw:.46,dash:.18,jump:.10,skill:.44,air:.14,feint:.16}
] as const

/** Délais en images de simulation hors arrêt sur impact. */
export const settings=[
  {lag:20,opening:33,think:25,rest:40,guard:.29,punish:.15,confirm:.28,read:.18},
  {lag:13,opening:19,think:13,rest:22,guard:.61,punish:.50,confirm:.58,read:.52},
  {lag: 8,opening:11,think: 7,rest:12,guard:.84,punish:.85,confirm:.90,read:.82}
] as const

type View=Pick<FighterState,'id'|'action'|'age'|'x'|'y'|'vx'|'vy'|'onGround'|'variant'> & {
  waveX:number
  waveVX:number
  waveRadius:number
}
function snapshot(f:FighterState):View{
  return {id:f.id,x:f.x,y:0,vx:0,vy:0,action:'idle',age:0,onGround:true,waveX:0,waveVX:0,waveRadius:0}
}

/** Une image de rétine ne garde que les gestes et déplacements visibles.
 * Copier les valeurs est important : Combat réemploie les mêmes objets. */
export class Scout {
  private history:View[]=[]
  private index=0
  private last:Action='idle'
  private age=0
  private forget=0
  private approach=0
  opening:Action='idle'
  advancing=false
  repeats=0
  serial=0
  guardTime=0
  advanceTime=0
  constructor(readonly lag:number){}

  reset(){
    this.history=[]
    this.index=this.age=this.forget=this.repeats=this.serial=this.guardTime=this.advanceTime=0
    this.approach=0
    this.advancing=false
    this.last=this.opening='idle'
  }

  see(me:FighterState,foe:FighterState,waves:Projectile[]){
    // Au signal, seule la place de départ des combattants est connue.
    if(!this.history.length)this.history=Array.from({length:this.lag+1},()=>snapshot(foe))
    const now=this.history[this.index]
    now.action=foe.action
    now.variant=now.action==='skill'?foe.variant:undefined
    now.age=foe.age
    now.onGround=foe.onGround
    now.x=foe.x
    now.y=foe.y
    now.vx=foe.vx
    now.vy=foe.vy
    now.waveVX=0
    for(const p of waves){
      if(p.owner!==0||(me.x-p.x)*p.vx<=0)continue
      if(now.waveVX&&Math.abs(now.waveX-me.x)<=Math.abs(p.x-me.x))continue
      now.waveX=p.x
      now.waveVX=p.vx
      now.waveRadius=p.radius
    }
    this.index=(this.index+1)%this.history.length
    const view=this.history[this.index]
    const b=view.action
    if(this.forget>0&&--this.forget===0)this.repeats=0
    if(b==='walk'||b==='dash')this.approach=12
    else if(this.approach>0)this.approach--
    if(b!==this.last||view.age<this.age){
      this.serial++
      // Un crochet fait partie de la série déjà ouverte au poing.
      // Recommencer au poing juste après un crochet est une nouvelle
      // ouverture, même quand les deux poses se suivent sans arrêt.
      const continuation=b!=='jab'&&move(view.id,this.last)&&this.last!==b
      if((move(view.id,b)&&!continuation&&b!=='cross'&&b!=='hook'&&view.onGround)||b==='jump'){
        this.repeats=b===this.opening?Math.min(5,this.repeats+1):1
        this.opening=b
        this.advancing=this.approach>0
        this.forget=180
      }
    }
    this.last=b
    this.age=view.age
    this.guardTime=blocking(b)?Math.min(90,this.guardTime+1):Math.max(0,this.guardTime-3)
    this.advanceTime=b==='walk'||b==='dash'?Math.min(60,this.advanceTime+1):Math.max(0,this.advanceTime-2)
    return view
  }

  /** Extrapolation bornée d'un mouvement déjà vu. L'adversaire qui s'arrête,
   * change de sens ou interrompt une attaque peut ainsi tromper le pilote. */
  range(me:FighterState,view:View){
    const moving=view.action==='walk'||view.action==='back'||view.action==='dash'||!view.onGround
    const step=moving?Math.max(-.74,Math.min(.74,view.vx*this.lag/60)):0
    return Math.abs(me.x-view.x-step)
  }
  /** Première arrivée plausible, calculée depuis l'image retardée. */
  arrival(me:FighterState,v:View,dist:number){
    const width=.32*cast[me.id].body
    let eta=Infinity
    if(v.waveVX){
      const dx=(me.x-v.waveX)*Math.sign(v.waveVX)-width-v.waveRadius
      const t=dx*60/Math.abs(v.waveVX)-this.lag
      if(t>=-3)eta=Math.ceil(t)
    }
    const attack=activeMove(v)
    if(attack){
      const age=v.age+this.lag
      for(const h of attack.hits){
        if(!h.shot||h.from<v.age)continue
        const reach=h.reach*cast[v.id].scale+width+h.radius
        const t=h.from-age+Math.ceil(Math.max(0,dist-reach)*60/h.shot)
        if(t>=-3)eta=Math.min(eta,t)
      }
    }
    return eta
  }
}
