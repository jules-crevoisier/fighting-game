import * as T from 'three'
import type {Performer} from './performer'
import type {GpuRelease} from './gpu-release'
import {preferences} from './preferences'
import {vertex} from './sewing'

// Le relief fin du Studio est calculé dans le repère de la caméra en cours.
// Il ne participe jamais au duel. Ni les ombres sur le sol ni le cyclorama
// ne sont inscrits dans la profondeur du vêtement.
export class Volume {
  private depth?:T.WebGLRenderTarget
  private scene=new T.Scene()
  private mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private visible:T.Mesh
  private sample={value:null as T.DepthTexture|null}
  private view={value:new T.Vector4()}
  private mode={value:0}
  constructor(hero:Performer){
    const base=hero.root.children.find(x=>x instanceof T.Mesh&&x.material===hero.mat) as T.Mesh
    this.visible=base
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
      colorWrite:false,uniforms:{...hero.mat.uniforms},side:T.DoubleSide})
    this.mesh=new T.Mesh(base.geometry,mat)
    this.mesh.frustumCulled=this.mesh.matrixAutoUpdate=false
    this.mesh.onBeforeRender=base.onBeforeRender
    this.scene.add(this.mesh)
    hero.mat.defines.SCULPT=1
    Object.assign(hero.mat.uniforms,{profile:this.sample,viewScale:this.view,viewKind:this.mode})
  }
  clear(){
    this.mode.value=0
    this.sample.value=null
  }
  expose(renderer:T.WebGLRenderer,camera:T.Camera,width:number,height:number,printing:boolean){
    this.clear()
    if(!printing&&!preferences.quality)return
    const scale=Math.min(1,Math.sqrt((printing?2496000:780000)/(width*height)))
    const w=8*Math.ceil(width*scale/8),h=8*Math.ceil(height*scale/8)
    if(!this.depth||w!==this.depth.width||h!==this.depth.height){
      this.depth?.dispose()
      const map=new T.DepthTexture(w,h,T.UnsignedIntType)
      map.minFilter=map.magFilter=T.NearestFilter
      this.depth=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,generateMipmaps:false,
        depthBuffer:true,stencilBuffer:false,depthTexture:map})
    }
    const saved=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const auto=renderer.autoClear
    try{
      this.visible.updateWorldMatrix(true,false)
      this.mesh.geometry=this.visible.geometry
      this.mesh.matrix.copy(this.visible.matrixWorld)
      this.mesh.matrixWorldNeedsUpdate=true
      renderer.setRenderTarget(this.depth)
      renderer.autoClear=false
      renderer.clear(false,true,false)
      renderer.render(this.scene,camera)
    }finally{
      renderer.setRenderTarget(saved,side,level)
      renderer.autoClear=auto
    }
    const p=camera.projectionMatrix.elements
    this.view.value.set(p[0]*.5,p[5]*.5,p[10],p[14])
    this.mode.value=(camera instanceof T.PerspectiveCamera?-1:1)*(printing?2:1)
    this.sample.value=this.depth.depthTexture
  }
  private release(){
    this.clear()
    this.depth?.dispose()
    this.depth=undefined
  }
  collectGPU(batch:GpuRelease){this.release();batch.collect(this.scene)}
  dispose(){this.release();this.mesh.material.dispose()}
}
