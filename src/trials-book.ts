import type {Dummy} from './combat-types'

// Les sceaux ajoutent une contrainte à la prise précédente. Les gestes
// sont exprimés relativement à l'adversaire, y compris après un croisement.
export const steps={
  jab:'Poing',pair:'Poing ×2',triple:'Poing ×3',kick:'Pied',sweep:'↓Pied',
  upper:'↓Poing',throw:'Avant + Pied',airPunch:'Poing',airKick:'Pied',
  skill:'Spécial',double:'Spécial',absorb:'Absorbe',super:'Super',
  dash:'Dash',evade:'Repli',parry:'Parade',jump:'↑',across:'Saut avant'
} as const
export type Gesture=keyof typeof steps

export interface Tier {
  /** Consigne affichée avant et pendant l'essai. */
  readonly text:string
  readonly steps:readonly string[]
  readonly dummy:Dummy
}
export interface Trial {
  readonly name:string
  readonly tiers:readonly Tier[]
}
export interface Route extends Tier {
  readonly gap:number
  readonly gestures:readonly Gesture[]
  readonly range?:number
  readonly breakGuard?:boolean
}
interface Lesson extends Trial {
  readonly tiers:readonly [Route,Route,Route]
}
function take(text:string,dummy:Dummy,gap:number,...gestures:Gesture[]):Route{
  return {text,dummy,gap,gestures,steps:gestures.map(g=>steps[g])}
}
function distant(text:string,gap:number,gesture:Gesture):Route{
  return {...take(text,'idle',gap,gesture),range:gap*.78}
}

const book:readonly Lesson[][]=[
  [
    {name:'Paquet de mer',tiers:[
      distant('Touche de loin avec le paquet de mer.',4.04,'skill'),
      take('Enchaîne le Pied et la vague avant la garde.','react',1.18,'kick','skill'),
      take('Réduis l’écart en ruée puis lie le Pied à la vague.','react',2.45,'dash','kick','skill')
    ]},
    {name:'Trois nœuds',tiers:[
      take('Maintiens Poing pour les trois frappes de Drisse.','react',1,'triple'),
      take('Balaye juste après le troisième impact.','react',1,'triple','sweep'),
      take('Finis les trois poings par un Pied et une vague.','react',1,'triple','kick','skill')
    ]},
    {name:'Pied marin',tiers:[
      take('Pare au dernier instant et riposte avec la vague.','attack',3.31,'parry','skill'),
      take('Après la parade, place les trois poings.','attack',3.31,'parry','triple'),
      take('Pare, puis termine les trois poings par un Pied.','attack',3.31,'parry','triple','kick')
    ]},
    {name:'Grande marée',tiers:[
      take('Lie le Pied aux trois impacts de Grande marée.','react',1.08,'kick','super'),
      take('Déclenche le Super au deuxième coup de poing.','react',1,'pair','super'),
      take('Sept coups sans laisser la cible reprendre sa garde.','react',1,'triple','kick','super')
    ]}
  ],
  [
    {name:'Coup de drague',tiers:[
      distant('Percute de loin et laisse le crochet remonter.',2.28,'double'),
      take('Au premier Poing, lance la charge et son crochet.','react',1,'jab','double'),
      take('Entre en ruée, frappe deux fois et enchaîne la charge.','react',2.18,'dash','pair','double')
    ]},
    {name:'Forcer la coquille',tiers:[
      take('Fais bloquer les deux impacts du coup de drague.','guard',2.09,'double'),
      take('Use la garde avec les trois poings puis un Pied.','guard',1,'triple','kick'),
      {...take('Brise la garde avec les six impacts de la série.','guard',1,'triple','kick','double'),breakGuard:true}
    ]},
    {name:'Reflux',tiers:[
      take('Esquive avec Arrière + Dash puis charge.','attack',3.35,'evade','double'),
      take('Esquive en arrière et reprends le terrain au Super.','attack',3.35,'evade','super'),
      take('Après le repli, passe de la charge au Super sans crochet.','attack',3.35,'evade','skill','super')
    ]},
    {name:'Marée basse',tiers:[
      take('Place les trois frappes du Super après un Poing.','react',1,'jab','super'),
      take('Coupe la charge au premier choc avec le Super.','react',1.31,'skill','super'),
      take('Du Poing au Super, coupe la charge avant le crochet.','react',1,'jab','skill','super')
    ]}
  ],
  [
    {name:'Double ricochet',tiers:[
      distant('Touche de loin avec les deux hauteurs du ricochet.',4.04,'double'),
      take('Au premier impact du Poing, lance les deux ricochets.','react',1,'jab','double'),
      take('Après les deux poings et le Pied, lie les deux ricochets.','react',1,'pair','kick','double')
    ]},
    {name:'Fausse piste',tiers:[
      take('Saute sur place et ouvre la garde basse avec Pied.','crouch',1.08,'jump','airKick'),
      take('Passe au-dessus et frappe du Pied dans le dos.','crouch',1.68,'across','airKick'),
      take('Saute sur place, frappe dès le départ puis enchaîne Pied.','react',1.01,'jump','airPunch','airKick')
    ]},
    {name:'Entre deux vagues',tiers:[
      take('Saute au contact de l’uppercut et frappe du Poing.','react',1,'upper','jump','airPunch'),
      take('Termine la poursuite aérienne avec Pied.','react',1,'upper','jump','airPunch','airKick'),
      take('Ouvre avec Poing et relance avant les deux coups en vol.','react',1,'jab','upper','jump','airPunch','airKick')
    ]},
    {name:'Coup de vent',tiers:[
      distant('À distance, touche avec les quatre rafales du Super.',3.78,'super'),
      take('Enchaîne les quatre rafales dès que le Pied touche.','react',1.14,'kick','super'),
      take('Huit impacts, du premier Poing à la dernière rafale.','react',1,'triple','kick','super')
    ]}
  ],
  [
    {name:'Semelles de plomb',tiers:[
      take('Passe sous la garde haute avec la secousse au sol.','guard',1.96,'skill'),
      take('Fais bloquer ton Poing et frappe le sol aussitôt.','guard',1,'jab','skill'),
      take('Après la ruée et le Pied bloqué, passe sous la garde.','guard',2.23,'dash','kick','skill')
    ]},
    {name:'Main au collet',tiers:[
      take('Projette la cible malgré sa garde avec Avant + Pied.','guard',1,'throw'),
      take('À la fin de la ruée, saisis la garde.','guard',2.07,'dash','throw'),
      take('Saute derrière la cible puis saisis-la de l’autre côté.','guard',1.35,'across','throw')
    ]},
    {name:'Sous le scaphandre',tiers:[
      take('Lance Spécial assez tôt pour absorber le Poing adverse.','attack',3.45,'absorb','skill'),
      take('Absorbe le Poing et passe de la secousse au Super.','attack',3.45,'absorb','skill','super'),
      take('En ruée, absorbe le Poing avec Spécial puis lance Super.','attack',6.93,'dash','absorb','skill','super')
    ]},
    {name:'Cent mètres de fond',tiers:[
      take('Au contact du Pied, déclenche Cent mètres de fond.','react',1.17,'kick','super'),
      take('Après le Pied, fais trembler le sol avant le Super.','react',1,'kick','skill','super'),
      take('Relie les six impacts de la série la plus lourde de Lest.','react',1,'triple','kick','skill','super')
    ]}
  ]
]

export function trials(hero:number):readonly Trial[]{
  if(!Number.isInteger(hero)||!book[hero])throw new RangeError('Combattant inconnu')
  return book[hero]
}

export function selectTrial(hero:number,index:number,tier:number){
  const trial=trials(hero)[index]
  if(!Number.isInteger(index)||!trial)throw new RangeError('Épreuve inconnue')
  if(!Number.isInteger(tier)||!trial.tiers[tier])throw new RangeError('Sceau inconnu')
  return {trial,route:book[hero][index].tiers[tier]}
}
