import * as T from 'three'
import {vertex as dress} from './sewing'
import type {Performer} from './performer'
import {preferences} from './preferences'
import {trainX} from './stage-express'
import {rays as light,slope} from './stage-rays'

const floor=-.005
// Le sol réfléchit la lumière locale vers les plans sous les avant-bras.
// Les rythmes suivent les sources du décor, dans le même repère que les
// reflets peints. L'intensité de la lumière diffuse décroît pendant le saut.
function floorLight(out:T.Vector3,stage:number,x:number,h:number,t:number){
  const center=1/(1+x*x*.48)
  if(stage===0){
    const train=1/(1+Math.pow((trainX(t)-9.16-x)*.43,2))
    out.set(.084+.012*center+.013*train,.028+.014*center+.01*train,.065-.014*center)
  }else if(stage===1){
    const lantern=Math.sin(2.39*t+x-3.78)
    out.set(.092-.045*center+.005*lantern,.024+.024*center,.088+.019*center-.003*lantern)
  }else if(stage===2){
    const fan=Math.cos(10*(.336*t+.121*Math.sin(.33*t)+.043*Math.sin(.825*t)))
    out.set(.017,.069+.006*fan+.008*center,.089-.007*center)
  }else{
    const warm=1/(1+Math.pow((Math.abs(x)-3.22)*2.8,2))
    out.set(.052+.013*warm,.081+.003*warm,.11-.008*warm)
  }
  out.multiplyScalar(1/(1+.69*h))
}
// Personnages sculptés : les os sont déjà en coordonnées monde.
const sculptedVertex=`
attribute vec2 bone;
attribute float weight;
uniform mat4 bones[40];
uniform vec2 ray;
uniform vec2 origin;
varying float distanceToBase;
void main(){
  mat4 B=bones[int(bone.x+.5)]*weight+bones[int(bone.y+.5)]*(1.-weight);
  vec3 world=(B*vec4(position,1.)).xyz;
  vec2 ground=world.xz+max(0.,world.y)*ray;
  distanceToBase=dot(ground-origin,ray)/max(.001,dot(ray,ray));
  gl_Position=projectionMatrix*viewMatrix*vec4(ground.x,${floor},ground.y,1.);
}`
// Semelles du squelette sculpté (pied orienté vers +X, repère du bassin).
function sculptedProxy(actor:Performer):Proxy{
  const sole:Sole[]=[]
  for(const leg of [8,14]){
    const a=actor.bind[leg]
    for(const dx of [-.05,.04,.13])sole.push({point:new T.Vector3(a.x+dx,.012,a.z),width:.055})
  }
  return {g:sourceMesh(actor),sole}
}
const projectedVertex=`
#define main poseCharacter
${dress}
#undef main
uniform mat4 toWorld;
uniform vec2 ray;
uniform vec2 origin;
varying float distanceToBase;
void main(){
  poseCharacter();
  vec3 world=(toWorld*vec4(-V,1.)).xyz;
  vec2 ground=world.xz+max(0.,world.y)*ray;
  distanceToBase=dot(ground-origin,ray)/max(.001,dot(ray,ray));
  gl_Position=projectionMatrix*viewMatrix*vec4(ground.x,${floor},ground.y,1.);
}`
// Le plan est identique pour tous les triangles projetés. Écrire exactement la
// même profondeur par pixel et tester avec LESS évite d'empiler la transparence
// des vêtements, des deux jambes et de deux personnages qui se croisent.
const projectedFragment=`
uniform vec3 ink;
uniform vec3 plane;
uniform vec4 screen;
uniform float gain;
varying float distanceToBase;
void main(){
  vec2 ndc=gl_FragCoord.xy*screen.xy+screen.zw;
  gl_FragDepth=dot(plane,vec3(ndc,1.));
  float k=1.-.49*smoothstep(.35,3.55,distanceToBase);
  gl_FragColor=vec4(ink,gain*k);
}`
const groundVertex=`
varying vec2 world;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  world=p.xz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const groundFragment=`
uniform vec3 ink;
uniform vec4 sole[12],body[2],low[12];
varying vec2 world;
float contact(vec4 a,vec4 b){
  if(max(a.w,b.w)<.003)return 0.;
  vec2 axis=b.xy-a.xy;
  float t=clamp(dot(axis,world-a.xy)/max(.00001,dot(axis,axis)),0.,1.);
  vec4 f=mix(a,b,t);
  vec2 v=(world-f.xy)/f.z;
  float d=dot(v,v);
  // Deux bords peints autour d'un cœur dense, puis une pénombre très douce.
  return f.w*(.29*(1.-smoothstep(.42,.91,d))+.28*(1.-smoothstep(.68,1.67,d))
       +.25*(1.-smoothstep(.79,4.81,d)));
}
float shade(vec4 f){
  vec2 v=(world-f.xy)/f.z;
  float a=clamp(1.-dot(v,v),0.,1.);
  return f.w*a*a;
}
float actor(int id){
  vec4 b=body[id];
  vec2 delta=world-b.xy;
  if(abs(delta.x)>2.17||abs(delta.y)>1.39)return 0.;
  vec2 v=delta*vec2(1.,1.61)/b.z;
  float d=dot(v,v);
  float wide=.66*pow(clamp(1.-d,0.,1.),2.)+.34*(1.-smoothstep(.085,.452,d));
  int k=id*6;
  float f=max(contact(sole[k],sole[k+1]),contact(sole[k+1],sole[k+2]));
  f=max(f,max(contact(sole[k+3],sole[k+4]),contact(sole[k+4],sole[k+5])));
  float h=max(shade(low[k]),shade(low[k+1]));
  if(min(low[k].w,low[k+1].w)>.018)h=max(h,contact(low[k],low[k+1]));
  h=max(h,max(shade(low[k+2]),shade(low[k+3])));
  h=max(h,max(shade(low[k+4]),shade(low[k+5])));
  return min(.72,max(f,h)+wide*b.w);
}
void main(){
  float a=max(actor(0),actor(1));
  gl_FragColor=vec4(ink*(1.-.49*smoothstep(.18,.62,a)),a);
}`

type Sole={point:T.Vector3,width:number}
type Proxy={g:T.BufferGeometry,sole:Sole[]}
function sourceMesh(performer:Performer){
  for(const child of performer.root.children)if(child instanceof T.Mesh&&child.material===performer.mat){
    return child.geometry as T.BufferGeometry
  }
  throw Error('Maillage du combattant introuvable')
}

/** Une seule réduction par modèle et par match. Chaque sommet conservé vient
 * du maillage original, avec son propre mélange d'os et sa section de tissu.
 * Le shader de l'acteur déforme donc aussi le manteau et les doigts projetés. */
function reduce(source:T.BufferGeometry):Proxy{
  const xyz=source.getAttribute('position'),rig=source.getAttribute('rig'),section=source.getAttribute('section')
  const count=xyz.count,ids=new Uint16Array(count)
  const cells=new Map<number,number>()
  const vertices:number[]=[],distance:number[]=[],feet:number[][]=[[],[]]
  const grid=17.6
  for(let i=0;i<count;i++){
    const bone=rig.getZ(i)<128?rig.getX(i):rig.getY(i)
    if(bone===8||bone===14)feet[bone===8?0:1].push(i)
    const x=xyz.getX(i)*grid,y=xyz.getY(i)*grid,z=xyz.getZ(i)*grid
    const a=Math.round(x),b=Math.round(y),c=Math.round(z)
    const key=(((section.getX(i)*16+bone)*128+a)*128+b)*128+c
    const d=(x-a)**2+(y-b)**2+(z-c)**2
    let j=cells.get(key)
    if(j==null){
      j=vertices.length
      cells.set(key,j)
      vertices.push(i);distance.push(d)
    }else if(d<distance[j]){
      vertices[j]=i;distance[j]=d
    }
    ids[i]=j
  }
  const index=source.index!.array,tris:number[]=[]
  for(let i=0;i<index.length;i+=3){
    const a=ids[index[i]],b=ids[index[i+1]],c=ids[index[i+2]]
    if(a!==b&&b!==c&&c!==a)tris.push(a,b,c)
  }
  const g=new T.BufferGeometry()
  // Aucun attribut WebGL partagé avec la géométrie des personnages. La
  // libération des ombres n'invalide ni le vestiaire, ni les portraits.
  for(const name of Object.keys(source.attributes)){
    const attr=source.getAttribute(name),n=attr.itemSize
    const values=new Float32Array(vertices.length*n)
    for(let i=0;i<vertices.length;i++)for(let j=0;j<n;j++){
      values[i*n+j]=attr.getComponent(vertices[i],j)
    }
    g.setAttribute(name,new T.BufferAttribute(values,n))
  }
  g.setIndex(tris)
  const sole:Sole[]=[]
  for(const foot of feet){
    let bottom=Infinity,back=Infinity,front=-Infinity
    for(const i of foot)bottom=Math.min(bottom,xyz.getY(i))
    for(const i of foot)if(xyz.getY(i)<bottom+.044){
      back=Math.min(back,xyz.getZ(i))
      front=Math.max(front,xyz.getZ(i))
    }
    for(const fraction of [.215,.51,.789]){
      const z=back+(front-back)*fraction
      let min=Infinity,max=-Infinity,y=Infinity
      for(const i of foot){
        if(xyz.getY(i)>bottom+.044||Math.abs(xyz.getZ(i)-z)>.081)continue
        min=Math.min(min,xyz.getX(i));max=Math.max(max,xyz.getX(i));y=Math.min(y,xyz.getY(i))
      }
      sole.push({point:new T.Vector3((max+min)*.5,y,z),width:Math.max(.071,.5*(max-min))})
    }
  }
  return {g,sole}
}

type Shadow={actor:Performer,mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>,proxy:Proxy}
export class Contact {
  private style:typeof light[number]
  private ink:T.Color
  private plane=new T.Vector3()
  private screen=new T.Vector4()
  private shadows:Shadow[]=[]
  private models=new Map<T.BufferGeometry,Proxy>()
  private sole=Array.from({length:12},()=>new T.Vector4())
  private body=[new T.Vector4(),new T.Vector4()]
  private low=Array.from({length:12},()=>new T.Vector4())
  private ground:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private feetMatrix=new T.Matrix4()
  private inverse=new T.Matrix4()
  private transform=new T.Matrix4()
  private equation=new T.Vector4()
  private v=new T.Vector3()
  private clock=0
  constructor(private scene:T.Scene,private stageIndex:number){
    this.style=light[stageIndex]??light[0]
    this.ink=new T.Color(this.style.color).convertLinearToSRGB()
    const ground=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      vertexShader:groundVertex,fragmentShader:groundFragment,
      transparent:true,depthWrite:false,uniforms:{
        ink:{value:this.ink},sole:{value:this.sole},body:{value:this.body},low:{value:this.low}
      }
    }))
    this.ground=ground
    ground.name='Appuis'
    ground.rotation.x=-Math.PI*.5
    ground.frustumCulled=false
    ground.renderOrder=10
    ground.visible=false
    scene.add(ground)
  }
  /** En sélection, les mêmes acteurs préparent le duel sur un autre sol.
   * Les silhouettes et les empreintes des semelles dépendent du modèle.
   * Leur projection et leur lumière dépendent du lieu. */
  relocate(scene:T.Scene,index:number){
    this.scene=scene
    this.stageIndex=index
    this.style=light[index]??light[0]
    this.ink.set(this.style.color).convertLinearToSRGB()
    scene.add(this.ground)
    for(const shadow of this.shadows)if(shadow)scene.add(shadow.mesh)
  }
  private attach(actor:Performer):Shadow{
    const source=sourceMesh(actor)
    const sculpted='sculpted' in actor
    let proxy=sculpted?sculptedProxy(actor):this.models.get(source)
    if(!proxy){proxy=reduce(source);this.models.set(source,proxy)}
    const mat=new T.ShaderMaterial({
      vertexShader:sculpted?sculptedVertex:projectedVertex,fragmentShader:projectedFragment,
      uniforms:{
        ...actor.mat.uniforms,
        plane:{value:this.plane},screen:{value:this.screen},toWorld:{value:this.inverse},
        ray:{value:new T.Vector2()},origin:{value:new T.Vector2()},
        ink:{value:this.ink},gain:{value:0}
      },
      side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:true,depthFunc:T.LessDepth
    })
    const mesh=new T.Mesh(proxy.g,mat)
    mesh.matrixAutoUpdate=false
    mesh.frustumCulled=false
    mesh.name='Ombre portée'
    mesh.renderOrder=9
    mesh.onBeforeRender=(renderer)=>{
      const s=renderer.getCurrentViewport(this.screen)
      this.screen.set(2/s.z,2/s.w,-1-2*s.x/s.z,-1-2*s.y/s.w)
    }
    this.scene.add(mesh)
    return {actor,mesh,proxy}
  }
  private pose(c:Shadow,id:number,time:number,view:T.Matrix4,portrait:boolean){
    const {actor,proxy,mesh}=c
    actor.root.updateWorldMatrix(true,false)
    const world=actor.root.matrixWorld,scale=world.getMaxScaleOnAxis()
    const x=world.elements[12],y=Math.max(0,world.elements[13]),z=world.elements[14]
    mesh.matrix.copy(world)
    mesh.matrixWorldNeedsUpdate=true
    const u=mesh.material.uniforms,style=this.style
    u.ray.value.set(slope(style,x),style.depth)
    u.origin.value.set(x,z)
    // La lumière et l'ombre ont une direction commune, y compris au cours
    // d'une orbite. transformDirection applique la rotation et normalise.
    const {sun,bounce}=actor.mat.uniforms
    if(portrait){
      sun.value.setScalar(0)
      bounce.value.setScalar(0)
    }else{
      sun.value.set(-u.ray.value.x,1,-u.ray.value.y).transformDirection(view)
      floorLight(bounce.value,this.stageIndex,x,y,time)
    }
    const variation=style===light[2]?.974+.026*Math.cos(time*2.35):1
    u.gain.value=style.opacity*variation/(1+.43*y)
    const k=6*id,v=this.v
    for(let leg=0;leg<2;leg++){
      this.feetMatrix.multiplyMatrices(world,actor.bones[8+leg*6])
      for(let j=0;j<3;j++){
        const s=leg*3+j,ref=proxy.sole[s]
        v.copy(ref.point).applyMatrix4(this.feetMatrix)
        const h=Math.max(0,v.y-.007)
        this.sole[k+s].set(v.x,v.z,ref.width*scale+.029+.33*h,.76/(1+(h/.092)**2))
      }
    }
    v.copy(actor.bind[0]).applyMatrix4(actor.bones[0]).applyMatrix4(world)
    this.body[id].set(.36*x+.64*v.x,.4*z+.6*v.z,.89*scale+.105*y,.239/(1+.18*y))
    this.near(k,.57,.45,.32,scale)
    v.copy(actor.joints.head).applyMatrix4(world)
    this.near(k+1,.48,.48,.37,scale)
    for(let j=0;j<2;j++){
      v.copy(actor.joints.hands[j]).applyMatrix4(world)
      this.near(k+j+2,.28,.23,.47,scale)
      v.copy(actor.bind[7+6*j]).applyMatrix4(actor.bones[7+6*j]).applyMatrix4(world)
      this.near(k+j+4,.3,.28,.38,scale)
    }
  }
  private near(i:number,width:number,range:number,power:number,scale:number){
    const {x,y,z}=this.v
    this.low[i].set(x,z,width*scale,power*Math.max(0,1-Math.max(0,y-.123*scale)/range))
  }
  update(team:Performer[],time:number,camera:T.PerspectiveCamera,portrait=false){
    if(!preferences.reduced)this.clock=time
    camera.updateMatrixWorld()
    this.inverse.copy(camera.matrixWorld)
    this.transform.multiplyMatrices(this.inverse,camera.projectionMatrixInverse).transpose()
    const eq=this.equation.set(0,1,0,-floor).applyMatrix4(this.transform)
    const project=Math.abs(eq.z)>1e-6,f=project?-.5/eq.z:0
    this.plane.set(eq.x*f,eq.y*f,.5+eq.w*f)
    let start=Infinity,end=-Infinity,near=-Infinity,far=Infinity
    for(let i=0;i<2;i++){
      const actor=team[i]
      if(!actor||!actor.root.visible){
        const c=this.shadows[i]
        if(c)c.mesh.visible=false
        this.body[i].set(1e4,0,1,0)
        continue
      }
      let c=this.shadows[i]
      if(c?.actor!==actor){
        if(c)this.detach(c)
        this.shadows[i]=c=this.attach(actor)
      }
      c.mesh.visible=project
      this.pose(c,i,this.clock,camera.matrixWorldInverse,portrait)
      start=Math.min(start,this.body[i].x-2.17)
      end=Math.max(end,this.body[i].x+2.17)
      far=Math.min(far,this.body[i].y-1.39)
      near=Math.max(near,this.body[i].y+1.39)
    }
    this.ground.visible=end>start
    if(this.ground.visible){
      this.ground.position.set(.5*(start+end),-.0014,.5*(near+far))
      this.ground.scale.set(end-start,near-far,1)
    }
  }
  private detach(c:Shadow){
    c.mesh.removeFromParent()
    c.mesh.material.dispose()
  }
  silhouette(i:number){return this.shadows[i]?.proxy.g}
  dispose(){
    for(const c of this.shadows)if(c)this.detach(c)
    this.shadows.length=0
    for(const {g} of this.models.values())g.dispose()
    this.models.clear()
    this.ground.removeFromParent()
    this.ground.geometry.dispose()
    this.ground.material.dispose()
  }
}
