import type { MoveSet } from './library'
import type { Clip, Desc, Key } from './clip'
import { shared } from './shared'

// BASALTE — animation d'un colosse. Tout part du sol : chaque coup commence
// par un transfert d'appui, l'anticipation est longue et lisible (on doit
// voir la montagne se charger), le contact écrase le corps (squash), puis la
// masse continue sa course avant de revenir lentement. Pas de sautillement :
// la garde respire par le dos, les pieds restent plantés.
//
// Repère (degrés) : hanches/buste y = rotation vers la caméra (négatif),
// z = inclinaison (négatif = vers l'avant) ; bras z = balancier avant,
// x = écart ; avant-bras z = flexion du coude.

export const basalteGuard: Desc = {
  ik: [1, 1],
  root: [0, -.15, 0],
  hips: [0, -22, -12],
  spine: [0, -4, -10],
  chest: [0, -8, -14],
  neck: [0, 6, 8],
  head: [0, 12, 18],
  clavR: [0, 0, 6], clavL: [0, 0, 6],
  armR: [-10, -18, 52], foreR: [0, 0, 74], handR: [0, 0, -10],
  armL: [10, 16, 66], foreL: [0, 0, 70], handL: [0, 0, -10],
  ikR: [-.27, 0, .21], footR: [0, -30, 0],
  ikL: [.25, 0, -.17], footL: [0, -6, 0],
  fist: [1, 1], squash: [1], smear: [0],
}
const g = basalteGuard
const K = (f: number, p: Desc, e?: Key['e']): Key => ({ f, p, e })

// Marche lourde : pas larges, le bassin roule d'un appui à l'autre et le
// buste compense. Chaque pose de pied tasse légèrement tout le corps.
function walk(dir: 1 | -1, len: number, speed: number): Clip {
  const keys: Key[] = []
  const travel = speed * len, steps = 10
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, f = t * len
    const foot = (home: number, start: number) => {
      const ph = (t - start + 1) % 1, swing = .45
      if (ph < swing) {
        const k = ph / swing, s = k * k * (3 - 2 * k)
        return [home - dir * travel * .3 + dir * travel * .6 * s, .07 * Math.sin(Math.PI * k)]
      }
      const k = (ph - swing) / (1 - swing)
      return [home + dir * travel * .3 - dir * travel * .6 * k, 0]
    }
    const [lx, ly] = foot(.25, dir > 0 ? 0 : .5), [rx, ry] = foot(-.27, dir > 0 ? .5 : 0)
    const roll = Math.sin(t * Math.PI * 2)
    const sink = Math.abs(Math.cos(t * Math.PI * 2)) * .025
    keys.push(K(f, {
      ikL: [lx, ly, -.17], ikR: [rx, ry, .21],
      root: [dir * .02, -.15 - sink, roll * .012],
      hips: [roll * 5, -22 + roll * 7, -12 - dir * 3],
      chest: [-roll * 3, -8 - roll * 6, -14 - dir * 3],
      head: [0, 12 + roll * 3, 18],
      armR: [-10, -18, 52 - roll * 6], armL: [10, 16, 66 + roll * 6],
    }, 'lin'))
  }
  return { name: dir > 0 ? 'walkF' : 'walkB', len, loop: true, keys, blend: 8 }
}

const airLegs: Desc = { ik: [0, 0], thighR: [0, 0, 50], shinR: [0, 0, -90], thighL: [0, 0, 70], shinL: [0, 0, -95], hips: [0, -24, -14], chest: [0, -10, -14] }
const crouchD: Desc = {
  root: [-.02, -.42, 0], hips: [0, -20, -24], spine: [0, -2, -12], chest: [0, -6, -16], neck: [0, 6, 12], head: [0, 12, 26],
  ikR: [-.3, 0, .23], ikL: [.27, 0, -.19], footR: [0, -36, 0], armR: [-24, -24, 30], foreR: [0, 0, 100], armL: [22, 20, 46], foreL: [0, 0, 92],
}
const restArms: Desc = { armR: g.armR, foreR: g.foreR, armL: g.armL, foreL: g.foreL, clavR: g.clavR, clavL: g.clavL, handR: g.handR, handL: g.handL }

const clips: Record<string, Clip> = {
  stance: {
    // respiration profonde : le dos se gonfle, les épaules montent
    name: 'stance', len: 96, loop: true, blend: 10, keys: [
      K(0, {}),
      K(36, { root: [-.006, -.14, 0], spine: [0, -4, -8], chest: [0, -9, -11], clavR: [0, 0, 2], clavL: [0, 0, 2], head: [0, 12, 15], armR: [-10, -18, 50], armL: [10, 16, 63], squash: [1.012] }, 'io'),
      K(60, { root: [0, -.15, 0], chest: [0, -8, -13], squash: [1] }, 'io'),
      K(96, {}, 'io'),
    ],
  },
  walkF: walk(1, 34, .02),
  walkB: walk(-1, 38, .017),
  crouch: {
    name: 'crouch', len: 80, blend: 4, keys: [
      K(0, {}),
      K(6, { ...crouchD, squash: [.97] }, 'out'),
      K(9, { squash: [1] }),
      K(50, { root: [-.02, -.43, 0], chest: [0, -7, -17] }),
      K(80, { root: [-.02, -.42, 0], chest: [0, -6, -16] }),
    ],
  },
  squat: {
    name: 'squat', len: 5, blend: 2, keys: [
      K(0, {}),
      K(5, { root: [0, -.28, 0], hips: [0, -22, -18], chest: [0, -8, -22], squash: [.86], armR: [-40, -26, 10], armL: [36, 22, 20] }, 'out'),
    ],
  },
  jump: {
    name: 'jump', len: 40, blend: 3, keys: [
      K(0, { ik: [0, 0], root: [0, .02, 0], squash: [1.12], hips: [0, -22, 2], chest: [0, -8, 4], head: [0, 12, 6],
        thighR: [0, 0, -10], shinR: [0, 0, -16], thighL: [0, 0, 10], shinL: [0, 0, -12], footR: [0, 0, -30], footL: [0, 0, -24],
        armR: [-40, -20, 110], foreR: [0, 0, 70], armL: [40, 20, 120], foreL: [0, 0, 60] }),
      K(16, { squash: [1], thighR: [0, 0, 60], shinR: [0, 0, -100], thighL: [0, 0, 80], shinL: [0, 0, -100],
        hips: [0, -24, -14], chest: [0, -10, -14], armR: [-30, -26, 50], foreR: [0, 0, 90], armL: [26, 22, 64], foreL: [0, 0, 84] }, 'out'),
      K(28, { thighR: [0, 0, 50], shinR: [0, 0, -80], thighL: [0, 0, 64], shinL: [0, 0, -80] }),
      K(40, { thighR: [0, 0, 26], shinR: [0, 0, -40], thighL: [0, 0, 40], shinL: [0, 0, -34], footR: [0, 0, -12], footL: [0, 0, -12],
        hips: [0, -24, -6], chest: [0, -8, -6], armR: [-44, -26, 70], armL: [40, 22, 84] }),
    ],
  },
  land: {
    // la réception écrase tout le corps : le sol tremble
    name: 'land', len: 14, blend: 0, keys: [
      K(0, { root: [0, -.34, 0], squash: [.8], hips: [0, -22, -20], chest: [0, -8, -26], head: [0, 12, 30], armR: [-40, -26, 20], armL: [36, 22, 30] }),
      K(4, { root: [0, -.3, 0], squash: [.9] }, 'out'),
      K(14, {}, 'io'),
    ],
  },
  dash: {
    // charge d'épaule : le colosse ne court pas, il fonce
    name: 'dash', len: 20, blend: 2, keys: [
      K(0, {}),
      K(4, { root: [.06, -.2, 0], hips: [0, -40, -22], spine: [0, -6, -8], chest: [0, -24, -18], head: [0, 26, 24], ik: [.3, .3],
        thighL: [0, 0, 50], shinL: [0, 0, -70], thighR: [0, 0, -30], shinR: [0, 0, -40],
        armR: [-20, -26, 10], foreR: [0, 0, 100], armL: [40, 30, 50], foreL: [0, 0, 110], squash: [.94] }, 'snap'),
      K(13, { root: [.05, -.18, 0], thighL: [0, 0, 20], shinL: [0, 0, -30], thighR: [0, 0, -10], shinR: [0, 0, -60] }),
      K(20, {}, 'io'),
    ],
  },
  backdash: {
    name: 'backdash', len: 22, blend: 2, keys: [
      K(0, {}),
      K(4, { ik: [0, 0], root: [-.04, .02, 0], hips: [0, -26, 8], chest: [0, -10, 10], head: [0, 12, 4],
        thighR: [0, 0, 26], shinR: [0, 0, -60], thighL: [0, 0, 40], shinL: [0, 0, -60], armR: [-40, -26, 60], armL: [36, 22, 76] }, 'snap'),
      K(16, { ik: [.5, .5], root: [-.02, -.12, 0] }),
      K(22, {}, 'io'),
    ],
  },

  // ------------------------------------------------------------ normaux
  jab: {
    // 5L : coup de paume court, l'épaule pousse
    name: 'jab', len: 20, blend: 1, hit: 6, keys: [
      K(0, {}),
      K(4, { chest: [0, -18, -12], armL: [30, 30, 40], foreL: [0, 0, 120], root: [-.02, -.16, 0] }, 'out'),
      K(6, { root: [.06, -.17, 0], hips: [0, -14, -14], chest: [0, 8, -16], head: [0, 4, 18], clavL: [0, 0, -16],
        armL: [16, 8, 86], foreL: [0, 0, 8], handL: [0, -50, 0], armR: [-30, -26, 34], squash: [.98], smear: [1] }, 'snap'),
      K(10, { armL: [16, 8, 84], foreL: [0, 0, 14], squash: [1], smear: [0] }),
      K(20, {}, 'io'),
    ],
  },
  cross: {
    // L2 : marteau du bras arrière qui tombe en diagonale
    name: 'cross', len: 26, blend: 1, hit: 8, keys: [
      K(0, {}),
      K(5, { root: [-.03, -.13, 0], hips: [0, -34, -8], chest: [0, -30, -6], armR: [-30, -30, 130], foreR: [0, 0, 90], squash: [1.02] }, 'out'),
      K(8, { root: [.1, -.2, 0], hips: [0, -6, -18], spine: [0, 8, -10], chest: [0, 20, -20], head: [0, -4, 20], clavR: [0, 0, -14],
        armR: [-6, -10, 70], foreR: [0, 0, 6], handR: [0, 50, -20], armL: [30, 22, 44], foreL: [0, 0, 100],
        ikR: [-.2, .04, .19], footR: [0, -16, 6], squash: [.94], smear: [1] }, 'snap'),
      K(12, { squash: [1], smear: [0] }),
      K(26, {}, 'io'),
    ],
  },
  lowJab: {
    name: 'lowJab', len: 22, blend: 1, hit: 6, keys: [
      K(0, crouchD),
      K(6, { root: [.04, -.44, 0], chest: [0, 6, -26], armL: [16, 8, 64], foreL: [0, 0, 8], handL: [0, -50, 0], clavL: [0, 0, -16], smear: [1] }, 'snap'),
      K(10, { smear: [0] }),
      K(22, { ...crouchD }, 'io'),
    ],
  },
  body: {
    // 5M : uppercut au ventre, tout le corps se déplie
    name: 'body', len: 32, blend: 1, hit: 10, keys: [
      K(0, {}),
      K(6, { root: [-.04, -.24, 0], hips: [0, -40, -18], chest: [0, -34, -22], armR: [-30, -30, 0], foreR: [0, 0, 110], squash: [.93] }, 'out'),
      K(10, { root: [.12, -.16, 0], hips: [0, -8, -8], spine: [0, 10, -2], chest: [0, 26, -4], head: [0, 0, 10], clavR: [0, 0, -10],
        armR: [-10, -30, 96], foreR: [0, 0, 60], handR: [0, 30, 0], armL: [26, 22, 44], foreL: [0, 0, 100],
        ikL: [.32, 0, -.17], ikR: [-.2, .04, .2], footR: [0, -16, 10], squash: [1.04], smear: [1] }, 'snap'),
      K(14, { chest: [0, 28, -4], squash: [1], smear: [0] }),
      K(32, {}, 'io'),
    ],
  },
  lowKick: {
    // 2M : écrasement du pied avant au ras du sol
    name: 'lowKick', len: 32, blend: 1, hit: 10, keys: [
      K(0, crouchD),
      K(6, { root: [-.04, -.38, 0], ik: [1, 0], hips: [0, -30, -10], thighL: [0, 0, 90], shinL: [0, 0, -120], footL: [0, 0, 20] }, 'out'),
      K(10, { root: [.06, -.48, 0], ik: [1, 0], hips: [0, -14, -26], chest: [0, -4, -24], thighL: [0, 0, 64], shinL: [0, 0, -40], footL: [0, 0, -30],
        armR: [-40, -26, 0], armL: [30, 22, 20], squash: [.9], smear: [1] }, 'snap'),
      K(14, { squash: [1], smear: [0] }),
      K(24, { ik: [1, 1], root: [.02, -.42, 0] }, 'io'),
      K(32, { ...crouchD }, 'io'),
    ],
  },
  overhead: {
    name: 'overhead', len: 44, blend: 2, hit: 22, keys: [
      K(0, {}),
      K(12, { root: [-.04, -.1, 0], squash: [1.06], hips: [0, -20, 10], chest: [0, -10, 20], head: [0, 10, -6], armR: [-14, -10, 190], foreR: [0, 0, 30], armL: [14, 10, 192], foreL: [0, 0, 30] }, 'io'),
      K(22, { root: [.12, -.34, 0], squash: [.86], hips: [0, -10, -30], spine: [0, 0, -16], chest: [0, 0, -34], head: [0, 10, 30],
        armR: [-10, -10, 54], foreR: [0, 0, 6], armL: [10, 10, 58], foreL: [0, 0, 6], smear: [1] }, 'snap'),
      K(27, { squash: [.92], smear: [0] }),
      K(44, {}, 'io'),
    ],
  },
  hook: {
    // 5H : crochet circulaire immense, la hanche dévisse
    name: 'hook', len: 42, blend: 1, hit: 14, keys: [
      K(0, {}),
      K(10, { root: [-.08, -.17, 0], hips: [0, -56, -6], spine: [0, -14, -4], chest: [0, -48, -8], head: [0, 36, 16],
        armL: [70, 70, 60], foreL: [0, 0, 70], armR: [-30, -26, 40], squash: [.96] }, 'io'),
      K(14, { root: [.16, -.2, 0], hips: [0, 2, -16], spine: [0, 16, -10], chest: [0, 40, -14], head: [0, -10, 18], clavL: [0, 0, -18],
        armL: [80, -30, 84], foreL: [0, 0, 40], handL: [0, -30, 0], armR: [-40, -26, 30], foreR: [0, 0, 110],
        ikL: [.36, 0, -.17], ikR: [-.18, .06, .18], footR: [0, -6, 14], squash: [1.04], smear: [1] }, 'snap'),
      K(19, { chest: [0, 48, -14], armL: [82, -46, 84], squash: [1], smear: [0] }),
      K(30, { root: [.1, -.17, 0], hips: [0, -10, -12], chest: [0, 16, -12], armL: [50, 0, 70], foreL: [0, 0, 80] }, 'io'),
      K(42, {}, 'io'),
    ],
  },
  launcher: {
    // 2H : les deux poings remontent ensemble comme un soc de charrue
    name: 'launcher', len: 44, blend: 1, hit: 12, keys: [
      K(0, {}),
      K(8, { root: [0, -.42, 0], squash: [.86], hips: [0, -30, -26], spine: [0, -4, -12], chest: [0, -14, -28], head: [0, 14, 30],
        armR: [-20, -20, -10], foreR: [0, 0, 90], armL: [20, 20, -10], foreL: [0, 0, 90], ikR: [-.3, 0, .23], ikL: [.27, 0, -.19] }, 'out'),
      K(12, { root: [.08, -.02, 0], squash: [1.1], hips: [0, -14, 8], spine: [0, 4, 8], chest: [0, 6, 16], head: [0, 0, -14],
        armR: [-14, -16, 160], foreR: [0, 0, 30], armL: [14, 16, 164], foreL: [0, 0, 30],
        ikR: [-.16, .06, .2], footR: [0, -20, 20], ikL: [.24, .02, -.17], smear: [1] }, 'snap'),
      K(18, { root: [.08, 0, 0], squash: [1.04], smear: [0] }),
      K(32, { root: [.04, -.16, 0], squash: [.98], armR: [-24, -26, 80], foreR: [0, 0, 90], armL: [24, 22, 90], foreL: [0, 0, 80], ikR: [-.27, 0, .21], footR: [0, -30, 0] }, 'io'),
      K(44, {}, 'io'),
    ],
  },
  jL: {
    name: 'jL', len: 22, blend: 1, hit: 6, keys: [
      K(0, airLegs),
      K(6, { chest: [0, 8, -20], armL: [16, 8, 70], foreL: [0, 0, 8], handL: [0, -50, 0], clavL: [0, 0, -14], smear: [1] }, 'snap'),
      K(11, { smear: [0] }),
      K(22, { ...restArms }, 'io'),
    ],
  },
  jM: {
    // genou volant écrasant
    name: 'jM', len: 28, blend: 1, hit: 8, keys: [
      K(0, airLegs),
      K(5, { hips: [0, -30, 14], chest: [0, -12, 10], thighL: [0, 0, 40], shinL: [0, 0, -60] }, 'out'),
      K(8, { hips: [0, -10, -10], chest: [0, 0, -16], head: [0, 10, 18], thighL: [0, 0, 110], shinL: [0, 0, -140], thighR: [0, 0, 10], shinR: [0, 0, -60],
        armR: [-40, -26, 70], foreR: [0, 0, 80], armL: [30, 22, 10], foreL: [0, 0, 90], smear: [1] }, 'snap'),
      K(13, { smear: [0] }),
      K(28, { ...airLegs, ...restArms }, 'io'),
    ],
  },
  jH: {
    // chute du marteau : les deux poings joints derrière la tête
    name: 'jH', len: 36, blend: 1, hit: 10, keys: [
      K(0, airLegs),
      K(7, { hips: [0, -14, 20], chest: [0, 0, 28], head: [0, 6, -10], armR: [-6, -6, 196], foreR: [0, 0, 70], armL: [6, 6, 198], foreL: [0, 0, 70], squash: [1.06] }, 'out'),
      K(10, { hips: [0, -10, -40], spine: [0, 0, -16], chest: [0, 0, -36], head: [0, 8, 28], armR: [-6, -6, 46], foreR: [0, 0, 10], armL: [6, 6, 48], foreL: [0, 0, 10],
        thighR: [0, 0, 16], shinR: [0, 0, -50], thighL: [0, 0, 24], shinL: [0, 0, -40], squash: [.92], smear: [1] }, 'snap'),
      K(15, { squash: [1], smear: [0] }),
      K(36, { ...airLegs, ...restArms, spine: g.spine }, 'io'),
    ],
  },
  throw: {
    // saisie à la gorge, soulevé, puis écrasé au sol
    name: 'throw', len: 50, blend: 1, hit: 5, keys: [
      K(0, {}),
      K(5, { root: [.08, -.16, 0], chest: [0, 10, -20], armL: [20, 10, 96], foreL: [0, 0, 20], fist: [1, 0] }, 'snap'),
      K(16, { root: [.02, -.08, 0], hips: [0, -20, 6], chest: [0, 0, 14], head: [0, 8, -4], armL: [20, 10, 170], foreL: [0, 0, 20], squash: [1.04] }, 'io'),
      K(26, { root: [.12, -.36, 0], squash: [.86], hips: [0, -10, -28], chest: [0, 10, -36], head: [0, 8, 30], armL: [20, 10, 40], foreL: [0, 0, 10], smear: [1] }, 'snap'),
      K(32, { fist: [1, 1], smear: [0], squash: [.94] }),
      K(50, {}, 'io'),
    ],
  },
  parry: {
    // il ne pare pas, il encaisse et repousse : avant-bras croisés
    name: 'parry', len: 30, blend: 1, keys: [
      K(0, {}),
      K(2, { root: [-.02, -.2, 0], squash: [.94], chest: [0, -4, -6], armR: [-40, -50, 84], foreR: [0, 0, 100], armL: [40, 50, 90], foreL: [0, 0, 96], head: [0, 12, 26] }, 'snap'),
      K(12, { root: [.02, -.18, 0], squash: [1] }),
      K(30, {}, 'io'),
    ],
  },
  // ------------------------------------------------------------ spéciaux
  rush: {
    // « Éboulement » : charge d'épaule qui laboure le sol
    name: 'rush', len: 50, blend: 1, hit: 14, keys: [
      K(0, {}),
      K(6, { root: [-.08, -.22, 0], hips: [0, -50, -10], chest: [0, -44, -16], head: [0, 34, 20], armR: [-20, -30, 20], foreR: [0, 0, 110], armL: [30, 30, 60], foreL: [0, 0, 120], squash: [.92] }, 'out'),
      K(14, { root: [.2, -.28, 0], hips: [0, -40, -30], spine: [0, -6, -12], chest: [0, -30, -26], head: [0, 26, 34], clavL: [0, 0, -14],
        armL: [50, 50, 50], foreL: [0, 0, 120], armR: [-30, -30, 0], foreR: [0, 0, 100],
        ikL: [.44, 0, -.17], ikR: [-.36, .08, .21], footR: [0, -10, 30], squash: [.96], smear: [1] }, 'snap'),
      K(22, { smear: [0] }),
      K(36, { root: [.14, -.2, 0], hips: [0, -26, -16], chest: [0, -10, -16], ikL: [.32, 0, -.17], ikR: [-.27, 0, .21], footR: [0, -30, 0] }, 'io'),
      K(50, {}, 'io'),
    ],
  },
  rising: {
    // « Geyser » : coup de tête ascendant, le magma jaillit
    name: 'rising', len: 54, blend: 1, hit: 6, keys: [
      K(0, {}),
      K(3, { root: [.02, -.36, 0], squash: [.84], hips: [0, -30, -30], chest: [0, -20, -30], head: [0, 10, 30], armR: [-30, -30, -10], armL: [30, 30, -10] }, 'snap'),
      K(6, { ik: [.4, .4], root: [.08, .16, 0], squash: [1.14], hips: [0, -10, 12], spine: [0, 6, 10], chest: [0, 10, 22], head: [0, 0, -30],
        armR: [-40, -30, 150], foreR: [0, 0, 40], armL: [40, 30, 156], foreL: [0, 0, 40],
        thighR: [0, 0, -8], shinR: [0, 0, -30], thighL: [0, 0, 60], shinL: [0, 0, -90], smear: [1] }, 'snap'),
      K(14, { root: [.1, .3, 0], squash: [1.04], smear: [0] }),
      K(24, { root: [.08, .24, 0], squash: [1] }),
      K(34, { ik: [1, 1], root: [.04, -.3, 0], squash: [.84], hips: [0, -22, -22], chest: [0, -6, -24], ...restArms, thighR: [0, 0, 0], shinR: [0, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0] }, 'in'),
      K(54, {}, 'io'),
    ],
  },
  spark: {
    // « Faille » : poing planté dans le sol, une fissure court vers l'adversaire
    name: 'spark', len: 48, blend: 1, hit: 16, keys: [
      K(0, {}),
      K(11, { root: [-.04, -.08, 0], squash: [1.06], hips: [0, -30, 12], chest: [0, -24, 20], head: [0, 20, -4], armR: [-24, -20, 186], foreR: [0, 0, 30] }, 'io'),
      K(16, { root: [.08, -.5, 0], squash: [.84], hips: [0, -20, -34], spine: [0, 0, -16], chest: [0, 4, -40], head: [0, 12, 36],
        armR: [-10, -20, 16], foreR: [0, 0, 4], ikL: [.34, 0, -.19], ikR: [-.32, 0, .23], smear: [1] }, 'snap'),
      K(24, { squash: [.9], smear: [0] }),
      K(36, { root: [.04, -.34, 0], squash: [1], chest: [0, -6, -22] }, 'io'),
      K(48, {}, 'io'),
    ],
  },
  dive: {
    // « Météore » : il se roule en boule et tombe en diagonale
    name: 'dive', len: 44, blend: 1, hit: 8, keys: [
      K(0, airLegs),
      K(5, { hips: [0, -30, 20], chest: [0, -20, 20], armR: [-30, -30, 150], foreR: [0, 0, 70], armL: [30, 30, 150], foreL: [0, 0, 70] }, 'out'),
      K(8, { hips: [0, -10, -50], spine: [0, 0, -20], chest: [0, 0, -30], head: [0, 10, 40],
        armR: [-20, -20, 40], foreR: [0, 0, 20], armL: [20, 20, 44], foreL: [0, 0, 20],
        thighR: [0, 0, 100], shinR: [0, 0, -140], thighL: [0, 0, 110], shinL: [0, 0, -140], squash: [.92], smear: [1] }, 'snap'),
      K(27, { smear: [1] }),
      K(44, { ...airLegs, ...restArms, smear: [0], squash: [1] }, 'io'),
    ],
  },
  super: {
    // « Éruption » : trois écrasements alternés puis double marteau
    name: 'super', len: 96, blend: 1, hit: 50, keys: [
      K(0, {}),
      K(10, { root: [-.04, -.06, 0], squash: [1.08], hips: [0, -26, 10], chest: [0, -16, 18], head: [0, 10, -10], armR: [-50, -24, 170], foreR: [0, 0, 60], armL: [50, 22, 176], foreL: [0, 0, 60] }, 'out'),
      ...[18, 26, 34].flatMap((at, i) => {
        const right = i % 2 === 0
        return [
          K(at, right
            ? { root: [.1, -.26, 0], squash: [.9], chest: [0, 20, -24], armR: [-6, -10, 66], foreR: [0, 0, 6], armL: [40, 22, 120], foreL: [0, 0, 70], smear: [1] }
            : { root: [.1, -.26, 0], squash: [.9], chest: [0, -16, -24], armL: [6, 10, 70], foreL: [0, 0, 6], armR: [-40, -26, 120], foreR: [0, 0, 70], smear: [1] }, 'snap'),
          K(at + 4, { smear: [0], squash: [1.02], chest: [0, right ? -4 : 8, -10] }, 'io'),
        ]
      }),
      K(44, { root: [-.02, 0, 0], squash: [1.1], hips: [0, -16, 14], chest: [0, -4, 24], head: [0, 6, -14], armR: [-8, -6, 198], foreR: [0, 0, 60], armL: [8, 6, 198], foreL: [0, 0, 60] }, 'out'),
      K(50, { root: [.14, -.44, 0], squash: [.8], hips: [0, -8, -34], spine: [0, 0, -18], chest: [0, 0, -40], head: [0, 8, 34],
        armR: [-8, -8, 44], foreR: [0, 0, 6], armL: [8, 8, 46], foreL: [0, 0, 6], smear: [1] }, 'snap'),
      K(58, { squash: [.88], smear: [0] }),
      K(80, { root: [.06, -.24, 0], squash: [1], chest: [0, -6, -20] }, 'io'),
      K(96, {}, 'io'),
    ],
  },
  ultimate: {
    name: 'ultimate', len: 150, blend: 1, hit: 18, keys: [
      K(0, {}),
      K(12, { root: [-.06, -.26, 0], squash: [.88], hips: [0, -40, -14], chest: [0, -36, -18], armR: [-40, -30, 10], foreR: [0, 0, 110] }, 'out'),
      K(18, { root: [.14, -.16, 0], squash: [1.08], hips: [0, -8, -8], chest: [0, 26, -6], armR: [-10, -30, 120], foreR: [0, 0, 30], smear: [1] }, 'snap'),
      K(40, { root: [.12, -.1, 0], squash: [1], hips: [0, -20, 10], chest: [0, -6, 20], head: [0, 6, -20], armR: [-20, -20, 192], foreR: [0, 0, 40], armL: [20, 20, 192], foreL: [0, 0, 40], smear: [0] }, 'io'),
      K(60, { root: [.12, -.02, 0], squash: [1.08] }, 'io'),
      K(66, { root: [.16, -.5, 0], squash: [.78], hips: [0, -8, -36], spine: [0, 0, -18], chest: [0, 0, -42], head: [0, 8, 36], armR: [-8, -8, 40], foreR: [0, 0, 4], armL: [8, 8, 42], foreL: [0, 0, 4], smear: [1] }, 'snap'),
      K(76, { squash: [.86], smear: [0] }),
      K(110, { root: [.1, -.3, 0], squash: [.96] }, 'io'),
      K(150, {}, 'io'),
    ],
  },
  win: {
    // se frappe la poitrine deux fois, puis bras croisés
    name: 'win', len: 100, blend: 10, keys: [
      K(0, {}),
      K(16, { root: [0, -.08, 0], hips: [0, -30, 0], chest: [0, -24, 6], head: [0, 20, -4], armR: [-30, -40, 70], foreR: [0, 0, 120], squash: [1.03] }, 'io'),
      K(22, { chest: [0, -26, 2], armR: [-40, -50, 50], foreR: [0, 0, 140], squash: [.97] }, 'snap'),
      K(30, { armR: [-30, -40, 72], squash: [1.02] }, 'io'),
      K(36, { armR: [-40, -50, 50], squash: [.97] }, 'snap'),
      K(60, { root: [0, -.04, 0], hips: [0, -40, 0], chest: [0, -30, 8], head: [0, 26, -8], armR: [-30, -50, 70], foreR: [0, 0, 130], armL: [30, 50, 74], foreL: [0, 0, 130], squash: [1.02] }, 'io'),
      K(100, { squash: [1.01] }),
    ],
  },
  intro: {
    // il arrive accroupi sur un poing, se relève comme une falaise
    name: 'intro', len: 90, blend: 1, keys: [
      K(0, { root: [.02, -.6, 0], squash: [.9], hips: [0, -30, -34], chest: [0, -10, -40], head: [0, 10, 30], armR: [-10, -20, 20], foreR: [0, 0, 6], ikR: [-.32, 0, .23], ikL: [.32, 0, -.19] }),
      K(30, {}, 'io'),
      K(44, { root: [0, -.2, 0], squash: [1.04], chest: [0, -16, 0], head: [0, 20, -6], armR: [-40, -40, 80], foreR: [0, 0, 120], armL: [40, 40, 84], foreL: [0, 0, 120] }, 'io'),
      K(52, { root: [0, -.24, 0], squash: [.94], armR: [-50, -60, 60], armL: [50, 60, 62] }, 'snap'),
      K(78, {}, 'io'),
      K(90, {}),
    ],
  },
}

export const basalteMoves: MoveSet = { base: g, clips: { ...shared(g), ...clips } }
