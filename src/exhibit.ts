import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import {SelfShadow} from './self-shadow'
import {Volume} from './volume'
import {Study} from './study'
import {Cyclorama} from './cyclorama'
import {Performer} from './performer'
import {model} from './wardrobe'
import {clamp} from './mesh'
import {viewport} from './viewport'
import {preferences as pref} from './preferences'
import {printFrame} from './capture'

export class Exhibit {
  readonly study:Study
  private scene=new T.Scene()
  private shadow=new SelfShadow()
  private volume:Volume
  readonly set=new Cyclorama(this.scene)
  private flat=new T.OrthographicCamera(-1,1,1,-1,.1,80)
  private lens=new T.PerspectiveCamera(26,1,.05,120)
  readonly hero:Performer
  private ready=false
  private dirty=true
  private clock=0
  private desired=1.228
  materials=0
  light=0
  angle=0
  lift=0
  pan=0
  pitch=0
  auto=false
  zoom=1
  sheet=false
  clean=false
  portrait=false
  horizontal=false
  constructor(private renderer:T.WebGLRenderer,id:number,skin:number){
    this.hero=new Performer(id,skin)
    this.volume=new Volume(this.hero)
    this.scene.add(this.hero.root)
    this.study=new Study(id)
    model(id).ready.then(()=>{this.ready=this.dirty=true})
    this.reset()
  }
  reset(){
    this.auto=this.portrait=false
    this.pan=this.lift=0
    this.angle=this.sheet?0:this.study.static?-.231:this.study.index===1?-.22:-.377
    this.zoom=1
    this.pitch=this.sheet?0:.029
    this.desired=this.study.take.flight?1.905:this.study.static?1.229:1.168
    this.invalidate()
  }
  invalidate(){this.dirty=true}
  choose(index:number){
    this.study.select(index)
    this.study.playing=!pref.reduced&&!this.study.static
    if(pref.reduced&&this.study.take.hits.length)this.study.seek(this.study.take.hits[0])
    this.reset()
    if(this.study.index===1)this.closeup()
  }
  closeup(){
    if(this.portrait){this.reset();return}
    this.portrait=true
    this.angle=this.sheet?0:this.study.index<=1?-.204:-.783
    this.pan=this.lift=this.pitch=0
    this.zoom=(this.study.take.flight?4.38:2.86)/(this.hero.index===3?1.109:.942)
    this.invalidate()
  }
  magnify(factor:number){
    this.zoom=clamp(this.zoom*factor,.65,6.6)
    this.invalidate()
  }
  drag(dx:number,dy:number,pan:boolean){
    const size=this.height()
    if(pan||this.horizontal){
      this.pan=clamp(this.pan-size*dx,-1.685,1.685)
      this.lift=clamp(this.lift+dy*size,-2.36,2.1)
    }else{
      this.auto=false
      this.angle+=dx*4.77
      this.pitch=clamp(this.pitch+dy*1.88,this.set.outdoor?-.096:-.79,this.set.outdoor?.4:.85)
    }
    this.invalidate()
  }
  get floor(){return this.set.setting}
  changeFloor(n:number){this.set.set(n);this.invalidate()}
  private height(){
    const base=this.study.take.flight?4.37:this.study.index===0?2.846:this.study.index===1?2.91:3.124
    const width=this.study.static?[1.59,1.487,1.637,1.678][this.hero.index]:this.study.index===1?1.685:2.768
    const inset=this.sheet&&!this.clean?this.study.static?1.24:1.234:1
    return Math.max(base*inset,width*(this.sheet?3:1)/viewport.ratio)/this.zoom
  }
  draw(dt:number,force=false,printing=false){
    if(!this.ready||(!this.dirty&&!force&&!this.auto&&!this.study.playing&&(!this.set.outdoor||pref.reduced)))return
    const {hero,renderer,study}=this
    this.dirty=false
    if(!pref.reduced)this.clock+=dt
    if(this.auto)this.angle+=dt*.682
    study.advance(dt)
    study.pose(hero)
    const {clay,keyLight}=hero.mat.uniforms
    clay.value=this.materials
    hero.line.visible=this.materials===0
    const lighting=[[-.444,.713,.566],[.824,.28,.48],[-.218,.979,.14],[.134,.264,.956]][this.light]
    keyLight.value.fromArray(lighting)
    const w=renderer.domElement.width,h=renderer.domElement.height
    const height=this.height()
    const size=this.sheet?3:1
    const ortho=!this.set.outdoor
    const correction=this.sheet&&!this.clean&&!study.static?.043*height:0
    const y=this.lift-correction+(this.portrait?hero.root.position.y+hero.joints.head.y-.061:this.desired)
    const pitch=clamp(this.pitch,this.set.outdoor?-.096:-.79,this.set.outdoor?.4:.85)
    if(this.sheet)renderer.setScissorTest(true)
    for(let i=0;i<size;i++){
      const left=Math.round(w*i/size)
      const width=Math.round(w*(i+1)/size)-left
      const ratio=width/h
      if(this.sheet){
        renderer.setViewport(left,0,width,h)
        renderer.setScissor(left,0,width,h)
      }
      hero.root.rotation.y=this.angle+Math.PI*.5*i-(hero.peint?.5:0)
      hero.root.updateMatrixWorld()
      const cam=ortho?this.flat:this.lens
      const dist=ortho?8:height*.5/Math.tan(cam instanceof T.PerspectiveCamera?cam.fov*Math.PI/360:.2269)
      const pan=this.pan+(this.portrait?(Math.cos(hero.root.rotation.y)*hero.joints.head.x+Math.sin(hero.root.rotation.y)*hero.joints.head.z):0)
      // En extérieur, garder le point de vue au-dessus de la piste en
      // contre-plongée sans remonter le sujet du gros plan sur les pieds.
      const target=ortho?y:Math.max(.08,y)
      const tilt=ortho?pitch:Math.max(pitch,Math.asin(clamp((.14-target)/dist,-1,1)))
      cam.position.set(pan,target+Math.sin(tilt)*dist,Math.cos(tilt)*dist)
      cam.lookAt(pan,target,0)
      if(cam instanceof T.OrthographicCamera){
        cam.top=height*.5;cam.bottom=-cam.top;cam.right=cam.top*ratio;cam.left=-cam.right
      }else cam.aspect=ratio
      cam.updateProjectionMatrix();cam.updateMatrixWorld()
      this.set.update(hero,this.clock,cam,this.sheet?height*ratio:Infinity)
      this.shadow.solo(renderer,hero,cam,height,pan,target,printing)
      if(this.materials)this.volume.expose(renderer,cam,width,h,printing)
      else this.volume.clear()
      renderer.render(this.scene,cam)
    }
    if(this.sheet){renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)}
  }
  save(toast:(v:string)=>void){
    if(!this.ready){toast('Chargement du modèle…');return}
    const wasClean=this.clean
    this.clean=true
    const name=this.hero.d.name+(this.set.transparent?'-Alpha':'')
    this.set.printing(true)
    try{printFrame(this.renderer,name,printing=>this.draw(0,true,printing),toast)}
    finally{this.set.printing(false);this.clean=wasClean;this.invalidate()}
  }
  collectGPU(batch:GpuRelease){this.volume.collectGPU(batch);this.shadow.collectGPU(batch);batch.collect(this.scene)}
  dispose(){this.volume.dispose();this.shadow.dispose();this.set.dispose();this.hero.dispose()}
}
