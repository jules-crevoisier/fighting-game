// Le Boxeur : ses propres poses. Boxe anglaise, debout et souple sur la plante des pieds, appuis plus serrés que
// la Bagarreuse, les deux poings hauts près du menton, menton rentré. Il rebondit en permanence, ses coups sont
// courts, droits et reviennent tout de suite en garde.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'

const brut: Pose = {
  pelvis: { pos: [-.02, .93, -.01], yaw: -42, pitch: 4, roll: 0 },
  chest: { twist: -6, bend: 10, lean: 0 },
  head: { yaw: -2, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.42, .38], elbow: [.5, -.9, -.2], palm: [-.9, -.1, -.3], clav: [3, 3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.13, 1.35, .17], elbow: [-.35, -1, -.35], palm: [.8, -.1, .6], clav: [4, 0], fingers: HAND.fist },
  legL: { ball: [.12, 0, .34], yaw: -10, heel: 8 },
  legR: { ball: [-.17, 0, -.34], yaw: -55, heel: 30 },
}
export const garde = attach(brut, 'chest')
// Le rebond : le poids passe sur l'avant, remonte, passe sur l'arrière, sans jamais poser les talons.
const avant = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.016, .905, .008], pitch: 6 }, chest: { twist: -7, bend: 11, lean: 0 }, legL: { ...brut.legL, heel: 4 }, legR: { ...brut.legR, heel: 36 } }), 'chest')
const haut = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .942, -.012] }, chest: { twist: -5, bend: 9, lean: 0 }, legL: { ...brut.legL, heel: 12 }, legR: { ...brut.legR, heel: 34 } }), 'chest')
const arriere = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.024, .908, -.03], pitch: 4 }, chest: { twist: -5, bend: 11, lean: 0 }, legL: { ...brut.legL, heel: 14 }, legR: { ...brut.legR, heel: 22 } }), 'chest')
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: avant, label: 'appui avant', ease: 'flow', shift: { chest: 1, head: 2, armL: 2, armR: 3 } },
    { f: 16, pose: haut, label: 'rebond', ease: 'flow', shift: { chest: 1, head: 2, armL: 2, armR: 3 } },
    { f: 24, pose: arriere, label: 'appui arrière', ease: 'flow', shift: { chest: 1, head: 2, armL: 2, armR: 3 } },
    { f: 32, pose: garde, label: 'garde', ease: 'flow' },
  ],
}

// --- Jab : il part de la garde haute sans prévenir. L'épaule avant monte couvrir le menton, le poing sort droit
// et revient par le même chemin.
const jabArme = attach(vary(brut, {
  pelvis: { pos: [-.022, .922, -.018], yaw: -39, pitch: 5, roll: 0 },
  chest: { twist: -3, bend: 11, lean: 1 },
  armL: { ...brut.armL, hand: [.15, 1.4, .28] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.012, .905, .015], yaw: -54, pitch: 8, roll: 0 },
  chest: { twist: -22, bend: 15, lean: -3 },
  head: { yaw: -12, pitch: 11, roll: 0 },
  armL: { space: 'world', hand: [.02, 1.46, .88], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [5, 5], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 36 },
}), 'L', .97)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.009, .901, .035], yaw: -54.5, pitch: 8.5, roll: 0 }, chest: { twist: -22.5, bend: 15.5, lean: -3.2 }, legR: { ...brut.legR, heel: 40 } })
// Il ne retient pas son jab : après le contact l'épaule continue de passer avant qu'il ne revienne.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.004, .892, .08], yaw: -55, pitch: 10, roll: 0 }, chest: { twist: -23, bend: 18, lean: -4 }, head: { yaw: -18, pitch: 12, roll: 0 }, legR: { ...brut.legR, heel: 46 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 12, limb: 'armL', range: .74 },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 1, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 4, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 9, pose: jabTraverse, label: 'traverse', ease: 'out' },
    { f: 19, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Direct du bras arrière : la hanche et l'épaule arrière passent devant, le talon arrière se décolle et
// pivote, le poing avant reste collé au menton. Pas de grand élan : toute la force vient de la rotation.
const crossArme = attach(vary(brut, {
  pelvis: { pos: [-.032, .905, -.06], yaw: -56, pitch: 5, roll: 0 },
  chest: { twist: -16, bend: 12, lean: 4 },
  head: { yaw: -7, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.28, 1.34, -.08], elbow: [-.6, -.7, -.5], palm: [.9, -.2, .3], clav: [4, -5], fingers: HAND.fist },
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.008, .875, .08], yaw: 10, pitch: 13, roll: 0 },
  chest: { twist: 29, bend: 18, lean: 4 },
  head: { yaw: 2, pitch: 11, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.4, .94], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [5, 5], fingers: HAND.fist },
  armL: { space: 'world', hand: [.2, 1.4, .2], elbow: [.5, -.9, -.3], palm: [-.9, -.1, -.3], clav: [3, -3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -8, heel: 62 },
}), 'R', .97)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.007, .872, .098], yaw: 10.7, pitch: 13.3, roll: 0 }, chest: { twist: 30, bend: 19, lean: 4.2 }, legR: { ...brut.legR, yaw: -7, heel: 64 } })
const crossTraverse = vary(crossImpact, { pelvis: { pos: [-.002, .858, .16], yaw: 15, pitch: 16, roll: 0 }, chest: { twist: 33, bend: 22, lean: 5 }, legR: { ...brut.legR, yaw: -3, heel: 70 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 7, active: 3, recovery: 17, limb: 'armR', power: true, range: .76 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: crossArme, label: 'élan', ease: 'sine' },
    { f: 7, pose: crossImpact, label: 'impact', ease: { armR: late(1.35), pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 9, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 13, pose: crossTraverse, label: 'traverse', ease: 'out' },
    { f: 27, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Réactions : la silhouette change d'un coup avec le contact, puis il revient en garde.
// Touché en haut : la tête part, le buste est rejeté en arrière, la garde s'ouvre.
const touchHaut = attach(vary(brut, {
  pelvis: { pos: [-.045, .9, -.13], yaw: -52, pitch: -11, roll: 0 },
  chest: { twist: -16, bend: -18, lean: 6 },
  head: { yaw: -30, pitch: -34, roll: 12 },
  armL: { space: 'world', hand: [.32, 1.26, .32], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.4, 1.28, -.12], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 8 },
}), 'chest')
const touchHaut2 = vary(touchHaut, { pelvis: { pos: [-.045, .894, -.148], yaw: -53, pitch: -12, roll: 0 }, chest: { twist: -17, bend: -19.5, lean: 6 }, head: { yaw: -32, pitch: -37, roll: 13 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchHaut, label: 'touché', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 8, pose: touchHaut2, label: 'encaisse', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touché au ventre : plié autour du coup, coudes qui se referment sur les côtes, talons décollés.
const touchVentre = attach(vary(brut, {
  pelvis: { pos: [-.04, .83, -.14], yaw: -40, pitch: 20, roll: 0 },
  chest: { twist: -4, bend: 38, lean: -3 },
  head: { yaw: -6, pitch: 26, roll: 0 },
  armL: { space: 'world', hand: [.12, 1.04, .22], elbow: [.9, -.4, -.2], palm: [-.8, .3, -.5], clav: [-2, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.12, 1.0, .12], elbow: [-.7, -.6, -.2], palm: [.8, -.1, .4], clav: [-2, 10], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 20 },
  legR: { ...brut.legR, heel: 38 },
}), 'chest')
const touchVentre2 = vary(touchVentre, { pelvis: { pos: [-.04, .82, -.155], yaw: -41, pitch: 21.5, roll: 0 }, chest: { twist: -4, bend: 40, lean: -3 }, head: { yaw: -6, pitch: 29, roll: 0 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchVentre, label: 'plié', ease: 'out', shift: { head: 1 } },
    { f: 10, pose: touchVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 28, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
