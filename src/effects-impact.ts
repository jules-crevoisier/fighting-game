import {cut,diamond,disc,fill,hook,line,type Pen} from './effects-brush'
import {clamp,INK,noise,out,TAU,type Burst,type Paint} from './effects-style'

function fang(g:Pen,p:Paint,k:number,fade:number,reduced:boolean){
  // Deux tailles de la même morsure. Le croc extérieur arrive en premier.
  for(let i=0;i<2;i++){
    const scale=i===0?1:.71
    const radius=(.57+.196*k)*scale
    const x=-.253+(i?-.226:.059)*k,y=i?.139+.062*k:-.081
    const a=fade*(i?.84:1)
    const start=-1.426+.193*k
    hook(g,x,y,radius+.051,start,2.127,.263*scale,INK,a)
    hook(g,x,y,radius,start+.061,2.041,.217*scale,p.body,a)
    hook(g,x,y,radius-.043,start+.113,1.698,.091*scale,p.light,a)
    if(!reduced)hook(g,x,y,radius+.082,start+.656,1.424,.032*scale,p.core,a)
  }
  for(const s of [-1,1]){
    const x=s>0?-.218:.098,angle=s>0?-.116:Math.PI-.044
    const l=(s>0?1.245:.882)*(.933+.203*k)
    cut(g,x,.006,angle,l,.129*fade,INK,fade)
    cut(g,x,.006,angle,l*.94,.097*fade,p.light,fade)
    cut(g,x,.006,angle,l*.79,.04*fade,p.core,fade)
  }
}

function piston(g:Pen,p:Paint,k:number,fade:number,reduced:boolean){
  // Pistons en quinconce, signature de l'épaule et de l'uppercut.
  const extent=.193+.354*k
  for(let i=-1;i<=1;i++){
    const y=i*(.084+.117*k),x=-.423+.09*Math.abs(i)
    const l=1.19+.23*k-.25*Math.abs(i),h=(i?.073:.123)*fade
    cut(g,x,y,.07*i,l,h,INK,fade)
    cut(g,x+.047,y,.07*i,l*.903,h*.76,p.light,fade)
    if(!reduced)cut(g,x+.11,y,.07*i,l*.739,h*.26,p.core,fade)
  }
  g.save()
  g.scale(.554,1)
  for(const s of [-1,1]){
    const a=s>0?-1.196:1.946
    const r=.606+.229*k
    const x=s>0?extent:-.04
    for(let i=0;i<3;i++){
      const t=a+.787*i
      hook(g,x,0,r+.056,t,.729,.232,INK,fade)
      hook(g,x,0,r,t+.022,.683,.163,p.light,fade)
      hook(g,x,0,r-.052,t+.052,.549,.062,p.core,fade)
    }
  }
  g.restore()
}

function waveform(g:Pen,p:Paint,k:number,fade:number,reduced:boolean,seed:number){
  const r=.486+.236*k,n=reduced?6:9
  for(let i=0;i<n;i++){
    const theta=i*TAU/n+.228*k
    const span=TAU*.77/n
    hook(g,0,0,r+.037,theta,span,.132,INK,fade)
    hook(g,0,0,r,theta,span,.091,i%2?p.accent:p.light,fade)
    if(!reduced&&i%2===1){
      cut(g,(r+.069)*Math.cos(theta),(r+.069)*Math.sin(theta),theta,.162,.031,p.core,fade)
    }
  }
  // La crête se déploie à partir du centre et se résorbe vers les deux bords.
  const count=reduced?5:8
  for(let layer=0;layer<(reduced?2:3);layer++){
    const w=layer===0?.092:layer===1?.051:.018
    g.beginPath()
    for(let i=0;i<4*count;i++){
      const j=i<2*count?i-count:3*count-i
      const f=j/count,u=Math.abs(f)
      const h=(.144+noise(seed+7*j)*.334)*(.57+.43*k)*(1-u*u)
      const x=f*(.861+.249*k)
      const y=(j%2?1:-1)*h*(.8+.2*Math.cos(k*3.1-j))
      const width=w*fade*(1-u*u)
      g.lineTo(x,y+(i<2*count?width:-width))
    }
    g.closePath()
    fill(g,layer===0?INK:layer===1?p.accent:p.core,fade)
  }
}

function shatter(g:Pen,p:Paint,k:number,fade:number,reduced:boolean){
  // Les fragments sont noirs du côté des poings et éclairés côté fracture.
  const n=reduced?4:6
  for(let i=0;i<n;i++){
    const theta=i*TAU/n+(i%2?.094:-.011)
    const r=(i?i%2?.569:.708:.983)*(.88+.278*k)
    g.save()
    g.rotate(theta)
    g.translate(.171*k,0)
    g.beginPath()
    g.moveTo(.107,-.033);g.lineTo(r*.518,-.144)
    g.lineTo(r*.641,-.087);g.lineTo(r,.024)
    g.lineTo(r*.53,.043);g.lineTo(r*.294,.12);g.closePath()
    fill(g,INK,fade);line(g,INK,fade,.046)
    g.beginPath()
    g.moveTo(.107,-.033);g.lineTo(r*.518,-.144)
    g.lineTo(r,.024);g.lineTo(r*.441,-.029);g.closePath()
    fill(g,i%2?p.body:p.light,fade)
    g.beginPath()
    g.moveTo(.114,-.013);g.lineTo(r*.418,.056)
    g.lineTo(r*.322,.109);g.closePath()
    fill(g,i%2?p.core:p.accent,fade)
    g.restore()
  }
}

export function heading(b:Burst){
  const {action,id}=b
  if(b.variant==='low')return id===0?b.limb===3?-.087:-1.29:id===1?Math.PI:id===3?-1.397:0
  if(b.variant==='air')return id===0?.796:id===1?-.031:id===3?b.limb===3?1.435:-1.12:.739
  if(action==='uppercut')return -1.237
  if(action==='airKick'||action==='airPunch')return .561
  if(action==='sweep')return .125
  if(action==='throw')return -.491
  if(action==='hook')return -.383
  if(action==='skill'||action==='super'){
    return id===0?-.455:id===1?(b.y>1.46?-.556:-.152):id===3?-1.258:0
  }
  return -.126
}

/** Un trait noir conserve la silhouette à contre-jour, même sans lueur.
 * Les mêmes motifs restent visibles en mode réduit, sans éclairs ni halos. */
export function imprint(g:Pen,b:Burst,reduced:boolean){
  const u=b.t/b.life
  const factor=b.closing?(reduced?.793:.321):.71
  const a=clamp(1.336*(1-u/factor))
  if(a<.01)return
  const k=out(u*(reduced?2.16:4.63))
  const scale=(b.action==='skill'||b.action==='super'?1:.86)*(b.closing?.87:1)
  g.save()
  g.scale(scale,scale)
  g.rotate(heading(b))
  // Les deux pointes d'un contre divergent de part et d'autre du choc.
  // Le bord sombre reste lisible sur la neige comme sur le soleil du viaduc.
  if(b.counter&&!b.punish&&!b.closing){
    const reach=reduced?.873:.766+.474*k
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,px=sign*reach
      g.save()
      g.translate(px,0)
      g.scale(sign,1)
      for(let j=0;j<2;j++){
        const w=j?.214:.326,h=j?.339:.493
        g.beginPath()
        g.moveTo(-w,h)
        g.lineTo(j?.041:.119,0)
        g.lineTo(-w,-h)
        g.lineTo(-w*.389,0)
        g.closePath()
        fill(g,j?b.p.core:INK,a)
      }
      if(!reduced)cut(g,.241,.027,-.182,.642-.213*k,.051,b.p.accent,a)
      g.restore()
    }
  }
  if(b.id===0)fang(g,b.p,k,a,reduced)
  else if(b.id===1)piston(g,b.p,k,a,reduced)
  else if(b.id===2)waveform(g,b.p,k,a,reduced,b.seed)
  else shatter(g,b.p,k,a,reduced)
  if(reduced&&b.closing){
    const r=.363*a
    diamond(g,r*1.35,.8,INK,a)
    diamond(g,r,.77,b.p.core,a)
    disc(g,0,0,.071*a,b.p.light,a)
  }
  g.restore()
}
