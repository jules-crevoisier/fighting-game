// Les combattants peints : un maillage, une carte d'encres, une planche de
// visages et des animations Kata. Fabrication décrite dans art/persos/.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {teindre,carte,laque,type Encre,type Laque} from './laque'
import {SOLEIL,ombreGLSL,fondGLSL,fondUniforms} from './decor'
import {move,type FighterState} from './combat'
import drisseGlb from '../assets/persos/drisse.glb'
import drisseAnim from '../assets/persos/drisse-anim.glb'
import drisseEncres from '../assets/persos/drisse-encres.png'
import drisseVisages from '../assets/persos/drisse-visages.png'
import drisse from '../art/persos/drisse.json'

type Conf={jet?:string,encres:Encre[],visage:{uv:number[]},tenues?:Record<string,string[]>[]}
type Fiche={glb:Uint8Array,anim:Uint8Array,encres:string,visages:string,conf:Conf}
const fiches:(Fiche|undefined)[]=[
  {glb:drisseGlb,anim:drisseAnim,encres:drisseEncres,visages:drisseVisages,conf:drisse as unknown as Conf}
]
// Les tests Node n'ont ni canevas ni GPU : le rig du jeu leur suffit.
export const peint=(id:number)=>typeof document==='undefined'||typeof self==='undefined'?undefined:fiches[id]

async function image(src:string){
  const i=new Image();i.src=src
  await i.decode()
  return i
}
const cartes=new Map<string,Promise<[T.Texture,T.Texture]>>(),visages=new Map<number,Promise<T.Texture>>()
/** Matière d'un combattant dans la tenue choisie. */
export async function habiller(id:number,tenue:number,u:Record<string,T.IUniform>):Promise<Laque>{
  const f=fiches[id]!,cle=id+'/'+tenue
  let c=cartes.get(cle)
  if(!c){
    const change=f.conf.tenues?.[tenue]??{}
    const encres=f.conf.encres.map(e=>change[e.nom]?{...e,jour:change[e.nom][0],ombre:change[e.nom][1]}:e)
    cartes.set(cle,c=image(f.encres).then(i=>teindre(i,i.width,i.height,encres)))
  }
  let v=visages.get(id)
  if(!v)visages.set(id,v=image(f.visages).then(carte))
  return laque({...u,keyLight:{value:SOLEIL}},await c,await v,f.conf.visage.uv)
}

/** Les deux encres que ce combattant projette en frappant. */
export function jet(id:number,tenue:number):readonly [string,string]{
  const c=fiches[id]?.conf
  if(!c)return ['#f5b81c','#cf6f16']
  const nom=c.jet??c.encres[2].nom,e=c.encres.find(e=>e.nom===nom)!
  return c.tenues?.[tenue]?.[nom] as [string,string]|undefined??[e.jour,e.ombre]
}

const anims=new Map<number,Promise<T.AnimationClip[]>>()
export function gestes(id:number){
  let p=anims.get(id)
  if(!p){
    const b=fiches[id]!.anim
    p=new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'').then(g=>g.animations)
    anims.set(id,p)
  }
  return p
}

/** Case de la planche des visages (colonne, ligne) selon l'action en cours. */
const CASE={calme:[0,0],effort:[1,0],touche:[2,0],ko:[0,1],victoire:[1,1]} as const
export function mimique(f?:Readonly<FighterState>,phase?:string):readonly [number,number]{
  if(!f)return CASE.calme
  switch(f.action){
    case 'hit':case 'stun':case 'launch':case 'block':return CASE.touche
    case 'ko':return CASE.ko
    case 'down':return f.hp>0?CASE.touche:CASE.ko
    case 'win':return CASE.victoire
    case 'dash':case 'parry':case 'rise':return CASE.effort
  }
  if(phase==='result')return CASE.victoire
  const m=move(f.id,f.action)
  return m&&f.age<m.hits[m.hits.length-1].to+8?CASE.effort:CASE.calme
}

/** Ombre d'un seul ton, couchée au sol par le soleil du décor. */
export function ombreAuSol(mesh:T.SkinnedMesh,couleur='#7f9799'){
  const c=new T.Color().setStyle(couleur,T.LinearSRGBColorSpace)
  const o=new T.SkinnedMesh(mesh.geometry,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{soleil:{value:SOLEIL},c:{value:c},...fondUniforms()},
    vertexShader:`#include <common>
#include <skinning_pars_vertex>
uniform vec3 soleil;${ombreGLSL}
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  gl_Position=projectionMatrix*viewMatrix*aplatir(modelMatrix*vec4(transformed,1.),soleil);
}`,fragmentShader:`uniform vec3 c;${fondGLSL}void main(){gl_FragColor=vec4(encrer(c),1.);}`}))
  o.bind(mesh.skeleton,mesh.bindMatrix)
  o.name='Ombre portée';o.frustumCulled=false;o.renderOrder=mesh.renderOrder+.5
  mesh.parent!.add(o)
  o.position.copy(mesh.position);o.quaternion.copy(mesh.quaternion);o.scale.copy(mesh.scale)
  return o
}
