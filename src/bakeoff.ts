import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Banc d'essai local : place des personnages GLB générés (Meshy, Tripo)
// à côté des combattants du studio, à la même taille et sous la même caméra.
// Paramètres : glb=fichier,fichier (servis depuis bakeoff/), x=positions,
// clip=index ou nom de l'animation, at=temps de l'animation en secondes.
export type Entry={root:T.Object3D,mixer?:T.AnimationMixer,action?:T.AnimationAction,clips:T.AnimationClip[]}
export function bakeoff(scene:T.Scene,p:URLSearchParams){
  const files=(p.get('glb')??'').split(',').filter(Boolean)
  const xs=(p.get('x')??'').split(',').map(Number)
  const clips=(p.get('clip')??'').split(',')
  const height=Number(p.get('height')??1.85)
  scene.add(new T.HemisphereLight(0xffffff,0x6b6150,1.6))
  const sun=new T.DirectionalLight(0xffffff,2.2);sun.position.set(2,4,5);scene.add(sun)
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const entries:Entry[]=[]
  const ready=Promise.all(files.map((file,i)=>loader.loadAsync('bakeoff/'+file).then(gltf=>{
    const root=gltf.scene
    root.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(root)
    const s=height/Math.max(1e-6,box.max.y-box.min.y)
    root.scale.setScalar(s)
    root.position.set(xs[i]??0,-box.min.y*s,0)
    root.rotation.y=Number(p.get('turn')??0)
    root.traverse(o=>{if((o as T.Mesh).isMesh)(o as T.Mesh).frustumCulled=false})
    if(p.has('ink'))ink(root,Number(p.get('ink')||.006)/s)
    scene.add(root)
    const e:Entry={root,clips:gltf.animations}
    if(gltf.animations.length){
      const want=clips[i]??clips[0]??''
      const clip=gltf.animations.find(c=>c.name===want)??gltf.animations[Number(want)||0]
      e.mixer=new T.AnimationMixer(root)
      e.action=e.mixer.clipAction(clip).play()
    }
    console.log('bakeoff',file,gltf.animations.map(c=>c.name+':'+c.duration.toFixed(2)).join(' '))
    entries[i]=e
  })))
  return {entries,ready,update(t:number){
    for(const e of entries)if(e?.mixer){e.mixer.setTime(t%Math.max(.01,e.action!.getClip().duration))}
  }}
}

// Rendu encré : aplats en trois tons sur la couleur de base, contour noir
// par coque inversée qui suit le squelette.
const ramp=(()=>{const t=new T.DataTexture(new Uint8Array([70,70,70,255,170,170,170,255,255,255,255,255]),3,1);t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;return t})()
function ink(root:T.Object3D,width:number){
  const meshes:T.Mesh[]=[]
  root.traverse(o=>{if((o as T.Mesh).isMesh)meshes.push(o as T.Mesh)})
  const line=new T.MeshBasicMaterial({color:0x0b0b0d,side:T.BackSide})
  line.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','transformed+=normalize(objectNormal)*'+width.toFixed(6)+';\n#include <project_vertex>')}
  for(const m of meshes){
    const old=m.material as T.MeshStandardMaterial
    m.material=new T.MeshToonMaterial({map:old.map,color:old.color,gradientMap:ramp})
    const hull=(m as T.SkinnedMesh).isSkinnedMesh?new T.SkinnedMesh(m.geometry,line):new T.Mesh(m.geometry,line)
    if((m as T.SkinnedMesh).isSkinnedMesh)(hull as unknown as T.SkinnedMesh).bind((m as T.SkinnedMesh).skeleton,(m as T.SkinnedMesh).bindMatrix)
    hull.frustumCulled=false
    m.parent!.add(hull);hull.position.copy(m.position);hull.quaternion.copy(m.quaternion);hull.scale.copy(m.scale)
  }
}
