import type {Action,Side} from './combat'
import type {Matrix4,Vector4} from 'three'
import type {Performer} from './performer'
import {accent} from './dyes'

// Centre placé entre le pivot de chaque tête et ses optiques, dans l'espace
// de l'os. La zone protégée suit aussi bien une inclinaison qu'un demi-tour.
const visors=[
  {z:.103,y:.015,r:.316}, // Kiba, orbites en retrait sous le capuchon
  {z:.101,y:.031,r:.342}, // Smog, les filtres encadrent la visière
  {z:.109,y:.043,r:.324}, // Echo, monocle au-dessus du nez
  {z:.140,y:.033,r:.374}  // Oni, arcade et pommettes saillantes
]
export function projectVisor(actor:Performer,p:Vector4,clip:Matrix4,focal:number){
  if(!actor.root.visible)return 0
  const head=actor.joints.head,e=actor.bones[2].elements,v=visors[actor.index]
  p.set(
    head.x+v.z*e[8]+v.y*e[4],
    head.y+v.z*e[9]+v.y*e[5],
    head.z+v.z*e[10]+v.y*e[6],1
  ).applyMatrix4(actor.root.matrixWorld).applyMatrix4(clip)
  return p.w<.04?0:v.r*actor.d.scale*focal/p.w
}

export const INK=0x100c21, WHITE=0xfffdf1
function paints(deep:number,body:number,light:number,core:number,accent:number){
  return {deep,body,light,core,accent}
}
export type Paint=ReturnType<typeof paints>
export const frost=paints(0x09256c,0x2367ff,0x2defee,0xcfffff,0x8e92ff)
export const gold=paints(0x632351,0xff682d,0xffc530,0xfff4a2,0x6ffbef)
// La signature des diodes revient dans les tracés. Les aplats, éclats
// secondaires et cœurs de lumière reprennent les matériaux du vêtement.
const beam=(id:number,skin:number)=>parseInt(accent(id,skin).slice(1),16)
const colors=[
  [
    paints(0x741034,0xff1926,0xff7c1d,0xffec74,0xffd25e),
    paints(0x962639,0xff670e,0xffcf2e,0xfff8a9,0xff5049),
    paints(0x193b75,0x0096e8,beam(0,2),0xd6fffa,0xff4a2d),
    paints(0x201c77,0x5259ff,beam(0,3),0xf4deff,0x87edff)
  ],[
    paints(0x12464a,0x4cbc38,0xa6ff2b,0xf4ff86,0x5ef7ae),
    paints(0x143476,0x00b39c,0x29ffb5,0xd1ffaf,0x65feef),
    paints(0x0e236a,0x1469ef,beam(1,2),0xdcfbff,0xff9525),
    paints(0x41165f,0xb71996,beam(1,3),0xffdeee,0xff9e8d)
  ],[
    paints(0x672061,0xff125c,0xff679d,0xffe6ec,0x74f6ff),
    paints(0x263995,0x127fff,0x30eeff,0xc9fffe,0xff83be),
    paints(0x07504a,0x00ba74,beam(2,2),0xfaffd9,0x5affe3),
    paints(0x85204a,0xff4519,beam(2,3),0xfffdd2,0xff8a30)
  ],[
    paints(0x37146b,0x9244ff,0xff245e,0xffd2dd,0x56faff),
    paints(0x6a185a,0xcf224b,0xff9f22,0xfff4ac,0x7affff),
    paints(0x042651,0x007eae,beam(3,2),0xc9ffdd,0xffdb72),
    paints(0x591633,0xb6142c,beam(3,3),0xffedc4,0xffbd63)
  ]
]
export function paint(id:number,skin:number){return colors[id][skin]??colors[id][0]}
const treble=[
  paints(0x312469,0xb82575,0x68edff,0xd7fdff,0xff81af),
  paints(0x2a2068,0x1762b9,0xc0adff,0xf1edff,0x86fdff),
  paints(0x143d57,0x048b9c,0x58ffdc,0xd4ffec,beam(2,2)),
  paints(0x781849,0xea1742,0xff9543,0xffeed6,beam(2,3))
]
export function shotPaint(id:number,skin:number,serial:number,superMove:boolean){
  return id===2&&superMove&&serial%2===0?(treble[skin]??treble[0]):paint(id,skin)
}
const cssColors=new Map<number,string>()
export function css(color:number){
  let s=cssColors.get(color)
  if(!s){s='#'+color.toString(16).padStart(6,'0');cssColors.set(color,s)}
  return s
}
export function clamp(u:number){return Math.max(0,Math.min(1,u))}
export function out(u:number){return 1-(1-clamp(u))**3}
export const TAU=Math.PI*2
/** Les mêmes éclats gardent leur silhouette d'une image à l'autre. */
export function noise(seed:number){
  let n=Math.imul(seed^(seed>>>16),0x45d9f3b)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}
export interface Burst {
  type:'dash'|'land'|'jump'|'projectile'|'hit'|'block'|'parry'|'break'|'super'|'ko'|'quake'|'jet'|'crescent'
  x:number
  y:number
  z?:number
  side:Side
  dir:number
  action:Action
  id:number
  p:Paint
  size:number
  t:number
  life:number
  seed:number
  counter:boolean
  punish?:boolean
  variant?:'low'|'air'
  limb?:number
  reach?:number
  air?:boolean
  cancel?:boolean
  escape?:boolean
  burst?:boolean
  fresh:boolean
  closing?:boolean
}
