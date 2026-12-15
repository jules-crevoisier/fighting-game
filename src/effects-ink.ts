import * as T from 'three'
import type {Performer} from './performer'
import type {Action} from './combat'
import {clamp,css,INK,noise,out,projectVisor,TAU,WHITE,type Burst,type Paint} from './effects-style'

import {bolt,cut,diamond,disc,fill,haze,hook,line,type Pen} from './effects-brush'
import {prelude} from './effects-prelude'
import {heading,imprint} from './effects-impact'
import {direction,notch,rebound,windup as windupMark} from './effects-cue'
/** L'effet principal de la finale est projeté en profondeur. Sur le premier
 * plan, le trait court et orienté laisse les deux masques à découvert. */
function strike(g:Pen,b:Burst){
  const {p,id,seed}=b
  const u=b.t/b.life
  const a=clamp(1.16-u*1.83),k=out(u*5)
  if(a<.009)return
  haze(g,0,0,.49+.263*k,p.light,.49*a)
  if(id===0){
    g.rotate(-.465)
    for(let i=0;i<3;i++){
      const y=(i===0?0:i===1?-.166:.143)*k
      const l=(i===0?1.32:.571)*a
      cut(g,-.243,y,0,l,.067*a,INK,a)
      cut(g,-.231,y,0,l*.91,.047*a,p.light,a)
      cut(g,-.189,y,0,l*.84,.016*a,p.core,a)
    }
  }else if(id===1){
    g.rotate(-.172)
    for(let i=0;i<5;i++){
      const h=(i-2)*.103,y=h*k
      cut(g,-.39,y*.26,h*1.96,.98+.33*noise(i+seed),.051*a,p.deep,a)
      cut(g,-.36,y*.26,h*1.96,.74+.21*noise(i+seed),.033*a,p.light,a)
    }
    g.save()
    g.scale(.41,1)
    const r=.19+.59*k
    for(let i=0;i<3;i++)hook(g,.27,0,r,i*TAU/3+.21,1.42,.082*a,p.accent,a)
    g.restore()
  }else if(id===2){
    const r=.17+.36*k,n=9
    for(let i=0;i<n;i++){
      const t=TAU*i/n+.51*u
      hook(g,0,0,r,t,.474,.048*a,i%2?p.light:p.accent,a)
    }
    for(let i=-6;i<=6;i++){
      const x=i*.108,h=(.136+.212*noise(seed+i))*(1-Math.abs(i)/7)
      cut(g,x,.019,1.57,h,.027*a,p.accent,a)
      cut(g,x,-.019,-1.57,h,.027*a,p.light,a)
    }
  }else{
    const d=.31+.246*k
    bolt(g,0,0,-.991,d*1.46,.043*a,seed,p,a)
    bolt(g,0,0,1.312,d*1.57,.052*a,seed+7,p,a)
    g.rotate(-1.28)
    diamond(g,d,.713,p.light,a)
  }
  const r=(.32+.221*k)*clamp(1.16-u*2.35)
  if(r>0){
    diamond(g,r*1.11,.86,p.light,a)
    diamond(g,r,.65,p.core,a)
    disc(g,0,0,r*.125,WHITE,a)
  }
}
function rupture(g:Pen,b:Burst,reduced:boolean){
  if(b.closing){
    imprint(g,b,reduced)
    if(!reduced)strike(g,b)
    return
  }
  const {p,seed,counter}=b
  const u=b.t/b.life,open=out(u*5)
  const fade=clamp(1.37-1.73*u)
  if(!fade)return
  const radius=.32+.27*open+.52*u
  const full=b.action==='super'||counter||b.punish
  // Anneau discontinu d'air déchiré, puis lamelles et éclats d'encre.
  if(!reduced){
    haze(g,0,0,.92+u*.36,p.body,.67*fade)
    const n=full?19:13
    for(let i=0;i<n;i++){
      const k=seed+29*i
      const t=TAU*(i/n+.047*noise(k))-.41
      const d=(.25+noise(k+2)*.62)*radius
      const w=(.008+noise(k+5)*.032)*fade
      const len=(.09+.59*noise(k+8))*clamp(1.37-1.6*u)
      const x=Math.cos(t)*d,y=Math.sin(t)*d
      cut(g,x,y,t,len,w*1.41,INK,.89*fade)
      cut(g,x,y,t,len*.94,w*.78,i%4?p.light:p.accent,fade)
      if(i%2===0){
        const ds=radius*(.79+.52*noise(k+8))
        const fx=ds*Math.cos(t+.055),fy=ds*Math.sin(t+.055)
        cut(g,fx,fy,t,len*.51,w*.21,p.core,fade)
        cut(g,fx-.01,fy-.015,t,len*.17,w*.57,INK,fade)
        disc(g,fx-.02,fy-.038,w*.39,p.body,fade)
      }
      if(i%4===0){
        cut(g,x+.028,y,t,len*.67,w*.29,WHITE,fade)
        disc(g,x*.93,y*.98,.015,INK,fade)
      }
    }
    for(let i=0;i<6;i++){
      const t=TAU*i/6+noise(seed+i)*.3+u*.59
      hook(g,0,0,radius,t,.47,.057*fade,i%3?p.light:INK,fade)
      hook(g,0,0,radius*1.023,t+.05,.32,.022*fade,WHITE,fade)
    }
  }
  direction(g,b,reduced)
  imprint(g,b,reduced)
  const life=clamp(1-u*1.83),r=(.472+.18*open)*life
  if(!r)return
  g.rotate(heading(b)+.083*(noise(seed)-.5))
  const spikes=full?9:7
  for(let j=0;j<4;j++){
    const size=r*(j===0?1:j===1?.93:j===2?.77:.57)
    g.beginPath()
    for(let i=0;i<spikes;i++){
      const t=TAU*(i/spikes+.048*noise(seed+11*i))
      const inner=(.084+.15*noise(seed+11*i+1))*size
      const len=(i===0?1.31:i===4?.94:.29+.71*noise(seed+11*i+2))*size
      g.lineTo(Math.cos(t-.23)*inner,Math.sin(t-.23)*inner)
      g.lineTo(Math.cos(t-.09)*len*.37,Math.sin(t-.09)*len*.37)
      g.lineTo(Math.cos(t)*len,Math.sin(t)*len)
      g.lineTo(Math.cos(t+.14)*inner*1.13,Math.sin(t+.14)*inner*1.13)
    }
    g.closePath()
    fill(g,j===0?INK:j===1?p.body:j===2?p.light:p.core,clamp(life*3))
  }
  if(!reduced){
    haze(g,0,0,r*.59,p.light,.62*life)
    g.rotate(.058)
    diamond(g,r*.881,.638,WHITE,life)
  }
  disc(g,0,0,.097*r,reduced?p.core:WHITE,life)
}

function shield(g:Pen,b:Burst,reduced:boolean){
  const {type,p,seed}=b
  const u=b.t/b.life,split=type==='break'
  const a=clamp((1-u)*(split?1.31:1.84)),r=.56+.17*out(5*u)+.18*u
  // La garde plie dans le sens du coup pendant le gel.
  const squash=split||reduced?0:Math.sin(Math.PI*clamp(u*2.7))
  g.translate(-.087+.089*squash,.039)
  g.scale(.54*(1-.37*squash),split?.827:.914+.044*squash)
  g.rotate(-.16)
  if(!reduced)haze(g,0,0,1.3,p.light,.41*a)
  for(let i=0;i<6;i++){
    const t=i*TAU/6-.5*Math.PI,k=t+TAU/6,mid=(k+t)/2
    const f=split?out(u)*(.435+noise(seed+17*i)*.62):0
    const x=r*Math.cos(t),y=r*Math.sin(t),x2=r*Math.cos(k),y2=r*Math.sin(k)
    g.save()
    g.translate(Math.cos(mid)*f,Math.sin(mid)*f*.857+f*.132*u)
    g.rotate(f*(i%2?.54:-.54))
    g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.lineTo(0,0);g.closePath()
    fill(g,i%2?p.deep:p.body,a*(split?.661:i%2?.29:.39))
    line(g,p.light,a*.56,.009)
    g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2)
    line(g,INK,a,.066);line(g,p.light,a,.046);line(g,p.core,a,.019)
    g.beginPath();g.moveTo(x*.91,y*.91);g.lineTo(x2*.91,y2*.91)
    line(g,p.accent,a,.012)
    if(i%2===0&&!reduced){
      g.beginPath()
      g.moveTo(x*.43,y*.43);g.lineTo(x*.8,y*.8);g.lineTo(x*.59+x2*.21,y*.59+y2*.21)
      fill(g,p.core,a*.78)
    }
    if(!reduced){
      for(let j=0;j<4;j++){
        const f=.24+j*.118
        const px=x+(x2-x)*f,py=y+(y2-y)*f
        g.beginPath()
        g.moveTo(px*.86,py*.86)
        g.lineTo(px*.86+(x2-x)*.051,py*.86+(y2-y)*.051)
        g.lineTo(px*.79,py*.79)
        g.closePath()
        fill(g,p.core,.82*a)
      }
    }
    g.restore()
  }
  if(!reduced&&!split){
    // Maillage de petits prismes à l'intérieur de la garde.
    const r0=r*.126
    for(let i=-2;i<=2;i++){
      for(let j=-2;j<=2;j++){
        const x=i*r0*1.77+(j%2)*r0*.89,y=j*r0*1.53
        if(Math.hypot(x,y)>.56*r)continue
        g.beginPath()
        for(let l=0;l<6;l++){
          const t=TAU*l/6-.5*Math.PI
          g.lineTo(x+r0*Math.cos(t),y+r0*Math.sin(t))
        }
        g.closePath()
        line(g,p.accent,.49*a,.005)
        if((i+j)%3===0)fill(g,p.core,.21*a)
      }
    }
  }
  if(!reduced)for(let i=0;i<5;i++){
    const n=5
    hook(g,0,0,r*(1.17+.28*u),TAU*i/n+u*1.57,TAU*.67/n,.055*a,i%2?p.accent:p.core,a)
  }
  if(!split){
    g.scale(1.7,1)
    g.rotate(.17)
    const h=.49*a
    diamond(g,h*1.18,.68,p.body,a)
    diamond(g,h,.68,p.light,a)
    diamond(g,h*.76,.69,WHITE,a)
  }else{
    if(!reduced){
      for(let i=0;i<24;i++){
        const theta=TAU*i/24+noise(seed+i)*.37
        const d=(.51+.91*noise(seed+54+i))*out(2*u)
        g.save()
        g.translate(Math.cos(theta)*d,Math.sin(theta)*d)
        g.rotate(theta+u*5)
        g.beginPath()
        g.moveTo(-.061,0);g.lineTo(.089,.013);g.lineTo(-.032,.04)
        g.closePath()
        fill(g,i%2?p.accent:p.deep,a)
        line(g,p.core,.8*a,.006)
        g.restore()
      }
    }
    if(reduced){
      cut(g,-.15,-.89,1.304,1.88,.113*a,INK,a)
      cut(g,-.15,-.84,1.304,1.76,.062*a,p.accent,a)
    }else bolt(g,-.15,-.9,1.31,1.97,.075*a,seed,p,a)
  }
}

/** La vapeur comprimée se déroule de l'évent arrière vers deux vortex.
 * Les pointes éclatent plus vite que le noyau sombre du nuage. */
function vapor(g:Pen,b:Burst,reduced:boolean){
  const u=b.t/b.life,p=b.p,a=clamp(1.37-1.6*u)
  if(!a)return
  const spread=out(u*1.41),l=.28+1.59*spread
  g.translate(-.57-.29*u,-.091)
  g.scale(l,(.37+.53*spread)*(reduced?.61:1))
  if(!reduced)haze(g,-.27,0,.69,p.light,.261*a)
  const n=reduced?2:5
  for(let i=0;i<n;i++){
    const side=i%2?1:-1,k=b.seed+21*i
    g.save()
    g.translate(-.04*i,side*(.05+noise(k)*.25))
    g.scale(.64+noise(k+4)*.37,side*(.7+noise(k+3)*.65))
    g.rotate((.5-noise(k+2))*.49*u-side*.183)
    g.beginPath()
    g.moveTo(.28,-.02)
    g.quadraticCurveTo(-.18,-.21,-.51,-.14)
    g.lineTo(-.46,-.22)
    g.quadraticCurveTo(-.78,-.31,-.86,-.13)
    g.bezierCurveTo(-1.04,-.05,-.89,.23,-.76,.11)
    g.quadraticCurveTo(-.63,.24,-.56,.081)
    g.lineTo(-.75,.072)
    g.quadraticCurveTo(-.52,-.08,-.24,.053)
    g.lineTo(-.27,-.015)
    g.quadraticCurveTo(-.16,.071,.28,-.02)
    fill(g,i%2?p.deep:INK,a*(.79-.078*i))
    g.beginPath()
    g.moveTo(.25,-.012)
    g.quadraticCurveTo(-.24,-.19,-.59,-.094)
    g.lineTo(-.52,-.166)
    g.bezierCurveTo(-.66,-.28,-.94,-.13,-.86,.013)
    g.quadraticCurveTo(-.78,-.12,-.66,-.052)
    g.quadraticCurveTo(-.56,-.001,-.41,-.059)
    g.lineTo(-.32,-.024);g.lineTo(-.36,-.065);g.closePath()
    fill(g,i%2?p.body:p.light,a*.86)
    cut(g,.22,-.019,Math.PI+.09,.65,.031,p.core,a*.92)
    if(!reduced){
      cut(g,-.81,-.19,Math.PI-.06,.24,.032,p.light,a)
      hook(g,-.774,-.055,.16,2.24,1.14,.033,p.core,a)
      disc(g,-.9,.029,.019,p.accent,a)
      disc(g,-1.03,-.07,.011,p.core,a)
    }
    g.restore()
  }
  g.scale(1,.33)
  diamond(g,.356*a,.595,p.core,.81*a)
  diamond(g,.224*a,.31,WHITE,.79*a)
}

const smoke=[
  [0x563140,0xffdbad,0xe68c5c,.73,5],
  [0x341e59,0xffd0e6,0xc287d0,.52,4],
  [0x0d334c,0xccfff5,0x68c8cf,.36,4],
  [0x365387,0xe4fdff,0xa9d9f9,.8,7]
]
function dust(g:Pen,b:Burst,reduced:boolean,surface:number){
  const {p,type,seed}=b,u=b.t/b.life
  const dash=type==='dash'
  const [ink,top,body,opacity,count]=smoke[surface]
  const n=reduced?2:count
  const a=clamp((1-u)*1.8)*opacity
  for(let i=0;i<n;i++){
    const k=seed+i*17
    const d=(dash?-1:i%2?1:-1)*(.18+(.32+.7*noise(k+1))*out(u))
    const y=-u*(.12+.31*noise(k+2))-.026
    const r=(.061+noise(k)*.146)*(.43+.83*out(4*u))*(1-.39*u)
    g.save()
    g.translate(d,y)
    g.scale(1.29*r,r)
    g.rotate((i%2?.52:-.43)*u)
    g.beginPath()
    g.moveTo(-1,0)
    g.quadraticCurveTo(-.91,-.97,-.41,-.68)
    g.bezierCurveTo(-.41,-1.23,.22,-1.04,.42,-.57)
    g.quadraticCurveTo(.97,-.75,1,-.14)
    g.lineTo(.79,.07)
    g.quadraticCurveTo(.58,.65,.14,.42)
    g.quadraticCurveTo(-.25,.78,-.57,.44)
    g.lineTo(-1.39,.38);g.lineTo(-.86,.18);g.closePath()
    fill(g,ink,.67*a)
    g.beginPath()
    g.moveTo(-.86,-.11)
    g.quadraticCurveTo(-.88,-.75,-.38,-.55)
    g.bezierCurveTo(-.31,-1.18,.18,-1.03,.37,-.43)
    g.quadraticCurveTo(.87,-.71,.9,-.15)
    g.lineTo(.12,-.25);g.lineTo(.33,.04);g.lineTo(-.43,-.23);g.closePath()
    fill(g,i%2?top:body,.68*a)
    if(!reduced)cut(g,-1.03,.1,0,2.1,.11,WHITE,.74*a)
    g.restore()
  }
  if(!reduced){
    for(let i=0;i<5;i++){
      const d=dash?-1:i%2?1:-1
      cut(g,d*(.15+.66*u),-i*.038,d>0?-.1:Math.PI+.1,.44*a,.029*a,i===0?p.core:WHITE,.78*a)
    }
  }
}

/** Projectile solaire. Le noyau et la mâchoire avant suivent le rayon de collision.
 * Les langues de feu arrière restent clairement plus fines et translucides. */
function solar(g:Pen,p:Paint,time:number,reduced:boolean){
  if(!reduced){
    haze(g,0,0,2.84,p.body,.79)
    for(let i=0;i<24;i++){
      const f=(time*2.35+noise(37*i))%1
      const y=(i%2?.54:-.54)*(1+noise(81*i))*(.85+.9*f)
      const x=-f*3.59-.19
      const w=(.012+.073*noise(i+9))*(1-f)
      const a=clamp(2.1*(1-f))
      cut(g,x,y,Math.PI-y*.11,.15+.71*noise(17*i),w,i%3?p.body:p.core,a)
      disc(g,x+.07,y-.07,w*.6,i%4?p.light:INK,a)
    }
  }
  const k=Math.sin(time*25)
  for(let i=0;i<3;i++){
    const w=i===0?1:i===1?.91:.71
    g.save();g.scale(w,w)
    g.beginPath()
    g.moveTo(1.07,0)
    g.bezierCurveTo(.88,-.92,.17,-1.17,-1.74,-1.14)
    g.lineTo(-1.14,-.94)
    g.quadraticCurveTo(-2.44,-.89,-3.18-.25*k,-.49-.18*k)
    g.lineTo(-2.28,-.38);g.lineTo(-4.1+.49*k,.21*k)
    g.lineTo(-2.03,.19);g.lineTo(-2.52,.47)
    g.lineTo(-1.44,.27)
    g.quadraticCurveTo(-1.99,.74,-3.37,.93)
    g.bezierCurveTo(-1.62,1.08,-1.22,.46,-.77,.67)
    g.lineTo(-1.15,.88)
    g.quadraticCurveTo(.62,1.14,1.07,0)
    fill(g,i===0?p.deep:i===1?p.body:p.light,i===0?.89:1)
    g.restore()
  }
  // Croc avant, avec deux dents découpées et un trait d'encre en contrejour.
  for(let i=0;i<3;i++){
    const r=i===0?1.06:i===1?1:.89
    g.save()
    g.scale(r,r)
    g.beginPath()
    g.moveTo(-1.31,-1.21)
    g.bezierCurveTo(1.84,-1.1,1.63,.98,-.6,1.44)
    g.quadraticCurveTo(.12,1.1,.22,.71)
    g.lineTo(-.22,.96)
    g.quadraticCurveTo(.34,.32,.11,-.18)
    g.lineTo(-.17,.23)
    g.quadraticCurveTo(.08,-.44,-1.31,-1.21)
    fill(g,i===0?p.deep:i===1?p.body:p.core,1)
    g.restore()
  }
  hook(g,0,0,1.21,-1.41,1.32,.11,WHITE,.98)
  hook(g,0,0,1.27,.28,1.19,.095,p.light,.93)
  hook(g,-.14,.01,1.28,-.57,.96,.034,WHITE,.98)
  g.beginPath()
  g.moveTo(.74,-.08);g.quadraticCurveTo(.27,-.67,-1.68,-.46)
  g.lineTo(-.85,-.24);g.lineTo(-2.19,-.13);g.lineTo(-.72,.14)
  g.lineTo(-1.29,.42);g.quadraticCurveTo(.19,.42,.74,-.08)
  fill(g,p.core,1)
  cut(g,-.55,-.39,3.3,1.82,.047,p.body,.95)
  cut(g,-.24,.28,2.94,1.32,.082,p.body,.91)
  cut(g,-.36,.1,3.2,2.69,.041,WHITE,.97)
  g.rotate(-.16+.084*k)
  if(!reduced)haze(g,0,0,.76,WHITE,.64)
  diamond(g,1.09,.49,WHITE,1)
}

/** Alternance de basses et d'aigus, avec coupe en forme d'oscillogramme. */
function audioWave(g:Pen,p:Paint,time:number,reduced:boolean,serial:number,tail:number){
  if(!reduced)haze(g,0,0,2.73,p.body,.75)
  const t=7*time+serial
  const accent=serial%2?p.accent:p.core
  for(let i=0;i<2;i++){
    const r=i===0?1:.73
    g.save()
    g.scale(r,r)
    g.beginPath()
    g.moveTo(.86,0)
    g.bezierCurveTo(.83,-.69,.24,-1.1,-.38,-.74)
    g.lineTo(-1.41*tail,-.5);g.lineTo(-1.04*tail,-.34);g.lineTo(-2.31*tail,0)
    g.lineTo(-1.04*tail,.34);g.lineTo(-1.41*tail,.5);g.lineTo(-.39,.76)
    g.quadraticCurveTo(.75,1.06,.86,0);g.closePath()
    fill(g,i===0?p.deep:p.body,.91)
    g.restore()
  }
  g.save()
  g.scale(.66,1)
  disc(g,.13,0,.62,p.light,.82)
  disc(g,.24,0,.51,p.body,.95)
  for(let i=0;i<4;i++){
    const a=TAU*i/4+t
    hook(g,0,0,1.15,a,1.12,.16,i%2?p.light:accent,.98)
    hook(g,.17,0,.84,a-.37,.82,.057,i%2?WHITE:accent,.98)
  }
  if(!reduced)for(let i=0;i<15;i++){
    const a=i/15*TAU-t*.72
    cut(g,1.25*Math.cos(a),1.25*Math.sin(a),a,.18,.056,i%3?p.core:p.accent,.89)
  }
  g.restore()
  g.beginPath()
  for(let i=0;i<19;i++){
    const f=i/18
    const amp=(i%2?1:-1)*(.17+.16*Math.cos(2*t+i*1.51))*Math.sin(Math.PI*f)
    g.lineTo((f-1)*2.84*tail+.69*f,amp)
  }
  line(g,p.accent,.99,.082)
  line(g,WHITE,1,.038)
  if(!reduced)for(let i=0;i<12;i++){
    const f=(noise(i+serial)+time*2.49)%1
    const x=-2.56*f*tail
    const y=(i%2?.64:-.64)*(.63+noise(i*19))
    g.fillStyle=css(i%2?p.core:p.accent)
    g.globalAlpha=clamp((1-f)*1.74)
    g.fillRect(x,y,.23,.041)
  }
  diamond(g,.69,.76,p.core,1)
  diamond(g,.43,.83,WHITE,1)
}

export class Ink {
  private g:Pen
  private camera=new T.Matrix4()
  private point=new T.Vector4()
  private covers=[new T.Vector3(),new T.Vector3()]
  private mask=new T.Vector4(0,0,0,0)
  private falloff?:CanvasGradient
  private dustOnly=true
  private focal=1
  private w=1
  private h=1
  private dirty=false
  private reduced=false
  constructor(private canvas:HTMLCanvasElement,private surface=0){
    this.g=canvas.getContext('2d',{alpha:true})!
  }
  clear(){
    if(!this.dirty)return
    this.g.save()
    this.g.setTransform(1,0,0,1,0,0)
    this.g.clearRect(0,0,this.canvas.width,this.canvas.height)
    this.g.restore()
    this.dirty=false
  }
  begin(camera:T.PerspectiveCamera,reduced:boolean){
    this.clear()
    this.g.save()
    this.g.setTransform(1,0,0,1,0,0)
    this.g.globalAlpha=1
    this.w=this.canvas.width;this.h=this.canvas.height
    this.camera.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.focal=.5*this.h*camera.projectionMatrix.elements[5]
    this.reduced=reduced
    this.mask.w=0
    this.dustOnly=true
  }
  /** Réserver le regard dans le dessin de premier plan. La découpe
   * est douce et partielle afin de conserver le contact d'un coup haut.
   * On suit la rotation de l'os du masque, y compris pendant une projection. */
  finish(team?:Performer[],bursts:readonly Burst[]=[]){
    const g=this.g
    if(team&&this.dirty&&!this.dustOnly){
      if(!this.falloff){
        const mask=this.falloff=g.createRadialGradient(0,0,.09,0,0,1)
        mask.addColorStop(0,'#000000f6')
        mask.addColorStop(.531,'#000000eb')
        mask.addColorStop(.756,'#0000007a')
        mask.addColorStop(1,'#00000000')
      }
      g.globalCompositeOperation='destination-out'
      g.globalAlpha=1
      g.fillStyle=this.falloff
      for(let i=0;i<team.length;i++){
        this.covers[i].z=0
        const p=this.point,r=projectVisor(team[i],p,this.camera,this.focal)
        if(!r)continue
        const x=(1+p.x/p.w)*this.w*.5,y=(1-p.y/p.w)*this.h*.5
        if(x< -r||x>this.w+r||y< -r||y>this.h+r)continue
        this.covers[i].set(x,y,r)
        g.setTransform(r,0,0,r,x,y)
        g.fillRect(-1,-1,2,2)
      }
      // Si le noyau d'un coup de mêlée se perd derrière un masque,
      // conserver une petite entaille orientée sur la surface frappée.
      g.globalCompositeOperation='source-over'
      for(const b of bursts){
        if(b.type!=='hit'||b.t>=.1||b.z===undefined)continue
        const p=this.point.set(b.x,b.y,b.z,1).applyMatrix4(this.camera)
        if(p.w<.04)continue
        let x=(1+p.x/p.w)*this.w*.5,y=(1-p.y/p.w)*this.h*.5
        const scale=this.focal/p.w
        for(const m of this.covers){
          if(!m.z)continue
          const dx=x-m.x,dy=y-m.y,dist=Math.hypot(dx,dy)
          if(dist>.87*m.z)continue
          if(dist<.29*m.z){
            x=m.x+(dist>1?dx/dist:0)*.29*m.z
            y=m.y+(dist>1?dy/dist:1)*.29*m.z
          }
          g.setTransform(scale*b.dir,0,0,scale,x,y)
          notch(g,b,heading(b),this.reduced)
          break
        }
      }
    }
    g.restore()
  }
  private locate(x:number,y:number,z:number,r:number,d:number){
    const p=this.point.set(x,y,z,1).applyMatrix4(this.camera)
    if(p.w<.04||!this.h||!this.w||!r)return false
    const sx=(1+p.x/p.w)*this.w*.5,sy=(1-p.y/p.w)*this.h*.5,k=r*this.focal/p.w
    if(sx< -5*k||sy< -5*k||sx>this.w+5*k||sy>this.h+5*k)return false
    this.g.setTransform(k*d,0,0,k,sx,sy)
    this.dirty=true
    return true
  }
  /** Vignette et filets périphériques. La scène ne clignote jamais en blanc. */
  focus(b:Burst,portrait?:T.Vector3){
    if(this.reduced||!this.w||!this.h)return
    const u=b.t/b.life,ko=b.type==='ko',a=clamp((1-u)*1.37)
    const p=portrait?this.point.set(portrait.x,portrait.y,portrait.z,1):this.point.set(b.x,b.y,0,1)
    p.applyMatrix4(this.camera)
    if(p.w<.04)return
    const x=(1+p.x/p.w)*this.w*.5,y=(1-p.y/p.w)*this.h*.5,r=this.h
    const g=this.g
    this.dirty=true
    this.dustOnly=false
    g.setTransform(r,0,0,r,x,y)
    const v=g.createRadialGradient(0,0,.09,0,0,1.18)
    v.addColorStop(0,'#0e071000')
    v.addColorStop(.44,'#13091b73')
    v.addColorStop(1,'#0e0711dc')
    g.fillStyle=v;g.globalAlpha=a*(ko?1:.84)
    g.fillRect(-x/r,-y/r,this.w/r,1)
    const count=ko?92:58
    for(let i=0;i<count;i++){
      const k=b.seed+i*33
      const t=TAU*(i+.73*noise(k))/count
      const inner=.29+.26*noise(k+4)+.27*u
      const len=.09+1.01*noise(k+6)
      const w=(.002+.021*noise(k+8)**3)*(ko?1.58:1)
      const d=inner+len
      cut(g,d*Math.cos(t),d*Math.sin(t),t+Math.PI,len,w,i%6===0?b.p.light:i%5===0?b.p.core:INK,.72*a)
      if(i%3===0){
        const t2=t+.008+.013*noise(k+6),s=d*.94
        cut(g,s*Math.cos(t2),s*Math.sin(t2),t2+Math.PI,len*.79,w*.27,i%2?WHITE:INK,.71*a)
      }
    }
    if(ko){
      g.rotate(-.35*b.dir)
      const v=clamp(1-u*2.43)
      for(let i=0;i<6&&v;i++){
        const d=i%2===0?1:-1
        const sy=(i-2)*.017
        cut(g,-d*(.58+u),sy,d>0?0:Math.PI,1.64,.029*v,i===2?b.p.core:i===4?WHITE:i%2?INK:b.p.body,.84*v)
      }
    }
  }
  burst(b:Burst){
    const g=this.g,u=b.t/b.life
    // L'onde d'Oni et le jet de Smog s'étirent en 3D derrière la cible.
    // Resserrer seulement la marque du premier plan au point de contact.
    let r=b.size
    if(b.type==='hit'){
      if(b.id===3)r=Math.min(r,1.04)
      else if(b.id===1&&b.closing)r*=.866
    }
    if(this.reduced)r*=.73
    if(!this.locate(b.x,b.y,b.z??.09,r,b.dir))return
    if(b.type!=='jump'&&b.type!=='dash'&&b.type!=='land')this.dustOnly=false
    if(b.type==='hit')rupture(g,b,this.reduced)
    else if(b.type==='parry')rebound(g,b,this.reduced)
    else if(b.type==='block'||b.type==='break')shield(g,b,this.reduced)
    else if(b.type==='jump'||b.type==='dash'||b.type==='land')dust(g,b,this.reduced,this.surface)
    else if(b.type==='jet')vapor(g,b,this.reduced)
    else if(b.type==='projectile'){
      g.scale(.31,1)
      for(let i=0;i<3;i++)hook(g,0,0,.21+.79*out(u),i*TAU/3+.9*u,1.38,.135*(1-u),b.p.core,1-u)
    }else if(b.type==='quake'){
      if(!this.reduced){
        const a=clamp(1-u*1.88)
        for(let i=0;i<(b.action==='super'?3:5)&&a;i++){
          const t=-.34-i*.53,d=(.78+noise(b.seed+i)*.86)*a
          bolt(g,0,0,t,d,.034*a,b.seed+20*i,b.p,a)
        }
      }
      g.scale(1,.095)
      if(!this.reduced)haze(g,0,0,1.28,b.p.body,.78*(1-u))
      diamond(g,1.35*(1-u),1,b.p.light,1-u)
      diamond(g,.82*(1-u),1,b.p.core,1-u)
    }
  }
  shot(x:number,y:number,d:number,r:number,p:Paint,id:number,time:number,serial:number,tail=1,tilt=0){
    if(!this.locate(x,y,0,r,d))return
    this.dustOnly=false
    if(tilt)this.g.rotate(tilt)
    if(id===0)solar(this.g,p,this.reduced?0:time,this.reduced)
    else audioWave(this.g,p,this.reduced?0:time,this.reduced,serial,tail)
  }
  protect(head:T.Vector3){
    this.mask.set(head.x,head.y+.094,head.z,1).applyMatrix4(this.camera)
  }
  windup(v:T.Vector3,action:Action,p:Paint,d:number,u:number){
    if(!this.locate(v.x,v.y,v.z,this.reduced?.191:.241,d))return
    this.dustOnly=false
    windupMark(this.g,action,p,u,this.reduced)
  }
  charge(v:T.Vector3,r:number,p:Paint,t:number,id:number,d:number,u:number){
    // Au sortir du gros plan, la main peut passer exactement sur la
    // visière adverse. Réduire la charge en coordonnées écran garde le
    // masque lisible, sans déplacer son point d'ancrage en 3D.
    const m=this.mask
    if(m.w>.04){
      const a=this.point.set(v.x,v.y,v.z,1).applyMatrix4(this.camera)
      if(a.w<.04)return
      const x=(a.x/a.w-m.x/m.w)*this.w,y=(a.y/a.w-m.y/m.w)*this.h
      const gap=.5*Math.sqrt(x*x+y*y)*m.w/this.focal
      r*=.077+.923*clamp((gap-.132)/(.113+.702*r))
      if(r<.022)return
    }
    const size=this.reduced?r*.811:r
    if(!this.locate(v.x,v.y,v.z,size,d))return
    if(id===3){
      // Quand Oni lève les poings jusqu'au bord du cadre, la charge se
      // resserre autour des phalanges. Elle se rouvre à la descente.
      const room=.5*this.h*(this.point.w-this.point.y)/this.focal
      const k=room/(1.79*size)
      if(k<.09)return
      if(k<1)this.g.scale(.6+.4*k,k)
    }
    this.dustOnly=false
    prelude(this.g,p,t,id,u,this.reduced)
  }
}
