import type {DailyState,Profile} from './career-store'

export interface Goal {
  id:string
  title:string
  description:string
  current:number
  target:number
  coins:number
  xp:number
  claimed:boolean
  ready:boolean
}

function goals(claims:string[],prefix:string) {
  return (key:string,title:string,description:string,current:number,target:number,coins:number,xp:number):Goal=>{
    const id=prefix+key,claimed=claims.includes(id)
    return {id,title,description,current:Math.min(current,target),target,coins,xp,claimed,ready:!claimed&&current>=target}
  }
}
function countHeroes(mask:number){
  let n=0
  for(let m=mask;m;m>>>=1)n+=m&1
  return n
}

export function dailyGoals(d:DailyState):Goal[]{
  const s=d.stats
  const goal=goals(d.claimed,'d-'+d.day+'-')
  const day=Math.floor(Date.parse(d.day+'T00:00:00Z')/86400000)
  const pick=(pool:Goal[])=>pool[day%pool.length]
  return [
    pick([
      goal('match','Premier tour','Termine un combat.',d.matches,1,80,40),
      goal('win','Prise de tête','Remporte un combat.',d.wins,1,105,60),
      goal('duo','Deuxième souffle','Termine deux combats.',d.matches,2,115,65)
    ]),
    pick([
      goal('hits','En cadence','Touche ton adversaire 10 fois.',s.hits,10,95,50),
      goal('chain','Sans répit','Réussis un combo de 3 coups.',s.maxCombo,3,95,50),
      goal('skill','Signature','Utilise 3 attaques spéciales.',s.specials,3,95,50),
      goal('damage','Impact','Inflige 750 points de dégâts.',s.damage,750,95,50),
      goal('dash','Accélération','Exécute 4 dashs.',s.dashes,4,95,50)
    ]),
    pick([
      goal('guard','Mur de fer','Bloque 3 attaques.',s.blocks,3,130,80),
      goal('heroes','Relève','Joue avec 2 combattants différents.',countHeroes(d.used),2,130,80),
      goal('super','Pleine charge','Déclenche un super.',s.supers,1,130,80),
      goal('throw','Au contact','Réussis une saisie.',s.throws,1,130,80)
    ])
  ]
}

export function achievements(p:Profile,claimed:string[]):Goal[]{
  const s=p.stats
  const goal=goals(claimed,'a-')
  return [
    goal('victory','Première victoire','Remporte un combat.',p.wins,1,130,75),
    goal('combo','Rafale','Réussis un combo de 5 coups.',s.maxCombo,5,160,80),
    goal('perfect','Au bon moment','Réussis une parade.',s.parries,1,150,90),
    goal('streak','Intouchable','Gagne 3 combats de suite.',p.bestStreak,3,200,130),
    goal('arcade','Raison jusqu’à l’été','Termine le parcours Arcade.',p.arcadeWins,1,240,150),
    goal('squad','Tout l’équipage','Joue avec les 4 combattants.',p.heroes.filter(h=>h.matches>0).length,4,220,110),
    goal('super','Haute tension','Déclenche 5 supers.',s.supers,5,180,120),
    goal('style','Sur mesure','Débloque un coloris.',p.heroes.filter(h=>h.unlocked||h.extras).length,1,100,60),
    goal('legend','Légende des rues','Remporte 15 combats.',p.wins,15,350,240)
  ]
}
