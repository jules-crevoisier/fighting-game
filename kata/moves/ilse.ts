// ILSE, dite la Murène (cible du studio, section 6) : docker, cogneuse, sèche et large d'épaules. Sa garde est une
// longue ligne oblique : poids sur la jambe arrière, hanches en avant, épaules en retrait, main avant basse et
// molle qui ondule comme la tête d'une murène, menton rentré, tête penchée. Elle ne sautille pas : elle ondule.
// Écrite pour l'instant sur le squelette de la bagarreuse, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import { serieDe } from './serie.ts'
import { reactionsDe } from './reactions.ts'

type V3 = [number, number, number]
const brut: Pose = {
  pelvis: { pos: [-.03, .855, -.05], yaw: -54, pitch: -2, roll: 0 },
  chest: { twist: -7, bend: 3, lean: 5 },
  head: { yaw: -4, pitch: 9, roll: 6 },
  armL: { space: 'world', hand: [.2, .96, .36], elbow: [.6, -.5, -.5], palm: [-.8, -.4, -.4], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.17, 1.33, .08], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ball: [.14, 0, .46], yaw: -8, heel: 0 },
  legR: { ball: [-.2, 0, -.46], yaw: -64, heel: 18 },
}
export const garde = attach(brut, 'chest')

// L'attente : une ondulation lente en huit. Le bassin glisse vers l'avant et sur le côté, les épaules partent à
// l'opposé avec un temps de retard, la tête reste sur l'adversaire, la main avant dessine une boucle molle.
const [X, Y, Z] = brut.pelvis.pos
const onde = (dx: number, dy: number, dz: number, twist: number, lean: number, main: V3, roll: number, talon = 0) => attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [X + dx, Y + dy, Z + dz], roll: 0 },
  chest: { twist: brut.chest.twist - twist, bend: brut.chest.bend + dy * -40, lean: brut.chest.lean + lean },
  head: { ...brut.head, roll: brut.head.roll + roll, yaw: brut.head.yaw },
  armL: { ...brut.armL, hand: [brut.armL.hand[0] + dx + main[0], brut.armL.hand[1] + dy + main[1], brut.armL.hand[2] + dz + main[2]] },
  armR: { ...brut.armR, hand: [brut.armR.hand[0] + dx * .8, brut.armR.hand[1] + dy, brut.armR.hand[2] + dz * .8] },
  legR: { ...brut.legR, heel: brut.legR.heel + talon },
}), 'chest')
const retard = { chest: 2, head: 4, armL: 5, armR: 3 }
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 14, pose: onde(.035, -.04, .075, 4, -7, [.03, .07, .05], -6, 14), label: 'glisse avant', ease: 'flow', shift: retard },
    { f: 28, pose: onde(.01, -.006, .03, 0, 0, [.04, -.03, .04], 0, 6), label: 'remonte', ease: 'flow', shift: retard },
    { f: 42, pose: onde(-.03, -.03, -.045, -4, 7, [-.03, -.07, 0], 6), label: 'glisse arrière', ease: 'flow', shift: retard },
    { f: 56, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
const serie = serieDe(brut, garde, { vitesse: 1.7, quart: 5, leve: .05, ondule: .045, rase: true })   // elle glisse en crabe, le bassin ondule
export const { walk, back } = serie
// Elle encaisse en roulant avec le coup : grand rejet, grand recul.
export const { hitHautFort, hitVentreFort } = reactionsDe(brut, garde, { recul: .35, bas: 1.2, cambre: 1.04, visse: .6, pied: .16 })
