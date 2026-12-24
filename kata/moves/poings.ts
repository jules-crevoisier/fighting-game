// Coups de poing. Durées reprises de src/combat-moves.ts (jab : 14 images, actif 4 à 6 ; cross : 17, actif 5 à 7).
import { HAND } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { early, late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Jab : direct du bras avant. Rapide, peu d'élan : l'épaule avant part, le bassin suit de quelques degrés.
const jabMonde = extend(vary(garde, {
  pelvis: { pos: [-.008, .95, .02], yaw: -48, pitch: 6, roll: 0 },
  chest: { twist: -17, bend: 13, lean: -2 },
  head: { yaw: -11, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.03, 1.45, .80], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [3, 4], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 26 },
}), 'L', .975)
const jabImpact = attach(jabMonde, 'chest')
// Le corps continue sur sa lancée pendant les images actives : le poing reste planté, le buste pousse derrière.
const jabTenue = vary(jabImpact, { armL: jabMonde.armL, pelvis: { pos: [.004, .944, .042], yaw: -50.5, pitch: 7, roll: 0 }, chest: { twist: -19, bend: 14.5, lean: -2.5 }, legR: { ...garde.legR, heel: 30 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 7, limb: 'armL', range: .66 },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: jabImpact, label: 'impact', ease: { armL: 'whip', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: jabTenue, label: 'tenue', ease: 'out' },
    { f: 14, pose: garde, label: 'garde', ease: { armL: 'inOut', pelvis: 'inOut', chest: 'inOut', head: 'inOut', armR: 'inOut', legL: 'inOut', legR: 'inOut' }, shift: {} },
  ],
}

// --- Cross : direct du bras arrière. Coup de puissance : le pied arrière pivote sur la plante,
// la hanche droite passe devant, le buste suit, le poing part en dernier.
const crossMonde = extend(vary(garde, {
  pelvis: { pos: [-.012, .945, .03], yaw: 4, pitch: 9, roll: 0 },
  chest: { twist: 30, bend: 15, lean: 4 },
  head: { yaw: 4, pitch: 11, roll: 0 },
  armR: { space: 'world', hand: [-.01, 1.44, .85], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [3, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.17, 1.42, .26], elbow: [.4, -1, -.3], palm: [-1, -.1, -.3], clav: [4, -4], fingers: HAND.fist },
  legR: { ...garde.legR, yaw: -8, heel: 52 },
}), 'R', .975)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.008, .941, .042], yaw: 6, pitch: 9.6, roll: 0 }, chest: { twist: 32, bend: 16, lean: 4.3 }, legR: { ...garde.legR, yaw: -6, heel: 56 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 5, active: 3, recovery: 9, limb: 'armR', power: true, range: .62 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: crossImpact, label: 'impact', ease: { armR: late(1.35), pelvis: early(1.3), chest: early(1.12), head: 'inOut', armL: 'inOut', legL: 'inOut', legR: early(1.3) } },
    { f: 7, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 17, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}

// --- Crochet : bras avant, coude à hauteur d'épaule. Le corps se dévisse un peu à l'opposé (armé),
// puis les hanches tournent, le pied avant pivote sur la plante, le poids passe sur la jambe arrière
// (talon arrière posé) et le bras suit, verrouillé à 90°, avant-bras dans l'axe de la frappe.
const hookArme = attach(vary(garde, {
  pelvis: { pos: [-.02, .94, .012], yaw: -26, pitch: 5.5, roll: 0 },
  chest: { twist: 4, bend: 13, lean: 2 },
  head: { yaw: -8, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.23, 1.41, .34], elbow: [.9, -.25, -.1], palm: [-.3, -1, 0], clav: [3, -4], fingers: HAND.fist },
}), 'chest')
const hookMonde = vary(garde, {
  pelvis: { pos: [-.03, .95, -.01], yaw: -62, pitch: 5, roll: 0 },
  chest: { twist: -17, bend: 11, lean: -3 },
  head: { yaw: -20, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [-.10, 1.50, .47], elbow: [.8, .05, .5], palm: [0, -1, 0], clav: [4, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.20, 1.38, .05], elbow: [-.3, -1, -.4], palm: [.8, -.1, .6], clav: [4, -4], fingers: HAND.fist },
  legL: { ...garde.legL, yaw: -44, heel: 22 },
  legR: { ...garde.legR, heel: 4 },
})
const hookImpact = attach(hookMonde, 'chest', 'R')
const hookTenue = vary(hookImpact, { pelvis: { pos: [-.033, .949, -.014], yaw: -65, pitch: 5, roll: 0 }, chest: { twist: -18.5, bend: 11, lean: -3 }, armL: { ...hookMonde.armL, hand: [-.112, 1.498, .462] } })
export const hook: Move = {
  name: 'hook',
  data: { startup: 7, active: 4, recovery: 13, limb: 'armL', power: true },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: hookArme, label: 'armé', ease: 'sine' },
    { f: 7, pose: hookImpact, label: 'impact', ease: { armL: late(1.2), pelvis: lead(1.2), chest: lead(1.08), head: 'sine', armR: 'sine', legL: lead(1.2), legR: 'sine' } },
    { f: 10, pose: hookTenue, label: 'tenue', ease: 'out' },
    { f: 24, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: -3 } },
  ],
}

// --- Uppercut : bras arrière. Le corps se tasse (armé), puis les jambes poussent vers le haut,
// la hanche droite passe devant et le poing monte au menton, paume vers soi.
const upperArme = attach(vary(garde, {
  pelvis: { pos: [-.03, .87, -.01], yaw: -47, pitch: 11, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 5 },
  head: { yaw: -4, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.25, 1.02, .10], elbow: [-.3, -.2, -1], palm: [.3, .2, -1], clav: [-2, -4], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 30 },
}), 'chest')
const upperMonde = vary(garde, {
  pelvis: { pos: [-.018, 1.0, .02], yaw: -4, pitch: -1, roll: 0 },
  chest: { twist: 21, bend: 1, lean: 3 },
  head: { yaw: 2, pitch: 6, roll: 0 },
  armR: { space: 'world', hand: [-.02, 1.68, .40], elbow: [-.15, -1, -.25], palm: [.15, .1, -1], clav: [4, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.17, 1.40, .13], elbow: [.5, -1, -.3], palm: [-1, -.1, -.3], clav: [4, -4], fingers: HAND.fist },
  legR: { ...garde.legR, yaw: -12, heel: 56 },
})
const upperImpact = attach(upperMonde, 'chest', 'L')
const upperTenue = vary(upperImpact, { pelvis: { pos: [-.016, 1.008, .024], yaw: -2, pitch: -2, roll: 0 }, chest: { twist: 22.5, bend: 0, lean: 3 }, armR: { ...upperMonde.armR, hand: [-.02, 1.71, .40] }, legR: { ...garde.legR, yaw: -10, heel: 60 } })
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 7, active: 5, recovery: 15, limb: 'armR', power: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: upperArme, label: 'armé', ease: 'sine' },
    { f: 7, pose: upperImpact, label: 'impact', ease: { armR: late(1.15), pelvis: lead(1.2), chest: lead(1.08), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.2) } },
    { f: 11, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 27, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -3 } },
  ],
}
