// La Bagarreuse : ses propres poses. Bagarre de rue, appuis larges, buste ouvert vers la caméra (côté -X),
// une main basse qui provoque, une main haute qui protège. Les coups prennent un vrai élan, frappent en
// traversant la cible et finissent sur une pose lisible à l'arrêt.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'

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
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 13, pose: bas, label: 'appui', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 27, pose: haut, label: 'souffle', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 40, pose: garde, label: 'garde', ease: 'flow' },
  ],
}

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
}), 'L', .97)
const jabImpact = attach(jabMonde, 'chest', 'R')
const jabTenue = vary(jabImpact, { pelvis: { pos: [-.012, .865, .03], yaw: -61.5, pitch: 9, roll: 0 }, chest: { twist: -19.5, bend: 15, lean: -3.5 }, legR: { ...brut.legR, heel: 38 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 5, active: 3, recovery: 10, limb: 'armL', range: .7 },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: jabArme, label: 'élan', ease: 'out' },
    { f: 5, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 7, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 18, pose: garde, label: 'garde', ease: 'inOut' },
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
}), 'chest')
const crossMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .84, .0], yaw: 10, pitch: 12, roll: 0 },
  chest: { twist: 25, bend: 18, lean: 4 },
  head: { yaw: 4, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.33, .82], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [3, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.08, .12], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -12, heel: 56 },
}), 'R', .97)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.012, .832, .04], yaw: 12, pitch: 12.6, roll: 0 }, chest: { twist: 27, bend: 19, lean: 4.3 }, legR: { ...brut.legR, yaw: -10, heel: 60 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 8, active: 3, recovery: 15, limb: 'armR', power: true, range: .74 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: crossArme, label: 'élan', ease: 'sine' },
    { f: 8, pose: crossImpact, label: 'impact', ease: { armR: late(1.35), pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 10, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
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
export const hook: Move = {
  name: 'hook',
  data: { startup: 10, active: 3, recovery: 18, limb: 'armL', power: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: hookArme, label: 'élan', ease: 'sine' },
    { f: 10, pose: hookImpact, label: 'impact', ease: { armL: late(1.3), pelvis: 'inOut', chest: 'inOut', head: 'inOut', armR: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 12, pose: hookTenue, label: 'tenue', ease: 'out' },
    { f: 31, pose: garde, label: 'garde', ease: 'inOut' },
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
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 12, active: 3, recovery: 21, limb: 'armR', power: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: upperArme, label: 'élan', ease: 'sine' },
    { f: 12, pose: upperImpact, label: 'impact', ease: { armR: late(1.3), pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' } },
    { f: 14, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 36, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}
