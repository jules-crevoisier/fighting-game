// BASTIEN, dit le Dogue (cible du studio, section 6) : ancien champion poids lourd, bloc, économe, las. Garde carrée
// et fermée, gants hauts collés aux joues, coudes rentrés, menton dans la poitrine, pieds à plat. Il ne sautille
// pas : il respire, pèse d'un pied sur l'autre, et bouge le moins possible.
// Écrit pour l'instant sur le squelette du boxeur, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import { serieDe } from './serie.ts'
import { reactionsDe } from './reactions.ts'

const brut: Pose = {
  pelvis: { pos: [-.01, .9, 0], yaw: -34, pitch: 6, roll: 0 },
  chest: { twist: -4, bend: 15, lean: 0 },
  head: { yaw: -2, pitch: 13, roll: 0 },
  armL: { space: 'world', hand: [.13, 1.36, .3], elbow: [.45, -1, -.1], palm: [-.9, -.1, -.3], clav: [5, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.14, 1.37, .2], elbow: [-.4, -1, -.2], palm: [.9, -.1, .3], clav: [5, 2], fingers: HAND.fist },
  legL: { ball: [.16, 0, .28], yaw: -8, heel: 0 },
  legR: { ball: [-.2, 0, -.28], yaw: -46, heel: 6 },
}
export const garde = attach(brut, 'chest')

// L'attente : une longue respiration (les épaules montent, le buste se gonfle), puis le poids passe lentement sur
// le pied arrière et revient. Les gants ne quittent pas les joues.
const [X, Y, Z] = brut.pelvis.pos
const pese = (dx: number, dy: number, dz: number, bend: number, clav: number, tete: number) => attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [X + dx, Y + dy, Z + dz] },
  chest: { ...brut.chest, bend: brut.chest.bend + bend, lean: dx * 60 },
  head: { ...brut.head, pitch: brut.head.pitch + tete, roll: dx * -80 },
  armL: { ...brut.armL, hand: [brut.armL.hand[0] + dx, brut.armL.hand[1] + dy + clav * .004, brut.armL.hand[2] + dz], clav: [5 + clav, 4] },
  armR: { ...brut.armR, hand: [brut.armR.hand[0] + dx, brut.armR.hand[1] + dy + clav * .004, brut.armR.hand[2] + dz], clav: [5 + clav, 2] },
}), 'chest')
const retard = { chest: 2, head: 5, armL: 3, armR: 4 }
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 22, pose: pese(0, .012, 0, -3, 4, -2), label: 'inspire', ease: 'flow', shift: retard },
    { f: 44, pose: pese(-.012, -.012, -.035, 1.5, 0, 1.5), label: 'pèse arrière', ease: 'flow', shift: retard },
    { f: 66, pose: pese(-.006, .008, -.02, -2, 3, -1), label: 'inspire', ease: 'flow', shift: retard },
    { f: 88, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
const serie = serieDe(brut, garde, { vitesse: 1.3 })
export const { walk } = serie
// Il encaisse sans céder : la tête part, le bloc bouge à peine.
export const { hitHautFort, hitVentreFort } = reactionsDe(brut, garde, { recul: .55, cambre: .6, bas: .6, plie: .8, serre: false })
