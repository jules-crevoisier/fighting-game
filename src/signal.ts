import * as T from 'three'
import {accent,gleam} from './dyes'
import type {Performer} from './performer'
import {cue} from './cover'
import {pi,clamp,sin,cos} from './mesh'

type Mark=ReturnType<typeof cue>
const dye=new T.Color(),lamp=new T.Color()
const pearl=new T.Color(.999,.988,.906)
const night=new T.Color(.035,.024,.062)
const centre=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),b=new T.Vector3()
const a=new T.Vector3(),d=new T.Vector3(),e=new T.Vector3(),l=new T.Vector3(),r=new T.Vector3()
const count=4096
const wave=(k:number)=>Math.sin(Math.PI*clamp(k))
const noise=(k:number)=>{const u=sin(k*1347.06+.425)*7836.3;return u-Math.floor(u)}
const lenses=[
  [.0488,1.602,.148], [.0368,1.65,.139], [.0435,1.699,.137], [.0737,1.679,.188]
]
// Les reflets restent liés aux arêtes de la pose. L'optique est lisible
// dans toutes les tenues, même si le tissu est presque noir.
export function inkLight(f:Performer,exposure:number,pulse:number){
  const {index:id,skin}=f
  const u=f.mat.uniforms
  if(!exposure){
    u.lightLeft.value.setScalar(0)
    u.lightRight.value.setScalar(0)
    return
  }
  lamp.setStyle(gleam(id,skin)).convertLinearToSRGB()
  dye.setStyle(accent(id,skin)).convertLinearToSRGB()
  const t=(.42+pulse*.89)*exposure
  u.lightLeft.value.copy(dye).lerp(pearl,.076).multiplyScalar(t*.52)
  u.lightRight.value.copy(lamp).lerp(pearl,.126).multiplyScalar(t)
}

// Un seul lot dynamique, aucun sprite. Les rubans et les éclats partagent
// la profondeur de l'armature. Un dos tourné peut masquer les sources.
export class Signal {
  private arrays=new Float32Array(count*9)
  private buf=new T.InterleavedBuffer(this.arrays,9).setUsage(T.DynamicDrawUsage)
  private g=new T.BufferGeometry()
  private m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec4 pigment; attribute vec2 edge;
      varying vec4 c; varying vec2 uv0;
      void main(){
        c=pigment;uv0=edge;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 c; varying vec2 uv0;
      void main(){
        float fade=1.-smoothstep(.72,1.,abs(uv0.y));
        if(uv0.x>1.5){
          vec2 pos=uv0-vec2(3.,0.);
          float rad=dot(pos,pos);
          fade=(1.-smoothstep(0.,1.,rad))*(.67*exp(-5.1*rad)+.33*exp(-17.*rad));
        }
        gl_FragColor=vec4(c.rgb,c.a*fade);
      }`
  })
  readonly object=new T.Mesh(this.g,this.m)
  private cursor=0
  private t=0
  constructor(){
    const attr=(name:string,width:number,start:number)=>this.g.setAttribute(name,new T.InterleavedBufferAttribute(this.buf,width,start))
    attr('position',3,0);attr('pigment',4,3);attr('edge',2,7)
    const ix=new Uint16Array(count*1.5)
    for(let i=0;i<count/4;i++){
      const j=i*4
      ix.set([j,j+1,j+2,j+2,j+1,j+3],i*6)
    }
    this.g.setIndex(new T.BufferAttribute(ix,1))
    this.g.setDrawRange(0,0)
    this.object.frustumCulled=false;this.object.renderOrder=33
    this.object.visible=false
  }
  private put(p:T.Vector3,col:T.Color,u:number,y:number,alpha:number){
    const i=this.cursor,o=this.arrays
    o[i]=p.x;o[i+1]=p.y;o[i+2]=p.z
    o[i+3]=col.r;o[i+4]=col.g;o[i+5]=col.b;o[i+6]=alpha
    o[i+7]=u;o[i+8]=y
    this.cursor+=9
  }
  private fog(p:T.Vector3,x:number,y:number,col:T.Color,alpha:number){
    for(let j=0;j<4;++j){
      const sx=(j&1)*2-1,sy=(j&2)-1
      this.put(e.set(p.x+x*sx,p.y+y*sy,p.z),col,sx+3,sy,alpha)
    }
  }
  private ray(from:T.Vector3,to:T.Vector3,width:number,start:number,end:number,col:T.Color,alpha:number){
    d.subVectors(to,from)
    const k=width/Math.max(.0001,Math.hypot(d.y,d.x))
    l.set(-d.y*k,d.x*k,0)
    this.put(r.copy(from).addScaledVector(l,start),col,0,1,alpha)
    this.put(r.copy(from).addScaledVector(l,-start),col,0,-1,alpha)
    this.put(r.copy(to).addScaledVector(l,end),col,0,1,alpha)
    this.put(r.copy(to).addScaledVector(l,-end),col,0,-1,alpha)
  }
  private arc(p:T.Vector3,radius:number,tilt:number,spin:number,arc:number,width:number,col:T.Color,alpha:number,trail=false){
    const steps=Math.max(5,Math.min(39,Math.ceil(arc*10.4)))
    for(let j=0;j<=steps;++j){
      const u=j/steps,q=spin+arc*u
      const x=radius*cos(q),y=radius*sin(q)
      w.set(p.x+x,p.y+y*cos(tilt),p.z+y*sin(tilt))
      if(j)this.ray(v,w,width,trail?(u-1/steps):1,trail?u:1,col,alpha)
      v.copy(w)
    }
  }
  private shards(p:T.Vector3,num:number,growth:number,boost:number){
    for(let i=0;i<num;i++){
      const k=clamp((this.t-.19-noise(i+111)*.216)/(growth*(.62+noise(37*i)*.44)))
      if(k===0||k===1)continue
      const q=2*pi*noise(i),rng=noise(i+92)
      const length=(1-(1-k)**2)*boost*(.32+.81*rng)
      const span=(.22+.78*rng)*wave(k)*.148
      v.set(cos(q),sin(q),.42*sin(q*3.1)).multiplyScalar(length)
      a.copy(p).add(v)
      a.y-=.107*k*k
      b.copy(a).addScaledVector(v,-span)
      this.ray(b,a,.0025+.0072*rng,0,1,i%3?lamp:pearl,.92*wave(k))
    }
  }
  private glint(f:Performer,c:Mark){
    const id=f.index,[x,y,z]=lenses[id]
    for(let i=id===2?1:-1;i<=1;i+=2){
      centre.set(x*i,y,z).multiplyScalar(1.335).applyMatrix4(f.bones[2])
      const sx=sin(this.t*8+i*12)
      this.fog(centre,.128,.09,lamp,.441*c.light)
      this.fog(centre,.216,.012+.005*sx,lamp,.843*c.light)
      this.fog(centre,.061,.035,pearl,.74*c.light)
    }
  }
  private cut(f:Performer,c:Mark){
    // Croissant bifide au poignet de Kiba.
    const hand=f.joints.hands[1]
    centre.copy(hand)
    this.fog(hand,.29,.26,lamp,.374*c.light)
    const k=clamp((this.t-.17)/.635)
    const bloom=wave(k)
    centre.x+=.057
    centre.y=Math.min(centre.y-.142,f.joints.head.y-.289)
    const dial=k*4.25+.237
    for(let i=0;i<2;++i){
      const shift=i*pi
      this.arc(centre,.212+.093*k,.926,shift+dial,.32+2.177*bloom,.048*bloom,night,bloom,true)
      this.arc(centre,.212+.093*k,.926,shift+dial,.26+2.172*bloom,.041*bloom,lamp,.994*bloom,true)
      this.arc(centre,.218+.093*k,.926,shift+dial,.16+2.126*bloom,.015*bloom,pearl,.998*bloom,true)
      this.arc(centre,.286+.088*k,.973,shift+dial+.54,.11+1.794*bloom,.0069,lamp,.98*bloom,true)
    }
    this.shards(hand,29,.54,.477)
  }
  private vapor(f:Performer,c:Mark){
    const hand=f.joints.hands[1]
    centre.copy(hand);centre.y+=.104
    this.fog(centre,.272,.292,lamp,c.light*.438)
    this.fog(centre,.111,.089,pearl,c.light*.702)
    for(let i=0;i<5;i++){
      const t=clamp((this.t-.202-.046*i)/.722)
      const init=t*8.15+i*1.32
      for(let j=0;j<=26;j++){
        const s=j/26,q=init+s*5.96
        const reach=(.069+.045*i)*(.276+.724*s)*wave(t)
        w.set(centre.x+cos(q)*reach+.17*s*s,centre.y+s*t*.654-.102,centre.z+sin(q)*reach)
        if(j){
          if(i%2===0)this.ray(v,w,.041,1.03-s,1.-s,night,.76*wave(t))
          this.ray(v,w,i%2?.008:.028,(1.03-s)**.68,(1.-s)**.68,i===1?pearl:lamp,(i%2?.986:.89)*wave(t))
        }
        v.copy(w)
      }
    }
    this.shards(centre,18,.745,.372)
  }
  private trace(f:Performer,c:Mark){
    // Le réticule se déploie depuis la lentille, puis se dissout.
    const t=clamp((this.t-.146)/.765)
    centre.set(.0435,1.699,.139).multiplyScalar(1.335).applyMatrix4(f.bones[2])
    centre.z+=t*.209
    const k=wave(t)
    for(let j=0;j<3;j++){
      const radius=.093+.042*j+(1-(1-t)**3)*.153
      for(let i=0;i<4;i++){
        const q=pi*i/2+t*(j===1?-2.4:2.4)
        this.arc(centre,radius,.14,q,j===0?.97:j===1?.71:.15,j===1?.008:.004,j===2?pearl:lamp,k*.87)
      }
    }
    this.fog(centre,.72,.017,lamp,.835*c.light)
    const hand=f.joints.hands[0]
    this.fog(hand,.159,.124,lamp,.52*c.light)
    this.shards(hand,17,.463,.278)
  }
  private crash(f:Performer,c:Mark){
    const [left,right]=f.joints.hands
    centre.lerpVectors(left,right,.5)
    centre.z+=.131
    this.fog(centre,.381,.258,lamp,c.light*.691)
    this.fog(centre,.366,.036,pearl,c.light*.875)
    const gap=Math.min(.38,left.distanceTo(right))
    this.fog(centre,gap,gap,lamp,c.light*.817)
    for(let j=0;j<4;j++){
      for(let i=0;i<=12;i++){
        const t=i/12,q=wave(t),noiseT=this.t*26
        w.lerpVectors(left,right,t)
        const dy=(.26*gap*q+.012)*sin(j*3.12+noiseT)+q*gap*.145*sin(i*9.703+j*6.828+noiseT)
        w.z+=.117+.029*cos(i*3.72+noiseT+j)
        w.y+=dy-.032
        w.x+=q*gap*.038*cos(noiseT+i*7.86)
        if(i){
          this.ray(v,w,.012,1,1,j===0?lamp:dye,c.beat*.823)
          this.ray(v,w,.0034,1,1,pearl,c.beat)
        }
        v.copy(w)
      }
    }
    this.shards(centre,39,.648,.864)
  }
  draw(f:Performer,c:Mark){
    this.object.visible=c.age>.142&&c.age<1.247
    if(!this.object.visible)return
    this.t=c.age;this.cursor=0
    this.object.position.copy(f.root.position)
    this.object.quaternion.copy(f.root.quaternion)
    this.glint(f,c)
    if(f.index===0)this.cut(f,c)
    if(f.index===1)this.vapor(f,c)
    if(f.index===2)this.trace(f,c)
    if(f.index===3)this.crash(f,c)
    this.g.setDrawRange(0,this.cursor/6)
    this.buf.clearUpdateRanges();this.buf.addUpdateRange(0,this.cursor);this.buf.needsUpdate=true
  }
  dispose(){
    this.g.dispose();this.m.dispose()
  }
}
