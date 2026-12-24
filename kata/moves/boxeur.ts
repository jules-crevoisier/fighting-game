// Le Boxeur : ses propres poses. Boxe anglaise, debout et souple sur la plante des pieds, appuis plus serrés que
// la Bagarreuse, les deux poings hauts près du menton, menton rentré. Il rebondit en permanence, ses coups sont
// courts, droits et reviennent tout de suite en garde.
import { HAND, type Pose } from '../src/pose.ts'
import { reactionsDe } from './reactions.ts'
import { priseSubi } from './prises.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { rebondDe } from './rebond.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { couche, ko as chuteKo, projection } from './projection.ts'
import { dashDe } from './elan.ts'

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
export const attente: Move = rebondDe(brut, { temps: 9, bas: .05, haut: .03, pendule: .04, roulis: .01, epaules: 4, talons: 16, mains: .025 })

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
}), 'L', .99)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.009, .901, .035], yaw: -54.5, pitch: 8.5, roll: 0 }, chest: { twist: -22.5, bend: 15.5, lean: -3.2 }, legR: { ...brut.legR, heel: 40 } })
// Il ne retient pas son jab : après le contact l'épaule continue de passer avant qu'il ne revienne.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.004, .892, .08], yaw: -55, pitch: 10, roll: 0 }, chest: { twist: -23, bend: 18, lean: -4 }, head: { yaw: -18, pitch: 12, roll: 0 }, legR: { ...brut.legR, heel: 46 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 12, limb: 'armL', range: .74, straight: true },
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
  legL: { ...brut.legL, ball: [.12, .07, 0.3] },   // le pied avant se lève : pas d'approche
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.008, .875, .08], yaw: 10, pitch: 13, roll: 0 },
  chest: { twist: 29, bend: 18, lean: 4 },
  head: { yaw: 2, pitch: 11, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.4, .94], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [5, 5], fingers: HAND.fist },
  armL: { space: 'world', hand: [.2, 1.4, .2], elbow: [.5, -.9, -.3], palm: [-.9, -.1, -.3], clav: [3, -3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -8, heel: 62 },
}), 'R', .99)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.0075, .8735, .089], yaw: 10.35, pitch: 13.15, roll: 0 }, chest: { twist: 29.5, bend: 18.5, lean: 4.1 }, legR: { ...brut.legR, yaw: -7, heel: 64 } })
const crossTraverse = vary(crossImpact, { pelvis: { pos: [-.002, .858, .16], yaw: 15, pitch: 16, roll: 0 }, chest: { twist: 33, bend: 22, lean: 5 }, legR: { ...brut.legR, yaw: -3, heel: 70 } })
// Le pied avant retombe : le corps est déjà engagé, le poing encore armé.
const crossMi = between(crossArme, attach(crossImpact, 'chest', 'R'), { pelvis: .5, armR: .22 })
const crossPas = vary(crossMi, { legL: { ...crossMi.legL, ball: crossImpact.legL.ball } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 7, active: 3, recovery: 17, limb: 'armR', power: true, range: .76, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: crossArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 4, pose: crossPas, label: 'pas', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 7, pose: crossImpact, label: 'impact', ease: { armR: 'in', pelvis: 'out', chest: 'out', head: 'out', armL: 'out', legL: 'out', legR: 'out' } },
    { f: 9, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 13, pose: crossTraverse, label: 'traverse', ease: 'out' },
    { f: 27, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Crochet : coup lourd du bras avant. Son corps se dévisse à l'opposé, bras loin derrière, puis tout tourne
// d'un bloc : pied avant sur la plante, hanches, épaules, et le bras verrouillé à l'équerre traverse la cible.
const hookArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .86, -.03], yaw: -30, pitch: 7, roll: 0 },
  chest: { twist: 12, bend: 12, lean: 4 },
  head: { yaw: -2, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.45, 1.2, .12], elbow: [.9, -.2, -.5], palm: [-.3, -1, 0], clav: [0, -8], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.2, 1.38, .16] },
  legL: { ...brut.legL, ball: [.12, .08, .34] },   // le pied avant se lève : pas d'approche
}), 'chest')
const hookMonde = vary(brut, {
  pelvis: { pos: [-.03, .87, -.01], yaw: -68, pitch: 7, roll: 0 },
  chest: { twist: -14, bend: 13, lean: -4 },
  head: { yaw: -24, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [-.14, 1.4, .58], elbow: [.8, .05, .5], palm: [0, -1, 0], clav: [4, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, 1.34, -.02], elbow: [-.3, -1, -.4], palm: [.8, -.1, .6], clav: [3, -4], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -46, heel: 22 },
  legR: { ...brut.legR, heel: 8 },
})
const hookImpact = attach(hookMonde, 'chest', 'R')
const hookTenue = vary(hookImpact, { pelvis: { pos: [-.034, .868, -.016], yaw: -70.5, pitch: 7, roll: 0 }, chest: { twist: -15.5, bend: 13, lean: -4 }, armL: { ...hookMonde.armL, hand: [-.155, 1.398, .57] } })
const hookTraverse = vary(hookImpact, { pelvis: { pos: [-.04, .86, -.02], yaw: -73, pitch: 8, roll: 0 }, chest: { twist: -18, bend: 15, lean: -6 }, head: { yaw: -30, pitch: 10, roll: 0 }, armL: { ...hookMonde.armL, hand: [-.26, 1.38, .46] }, legL: { ...brut.legL, yaw: -54, heel: 28 } })
// Le pied avant retombe : le corps est déjà engagé, le poing encore armé.
const hookMi = between(hookArme, hookImpact, { pelvis: .6, armL: 0 })
const hookPas = vary(hookMi, { legL: { ...hookMi.legL, ball: hookImpact.legL.ball } })
export const hook: Move = {
  name: 'hook',
  data: { startup: 10, active: 3, recovery: 22, limb: 'armL', power: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: hookArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 8, pose: hookPas, label: 'pas', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 10, pose: hookImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 12, pose: hookTenue, label: 'tenue', ease: 'out' },
    { f: 16, pose: hookTraverse, label: 'traverse', ease: 'out' },
    { f: 35, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Uppercut : il descend bas, poing arrière près du sol, puis tout le corps se déplie vers le haut :
// jambes, hanche arrière qui passe, dos qui se cambre, bras tendu au-dessus de la tête, talons décollés.
const upperArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .66, -.03], yaw: -58, pitch: 16, roll: 0 },
  chest: { twist: -4, bend: 26, lean: 6 },
  head: { yaw: -16, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.41, .62, -.06], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 1.0, .42], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 40 },
  legL: { ...brut.legL, ball: [.12, .05, .34] },   // le pied avant se lève : pas d'approche
}), 'chest')
const upperMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .9, .02], yaw: 0, pitch: 4, roll: 0 },
  chest: { twist: 20, bend: -12, lean: 2 },
  head: { yaw: 4, pitch: -12, roll: 0 },
  armR: { space: 'world', hand: [-.04, 1.76, .38], elbow: [-.6, -.2, .6], palm: [.3, .2, -.9], clav: [10, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.1, .08], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 26 },
  legR: { ...brut.legR, yaw: -14, heel: 58 },
}), 'R', .975)
const upperImpact = attach(upperMonde, 'chest', 'L')
const upperTenue = vary(upperImpact, { pelvis: { pos: [-.018, .91, .03], yaw: 2, pitch: 4, roll: 0 }, chest: { twist: 21.5, bend: -13.5, lean: 2 }, legL: { ...brut.legL, heel: 32 }, legR: { ...brut.legR, yaw: -12, heel: 62 } })
// Le pied avant retombe : le corps est déjà engagé, le poing encore armé.
const upperMi = between(upperArme, upperImpact, { pelvis: .6, armR: 0 })
const upperPas = vary(upperMi, { legL: { ...upperMi.legL, ball: upperImpact.legL.ball } })
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 12, active: 3, recovery: 21, limb: 'armR', power: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: upperArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 10, pose: upperPas, label: 'pas', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 12, pose: upperImpact, label: 'impact', ease: { armR: 'linear', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 14, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 36, pose: garde, label: 'garde', ease: 'inOut' },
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

// Projetée par un coup qui soulève : voir projection.ts.
export const launch = projection(garde)

// --- Coup de pied de face, jambe arrière : le poids passe sur la jambe avant, le genou arrière monte haut
// devant lui, puis la hanche pousse et le talon part droit devant, buste en arrière pour faire contrepoids.
// Coup simple et direct, à l'image du personnage. Les mains suivent le buste.
const brasPied = (dx: number, dy: number, dz: number) => ({
  armL: { ...brut.armL, hand: [.1 + dx, 1.42 + dy, .38 + dz] as [number, number, number] },
  armR: { ...brut.armR, hand: [-.13 + dx, 1.35 + dy, .17 + dz] as [number, number, number] },
})
const kickCharge = attach(vary(brut, {
  pelvis: { pos: [-.01, .915, .05], yaw: -36, pitch: 8, roll: 0 },
  chest: { twist: -10, bend: 13, lean: 0 },
  ...brasPied(.01, -.03, .08),
  legR: { ...brut.legR, heel: 62 },
}), 'chest')
const kickArme = attach(vary(brut, {
  pelvis: { pos: [.0, .935, .08], yaw: -20, pitch: -15, roll: 0 },
  chest: { twist: 4, bend: 1, lean: 0 },
  head: { yaw: -2, pitch: 6, roll: 0 },
  ...brasPied(.02, .0, .06),
  legL: { ...brut.legL, yaw: 4, heel: 0 },
  legR: { ball: [-.27, .46, .46], yaw: -20, heel: 20, knee: [-.8, .4, 1] },
}), 'chest')
const kickImpact = attach(vary(brut, {
  pelvis: { pos: [.0, .93, .15], yaw: -10, pitch: -22, roll: 0 },
  chest: { twist: 8, bend: 2, lean: 0 },
  head: { yaw: 0, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.14, 1.4, .34] },
  armR: { ...brut.armR, hand: [-.3, 1.16, .0] },
  legL: { ...brut.legL, yaw: 16, heel: 0 },
  legR: { ball: [-.1, 1.06, 1.02], yaw: -10, heel: -60, knee: [-.8, 1, .2] },
}), 'chest')
const kickTenue = vary(kickImpact, { pelvis: { pos: [.0, .93, .16], yaw: -9, pitch: -22.5, roll: 0 }, legR: { ...kickImpact.legR, ball: [-.1, 1.06, 1.024] } })
const kickRepli = attach(vary(brut, {
  pelvis: { pos: [.0, .935, .07], yaw: -22, pitch: -13, roll: 0 },
  chest: { twist: 2, bend: 2, lean: 0 },
  ...brasPied(.02, .0, .05),
  legL: { ...brut.legL, yaw: 4, heel: 0 },
  legR: { ball: [-.24, .34, .54], yaw: -16, heel: 10, knee: [-.6, .4, 1] },
}), 'chest')
const kickSurvol = attach(vary(brut, {
  pelvis: { pos: [-.012, .93, .02], yaw: -36, pitch: 4, roll: 0 },
  ...brasPied(.01, 0, .03),
  legR: { ball: [-.16, .08, -.2], yaw: -46, heel: 34 },
}), 'chest')
const kickPose = attach(vary(brut, {
  pelvis: { pos: [-.018, .93, .0], yaw: -40, pitch: 4, roll: 0 },
  ...brasPied(.004, 0, .01),
  legR: { ball: [-.17, .04, -.34], yaw: -55, heel: 30 },
}), 'chest')
export const kick: Move = {
  name: 'kick',
  data: { startup: 13, active: 3, recovery: 19, limb: 'legR', straight: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: kickCharge, label: 'charge', ease: 'sine', offBalance: true },
    { f: 9, pose: kickArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 13, pose: kickImpact, label: 'impact', ease: { legR: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' }, offBalance: true },
    { f: 16, pose: kickTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 23, pose: kickRepli, label: 'repli', ease: { legR: lead(1.4), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' }, offBalance: true },
    { f: 30, pose: kickSurvol, label: 'redescend', ease: 'sine', offBalance: true },
    { f: 33, pose: kickPose, label: 'redescend', ease: 'linear', offBalance: true },
    { f: 35, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Spécial « Coup au corps » : il s'ouvre vers la caméra, poing arrière armé bas contre la hanche, main avant
// haute qui mesure la distance. Il tient, puis toute la hanche arrière passe et le poing part droit au ventre,
// buste presque à l'horizontale derrière le bras.
const superCharge = attach(vary(brut, {
  pelvis: { pos: [-.045, .82, -.12], yaw: -68, pitch: 10, roll: 0 },
  chest: { twist: -14, bend: 16, lean: 5 },
  head: { yaw: -24, pitch: 6, roll: 0 },
  armR: { space: 'world', hand: [-.36, 1.0, -.2], elbow: [-.7, -.2, -.7], palm: [.8, -.1, .6], clav: [0, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.12, 1.36, .4], elbow: [.5, -.9, -.2], palm: [-.9, -.1, -.3], clav: [3, 6], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const superCharge2 = vary(superCharge, { pelvis: { pos: [-.047, .81, -.13], yaw: -69, pitch: 10.5, roll: 0 }, chest: { twist: -15, bend: 17, lean: 5 } })
const superMonde = extend(vary(brut, {
  pelvis: { pos: [.0, .82, .18], yaw: 12, pitch: 13, roll: 0 },
  chest: { twist: 30, bend: 24, lean: 4 },
  head: { yaw: 2, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.14, 1.04], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [6, 6], fingers: HAND.fist },
  armL: { ...brut.armL, hand: [.2, 1.36, .38] },
  legR: { ...brut.legR, yaw: -8, heel: 66 },
}), 'R', .985)
const superImpact = vary(attach(superMonde, 'chest', 'L'), { armL: garde.armL })   // la main avant reste en garde contre lui
const superTenue = vary(superImpact, { pelvis: { pos: [.002, .817, .2], yaw: 13, pitch: 13.4, roll: 0 }, chest: { twist: 31, bend: 25, lean: 4.2 }, legR: { ...brut.legR, yaw: -7, heel: 68 } })
const superTraverse = vary(superImpact, { pelvis: { pos: [.006, .808, .25], yaw: 17, pitch: 15, roll: 0 }, chest: { twist: 34, bend: 27, lean: 5 }, legR: { ...brut.legR, yaw: -3, heel: 74 } })
export const superMove: Move = {
  name: 'super',
  data: { startup: 22, active: 3, recovery: 22, limb: 'armR', power: true, straight: .985 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 9, pose: superCharge, label: 'charge', ease: 'out' },
    { f: 16, pose: superCharge2, label: 'charge tenue', ease: 'sine' },
    { f: 22, pose: superImpact, label: 'impact', ease: { armR: late(1.35), pelvis: lead(1.25), chest: lead(1.1), head: 'inOut', armL: 'sine', legL: 'inOut', legR: 'inOut' } },
    { f: 25, pose: superTenue, label: 'tenue', ease: 'out' },
    { f: 30, pose: superTraverse, label: 'traverse', ease: 'out' },
    { f: 47, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// Dash avant : voir elan.ts.
export const dash = dashDe(brut)

// --- Victoire (110 images) : il se redresse, se tourne vers la caméra, pose le poing droit dans la paume gauche
// devant la poitrine et incline la tête. Puis il relève les yeux et reste là, calme.
const winDebout = attach(vary(brut, {
  pelvis: { pos: [-.03, .97, -.02], yaw: -58, pitch: 2, roll: 0 },
  chest: { twist: -8, bend: 6, lean: 0 },
  head: { yaw: -30, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.0, 1.12, .26], elbow: [.4, -.6, .5], palm: [-.6, -.3, -.7], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.31, 1.08, .0], elbow: [-.4, -.6, -.6], palm: [.6, -.5, .5], clav: [0, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 6 },
}), 'chest')
const winSalut = attach(vary(brut, {
  pelvis: { pos: [-.04, .985, -.03], yaw: -74, pitch: 5, roll: 0 },
  chest: { twist: -10, bend: 10, lean: 0 },
  head: { yaw: -76, pitch: 16, roll: 0 },
  armL: { space: 'world', hand: [-.31, 1.33, .075], elbow: [-.2, -.4, 1], palm: [-.5, -.1, -.85], clav: [4, 6], fingers: HAND.open },
  armR: { space: 'world', hand: [-.36, 1.34, -.1], elbow: [-.2, -.4, -1], palm: [0, -1, .2], clav: [4, 6], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -40, heel: 0 },
  legR: { ...brut.legR, yaw: -76, heel: 0 },
}), 'chest')
const winRegard = vary(winSalut, { pelvis: { pos: [-.04, .99, -.03], yaw: -74, pitch: 1, roll: 0 }, chest: { twist: -10, bend: 3, lean: 0 }, head: { yaw: -72, pitch: -2, roll: 0 } })
const winRegard2 = vary(winRegard, { pelvis: { pos: [-.04, .984, -.03], yaw: -74, pitch: 1, roll: 0 }, chest: { twist: -10, bend: 4.6, lean: 0 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 18, pose: winDebout, label: 'se redresse', ease: 'sine', shift: { armL: 2, armR: 3, head: 3 } },
    { f: 40, pose: winSalut, label: 'salut', ease: 'inOut', shift: { head: 3 } },
    { f: 62, pose: winRegard, label: 'regard', ease: 'sine' },
    { f: 86, pose: winRegard2, label: 'respire', ease: 'sine' },
    { f: 110, pose: winRegard, label: 'regard', ease: 'sine' },
  ],
}

// --- Marche (16 images, boucle) : petits pas de boxe sur la pointe des pieds, garde haute qui ne bouge pas.
// Le pied avant part, le corps passe dessus, le pied arrière rattrape ; les pieds ne se croisent jamais.
// Sur place : le jeu déplace à `travel` m/s, les pieds posés reculent à cette vitesse.
const VM = 1.8, PM = VM / 60 * 4
const pasL = (z: number, y = 0, heel = 8) => ({ ...brut.legL, ball: [.12, y, z] as [number, number, number], heel })
const pasR = (z: number, y = 0, heel = 30) => ({ ...brut.legR, ball: [-.17, y, z] as [number, number, number], heel })
const marche = (y: number, legL: Pose['legL'], legR: Pose['legR'], bend = 10) => attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, y, 0], pitch: 5 }, chest: { twist: -6, bend, lean: 0 }, legL, legR }), 'chest')
const jambesM = { legL: 'linear', legR: 'linear', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine' } as const
const m0 = marche(.93, pasL(.3 - PM, 0, 24), pasR(-.3 + PM, 0, 26), 10)
const m1 = marche(.945, pasL(.3, .09, 12), pasR(-.3, 0, 34), 10.5)
const m2 = marche(.885, pasL(.3 + PM, 0, 6), pasR(-.3 - PM, 0, 44), 12)
const m3 = marche(.945, pasL(.3, 0, 16), pasR(-.3, .08, 38), 10.5)
export const walk: Move = {
  name: 'walk', loop: true, travel: VM,
  keys: [
    { f: 0, pose: m0, label: 'pieds rapprochés' },
    { f: 4, pose: m1, label: 'pied avant en l\'air', ease: jambesM },
    { f: 8, pose: m2, label: 'pied avant posé', ease: jambesM },
    { f: 12, pose: m3, label: 'pied arrière en l\'air', ease: jambesM },
    { f: 16, pose: m0, label: 'pieds rapprochés', ease: jambesM },
  ],
}
export const back: Move = {
  name: 'back', loop: true, travel: -VM,
  keys: [
    { f: 0, pose: m0, label: 'pieds rapprochés' },
    { f: 4, pose: m3, label: 'pied arrière en l\'air', ease: jambesM },
    { f: 8, pose: m2, label: 'pied arrière posé', ease: jambesM },
    { f: 12, pose: m1, label: 'pied avant en l\'air', ease: jambesM },
    { f: 16, pose: m0, label: 'pieds rapprochés', ease: jambesM },
  ],
}

// --- Garde haute : la coquille du boxeur. Les deux gants collés aux tempes, coudes serrés devant le foie,
// menton dans la poitrine, dos rond. Deux clips : la tenue en boucle et le choc encaissé sur les gants.
const coquille = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, -.04], yaw: -38, pitch: 6, roll: 0 },
  chest: { twist: -3, bend: 16, lean: 0 },
  head: { yaw: -2, pitch: 14, roll: 0 },
  armL: { space: 'world', hand: [.07, 1.53, .3], elbow: [.35, -1, -.1], palm: [-.9, 0, -.3], clav: [6, 6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.1, 1.52, .22], elbow: [-.3, -1, -.2], palm: [.9, 0, .3], clav: [6, 4], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 22 },
}), 'chest')
const coquille2 = vary(coquille, { pelvis: { pos: [-.03, .892, -.042], yaw: -38, pitch: 6.5, roll: 0 }, chest: { twist: -3, bend: 17.5, lean: 0 } })
export const guard: Move = {
  name: 'guard', loop: true,
  keys: [
    { f: 0, pose: coquille, label: 'garde haute' },
    { f: 15, pose: coquille2, label: 'respire', ease: 'sine' },
    { f: 30, pose: coquille, label: 'garde haute', ease: 'sine' },
  ],
}
const coquilleChoc = attach(vary(brut, {
  pelvis: { pos: [-.04, .88, -.09], yaw: -40, pitch: 3, roll: 0 },
  chest: { twist: -6, bend: 13, lean: 0 },
  head: { yaw: -2, pitch: 17, roll: 0 },
  armL: { space: 'world', hand: [.065, 1.5, .22], elbow: [.35, -1, -.1], palm: [-.9, 0, -.3], clav: [6, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.105, 1.49, .14], elbow: [-.3, -1, -.2], palm: [.9, 0, .3], clav: [6, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 12 },
}), 'chest')
export const block: Move = {
  name: 'block', react: true,
  keys: [
    { f: 0, pose: coquille, label: 'garde haute' },
    { f: 3, pose: coquilleChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } },
    { f: 13, pose: coquille, label: 'garde haute', ease: 'inOut' },
  ],
}

// --- Saut (37 images) : appel bas sur les deux pieds, montée gants hauts, sommet genoux groupés, descente
// jambes vers le sol, réception amortie. Le bassin reste à hauteur constante en l'air : le jeu donne la hauteur.
const sautAppel = attach(vary(brut, {
  pelvis: { pos: [-.02, .77, 0], yaw: -42, pitch: 12, roll: 0 },
  chest: { twist: -6, bend: 18, lean: 0 },
  head: { yaw: -2, pitch: -2, roll: 0 },
  armL: { ...brut.armL, hand: [.11, 1.22, .36] },
  armR: { ...brut.armR, hand: [-.15, 1.14, .15] },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const sautMonte = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -42, pitch: 0, roll: 0 },
  chest: { twist: -6, bend: 4, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.1, 1.46, .36] },
  armR: { ...brut.armR, hand: [-.13, 1.4, .16] },
  legL: { ball: [.12, .08, .24], yaw: -10, heel: 50 },
  legR: { ball: [-.17, .1, -.28], yaw: -55, heel: 60 },
}), 'chest')
const sautSommet = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -42, pitch: 8, roll: 0 },
  chest: { twist: -6, bend: 13, lean: 0 },
  head: { yaw: -2, pitch: 5, roll: 0 },
  armL: { ...brut.armL, hand: [.1, 1.4, .4] },
  armR: { ...brut.armR, hand: [-.14, 1.34, .18] },
  legL: { ball: [.12, .42, .3], yaw: -10, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.17, .4, -.12], yaw: -45, heel: 40, knee: [-.4, .4, 1] },
}), 'chest')
const sautDescend = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -42, pitch: 4, roll: 0 },
  chest: { twist: -6, bend: 9, lean: 0 },
  head: { yaw: -2, pitch: 3, roll: 0 },
  armL: { ...brut.armL, hand: [.11, 1.44, .38] },
  armR: { ...brut.armR, hand: [-.15, 1.4, .15] },
  legL: { ball: [.12, .1, .34], yaw: -10, heel: 30 },
  legR: { ball: [-.17, .08, -.32], yaw: -55, heel: 44 },
}), 'chest')
const sautRecep = attach(vary(brut, {
  pelvis: { pos: [-.02, .81, 0], yaw: -42, pitch: 10, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  head: { yaw: -2, pitch: 0, roll: 0 },
  armL: { ...brut.armL, hand: [.11, 1.28, .36] },
  armR: { ...brut.armR, hand: [-.15, 1.2, .15] },
  legR: { ...brut.legR, heel: 36 },
}), 'chest')
export const jump: Move = {
  name: 'jump', air: [5, 29],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: sautAppel, label: 'appel', ease: 'out' },
    { f: 9, pose: sautMonte, label: 'montée', ease: 'out', shift: { armL: 1, armR: 2 }, offBalance: true },
    { f: 17, pose: sautSommet, label: 'sommet', ease: 'sine', offBalance: true },
    { f: 26, pose: sautDescend, label: 'descente', ease: 'sine', offBalance: true },
    { f: 30, pose: sautRecep, label: 'réception', ease: 'in' },
    { f: 36, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Accroupi : il plie les genoux et descend droit, gants toujours hauts, dos rond, sur la pointe du pied arrière.
// Quatre clips : l'entrée, la tenue en boucle, la garde basse en boucle et le retour debout.
const accroupi = attach(vary(brut, {
  pelvis: { pos: [-.03, .6, -.06], yaw: -40, pitch: 8, roll: 0 },
  chest: { twist: -5, bend: 16, lean: 0 },
  head: { yaw: -2, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.12, .34], elbow: [.5, -.9, -.2], palm: [-.9, -.1, -.3], clav: [3, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.13, 1.07, .15], elbow: [-.35, -1, -.35], palm: [.8, -.1, .6], clav: [4, 2], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 52 },
}), 'chest')
const accroupi2 = vary(accroupi, { pelvis: { pos: [-.03, .592, -.062], yaw: -40, pitch: 8.5, roll: 0 }, chest: { twist: -5, bend: 17.5, lean: 0 } })
export const crouchIn: Move = {
  name: 'crouch_in', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: accroupi, label: 'accroupi', ease: 'out', shift: { armL: 1, armR: 1 } },
  ],
}
export const crouch: Move = {
  name: 'crouch', loop: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupi' },
    { f: 16, pose: accroupi2, label: 'respire', ease: 'sine' },
    { f: 32, pose: accroupi, label: 'accroupi', ease: 'sine' },
  ],
}
export const crouchOut: Move = {
  name: 'crouch_out', react: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupi' },
    { f: 7, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
// Garde basse : le gant avant descend couvrir le genou et le tibia, le gant arrière reste collé au menton.
const coquilleBasse = attach(vary(brut, {
  pelvis: { pos: [-.035, .6, -.07], yaw: -40, pitch: 8, roll: 0 },
  chest: { twist: -4, bend: 18, lean: 0 },
  head: { yaw: -2, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.11, .72, .4], elbow: [.6, -.3, -.4], palm: [-.9, 0, -.3], clav: [0, 6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.12, 1.12, .18], elbow: [-.4, -1, -.2], palm: [.9, 0, .3], clav: [5, 4], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 52 },
}), 'chest')
const coquilleBasse2 = vary(coquilleBasse, { pelvis: { pos: [-.035, .593, -.072], yaw: -40, pitch: 8.5, roll: 0 }, chest: { twist: -4, bend: 19.4, lean: 0 } })
export const lowGuard: Move = {
  name: 'low_guard', loop: true,
  keys: [
    { f: 0, pose: coquilleBasse, label: 'garde basse' },
    { f: 15, pose: coquilleBasse2, label: 'respire', ease: 'sine' },
    { f: 30, pose: coquilleBasse, label: 'garde basse', ease: 'sine' },
  ],
}
const coquilleBasseChoc = attach(vary(brut, {
  pelvis: { pos: [-.045, .585, -.11], yaw: -40, pitch: 5, roll: 0 },
  chest: { twist: -6, bend: 22, lean: 0 },
  head: { yaw: -2, pitch: 13, roll: 0 },
  armL: { space: 'world', hand: [.1, .74, .32], elbow: [.6, -.3, -.4], palm: [-.9, 0, -.3], clav: [0, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.11, 1.09, .12], elbow: [-.4, -1, -.2], palm: [.9, 0, .3], clav: [6, 4], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 42 },
}), 'chest')
export const blockLow: Move = {
  name: 'block_low', react: true,
  keys: [
    { f: 0, pose: coquilleBasse, label: 'garde basse' },
    { f: 3, pose: coquilleBasseChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } },
    { f: 13, pose: coquilleBasse, label: 'garde basse', ease: 'inOut' },
  ],
}
// Touché accroupi : la tête part en arrière, le buste se redresse d'un coup, les gants s'ouvrent.
const touchBas = attach(vary(brut, {
  pelvis: { pos: [-.045, .62, -.13], yaw: -46, pitch: -4, roll: 0 },
  chest: { twist: -11, bend: -6, lean: 3 },
  head: { yaw: -18, pitch: -20, roll: 6 },
  armL: { space: 'world', hand: [.26, 1.02, .3], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.32, 1.0, -.08], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const touchBas2 = vary(touchBas, { pelvis: { pos: [-.045, .615, -.142], yaw: -47, pitch: -5, roll: 0 }, chest: { twist: -12, bend: -7.5, lean: 3 }, head: { yaw: -20, pitch: -23, roll: 7 } })
export const hitLow: Move = {
  name: 'hit_low', react: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupi' },
    { f: 2, pose: touchBas, label: 'touché', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 8, pose: touchBas2, label: 'encaisse', ease: 'out' },
    { f: 28, pose: accroupi, label: 'accroupi', ease: 'inOut', shift: { head: -2 } },
  ],
}

// --- Se relever (26 images) depuis la fin de la projection : il se redresse assis d'un coup de reins, ramène
// les pieds sous lui, bascule le poids dessus et repousse le sol, gants déjà remontés.
const releveAssis: Pose = attach({
  pelvis: { pos: [-.04, .27, -.04], yaw: -30, pitch: -30, roll: 0 },
  chest: { twist: 0, bend: 26, lean: 0 },
  head: { yaw: -10, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.36, .5, .3], elbow: [.7, -.3, -.4], palm: [-.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.42, .6, .2], elbow: [-.7, -.3, -.4], palm: [.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ball: [.22, 0, .66], yaw: 10, heel: 0, knee: [.7, 1, .3] },
  legR: { ball: [-.36, 0, .6], yaw: -36, heel: 0, knee: [-1.7, 1, .3] },
}, 'chest')
const releveAccroupi: Pose = attach({
  pelvis: { pos: [-.03, .61, .18], yaw: -38, pitch: 5, roll: 0 },
  chest: { twist: -4, bend: 8, lean: 0 },
  head: { yaw: -4, pitch: -2, roll: 0 },
  armL: { space: 'world', hand: [.16, .92, .6], elbow: [.6, -.6, -.3], palm: [-.9, -.1, -.3], clav: [0, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, .86, .38], elbow: [-.7, -.5, -.3], palm: [.7, -.4, .4], clav: [0, 0], fingers: HAND.fist },
  legL: { ball: [.15, 0, .52], yaw: -4, heel: 0, knee: [.3, .4, 1] },
  legR: { ball: [-.3, 0, .12], yaw: -52, heel: 46, knee: [-1.4, .3, .5] },
}, 'chest')
const relevePousse: Pose = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .06], yaw: -42, pitch: 12, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  armL: { ...brut.armL, hand: [.11, 1.26, .46] },
  armR: { ...brut.armR, hand: [-.15, 1.2, .24] },
  legL: { ...brut.legL, ball: [.13, 0, .42] },
  legR: { ball: [-.17, .07, -.12], yaw: -50, heel: 38 },
}), 'chest')
export const rise: Move = {
  name: 'rise', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: couche, label: 'couché' },
    { f: 8, pose: releveAssis, label: 'assis', ease: 'inOut', shift: { armL: 1, armR: 2 } },
    { f: 15, pose: releveAccroupi, label: 'accroupi', ease: 'sine', shift: { chest: -2, legR: 1 } },
    { f: 21, pose: relevePousse, label: 'pousse', ease: 'sine', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Balayage (accroupi) : il s'assoit sur la jambe arrière, tourne la hanche et fauche au ras du sol avec la
// jambe avant tendue, buste en arrière pour faire contrepoids. Part de l'accroupi et y revient.
const balaiArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .58, -.12], yaw: -36, pitch: 6, roll: 0 },
  chest: { twist: -9, bend: 18, lean: 0 },
  head: { yaw: -2, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.1, .28], elbow: [.5, -.9, -.2], palm: [-.9, -.1, -.3], clav: [3, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.15, 1.04, .08], elbow: [-.35, -1, -.35], palm: [.8, -.1, .6], clav: [4, 2], fingers: HAND.fist },
  legL: { ball: [.12, .08, .34], yaw: -10, heel: 10, knee: [.4, .4, 1] },
  legR: { ...brut.legR, heel: 56 },
}), 'chest')
const balaiImpact = attach(vary(brut, {
  pelvis: { pos: [-.04, .54, -.08], yaw: -60, pitch: -4, roll: 14 },
  chest: { twist: 6, bend: 12, lean: -8 },
  head: { yaw: -8, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.16, 1.02, .1], elbow: [.6, -.6, -.4], palm: [-.9, -.1, -.3], clav: [0, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.0, -.1], elbow: [-.6, -.8, -.2], palm: [.8, -.1, .6], clav: [3, -2], fingers: HAND.fist },
  legL: { ball: [.07, .1, .9], yaw: -40, heel: -10, roll: 50, knee: [-.4, .6, .6] },
  legR: { ...brut.legR, yaw: -78, heel: 52 },
}), 'chest')
const balaiTenue = vary(balaiImpact, { pelvis: { pos: [-.04, .54, -.075], yaw: -61, pitch: -4, roll: 14 }, legL: { ...balaiImpact.legL, ball: [.06, .1, .905] } })
const balaiRetour = attach(vary(brut, {
  pelvis: { pos: [-.035, .58, -.09], yaw: -46, pitch: 4, roll: 4 },
  chest: { twist: -4, bend: 16, lean: -2 },
  head: { yaw: -2, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.1, .28], elbow: [.5, -.9, -.2], palm: [-.9, -.1, -.3], clav: [3, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.15, 1.05, .1], elbow: [-.35, -1, -.35], palm: [.8, -.1, .6], clav: [4, 2], fingers: HAND.fist },
  legL: { ball: [.12, .1, .42], yaw: -14, heel: 10, knee: [.3, .5, 1] },
  legR: { ...brut.legR, yaw: -60, heel: 54 },
}), 'chest')
export const sweep: Move = {
  name: 'sweep',
  data: { startup: 9, active: 3, recovery: 15, limb: 'legL' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: accroupi, label: 'accroupi' },
    { f: 4, pose: balaiArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 9, pose: balaiImpact, label: 'impact', ease: { legL: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, offBalance: true },
    { f: 12, pose: balaiTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 19, pose: balaiRetour, label: 'repli', ease: 'sine', offBalance: true },
    { f: 24, pose: vary(accroupi, { legL: { ...brut.legL, ball: [.12, .04, .34], heel: 0 } }), label: 'pose le pied', ease: 'linear', offBalance: true },
    { f: 27, pose: accroupi, label: 'accroupi', ease: 'out' },
  ],
}

// --- Coup de pied sauté : au sommet il groupe le genou avant puis détend la jambe vers l'avant et le bas, talon
// en premier, buste en arrière. Part de la pose « sommet » du saut et y revient. Entièrement en l'air.
const sauteArme = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -40, pitch: -2, roll: 0 },
  chest: { twist: -5, bend: 11, lean: 0 },
  head: { yaw: -2, pitch: 6, roll: 0 },
  armL: { ...brut.armL, hand: [.12, 1.4, .34] },
  armR: { ...brut.armR, hand: [-.15, 1.34, .14] },
  legL: { ball: [.12, .5, .26], yaw: -10, heel: 10, knee: [.2, .7, 1] },
  legR: { ball: [-.17, .42, -.16], yaw: -45, heel: 40, knee: [-.4, .3, 1] },
}), 'chest')
const sauteImpact = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -36, pitch: -16, roll: 0 },
  chest: { twist: 2, bend: 9, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.16, 1.36, .2] },
  armR: { ...brut.armR, hand: [-.22, 1.24, -.08] },
  legL: { ball: [.09, .38, .9], yaw: -8, heel: -34, knee: [.1, 1, .3] },
  legR: { ball: [-.17, .5, -.1], yaw: -45, heel: 50, knee: [-.5, .3, 1] },
}), 'chest')
const sauteTenue = vary(sauteImpact, { legL: { ...sauteImpact.legL, ball: [.09, .375, .904] } })
export const jumpKick: Move = {
  name: 'jump_kick', air: true,
  data: { startup: 6, active: 4, recovery: 9, limb: 'legL', straight: true },
  keys: [
    { f: 0, pose: sautSommet, label: 'sommet' },
    { f: 3, pose: sauteArme, label: 'armé', ease: 'sine' },
    { f: 6, pose: sauteImpact, label: 'impact', ease: { legL: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' } },
    { f: 10, pose: sauteTenue, label: 'tenue', ease: 'out' },
    { f: 19, pose: sautSommet, label: 'sommet', ease: 'inOut' },
  ],
}

// --- Coup de poing sauté : au sommet il arme le poing arrière haut derrière l'oreille et l'abat vers l'avant et
// le bas, épaule engagée, jambes groupées. Part de la pose « sommet » du saut et y revient.
const poingSauteArme = attach(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -50, pitch: 3, roll: 0 },
  chest: { twist: -12, bend: 6, lean: 0 },
  head: { yaw: -6, pitch: 6, roll: 0 },
  armL: { ...brut.armL, hand: [.13, 1.34, .32] },
  armR: { space: 'world', hand: [-.28, 1.64, -.1], elbow: [-.8, .2, -.6], palm: [.6, -.2, .8], clav: [8, -8], fingers: HAND.fist },
  legL: { ball: [.12, .44, .28], yaw: -10, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.17, .36, -.16], yaw: -45, heel: 40, knee: [-.4, .4, 1] },
}), 'chest')
const poingSauteMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .93, 0], yaw: -16, pitch: 15, roll: 0 },
  chest: { twist: 24, bend: 20, lean: 0 },
  head: { yaw: -2, pitch: 14, roll: 0 },
  armL: { ...brut.armL, hand: [.2, 1.22, .12] },
  armR: { space: 'world', hand: [.02, 1.04, .9], elbow: [-.7, .5, -.4], palm: [0, -1, .2], clav: [-2, 14], fingers: HAND.fist },
  legL: { ball: [.12, .34, .28], yaw: -10, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.17, .44, -.2], yaw: -42, heel: 50, knee: [-.4, .3, 1] },
}), 'R', .99)
const poingSauteImpact = attach(poingSauteMonde, 'chest', ['armL'])
const poingSauteTenue = between(poingSauteImpact, vary(poingSauteImpact, { pelvis: { pos: [-.02, .93, 0], yaw: -14, pitch: 16, roll: 0 }, chest: { twist: 25, bend: 21, lean: 0 } }), .4)
export const jumpPunch: Move = {
  name: 'jump_punch', air: true,
  data: { startup: 5, active: 4, recovery: 10, limb: 'armR', straight: true },
  keys: [
    { f: 0, pose: sautSommet, label: 'sommet' },
    { f: 2, pose: poingSauteArme, label: 'armé', ease: { armL: 'in', armR: 'sine', pelvis: 'sine', chest: 'sine', head: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 5, pose: poingSauteImpact, label: 'impact', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armR: late(1.5), armL: 'linear', legL: 'sine', legR: 'sine' } },
    { f: 9, pose: poingSauteTenue, label: 'tenue', ease: 'out' },
    { f: 19, pose: sautSommet, label: 'sommet', ease: 'inOut' },
  ],
}

// --- Recul rapide (16 images) : il se ramasse sur la jambe avant, se jette en arrière au ras du sol, gants
// toujours hauts, et se reçoit sur le pied arrière. Sur place : le jeu déplace.
const reculPousse = attach(vary(brut, {
  pelvis: { pos: [-.02, .82, .05], yaw: -42, pitch: 11, roll: 0 },
  chest: { twist: -6, bend: 20, lean: 0 },
  head: { yaw: -2, pitch: 3, roll: 0 },
  armL: { ...brut.armL, hand: [.11, 1.32, .4] },
  armR: { ...brut.armR, hand: [-.15, 1.26, .2] },
  legL: { ...brut.legL, heel: 26 },
}), 'chest')
const reculVol = attach(vary(brut, {
  pelvis: { pos: [-.04, .83, -.15], yaw: -48, pitch: -10, roll: 0 },
  chest: { twist: -10, bend: 20, lean: 0 },
  head: { yaw: -2, pitch: 10, roll: 0 },
  armL: { ...brut.armL, hand: [.14, 1.34, .28] },
  armR: { ...brut.armR, hand: [-.19, 1.26, .04] },
  legL: { ball: [.12, .16, .46], yaw: -8, heel: -14, knee: [.2, .3, 1] },
  legR: { ball: [-.17, .14, -.56], yaw: -45, heel: 30 },
}), 'chest')
const reculRecep = attach(vary(brut, {
  pelvis: { pos: [-.045, .79, -.13], yaw: -44, pitch: 8, roll: 0 },
  chest: { twist: -6, bend: 20, lean: 0 },
  head: { yaw: -2, pitch: 3, roll: 0 },
  armL: { ...brut.armL, hand: [.1, 1.3, .3] },
  armR: { ...brut.armR, hand: [-.15, 1.24, .1] },
  legR: { ...brut.legR, heel: 18 },
}), 'chest')
export const backdash: Move = {
  name: 'backdash', air: [4, 10],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: reculPousse, label: 'poussée', ease: 'out' },
    { f: 7, pose: reculVol, label: 'élan', ease: 'sine', offBalance: true },
    { f: 11, pose: reculRecep, label: 'réception', ease: 'sine', offBalance: true },
    { f: 16, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- K.-O. : voir projection.ts. La chute commence par la pose « touché en haut ».
export const ko = chuteKo(garde, touchHaut)

// Course de combat (boucle de 16 images) : voir course.ts.
export const run = courseDe(brut, { ecart: .85, lever: .41, pose: .43 })

// Gestes aériens (combat vertical) : voir airs.ts.
export const { airUppercut, airSmash, airDash, airHit, doubleJump } = airsDe(brut, sautSommet)

// Saisie par le lutteur : le clip de la victime (voir prises.ts), joué en même temps que sa `prise`.
export const priseSubie = priseSubi(garde)
export const priseDosSubie = priseSubi(garde, { nom: 'prise_dos_subi', derriere: true })
export const priseCourseSubie = priseSubi(garde, { nom: 'prise_course_subi', depart: 9, haut: 1.34, porte: .5, chute: .9 })

// Réactions aux gros coups (voir reactions.ts).
export const { hitHautFort, hitVentreFort } = reactionsDe(brut, garde)
