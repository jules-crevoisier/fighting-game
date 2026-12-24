// La Colosse : ses propres poses. Deux mètres huit, des bras énormes, un gantelet au bras droit. Elle est lente et très
// ancrée : appuis larges, pieds à plat, buste droit, le poing gauche tendu devant elle tient l'adversaire à distance,
// le gantelet attend armé contre la poitrine. Elle ne sautille pas, elle respire lourdement. Ses coups partent tard,
// traversent tout, et elle encaisse en bougeant à peine.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { rebondDe } from './rebond.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { dashDe } from './elan.ts'
import { ko as chuteKo, posesProjection as P, projection } from './projection.ts'
import { serieDe } from './serie.ts'
import { priseSubi } from './prises.ts'

// Le lutteur masqué : garde de lutte, basse et de face, buste penché, les deux poings devant lui prêts à saisir.
const brut: Pose = {
  pelvis: { pos: [-.02, .87, -.02], yaw: -34, pitch: 5, roll: 0 },
  chest: { twist: -3, bend: 10, lean: 0 },
  head: { yaw: -4, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.2, 1.22, .47], elbow: [.8, -.6, -.2], palm: [-.8, -.3, -.5], clav: [2, 5], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.22, .2], elbow: [-.8, -.6, -.3], palm: [.8, -.1, .6], clav: [2, 3], fingers: HAND.fist },
  legL: { ball: [.2, 0, .4], yaw: -14, heel: 0 },
  legR: { ball: [-.26, 0, -.4], yaw: -58, heel: 0 },
}
export const garde = attach(brut, 'chest')
// Elle respire : le buste se gonfle, les poings montent d'un rien, puis tout redescend. Les pieds ne bougent pas.
const inspire = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .908, -.026] }, chest: { twist: -3, bend: 5.5, lean: 0 }, armL: { ...brut.armL, hand: [.16, 1.315, .495] } }), 'chest')
const expire = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .888, -.012], pitch: 4 }, chest: { twist: -5, bend: 9, lean: 0 }, armL: { ...brut.armL, hand: [.16, 1.28, .505] } }), 'chest')
export const attente: Move = rebondDe(brut, { temps: 13, bas: .045, haut: .015, pendule: .035, roulis: .02, epaules: 6, talons: 9, mains: .04, retard: 3 })

// --- Jab : le poing gauche recule d'un rien puis part droit, l'épaule derrière lui. Lent pour un jab, mais long.
const jabArme = attach(vary(brut, {
  pelvis: { pos: [-.034, .895, -.035], yaw: -36, pitch: 3.5, roll: 0 },
  chest: { twist: 0, bend: 8, lean: 1 },
  armL: { ...brut.armL, hand: [.24, 1.3, .3] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .875, .03], yaw: -54, pitch: 8, roll: 0 },
  chest: { twist: -20, bend: 13, lean: -3 },
  head: { yaw: -16, pitch: 9, roll: 0 },
  armR: { space: 'world', hand: [-.36, 1.2, -.02], elbow: [-.6, -.5, -.7], palm: [.9, -.2, .3], clav: [2, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.03, 1.42, .92], elbow: [.6, -.75, 0], palm: [-.25, -1, 0], clav: [5, 5], fingers: HAND.fist },
}), 'L', .985)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.017, .871, .05], yaw: -54.5, pitch: 8.5, roll: 0 }, chest: { twist: -20.5, bend: 13.5, lean: -3.2 } })
// Elle ne retient pas son poids : après le contact tout le buste continue de tomber vers l'avant.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.012, .862, .1], yaw: -56, pitch: 10.5, roll: 0 }, chest: { twist: -22, bend: 16, lean: -4 }, head: { yaw: -18, pitch: 10, roll: 0 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 7, active: 3, recovery: 16, limb: 'armL', range: .76, straight: true },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 7, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 10, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 14, pose: jabTraverse, label: 'traverse', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Le gantelet : elle l'arme loin derrière l'épaule, tout le buste se visse, puis la hanche et l'épaule passent
// devant et le gantelet traverse. Elle reste longtemps sur la fin du coup.
const crossArme = attach(vary(brut, {
  pelvis: { pos: [-.045, .87, -.1], yaw: -58, pitch: 3, roll: 0 },
  chest: { twist: -18, bend: 9, lean: 5 },
  head: { yaw: -16, pitch: 8, roll: 0 },
  armR: { space: 'world', hand: [-.38, 1.3, -.12], elbow: [-.6, -.5, -.7], palm: [.9, -.2, .3], clav: [4, -8], fingers: HAND.fist },
  armL: { ...brut.armL, hand: [.2, 1.26, .42] },
  legL: { ...brut.legL, ball: [.2, .05, .4] },   // le pied avant se lève : pas d'approche
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .85, .12], yaw: 8, pitch: 12, roll: 0 },
  chest: { twist: 28, bend: 17, lean: 4 },
  head: { yaw: 2, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.38, .9], elbow: [-.6, -.75, 0], palm: [.2, -1, 0], clav: [5, 6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.28, 1.2, .16], elbow: [.7, -.7, -.3], palm: [-.9, -.1, -.3], clav: [2, -4], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -10, heel: 54 },
}), 'R', .98)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = between(crossImpact, vary(crossImpact, { pelvis: { pos: [-.009, .848, .124], yaw: 8.2, pitch: 12.1, roll: 0 }, chest: { twist: 28.4, bend: 17.4, lean: 4.1 }, legR: { ...brut.legR, yaw: -9, heel: 57 } }), .4)
const crossTraverse = vary(crossImpact, { pelvis: { pos: [-.002, .83, .2], yaw: 13, pitch: 15, roll: 0 }, chest: { twist: 32, bend: 22, lean: 5 }, legR: { ...brut.legR, yaw: -5, heel: 64 } })
// Au retour le gantelet revient poing en avant, paume encore vers le bas : sans cette pose le poignet cassait.
const crossRetour = attach(vary(brut, {
  pelvis: { pos: [-.02, .88, .03], yaw: -22, pitch: 6, roll: 0 },
  chest: { twist: 8, bend: 10, lean: 1 },
  armR: { space: 'world', hand: [-.16, 1.3, .44], elbow: [-.7, -.7, -.2], palm: [.45, -.85, .2], clav: [3, 3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -40, heel: 22 },
}), 'chest')
// Le pied avant retombe : le corps est déjà engagé, le gantelet encore loin derrière.
const crossMi = between(crossArme, attach(crossImpact, 'chest', 'R'), { pelvis: .5, armR: .15 })
const crossPas = vary(crossMi, { legL: { ...crossMi.legL, ball: crossImpact.legL.ball } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 13, active: 4, recovery: 27, limb: 'armR', power: true, range: .78, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: crossArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 10, pose: crossPas, label: 'pas', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 13, pose: crossImpact, label: 'impact', ease: { armR: 'in', pelvis: 'out', chest: 'out', head: 'out', armL: 'out', legL: 'out', legR: 'out' } },
    { f: 17, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 23, pose: crossTraverse, label: 'traverse', ease: 'out' },
    { f: 34, pose: crossRetour, label: 'retour', ease: 'inOut' },
    { f: 44, pose: garde, label: 'garde', ease: 'inOut' },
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

// --- Uppercut du gantelet : elle descend très bas, poing arrière près du sol, puis tout le corps se déplie vers le haut :
// jambes, hanche arrière qui passe, dos qui se cambre, bras tendu au-dessus de la tête, talons décollés.
const upperArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .79, -.03], yaw: -50, pitch: 16, roll: 0 },
  chest: { twist: -4, bend: 26, lean: 6 },
  head: { yaw: -16, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.46, .72, -.04], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 1.0, .42], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 16 },
  legL: { ...brut.legL, ball: [.2, .05, .4] },   // le pied avant se lève : pas d'approche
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
  data: { startup: 15, active: 3, recovery: 21, limb: 'armR', power: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 9, pose: upperArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 13, pose: upperPas, label: 'pas', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 15, pose: upperImpact, label: 'impact', ease: { armR: 'linear', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 17, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 39, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Spécial « Marteau » : elle monte le gantelet très haut derrière la tête, dos cambré, et le tient là.
// Puis tout s'abat : les genoux plient, le buste se casse en avant et le gantelet écrase devant elle.
const superCharge = attach(extend(vary(brut, {
  pelvis: { pos: [-.04, .91, -.03], yaw: -30, pitch: -1, roll: 0 },
  chest: { twist: -10, bend: -13, lean: 0 },
  head: { yaw: -6, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.3, 2.0, -.16], elbow: [-.9, .1, -.4], palm: [.3, .2, 1], clav: [14, -4], fingers: HAND.fist },
  armL: { ...brut.armL, hand: [.2, 1.26, .46] },
}), 'R', .94), 'chest')
const superCharge2 = vary(superCharge, { pelvis: { pos: [-.042, .915, -.035], yaw: -31, pitch: -1.5, roll: 0 }, chest: { twist: -11, bend: -14.5, lean: 0 } })
const superMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .79, -.1], yaw: -2, pitch: 18, roll: 0 },
  chest: { twist: 14, bend: 24, lean: 2 },
  head: { yaw: 0, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.08, .98, .74], elbow: [-.8, .3, -.2], palm: [.2, -1, .2], clav: [2, 6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.32, 1.02, .1], elbow: [.7, -.5, -.5], palm: [-.9, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -30, heel: 34 },
  legL: { ...brut.legL, knee: [.8, .2, 1] },
}), 'R', .95)
const superImpact = attach(superMonde, 'chest')   // le gantelet suit le buste : c'est le corps entier qui s'abat
const superTenue = vary(superImpact, { pelvis: { pos: [-.01, .787, -.098], yaw: -1.8, pitch: 18.2, roll: 0 }, chest: { twist: 14.2, bend: 24.3, lean: 2 } })
const superTraverse = vary(superImpact, { pelvis: { pos: [-.01, .772, -.1], yaw: -2, pitch: 20, roll: 0 }, chest: { twist: 14, bend: 27, lean: 2 } })
const superRetour = attach(vary(brut, {
  pelvis: { pos: [-.02, .87, .03], yaw: -24, pitch: 8, roll: 0 },
  chest: { twist: 4, bend: 13, lean: 1 },
  armR: { space: 'world', hand: [-.18, 1.2, .44], elbow: [-.7, -.6, -.2], palm: [.45, -.85, .2], clav: [3, 3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -44, heel: 16 },
}), 'chest')
export const superMove: Move = {
  name: 'super',
  data: { startup: 27, active: 4, recovery: 28, limb: 'armR', power: true, straight: .985 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 12, pose: superCharge, label: 'charge', ease: 'out' },
    { f: 20, pose: superCharge2, label: 'charge tenue', ease: 'sine' },
    { f: 27, pose: superImpact, label: 'impact', ease: { armR: late(1.6), pelvis: 'inOut', chest: late(1.2), head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' }, offBalance: true },
    { f: 31, pose: superTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 37, pose: superTraverse, label: 'traverse', ease: 'out', offBalance: true },
    { f: 48, pose: superRetour, label: 'retour', ease: 'inOut' },
    { f: 59, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}


// Dash avant : voir elan.ts. Pour son poids, un pas glissé : les pieds restent au sol, tout le corps plonge.
export const dash = dashDe(brut, .8, 0)

// --- Victoire (110 images) : elle se redresse de toute sa hauteur, se tourne vers la caméra et monte les deux
// bras en équerre, poings serrés, grand sourire. Puis elle tient la pose en respirant fort.
const winDebout = attach(vary(brut, {
  pelvis: { pos: [-.03, .96, -.02], yaw: -56, pitch: 1, roll: 0 },
  chest: { twist: -6, bend: 4, lean: 0 },
  head: { yaw: -30, pitch: 5, roll: 0 },
  armL: { space: 'world', hand: [.06, 1.0, .5], elbow: [.4, -.5, .6], palm: [-.6, -.3, -.7], clav: [0, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.4, 1.0, -.1], elbow: [-.5, -.5, -.6], palm: [.6, -.5, .5], clav: [0, 0], fingers: HAND.fist },
}), 'chest')
const winBiceps = attach(vary(brut, {
  pelvis: { pos: [-.04, .945, -.02], yaw: -76, pitch: -2, roll: 0 },
  chest: { twist: -8, bend: -5, lean: 0 },
  head: { yaw: -80, pitch: -4, roll: 0 },
  armL: { space: 'world', hand: [-.14, 1.7, .5], elbow: [.1, -.4, 1], palm: [0, 0, -1], clav: [10, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.14, 1.7, -.54], elbow: [.1, -.4, -1], palm: [0, 0, 1], clav: [10, 0], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -44 },
  legR: { ...brut.legR, yaw: -74 },
}), 'chest')
const winBiceps2 = vary(winBiceps, { pelvis: { pos: [-.04, .938, -.02], yaw: -76, pitch: -2, roll: 0 }, chest: { twist: -8, bend: -3, lean: 0 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 20, pose: winDebout, label: 'se redresse', ease: 'sine', shift: { armL: 2, armR: 3, head: 3 } },
    { f: 42, pose: winBiceps, label: 'biceps', ease: 'inOut', shift: { head: 2 } },
    { f: 76, pose: winBiceps2, label: 'respire', ease: 'sine' },
    { f: 110, pose: winBiceps, label: 'biceps', ease: 'sine' },
  ],
}

// --- Projection : les poses communes, avec ses jambes à elle. Ses cuisses sont trop épaisses pour monter côte à
// côte : la jambe avant passe plus haut, les deux s'écartent un peu, le genou arrière s'ouvre vers l'extérieur au
// sommet et le pied arrière reste dans l'axe du genou. Couchée, son bassin repose 5 cm plus haut (dos plus épais).
const tombe = (q: Pose, { haut = .15, avance = 0, genou = 0, sol = 0, loin = 0 } = {}): Pose => vary(q, {
  pelvis: { ...q.pelvis, pos: [q.pelvis.pos[0], q.pelvis.pos[1] + sol, q.pelvis.pos[2]] },
  legL: { ...q.legL, ball: [q.legL.ball[0] + .05, q.legL.ball[1] + haut, q.legL.ball[2] + avance + loin] },
  legR: { ...q.legR, ball: [q.legR.ball[0] - .05, q.legR.ball[1], q.legR.ball[2] + loin], yaw: q.legR.yaw + 20, knee: [q.legR.knee![0] + genou, q.legR.knee![1], q.legR.knee![2]] },
})
const chute = [garde, tombe(P.decolle, { haut: .08, avance: .08, genou: -.08 }), tombe(P.sommet, { genou: -.6, loin: .1 }), tombe(P.retombe, { loin: .06 }),
  tombe(P.sol, { sol: .05, loin: .06 }), tombe(P.rebond, { sol: .05, loin: .06 }), tombe(P.couche, { sol: .05, loin: .05, haut: .06 }), tombe(P.inerte, { sol: .05, loin: .05, haut: .06 })]
const chuteBase = projection(garde)
export const launch: Move = { ...chuteBase, keys: chuteBase.keys.map((k, i) => ({ ...k, pose: chute[i] })) }

// --- Déplacements : la série commune (voir serie.ts). Corps lourd et épais : accroupi moins bas, jambes à peine
// groupées en l'air, recul rapide sans quitter le sol, et sa propre pose couchée (bassin 5 cm plus haut).
const coucheColosse = chute[6]
const serie = serieDe(brut, garde, { poseAuSol: true, genoux: 1, accroupi: .65, groupe: .12, portee: .8, piedsReleve: .13, leveBalai: .03, porteeAir: .72, ecart: 0, fente: -.06, releve: .78, tourBalai: 20, armeBalai: .28, couche: coucheColosse, genou: { legL: { ball: [.24, 0, .5], yaw: -6, heel: 10, knee: [.5, .6, 1] }, legR: { ball: [-.34, 0, -.1], yaw: -56, heel: 60, knee: [-.9, .3, 1] } } })
export const { walk, back, guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, rise, sweep, jumpKick, jumpPunch, backdash } = serie
// --- K.-O. : voir projection.ts, avec son atterrissage et sa pose couchée.
export const ko = chuteKo(garde, touchHaut, -.1, .3, { sol: chute[4], couche: coucheColosse, genou: { legL: { ball: [.24, 0, .5], yaw: -6, heel: 10, knee: [.5, .6, 1] }, legR: { ball: [-.34, 0, -.1], yaw: -56, heel: 60, knee: [-.9, .3, 1] } } })

// --- Crochet du bras avant : un grand revers de bûcheron. Elle se dévisse, bras loin derrière, puis tout le
// buste tourne d'un bloc autour du pied avant et le bras à l'équerre balaie à hauteur de tête d'un adversaire.
const hookArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .87, -.04], yaw: -22, pitch: 4, roll: 0 },
  chest: { twist: 14, bend: 9, lean: 4 },
  head: { yaw: -2, pitch: 8, roll: 0 },
  armL: { space: 'world', hand: [.52, 1.32, .12], elbow: [.9, -.2, -.5], palm: [-.3, -1, 0], clav: [0, -8], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.22, 1.26, .2] },
  legL: { ...brut.legL, ball: [.2, .05, .4] },   // le pied avant se lève : pas d'approche
}), 'chest')
const hookMonde = vary(brut, {
  pelvis: { pos: [-.03, .88, .0], yaw: -58, pitch: 5, roll: 0 },
  chest: { twist: -12, bend: 11, lean: -4 },
  head: { yaw: -20, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [-.14, 1.48, .64], elbow: [.8, .05, .5], palm: [0, -1, 0], clav: [4, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, 1.2, .02], elbow: [-.7, -.7, -.4], palm: [.8, -.1, .6], clav: [2, -4], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -40, heel: 20 },
  legR: { ...brut.legR, heel: 0 },
})
const hookImpact = attach(hookMonde, 'chest', 'R')
const hookTenue = vary(hookImpact, { pelvis: { pos: [-.034, .878, -.006], yaw: -60, pitch: 5, roll: 0 }, chest: { twist: -13.5, bend: 11, lean: -4 }, armL: { ...hookMonde.armL, hand: [-.155, 1.478, .63] } })
const hookTraverse = vary(hookImpact, { pelvis: { pos: [-.04, .87, -.01], yaw: -64, pitch: 6, roll: 0 }, chest: { twist: -17, bend: 13, lean: -6 }, head: { yaw: -26, pitch: 9, roll: 0 }, armL: { ...hookMonde.armL, hand: [-.28, 1.45, .5] } })
const hookMi = between(hookArme, hookImpact, { pelvis: .6, armL: 0 })
const hookPas = vary(hookMi, { legL: { ...hookMi.legL, ball: hookImpact.legL.ball } })
export const hook: Move = {
  name: 'hook',
  data: { startup: 13, active: 3, recovery: 26, limb: 'armL', power: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: hookArme, label: 'élan', ease: 'sine', offBalance: true },
    { f: 11, pose: hookPas, label: 'pas', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'in', legL: 'in', legR: 'in' }, offBalance: true },
    { f: 13, pose: hookImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 16, pose: hookTenue, label: 'tenue', ease: 'out' },
    { f: 21, pose: hookTraverse, label: 'traverse', ease: 'out' },
    { f: 42, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Coup de pied : un coup de botte de face, jambe arrière. Elle passe le poids sur la jambe avant, monte le
// genou sur le côté (ses cuisses ne passent pas devant le ventre) et pousse le talon droit devant à hauteur de
// ventre, buste en arrière. Lent, lourd, il repousse.
const brasPied = (dx: number, dy: number, dz: number) => ({
  armL: { ...brut.armL, hand: [.16 + dx, 1.3 + dy, .5 + dz] as [number, number, number] },
  armR: { ...brut.armR, hand: [-.24 + dx, 1.24 + dy, .16 + dz] as [number, number, number] },
})
const kickCharge = attach(vary(brut, {
  pelvis: { pos: [-.01, .88, .06], yaw: -34, pitch: 6, roll: 0 },
  chest: { twist: -8, bend: 10, lean: 0 },
  ...brasPied(.01, -.03, .08),
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const kickArme = attach(vary(brut, {
  pelvis: { pos: [.02, .91, .1], yaw: -20, pitch: -10, roll: 0 },
  chest: { twist: 4, bend: 2, lean: 0 },
  head: { yaw: -2, pitch: 6, roll: 0 },
  ...brasPied(.03, .0, .08),
  legL: { ...brut.legL, yaw: 0, heel: 0 },
  legR: { ball: [-.4, .4, .4], yaw: -24, heel: 20, knee: [-1, .4, .8] },
}), 'chest')
const kickImpact = attach(vary(brut, {
  pelvis: { pos: [.02, .91, .16], yaw: -12, pitch: -18, roll: 0 },
  chest: { twist: 8, bend: 2, lean: 0 },
  head: { yaw: 0, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.3, .44] },
  armR: { ...brut.armR, hand: [-.42, 1.1, .04] },
  legL: { ...brut.legL, yaw: 10, heel: 0 },
  legR: { ball: [-.2, .8, 1.0], yaw: -12, heel: -60, knee: [-.9, 1, .2] },
}), 'chest')
const kickTenue = vary(kickImpact, { pelvis: { pos: [.02, .91, .17], yaw: -11, pitch: -18.5, roll: 0 }, legR: { ...kickImpact.legR, ball: [-.2, .8, 1.004] } })
const kickRepli = attach(vary(brut, {
  pelvis: { pos: [.02, .91, .09], yaw: -22, pitch: -8, roll: 0 },
  chest: { twist: 2, bend: 3, lean: 0 },
  ...brasPied(.03, .0, .07),
  legL: { ...brut.legL, yaw: 0, heel: 0 },
  legR: { ball: [-.38, .3, .46], yaw: -22, heel: 10, knee: [-.9, .4, .8] },
}), 'chest')
const kickSurvol = attach(vary(brut, {
  pelvis: { pos: [-.015, .9, .01], yaw: -34, pitch: 3, roll: 0 },
  ...brasPied(.01, 0, .03),
  legR: { ball: [-.3, .08, -.22], yaw: -50, heel: 20 },
}), 'chest')
const kickPose = attach(vary(brut, {
  pelvis: { pos: [-.027, .9, -.015], yaw: -39, pitch: 3, roll: 0 },
  ...brasPied(.003, 0, .01),
  legR: { ball: [-.26, .04, -.4], yaw: -58, heel: 0 },
}), 'chest')
export const kick: Move = {
  name: 'kick',
  data: { startup: 16, active: 3, recovery: 24, limb: 'legR', straight: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: kickCharge, label: 'charge', ease: 'sine', offBalance: true },
    { f: 11, pose: kickArme, label: 'armé', ease: 'sine', offBalance: true },
    { f: 16, pose: kickImpact, label: 'impact', ease: { legR: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' }, offBalance: true },
    { f: 19, pose: kickTenue, label: 'tenue', ease: 'out', offBalance: true },
    { f: 28, pose: kickRepli, label: 'repli', ease: { legR: lead(1.4), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' }, offBalance: true },
    { f: 36, pose: kickSurvol, label: 'redescend', ease: 'sine', offBalance: true },
    { f: 40, pose: kickPose, label: 'redescend', ease: 'linear', offBalance: true },
    { f: 43, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// Course de combat (boucle de 16 images) : voir course.ts.
export const run = courseDe(brut, { cycle: 42, appui: 9, pose: .39, lever: .26, hauteur: .92, ecart: .9, bras: .7, talon: 12 })

// Gestes aériens (combat vertical) : voir airs.ts.
export const { airUppercut, airSmash, airDash, airHit, doubleJump } = airsDe(brut, serie.sautSommet, { ecart: -.04, ouvreTouche: .02, fouet: 1, plonge: .14, choc: 0, cambre: .7, replie: 1, arme: .6 })

// --- Prise (62 images) : il plonge sur la taille, arrache l'adversaire au-dessus de sa tête, bras tendus, le tient
// un instant, puis l'écrase devant lui de tout son poids. Le clip de la victime est dans prises.ts, mêmes repères.
const LP = brut.pelvis.pos
const saisit = (x: number, y: number, z: number, cote: 1 | -1, coude: [number, number, number], doigts = HAND.claw) =>
  ({ space: 'world' as const, hand: [cote * x, y, z] as [number, number, number], elbow: [cote * coude[0], coude[1], coude[2]] as [number, number, number], palm: [-cote, 0, .2] as [number, number, number], clav: [4, 6] as [number, number], fingers: doigts })
const priseSaisie = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .1, LP[2] + .14], yaw: -14, pitch: 14, roll: 0 },
  chest: { twist: 0, bend: 22, lean: 0 }, head: { yaw: 0, pitch: 0, roll: 0 },
  armL: saisit(.24, 1.0, .74, 1, [.9, -.3, -.3]), armR: saisit(.24, .98, .7, -1, [.9, -.3, -.3]),
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const priseLeve = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] + .03, LP[2] + .04], yaw: -14, pitch: -1, roll: 0 },
  chest: { twist: 0, bend: -2, lean: 0 }, head: { yaw: 0, pitch: -6, roll: 0 },
  armL: saisit(.26, 1.75, .3, 1, [.9, .2, .2]), armR: saisit(.26, 1.75, .26, -1, [.9, .2, .2]),
  legR: { ...brut.legR, heel: 14 },
}), 'chest')
const priseEcrase = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .24, LP[2] + .14], yaw: -14, pitch: 18, roll: 0 },
  chest: { twist: 0, bend: 24, lean: 0 }, head: { yaw: 0, pitch: 8, roll: 0 },
  armL: saisit(.24, .64, .64, 1, [.9, .3, -.3]), armR: saisit(.24, .62, .58, -1, [.9, .3, -.3]),
  legR: { ...brut.legR, heel: 30 }, legL: { ...brut.legL, knee: [.9, .2, 1] },
}), 'chest')
const priseLache = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .14, LP[2] + .1], yaw: -18, pitch: 14, roll: 0 },
  chest: { twist: -2, bend: 20, lean: 0 }, head: { yaw: 0, pitch: 6, roll: 0 },
  armL: saisit(.26, .84, .6, 1, [.9, -.2, -.3], HAND.relaxed), armR: saisit(.26, .82, .54, -1, [.9, -.2, -.3], HAND.relaxed),
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
export const prise: Move = {
  name: 'prise', pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: priseSaisie, label: 'saisie', ease: 'out' },
    { f: 20, pose: priseLeve, label: 'lever', ease: { pelvis: lead(1.2), chest: 'sine', head: 'sine', armL: 'inOut', armR: 'inOut', legL: 'sine', legR: 'sine' } },
    { f: 26, pose: priseLeve, label: 'portée', ease: 'sine' },
    { f: 40, pose: priseEcrase, label: 'écrasement', ease: { pelvis: lead(1.15), chest: 'in', head: 'sine', armL: 'in', armR: 'in', legL: 'sine', legR: 'sine' } },
    { f: 48, pose: priseLache, label: 'couché', ease: 'out' },
    { f: 61, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
// La victime : le même clip pour tous les corps, ici sur le sien pour le contrôle.
export const priseSubie = priseSubi(garde, { poses: { decolle: chute[1], sommet: chute[2], retombe: chute[3], sol: chute[4], rebond: chute[5], couche: chute[6] } })
export const priseDosSubie = priseSubi(garde, { nom: 'prise_dos_subi', derriere: true, poses: { decolle: chute[1], sommet: chute[2], retombe: chute[3], sol: chute[4], rebond: chute[5], couche: chute[6] } })

// --- Prise retournée (62 images) : même arraché, mais il se cambre et jette l'adversaire par-dessus lui, derrière.
const dosJette = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .04, LP[2] - .04], yaw: -14, pitch: -10, roll: 0 },
  chest: { twist: 0, bend: -14, lean: 0 }, head: { yaw: 0, pitch: -14, roll: 0 },
  armL: saisit(.26, 1.62, -.34, 1, [.9, .2, .3]), armR: saisit(.26, 1.62, -.38, -1, [.9, .2, .3]),
  legR: { ...brut.legR, heel: 10 },
}), 'chest')
const dosLache = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .02, LP[2]], yaw: -14, pitch: -2, roll: 0 },
  chest: { twist: 0, bend: -4, lean: 0 }, head: { yaw: 0, pitch: -4, roll: 0 },
  armL: saisit(.3, 1.5, .1, 1, [.9, -.3, .1], HAND.relaxed), armR: saisit(.3, 1.5, .06, -1, [.9, -.3, .1], HAND.relaxed),
}), 'chest')
export const priseDos: Move = {
  name: 'prise_dos', pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: priseSaisie, label: 'saisie', ease: 'out' },
    { f: 20, pose: priseLeve, label: 'lever', ease: { pelvis: lead(1.2), chest: 'sine', head: 'sine', armL: 'inOut', armR: 'inOut', legL: 'sine', legR: 'sine' } },
    { f: 26, pose: priseLeve, label: 'portée', ease: 'sine' },
    { f: 34, pose: dosJette, label: 'jet', ease: 'in' },
    { f: 40, pose: dosLache, label: 'écrasement', ease: 'out' },
    { f: 48, pose: dosLache, label: 'couché', ease: 'sine' },
    { f: 61, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
export const priseCourseSubie = priseSubi(garde, { nom: 'prise_course_subi', depart: 9, haut: 1.34, porte: .5, chute: .9, poses: { decolle: chute[1], sommet: chute[2], retombe: chute[3], sol: chute[4], rebond: chute[5], couche: chute[6] } })

// --- Plaquage en course (65 images) : il plonge épaule en avant dans la taille, charge l'adversaire contre sa
// poitrine en se redressant, puis le plaque au sol juste devant lui. Le jeu ferme la distance pendant le départ :
// à la « saisie » (image 9) les deux corps sont à 0,95 m, comme pour les autres prises.
const coursePlonge = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .16, LP[2] + .16], yaw: -18, pitch: 20, roll: 0 },
  chest: { twist: -6, bend: 26, lean: 0 }, head: { yaw: 0, pitch: -4, roll: 0 },
  armL: saisit(.26, .92, .76, 1, [.9, -.3, -.2]), armR: saisit(.26, .9, .72, -1, [.9, -.3, -.2]),
  legR: { ...brut.legR, heel: 34 }, legL: { ...brut.legL, knee: [.9, .2, 1] },
}), 'chest')
const courseCharge = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] + .02, LP[2] + .06], yaw: -14, pitch: -4, roll: 0 },
  chest: { twist: 0, bend: -6, lean: 0 }, head: { yaw: 0, pitch: -4, roll: 0 },
  armL: saisit(.27, 1.24, .46, 1, [.9, -.5, -.1]), armR: saisit(.27, 1.22, .42, -1, [.9, -.5, -.1]),
  legR: { ...brut.legR, heel: 14 },
}), 'chest')
const coursePlaque = attach(vary(brut, {
  pelvis: { pos: [LP[0], LP[1] - .25, LP[2] + .14], yaw: -14, pitch: 16, roll: 0 },
  chest: { twist: 0, bend: 24, lean: 0 }, head: { yaw: 0, pitch: 8, roll: 0 },
  armL: saisit(.24, .62, .62, 1, [.9, .3, -.3]), armR: saisit(.24, .6, .56, -1, [.9, .3, -.3]),
  legR: { ...brut.legR, heel: 30 }, legL: { ...brut.legL, knee: [.9, .2, 1] },
}), 'chest')
export const priseCourse: Move = {
  name: 'prise_course', pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 9, pose: coursePlonge, label: 'saisie', ease: 'in' },
    { f: 23, pose: courseCharge, label: 'lever', ease: { pelvis: lead(1.2), chest: 'sine', head: 'sine', armL: 'inOut', armR: 'inOut', legL: 'sine', legR: 'sine' } },
    { f: 29, pose: courseCharge, label: 'portée', ease: 'sine' },
    { f: 43, pose: coursePlaque, label: 'écrasement', ease: { pelvis: lead(1.15), chest: 'in', head: 'sine', armL: 'in', armR: 'in', legL: 'sine', legR: 'sine' } },
    { f: 51, pose: priseLache, label: 'couché', ease: 'out' },
    { f: 64, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
