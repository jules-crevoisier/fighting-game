// La Colosse : ses propres poses. Deux mètres huit, des bras énormes, un gantelet au bras droit. Elle est lente et très
// ancrée : appuis larges, pieds à plat, buste droit, le poing gauche tendu devant elle tient l'adversaire à distance,
// le gantelet attend armé contre la poitrine. Elle ne sautille pas, elle respire lourdement. Ses coups partent tard,
// traversent tout, et elle encaisse en bougeant à peine.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { dashDe } from './elan.ts'
import { ko as chuteKo, posesProjection as P, projection } from './projection.ts'
import { serieDe } from './serie.ts'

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
  armL: { ...brut.armL, hand: [.24, 1.3, .3] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .875, .03], yaw: -54, pitch: 8, roll: 0 },
  chest: { twist: -20, bend: 13, lean: -3 },
  head: { yaw: -16, pitch: 9, roll: 0 },
  armR: { space: 'world', hand: [-.36, 1.2, -.02], elbow: [-.6, -.5, -.7], palm: [.9, -.2, .3], clav: [2, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.03, 1.42, .92], elbow: [.6, -.75, 0], palm: [-.25, -1, 0], clav: [5, 5], fingers: HAND.fist },
}), 'L', .94)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.017, .871, .05], yaw: -54.5, pitch: 8.5, roll: 0 }, chest: { twist: -20.5, bend: 13.5, lean: -3.2 } })
// Elle ne retient pas son poids : après le contact tout le buste continue de tomber vers l'avant.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.012, .862, .1], yaw: -56, pitch: 10.5, roll: 0 }, chest: { twist: -22, bend: 16, lean: -4 }, head: { yaw: -18, pitch: 10, roll: 0 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 7, active: 3, recovery: 16, limb: 'armL', range: .76 },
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
}), 'R', .88)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.009, .848, .124], yaw: 8.2, pitch: 12.1, roll: 0 }, chest: { twist: 28.4, bend: 17.4, lean: 4.1 }, legR: { ...brut.legR, yaw: -9, heel: 57 } })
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
  data: { startup: 13, active: 4, recovery: 27, limb: 'armR', power: true, range: .78 },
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
}), 'R', .96)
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
}), 'R', .9), 'chest')
const superCharge2 = vary(superCharge, { pelvis: { pos: [-.042, .915, -.035], yaw: -31, pitch: -1.5, roll: 0 }, chest: { twist: -11, bend: -14.5, lean: 0 } })
const superMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .79, -.1], yaw: -2, pitch: 20, roll: 0 },
  chest: { twist: 14, bend: 27, lean: 2 },
  head: { yaw: 0, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.08, .98, .74], elbow: [-.8, .3, -.2], palm: [.2, -1, .2], clav: [2, 6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.32, 1.02, .1], elbow: [.7, -.5, -.5], palm: [-.9, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -30, heel: 34 },
}), 'R', .9)
const superImpact = attach(superMonde, 'chest')   // le gantelet suit le buste : c'est le corps entier qui s'abat
const superTenue = vary(superImpact, { pelvis: { pos: [-.01, .787, -.098], yaw: -1.8, pitch: 20.2, roll: 0 }, chest: { twist: 14.2, bend: 27.3, lean: 2 } })
const superTraverse = vary(superImpact, { pelvis: { pos: [-.01, .772, -.1], yaw: -2, pitch: 20, roll: 0 }, chest: { twist: 14, bend: 27, lean: 2 } })
const superRetour = attach(vary(brut, {
  pelvis: { pos: [-.02, .87, .03], yaw: -24, pitch: 8, roll: 0 },
  chest: { twist: 4, bend: 13, lean: 1 },
  armR: { space: 'world', hand: [-.18, 1.2, .44], elbow: [-.7, -.6, -.2], palm: [.45, -.85, .2], clav: [3, 3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -44, heel: 16 },
}), 'chest')
export const superMove: Move = {
  name: 'super',
  data: { startup: 27, active: 4, recovery: 28, limb: 'armR', power: true },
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
const serie = serieDe(brut, garde, { poseAuSol: true, genoux: .7, accroupi: .72, groupe: .12, portee: .8, leveBalai: .03, porteeAir: .72, ecart: 0, fente: -.06, releve: .74, tourBalai: 20, armeBalai: .28, couche: coucheColosse, genou: { legL: { ball: [.24, 0, .5], yaw: -6, heel: 10, knee: [.5, .6, 1] }, legR: { ball: [-.34, 0, -.1], yaw: -56, heel: 60, knee: [-.9, .3, 1] } } })
export const { walk, back, guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, rise, sweep, jumpKick, jumpPunch, backdash } = serie
// --- K.-O. : voir projection.ts, avec son atterrissage et sa pose couchée.
export const ko = chuteKo(garde, touchHaut, -.1, .3, { sol: chute[4], couche: coucheColosse, genou: { legL: { ball: [.24, 0, .5], yaw: -6, heel: 10, knee: [.5, .6, 1] }, legR: { ball: [-.34, 0, -.1], yaw: -56, heel: 60, knee: [-.9, .3, 1] } } })
