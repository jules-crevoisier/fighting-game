import {move,type FighterState} from './combat'
import type {Space} from './effects-space'
import {clamp,INK,noise,out,TAU,WHITE,type Burst} from './effects-style'

/** Les dégâts varient avec la série de coups. Le dernier projectile d'Echo
 * peut aussi arriver après la fin de son animation. L'impulsion de la cible
 * le distingue des trois ondes précédentes, indépendamment de la distance. */
export function closingStrike(source:FighterState,target:FighterState){
  const hits=move(source.id,'super')!.hits,last=hits[hits.length-1]
  if(last.shot)return target.action==='launch'&&Math.abs(target.vx)+.001>=last.push
  return source.action==='super'&&source.age>=last.from&&source.age<=last.to
}

/** Lune écarlate. Le croissant traverse l'arrière du plan de jeu tandis
 * que l'entaille la plus basse passe devant le point de contact. */
function moon(s:Space,b:Burst,u:number,a:number,k:number){
  const {x,y,p,dir,seed}=b
  const r=.82+1.09*k,phase=-1.52+u*1.07
  const px=x-.19*dir,py=y+.046
  s.arc(px,py,-.83,r*.94,r*.85,0,TAU,1,p.deep,0,0,0,false,INK,.56*a,4)
  for(let j=0;j<5;j++){
    s.start()
    for(let i=0;i<=31;i++){
      const v=i/31,t=phase+v*3.57
      const f=Math.sin(Math.PI*v)
      const w=f*(.64+.81*v)*(.358-.162*u)
      const d=r*(1-(j===0?-.033:j===1?.022:j===2?.055:j===3?.094:.21)*f)
      const h=d-r*w*(j===0?1.31:j===1?1:j===2?.534:j===3?.086:.27)
      const cx=dir*Math.cos(t),cy=.864*Math.sin(t)
      const z=-.87+.34*cy
      const c=j===0?INK:j===1?p.body:j===2?p.light:j===3?WHITE:p.core
      s.edge(px+cx*d,py+cy*d,z,px+cx*h,py+cy*h,z,c,a,
        j===0?p.deep:j===1?p.deep:j===2?p.core:j===3?WHITE:p.body,j===4?0:a)
    }
  }
  for(let i=0;i<13;i++){
    const t=phase+i*.29+.27*noise(i+seed)
    const d=r*(1+.181*noise(i+21))
    s.arc(px,py,-.77,dir*d,d*.864,t,.12+.54*noise(i+71),.017+i%3*.009,i%3?p.light:p.core,a)
  }
  // La pointe se fend dans le sens du coup.
  for(let j=0;j<5;j++){
    s.start()
    for(let i=0;i<=22;i++){
      const v=i/22,d=(v-.39)*r*2.08
      const f=Math.sin(v*Math.PI)
      const dx=dir*d,dy=d*(.49+.056*d)+.057*Math.sin(v*TAU)
      const w=(j===0?.139:j===1?.096:j===2?.051:j===3?.018:.009)*f*a
      const yy=y+dy+(j===4?-.154:0)
      const z=.11-.59*dy-.281*d*d
      const c=j===0?INK:j===1?p.body:j===2?p.light:j===3?WHITE:p.core
      s.edge(x+dx,yy+w,z,x+dx,yy-w,z,c,a,j===1?p.light:c,a)
    }
  }
  for(let i=0;i<28;i++){
    const f=noise(seed+i*11),d=.08+f*2.51*k
    const px=x+dir*d,py=y+d*(.49+.056*d)+(.5-noise(seed+33+i))*.78
    const w=(.012+.036*noise(seed+i))*a
    s.triangle(px,py+w,-.68,px-w*dir,py-w,-.68,px+dir*w*9,py+w*4,-.54,i%3?p.light:INK,a,p.core,.21*a)
    if(i%2===0){
      const t=phase+i*.133+.071*noise(i+seed)
      const rx=r*(.78+.36*noise(seed+i+147)),ry=r*(.71+.27*noise(seed+i+23))
      const vx=dir*Math.cos(t),vy=Math.sin(t)
      const ox=x+rx*vx,oy=y+ry*vy
      s.triangle(ox-w,oy-w,-.65,ox+w,oy+w,-.67,ox-.36*dir*vy,oy+.36*dir*vx,-.63,i%4?p.light:INK,a,p.core,.07*a)
    }
  }
}

/** Point critique. Le front de la turbine se dilate autour d'un axe X
 * relevé. Les boucles en volume sont orientées dans le sens de la poussée. */
function exhaust(s:Space,b:Burst,u:number,a:number,k:number){
  const {x,p,dir,seed}=b
  const r=.388+.818*k,y=b.y-.138*k
  // Les nappes de vapeur s'étirent puis se rompent en volutes. Leur face
  // éclairée suit le front de compression, y compris au changement de côté.
  for(let i=0;i<9;i++){
    const random=seed+29*i,side=i%2?-1:1
    const h=(.181+.473*noise(random))*r
    const l=(1.34+.87*noise(random+11))*k
    s.start()
    for(let j=0;j<=10;j++){
      const t=j/10,f=Math.sin(Math.PI*t)
      const px=x+dir*(l*t-.221)
      const py=y+side*h*(t+.144*Math.sin(7*t+u*5)+.158*f*noise(random+j))
      const w=f*(.21+.231*noise(random+j))*r*(.8+.2*t)
      s.edge(px,py+w,-.86,px,py-w,-.84,i%2?INK:p.body,a*.78,p.deep,a*.49)
    }
  }
  for(let j=0;j<10;j++){
    const id=seed+31*j
    const angle=(j-4.5)*.51+.18*noise(id)
    const cs=Math.cos(angle),sn=Math.sin(angle)
    const d=(.54+.35*noise(id+8))*r
    const z=-.853+.038*j
    const cx=x+dir*(1.79*k+cs*d*.92)
    const cy=y+sn*d*.81
    const R=r*(.25+.188*noise(id+18))
    const spin=angle+u*(1.41+noise(id+42))
    const alpha=a*clamp((1.06-u)*2.1)*(.73+.24*noise(id+9))
    // Les lobes irréguliers se superposent. Une deuxième encre souligne
    // leur bord avant sans créer un disque de lumière uniforme.
    for(let l=0;l<3;l++){
      s.start()
      for(let i=0;i<=19;i++){
        const v=i/19,t=angle+(v-.5)*TAU
        const nx=dir*Math.cos(t),ny=Math.sin(t)
        const shred=.096*Math.sin(3*t+spin)+.055*Math.cos(5*t-spin)
        const top=R*(1+shred),m=Math.sin(v*Math.PI)
        const face=1-.27*Math.cos(2*t+spin)
        const outer=top*(l===0?1:l===1?.93:.83)
        const inner=l===0?0:outer-top*m*m*(l===1?.32:.074)*face
        const c=l===0?INK:l===1?p.light:p.core
        s.edge(cx+nx*outer,cy+ny*outer,z,cx+nx*inner,cy+ny*inner,z,
          c,alpha,l===0?p.deep:l===1?p.body:p.accent,l===0?.81*alpha:alpha)
      }
    }
    const start=angle-.78
    s.arc(cx,cy,z,dir*R*.72,R*.72,start,2.52,.184,p.body,alpha,0,0,true,p.light)
    s.arc(cx,cy,z,dir*R*.48,R*.48,start+.34,1.63,.163,p.accent,alpha)
  }
  for(let j=2;j>=0;j--){
    const t=j/2
    const cx=x+dir*(.18+(.34+1.42*t)*k)
    const cy=y+.146*t*k
    const h=r*(.52+.415*t),w=h*(.277+.079*t)
    const alpha=a*(1-.073*j)
    s.arc(cx,cy,-.386,w,h,0,TAU,.161,p.body,alpha*.624,w*.71,0,false,p.deep,.26*alpha)
    s.arc(cx,cy,-.386,w,h,0,TAU,.062,p.light,alpha,w*.71,0,false,p.core,alpha)
    s.arc(cx,cy,-.386,w*1.113,h*1.066,-1.7+.66*u,3.8,.019,WHITE,alpha,w*.761)
    for(let i=0;i<5;i++){
      const t=1.257*i+j*.669+u*4.15
      s.arc(cx,cy,-.347,w*1.19,h*1.15,t,.523,.056,p.accent,alpha,w*.8)
    }
  }
  for(let j=0;j<38;j++){
    const h=(noise(seed+9*j)-.5)*r
    const d=(.51+2.42*noise(seed+44*j))*k
    const w=(.012+.033*noise(seed+j))*a
    const endY=y+h*1.31+.19*k
    const px=x+dir*d
    s.triangle(x-dir*.17,y+h*.32-w,-.35,x+dir*.25,y+h*.32+w,-.35,px,endY,-.45,j%4?p.light:p.core,a,p.body,.14*a)
    if(j%2===0){
      const offset=x+dir*(.41+1.11*d)
      s.triangle(offset,endY-w,-.68,offset+dir*w,endY+w,-.62,offset+.17*dir,endY+.13*h,-.61,p.accent,.74*a,p.core,.12*a)
    }
  }
}

/** Basse fréquence. Les crêtes de la forme d'onde stéréo pilotent
 * les barrettes de l'analyseur, en phase avec la propagation du front. */
function stereo(s:Space,b:Burst,u:number,a:number,k:number){
  const {x,y,p,seed}=b
  const r=.49+1.15*k,extent=1.62+2.36*k
  const phase=u*8.21
  for(let j=0;j<2;j++){
    const sign=j?1:-1,c=j?p.accent:p.light
    s.arc(x+sign*.091,y,-.749,r*.79,r*.89,phase,TAU,.061,c,a,0,0,false,p.core,a*.61,4)
    for(let i=0;i<13;i++){
      s.arc(x+sign*.091,y,-.737,r*.878,r*.999,sign*phase*.38+i*TAU/13,.362,.084,c,a,0,0,false,p.body,.18*a)
    }
    for(let l=0;l<3;l++){
      s.start()
      for(let i=0;i<=60;i++){
        const t=i/30-1,h=Math.exp(-2.01*t*t)
        const v=Math.sin(9.43*t-phase)*(.66+.26*Math.cos(21.3*t-2*phase))
        const px=x+t*extent,py=y+sign*h*v*r
        const z=-.661+.331*h*Math.cos(9.43*t-phase)
        const w=(l===0?.084:l===1?.054:.012)*h*a
        s.edge(px,py+w,z,px,py-w,z,l===0?INK:l===1?c:WHITE,a,l===0?p.deep:l===1?p.body:p.core,a)
      }
    }
    for(let i=-21;i<=21;i++){
      const t=i/21,h=Math.exp(-1.77*t*t)
      const px=x+t*extent,py=y+sign*.033
      const value=.3+.592*Math.abs(Math.sin(t*9.43-phase))+.193*noise(seed+i)
      const end=py+sign*h*value*r*.86,w=.036+.015*h
      s.start()
      s.edge(px-w,py,-.88,px+w,py,-.88,c,.79*a)
      s.edge(px-w,end,-.88,px+w,end,-.88,p.body,.24*a)
      if(i%2===0){
        const y1=end+.098*sign
        s.start()
        s.edge(px-w,y1,-.817,px+w,y1,-.817,c,a)
        s.edge(px-w,y1+.045*sign,-.817,px+w,y1+.045*sign,-.817,p.core,a)
      }
    }
  }
  for(let i=0;i<12;i++){
    const d=(noise(seed+i)-.5)*extent*.96
    const h=(noise(seed+i+77)-.5)*r*2.41
    const px=x+d,py=y+h,z=-.41-noise(seed+i+4)*.24
    s.triangle(px,py,z,px+.044,py+.058,z,px+Math.sign(d)*.37,py+.039,z,i%3?p.accent:p.light,a,p.core,.07*a)
  }
}

/** Ciel brisé. La fracture progresse depuis le sol. Les éclats de verre
 * se détachent ensuite du plan de la rupture en suivant leur propre inertie. */
function thunder(s:Space,b:Burst,u:number,a:number,k:number){
  const {x,p,dir,seed}=b
  const height=.55+3.35*k
  for(let j=0;j<4;j++){
    const side=j%2?-1:1
    const dx=j===0?.71:j===1?-.82:j===2?1.761:2.41
    const h=height*(j===0?1:j===1?.816:j===2?.92:.57)
    for(let l=0;l<(j===0?4:3);l++){
      s.start()
      for(let i=0;i<=14;i++){
        const f=i/14
        const mid=Math.sin(Math.PI*f)
        const offset=(noise(seed+j*37+i)-.5)*(.14+.611*mid)
        const px=x+dir*(dx*f+offset+.11+side*.165*mid)
        const py=.036+h*f
        const z=-.638-.14*Math.sin(f*TAU+j)
        const weight=(j===0?1:.435)*(.54+noise(seed+77+i)*.76)
        const a1=a*s.headroom(px,py,z)
        const w=(l===0?.29:l===1?.182:l===2?.076:.031)*weight*(.11+.87*mid)*a1
        s.edge(px-w,py,z,px+w,py,z,l===0?INK:l===1?p.light:l===2?p.accent:WHITE,a1,
          l===0?p.deep:l===1?p.body:l===2?p.accent:WHITE,a1)
      }
    }
    for(let i=0;i<5;i++){
      const f=.23+.144*i
      const px=x+dir*(dx*f+.16),py=.035+h*f
      const d=(.23+noise(seed+i*12+j)*.68)*k*side
      const z=-.771
      s.triangle(px-.09,py,z,px+.09,py,z,px+d*dir,py+.62*Math.abs(d),z-.11,p.body,.92*a,p.light,.08*a)
    }
  }
  for(let i=0;i<22;i++){
    const t=u*(.74+.74*noise(i+seed+991))
    if(t>=1)continue
    const d=.12+1.96*noise(i+seed)
    const px=x+dir*(.46+(i%3?-1:1)*d*k)
    const py=(.41+2.41*noise(i+seed+179))*k-.54*t*t
    const h=.075+.25*noise(i+seed+37)
    const z=-.81+.422*t
    if(py>h*.64)s.stone(px,py,z,h*.32,h,(i%2?.823:-.418)+1.4*t,a*(1-.62*t),p)
  }
}

/** En mouvement réduit, une empreinte immobile derrière la silhouette
 * distingue le dernier contact. Seule sa densité diminue, sans éclair. */
function emblem(s:Space,b:Burst,u:number){
  const {p,id,dir,x,y}=b,a=.82*clamp(1.11-u*1.521),z=-.719
  if(a<.013)return
  if(id===0){
    // Double croissant.
    for(let i=0;i<2;i++){
      const r=1.177-.334*i,cx=x+dir*(.074-.394*i)
      s.arc(cx,y,z,r*dir,r,-1.725+.641*i,3.682,.283,INK,a,0,0,true,p.deep)
      s.arc(cx,y,z,r*.969*dir,r*.969,-1.521+.644*i,3.336,.192,p.light,a,0,0,true,p.body)
      s.arc(cx,y,z,r*.919*dir,r*.919,-1.117+.54*i,2.733,.052,p.core,a)
    }
  }else if(id===1){
    // Une chambre de compression ouverte vers l'adversaire.
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,cy=y-.097
      s.triangle(x,cy+.241*sign,z,x+dir*1.527,cy+.78*sign,z,x+dir*1.527,cy+.314*sign,z,p.deep,a*.631,p.body,.061*a)
      s.triangle(x,cy+.24*sign,z,x+dir*1.363,cy+.624*sign,z,x+dir*1.916,cy+.768*sign,z,p.light,a,p.core,.53*a)
    }
    for(let j=0;j<3;j++){
      const cx=x+(.32+.533*j)*dir,h=.524+.173*j
      s.arc(cx,y-.097,z,h*.331,h,0,TAU,.227,INK,a,.171,0,false,p.body)
      s.arc(cx,y-.097,z,h*.316,h*.941,0,TAU,.14,p.light,a,.171,0,false,p.core)
      for(let i=0;i<4;i++)s.arc(cx,y-.097,z,.373*h,h*1.084,.062+1.57*i,1.21,.059,p.accent,a,.169,0,false)
      const y1=y+.271*(j-1)-.087
      s.triangle(x,y1-.065,z,x,y1+.065,z,x+dir*2.176,y1+.18*(j-1),z,p.light,a,p.core,.447*a)
    }
  }else if(id===2){
    // Les deux canaux stéréo s'écartent autour de l'oscillogramme.
    const r=Math.min(.933,y+.091)
    for(let j=0;j<2;j++){
      const cx=x+(j?.237:-.237)
      s.arc(cx,y,z,r,r,.512+j*3.14,4.478,.144,p.deep,a,0,0,true,INK)
      s.arc(cx,y,z,r*.963,r*.963,.53+j*3.14,4.214,.099,j?p.accent:p.light,a,0,0,true,p.core)
      for(let i=0;i<5;i++){
        const px=x+(j?1:-1)*(.513+i*.221),h=[.213,.461,.336,.21,.109][i]
        for(let l=0;l<2;l++){
          const w=l?.033:.057,k=l?h-.048:h
          s.start()
          s.edge(px-w,y-k,z,px+w,y-k,z,l?p.body:INK,a)
          s.edge(px-w,y+k,z,px+w,y+k,z,l?p.light:INK,a)
        }
      }
    }
  }else{
    // Grandes facettes soulignées par un bord clair, sans arcs électriques.
    for(let j=-2;j<=2;j++){
      const px=x+dir*j*.32,h=1.581-.242*Math.abs(j),tip=px+.245*j*dir
      s.triangle(px-.24,.013,z,px+.24,.013,z,tip,h,z,INK,a,p.deep,a)
      s.triangle(px-.201,.038,z,px+.023,.038,z,tip,h*.924,z,p.body,a,p.light,a)
      s.triangle(px+.156,.031,z,px+.201,.031,z,tip,h*.966,z,p.accent,a,p.core,a)
    }
  }
}

export function finale(s:Space,b:Burst){
  const u=b.t/b.life
  if(s.reduced){emblem(s,b,u);return}
  const open=out(u*3.28),alpha=clamp(1.46-u*1.658)
  if(alpha<.012)return
  if(b.id===0)moon(s,b,u,alpha,open)
  else if(b.id===1)exhaust(s,b,u,alpha,open)
  else if(b.id===2)stereo(s,b,u,alpha,open)
  else thunder(s,b,u,alpha,open)
}
