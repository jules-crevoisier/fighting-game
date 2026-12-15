import {cast} from './data'
export type Skin=0|1|2|3
export const prices=[0,450,600,750] as const
export const namesByHero=[
  ['Original','Ambre','Laque','Cobalt'],
  ['Original','Menthe','Secours','Éclipse'],
  ['Original','Glacier','Jade','Solaire'],
  ['Original','Fournaise','Abysses','Ivoire']
] as const
const accents=[
  ['#68faff','#cb8aff'],
  ['#70b6ff','#ff63ce'],
  ['#b2ff37','#ffe14e'],
  ['#35ffc7','#ff4d31']
]
// Les deux couleurs dominantes du textile et la signature lumineuse.
export const cloth=[
  ['#f1f0eb','#282738','#b42228','#213987'],
  ['#343538','#e0f3f5','#ea6828','#6a2457'],
  ['#434146','#343990','#1e8067','#cf1c42'],
  ['#8551e5','#603239','#233775','#e6d9c6']
] as const
export function accent(id:number,skin:number):string{
  return skin===0?cast[id].color:skin===1?cast[id].alt:accents[id][skin-2]??cast[id].color
}
export function isSkin(v:unknown):v is Skin{
  return v===0||v===1||v===2||v===3
}
export function owns(hero:{unlocked:boolean,extras?:number},n:number){
  return n===0||n===1&&hero.unlocked||n===2&&!!((hero.extras??0)&1)||n===3&&!!((hero.extras??0)&2)
}
export function price(n:number){return isSkin(n)?prices[n]:0}
// Lueur réfléchie par l'optique. Sur Oni l'iris cyan côtoie le masque rose.
const illumination=[
  ['#ff4a31','#ffb742','#50edff','#b06aff'],
  ['#acff64','#56ffdb','#70baff','#ff7cdd'],
  ['#ff7b99','#56f2f1','#b2ff37','#ff522f'],
  ['#68f6ff','#74ffec','#ff9e38','#ff3017']
]
export const gleam=(id:number,skin:number)=>illumination[id][skin]
