import {clamp,css,INK,noise,TAU,WHITE,type Paint} from './effects-style'

export type Pen=CanvasRenderingContext2D
export function fill(g:Pen,c:number,a:number){
  g.fillStyle=css(c)
  g.globalAlpha=clamp(a)
  g.fill()
}
export function line(g:Pen,c:number,a:number,width:number){
  g.strokeStyle=css(c)
  g.globalAlpha=clamp(a)
  g.lineWidth=width
  g.stroke()
}
export function disc(g:Pen,x:number,y:number,r:number,c:number,a:number){
  g.beginPath()
  g.arc(x,y,r,0,TAU)
  fill(g,c,a)
}
export function haze(g:Pen,x:number,y:number,r:number,c:number,a:number){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  const tone=css(c)
  grad.addColorStop(0,tone)
  grad.addColorStop(.24,tone+'b5')
  grad.addColorStop(.53,tone+'54')
  grad.addColorStop(1,tone+'00')
  g.fillStyle=grad
  g.globalAlpha=clamp(a)
  g.fillRect(x-r,y-r,2*r,2*r)
}
/** Trait de pinceau effilé, légèrement creusé du côté du mouvement. */
export function cut(g:Pen,x:number,y:number,angle:number,len:number,w:number,c:number,a:number){
  const vx=Math.cos(angle),vy=Math.sin(angle)
  g.beginPath()
  g.moveTo(x-vy*w,y+vx*w)
  g.quadraticCurveTo(x+.31*len*vx-.28*w*vy,y+.31*len*vy+.28*w*vx,x+len*vx,y+len*vy)
  g.lineTo(x+len*vx*.26+w*.43*vy,y+len*vy*.26-w*.43*vx)
  g.lineTo(x+.14*len*vx+.91*w*vy,y+.14*len*vy-.91*w*vx)
  g.closePath()
  fill(g,c,a)
}
export function hook(g:Pen,x:number,y:number,r:number,t:number,len:number,w:number,c:number,a:number){
  if(w<=0||len<=0)return
  g.beginPath()
  g.arc(x,y,r,t,t+len)
  const mid=t+len*.5,k=r/Math.cos(len*.5)-1.96*w
  g.quadraticCurveTo(x+Math.cos(mid)*k,y+Math.sin(mid)*k,x+r*Math.cos(t),y+r*Math.sin(t))
  fill(g,c,a)
}
/** Décharge irrégulière à pointe fine et branches secondaires. */
export function bolt(g:Pen,x:number,y:number,a:number,l:number,w:number,seed:number,p:Paint,alpha:number){
  g.save()
  g.translate(x,y)
  g.rotate(a)
  for(let layer=0;layer<3;layer++){
    const width=w*(layer===0?1.33:layer===1?.93:.32)
    g.beginPath()
    g.moveTo(0,0)
    for(let i=1;i<28;i++){
      const index=i>14?28-i:i,t=index/14
      const kink=(noise(seed+index)-.5)
      const fx=(t+.071*(noise(seed+87+index)-.5)+(index%5===0?-.068:0))*l
      const fy=kink*l*.162*(.42+.85*Math.sin(t*Math.PI))
      const brush=width*(1-t)*(.53+.81*noise(seed+33+index))
      g.lineTo(fx,fy+(i<14?1:-1)*brush)
    }
    g.closePath()
    fill(g,layer===0?p.deep:layer===1?p.accent:WHITE,layer===0?.81*alpha:alpha)
  }
  for(const i of [5,9]){
    const t=i/14,k=(noise(seed+i)-.5)
    const fx=(t+.071*(noise(seed+87+i)-.5)+(i%5===0?-.068:0))*l
    const fy=k*l*.162*(.42+.85*Math.sin(t*Math.PI))
    cut(g,fx,fy,(i===5?1:-1)*(.42+.31*noise(seed+7)),l*.21,w*.23,p.accent,alpha)
  }
  g.restore()
}
export function diamond(g:Pen,r:number,st:number,c:number,a:number){
  g.beginPath()
  for(let i=0;i<8;i++){
    const t=TAU*i/8,d=r*(i%2?.13:1)
    g.lineTo(Math.cos(t)*d,Math.sin(t)*d*st)
  }
  g.closePath()
  fill(g,c,a)
}
