import {Vector3} from 'three'
import type {Combat} from './combat'
import type {Performer} from './performer'
import type {Space} from './effects-space'
import type {Trails} from './effects-trails'
import {clamp,noise,out,TAU,type Burst} from './effects-style'

type Mark={x:number,z:number,dir:number,seed:number,t:number,power:number,slide:boolean,pressure:number}
const floor=.009
const lifespan=[.61,1.31,.84,1.06]
const mass=[.94,1.12,.88,1.23]
const ground=[
  [0x37172c,0xfe8869,0xffdeb1],
  [0x271336,0xc979c3,0xffd0e9],
  [0x073448,0x6ad8ce,0xdcfff1],
  [0x142953,0x8dbbf7,0xf5ffff]
]

// Le talon est échantillonné lorsque l'animation a été posée. Ce qui se
// détache reste à cet endroit même si le combattant change de sens.
export class Footfalls {
  private marks:Mark[]=[]
  private start=[NaN,NaN]
  private head=new Vector3()
  private hips=new Vector3()
  constructor(private surface:number){}
  /** Une poussière conserve le point d'appui où elle est née. */
  get lifetime(){return lifespan[this.surface]}
  clear(){
    this.marks.length=0
    this.start.fill(NaN)
  }
  private touch(x:number,z:number,dir:number,power:number,seed:number,slide=false,pressure=0){
    if(this.marks.length===6)this.marks.shift()
    this.marks.push({x,z,dir,seed,t:0,power,slide,pressure})
  }
  /** Le premier pied se verrouille quatre images avant la fin de la course
   * et de l'esquive. Une interruption ou un mur peuvent annuler le freinage. */
  private brake(c:Combat,hands:Trails[],posed:boolean){
    for(let i=0;i<2;i++){
      if(!Number.isFinite(this.start[i]))continue
      const f=c.fighters[i]
      if(f.action!=='dash'&&f.action!=='backdash'){this.start[i]=NaN;continue}
      if(f.age<f.duration-4)continue
      const d=f.action==='dash'?f.facing:-f.facing
      const travel=(f.x-this.start[i])*d
      this.start[i]=NaN
      if(!posed||travel<.08)continue
      const [, ,near,far]=hands[i].joints
      const foot=near.x*d>far.x*d?near:far
      if(foot.y>.30)continue
      const force=mass[f.id]*(f.action==='dash'?.74:.67)*clamp(.17+travel*.72)
      this.touch(foot.x,foot.z,d,force,(c.frame+2)*421+i*151,true,force)
    }
  }
  /** Sur une chute à plat, le dos et le bassin percutent le sol avant les
   * semelles. La vague sort par les bords de la capuche et du vêtement. */
  private drop(b:Burst,actor:Performer){
    const world=actor.root.matrixWorld
    const head=this.head.copy(actor.joints.head).applyMatrix4(world)
    const hips=this.hips.copy(actor.bind[0]).applyMatrix4(actor.bones[0]).applyMatrix4(world)
    const d=head.x<hips.x?-1:1
    const power=mass[b.id]*(b.action==='ko'?1.29:1.12)
    this.touch(head.x+.091*d,head.z+.047,d,power,b.seed,false,1.25*power)
    this.touch(hips.x-.234*d,hips.z+.22,-d,power*.94,b.seed+211,false,1.11*power)
  }
  update(s:Space|undefined,bursts:Burst[],hands:Trails[],team:Performer[],c:Combat,dt:number,reduced:boolean,posed:boolean){
    if(reduced){this.clear();return}
    const life=lifespan[this.surface]
    for(const mark of this.marks)mark.t+=dt
    while(this.marks.length&&this.marks[0].t>life)this.marks.shift()
    for(const b of bursts){
      if(!b.fresh)continue
      if(b.type==='quake'){
        this.touch(b.x,.04,b.dir,b.size*.88,b.seed)
        this.touch(b.x,-.05,-b.dir,b.size*.77,b.seed+539)
        continue
      }
      if(b.type==='dash'){
        if(b.air||b.burst){this.start[b.side]=NaN;continue}
        this.start[b.side]=b.x
      }
      if(!posed||b.type!=='jump'&&b.type!=='dash'&&b.type!=='land')continue
      if(b.type==='land'&&(b.action==='down'||b.action==='ko')){
        this.drop(b,team[b.side])
        continue
      }
      const [, ,near,far]=hands[b.side].joints
      const rear=near.x*b.dir<far.x*b.dir?near:far
      if(b.type==='dash'){
        this.touch(rear.x,rear.z,-b.dir,1,b.seed,true)
      }else{
        const power=b.type==='jump'?.64:Math.min(1,.82*mass[b.id])
        for(const foot of [near,far]){
          if(foot.y>.46&&b.type==='land')continue
          this.touch(foot.x,foot.z,foot===rear?-b.dir:b.dir,power,b.seed+(foot===near?0:211),false,b.type==='land'?power:0)
        }
      }
    }
    this.brake(c,hands,posed)
    if(!s)return
    const draw=surfaces[this.surface]
    for(const mark of this.marks){
      if(mark.pressure)press(s,mark,this.surface)
      const u=mark.t/life
      draw(s,mark,mark.pressure>1?u*(2-u):u)
    }
  }
}

// Une ombre courte sous l'appui et trois traits tangents au sol. Le rayon
// de freinage varie avec la course réellement parcourue, même en coin.
function press(s:Space,m:Mark,place:number){
  const {x,z,dir,seed,pressure:p}=m
  const u=m.t/(p>1?.328:.236)
  if(u>=1)return
  const [ink,mid,tip]=ground[place]
  const h=1-u,a=clamp(1.63*h)
  const k=m.slide?clamp(p*1.27):1
  const rx=.164*k+.615*p*out(u),rz=.107*k+.38*p*out(u)
  if(p>1)s.arc(x-.167*dir,.012,z-.13,.45*p,0,0,TAU,1,ink,0,0,.32*p,false,ink,.68*a,2)
  s.arc(x,.013,z,dir*rx,0,-1.23,3.35,.67,ink,.44*a,0,rz,true,ink,.11*a,4)
  for(let j=0;j<3;j++){
    const theta=-1.24+j*1.22+.24*noise(seed+j)
    const length=.72+.5*noise(seed+j*5)
    const spread=j===0?.97:j===1?1.15:1.06
    s.arc(x,.018,z,dir*rx*spread,0,theta,length,.34*h,mid,.79*a,0,rz*spread,true,mid,0,4)
    s.arc(x,.021,z,dir*(rx+.04)*spread,0,theta-.037,length,.132*h,tip,.96*a,0,(rz+.021)*spread,true,tip,.48*a,4)
  }
  for(let i=0;i<(m.slide?3:5);i++){
    const key=seed+13*i,theta=(noise(key)*1.51-.69)*Math.PI
    const x0=x+dir*rx*.59,z0=z+rz*Math.sin(theta)
    const x1=x+dir*rx*(1.15+.54*noise(key+4))
    const z1=z+(z0-z)*1.34
    const y=.023+h*p*(.026+.11*noise(key+6))
    s.triangle(x0,.017,z0,x0+.15*dir,.019,z0+.033,x1,y,z1,mid,.6*a,tip,.29*a)
    s.triangle(x0,.021,z0,x0+.15*dir,.025,z0+.033,x1,y+.017,z1,tip,.75*a,tip,.11*a)
  }
}

// Deux facettes autour d'une nervure qui tourne quand la particule bascule.
function blade(s:Space,x:number,y:number,z:number,w:number,h:number,l:number,a:number,dark:number,light:number){
  const u=x-w,v=y-h
  s.triangle(u,v,z,x-h*.49,y+w*.49,z,x+w,y+h,z+l,dark,a,light,a*.79)
  s.triangle(u,v,z,x+h*.32,y-w*.32,z,x+w,y+h,z+l,light,a,light,a*.87)
}
function graze(s:Space,m:Mark,u:number,ink:number,edge:number){
  if(u>.84||m.pressure>1)return
  const a=clamp(2.4*(.84-u)),len=m.dir*m.power*(.24+.38*out(u*2))*(m.slide?1.26:1)
  for(let i=0;i<3;i++){
    const z=m.z+(i-1)*.063,x=m.x+noise(m.seed+i)*len*.37
    s.triangle(x,floor,z-.028,x,floor,z+.026,x+len,floor,z,ink,a*.45,ink,0)
    s.triangle(x,floor,z+.026,x,floor,z+.043,x+len*.92,floor,z+.031,edge,a*.46,edge,0)
  }
}
function steel(s:Space,m:Mark,u:number){
  const {x,z,dir,power,seed}=m
  graze(s,m,u,0x23152d,0xffd697)
  for(let i=0;i<9;i++){
    const n=seed+29*i,r=noise(n),t=u*(1+.67*noise(n+1))
    if(t>=1)continue
    const a=clamp(1.7*(1-t))
    const dx=dir*(.12+power*(.35+.75*r)*out(t*.69))
    const dz=(noise(n+2)-.5)*power*.81
    const height=power*(.079+.32*noise(n+3))
    // Après le premier choc, les copeaux glissent en rebondissant.
    const k=t<.63?t/.63:(t-.63)/.37
    const y=.016+4*k*(1-k)*height*(t<.63?1:.186)
    const w=dir*(.033+.117*noise(n+4))*a
    const px=x+dx,pz=z+dz*t,dy=(1-2*k)*height*(t<.63?.44:.12)
    s.triangle(px,y-.015*a,pz,px,y+.015*a,pz,px-w*1.72,y-dy,pz,0xffdb65,a,0xff5221,.14*a)
    s.triangle(px,y-.009*a,pz,px,y+.009*a,pz,px+w*.38,y+dy*.39,pz,0xfffce9,a,0xffe6a3,.57*a)
  }
}
function cherry(s:Space,m:Mark,u:number){
  const {x,z,dir,power,seed}=m
  for(let i=0;i<9;i++){
    const n=seed+i*41,a=noise(n)*TAU
    const v=clamp(u*(1.18+noise(n+3)*1.44))
    const reach=power*(.267+.742*noise(n+1)),t=out(v)
    const theta=v*(2.9+noise(n+4)*8.8)+a
    const px=x+dir*reach*t+.079*Math.cos(theta)
    const pz=z+Math.sin(a)*t*.566*power+.104*Math.sin(theta)
    const h=power*(.085+.43*noise(n+2))
    const y=.016+4*v*(1-v)*h
    const w=(.042+.034*noise(n+6))*clamp(2.61*(1-u))
    const dx=w*Math.cos(theta),dy=w*Math.sin(theta)*(1-v)
    const tz=w*Math.sin(theta)*v*1.73
    if(v>.72)s.triangle(px-w,floor,pz-.024,px+w,floor,pz-.031,px+tz,floor,pz+.042,0x200b39,.39*(1-u))
    blade(s,px,y,pz,dx,dy,tz,clamp((1-u)*3.2),0xe73372,i%2?0xffbdd3:0xff87a8)
  }
}
function coolant(s:Space,m:Mark,u:number){
  const {x,z,dir,power,seed}=m
  const reach=power*(.087+.551*out(u*.74))
  const fade=1-u
  for(let j=0;j<3;j++){
    const a=j*TAU/3+.41*noise(j+seed)
    s.arc(x,floor,z,reach,0,a,1.86,.19*fade,0xd1ffec,.83*fade,0,reach*.83,true,0x138f9a,.31*fade,4)
  }
  for(let i=0;i<8;i++){
    const n=seed+53*i,v=u*(1.41+noise(n)*1.82)
    if(v>=1)continue
    const w=.039+.019*noise(n+4),k=(noise(n+3)-.5)*1.64
    const h=(.15+.347*noise(n+2))*power
    const dx=dir*(.127+.57*noise(n+1))*power
    const px=x+dx*(v+.08),pz=z+k*v*.54,py=.016+4*v*(1-v)*h
    const a=clamp(3.62*(1-v))
    if(v<.54){
      const size=w*(1-v),x0=x+dx*.13,z0=z+k*.062
      s.triangle(x0-size*2,floor,z0,x0+size*2,floor,z0,px,py*.78,pz,0x3fabb3,.58*a,0xd4fff6,.67*a)
    }
    blade(s,px,py,pz,w*dir*.53,w*(.5-v)*3.34,.016,a,0x36a5c5,0xeaffff)
  }
}
function powder(s:Space,m:Mark,u:number){
  const {x,z,dir,power,seed}=m
  graze(s,m,u,0x16274a,0xe2ffff)
  for(let i=0;i<11;i++){
    const n=seed+71*i,v=u*(1.16+.86*noise(n))
    if(v>=1)continue
    const a=clamp((1-v)*2.24),w=(.036+noise(n+1)*.085)*a
    const dx=(.17+.724*noise(n+2))*dir*power
    const px=x+dx*out(v)+v*v*.251,pz=z+(noise(n+3)-.5)*.795
    const y=.019+4*v*(1-v)*(.039+.277*noise(n+4))*power
    blade(s,px,y,pz,w,-w*.251,w*.48,.86*a,0x5ca7dc,0xf3ffff)
    s.triangle(px-w*.62,y-w*.129,pz,px+w*.74,y-w*.45,pz,px-w*1.65,y-w*.72,pz-.081,0x92d6ff,.7*a,0xc1f4ff,0)
  }
}
const surfaces=[steel,cherry,coolant,powder]
