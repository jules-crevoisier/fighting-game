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
  pelvis: { pos: [-.02, .855, 0], yaw: -52, pitch: 6, roll: 0 },
  chest: { twist: -8, bend: 14, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { space: 'world', hand: [.2, 1.24, .4], elbow: [.6, -.9, -.1], palm: [-.9, -.1, -.3], clav: [5, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.2, .16], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [5, 2], fingers: HAND.fist },
  legL: { ball: [.2, 0, .38], yaw: -10, heel: 0 },
  legR: { ball: [-.27, 0, -.38], yaw: -56, heel: 6 },
}
export const garde = attach(brut, 'chest')

// L'attente : une longue respiration (les épaules montent, le buste se gonfle), puis le poids passe lentement sur
// le pied arrière et revient. Les gants ne quittent pas les joues.
const [X, Y, Z] = brut.pelvis.pos
const pese = (dx: number, dy: number, dz: number, bend: number, clav: number, tete: number, talonL = 0, talonR = 0) => attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [X + dx, Y + dy, Z + dz], roll: dx * 60 },
  chest: { ...brut.chest, bend: brut.chest.bend + bend, lean: dx * -80 },
  head: { ...brut.head, pitch: brut.head.pitch + tete, roll: dx * 60 },
  armL: { ...brut.armL, hand: [brut.armL.hand[0] + dx, brut.armL.hand[1] + dy + clav * .005, brut.armL.hand[2] + dz], clav: [5 + clav, 4] },
  armR: { ...brut.armR, hand: [brut.armR.hand[0] + dx, brut.armR.hand[1] + dy + clav * .005, brut.armR.hand[2] + dz], clav: [5 + clav, 2] },
  legL: { ...brut.legL, heel: brut.legL.heel + talonL }, legR: { ...brut.legR, heel: brut.legR.heel + talonR },
}), 'chest')
const retard = { chest: 2, head: 5, armL: 3, armR: 4 }
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 24, pose: pese(.01, .03, .01, -7, 9, -5), label: 'inspire', ease: 'flow', shift: retard },
    { f: 46, pose: pese(-.03, -.03, -.07, 3, -2, 3, 16, 0), label: 'pèse arrière', ease: 'flow', shift: retard },
    { f: 68, pose: pese(0, .025, 0, -6, 8, -4), label: 'inspire', ease: 'flow', shift: retard },
    { f: 90, pose: pese(.03, -.03, .07, 4, -2, 3, 0, 18), label: 'pèse avant', ease: 'flow', shift: retard },
    { f: 112, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
const serie = serieDe(brut, garde, { vitesse: 1.1, quart: 6, leve: .035, ecrase: .075, rase: true })   // pas courts qui écrasent, le pied ne quitte presque pas le sol
export const { walk, back } = serie
// Il encaisse sans céder : la tête part, le bloc bouge à peine.
export const { hitHautFort } = reactionsDe(brut, garde, { recul: 1.25, cambre: .55, bas: .7, serre: false, pied: 0, cede: 1.2, epaules: 1, visse: .3 })
export const { hitVentreFort } = reactionsDe(brut, garde, { recul: .6, cambre: .5, bas: .6, plie: .8, serre: false, pied: 0, cede: 1.2, epaules: 1, visse: .8 })

// --- Victoire : pas un geste de trop. Il se redresse de toute sa taille, ramasse le bord de son peignoir, le
// rejette sur l'épaule d'un geste lourd, puis lève le menton vers le perdant. La pose finale est un bloc debout.
const debout = (p: Partial<Pose>) => attach(vary(brut, { legL: { ...brut.legL, yaw: -24, heel: 0 }, legR: { ...brut.legR, yaw: -66, heel: 0 }, ...p }), 'chest')
const vRedresse = debout({
  pelvis: { pos: [-.02, .93, 0], yaw: -56, pitch: 3, roll: 0 }, chest: { twist: -6, bend: 7, lean: 0 }, head: { yaw: -8, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.22, 1.0, .3], elbow: [.6, -.6, -.4], palm: [-.8, -.2, -.4], clav: [0, -2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, 1.0, .06], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist },
})
const vRamasse = debout({
  pelvis: { pos: [-.02, .95, -.01], yaw: -62, pitch: 4, roll: -2 }, chest: { twist: -2, bend: 6, lean: -4 }, head: { yaw: -30, pitch: 14, roll: 0 },
  armL: { space: 'world', hand: [.2, .86, .2], elbow: [.6, -.3, -.6], palm: [-.8, 0, -.4], clav: [0, -3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.34, .92, -.12], elbow: [-.6, -.2, -.8], palm: [.6, 0, .6], clav: [-2, -2], fingers: HAND.fist },
})
const vEpaule = debout({
  pelvis: { pos: [-.02, .965, -.01], yaw: -60, pitch: 1, roll: 1 }, chest: { twist: -8, bend: 0, lean: 2 }, head: { yaw: -10, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.2, .84, .14], elbow: [.6, -.3, -.6], palm: [-.8, 0, -.4], clav: [0, -3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.47, -.13], elbow: [-1, -.4, .2], palm: [.8, -.2, -.1], clav: [8, 4], fingers: HAND.fist },
})
const vMenton = debout({
  pelvis: { pos: [-.02, .97, -.02], yaw: -60, pitch: -1, roll: 0 }, chest: { twist: -8, bend: -3, lean: 0 }, head: { yaw: -6, pitch: -12, roll: 0 },
  armL: { space: 'world', hand: [.2, .83, .1], elbow: [.6, -.3, -.6], palm: [-.8, 0, -.4], clav: [0, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.46, -.15], elbow: [-1, -.5, .2], palm: [.8, -.2, -.1], clav: [6, 4], fingers: HAND.fist },
})
const vMenton2 = vary(vMenton, { pelvis: { ...vMenton.pelvis, pos: [-.02, .962, -.02] }, chest: { twist: -8, bend: -1, lean: 0 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'], visage: [{ nom: 'effort', de: 50, a: 60 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 24, pose: vRedresse, label: 'se redresse', ease: 'sine', shift: { armL: 4, armR: 2, head: 3 } },
    { f: 44, pose: vRamasse, label: 'ramasse le peignoir', ease: 'inOut', shift: { head: 2 } },
    { f: 58, pose: vEpaule, label: 'sur l\'épaule', ease: 'inOut', shift: { head: 3 } },
    { f: 66, pose: vEpaule, label: 'tenu' },
    { f: 92, pose: vMenton, label: 'menton levé', ease: 'inOut', shift: { head: 5 } },
    { f: 128, pose: vMenton2, label: 'respire', ease: 'sine' },
    { f: 164, pose: vMenton, label: 'menton levé', ease: 'sine' },
  ],
}
