import * as T from 'three'

// Rapport de sergé de 115,2 mm. Les deux premiers canaux codent les pentes
// des fils dans le patron. Le troisième contient le duvet et le dernier les
// rayures du vernis. Une seule tuile en mémoire pour l'ensemble du vestiaire.
let shared:T.DataTexture|undefined
export function fibers(){
  if(shared)return shared
  const side=256,n=side*side
  const at=(x:number,y:number)=>(y&255)*side+(x&255)
  const data=new Uint8Array(n*4)
  const h=new Float32Array(n)
  let seed=846651
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  const {sin,cos,PI}=Math
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=at(x,y),warp=PI*x/2,weft=PI*y/2
    const above=sin((warp-weft)/4+.32)
    const f=cos(warp+.39*sin(weft*.25)),g=cos(weft+.32*sin(warp*.25))
    h[i]=.46*above+.5*(above>0?f:g)+.24*(next()-.5)
    data[4*i+2]=Math.min(255,Math.max(0,128+76*h[i]+86*(next()-.5)))
    data[4*i+3]=126+17*(next()-.5)+3*cos(weft*.5)
  }
  for(let i=0;i<75;i++){
    const x0=next()*side,y0=next()*side, slope=next()*.41-.22
    const len=2+Math.floor(next()**2*66)
    for(let k=0;k<len;k++){
      const x=Math.floor(x0+k),y=Math.floor(y0+k*slope)
      const fade=sin(PI*k/len)*(.62+next()*.38)
      data[4*at(x,y)+3]=127+124*fade
      data[4*at(x,y+1)+3]=127-73*fade
    }
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=4*at(x,y)
    data[i]=128+64*(h[at(x-1,y)]-h[at(x+1,y)])
    data[i+1]=128+64*(h[at(x,y-1)]-h[at(x,y+1)])
  }
  const tile=new T.DataTexture(data,side,side,T.RGBAFormat)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter
  tile.minFilter=T.LinearMipMapLinearFilter
  tile.generateMipmaps=true
  tile.needsUpdate=true
  shared=tile
  return tile
}
