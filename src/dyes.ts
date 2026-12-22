import {cast} from './data'
export type Skin=0|1|2|3
export const prices=[0,450,600,750] as const
export const namesByHero=[
  ['Ciré jaune','Ciré vert','Vareuse rouge','Grand blanc'],
  ['Vert bouteille','Bleu de travail','Lie-de-vin','Ciré jaune'],
  ['Bleu bassin','Rouge bouée','Eau profonde','Maillot jaune'],
  ['Toile écrue','Vert-de-gris','Gris plomb','Rouge minium']
] as const
const accents=[
  ['#e8472f','#f2efe4'],
  ['#7a3b57','#1f6f78'],
  ['#6fc2b0','#f5b81c'],
  ['#5b7886','#c9503c']
]
// L'encre dominante de chaque tenue. La seconde moitié de l'échantillon reprend l'accent.
export const cloth=[
  ['#f5b81c','#f5b81c','#f2efe4','#1f5f8b'],
  ['#2f7d5c','#1f5f8b','#f2efe4','#f5b81c'],
  ['#f2efe4','#f5b81c','#24474d','#1b2b33'],
  ['#dcc9a0','#f5b81c','#f2efe4','#1b2b33']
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
