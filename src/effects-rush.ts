import type {FighterState} from './combat'
import type {Space} from './effects-space'
import {clamp,frost,gold,INK,noise,out,TAU,type Burst,type Paint} from './effects-style'

/** Trois passages de pinceau, du bord d'encre au filet clair. Le talon
 * s'effile dans la direction quittée, même lorsque le masque recule. */
function ribbon(
  s:Space,x:number,y:number,d:number,z:number,length:number,lift:number,
  bow:number,width:number,a:number,p:Paint
){
  const n=s.reduced?3:5
  for(let layer=0;layer<(s.reduced?2:3);layer++){
    s.start()
    const c=layer===0?INK:layer===1?p.body:p.core
    const light=layer===1?p.light:c
    const opacity=a*(layer===0?.81:layer===1?.93:.88)
    for(let i=0;i<=n;i++){
      const u=i/n,k=4*u*(1-u),t=1-u
      const px=x-length*d*u,py=y+lift*u+bow*k
      const w=width*(.32*t+.86*k*(1-.63*u))
      const half=w*(layer===0?1:layer===1?.73:.233)
      const cy=py+(layer===2?w*.315:0)
      const alpha=opacity*(1-.93*u*u)
      s.edge(px,cy+half,z,px-d*.066*k,cy-half,z-.016,light,alpha,c,.84*alpha)
    }
  }
}

function wake(s:Space,b:Burst,k:number,a:number){
  const {x,y,p,dir:d}=b
  // Le cercle de départ de la ruée aérienne reste suspendu au point
  // de poussée. Une sortie de garde renvoie la vague vers l'adversaire.
  const backwards=b.action==='backdash'&&!b.escape
  const tint=b.escape?frost:b.cancel?gold:p
  const w=(b.escape?.51:b.air?.37:.28)+.18*k,h=(b.escape?.26:b.air?.56:.69)+.23*k
  const angle=backwards?-1.31:1.84
  const centerY=y+(b.escape?.34:b.air?.86:.95)
  const span=s.reduced?2.16:2.44
  const z=b.cancel?.086:-.24
  s.arc(x,centerY,z,d*w,h,angle,span,.213,INK,a*.91,.067,.37,true,INK,.63*a)
  s.arc(x,centerY,z,d*w*.98,h*.98,angle+.04,span-.09,.138,tint.core,a,.067,.37,true,tint.body,.94*a)
  if(!s.reduced)s.arc(x-d*.036,centerY,z,d*w*1.25,h*1.11,angle-.12,span*.64,.061,tint.light,.9*a,.071,.39,true)
  if(b.cancel){
    // Double griffe dorée. La trajectoire passe devant le bas de la
    // veste, même si les deux combattants sont encore épaule à épaule.
    for(let i=0;i<2;i++){
      const offset=x-d*(.17+.234*i-.169*k)
      s.arc(offset,centerY,.532,d*.42,.574,2.104,1.947,.357,INK,a,.04,.021,true,INK,.77*a)
      s.arc(offset,centerY,.535,d*.40,.566,2.126,1.89,.242,tint.core,a,.04,.021,true,tint.body,a)
    }
  }
}

function release(s:Space,b:Burst){
  const u=clamp(b.t/.245),a=clamp((1-u)*1.78)
  if(!a)return
  const {x,y}=b,p=frost,k=s.reduced?.41:out(u)
  const r=.963+.977*k
  // Éclatement de la garde vers l'extérieur. Les flancs portent la couleur,
  // le centre reste libre pour la première pose de reprise.
  for(let i=0;i<6;i++){
    const angle=i*TAU/6-.521,span=.913
    s.arc(x,y,-.35,r,r*.79,angle,span,.178,INK,.91*a,.083,.05,true,INK,.24*a)
    s.arc(x,y,-.35,r*.98,r*.775,angle,span,.12,p.core,a,.083,.05,true,p.body,.8*a)
    // Le bouclier éclate vers les côtés du buste. Ses morceaux passent
    // au premier plan sous les épaules, puis rejoignent le front bleu.
    if(i===0||i===3){
      const q=clamp(1.37-2.37*u),h=.51+.33*k,d=i===0?1:-1
      const xx=x+d*.81*k
      s.arc(xx,y-.072,.474,d*.593,h,-1.099,2.219,.263,INK,q,.063,.17,true,INK,.68*q)
      s.arc(xx,y-.072,.478,d*.569,h,-1.047,2.135,.19,p.core,q,.063,.17,true,p.light,.88*q)
      if(!s.reduced)s.arc(xx,y-.072,.482,d*.45,h*.861,-1.02,1.836,.094,p.light,q,.063,.17,true,p.body,q)
    }
    if(s.reduced)continue
    for(let j=0;j<3;j++){
      const t=angle+.278*j,c=Math.cos(t),v=Math.sin(t)
      const h=(.088+.38*noise(b.seed+i*31+j))*a,w=.036*a
      const xx=x+c*r*.87,yy=y+v*r*.74
      s.triangle(xx,yy,-.23,xx-v*w,yy+c*w,-.19,xx+c*h,yy+v*h,-.17,j?p.light:INK,a,p.core,.21*a)
    }
  }
}

/** L'apparition est liée à l'événement, la longueur à la distance parcourue.
 * Les traînées se terminent aussitôt qu'une autre action prend la main. */
export function rush(s:Space,b:Burst,f:FighterState){
  if(b.burst){release(s,b);return}
  const age=60*b.t
  const retreat=b.action==='backdash'
  const limit=b.escape?9:b.air?10:retreat?12:11
  const a=clamp((limit-age)/4.3)
  if(!a)return
  const d=b.dir,p=b.p,k=out(age/limit)
  if(b.air||b.escape||b.cancel)wake(s,b,k,clamp((8-age)/4.5))
  if(f.action!==b.action&&!(b.escape&&f.action==='rise')&&age>1.5)return
  const travel=clamp((f.x-b.x)*d)
  const air=b.air||!f.onGround
  // Une butée de mur donne une poussée ramassée et aucun long sillage.
  const room=clamp(travel*8.5)
  const power=(.56+.3*room+.14*clamp(travel*3.1))*a
  const len=(.44+.37*room+.47*travel)*(s.reduced?.74:1)
  const y=air?f.y:0
  const n=s.reduced?2:3
  for(let i=0;i<n;i++){
    const upper=i===0,middle=i===1
    const h=b.escape?(.48-.146*i)*(.96+.78*clamp((age-2)/6)):
      (upper?1.31:middle?.92:.46)+(air?.08:retreat?-.109:0)
    const start=f.x-d*(upper?.18:middle?.24:.13)
    const bow=b.escape?.087:retreat?(middle?-.186:-.119):upper?.069:middle?.023:-.083
    const trail=len*(upper?.77:middle?1.15:.88)
    const lift=b.escape?.039:air?(upper?.22:middle?-.08:-.22):retreat?.437:-.164
    const tint=b.escape?frost:b.cancel&&middle?gold:p
    ribbon(s,start,y+h,d,-.39+.061*i,trail,lift,bow,(middle?.108:.067)*power,power,tint)
  }
  if(s.reduced)return
  for(let i=0;i<7;i++){
    const key=b.seed+i*43
    const cx=f.x-d*(.38+.35*noise(key))
    const cy=b.escape?.17+.389*noise(key+2):y+.42+1.11*noise(key+2),tip=cy+(retreat?.047:-.093)
    const w=power*(.009+.011*noise(key+3))
    s.triangle(cx,cy-w,-.15,cx,cy+w,-.12,cx-d*len*(.48+.65*noise(key+1)),tip,-.22,i%2?p.core:INK,power,p.light,0)
  }
}
