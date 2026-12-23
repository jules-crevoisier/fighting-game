import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import {SelfShadow} from './self-shadow'
import {Performer} from './performer'
import drisse from '../assets/persos/portraits/drisse.webp'
import drisse1 from '../assets/persos/portraits/drisse1.webp'
import drisse2 from '../assets/persos/portraits/drisse2.webp'
import drisse3 from '../assets/persos/portraits/drisse3.webp'
import smog from '../assets/portraits/smog.webp'
import echo from '../assets/portraits/echo.webp'
import oni from '../assets/portraits/oni.webp'
import smog1 from '../assets/portraits/smog1.webp'
import smog2 from '../assets/portraits/smog2.webp'
import smog3 from '../assets/portraits/smog3.webp'
import echo1 from '../assets/portraits/echo1.webp'
import echo2 from '../assets/portraits/echo2.webp'
import echo3 from '../assets/portraits/echo3.webp'
import oni1 from '../assets/portraits/oni1.webp'
import oni2 from '../assets/portraits/oni2.webp'
import oni3 from '../assets/portraits/oni3.webp'
import {model} from './wardrobe'
import {type Action, Combat} from './combat'
import {clamp,cos,mix,sin} from './mesh'
import {motion} from './motions'
import {display} from './pose'
import {cover,relaxDigits,cue} from './cover'
import {Signal,inkLight} from './signal'
import {preferences as pref} from './preferences'

const pivot=new T.Vector3(),euler=new T.Euler(0,0,0,'ZXY')
const transform=new T.Matrix4()
export function wear(f:Performer,t:number,attitude=1){
  f.mat.uniforms.opening.value.w=0
  const u=f.mat.uniforms
  const a=sin(2.42*t+f.index*.8),b=sin(1.34*t-.12),c=cos(1.034*t)
  const still=pref.reduced?.25:1
  const pose=(i:number,parent:number,x=0,y=0,z=0)=>{
    const anchor=f.bind[i]
    transform.makeRotationFromEuler(euler.set(x,y,z))
    transform.setPosition(pivot.copy(anchor).applyMatrix4(transform).negate().add(anchor))
    const tr=f.bones[i]
    if(parent===-1)tr.copy(transform)
    else tr.multiplyMatrices(f.bones[parent],transform)
  }
  const r=attitude
  const breath=.014*a*still
  pose(0,-1)
  pose(1,0,-(.06+r*.013)+breath,.034*b*still+.12*r,-r*.026+.006*b)
  f.bones[1].elements[13]+=.008*a*still
  pose(2,1,r*.103+.031*b*still,(-.29+.048*c*still)*r,-.025*r+.023*c*still)
  f.joints.head.copy(f.bind[2]).applyMatrix4(f.bones[2])
  for(let n=0;n<2;n++){
    const s=n*2-1,i=3+n*6
    const draw=s>0?Math.max(0,r):Math.max(0,-r)
    pose(i,1,.06+draw*.18-breath,.074*s,-s*.104+breath*s)
    pose(i+1,i,-.153-.313*draw+breath,-.12*s,-s*.135)
    pose(i+2,i+1,-.078+.033*b,.13*s,s*.053)
    pose(i+3,0)
    pose(i+4,i+3)
    pose(i+5,i+4,0,s*(f.index===2?.29:.228))
    f.joints.feet[n].copy(f.bind[i+5])
    f.joints.hands[n].copy(f.bind[i+2]).applyMatrix4(f.bones[i+2])
  }
  u.grip.value=.16+.073*c
  u.motion.value.set(t,.12)
  f.express(t,pref.reduced)
}
export const portraits=[[drisse,drisse1,drisse2,drisse3],[smog,smog1,smog2,smog3],[echo,echo1,echo2,echo3],[oni,oni1,oni2,oni3]]
export type Framing={x:number,y:number,height:number,angle:number,tilt?:number,attitude?:number,turn?:number,pan?:number,style?:'display'|'win'|'cover'}
export class Lookbook {
  private scene=new T.Scene()
  private shadow=new SelfShadow()
  private cam=new T.PerspectiveCamera(20,1,.1,60)
  private hero?:Performer
  private reveal=0
  private coverWeight=0
  private response=-99
  private signal?:Signal
  private frame:Framing={x:.68,y:1.55,height:1.98,angle:-.38}
  private current?:Framing
  private until=0
  private spin=0
  private actual=0
  private velocity=0
  private start=0
  private clock=0
  private source=new Combat({p1:0,p2:1,mode:'training'})
  action:Action='idle'
  zoom=0
  clay=false
  auto=false
  constructor(private renderer:T.WebGLRenderer){}
  get id(){return this.hero?.index}
  get turn(){return this.spin}
  open(id:number,skin:number,frame:Framing,renew=false){
    if(this.frame.style!==frame.style&&frame.style==='win'){
      this.start=this.clock
      this.current={...frame}
    }
    if(frame.style!=='cover'||this.hero?.index!==id||renew)this.response=-99
    this.frame=frame
    if(!this.hero||this.hero.index!==id||renew){
      const change=!!this.hero&&this.hero.index!==id
      this.hero?.dispose()
      const hero=this.hero=new Performer(id,skin)
      const m=model(id)
      const u=hero.mat.uniforms
      // Les volumes sont disponibles immédiatement. Le chargement asynchrone
      // des deux atlas ne doit jamais laisser le menu sans combattant.
      this.reveal=change?1:0
      this.coverWeight=frame.style==='cover'?1:0
      if(!m.ma.image||!m.map.image||m.print&&!m.print.image){
        this.reveal=2
        u.atlas.value=null;u.ma.value=null;u.overprint.value=null
        m.ready.then(()=>{
          if(this.hero!==hero)return
          u.atlas.value=m.map;u.ma.value=m.ma;u.overprint.value=m.print??null
          this.reveal=1
        }).catch(()=>{if(this.hero===hero)this.reveal=2})
      }
      this.scene.add(this.hero.root)
      this.spin=this.actual=this.velocity=this.zoom=0
      this.clay=this.auto=false
      this.action='idle'
      this.start=this.clock
      this.source=new Combat({p1:id,p2:id===0?1:0,mode:'training'})
      this.current={...frame}
    }
    this.hero.dye(skin)
  }
  play(action:Action='idle'){
    this.action=action
    this.until=this.clock+1.68
    this.spin=this.actual=this.velocity=this.zoom=0
    this.auto=this.clay=false
  }
  greet(){
    if(!this.hero||this.frame.style!=='cover'||this.clock-this.response<1.38)return false
    this.response=this.clock
    if(!pref.reduced){
      this.spin=Math.round(this.actual/(2*Math.PI))*Math.PI*2
      this.velocity=0
      if(!this.signal){
        this.signal=new Signal()
        this.scene.add(this.signal.object)
      }
    }
    return true
  }
  drag(dx:number,release=false){
    this.auto=false
    if(release){this.velocity=clamp(dx,-2.31,2.31);return}
    this.spin+=dx
    this.velocity=0
  }
  reset(){
    this.spin=this.actual=this.velocity=this.zoom=0
    this.clay=this.auto=false
    this.play()
  }
  draw(dt:number,ratio:number){
    const hero=this.hero
    if(!hero){if(this.renderer.autoClear)this.renderer.clear();return}
    const current=this.current!
    const smooth=pref.reduced?1:1-Math.exp(-dt*12.7)
    const f=this.frame
    this.clock+=dt
    const t=this.clock
    const elapsed=pref.reduced?99:t-this.response
    const mark=cue(elapsed,hero.index)
    const deliberate=this.action!=='idle'
    const z=deliberate?0:this.zoom
    current.x=mix(current.x,f.x,smooth)
    current.y=mix(current.y,mix(f.y,2.071,z),smooth)
    current.height=mix(current.height,mix(f.height,1.08,z),smooth)
    current.angle=mix(current.angle,f.angle,smooth)
    const fly=pref.reduced?0:Math.pow(1-clamp((t-this.start)*2.12),3)
    if(this.auto)this.spin+=dt*.69
    else{this.spin+=this.velocity*dt;this.velocity*=Math.exp(-dt*3.1)}
    this.actual=mix(this.actual,this.spin,1-Math.exp(-dt*(mark.rise>0?10:21)))
    const cam=this.cam
    cam.aspect=ratio
    const h=current.height*(1+.09*fly-.11*mark.rise+.065*mark.beat)
    const dist=h*.5/Math.tan(cam.fov*Math.PI/360)
    const y=current.y+mark.rise*.041-.019*mark.beat
    cam.position.set(0,y+(f.tilt??0),dist)
    cam.lookAt(0,y,0)
    // Lens shift keeps the camera facing the character on all aspect ratios.
    cam.setViewOffset(1000*ratio,1000,1000*ratio*(.5-current.x-.029*fly),1000*(f.pan||0),1000*ratio,1000)
    hero.root.rotation.y=current.angle+this.actual+fly*(f.style==='win'?.058:.258)+.136*mark.hold-.119*mark.beat
    hero.root.rotation.z=deliberate?0:(f.turn??0)
    hero.root.position.set(0,0,0)
    hero.root.scale.x=1
    hero.mat.uniforms.clay.value=Number(this.clay)
    const featured=f.style==='cover'
    const target=Number(featured)
    if(!deliberate&&(featured||f.style==='display')){
      this.coverWeight=mix(this.coverWeight,target,pref.reduced?1:1-Math.exp(-dt*13.7))
      if(Math.abs(this.coverWeight-target)<.006)this.coverWeight=target
    }else this.coverWeight=0
    relaxDigits(hero)
    if(this.coverWeight>0)cover(hero,t,this.coverWeight,pref.reduced,elapsed)
    else if(!deliberate&&f.style==='display'){
      hero.pose(display(t,hero.index),t)
      hero.express(t,pref.reduced)
    }
    else if(!deliberate&&f.style==='win'){
      const state=this.source.fighters[0]
      // Le vainqueur vient de se relever et d'amorcer son salut dans
      // l'arène. Raccorder directement sur son geste distinctif au bilan.
      const cue=[30,32,31,42][hero.index]
      state.action='win';state.age=pref.reduced?85:cue+(t-this.start)*60;state.duration=110
      hero.duelPose(motion(state,t),t)
      hero.express(t,pref.reduced,state,'result')
    }else if(!deliberate)wear(hero,t,f.attitude??1)
    else{
      const state=this.source.fighters[0]
      state.action=this.action
      state.age=Math.floor((1.68-this.until+t)*32)
      state.duration=54
      hero.duelPose(motion(state,t),t,.18)
      hero.express(t,pref.reduced,state)
      if(t>=this.until)this.action='idle'
    }
    if(hero.peint){
      const state=this.source.fighters[0],salue=elapsed<1.38
      if(!deliberate){
        const win=f.style==='win'||salue
        state.action=win?'win':'idle';state.duration=0
        state.age=pref.reduced?60:win?(salue?elapsed:t-this.start)*60:t*60
      }
      hero.jouer(state,t)
      hero.express(t,pref.reduced,state,f.style==='win'||salue?'result':'fight')
      // Les gestes sont écrits de profil : présenter le combattant de trois quarts.
      hero.root.scale.x=hero.lead
      hero.root.rotation.y-=deliberate?.35:.72
    }
    if(this.reveal!==2)this.reveal=pref.reduced?0:Math.max(0,this.reveal-Math.min(dt,.034)*5.76)
    hero.mat.uniforms.printIn.value=this.reveal
    inkLight(hero,this.coverWeight,mark.light)
    this.signal?.draw(hero,mark)
    this.shadow.solo(this.renderer,hero,this.cam,h,0,y)
    this.renderer.render(this.scene,this.cam)
  }
  collectGPU(batch:GpuRelease){this.shadow.collectGPU(batch);batch.collect(this.scene)}
  dispose(){
    this.signal?.dispose()
    this.shadow.dispose()
    this.hero?.dispose()
    this.hero=undefined;this.reveal=0
  }
}
