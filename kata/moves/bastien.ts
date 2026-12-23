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

// --- Victoire : las, mais immense. Il avance le pied et s'ouvre de trois quarts, ramasse le bord de son peignoir,
// l'emmène loin derrière lui, buste ouvert, puis le rejette sur l'épaule : tout le poids retombe. Pose finale : un
// coude haut et détaché, main accrochée au revers, l'autre gant pendu loin de la cuisse, jambes larges, menton levé.
type V3 = [number, number, number]
const PG = (z: number, y: number, yaw: number, heel = 0) => ({ ...brut.legL, ball: [.2, y, z] as V3, yaw, heel })
const debout = (p: Partial<Pose>) => attach(vary(brut, { legL: PG(.5, 0, -36), legR: { ...brut.legR, yaw: -84, heel: 0 }, ...p }), 'chest')
const gantG = (y: number, z: number, x = .02) => ({ space: 'world' as const, hand: [x, y, z] as V3, elbow: [.4, -.3, .6] as V3, palm: [-.6, 0, -.6] as V3, clav: [0, -3] as [number, number], fingers: HAND.fist })
const vLeve = debout({
  pelvis: { pos: [-.02, .87, .03], yaw: -58, pitch: 4, roll: 0 }, chest: { twist: -7, bend: 10, lean: 0 }, head: { yaw: -6, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.2, 1.12, .4], elbow: [.6, -.6, -.4], palm: [-.8, -.2, -.4], clav: [0, -2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.22, 1.1, .14], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist },
  legL: PG(.44, .05, -20, 10), legR: { ...brut.legR, yaw: -64, heel: 4 },
})
const vRedresse = debout({
  pelvis: { pos: [-.02, .885, .06], yaw: -70, pitch: 3, roll: 0 }, chest: { twist: -6, bend: 6, lean: 0 }, head: { yaw: -14, pitch: 8, roll: 0 },
  armL: gantG(1.0, .42, .08),
  armR: { space: 'world', hand: [-.2, 1.0, -.12], elbow: [-.3, -.6, -.8], palm: [.6, -.2, .6], clav: [0, -2], fingers: HAND.fist },
})
const vRamasse = debout({
  pelvis: { pos: [-.02, .88, .05], yaw: -74, pitch: 6, roll: -3 }, chest: { twist: -2, bend: 9, lean: -6 }, head: { yaw: -40, pitch: 16, roll: 0 },
  armL: gantG(.92, .46, .04),
  armR: { space: 'world', hand: [-.16, .86, -.3], elbow: [-.2, -.3, -1], palm: [.6, 0, .6], clav: [-2, -2], fingers: HAND.fist },
})
const vElan = debout({
  pelvis: { pos: [-.02, .885, .02], yaw: -84, pitch: 1, roll: -4 }, chest: { twist: -22, bend: 0, lean: -8 }, head: { yaw: -52, pitch: 6, roll: 0 },
  armL: gantG(.96, .5, .02),
  armR: { space: 'world', hand: [.08, 1.1, -.53], elbow: [.2, -.3, -1], palm: [.8, 0, .4], clav: [-6, 2], fingers: HAND.fist },
})
const vJette = debout({
  pelvis: { pos: [-.02, .89, .07], yaw: -76, pitch: 0, roll: 2 }, chest: { twist: 0, bend: -2, lean: 3 }, head: { yaw: -16, pitch: 0, roll: 0 },
  armL: gantG(.98, .5, .02),
  armR: { space: 'world', hand: [-.14, 1.46, .05], elbow: [-.3, .7, -1], palm: [.9, -.2, .1], clav: [10, 6], fingers: HAND.fist },
})
const vRetombe = debout({
  pelvis: { pos: [-.02, .865, .08], yaw: -76, pitch: 2, roll: 1 }, chest: { twist: -2, bend: 5, lean: 1 }, head: { yaw: -14, pitch: 8, roll: 0 },
  armL: gantG(.93, .5, .02),
  armR: { space: 'world', hand: [-.14, 1.38, .05], elbow: [-.3, .55, -1], palm: [.9, -.2, .1], clav: [6, 4], fingers: HAND.fist },
})
const vMenton = debout({
  pelvis: { pos: [-.02, .895, .07], yaw: -76, pitch: -1, roll: 0 }, chest: { twist: -3, bend: -4, lean: 0 }, head: { yaw: -18, pitch: -13, roll: 0 },
  armL: gantG(.97, .5, .02),
  armR: { space: 'world', hand: [-.14, 1.41, .04], elbow: [-.3, .75, -1], palm: [.9, -.2, .1], clav: [8, 5], fingers: HAND.fist },
})
const vMenton2 = vary(vMenton, { pelvis: { ...vMenton.pelvis, pos: [-.02, .887, .07] }, chest: { twist: -3, bend: -2, lean: 0 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'], visage: [{ nom: 'effort', de: 52, a: 74 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.2, .03, .38], heel: 12 } }), 'chest'), label: 'décolle', ease: 'sine' },
    { f: 10, pose: vLeve, label: 'avance le pied', ease: 'sine' },
    { f: 16, pose: vary(vRedresse, { pelvis: { ...vRedresse.pelvis, pos: [-.02, .885, .05], yaw: -64 }, legL: PG(.5, .025, -36, 0) }), label: 'pose le pied', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 22, pose: vRedresse, label: 'se redresse', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 40, pose: vRamasse, label: 'ramasse le peignoir', ease: 'inOut', shift: { head: 2 } },
    { f: 54, pose: vElan, label: 'élan', ease: 'inOut', shift: { head: 2 } },
    { f: 60, pose: debout({ pelvis: { pos: [-.02, .89, .05], yaw: -80, pitch: 0, roll: -1 }, chest: { twist: -10, bend: -1, lean: -2 }, head: { yaw: -40, pitch: 3, roll: 0 }, armL: gantG(.97, .5, .02),
      armR: { space: 'world', hand: [-.14, 1.22, -.3], elbow: [-.3, .1, -1], palm: [.85, -.05, .35], clav: [2, 4], fingers: HAND.fist } }), label: 'remonte', ease: 'sine' },
    { f: 67, pose: vJette, label: 'sur l\'épaule', ease: 'sine', shift: { head: 3, armL: 2 } },
    { f: 75, pose: vRetombe, label: 'le poids retombe', ease: 'sine', shift: { armL: 3 } },
    { f: 100, pose: vMenton, label: 'menton levé', ease: 'inOut', shift: { head: 5 } },
    { f: 136, pose: vMenton2, label: 'respire', ease: 'sine' },
    { f: 172, pose: vMenton, label: 'menton levé', ease: 'sine' },
  ],
}

// --- Entrée : il est déjà là, peignoir sur l'épaule, menton levé. Il laisse glisser le peignoir derrière lui d'un
// revers de bras, roule la nuque, ramène le pied et monte ses gants l'un après l'autre : le bloc se ferme.
const eJette = debout({
  pelvis: { pos: [-.02, .89, .04], yaw: -82, pitch: 0, roll: -3 }, chest: { twist: -18, bend: -1, lean: -6 }, head: { yaw: -46, pitch: 2, roll: 0 },
  armL: gantG(.97, .5, .02),
  armR: { space: 'world', hand: [.08, 1.1, -.5], elbow: [.2, -.3, -1], palm: [.8, 0, .4], clav: [-6, 0], fingers: HAND.relaxed },
})
const eNuque = debout({
  pelvis: { pos: [-.02, .875, .06], yaw: -72, pitch: 2, roll: 0 }, chest: { twist: -6, bend: 4, lean: 3 }, head: { yaw: -30, pitch: 14, roll: -12 },
  armL: gantG(.95, .48, .04),
  armR: { space: 'world', hand: [-.22, .95, -.2], elbow: [-.3, -.5, -1], palm: [.6, -.2, .6], clav: [0, -3], fingers: HAND.fist },
})
const eNuque2 = vary(eNuque, { head: { yaw: -16, pitch: 6, roll: 10 }, pelvis: { pos: [-.02, .87, .07], yaw: -72, pitch: 2, roll: 0 } })
const eGauche = attach(vary(brut, {
  pelvis: { pos: [-.02, .87, .02], yaw: -58, pitch: 5, roll: 0 }, chest: { twist: -8, bend: 10, lean: 0 }, head: { yaw: 0, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.24, 1.0, .0], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist },
  legL: PG(.44, .04, -20, 8),
}), 'chest')
const eBloc = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .825, 0] }, chest: { twist: -8, bend: 15.5, lean: 0 } }), 'chest')
export const intro: Move = {
  name: 'intro', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: vMenton, label: 'attend' },
    { f: 30, pose: vMenton2, label: 'respire', ease: 'sine' },
    { f: 44, pose: vRetombe, label: 'prend le peignoir', ease: 'sine' },
    { f: 58, pose: eJette, label: 'le laisse tomber', ease: 'inOut', shift: { head: 2 } },
    { f: 78, pose: eNuque, label: 'roule la nuque', ease: 'sine', shift: { head: 3 } },
    { f: 96, pose: eNuque2, label: 'nuque', ease: 'sine' },
    { f: 99, pose: vary(eNuque2, { legL: PG(.5, .03, -36, 0), pelvis: { pos: [-.02, .865, .07], yaw: -70, pitch: 2, roll: 0 } }), label: 'décolle', offBalance: true, ease: 'sine' },
    { f: 106, pose: eGauche, label: 'ramène le pied, gant avant', offBalance: true, ease: 'sine' },
    { f: 112, pose: attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .86, .01] }, legL: { ...brut.legL, ball: [.2, .025, .38] }, armR: { space: 'world', hand: [-.22, 1.1, .1], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist } }), 'chest'), label: 'pose le pied', offBalance: true, ease: 'sine' },
    { f: 122, pose: eBloc, label: 'le bloc se ferme', ease: 'sine', shift: { head: 2 } },
    { f: 140, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
