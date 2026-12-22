// La Colosse : ses propres poses. Deux mètres huit, des bras énormes, un gantelet au bras droit. Elle est lente et très
// ancrée : appuis larges, pieds à plat, buste droit, le poing gauche tendu devant elle tient l'adversaire à distance,
// le gantelet attend armé contre la poitrine. Elle ne sautille pas, elle respire lourdement. Ses coups partent tard,
// traversent tout, et elle encaisse en bougeant à peine.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'

const brut: Pose = {
  pelvis: { pos: [-.03, .9, -.02], yaw: -40, pitch: 3, roll: 0 },
  chest: { twist: -4, bend: 7, lean: 0 },
  head: { yaw: -2, pitch: 7, roll: 0 },
  armL: { space: 'world', hand: [.16, 1.3, .5], elbow: [.7, -.7, -.2], palm: [-.8, -.3, -.5], clav: [2, 3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.24, .16], elbow: [-.7, -.7, -.4], palm: [.8, -.1, .6], clav: [2, 0], fingers: HAND.fist },
  legL: { ball: [.2, 0, .4], yaw: -14, heel: 0 },
  legR: { ball: [-.26, 0, -.4], yaw: -58, heel: 0 },
}
export const garde = attach(brut, 'chest')
// Elle respire : le buste se gonfle, les poings montent d'un rien, puis tout redescend. Les pieds ne bougent pas.
const inspire = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .908, -.026] }, chest: { twist: -3, bend: 5.5, lean: 0 }, armL: { ...brut.armL, hand: [.16, 1.315, .495] } }), 'chest')
const expire = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .888, -.012], pitch: 4 }, chest: { twist: -5, bend: 9, lean: 0 }, armL: { ...brut.armL, hand: [.16, 1.28, .505] } }), 'chest')
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 20, pose: inspire, label: 'inspire', ease: 'flow', shift: { chest: 3, head: 5, armL: 5, armR: 6 } },
    { f: 44, pose: expire, label: 'expire', ease: 'flow', shift: { chest: 3, head: 5, armL: 5, armR: 6 } },
    { f: 60, pose: garde, label: 'garde', ease: 'flow' },
  ],
}

// --- Jab : le poing gauche recule d'un rien puis part droit, l'épaule derrière lui. Lent pour un jab, mais long.
const jabArme = attach(vary(brut, {
  pelvis: { pos: [-.034, .895, -.035], yaw: -36, pitch: 3.5, roll: 0 },
  chest: { twist: 0, bend: 8, lean: 1 },
  armL: { ...brut.armL, hand: [.2, 1.3, .4] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.022, .89, .02], yaw: -52, pitch: 5, roll: 0 },
  chest: { twist: -14, bend: 9, lean: -2 },
  head: { yaw: -10, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.04, 1.42, .86], elbow: [.6, -.75, 0], palm: [-.25, -1, 0], clav: [5, 5], fingers: HAND.fist },
}), 'L', .97)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.018, .886, .045], yaw: -53, pitch: 5.5, roll: 0 }, chest: { twist: -15, bend: 9.5, lean: -2.3 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 7, active: 3, recovery: 12, limb: 'armL', range: .72 },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 7, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 10, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 22, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Le gantelet : elle l'arme loin derrière l'épaule, tout le buste se visse, puis la hanche et l'épaule passent
// devant et le gantelet traverse. Elle reste longtemps sur la fin du coup.
const crossArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .885, -.07], yaw: -54, pitch: 3, roll: 0 },
  chest: { twist: -14, bend: 8, lean: 3 },
  head: { yaw: -8, pitch: 8, roll: 0 },
  armR: { space: 'world', hand: [-.38, 1.3, -.12], elbow: [-.6, -.5, -.7], palm: [.9, -.2, .3], clav: [4, -8], fingers: HAND.fist },
  armL: { ...brut.armL, hand: [.2, 1.26, .42] },
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.012, .87, .08], yaw: 2, pitch: 9, roll: 0 },
  chest: { twist: 24, bend: 13, lean: 3 },
  head: { yaw: 2, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.38, .9], elbow: [-.6, -.75, 0], palm: [.2, -1, 0], clav: [5, 6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.28, 1.2, .16], elbow: [.7, -.7, -.3], palm: [-.9, -.1, -.3], clav: [2, -4], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -18, heel: 40 },
}), 'R', .93)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.006, .862, .11], yaw: 4, pitch: 9.5, roll: 0 }, chest: { twist: 25.5, bend: 14, lean: 3.2 }, legR: { ...brut.legR, yaw: -16, heel: 44 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 13, active: 4, recovery: 21, limb: 'armR', power: true, range: .78 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: crossArme, label: 'armé', ease: 'sine' },
    { f: 13, pose: crossImpact, label: 'impact', ease: { armR: late(1.1), pelvis: lead(1.5), chest: lead(1.3), head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 17, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 38, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Réactions : elle encaisse. La tête tourne, le buste recule à peine, les pieds restent plantés.
const touchHaut = attach(vary(brut, {
  pelvis: { pos: [-.036, .892, -.06], yaw: -44, pitch: -3, roll: 0 },
  chest: { twist: -9, bend: -6, lean: 3 },
  head: { yaw: -22, pitch: -18, roll: 7 },
  armL: { space: 'world', hand: [.26, 1.24, .42], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.34, 1.2, .02], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -4], fingers: HAND.fist },
}), 'chest')
const touchHaut2 = vary(touchHaut, { pelvis: { pos: [-.036, .888, -.07], yaw: -45, pitch: -3.5, roll: 0 }, chest: { twist: -10, bend: -7, lean: 3 }, head: { yaw: -24, pitch: -20, roll: 8 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: touchHaut, label: 'touchée', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 10, pose: touchHaut2, label: 'encaisse', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touchée au ventre : elle se tasse sur le coup, les coudes se referment, puis elle se redresse lentement.
const touchVentre = attach(vary(brut, {
  pelvis: { pos: [-.04, .85, -.09], yaw: -38, pitch: 12, roll: 0 },
  chest: { twist: -3, bend: 24, lean: -2 },
  head: { yaw: -14, pitch: 16, roll: 0 },
  armL: { space: 'world', hand: [.16, 1.1, .32], elbow: [.9, -.4, -.2], palm: [-.8, .3, -.5], clav: [-2, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.16, 1.06, .16], elbow: [-.8, -.5, -.2], palm: [.8, -.1, .4], clav: [-2, 8], fingers: HAND.fist },
}), 'chest')
const touchVentre2 = vary(touchVentre, { pelvis: { pos: [-.04, .842, -.1], yaw: -39, pitch: 13, roll: 0 }, chest: { twist: -3, bend: 25.5, lean: -2 }, head: { yaw: -15, pitch: 18, roll: 0 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: touchVentre, label: 'tassée', ease: 'out', shift: { head: 1 } },
    { f: 12, pose: touchVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 32, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
