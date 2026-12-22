import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import type {Performer} from './performer'
import type {Contact} from './contact'
import {gameGeometry,model} from './wardrobe'
import {vertex} from './sewing'
import {preferences as pref} from './preferences'

// Une projection par silhouette, dans son repère propre. La passe de
// profondeur partage la couture, les doigts, l'expression et les plis de
// la veste. Le trait noir ne participe jamais au volume qui cache le jour.
class Caster {
  readonly scene=new T.Scene()
  readonly camera=new T.OrthographicCamera(-1,1,1,-1,.1,6.9)
  readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly viewToBody=new T.Matrix4()
  private readonly direction=new T.Vector3()
  private readonly focus=new T.Vector3()
  private readonly previous=new Float64Array(256)
  valid=false
  private source(hero:Performer){
    return hero.root.children.find(child=>child instanceof T.Mesh&&child.material===hero.mat) as T.Mesh
  }
  constructor(public hero:Performer){
    const source=this.source(hero)
    const material=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
      colorWrite:false,uniforms:{...hero.mat.uniforms},side:T.DoubleSide
    })
    this.mesh=new T.Mesh(source.geometry,material)
    this.mesh.onBeforeRender=source.onBeforeRender
    this.mesh.frustumCulled=false
    this.scene.add(this.mesh)
  }
  // Le programme reste résident pendant les changements de combattant.
  // Le dictionnaire appartient à cette passe, ses valeurs restent celles
  // des uniformes du modèle en cours, y compris au retour d'une mise en veille.
  bind(hero:Performer){
    if(hero===this.hero)return
    this.clear()
    this.hero=hero
    const source=this.source(hero)
    this.mesh.onBeforeRender=source.onBeforeRender
    this.mesh.geometry=source.geometry
    Object.assign(this.mesh.material.uniforms,hero.mat.uniforms)
  }
  // Une image du théâtre peut être repeinte sans avancer la simulation.
  // Une translation de la caméra ou une nouvelle teinte ne changent pas
  // l'occlusion. Les doigts et la tension des manches la changent.
  private changed(){
    const a=this.previous,u=this.hero.mat.uniforms
    let dirty=!this.valid,k=0
    const set=(x:number)=>{if(a[k]!==x){a[k]=x;dirty=true}k++}
    for(const bone of this.hero.bones){
      const e=bone.elements
      for(let j=0;j<16;j++)if((j&3)!==3)set(e[j])
    }
    const quad=(p:T.Vector4)=>{set(p.x);set(p.y);set(p.z);set(p.w)}
    quad(u.fingersA.value);quad(u.fingersB.value)
    quad(u.expression.value);quad(u.opening.value)
    set(u.thumbs.value.x);set(u.thumbs.value.y)
    set(u.grip.value);set(u.foldMetric.value.z)
    set(u.motion.value.x);set(u.motion.value.y)
    set(this.mesh.geometry.id);set(this.camera.top)
    for(const x of this.camera.matrixWorld.elements)set(x)
    return dirty
  }
  project(camera:T.Camera,geometry:T.BufferGeometry,extent:number,focus?:T.Vector3,light?:T.Vector3){
    const {hero,mesh,camera:c,viewToBody,direction}=this
    const u=hero.mat.uniforms
    mesh.geometry=geometry
    hero.root.updateWorldMatrix(true,false)
    viewToBody.copy(hero.root.matrixWorld).invert().multiply(camera.matrixWorld)
    direction.copy(light??u.keyLight.value).transformDirection(viewToBody)
    if(focus)this.focus.copy(focus)
    else this.focus.set(0,1.22,0)
    if(c.top!==extent){
      c.left=c.bottom=-extent;c.right=c.top=extent
      c.updateProjectionMatrix()
    }
    c.position.copy(this.focus).addScaledVector(direction,3.5)
    c.up.set(0,1,0).transformDirection(viewToBody)
    c.lookAt(this.focus)
    c.updateMatrixWorld()
    u.shadeMatrix.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).multiply(viewToBody)
    return this.changed()
  }
  clear(){
    this.valid=false
    const u=this.hero.mat.uniforms
    u.shadeOpts.value.x=0
    u.shadeAtlas.value=null
  }
  dispose(){
    this.clear()
    this.mesh.material.dispose()
  }
}

/** L'atlas du duel contient deux cases isolées avec une garde à chaque
 * bord. Une seule texture de profondeur filtrée et un canal R8 inutilisé
 * suffisent au rendu. Les géométries restent à l'atelier et à Contact. */
export class SelfShadow {
  private atlas?:T.WebGLRenderTarget
  private readonly cast:Caster[]=[]
  private readonly focus=new T.Vector3()
  private resize(n:number,count:number){
    if(this.atlas?.height===n&&this.atlas.width===n*count)return false
    this.free()
    const depth=new T.DepthTexture(n*count,n,T.UnsignedShortType)
    depth.compareFunction=T.LessEqualCompare
    depth.minFilter=depth.magFilter=T.LinearFilter
    this.atlas=new T.WebGLRenderTarget(n*count,n,{
      format:T.RedFormat,depthBuffer:true,stencilBuffer:false,
      depthTexture:depth,generateMipmaps:false
    })
    return true
  }
  private actor(hero:Performer,i:number,bias:number,eco=false){
    const c=this.cast[i]??=new Caster(hero)
    c.bind(hero)
    const u=hero.mat.uniforms,atlas=this.atlas!
    u.shadeTile.value.set(i,atlas.height/atlas.width)
    // En Éco, un seul échantillon avec les quatre comparaisons du GPU.
    u.shadeOpts.value.set(1,(eco?-1:1)/atlas.height,bias,eco?.29:.56)
    u.shadeAtlas.value=atlas.depthTexture
    return c
  }
  private size(){return pref.quality===0?192:pref.quality===1?256:320}
  // La compilation vers le tampon linéaire de profondeur n'utilise pas
  // le même espace de sortie que l'écran. Préparer son vrai programme
  // sans dessiner ni mettre en mémoire les textures d'un personnage.
  prepare(renderer:T.WebGLRenderer,hero:Performer){
    if(renderer.getRenderTarget())return
    this.resize(this.size(),2)
    const c=this.cast[0]??=new Caster(hero)
    c.bind(hero)
    try{
      renderer.setRenderTarget(this.atlas!)
      renderer.compile(c.scene,c.camera)
    }finally{
      renderer.setRenderTarget(null)
    }
  }
  private render(renderer:T.WebGLRenderer){
    const saved=renderer.getRenderTarget(),auto=renderer.autoClear
    const side=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    const atlas=this.atlas!,n=atlas.height
    let clear=true
    try{
      renderer.autoClear=false
      for(let i=0;i<this.cast.length;i++){
        const c=this.cast[i]
        if(!c.hero.root.visible){c.valid=false;continue}
        // La fenêtre appartient à la cible. Les trois cadrages du studio
        // gardent ainsi chacun leur viewport et leur découpe de départ.
        atlas.viewport.set(i*n,0,n,n)
        renderer.setRenderTarget(atlas)
        if(clear){renderer.clear(false,true,false);clear=false}
        renderer.render(c.scene,c.camera)
        c.valid=true
      }
    }finally{
      renderer.setRenderTarget(saved,side,mip)
      renderer.autoClear=auto
    }
  }
  solo(renderer:T.WebGLRenderer,hero:Performer,camera:T.Camera,height:number,x:number,y:number,printing=false){
    if(hero.mat.uniforms.printIn.value>1){
      hero.mat.uniforms.shadeOpts.value.x=0
      return
    }
    const eco=!printing&&pref.quality===0
    const n=printing?768:eco?384:512
    const resize=this.resize(n,1)
    const c=this.actor(hero,0,printing?.0065:eco?.014:.011)
    camera.updateMatrixWorld()
    // En gros plan, concentrer la profondeur sur le sujet. En pied,
    // conserver une fenêtre stable au cours du mouvement et des sauts.
    const extent=Math.min(1.77,.67*height+.53)
    let target:T.Vector3|undefined
    if(extent<1.77){
      target=hero.root.worldToLocal(this.focus.set(x,y,0))
      target.lerp(origin,Math.max(0,(extent-1.29)/.48))
    }
    const dirty=c.project(camera,gameGeometry(model(hero.index),!printing),extent,target)
    if(resize||dirty)this.render(renderer)
  }
  duel(renderer:T.WebGLRenderer,team:Performer[],camera:T.Camera|T.Camera[],contact?:Contact,mode:'game'|'inspect'|'print'='game',lamps?:T.Vector3[]){
    const eco=pref.quality===0,printing=mode==='print',close=!contact
    const n=printing?768:mode==='inspect'?512:this.size()
    let dirty=this.resize(n,team.length)
    for(let i=0;i<team.length;i++){
      const hero=team[i]
      // La photo garde la géométrie affichée et la pose exacte de la
      // lecture, y compris si le joueur a choisi la silhouette Éco.
      const proxy=close||mode!=='game'?undefined:contact.silhouette(i)
      const geo=proxy??gameGeometry(model(hero.index),!printing||eco)
      const bias=printing?.0065:proxy?(eco?.025:.021):.012
      const c=this.actor(hero,i,bias,eco&&mode==='game'&&!close)
      if(!hero.root.visible||hero.peint){c.valid=false;continue}
      const cam=Array.isArray(camera)?camera[i]:camera
      if(c.project(cam,geo,close?1.185:1.77,close?hero.joints.head:undefined,lamps?.[i]))dirty=true
    }
    if(dirty)this.render(renderer)
  }
  private free(){
    for(const c of this.cast)c.clear()
    this.atlas?.dispose()
    this.atlas=undefined
  }
  collectGPU(batch:GpuRelease){
    this.free()
    for(const c of this.cast)batch.collect(c.scene)
  }
  dispose(){
    this.free()
    for(const c of this.cast)c.dispose()
    this.cast.length=0
  }
}
const origin=new T.Vector3(0,1.22,0)
