import type {Vector3} from 'three'
import type {FighterState,Projectile} from './combat'
import {special as timing} from './combat-moves'
import type {Performer} from './performer'
import type {Ink} from './effects-ink'
import type {Space} from './effects-space'
import {clamp,INK,noise,out,TAU,type Burst,type Paint} from './effects-style'

export function alternate(f:FighterState){
  return f.action==='skill'&&(f.variant==='low'||f.variant==='air')
}

/** La rotation du corps peut échanger les bras du squelette. Le poignet
 * le plus proche de la main 0 détermine le coude sans ambiguïté de face. */
export function elbow(actor:Performer,v:Vector3){
  const hand=actor.joints.hands[0]
  const d=v.copy(actor.bind[5]).applyMatrix4(actor.bones[5]).distanceToSquared(hand)
  const i=v.copy(actor.bind[11]).applyMatrix4(actor.bones[11]).distanceToSquared(hand)<d?10:4
  v.copy(actor.bind[i]).applyMatrix4(actor.bones[i])
  return actor.root.localToWorld(v)
}

/** Un trait d'encre en perspective suit une parabole jusqu'au gant, au
 * moteur ou à la semelle. La largeur se mesure à la normale de la courbe. */
function brush(s:Space,p:Paint,a:number,w:number,z:number,
  x:number,y:number,cx:number,cy:number,tx:number,ty:number){
  const steps=s.reduced?5:9
  for(let l=0;l<(s.reduced?2:3);l++){
    const h=w*(l===0?1:l===1?.73:.211)
    const color=l===0?INK:l===1?p.light:p.core
    const bottom=l===1?p.body:color
    s.start()
    for(let j=0;j<=steps;j++){
      const u=j/steps,t=1-u,k=t*u
      const px=x*t*t+2*k*cx+u*u*tx,py=y*t*t+2*k*cy+u*u*ty
      const nx=(cy-y)*t+(ty-cy)*u,ny=(x-cx)*t+(cx-tx)*u
      const width=4*h*k*(.57+.839*u)/(Math.sqrt(nx*nx+ny*ny)+.001)
      const wx=nx*width,wy=ny*width
      const alpha=a*(.365+.635*u)
      s.edge(px+wx,py+wy,z+.081*t,px-wx,py-wy,z,color,alpha,bottom,alpha*.9)
    }
  }
}

/** Croc glissé, puis arc remontant. En vol le trait traverse la hauteur
 * en biais et s'effile dans la direction opposée à celle du plongeon. */
function kiba(s:Space,ink:Ink,f:FighterState,j:Vector3[],p:Paint,time:number){
  const d=f.facing,n=f.age,foot=j[3]
  if(f.variant==='air'){
    if(n<4){ink.charge(foot,.096+.023*n,p,time,0,d,.25*(n+1));return}
    const a=f.contact?clamp((f.duration-n-5)/4):clamp((f.duration-n)/3)
    if(!a)return
    const h=.93+.388*out((n-4)/3),x=foot.x,y=foot.y
    for(let i=0;i<(s.reduced?1:3);i++){
      const sign=i===1?-1:i
      const k=.122*sign
      brush(s,p,a,i?.048:.116,-.34+i*.129,
        x-d*(h+k*1.53),y+h*.77-k,
        x-d*(.23+.287*h+k*2.13),y+.36-k*1.87,
        x+.108*d,y-.034)
    }
    return
  }
  if(n<6)ink.charge(foot,.084+.019*n,p,time,0,d,(n+1)/6)
  if(n>=3&&n<14){
    const a=clamp((n-2)/4)*clamp((14-n)/4)
    const x=foot.x+.26*d,y=Math.max(.107,foot.y+.034)
    const length=.87+.88*out((n-3)/7)
    brush(s,p,a,.116,.285,x-d*length,.352,x-d*.716,-.058,x,y)
    if(!s.reduced)brush(s,p,.87*a,.059,-.24,x-d*(length+.491),.227,x-d*.493,.067,x,y+.111)
    s.arc(x-.373*d,.032,.022,d*length*.627,0,-1.25,3.102,.209,p.light,a,0,.536,true,p.body,.28*a)
  }
  if(n>=10&&n<14)ink.charge(j[0],.09+.03*(n-10),p,time,0,d,(n-9)/4)
  if(n>=12&&n<=21){
    const a=clamp((n-11)*.5)*clamp((21-n)/5)
    const {x,y}=j[0],h=Math.min(1.51,y-.069)
    brush(s,p,a,.124,-.183,x-d*.65,y-h,x+d*.241,y-.791*h,x,y+.057)
    if(!s.reduced)brush(s,p,.89*a,.042,.177,x-d*.583,y-h,x+d*.25,y-.451*h,x,y)
  }
}

/** Cône d'aspiration. Le bord lointain se déploie devant les mains, puis
 * les couronnes d'air et les stries convergent vers le point de prise. */
function siphon(s:Space,x:number,y:number,end:number,n:number,p:Paint){
  const a=clamp((n-3)/5)*clamp((21-n)/5)
  if(!a)return
  const phase=s.reduced?.1:n*.117
  const count=s.reduced?2:4
  for(let i=0;i<count;i++){
    const t=1-((phase+i/count)%1)
    const xx=x+(end-x)*t,h=.138+.612*t
    const k=a*clamp(Math.min(t,1-t)*6)
    for(let j=0;j<3;j++){
      const u=TAU*j/3+1.33*phase
      s.arc(xx,y,0,h*.29,h,u,1.748,.267,INK,k*.84,h*.85,.06,true,INK,k*.413,5)
      s.arc(xx,y,0,h*.28,h*.979,u+.056,1.61,.17,i%2?p.light:p.core,k,h*.85,.06,true,p.body,.9*k,5)
    }
  }
  for(let i=0;i<(s.reduced?3:7);i++){
    const phi=TAU*i/(s.reduced?3:7)
    const k=i%3===0?.048:.028
    s.start()
    for(let j=0;j<=12;j++){
      const t=j/12,theta=phi+phase*1.39+1.97*t
      const h=.157+.583*t,x0=x+(end-x)*t
      const y0=y+Math.sin(theta)*h,z=Math.cos(theta)*h*.77
      const w=4*t*(1-t)*(1.44-1.14*t)*k
      const alpha=a*(.97-.69*t)
      s.edge(x0,y0+w,z,x0,y0-w,z,i%3?p.light:p.core,alpha,p.deep,.825*alpha)
    }
  }
  // Une pointe avance vers les paumes, les trois couronnes accélèrent
  // dans son sillage. Garder le milieu du cône creux pour les gardes.
  const r=1-(phase%1),tip=x+(end-x)*r
  const width=a*.06*clamp(Math.min(r,1-r)*6)
  for(let i=-1;i<=1;i+=2){
    const mid=y+i*(.107+.291*r)
    const back=tip+(end-x)*.347
    brush(s,p,a,width,.247,back,mid+i*.199,tip,mid+i*.175,tip,mid)
  }
  if(s.reduced)return
  for(let j=0;j<17;j++){
    const t=1-((phase+noise(47*j))%1),h=(.206+.59*t)*(.57+.43*noise(j+2))
    const rad=TAU*noise(j*8)+phase*1.39
    const px=x+(end-x)*t,py=y+Math.sin(rad)*h,z=Math.cos(rad)*h
    const w=.021*a*clamp(Math.min(1-t,t)*5)
    s.triangle(px,py-w,z,px,py+w,z,px+(end-x)*.161,py+.017,z,
      j%3?p.core:INK,a,p.light,.056*a)
  }
}

function smog(s:Space,ink:Ink,f:FighterState,actor:Performer,j:Vector3[],v:Vector3,p:Paint,time:number){
  const n=f.age,d=f.facing
  if(f.variant==='low'){
    v.copy(j[0]).lerp(j[1],.5)
    const r=clamp((n+1)/13)
    if(n<13)ink.charge(v,.081+.144*r,p,time,1,d,r)
    if(n<21){
      const hit=timing(f.id,f.variant).hits[0]
      const end=f.x+hit.reach*d*actor.d.scale
      siphon(s,v.x,v.y,v.x+(end-v.x)*out((n-3)/(hit.from-3)),n,p)
    }
    return
  }
  const joint=elbow(actor,v)
  if(n<5)ink.charge(joint,.094+.026*n,p,time,1,d,(n+1)/5)
  if(n<2||n>16)return
  const k=out((n-1)/4),a=clamp((16-n)/5)*k
  if(!a)return
  const x=joint.x,y=joint.y,h=.39+.113*k
  for(let i=0;i<2;i++){
    s.arc(x-d*(.064+i*.093),y,-.05,d*.329,h,-1.31,2.62,.209,i?p.core:INK,a,.082,.12,true,i?p.body:INK,.81*a)
  }
  v.copy(actor.bind[3]).lerp(actor.bind[9],.5).applyMatrix4(actor.bones[1])
  actor.root.localToWorld(v)
  for(let i=-1;i<=1;i++){
    const end=v.x-.147*d,cy=v.y+i*.164
    const l=k*(i?1.28:1.977)*(f.contact?.676:1)
    brush(s,p,a,i?.091:.143,-.333+.088*i,end-d*l,cy+.166*i,end-.42*d*l,cy+(.151-.053*n*.1)*i,end,cy)
  }
  if(!s.reduced)for(let i=0;i<2;i++){
    const px=v.x-d*(.833+i*.507)*k,r=.39+.115*i
    s.arc(px,v.y,-.28,.171,r,n*.181+2.44*i,TAU,.17,INK,a*.78,r,.06,false,p.deep,.42*a)
    s.arc(px,v.y,-.28,.166,r*.952,n*.181+2.44*i,TAU,.102,p.core,a*.99,r,.06,false,p.light,.9*a)
    for(let u=0;u<2;u++){
      const sign=u===1?1:-1
      const wing=px-d*(.51+.12*i),py=v.y+sign*r
      brush(s,p,a,.047,-.074+i*.17,wing,py+.117*sign,px,py+.117*sign,px+d*.523,py-.183*sign)
    }
  }
}

/** Résonateur d'Echo. La forme en escalier précède l'impulsion rasante
 * ou la note descendante. La portée de la note reste celle du projectile. */
function echo(s:Space,ink:Ink,f:FighterState,j:Vector3[],p:Paint,time:number){
  const n=f.age,d=f.facing,air=f.variant==='air',stop=timing(f.id,f.variant).hits[0].from
  if(n>=stop+5)return
  const t=clamp((n+1)/stop),a=t*clamp((stop+3-n)/4),v=j[1]
  if(n<stop)ink.charge(v,.083+.109*t,p,time,2,d,t)
  const x=v.x+.224*d,y=v.y-(air?.171:.033)
  const count=s.reduced?2:4
  for(let i=-count;i<=count;i++){
    const u=i/count,px=x+d*u*.346,py=y-(air?u*.277:.012)
    const h=(.039+.113*Math.abs(Math.cos(i*.831-2*t)))*t*(1-.38*Math.abs(u))
    const z=v.z+.021
    for(let l=0;l<2;l++){
      const k=l?.64:1,w=.033*k,r=h*k,c=l?i%2?p.light:p.accent:INK
      s.start()
      s.edge(px-w,py+r,z,px+w,py+r,z,c,a)
      s.edge(px-w,py-r,z,px+w,py-r,z,c,a)
    }
  }
}

export function echoPulse(s:Space,shot:Projectile,p:Paint,time:number,tail:number){
  const {radius:r,x,y,vx,vy}=shot,d=Math.sign(vx),low=vy===0
  const speed=Math.max(.01,Math.hypot(vx,vy)),dx=vx/speed,dy=vy/speed
  const phase=s.reduced?0:time*9
  // Une ligne de portée mobile se rabat dans l'axe réel du tir.
  for(let i=-1;i<=1;i++){
    if(!i||s.reduced&&i<0)continue
    const h=r*(.64+.131*Math.sin(phase+i*.51))*i
    s.start()
    for(let j=0;j<=8;j++){
      const t=j/8,len=(.223-4.44*t*tail)*r
      const w=r*(.173-.106*t),a=(1-t)*.82
      const shift=h*(.766+t)*d
      const px=x+dx*len-dy*shift,py=y+dy*len+dx*shift
      s.edge(px-dy*w,py+dx*w,-.04,px+dy*w,py-dx*w,.01,i>0?p.core:p.light,a,p.body,.76*a)
    }
  }
  for(let i=0;i<(s.reduced?4:9);i++){
    const t=i/(s.reduced?3:8),len=(.97-4.93*t*tail)*r
    const amp=r*(.44+Math.abs(Math.cos(phase+i*.943)))*(.95-.39*t)
    const px=x+dx*len,py=y+dy*len,w=.122*r
    const a=.796*(1-.626*t)
    const c=i%2?p.light:p.accent
    s.start()
    s.edge(px-w*dx,py-w*dy,-.072,px+w*dx,py+w*dy,-.072,c,a)
    s.edge(px-d*dy*amp-w*dx,py+d*dx*amp-w*dy,-.096,px-d*dy*amp+w*dx,py+d*dx*amp+w*dy,-.096,p.core,a)
  }
  if(low){
    const k=r*1.54
    s.arc(x-.497*d*r,.029,0,k*d,0,-1.977,3.821,.232,p.core,.95,0,k*.96,true,p.light,.43)
    if(!s.reduced)s.arc(x-1.451*d*r,.021,0,r*d*1.75,0,-2.38,4.517,.188,p.light,.92,0,k*1.267,true,p.accent,.29)
  }else{
    for(let i=0;i<2;i++){
      const z=(i?1:-1)*r*.356
      s.arc(x-dx*r*i,y-dy*r*i,z,r*.93,r,.926+phase+i*Math.PI,2.743,.144,p.light,.91,0,r*.7,true,p.body,.61)
    }
  }
}

/** Éclat de roche taillé à facettes, la tranche sombre isole le reflet
 * de la ligne claire des toits et de la neige. */
function shard(s:Space,p:Paint,x:number,y:number,z:number,d:number,r:number,a:number){
  const edge=x+r*.183*d
  s.triangle(x,y,z,edge+r*.272*d,y+r*.533,z+r*.074,edge+r*.414*d,y+r,z,INK,a)
  s.triangle(x,y,z,edge-r*.236*d,y+r*.602,z+r*.041,edge+r*.414*d,y+r,z,INK,a)
  s.triangle(x+.028*r*d,y+r*.144,z,edge+.179*r*d,y+r*.546,z+.063,edge+.282*r*d,y+r*.881,z,p.light,a,p.deep,a)
  s.triangle(x+.028*r*d,y+r*.144,z,edge-.163*r*d,y+r*.536,z+.043,edge+.282*r*d,y+r*.881,z,p.body,a,p.accent,a)
  s.triangle(x+.091*r*d,y+r*.257,z,edge+.022*r*d,y+r*.556,z+.073,edge+.164*r*d,y+r*.685,z,p.core,a,p.light,a)
}

/** Les deux mâchoires se referment sur les mains, le pilon pointe le
 * talon. La secousse de la dalle attend l'événement de réception. */
function oni(s:Space,ink:Ink,f:FighterState,j:Vector3[],p:Paint,time:number){
  const d=f.facing,n=f.age
  if(f.variant==='air'){
    const v=j[3]
    if(n<6)ink.charge(v,.092+.027*n,p,time,3,d,(n+1)/6)
    if(n<3||f.onGround&&n>=15)return
    const a=clamp((n-2)/4),h=.724+.733*a
    for(let i=-1;i<=1;i++){
      const x=v.x+.18*i,y=v.y+.074*Math.abs(i)
      brush(s,p,.98*a,i?.067:.144,i?.116:-.381,x+.117*i,y+h*(i?.699:1),x+.059*i,y+.318,v.x+.068*i,y)
    }
    for(let i=-1;i<=1;i+=2){
      shard(s,p,v.x+.053*i,v.y-.028,v.z+.146,i,(.486+i*d*.063)*a,a)
      if(!s.reduced){
        shard(s,p,v.x+.218*i,v.y+.179,v.z+.162,i,.319*a,.96*a)
        shard(s,p,v.x+.328*i,v.y+.318,v.z+.059,-i,.161*a,.86*a)
      }
    }
    return
  }
  if(n>=23)return
  const t=clamp((n+1)/12),a=t*clamp((22-n)/5)
  for(let i=0;i<2;i++){
    const v=j[i]
    if(n<12)ink.charge(v,.096+.066*t,p,time+.109*i,3,d,t)
    if(n<3)continue
    const z=v.z+.041,k=i===0?1:-1
    const span=(.448-.204*t)*k
    for(let l=0;l<(s.reduced?2:3);l++){
      s.start()
      for(let m=0;m<=6;m++){
        const u=m/6,hw=(.121-.048*l)*(1-.873*u)
        const x=v.x+d*(.321-.762*u)
        const y=v.y+span*(1.09-Math.abs(u-.55)*1.21)
        const c=l===0?INK:l===1?p.light:p.core
        s.edge(x,y-hw,z,x,y+hw,z,c,a,l===1?p.body:c,a)
      }
    }
    if(!s.reduced){
      for(let m=0;m<3;m++){
        const x=v.x+d*(.21-.153*m),y=v.y+span*(.803+.163*Math.sin(m+.73))
        s.triangle(x-.064,y,z,x+.064,y,z,x+.038*d,y-.162*k,z,p.body,.91*a,p.core,a)
        s.triangle(x-.042,y,z,x+.042,y,z,x+.038*d,y-.137*k,z,p.light,.95*a,p.core,a)
      }
    }
  }
}

/** Le talon lève une courte lame de roche au ras des tibias. La crête
 * suit le rayon disponible et reste sous la semelle après un coup direct. */
export function stomp(s:Space,b:Burst){
  const {x,p,dir:d,size}=b,u=b.t/b.life
  const k=out(u*3.33),a=clamp(1.35-1.47*u)
  const reach=b.reach??1
  const end=x+d*reach*(.38+.62*k)
  s.wake(x,0,size*(.32+.953*out(u*1.69)),p,a,u*2)
  const n=s.reduced?4:8
  for(let i=0;i<n;i++){
    const t=i/(n-1),z=(i%2?1:-1)*(.198+.13*t)
    const h=(.718-.226*t)*size*(.643+.486*noise(b.seed+i))*a
    const mid=x+(end-x)*t
    const r=h*.53
    s.triangle(mid-r,.014,z,mid+r,.014,z,mid+d*h*.486,h,z-.033,INK,a,p.deep,a)
    s.triangle(mid-.913*r,.024,z,mid+.894*r,.024,z,mid+d*h*.448,.946*h,z,p.body,a,p.light,a)
    s.triangle(mid-.301*r,.02,z,mid+.153*r,.02,z,mid+d*h*.289,.662*h,z,p.light,a,p.core,a)
    if(!s.reduced)s.stone(mid,.017+h*Math.sin(u*Math.PI)*1.54,z,.071*a,.117*h,t+u*2.65,a,p)
  }
  for(let i=0;i<3;i++){
    const z=(i-1)*.273
    brush(s,p,a,.06*size,z,x-.36*d,.033,end,.043,end+.219*d*size,.253*size*a)
  }
}

export function special(
  s:Space,ink:Ink,f:FighterState,actor:Performer,j:Vector3[],v:Vector3,p:Paint,time:number
){
  if(f.id===0)kiba(s,ink,f,j,p,time)
  else if(f.id===1)smog(s,ink,f,actor,j,v,p,time)
  else if(f.id===2)echo(s,ink,f,j,p,time)
  else oni(s,ink,f,j,p,time)
}
