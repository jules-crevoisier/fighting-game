import * as T from 'three'
import {gondola} from './stage-life'
import {Batch,cos,sides,sin,tau,type Built,type P} from './stage-kit'

const frost='#effbff',glaze='#abcfe0',ice='#89a8d1',steel='#3e6186',shade='#283f5e',
  ink='#162c48',black='#0c2036',flare='#ff7827',salmon='#ffb665',ember='#bd4632'
const metal=[shade,steel,ice,glaze,steel,shade,ink,shade]

/** Manche à air tendue sur un arceau, avec deux rubans d'extrémité.
 * Le point d'attache reste verrouillé pendant les rafales, la sortie
 * est libre et le tissu se vrille dans les courants ascendants. */
export function windsock({root,g,shine,motion,updates}:Built) {
  const x0=2.481,y=3.109,z=-6.271,x=x0+.334,r=.158,len=1.056
  const p=(a:number):P=>[x,y+r*cos(a),z+r*sin(a)]
  for(const s of sides){
    const zz=z+s*.248
    g.pipe([x0,.391,zz],[4.499,-.46,zz],.064,metal,6)
    g.box(x0,.321,zz,.171,.221,.137,steel,glaze,shade)
  }
  g.box(3.256,.398,z,2.127,.112,.581,steel,ice,shade)
  g.box(3.256,.464,z,2.152,.061,.612,glaze,frost,ice)
  g.box(x0,.637,z,.237,.302,.232,shade,ice,ink)
  g.pipe([x0,.713,z],[x0,y+.142,z],.05,metal,6,.037)
  for(const height of [.93,1.231,2.781,3.124]){
    g.pipe([x0,height-.051,z],[x0,height+.045,z],.059,[ember,flare,salmon,ember,shade],6)
  }
  g.box(x0,y+.147,z,.156,.064,.148,steel,glaze,shade)
  g.box(x0,y+.228,z,.09,.099,.098,flare,salmon,ember)
  g.box(x0,y+.298,z,.118,.049,.112,shade,frost,ink)
  g.face(x0,y+.225,z+.06,.062,.066,'#ffec92')
  shine.add(x0,y+.236,z+.088,.514,.518,'#f8772f')
  g.pipe([x0-.058,y,z],[x0+.067,y,z],.049,metal,6)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    if(i%2===0)g.pipe([x0+.041,y,z],p(a),.011,[shade],4)
    g.pipe(p(a),p(a+tau/8),.013,metal,4)
  }
  const b=new Batch(),rows=15,cols=8
  const warm=['#ffbb6e','#ff8d38','#f56d29','#b74436','#943e45','#ac4d53','#df6f41','#ffbd75']
  const cool=['#ffffe9','#ffefd7','#edf8ff','#bfc9dc','#8daccf','#94bad6','#cee1f3','#ffead4']
  for(let i=0;i<rows;i++){
    const hues=Math.floor(i/3)%2?cool:warm
    for(const c of hues)b.face(0,0,0,1,1,c)
  }
  for(const s of sides)for(let i=0;i<3;i++)b.face(0,0,0,1,1,s<0?ember:flare)
  const lift=gondola(b,g)
  const mesh=b.build(root,'Manche à air')
  mesh.frustumCulled=false
  const pos=mesh.geometry.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const table=new Float32Array(3*(rows+1)*cols)
  const cross=Array.from({length:cols},(_,i)=>[cos(tau*i/cols),sin(tau*i/cols)])
  updates.push(t=>{
    const pulse=motion.at(x,z),wind=.63+.28*sin(.86*t)+.079*sin(1.724*t)
    const stretch=.95+wind*.046,drop=.228-.125*wind-.192*pulse
    for(let i=0;i<=rows;i++){
      const u=i/rows,flap=t*7.68-u*6.372
      const roll=.246*u*sin(flap),cs=cos(roll),sn=sin(roll)
      const xx=x+len*u*stretch,yy=y-drop*u*u+u*(.038+.091*pulse)*sin(flap)
      const zz=z+u*(.118*cos(t*.85)+.041*sin(flap+1.031)+pulse*.112)
      const rad=r*(1-.526*u)*((i%3===0?1:1.034)+.027*u*sin(flap))
      for(let j=0;j<cols;j++){
        const [a,d]=cross[j]
        const index=(i*cols+j)*3
        table[index]=xx+u*.013*a*cos(flap)
        table[index+1]=yy+rad*(a*cs-d*sn)
        table[index+2]=zz+rad*(d*cs+a*sn)
      }
    }
    let h=0
    const put=(n:number)=>pos.setXYZ(h++,table[n],table[n+1],table[n+2])
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const a=(i*cols+j)*3,d=(i*cols+(j+1)%cols)*3
      put(a);put(d);put(d+cols*3);put(a+cols*3)
    }
    for(const s of sides){
      const offset=(rows*cols+(s<0?0:4))*3
      let tx=table[offset],ty=table[offset+1],tz=table[offset+2]
      for(let i=1;i<=3;i++){
        const ux=tx+.067,uy=ty+.031*sin(t*16.72-i*.917+s)-.009,uz=tz+.013*cos(t*13+i)
        pos.setXYZ(h++,tx,ty-.017,tz);pos.setXYZ(h++,tx,ty+.017,tz)
        pos.setXYZ(h++,ux,uy+.017,uz);pos.setXYZ(h++,ux,uy-.017,uz)
        tx=ux;ty=uy;tz=uz
      }
    }
    lift(t,pos,motion.gust)
    pos.needsUpdate=true
  })
}
