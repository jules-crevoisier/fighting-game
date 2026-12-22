// Le rendu du personnage : deux encres par matière, ombre portée franche, reflet
// net, lumière froide sur le bord, contour encré d'épaisseur variable.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import palette from './palette.json'

type Encre={jour:string,ombre:string,reflet?:string,brillant?:number,trait?:string,plat?:boolean}
const P=palette as Record<string,Encre>
const L=new GLTFLoader()
export const reglages={contour:{value:.0034},bord:{value:new T.Color('#9fd4ff')},force:{value:.85},cote:{value:new T.Vector2(1,.35)}}

const vertex=`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 color;
varying vec3 N,vP;varying vec4 C;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  N=normalize(transformedNormal);vP=-mvPosition.xyz;C=color;
}`
const fragment=`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 jour,ombre,reflet,bord;uniform float brillant,plat,force;uniform vec2 cote;
varying vec3 N,vP;varying vec4 C;
#include <shadowmask_pars_fragment>
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),v=normalize(vP),l=directionalLights[0].direction;
  float nl=dot(n,l)+(C.r-.5)*1.6,a=fwidth(nl)*.75+.004;
  float s=smoothstep(-a,a,nl-.12)*step(.5,getShadowMask());
  vec3 c=mix(ombre,jour,s);
  float h=dot(n,normalize(l+v)),ah=fwidth(h)+.002,t=1.-.075*C.b*brillant;
  c=mix(c,reflet,smoothstep(t-ah,t+ah,h)*s*step(.05,brillant)*.85);
  float f=1.-max(dot(n,v),0.),k=dot(normalize(n.xy+1e-4),normalize(cote)),af=fwidth(f)+.01;
  c=mix(c,mix(jour,bord,.75),smoothstep(.66-af,.66+af,f)*smoothstep(.15,.3,k)*force);
  if(plat>.5)c=jour;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
// BackSide inverse la normale transformée : on la retranche pour gonfler la coque.
const vTrait=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 color;attribute vec3 _lisse;uniform float contour;
void main(){
  vec3 objectNormal=_lisse;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  float e=clamp(-mvPosition.z*.27,.45,1.6);
  mvPosition.xyz-=normalize(transformedNormal)*contour*e*color.g;mvPosition.z-=.0015;
  gl_Position=color.g<.02?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
}`
const fTrait=`uniform vec3 trait;void main(){gl_FragColor=vec4(trait,1.);
#include <colorspace_fragment>
}`
const mats=new Map<string,[T.ShaderMaterial,T.ShaderMaterial]>()
function matieres(nom:string){
  let m=mats.get(nom);if(m)return m
  const e=P[nom]??{jour:'#ff00ff',ombre:'#880088'},c=(h:string)=>({value:new T.Color(h)})
  const a=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,lights:true,side:T.DoubleSide,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),jour:c(e.jour),ombre:c(e.ombre),reflet:c(e.reflet??e.jour),brillant:{value:e.brillant??0},plat:{value:e.plat?1:0},bord:reglages.bord,force:reglages.force,cote:reglages.cote}})
  const b=new T.ShaderMaterial({vertexShader:vTrait,fragmentShader:fTrait,side:T.BackSide,uniforms:{trait:c(e.trait??'#17101c'),contour:reglages.contour}})
  mats.set(nom,m=[a,b]);return m
}
const clips=new Map<string,Promise<T.AnimationClip>>()
export class Perso {
  root=new T.Group();os=new Map<string,T.Bone>();mailles:T.SkinnedMesh[]=[];triangles=0
  private mix!:T.AnimationMixer;private poseA!:T.AnimationClip
  static async charger(url:string){
    const p=new Perso(),g=await L.loadAsync(url);p.poseA=g.animations[0];const liste:T.SkinnedMesh[]=[]
    g.scene.traverse(o=>{if((o as T.Bone).isBone)p.os.set(o.name.replace('mixamorig',''),o as T.Bone);if((o as T.SkinnedMesh).isSkinnedMesh)liste.push(o as T.SkinnedMesh)})
    for(const m of liste){
      const [a,b]=matieres((m.material as T.Material).name);m.material=a;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;p.mailles.push(m);p.triangles+=m.geometry.index!.count/3
      const t=new T.SkinnedMesh(m.geometry,b);t.bind(m.skeleton,m.bindMatrix);t.frustumCulled=false;m.parent!.add(t)
    }
    p.root.add(g.scene);p.mix=new T.AnimationMixer(g.scene);return p
  }
  /** geste='A' : la pose de modelage. Sinon un clip de clips/, à l'image donnée (60 par seconde). */
  async poser(geste:string,image=0){
    let c=this.poseA;if(geste!=='A'){let k=clips.get(geste);if(!k)clips.set(geste,k=L.loadAsync('/clips/'+geste+'.glb').then(g=>g.animations[0]));c=await k}
    this.mix.stopAllAction();const a=this.mix.clipAction(c);a.play();a.clampWhenFinished=true;a.setLoop(T.LoopOnce,1);this.mix.setTime(Math.min(c.duration-.001,image/60))
    this.root.position.set(0,0,0);this.root.updateMatrixWorld(true);let bas=9;const v=new T.Vector3()
    for(const m of this.mailles){m.skeleton.update();const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i+=3){m.getVertexPosition(i,v);bas=Math.min(bas,v.applyMatrix4(m.matrixWorld).y)}}
    this.root.position.y=-bas;this.root.updateMatrixWorld(true)
  }
  lieu(n:string){return this.os.get(n)!.getWorldPosition(new T.Vector3())}
}
export function lumieres(s:T.Scene){
  const d=new T.DirectionalLight('#fff',1);d.position.set(-2.2,4.2,4.2);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.radius=0
  Object.assign(d.shadow.camera,{left:-1.6,right:1.6,top:2,bottom:-1.6,near:.1,far:14});d.shadow.bias=-.0006;d.shadow.normalBias=.012;d.target.position.set(0,.9,0);s.add(d,d.target);return d
}
