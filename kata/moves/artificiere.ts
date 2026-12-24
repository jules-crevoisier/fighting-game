// La Ninja : ses propres poses. Garde basse et de profil, appuis très larges, poings fermés : le poing avant
// tendu bas devant elle mesure la distance, le poing arrière attend près de la poitrine. Elle ne rebondit pas, elle
// reste ramassée et presque immobile, puis part d'un coup. Ses coups sont des piques courtes, sans élan visible.
import { HAND, type Pose } from '../src/pose.ts'
import { priseSubi } from './prises.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { rebondDe } from './rebond.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { ko as chuteKo, projection } from './projection.ts'
import { serieDe } from './serie.ts'
import { dashDe } from './elan.ts'

const brut: Pose = {
  pelvis: { pos: [-.03, .89, -.02], yaw: -50, pitch: 6, roll: 0 },
  chest: { twist: -2, bend: 11, lean: 0 },
  head: { yaw: -6, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.15, 1.2, .4], elbow: [.5, -.9, -.2], palm: [-.8, -.3, -.5], clav: [0, 3], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.19, 1.3, .12], elbow: [-.4, -1, -.3], palm: [.7, -.4, .5], clav: [2, 0], fingers: HAND.fist },
  legL: { ball: [.14, 0, .44], yaw: -10, heel: 0 },
  legR: { ball: [-.2, 0, -.44], yaw: -62, heel: 22 },
}
export const garde = attach(brut, 'chest')
// Elle respire à peine : le bassin descend d'un rien, la main avant dérive, puis tout revient.
const bas = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .815, -.022], pitch: 9 }, chest: { twist: -3, bend: 15.5, lean: 0 }, armL: { ...brut.armL, hand: [.13, 1.115, .435] }, legR: { ...brut.legR, heel: 22 } }), 'chest')
const haut = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .836, -.034] }, chest: { twist: -1, bend: 13, lean: 0 }, armL: { ...brut.armL, hand: [.135, 1.15, .415] } }), 'chest')
export const attente: Move = rebondDe(brut, { temps: 8, bas: .03, haut: .02, pendule: .03, roulis: .008, epaules: 3, talons: 14, mains: .02, retard: 1 })

// --- Pique du poing avant : il part de sa place, sans recul, vers la gorge.
const jabArme = attach(vary(brut, {
  pelvis: { pos: [-.032, .825, -.04], yaw: -56, pitch: 8.5, roll: 0 },
  chest: { twist: 0, bend: 14.5, lean: 1 },
  armL: { ...brut.armL, hand: [.17, 1.16, .34] },
}), 'chest')
const jabMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .8, .02], yaw: -62, pitch: 14, roll: 0 },
  chest: { twist: -17, bend: 21, lean: -4 },
  head: { yaw: -22, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.3, 1.16, -.04], elbow: [-.5, -.6, -.7], palm: [.9, -.2, .3], clav: [2, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.03, 1.36, .9], elbow: [.5, -.85, 0], palm: [-.25, -1, 0], clav: [5, 4], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 34 },
}), 'L', .99)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.017, .797, .04], yaw: -62.5, pitch: 14.5, roll: 0 }, chest: { twist: -17.5, bend: 21.5, lean: -4.2 }, legR: { ...brut.legR, heel: 37 } })
// Après le contact elle ne s'arrête pas : le buste continue de tomber dans le coup avant de revenir.
const jabTraverse = vary(jabImpact, { pelvis: { pos: [-.012, .792, .085], yaw: -63, pitch: 16, roll: 0 }, chest: { twist: -19, bend: 24, lean: -5 }, head: { yaw: -24, pitch: 11, roll: 0 }, legR: { ...brut.legR, heel: 44 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 11, limb: 'armL', range: .76, straight: true },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 1, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 4, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 9, pose: jabTraverse, label: 'traverse', ease: 'out' },
    { f: 18, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Direct du bras arrière : elle se détend depuis sa garde basse, la hanche arrière passe devant, le poing frappe
// loin devant, le poing avant revient couvrir la poitrine.
const crossArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .805, -.08], yaw: -68, pitch: 8, roll: 0 },
  chest: { twist: -10, bend: 15, lean: 3 },
  head: { yaw: -16, pitch: 9, roll: 0 },
  armR: { space: 'world', hand: [-.3, 1.2, -.1], elbow: [-.6, -.7, -.5], palm: [.6, -.5, .6], clav: [3, -5], fingers: HAND.fist },
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .775, .13], yaw: 6, pitch: 15, roll: 0 },
  chest: { twist: 28, bend: 20, lean: 4 },
  head: { yaw: 2, pitch: 11, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.28, 1.02], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [5, 5], fingers: HAND.fist },
  armL: { space: 'world', hand: [.2, 1.2, .3], elbow: [.5, -.9, -.3], palm: [-.8, -.4, -.2], clav: [3, -3], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -12, heel: 58 },
}), 'R', .99)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.008, .771, .155], yaw: 7, pitch: 15.5, roll: 0 }, chest: { twist: 29, bend: 21, lean: 4.2 }, legR: { ...brut.legR, yaw: -11, heel: 60 } })
const crossTraverse = vary(crossImpact, { pelvis: { pos: [-.004, .758, .2], yaw: 11, pitch: 18, roll: 0 }, chest: { twist: 32, bend: 24, lean: 5 }, legR: { ...brut.legR, yaw: -7, heel: 66 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 7, active: 3, recovery: 16, limb: 'armR', power: true, range: .77, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: crossArme, label: 'élan', ease: 'sine' },
    { f: 7, pose: crossImpact, label: 'impact', ease: { armR: late(1.35), pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 9, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 13, pose: crossTraverse, label: 'traverse', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Réactions. Touchée en haut : la tête part, le buste est rejeté, les mains s'écartent.
const touchHaut = attach(vary(brut, {
  pelvis: { pos: [-.045, .82, -.11], yaw: -60, pitch: -6, roll: 0 },
  chest: { twist: -8, bend: -12, lean: 4 },
  head: { yaw: -24, pitch: -27, roll: 8 },
  armL: { space: 'world', hand: [.26, 1.1, .44], elbow: [.8, -.6, -.2], palm: [-.7, -.6, .2], clav: [0, -4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.4, 1.12, -.14], elbow: [-.8, -.5, -.3], palm: [.7, -.5, .4], clav: [0, -6], fingers: HAND.relaxed },
  legR: { ...brut.legR, heel: 6 },
}), 'chest')
const touchHaut2 = vary(touchHaut, { pelvis: { pos: [-.045, .814, -.125], yaw: -61, pitch: -7, roll: 0 }, chest: { twist: -9, bend: -13.5, lean: 4 }, head: { yaw: -26, pitch: -30, roll: 9 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchHaut, label: 'touchée', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 8, pose: touchHaut2, label: 'encaisse', ease: 'out' },
    { f: 25, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touchée au ventre : pliée autour du coup, les avant-bras se referment sur le ventre.
const touchVentre = attach(vary(brut, {
  pelvis: { pos: [-.045, .76, -.15], yaw: -54, pitch: 22, roll: 0 },
  chest: { twist: -2, bend: 38, lean: -3 },
  head: { yaw: -30, pitch: 18, roll: 0 },
  armL: { space: 'world', hand: [.12, .95, .2], elbow: [.9, -.4, -.2], palm: [-.8, .3, -.5], clav: [-2, 10], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.12, .92, .1], elbow: [-.7, -.6, -.2], palm: [.8, -.1, .4], clav: [-2, 10], fingers: HAND.relaxed },
  legL: { ...brut.legL, heel: 14 },
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const touchVentre2 = vary(touchVentre, { pelvis: { pos: [-.045, .75, -.165], yaw: -55, pitch: 23.5, roll: 0 }, chest: { twist: -2, bend: 40, lean: -3 }, head: { yaw: -31, pitch: 20, roll: 0 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touchVentre, label: 'pliée', ease: 'out', shift: { head: 1 } },
    { f: 10, pose: touchVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 27, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Uppercut : elle descend très bas, poing arrière près du sol, puis tout le corps se déplie vers le haut :
// jambes, hanche arrière qui passe, dos qui se cambre, bras tendu au-dessus de la tête, talons décollés.
const upperArme = attach(vary(brut, {
  pelvis: { pos: [-.04, 0.64, -.03], yaw: -58, pitch: 14, roll: 0 },
  chest: { twist: -4, bend: 26, lean: 6 },
  head: { yaw: -16, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.38, 0.58, -.08], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 0.94, .42], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 40 },
  legL: { ...brut.legL, ball: [brut.legL.ball[0], .05, brut.legL.ball[2]] },   // le pied avant se lève : pas d'approche
}), 'chest')
const upperMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, 0.85, .02], yaw: 0, pitch: 4, roll: 0 },
  chest: { twist: 20, bend: -12, lean: 2 },
  head: { yaw: 4, pitch: -12, roll: 0 },
  armR: { space: 'world', hand: [-.04, 1.7, .38], elbow: [-.6, -.2, .6], palm: [.3, .2, -.9], clav: [10, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.04, .08], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 26 },
  legR: { ...brut.legR, yaw: -14, heel: 58 },
}), 'R', .975)
const upperImpact = attach(upperMonde, 'chest', 'L')
const upperTenue = vary(upperImpact, { pelvis: { pos: [-.018, 0.86, .03], yaw: 2, pitch: 4, roll: 0 }, chest: { twist: 21.5, bend: -13.5, lean: 2 }, legL: { ...brut.legL, heel: 32 }, legR: { ...brut.legR, yaw: -12, heel: 62 } })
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

// --- Spécial « Percée » : elle se tasse très bas, poing arrière ramené à la hanche, bras avant tendu qui vise.
// Elle tient une demi-seconde, puis se détend d'un seul trait : fente très basse, tout le corps en ligne du
// talon arrière au poing.
const superCharge = attach(vary(brut, {
  pelvis: { pos: [-.05, .71, -.14], yaw: -63, pitch: 14, roll: 0 },
  chest: { twist: -12, bend: 22, lean: 4 },
  head: { yaw: -20, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.34, .9, -.28], elbow: [-.6, -.3, -.8], palm: [.6, -.5, .6], clav: [0, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.12, 1.1, .44], elbow: [.5, -.9, -.2], palm: [-.8, -.3, -.5], clav: [0, 8], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 34 },
}), 'chest')
const superCharge2 = vary(superCharge, { pelvis: { pos: [-.052, .7, -.15], yaw: -64, pitch: 14.5, roll: 0 }, chest: { twist: -13, bend: 23, lean: 4 } })
const superMonde = extend(vary(brut, {
  pelvis: { pos: [.0, .72, .2], yaw: 10, pitch: 17, roll: 0 },
  chest: { twist: 30, bend: 24, lean: 4 },
  head: { yaw: 2, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.14, 1.1], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [6, 6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.24, 1.06, .26], elbow: [.6, -.6, -.5], palm: [-.8, -.4, -.2], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -10, heel: 66 },
  legL: { ...brut.legL, knee: [.7, .2, 1] },
}), 'R', .985)
const superImpact = attach(superMonde, 'chest', 'L')
const superTenue = vary(superImpact, { pelvis: { pos: [.002, .717, .222], yaw: 11, pitch: 17.4, roll: 0 }, chest: { twist: 31, bend: 20, lean: 4.2 }, legR: { ...brut.legR, yaw: -9, heel: 68 } })
const superTraverse = vary(superImpact, { pelvis: { pos: [.006, .705, .27], yaw: 15, pitch: 19, roll: 0 }, chest: { twist: 34, bend: 21, lean: 5 }, legR: { ...brut.legR, yaw: -5, heel: 74 } })
export const superMove: Move = {
  name: 'super',
  data: { startup: 21, active: 3, recovery: 23, limb: 'armR', power: true, straight: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 9, pose: superCharge, label: 'charge', ease: 'out' },
    { f: 15, pose: superCharge2, label: 'charge tenue', ease: 'sine' },
    { f: 21, pose: superImpact, label: 'impact', ease: { armR: late(1.35), pelvis: lead(1.25), chest: lead(1.1), head: 'inOut', armL: 'sine', legL: 'inOut', legR: 'inOut' } },
    { f: 24, pose: superTenue, label: 'tenue', ease: 'out' },
    { f: 29, pose: superTraverse, label: 'traverse', ease: 'out' },
    { f: 47, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// Projetée par un coup qui soulève : voir projection.ts.
export const launch = projection(garde)

// Dash avant : voir elan.ts.
export const dash = dashDe(brut, 1, 1, .04)

// --- Victoire (110 images) : elle se redresse sans hâte, se tourne vers la caméra, remet sa capuche en place
// d'une main, tête penchée, l'autre bras le long du corps. Froide, déjà ailleurs.
const winDebout = attach(vary(brut, {
  pelvis: { pos: [-.03, .87, -.03], yaw: -64, pitch: 2, roll: 0 },
  chest: { twist: -6, bend: 5, lean: 0 },
  head: { yaw: -30, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.06, .9, .26], elbow: [.4, -.4, .6], palm: [-.6, -.3, -.7], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.3, .92, -.06], elbow: [-.4, -.5, -.6], palm: [.6, -.5, .5], clav: [0, 0], fingers: HAND.relaxed },
  legR: { ...brut.legR, heel: 4 },
}), 'chest')
const winCapuche = attach(vary(brut, {
  pelvis: { pos: [-.04, .885, -.02], yaw: -76, pitch: 0, roll: -4 },
  chest: { twist: -8, bend: 0, lean: 4 },
  head: { yaw: -74, pitch: 2, roll: -9 },
  armL: { space: 'world', hand: [-.08, .8, .3], elbow: [.3, -.3, .8], palm: [.3, -.2, -.9], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.2, 1.49, -.18], elbow: [.1, -.5, -1], palm: [.3, .1, .95], clav: [8, 0], fingers: HAND.relaxed },
  legL: { ...brut.legL, yaw: -40, heel: 0 },
  legR: { ...brut.legR, yaw: -78, heel: 0 },
}), 'chest')
const winCapuche2 = vary(winCapuche, { pelvis: { pos: [-.04, .879, -.02], yaw: -76, pitch: 0, roll: -4 }, chest: { twist: -8, bend: 1.6, lean: 4 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 20, pose: winDebout, label: 'se redresse', ease: 'sine', shift: { armL: 2, armR: 3, head: 3 } },
    { f: 44, pose: winCapuche, label: 'capuche', ease: 'inOut', shift: { head: 3 } },
    { f: 76, pose: winCapuche2, label: 'respire', ease: 'sine' },
    { f: 110, pose: winCapuche, label: 'capuche', ease: 'sine' },
  ],
}

// --- Déplacements : la série commune (voir serie.ts), sur sa garde basse et de profil.
const serie = serieDe(brut, garde, { groupe: .15, ouvreAir: .04, brasAir: .04, leveAv: 0, replieAr: .26, reculAr: -.13, tourAr: -50, tourAir: 22, genouAr: [-1, -.4, .2], hautAir: .7, pencheAir: -26, porteeAir: .8, coude: .11, releve: .66, portee: .8, assise: -30, piedsReleve: .14, armeBalai: .15, tourBalai: 0, piedBalai: 0 })
export const { walk, back, guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, rise, sweep, jumpKick, jumpPunch, backdash } = serie
// --- K.-O. : voir projection.ts.
export const ko = chuteKo(garde, touchHaut, .0, .1)

// --- Crochet du bras avant : elle se dévisse à l'opposé, bras loin derrière, puis tout tourne d'un bloc autour
// du pied avant, et le bras verrouillé à l'équerre traverse la cible à hauteur de mâchoire.
const hookArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .79, -.04], yaw: -40, pitch: 9, roll: 0 },
  chest: { twist: 14, bend: 16, lean: 4 },
  head: { yaw: -2, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.42, 1.16, .1], elbow: [.9, -.2, -.5], palm: [-.3, -1, 0], clav: [0, -8], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.19, 1.24, .14] },
  legL: { ...brut.legL, ball: [brut.legL.ball[0], .08, brut.legL.ball[2]] },   // le pied avant se lève : pas d'approche
}), 'chest')
const hookMonde = vary(brut, {
  pelvis: { pos: [-.03, .8, -.01], yaw: -74, pitch: 9, roll: 0 },
  chest: { twist: -10, bend: 16, lean: -4 },
  head: { yaw: -22, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [-.14, 1.3, .58], elbow: [.8, .05, .5], palm: [0, -1, 0], clav: [4, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.25, 1.2, -.04], elbow: [-.3, -1, -.4], palm: [.7, -.4, .5], clav: [3, -4], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -44, heel: 22 },
  legR: { ...brut.legR, heel: 6 },
})
const hookImpact = attach(hookMonde, 'chest', 'R')
const hookTenue = vary(hookImpact, { pelvis: { pos: [-.034, .798, -.016], yaw: -76.5, pitch: 9, roll: 0 }, chest: { twist: -11.5, bend: 16, lean: -4 }, armL: { ...hookMonde.armL, hand: [-.155, 1.298, .57] } })
const hookTraverse = vary(hookImpact, { pelvis: { pos: [-.04, .79, -.02], yaw: -79, pitch: 10, roll: 0 }, chest: { twist: -14, bend: 18, lean: -6 }, head: { yaw: -28, pitch: 10, roll: 0 }, armL: { ...hookMonde.armL, hand: [-.26, 1.28, .46] } })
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

// --- Coup de pied de face, jambe arrière : le poids passe sur la jambe avant, le genou arrière monte devant elle,
// puis la hanche pousse et le talon part droit devant, buste en arrière pour faire contrepoids.
const brasPied = (dx: number, dy: number, dz: number) => ({
  armL: { ...brut.armL, hand: [.13 + dx, 1.14 + dy, .42 + dz] as [number, number, number] },
  armR: { ...brut.armR, hand: [-.2 + dx, 1.22 + dy, .1 + dz] as [number, number, number] },
})
const kickCharge = attach(vary(brut, {
  pelvis: { pos: [-.015, .82, .08], yaw: -50, pitch: 10, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  ...brasPied(.01, -.02, .1),
  legR: { ...brut.legR, heel: 56 },
}), 'chest')
const kickArme = attach(vary(brut, {
  pelvis: { pos: [.0, .86, .3], yaw: -30, pitch: -10, roll: 0 },
  chest: { twist: 6, bend: 6, lean: 0 },
  head: { yaw: -2, pitch: 8, roll: 0 },
  ...brasPied(.03, .04, .28),
  legL: { ...brut.legL, yaw: 0, heel: 0 },
  legR: { ball: [-.27, .36, .62], yaw: -24, heel: 20, knee: [-.8, .4, 1] },
}), 'chest')
const kickImpact = attach(vary(brut, {
  pelvis: { pos: [.0, .86, .36], yaw: -18, pitch: -20, roll: 0 },
  chest: { twist: 10, bend: 6, lean: 0 },
  head: { yaw: 0, pitch: 12, roll: 0 },
  armL: { ...brut.armL, hand: [.18, 1.18, .54] },
  armR: { ...brut.armR, hand: [-.34, 1.06, .2] },
  legL: { ...brut.legL, yaw: 8, heel: 0 },
  legR: { ball: [-.1, .92, 1.06], yaw: -10, heel: -60, knee: [-.8, 1, .2] },
}), 'chest')
const kickTenue = vary(kickImpact, { pelvis: { pos: [.0, .86, .37], yaw: -17, pitch: -20.5, roll: 0 }, legR: { ...kickImpact.legR, ball: [-.1, .92, 1.064] } })
const kickRepli = attach(vary(brut, {
  pelvis: { pos: [.0, .86, .28], yaw: -32, pitch: -8, roll: 0 },
  chest: { twist: 4, bend: 7, lean: 0 },
  ...brasPied(.03, .04, .26),
  legL: { ...brut.legL, yaw: 0, heel: 0 },
  legR: { ball: [-.25, .28, .66], yaw: -22, heel: 10, knee: [-.6, .4, 1] },
}), 'chest')
const kickSurvol = attach(vary(brut, {
  pelvis: { pos: [-.02, .835, .04], yaw: -52, pitch: 8, roll: 0 },
  ...brasPied(.01, 0, .05),
  legR: { ball: [-.19, .08, -.3], yaw: -60, heel: 30 },
}), 'chest')
const kickPose = attach(vary(brut, {
  pelvis: { pos: [-.028, .83, -.02], yaw: -57, pitch: 8, roll: 0 },
  ...brasPied(.002, 0, .01),
  legR: { ...brut.legR, ball: [brut.legR.ball[0], .04, brut.legR.ball[2]] },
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

// Course de combat (boucle de 16 images) : voir course.ts.
export const run = courseDe(brut, { pose: .43, lever: .42 })

// Gestes aériens (combat vertical) : voir airs.ts.
export const { airUppercut, airSmash, airDash, airHit, doubleJump } = airsDe(brut, serie.sautSommet, { ecart: .02, jambeAr: { ball: [serie.sautSommet.legR.ball[0], .14, -.16], yaw: brut.legR.yaw + 10, heel: 40, knee: [-.4, .4, 1] }, plonge: .12 })

// --- Ses gestes à elle. Lancer d'une charge (37 images) : le poids part sur la jambe arrière, la charge armée
// derrière l'oreille, bras avant pointé vers la cible ; puis la hanche arrière passe et le bras la lâche en cloche.
const P0 = brut.pelvis.pos
const lancerArme = attach(vary(brut, {
  pelvis: { pos: [P0[0] - .01, P0[1] - .05, P0[2] - .09], yaw: -57, pitch: 2, roll: 0 },
  chest: { twist: -9, bend: 4, lean: -3 },
  head: { yaw: 0, pitch: 2, roll: 0 },
  armR: { space: 'world', hand: [-.4, 1.5, -.36], elbow: [-.8, -.3, -.5], palm: [.4, 0, .9], clav: [8, -8], fingers: HAND.claw },
  armL: { space: 'world', hand: [.12, 1.36, .54], elbow: [.5, -.8, -.2], palm: [-.3, -.9, 0], clav: [2, 8], fingers: HAND.relaxed },
  legR: { ...brut.legR, heel: 8 },
}), 'chest')
const lancerLache = attach(vary(brut, {
  pelvis: { pos: [P0[0] + .03, P0[1] - .02, P0[2] + .12], yaw: -22, pitch: 10, roll: 0 },
  chest: { twist: 22, bend: 15, lean: 3 },
  head: { yaw: -8, pitch: 0, roll: 0 },
  armR: { space: 'world', hand: [-.06, 1.7, .56], elbow: [-.7, -.1, -.5], palm: [0, -.8, .5], clav: [10, 10], fingers: HAND.open },
  armL: { space: 'world', hand: [.27, 1.12, .12], elbow: [.6, -.5, -.6], palm: [-.9, 0, -.2], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -30, heel: 55 },
}), 'chest')
const lancerSuivi = attach(vary(brut, {
  pelvis: { pos: [P0[0] + .04, P0[1] - .04, P0[2] + .15], yaw: -16, pitch: 13, roll: 0 },
  chest: { twist: 30, bend: 21, lean: 4 },
  head: { yaw: -12, pitch: -2, roll: 0 },
  armR: { space: 'world', hand: [.04, 1.26, .64], elbow: [-.7, -.3, -.4], palm: [0, -.9, -.2], clav: [2, 12], fingers: HAND.relaxed },
  armL: { space: 'world', hand: [.28, 1.1, .08], elbow: [.6, -.5, -.6], palm: [-.9, 0, -.2], clav: [0, -8], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -26, heel: 62 },
}), 'chest')
export const lancer: Move = {
  name: 'lancer', pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: lancerArme, label: 'armé', ease: 'out' },
    { f: 16, pose: lancerLache, label: 'lâcher', ease: { armR: 'in', pelvis: lead(1.25), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'inOut', legR: 'inOut' } },
    { f: 22, pose: lancerSuivi, label: 'suivi', ease: { armR: 'out', pelvis: 'out', chest: 'out', head: 'sine', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 36, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// Lancer en l'air (22 images), du sommet du saut au sommet : elle arme au-dessus de l'épaule et jette vers le bas.
const S0 = serie.sautSommet, Q0 = S0.pelvis.pos
const airArme = attach(vary(S0, {
  chest: { twist: S0.chest.twist - 14, bend: S0.chest.bend - 6, lean: 0 },
  armR: { space: 'world', hand: [Q0[0] - .38, Q0[1] + .66, Q0[2] - .3], elbow: [-.8, -.3, -.5], palm: [.4, 0, .9], clav: [8, -8], fingers: HAND.claw },
}), 'chest')
const airLache = attach(vary(S0, {
  pelvis: { ...S0.pelvis, yaw: S0.pelvis.yaw + 18, pitch: S0.pelvis.pitch + 8 },
  chest: { twist: S0.chest.twist + 20, bend: S0.chest.bend + 12, lean: 0 },
  armR: { space: 'world', hand: [Q0[0] - .04, Q0[1] + .46, Q0[2] + .62], elbow: [-.75, -.1, -.5], palm: [.2, -.5, .75], clav: [4, 12], fingers: HAND.open },
}), 'chest')
export const lancerAir: Move = {
  name: 'lancer_air', air: true,
  keys: [
    { f: 0, pose: S0, label: 'sommet' },
    { f: 5, pose: airArme, label: 'armé', ease: 'sine' },
    { f: 11, pose: airLache, label: 'lâcher', ease: { armR: 'sine', pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 14, pose: airLache, label: 'suivi', ease: 'out' },
    { f: 21, pose: S0, label: 'sommet', ease: 'inOut' },
  ],
}

// Déclencher (18 images) : le poing arrière monte devant elle et le pouce écrase le détonateur, d'un coup sec.
const declArme = attach(vary(brut, {
  chest: { twist: brut.chest.twist + 6, bend: brut.chest.bend - 2, lean: 0 },
  armR: { space: 'world', hand: [-.1, 1.42, .3], elbow: [-.7, -.6, -.2], palm: [.9, .2, .3], clav: [4, 6], fingers: HAND.claw },
}), 'chest')
const declPresse = attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [P0[0], P0[1] - .025, P0[2]] },
  chest: { twist: brut.chest.twist + 8, bend: brut.chest.bend + 3, lean: 0 },
  head: { ...brut.head, pitch: brut.head.pitch + 3 },
  armR: { space: 'world', hand: [-.08, 1.36, .32], elbow: [-.7, -.6, -.2], palm: [.9, .2, .3], clav: [2, 6], fingers: HAND.fist },
}), 'chest')
export const declencher: Move = {
  name: 'declencher',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: declArme, label: 'armé', ease: 'out' },
    { f: 6, pose: declPresse, label: 'déclenche', ease: 'in' },
    { f: 9, pose: declPresse, label: 'tenue' },
    { f: 17, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// Saisie par le lutteur : le clip de la victime (voir prises.ts), joué en même temps que sa `prise`.
export const priseSubie = priseSubi(garde)
export const priseDosSubie = priseSubi(garde, { nom: 'prise_dos_subi', derriere: true })
export const priseCourseSubie = priseSubi(garde, { nom: 'prise_course_subi', depart: 9, haut: 1.34, porte: .5, chute: .9 })
