import * as T from 'three'
import {Batch,canvas,cos,pi,polygon,seed,sides,sin,tau,texture,type Built} from './stage-kit'

// Deux lés partagent la même étoffe. Le tissage et le blason sont intégrés
// à la toile pour suivre exactement ses plis au passage d'une onde.
function fabric(){
  const c=canvas(512,672),rnd=seed(2142)
  for(let n=0;n<2;n++){
    c.save()
    c.translate(n*256,0)
    const dye=c.createLinearGradient(0,0,0,672)
    dye.addColorStop(0,n?'#82305e':'#232256')
    dye.addColorStop(.53,n?'#b53972':'#373175')
    dye.addColorStop(1,n?'#731e55':'#281e4f')
    c.fillStyle=dye;c.fillRect(0,0,256,672)
    c.fillStyle='#ffcb99'
    for(const x of [18,232])c.fillRect(x,0,6,672)
    for(const y of [26,624,645])c.fillRect(0,y,256,7)
    for(let i=0;i<6;i++)polygon(c,'#ee70ad66',[24,312+i*46],[128,410+i*46],[232,312+i*46],
      [232,331+i*46],[128,428+i*46],[24,331+i*46])
    c.translate(128,217)
    c.rotate(pi*.25)
    c.strokeStyle=n?'#ffcd79':'#90e3ff';c.lineWidth=12
    c.strokeRect(-61,-61,122,122)
    c.fillRect(-21,-21,42,42)
    c.rotate(-pi*.25)
    for(let j=0;j<4;j++){
      c.rotate(pi*.5)
      polygon(c,'#ffb573',[0,-146],[15,-96],[0,-108],[-15,-96])
    }
    for(let i=0;i<900;i++){
      const x=rnd(-128,125),y=rnd(-224,450)
      c.fillStyle=i%3?'#1f174525':'#ffcdaa18'
      c.fillRect(x,y,rnd(1,4),rnd(3,19))
    }
    c.restore()
  }
  return texture(c)
}

export function banners({root,g,updates,motion}:Built){
  const b=new Batch(),rows=12,cols=4
  const strips:{x:number,y:number,z:number,w:number,h:number}[]=[]
  for(const s of sides)for(let k=0;k<2;k++){
    const x=s*(4.063+k*1.825),z=-5.733-k*.166,y=2.691-k*.21
    const w=k?.526:.617,h=k?1.298:1.524
    // Les deux cordes se rejoignent sous la traverse voisine.
    for(const n of sides){
      const dx=x+n*w*.426
      g.line([dx,y,z],[dx,k?3.162:3.734,-5.24],.016,'#29214b')
      g.circle(x+n*(w*.5+.053),y,z,.047,'#ffa06e',6)
    }
    g.box(x,y,z,w+.147,.045,.055,'#3b214e','#ffc677','#491c51')
    strips.push({x,y,z,w,h})
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const u1=.5*k+.002+.496*j/cols,u2=.5*k+.002+.496*(j+1)/cols
      b.quad([0,0,0],[0,0,0],[0,0,0],[0,0,0],
        ['#a49dcb','#ffffff','#b0c2e0','#e3ccdc'][j],['#bcb3ed','#ffffff','#c3d6ff','#ecd6f8'][j],
        u1,1-(i+1)/rows,u2,1-i/rows)
    }
  }
  const mesh=b.build(root,'Bannières votives',fabric())
  mesh.frustumCulled=false
  const pos=mesh.geometry.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const points=new Float32Array((rows+1)*(cols+1)*3)
  updates.push(t=>{
    let vertex=0
    const put=(p:number)=>pos.setXYZ(vertex++,points[p],points[p+1],points[p+2])
    for(const {x,y,z,w,h} of strips){
      const energy=motion.at(x,z),wind=.72+.27*sin(2.48*t+x)+energy*1.14
      for(let i=0;i<=rows;i++){
        const d=i/rows,phase=d*6.71-t*4.173+1.271*x
        const reach=d*d*(.237*wind+.127*motion.gust)
        for(let j=0;j<=cols;j++){
          const a=j/cols-.5,q=(i*(cols+1)+j)*3
          const ripple=cos(phase+a*1.645)*wind
          points[q]=x+a*w+reach+d*.077*ripple
          points[q+1]=y-d*h+d*d*(.065+.034*ripple+.055*energy+.024*Math.abs(a)*2)
          points[q+2]=z+d*(.068*sin(phase+a*1.32)+.097*wind)+.038*sin(a*tau*1.52+d*.58)
        }
      }
      for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
        const q=(i*(cols+1)+j)*3,k=q+3*(cols+1)
        put(k);put(k+3);put(q+3);put(q)
      }
    }
    pos.needsUpdate=true
  })
}
