import * as T from 'three'
import type {FighterState} from './combat'
import type {Performer} from './performer'
import type {Space} from './effects-space'
import {clamp,INK,noise,WHITE,type Paint} from './effects-style'

/** Fenêtres des gestes des clips, y compris les rappels de la même main.
 * 0 et 1 sont les mains proche et éloignée, 2 et 3 sont les chevilles. */
function weight(f:FighterState,j:number){
  const n=f.age
  switch(f.action){
    case 'jab':case 'airPunch':return j===1&&n<=6?.62:0
    case 'cross':return j===0&&n<=7?.84:0
    case 'hook':return j===1&&n>=2&&n<=10?1.06:0
    case 'uppercut':return j===0&&n>=2&&n<=12?1.17:0
    case 'throw':return j<2&&n>=2&&n<=13?.64:0
    case 'airKick':return j===3&&n<=11?1.18:0
    case 'kick':return j===3&&n>=3&&n<=13?1.24:0
    case 'sweep':return j===3&&n>=1&&n<=11?1:0
    case 'skill':
      if(f.variant==='air'){
        if(f.onGround)return 0
        if(f.id===2)return j===1&&n<8?.72:0
        if(f.id===1)return 0
        return j===3&&n>=3?(f.id===0?.71:.96):0
      }
      if(f.variant==='low'){
        if(f.id===0)return j===3&&n>=4&&n<=10?.76:j===0&&n>=11&&n<=17?1.09:0
        if(f.id===1)return j<2&&n>=11&&n<=16?.57:0
        if(f.id===2)return j===1&&n>=4&&n<=11?.84:0
        return j<2&&n>=7&&n<=19?1.02:0
      }
      if(f.id===0)return j<2&&n>=7&&n<=14?1:0
      if(f.id===1)return (j===1&&n>=2&&n<=10)||(j===0&&n>=10&&n<=18)?1.26:0
      if(f.id===2)return (j===1&&n>=3&&n<=9)||(j===0&&n>=9&&n<=16)?.94:0
      return j===0&&n>=6&&n<=20?n>=13?1.57:1:0
    case 'super':
      if(f.id===0)return j===0&&n>=4&&n<=11?1.55:j===3&&n>=11&&n<=19?1.65:j===1&&n>=20&&n<=29?1.94:0
      if(f.id===1)return (j===1&&n>=4&&n<=15)||(j===0&&n>=15&&n<=23)?1.6:j<2&&n>=25&&n<=33?1.75:0
      if(f.id===2)return (j===1&&((n>=4&&n<=10)||(n>=15&&n<=20)))||(j===0&&n>=9&&n<=15)||j<2&&n>=21&&n<=27?1.14:0
      return j<2&&n>=4&&n<=20?n>=12?(j===0?1.5:.94):.9:0
    default:return 0
  }
}
function cubic(a:number,b:number,c:number,d:number,u:number){
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
}
class Ribbon {
  private knots=Array.from({length:12},()=>new T.Vector3())
  private age=new Float64Array(12)
  private n=0
  private samples=Array.from({length:56},()=>({x:0,y:0,z:0,nx:0,ny:0,w:0,u:0,visible:1}))
  private power=0
  private stroke=0
  private variant=0
  private drawing=false
  reset(){this.n=0;this.drawing=false;this.power=0;this.stroke=this.variant=0}
  update(space:Space|undefined,p:Paint,joint:T.Vector3,w:number,dt:number,stroke:number,hammer:boolean,variant:number){
    const age=this.age,q=this.knots
    const life=.075+.056*this.power
    // L'âge part de zéro à chaque échantillon, indépendamment de la durée
    // du replay et de l'instant auquel on a commencé à reconstruire le geste.
    for(let i=0;i<this.n;i++)age[i]+=dt
    while(this.n&&age[0]>life){
      q.push(q.shift()!)
      age.copyWithin(0,1)
      this.n--
    }
    if(w){
      // La descente des poings d'Oni traverse plus de deux mètres en deux
      // pas de combat. À 30 Hz c'est un seul segment du ruban.
      if(!this.drawing||this.stroke!==stroke||this.n&&q[this.n-1].distanceToSquared(joint)>16)this.n=0
      this.stroke=stroke
      this.variant=variant
      this.power=w
      if(this.n===0||q[this.n-1].distanceToSquared(joint)>.001){
        if(this.n===q.length){
          q.push(q.shift()!)
          age.copyWithin(0,1)
          this.n--
        }
        q[this.n].copy(joint)
        age[this.n++]=0
      }
    }
    this.drawing=w>0
    if(!space||this.n<2)return
    const fade=clamp(1-age[this.n-1]/life)
    if(!fade)return
    // Reparamétrage par longueur pour éviter tout saut d'épaisseur pendant
    // l'arrêt sur image et au passage d'un geste lent à la frappe.
    const S=this.samples
    let dist=0,m=0
    for(let i=0;i<this.n-1;i++){
      const a=q[Math.max(0,i-1)],b=q[i],c=q[i+1],d=q[Math.min(this.n-1,i+2)]
      const parts=space.reduced&&(!hammer||b.y-c.y<.46)?2:b.distanceToSquared(c)>.14?5:3
      for(let j=i?1:0;j<=parts;j++){
        const f=j/parts,s=S[m],prev=S[m-1]
        s.x=cubic(a.x,b.x,c.x,d.x,f)
        s.y=cubic(a.y,b.y,c.y,d.y,f)
        s.z=cubic(a.z,b.z,c.z,d.z,f)
        // À cadence basse, reconstituer la courbe au-dessus de l'épaule
        // si les deux poses échantillonnées sont la levée et l'impact au sol.
        if(hammer&&b.y-c.y>1.3){
          const arc=Math.sin(f*Math.PI)
          s.x+=(c.x-b.x)*.32*arc
          s.y+=(b.y-c.y)*.19*arc
        }
        if(m)dist+=Math.hypot(s.x-prev.x,s.y-prev.y,.5*(s.z-prev.z))
        s.u=dist
        m++
      }
    }
    if(dist<.055)return
    const power=this.power*(space.reduced?.58:1)*clamp(dist*2.35)
    let nx=0,ny=0
    for(let i=0;i<m;i++){
      const v=S[i],a=S[Math.max(0,i-1)],b=S[Math.min(m-1,i+1)]
      const x=a.y-b.y,y=b.x-a.x,len=Math.hypot(x,y)
      if(len>.001){
        const scale=(x*nx+y*ny<0?-1:1)/len
        nx=x*scale;ny=y*scale
      }
      const u=v.u/=dist
      v.nx=nx;v.ny=ny
      v.visible=space.headroom(v.x,v.y,v.z)
      v.w=.104*power*(.1+u*.78+Math.sin(u*Math.PI)*.49)*fade*(.22+.78*v.visible)
      if(hammer)v.visible*=space.clearance(v.x,v.y,v.z)
    }
    const alpha=fade*(space.reduced?.68:.96)
    for(let l=0;l<(space.reduced?3:8);l++){
      space.start()
      const c=l===0?p.deep:l===1?p.body:l===2?p.core:l===3?WHITE:l===4?p.accent:l===6?INK:p.light
      const inner=l===1?p.light:l===6?p.deep:c
      const a=alpha*(l===0?.8:l===1?.93:l===5?.82:1)
      for(let i=0;i<m;i++){
        const v=S[i],u=v.u
        const spaceOut=Math.sin(u*Math.PI)
        const offset=l===2?.52-.51*spaceOut:l===3?.62-.55*spaceOut:l===4?1.36-.79*u:l===5?-.46-1.11*spaceOut:l===6?1.14+.62*spaceOut:l===7?-.37-.89*u:0
        const radius=l===0?1.13:l===1?.86:l===2?.24:l===3?.072:l===4?.083:l===5?.12:.071
        const r=v.w,e=(offset+radius)*r,f=(offset-radius)*r
        const k=a*v.visible*clamp(u*2.83)*(l>3?spaceOut:1)
        space.edge(v.x+v.nx*e,v.y+v.ny*e,v.z,v.x+v.nx*f,v.y+v.ny*f,v.z,c,k,inner,k*(l===1?.84:l===0?.26:1))
      }
    }
    if(space.reduced)return
    // Petits éclats de matière le long du geste, dans le sens de l'élan.
    for(let i=1;i<m-1;i+=2){
      const v=S[i],a=S[i-1]
      const r=v.w*(.89+noise(this.variant+i)*1.62)*(i%4===1?-1:1)
      const x=v.x+r*v.nx,y=v.y+r*v.ny
      const w=.013*power*fade*v.visible
      space.triangle(x,y,v.z,x+v.nx*w,y+v.ny*w,v.z,a.x+r*v.nx,a.y+r*v.ny,a.z,i%3?p.core:INK,alpha,p.body,.16*alpha)
    }
  }
}

export class Trails {
  private ribbons=Array.from({length:4},()=>new Ribbon())
  private lastAge=-1
  private previous=''
  private stroke=0
  joints=Array.from({length:4},()=>new T.Vector3())
  reset(){
    for(const r of this.ribbons)r.reset()
    this.previous=''
    this.lastAge=-1
    this.stroke=0
    for(const j of this.joints)j.set(0,0,0)
  }
  update(space:Space|undefined,f:FighterState,actor:Performer,p:Paint,dt:number,frame:number){
    if(f.action!==this.previous||f.age<this.lastAge)this.stroke=frame
    this.previous=f.action
    this.lastAge=f.age
    const j=actor.joints
    // Le début du Super peut précéder la fenêtre des poses reconstruites.
    // L'éclat des rubans dépend du mouvement et du membre, jamais du nombre
    // de gestes déjà vus ou de l'image à laquelle la pose a été réactivée.
    const seed=127*f.id+23*f.action.charCodeAt(1)
    for(let i=0;i<4;i++){
      const joint=this.joints[i]
      actor.root.localToWorld(joint.copy(i<2?j.hands[i]:j.feet[i-2]))
      this.ribbons[i].update(space,p,joint,weight(f,i),dt,this.stroke,f.id===3&&(f.action==='super'||f.action==='skill'),seed+i*41)
    }
  }
}
