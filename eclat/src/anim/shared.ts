import type { Clip, Desc, Key } from './clip'

// Réactions communes, dérivées de la garde de chaque personnage. Les
// réactions sont instantanées (aucun fondu) : la cible « encaisse » dès
// la première image de gel, ce qui vend l'impact.
const K = (f: number, p: Desc, e?: Key['e']): Key => ({ f, p, e })

export function shared(g: Desc): Record<string, Clip> {
  const lying: Desc = {
    ik: [0, 0], root: [-.25, -.84, 0], hips: [0, -20, 88], spine: [0, 0, 4], chest: [0, 0, 6], neck: [0, 0, -10], head: [0, 20, -18],
    armR: [-60, -20, -10], foreR: [0, 0, 30], armL: [60, 18, 20], foreL: [0, 0, 40],
    thighR: [0, 0, 20], shinR: [0, 0, -40], thighL: [0, 0, 40], shinL: [0, 0, -70], footR: [0, 0, -20], footL: [0, 0, -30], squash: [1],
  }
  return {
    hitHigh: {
      name: 'hitHigh', len: 24, blend: 0, keys: [
        K(0, { root: [-.08, -.1, 0], hips: [0, -40, 10], spine: [0, -6, 8], chest: [0, -20, 16], neck: [0, 10, 18], head: [0, 34, 26],
          armR: [-30, -20, 30], foreR: [0, 0, 80], armL: [30, 18, 40], foreL: [0, 0, 70], squash: [.96] }),
        K(4, { root: [-.1, -.12, 0], chest: [0, -24, 20], head: [0, 36, 30], squash: [1] }, 'out'),
        K(24, { root: [-.04, -.1, 0], chest: [0, -12, 4], head: [0, 26, 10], armR: (g.armR ?? [0, 0, 0]), armL: (g.armL ?? [0, 0, 0]), foreR: g.foreR, foreL: g.foreL }, 'io'),
      ],
    },
    hitMid: {
      name: 'hitMid', len: 24, blend: 0, keys: [
        K(0, { root: [-.06, -.2, 0], hips: [0, -30, -22], spine: [0, -6, -18], chest: [0, -16, -22], neck: [0, 10, -6], head: [0, 26, 10],
          armR: [-40, -20, 10], foreR: [0, 0, 70], armL: [40, 18, 20], foreL: [0, 0, 60], squash: [.92] }),
        K(4, { root: [-.09, -.22, 0], chest: [0, -18, -26], squash: [1] }, 'out'),
        K(24, { root: [-.04, -.12, 0], hips: g.hips, chest: [0, -12, -8], armR: g.armR, armL: g.armL, foreR: g.foreR, foreL: g.foreL }, 'io'),
      ],
    },
    crouchHit: {
      name: 'crouchHit', len: 22, blend: 0, keys: [
        K(0, { root: [-.08, -.4, 0], hips: [0, -36, -6], chest: [0, -20, 10], head: [0, 34, 20], ikR: [-.26, 0, .17], ikL: [.18, 0, -.12],
          armR: [-30, -20, 20], foreR: [0, 0, 90], armL: [30, 18, 30], foreL: [0, 0, 80] }),
        K(22, { root: [-.04, -.36, 0], hips: [0, -28, -16], chest: [0, -10, -12], head: [0, 20, 22] }, 'io'),
      ],
    },
    block: {
      name: 'block', len: 16, blend: 1, keys: [
        K(0, { root: [-.05, -.13, 0], hips: [0, -40, 2], chest: [0, -24, -2], head: [0, 30, 14], neck: [0, 10, 10],
          armR: [-4, -40, 70], foreR: [0, 0, 140], armL: [4, 40, 74], foreL: [0, 0, 135], squash: [.97] }),
        K(3, { root: [-.07, -.14, 0], squash: [1] }, 'out'),
        K(16, { root: [-.05, -.12, 0] }, 'io'),
      ],
    },
    crouchBlock: {
      name: 'crouchBlock', len: 16, blend: 1, keys: [
        K(0, { root: [-.07, -.4, 0], hips: [0, -36, -14], chest: [0, -20, -12], head: [0, 26, 26], ikR: [-.26, 0, .17], ikL: [.18, 0, -.12], footR: [0, -48, 0],
          armR: [-4, -40, 60], foreR: [0, 0, 140], armL: [4, 40, 62], foreL: [0, 0, 135] }),
        K(16, { root: [-.05, -.38, 0] }, 'io'),
      ],
    },
    airBlock: {
      name: 'airBlock', len: 16, blend: 1, keys: [
        K(0, { ik: [0, 0], hips: [0, -40, 10], chest: [0, -24, -2], armR: [-4, -40, 70], foreR: [0, 0, 140], armL: [4, 40, 74], foreL: [0, 0, 135],
          thighR: [0, 0, 70], shinR: [0, 0, -120], thighL: [0, 0, 90], shinL: [0, 0, -110] }),
        K(16, {}),
      ],
    },
    // juggle : échantillonné selon la vitesse (0 = montée, 30 = chute)
    juggle: {
      name: 'juggle', len: 30, blend: 2, keys: [
        K(0, { ik: [0, 0], root: [0, .05, 0], hips: [0, -20, 40], spine: [0, 0, 10], chest: [0, -10, 14], neck: [0, 0, 10], head: [0, 20, 30],
          armR: [-70, -20, 40], foreR: [0, 0, 40], armL: [70, 18, 70], foreL: [0, 0, 30],
          thighR: [0, 0, 30], shinR: [0, 0, -60], thighL: [0, 0, 50], shinL: [0, 0, -90], footR: [0, 0, -20], footL: [0, 0, -20] }),
        K(15, { hips: [0, -20, 70], chest: [0, -10, 10], head: [0, 20, 14], armR: [-80, -20, 80], armL: [80, 18, 100], thighR: [0, 0, 60], shinR: [0, 0, -90], thighL: [0, 0, 80], shinL: [0, 0, -100] }),
        K(30, { hips: [0, -20, 95], chest: [0, -10, 6], head: [0, 20, -10], armR: [-60, -20, 140], armL: [60, 18, 150], thighR: [0, 0, 20], shinR: [0, 0, -40], thighL: [0, 0, 40], shinL: [0, 0, -60] }),
      ],
    },
    bounce: {
      name: 'bounce', len: 20, blend: 0, keys: [
        K(0, { ...lying, root: [-.1, -.6, 0], squash: [.8], hips: [0, -20, 100] }),
        K(6, { root: [-.1, -.5, 0], squash: [1.05], hips: [0, -20, 70], armR: [-80, -20, 150], armL: [80, 18, 160] }, 'out'),
        K(20, { hips: [0, -20, 60] }),
      ],
    },
    down: {
      name: 'down', len: 40, blend: 3, keys: [
        K(0, { ...lying, root: [-.25, -.8, 0], squash: [.85] }),
        K(5, { ...lying, squash: [1.02] }, 'out'),
        K(10, { ...lying }, 'io'),
        K(40, { ...lying, head: [0, 20, -10] }),
      ],
    },
    rise: {
      name: 'rise', len: 26, blend: 0, keys: [
        K(0, lying),
        K(8, { ik: [.2, .2], root: [-.2, -.6, 0], hips: [0, -20, 40], chest: [0, -10, -20], head: [0, 20, 20], armR: [-30, -20, -30], foreR: [0, 0, 20], armL: [30, 18, -20], foreL: [0, 0, 20],
          thighR: [0, 0, 90], shinR: [0, 0, -140], thighL: [0, 0, 60], shinL: [0, 0, -130] }, 'out'),
        K(16, { ...g, ik: [1, 1], root: [-.05, -.34, 0], hips: [0, -30, -20], chest: [0, -10, -20], squash: [.94] }, 'io'),
        K(26, { ...g }, 'io'),
      ],
    },
    airRecover: {
      name: 'airRecover', len: 24, blend: 1, keys: [
        K(0, { ik: [0, 0], hips: [0, -30, 60], chest: [0, -10, 10], thighR: [0, 0, 100], shinR: [0, 0, -140], thighL: [0, 0, 110], shinL: [0, 0, -140], armR: [-20, -20, 80], armL: [20, 18, 90] }),
        K(10, { hips: [0, -30, -200] }, 'out'),
        K(16, { hips: [0, -30, -350], chest: [0, -12, -10] }, 'lin'),
        K(24, { hips: [0, -32, -364], thighR: [0, 0, 30], shinR: [0, 0, -60], thighL: [0, 0, 50], shinL: [0, 0, -60] }, 'out'),
      ],
    },
    thrown: {
      name: 'thrown', len: 30, blend: 0, keys: [
        K(0, { root: [0, -.05, 0], hips: [0, -10, 14], chest: [0, 10, 20], head: [0, 0, 20], armR: [-40, -20, 40], foreR: [0, 0, 60], armL: [40, 18, 50], foreL: [0, 0, 60] }),
        K(12, { ik: [0, 1], hips: [0, -10, -30], chest: [0, 10, -30], head: [0, 0, -10], thighR: [0, 0, 50], shinR: [0, 0, -80], squash: [.9] }, 'snap'),
        K(24, { ik: [0, 0], hips: [0, -10, 40], chest: [0, 10, 20], squash: [1] }),
        K(30, { hips: [0, -10, 60] }),
      ],
    },
    stagger: {
      name: 'stagger', len: 32, blend: 1, keys: [
        K(0, { root: [-.1, -.08, 0], hips: [0, -50, 16], chest: [0, -40, 24], head: [0, 40, 30], armR: [-60, -20, 120], foreR: [0, 0, 30], armL: [60, 18, 130], foreL: [0, 0, 30] }),
        K(8, { root: [-.12, -.1, 0], chest: [0, -44, 28] }, 'out'),
        K(32, { root: [-.06, -.12, 0], chest: [0, -24, 10], armR: [-30, -20, 80], armL: [30, 18, 90] }, 'io'),
      ],
    },
    burst: {
      name: 'burst', len: 34, blend: 0, keys: [
        K(0, { root: [0, -.2, 0], squash: [.86], chest: [0, -10, -30], armR: [-10, -30, 20], foreR: [0, 0, 130], armL: [10, 30, 20], foreL: [0, 0, 130] }),
        K(6, { root: [0, .02, 0], squash: [1.12], hips: [0, -30, 6], chest: [0, -10, 18], head: [0, 20, -20], armR: [-80, -20, 120], foreR: [0, 0, 10], armL: [80, 18, 130], foreL: [0, 0, 10], fist: [0, 0] }, 'snap'),
        K(20, { squash: [1] }),
        K(34, { fist: [1, 1] }, 'io'),
      ],
    },
    techThrow: {
      name: 'techThrow', len: 20, blend: 1, keys: [
        K(0, { root: [-.06, -.12, 0], chest: [0, -30, 10], armR: [-40, -40, 80], foreR: [0, 0, 40], armL: [40, 40, 90], foreL: [0, 0, 40], fist: [0, 0] }),
        K(20, { fist: [1, 1] }, 'io'),
      ],
    },
    ko: {
      name: 'ko', len: 60, blend: 4, keys: [
        K(0, lying),
        K(60, { ...lying, head: [0, 30, -20], armL: [60, 18, 40] }, 'io'),
      ],
    },
    lose: {
      name: 'lose', len: 60, blend: 8, keys: [
        K(0, { root: [-.03, -.3, 0], hips: [0, -30, -20], chest: [0, -20, -30], head: [0, 20, 30], armR: [-10, -20, 10], foreR: [0, 0, 20], armL: [10, 18, 20], foreL: [0, 0, 30] }),
        K(60, { root: [-.03, -.32, 0], chest: [0, -20, -32] }),
      ],
    },
  }
}
