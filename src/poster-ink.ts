import {preferences} from './preferences'
import {accent,cloth,gleam} from './dyes'
import type {Print} from './poster'

type Pen=CanvasRenderingContext2D
type Tint={base:string,edge:string,hot:string}
type Curve=(u:number)=>[number,number]
const ink='#161321',bone='#fff9eb',pi=Math.PI,cos=Math.cos,sin=Math.sin
const sat=(u:number)=>Math.max(0,Math.min(1,u))
const smooth=(t:number)=>{const u=sat(t);return u*u*(3-2*u)}
const drive=(t:number)=>1-(1-sat(t))**3
const noise=(i:number)=>{const u=sin(784.93*i)*13923.162;return u-Math.floor(u)}

function poly(g:Pen,color:string,...p:number[]){
  g.fillStyle=color
  g.beginPath()
  g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath()
  g.fill()
}
function orbit(g:Pen,r:number,x:number,y:number,a:number,b:number,w:number,c:string){
  g.beginPath()
  g.arc(x,y,r,a,b)
  g.lineWidth=w
  g.strokeStyle=c
  g.stroke()
}
// La pression de la plume passe par un maximum puis s'efface en pointe.
// Plusieurs filets de couleurs différentes partagent exactement le tracé.
function brush(g:Pen,f:Curve,start:number,end:number,color:string,w:number,bias=0,n=31){
  if(end-start<.002)return
  g.beginPath()
  for(let i=0;i<=2*n+1;i++){
    const t=i<=n?i/n:(2*n+1-i)/n
    const u=start+t*(end-start)
    const [x,y]=f(u),[a,b]=f(u+.001)
    const k=sin(pi*t)**.717*(.64+.573*t)
    const d=(bias+w*k*(i<=n?1:-1))/Math.max(.00001,Math.hypot(a-x,b-y))
    g.lineTo(x+(y-b)*d,y+(a-x)*d)
  }
  g.closePath()
  g.fillStyle=color
  g.fill()
}
function splinters(g:Pen,p:Tint,t:number,from:number,to:number,n:number){
  for(let j=0;j<n;j++){
    const u=sat((t-noise(j*7+6)*.18)*1.264)
    if(u<=0||u>=1)continue
    const a=from+(to-from)*noise(j+44),r=74+drive(u)*(26+noise(j+7)*53)
    const w=sin(pi*u)**.61*(.421+noise(j+19)*1.76)
    const len=2.7+noise(j+9)**2*17
    g.save()
    g.rotate(a)
    g.translate(r,sin(u*2.7+j)*5)
    g.rotate(-.166+.523*noise(j+14))
    poly(g,j%5===1?bone:j%4===0?p.edge:ink,0,-w,len,0,1.2*w,w,-len*.36,w*.4)
    if(j%4===1)poly(g,p.hot,-3,-w*2,3,-w*2.2,-4,-w*3)
    g.restore()
  }
}

// Trois entailles décalées, longues et asymétriques. Le revers de chaque
// griffe garde une réserve d'encre chaude sur la ligne blanche.
function claws(g:Pen,p:Tint,t:number){
  for(let i=0;i<3;i++){
    const u=t-.054*i
    const r=121-i*14
    const a=.631+i*.161
    const lo=smooth((u-.411)/.476),hi=drive(u*2.37)
    const path:Curve=k=>{
      const b=a-4.326*k
      return [cos(b)*r*(1.71-.811*k)+44*k-17,sin(b)*r*.957+19]
    }
    const w=i===0?6.7:i===1?5.3:3.5
    brush(g,path,lo,hi,ink,w*1.63)
    brush(g,path,lo+.004,hi-.007,p.edge,w*1.21,.43)
    brush(g,path,lo+.022,hi-.014,bone,w*.592,w*.228)
    brush(g,path,lo+.047,hi-.052,p.hot,w*.229,-w*.395)
    brush(g,path,lo+.14,hi-.131,ink,.653,-w*2.28)
    brush(g,path,lo+.271,hi-.182,bone,.31,w*1.84)
  }
  const a=drive(t*2.55),b=smooth((t-.495)*2.1)
  for(const s of [-1,1]){
    const slash:Curve=u=>[s*(143-68*u),-s*(52-124*u)+13*cos(u*3)]
    brush(g,slash,b,a,ink,3.825)
    brush(g,slash,b+.013,a-.009,p.hot,1.449)
  }
  splinters(g,p,t,-pi,pi,57)
}

// Plusieurs volutes sortent de la même manche. Le panache se dédouble,
// les réserves claires soulignent les bosses, la trame se perd dessous.
function steam(g:Pen,p:Tint,x:number,y:number,r:number,a:number,k:number,shadow=false){
  if(k<=.01)return
  g.save()
  g.translate(x,y)
  g.rotate(a)
  g.scale(r*k/32,r*k/32)
  g.lineJoin='round'
  g.beginPath()
  g.moveTo(-38,24)
  g.bezierCurveTo(-28,17,-20,22,-16,11)
  g.bezierCurveTo(-33,13,-37,-11,-20,-14)
  g.bezierCurveTo(-18,-31,1,-29,6,-21)
  g.bezierCurveTo(23,-33,41,-7,29,8)
  g.bezierCurveTo(43,15,28,30,18,24)
  g.bezierCurveTo(6,37,-6,26,-11,28)
  g.bezierCurveTo(-23,33,-29,29,-38,24)
  g.closePath()
  g.fillStyle=shadow?ink:p.edge
  g.strokeStyle=ink
  g.lineWidth=4.5
  g.stroke()
  g.fill()
  g.save()
  g.clip()
  for(let i=0;i<5;i++){
    const d=.52+i*.273
    g.fillStyle=ink
    g.globalAlpha=.184+i*.073
    for(let j=0;j<20;j++)g.fillRect(-36+3.83*j+i%2*1.72,12+i*3.86,d,d)
  }
  g.restore()
  g.beginPath()
  g.moveTo(-29,0)
  g.quadraticCurveTo(-29,-12,-15,-11)
  g.quadraticCurveTo(-9,-32,7,-17)
  g.bezierCurveTo(18,-24,31,-10,28,2)
  g.quadraticCurveTo(21,-15,6,-11)
  g.quadraticCurveTo(-6,-18,-13,-5)
  g.quadraticCurveTo(-22,-9,-29,0)
  g.fillStyle=shadow?p.edge:bone
  g.fill()
  g.beginPath()
  g.moveTo(-13,10)
  g.bezierCurveTo(-8,-16,23,-7,19,10)
  g.bezierCurveTo(15,26,-6,17,2,7)
  g.bezierCurveTo(0,14,13,16,13,6)
  g.quadraticCurveTo(8,-7,-13,10)
  g.fillStyle=shadow?p.edge:ink
  g.fill()
  g.restore()
}
function pressure(g:Pen,p:Tint,t:number){
  for(const s of [-1,1]){
    const u=t-(s>0?.062:0),lo=smooth((u-.41)/.419),hi=drive(u*2.822)
    const v=smooth(u/.535),a=drive(u*2.698)*(1-smooth((u-.465)/.421))
    const x=s>0?104:97,y=s>0?45:-13
    g.save()
    g.scale(s,1)
    const path:Curve=k=>[15+k*x+sin(k*3.38)*(s===1?11:35),51+y*k+27*sin(4.594*k)-11*v*k]
    brush(g,path,lo,hi,ink,18.733)
    brush(g,path,lo,hi,p.edge,11.154,1.278)
    brush(g,path,lo+.09,hi-.11,bone,2.411,-6.316)
    const wake:Curve=k=>[44+k*102,66+(y*.57-43)*k+sin(k*5.24)*17-13*v]
    brush(g,wake,lo+.08,hi-.11,ink,2.857)
    brush(g,wake,lo+.08,hi-.11,p.edge,1.228)
    const r=s===1?29:38
    steam(g,p,x-9,y+8-34*v,r*1.028,.24-.41*v,a,true)
    steam(g,p,x+15,y+25-37*v,r*.737,-.721+.24*v,a)
    const h=14
    const start=-1.263+2.49*lo,end=-1.263+2.49*hi
    if(end>start){
      orbit(g,83,0,h,start,end,14.55,ink)
      orbit(g,90,0,h,start,end,1.862,bone)
      orbit(g,74,0,h,start,end,2.263,p.hot)
      for(let j=0;j<20;j++){
        const q=start+j*(end-start)/20
        orbit(g,83,0,h,q,q+(end-start)/32,7.823,j%4? p.edge:bone)
      }
    }
    for(let i=0;i<8;i++){
      const k=sat((u-noise(i*3+9)*.245)*1.38)
      const size=sin(k*pi)*(.762+noise(i+4)**2*4.32)
      if(size<.1)continue
      const px=x-31+76*noise(i+55)+k*13,py=y-14-67*k+sin(i+5)*17
      orbit(g,size,px,py,0,2*pi,size*1.08,ink)
      orbit(g,size,px,py,0,2*pi,size*.651,i%3?p.hot:bone)
    }
    g.restore()
  }
  splinters(g,p,t,-2.936,.459,20)
}

// Les pulsations reprennent les deux anneaux concentriques de l'optique.
// Les colonnes de timbre montent l'une après l'autre de l'intérieur vers le bord.
function frequency(g:Pen,p:Tint,t:number){
  g.save()
  g.rotate(-.106)
  for(const s of [-1,1]){
    g.save()
    g.scale(s,1)
    const y=s===1?-8:19
    for(let i=0;i<4;i++){
      const u=t-.043*i,r=66+i*11+23*drive(u*1.41)
      const a=-1.24+2.38*smooth((u-.384)/.452)
      const b=-1.24+2.38*drive(u*2.43)
      if(b<=a)continue
      orbit(g,r,0,y,a,b,i%2?2.23:5.82,ink)
      orbit(g,r,0,y,a,b,i%2?1.07:3.616,i%2?p.hot:bone)
    }
    const hi=drive(t*2.9),lo=smooth((t-.497)/.48)
    const shape:Curve=k=>[25+139*k,y-.923]
    brush(g,shape,lo,hi,ink,9.43)
    brush(g,shape,lo,hi,p.edge,1.484)
    for(let i=0;i<23;i++){
      const u=t-.0092*i
      const h=(4+23*noise(13*i+142)**1.346+7*sin(i*.655+.9)**3)
        *drive(u*4.283)*(1-smooth((u-.311)/.481))
      if(h<.1)continue
      const x=38+4.837*i
      g.fillStyle=ink
      g.fillRect(x-2.66,y-h-1.6,5.32,h*2+3.2)
      g.fillStyle=i%4?p.edge:bone
      g.fillRect(x-1.438,y-h,2.876,h*2)
      g.fillStyle=i%3?bone:p.hot
      g.fillRect(x-1.438,y-h,2.876,Math.min(4.1,h))
    }
    g.restore()
  }
  g.restore()
  splinters(g,p,t,-pi,pi,21)
}

// La couronne d'Oni s'ouvre en éventail autour des épaules. Les trois
// plans de couleur de chaque pointe correspondent aux facettes du masque.
function crown(g:Pen,p:Tint,t:number){
  for(const s of [-1,1]){
    g.save()
    g.scale(s,1)
    for(let i=0;i<5;i++){
      const u=t-.044*i
      const k=drive(u*2.92)*(1-smooth((u-.429)/.387))
      if(k<=.024)continue
      const a=-.827+i*.322-.154*k
      const r=55+(i%2?72:62)*k
      const w=(i%2?9.16:11.54)*k
      g.save()
      g.translate(0,16)
      g.rotate(a)
      poly(g,ink,36,-w*.89,77,-w,r+14,-w*2.17,78,w*.928,37,2*w)
      poly(g,p.base,48,-w*.53,79,-w*.65,r+6,-w*1.814,78,.522*w,47,w*1.413)
      poly(g,p.edge,58,w*.61,r+6,-w*1.814,78,.558*w,55,w*1.19)
      poly(g,bone,75,-w*.65,r+5,-w*1.804,76,-w*.27)
      poly(g,ink,r+8,2,r+14,-3,r+19,2,r+14,6)
      poly(g,p.hot,r+11,2,r+14,-.96,r+17,2,r+14,4.7)
      g.restore()
    }
    for(let i=0;i<2;i++){
      const a=-1.04+1.764*smooth((t-.458)/.452)
      const b=-1.04+1.764*drive(t*2.26)
      if(a>=b)continue
      const r=80+16*i+7*drive(t*2.62)
      orbit(g,r,0,16,a,b,4.29,ink)
      orbit(g,r,0,16,a,b,2.167,i?p.edge:p.hot)
    }
    g.restore()
  }
  splinters(g,p,t,-pi,pi,39)
}

const gestures=[claws,pressure,frequency,crown]
let active:(()=>void)|undefined
let previous=-1

/** Un unique calque recouvre la partie illustrée de l'affiche, sous le
 * modèle WebGL. L'impression originale reste intacte pendant l'animation.
 * Le calque et son tampon disparaissent après le dernier échantillon. */
export function flourish(back:HTMLCanvasElement,style:Print,id:number,skin:number,color:string,forced=false){
  const key=id*4+skin
  const change=forced||previous>=0&&key!==previous
  previous=key
  active?.()
  if(!change||preferences.reduced||!['lobby','draft','codex'].includes(style))return
  const hero=gestures[id]
  if(!hero)return
  const W=back.width*1000/back.height
  const home=style==='lobby',draft=style==='draft'
  const x=home?.683*W+28:draft?.256*W:.425*W,y=home?418:444
  const r=Math.min(home?352:draft?334:302,W*(home?.211:draft?.159:.151))
  const width=3.36*r,height=2.69*r
  const layer=document.createElement('canvas')
  const cap=preferences.quality===0?441:preferences.quality===1?742:1034
  const scale=Math.min(cap/height,back.height/1000)
  layer.width=Math.round(width*scale)
  layer.height=Math.round(height*scale)
  layer.ariaHidden='true'
  layer.id='poster-ink'
  layer.style.cssText='position:absolute;inset:auto;left:'+100*(x-width*.5)/W+'%;top:'+(y-height*.5)/10+'%;width:'+100*width/W+'%;height:'+height/10+'%;pointer-events:none'
  const g=layer.getContext('2d')
  if(!g)return
  const palette={base:skin?cloth[id][skin]:color,edge:accent(id,skin),hot:gleam(id,skin)}
  const fade=g.createLinearGradient(0,0,layer.width,0)
  const at=(ratio:number)=>sat(.5+(ratio*W-x)/width)
  const from=home?at(.416):draft?0:at(.17)
  const to=home?1:draft?at(.486):at(.613)
  fade.addColorStop(from,'#0000')
  fade.addColorStop(from+.105,'#000')
  fade.addColorStop(to-.124,'#000')
  fade.addColorStop(to,'#0000')
  back.after(layer)
  const start=performance.now()
  let timer=0,last=-1
  const finish=()=>{
    cancelAnimationFrame(timer)
    layer.remove()
    layer.width=layer.height=1
    active=undefined
  }
  active=finish
  const draw=(now:number)=>{
    const u=Math.max(0,(now-start)/930)
    if(u>=1||document.hidden||preferences.reduced||!layer.isConnected){finish();return}
    // En mode Éco, conserver la durée du geste et ne rasteriser qu'à 30 Hz.
    if(preferences.quality===0){
      const step=Math.floor(u*.93*30)
      if(step===last){timer=requestAnimationFrame(draw);return}
      last=step
    }
    const w=layer.width,h=layer.height
    g.clearRect(0,0,w,h)
    g.save()
    g.translate(w*.5,h*.5)
    g.scale(w/336,h/269)
    hero(g,palette,u)
    g.restore()
    g.save()
    g.globalCompositeOperation='destination-in'
    g.fillStyle=fade
    g.fillRect(0,0,w,h)
    g.restore()
    layer.style.opacity=String(.944*smooth(u/.143)*(1-smooth((u-.572)/.428)))
    timer=requestAnimationFrame(draw)
  }
  timer=requestAnimationFrame(draw)
}
