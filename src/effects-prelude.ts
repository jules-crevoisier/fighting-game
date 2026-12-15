import type {Vector3} from 'three'
import {move,type FighterState} from './combat'
import type {Performer} from './performer'
import type {Ink} from './effects-ink'
import {cut,diamond,disc,fill,haze,hook,line,type Pen} from './effects-brush'
import {clamp,INK,shotPaint,TAU,type Paint} from './effects-style'

// Le numéro des projectiles est partagé par les deux combattants. Dans un
// miroir, les deux voix d'Echo doivent alterner indépendamment. Le rayon
// émis identifie la note même lorsque la première onde a quitté le cadre.
export function note(id:number,serial:number,superMove:boolean,radius:number){
  if(id!==2||!superMove)return serial
  const hits=move(id,'super')!.hits
  for(let i=0;i<hits.length;i++)if(hits[i].radius===radius)return i+1
  return serial
}

// L'événement d'impact conserve la hauteur de l'onde, écrêtée à la cible.
// Les contacts à mi-hauteur reprennent la couleur de la note la plus proche.
export function impactPaint(actor:Performer,h:number){
  const id=actor.index,hits=move(id,'super')!.hits
  let closest=0,dist=Infinity
  for(let i=0;i<hits.length;i++){
    const d=Math.abs(h-hits[i].y*actor.d.scale)
    if(d<dist){dist=d;closest=i}
  }
  return shotPaint(id,actor.skin,closest+1,true)
}

/** Chaque geste annonce sa trajectoire avant sa première image active.
 * Les fenêtres secondaires se calent sur les frappes de la même séquence.
 * Les repères des deux bras restent dans le squelette animé en 3D. */
export function anticipate(
  ink:Ink,f:FighterState,actor:Performer,joints:Vector3[],center:Vector3,p:Paint,time:number
){
  const n=f.age,superMove=f.action==='super',hits=move(f.id,f.action)!.hits
  let part=0
  while(part<hits.length&&n>=hits[part].from)part++
  if(part===hits.length)return
  const stop=hits[part].from
  const start=part?hits[part-1].to+1:0
  if(n<start)return
  const u=clamp((n-start+1)/(stop-start))
  const d=f.facing
  if(f.id===0){
    if(!superMove){
      center.copy(joints[0]).lerp(joints[1],.5)
      ink.charge(center,.067+.221*u,p,time,0,d,u)
    }else{
      const k=part===0?0:part===1?3:1
      ink.charge(joints[k],.113+u*(part===2?.139:.091),p,time,0,d,u)
    }
  }else if(f.id===1){
    if(!part){
      // L'épaule avant accélère avec le torse. Le pouce de la main
      // opposée rabat le flux en direction du point d'impact.
      center.copy(actor.bind[3]).applyMatrix4(actor.bones[1])
      actor.root.localToWorld(center)
      center.lerp(joints[1],.363)
      center.y-=.039
      ink.charge(center,.164+.177*u,p,time,1,d,u)
    }else{
      ink.charge(joints[0],.113+.13*u,p,time,1,d,u)
      if(superMove&&part===2)ink.charge(joints[1],.126+.091*u,p,time+.17,1,d,u)
    }
  }else if(f.id===2){
    const color=shotPaint(f.id,actor.skin,part+1,superMove)
    const near=part%2===1
    ink.charge(joints[near?0:1],.092+u*(superMove?.137:.108),color,time,2,d,u)
  }else{
    if(n<2&&!superMove)return
    ink.charge(joints[0],.142+.158*u,p,time,3,d,u)
    if(superMove)ink.charge(joints[1],.115+.106*u,p,time+.123,3,d,u)
  }
}

function eclipse(g:Pen,p:Paint,phase:number,u:number,reduced:boolean){
  // L'arc de lumière se referme autour d'une dent en fusion.
  const a=-1.291+.216*phase
  for(let i=0;i<3;i++){
    const t=a+TAU*i/3,r=.966+u*.094
    hook(g,0,0,r+.056,t,1.76,.262,INK,.87)
    hook(g,0,0,r,t,1.67,.218,p.body,.92)
    hook(g,0,0,r-.024,t+.21,1.32,.128,p.core,.98)
    if(!reduced){
      hook(g,0,0,r+.151,t+.118,1.036,.044,p.light,.91)
      cut(g,1.03*Math.cos(t),1.03*Math.sin(t),t+.56,.437+.284*u,.071,p.light,.94)
    }
  }
  g.rotate(-.27)
  g.beginPath()
  g.moveTo(-.64,-.059);g.lineTo(-.103,-.183)
  g.lineTo(-.243,-.537);g.lineTo(.79,0)
  g.lineTo(-.486,.378);g.lineTo(-.232,.057)
  fill(g,p.core,.96)
  if(!reduced)cut(g,-1.401,.048,-.072,2.273,.069,p.light,.89)
}

function compressor(g:Pen,p:Paint,phase:number,u:number,reduced:boolean){
  // Deux demi-couronnes s'ouvrent sous la pression. Les filets d'air
  // sont attirés vers l'épaule, à l'inverse des jets du coup lui-même.
  g.rotate(-.18)
  if(!reduced)for(let i=-2;i<=2;i++){
    const y=i*.379,depth=1.332+.861*u+.271*Math.sin(phase*1.93+i)
    const angle=Math.atan2(y,-depth)
    cut(g,.193,y*.446,angle,depth,.114-.013*Math.abs(i),INK,.87)
    cut(g,.167,y*.446,angle,depth*.96,.072,p.light,.96)
    cut(g,.032,y*.446,angle,depth*.481,.039,p.core,.9)
  }
  g.scale(.716,1)
  for(const s of [-1,1]){
    const x=s*(.133+.23*u),a=s>0?-1.203:Math.PI-1.203
    for(let i=0;i<3;i++){
      const t=a+.809*i
      hook(g,x,0,1.171,t,.723,.228,INK,.96)
      hook(g,x,0,1.094,t+.032,.665,.162,p.light,.98)
      hook(g,x,0,1.023,t+.077,.425,.066,p.core,.98)
    }
  }
  disc(g,0,0,.487,INK,.62)
  disc(g,0,0,.367,p.light,.69)
  disc(g,0,0,.217,p.core,.94)
}

function pickup(g:Pen,p:Paint,phase:number,u:number,reduced:boolean){
  // Analyseur en miniature, qui s'ouvre du poignet vers la paume.
  for(let i=0;i<4;i++){
    const theta=i*TAU/4+phase*.481
    hook(g,0,0,1.121,theta,1.233,.212,INK,.94)
    hook(g,0,0,1.062,theta+.016,1.182,.135,i%2?p.light:p.accent,.98)
    if(!reduced)hook(g,0,0,1.253,theta+.052,.672,.067,p.core,.86)
  }
  const n=reduced?2:4
  for(let i=-n;i<=n;i++){
    const x=i*.221
    const h=(.13+.521*(.5+.5*Math.cos(phase*1.48+i*.81)))*(.63+.385*u)*(1-.11*Math.abs(i))
    g.beginPath();g.rect(x-.112,-h-.05,.218,h*2+.1);fill(g,INK,.74)
    g.beginPath();g.rect(x-.065,-h,.13,h*2);fill(g,i%2?p.core:p.accent,.98)
  }
  g.beginPath();g.moveTo(-1.49,0);g.lineTo(1.34,0);line(g,p.light,.93,.051)
}

function talus(g:Pen,p:Paint,phase:number,u:number,reduced:boolean){
  // Quatre éclats anguleux s'arment autour du poing. La zone centrale
  // reste creuse pour garder les articulations et le métal visibles.
  g.rotate(-.414+.13*phase)
  for(let i=0;i<4;i++){
    g.rotate(Math.PI*.5)
    const extent=.841+.257*u
    g.beginPath()
    g.moveTo(.133,-extent);g.lineTo(.843,-.588)
    g.lineTo(1.139,-.086);g.lineTo(1.063,-.437)
    g.lineTo(1.141,-.774);g.lineTo(.737,-.725)
    g.closePath()
    fill(g,INK,.87);line(g,p.light,.98,.097)
    g.beginPath();g.moveTo(.265,-extent+.031)
    g.lineTo(.728,-.691);g.lineTo(1.057,-.699)
    g.lineTo(.863,-.579);g.closePath();fill(g,p.accent,.92)
    if(!reduced)cut(g,.791,-.791,-1.118,.397+.263*u,.084,p.light,.87)
  }
  g.rotate(-.476)
  diamond(g,.437,.89,p.light,.79)
  diamond(g,.287,.79,p.core,.91)
}

export function prelude(g:Pen,p:Paint,t:number,id:number,u:number,reduced:boolean){
  const phase=reduced?0:t*8
  if(!reduced)haze(g,0,0,1.927,p.body,.39+.216*u)
  if(id===0)eclipse(g,p,phase,u,reduced)
  else if(id===1)compressor(g,p,phase,u,reduced)
  else if(id===2)pickup(g,p,phase,u,reduced)
  else talus(g,p,phase,u,reduced)
}
