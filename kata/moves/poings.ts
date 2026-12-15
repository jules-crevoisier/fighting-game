// Coups de poing. Durées reprises de src/combat-moves.ts (jab : 14 images, actif 4 à 6 ; cross : 17, actif 5 à 7).
import { HAND } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { early, late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Jab : direct du bras avant. Rapide, peu d'élan : l'épaule avant part, le bassin suit de quelques degrés.
const jabMonde = extend(vary(garde, {
  pelvis: { pos: [-.012, .893, .016], yaw: -50, pitch: 6.5, roll: 0 },
  chest: { twist: -17, bend: 16, lean: -2 },
  head: { yaw: -6, pitch: 11, roll: 0 },
  armL: { space: 'world', hand: [.035, 1.41, .765], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [14, 24], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 20 },
}), 'L', .985)
const jabImpact = attach(jabMonde, 'chest')
// Le corps continue sur sa lancée pendant les images actives : le poing reste planté, le buste pousse derrière.
const jabTenue = vary(jabImpact, { armL: jabMonde.armL, pelvis: { pos: [.002, .887, .036], yaw: -53, pitch: 7, roll: 0 }, chest: { twist: -19.5, bend: 17.5, lean: -2.5 }, legR: { ...garde.legR, heel: 23 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 7, limb: 'armL', range: .62 },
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
  pelvis: { pos: [-.022, .892, .012], yaw: -4, pitch: 8, roll: 0 },
  chest: { twist: 24, bend: 17, lean: 3 },
  head: { yaw: 3, pitch: 11, roll: 0 },
  armR: { space: 'world', hand: [-.015, 1.40, .80], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [16, 26], fingers: HAND.fist },
  armL: { space: 'world', hand: [.15, 1.37, .19], elbow: [.45, -1, -.25], palm: [-1, -.1, -.3], clav: [12, -4], fingers: HAND.fist },
  legR: { ...garde.legR, yaw: -14, heel: 40 },
}), 'R', .985)
const crossImpact = attach(crossMonde, 'chest', 'L')
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.018, .889, .022], yaw: -2, pitch: 8.6, roll: 0 }, chest: { twist: 25.6, bend: 18, lean: 3.3 }, legR: { ...garde.legR, yaw: -12, heel: 43 } })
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
  pelvis: { pos: [-.028, .888, .004], yaw: -34, pitch: 5.5, roll: 0 },
  chest: { twist: -1, bend: 14, lean: 1 },
  head: { yaw: -8, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.20, 1.37, .33], elbow: [.9, -.25, -.2], palm: [-.3, -1, 0], clav: [12, 2], fingers: HAND.fist },
}), 'chest')
const hookMonde = vary(garde, {
  pelvis: { pos: [-.022, .89, .0], yaw: -62, pitch: 5, roll: 0 },
  chest: { twist: -13, bend: 12, lean: -2 },
  head: { yaw: -14, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [-.04, 1.46, .46], elbow: [.8, .05, .5], palm: [0, -1, 0], clav: [16, 14], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.19, 1.33, .07], elbow: [-.3, -1, -.4], palm: [.8, -.1, .6], clav: [10, -4], fingers: HAND.fist },
  legL: { ...garde.legL, yaw: -34, heel: 14, knee: [-.25, .1, 1] },
  legR: { ...garde.legR, heel: 0 },
})
const hookImpact = attach(hookMonde, 'chest', 'R')
const hookTenue = vary(hookImpact, { pelvis: { pos: [-.024, .889, -.003], yaw: -65, pitch: 5, roll: 0 }, chest: { twist: -14.5, bend: 12, lean: -2 }, armL: { ...hookMonde.armL, hand: [-.062, 1.458, .452] } })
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
  pelvis: { pos: [-.03, .81, .0], yaw: -47, pitch: 11, roll: 0 },
  chest: { twist: -9, bend: 21, lean: 5 },
  head: { yaw: -4, pitch: 6, roll: 0 },
  armR: { space: 'world', hand: [-.24, 1.0, .12], elbow: [-.3, -.2, -1], palm: [.3, .2, -1], clav: [-4, -6], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 24 },
}), 'chest')
const upperMonde = vary(garde, {
  pelvis: { pos: [-.022, .95, .012], yaw: -10, pitch: 1, roll: 0 },
  chest: { twist: 18, bend: 3, lean: 2 },
  head: { yaw: 2, pitch: 3, roll: 0 },
  armR: { space: 'world', hand: [-.03, 1.60, .39], elbow: [-.15, -1, -.25], palm: [.15, .1, -1], clav: [22, 14], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 1.36, .15], elbow: [.5, -1, -.3], palm: [-1, -.1, -.3], clav: [10, -4], fingers: HAND.fist },
  legR: { ...garde.legR, yaw: -18, heel: 44 },
})
const upperImpact = attach(upperMonde, 'chest', 'L')
const upperTenue = vary(upperImpact, { pelvis: { pos: [-.02, .962, .016], yaw: -7, pitch: 0, roll: 0 }, chest: { twist: 19.5, bend: 2, lean: 2 }, armR: { ...upperMonde.armR, hand: [-.03, 1.63, .39] }, legR: { ...garde.legR, yaw: -16, heel: 48 } })
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 7, active: 5, recovery: 15, limb: 'armR', power: true },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: upperArme, label: 'armé', ease: 'sine' },
    { f: 7, pose: upperImpact, label: 'impact', ease: { armR: late(1.15), pelvis: lead(1.2), chest: lead(1.08), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.2) } },
    { f: 11, pose: upperTenue, label: 'tenue', ease: 'out' },
    { f: 27, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -3 } },
  ],
}
