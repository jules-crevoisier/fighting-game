// Coups de poing. Durées reprises de src/combat-moves.ts (jab : 14 images, actif 4 à 6 ; cross : 17, actif 5 à 7).
import { HAND } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { early, late, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Jab : direct du bras avant. Rapide, peu d'élan : l'épaule avant part, le bassin suit de quelques degrés.
const jabMonde = extend(vary(garde, {
  pelvis: { pos: [-.018, .893, .016], yaw: -50, pitch: 6.5, roll: 0 },
  chest: { twist: -17, bend: 16, lean: -2 },
  head: { yaw: -6, pitch: 11, roll: 0 },
  armL: { space: 'world', hand: [.035, 1.41, .765], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [14, 24], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 20 },
}), 'L', .985)
const jabImpact = attach(jabMonde, 'chest')
// Le corps continue sur sa lancée pendant les images actives : le poing reste planté, le buste pousse derrière.
const jabTenue = vary(jabImpact, { armL: jabMonde.armL, pelvis: { pos: [-.006, .887, .036], yaw: -53, pitch: 7, roll: 0 }, chest: { twist: -19.5, bend: 17.5, lean: -2.5 }, legR: { ...garde.legR, heel: 23 } })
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
const crossTenue = vary(crossImpact, { pelvis: { pos: [-.014, .887, .028], yaw: 1, pitch: 9, roll: 0 }, chest: { twist: 27, bend: 18.5, lean: 3.5 }, legR: { ...garde.legR, yaw: -10, heel: 44 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 5, active: 3, recovery: 9, limb: 'armR', power: true, range: .62 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: crossImpact, label: 'impact', ease: { armR: late(1.35), pelvis: early(1.3), chest: early(1.12), head: 'linear', armL: 'linear', legL: 'linear', legR: early(1.3) } },
    { f: 7, pose: crossTenue, label: 'tenue', ease: 'out' },
    { f: 17, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: -2 } },
  ],
}
