// Projeté, au sol, relevé, KO et victoire. Le personnage subit : ni garde ni équilibre à tenir (`react`).
import { HAND, type Pose } from '../src/pose.ts'
import { vary, within } from '../src/kit.ts'
const bras = (p: Pose): Pose => within(within(p, 'L', .94), 'R', .94)   // mains ramenées à portée
import type { Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Projeté (boucle, en l'air) : le corps part en arrière, dos creusé, bras et jambes à la traîne.
const envol: Pose = bras({
  pelvis: { pos: [0, .5, 0], yaw: -30, pitch: -52, roll: 0 },
  chest: { twist: 6, bend: -10, lean: 0 },
  head: { yaw: -20, pitch: -30, roll: 0 },
  armL: { space: 'world', hand: [.36, .98, .36], elbow: [.8, -.3, .1], palm: [0, -.6, .8], clav: [0, -8], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.52, .98, .26], elbow: [-.8, -.3, .1], palm: [0, -.6, .8], clav: [0, -8], fingers: HAND.relaxed },
  legL: { ball: [.16, .63, .64], yaw: 0, heel: -50, knee: [.2, 1, .2] },
  legR: { ball: [-.24, .5, .56], yaw: -10, heel: -40, knee: [-.3, 1, .3] },
})
const envol2 = bras(vary(envol, {
  pelvis: { pos: [0, .5, 0], yaw: -30, pitch: -56, roll: 0 }, chest: { twist: 4, bend: -13, lean: 0 }, head: { yaw: -20, pitch: -36, roll: 0 },
  armL: { ...envol.armL, hand: [.38, 1.02, .38] }, armR: { ...envol.armR, hand: [-.52, 1.03, .3] },
  legL: { ...envol.legL, ball: [.16, .59, .66] }, legR: { ...envol.legR, ball: [-.24, .56, .55] },
}))
export const launch: Move = {
  name: 'launch', loop: true, air: true, react: true,
  keys: [
    { f: 0, pose: envol, label: 'projeté' },
    { f: 12, pose: envol2, label: 'flotte', ease: 'sine', shift: { armL: 2, armR: 3, legL: 2, legR: 3, head: 1 } },
    { f: 24, pose: envol, label: 'projeté', ease: 'sine' },
  ],
}

// --- Au sol (11 images) : le dos touche, les jambes retombent, le corps se retrouve assis, mains au sol.
const choc: Pose = bras({
  pelvis: { pos: [-.03, .27, -.25], yaw: -32, pitch: -46, roll: 0 },
  chest: { twist: 4, bend: 4, lean: 0 },
  head: { yaw: -16, pitch: -30, roll: 0 },
  armL: { space: 'world', hand: [.47, .2, -.28], elbow: [.8, .2, -.4], palm: [0, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.57, .2, -.36], elbow: [-.8, .2, -.3], palm: [0, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.13, 0, .38], yaw: -6, heel: 0, knee: [.2, 1, .3] },
  legR: { ball: [-.24, 0, .4], yaw: -30, heel: 0, knee: [-.75, 1, .3] },
})
export const assis: Pose = bras({
  pelvis: { pos: [-.03, .28, -.22], yaw: -36, pitch: -31, roll: 0 },
  chest: { twist: 0, bend: 21, lean: 0 },
  head: { yaw: -10, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.2, .4, .5], elbow: [.8, -.3, -.5], palm: [-.5, -.8, 0], clav: [2, 12], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.3, .38, .44], elbow: [-.8, -.3, -.5], palm: [.5, -.8, 0], clav: [2, 12], fingers: HAND.relaxed },
  legL: { ball: [.13, 0, .38], yaw: -6, heel: 0, knee: [.2, 1, .3] },
  legR: { ball: [-.24, 0, .4], yaw: -30, heel: 0, knee: [-.75, 1, .3] },
})
const redresse = bras(vary(assis, {
  pelvis: { pos: [-.03, .275, -.235], yaw: -34, pitch: -33, roll: 0 },
  chest: { twist: 2, bend: 18, lean: 0 },
  head: { yaw: -13, pitch: -12, roll: 0 },
  armL: { ...assis.armL, hand: [.42, .62, .12] },
  armR: { ...assis.armR, hand: [-.52, .6, .04] },
}))
export const down: Move = {
  name: 'down', react: true,
  keys: [
    { f: 0, pose: choc, label: 'choc' },
    { f: 6, pose: redresse, label: 'se redresse', ease: 'sine' },
    { f: 11, pose: assis, label: 'assis', ease: 'sine' },
  ],
}

// --- Relevé (13 images) : bascule vers l'avant sur les pieds, le pied arrière se replace, retour en garde.
const bascule = vary(garde, {
  pelvis: { pos: [-.03, .6, -.02], yaw: -38, pitch: 4, roll: 0 },
  chest: { twist: -4, bend: 12, lean: 0 },
  head: { yaw: -8, pitch: 16, roll: 0 },
  legL: { ball: [.13, 0, .38], yaw: -6, heel: 0, knee: [.3, .3, 1] },
  legR: { ball: [-.24, 0, .4], yaw: -30, heel: 20, knee: [-.85, .3, .7] },
})
const leve = vary(bascule, {
  pelvis: { pos: [-.03, .7, .0], yaw: -39, pitch: 8, roll: 0 },
  chest: { twist: -5, bend: 13, lean: 0 },
  legL: { ball: [.13, .04, .37], yaw: -6, heel: 16, knee: [.3, .3, 1] },
  legR: { ball: [-.24, .06, .24], yaw: -34, heel: 30, knee: [-.85, .3, .7] },
})
const remonte = vary(garde, {
  pelvis: { pos: [-.03, .74, -.02], yaw: -40, pitch: 14, roll: 0 },
  chest: { twist: -6, bend: 20, lean: 0 },
  legL: { ball: [.13, .03, .31], yaw: -6, heel: 6, knee: [.22, .1, 1] },
  legR: { ball: [-.21, .04, -.25], yaw: -50, heel: 30, knee: [-.75, .1, .65] },
})
export const rise: Move = {
  name: 'rise', react: true,
  keys: [
    { f: 0, pose: assis, label: 'assis' },
    { f: 6, pose: bascule, label: 'bascule', ease: 'sine' },
    { f: 8, pose: leve, label: 'pousse', ease: 'sine' },
    { f: 11, pose: remonte, label: 'remonte', ease: 'sine' },
    { f: 13, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- KO (110 images) : le coup de trop. La tête part, les genoux lâchent, le corps tombe sur le dos et ne bouge plus.
const sonne = vary(garde, {
  pelvis: { pos: [-.05, .88, -.07], yaw: -46, pitch: -6, roll: 0 },
  chest: { twist: -12, bend: 0, lean: 3 },
  head: { yaw: -24, pitch: -24, roll: 8 },
  armL: { space: 'world', hand: [.26, 1.12, .2], elbow: [.6, -1, -.2], palm: [-1, -.2, 0], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.3, 1.05, -.02], elbow: [-.6, -1, -.3], palm: [1, -.2, 0], clav: [0, -4], fingers: HAND.relaxed },
})
const lache: Pose = bras({
  pelvis: { pos: [-.04, .63, -.14], yaw: -40, pitch: -22, roll: 0 },
  chest: { twist: -6, bend: 4, lean: 2 },
  head: { yaw: -20, pitch: -34, roll: 6 },
  armL: { space: 'world', hand: [.38, .62, .04], elbow: [.7, -.6, -.4], palm: [-.6, -.6, .4], clav: [0, -4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.44, .56, -.12], elbow: [-.7, -.6, -.4], palm: [.6, -.6, .4], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ...garde.legL, heel: 0, knee: [.35, .5, .9] },
  legR: { ball: [-.23, 0, -.02], yaw: -40, heel: 30, knee: [-.7, .2, .7] },
})
const etendu: Pose = bras({
  pelvis: { pos: [-.04, .24, -.42], yaw: -24, pitch: -80, roll: 0 },
  chest: { twist: 4, bend: -4, lean: 0 },
  head: { yaw: -30, pitch: -70, roll: 0 },
  armL: { space: 'world', hand: [.46, .13, -.6], elbow: [.5, .3, -1], palm: [-.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.52, .13, -.76], elbow: [-.3, .2, -1], palm: [.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.2, .2, .52], yaw: 24, heel: -50, knee: [.4, 1, .1] },
  legR: { ball: [-.26, .19, .34], yaw: -24, heel: -40, knee: [-.45, .8, .2] },
})
const rebond = bras(vary(etendu, { armL: { ...etendu.armL, hand: [.46, .2, -.6] }, armR: { ...etendu.armR, hand: [-.52, .2, -.76] }, pelvis: { pos: [-.04, .28, -.41], yaw: -24, pitch: -76, roll: 0 }, head: { yaw: -28, pitch: -58, roll: 0 }, legL: { ...etendu.legL, ball: [.2, .27, .5] }, legR: { ...etendu.legR, ball: [-.26, .25, .32] } }))
const inerte = vary(etendu, { chest: { twist: 4, bend: -3, lean: 0 } })
export const ko: Move = {
  name: 'ko', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: sonne, label: 'sonné', ease: 'out', shift: { chest: 1, pelvis: 1, armL: 3, armR: 3 } },
    { f: 21, pose: lache, label: 'les genoux lâchent', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'in', armR: 'in', legL: 'sine', legR: 'in' }, shift: { armL: 2, armR: 3 } },
    { f: 34, pose: etendu, label: 'au sol', ease: { pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', armR: 'linear', legL: 'in', legR: 'in' }, shift: { head: 1, armL: 2, armR: 3 } },
    { f: 40, pose: rebond, label: 'rebond', ease: 'out' },
    { f: 50, pose: etendu, label: 'étendu', ease: 'sine' },
    { f: 80, pose: inerte, label: 'inerte', ease: 'sine' },
    { f: 110, pose: etendu, label: 'inerte', ease: 'sine' },
  ],
}

// --- Victoire (110 images) : Echo se redresse, se tourne vers la caméra, porte la main à l'oreille
// comme pour écouter le silence, puis reste là, le souffle calme.
const debout = bras({
  pelvis: { pos: [-.02, .99, .02], yaw: -62, pitch: 0, roll: 0 },
  chest: { twist: -8, bend: 3, lean: 0 },
  head: { yaw: -58, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.2, .82, .22], elbow: [.4, -.2, -1], palm: [-.9, 0, -.3], clav: [0, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, .84, -.12], elbow: [-.4, -.2, -1], palm: [.9, 0, .3], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ...garde.legL },
  legR: { ...garde.legR, heel: 0 },
})
const ecoute = bras(vary(debout, {
  pelvis: { pos: [-.03, .985, .0], yaw: -68, pitch: -1, roll: 0 },
  chest: { twist: -10, bend: 1, lean: -3 },
  head: { yaw: -66, pitch: -4, roll: -8 },
  armR: { space: 'world', hand: [-.27, 1.6, -.1], elbow: [-.5, -.5, -.8], palm: [.55, 0, .85], clav: [10, -4], fingers: HAND.open },
}))
const ecoute2 = vary(ecoute, { pelvis: { pos: [-.03, .98, .0], yaw: -68, pitch: -1, roll: 0 }, chest: { twist: -10, bend: 2.4, lean: -3 } })
export const win: Move = {
  name: 'win', pose: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 26, pose: debout, label: 'se redresse', ease: 'sine', shift: { armL: 3, armR: 4, head: 4 } },
    { f: 50, pose: ecoute, label: 'écoute', ease: 'sine', shift: { head: 3 } },
    { f: 80, pose: ecoute2, label: 'souffle', ease: 'sine' },
    { f: 110, pose: ecoute, label: 'écoute', ease: 'sine' },
  ],
}
