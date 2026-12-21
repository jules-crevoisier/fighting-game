// Quel effet pour quel coup, et à quelle image. Les images sont celles de l'animation (60 par seconde).
import type { Teinte } from './effets.ts'
import { TEINTES } from './effets.ts'
export type Membre = 'mainG' | 'mainD' | 'piedG' | 'piedD'
export type Coup = {
  f: number, membre: Membre
  force: 1 | 2 | 3                        // léger, moyen, lourd
  dir?: [number, number, number]          // sens de l'impact ; par défaut vers l'adversaire
  y?: number                              // hauteur imposée du point d'impact
  recul?: number                          // recul de l'adversaire quand un autre coup suit
}
export type Fiche = {
  titre: string, note: string, teinte?: Teinte
  coups: Coup[]
  traits: { membre: Membre, de: number, a: number, long?: number }[]     // traînées
  appuis?: { f: number, membre: 'piedG' | 'piedD', force?: number, sens?: -1 | 0 | 1 }[]   // poussière
  recul?: number                          // distance (m) dont l'adversaire est repoussé
  reaction: 'hit' | 'stun' | 'pliure' | 'launch' | 'ko'
  distance?: number                       // place de l'adversaire, sinon au contact
  special?: 'faille' | 'archer'
  choc?: boolean                          // image d'impact inversée (une seule, courte)
  groupe: 'arsenal' | 'base'
}
const { braise, ambre, jade } = TEINTES
export const FICHES: Record<string, Fiche> = {
  revers: { groupe: 'arsenal', titre: 'Revers', note: 'Poing avant armé en travers du buste, puis fouetté au visage.', coups: [{ f: 9, membre: 'mainG', force: 1, dir: [.55, .1, .8] }], traits: [{ membre: 'mainG', de: 5, a: 11, long: 5 }], recul: .35, reaction: 'hit' },
  percee: { groupe: 'arsenal', titre: 'Percée', note: 'Grande fente, main arrière en pique à la poitrine.', coups: [{ f: 15, membre: 'mainD', force: 2, y: 1.17 }], traits: [{ membre: 'mainD', de: 9, a: 16, long: 5 }], appuis: [{ f: 9, membre: 'piedD', sens: -1 }, { f: 15, membre: 'piedG', force: .7, sens: 1 }], recul: .7, reaction: 'pliure' },
  pointe: { groupe: 'arsenal', titre: 'Pointe', note: 'Coup de pied latéral de la jambe avant, en piston.', coups: [{ f: 14, membre: 'piedG', force: 2 }], traits: [{ membre: 'piedG', de: 9, a: 15, long: 5 }], appuis: [{ f: 11, membre: 'piedD', force: .6, sens: 0 }], recul: 1, reaction: 'pliure' },
  couperet: { groupe: 'arsenal', titre: 'Couperet', note: 'La jambe arrière monte tendue, puis le talon tombe comme une lame.', coups: [{ f: 25, membre: 'piedD', force: 3, dir: [0, -.85, .5] }], traits: [{ membre: 'piedD', de: 14, a: 21, long: 5 }, { membre: 'piedD', de: 21, a: 26, long: 6 }], appuis: [{ f: 26, membre: 'piedG', force: .8, sens: 0 }], recul: .4, reaction: 'stun', choc: true },
  vrille: { groupe: 'arsenal', titre: 'Vrille', note: 'Saut, tour complet par le dos, talon fauché à hauteur de tête.', coups: [{ f: 22, membre: 'piedD', force: 3, dir: [-.45, .25, .85] }], traits: [{ membre: 'piedD', de: 15, a: 24, long: 8 }], appuis: [{ f: 11, membre: 'piedG', force: 1, sens: 0 }, { f: 39, membre: 'piedG', force: .9, sens: 0 }], recul: 1.5, reaction: 'launch', choc: true },
  faille: { groupe: 'arsenal', titre: 'Faille (spécial)', note: 'Le pied fend le sol : une veine de roche en fusion court vers l’adversaire.', teinte: ambre, coups: [], traits: [{ membre: 'mainG', de: 17, a: 23, long: 5 }, { membre: 'mainD', de: 17, a: 23, long: 5 }], appuis: [{ f: 22, membre: 'piedG', force: 1.5, sens: 0 }], recul: .5, reaction: 'launch', distance: 2.4, special: 'faille' },
  archer: { groupe: 'arsenal', titre: 'Archer (super)', note: 'Deux paumes, le corps se bande comme un arc, puis le trait part.', teinte: jade, coups: [{ f: 8, membre: 'mainG', force: 1 }, { f: 15, membre: 'mainD', force: 1, recul: .55 }, { f: 50, membre: 'mainD', force: 3 }], traits: [{ membre: 'mainG', de: 4, a: 9, long: 4 }, { membre: 'mainD', de: 10, a: 16, long: 4 }], appuis: [{ f: 47, membre: 'piedD', force: 1.3, sens: -1 }], recul: 1.2, reaction: 'ko', special: 'archer', choc: true },
  jab: { groupe: 'base', titre: 'Jab', note: 'Direct du bras avant.', coups: [{ f: 4, membre: 'mainG', force: 1 }], traits: [{ membre: 'mainG', de: 1, a: 5, long: 3 }], recul: .2, reaction: 'hit' },
  cross: { groupe: 'base', titre: 'Direct', note: 'Direct du bras arrière.', coups: [{ f: 5, membre: 'mainD', force: 1 }], traits: [{ membre: 'mainD', de: 2, a: 6, long: 4 }], recul: .35, reaction: 'hit' },
  hook: { groupe: 'base', titre: 'Crochet', note: 'Bras avant, coude à hauteur d’épaule.', coups: [{ f: 7, membre: 'mainG', force: 2, dir: [-.8, .05, .6] }], traits: [{ membre: 'mainG', de: 3, a: 9, long: 5 }], recul: .5, reaction: 'hit' },
  uppercut: { groupe: 'base', titre: 'Uppercut', note: 'Bras arrière, tout le corps pousse vers le haut.', coups: [{ f: 7, membre: 'mainD', force: 2, dir: [0, .95, .35], y: 1.5 }], traits: [{ membre: 'mainD', de: 4, a: 10, long: 6 }], appuis: [{ f: 5, membre: 'piedD', force: .7, sens: 0 }], recul: .8, reaction: 'launch' },
  kick: { groupe: 'base', titre: 'Circulaire', note: 'Coup de pied circulaire de la jambe arrière.', coups: [{ f: 10, membre: 'piedD', force: 2, dir: [.5, .1, .85] }], traits: [{ membre: 'piedD', de: 5, a: 12, long: 6 }], appuis: [{ f: 7, membre: 'piedG', force: .5, sens: 0 }], recul: .8, reaction: 'pliure' },
  sweep: { groupe: 'base', titre: 'Balayage', note: 'La jambe arrière fauche au ras du sol.', coups: [{ f: 8, membre: 'piedD', force: 2, dir: [.6, .25, .75], y: .14 }], traits: [{ membre: 'piedD', de: 4, a: 10, long: 6 }], appuis: [{ f: 7, membre: 'piedD', force: 1, sens: 1 }], recul: .3, reaction: 'stun' },
}
export const teinteDe = (f: Fiche): Teinte => f.teinte ?? braise
/** Mouvements sans adversaire : seulement les appuis. */
export const MOUVEMENTS: Record<string, { titre: string, pas?: { f: number, membre: 'piedG' | 'piedD', force?: number, sens?: -1 | 0 | 1 }[] }> = {
  garde: { titre: 'Garde' }, walk: { titre: 'Avancer' }, back: { titre: 'Reculer' },
  dash: { titre: 'Dash avant', pas: [{ f: 1, membre: 'piedD', force: 1, sens: -1 }] }, backdash: { titre: 'Dash arrière', pas: [{ f: 1, membre: 'piedG', force: 1, sens: 1 }] },
  crouch: { titre: 'Accroupi' }, jump: { titre: 'Saut' }, fall: { titre: 'Chute de saut' }, guard: { titre: 'Garde haute' }, lowGuard: { titre: 'Garde basse' }, block: { titre: 'Blocage' }, parry: { titre: 'Parade' },
  airPunch: { titre: 'Poing sauté' }, airKick: { titre: 'Pied sauté' }, throw: { titre: 'Projection' },
  hit: { titre: 'Touché' }, stun: { titre: 'Étourdi' }, pliure: { titre: 'Pliure' }, launch: { titre: 'Projeté' }, down: { titre: 'Au sol', pas: [{ f: 0, membre: 'piedG', force: 1.2, sens: 0 }] }, rise: { titre: 'Relevé' }, ko: { titre: 'KO' }, win: { titre: 'Victoire' },
}
