import type {Combat,CombatEvent} from './combat'
import {closingStrike} from './effects-finale'
import {clamp,mix} from './mesh'

// Les deux axes sont exprimés relativement à l'attaquant. Le signe est
// reconstruit au déclenchement, même si les joueurs ont croisé leurs places.
const cuts=[
  {yaw:.286,tilt:-.58,roll:-.039,late:-.172,finalY:.028,bank:.044,push:.188},
  {yaw:.222,tilt:-.23,roll:.026,late:.313,finalY:-.288,bank:-.046,push:.146},
  {yaw:.267,tilt:.212,roll:-.051,late:-.117,finalY:.262,bank:.03,push:.154},
  {yaw:.266,tilt:-.747,roll:.034,late:.104,finalY:.706,bank:-.035,push:.179}
]
const curve=(t:number)=>{t=clamp(t);return t*t*(3-2*t)}
type Shot={x:number,y:number,offset:number,yaw:number,roll:number,height:number}

export class Lens{
  private first=0
  private last=0
  private focus=0
  private target=0
  private dir=1
  private cut=cuts[0]
  private side=0
  private shared=false
  private out:Shot={x:0,y:0,offset:0,yaw:0,roll:0,height:0}
  reset(){
    this.first=this.last=this.focus=this.target=0
    this.shared=false
  }
  on(e:CombatEvent,c:Combat){
    const who=e.player,f=c.fighters[who],other=c.fighters[1-who]
    if(e.type==='super'){
      this.shared=other.action==='super'&&other.age<3
      this.side=who
      this.first=.489
      this.cut=cuts[f.id]
      this.dir=f.facing
      this.last=0
    }
    const finish=e.type==='hit'&&e.action==='super'&&(closingStrike(f,other)||c.phase==='ko')
    if(finish){
      this.side=who
      this.last=.466
      this.focus=e.x;this.target=e.y
      this.dir=f.facing
      this.cut=cuts[f.id]
      this.first=0
    }
    if(e.type==='ko')this.first=0
  }
  frame(c:Combat,dt:number,x:number,y:number,h:number,w:number,reduce:boolean){
    const o=this.out
    o.x=x;o.y=y;o.height=h;o.offset=o.yaw=o.roll=0
    const a=this.first,b=this.last
    this.first=Math.max(0,a-dt)
    this.last=Math.max(0,b-dt)
    if(reduce||a+b===0)return o
    const f=c.fighters[this.side],other=c.fighters[1-this.side]
    const span=Math.abs(f.x-other.x)
    // Pendant le gel de départ on avance vers le masque. Au retour, le
    // couloir de jeu est de nouveau dégagé pour lire la distance de frappe.
    const charge=curve((.501-a)/.104)*curve(a/.247)
    const impact=curve((.49-b)/.109)*curve(b/.279)
    const facing=this.dir
    const z=this.cut
    const group=this.shared?.38:1
    const lift=clamp(Math.max(f.y,other.y)*.71)
    const tight=clamp((w*2.85-span-1.6)/1.82)
    const style=charge*group*tight
    const accent=impact*clamp((w*3.13-span-1.36)/1.739)
    o.yaw=(z.yaw*style+z.late*accent)*facing
    o.roll=(z.roll*style+z.bank*accent)*facing
    o.offset=z.tilt*style+z.finalY*accent
    const look=f.x+.261*facing
    const delta=style*(look-x)*.64+accent*clamp(this.focus-x,-.43,.43)*.74
    o.x=x+clamp(delta,-.624,.624)
    o.y=y+style*(f.id===3?.231:.146)+accent*clamp((this.target-y)*.34,-.099,.14)
    // La marge reste suffisante pour les deux silhouettes et le projectile
    // même en 4:3. Il n'y a pas de zoom important lors d'un envol.
    const size=h*(1-(charge*z.push*(this.shared?.61:1)+.143*accent)*(1-.68*lift))
    const edge=2*Math.max(Math.abs(o.x-f.x),Math.abs(o.x-other.x))+1.63
    o.height=mix(h,clamp(Math.max(size,edge/w,2.685),2.68,h),clamp(charge*2+impact*2))
    return o
  }
}
