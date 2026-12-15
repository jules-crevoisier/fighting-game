import {type Ctx,type XY,cablePostX,glow,lockersOnRoof,parapetX,polygon,porticoX,seed,sides} from './stage-kit'
import {rays,slope} from './stage-rays'

// La pente du faisceau est celle de Contact. Les ombres des accessoires fixes
// sont peintes dans la piste une seule fois, à la construction du quartier.
export function shade(c:Ctx,id:number){
  const ray=rays[id],ink=ray.color
  const cast=new Path2D()
  c.save()
  c.translate(1280,441.6)
  c.scale(128,128)
  const project=(x:number,y:number,z:number):XY=>[x+slope(ray,x)*y,z+y*ray.depth]
  function slab(x:number,z:number,w:number,d:number,lo:number,hi:number){
    const corners:XY[]=[]
    for(const y of [lo,hi])for(const a of sides)for(const b of sides)corners.push(project(x+a*w*.5,y,z+b*d*.5))
    corners.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    // Enveloppe convexe, toujours dans le même sens. Un seul remplissage pour
    // toute la scène évite les ombres doubles aux jonctions des barreaux.
    const half=()=>{
      const edge:XY[]=[]
      for(const pt of corners){
        while(edge.length>1){
          const a=edge[edge.length-2],b=edge[edge.length-1]
          if((b[0]-a[0])*(pt[1]-a[1])>(b[1]-a[1])*(pt[0]-a[0]))break
          edge.pop()
        }
        edge.push(pt)
      }
      edge.pop()
      corners.reverse()
      return edge
    }
    const outline=half().concat(half())
    cast.moveTo(...outline[0])
    for(let i=1;i<outline.length;i++)cast.lineTo(...outline[i])
    cast.closePath()
    if(lo===0)glow(c,x,z,w*.76+.15,d*.77+.23,ink+'cd')
  }
  const rail=[-3.025,-3.04,-3.172,-3.09][id]
  if(id===1){
    for(const s of sides){
      for(let i=0;i<6;i++)slab((2.226+i*.976)*s,rail,.124,.152,0,.65)
      for(const y of [.178,.471])slab(4.68*s,rail,4.91,.146,y-.04,y+.04)
      slab(3.36*s,-5.18,.44,.44,0,3.8)
      for(const d of sides){
        slab(s*porticoX,2.354*d,.467,.348,0,4)
        slab(s*porticoX,2.354*d,.674,.688,0,.839)
      }
      slab(s*porticoX,0,.734,7.2,3.87,4.29)
      for(let j=0;j<3;j++)slab(s*(porticoX+.228+.362*j),0,.416,4.344,0,.151+.147*j)
    }
    slab(0,-5.18,10,.5,3.78,4.09)
  }else{
    const dx=[1.052,0,.992,1.124][id],h=[.739,0,.673,.615][id]
    for(let i=-8;i<8;i++)slab((i+(id===2?0:.5))*dx,rail,.104,.121,0,h)
    slab(0,rail,16,.22,0,.166)
    slab(0,rail,16,.085,h-.03,h+.03)
    if(id===0)for(let i=0;i<4;i++)slab(0,rail,16,.014,.351+i*.097,.363+i*.097)
    else slab(0,rail,16,.053,.37,.398)
  }
  for(const s of sides){
    if(id===0){
      slab(s*3.35,-3.493,.14,.132,0,2.15)
      slab(s*3.35,-3.445,.45,.25,1.4,2.24)
      slab(s*3.35,-3.279,.91,.099,.83,1.391)
      slab(s*(s<0?4.71:5.24),-5.23,.177,.193,0,6)
      slab((porticoX-.194)*s,0,.582,4.846,0,.71)
      for(const a of sides){
        slab(porticoX*s,2.761*a,.593,.434,0,4.49)
        slab(porticoX*s,2.761*a,.771,.703,0,.9)
      }
    }else if(id===2){
      for(let i=0;i<2;i++)slab(s*(4.456+.917*i),-2.41,.84,.91,0,i?1.384:.755)
      slab(s*3.734,-3.562,.25,.25,0,.859)
      slab(s*(porticoX+.526),0,.877,7.723,0,5.06)
      slab(s*(porticoX-.14),0,.296,4.02,0,3.72)
      for(const n of sides){
        slab(s*(porticoX-.251),2.289*n,.805,.948,0,.89)
        slab(s*(porticoX-.242),2.655*n,.322,.665,0,4.99)
      }
    }else if(id===3){
      slab(s*3.592,-2.99,.284,.316,0,1.258)
      slab(s*4.995,-2.284,1.35,1.06,0,1.095)
      for(const {x,z,h} of lockersOnRoof)slab(s*x,z,1.074,1.256,0,h+.155)
      slab(s*cablePostX,-3.291,.272,.272,0,4.35)
      slab(s*parapetX,.563,.216,7.743,0,.558)
      slab(s*parapetX,.563,.077,7.772,.895,.977)
    }
  }
  c.fillStyle=ink+['57','69','71','61'][id]
  c.fill(cast)
  // Les feuilles mortes et les pétales s'accumulent contre les montants.
  if(id<2){
    const rnd=seed(1211)
    const hues=id===0?['#ee9d5a91','#97465899','#2618339f']:['#f880aaad','#b84282bb','#f6c0eba8']
    for(let i=0;i<(id===0?76:247);i++){
      const x=rnd(-6.19,6.19),z=rail+.12+2.641*rnd()**3.8
      const length=rnd(.016,.052),dir=rnd(-1,1)*length
      polygon(c,ink+'80',[x-length,z],[x,z+.036],[x+length,z+dir],[x,z-.016])
      polygon(c,hues[i%3],[x-length,z-.022],[x-length*.23,z-.031],[x+length,z+dir-.021],[x,z+.018])
    }
  }
  c.restore()
}
