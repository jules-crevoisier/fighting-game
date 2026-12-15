import type {Space} from './effects-space'
import {clamp,INK,noise,out,type Burst} from './effects-style'

/** Chaque trace se sépare du choc avant de s'éteindre. La durée supplémentaire
 * ne prolonge ni l'arrêt sur image, ni les traits d'impact du premier plan. */
const echoLength=[.133,.176,.111,.218]
const finishLength=[.164,.194,.182,.239]

function sparks(s:Space,b:Burst,t:number,a:number,k:number){
  const {p,seed,x,y,dir}=b
  // Des éclats du croissant continuent leur course et se recourbent.
  for(let i=0;i<11;i++){
    const j=seed+59*i,d=.27+noise(j)*.831
    const r=k*(.126+.351*noise(j+7)),h=(noise(j+11)-.46)*1.37
    const side=i%4===0?-1:1
    const xx=x+dir*k*(side*d*(.297+out(t)*.77)+.264*t)
    const yy=y+k*(h*(.41+out(t)*.793)+.427*t*t+.132*Math.sin(t*4.54+i))
    if(yy<.01)continue
    const z=(noise(j+19)-.68)*.962
    const angle=(side>0?-.63:2.43)+t*(.53+d)+h*.47
    const u=a*(1-.318*noise(seed+i))
    const c=i%3?p.light:p.body
    const px=xx+dir*r*Math.cos(angle),py=yy+r*Math.sin(angle)
    s.arc(xx,yy,z,r*dir*1.04,r*1.04,angle-.032,1.05,.247,p.deep,u*.84,0,r*.18,true,INK,u*.267,4)
    s.arc(xx,yy,z,r*dir,r,angle,.96,.194,c,u,0,r*.18,true,p.core,u*.61,4)
    const w=k*(.011+.028*noise(j+17))*u
    s.triangle(px,py+w,z,px-w*dir,py-w,z,px+.136*u*dir,py+.128*u,z+.02,c,u,p.core,.21*u)
  }
}

function vortices(s:Space,b:Burst,t:number,a:number,k:number){
  const {p,seed,x,y,dir}=b
  // Les tourbillons quittent la vague de pression par paires. Le noyau se
  // vide avant le pourtour et le courant le plus chaud s'élève plus vite.
  for(let i=0;i<7;i++){
    const j=seed+83*i,sign=i%2===0?1:-1
    const distance=.421+1.276*noise(j)
    const r=k*(.093+.154*noise(j+4))*(.791+.63*t)
    const phi=sign*(.39+t*(1.71+noise(j+1)))
    const px=x+dir*k*((.226+.747*out(t))*distance+.122*Math.cos(phi))
    const py=y+k*((.274+.552*t)*sign*(.469+.532*noise(j+8))+.517*t*t)
    const z=(noise(j+15)-.53)*.94
    const u=a*(.59+.31*noise(j+23))
    const start=phi-1.583
    s.arc(px,py,z,dir*r*1.14,r,start,3.126,.56,p.deep,u,0,.07,true,INK,.19*u,4)
    s.arc(px,py,z,dir*r*1.081,r*.932,start+.112,2.589,.221,p.light,u,0,.064,true,p.body,.437*u,4)
    s.arc(px,py,z,dir*r*.671,r*.591,start+1.29,1.66,.144,p.accent,.80*u,0,.049,true,p.core,.675*u,4)
  }
}

function harmonics(s:Space,b:Burst,t:number,a:number,k:number){
  const {p,x,y,seed,dir}=b
  const spread=.409+out(t)*1.092
  // Les segments magenta et cyan se détachent des crêtes et se décalent
  // horizontalement. La séparation centrale laisse les deux poses lisibles.
  for(let i=0;i<18;i++){
    const j=seed+31*i,side=i%2?1:-1
    const f=(Math.floor(i/2)+1)/9,phase=6.34*f-t*3.23
    const vx=(side*f+.135*dir*t)*spread
    const vy=Math.sin(phase)*(.18+.118*noise(j+17))*(1-.54*t)
    const xx=x+k*vx,yy=y+k*(vy+.067*t)
    const dx=k*(.016+.022*noise(j+6))
    const h=k*(.037+.128*noise(j+14))*a*(1-.58*f)
    const z=.311*Math.sin(phase+2.291)-.104
    const tint=i%2?p.light:p.accent
    const r=dx+.009*k,d=h+.014*k
    s.start()
    s.edge(xx-r,yy-d,z,xx+r,yy-d,z,INK,.79*a)
    s.edge(xx-r,yy+d,z,xx+r,yy+d,z,p.deep,.68*a)
    s.start()
    s.edge(xx-dx,yy-h,z,xx+dx,yy-h,z,tint,.93*a)
    s.edge(xx-dx,yy+h,z,xx+dx,yy+h,z,p.core,.623*a)
    const end=yy+side*(.14+.291*t)*k
    s.start()
    s.edge(xx-1.14*dx,end,z,xx+1.14*dx,end,z,tint,a)
    s.edge(xx-1.14*dx,end+.021*k,z,xx+1.14*dx,end+.021*k,z,p.body,.61*a)
  }
}

function rubble(s:Space,b:Burst,t:number,a:number,k:number){
  const {p,seed,x,dir}=b
  // La poussière retombe dès que les fragments touchent les dalles.
  for(let i=0;i<11;i++){
    const j=seed+47*i
    const v=t*(1.17+.623*noise(j+12))
    const r=k*(.041+.099*noise(j+8))
    const side=i%3===0?-1:1
    const xx=x+k*dir*side*(.112+(.461+noise(j+5)*.931)*out(v*.83))
    const z=.271+1.29*(noise(j+18)-.437)*(.43+.83*t)
    const angle=side*(v*1.769+.731*noise(j+27))
    const lift=v<1?4*v*(1-v):v<1.38?(v-1)*(1.38-v)*3.411:0
    const h=k*(.219+.812*noise(j+2))*lift
    const d=r*(1-.471*clamp(v-1))
    s.stone(xx,.75*d+h,z,d*.497,d,angle,a,p)
    s.triangle(xx-d,.015,z-.061,xx+.842*d,.015,z+.022,xx+.82*d,.015,z+.074,INK,.4*a)
    if(v>1&&v<1.45){
      const f=(v-1)/.45,dust=.086*k*(1-f)
      const px=xx+.278*f*dir*side
      s.triangle(px-dust,.029,z,px+dust,.029,z,px,.027+dust,z,p.light,a*.71,p.deep,0)
    }
  }
}

export function residueLife(b:Burst,reduced:boolean){
  if(reduced||b.variant||b.type!=='hit'||(b.action!=='skill'&&!b.closing))return b.life
  return b.life+(b.closing?finishLength:echoLength)[b.id]
}
export function decay(s:Space,b:Burst){
  if(b.variant||b.type!=='hit'||(b.action!=='skill'&&!b.closing))return b.life
  const end=residueLife(b,s.reduced)
  if(s.reduced){
    // Un indice compact de direction reste visible pendant la sortie de pose.
    // Deux marques fixes s'effacent, sans impulsion lumineuse supplémentaire.
    const u=b.t/b.life
    const a=clamp(2.816*(u-.134))*clamp(2.172*(1-u))
    if(a>.01)for(let i=0;i<2;i++){
      const r=b.size*(.437+.138*i)
      const k=b.id===1?.37:b.id===3?.713:1
      const t=b.id===0?-1.527:b.id===1?-1.065:b.id===2?(i?.023:-1.409):-1.218
      const d=b.dir
      s.arc(b.x+.037*d,b.y,-.282,r*d*k,r,t,b.id===2?1.091:1.817,.103,i?b.p.body:b.p.light,.77*a,0,.176,true,b.p.accent,.543*a,5)
    }
    return b.life
  }
  const start=b.closing?.189:.076
  const t=clamp((b.t-start)/(end-start))
  const a=clamp(4.471*t)*clamp((1-t)*1.727)
  if(a<.018)return end
  const k=b.closing?1.264:b.size
  if(b.id===0)sparks(s,b,t,a,k)
  else if(b.id===1)vortices(s,b,t,a,k)
  else if(b.id===2)harmonics(s,b,t,a,k)
  else rubble(s,b,t,a,k)
  return end
}
