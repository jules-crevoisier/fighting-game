// La Bagarreuse : ses propres poses. Bagarre de rue, appuis larges, buste ouvert vers la caméra (côté -X),
// une main basse qui provoque, une main haute qui protège. Les coups prennent un vrai élan, frappent en
// traversant la cible et finissent sur une pose lisible à l'arrêt.
import { HAND, type Pose } from '../src/pose.ts'
import { reactionsDe } from './reactions.ts'
import { priseSubi } from './prises.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { rebondDe } from './rebond.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { couche, ko as chuteKo, projection } from './projection.ts'

const brut: Pose = {
  pelvis: { pos: [-.03, .9, -.02], yaw: -50, pitch: 5, roll: 0 },
  chest: { twist: -8, bend: 9, lean: 0 },
  head: { yaw: -4, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.17, 1.13, .46], elbow: [.55, -.8, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.22, 1.36, .12], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ball: [.14, 0, .44], yaw: -12, heel: 0 },
  legR: { ball: [-.2, 0, -.44], yaw: -62, heel: 24 },
}
export const garde = attach(brut, 'chest')
const bas = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .875, -.005], pitch: 7 }, chest: { twist: -10, bend: 12, lean: 0 }, legR: { ...brut.legR, heel: 30 } }), 'chest')
const haut = vary(garde, { chest: { twist: -6, bend: 8, lean: 0 }, pelvis: { ...garde.pelvis, pos: [-.03, .91, -.028] } })
export const attente: Move = rebondDe(brut, { temps: 10, bas: .05, haut: .025, pendule: .04, roulis: .02, epaules: 5, talons: 16, mains: .035 })

// --- Jab : la main basse part de la hanche. Le corps se ramasse deux images, puis l'épaule avant plonge
// derrière le poing et le poids passe sur la jambe avant.
const jabArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .875, -.035], yaw: -44, pitch: 6, roll: 0 },
  chest: { twist: -2, bend: 11, lean: 1 },
  armL: { ...brut.armL, hand: [.22, 1.12, .36] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .87, -.005], yaw: -60, pitch: 8, roll: 0 },
  chest: { twist: -18, bend: 14, lean: -3 },
  head: { yaw: -16, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.04, 1.37, .8], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [3, 4], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 34 },
}), 'L', .99)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.012, .865, .03], yaw: -61.5, pitch: 9, roll: 0 }, chest: { twist: -19.5, bend: 15, lean: -3.5 }, legR: { ...brut.legR, heel: 38 } })
// Elle ne retient pas son coup : après le contact l'épaule continue de plonger avant le retour.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.006, .852, .085], yaw: -62, pitch: 11.5, roll: 0 }, chest: { twist: -20, bend: 19, lean: -4.5 }, head: { yaw: -24, pitch: 10, roll: 0 }, legR: { ...brut.legR, heel: 46 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 5, active: 3, recovery: 13, limb: 'armL', range: .7, straight: true },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 5, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 7, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 10, pose: jabTraverse, label: 'traverse', ease: 'out' },
    { f: 21, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Cross : le coup qui traverse. Élan le poing loin derrière, puis la hanche arrière passe devant, le pied
// arrière pivote sur la plante, jambe arrière presque tendue, dos penché, la main avant revient à la hanche.
const crossArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .865, -.045], yaw: -58, pitch: 7, roll: 0 },
  chest: { twist: -14, bend: 13, lean: 3 },
  head: { yaw: -10, pitch: 8, roll: 0 },
  armR: { space: 'world', hand: [-.34, 1.26, -.16], elbow: [-.7, -.4, -.6], palm: [.9, -.3, .2], clav: [2, -8], fingers: HAND.fist },
  armL: { ...brut.armL, hand: [.24, 1.12, .3] },
  legL: { ...brut.legL, ball: [.14, .07, .4] },   // le pied avant se lève : pas d'approche
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.014, .825, .07], yaw: 12, pitch: 14, roll: 0 },
  chest: { twist: 28, bend: 20, lean: 4 },
  head: { yaw: 4, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.32, .92], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [3, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.08, .12], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -8, heel: 62 },
}), 'R', .99)
const crossImpact = attach(crossMonde, 'chest', 'L')
// le poing suit le corps (bras tendu) : la tenue ne bouge presque pas, c'est la traverse qui emmène le corps
const crossTenue = between(crossImpact, vary(crossImpact, { pelvis: { pos: [-.011, .821, .092], yaw: 13, pitch: 14.4, roll: 0 }, chest: { twist: 29, bend: 21, lean: 4.2 }, legR: { ...brut.legR, yaw: -7, heel: 64 } }), .45)
const crossTraverse = vary(crossImpact, { pelvis: { pos: [-.004, .806, .16], yaw: 17, pitch: 17, roll: 0 }, chest: { twist: 32, bend: 24, lean: 5 }, legR: { ...brut.legR, yaw: -3, heel: 70 } })
// Le pied avant retombe : le corps est déjà à mi-chemin, le poing encore armé.
const crossPas = vary(between(crossArme, crossImpact, { pelvis: .6, armR: 0 }), { legL: { ...brut.legL } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 8, active: 3, recovery: 19, limb: 'armR', power: true, range: .76, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: crossArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 6, pose: crossPas, label: 'pas', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 8, pose: crossImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 10, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 14, pose: crossTraverse, label: 'traverse', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Crochet : coup lourd du bras avant. Le corps se dévisse à l'opposé, bras loin derrière, puis tout tourne
// d'un bloc : pied avant sur la plante, hanches, épaules, et le bras verrouillé à l'équerre traverse la cible.
const hookArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .86, -.03], yaw: -30, pitch: 7, roll: 0 },
  chest: { twist: 12, bend: 12, lean: 4 },
  head: { yaw: -2, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.45, 1.2, .12], elbow: [.9, -.2, -.5], palm: [-.3, -1, 0], clav: [0, -8], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.2, 1.38, .16] },
  legL: { ...brut.legL, ball: [.14, .08, .44] },   // le pied avant se lève : pas d'approche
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

// --- Uppercut : elle descend très bas, poing arrière près du sol, puis tout le corps se déplie vers le haut :
// jambes, hanche arrière qui passe, dos qui se cambre, bras tendu au-dessus de la tête, talons décollés.
const upperArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .66, -.03], yaw: -58, pitch: 16, roll: 0 },
  chest: { twist: -4, bend: 26, lean: 6 },
  head: { yaw: -16, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.34, .62, -.06], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 1.0, .42], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 40 },
  legL: { ...brut.legL, ball: [.14, .05, .44] },   // le pied avant se lève : pas d'approche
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
    { f: 12, pose: upperImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 14, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 36, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Coup de pied circulaire, jambe avant, après un pas chassé : le pied arrière vient se poser sous le corps,
// puis la jambe avant fouette. Le bassin s'ouvre vers la caméra et se couche, le buste part à l'opposé du pied :
// vue de côté, on lit la hanche, la jambe tendue et le dos penché.
// La garde suit le buste quand le bassin se déplace (les mains sont données dans le monde).
const brasKick = (dx: number, dz: number) => ({
  armL: { ...brut.armL, hand: [.17 + dx, 1.13, .46 + dz] as [number, number, number] },
  armR: { ...brut.armR, hand: [-.22 + dx, 1.36, .12 + dz] as [number, number, number] },
})
const APPUI: [number, number, number] = [-.03, 0, .05]
const kickCharge = attach(vary(brut, {
  pelvis: { pos: [-0.015, .89, .012], yaw: -48, pitch: 6, roll: 0 },
  ...brasKick(0.015, .03),
  legR: { ...brut.legR, heel: 44 },
}), 'chest')
const kickPas = attach(vary(brut, {
  pelvis: { pos: [-0.005, .9, .022], yaw: -46, pitch: 5, roll: 0 },
  ...brasKick(0.025, .05),
  legR: { ball: [-.15, .09, -.22], yaw: -58, heel: 40 },
}), 'chest')
const kickSurvol = attach(vary(brut, {
  pelvis: { pos: [-0.018, .9, 0.009], yaw: -42, pitch: 5, roll: 2 },
  ...brasKick(0.012, 0.044),
  legR: { ball: [APPUI[0], .05, APPUI[2]], yaw: -52, heel: 0 },
}), 'chest')
const kickAppui = attach(vary(brut, {
  pelvis: { pos: [-0.03, .91, 0.025], yaw: -38, pitch: 4, roll: 4 },
  chest: { twist: 4, bend: 8, lean: -3 },
  armL: { ...brut.armL, hand: [0.26, 1.2, .38] },
  armR: { ...brut.armR, hand: [-0.18, 1.36, .1] },
  legR: { ball: APPUI, yaw: -52, heel: 0 },
}), 'chest')
const kickArme = attach(vary(brut, {
  pelvis: { pos: [-0.005, .95, 0.055], yaw: -26, pitch: 0, roll: 20 },
  chest: { twist: 22, bend: -2, lean: -13 },
  head: { yaw: -2, pitch: 6, roll: 0 },
  armL: { ...brut.armL, hand: [0.27, 1.36, .19] },
  armR: { ...brut.armR, hand: [-0.17, 1.2, .23] },
  legR: { ball: APPUI, yaw: -52, heel: 0 },
  legL: { ball: [0.2, .54, .2], yaw: -20, heel: 30, roll: 40, knee: [-.25, .45, .8] },
}), 'chest')
const kickImpact = attach(vary(brut, {
  pelvis: { pos: [0.015, 1.0, .08], yaw: -76, pitch: 0, roll: 44 },
  chest: { twist: 30, bend: 3, lean: -23 },
  head: { yaw: -10, pitch: 4, roll: 0 },
  armL: { ...brut.armL, hand: [0.29, 1.34, .055] },
  armR: { ...brut.armR, hand: [-0.25, 1.14, -.005] },
  legR: { ball: APPUI, yaw: -100, heel: 0 },
  legL: { ball: [0.03, 1.1, .925], yaw: -42, heel: 0, roll: 90, toe: 0, knee: [-1, -.1, .3] },
}), 'chest')
const kickTenue = vary(kickImpact, { pelvis: { pos: [0.013, 1.0, .082], yaw: -80, pitch: 0, roll: 45 }, legL: { ...kickImpact.legL, ball: [.01, 1.1, .92] } })
const kickRetour = attach(vary(brut, {
  pelvis: { pos: [0.018, .95, 0.052], yaw: -30, pitch: 1, roll: 18 },
  chest: { twist: 24, bend: -6, lean: -24 },
  armL: { ...brut.armL, hand: [0.27, 1.36, .19] },
  armR: { ...brut.armR, hand: [-0.17, 1.2, .23] },
  legR: { ball: APPUI, yaw: -54, heel: 0 },
  legL: { ball: [0.18, .42, .28], yaw: -16, heel: 30, roll: 40, knee: [-.3, .3, .8] },
}), 'chest')
const kickSurvolG = attach(vary(brut, {
  pelvis: { pos: [0.002, .9, 0.003], yaw: -40, pitch: 4, roll: 3 },
  ...brasKick(0.014, 0.023),
  legR: { ball: APPUI, yaw: -52, heel: 0 },
  legL: { ball: [.14, .06, .44], yaw: -12, heel: 10 },
}), 'chest')
const kickPose = attach(vary(brut, {
  pelvis: { pos: [-0.012, .9, 0.002], yaw: -42, pitch: 5, roll: 0 },
  ...brasKick(0.006, 0.022),
  legR: { ball: APPUI, yaw: -52, heel: 0 },
}), 'chest')
const kickTransfert = attach(vary(brut, {
  pelvis: { pos: [-.01, .89, -.008], yaw: -44, pitch: 6, roll: 0 },
  ...brasKick(.02, .012),
  legR: { ball: APPUI, yaw: -52, heel: 30 },
}), 'chest')
const kickRecule = attach(vary(brut, {
  pelvis: { pos: [-0.012, .89, -0.015], yaw: -47, pitch: 5, roll: 0 },
  ...brasKick(0.018, 0.005),
  legR: { ball: [-.15, .08, -.2], yaw: -58, heel: 34 },
}), 'chest')
const kickSurvolD = attach(vary(brut, {
  pelvis: { pos: [-0.022, .895, -0.01], yaw: -49, pitch: 5, roll: 0 },
  ...brasKick(0.008, 0.01),
  legR: { ball: [-.2, .04, -.44], yaw: -62, heel: 28 },
}), 'chest')
export const kick: Move = {
  name: 'kick',
  data: { startup: 18, active: 3, recovery: 25, limb: 'legL', straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: kickCharge, label: 'pousse', ease: 'sine', offBalance: true },
    { f: 6, pose: kickPas, label: 'pas chassé', ease: 'sine', offBalance: true },
    { f: 8, pose: kickSurvol, label: 'pas chassé', ease: 'linear', offBalance: true },
    { f: 10, pose: kickAppui, label: 'appui', ease: 'out', offBalance: true },
    { f: 14, pose: kickArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 18, pose: kickImpact, label: 'impact', ease: { legL: late(1.35), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: lead(1.15) }, offBalance: true },
    { f: 21, pose: kickTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 29, pose: kickRetour, label: 'repli', ease: { legL: lead(1.45), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, offBalance: true },
    { f: 32, pose: kickSurvolG, label: 'redescend', ease: 'sine', offBalance: true },
    { f: 34, pose: kickPose, label: 'pose le pied', ease: 'out', offBalance: true },
    { f: 38, pose: kickTransfert, label: 'poids au milieu', ease: 'sine', offBalance: true },
    { f: 41, pose: kickRecule, label: 'recule', ease: 'sine', offBalance: true },
    { f: 44, pose: kickSurvolD, label: 'recule', ease: 'linear', offBalance: true },
    { f: 46, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Réactions : la silhouette change d'un coup avec le contact, puis elle revient lentement en garde.
// Touchée en haut : la tête part la première, le buste est rejeté en arrière, les bras s'ouvrent.
const touchHaut = attach(vary(brut, {
  pelvis: { pos: [-.05, .885, -.1], yaw: -56, pitch: -8, roll: 0 },
  chest: { twist: -14, bend: -14, lean: 4 },
  head: { yaw: -26, pitch: -26, roll: 8 },
  armL: { space: 'world', hand: [.34, 1.16, .36], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.42, 1.2, -.16], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 6 },
}), 'chest')
const touchHaut2 = vary(touchHaut, { pelvis: { pos: [-.05, .88, -.115], yaw: -57, pitch: -9, roll: 0 }, chest: { twist: -15, bend: -15.5, lean: 4 }, head: { yaw: -28, pitch: -29, roll: 9 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchHaut, label: 'touchée', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 8, pose: touchHaut2, label: 'encaisse', ease: 'out' },
    { f: 28, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touchée au ventre : pliée en deux autour du coup, tête en avant, bras qui se referment, talons décollés.
const touchVentre = attach(vary(brut, {
  pelvis: { pos: [-.05, .8, -.15], yaw: -46, pitch: 20, roll: 0 },
  chest: { twist: -4, bend: 40, lean: -3 },
  head: { yaw: -8, pitch: 26, roll: 0 },
  armL: { space: 'world', hand: [.12, .98, .22], elbow: [.9, -.4, -.2], palm: [-.8, .3, -.5], clav: [-2, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.12, .94, .12], elbow: [-.7, -.6, -.2], palm: [.8, -.1, .4], clav: [-2, 10], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 18 },
  legR: { ...brut.legR, heel: 36 },
}), 'chest')
const touchVentre2 = vary(touchVentre, { pelvis: { pos: [-.05, .79, -.165], yaw: -47, pitch: 21.5, roll: 0 }, chest: { twist: -4, bend: 42, lean: -3 }, head: { yaw: -8, pitch: 29, roll: 0 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchVentre, label: 'pliée', ease: 'out', shift: { head: 1 } },
    { f: 10, pose: touchVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Spécial : le direct chargé. La charge est une pose d'affiche, tenue en gros plan et vue presque de face :
// appuis larges, corps bas et penché, poing arrière armé haut et loin derrière l'oreille, poing avant fermé en
// garde sous le menton, tête droite et menton visible. Puis tout le corps passe derrière le poing arrière,
// bras tendu, et traverse la cible.
const superCharge = attach(vary(brut, {
  pelvis: { pos: [-.045, .8, -.08], yaw: -46, pitch: 12, roll: 0 },
  chest: { twist: -13, bend: 17, lean: -3 },
  head: { yaw: -6, pitch: 5, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.2, .3], elbow: [.7, -.7, .1], palm: [-.9, -.1, .4], clav: [4, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.44, 1.44, -.3], elbow: [-.6, .35, -1], palm: [.9, -.3, .2], clav: [10, -10], fingers: HAND.fist },
  legL: { ...brut.legL, knee: [.25, .1, 1] },
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const superCharge2 = vary(superCharge, { pelvis: { pos: [-.047, .79, -.09], yaw: -47, pitch: 12.5, roll: 0 }, chest: { twist: -14, bend: 18, lean: -3 } })
const superMonde = extend(vary(brut, {
  pelvis: { pos: [-.012, .8, .09], yaw: 14, pitch: 15, roll: 0 },
  chest: { twist: 30, bend: 22, lean: 4 },
  head: { yaw: 4, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.3, .95], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [3, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.06, .12], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, knee: [.3, .1, 1] },
  legR: { ...brut.legR, yaw: -8, heel: 64 },
}), 'R', .99)
const superImpact = attach(superMonde, 'chest', 'L')
const superBascule = between(superCharge2, superImpact, { pelvis: .55, armR: 0 })
const superTenue = vary(superImpact, { pelvis: { pos: [-.01, .797, .1], yaw: 15, pitch: 15.4, roll: 0 } })
const superTraverse = vary(superImpact, { pelvis: { pos: [-.002, .785, .17], yaw: 19, pitch: 18, roll: 0 }, chest: { twist: 34, bend: 26, lean: 5 }, legR: { ...superImpact.legR, yaw: -3, heel: 72 } })
const superSouffle = attach(vary(brut, {
  pelvis: { pos: [-.03, .85, .02], yaw: -24, pitch: 9, roll: 0 }, chest: { twist: 4, bend: 16, lean: 0 },
  armL: { space: 'world', hand: [.16, 1.2, .4], elbow: [.6, -1, -.1], palm: [-.6, -.8, 0], clav: [2, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.15, 1.26, .46], elbow: [-.6, -.9, -.2], palm: [.5, -.85, .1], clav: [4, 4], fingers: HAND.fist },
}), 'chest')
export const superMove: Move = {
  name: 'super',
  data: { startup: 27, active: 3, recovery: 19, limb: 'armR', power: true, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 10, pose: superCharge, label: 'charge', ease: { armR: 'sine', pelvis: 'out', chest: 'out', head: 'out', armL: 'out', legL: 'out', legR: 'out' } },
    { f: 15, pose: superCharge2, label: 'charge tenue', ease: 'sine' },
    { f: 24, pose: superBascule, label: 'bascule', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 27, pose: superImpact, label: 'impact', ease: { armR: 'in', pelvis: lead(1.25), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.2) } },
    { f: 29, pose: superTenue, label: 'tenue', ease: 'out' },
    { f: 34, pose: superTraverse, label: 'traverse', ease: 'out' },
    { f: 49, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// Projetée par un coup qui soulève : voir projection.ts.
export const launch = projection(garde)

// --- Dash avant (16 images) : elle se ramasse sur la jambe arrière, se jette au ras du sol buste en avant,
// jambe avant lancée, bras arrière à la traîne, et se reçoit bas sur le pied avant. Sur place : le jeu déplace.
const dashPousse = attach(vary(brut, {
  pelvis: { pos: [-.035, .82, -.07], yaw: -52, pitch: 12, roll: 0 },
  chest: { twist: -10, bend: 18, lean: 0 },
  head: { yaw: -4, pitch: -6, roll: 0 },
  armL: { ...brut.armL, hand: [.2, 1.02, .34] },
  armR: { ...brut.armR, hand: [-.26, 1.2, .0] },
  legR: { ...brut.legR, heel: 42 },
}), 'chest')
const dashVol = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .08], yaw: -40, pitch: 22, roll: 0 },
  chest: { twist: 8, bend: 22, lean: 0 },
  head: { yaw: -8, pitch: -20, roll: 0 },
  armL: { space: 'world', hand: [.2, 1.0, .56], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 6], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.37, .98, .18], clav: [0, -8] },
  legL: { ball: [.14, .12, .64], yaw: -8, heel: -10, knee: [.2, .3, 1] },
  legR: { ball: [-.2, .1, -.62], yaw: -50, heel: 60 },
}), 'chest')
const dashRecep = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .05], yaw: -46, pitch: 11, roll: 0 },
  chest: { twist: -4, bend: 15, lean: 0 },
  head: { yaw: -4, pitch: -4, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.06, .46] },
  armR: { ...brut.armR, hand: [-.29, 1.27, .13] },
  legR: { ...brut.legR, heel: 50 },
}), 'chest')
export const dash: Move = {
  name: 'dash', air: [4, 10],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: dashPousse, label: 'poussée', ease: 'out' },
    { f: 7, pose: dashVol, label: 'élan', ease: 'sine', shift: { armR: 1 }, offBalance: true },
    { f: 11, pose: dashRecep, label: 'réception', ease: 'sine', shift: { armR: 2 }, offBalance: true },
    { f: 16, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Victoire (110 images) : elle souffle, se tourne vers la caméra, plante un poing sur la hanche et
// lève l'autre vers le ciel, hanche sortie, menton haut. Puis elle tient la pose en respirant.
const winSouffle = attach(vary(brut, {
  pelvis: { pos: [-.03, .93, -.02], yaw: -58, pitch: 2, roll: 0 },
  chest: { twist: -8, bend: 8, lean: 0 },
  head: { yaw: -20, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.12, .92, .28], elbow: [.5, -.6, -.5], palm: [-.8, -.3, -.5], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.26, .9, -.02], elbow: [-.5, -.6, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed },
  legR: { ...brut.legR, heel: 6 },
}), 'chest')
const winPose = attach(vary(brut, {
  pelvis: { pos: [-.04, .955, -.04], yaw: -74, pitch: -2, roll: 5 },
  chest: { twist: -10, bend: -4, lean: -5 },
  head: { yaw: -68, pitch: -8, roll: 4 },
  armL: { space: 'world', hand: [-.1, 1.0, .25], elbow: [.3, -.1, 1], palm: [.2, -.2, -1], clav: [4, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.14, 1.92, -.3], elbow: [.1, -.4, -1], palm: [.2, 0, 1], clav: [14, 0], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -40 },
  legR: { ...brut.legR, yaw: -76, heel: 0 },
}), 'chest')
const winPose2 = vary(winPose, { pelvis: { pos: [-.04, .948, -.04], yaw: -74, pitch: -2, roll: 5 }, chest: { twist: -10, bend: -2.4, lean: -5 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 16, pose: winSouffle, label: 'souffle', ease: 'sine', shift: { armL: 2, armR: 3, head: 3 } },
    { f: 40, pose: winPose, label: 'poing levé', ease: { armR: 'inOut', pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' }, shift: { head: 2 } },
    { f: 72, pose: winPose2, label: 'respire', ease: 'sine' },
    { f: 110, pose: winPose, label: 'poing levé', ease: 'sine' },
  ],
}

// --- Marche (16 images, boucle) : pas de boxe. Le pied avant part, le corps passe dessus, le pied arrière rattrape ;
// les pieds ne se croisent jamais. Sur place : le jeu déplace à `travel` m/s, les pieds posés reculent à cette vitesse.
const VM = 1.8, PM = VM / 60 * 4
const pasL = (z: number, y = 0, heel = 0) => ({ ...brut.legL, ball: [.14, y, z] as [number, number, number], heel })
const pasR = (z: number, y = 0, heel = 24) => ({ ...brut.legR, ball: [-.2, y, z] as [number, number, number], heel })
const marche = (y: number, legL: Pose['legL'], legR: Pose['legR'], bend = 10) => attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, y, 0], pitch: 6 }, chest: { twist: -8, bend, lean: 0 }, legL, legR }), 'chest')
const jambesM = { legL: 'linear', legR: 'linear', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine' } as const
const m0 = marche(.9, pasL(.38 - PM, 0, 22), pasR(-.38 + PM, 0, 20), 9)
const m1 = marche(.915, pasL(.38, .1, 6), pasR(-.38, 0, 30), 10)
const m2 = marche(.85, pasL(.38 + PM, 0, 0), pasR(-.38 - PM, 0, 44), 12)
const m3 = marche(.915, pasL(.38, 0, 10), pasR(-.38, .09, 34), 10)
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
// --- Marche arrière : le même pas à l'envers. Le pied arrière recule d'abord, le pied avant suit.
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

// --- Garde haute : avant-bras remontés devant le visage, menton rentré, poids un peu en arrière.
// Trois clips : l'entrée, la tenue en boucle, et le petit choc encaissé sur les avant-bras.
const bouclier = attach(vary(brut, {
  pelvis: { pos: [-.04, .87, -.06], yaw: -44, pitch: 6, roll: 0 },
  chest: { twist: -4, bend: 14, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.5, .34], elbow: [.4, -1, -.1], palm: [-.9, 0, -.3], clav: [6, 6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.12, 1.5, .24], elbow: [-.3, -1, -.2], palm: [.9, 0, .3], clav: [6, 4], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 14 },
}), 'chest')
const bouclier2 = vary(bouclier, { pelvis: { pos: [-.04, .862, -.062], yaw: -44, pitch: 6.5, roll: 0 }, chest: { twist: -4, bend: 15.5, lean: 0 } })
export const guardIn: Move = {
  name: 'guard_in', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: bouclier, label: 'garde haute', ease: 'out', shift: { armR: 1 } },
  ],
}
export const guard: Move = {
  name: 'guard', loop: true,
  keys: [
    { f: 0, pose: bouclier, label: 'garde haute' },
    { f: 15, pose: bouclier2, label: 'respire', ease: 'sine' },
    { f: 30, pose: bouclier, label: 'garde haute', ease: 'sine' },
  ],
}
const bouclierChoc = attach(vary(brut, {
  pelvis: { pos: [-.05, .85, -.11], yaw: -46, pitch: 3, roll: 0 },
  chest: { twist: -7, bend: 11, lean: 0 },
  head: { yaw: -2, pitch: 15, roll: 0 },
  armL: { space: 'world', hand: [.09, 1.47, .25], elbow: [.4, -1, -.1], palm: [-.9, 0, -.3], clav: [6, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.13, 1.47, .15], elbow: [-.3, -1, -.2], palm: [.9, 0, .3], clav: [6, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 6 },
}), 'chest')
export const block: Move = {
  name: 'block', react: true,
  keys: [
    { f: 0, pose: bouclier, label: 'garde haute' },
    { f: 3, pose: bouclierChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } },
    { f: 13, pose: bouclier, label: 'garde haute', ease: 'inOut' },
  ],
}

// --- Saut (37 images) : appel bas, montée jambes à la traîne, sommet genoux groupés, descente jambes tendues
// vers le sol, réception amortie. Le bassin reste à hauteur constante en l'air : le jeu donne la hauteur.
const sautAppel = attach(vary(brut, {
  pelvis: { pos: [-.03, .74, -.01], yaw: -50, pitch: 12, roll: 0 },
  chest: { twist: -8, bend: 18, lean: 0 },
  head: { yaw: -4, pitch: -4, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.0, .4] },
  armR: { ...brut.armR, hand: [-.26, 1.12, .1] },
  legR: { ...brut.legR, heel: 36 },
}), 'chest')
const sautMonte = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -50, pitch: 0, roll: 0 },
  chest: { twist: -8, bend: 2, lean: 0 },
  head: { yaw: -4, pitch: 10, roll: 0 },
  armL: { ...brut.armL, hand: [.17, 1.2, .44] },
  armR: { ...brut.armR, hand: [-.23, 1.4, .12] },
  legL: { ball: [.14, .08, .3], yaw: -12, heel: 50 },
  legR: { ball: [-.2, .1, -.34], yaw: -62, heel: 60 },
}), 'chest')
const sautSommet = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -50, pitch: 8, roll: 0 },
  chest: { twist: -8, bend: 12, lean: 0 },
  head: { yaw: -4, pitch: 2, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.16, .48] },
  armR: { ...brut.armR, hand: [-.24, 1.34, .14] },
  legL: { ball: [.14, .42, .36], yaw: -12, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.2, .4, -.16], yaw: -50, heel: 40, knee: [-.4, .4, 1] },
}), 'chest')
const sautDescend = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -50, pitch: 4, roll: 0 },
  chest: { twist: -8, bend: 8, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { ...brut.armL, hand: [.2, 1.2, .46] },
  armR: { ...brut.armR, hand: [-.26, 1.42, .1] },
  legL: { ball: [.14, .1, .42], yaw: -12, heel: 30 },
  legR: { ball: [-.2, .08, -.4], yaw: -62, heel: 44 },
}), 'chest')
const sautRecep = attach(vary(brut, {
  pelvis: { pos: [-.03, .78, -.01], yaw: -50, pitch: 10, roll: 0 },
  chest: { twist: -8, bend: 16, lean: 0 },
  head: { yaw: -4, pitch: -2, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.04, .42] },
  armR: { ...brut.armR, hand: [-.25, 1.2, .1] },
  legR: { ...brut.legR, heel: 30 },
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

// --- Accroupi : elle s'assoit sur ses talons, dos rond, mains devant le visage, prête à repartir.
// Quatre clips : l'entrée, la tenue en boucle, la garde basse en boucle et le retour debout.
const accroupi = attach(vary(brut, {
  pelvis: { pos: [-.04, .56, -.08], yaw: -46, pitch: 8, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.16, 1.0, .38], elbow: [.6, -.7, -.2], palm: [-.8, -.3, -.5], clav: [0, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.22, 1.1, .1], elbow: [-.5, -.9, -.2], palm: [.8, -.1, .6], clav: [3, 2], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 50 },
}), 'chest')
const accroupi2 = vary(accroupi, { pelvis: { pos: [-.04, .552, -.082], yaw: -46, pitch: 8.5, roll: 0 }, chest: { twist: -6, bend: 17.5, lean: 0 } })
export const crouchIn: Move = {
  name: 'crouch_in', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: accroupi, label: 'accroupie', ease: 'out', shift: { armL: 1, armR: 1 } },
  ],
}
export const crouch: Move = {
  name: 'crouch', loop: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupie' },
    { f: 16, pose: accroupi2, label: 'respire', ease: 'sine' },
    { f: 32, pose: accroupi, label: 'accroupie', ease: 'sine' },
  ],
}
export const crouchOut: Move = {
  name: 'crouch_out', react: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupie' },
    { f: 7, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
// Garde basse : le bras avant descend devant le tibia, le bras arrière couvre le menton.
const bouclierBas = attach(vary(brut, {
  pelvis: { pos: [-.045, .56, -.09], yaw: -46, pitch: 8, roll: 0 },
  chest: { twist: -5, bend: 18, lean: 0 },
  head: { yaw: -4, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.14, .68, .44], elbow: [.6, -.3, -.4], palm: [-.9, 0, -.3], clav: [0, 6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.1, .16], elbow: [-.4, -1, -.2], palm: [.9, 0, .3], clav: [5, 4], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 50 },
}), 'chest')
const bouclierBas2 = vary(bouclierBas, { pelvis: { pos: [-.045, .553, -.092], yaw: -46, pitch: 8.5, roll: 0 }, chest: { twist: -5, bend: 19.4, lean: 0 } })
export const lowGuard: Move = {
  name: 'low_guard', loop: true,
  keys: [
    { f: 0, pose: bouclierBas, label: 'garde basse' },
    { f: 15, pose: bouclierBas2, label: 'respire', ease: 'sine' },
    { f: 30, pose: bouclierBas, label: 'garde basse', ease: 'sine' },
  ],
}

// --- Se relever (26 images) depuis la fin de la projection : elle se redresse assise d'un coup de reins, ramène
// les pieds sous elle, bascule le poids dessus et repousse le sol, pied arrière qui repart en garde.
const releveAssise: Pose = attach({
  pelvis: { pos: [-.04, .27, -.04], yaw: -30, pitch: -24, roll: 0 },
  chest: { twist: 0, bend: 30, lean: 0 },
  head: { yaw: -10, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.36, .5, .3], elbow: [.7, -.3, -.4], palm: [-.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.5, .46, .12], elbow: [-.7, -.3, -.4], palm: [.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ball: [.18, 0, .62], yaw: 6, heel: 0, knee: [.3, 1, .3] },
  legR: { ball: [-.24, 0, .5], yaw: -20, heel: 0, knee: [-.4, 1, .3] },
}, 'chest')
const releveAccroupie: Pose = attach({
  pelvis: { pos: [-.03, .5, .24], yaw: -40, pitch: 18, roll: 0 },
  chest: { twist: -4, bend: 24, lean: 0 },
  head: { yaw: -6, pitch: -6, roll: 0 },
  armL: { space: 'world', hand: [.2, .8, .62], elbow: [.6, -.6, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.28, .86, .4], elbow: [-.6, -.7, -.3], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.fist },
  legL: { ball: [.16, 0, .56], yaw: -4, heel: 0, knee: [.3, .4, 1] },
  legR: { ball: [-.22, 0, .2], yaw: -40, heel: 46, knee: [-.6, .3, .8] },
}, 'chest')
const relevePousse: Pose = attach(vary(brut, {
  pelvis: { pos: [-.03, .78, .06], yaw: -48, pitch: 12, roll: 0 },
  chest: { twist: -8, bend: 16, lean: 0 },
  armL: { ...brut.armL, hand: [.18, 1.02, .52] },
  armR: { ...brut.armR, hand: [-.25, 1.2, .2] },
  legL: { ...brut.legL, ball: [.15, 0, .5] },
  legR: { ball: [-.2, .07, -.16], yaw: -56, heel: 34 },
}), 'chest')
export const rise: Move = {
  name: 'rise', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: couche, label: 'couché' },
    { f: 8, pose: releveAssise, label: 'assise', ease: 'inOut', shift: { armL: 1, armR: 2 } },
    { f: 15, pose: releveAccroupie, label: 'accroupie', ease: 'sine' },
    { f: 21, pose: relevePousse, label: 'pousse', ease: 'sine', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Balayage (accroupie) : elle s'assoit sur la jambe arrière, tourne la hanche et fauche au ras du sol avec la
// jambe avant tendue, buste en arrière pour faire contrepoids. Part de l'accroupi et y revient.
const balaiArme = attach(vary(brut, {
  pelvis: { pos: [-.05, .54, -.14], yaw: -40, pitch: 6, roll: 0 },
  chest: { twist: -10, bend: 18, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.16, .98, .3], elbow: [.6, -.7, -.2], palm: [-.8, -.3, -.5], clav: [0, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.06, .02], elbow: [-.5, -.9, -.2], palm: [.8, -.1, .6], clav: [3, 2], fingers: HAND.fist },
  legL: { ball: [.14, .08, .44], yaw: -12, heel: 10, knee: [.4, .4, 1] },
  legR: { ...brut.legR, heel: 56 },
}), 'chest')
const balaiImpact = attach(vary(brut, {
  pelvis: { pos: [-.05, .5, -.1], yaw: -66, pitch: -4, roll: 14 },
  chest: { twist: 6, bend: 12, lean: -8 },
  head: { yaw: -10, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.2, .92, .1], elbow: [.6, -.6, -.4], palm: [-.8, -.3, -.5], clav: [0, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, .98, -.14], elbow: [-.6, -.8, -.2], palm: [.8, -.1, .6], clav: [3, -2], fingers: HAND.fist },
  legL: { ball: [.08, .1, .9], yaw: -44, heel: -10, roll: 50, knee: [-.4, .6, .6] },
  legR: { ...brut.legR, yaw: -84, heel: 50 },
}), 'chest')
const balaiTenue = vary(balaiImpact, { pelvis: { pos: [-.05, .5, -.095], yaw: -67, pitch: -4, roll: 14 }, legL: { ...balaiImpact.legL, ball: [.07, .1, .905] } })
const balaiRetour = attach(vary(brut, {
  pelvis: { pos: [-.045, .54, -.11], yaw: -52, pitch: 4, roll: 4 },
  chest: { twist: -4, bend: 16, lean: -2 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.17, .98, .3], elbow: [.6, -.7, -.2], palm: [-.8, -.3, -.5], clav: [0, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.06, .04], elbow: [-.5, -.9, -.2], palm: [.8, -.1, .6], clav: [3, 2], fingers: HAND.fist },
  legL: { ball: [.14, .1, .5], yaw: -16, heel: 10, knee: [.3, .5, 1] },
  legR: { ...brut.legR, yaw: -66, heel: 54 },
}), 'chest')
export const sweep: Move = {
  name: 'sweep',
  data: { startup: 9, active: 3, recovery: 15, limb: 'legL' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: accroupi, label: 'accroupie' },
    { f: 4, pose: balaiArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 9, pose: balaiImpact, label: 'impact', ease: { legL: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, offBalance: true },
    { f: 12, pose: balaiTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 19, pose: balaiRetour, label: 'repli', ease: 'sine', offBalance: true },
    { f: 24, pose: vary(accroupi, { legL: { ...brut.legL, ball: [.14, .04, .44], heel: 0 } }), label: 'pose le pied', ease: 'linear', offBalance: true },
    { f: 27, pose: accroupi, label: 'accroupie', ease: 'out' },
  ],
}

// --- Coup de pied sauté : au sommet du saut elle groupe le genou avant, puis détend la jambe vers l'avant et le
// bas, talon en premier, buste en arrière, l'autre jambe repliée sous elle. Part de la pose « sommet » du saut
// et y revient. Entièrement en l'air : le jeu donne la hauteur.
const sauteArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -48, pitch: -2, roll: 0 },
  chest: { twist: -6, bend: 10, lean: 0 },
  head: { yaw: -4, pitch: 4, roll: 0 },
  armL: { ...brut.armL, hand: [.2, 1.2, .4] },
  armR: { ...brut.armR, hand: [-.25, 1.34, .1] },
  legL: { ball: [.14, .5, .3], yaw: -12, heel: 10, knee: [.2, .7, 1] },
  legR: { ball: [-.2, .42, -.2], yaw: -50, heel: 40, knee: [-.4, .3, 1] },
}), 'chest')
const sauteImpact = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -42, pitch: -16, roll: 0 },
  chest: { twist: 2, bend: 8, lean: 0 },
  head: { yaw: -2, pitch: 10, roll: 0 },
  armL: { ...brut.armL, hand: [.24, 1.26, .26] },
  armR: { ...brut.armR, hand: [-.32, 1.2, -.12] },
  legL: { ball: [.1, .36, .89], yaw: -8, heel: -34, knee: [.1, 1, .3] },
  legR: { ball: [-.2, .5, -.12], yaw: -50, heel: 50, knee: [-.5, .3, 1] },
}), 'chest')
const sauteTenue = vary(sauteImpact, { legL: { ...sauteImpact.legL, ball: [.1, .355, .894] } })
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

// --- Choc encaissé en garde basse (14 images) : elle se tasse derrière ses bras, repoussée sur le talon arrière.
const bouclierBasChoc = attach(vary(brut, {
  pelvis: { pos: [-.055, .545, -.13], yaw: -46, pitch: 5, roll: 0 },
  chest: { twist: -7, bend: 22, lean: 0 },
  head: { yaw: -4, pitch: 12, roll: 0 },
  armL: { space: 'world', hand: [.13, .7, .36], elbow: [.6, -.3, -.4], palm: [-.9, 0, -.3], clav: [0, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.19, 1.07, .1], elbow: [-.4, -1, -.2], palm: [.9, 0, .3], clav: [6, 4], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
export const blockLow: Move = {
  name: 'block_low', react: true,
  keys: [
    { f: 0, pose: bouclierBas, label: 'garde basse' },
    { f: 3, pose: bouclierBasChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } },
    { f: 13, pose: bouclierBas, label: 'garde basse', ease: 'inOut' },
  ],
}

// --- Touchée accroupie : la tête part en arrière, le buste se redresse d'un coup, les bras s'ouvrent, elle
// retombe assise sur ses talons.
const touchBas = attach(vary(brut, {
  pelvis: { pos: [-.055, .58, -.15], yaw: -52, pitch: -4, roll: 0 },
  chest: { twist: -12, bend: -6, lean: 3 },
  head: { yaw: -20, pitch: -22, roll: 6 },
  armL: { space: 'world', hand: [.3, .92, .3], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.38, .96, -.12], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 },
  legR: { ...brut.legR, heel: 38 },
}), 'chest')
const touchBas2 = vary(touchBas, { pelvis: { pos: [-.055, .575, -.162], yaw: -53, pitch: -5, roll: 0 }, chest: { twist: -13, bend: -7.5, lean: 3 }, head: { yaw: -22, pitch: -25, roll: 7 } })
export const hitLow: Move = {
  name: 'hit_low', react: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupie' },
    { f: 2, pose: touchBas, label: 'touchée', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 8, pose: touchBas2, label: 'encaisse', ease: 'out' },
    { f: 28, pose: accroupi, label: 'accroupie', ease: 'inOut', shift: { head: -2 } },
  ],
}

// --- Coup de poing sauté : au sommet du saut elle arme le poing arrière haut derrière l'oreille et l'abat vers
// l'avant et le bas, épaule engagée, jambes groupées. Part de la pose « sommet » du saut et y revient.
const poingSauteArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -58, pitch: 3, roll: 0 },
  chest: { twist: -13, bend: 5, lean: 0 },
  head: { yaw: -8, pitch: 4, roll: 0 },
  armL: { ...brut.armL, hand: [.21, 1.14, .38] },
  armR: { space: 'world', hand: [-.34, 1.6, -.14], elbow: [-.8, .2, -.6], palm: [.6, -.2, .8], clav: [8, -8], fingers: HAND.fist },
  legL: { ball: [.14, .44, .34], yaw: -12, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.2, .36, -.2], yaw: -50, heel: 40, knee: [-.4, .4, 1] },
}), 'chest')
const poingSauteMonde = extend(vary(brut, {
  pelvis: { pos: [-.03, .9, 0], yaw: -22, pitch: 15, roll: 0 },
  chest: { twist: 24, bend: 20, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.26, 1.1, .12] },
  armR: { space: 'world', hand: [.02, 1.0, .9], elbow: [-.7, .5, -.4], palm: [0, -1, .2], clav: [-2, 14], fingers: HAND.fist },
  legL: { ball: [.14, .34, .32], yaw: -12, heel: 20, knee: [.2, .5, 1] },
  legR: { ball: [-.2, .44, -.24], yaw: -46, heel: 50, knee: [-.4, .3, 1] },
}), 'R', .99)
const poingSauteImpact = attach(poingSauteMonde, 'chest', ['armL'])
const poingSauteTenue = between(poingSauteImpact, vary(poingSauteImpact, { pelvis: { pos: [-.03, .9, 0], yaw: -20, pitch: 16, roll: 0 }, chest: { twist: 25, bend: 21, lean: 0 } }), .4)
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

// --- Recul rapide (16 images) : elle se ramasse sur la jambe avant, se jette en arrière au ras du sol, buste
// encore tourné vers l'adversaire, garde haute, et se reçoit sur le pied arrière. Sur place : le jeu déplace.
const reculPousse = attach(vary(brut, {
  pelvis: { pos: [-.03, .79, .05], yaw: -50, pitch: 12, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.12, .44] },
  armR: { ...brut.armR, hand: [-.24, 1.28, .12] },
  legL: { ...brut.legL, heel: 24 },
}), 'chest')
const reculVol = attach(vary(brut, {
  pelvis: { pos: [-.05, .8, -.17], yaw: -56, pitch: -10, roll: 0 },
  chest: { twist: -12, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 8, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.12, .4] },
  armR: { ...brut.armR, hand: [-.3, 1.22, -.08] },
  legL: { ball: [.14, .16, .56], yaw: -8, heel: -14, knee: [.2, .3, 1] },
  legR: { ball: [-.2, .14, -.66], yaw: -50, heel: 30 },
}), 'chest')
const reculRecep = attach(vary(brut, {
  pelvis: { pos: [-.055, .76, -.15], yaw: -52, pitch: 8, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: { ...brut.armL, hand: [.17, 1.1, .36] },
  armR: { ...brut.armR, hand: [-.25, 1.26, .04] },
  legR: { ...brut.legR, heel: 14 },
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
export const run = courseDe(brut)

// Gestes aériens (combat vertical) : voir airs.ts.
export const { airUppercut, airSmash, airDash, airHit, doubleJump } = airsDe(brut, sautSommet)

// Saisie par le lutteur : le clip de la victime (voir prises.ts), joué en même temps que sa `prise`.
export const priseSubie = priseSubi(garde)
export const priseDosSubie = priseSubi(garde, { nom: 'prise_dos_subi', derriere: true })
export const priseCourseSubie = priseSubi(garde, { nom: 'prise_course_subi', depart: 9, haut: 1.34, porte: .5, chute: .9 })

// Réactions aux gros coups (voir reactions.ts).
export const { hitHautFort, hitVentreFort } = reactionsDe(brut, garde)
