import type { CharacterData, Hit, Move } from './types'

// Données de frappe de VOLTA. Les boîtes sont relatives au centre au sol,
// x vers l'avant. Les images clés de l'animation suivent ces valeurs.
const h = (o: Partial<Hit> & Pick<Hit, 'at' | 'len' | 'box' | 'dmg' | 'weight'>): Hit => ({
  hitstun: 16, blockstun: 11, hitstop: 8, push: .05, guard: 'mid', juggle: 1, ...o,
})

const moves: Record<string, Move> = {
  L: {
    id: 'L', anim: 'jab', kind: 'normal', rank: 1, total: 17, cancel: ['chain', 'special', 'super'],
    hits: [h({ at: 5, len: 3, box: { x: .32, y: 1.18, w: .52, h: .26 }, dmg: 40, hitstun: 15, blockstun: 10, hitstop: 7, push: .045, weight: 0, meter: 6, air: [.02, .1] })],
  },
  L2: {
    id: 'L2', anim: 'cross', kind: 'normal', rank: 1.5, total: 21, cancel: ['chain', 'special', 'super'], move: [[1, .03], [7, 0]],
    hits: [h({ at: 6, len: 3, box: { x: .3, y: 1.15, w: .6, h: .28 }, dmg: 45, hitstun: 17, blockstun: 11, hitstop: 8, push: .05, weight: 0, meter: 7, air: [.02, .11] })],
  },
  '2L': {
    id: '2L', anim: 'lowJab', kind: 'normal', rank: 1, total: 18, crouch: true, cancel: ['chain', 'special', 'super'],
    hits: [h({ at: 5, len: 3, box: { x: .3, y: .25, w: .5, h: .3 }, dmg: 32, guard: 'low', hitstun: 14, blockstun: 10, hitstop: 7, push: .045, weight: 0, meter: 5 })],
  },
  M: {
    id: 'M', anim: 'body', kind: 'normal', rank: 2, total: 27, cancel: ['chain', 'special', 'super'], move: [[1, .05], [6, .02], [10, 0]],
    hits: [h({ at: 8, len: 3, box: { x: .35, y: .9, w: .72, h: .38 }, dmg: 70, hitstun: 20, blockstun: 14, hitstop: 10, push: .06, weight: 1, meter: 10, air: [.03, .12] })],
  },
  '2M': {
    id: '2M', anim: 'lowKick', kind: 'normal', rank: 2, total: 28, crouch: true, cancel: ['chain', 'special', 'super'],
    hits: [h({ at: 9, len: 3, box: { x: .3, y: .02, w: .8, h: .28 }, dmg: 62, guard: 'low', hitstun: 19, blockstun: 13, hitstop: 9, push: .055, weight: 1, meter: 9 })],
  },
  '6M': {
    id: '6M', anim: 'overhead', kind: 'normal', rank: 2, total: 42, cancel: ['special', 'super'], move: [[4, .05], [18, .01], [22, 0]],
    hits: [h({ at: 20, len: 3, box: { x: .3, y: .8, w: .65, h: .7 }, dmg: 80, guard: 'high', hitstun: 22, blockstun: 14, hitstop: 11, push: .05, weight: 1, meter: 12 })],
  },
  H: {
    id: 'H', anim: 'hook', kind: 'normal', rank: 3, total: 37, cancel: ['chain', 'special', 'super'], move: [[3, .04], [12, .015], [16, 0]],
    hits: [h({ at: 12, len: 4, box: { x: .3, y: .95, w: .8, h: .5 }, dmg: 105, hitstun: 24, blockstun: 17, hitstop: 12, push: .055, weight: 2, meter: 15, air: [.05, .13] })],
  },
  '2H': {
    id: '2H', anim: 'launcher', kind: 'normal', rank: 4, total: 40, jumpCancel: true, cancel: ['special', 'super'], move: [[2, .03], [10, 0]],
    hits: [h({ at: 10, len: 5, box: { x: .2, y: .9, w: .62, h: 1.1 }, dmg: 90, hitstun: 30, blockstun: 16, hitstop: 12, push: .04, weight: 2, meter: 15, launch: [.018, .19], air: [.02, .17], juggle: 2 })],
  },
  jL: {
    id: 'jL', anim: 'jL', kind: 'normal', rank: 1, total: 20, air: true, cancel: ['chain', 'special'], landing: 3,
    hits: [h({ at: 5, len: 5, box: { x: .25, y: .55, w: .55, h: .45 }, dmg: 40, guard: 'high', hitstun: 16, blockstun: 10, hitstop: 7, push: .04, weight: 0, meter: 6, air: [.015, .09] })],
  },
  jM: {
    id: 'jM', anim: 'jM', kind: 'normal', rank: 2, total: 26, air: true, cancel: ['chain', 'special'], landing: 4,
    hits: [h({ at: 7, len: 4, box: { x: .25, y: .4, w: .7, h: .5 }, dmg: 62, guard: 'high', hitstun: 18, blockstun: 12, hitstop: 9, push: .05, weight: 1, meter: 9, air: [.02, .1] })],
  },
  jH: {
    id: 'jH', anim: 'jH', kind: 'normal', rank: 3, total: 34, air: true, cancel: ['special'], landing: 6,
    hits: [h({ at: 9, len: 4, box: { x: .15, y: .1, w: .75, h: .7 }, dmg: 85, guard: 'high', hitstun: 22, blockstun: 14, hitstop: 12, push: .06, weight: 2, meter: 13, air: [.03, -.26], spike: true })],
  },
  throw: {
    id: 'throw', anim: 'throw', kind: 'throw', total: 32,
    hits: [h({ at: 4, len: 2, box: { x: .2, y: .4, w: .55, h: 1 }, dmg: 120, guard: 'throw', hitstun: 0, blockstun: 0, hitstop: 4, push: 0, weight: 2, knockdown: true })],
  },
  parry: { id: 'parry', anim: 'parry', kind: 'parry', total: 30, hits: [] },
  S1: {
    id: 'S1', anim: 'rush', kind: 'special', total: 48, cancel: ['super'], move: [[3, .2], [14, .19], [19, .03], [24, 0]],
    hits: [h({ at: 13, len: 6, box: { x: .25, y: .85, w: .7, h: .55 }, dmg: 110, hitstun: 30, blockstun: 18, hitstop: 13, push: .08, weight: 2, meter: 20, launch: [.11, .1], air: [.1, .1], knockdown: true, juggle: 2, wall: true })],
  },
  S2: {
    id: 'S2', anim: 'rising', kind: 'special', total: 54, invuln: [1, 8], move: [[2, .05], [12, .01]],
    hits: [h({ at: 5, len: 8, box: { x: .15, y: .6, w: .6, h: 1.7 }, dmg: 125, hitstun: 32, blockstun: 16, hitstop: 13, push: .04, weight: 2, meter: 20, launch: [.022, .2], air: [.022, .19], juggle: 3 })],
  },
  '2S1': {
    id: '2S1', anim: 'spark', kind: 'special', total: 46, cancel: ['super'],
    hits: [],
    shot: { at: 15, speed: .12, life: 70, anim: 'spark', hit: h({ at: 0, len: 999, box: { x: -.2, y: .3, w: .4, h: .45 }, dmg: 65, guard: 'low', hitstun: 22, blockstun: 14, hitstop: 9, push: .05, weight: 1, meter: 10 }) },
  },
  jS1: {
    id: 'jS1', anim: 'dive', kind: 'special', total: 44, air: true, landing: 14, cancel: ['super'], move: [[1, 0, 0], [6, .17, -.17]],
    hits: [h({ at: 7, len: 20, box: { x: .1, y: .0, w: .6, h: .8 }, dmg: 90, guard: 'high', hitstun: 24, blockstun: 15, hitstop: 12, push: .06, weight: 2, meter: 15, air: [.04, -.24], spike: true })],
  },
  super: {
    id: 'super', anim: 'super', kind: 'super', total: 96, cost: 100, invuln: [1, 14], cinematic: 30, move: [[14, .16], [20, .02], [50, .01], [56, .0]],
    hits: [
      ...[16, 22, 28, 34, 40].map(at => h({ at, len: 3, box: { x: .2, y: .8, w: .75, h: .7 }, dmg: 32, hitstun: 30, blockstun: 12, hitstop: 5, push: .012, weight: 1, juggle: 0, air: [.012, .05] })),
      h({ at: 50, len: 5, box: { x: .15, y: .7, w: .75, h: 1.3 }, dmg: 170, hitstun: 50, blockstun: 18, hitstop: 18, push: .05, weight: 3, launch: [.03, .22], air: [.03, .22], juggle: 0, knockdown: true }),
    ],
  },
  ultimate: {
    id: 'ultimate', anim: 'ultimate', kind: 'ultimate', total: 150, cost: 200, invuln: [1, 40], cinematic: 40, move: [[10, .22], [22, .01], [26, 0]],
    hits: [
      h({ at: 18, len: 6, box: { x: .2, y: .6, w: .8, h: 1.2 }, dmg: 60, hitstun: 90, blockstun: 20, hitstop: 14, push: .0, weight: 3, launch: [0, .24], air: [0, .24], juggle: 0 }),
      ...[46, 56, 66].map(at => h({ at, len: 4, box: { x: -.4, y: -1, w: 1.6, h: 6 }, dmg: 45, hitstun: 90, blockstun: 0, hitstop: 8, push: 0, weight: 2, guard: 'unblockable', juggle: 0, air: [0, .1] })),
      h({ at: 96, len: 6, box: { x: -.6, y: -1, w: 2, h: 6 }, dmg: 230, hitstun: 60, blockstun: 0, hitstop: 24, push: 0, weight: 3, guard: 'unblockable', juggle: 0, air: [.06, -.3], knockdown: true }),
    ],
  },
}

export const voltaData: CharacterData = {
  id: 'volta', hp: 1000, walkF: .042, walkB: .033, height: 1.72, width: .26,
  dash: { len: 16, speed: .15 }, backdash: { len: 20, speed: .12, invuln: 8 },
  jump: { squat: 4, vy: .168, vx: .058, superVy: .215 },
  moves,
  table: [
    { btn: 'L', air: true, move: 'jL' }, { btn: 'M', air: true, move: 'jM' }, { btn: 'H', air: true, move: 'jH' },
    { btn: 'S1', air: true, move: 'jS1' }, { btn: 'S2', air: true, move: 'jS1' },
    { btn: 'L', dir: 'down', move: '2L' }, { btn: 'M', dir: 'down', move: '2M' }, { btn: 'H', dir: 'down', move: '2H' },
    { btn: 'M', dir: 'fwd', move: '6M' }, { btn: 'S1', dir: 'down', move: '2S1' },
    { btn: 'L', move: 'L' }, { btn: 'M', move: 'M' }, { btn: 'H', move: 'H' }, { btn: 'S1', move: 'S1' }, { btn: 'S2', move: 'S2' },
  ],
}
