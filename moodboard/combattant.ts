import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {corps,type Qui} from './corps'

const L=new GLTFLoader()
let rig:Promise<T.Object3D>|undefined
const clips=new Map<string,Promise<T.AnimationClip>>()
const clip=(n:string)=>{let c=clips.get(n);if(!c)clips.set(n,c=L.loadAsync('mb/'+n+'.glb').then(g=>g.animations[0]));return c}
export type Allure={lisse:number,facettes:boolean,tete:number,main:number,pied:number,couleurs:Record<string,string>}

export class Combattant {
  root=new T.Group()
  os:T.Bone[]=[]
  meshes:T.SkinnedMesh[]=[]
  triangles=0
  private mix!:T.AnimationMixer
  private monde!:T.Object3D
  static async creer(qui:Qui,a:Allure,mat:(m:'corps'|'visage')=>T.Material){
    const c=new Combattant(),src=await (rig??=L.loadAsync('mb/drisse-rig.glb').then(g=>g.scene))
    const m=c.monde=clone(src)
    m.traverse(o=>{if((o as T.Bone).isBone)c.os.push(o as T.Bone)})
    const maille:T.Object3D[]=[];m.traverse(o=>{if((o as T.Mesh).isMesh)maille.push(o)});maille.forEach(o=>o.removeFromParent())
    const B=(n:string)=>c.os.find(o=>o.name==='mixamorig'+n)!
    for(const s of ['Left','Right']){
      if(qui==='brok'){B(s+'Arm').position.multiplyScalar(1.5);for(const n of ['ForeArm','ArmTwist2','ArmTwist3'])B(s+n).position.multiplyScalar(1.06);B(s+'UpLeg').position.x*=1.18}
      else{for(const n of ['Leg','UpLegTwist2','UpLegTwist3','Foot'])B(s+n).position.multiplyScalar(1.05);B(s+'Arm').position.multiplyScalar(.9)}
    }
    m.updateMatrixWorld(true)
    const J=(n:string)=>B(n).getWorldPosition(new T.Vector3())
    let {base,visage}=corps(qui,J)
    for(let i=0;i<a.lisse;i++)base=base.lisser()
    c.triangles=base.triangles()+visage.triangles()
    const g=base.geometrie(c.os,a.couleurs,a.facettes)
    // Plaquer les aplats du visage sur la tête.
    const tmp=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster()
    const pose=visage.s.map(s=>{ray.set(new T.Vector3(s.p.x,s.p.y,1),new T.Vector3(0,0,-1));const h=ray.intersectObject(tmp)[0];return h?h.point.z:0})
    visage.s.forEach((s,i)=>{s.p.z=pose[i]+.0025})
    visage.f.forEach((f,i)=>{const e={blanc:0,iris:.0015,trait:.003,sourcil:.004,levre:.002}[f.m]??0;for(const v of f.v)visage.s[v].p.z+=e})
    const sk=new T.Skeleton(c.os)
    for(const [geo,k] of [[g,'corps'],[visage.geometrie(c.os,a.couleurs,true),'visage']] as const){
      const s=new T.SkinnedMesh(geo,mat(k));s.bind(sk,new T.Matrix4());s.frustumCulled=false;s.castShadow=s.receiveShadow=true;s.name=k
      c.meshes.push(s);c.root.add(s)
    }
    c.root.add(m)
    B('Head').scale.setScalar(a.tete);for(const s of ['Left','Right']){B(s+'Hand').scale.setScalar(a.main);B(s+'Foot').scale.setScalar(a.pied)}
    c.mix=new T.AnimationMixer(m)
    return c
  }
  async poser(nom:string,image:number,x:number,sens:number,y=0,echelle=1){
    const k=await clip(nom);this.mix.stopAllAction();const a=this.mix.clipAction(k);a.play();a.clampWhenFinished=true;a.setLoop(T.LoopOnce,1);this.mix.setTime(Math.min(k.duration-.001,image/60))
    this.root.scale.set(sens*echelle,echelle,echelle);this.root.rotation.y=sens*Math.PI/2;this.root.position.set(x,0,0);this.root.updateMatrixWorld(true)
    let bas=9;for(const m of this.meshes){m.skeleton.update();const p=m.geometry.getAttribute('position'),v=new T.Vector3();for(let i=0;i<p.count;i+=2){m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld);bas=Math.min(bas,v.y)}}
    this.root.position.y=y-bas;this.root.updateMatrixWorld(true)
  }
  lieu(os:string){return this.os.find(o=>o.name==='mixamorig'+os)!.getWorldPosition(new T.Vector3())}
}
