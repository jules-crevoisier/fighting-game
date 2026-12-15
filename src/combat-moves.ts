import type { Action, Attack, FighterState } from './combat-types'

export type Height = 'mid'|'low'|'overhead'|'throw'
export interface Hit {
  from:number
  to:number
  /** Extension du membre et hauteur au-dessus du combattant. */
  reach:number
  y:number
  /** Demi-hauteur de la zone offensive. */
  radius:number
  damage:number
  stun:number
  /** Vitesse du recul initial, amorti ensuite par le sol. */
  push:number
  /** Impulsion verticale. Zéro garde l'adversaire debout, négatif le rabat. */
  lift:number
  height:Height
  /** Vitesse d'émission en m/s, 0 pour un contact direct. */
  shot:number
  pressure:number
  stop:number
  /** Direction verticale d'une onde oblique et variante à sa naissance. */
  drop?:number
  variant?:'low'|'air'
}
export interface Move {
  duration:number
  hits:Hit[]
  /** Courbe de déplacement prévu entre ces deux âges inclus. */
  stride?:[start:number, end:number, distance:number]
  /** Nombre de pas de la phase de lancer invulnérable. */
  invincible?: number
  /** Encaisse un impact sans interrompre le geste. */
  armor?:[start:number,end:number]
}
function hit(from:number,to:number,reach:number,y:number,damage:number,extra:Partial<Hit>={}): Hit {
  return {
    from,to,reach,y,damage, radius:.22, stun:17, push:1.75, lift:0, height:'mid', shot:0,
    pressure:Math.max(8,Math.round(damage*.23)),stop:damage<70?4:6,...extra
  }
}
const common:Record<Exclude<Attack,'skill'|'super'>,Move>={
  jab:{duration:14,stride:[1,4,.065],hits:[hit(4,6,1.10,1.52,46,{push:1.2,stun:14})]},
  cross:{duration:17,stride:[1,5,.111],hits:[hit(5,7,1.26,1.38,57,{push:1.43})]},
  hook:{duration:24,stride:[2,7,.16],hits:[hit(7,10,1.19,1.62,74,{push:2.55,stun:21})]},
  kick:{duration:29,stride:[2,10,.135],hits:[hit(10,13,1.43,1.25,99,{push:3.88,stun:20,pressure:29})]},
  sweep:{duration:27,stride:[3,8,.13],hits:[hit(8,11,1.41,.32,78,{height:'low',radius:.19,push:3.65,lift:2.4})]},
  uppercut:{duration:27,stride:[1,7,.145],hits:[hit(7,11,1.03,1.72,81,{radius:.67,push:1.28,lift:8.6})]},
  airPunch:{duration:15,hits:[hit(4,7,1.04,1.29,58,{radius:.34,height:'overhead',push:1.47,stun:19})]},
  airKick:{duration:22,hits:[hit(6,11,1.26,.86,84,{radius:.4,height:'overhead',push:2.5,lift:-4.6})]},
  throw:{duration:34,stride:[1,4,.068],hits:[hit(5,7,.765,1.08,118,{height:'throw',push:4.7,lift:5.7,stop:8})]}
}

const skills:Move[]=[
  {duration:30,hits:[
    hit(12,12,.76,1.28,126,{shot:8.1,radius:.214,push:4.65,lift:2.1,pressure:24})
  ]},
  {duration:32,stride:[2,12,1.46],hits:[
    hit(7,11,.96,1.24,56,{radius:.43,push:2.5,stun:17}),
    hit(15,18,1.08,1.65,89,{radius:.46,push:2.8,lift:5.9,pressure:23})
  ]},
  {duration:30,hits:[
    hit(8,8,.77,1.03,59,{shot:8.4,radius:.179,push:1.22}),
    hit(14,14,.77,1.53,64,{shot:9.1,radius:.184,push:2.64,lift:3.33})
  ]},
  {duration:39,stride:[6,15,.44],armor:[4,17],hits:[
    hit(18,21,1.82,.52,132,{height:'low',radius:.54,push:3.31,lift:6.25,pressure:40,stop:9})
  ]}
]

const supers:Move[]=[
  {duration:47,stride:[4,23,1.22],invincible:9,hits:[
    hit(9,12,1.26,1.37,76,{push:2.53,radius:.53}),
    hit(16,19,1.40,1.53,86,{push:1.6,radius:.58}),
    hit(25,28,1.49,1.34,187,{push:5.32,radius:.62,lift:6.21,stop:11,pressure:29})
  ]},
  {duration:52,stride:[5,27,1.65],invincible:12,hits:[
    hit(12,16,1.09,1.09,84,{radius:.47,push:2.1}),
    hit(20,23,1.19,1.35,87,{radius:.52,push:2.74}),
    hit(29,32,1.31,1.67,184,{radius:.68,push:3.85,lift:8.42,stop:11,pressure:30})
  ]},
  {duration:43,invincible:8,hits:[
    hit(8,8,.91,1.08,66,{shot:11.2,radius:.275,push:1.11}),
    hit(13,13,.91,1.63,69,{shot:11.2,radius:.312,push:1.4}),
    hit(18,18,.91,1.28,73,{shot:11.2,radius:.34,push:1.5}),
    hit(23,23,.91,1.19,167,{shot:11.2,radius:.432,push:4.55,lift:6.3,stop:9})
  ]},
  {duration:44,stride:[4,12,.66],invincible:16,hits:[
    hit(16,22,2.25,1.17,287,{radius:1.02,push:4.83,lift:8.2,pressure:62,stop:13})
  ]}
]

export const skillDelays=[46,57,65,64] as const

// Les attaques conservent leurs poses d'impact. Modifier la fin de récupération
// rend la masse d'Oni punissable sans pénaliser la réactivité des commandes.
const normals=castNormals()
function castNormals(){
  return [-1,0,0,4].map(delay=>{
    const table={...common}
    for(const key of Object.keys(common) as (keyof typeof common)[]) {
      const m=common[key]
      if(key!=='throw') table[key]={...m,duration:m.duration+delay}
    }
    return table
  })
}
/** Les données servent autant à la simulation qu'au synchronisme de la pose visible. */
export function move(id:number,action:Action):Move|undefined {
  if(action==='skill') return skills[id]
  if(action==='super') return supers[id]
  if(Object.prototype.hasOwnProperty.call(common,action)) return normals[id]?.[action as keyof typeof common]
}
/** Les gestes vers le bas et en plein vol engagent réellement le corps.
 * Chaque entrée fournit ses propres instants d'impact, portée et hauteur.
 * Un projectile garde son origine même si son propriétaire a déjà atterri. */
const lowSkills:Move[]=[
  {duration:31,stride:[1,10,1.46],hits:[
    hit(6,10,1.36,.35,42,{height:'low',push:1.4,radius:.26,stop:4,pressure:10}),
    hit(14,17,1.12,1.52,77,{push:1.5,radius:.72,lift:8.41,stun:18,pressure:16})
  ]},
  {duration:34,stride:[2,10,.16],hits:[
    hit(13,16,2.35,1.29,74,{radius:.73,push:-8.7,stun:23,pressure:20,stop:6})
  ]},
  {duration:28,stride:[4,14,-.68],hits:[
    hit(9,9,.65,.258,82,{height:'low',shot:9.42,radius:.174,push:2.92,stun:19,pressure:21})
  ]},
  {duration:41,stride:[2,10,.796],hits:[
    hit(12,15,.936,1.16,143,{height:'throw',radius:.5,push:2.41,lift:8.95,stop:8})
  ]}
]
const airSkills:Move[]=[
  {duration:26,hits:[
    hit(4,24,1.24,.54,105,{height:'overhead',radius:.482,push:3.96,stun:21,pressure:25,stop:7})
  ]},
  {duration:29,hits:[
    hit(5,12,1.12,1.24,114,{height:'overhead',radius:.586,lift:3.66,push:4.42,pressure:22})
  ]},
  {duration:25,hits:[
    hit(6,6,.814,1.06,83,{height:'overhead',radius:.238,shot:7.35,drop:-6.22,push:2.1,stun:18})
  ]},
  {duration:31,hits:[
    hit(6,14,.642,.16,126,{height:'overhead',radius:.414,push:2.33,lift:-7.2,stop:9,pressure:27}),
    hit(15,18,1.67,.203,84,{height:'low',radius:.355,push:4.12,lift:3.82,stop:7,pressure:24})
  ]}
]
for(const m of lowSkills)for(const h of m.hits)h.variant='low'
for(const m of airSkills)for(const h of m.hits)h.variant='air'
export function special(id:number,variant:FighterState['variant']='ground'){
  return (variant==='low'?lowSkills:variant==='air'?airSkills:skills)[id]
}
export function activeMove(b:Pick<FighterState,'id'|'action'|'variant'>){
  return b.action==='skill'?special(b.id,b.variant):move(b.id,b.action)
}
