import * as T from 'three'
import {ambiance} from './stage-life'
import {Batch,type Built,canvas,texture,glow,seed,sides,sin,cos,tau} from './stage-kit'

// Fit the coloured bounce and contact occlusion into the architectural vertex
// colours once. Distant forms inherit more light from the horizon.
function bake(g:Batch,id:number) {
  const pos=g.pos,col=g.col
  const bounce=[[.173,.029,.007],[.012,.016,.103],[.005,.044,.035]][id]
  for(let i=0;i<pos.length;i+=3) {
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    const depth=Math.max(0,Math.min(1,(-z-3)/12))
    const bright=Math.max(col[i],col[i+1],col[i+2])
    if(bright>.58)continue
    const contact=Math.max(0,1-Math.abs(y)/.436)*.43
    const falloff=1/(1+.24*x*x)
    const power=(.68+.21*Math.min(1,Math.max(0,y*.5))+.14*depth-contact)
    const light=falloff*(.45+.47*depth)+depth*.25
    for(let k=0;k<3;k++)col[i+k]=Math.min(1,col[i+k]*power+bounce[k]*light)
  }
}
function shafts({root}:Built,id:number) {
  const b=new Batch(),c=canvas(256,512)
  const rand=seed(42672)
  const wash=c.createLinearGradient(0,0,0,512)
  wash.addColorStop(0,'#ffffff00')
  wash.addColorStop(.21,'#ffffff75')
  wash.addColorStop(.52,'#ffffff53')
  wash.addColorStop(1,'#ffffff00')
  c.fillStyle=wash;c.fillRect(0,0,256,512)
  c.globalCompositeOperation='destination-in'
  const f=c.createLinearGradient(0,0,256,0)
  f.addColorStop(0,'#ffffff00');f.addColorStop(.19,'#ffffffde')
  f.addColorStop(.42,'#ffffffff');f.addColorStop(.9,'#ffffff66');f.addColorStop(1,'#ffffff00')
  c.fillStyle=f;c.fillRect(0,0,256,512)
  c.globalCompositeOperation='destination-out'
  for(let j=0;j<68;j++){
    c.fillStyle=rand()<.48?'#00000012':'#00000007'
    c.fillRect(rand(0,256),0,rand(1,8),512)
  }
  const add=(x:number,y:number,z:number,dx:number,dy:number,w:number,r:number,col:string)=>{
    const a=dx+x,h=y-dy
    b.quad([a-r,h,z],[a+r,h,z],[x+w,y,z],[x-w,y,z],col)
  }
  if(id===0) {
    for(const s of sides) {
      add(s*.43,5,-10.751,s*5.48,5.81,.49,1.93,'#c96143')
      add(s*.64,4.7,-9.957,s*4.3,5.745,.151,.42,'#f08a40')
      add(s*4.86-s*.899,3.051,-4.917,-s*.134,3.42,.144,.885,'#ffb964')
      add(s*.67,3.64,-11.682,s*2.013,5.19,.56,1.447,'#f8886d')
    }
  } else if(id===1) {
    for(const s of sides) {
      add(s*.832,4.932,-9.475,s*4.074,5.28,.438,1.127,'#579bce')
      add(s*1.12,4.632,-7.521,s*2.337,4.089,.143,.353,'#86b7f4')
      add(s*2.78,2.489,-4.84,0,2.56,.127,.74,'#fa5d53')
    }
  } else {
    for(const s of sides) {
      add(s*5.229,3.94,-5.192,-s*1.176,4.086,.307,1.073,'#7bdfbc')
      add(s*3.125,5.49,-7.714,-s*2.74,5.753,.436,1.227,'#7dc087')
      add(s*3.4,5.501,-6.192,-s*1.869,5.881,.108,.294,'#a5e797')
    }
  }
  b.build(root,'Faisceaux',texture(c),'glow')
}
function air({root,updates,motion}:Built,id:number) {
  const rand=seed(8953)
  const b=new Batch(),c=canvas(384,128)
  const tint=['#ff9b72','#748eff','#79bf9e'][id]
  for(let i=0;i<68;i++) {
    glow(c,rand(34,350),rand(34,94),rand(12,82),rand(14,32),'#ffffff18')
  }
  for(const s of sides){
    const x=s*2.29
    b.face(x,.419,-3.931,9.582,1.777,tint)
    b.face(x*.372,1.27,-7.276,8.489,1.587,tint)
    if(id===2) b.face(s*3.378,1.704,-5.105,6.186,2.978,'#488280')
  }
  const fog=b.build(root,'Brume',texture(c),'glow')
  fog.material.opacity=id===2?.41:.275
  updates.push(t=>{
    fog.position.x=.63*sin(t*.34)+.379*motion.gust
    fog.position.y=.069*cos(t*.92)+.14*motion.wash
  })
}
function flecks({root,updates,motion}:Built,id:number) {
  const rand=seed(6518)
  const b=new Batch()
  const colors=[['#ffbf6a','#fff3b7','#fff8be'],['#ff6896','#ffb8cf','#fad8e7'],['#b8ffdf','#8eecee','#d1f9a4']][id]
  // Quelques grains passent devant le plan de jeu. Leurs pointes se fondent
  // dans le décor avant de traverser une silhouette, sans passe supplémentaire.
  const far=[98,146,157][id],n=far+[42,43,38][id]
  const cloud=Array.from({length:n},(_,i)=>{
    b.quad([0,0,0],[0,0,0],[0,0,0],[0,0,0],colors[i%3])
    return [rand(-7,7),rand(0,5),i<far?rand(-6.9,-.47):rand(.72,1.92),rand(.18,.67),rand(0,tau),rand(.49,1.38)]
  })
  const fallen=Array.from({length:id===1?83:0},(_,i)=>{
    b.face(0,0,0,1,1,colors[i%3])
    return [rand(-5.84,5.84),rand(-2.87,1.72),rand(.027,.073),rand(0,tau)]
  })
  const base=b.pos.length/3,action=ambiance(b,id)
  const f=b.build(root,['Étincelles','Pétales','Embruns'][id],undefined,'alpha')
  const rgb=f.geometry.getAttribute('color')
  const rgba=new T.BufferAttribute(new Float32Array(rgb.count*4),4)
  const beam=[.154,.154,.692,.692,.81,.81,.46,.46]
  for(let i=0;i<rgb.count;i++){
    const alpha=i>=base?id===1?1:beam[(i-base)%8]:
      i<far*4?1:i<n*4?i%2?.54:.093:i%2?.71:.37
    rgba.setXYZW(i,rgb.getX(i),rgb.getY(i),rgb.getZ(i),alpha)
  }
  f.geometry.setAttribute('color',rgba)
  f.material.opacity=id===2?.47:.87
  f.frustumCulled=false
  const a=f.geometry.getAttribute('position') as T.BufferAttribute
  a.setUsage(T.DynamicDrawUsage)
  updates.push(t=>{
    for(let j=0;j<n;j++){
      const [x0,py,z0,v,q,w]=cloud[j],near=j>=far
      const z=near?z0+.31*sin(.82*t+q):z0
      const angle=t*1.97+q
      let x=x0+.484*sin(t*.48+q)
      let y=(py+v*t)%5.1
      let dx=.014*w,dy=.005*cos(angle),rx=0,ry=.007*w
      if(id===1){
        x+=.986*sin(t*.916+q);y=5.1-y+.126*sin(angle)
        dx=w*.042*cos(angle);dy=w*.031*sin(angle)
        rx=-dy*.43;ry=dx*.373
      } else if(id===2) {
        y=5.1-(py+t*(2.99+v*1.387))%5.1
        dx=.004*w;dy=0;rx=.008;ry=.044*w
      } else {
        x=((x0+7+t*.695)%14)-7
        dx*=.62+.42*sin(t*4.89+q);ry*=.65+.35*sin(t*4.89+q)
      }
      const kick=motion.at(x,z)
      if(near){
        const k=id===2?1.14:1.55
        dx*=k;dy*=k;rx*=k;ry*=k
        y+=.069*sin(angle)
      }
      x+=.52*w*motion.gust+kick*dx*6.4
      y+=kick*v*1.41
      dx+=kick*ry*2.7
      dy-=kick*rx*1.8
      a.setXYZ(j*4,x-dx,y-dy,z)
      a.setXYZ(j*4+1,x-rx,y-ry,z)
      a.setXYZ(j*4+2,x+dx,y+dy,z)
      a.setXYZ(j*4+3,x+rx,y+ry,z)
    }
    // Dans le temple, une seconde couche repose sur les dalles. L'onde de
    // pression la soulève en décalé jusqu'aux marches du sanctuaire.
    for(let i=0;i<fallen.length;i++){
      const [x0,z0,r,q]=fallen[i]
      const lift=motion.at(x0,z0),angle=q+lift*3.47
      const x=x0+lift*.289*cos(q),y=.012+lift*r*5.31,z=z0+lift*.244*sin(q)
      const dx=r*cos(angle),dz=r*sin(angle),dy=lift*r*sin(t*4.86+q)
      const j=4*(n+i)
      a.setXYZ(j,x-dx,y-dy,z-dz)
      a.setXYZ(j+1,x+dz*.46,y+.008,z-dx*.46)
      a.setXYZ(j+2,x+dx,y+dy,z+dz)
      a.setXYZ(j+3,x-dz*.51,y+.015,z+dx*.51)
    }
    action?.(t,a)
    a.needsUpdate=true
  })
}
export function atmosphere(b:Built,index:number) {
  bake(b.g,index)
  shafts(b,index)
  air(b,index)
  flecks(b,index)
}
