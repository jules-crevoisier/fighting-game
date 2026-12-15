import * as T from 'three'
import type {Combat,CombatEvent,Side} from './combat'
import type {Performer} from './performer'
import {accent} from './dyes'
import {motion} from './motions'

// Hauteur du cadre en mètres au niveau du masque, écart latéral de la
// caméra, hauteur relative des yeux et angle de roulis par combattant.
const cuts=[
  {height:1.22,yaw:.601,raise:-.069,eye:-.014,roll:-.041},
  {height:1.35,yaw:.566,raise:.016,eye:-.039,roll:.032},
  {height:1.29,yaw:.652,raise:.038,eye:.013,roll:-.056},
  {height:1.66,yaw:.551,raise:-.064,eye:-.009,roll:.041}
]

/** L'annonce est un plan autonome pendant le gel déjà décidé par Combat.
 * Le cadre de jeu est calculé derrière lui, sans modifier la poursuite de
 * caméra. Sa reprise au premier pas actif ne dépend pas de la cadence GPU. */
export class Signature {
  private used=0
  private start=-1
  private side:Side=0
  private head=new T.Vector3()
  private focus=new T.Vector3()
  private color=new T.Color()
  private light=new T.Vector3()
  private restoreLight?:T.Vector3
  private restoreTint?:T.Color
  private restorePower=0
  private lit?:Performer
  private hidden?:T.Object3D
  rewind(used:number){
    this.restore()
    this.used=used
    this.start=-1
  }
  event(e:CombatEvent,c:Combat,blocked:boolean){
    if(e.type==='round'||e.type==='ko'||e.type==='end')this.start=-1
    if(e.type!=='super')return
    const i=e.player,actor=c.fighters[i],other=c.fighters[1-i]
    this.start=-1
    if(blocked||c.mode==='training'||c.phase!=='fight'||c.freeze<=0)return
    if(actor.action!=='super'||other.action==='super'||this.used&(1<<i))return
    this.used|=1<<i
    this.side=i
    this.start=c.frame
  }
  frame(camera:T.PerspectiveCamera,c:Combat,team:Performer[],blocked:boolean){
    if(this.start<0)return
    const n=c.frame-this.start,i=this.side,f=c.fighters[i]
    if(blocked||c.phase!=='fight'||c.freeze<=0||n<0||n>=8||
      f.action!=='super'||f.age!==0||c.fighters[1-i].action==='super'){
      this.start=-1
      return
    }
    const actor=team[i],z=cuts[f.id],face=f.facing
    const u=n/7,k=u*(2-u)
    // Au sortir d'un enchaînement, le coude de l'adversaire et la pose de
    // transition précédente peuvent masquer les yeux. Ce plan part de la
    // clé du Super et laisse le raccord vers les clés actives à Animator.
    const uMat=actor.mat.uniforms
    const {x:time,y:wind}=uMat.motion.value
    const pose=motion(f,time+i*.56,c.fighters[1-i])
    // Les accessoires lumineux sont ancrés aux mains. Plier les coudes
    // ramène le tracé sonore et les deux anneaux au-dessus des commandes.
    if(f.id===2){
      pose.far=[.664+.082*k,.799+.06*k,.003]
      pose.fp=[.417,-.722,-.618]
      pose.head=[.021+.068*k,.681+.108*k,.082-.127*k]
    }else if(f.id===3){
      pose.near=[-.407-.077*k,.676+.095*k,.545]
      pose.far=[.869+.043*k,.721+.106*k,-.045]
      pose.head=[.139-.094*k,.765-.029*k,-.153+.04*k]
    }
    actor.duelPose(pose,time,wind*actor.lead,face)
    const opponent=team[1-i].root
    if(opponent.visible){
      this.hidden=opponent
      opponent.visible=false
    }
    const yaw=face*(z.yaw+.138*k)
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const h=z.height*(1.094-.126*k)*Math.max(1,1.654/camera.aspect)
    const d=h/(2*Math.tan(camera.fov*Math.PI/360))
    const x=face*h*Math.min(.162,camera.aspect*.087)
    const focus=this.focus.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld)
    this.head.copy(focus)
    focus.x+=x*cs;focus.y+=z.eye*h;focus.z-=x*sn
    camera.position.set(focus.x+d*sn,focus.y+(z.raise-.033*k)*d,focus.z+d*cs)
    camera.lookAt(focus)
    camera.rotation.z+=face*z.roll*(1.17-.37*k)
    // La lumière suit la livrée puis restitue les valeurs de l'arène, y
    // compris si l'image suivante est une pause ou un changement de mode.
    this.lit=actor
    this.restoreLight=uMat.keyLight.value
    this.restoreTint=uMat.tint.value
    this.restorePower=uMat.amb.value
    uMat.keyLight.value=this.light.set(face*(.41-.33*k),.536,.768)
    uMat.tint.value=this.color.set(accent(actor.index,actor.skin))
    uMat.amb.value=.93+.138*k
    return {head:this.head,pose,side:i}
  }
  restore(){
    if(this.hidden){this.hidden.visible=true;this.hidden=undefined}
    if(!this.lit)return
    const u=this.lit.mat.uniforms
    u.keyLight.value=this.restoreLight
    u.tint.value=this.restoreTint
    u.amb.value=this.restorePower
    this.lit=undefined
  }
}
