import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import type {Combat} from './combat'
import type {Performer} from './performer'
import type {SelfShadow} from './self-shadow'
import {clamp} from './mesh'
import {pavillonGLSL,NOIR,CREME,JAUNE,ROUGE} from './pavillons'

// Deux gros plans sur le salut en cours. Les projections décentrées évitent
// de déplacer le rig ou de dupliquer le modèle. Le combat ne perd aucun pas.
export const saluteFrames=42
export const split=(c:Combat)=>c.phase==='intro'&&c.round===1&&c.mode!=='training'&&c.phaseFrame<saluteFrames
const height=[1.046,1.028,.978,1.267]
const stroke=[JAUNE,ROUGE]
const vertex=`varying vec2 p;
void main(){
  p=position.xy*.5;
  gl_Position=vec4(position.xy,.999,1.);
}`
// Fond : le pavillon de chaque combattant, tendu par le vent. Aplats seuls.
const paint=`varying vec2 p;
uniform float time,ratio;
uniform vec2 ids;
${pavillonGLSL}
void main(){
  float side=step(0.,p.x);
  vec2 q=vec2(side>.5?1.-p.x*2.:1.+p.x*2.,p.y+.5);
  q.x=1.-q.x;
  float pli=sin(q.x*5.2-time*5.+side*2.);
  q.y+=pli*.035;q.x+=.012*sin(p.y*7.+time*4.);
  // Un seul pli d'ombre, bord net, dans l'autre encre du pavillon.
  bool ombre=sin(q.x*5.2-time*5.+side*2.+1.25)>.72;
  vec3 c=pavillon(int(mix(ids.x,ids.y,side)+.5),q,ombre);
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
// Le dernier rapprochement des visages est le plus serré au 16:9.
// En dessous, réduire le signe au centre et ouvrir un peu le face-à-face.
const compact=(aspect:number)=>clamp((2.04-aspect)*2.29)
/** Marque de franc-bord : le cercle barré, et VS au pochoir. */
function mark(g:Pen,k:number,age:number){
  const z=k*(1+.9*(1-clamp(age/5))**2)
  g.save();g.scale(z,z)
  g.fillStyle=CREME;g.beginPath();g.arc(0,0,128,0,Math.PI*2);g.fill()
  g.fillRect(-236,-13,472,26)
  g.fillStyle=NOIR;g.beginPath();g.arc(0,0,103,0,Math.PI*2);g.fill()
  g.fillStyle=CREME;g.font='800 142px Coque';g.textAlign='center';g.textBaseline='middle';g.fillText('VS',0,8)
  g.restore()
}
/** Le nom, au pochoir, sur une bande droite qui se déroule depuis le bord. */
function ribbon(g:Pen,label:string,side:number,k:number,t:number,ratio:number){
  const entry=1-(1-clamp((t-2)/7))**3,exit=clamp((t-36)/5)**2,size=ratio*500
  g.save();g.font=`800 ${188*k}px Coque`;g.textBaseline='middle'
  const w=(g.measureText(label).width+130*k)*entry*(1-exit),h=176*k,y=436-h
  const x=side?size-w:-size
  g.fillStyle=NOIR;g.fillRect(x,y,w,h)
  g.fillStyle=stroke[side];g.fillRect(x,y+h,w,18*k)
  g.beginPath();g.rect(x,y,w,h);g.clip()
  g.fillStyle=CREME;g.textAlign=side?'right':'left'
  g.fillText(label,side?size-58*k:-size+58*k,y+h*.54)
  g.restore()
}
/** Raccord : une lame passe sur l'objectif, bleue, crête d'écume devant. */
function curtain(g:Pen,aspect:number,frame:number){
  if(frame<36||frame>47)return
  const u=(frame-36)/11,demi=aspect*500,tete=-demi-260+(demi*2+520)*clamp(u*2),queue=-demi-260+(demi*2+520)*clamp(u*2-1)
  for(const [couleur,d,r] of [['#a9c3ca',46,84],[CREME,20,78],['#1d5a6b',-40,70]] as const){
    g.fillStyle=couleur;g.fillRect(queue-d,-520,Math.max(0,tete-queue+d*2),1040)
    for(let i=0;i<13;i++){
      const y=-500+i*84,b=r*(.75+.35*Math.abs(Math.sin(i*2.3+1)))
      g.beginPath();g.arc(tete+d+18*Math.sin(i*1.7),y,b,0,Math.PI*2);g.arc(queue-d+18*Math.sin(i*2.9),y,b,0,Math.PI*2);g.fill()
    }
  }
}
export class Faceoff {
  readonly cameras=[new T.PerspectiveCamera(26,1,.04,52),new T.PerspectiveCamera(26,1,.04,52)]
  private board=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{time:{value:0},ratio:{value:1},ids:{value:new T.Vector2()}},vertexShader:vertex,fragmentShader:paint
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
    u.ids.value.set(team[0].index,team[1].index)
    renderer.render(this.board,this.cameras[0])
    try{
      renderer.autoClear=false
      for(let i=0;i<2;i++){
        const camera=this.cameras[i],actor=team[i],sign=i?-1:1
        const focus=this.focus.copy(actor.joints.head).applyMatrix4(actor.root.matrixWorld)
        const yaw=sign*(-.104+.192*t-.085*(1-k)+(actor.peint?.72:[.039,.02,.312,.034][actor.index]))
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
      // Le mât sépare les deux pavillons.
      fill(g,CREME,-9,-500,9,-500,9,500,-9,500)
      if(!clean){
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
