// Animations Kata d'Echo (modèle d'origine) traduites vers le type Pose du
// rig IK à 15 articulations. Les clips donnent, image par image, la position
// des articulations dans le repère du personnage (+Z devant, gauche en +X,
// unités du rig Blender) et l'orientation monde du bassin, du thorax, de la
// tête et des pieds par rapport au repos. Le rig du jeu a le même repos
// (face à +Z) mais regarde l'adversaire vers +X : on tourne tout de 90° en Y.
import * as T from 'three'
import type {FighterState} from './combat-types'
import type {Pose} from './pose'
import {move} from './combat-moves'

type Clip={name:string,frames:number,loop:boolean,air:unknown,joints:string[],pos:number[][],
  rot:Record<string,number[][]>,grip:number[][],contact?:number}
// esbuild : import statique de chaque fichier JSON.
import garde from '../assets/kata/echo/garde.json'
import walk from '../assets/kata/echo/walk.json'
import back from '../assets/kata/echo/back.json'
import crouch from '../assets/kata/echo/crouch.json'
import jump from '../assets/kata/echo/jump.json'
import fall from '../assets/kata/echo/fall.json'
import dash from '../assets/kata/echo/dash.json'
import backdash from '../assets/kata/echo/backdash.json'
import guard from '../assets/kata/echo/guard.json'
import lowGuard from '../assets/kata/echo/lowGuard.json'
import block from '../assets/kata/echo/block.json'
import parry from '../assets/kata/echo/parry.json'
import hit from '../assets/kata/echo/hit.json'
import stun from '../assets/kata/echo/stun.json'
import launch from '../assets/kata/echo/launch.json'
import down from '../assets/kata/echo/down.json'
import rise from '../assets/kata/echo/rise.json'
import ko from '../assets/kata/echo/ko.json'
import win from '../assets/kata/echo/win.json'
import jab from '../assets/kata/echo/jab.json'
import cross from '../assets/kata/echo/cross.json'
import hook from '../assets/kata/echo/hook.json'
import uppercut from '../assets/kata/echo/uppercut.json'
import kick from '../assets/kata/echo/kick.json'
import sweep from '../assets/kata/echo/sweep.json'
import airPunch from '../assets/kata/echo/airPunch.json'
import airKick from '../assets/kata/echo/airKick.json'
import thrown from '../assets/kata/echo/throw.json'
import skill from '../assets/kata/echo/skill.json'
import superMove from '../assets/kata/echo/super.json'

const clips:Record<string,Clip>={
  idle:garde as unknown as Clip,walk:walk as unknown as Clip,back:back as unknown as Clip,crouch:crouch as unknown as Clip,jump:jump as unknown as Clip,fall:fall as unknown as Clip,
  dash:dash as unknown as Clip,backdash:backdash as unknown as Clip,guard:guard as unknown as Clip,lowGuard:lowGuard as unknown as Clip,block:block as unknown as Clip,
  parry:parry as unknown as Clip,hit:hit as unknown as Clip,stun:stun as unknown as Clip,launch:launch as unknown as Clip,down:down as unknown as Clip,rise:rise as unknown as Clip,
  ko:ko as unknown as Clip,win:win as unknown as Clip,jab:jab as unknown as Clip,cross:cross as unknown as Clip,hook:hook as unknown as Clip,uppercut:uppercut as unknown as Clip,
  kick:kick as unknown as Clip,sweep:sweep as unknown as Clip,airPunch:airPunch as unknown as Clip,airKick:airKick as unknown as Clip,throw:thrown as unknown as Clip,
  skill:skill as unknown as Clip,super:superMove as unknown as Clip
}
/** Echo seulement pour l'instant ; ?ik dans l'adresse revient à l'ancien rig. */
export const kataFor=(id:number)=>id===2&&!(globalThis as any).NOKATA&&!(typeof location!=='undefined'&&new URLSearchParams(location.search).has('ik'))

const SCALE=1.335,ANKLE=.147
const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)
const q=new T.Quaternion(),e=new T.Euler(0,0,0,'ZXY')
const idx=(c:Clip,n:string)=>c.joints.indexOf(n)
function at(c:Clip,frame:number,name:string,out:T.Vector3){
  const i=idx(c,name),a=Math.floor(frame),b=Math.min(c.frames-1,a+1),u=frame-a
  const A=c.pos[Math.min(a,c.frames-1)],B=c.pos[b]
  // Repère du personnage (+Z devant) vers le repère du combat (+X devant).
  const x=A[3*i]+(B[3*i]-A[3*i])*u,y=A[3*i+1]+(B[3*i+1]-A[3*i+1])*u,z=A[3*i+2]+(B[3*i+2]-A[3*i+2])*u
  return out.set(z*SCALE,y*SCALE,-x*SCALE)
}
function angles(c:Clip,frame:number,name:string):[number,number,number]{
  const r=c.rot[name],a=Math.min(c.frames-1,Math.floor(frame)),b=Math.min(c.frames-1,a+1)
  const A=new T.Quaternion(...(r[a] as [number,number,number,number])),B=new T.Quaternion(...(r[b] as [number,number,number,number]))
  q.copy(A).slerp(B,frame-Math.floor(frame)).premultiply(turn)
  e.setFromQuaternion(q,'ZXY')
  return [e.x,e.y,e.z]
}
const v=[0,1,2,3,4,5,6,7].map(()=>new T.Vector3())
function pole(a:T.Vector3,m:T.Vector3,b:T.Vector3):[number,number,number]{
  const mid=v[6].addVectors(a,b).multiplyScalar(.5)
  const d=v[7].subVectors(m,mid)
  if(d.lengthSq()<1e-8)d.set(0,-1,0)
  return d.normalize().toArray() as [number,number,number]
}
/** Image du clip pour l'état du combat. */
function frameOf(c:Clip,f:FighterState,t:number,action:string){
  const n=c.frames
  if(c.loop){
    // Les boucles de déplacement sont calées sur la vitesse du jeu ; les
    // autres suivent l'horloge d'animation.
    const clock=action==='walk'||action==='back'||action==='launch'?f.age:t*60
    return ((clock%(n-1))+(n-1))%(n-1)
  }
  const length=f.duration||move(f.id,f.action as any)?.duration||n
  // Durée variable (réactions, garde) : étirer le clip sur l'action.
  return Math.min(n-1,length>1?f.age*(n-1)/Math.max(1,length-1):f.age)
}
export function kataPose(f:FighterState,t:number,fallback:Pose):Pose|undefined{
  const action=f.action==='idle'?'idle':f.action
  const c=clips[action]
  if(!c)return undefined
  const k=frameOf(c,f,t,action)
  const hip=at(c,k,'Hips',v[0])
  const p:Pose={...fallback}
  p.hip=hip.toArray() as [number,number,number]
  const pelvis=angles(c,k,'Hips')
  p.waist=pelvis[1];p.tilt=pelvis[2]
  p.body=angles(c,k,'Spine2')
  p.head=angles(c,k,'Head')
  // Côté proche (indice 0, vers la caméra) = côté droit du personnage.
  for(const [side,hand,leg] of [['Right','near','nl'],['Left','far','fl']] as const){
    const s=at(c,k,side+'Arm',v[1]).clone(),el=at(c,k,side+'ForeArm',v[2]).clone(),w=at(c,k,side+'Hand',v[3]).clone()
    p[hand]=[w.x-hip.x,w.y-hip.y,w.z-hip.z]
    p[hand==='near'?'np':'fp']=pole(s,el,w)
    const h=at(c,k,side+'UpLeg',v[1]).clone(),kn=at(c,k,side+'Leg',v[2]).clone(),an=at(c,k,side+'Foot',v[3]).clone()
    p[leg]=[an.x,an.y-ANKLE+.141,an.z]
    p[leg==='nl'?'nk':'fk']=pole(h,kn,an)
    p[leg==='nl'?'nt':'ft']=angles(c,k,side+'Foot')
  }
  const g=c.grip[Math.min(c.frames-1,Math.round(k))]
  p.grip=Math.max(g[0],g[1])
  p.turn=0
  return p
}
