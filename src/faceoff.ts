import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import type {Combat} from './combat'
import type {Performer} from './performer'
import type {SelfShadow} from './self-shadow'
import {clamp} from './mesh'

// Deux gros plans sur le salut en cours. Les projections décentrées évitent
// de déplacer le rig ou de dupliquer le modèle. Le combat ne perd aucun pas.
export const saluteFrames=42
export const split=(c:Combat)=>c.phase==='intro'&&c.round===1&&c.mode!=='training'&&c.phaseFrame<saluteFrames
const paper='#fffbe9',black='#0c0b16',blue='#36eee9',red='#ff3575'
const height=[1.046,1.028,.978,1.267]
const stroke=[blue,red]
const vertex=`varying vec2 p;
void main(){
  p=position.xy*.5;
  gl_Position=vec4(position.xy,.999,1.);
}`
const paint=`varying vec2 p;
uniform float time,ratio;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
void main(){
  vec2 s=vec2(abs(p.x)*ratio,p.y);
  float side=step(0.,p.x);
  float seed=side*19.;
  vec3 ink=vec3(.047,.044,.083);
  vec3 accent=mix(vec3(.135,.882,.874),vec3(.982,.135,.362),side);
  vec2 f=s-vec2(.287*ratio,.045);
  float radius=length(f*vec2(1.,1.05));
  vec2 row=vec2(s.x-.047*s.y,s.y-.21*s.x);
  float line=floor(row.y*87.);
  float r=hash(vec2(seed,line));
  float brush=s.x+.31*s.y+.043*r+.009*hash(vec2(seed,floor(row.y*401.)));
  float band=smoothstep(.22,.224,brush)*(1.-smoothstep(.41,.414,brush));
  float speed=sin(s.y*78.+37.*r);
  float bright=1.-.53*smoothstep(.18,.72,radius);
  vec3 c=accent*bright;
  c=mix(c,ink,.17*band+.07*step(.58,r));
  float depth=radius+.0017*speed;
  float ring=step(depth,.466)-step(depth,.455)+step(depth,.447)-step(depth,.445)+step(depth,.424);
  c=mix(c,mix(vec3(.989,.962,.877),accent,.27+.38*smoothstep(.14,.43,radius)),ring);
  // Traits de vitesse gravés sur l'auréole et bords arrachés.
  float zoom=time*.163, k=hash(vec2(floor(atan(f.y,f.x)*73.),seed));
  float spoke=step(.51,k)*smoothstep(.37,.67,depth+.21*k-.08*zoom);
  c=mix(c,ink,.54*spoke);
  float edge=s.x-.34*ratio-.36*s.y-.106*(r-.5);
  c=mix(c,ink,smoothstep(.081,.091,edge+.046*time));
  c=mix(c,accent,step(.918,r)*step(.1,edge)*.6);
  vec2 uv=mat2(.866,.5,-.5,.866)*s*99.;
  float d=length(fract(uv)-.5);
  float w=min(.174,fwidth(uv.x)*.5);
  float v=.089+.24*smoothstep(.192,.535,radius);
  c=mix(c,ink,.53*(1.-smoothstep(v-w,v+w,d)));
  float fiber=hash(floor(s*764.+seed));
  c+=(fiber-.5)*.11;
  gl_FragColor=vec4(c,1.);
}`

type Pen=CanvasRenderingContext2D
function fill(g:Pen,color:string,...p:number[]){
  g.fillStyle=color
  g.beginPath()
  g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath()
  g.fill()
}
const salt=(n:number)=>{const s=Math.sin(n*.8798+7.61)*41435.9448;return s-Math.floor(s)}
// Le dernier rapprochement des masques est le plus serré au 16:9.
// En dessous, réduire le signe au centre et ouvrir un peu le face-à-face.
const compact=(aspect:number)=>clamp((2.04-aspect)*2.29)
function mark(g:Pen,k:number,age:number){
  g.save()
  const z=k*(1+.546*(1-clamp(age/6))**2-.044*Math.sin(Math.PI*clamp((age-5)/7)))
  g.rotate(-.061)
  g.scale(z,z)
  g.translate(0,-6)
  // Les deux lettres sont découpées sur le même biais que le logo titre.
  const v=[-160,-77,-101,-79,-74,19,23,-121,75,-129,-55,106,-93,107,-128,11,-152,10,-129,3]
  const s=[3,-34,57,-95,135,-92,156,-75,129,-35,91,-35,101,-51,65,-51,44,-30,124,-4,120,21,80,74,42,103,-47,104,-58,93,-17,40,20,38,9,59,40,56,66,21,-11,-4]
  g.save()
  g.lineJoin='miter'
  g.lineWidth=28
  g.miterLimit=3
  g.strokeStyle=black
  for(const a of [s,v]){fill(g,black,...a);g.stroke()}
  g.restore()
  fill(g,red,...s)
  fill(g,blue,...v)
  fill(g,black,-83,111,48,-63,37,-31,55,-45,-52,93,-49,71)
  fill(g,paper,-70,147,10,-6,-2,-4,117,-145,33,-21,50,-25)
  fill(g,blue,-186,-13,-98,-19,-117,-10)
  fill(g,red,61,72,177,71,77,80)
  for(let i=0;i<36;i++){
    const d=i%2?1:-1
    const x=(68+salt(i+.3)*95)*d,y=(salt(i+.6)*180-87)
    fill(g,i%4<2?'#14112588':'#fff9ee66',x,y,x+salt(i)*26*d,y-2,x,y+1.6+salt(i+1)*2)
  }
  g.restore()
}
function ribbon(g:Pen,label:string,side:number,k:number,t:number,ratio:number){
  const dir=side?-1:1,accent=stroke[side]
  const entry=1-(1-clamp(t/8))**3
  const exit=clamp((t-34)/6)**2
  g.save()
  g.translate(dir*(-ratio*254-123*(1-entry)-191*exit),311+(1-entry)*92)
  g.scale(k,k)
  g.rotate(-.066)
  g.font='186px Drive'
  g.lineJoin='bevel'
  const w=g.measureText(label).width*.5+22
  fill(g,accent,-w-28,62,w+37,40,w-21,71,-w-36,82)
  fill(g,black,-w-63,-53,-w-21,-54,-w-6,-90,w+52,-80,w+27,-41,w+65,-40,w+14,-26,w-10,63,-w-77,55,-w+1,41,-w-24,36)
  for(let i=0;i<7;i++){
    const x=dir*(w-20+i*14)
    fill(g,i<3?accent:black,x,37,x+16,6,x+24,6,x+9,37)
  }
  g.textAlign='center'
  g.lineWidth=23
  g.strokeStyle=black
  g.strokeText(label,-4,46)
  g.fillStyle=accent
  g.fillText(label,-11,48)
  g.fillStyle=paper
  g.fillText(label,-4,39)
  fill(g,accent,-w+9,74,w+74,66,w-136,79)
  g.restore()
}
// Les deux volets révèlent la même gravure, dans le sens de lecture.
// Le masque reprend la silhouette de l'icône. Le dessin occupe le canevas
// des effets uniquement pendant le raccord, sans texture intermédiaire.
function engraving(g:Pen,aspect:number,frame:number){
  const sweep=frame-41.5,edge=aspect*500+88
  const steel='#232330',shine='#373747'
  g.translate(0,-62)
  g.rotate(-.07)
  for(let i=0;i<2;i++){
    g.save()
    if(i)g.scale(-1,1)
    const drift=sweep*(i?-13:13)
    for(let j=0;j<9;j++){
      const y=95*j-374,d=edge-.49*y-317+drift+salt(j+71)*116
      fill(g,j%3?'#161522':'#1c1c29',d,y,edge*2,y-35,d-113,y+27)
      fill(g,steel,d-44,y+19,d+315,y+10,d+83,y+21)
    }
    for(let j=0;j<19;j++){
      const n=j+13*i,y=(salt(n+402)-.5)*472
      const x=171+salt(n+78)*286+drift
      const width=.9+salt(n+552)*6
      fill(g,j%4?steel:shine,x,y,x+153+472*salt(n+153),y-6,x+33,y+width)
    }
    for(let j=0;j<3;j++){
      g.beginPath()
      g.lineWidth=j===1?10:2
      g.strokeStyle=j===1?steel:shine
      g.arc(0,0,244+j*12,-1.13+j*.11+sweep*.015,.923+j*.14)
      g.stroke()
    }
    for(let j=0;j<8;j++){
      const x=320+j*36+drift
      fill(g,j===0?shine:steel,x,20,x+29,-20,x+45,-20,x+17,19)
    }
    g.restore()
  }
  const scale=3.82+sweep*.034
  g.scale(scale,scale)
  g.translate(-64,-60)
  fill(g,'#2d2e3b',11,18,42,36,83,36,117,18,101,78,79,99,84,78,64,112,44,78,49,99,27,78)
  fill(g,shine,11,18,42,36,83,36,117,18,105,46,22,55)
  fill(g,'#494957',11,18,42,36,83,36,117,18,84,37,42,37)
  fill(g,black,26,41,59,59,64,80,70,59,102,41,96,65,74,75,64,94,54,75,32,65)
  fill(g,black,4,43,47,45,6,46)
  fill(g,black,68,85,129,76,105,82)
  fill(g,black,43,97,74,66,54,91)
}
function curtain(g:Pen,aspect:number,frame:number){
  if(frame<36||frame>46)return
  const u=(frame-36)/11
  const dir=frame<42?1:-1
  const gate=dir>0?u*2.25:(1-u)*2.25
  g.save()
  g.scale(dir,dir)
  g.translate(-aspect*500,0)
  const tip=(aspect*1000+539)*gate-371
  fill(g,black,-200,-500,tip+208,-500,tip-150,500,-200,500)
  g.save()
  g.clip()
  g.translate(aspect*500,0)
  g.scale(dir,dir)
  engraving(g,aspect,frame)
  g.restore()
  fill(g,paper,tip+209,-500,tip+246,-500,tip-103,500,tip-154,500)
  fill(g,dir>0?red:blue,tip+260,-500,tip+312,-500,tip-151,500)
  for(let i=0;i<67;i++){
    const y=salt(i+27)*1000-500,x=tip+54-.36*y
    fill(g,i%5?black:paper,x-50,y,x+165*salt(i+.61),y-13,x-51,y+6)
  }
  g.restore()
}
export class Faceoff {
  readonly cameras=[new T.PerspectiveCamera(26,1,.04,52),new T.PerspectiveCamera(26,1,.04,52)]
  private board=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{time:{value:0},ratio:{value:1}},vertexShader:vertex,fragmentShader:paint
  }))
  private focus=new T.Vector3()
  private color=new T.Color()
  private lamps=[new T.Vector3(.421,.585,.711),new T.Vector3(-.421,.585,.711)]
  private size=new T.Vector2()
  private rect=new T.Vector4()
  private dirty=false
  constructor(private canvas:HTMLCanvasElement){
    this.board.frustumCulled=false
  }
  prepare(renderer:T.WebGLRenderer){
    renderer.compile(this.board,this.cameras[0])
  }
  clear(){
    if(!this.dirty)return
    const g=this.canvas.getContext('2d')!
    g.save()
    g.resetTransform()
    g.clearRect(0,0,this.canvas.width,this.canvas.height)
    g.restore()
    this.dirty=false
  }
  private portraits(renderer:T.WebGLRenderer,team:Performer[],age:number,shadow?:SelfShadow,printing=false){
    const size=renderer.getSize(this.size)
    const w=size.x,h=size.y,aspect=w/h
    const border=Math.floor(w*.5)
    const auto=renderer.autoClear,scissor=renderer.getScissorTest()
    renderer.getScissor(this.rect)
    const t=age/saluteFrames
    const k=1-(1-clamp(age/12))**3
    const narrow=compact(aspect)
    const tight=Math.max(1,1.53/aspect)
    const u=this.board.material.uniforms
    u.time.value=t
    u.ratio.value=aspect
    renderer.render(this.board,this.cameras[0])
    try{
      renderer.autoClear=false
      for(let i=0;i<2;i++){
        const camera=this.cameras[i],actor=team[i],sign=i?-1:1
        const focus=this.focus.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld)
        const yaw=sign*(-.104+.192*t-.085*(1-k)+[.039,.02,.312,.034][actor.index])
        const dist=height[actor.index]*tight*(1.056-.164*t+.085*(1-k))/(2*Math.tan(camera.fov*Math.PI/360))
        camera.position.set(focus.x+Math.sin(yaw)*dist,focus.y-.056*dist,focus.z+Math.cos(yaw)*dist)
        camera.lookAt(focus)
        camera.rotation.z=sign*(.059-.036*t)
        camera.aspect=aspect
        camera.updateProjectionMatrix()
        camera.projectionMatrix.elements[8]=sign*(.534+.112*(1-k)-.047*t+.042*narrow*k)
        camera.projectionMatrix.elements[9]=-[.209,.245,.243,.201][actor.index]-.037*clamp((1.6-aspect)*2)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        camera.updateMatrixWorld()
      }
      shadow?.duel(renderer,team,this.cameras,undefined,printing?'print':'game',this.lamps)
      renderer.setScissorTest(true)
      for(let i=0;i<2;i++){
        renderer.setScissor(i?border:0,0,i?w-border:border,h)
        const camera=this.cameras[i],actor=team[i]
        const m=actor.mat.uniforms
        const tint=m.tint.value,amb=m.amb.value,light=m.keyLight.value
        m.tint.value=this.color.set(stroke[i])
        m.amb.value=.91
        m.keyLight.value=this.lamps[i]
        try{
          renderer.render(actor.root,camera)
        }finally{
          m.tint.value=tint
          m.amb.value=amb
          m.keyLight.value=light
        }
      }
    }finally{
      renderer.autoClear=auto
      renderer.setScissor(this.rect)
      renderer.setScissorTest(scissor)
    }
  }
  draw(renderer:T.WebGLRenderer,team:Performer[],c:Combat,clean:boolean,shadow?:SelfShadow,printing=false){
    const age=c.phaseFrame
    if(age<saluteFrames)this.portraits(renderer,team,age,shadow,printing)
    const {width:w,height:h}=this.canvas,ratio=w/h
    const g=this.canvas.getContext('2d')!
    g.save()
    g.setTransform(h/1000,0,0,h/1000,w/2,h/2)
    const tight=Math.min(1,ratio/1.76)
    if(age<saluteFrames){
      const size=500*ratio
      fill(g,black,-size,-501,size,-501,size,-491,-size,-474)
      fill(g,black,-size,473,size,489,size,501,-size,501)
      fill(g,black,-128*tight,500,-74*tight,500,125*tight,-500,49*tight,-500,-44*tight,78,-16*tight,64)
      fill(g,black,-1,-500,41*tight,-500,2,500,-18*tight,500)
      fill(g,blue,-127*tight,500,-108*tight,500,-58*tight,239)
      fill(g,red,118*tight,-500,148*tight,-500,74*tight,-248)
      if(!clean){
        for(let i=0;i<41;i++){
          const start=salt(i*.71),u=(start+age*.023)%1
          const a=(salt(i+.7)-.5)*.81+1.79
          const d=(i%2?1:-1)*tight
          const x=Math.cos(a)*u*629*d,y=Math.sin(a)*u*631*d
          fill(g,i%3?paper:stroke[i%2],x,y,x+12*d,y-52*d,x+salt(i+.14)*7+1,y+4*d)
        }
        mark(g,tight*(1-.15*compact(ratio)),age)
        for(let i=0;i<2;i++)ribbon(g,team[i].d.name,i,tight,age,ratio)
      }
    }
    if(!clean)curtain(g,ratio,age)
    g.restore()
    this.dirty=true
  }
  collectGPU(batch:GpuRelease){batch.collect(this.board)}
  dispose(){
    this.board.geometry.dispose()
    this.board.material.dispose()
    this.clear()
  }
}
