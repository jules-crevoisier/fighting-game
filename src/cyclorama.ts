import * as T from 'three'
import {clamp} from './mesh'
import type {Performer} from './performer'
import {Stage} from './stage'
import {stages} from './data'
export const sets=['Ivoire','Graphite','Papier bleu',...stages.map(s=>s.name),'Transparent']
const gradients=[
  [0xe8e6e3,0xf5f3f1,0xcac9c8,0x211c28],
  [0x303136,0x53555c,0x141418,0x020208],
  [0x396bba,0x78cdff,0x143571,0x05082d]
]
const rgb=(hex:number)=>new T.Color(hex).convertLinearToSRGB()
function background(){
  const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{cutout:{value:false},tonic:{value:new T.Color()},low:{value:new T.Color()},high:{value:new T.Color()}},
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 screen;
      void main(){
        gl_Position=vec4(position.xy,.99999,1.);
        screen=position.xy;
      }`,
    fragmentShader:`
      uniform vec3 tonic,low,high;
      uniform bool cutout;
      varying vec2 screen;
      void main(){
        if(cutout){
          vec2 q=floor(gl_FragCoord.xy/18.);
          float t=mod(q.x+q.y,2.);
          gl_FragColor=vec4(vec3(.29,.29,.315)+.048*t,1.);
          return;
        }
        float key=1.-smoothstep(.0,1.3,length(screen-vec2(-.02,.16)));
        float base=smoothstep(.22,1.,-screen.y);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        vec3 surface=mix(tonic,high,.895*key);
        surface=mix(surface,low,.57*base+.095*dot(screen,screen));
        gl_FragColor=vec4(surface+.017*grain,1.);
      }`
  }))
  bg.frustumCulled=false;bg.renderOrder=-60
  return bg
}
function shade(){
  const result=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{ink:{value:new T.Color()},density:{value:0}},
    vertexShader:`
      varying vec2 uv0;
      void main(){
        uv0=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform vec3 ink;
      uniform float density;
      void main(){
        float d=min(dot(uv0,uv0),1.);
        float softness=1.-smoothstep(.0,1.,d);
        gl_FragColor=vec4(ink,density*softness*softness);
      }`
  }))
  result.renderOrder=-2
  return result
}
export class Cyclorama {
  setting=-1
  private bg=background()
  private shades=[shade(),shade(),shade()]
  private stage?:Stage
  private p=new T.Vector3()
  constructor(private readonly scene:T.Scene){
    scene.add(this.bg,...this.shades)
    this.set(0)
  }
  get transparent(){return this.setting===sets.length-1}
  printing(on:boolean){
    if(this.transparent)this.bg.visible=!on
  }
  set(n:number){
    this.setting=(n+sets.length)%sets.length
    const arena=this.setting-3
    this.stage?.dispose()
    this.stage=arena>=0&&arena<stages.length?new Stage(this.scene,arena):undefined
    this.bg.visible=!this.stage
    const [tonic,high,low,ink]=gradients[this.setting]??gradients[1]
    const u=this.bg.material.uniforms
    u.cutout.value=this.transparent
    for(const s of this.shades)s.visible=!this.transparent
    u.tonic.value=rgb(tonic);u.high.value=rgb(high);u.low.value=rgb(low)
    for(const s of this.shades)s.material.uniforms.ink.value=rgb(ink)
  }
  get outdoor(){return !!this.stage}
  update(hero:Performer,t:number,camera:T.PerspectiveCamera|T.OrthographicCamera,width=Infinity){
    if(this.stage&&camera instanceof T.PerspectiveCamera)this.stage.update(t,camera)
    Stage.illuminate(hero,this.stage)
    const u=hero.mat.uniforms
    const arena=this.setting-3
    u.amb.value=this.stage?[.43,.57,.53,.44][arena]:0
    if(this.stage)u.tint.value.set(['#ff9866','#97b4ff','#74ffdf','#afdbfe'][arena])
    for(let i=0;i<3;i++){
      const s=this.shades[i],main=i===0
      if(main)this.p.copy(hero.root.position)
      else this.p.copy(hero.joints.feet[i-1]).applyMatrix4(hero.root.matrixWorld)
      const alt=clamp((this.p.y-(main?0:.14))*(main?.697:3.72))
      const weight=1-alt*.91
      const size=main?Math.min(2.36,width*.915):.661
      s.scale.set(size,main?.172:.073,1)
      s.quaternion.copy(camera.quaternion)
      s.position.set(this.p.x+(main?Math.min(.141,width*.034):0),main?-.018:.012,this.p.z-(main?.12:.009))
      s.material.uniforms.density.value=weight*(main?.26:.61)
    }
  }
  dispose(){
    this.stage?.dispose()
    for(const mesh of [this.bg,...this.shades]){
      mesh.removeFromParent()
      mesh.geometry.dispose();mesh.material.dispose()
    }
  }
}
