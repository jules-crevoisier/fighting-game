// En l'air : saut, chute, coups aériens. Le moteur porte le corps (hauteur ajoutée par le jeu) :
// les clips sont « suspendus », sans trajectoire. Saut : 22 images jusqu'au sommet ; chute : 23.
import { HAND } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

/** Pose de vol : jambes regroupées, garde tenue. Départ et retour de tous les coups aériens. */
export const vol = vary(garde, {
  pelvis: { pos: [0, 1.0, 0], yaw: -36, pitch: 9, roll: 0 },
  chest: { twist: -6, bend: 13, lean: 0 },
  head: { yaw: -8, pitch: 6, roll: 0 },
  legL: { ball: [.12, .46, .24], yaw: -4, heel: 42, knee: [.2, .35, 1] },
  legR: { ball: [-.17, .5, -.2], yaw: -30, heel: 55, knee: [-.5, .25, .8] },
})
const appel = vary(garde, {
  pelvis: { pos: [-.03, .93, 0], yaw: -40, pitch: 3, roll: 0 },
  chest: { twist: -6, bend: 8, lean: 0 },
  legL: { ...garde.legL, heel: 28 }, legR: { ...garde.legR, heel: 36 },
})
const detente = vary(garde, {
  pelvis: { pos: [-.01, 1.02, 0], yaw: -38, pitch: 0, roll: 0 },
  chest: { twist: -6, bend: 4, lean: 0 },
  head: { yaw: -8, pitch: 4, roll: 0 },
  legL: { ball: [.1, .1, .2], yaw: -4, heel: 62, knee: [.2, .1, 1] },
  legR: { ball: [-.16, .13, -.17], yaw: -40, heel: 66, knee: [-.6, .1, .8] },
})
export const jump: Move = {
  name: 'jump', air: true,
  keys: [
    { f: 0, pose: appel, label: 'appel' },
    { f: 5, pose: detente, label: 'détente', ease: 'out' },
    { f: 22, pose: vol, label: 'sommet', ease: 'sine', shift: { armL: 2, armR: 3, head: 1 } },
  ],
}
const tendu = vary(garde, {
  pelvis: { pos: [-.02, .99, 0], yaw: -39, pitch: 4, roll: 0 },
  chest: { twist: -6, bend: 9, lean: 0 },
  legL: { ball: [.13, .09, .29], yaw: -6, heel: 30, knee: [.22, .1, 1] },
  legR: { ball: [-.2, .1, -.23], yaw: -48, heel: 40, knee: [-.75, .1, .65] },
})
const reception = vary(garde, {
  pelvis: { pos: [-.03, .86, .0], yaw: -40, pitch: 8, roll: 0 },
  chest: { twist: -6, bend: 17, lean: 0 },
  legR: { ...garde.legR, heel: 22 },
})
export const fall: Move = {
  name: 'fall', air: true,
  keys: [
    { f: 0, pose: vol, label: 'sommet' },
    { f: 15, pose: tendu, label: 'jambes tendues', ease: 'sine' },
    { f: 23, pose: reception, label: 'réception', ease: 'sine' },
  ],
}

// --- Coup de poing aérien : direct plongeant du bras arrière, la jambe arrière part en contrepoids.
const apMonde = extend(vary(vol, {
  pelvis: { pos: [0, 1.0, .02], yaw: -4, pitch: 16, roll: 0 },
  chest: { twist: 22, bend: 20, lean: 3 },
  head: { yaw: 3, pitch: 14, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.16, .7], elbow: [-.5, -.5, 0], palm: [.2, -1, 0], clav: [14, 24], fingers: HAND.fist },
  armL: { space: 'world', hand: [.17, 1.42, .14], elbow: [.5, -1, -.3], palm: [-1, -.1, -.3], clav: [10, -4], fingers: HAND.fist },
  legL: { ball: [.12, .5, .3], yaw: 0, heel: 40, knee: [.2, .5, 1] },
  legR: { ball: [-.2, .42, -.5], yaw: -20, heel: 70, knee: [-.4, -.2, .9] },
}), 'R', .975)
const apImpact = attach(apMonde, 'chest', 'L')
const apTenue = vary(apImpact, { pelvis: { pos: [0, 1.0, .03], yaw: -2, pitch: 17, roll: 0 }, chest: { twist: 23.5, bend: 21, lean: 3 } })
export const airPunch: Move = {
  name: 'airPunch', air: true,
  data: { startup: 4, active: 4, recovery: 7, limb: 'armR' },
  keys: [
    { f: 0, pose: vol, label: 'vol' },
    { f: 4, pose: apImpact, label: 'impact', ease: { armR: late(1.2), pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 7, pose: apTenue, label: 'tenue', ease: 'out' },
    { f: 15, pose: vol, label: 'vol', ease: 'sine' },
  ],
}

// --- Coup de pied aérien : jambe arrière tendue vers l'avant et le bas, l'autre repliée dessous, buste en arrière.
const akImpact = vary(vol, {
  pelvis: { pos: [0, 1.02, -.04], yaw: 26, pitch: -12, roll: -12 },
  chest: { twist: -24, bend: 16, lean: 6 },
  head: { yaw: 4, pitch: 8, roll: 0 },
  legR: { ball: [.0, .64, .8], yaw: 14, heel: 26, toe: 0, knee: [-.3, 1, .3] },
  legL: { ball: [.14, .66, .08], yaw: 20, heel: 55, knee: [.6, .3, 1] },
})
const akTenue = vary(akImpact, { pelvis: { pos: [0, 1.02, -.035], yaw: 29, pitch: -12, roll: -12 }, legR: { ...akImpact.legR, ball: [.015, .625, .805] } })
export const airKick: Move = {
  name: 'airKick', air: true,
  data: { startup: 6, active: 6, recovery: 10, limb: 'legR' },
  keys: [
    { f: 0, pose: vol, label: 'vol' },
    { f: 6, pose: akImpact, label: 'impact', ease: { legR: late(1.15), pelvis: lead(1.15), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' } },
    { f: 11, pose: akTenue, label: 'tenue', ease: 'out' },
    { f: 22, pose: vol, label: 'vol', ease: 'sine' },
  ],
}
