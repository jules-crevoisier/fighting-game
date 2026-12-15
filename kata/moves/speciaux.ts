// Projection et coups spéciaux d'Echo. Durées de src/combat-moves.ts et src/characters.
import { HAND, type Arm } from '../src/pose.ts'
import { attach, extend, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

const large = [...HAND.open]; large[12] = 15                       // main ouverte, doigts écartés
const prise = [...HAND.claw]

// --- Projection (34 images, active 5 à 7) : les deux mains partent saisir à hauteur de poitrine, le corps plonge derrière.
const saisieMonde = extend(extend(vary(garde, {
  pelvis: { pos: [.0, .86, .1], yaw: -22, pitch: 14, roll: 0 },
  chest: { twist: 6, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.13, 1.22, .76], elbow: [.7, -.6, 0], palm: [-1, -.2, .1], clav: [10, 22], fingers: prise },
  armR: { space: 'world', hand: [-.13, 1.14, .7], elbow: [-.7, -.6, 0], palm: [1, -.2, .1], clav: [10, 22], fingers: prise },
  legR: { ...garde.legR, heel: 34 },
}), 'L', .95), 'R', .93)
const saisie = attach(saisieMonde, 'chest')
const saisieTenue = vary(saisie, { armL: { fingers: HAND.fist }, armR: { fingers: HAND.fist } })
const saisieTire = attach(vary(garde, {
  pelvis: { pos: [-.03, .88, .02], yaw: -34, pitch: 9, roll: 0 },
  chest: { twist: -2, bend: 16, lean: 0 },
  armL: { space: 'world', hand: [.12, 1.27, .42], elbow: [.6, -1, -.2], palm: [-1, -.2, 0], clav: [8, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.14, 1.2, .3], elbow: [-.6, -1, -.3], palm: [1, -.2, 0], clav: [8, 6], fingers: HAND.fist },
}), 'chest')
export const throwMove: Move = {
  name: 'throw',
  data: { startup: 5, active: 3, recovery: 26, limb: 'armL' },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: saisie, label: 'saisie', ease: { armL: late(1.1), armR: 'sine', pelvis: lead(1.15), chest: lead(1.1), head: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 7, pose: saisieTenue, label: 'tenue', ease: 'out' },
    { f: 17, pose: saisieTire, label: 'ramené', ease: 'sine' },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// Main qui émet une onde : bras tendu, main ouverte dans l'axe de l'avant-bras, doigts écartés.
const emet = (side: 1 | -1, y: number, z: number, x = .03): Arm => ({ space: 'world', hand: [side * x, y, z], elbow: [side * .6, -.75, 0], palm: [-side * .5, -.85, 0], clav: [12, 24], fingers: large })
const replie = (side: 1 | -1, y = 1.22): Arm => ({ space: 'world', hand: [side * .2, y, .1], elbow: [side * .5, -.6, -.7], palm: [-side * .8, -.4, .3], clav: [6, -6], fingers: HAND.relaxed })

// --- Onde double (30 images) : une onde basse de la main avant à l'image 8, une onde haute de la main arrière à l'image 14.
const onde1M = extend(vary(garde, {
  pelvis: { pos: [-.015, .87, .03], yaw: -54, pitch: 7, roll: 0 },
  chest: { twist: -16, bend: 16, lean: -2 },
  head: { yaw: -6, pitch: 9, roll: 0 },
  armL: emet(1, 1.1, .74), armR: replie(-1),
  legR: { ...garde.legR, heel: 22 },
}), 'L', .97)
const onde1 = attach(onde1M, 'chest', 'R')
const onde1T = vary(onde1, { pelvis: { pos: [-.012, .868, .036], yaw: -55, pitch: 7, roll: 0 } })
const onde2M = extend(vary(garde, {
  pelvis: { pos: [-.02, .9, .03], yaw: -8, pitch: 6, roll: 0 },
  chest: { twist: 22, bend: 12, lean: 2 },
  head: { yaw: 2, pitch: 6, roll: 0 },
  armR: emet(-1, 1.5, .78), armL: { ...replie(1, 1.25), hand: [.17, 1.27, .36] },
  legR: { ...garde.legR, yaw: -18, heel: 38 },
}), 'R', .97)
const onde2 = attach(onde2M, 'chest', 'L')
const onde2T = vary(onde2, { pelvis: { pos: [-.018, .9, .036], yaw: -6, pitch: 6, roll: 0 }, chest: { twist: 23, bend: 12, lean: 2 } })
export const skill: Move = {
  name: 'skill',
  data: { startup: 8, active: 2, recovery: 20, limb: 'armL' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: onde1, label: 'onde basse', ease: { armL: late(1.5), pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 9, pose: onde1T, label: 'tenue', ease: 'out' },
    { f: 14, pose: onde2, label: 'onde haute', ease: { armR: late(1.3), pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.2) } },
    { f: 17, pose: onde2T, label: 'tenue', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'sine', shift: { armR: 2 } },
  ],
}

// --- Basse fréquence (43 images) : trois ondes rapides (images 8, 13, 18 : milieu, haute, milieu),
// puis le corps s'ancre et les deux mains lâchent la grande onde à l'image 23.
const bf1M = extend(vary(garde, {
  pelvis: { pos: [-.015, .87, .03], yaw: -52, pitch: 7, roll: 0 }, chest: { twist: -14, bend: 15, lean: -2 }, head: { yaw: -6, pitch: 9, roll: 0 },
  armL: emet(1, 1.15, .72), armR: replie(-1), legR: { ...garde.legR, heel: 22 },
}), 'L', .95)
const bf1 = attach(bf1M, 'chest', 'R')
const bf2M = extend(vary(garde, {
  pelvis: { pos: [-.02, .9, .03], yaw: -14, pitch: 6, roll: 0 }, chest: { twist: 18, bend: 11, lean: 2 }, head: { yaw: 2, pitch: 5, roll: 0 },
  armR: emet(-1, 1.56, .7), armL: { ...replie(1, 1.25), hand: [.17, 1.27, .34] }, legR: { ...garde.legR, yaw: -22, heel: 34 },
}), 'R', .94)
const bf2 = attach(bf2M, 'chest', 'L')
const bf3M = extend(vary(garde, {
  pelvis: { pos: [-.015, .88, .03], yaw: -50, pitch: 7, roll: 0 }, chest: { twist: -13, bend: 14, lean: -2 }, head: { yaw: -6, pitch: 8, roll: 0 },
  armL: emet(1, 1.32, .72), armR: { ...replie(-1, 1.12), hand: [-.22, 1.1, .02] }, legR: { ...garde.legR, heel: 20 },
}), 'L', .95)
const bf3 = attach(bf3M, 'chest', 'R')
const bfGrandM = extend(extend(vary(garde, {
  pelvis: { pos: [-.01, .8, .05], yaw: -12, pitch: 12, roll: 0 }, chest: { twist: 8, bend: 18, lean: 0 }, head: { yaw: 0, pitch: 4, roll: 0 },
  armL: emet(1, 1.37, .8, .06), armR: emet(-1, 1.07, .86, .05),
  legL: { ...garde.legL, knee: [.3, .1, 1] }, legR: { ...garde.legR, yaw: -30, heel: 30 },
}), 'L', .96), 'R', .98)
const bfGrandT = vary(bfGrandM, { pelvis: { pos: [-.008, .795, .058], yaw: -11, pitch: 12.5, roll: 0 } })
const bfSouffle = attach(vary(garde, {
  pelvis: { pos: [-.03, .84, -.01], yaw: -30, pitch: 9, roll: 0 }, chest: { twist: 0, bend: 17, lean: 0 },
  armL: { space: 'world', hand: [.13, 1.2, .5], elbow: [.6, -1, -.1], palm: [-.6, -.8, 0], clav: [8, 10], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.15, 1.14, .4], elbow: [-.6, -1, -.2], palm: [.6, -.8, 0], clav: [8, 8], fingers: HAND.relaxed },
}), 'chest')
export const superMove: Move = {
  name: 'super',
  data: { startup: 23, active: 3, recovery: 17, limb: 'armR' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: bf1, label: 'onde 1', ease: { armL: late(1.25), pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 13, pose: bf2, label: 'onde 2', ease: { armR: late(1.2), pelvis: lead(1.15), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.15) } },
    { f: 18, pose: bf3, label: 'onde 3', ease: { armL: 'whip', pelvis: lead(1.15), chest: lead(1.1), head: 'sine', armR: 'sine', legL: 'sine', legR: lead(1.15) } },
    { f: 23, pose: bfGrandM, label: 'grande onde', ease: { armL: late(1.2), armR: late(1.3), pelvis: lead(1.15), chest: lead(1.1), head: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 26, pose: bfGrandT, label: 'tenue', ease: 'out' },
    { f: 33, pose: bfSouffle, label: 'relâche', ease: 'sine' },
    { f: 43, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
