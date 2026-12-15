import type {Action} from './combat'
import {cut,diamond,disc,fill,hook,line,type Pen} from './effects-brush'
import {clamp,INK,out,WHITE,type Burst,type Paint} from './effects-style'

/** Encre extérieure et filet coloré de même profil, lisibles en contre-jour. */
function slash(g:Pen,x:number,y:number,t:number,l:number,w:number,c:number,a:number){
  cut(g,x,y,t,l,w,INK,a)
  cut(g,x,y,t,l*.92,w*.61,c,a)
}

/** Sur les dernières images de préparation, le trait se resserre autour
 * du gant ou de la cheville qui va partir. Aucune étincelle de contact. */
export function windup(g:Pen,action:Action,p:Paint,u:number,reduced:boolean){
  const upper=action==='uppercut',low=action==='sweep'
  const k=reduced?.7:u,a=reduced?.82:.61+.39*u
  const r=.93-.25*k
  g.rotate(upper?-1.26:low?.24:action==='airKick'?.62:action==='hook'?-.4:-.14)
  const phi=2.16+.26*k
  hook(g,0,0,r+.084,phi-.079,1.92,.417,INK,a)
  hook(g,0,0,r,phi,1.76,.299,p.light,a)
  if(!reduced)hook(g,0,0,r-.058,phi+.23,1.35,.134,p.core,a)
  if(action==='throw'){
    hook(g,0,0,r+.07,-.78,1.78,.347,INK,a)
    hook(g,0,0,r,-.72,1.69,.184,p.core,a)
  }else{
    slash(g,-r+.03,.043,Math.PI,1.697-1.11*k,.148,p.core,a)
    if(!reduced)cut(g,-r-.066,-.244,3.257,1.19-.87*k,.061,p.light,a)
  }
}

/** L'axe et la forme annoncent le résultat du coup, quelle que soit la
 * livrée. Une punition se reconnaît à ses deux marques obliques. */
export function direction(g:Pen,b:Burst,reduced:boolean){
  const u=b.t/b.life,k=reduced?.42:out(5*u),a=clamp(1.47-2.8*u)
  if(!a)return
  const p=b.p
  if(b.punish){
    g.save()
    g.rotate(-1.086)
    for(const i of [-1,1]){
      const x=-.071+i*(reduced?.088:.059+.172*k),y=.213*i
      const l=(i===1?1.033:.866)*(reduced?.94:.87+.17*k)
      for(const d of [-1,1]){
        const theta=d>0?0:Math.PI
        slash(g,x-.08*d,y,theta,l+.101,.159*a,i<0?0xffbe38:0xff654b,a)
        cut(g,x-.043*d,y-.021,theta,l,.038*a,WHITE,a)
      }
    }
    g.restore()
    return
  }
  if(b.counter)return
  if(b.action==='uppercut'){
    slash(g,-.093,.16,-1.276,.921+.47*k,.114*a,p.core,a)
    slash(g,.181,.036,-1.185,.647+.392*k,.063*a,p.light,a)
    if(!reduced)cut(g,.29,-.29,-1.175,.562,.026,p.core,a)
  }else if(b.action==='sweep'){
    const y=.126+.122*k
    slash(g,-.25,y,-.021,1.04+.72*k,.092*a,p.core,a)
    slash(g,.326,y-.201,-.287,.661+.513*k,.069*a,p.light,a)
  }else if(b.action==='kick'||b.action==='airKick'){
    const x=-.297+.217*k
    g.save()
    if(b.action==='airKick')g.rotate(.454)
    g.scale(.74,1)
    hook(g,x,0,.8,-1.227,2.38,.206,INK,a)
    hook(g,x,0,.77,-1.162,2.25,.148,p.core,a)
    slash(g,.273,-.043,-.102,.513+.47*k,.09*a,p.light,a)
    g.restore()
  }
}

/** Petite encoche sous le menton lorsque le masque aurait effacé tout
 * l'impact. Le volume des grandes traînées reste derrière le regard. */
export function notch(g:Pen,b:Burst,tilt:number,reduced:boolean){
  const a=clamp(1.71-b.t*17.1)
  g.rotate(tilt)
  const r=reduced?.218:.247
  slash(g,-r*.54,0,-.076,1.58*r,.072,b.p.light,a)
  slash(g,-.015,-.021,2.04,r*.82,.052,b.p.core,a)
  slash(g,.004,.011,-1.13,r*.62,.036,b.p.core,a)
  disc(g,0,0,.039,reduced?b.p.core:WHITE,a)
}

function separate(g:Pen,b:Burst,reduced:boolean){
  const u=b.t/b.life,k=reduced?.313:out(1.84*u),a=clamp(1.43-u*1.77)
  for(const d of [-1,1]){
    g.save()
    g.scale(d,1)
    const x=.14+.74*k,y=.063*d
    g.translate(x,y)
    g.beginPath()
    g.moveTo(-.12,-.241);g.lineTo(.1,-.312);g.lineTo(.232,-.091)
    g.lineTo(.116,.17);g.lineTo(-.091,.275);g.lineTo(.01,-.074)
    g.closePath()
    fill(g,b.p.body,.77*a)
    line(g,INK,a,.091);line(g,b.p.light,a,.046)
    slash(g,.135,-.019,-.123,.573-.229*k,.076,b.p.core,a)
    g.restore()
  }
  const flare=clamp(1.14-2.06*u)
  g.rotate(-.27)
  diamond(g,.548*flare,1.31,INK,flare)
  diamond(g,.413*flare,1.21,b.p.light,flare)
  diamond(g,.318*flare,1.21,WHITE,flare)
}

/** Le front doré repart vers l'attaquant. Il s'ouvre avant que le
 * défenseur puisse répliquer et dégage l'espace entre les deux bras. */
export function rebound(g:Pen,b:Burst,reduced:boolean){
  if(b.action==='throw'){separate(g,b,reduced);return}
  const {p}=b,u=b.t/b.life,k=reduced?.321:out(1.47*u),a=clamp(1.36-u*1.73)
  if(!a)return
  g.translate(-.043-.35*k,0)
  g.scale(.79,1)
  const r=.679+.293*k,edge=2.093+.154*k
  hook(g,.31,0,r+.055,edge-.087,2.143,.311,INK,a)
  hook(g,.31,0,r,edge,2.01,.248,p.body,a)
  hook(g,.294,0,r-.008,edge+.046,1.824,.142,p.light,a)
  hook(g,.255,0,r-.08,edge+.241,1.4,.052,p.core,a)
  const pulse=clamp(1.45-2.56*u)
  g.rotate(-.48)
  diamond(g,.803*pulse,.826,INK,pulse)
  diamond(g,.664*pulse,.811,p.light,pulse)
  diamond(g,.476*pulse,.83,reduced?p.core:WHITE,pulse)
  g.rotate(.48)
  for(const d of [-1,1]){
    const y=d*r*.29
    slash(g,-.256,y,Math.PI-d*.21,.633+.313*k,.079*a,p.core,a)
    if(!reduced)cut(g,-.293,y*1.57,Math.PI-d*.452,.627,.036*a,p.accent,a)
  }
}
