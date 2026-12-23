import {kataFor} from './kata-pose'
import {peint} from './persos'
import * as T from 'three'
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import kibaGlb from '../assets/kiba.glb'
import smogGlb from '../assets/smog.glb'
import echoGlb from '../assets/echo.glb'
import oniGlb from '../assets/oni.glb'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'

// Personnages générés (Meshy, squelette Mixamo en T) branchés sur le rig du jeu.
// pose() continue de calculer les 15 matrices du rig IK. Chaque os Mixamo
// reçoit P = bones[j] × C, où C est une correction fixe : elle amène le
// segment Mixamo au repos sur le segment du jeu (pivot, direction, longueur).
// Un clip peut piloter directement les os Mixamo : il suffit de passer
// `driven` à false, la scène applique alors les matrices locales des os
// (clips de assets/anim/<perso>.glb, joués par un AnimationMixer sur r.root).
const sources:(Uint8Array|undefined)[]=[kibaGlb,smogGlb,echoGlb,oniGlb]
// ?legacy=1 en développement garde les anciens modèles sculptés.
const legacy=typeof __DEV__!=='undefined'&&__DEV__&&typeof location!=='undefined'&&new URLSearchParams(location.search).has('legacy')
// Hors navigateur (tests Node), pas de chargement GLB : le rig du jeu suffit.
// Echo revient à son modèle d'origine animé par Kata (src/kata-pose.ts).
export const hasRig=(id:number)=>!legacy&&typeof self!=='undefined'&&(!!peint(id)||!!sources[id]&&!kataFor(id))

type Group={joint:number,start:string,end?:string,align?:number}
// Os Mixamo → articulation du jeu. 0 bassin, 1 thorax, 2 tête,
// 3-5 bras droit, 6-8 jambe droite, 9-11 bras gauche, 12-14 jambe gauche.
function jointOf(name:string):Group{
  const n=name.replace(/^mixamorig:?/,'')
  const side=n.startsWith('Left')?6:0
  const r=n.replace(/^(Left|Right)/,'')
  if(n==='Hips'||n==='Spine'||n==='Spine1')return {joint:0,start:'Hips'}
  if(n==='Spine2'||n==='Neck'||r==='Shoulder')return {joint:1,start:'Spine2'}
  if(n==='Head'||n==='HeadTop_End'||n==='headfront')return {joint:2,start:'Head'}
  const L=n.startsWith('Left')?'Left':'Right'
  if(r==='Arm')return {joint:3+side,start:L+'Arm',end:L+'ForeArm'}
  if(r==='ForeArm')return {joint:4+side,start:L+'ForeArm',end:L+'Hand'}
  if(r.startsWith('Hand'))return {joint:5+side,start:L+'Hand',align:4+side}
  if(r==='UpLeg')return {joint:6+side,start:L+'UpLeg',end:L+'Leg'}
  if(r==='Leg')return {joint:7+side,start:L+'Leg',end:L+'Foot'}
  return {joint:8+side,start:L+'Foot'}
}
const children:Record<number,number>={3:4,4:5,6:7,7:8,9:10,10:11,12:13,13:14}

export type Rig={
  root:T.Group,mesh:T.SkinnedMesh,line?:T.SkinnedMesh,skeleton:T.Skeleton,
  bones:T.Bone[],joint:number[],correction:T.Matrix4[],bindWorld:T.Matrix4[],
  driven:boolean,sens:number,fit:T.Matrix4,fingers:{bone:T.Bone,axis:T.Vector3,amount:number,side:number}[]
}
const cache=new Map<number,Promise<GLTF>>()
function load(id:number){
  let p=cache.get(id)
  if(!p){
    const bytes=peint(id)?.glb??sources[id]!
    const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer
    p=new GLTFLoader().parseAsync(buffer,'')
    cache.set(id,p)
  }
  return p
}

const m=new T.Matrix4(),v=new T.Vector3()
export async function rig(id:number,bind:T.Vector3[],dress:(map:T.Texture|null)=>{mat:T.Material,line?:T.Material}|Promise<{mat:T.Material,line?:T.Material}>):Promise<Rig>{
  const gltf=await load(id)
  // Chaque combattant reçoit sa copie : géométrie et textures partagées.
  const scene=clone(gltf.scene) as T.Group
  scene.updateMatrixWorld(true)
  let mesh!:T.SkinnedMesh
  scene.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)mesh=o as T.SkinnedMesh})
  const skeleton=mesh.skeleton,bones=skeleton.bones
  const byName=new Map(bones.map(b=>[b.name.replace(/^mixamorig:?/,''),b]))
  const pos=(name:string)=>new T.Vector3().setFromMatrixPosition(byName.get(name)!.matrixWorld)
  // Ajustement global : hauteur des hanches et centre du bassin du jeu.
  const hips=pos('Hips')
  // Les persos peints gardent leur propre stature : 1,335 unité par mètre.
  const s=peint(id)?1.335:bind[0].y/hips.y
  const fit=new T.Matrix4().makeTranslation(bind[0].x-hips.x*s,0,bind[0].z-hips.z*s).multiply(new T.Matrix4().makeScale(s,s,s))
  const at=(name:string)=>pos(name).applyMatrix4(fit)
  const rotation:Record<number,T.Quaternion>={}
  const stretch:Record<number,number>={}
  for(const [a,b] of Object.entries(children)){
    const j=Number(a)
    const g=jointOf(j<9?(j<6?['RightArm','RightForeArm'][j-3]:['RightUpLeg','RightLeg'][j-6]):(j<12?['LeftArm','LeftForeArm'][j-9]:['LeftUpLeg','LeftLeg'][j-12]))
    const dm=at(g.end!).sub(at(g.start)),dg=v.subVectors(bind[b],bind[j])
    stretch[j]=dg.length()/dm.length()
    rotation[j]=new T.Quaternion().setFromUnitVectors(dm.normalize(),dg.normalize())
  }
  const correction:T.Matrix4[]=[],joint:number[]=[],bindWorld:T.Matrix4[]=[]
  for(const bone of bones){
    const g=jointOf(bone.name)
    const start=at(g.start)
    const r=rotation[g.joint]??rotation[g.align??-1]??new T.Quaternion()
    const k=stretch[g.joint]??1
    // Étirer le long du segment au repos, l'orienter, puis le poser sur le pivot du jeu.
    const axis=v.set(0,1,0)
    if(children[g.joint]!==undefined)axis.copy(at(jointOf(bone.name).end!)).sub(start).normalize()
    const S=new T.Matrix4().set(
      1+(k-1)*axis.x*axis.x,(k-1)*axis.x*axis.y,(k-1)*axis.x*axis.z,0,
      (k-1)*axis.y*axis.x,1+(k-1)*axis.y*axis.y,(k-1)*axis.y*axis.z,0,
      (k-1)*axis.z*axis.x,(k-1)*axis.z*axis.y,1+(k-1)*axis.z*axis.z,0,
      0,0,0,1)
    const C=new T.Matrix4().makeTranslation(bind[g.joint].x,bind[g.joint].y,bind[g.joint].z)
      .multiply(m.makeRotationFromQuaternion(r))
      .multiply(S)
      .multiply(new T.Matrix4().makeTranslation(-start.x,-start.y,-start.z))
      .multiply(fit)
    correction.push(C)
    joint.push(g.joint)
    bindWorld.push(bone.matrixWorld.clone())
  }
  // Doigts : flexion phalange par phalange, pilotée par la prise du jeu.
  const fingers:Rig['fingers']=[]
  for(const bone of bones){
    const f=/^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([1234])$/.exec(bone.name.replace(/^mixamorig:?/,''))
    if(!f)continue
    const n=Number(f[3])
    const amount=n===4?0:f[2]==='Thumb'?[.25,.45,.35][n-1]:[1.2,1.45,1.15][n-1]
    fingers.push({bone,side:f[1]==='Left'?1:-1,axis:new T.Vector3(),amount})
  }
  const map=(mesh.material as T.MeshStandardMaterial).map??null
  // Le nuancier travaille en valeurs d'atlas brutes, comme celui du jeu.
  if(map&&map.colorSpace!==T.NoColorSpace){map.colorSpace=T.NoColorSpace;map.needsUpdate=true}
  const {mat:material,line:outline}=await dress(map)
  mesh.material=material
  mesh.frustumCulled=false
  mesh.renderOrder=1
  let line:T.SkinnedMesh|undefined
  if(outline){
    line=new T.SkinnedMesh(mesh.geometry,outline)
    line.bind(skeleton,mesh.bindMatrix)
    line.frustumCulled=false
    mesh.parent!.add(line)
    line.position.copy(mesh.position);line.quaternion.copy(mesh.quaternion);line.scale.copy(mesh.scale)
    line.renderOrder=2
  }
  return {root:scene,mesh,line,skeleton,bones,joint,correction,bindWorld,driven:true,sens:1,fit,fingers}
}

// Copie les matrices du rig du jeu sur le squelette Mixamo. Les matrices du jeu
// sont dans le repère du combattant ; le maillage skinné « attaché » attend des
// os dans le repère du monde, d'où la matrice monde du groupe du Performer.
const faceX=new T.Matrix4().makeRotationY(Math.PI/2)
export const curlAxis=new T.Vector3(1,0,0)
const rigid:T.Matrix4[]=Array.from({length:160},()=>new T.Matrix4())
const posed=new T.Matrix4(),local=new T.Matrix4(),curl=new T.Quaternion(),pivot=new T.Vector3()
/** Place un modèle piloté par clip dans le repère du combattant. */
export function asseoir(r:Rig){
  r.root.matrixAutoUpdate=false
  // Les clips Mixamo regardent vers +Z, le combattant vers +X. `sens` annule
  // le miroir des combattants dont le bras de référence est inversé.
  r.root.matrix.makeScale(r.sens,1,1).multiply(r.fit).multiply(faceX)
  r.root.updateMatrixWorld(true)
}
export function drive(r:Rig,game:T.Matrix4[],grip:number[],world:T.Matrix4){
  if(!r.driven){
    // Clip Mixamo : les os gardent leurs matrices locales (AnimationMixer sur
    // r.root), le groupe reçoit seulement l'échelle et le recentrage du jeu.
    asseoir(r)
    r.skeleton.update()
    return
  }
  r.root.matrixAutoUpdate=true
  const {bones,joint,correction,bindWorld}=r
  for(let i=0;i<bones.length;i++){
    posed.multiplyMatrices(game[joint[i]],correction[i]).premultiply(world)
    bones[i].matrixWorld.multiplyMatrices(posed,bindWorld[i])
    rigid[i].copy(bones[i].matrixWorld)
  }
  // Fermer les doigts autour de leur jointure, du métacarpe vers la pointe.
  for(const f of r.fingers){
    const b=f.bone,parent=b.parent as T.Bone
    const i=bones.indexOf(b),pi=bones.indexOf(parent)
    rigid[i].copy(b.matrixWorld)
    const k=grip[f.side>0?1:0]
    local.copy(rigid[pi]??parent.matrixWorld).invert().multiply(b.matrixWorld)
    if(k>0&&f.amount)local.multiply(m.makeRotationFromQuaternion(curl.setFromAxisAngle(pivot.copy(curlAxis).multiplyScalar(f.side>0?1:-1),k*f.amount)))
    b.matrixWorld.multiplyMatrices(parent.matrixWorld,local)
  }
  r.skeleton.update()
}

// Nuancier encré des modèles générés. Il partage les réglages du combattant
// (lumière clé, lueur, liseré de l'arène, flash d'impact) avec le nuancier
// d'origine : mêmes objets d'uniforms, donc mêmes mises à jour par le jeu.
const vertex=`
#include <common>
#include <skinning_pars_vertex>
varying vec3 N,V;
varying vec2 coord;
uniform float inkWeight;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  N=normalize(transformedNormal);V=-mvPosition.xyz;coord=uv;
  #ifdef OUTLINE
    float scale=clamp(-mvPosition.z/(2.18*projectionMatrix[1][1]),.722,1.63);
    mvPosition.xyz+=N*.0068*scale*inkWeight;
    mvPosition.z-=.0028;
    gl_Position=projectionMatrix*mvPosition;
  #endif
}`
const fragment=`
varying vec3 N,V;
varying vec2 coord;
uniform sampler2D map;
uniform vec3 keyLight,glow,tint,bounce,sun;
uniform float amb,flash,graphic;
void main(){
  vec3 n=normalize(N),v=normalize(V);
  if(!gl_FrontFacing)n=-n;
  vec3 L=normalize(keyLight);
  vec3 c=texture2D(map,coord).rgb;
  float intensity=max(max(c.r,c.g),c.b);
  float chroma=intensity-min(min(c.r,c.g),c.b);
  float lum=dot(c,vec3(.299,.587,.114));
  float l=dot(n,L);
  float ink=1.-clamp(dot(n,v),0.,1.);
  vec3 g;
  if(graphic>0.){
    vec3 grey=mix(vec3(lum),c,.3)+vec3(.006,.004,.01);
    float key=smoothstep(.0,.06,l+.05);
    g=mix(grey*vec3(.6,.59,.66),min(grey*1.22,vec3(1.)),key);
    float sat=chroma/max(intensity,.001);
    float vivid=smoothstep(.2,.45,sat)*smoothstep(.15,.38,intensity);
    vec3 pure=clamp(mix(vec3(lum),c,1.3)/max(intensity,.001),0.,1.);
    g=mix(g,pure*mix(.62,1.,key),vivid);
    // Les zones très claires et saturées (yeux, diodes) prennent le néon.
    float lamp=smoothstep(.6,.85,intensity)*smoothstep(.3,.55,sat);
    g=mix(g,mix(glow,vec3(1.),.1)*1.1,lamp);
    float back=dot(n,sun);
    float rim=smoothstep(.16,.29,back+.4*ink)*smoothstep(.3,.77,ink);
    g+=tint*amb*smoothstep(.4,.52,rim)*.55;
    g+=bounce*(.28+.5*max(0.,-n.y))*(1.-key);
    float bend=length(fwidth(n))/max(length(fwidth(V)),1.e-5);
    float stroke=max(smoothstep(.82,.92,ink),smoothstep(16.,36.,bend)*.75);
    g=mix(g,vec3(.04,.036,.05),stroke*(1.-lamp)*.95);
  }else{
    g=c*(.62+.45*smoothstep(-.3,.8,l))+tint*amb*.15;
  }
  vec3 hitLight=mix(vec3(1.,.945,.84),glow,.121);
  g=mix(g,hitLight,flash*(.25+.6*smoothstep(.3,.8,ink)));
  gl_FragColor=vec4(g,1.);
}`
export function inkMaterials(u:Record<string,T.IUniform>,map:T.Texture|null){
  const uniforms={map:{value:map},keyLight:u.keyLight,glow:u.glow,tint:u.tint,bounce:u.bounce,sun:u.sun,
    amb:u.amb,flash:u.flash,graphic:u.graphic,inkWeight:u.inkWeight}
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  const line=new T.ShaderMaterial({uniforms,defines:{OUTLINE:1},vertexShader:vertex,side:T.BackSide,
    fragmentShader:'void main(){gl_FragColor=vec4(.036,.029,.056,1.);}'})
  return {mat,line}
}
