import type { MoveSet } from './library'
import type { Clip, Desc, Key } from './clip'
import { shared } from './shared'

// SYLPHE — animation d'une combattante aérienne. Elle ne tient jamais en
// place : la garde rebondit sur la pointe des pieds, les gestes sont courts
// à l'anticipation (1 à 2 images) et longs en suite (les tresses et les
// jambes continuent leur arc). Presque tout passe par les jambes : coups de
// pied fouettés, balayages, ciseaux. Le corps s'étire (squash > 1) au
// contact plutôt que de s'écraser.

export const sylpheGuard: Desc = {
  ik: [1, 1],
  root: [0, -.06, 0],
  hips: [0, -44, -2],
  spine: [0, -8, -4],
  chest: [0, -12, -6],
  neck: [0, 16, 2],
  head: [0, 30, 6],
  clavR: [0, 0, 2], clavL: [0, 0, 2],
  armR: [-10, -26, 30], foreR: [0, 0, 120], handR: [0, 0, -6],
  armL: [10, 14, 62], foreL: [0, 0, 40], handL: [0, -30, -10],
  ikR: [-.2, .02, .1], footR: [0, -60, 18],
  ikL: [.2, 0, -.06], footL: [0, -20, 0],
  fist: [1, 0], squash: [1], smear: [0],
}
const g = sylpheGuard
const K = (f: number, p: Desc, e?: Key['e']): Key => ({ f, p, e })

// Course sautillée : appuis brefs, grande phase aérienne, bras en balancier.
function walk(dir: 1 | -1, len: number, speed: number): Clip {
  const keys: Key[] = []
  const travel = speed * len, steps = 8
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, f = t * len
    const foot = (home: number, start: number) => {
      const ph = (t - start + 1) % 1, swing = .5
      if (ph < swing) {
        const k = ph / swing, s = k * k * (3 - 2 * k)
        return [home - dir * travel * .3 + dir * travel * .6 * s, .06 * Math.sin(Math.PI * k)]
      }
      const k = (ph - swing) / (1 - swing)
      return [home + dir * travel * .3 - dir * travel * .6 * k, 0]
    }
    const [lx, ly] = foot(.2, dir > 0 ? 0 : .5), [rx, ry] = foot(-.2, dir > 0 ? .5 : 0)
    const hop = Math.abs(Math.sin(t * Math.PI * 2)) * .03
    keys.push(K(f, {
      ikL: [lx, ly, -.06], ikR: [rx, ry, .1],
      root: [dir * .02, -.06 + hop, 0],
      hips: [0, -44 + Math.sin(t * Math.PI * 2) * 6, -2 - dir * 4],
      chest: [0, -12 - Math.sin(t * Math.PI * 2) * 6, -6 - dir * 3],
      armL: [10, 14, 62 + Math.sin(t * Math.PI * 2) * 8], armR: [-10, -26, 30 - Math.sin(t * Math.PI * 2) * 8],
    }, 'lin'))
  }
  return { name: dir > 0 ? 'walkF' : 'walkB', len, loop: true, keys, blend: 5 }
}

const airLegs: Desc = { ik: [0, 0], thighR: [0, 0, 70], shinR: [0, 0, -130], thighL: [0, 0, 50], shinL: [0, 0, -90], hips: [0, -40, -6], chest: [0, -12, -6] }
const crouchD: Desc = {
  root: [-.02, -.44, 0], hips: [0, -40, -10], spine: [0, -6, -6], chest: [0, -10, -10], head: [0, 26, 16], neck: [0, 14, 8],
  ikR: [-.32, 0, .12], ikL: [.26, 0, -.1], footR: [0, -60, 0], armR: [-10, -24, 24], foreR: [0, 0, 120], armL: [10, 14, 40], foreL: [0, 0, 60],
}
const restArms: Desc = { armR: g.armR, foreR: g.foreR, armL: g.armL, foreL: g.foreL, handL: g.handL, handR: g.handR }
const restLegs: Desc = { ik: [1, 1], thighR: [0, 0, 0], shinR: [0, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0], footR: g.footR, footL: g.footL }

const clips: Record<string, Clip> = {
  stance: {
    // rebond de boxe anglaise sur la pointe des pieds
    name: 'stance', len: 32, loop: true, blend: 6, keys: [
      K(0, {}),
      K(8, { root: [0, -.1, 0], squash: [.98], armL: [10, 14, 58], head: [0, 30, 9] }, 'out'),
      K(16, { root: [0, -.04, 0], squash: [1.02], armL: [10, 14, 64], head: [0, 30, 5] }, 'io'),
      K(24, { root: [0, -.1, 0], squash: [.98] }, 'out'),
      K(32, {}, 'io'),
    ],
  },
  walkF: walk(1, 20, .04),
  walkB: walk(-1, 22, .034),
  crouch: {
    name: 'crouch', len: 60, blend: 2, keys: [
      K(0, {}),
      K(4, crouchD, 'out'),
      K(30, { root: [-.02, -.46, 0] }),
      K(60, { root: [-.02, -.44, 0] }),
    ],
  },
  squat: {
    name: 'squat', len: 3, blend: 1, keys: [
      K(0, {}),
      K(3, { root: [0, -.16, 0], squash: [.92], hips: [0, -40, -10], chest: [0, -12, -12] }, 'out'),
    ],
  },
  jump: {
    // saut groupé avec vrille : les genoux remontent haut
    name: 'jump', len: 40, blend: 2, keys: [
      K(0, { ik: [0, 0], root: [0, .02, 0], squash: [1.12], hips: [0, -40, 8], chest: [0, -12, 8], head: [0, 26, -6],
        thighR: [0, 0, -14], shinR: [0, 0, -10], thighL: [0, 0, 20], shinL: [0, 0, -20], footR: [0, 0, -40], footL: [0, 0, -30],
        armR: [-20, -26, 150], foreR: [0, 0, 40], armL: [20, 14, 160], foreL: [0, 0, 30] }),
      K(12, { squash: [1], thighR: [0, 0, 100], shinR: [0, 0, -150], thighL: [0, 0, 110], shinL: [0, 0, -140],
        hips: [0, -40, -16], chest: [0, -12, -14], armR: [-10, -26, 40], foreR: [0, 0, 120], armL: [10, 14, 60], foreL: [0, 0, 60] }, 'out'),
      K(26, { thighR: [0, 0, 70], shinR: [0, 0, -120], thighL: [0, 0, 60], shinL: [0, 0, -90] }),
      K(40, { thighR: [0, 0, 16], shinR: [0, 0, -30], thighL: [0, 0, 30], shinL: [0, 0, -24], footR: [0, 0, -20], footL: [0, 0, -16],
        hips: [0, -42, -2], chest: [0, -12, -2], armR: [-30, -26, 80], armL: [30, 14, 90] }),
    ],
  },
  land: {
    name: 'land', len: 8, blend: 0, keys: [
      K(0, { root: [0, -.2, 0], squash: [.9], hips: [0, -40, -12], chest: [0, -12, -14], head: [0, 26, 14] }),
      K(8, {}, 'io'),
    ],
  },
  dash: {
    // glissade basse, presque à l'horizontale
    name: 'dash', len: 14, blend: 1, keys: [
      K(0, {}),
      K(2, { root: [.1, -.2, 0], hips: [0, -30, -34], spine: [0, -4, -12], chest: [0, -10, -16], head: [0, 26, 34], ik: [.2, .2],
        thighL: [0, 0, 70], shinL: [0, 0, -90], thighR: [0, 0, -40], shinR: [0, 0, -40],
        armR: [-20, -26, -40], foreR: [0, 0, 30], armL: [20, 14, -30], foreL: [0, 0, 30], squash: [1.05] }, 'snap'),
      K(9, { root: [.08, -.16, 0], thighL: [0, 0, 30], shinL: [0, 0, -40], thighR: [0, 0, -20], shinR: [0, 0, -70] }),
      K(14, {}, 'io'),
    ],
  },
  backdash: {
    // flip arrière
    name: 'backdash', len: 22, blend: 1, keys: [
      K(0, {}),
      K(3, { ik: [0, 0], root: [-.05, .08, 0], hips: [0, -40, 30], chest: [0, -12, 24], head: [0, 26, -20],
        thighR: [0, 0, 60], shinR: [0, 0, -120], thighL: [0, 0, 80], shinL: [0, 0, -130], armR: [-30, -26, 150], armL: [30, 14, 160] }, 'snap'),
      K(12, { ik: [0, 0], root: [-.03, .04, 0], hips: [0, -40, 10], chest: [0, -12, 6] }),
      K(22, {}, 'io'),
    ],
  },

  // ------------------------------------------------------------ normaux
  jab: {
    // 5L : direct du bras avant, poing fermé au dernier moment
    name: 'jab', len: 15, blend: 1, hit: 4, keys: [
      K(0, {}),
      K(2, { chest: [0, -16, -6], armL: [10, 14, 50], foreL: [0, 0, 80], fist: [1, 1], root: [-.01, -.07, 0] }, 'out'),
      K(4, { root: [.06, -.08, 0], hips: [0, -36, -6], chest: [0, 0, -8], head: [0, 22, 6], clavL: [0, 0, -14],
        armL: [6, 2, 92], foreL: [0, 0, 2], handL: [0, -60, 0], squash: [1.03], smear: [1] }, 'snap'),
      K(7, { foreL: [0, 0, 10], squash: [1], smear: [0] }),
      K(15, { fist: [1, 0] }, 'io'),
    ],
  },
  cross: {
    // L2 : revers tournant du bras arrière
    name: 'cross', len: 22, blend: 1, hit: 6, keys: [
      K(0, {}),
      K(3, { hips: [0, -70, -4], chest: [0, -60, -6], head: [0, 50, 6], armR: [-30, -40, 60], foreR: [0, 0, 120], root: [-.02, -.07, 0] }, 'out'),
      K(6, { root: [.08, -.08, 0], hips: [0, 0, -8], spine: [0, 10, -6], chest: [0, 30, -10], head: [0, 0, 8], clavR: [0, 0, -14],
        armR: [10, -10, 94], foreR: [0, 0, 10], handR: [0, 60, 0], armL: [16, 14, 40], foreL: [0, 0, 100],
        ikR: [-.12, .04, .1], footR: [0, -20, 20], squash: [1.03], smear: [1] }, 'snap'),
      K(9, { smear: [0], squash: [1] }),
      K(22, {}, 'io'),
    ],
  },
  lowJab: {
    // 2L : coup de pied rasant
    name: 'lowJab', len: 16, blend: 1, hit: 4, keys: [
      K(0, crouchD),
      K(4, { root: [.02, -.46, 0], ik: [0, 1], hips: [0, -30, 8], thighR: [0, 0, 70], shinR: [0, 0, -10], footR: [0, 0, -40], smear: [1] }, 'snap'),
      K(8, { smear: [0] }),
      K(16, { ...crouchD, ik: [1, 1], thighR: [0, 0, 0], shinR: [0, 0, 0] }, 'io'),
    ],
  },
  body: {
    // 5M : coup de pied direct du pied avant (front kick)
    name: 'body', len: 24, blend: 1, hit: 7, keys: [
      K(0, {}),
      K(4, { root: [-.02, -.04, 0], ik: [1, 0], hips: [0, -40, 8], chest: [0, -12, 6], thighL: [0, 0, 100], shinL: [0, 0, -130], footL: [0, 0, 20] }, 'out'),
      K(7, { root: [.06, -.02, 0], ik: [1, 0], hips: [0, -30, 18], spine: [0, -4, 8], chest: [0, -10, 12], head: [0, 26, -8],
        thighL: [0, 0, 90], shinL: [0, 0, -4], footL: [0, 0, -50], armR: [-20, -26, 20], armL: [20, 14, 20], foreL: [0, 0, 90], squash: [1.03], smear: [1] }, 'snap'),
      K(10, { thighL: [0, 0, 88], smear: [0], squash: [1] }),
      K(17, { ik: [1, 0], thighL: [0, 0, 70], shinL: [0, 0, -100] }, 'io'),
      K(24, { ...restLegs }, 'io'),
    ],
  },
  lowKick: {
    // 2M : balayage circulaire au sol
    name: 'lowKick', len: 28, blend: 1, hit: 8, keys: [
      K(0, crouchD),
      K(4, { root: [-.04, -.52, 0], hips: [0, -80, -10], chest: [0, -60, -8], ik: [0, 1] }, 'out'),
      K(8, { root: [.02, -.56, 0], hips: [0, 10, 14], spine: [0, 8, 6], chest: [0, 6, 6], head: [0, 20, -4], ik: [0, 1],
        thighR: [-6, 0, 96], shinR: [0, 0, -2], footR: [0, 0, -40], ikL: [.1, 0, -.12],
        armR: [-50, -26, -40], foreR: [0, 0, 40], armL: [30, 14, -30], foreL: [0, 0, 30], smear: [1] }, 'snap'),
      K(12, { hips: [0, 30, 14], smear: [0] }),
      K(20, { root: [-.02, -.46, 0], ik: [.5, 1], thighR: [0, 0, 40], shinR: [0, 0, -80] }, 'io'),
      K(28, { ...crouchD, ik: [1, 1], thighR: [0, 0, 0], shinR: [0, 0, 0] }, 'io'),
    ],
  },
  overhead: {
    // 6M : coup de pied hache, la jambe monte à la verticale puis tombe
    name: 'overhead', len: 40, blend: 2, hit: 18, keys: [
      K(0, {}),
      K(10, { ik: [1, 0], root: [-.02, .02, 0], squash: [1.04], hips: [0, -40, 26], chest: [0, -12, 20], head: [0, 26, -10],
        thighL: [0, 0, 170], shinL: [0, 0, -10], footL: [0, 0, -30], armR: [-40, -26, -20], armL: [40, 14, -10] }, 'out'),
      K(18, { ik: [1, 0], root: [.08, -.1, 0], hips: [0, -30, -20], chest: [0, -10, -20], head: [0, 20, 20],
        thighL: [0, 0, 70], shinL: [0, 0, -6], footL: [0, 0, -40], squash: [.96], smear: [1] }, 'snap'),
      K(22, { smear: [0], squash: [1] }),
      K(32, { ik: [1, 1], ...restLegs }, 'io'),
      K(40, {}, 'io'),
    ],
  },
  hook: {
    // 5H : coup de pied circulaire haut (roundhouse)
    name: 'hook', len: 34, blend: 1, hit: 10, keys: [
      K(0, {}),
      K(6, { root: [-.02, -.04, 0], ik: [1, 0], hips: [0, -80, 10], chest: [0, -60, 8], head: [0, 50, 0], thighL: [30, 0, 80], shinL: [0, 0, -130] }, 'out'),
      K(10, { root: [.08, .0, 0], ik: [1, 0], hips: [0, -10, 38], spine: [0, 6, 14], chest: [0, 0, 20], head: [0, 26, -16],
        thighL: [10, 0, 130], shinL: [0, 0, -6], footL: [0, 0, -40], armR: [-30, -40, -30], foreR: [0, 0, 60], armL: [40, 14, 0], foreL: [0, 0, 60], squash: [1.05], smear: [1] }, 'snap'),
      K(14, { hips: [0, 10, 38], smear: [0] }),
      K(24, { ik: [1, 0], root: [.04, -.04, 0], hips: [0, -30, 10], thighL: [0, 0, 60], shinL: [0, 0, -110], squash: [1] }, 'io'),
      K(34, { ...restLegs }, 'io'),
    ],
  },
  launcher: {
    // 2H : croissant ascendant, la jambe arrière fouette vers le ciel
    name: 'launcher', len: 38, blend: 1, hit: 9, keys: [
      K(0, {}),
      K(5, { root: [0, -.34, 0], squash: [.9], hips: [0, -50, -16], chest: [0, -20, -18], head: [0, 30, 20], ikR: [-.32, 0, .12], ikL: [.26, 0, -.1] }, 'out'),
      K(9, { ik: [0, 1], root: [.04, .04, 0], squash: [1.1], hips: [0, -20, 34], spine: [0, 4, 14], chest: [0, -6, 22], head: [0, 20, -20],
        thighR: [0, 0, 175], shinR: [0, 0, -4], footR: [0, 0, -30], armR: [-50, -26, -30], armL: [50, 14, -20], foreL: [0, 0, 40], smear: [1] }, 'snap'),
      K(14, { thighR: [0, 0, 182], smear: [0] }),
      K(26, { ik: [.6, 1], root: [.02, -.1, 0], squash: [1], hips: [0, -40, 0], thighR: [0, 0, 60], shinR: [0, 0, -90] }, 'io'),
      K(38, { ...restLegs }, 'io'),
    ],
  },
  jL: {
    name: 'jL', len: 18, blend: 1, hit: 4, keys: [
      K(0, airLegs),
      K(4, { chest: [0, 0, -12], armL: [6, 2, 90], foreL: [0, 0, 2], handL: [0, -60, 0], fist: [1, 1], smear: [1] }, 'snap'),
      K(8, { smear: [0] }),
      K(18, { ...restArms, fist: [1, 0] }, 'io'),
    ],
  },
  jM: {
    // ciseau aérien : la jambe avant tranche à l'horizontale
    name: 'jM', len: 24, blend: 1, hit: 6, keys: [
      K(0, airLegs),
      K(3, { hips: [0, -60, 10], thighL: [0, 0, 110], shinL: [0, 0, -140] }, 'out'),
      K(6, { hips: [0, -10, 30], chest: [0, -6, 20], head: [0, 26, -10], thighL: [0, 0, 92], shinL: [0, 0, -4], footL: [0, 0, -40],
        thighR: [0, 0, -10], shinR: [0, 0, -60], armR: [-50, -26, 40], armL: [40, 14, 120], smear: [1] }, 'snap'),
      K(10, { smear: [0] }),
      K(24, { ...airLegs, ...restArms }, 'io'),
    ],
  },
  jH: {
    // coup de pied hache aérien, tombe sur la tête
    name: 'jH', len: 32, blend: 1, hit: 8, keys: [
      K(0, airLegs),
      K(5, { hips: [0, -40, 40], chest: [0, -12, 30], head: [0, 26, -16], thighR: [0, 0, 170], shinR: [0, 0, -10], squash: [1.06] }, 'out'),
      K(8, { hips: [0, -30, -20], chest: [0, -10, -16], head: [0, 20, 20], thighR: [0, 0, 50], shinR: [0, 0, -6], footR: [0, 0, -40],
        thighL: [0, 0, 30], shinL: [0, 0, -100], squash: [.96], smear: [1] }, 'snap'),
      K(12, { squash: [1], smear: [0] }),
      K(32, { ...airLegs, ...restArms }, 'io'),
    ],
  },
  throw: {
    // saute sur les épaules et bascule l'adversaire en ciseau
    name: 'throw', len: 46, blend: 1, hit: 4, keys: [
      K(0, {}),
      K(4, { root: [.1, -.06, 0], chest: [0, 0, -14], armR: [-20, -26, 90], foreR: [0, 0, 30], armL: [20, 14, 92], foreL: [0, 0, 30], fist: [0, 0] }, 'snap'),
      K(12, { ik: [0, 0], root: [.16, .4, 0], hips: [0, -40, 20], chest: [0, -12, 20], thighR: [0, 0, 110], shinR: [0, 0, -120], thighL: [0, 0, 100], shinL: [0, 0, -120] }, 'out'),
      K(24, { ik: [0, 0], root: [.2, .3, 0], hips: [0, -40, -80], chest: [0, -12, -40], head: [0, 26, 40], smear: [1] }, 'snap'),
      K(32, { ik: [1, 1], root: [.1, -.2, 0], hips: [0, -40, -10], chest: [0, -12, -10], squash: [.92], smear: [0], fist: [1, 0] }, 'in'),
      K(46, {}, 'io'),
    ],
  },
  parry: {
    name: 'parry', len: 28, blend: 1, keys: [
      K(0, {}),
      K(2, { root: [-.05, -.08, 0], hips: [0, -56, 6], chest: [0, -30, 8], armL: [30, 40, 100], foreL: [0, 0, 40], armR: [-20, -26, 40], foreR: [0, 0, 130], fist: [0, 0], head: [0, 36, -2] }, 'snap'),
      K(10, { root: [-.06, -.07, 0] }),
      K(28, { fist: [1, 0] }, 'io'),
    ],
  },
  // ------------------------------------------------------------ spéciaux
  rush: {
    // « Rafale » : genou volant au bout d'une glissade
    name: 'rush', len: 44, blend: 1, hit: 11, keys: [
      K(0, {}),
      K(3, { root: [-.04, -.2, 0], squash: [.92], hips: [0, -40, -20], chest: [0, -20, -20], armR: [-30, -26, -40], armL: [30, 14, -30] }, 'out'),
      K(11, { ik: [0, 0], root: [.2, .14, 0], squash: [1.06], hips: [0, -30, -10], spine: [0, 0, -6], chest: [0, -10, -10], head: [0, 26, 14],
        thighL: [0, 0, 120], shinL: [0, 0, -150], thighR: [0, 0, -20], shinR: [0, 0, -60],
        armR: [-30, -26, 160], foreR: [0, 0, 60], armL: [30, 14, 150], foreL: [0, 0, 60], smear: [1] }, 'snap'),
      K(18, { smear: [0] }),
      K(30, { ik: [1, 1], root: [.1, -.12, 0], squash: [.94], ...restLegs, ...restArms }, 'io'),
      K(44, {}, 'io'),
    ],
  },
  rising: {
    // « Tourbillon » : vrille ascendante, jambes en hélice
    name: 'rising', len: 50, blend: 1, hit: 5, keys: [
      K(0, {}),
      K(2, { root: [0, -.3, 0], squash: [.88], hips: [0, -60, -16], chest: [0, -40, -16] }, 'snap'),
      K(5, { ik: [0, 0], root: [.06, .3, 0], squash: [1.12], hips: [0, 30, 20], spine: [0, 10, 8], chest: [0, 20, 10], head: [0, 0, -20],
        thighR: [0, 0, 150], shinR: [0, 0, -10], thighL: [0, 0, 30], shinL: [0, 0, -90], armR: [-80, -26, 60], armL: [80, 14, 70], smear: [1] }, 'snap'),
      K(12, { hips: [0, 160, 20], chest: [0, 30, 10], thighR: [0, 0, 140], root: [.08, .5, 0], smear: [1] }),
      K(20, { hips: [0, 320, 10], root: [.08, .55, 0], smear: [0], squash: [1] }),
      K(34, { ik: [1, 1], hips: [0, 316, -10], root: [.04, -.16, 0], squash: [.92], ...restLegs }, 'in'),
      K(50, { hips: [0, 316, -2] }, 'io'),
    ],
  },
  spark: {
    // « Lame de vent » : poussée des deux paumes, une onde file au sol
    name: 'spark', len: 44, blend: 1, hit: 13, keys: [
      K(0, {}),
      K(9, { root: [-.06, -.14, 0], hips: [0, -60, 0], chest: [0, -50, 4], head: [0, 40, 0], armR: [-40, -60, 60], foreR: [0, 0, 120], armL: [40, 40, 50], foreL: [0, 0, 120], fist: [0, 0] }, 'io'),
      K(13, { root: [.08, -.18, 0], hips: [0, -10, -10], chest: [0, 10, -10], head: [0, 10, 6],
        armR: [0, -10, 90], foreR: [0, 0, 6], handR: [0, 0, 60], armL: [0, 10, 92], foreL: [0, 0, 6], handL: [0, 0, 60],
        ikL: [.34, 0, -.08], ikR: [-.26, 0, .1], squash: [1.04], smear: [1] }, 'snap'),
      K(20, { smear: [0], squash: [1] }),
      K(44, { fist: [1, 0] }, 'io'),
    ],
  },
  dive: {
    // « Piqué » : coup de pied plongeant en diagonale
    name: 'dive', len: 40, blend: 1, hit: 6, keys: [
      K(0, airLegs),
      K(3, { hips: [0, -40, 30], chest: [0, -12, 30], thighR: [0, 0, 120], shinR: [0, 0, -150], thighL: [0, 0, 110], shinL: [0, 0, -140] }, 'out'),
      K(6, { hips: [0, -30, -40], spine: [0, 0, -6], chest: [0, -10, -6], head: [0, 26, 30],
        thighL: [0, 0, 40], shinL: [0, 0, -4], footL: [0, 0, -50], thighR: [0, 0, 90], shinR: [0, 0, -140],
        armR: [-40, -26, 140], foreR: [0, 0, 40], armL: [40, 14, 130], foreL: [0, 0, 40], squash: [1.06], smear: [1] }, 'snap'),
      K(24, { smear: [1] }),
      K(40, { ...airLegs, ...restArms, smear: [0], squash: [1] }, 'io'),
    ],
  },
  super: {
    // « Cyclone » : rafale de coups de pied alternés puis croissant final
    name: 'super', len: 96, blend: 1, hit: 50, keys: [
      K(0, {}),
      K(8, { root: [0, -.2, 0], squash: [.92], hips: [0, -60, -10], chest: [0, -40, -10], armR: [-50, -26, 120], armL: [50, 14, 130] }, 'out'),
      ...[14, 20, 26, 32, 38].flatMap((at, i) => {
        const left = i % 2 === 0
        return [
          K(at, left
            ? { ik: [1, 0], root: [.06, -.04, 0], squash: [1.04], hips: [0, -10, 30], thighL: [10, 0, 120], shinL: [0, 0, -6], thighR: [0, 0, 0], shinR: [0, 0, 0], smear: [1] }
            : { ik: [0, 1], root: [.06, -.04, 0], squash: [1.04], hips: [0, -70, 30], thighR: [-10, 0, 120], shinR: [0, 0, -6], thighL: [0, 0, 0], shinL: [0, 0, 0], smear: [1] }, 'snap'),
          K(at + 3, { smear: [0], squash: [1] }, 'io'),
        ]
      }),
      K(46, { ik: [1, 1], ...restLegs, root: [0, -.34, 0], squash: [.88], hips: [0, -50, -16], chest: [0, -20, -18] }, 'out'),
      K(50, { ik: [0, 1], root: [.06, .1, 0], squash: [1.12], hips: [0, -20, 36], chest: [0, -6, 24], head: [0, 20, -22],
        thighR: [0, 0, 180], shinR: [0, 0, -4], footR: [0, 0, -30], armR: [-60, -26, -30], armL: [60, 14, -20], smear: [1] }, 'snap'),
      K(58, { smear: [0] }),
      K(78, { ik: [1, 1], ...restLegs, root: [.02, -.1, 0], squash: [1], hips: [0, -44, -2] }, 'io'),
      K(96, {}, 'io'),
    ],
  },
  ultimate: {
    name: 'ultimate', len: 150, blend: 1, hit: 18, keys: [
      K(0, {}),
      K(10, { root: [-.04, -.3, 0], squash: [.88], hips: [0, -60, -16], chest: [0, -40, -16] }, 'out'),
      K(18, { ik: [0, 1], root: [.08, .1, 0], squash: [1.12], hips: [0, -20, 36], thighR: [0, 0, 180], shinR: [0, 0, -4], smear: [1] }, 'snap'),
      K(34, { ik: [0, 0], root: [.1, 1.6, 0], hips: [0, 180, 20], thighR: [0, 0, 90], shinR: [0, 0, -120], thighL: [0, 0, 100], shinL: [0, 0, -130], smear: [0] }, 'out'),
      K(60, { root: [.14, 2.4, 0], hips: [0, 540, 10] }, 'lin'),
      K(80, { root: [.16, 2.6, 0], hips: [0, 540, 40], chest: [0, -12, 30], thighR: [0, 0, 170], shinR: [0, 0, -10] }, 'out'),
      K(96, { root: [.2, .2, 0], hips: [0, 540, -30], chest: [0, -10, -20], thighR: [0, 0, 50], shinR: [0, 0, -6], squash: [1.06], smear: [1] }, 'in'),
      K(104, { ik: [1, 1], ...restLegs, root: [.2, -.4, 0], hips: [0, 676, -10], squash: [.88], smear: [0] }),
      K(130, { root: [.1, -.1, 0], squash: [1] }, 'io'),
      K(150, { hips: [0, 676, -2] }, 'io'),
    ],
  },
  win: {
    // pirouette, puis lunettes rabattues d'un geste
    name: 'win', len: 90, blend: 8, keys: [
      K(0, {}),
      K(18, { hips: [0, 316, -2], chest: [0, -12, -6], armR: [-80, -26, 90], armL: [80, 14, 90] }, 'io'),
      K(34, { hips: [0, 316, 0], chest: [0, -20, 2], head: [0, 30, -6], armR: [-20, -30, 160], foreR: [0, 0, 150], armL: [20, 14, 20], foreL: [0, 0, 60], fist: [0, 0] }, 'back'),
      K(60, { root: [0, -.04, 0] }),
      K(90, {}),
    ],
  },
  intro: {
    // tombe du ciel accroupie, se relève en rebondissant
    name: 'intro', len: 90, blend: 1, keys: [
      K(0, { ...crouchD, root: [0, -.5, 0], armR: [-60, -26, -30], armL: [60, 14, -20] }),
      K(24, { root: [0, -.48, 0] }),
      K(40, { ...restArms, root: [0, .04, 0], squash: [1.06], hips: [0, -44, -2], chest: [0, -12, -6], head: [0, 30, 6], ikR: [-.2, .02, .1], ikL: [.2, 0, -.06], footR: [0, -60, 18] }, 'out'),
      K(48, { root: [0, -.1, 0], squash: [.96] }, 'io'),
      K(70, {}, 'io'),
      K(90, {}),
    ],
  },
}

export const sylpheMoves: MoveSet = { base: g, clips: { ...shared(g), ...clips } }
