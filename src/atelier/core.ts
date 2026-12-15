// Atelier d'animation : outils indépendants du moteur (three.js pour les
// maths seulement). Squelette humanoïde standard (noms Mixamo).
// Un mouvement capturé sert de matière : on en lit les poses clés, puis on
// le re-rythme et on l'accentue à la manière d'un jeu de combat (anticipation,
// fouetté, impact tenu, dépassement, retour en garde), calé sur les images
// de coup du gameplay. Le résultat est un AnimationClip à 60 images/s.
import * as T from 'three'

export const FPS=60
export type Rig={root:T.Object3D,bones:T.Bone[],byName:Map<string,T.Bone>,hips:T.Bone}
export function rigOf(root:T.Object3D):Rig{
  const bones:T.Bone[]=[]
  root.traverse(o=>{if((o as T.Bone).isBone)bones.push(o as T.Bone)})
  const byName=new Map(bones.map(b=>[b.name.replace(/^mixamorig:?/,''),b]))
  return {root,bones,byName,hips:byName.get('Hips')!}
}
export type Frame={q:T.Quaternion[],hips:T.Vector3}
/** Échantillonne un clip image par image (rotations locales + bassin). */
export function sample(rig:Rig,clip:T.AnimationClip,fps=FPS):Frame[]{
  const mixer=new T.AnimationMixer(rig.root),action=mixer.clipAction(clip)
  action.play()
  const n=Math.max(2,Math.round(clip.duration*fps)+1),out:Frame[]=[]
  for(let i=0;i<n;i++){
    action.time=Math.min(clip.duration,i/fps)
    mixer.update(0)
    out.push({q:rig.bones.map(b=>b.quaternion.clone()),hips:rig.hips.position.clone()})
  }
  action.stop();mixer.uncacheRoot(rig.root)
  return out
}
function apply(rig:Rig,f:Frame){
  rig.bones.forEach((b,i)=>b.quaternion.copy(f.q[i]))
  rig.hips.position.copy(f.hips)
  rig.root.updateMatrixWorld(true)
}
const LIMBS=['LeftHand','RightHand','LeftFoot','RightFoot'] as const
export type Limb=typeof LIMBS[number]
/** Portée de chaque extrémité devant le bassin (repère du personnage, +Z devant). */
export function reach(rig:Rig,frames:Frame[]){
  const hip=new T.Vector3(),p=new T.Vector3(),inv=new T.Matrix4()
  return frames.map(f=>{
    apply(rig,f)
    inv.copy(rig.root.matrixWorld).invert()
    rig.hips.getWorldPosition(hip).applyMatrix4(inv)
    return LIMBS.map(n=>{rig.byName.get(n)!.getWorldPosition(p).applyMatrix4(inv);return p.z-hip.z+.35*Math.max(0,p.y-hip.y)})
  })
}
export type Keys={start:number,chamber:number,contact:number,end:number,limb:Limb}
/** Poses clés d'un coup : garde, armé (extrémité la plus en retrait avant
 * l'impact), contact (portée maximale), fin. */
export function keysOf(rig:Rig,frames:Frame[]):Keys{
  const r=reach(rig,frames),rest=r[0]
  let best=-Infinity,contact=0,limb=0
  r.forEach((v,i)=>v.forEach((x,k)=>{const gain=x-rest[k];if(gain>best){best=gain;contact=i;limb=k}}))
  let chamber=0,low=Infinity
  for(let i=0;i<contact;i++)if(r[i][limb]<low){low=r[i][limb];chamber=i}
  if(chamber>=contact-1)chamber=Math.max(0,Math.round(contact*.5))
  return {start:0,chamber,contact,end:frames.length-1,limb:LIMBS[limb]}
}
export type Timing={startup:number,active:number,recovery:number}
export type Style={
  /** Part de la mise en route consacrée à l'armé (0..1). */
  windup:number
  /** Accentuation des poses d'armé et de contact par rapport à la garde. */
  exaggerate:number
  /** Dépassement juste après le contact, puis retour (images). */
  overshoot:number
  /** Courbe d'accélération vers l'impact (plus grand = plus fouetté). */
  whip:number
}
export const fighting:Style={windup:.6,exaggerate:1.25,overshoot:.12,whip:2.6}
const ease={
  inOut:(x:number)=>x*x*(3-2*x),
  in:(x:number,p:number)=>Math.pow(x,p),
  out:(x:number,p=3)=>1-Math.pow(1-x,p)
}
const lerp=(a:number,b:number,k:number)=>a+(b-a)*k
/** Temps source (images du clip capturé) pour chaque image du coup re-rythmé. */
export function retime(k:Keys,t:Timing,s:Style){
  const n=t.startup+t.active+t.recovery,out:number[]=[],accent:number[]=[]
  const a=Math.max(1,Math.round(t.startup*s.windup))
  for(let i=0;i<n;i++){
    let src:number,acc=0
    if(i<=a){const u=i/a;src=lerp(k.start,k.chamber,ease.inOut(u));acc=ease.inOut(u)*.6}
    else if(i<=t.startup){const u=(i-a)/(t.startup-a);src=lerp(k.chamber,k.contact,ease.in(u,s.whip));acc=lerp(.6,1,u)}
    else if(i<t.startup+t.active){
      // Impact tenu : la pose de contact reste, avec un léger dépassement.
      const u=(i-t.startup)/Math.max(1,t.active)
      src=k.contact+u*1.2;acc=1+s.overshoot*Math.sin(Math.PI*Math.min(1,u*1.6))
    }else{
      const u=(i-t.startup-t.active+1)/t.recovery
      src=lerp(k.contact+1.2,k.end,ease.out(u,2.2));acc=1-ease.inOut(Math.min(1,u*1.3))
    }
    out.push(src);accent.push(acc)
  }
  return {src:out,accent}
}
function at(frames:Frame[],t:number):Frame{
  const i=Math.max(0,Math.min(frames.length-1,Math.floor(t))),j=Math.min(frames.length-1,i+1),u=Math.max(0,Math.min(1,t-i))
  return {q:frames[i].q.map((q,b)=>q.clone().slerp(frames[j].q[b],u)),hips:frames[i].hips.clone().lerp(frames[j].hips,u)}
}
const _d=new T.Quaternion(),_id=new T.Quaternion()
/** Accentue une pose par rapport à la garde : q = garde · (garde⁻¹ q)^k. */
function amplify(guard:Frame,f:Frame,k:number):Frame{
  return {
    q:f.q.map((q,i)=>{
      _d.copy(guard.q[i]).invert().multiply(q)
      if(_d.w<0)_d.set(-_d.x,-_d.y,-_d.z,-_d.w)
      // Puissance d'un quaternion par extrapolation depuis l'identité.
      const p=_id.identity().slerp(_d,1),angle=2*Math.acos(Math.min(1,p.w)),s=Math.sqrt(1-p.w*p.w)
      if(s<1e-6)return q.clone()
      const ax=new T.Vector3(p.x/s,p.y/s,p.z/s)
      return guard.q[i].clone().multiply(new T.Quaternion().setFromAxisAngle(ax,angle*k))
    }),
    hips:guard.hips.clone().lerp(f.hips,k)
  }
}
/** Fabrique le coup re-rythmé et accentué. */
export function stylize(rig:Rig,frames:Frame[],t:Timing,s:Style=fighting,name='move'){
  const k=keysOf(rig,frames)
  const {src,accent}=retime(k,t,s)
  const guard=frames[0]
  const out=src.map((x,i)=>amplify(guard,at(frames,x),1+(s.exaggerate-1)*accent[i]))
  return {clip:toClip(rig,out,name),keys:k,frames:out}
}
export function toClip(rig:Rig,frames:Frame[],name:string){
  const times=frames.map((_,i)=>i/FPS),tracks:T.KeyframeTrack[]=[]
  rig.bones.forEach((b,i)=>{
    const v:number[]=[];frames.forEach(f=>v.push(...f.q[i].toArray()))
    tracks.push(new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,v))
  })
  const hv:number[]=[];frames.forEach(f=>hv.push(...f.hips.toArray()))
  tracks.push(new T.VectorKeyframeTrack(rig.hips.name+'.position',times,hv))
  return new T.AnimationClip(name,(frames.length-1)/FPS,tracks)
}
