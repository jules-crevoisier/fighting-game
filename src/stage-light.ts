import * as T from 'three'
import {Batch,canvas,glow,seed,sin,texture,type Built,type Update} from './stage-kit'
import type {Combat,CombatEvent} from './combat'
import {preferences} from './preferences'
import {Relay} from './stage-relay'

const clamp=(n:number)=>Math.max(0,Math.min(1,n))
type Lamp={x:number,y:number,z:number,radius:number,height:number,color:string,power:number,energy:T.Vector3}

// Répartir les sources de la piste entre les deux flancs du personnage.
// La largeur du mélange évite un saut lorsque le masque dépasse une lampe.
// Les coordonnées et la puissance sont celles de la scène à cet instant.
const gain=[1.16,1.58,1.89,1.6]
function grade(v:T.Vector3,index:number){
  v.multiplyScalar(gain[index]/(1+.58*Math.max(v.x,v.y,v.z)))
  if(index===0)v.z*=1.62
  if(index===1)v.z*=1.54
  if(index===2)v.x*=1.26
  // La neige diffuse la lumière du ciel entre les balises orange.
  if(index===3){v.x*=.65;v.y+=.126;v.z+=.31}
}
export function lightSides(lamps:Lamp[],index:number,p:T.Vector3,left:T.Vector3,right:T.Vector3){
  left.setScalar(0)
  right.setScalar(0)
  for(const l of lamps){
    if(l.power<=0)continue
    const dx=l.x-p.x,dy=l.y-1.05-p.y
    const side=.5+.5*dx/Math.sqrt(dx*dx+.54)
    // Fenêtres de l'Express, panneaux d'alarme et veilleuses du quai.
    let scale=1
    if(index===0&&l.z<-8)scale=2.16
    if(index===2)scale=l.y<1?.73:l.x>1?3.2:1.75
    const factor=l.power*scale/(1+.24*dx*dx+.23*dy*dy+.065*l.z*l.z)
    left.addScaledVector(l.energy,factor*(1-side))
    right.addScaledVector(l.energy,factor*side)
  }
  grade(left,index)
  grade(right,index)
}

/** Une onde par choc significatif. Les accessoires de chaque quartier lisent
 * le passage de l'onde à leur position dans la scène. Ils suivent l'horloge
 * de la caméra et ne changent jamais l'état de la simulation. */
export class Impulse {
  readonly relay=new Relay()
  private start=0
  private pending=0
  private strength=0
  private origin=0
  private side=1
  age=8
  wash=0
  gust=0
  readonly lamps:Lamp[]=[]
  rewind(){
    this.start=this.pending=this.strength=this.origin=0
    this.side=1
    this.age=8
    this.wash=this.gust=0
  }
  lamp(x:number,y:number,z:number,radius:number,height:number,color:string,power:number){
    const c=new T.Color(color).convertLinearToSRGB()
    const energy=new T.Vector3(c.r*c.r,c.g*c.g,c.b*c.b)
      .multiplyScalar((.52+radius)*(.12+.88*Math.min(1,y*1.35)))
    const light={x,y,z,radius,height,color,power,energy}
    this.lamps.push(light)
    return light
  }
  event(e:CombatEvent,c:Combat){
    if(e.type==='round'||preferences.reduced){
      this.rewind()
      return
    }
    const force=e.type==='ko'?1:e.type==='super'?.55:e.type==='break'?.63:e.type==='parry'?.38:
      e.type==='hit'?Math.min(.86,.06+e.damage*.0037+(e.counter?.086:0)):0
    if(force<.22||force<this.pending||force<this.wash*.74)return
    this.pending=force
    this.origin=e.x
    this.side=c.fighters[e.player].facing
  }
  update(time:number){
    if(this.pending){
      this.start=time
      this.strength=this.pending
      this.pending=0
    }
    this.age=Math.max(0,time-this.start)
    if(this.age>=1.8||preferences.reduced)this.strength=0
    const t=this.age
    this.wash=this.strength*clamp(23*t)*Math.exp(-4.3*t)
    this.gust=this.side*this.strength*Math.exp(-3.87*t)*sin(11*t)
  }
  at(x:number,z:number){
    if(!this.strength)return 0
    const lag=Math.hypot(x-this.origin,z)*.042
    const t=this.age-lag
    return t>0?this.strength*clamp(19*t)*Math.exp(-4.8*t):0
  }
}

/** Reflets des sources lumineuses dans le sol. La droite joignant la caméra
 * à la source virtuelle sous les dalles coupe le plateau au centre du reflet.
 * Les traînées s'allongent en vue rasante et se déplacent lors d'une orbite. */
export function reflections({root,motion}:Built):Update|undefined{
  const lamps=motion.lamps
  if(!lamps.length)return
  const c=canvas(128,256),rnd=seed(5231)
  glow(c,64,126,64,125,'#ffffff8e')
  glow(c,63,138,29,93,'#ffffff72')
  for(let i=0;i<320;i++){
    const y=rnd(1,255),edge=1-Math.abs(128-y)/128
    const w=rnd(3,36)*(.39+.61*edge),x=64+rnd(-24,24)
    c.globalAlpha=edge*rnd(.2,.8)
    c.fillStyle=i%4?'#ffffff':'#ffffff98'
    c.fillRect(x-w,y,w*1.82,rnd(.5,2.4))
  }
  c.globalCompositeOperation='destination-out'
  for(let i=0;i<74;i++){
    c.globalAlpha=rnd(.16,.83)
    c.fillRect(0,rnd(0,256),128,rnd(1,3))
  }
  const b=new Batch()
  for(const light of lamps)b.face(0,0,0,1,1,light.color)
  const f=b.build(root,'Lueurs au sol',texture(c),'glow')
  f.frustumCulled=false
  const geo=f.geometry,pos=geo.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const rgb=geo.getAttribute('color'),rgba=new T.BufferAttribute(new Float32Array(rgb.count*4),4)
  for(let i=0;i<rgb.count;i++)rgba.setXYZW(i,rgb.getX(i),rgb.getY(i),rgb.getZ(i),0)
  geo.setAttribute('color',rgba.setUsage(T.DynamicDrawUsage))
  f.renderOrder=3
  const y=-.007
  const last=new T.Vector3(NaN,NaN,NaN)
  let frozen=false,activated=false
  return (time,camera)=>{
    const eye=camera.position
    if(preferences.reduced&&frozen&&last.equals(eye)&&activated===motion.relay.active)return
    activated=motion.relay.active
    last.copy(eye)
    frozen=preferences.reduced
    for(let i=0;i<lamps.length;i++){
      const l=lamps[i],k=(eye.y-y)/(eye.y+l.y-2*y),dx=l.x-eye.x,dz=l.z-eye.z
      const x=eye.x+dx*k,z=eye.z+dz*k
      const clip=clamp((8-Math.abs(x))*.6)*clamp((z+3.1)*1.15)*clamp((4.4-z)*1.3)
      const dist=Math.hypot(dx,dz)||.01
      const length=Math.min(1.54,Math.max(0,z+3.21),Math.max(0,4.52-z),.34+k*l.height*dist/(eye.y+l.y+.02))
      const half=l.radius*(.66+.48*k)
      const ux=dx/dist,uz=dz/dist
      const vx=half*uz,vz=-half*ux,wx=length*ux,wz=length*uz
      const j=4*i
      pos.setXYZ(j,x-vx-wx,y,z-vz-wz)
      pos.setXYZ(j+1,x+vx-wx,y,z+vz-wz)
      pos.setXYZ(j+2,x+vx+wx,y,z+vz+wz)
      pos.setXYZ(j+3,x-vx+wx,y,z-vz+wz)
      const alpha=clip*l.power*(.78+.04*sin(2*time+i)+.78*motion.at(l.x,l.z))
      for(let v=0;v<4;v++)rgba.setW(j+v,alpha)
    }
    pos.needsUpdate=rgba.needsUpdate=true
  }
}
