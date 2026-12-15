import type {Projectile} from './combat'
import type {Space} from './effects-space'
import {clamp,INK,noise,out,TAU,WHITE,type Burst,type Paint} from './effects-style'

/** Débris déterministes distribués autour du point de contact et entraînés
 * dans la direction du coup. Le sol intercepte les étincelles qui retombent. */
export function spray(s:Space,b:Burst){
  const {p,id,x,y,dir,seed,type}=b
  const u=b.t/b.life
  const finish=type==='ko',isGround=type==='land'||type==='jump'||type==='dash'||type==='quake'
  const launch=type==='projectile',charge=type==='super'
  const size=b.size*(s.reduced?.56:1)
  const quantity=finish?88:type==='quake'?51:charge?49:isGround?15:launch?11:type==='block'?21:b.closing?26:43
  const count=s.reduced?Math.ceil(quantity*.31):quantity
  for(let i=0;i<count;i++){
    const k=seed+11*i
    const a=TAU*(i/count+.108*noise(k))
    const speed=.45+noise(k+1)*1.1,t=u*(.98+noise(k+2)*.85)
    if(t>=1)continue
    const span=charge?1.65-1.6*t*t:(.08+out(t*.77))*(finish?2.16:isGround?.81:1)
    const vx=(Math.cos(a)+(launch?.84:charge?0:.32))*dir
    const vy=(isGround?Math.abs(Math.sin(a)):.97*Math.sin(a))*(isGround&&type!=='quake'?.48:1)
    const d=size*speed*span
    const z=(noise(k+3)-.44)*d
    const px=x+d*vx,py=y+d*vy-(charge?0:1.55*t*t*b.life)
    if(py<.014)continue
    const alpha=clamp(2.4*(1-t))
    const w=(.008+noise(k+4)*.013)*size*alpha
    const len=(.04+noise(k+5)*.24)*size*(1-t)*(finish?1.43:1)
    const c=i%4===0?p.accent:i%3===0?p.body:p.light
    if(i%4===0&&!launch&&type!=='parry'&&!charge){
      if(type==='quake'||finish||isGround||id===3||type==='break'){
        s.stone(px,py,z,w*1.16,w*(1.9+noise(k+6)*1.7),a+11*t,alpha,p)
      }else{
        s.triangle(px,py,z,px-vx*len-w,py-vy*len,z+w,px-vx*len,py-vy*len+w*1.7,z,INK,alpha)
      }
    }else{
      const lx=px-vx*len,ly=py-vy*len
      s.triangle(px-vy*w,py+vx*w,z,px+vy*w,py-vx*w,z,lx,ly,z-.015,c,alpha,p.body,.25*alpha)
      if(!s.reduced&&i%3){
        s.triangle(px-vy*w*.45,py+vx*w*.45,z,px+vy*w*.43,py-vx*w*.43,z,lx,ly,z,WHITE,alpha,p.core,.53*alpha)
      }
    }
  }
}

/** Sceau du super derrière le masque. Chaque géométrie reprend la spécialité
 * du personnage, puis se fragmente dans la direction de sa première attaque. */
export function seal(s:Space,b:Burst){
  const {p,id,dir}=b,u=b.t/b.life
  const open=out(u*3.65),fade=clamp(1.38-u*1.45)
  const a=fade*(s.reduced?.46:1)
  if(a<.03)return
  const turn=u*(s.reduced?.15:1)
  const x=b.x-dir*(.18+.45*turn),y=b.y+.018,z=-.73
  const r=(.57+.55*open+.4*turn)*(s.reduced?.79:1)
  // L'aplat sombre dessiné sur un plan en retrait ne recouvre jamais le combattant.
  s.arc(x,y,z,r*1.43,r*1.43,0,TAU,.36,p.body,0,0,0,false,p.light,.41*a)
  s.arc(x,y,z,r,r,0,TAU,1,p.deep,.92*a,0,0,false,INK,.37*a)
  s.arc(x,y,z,r,r,0,TAU,.125,INK,.91*a,0,0,false)
  s.arc(x,y,z,r*.97,r*.97,0,TAU,.05,p.light,a,0,0,false,p.body)
  if(!s.reduced){
    for(let i=0;i<43;i++){
      const t=TAU*i/43+turn
      const d=(1.03+.09*noise(i+821))*r
      const h=(.04+.72*noise(i+899)**3)*r
      const cs=Math.cos(t),sn=Math.sin(t),px=x+cs*d,py=y+sn*d
      const w=.018*r*noise(i+78)
      s.triangle(px-sn*w,py+cs*w,z,px+sn*w,py-cs*w,z,px+cs*h,py+sn*h,z-.08,i%4===0?p.core:p.light,a,p.body,0)
    }
    // Traits d'appel qui se rabattent vers l'axe du combattant.
    for(let i=0;i<3;i++){
      const d=r*(.89-.093*i)
      s.arc(x,y,z,d,d,turn*4+i*2.35,1.04,.012,p.core,a*.83)
      s.arc(x,y,z,d,d,-turn*4+i*2.27,1.61,.011,p.light,a*.74)
    }
  }
  const leaves=id===0?3:id===1?6:id===2?2:4
  for(let i=0;i<leaves;i++){
    const t=i*TAU/leaves+turn*(id===0?3.2:id===1?-1.5:1.27)
    const w=(id===0?.85:id===1?.71:.91)*TAU/leaves
    const R=r*(1.03+turn*.12),c=id===3?p.accent:p.core
    s.arc(x,y,z,R,R,t,w,id===1?.17:.058,c,a,0,0,id!==1,p.light,.91*a)
    s.arc(x,y,z,R*1.02,R*1.02,t+.11,w*.82,.011,WHITE,a)
    if(!s.reduced)s.arc(x,y,z,r*.83,r*.83,-t,w,.028,p.light,a)
    if(id===0){
      // Trois crocs effilés à la périphérie de l'éclipse.
      s.arc(x,y,z,r*1.19,r*1.19,t-.25,w,.135,p.body,a,0,0,true,p.light,.79*a)
      s.arc(x,y,z,r*1.13,r*1.13,t-.19,w*.86,.019,p.core,a)
      // Chaque canine est courbe, taillée dans le disque, avec un biseau chaud.
      for(let j=0;j<3;j++){
        s.start()
        for(let l=0;l<=10;l++){
          const u=l/10,phi=t+.89*u-.17
          const h=1.13+.13*u-.19*Math.sin(Math.PI*u)
          const w=(j===0?.34:j===1?.26:.068)*r*(1-u)
          const d=(h-(j===0?0:j===1?.024:.071)*(1-u))*r
          const cs=Math.cos(phi),sn=Math.sin(phi)
          s.edge(x+d*cs,y+d*sn,z,x+(d-w)*cs,y+(d-w)*sn,z,
            j===0?INK:j===1?p.body:p.core,a,j===0?p.deep:j===1?p.light:WHITE,a)
        }
      }
      for(let j=0;j<4;j++){
        const d=r*(1.15+.032*j)
        s.arc(x,y,z,d,d,t+.46+.07*j,.29,.017,j%2?p.core:p.light,a)
      }
    }
    if(id===1){
      s.arc(x,y,z,r*.78,r*.78,t+.17,w*.77,.3,p.body,a,0,0,false,p.light)
      s.arc(x,y,z,r*.76,r*.76,t+.19,w*.19,.16,INK,a,0,0,false)
      s.arc(x,y,z,r*.97,r*.97,t+.06,w*.49,.067,p.deep,a,0,0,false)
      s.arc(x,y,z,r*.97,r*.97,t+.071,w*.13,.067,p.accent,a,0,0,false)
      for(let j=0;j<4;j++)s.arc(x,y,z,r*1.11,r*1.11,t+j*.091,.052,.054,p.accent,a,0,0,false)
      for(let j=0;j<3;j++)s.arc(x,y,z,r*.75,r*.75,t+.52+j*.071,.036,.23,p.deep,a,0,0,false)
    }
    if(id===3){
      const theta=t+.2,cs=Math.cos(theta),sn=Math.sin(theta)
      const px=x+cs*r*.63,py=y+sn*r*.63
      const tx=x+(cs-sn*.06)*r*1.48,ty=y+(sn+cs*.06)*r*1.48
      const ex=x+Math.cos(theta+.49)*r,ey=y+Math.sin(theta+.49)*r
      const mx=x+Math.cos(theta+.14)*r,my=y+Math.sin(theta+.14)*r
      s.triangle(px,py,z,ex,ey,z,tx,ty,z,p.deep,a,p.light,a)
      s.triangle(px,py,z,mx,my,z,tx,ty,z,INK,a,p.body,a)
      s.triangle(mx,my,z,ex,ey,z,tx,ty,z,p.body,a,p.accent,a)
      s.triangle(mx,my,z,mx+.066*sn,my-.066*cs,z,tx,ty,z,p.accent,a,WHITE,a)
      s.triangle(ex,ey,z,ex+.044*sn,ey-.044*cs,z,tx,ty,z,INK,a,p.deep,a)
      s.triangle(ex,ey,z,mx,my,z,px,py,z,INK,a,p.deep,a)
      s.triangle(ex,ey,z,ex-.041*sn,ey+.041*cs,z,px,py,z,p.light,a,p.core,a)
      if(!s.reduced)for(let j=0;j<3;j++){
        const phi=theta+.63+j*.209,d=r*(1.09+noise(i*3+j)*.14)
        s.stone(x+Math.cos(phi)*d,y+Math.sin(phi)*d,z,.036*r,.141*r*(1-j*.21),-phi+1.57,a,p)
      }
    }
  }
  if(id===2){
    for(let i=0;i<54;i++){
      const t=i*TAU/54+turn
      const dr=.12+.05*Math.cos(23*turn+i*.7)+.095*noise(i+9)
      s.arc(x,y,z,r*(1+dr),r*(1+dr),t,.071,dr,i%6===0?p.accent:p.light,a,0,0,false,p.core)
      if(i%2===0)s.arc(x,y,z,r*.87,r*.87,t,.071,.11,i%6===0?p.accent:p.light,a,0,0,false,p.body)
    }
    for(let i=-18;i<=18;i++){
      const px=x+i*r*.13,h=(.16+.31*Math.cos(i*.79+turn*11)**2)*r*(1-Math.abs(i)/19)
      s.triangle(px-r*.04,y,z,px+r*.04,y,z,px,y+h,z,p.accent,a,p.core,a)
      s.triangle(px-r*.04,y,z,px+r*.04,y,z,px,y-h,z,p.accent,a,p.body,a)
    }
  }
  if(!s.reduced)s.wake(b.x,0,(.59+1.1*open),p,.9*fade,turn*2)
}

/** Anneaux de compression sur les plans YZ. Les ellipses se décalent au
 * passage de chaque jet pour garder la vitesse lisible à caméra oblique. */
export function pressure(s:Space,b:Burst){
  const {x,y,p,dir}=b,u=b.t/b.life,a=clamp(1.04-1.13*u)
  const size=b.size*(s.reduced?.64:1)
  const r=(.28+.58*out(u))*size
  for(let i=0;i<(s.reduced?1:3);i++){
    const px=x-(.26+i*.29)*dir*out(u*1.29),z=.13*i
    const R=r*(1-i*.11)
    s.arc(px,y,z,R*.26,R,u*5+i,TAU,.07,p.core,a,0,-R*.15,false,p.light)
    s.arc(px,y,z,R*.32,R*1.12,-4*u-i,4.1,.11,p.light,a,0,R*.36,true,p.accent,.3*a)
  }
  for(let j=0;j<(s.reduced?3:12);j++){
    const phi=TAU*j/12,force=noise(b.seed+j),h=.39+force*.84
    s.start()
    for(let i=0;i<=7;i++){
      const t=i/7,theta=phi-.86*t-.88*u
      const d=(.41+.36*t+.34*u)*r
      const px=x-dir*(.02+h*t*(.49+.95*u))*size
      const py=y+d*Math.sin(theta),pz=d*Math.cos(theta)
      const w=.051*size*Math.sin(t*Math.PI)*(1.26-t)
      s.edge(px,py+w,pz,px,py-w,pz,j%3?p.light:p.accent,a,p.core,a*(1-t))
    }
  }
}

/** Incisions de Kiba, modelées en trois dimensions autour du torse. */
export function blades(s:Space,b:Burst){
  const {x,y,p,dir}=b,u=b.t/b.life,a=clamp((1-u)*1.61)
  const r=b.size*(.6+.64*out(u*1.16))
  const count=s.reduced?1:3
  for(let j=0;j<count;j++){
    const d=j*.17
    for(let l=0;l<(s.reduced?2:4);l++){
      s.start()
      for(let i=0;i<=21;i++){
        const f=i/21,t=(-1.5+f*(2.85-.56*u)+u*.45)*(j===2?-1:1)
        const radius=r*(1-.12*j)
        const px=x+dir*radius*(Math.cos(t)-.44-.47*u)
        const py=y+radius*Math.sin(t)*.77+d-.14
        const z=-radius*Math.sin(t)*.57-.16+d*.41
        const w=Math.sin(f*Math.PI)*(.37+f)*(.18-j*.032)*radius*(1-u)
        const nx=dir*Math.cos(t)*w,ny=Math.sin(t)*w
        const h=l===0?1.28:l===1?1:l===2?.32:.08
        const o=l===2?.53:l===3?1.66:0
        s.edge(px+nx*(o+h),py+ny*(o+h),z,px+nx*(o-h),py+ny*(o-h),z,
          l===0?INK:l===1?p.light:l===2?WHITE:p.core,a,l===0?INK:l===1?p.body:p.core,a)
      }
    }
  }
}

/** La faille parcourt le sol. Les pans de roche jaillissent à mesure que
 * l'onde avance puis retombent, sans générer d'entités physiques. */
export function quake(s:Space,b:Burst){
  const {p,x,dir,seed}=b,u=b.t/b.life
  const w=b.size*(s.reduced?.61:1)
  const a=clamp((1-u)*1.66)
  s.wake(x,0,w*(.45+out(u*1.31)*1.57),p,a,u*2)
  // Front de la faille entre les poings et la portée finale de l'onde.
  const end=b.action==='super'?1.145:.829
  const front=x+dir*end*out(u*2.83)
  const crest=clamp(1.34-u*1.83)
  if(crest>0){
    const height=w*(s.reduced?.27:.45)*crest
    for(let i=0;i<3;i++){
      const z=(i-1)*.144
      s.start()
      for(let j=0;j<=13;j++){
        const t=j/13
        const px=front-dir*end*t*.79
        const h=height*(1.07-.69*t)*(.39+.61*noise(seed+45*i+j))
        s.edge(px+h*dir*.51,h,z,px,.016,z-.08,i===0?p.accent:p.light,a,p.body,.23*a)
      }
    }
    for(let i=0;i<(s.reduced?3:8);i++){
      const d=(.5-noise(seed+16*i))*.34
      const h=height*(.18+.46*noise(seed+21*i))
      const px=front+dir*d
      s.stone(px,h*.69,.21+d,h*.23,h,.46*dir,a,p)
    }
  }
  const n=s.reduced?5:13
  for(let i=0;i<n;i++){
    const theta=i*TAU/n
    const len=(.5+noise(seed+15*i)*1.3)*w
    const dx=Math.cos(theta)*len,dz=Math.sin(theta)*len*.73
    for(let l=0;l<3;l++){
      s.start()
      for(let j=0;j<=7;j++){
        const f=out(u*3)*j/7
        const h=(.5-noise(seed+7*i+j))*.24*w
        const k=(l===0?.073:l===1?.041:.013)*w*(1-f)*a
        const px=x+f*dx-h*Math.sin(theta),pz=dz*f+h*Math.cos(theta)
        s.edge(px+k*Math.sin(theta),.015,pz-k*Math.cos(theta),px-k*Math.sin(theta),.015,pz+k*Math.cos(theta),l===0?INK:l===1?p.body:p.accent,a)
      }
    }
    const fall=clamp((u-.15*noise(seed+89+i))*1.6)
    if(!fall||fall>=1)continue
    const r=(.27+.54*fall)
    const h=(.085+.28*noise(seed+i+48))*w*Math.sin(Math.PI*fall)
    s.stone(x+dx*r,h+(.09+.33*fall)*h,dz*r,.48*h,h,theta+.78*fall,a,p)
  }
  // Éclats d'énergie qui percent les roches par derrière.
  for(let i=0;i<(s.reduced?3:11);i++){
    const f=i/10,h=(.36+noise(i+seed)*1.47)*w*clamp(1.19-u*2.35)
    if(h<=0)continue
    const px=x+dir*w*(f-.37),tip=px+(f-.36)*h*.76*dir
    const z=-.21-noise(i+seed+8)*.45
    s.triangle(px-.14*w,.01,z,px+.14*w,.01,z,tip,h,z+.1,p.body,a,p.light,0)
    s.triangle(px-.061*w,.01,z,px+.07*w,.01,z,tip,h,z+.1,p.accent,a,p.accent,.1*a)
  }
}

export function pulse(s:Space,shot:Projectile,p:Paint,id:number,time:number,tail=1){
  const {x,y,vx,radius:r}=shot,d=Math.sign(vx)
  const phase=time*(s.reduced?2:9)+shot.id
  // Les filaments en hélice accompagnent le projectile dans l'espace.
  const count=s.reduced?1:3
  for(let i=0;i<count;i++){
    s.start()
    for(let j=0;j<=14;j++){
      const t=j/14,angle=phase+i*TAU/count-t*4.41
      const cx=x-d*(t*(3.74+.45*i)*tail-.63)*r
      const rr=r*(.6+.63*Math.sin(t*Math.PI))
      const cy=y+Math.sin(angle)*rr,cz=Math.cos(angle)*rr
      const w=r*(.4-.082*i)*Math.sin(t*Math.PI)
      s.edge(cx,cy+w,cz,cx,cy-w,cz,i===1?p.accent:p.light,1-t,p.body,1-t)
    }
  }
  if(id===2){
    for(let i=0;i<(s.reduced?1:3);i++){
      const o=x+r*(.66-.88*i*(.45+.55*tail))*d,R=r*(1.36+.14*i)
      s.arc(o,y,0,R*.34,R,phase+2*i,TAU,.099,i===1?p.accent:p.light,.91,R*.97,0,false,p.core,.74,4.2)
    }
  }
}

/** Contrechamp du coup décisif, visible à travers les vides des silhouettes.
 * La retombée du perdant et le bandeau de résultat restent au premier plan. */
export function finisher(s:Space,b:Burst){
  if(s.reduced)return
  const u=b.t/b.life
  const a=clamp((u-.05)*7.5)*clamp((.84-u)*2.76)
  if(a<.01)return
  const {x,y,p,id,dir,seed}=b
  const z=-.87,travel=out(u*1.35)
  const extent=.63+travel*1.56
  if(id===0){
    // Trois entailles décalées, comme la morsure du masque.
    for(let i=0;i<3;i++){
      const start=.38+.063*i
      for(let j=0;j<3;j++){
        s.start()
        for(let k=0;k<=18;k++){
          const v=k/18,t=(v-.39)*2.31*extent
          const px=x+dir*t,py=y+(i-1)*.29+t*start-.085*t*t
          const f=Math.sin(Math.PI*v)
          const w=(j===0?.156:j===1?.121:.029)*f*a*(1-v*.7)
          s.edge(px,py+w,z,px,py-w,z,j===0?INK:j===1?p.light:p.core,a*f,j===2?WHITE:p.body,.31*a*f)
        }
      }
    }
  }else if(id===1){
    // Franchissement successif de quatre fronts de pression.
    for(let i=0;i<4;i++){
      const px=x+(i-.62)*dir*.49*travel
      const r=extent*(1-i*.136)
      const c=i%2?p.core:p.light
      s.arc(px,y,z,r*.43,r,1.58+u*2,TAU,.069,c,a*.83,0,.26,false,p.body,.09*a)
      s.arc(px,y,z,r*.44,r*1.03,1.68+u*2,3.98,.016,c,a*.94)
      for(let j=0;j<4;j++)s.arc(px,y,z,r*.49,r*1.09,j*TAU/4+u*1.6,.59,.037,c,a*.85)
    }
  }else if(id===2){
    // Les fréquences se séparent en deux lobes de couleur.
    for(let k=0;k<2;k++){
      const col=k?p.accent:p.light
      const r=extent*(k?.79:.61)
      for(let i=0;i<36;i++){
        const t=i*TAU/36-.81*u
        const d=(.041+.138*noise(i+seed))*r
        s.arc(x,y,z,r,r,t,.081,.078,col,.82*a,0,0,false,p.body,.71*a)
        s.arc(x,y,z,r+d,r+d,t,.067,d/(r+d),col,a,0,0,false,p.core,.79*a)
      }
    }
    for(let i=-17;i<=17;i++){
      const t=i/17
      const px=x+t*extent*1.61,h=(1-.83*Math.abs(t))*(.21+.53*noise(seed+i))
      const col=i%3?p.light:p.accent
      s.triangle(px-.034,y,z,px+.034,y,z,px,y+h,z,col,a,p.core,.48*a)
      s.triangle(px-.034,y,z,px+.034,y,z,px,y-h,z,col,a,p.core,.48*a)
    }
  }else{
    // Éclats de roche et fissures qui convergent sur la dernière frappe.
    for(let i=0;i<9;i++){
      const phi=i*TAU/9+.34*noise(seed+i)
      const cs=Math.cos(phi),sn=Math.sin(phi)
      for(let j=0;j<2;j++){
        s.start()
        for(let k=0;k<12;k++){
          const t=k/11
          const w=(j===0?.058:.02)*(1-t)*a
          const bend=(.5-noise(seed+92*i+k))*.41*t
          const px=x+extent*(cs*t+sn*bend),py=y+extent*(sn*t-cs*bend)
          s.edge(px+sn*w,py-cs*w,z,px-sn*w,py+cs*w,z,j===0?p.body:p.accent,a,j===0?p.light:WHITE,a)
        }
      }
      const d=(.41+noise(seed+32*i)*.56)*extent
      s.stone(x+cs*d,y+sn*d,z,.041,.19,1.57-phi,a,p)
    }
  }
}
