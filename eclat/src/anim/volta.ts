import type { MoveSet } from './library'
import type { Clip, Desc, Key } from './clip'
import { shared } from './shared'

// VOLTA — animations écrites image par image, calées sur les données de
// frappe (src/sim/volta.ts). Principes appliqués partout :
//  • anticipation courte (1 à 3 images) dans le sens opposé à la frappe ;
//  • contact = pose la plus étirée, légèrement au-delà (dépassement) ;
//  • tenue de la pose pendant les images actives (lisibilité) ;
//  • retour amorti avec chevauchement : le buste revient avant le bras.
//
// Rappels du repère (degrés, [x, y, z]) :
//   hanches/buste : y = rotation vers la caméra (négatif), z = inclinaison (négatif = avant)
//   bras : z = balancier avant, x = écart (bras droit : négatif = dehors)
//   avant-bras : z = flexion du coude

export const voltaGuard: Desc = {
  ik: [1, 1],
  root: [0, -.085, 0],
  hips: [0, -32, -4],
  spine: [0, -6, -5],
  chest: [0, -10, -7],
  neck: [0, 12, 4],
  head: [0, 24, 6],
  clavR: [0, 0, 4], clavL: [0, 0, 4],
  armR: [-8, -20, 48], foreR: [0, 0, 132], handR: [0, 0, -12],
  armL: [12, 18, 70], foreL: [0, 0, 98], handL: [0, 0, -12],
  ikR: [-.21, 0, .14], footR: [0, -42, 0],
  ikL: [.19, 0, -.1], footL: [0, -12, 0],
  thighR: [0, 0, 0], thighL: [0, 0, 0], shinR: [0, 0, 0], shinL: [0, 0, 0],
  fist: [1, 1], squash: [1], smear: [0],
}
const guard = voltaGuard

const K = (f: number, p: Desc, e?: Key['e']): Key => ({ f, p, e })

// Marche « shuffle » : pas courts, garde conservée, rebond léger.
export function walk(dir: 1 | -1, len: number, speed: number, lead = .19, rear = -.21): Clip {
  const keys: Key[] = []
  const travel = speed * len
  const steps = 8
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, f = t * len
    const foot = (home: number, start: number) => {
      // pied posé 60 % du cycle, levé 40 %
      const ph = (t - start + 1) % 1
      const swing = .4
      if (ph < swing) {
        const k = ph / swing, s = k * k * (3 - 2 * k)
        return [home - dir * travel * .3 + dir * travel * .6 * s, .055 * Math.sin(Math.PI * k)]
      }
      const k = (ph - swing) / (1 - swing)
      return [home + dir * travel * .3 - dir * travel * .6 * k, 0]
    }
    const [lx, ly] = foot(lead, dir > 0 ? 0 : .5), [rx, ry] = foot(rear, dir > 0 ? .5 : 0)
    const bob = Math.cos(t * Math.PI * 4) * .012
    keys.push(K(f, {
      ikL: [lx, ly, -.1], ikR: [rx, ry, .14],
      root: [dir * .015, -.09 + bob, 0],
      hips: [0, -32 + Math.sin(t * Math.PI * 2) * 4, -5 - dir * 2],
      chest: [0, -10 - Math.sin(t * Math.PI * 2) * 4, -7 - dir * 2],
      armL: [12, 18, 70 + Math.cos(t * Math.PI * 4) * 3], armR: [-8, -20, 48 - Math.cos(t * Math.PI * 4) * 3],
    }, 'lin'))
  }
  return { name: dir > 0 ? 'walkF' : 'walkB', len, loop: true, keys, blend: 6 }
}

const airLegs: Desc = { ik: [0, 0], thighR: [0, 0, 60], shinR: [0, 0, -110], thighL: [0, 0, 80], shinL: [0, 0, -100], hips: [0, -30, -10], chest: [0, -12, -10] }
const crouchD: Desc = { root: [-.03, -.36, 0], hips: [0, -28, -16], spine: [0, -4, -10], chest: [0, -10, -12], head: [0, 20, 22], neck: [0, 10, 12], ikR: [-.24, 0, .17], ikL: [.2, 0, -.12], footR: [0, -48, 0], armR: [-6, -18, 40], armL: [10, 16, 60] }

const clips: Record<string, Clip> = {
  stance: {
    name: 'stance', len: 70, loop: true, blend: 8, keys: [
      K(0, {}),
      K(24, { root: [-.008, -.1, 0], chest: [0, -12, -9], armR: [-8, -20, 46], armL: [12, 18, 67], head: [0, 24, 8], foreL: [0, 0, 101] }),
      K(42, { root: [.004, -.095, 0], chest: [0, -9, -8], head: [0, 22, 7] }),
      K(70, { root: [0, -.085, 0], chest: [0, -10, -7], armR: [-8, -20, 48], armL: [12, 18, 70], head: [0, 24, 6], foreL: [0, 0, 98] }),
    ],
  },
  walkF: walk(1, 22, .03),
  walkB: walk(-1, 26, .024),
  crouch: {
    name: 'crouch', len: 70, blend: 3, keys: [
      K(0, {}),
      K(5, crouchD, 'out'),
      K(40, { root: [-.03, -.37, 0], chest: [0, -11, -14] }),
      K(70, { root: [-.03, -.36, 0], chest: [0, -10, -12] }),
    ],
  },
  squat: {
    name: 'squat', len: 4, blend: 2, keys: [
      K(0, {}),
      K(4, { root: [0, -.2, 0], hips: [0, -30, -12], chest: [0, -10, -16], squash: [.9], armR: [-10, -20, 30], armL: [10, 18, 50] }, 'out'),
    ],
  },
  // échantillonné selon la vitesse verticale : 0 = départ, 20 = sommet, 40 = chute
  jump: {
    name: 'jump', len: 40, blend: 3, keys: [
      K(0, { ik: [0, 0], root: [0, .02, 0], squash: [1.1], hips: [0, -30, 4], chest: [0, -12, 6], head: [0, 20, -4],
        thighR: [0, 0, -12], shinR: [0, 0, -20], thighL: [0, 0, 14], shinL: [0, 0, -14], footR: [0, 0, -30], footL: [0, 0, -20],
        armR: [-30, -10, 80], foreR: [0, 0, 110], armL: [30, 10, 110], foreL: [0, 0, 70] }),
      K(14, { squash: [1], thighR: [0, 0, 70], shinR: [0, 0, -120], thighL: [0, 0, 95], shinL: [0, 0, -110], footR: [0, 0, 10], footL: [0, 0, 10],
        hips: [0, -30, -10], chest: [0, -12, -10], head: [0, 22, 10], armR: [-10, -20, 55], foreR: [0, 0, 125], armL: [12, 18, 75], foreL: [0, 0, 100] }, 'out'),
      K(26, { thighR: [0, 0, 60], shinR: [0, 0, -100], thighL: [0, 0, 80], shinL: [0, 0, -95] }),
      K(40, { thighR: [0, 0, 20], shinR: [0, 0, -40], thighL: [0, 0, 40], shinL: [0, 0, -30], footR: [0, 0, -10], footL: [0, 0, -10],
        hips: [0, -32, -4], chest: [0, -10, -4], armR: [-20, -20, 60], armL: [20, 18, 80] }),
    ],
  },
  land: {
    name: 'land', len: 10, blend: 1, keys: [
      K(0, { root: [0, -.24, 0], squash: [.88], hips: [0, -30, -14], chest: [0, -10, -18], head: [0, 22, 18], armR: [-20, -20, 35], armL: [20, 18, 50] }),
      K(10, {}, 'io'),
    ],
  },
  dash: {
    name: 'dash', len: 16, blend: 2, keys: [
      K(0, {}),
      K(3, { root: [.08, -.16, 0], hips: [0, -26, -26], spine: [0, -4, -10], chest: [0, -8, -14], head: [0, 20, 28], ik: [.2, .2],
        thighL: [0, 0, 60], shinL: [0, 0, -80], thighR: [0, 0, -40], shinR: [0, 0, -50], armR: [-10, -20, -30], foreR: [0, 0, 90], armL: [10, 18, -20], foreL: [0, 0, 90], squash: [.95] }, 'snap'),
      K(10, { root: [.06, -.13, 0], thighL: [0, 0, 30], shinL: [0, 0, -40], thighR: [0, 0, -20], shinR: [0, 0, -70] }),
      K(16, {}, 'io'),
    ],
  },
  backdash: {
    name: 'backdash', len: 20, blend: 2, keys: [
      K(0, {}),
      K(3, { ik: [0, 0], root: [-.05, .05, 0], hips: [0, -34, 14], chest: [0, -12, 16], head: [0, 22, -6],
        thighR: [0, 0, 30], shinR: [0, 0, -70], thighL: [0, 0, 55], shinL: [0, 0, -80], armR: [-20, -20, 60], armL: [20, 18, 80] }, 'snap'),
      K(14, { ik: [0, 0], root: [-.03, 0, 0], thighR: [0, 0, 10], shinR: [0, 0, -20], thighL: [0, 0, 25], shinL: [0, 0, -30] }),
      K(20, {}, 'io'),
    ],
  },

  // ------------------------------------------------------------ normaux
  jab: { // 5L : 5 démarrage, 3 actives, 9 récupération
    name: 'jab', len: 17, blend: 1, keys: [
      K(0, {}),
      K(3, { chest: [0, -18, -8], armL: [10, 18, 58], foreL: [0, 0, 118], root: [-.01, -.09, 0] }, 'out'),
      K(5, { root: [.05, -.095, 0], hips: [0, -24, -6], chest: [0, 2, -9], head: [0, 14, 4], clavL: [0, 0, -14],
        armL: [8, 4, 92], foreL: [0, 0, 4], handL: [0, -60, 0], armR: [-6, -20, 44], smear: [1] }, 'snap'),
      K(8, { armL: [8, 4, 90], foreL: [0, 0, 8], smear: [0] }),
      K(17, {}, 'io'),
    ],
  },
  cross: { // L2 : direct arrière
    name: 'cross', len: 21, blend: 1, keys: [
      K(0, {}),
      K(3, { chest: [0, -22, -6], armR: [-12, -20, 38], root: [-.02, -.09, 0] }, 'out'),
      K(6, { root: [.1, -.1, 0], hips: [0, -2, -8], spine: [0, 8, -6], chest: [0, 22, -10], head: [0, -6, 4], clavR: [0, 0, -16],
        armR: [6, -6, 92], foreR: [0, 0, 3], handR: [0, 60, 0], armL: [16, 18, 52], foreL: [0, 0, 120],
        ikR: [-.13, .05, .12], footR: [0, -20, 8], smear: [1] }, 'snap'),
      K(9, { armR: [6, -6, 89], foreR: [0, 0, 8], smear: [0] }),
      K(21, {}, 'io'),
    ],
  },
  lowJab: { // 2L
    name: 'lowJab', len: 18, blend: 1, keys: [
      K(0, crouchD),
      K(5, { root: [.04, -.38, 0], chest: [0, 4, -24], armL: [10, 8, 70], foreL: [0, 0, 4], handL: [0, -60, 0], clavL: [0, 0, -14], smear: [1] }, 'snap'),
      K(8, { smear: [0] }),
      K(18, { root: [-.03, -.36, 0], chest: [0, -10, -12], armL: [10, 16, 60], foreL: [0, 0, 98], clavL: [0, 0, 4] }, 'io'),
    ],
  },
  body: { // 5M : crochet au corps en fente
    name: 'body', len: 27, blend: 1, keys: [
      K(0, {}),
      K(5, { root: [-.03, -.13, 0], hips: [0, -44, -6], chest: [0, -36, -10], armR: [-20, -30, 30], foreR: [0, 0, 110], squash: [.96] }, 'out'),
      K(8, { root: [.16, -.2, 0], hips: [0, -10, -16], spine: [0, 8, -10], chest: [0, 30, -16], head: [0, 0, 14], clavR: [0, 0, -12],
        armR: [-2, -40, 72], foreR: [0, 0, 62], handR: [0, 40, -10], armL: [14, 18, 58], foreL: [0, 0, 112],
        ikL: [.36, 0, -.1], ikR: [-.14, .06, .12], footR: [0, -24, 12], squash: [1.02], smear: [1] }, 'snap'),
      K(11, { chest: [0, 32, -16], smear: [0] }),
      K(18, { root: [.1, -.15, 0], chest: [0, 10, -12], armR: [-6, -24, 56], foreR: [0, 0, 100] }, 'io'),
      K(27, {}, 'io'),
    ],
  },
  lowKick: { // 2M : balayage bas en extension
    name: 'lowKick', len: 28, blend: 1, keys: [
      K(0, crouchD),
      K(5, { root: [-.08, -.42, 0], hips: [0, -50, 6], chest: [0, -30, 0], ik: [0, 1], thighR: [0, 0, -40], shinR: [0, 0, -100], footR: [0, 0, 0] }, 'out'),
      K(9, { root: [.02, -.5, 0], hips: [0, -10, 22], spine: [0, 0, 8], chest: [0, -16, 10], head: [0, 24, -6], ik: [0, 1],
        thighR: [-10, 0, 95], shinR: [0, 0, -6], footR: [0, 0, -50], ikL: [.12, 0, -.16],
        armR: [-30, -20, -20], foreR: [0, 0, 70], armL: [10, 18, 30], foreL: [0, 0, 110], smear: [1] }, 'snap'),
      K(12, { thighR: [-10, 0, 92], smear: [0] }),
      K(20, { root: [-.03, -.4, 0], hips: [0, -30, -6], ik: [.6, 1], thighR: [0, 0, 30], shinR: [0, 0, -60] }, 'io'),
      K(28, { ...crouchD, ik: [1, 1], footR: [0, -48, 0], armR: [-8, -20, 48], foreR: [0, 0, 132], armL: [12, 18, 70], foreL: [0, 0, 98] }, 'io'),
    ],
  },
  overhead: { // 6M : marteau à deux poings, petit bond
    name: 'overhead', len: 42, blend: 2, keys: [
      K(0, {}),
      K(6, { root: [-.02, -.2, 0], squash: [.92], chest: [0, -16, -14], armR: [-20, -10, 30], armL: [20, 10, 40] }, 'out'),
      K(14, { ik: [0, 0], root: [.08, .2, 0], squash: [1.06], hips: [0, -20, 18], chest: [0, -4, 24], head: [0, 10, -10],
        thighR: [0, 0, 20], shinR: [0, 0, -90], thighL: [0, 0, 60], shinL: [0, 0, -100],
        armR: [-10, -10, 185], foreR: [0, 0, 40], armL: [10, 10, 190], foreL: [0, 0, 40] }, 'out'),
      K(20, { ik: [.5, .5], root: [.16, -.05, 0], squash: [.96], hips: [0, -14, -30], spine: [0, 0, -14], chest: [0, 0, -30], head: [0, 10, 20],
        armR: [-8, -10, 60], foreR: [0, 0, 10], armL: [8, 10, 64], foreL: [0, 0, 10], smear: [1] }, 'snap'),
      K(23, { ik: [1, 1], root: [.16, -.22, 0], squash: [.9], smear: [0] }),
      K(32, { root: [.1, -.15, 0], squash: [1], chest: [0, -8, -16] }, 'io'),
      K(42, {}, 'io'),
    ],
  },
  hook: { // 5H : crochet du bras avant, gros transfert de poids
    name: 'hook', len: 37, blend: 1, keys: [
      K(0, {}),
      K(8, { root: [-.06, -.12, 0], hips: [0, -56, -2], spine: [0, -12, -2], chest: [0, -42, -4], head: [0, 40, 4],
        armL: [40, 60, 70], foreL: [0, 0, 100], armR: [-10, -20, 52], squash: [.97] }, 'io'),
      K(12, { root: [.14, -.16, 0], hips: [0, -6, -12], spine: [0, 14, -8], chest: [0, 34, -12], head: [0, -10, 6], clavL: [0, 0, -18],
        armL: [70, -20, 82], foreL: [0, 0, 70], handL: [0, -30, 0], armR: [-16, -20, 40], foreR: [0, 0, 128],
        ikL: [.3, 0, -.1], ikR: [-.13, .07, .1], footR: [0, -10, 16], squash: [1.03], smear: [1] }, 'snap'),
      K(16, { chest: [0, 40, -12], armL: [74, -36, 82], smear: [0] }),
      K(26, { root: [.08, -.12, 0], hips: [0, -20, -8], chest: [0, 10, -8], armL: [40, 10, 74], foreL: [0, 0, 92] }, 'io'),
      K(37, {}, 'io'),
    ],
  },
  launcher: { // 2H : uppercut explosif
    name: 'launcher', len: 40, blend: 1, keys: [
      K(0, {}),
      K(6, { root: [0, -.34, 0], squash: [.88], hips: [0, -40, -20], spine: [0, -6, -10], chest: [0, -30, -20], head: [0, 26, 24],
        armR: [-20, -30, 10], foreR: [0, 0, 100], ikR: [-.26, 0, .17], ikL: [.22, 0, -.12] }, 'out'),
      K(10, { root: [.08, .06, 0], squash: [1.1], hips: [0, -14, 10], spine: [0, 6, 8], chest: [0, 24, 16], head: [0, 0, -18], clavR: [0, 0, -10],
        armR: [-6, -30, 170], foreR: [0, 0, 20], handR: [0, 0, 0], armL: [20, 18, 30], foreL: [0, 0, 110],
        ikR: [-.12, .14, .12], footR: [0, -20, 30], ikL: [.2, .04, -.1], smear: [1] }, 'snap'),
      K(15, { root: [.08, .08, 0], armR: [-6, -30, 176], smear: [0] }),
      K(28, { root: [.04, -.12, 0], squash: [.97], chest: [0, 0, -6], armR: [-10, -24, 90], foreR: [0, 0, 100], ikR: [-.2, 0, .14], footR: [0, -42, 0] }, 'io'),
      K(40, {}, 'io'),
    ],
  },
  jL: {
    name: 'jL', len: 20, blend: 1, keys: [
      K(0, airLegs),
      K(5, { chest: [0, 8, -18], armL: [10, 4, 64], foreL: [0, 0, 4], handL: [0, -60, 0], clavL: [0, 0, -14], smear: [1] }, 'snap'),
      K(10, { smear: [0] }),
      K(20, { chest: [0, -12, -10], armL: [12, 18, 75], foreL: [0, 0, 100], clavL: [0, 0, 4] }, 'io'),
    ],
  },
  jM: { // coup de pied aérien en extension
    name: 'jM', len: 26, blend: 1, keys: [
      K(0, airLegs),
      K(4, { hips: [0, -40, 10], chest: [0, -16, 6], thighR: [0, 0, 90], shinR: [0, 0, -130] }, 'out'),
      K(7, { hips: [0, -10, 16], chest: [0, -6, 14], head: [0, 20, -6], thighR: [-6, 0, 60], shinR: [0, 0, -4], footR: [0, 0, -40],
        thighL: [0, 0, 40], shinL: [0, 0, -90], armR: [-40, -20, -10], armL: [30, 18, 100], smear: [1] }, 'snap'),
      K(11, { smear: [0] }),
      K(26, { ...airLegs, armR: [-8, -20, 48], armL: [12, 18, 70], footR: [0, 0, 0] }, 'io'),
    ],
  },
  jH: { // double marteau plongeant
    name: 'jH', len: 34, blend: 1, keys: [
      K(0, airLegs),
      K(6, { hips: [0, -20, 20], chest: [0, -4, 26], head: [0, 10, -12], armR: [-10, -10, 190], foreR: [0, 0, 50], armL: [10, 10, 195], foreL: [0, 0, 50], squash: [1.05] }, 'out'),
      K(9, { hips: [0, -14, -36], spine: [0, 0, -14], chest: [0, 0, -34], head: [0, 10, 24], armR: [-8, -10, 40], foreR: [0, 0, 6], armL: [8, 10, 44], foreL: [0, 0, 6],
        thighR: [0, 0, 20], shinR: [0, 0, -60], thighL: [0, 0, 30], shinL: [0, 0, -50], squash: [.96], smear: [1] }, 'snap'),
      K(13, { smear: [0] }),
      K(34, { hips: [0, -30, -10], chest: [0, -12, -10], spine: [0, -6, -5], armR: [-8, -20, 48], foreR: [0, 0, 132], armL: [12, 18, 70], foreL: [0, 0, 98], thighR: [0, 0, 40], shinR: [0, 0, -80], thighL: [0, 0, 60], shinL: [0, 0, -80], squash: [1] }, 'io'),
    ],
  },
  throw: { // saisie, genou, puis projection
    name: 'throw', len: 46, blend: 1, keys: [
      K(0, {}),
      K(4, { root: [.1, -.12, 0], chest: [0, 10, -16], armR: [-20, -20, 90], foreR: [0, 0, 30], armL: [20, 18, 92], foreL: [0, 0, 30], fist: [0, 0] }, 'snap'),
      K(12, { root: [.08, -.1, 0], ik: [0, 1], thighR: [0, 0, 100], shinR: [0, 0, -100], armR: [-20, -20, 70], foreR: [0, 0, 70], armL: [20, 18, 72], foreL: [0, 0, 70] }, 'out'),
      K(18, { ik: [1, 1], thighR: [0, 0, 0], shinR: [0, 0, 0] }, 'io'),
      K(24, { root: [.12, -.16, 0], hips: [0, 10, -10], chest: [0, 40, -20], armR: [-30, -40, 120], foreR: [0, 0, 20], armL: [30, 40, 110], foreL: [0, 0, 20], fist: [1, 1], smear: [1] }, 'snap'),
      K(30, { smear: [0] }),
      K(46, {}, 'io'),
    ],
  },
  parry: {
    name: 'parry', len: 30, blend: 1, keys: [
      K(0, {}),
      K(2, { root: [-.03, -.12, 0], chest: [0, -4, 4], armR: [-30, -40, 90], foreR: [0, 0, 70], armL: [30, 40, 95], foreL: [0, 0, 60], fist: [0, 0], head: [0, 20, 0] }, 'snap'),
      K(12, { root: [-.04, -.13, 0] }),
      K(30, { fist: [1, 1] }, 'io'),
    ],
  },
  // ------------------------------------------------------------ spéciaux
  rush: { // S1 « Décharge » : ruée au direct chargé
    name: 'rush', len: 48, blend: 1, keys: [
      K(0, {}),
      K(4, { root: [-.08, -.16, 0], hips: [0, -50, -4], chest: [0, -46, -8], head: [0, 40, 6], armR: [-30, -30, 20], foreR: [0, 0, 120], squash: [.92] }, 'out'),
      K(13, { root: [.18, -.2, 0], hips: [0, -4, -24], spine: [0, 10, -12], chest: [0, 30, -20], head: [0, -6, 22], clavR: [0, 0, -18],
        armR: [4, -6, 96], foreR: [0, 0, 2], handR: [0, 60, 0], armL: [30, 18, 20], foreL: [0, 0, 100],
        ikL: [.42, 0, -.1], ikR: [-.32, .1, .14], footR: [0, -10, 30], squash: [1.06], smear: [1] }, 'snap'),
      K(19, { armR: [4, -6, 94], smear: [0] }),
      K(34, { root: [.12, -.16, 0], chest: [0, 10, -12], armR: [-8, -20, 60], foreR: [0, 0, 90], ikL: [.3, 0, -.1], ikR: [-.21, 0, .14], footR: [0, -42, 0] }, 'io'),
      K(48, {}, 'io'),
    ],
  },
  rising: { // S2 « Arc » : uppercut ascendant invulnérable
    name: 'rising', len: 54, blend: 1, keys: [
      K(0, {}),
      K(3, { root: [.02, -.3, 0], squash: [.86], hips: [0, -44, -24], chest: [0, -34, -24], head: [0, 30, 26], armR: [-16, -30, 0], foreR: [0, 0, 110] }, 'snap'),
      K(6, { ik: [.3, .3], root: [.1, .3, 0], squash: [1.14], hips: [0, -10, 16], spine: [0, 8, 10], chest: [0, 30, 20], head: [0, 0, -24], clavR: [0, 0, -14],
        armR: [-10, -30, 178], foreR: [0, 0, 8], armL: [30, 18, 20], foreL: [0, 0, 100],
        thighR: [0, 0, -10], shinR: [0, 0, -40], thighL: [0, 0, 80], shinL: [0, 0, -110], smear: [1] }, 'snap'),
      K(14, { root: [.12, .5, 0], squash: [1.05], smear: [0] }),
      K(24, { root: [.1, .42, 0], squash: [1] }),
      K(36, { ik: [1, 1], root: [.06, -.2, 0], squash: [.9], hips: [0, -30, -16], chest: [0, -6, -18], armR: [-10, -24, 60], foreR: [0, 0, 110], thighR: [0, 0, 0], shinR: [0, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0] }, 'in'),
      K(54, {}, 'io'),
    ],
  },
  spark: { // 2S1 « Étincelle » : frappe au sol, onde rampante
    name: 'spark', len: 46, blend: 1, keys: [
      K(0, {}),
      K(10, { root: [-.04, -.1, 0], squash: [1.04], hips: [0, -40, 10], chest: [0, -30, 18], head: [0, 26, -6], armR: [-20, -20, 175], foreR: [0, 0, 30] }, 'io'),
      K(15, { root: [.08, -.42, 0], squash: [.9], hips: [0, -20, -30], spine: [0, 0, -14], chest: [0, 10, -36], head: [0, 14, 30],
        armR: [-10, -20, 20], foreR: [0, 0, 10], ikL: [.3, 0, -.12], ikR: [-.28, 0, .17], smear: [1] }, 'snap'),
      K(22, { smear: [0] }),
      K(34, { root: [.04, -.3, 0], squash: [1], chest: [0, -6, -18] }, 'io'),
      K(46, {}, 'io'),
    ],
  },
  dive: { // j.S1 « Foudre plongeante »
    name: 'dive', len: 44, blend: 1, keys: [
      K(0, airLegs),
      K(5, { hips: [0, -40, 20], chest: [0, -30, 20], armR: [-30, -30, 140], foreR: [0, 0, 90], thighR: [0, 0, 100], shinR: [0, 0, -140], thighL: [0, 0, 110], shinL: [0, 0, -140] }, 'out'),
      K(8, { hips: [0, -10, -50], spine: [0, 0, -10], chest: [0, 10, -20], head: [0, 10, 40], armR: [0, -10, 50], foreR: [0, 0, 0], handR: [0, 60, 0],
        armL: [30, 18, -20], foreL: [0, 0, 90], thighR: [0, 0, -10], shinR: [0, 0, -30], thighL: [0, 0, 10], shinL: [0, 0, -50], smear: [1] }, 'snap'),
      K(27, { smear: [1] }),
      K(44, { hips: [0, -30, -10], chest: [0, -12, -10], armR: [-8, -20, 48], foreR: [0, 0, 132], smear: [0] }, 'io'),
    ],
  },
  super: { // « Survolteur » : rafale de directs puis uppercut
    name: 'super', len: 96, blend: 1, keys: [
      K(0, {}),
      K(8, { root: [-.04, -.08, 0], squash: [1.05], hips: [0, -30, 6], chest: [0, -20, 14], head: [0, 20, -14], armR: [-50, -20, 140], foreR: [0, 0, 80], armL: [50, 18, 150], foreL: [0, 0, 80] }, 'out'),
      K(13, { root: [-.06, -.2, 0], squash: [.92], hips: [0, -40, -10], chest: [0, -30, -14], armR: [-10, -20, 30], foreR: [0, 0, 130], armL: [12, 18, 50], foreL: [0, 0, 120] }, 'snap'),
      ...[16, 22, 28, 34, 40].flatMap((at, i) => {
        const right = i % 2 === 0
        return [
          K(at, right
            ? { root: [.1, -.15, 0], squash: [1], chest: [0, 24, -14], armR: [4, -6, 94], foreR: [0, 0, 4], armL: [16, 18, 56], foreL: [0, 0, 120], smear: [1] }
            : { root: [.1, -.15, 0], squash: [1], chest: [0, -6, -14], armL: [8, 4, 94], foreL: [0, 0, 4], armR: [-8, -20, 50], foreR: [0, 0, 128], smear: [1] }, 'snap'),
          K(at + 3, { smear: [0], chest: [0, right ? 10 : -14, -12] }, 'io'),
        ]
      }),
      K(46, { root: [0, -.36, 0], squash: [.86], hips: [0, -40, -20], chest: [0, -30, -20], armR: [-20, -30, 10], foreR: [0, 0, 100], armL: [20, 18, 60], foreL: [0, 0, 100] }, 'out'),
      K(50, { ik: [.4, .4], root: [.1, .22, 0], squash: [1.14], hips: [0, -10, 14], chest: [0, 30, 18], head: [0, 0, -22], armR: [-6, -30, 178], foreR: [0, 0, 10], smear: [1] }, 'snap'),
      K(58, { root: [.1, .28, 0], smear: [0] }),
      K(76, { ik: [1, 1], root: [.04, -.16, 0], squash: [.94], chest: [0, 0, -10], armR: [-10, -24, 80], foreR: [0, 0, 100] }, 'io'),
      K(96, {}, 'io'),
    ],
  },
  ultimate: { // « Black-out »
    name: 'ultimate', len: 150, blend: 1, keys: [
      K(0, {}),
      K(10, { root: [-.08, -.2, 0], squash: [.9], hips: [0, -50, -10], chest: [0, -46, -12], armR: [-30, -30, 20], foreR: [0, 0, 120] }, 'out'),
      K(18, { root: [.12, .1, 0], squash: [1.12], hips: [0, -10, 12], chest: [0, 30, 18], head: [0, 0, -20], armR: [-6, -30, 178], foreR: [0, 0, 10], smear: [1] }, 'snap'),
      K(30, { ik: [0, 0], root: [.1, 1.4, 0], squash: [1.05], thighR: [0, 0, 70], shinR: [0, 0, -120], thighL: [0, 0, 90], shinL: [0, 0, -110], smear: [0] }, 'in'),
      K(44, { root: [.2, 2.6, 0], hips: [0, -20, 10], chest: [0, 0, 10], armR: [-20, -20, 120], foreR: [0, 0, 80] }, 'out'),
      K(46, { chest: [0, 30, -14], armR: [4, -6, 96], foreR: [0, 0, 4], smear: [1] }, 'snap'),
      K(56, { chest: [0, -6, -14], armL: [8, 4, 96], foreL: [0, 0, 4], armR: [-8, -20, 50], foreR: [0, 0, 128] }, 'snap'),
      K(66, { chest: [0, 30, -14], armR: [4, -6, 96], foreR: [0, 0, 4], armL: [12, 18, 70], foreL: [0, 0, 98] }, 'snap'),
      K(80, { root: [.1, 3.0, 0], hips: [0, -20, 20], chest: [0, -4, 26], head: [0, 10, -12], armR: [-10, -10, 195], foreR: [0, 0, 40], armL: [10, 10, 195], foreL: [0, 0, 40], squash: [1.08], smear: [0] }, 'out'),
      K(96, { root: [.2, .2, 0], hips: [0, -14, -40], spine: [0, 0, -14], chest: [0, 0, -36], head: [0, 10, 26], armR: [-8, -10, 40], foreR: [0, 0, 6], armL: [8, 10, 44], foreL: [0, 0, 6], squash: [.9], smear: [1] }, 'in'),
      K(104, { ik: [1, 1], root: [.2, -.34, 0], squash: [.86], smear: [0], thighR: [0, 0, 0], shinR: [0, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0] }),
      K(130, { root: [.12, -.2, 0], squash: [1] }, 'io'),
      K(150, {}, 'io'),
    ],
  },
  win: {
    name: 'win', len: 90, blend: 10, keys: [
      K(0, {}),
      K(20, { root: [0, -.02, 0], hips: [0, -40, 0], chest: [0, -30, 4], head: [0, 30, -10], armR: [-30, -20, 175], foreR: [0, 0, 20], armL: [20, 18, 40], foreL: [0, 0, 110] }, 'back'),
      K(60, { armR: [-28, -10, 172] }),
      K(90, { armR: [-30, -20, 175] }),
    ],
  },
  intro: {
    name: 'intro', len: 90, blend: 1, keys: [
      K(0, { root: [0, -.02, 0], hips: [0, -60, 0], chest: [0, -40, 0], head: [0, 30, 10], armR: [-10, -20, 10], foreR: [0, 0, 20], armL: [10, 18, 10], foreL: [0, 0, 20], ikR: [-.12, 0, .12], ikL: [.1, 0, -.12], footR: [0, -30, 0] }),
      K(30, { armR: [-30, -20, 90], foreR: [0, 0, 120], armL: [30, 18, 90], foreL: [0, 0, 120], chest: [0, -30, 0] }, 'io'),
      K(42, { armR: [-20, -40, 80], foreR: [0, 0, 110], armL: [20, 40, 84], foreL: [0, 0, 110], squash: [.97], root: [0, -.06, 0] }, 'snap'),
      K(48, { squash: [1] }),
      K(75, {}, 'io'),
      K(90, {}),
    ],
  },
}

export const voltaMoves: MoveSet = { base: guard, clips: { ...shared(guard), ...clips } }
