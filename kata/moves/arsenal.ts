// Arsenal du mannequin : sept attaques et une réaction originales, plus amples que les coups de base.
// Chacune tient en trois images fortes : un armé qui annonce, un impact tendu, une récupération qui se lit.
import { HAND, type Arm, type Pose, type V3 } from '../src/pose.ts'
import { attach, extend, extendLeg, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

const rad = Math.PI / 180
/** Direction horizontale d'un angle (0 = adversaire, + = gauche du personnage), avec une part verticale. */
const vers = (yaw: number, up = .1): V3 => [Math.sin(yaw * rad), up, Math.cos(yaw * rad)]
const bras = (hand: V3, elbow: V3, palm: V3, fingers = HAND.fist, clav: [number, number] = [8, 6]): Arm => ({ space: 'world', hand, elbow, palm, clav, fingers })
const paumeAvant = [...HAND.open]

// ---------------------------------------------------------------- Revers : poing avant armé en travers du buste, puis fouetté.
const reversArme = attach(vary(garde, {
  pelvis: { pos: [-.035, .865, -.012], yaw: -62, pitch: 6, roll: 0 },
  chest: { twist: -19, bend: 15, lean: 3 },
  head: { yaw: -26, pitch: 9, roll: 4 },
  armL: bras([-.2, 1.44, .24], [.35, .25, 1], [.3, -.4, -1], HAND.fist, [14, 26]),
  armR: bras([-.36, 1.12, -.02], [-.6, -.5, -.6], [.8, -.2, .3], HAND.fist, [4, -8]),
  legR: { ...garde.legR, heel: 10 },
}), 'chest')
const reversMonde = extend(vary(garde, {
  pelvis: { pos: [-.012, .885, .02], yaw: -34, pitch: 5, roll: 0 },
  chest: { twist: -4, bend: 10, lean: -4 },
  head: { yaw: -4, pitch: 8, roll: -3 },
  armL: bras([.12, 1.47, .8], [.8, -.55, 0], [-.9, -.35, .1], HAND.fist, [14, 18]),
  armR: bras([-.42, 1.08, -.1], [-.5, -.3, -.9], [.8, -.2, .3], HAND.fist, [2, -12]),
  legR: { ...garde.legR, heel: 24 },
}), 'L', .975)
const reversImpact = attach(reversMonde, 'chest')
const reversTenue = vary(reversImpact, { armL: reversMonde.armL, pelvis: { pos: [-.008, .883, .03], yaw: -31, pitch: 5, roll: 0 }, chest: { twist: -2.5, bend: 10, lean: -4.5 } })
export const revers: Move = {
  name: 'revers',
  data: { startup: 9, active: 3, recovery: 17, limb: 'armL', power: true },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: reversArme, label: 'armé', ease: 'sine' },
    { f: 9, pose: reversImpact, label: 'impact', ease: { armL: late(1.15), pelvis: lead(1.3), chest: lead(1.12), head: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 11, pose: reversTenue, label: 'tenue', ease: 'out' },
    { f: 29, pose: garde, label: 'garde', ease: 'sine', shift: { armL: -3 } },
  ],
}

// ---------------------------------------------------------------- Percée : grande fente, main arrière en pique, plantée au plexus.
const perceeArme = attach(vary(garde, {
  pelvis: { pos: [-.05, .8, -.02], yaw: -60, pitch: 6, roll: 0 },
  chest: { twist: -18, bend: 14, lean: 2 },
  head: { yaw: -24, pitch: 6, roll: 0 },
  armL: bras([.06, 1.28, .5], [.5, -1, 0], [-.6, -.7, .3], HAND.knife, [8, 16]),
  armR: bras([-.42, 1.12, -.28], [-.5, .1, -1], [.6, -.4, .6], HAND.knife, [6, -20]),
  legR: { ...garde.legR, heel: 8 },
}), 'chest')
const perceeMonde = extend(vary(garde, {
  pelvis: { pos: [-.005, .75, .13], yaw: -6, pitch: 12, roll: 0 },
  chest: { twist: 28, bend: 12, lean: 2 },
  head: { yaw: 0, pitch: 4, roll: 0 },
  armR: bras([-.02, 1.2, 1.02], [-.7, -.6, 0], [1, -.1, 0], HAND.knife, [14, 28]),
  armL: bras([.36, 1.12, .04], [.6, -.2, -.9], [-.8, -.2, .3], HAND.fist, [4, -10]),
  legL: { ...garde.legL, ball: [.13, 0, .55], yaw: -4, knee: [.2, .1, 1] },
  legR: { ...garde.legR, yaw: -20, heel: 46, knee: [-.4, .1, .9] },
}), 'R', .98)
const perceeImpact = attach(perceeMonde, 'chest')
const perceeTenue = vary(perceeImpact, { armR: perceeMonde.armR, pelvis: { pos: [-.004, .745, .142], yaw: -4, pitch: 12.5, roll: 0 }, chest: { twist: 28, bend: 13, lean: 2 }, legR: { ...perceeImpact.legR, heel: 49 } })
const perceeRepli = attach(vary(garde, {
  pelvis: { pos: [-.03, .84, .06], yaw: -26, pitch: 8, roll: 0 },
  chest: { twist: 4, bend: 14, lean: 0 },
  legR: { ...garde.legR, yaw: -36, heel: 26 },
  armR: bras([-.17, 1.2, .5], [-.6, -1, -.2], [.8, -.5, .3], HAND.relaxed, [8, 10]),
  armL: bras([.24, 1.26, .26], [.5, -1, -.4], [-1, -.1, 0], HAND.fist, [8, 2]),
}), 'chest')
export const percee: Move = {
  name: 'percee',
  data: { startup: 15, active: 4, recovery: 23, limb: 'armR', power: true, range: .7 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: perceeArme, label: 'armé', ease: 'sine' },
    { f: 15, pose: perceeImpact, label: 'impact', ease: { armR: late(1.5), pelvis: lead(1.12), chest: lead(1.06), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.1) }, lift: { legL: .09 } },
    { f: 18, pose: perceeTenue, label: 'tenue', ease: 'out' },
    { f: 30, pose: perceeRepli, label: 'repli', ease: 'sine', lift: { legL: .07 }, shift: { armR: -1 } },
    { f: 42, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// ---------------------------------------------------------------- Pointe : coup de pied latéral de la jambe avant, en piston.
const pointeArme = attach(vary(garde, {
  pelvis: { pos: [-.12, .9, -.16], yaw: -78, pitch: 0, roll: 6 },
  chest: { twist: 2, bend: 12, lean: -4 },
  head: { yaw: -14, pitch: 8, roll: 0 },
  armL: bras([.02, 1.25, .3], [.4, -1, .1], [-1, -.2, 0], HAND.fist, [8, 8]),
  armR: bras([-.28, 1.3, .02], [-.7, -.8, -.2], [.8, 0, .4], HAND.fist, [8, 4]),
  legL: { ball: [.0, .62, .3], yaw: -60, heel: 10, roll: 10, knee: [-.1, .75, .65] },
  legR: { ...garde.legR, yaw: -84, heel: 4, knee: [-.9, .1, .35] },
}), 'chest')
const pointeImpact = extendLeg(attach(vary(garde, {
  pelvis: { pos: [-.1, .92, -.12], yaw: -104, pitch: 2, roll: 34 },
  chest: { twist: 32, bend: 10, lean: 14 },
  head: { yaw: -30, pitch: 4, roll: 10 },
  armL: bras([-.02, 1.22, .22], [.2, -.9, .4], [-1, -.2, 0], HAND.fist, [4, 4]),
  armR: bras([-.42, 1.3, -.36], [-.5, -.7, -.5], [.6, -.2, .5], HAND.fist, [6, -6]),
  legL: { ball: [-.1, 1.3, .84], yaw: -86, heel: 6, roll: 66, toe: -8, knee: [-.7, .5, .2] },
  legR: { ...garde.legR, yaw: -118, heel: 5, knee: [-.9, .1, -.1] },
}), 'chest'), 'L', .985)
const pointeTenue = vary(pointeImpact, { pelvis: { ...pointeImpact.pelvis, yaw: -107, roll: 35 } })
const pointeRepli = attach(vary(garde, {
  pelvis: { pos: [-.09, .9, -.1], yaw: -70, pitch: 2, roll: 5 },
  chest: { twist: 0, bend: 12, lean: -2 },
  legL: { ball: [.03, .5, .3], yaw: -44, heel: 14, roll: 6, knee: [0, .7, .7] },
  legR: { ...garde.legR, yaw: -76, heel: 6, knee: [-.9, .1, .4] },
}), 'chest')
export const pointe: Move = {
  name: 'pointe',
  data: { startup: 14, active: 4, recovery: 22, limb: 'legL' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 9, pose: pointeArme, label: 'armé', ease: 'sine', lift: { legL: .05 } },
    { f: 14, pose: pointeImpact, label: 'impact', ease: { legL: late(1.05), pelvis: lead(1.12), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: lead(1.15) } },
    { f: 17, pose: pointeTenue, label: 'tenue', ease: 'out' },
    { f: 26, pose: pointeRepli, label: 'repli', ease: 'sine' },
    { f: 40, pose: garde, label: 'garde', ease: 'sine', lift: { legL: .05 } },
  ],
}

// ---------------------------------------------------------------- Couperet : la jambe arrière monte tendue à hauteur de tête, puis le talon tombe.
const couperetAppel = attach(vary(garde, {
  pelvis: { pos: [.02, .815, .07], yaw: -28, pitch: 8, roll: 0 },
  chest: { twist: -8, bend: 16, lean: 0 },
  head: { yaw: -6, pitch: 6, roll: 0 },
  legR: { ...garde.legR, yaw: -30, heel: 46, knee: [-.5, .1, .8] },
}), 'chest')
const couperetMonte = attach(vary(garde, {
  pelvis: { pos: [.055, .93, .165], yaw: -14, pitch: -23, roll: 8 },
  chest: { twist: -9, bend: -8, lean: 5 },
  head: { yaw: -3, pitch: 5, roll: 0 },
  armL: bras([.36, 1.3, .36], [.7, -.7, -.3], [-.6, -.7, .2], HAND.fist, [6, 4]),
  armR: bras([-.36, 1.2, .06], [-.7, -.6, -.5], [.6, -.6, .3], HAND.fist, [4, -4]),
  legL: { ...garde.legL, yaw: 4, heel: 6, knee: [.3, .1, 1] },
  legR: { ball: [-.45, .66, .56], yaw: -10, heel: 8, knee: [-.3, 1, .25] },
}), 'chest')
const couperetHaut = extendLeg(attach(vary(garde, {
  pelvis: { pos: [.07, .985, .2], yaw: -2, pitch: -31, roll: 7 },
  chest: { twist: -10, bend: -14, lean: 5 },
  head: { yaw: 0, pitch: 2, roll: 0 },
  armL: bras([.42, 1.22, .3], [.7, -.6, -.3], [-.4, -.8, .3], HAND.fist, [4, 0]),
  armR: bras([-.42, 1.1, .02], [-.7, -.4, -.6], [.5, -.7, .3], HAND.fist, [2, -8]),
  legL: { ...garde.legL, yaw: 14, heel: 14, knee: [.35, .1, 1] },
  legR: { ball: [-.55, 1.62, .84], yaw: -2, heel: -58, toe: 0, knee: [-.35, .55, -.75] },
}), 'chest'), 'R', .985)
const couperetImpact = extendLeg(attach(vary(garde, {
  pelvis: { pos: [.06, .92, .2], yaw: 4, pitch: 2, roll: -4 },
  chest: { twist: -8, bend: 22, lean: 0 },
  head: { yaw: 0, pitch: 8, roll: 0 },
  armL: bras([.4, 1.05, .1], [.7, -.3, -.8], [-.5, -.7, .2], HAND.fist, [4, -8]),
  armR: bras([-.38, 1.0, .1], [-.7, -.3, -.8], [.5, -.7, .2], HAND.fist, [2, -8]),
  legL: { ...garde.legL, yaw: 20, heel: 4, knee: [.4, .1, 1] },
  legR: { ball: [-.08, 1.02, 1.1], yaw: 0, heel: -42, toe: 0, knee: [-.15, 1, -.1] },
}), 'chest'), 'R', .95)
const couperetTenue = vary(couperetImpact, { pelvis: { ...couperetImpact.pelvis, pos: [.06, .912, .206] }, chest: { twist: -8, bend: 28, lean: 0 } })
const couperetPose = attach(vary(garde, {
  pelvis: { pos: [.02, .87, .12], yaw: -14, pitch: 8, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 0 },
  legL: { ...garde.legL, yaw: 10, heel: 6 },
  legR: { ball: [-.22, .28, .34], yaw: -16, heel: 10, knee: [-.35, .5, .8] },
}), 'chest')
export const couperet: Move = {
  name: 'couperet',
  data: { startup: 25, active: 4, recovery: 28, limb: 'legR' },
  pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: couperetAppel, label: 'appel', ease: 'sine' },
    { f: 14, pose: couperetMonte, label: 'montée', offBalance: true, ease: 'sine' },
    { f: 21, pose: couperetHaut, label: 'sommet', offBalance: true, ease: { legR: 'sine', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' } },
    { f: 25, pose: couperetImpact, label: 'impact', offBalance: true, ease: { legR: 'in', pelvis: lead(1.1), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' } },
    { f: 28, pose: couperetTenue, label: 'tenue', offBalance: true, ease: 'out' },
    { f: 41, pose: couperetPose, label: 'repli', offBalance: true, ease: 'sine' },
    { f: 57, pose: garde, label: 'garde', ease: 'sine', lift: { legR: .05 } },
  ],
}

// ---------------------------------------------------------------- Vrille : saut, tour complet par le dos, talon arrière fauché à hauteur de tête.
const tour = (yaw: number, y: number, z: number, extra: Parameters<typeof vary>[1]): Pose => vary(garde, { pelvis: { pos: [0, y, z], yaw, pitch: 4, roll: 0 }, ...extra })
const vrilleTasse = attach(vary(garde, {
  pelvis: { pos: [-.03, .74, .02], yaw: -64, pitch: 12, roll: 0 },
  chest: { twist: 20, bend: 22, lean: 0 },
  head: { yaw: -10, pitch: 4, roll: 0 },
  armL: bras([.17, 1.2, .37], [.4, -1, -.2], [-1, -.3, -.2], HAND.fist, [6, 8]),
  armR: bras([-.2, 1.08, .34], [-.8, -.5, -.2], [.6, -.7, 0], HAND.fist, [2, 6]),
  legL: { ...garde.legL, yaw: -20, knee: [0, .1, 1] }, legR: { ...garde.legR, heel: 24 },
}), 'chest')
const serre: Partial<Pose> = { armL: { ...garde.armL }, armR: { ...garde.armR } }
const vrilleEnvol = tour(-160, 1.08, .06, {
  ...serre, chest: { twist: -24, bend: 10, lean: 0 }, head: { yaw: -206, pitch: 6, roll: 0 },
  legL: { ball: [.02, .32, .12], yaw: -150, heel: 44, knee: vers(-150, .5) },
  legR: { ball: [.2, .62, .1], yaw: -170, heel: 50, knee: vers(-230, .6) },
} as any)
const vrillePousse = tour(-108, .96, .04, {
  ...serre, chest: { twist: -8, bend: 14, lean: 0 }, head: { yaw: -92, pitch: 5, roll: 0 },
  legL: { ball: [.13, .0, .31], yaw: -86, heel: 46, knee: vers(-86, .2) },
  legR: { ball: [-.14, .16, -.2], yaw: -118, heel: 58, knee: vers(-112, .4) },
} as any)
const vrilleImpact = extendLeg(tour(-262, 1.2, .1, {
  ...serre, pelvis: { pos: [0, 1.2, .1], yaw: -262, pitch: 4, roll: -34 }, chest: { twist: -22, bend: 6, lean: -10 }, head: { yaw: -334, pitch: 6, roll: 0 },
  legL: { ball: [-.02, .56, -.06], yaw: -262, heel: 48, knee: vers(-250, .5) },
  legR: { ball: [.04, 1.52, 1.0], yaw: -272, heel: 4, roll: -62, toe: 0, knee: vers(-262, .5) },
} as any), 'R', .965)
const vrilleTenue = vary(vrilleImpact, { pelvis: { ...vrilleImpact.pelvis, yaw: -270, pos: [0, 1.19, .1] } })
const vrilleChute = tour(-366, 1.0, .06, {
  ...serre, chest: { twist: -12, bend: 5, lean: 0 }, head: { yaw: -364, pitch: 8, roll: 0 },
  legL: { ball: [.13, .14, .26], yaw: -362, heel: 30, knee: vers(-355, .3) },
  legR: { ball: [-.24, .2, -.02], yaw: -376, heel: 34, knee: vers(-388, .3) },
} as any)
const pied = (l: typeof garde.legL, d: number, heel = l.heel) => ({ ...l, yaw: l.yaw - 360, heel, ball: [l.ball[0], d, l.ball[2]] as V3 })
const vrilleSol = tour(-400, .76, .02, {
  ...serre, pelvis: { pos: [-.03, .76, .02], yaw: -400, pitch: 10, roll: 0 }, chest: { twist: -6, bend: 22, lean: 0 }, head: { yaw: -368, pitch: 6, roll: 0 },
  legL: pied(garde.legL, 0), legR: pied(garde.legR, 0, 20),
} as any)
const vrilleFin = vary(garde, { pelvis: { ...garde.pelvis, yaw: -400 }, head: { ...garde.head, yaw: -368 }, legL: pied(garde.legL, 0), legR: pied(garde.legR, 0) })
export const vrille: Move = {
  name: 'vrille', air: [10, 37], spin: [9, 25], pivots: ['legL', 'legR'],
  data: { startup: 22, active: 4, recovery: 28, limb: 'legR' },
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: vrilleTasse, label: 'armé', ease: 'sine' },
    { f: 11, pose: vrillePousse, label: 'poussée', ease: { pelvis: 'in', chest: 'sine', head: 'in', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 15, pose: vrilleEnvol, label: 'envol', ease: { pelvis: 'linear', chest: 'sine', head: 'linear', armL: 'sine', armR: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 22, pose: vrilleImpact, label: 'impact', ease: { pelvis: 'linear', chest: 'sine', head: 'linear', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 25, pose: vrilleTenue, label: 'tenue', ease: 'linear' },
    { f: 35, pose: vrilleChute, label: 'descente', ease: 'sine' },
    { f: 40, pose: vrilleSol, label: 'réception', ease: { pelvis: 'out', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 54, pose: vrilleFin, label: 'garde', ease: 'sine' },
  ],
}

// ---------------------------------------------------------------- Faille (spécial) : le genou monte, le pied fend le sol, les deux poings s'abattent.
const failleArme = attach(vary(garde, {
  pelvis: { pos: [-.12, .97, -.14], yaw: -34, pitch: -9, roll: 4 },
  chest: { twist: -4, bend: -3, lean: 0 },
  head: { yaw: -8, pitch: 10, roll: 0 },
  armL: bras([.26, 1.74, .06], [.9, .3, .2], [-.6, .2, .6], HAND.fist, [30, 4]),
  armR: bras([-.44, 1.66, -.2], [-.9, .3, .1], [.6, .2, .6], HAND.fist, [30, -4]),
  legL: { ball: [.09, .7, .26], yaw: -8, heel: 14, knee: [.2, .8, .75] },
  legR: { ...garde.legR, yaw: -56, heel: 10, knee: [-.8, .1, .6] },
}), 'chest')
const failleImpact = attach(vary(garde, {
  pelvis: { pos: [-.04, .64, .1], yaw: -22, pitch: 18, roll: 0 },
  chest: { twist: -4, bend: 34, lean: 0 },
  head: { yaw: -4, pitch: 0, roll: 0 },
  armL: bras([.4, .62, .42], [.8, .3, -.5], [-.7, -.3, -.2], HAND.fist, [-6, 8]),
  armR: bras([-.36, .56, .36], [-.8, .3, -.5], [.7, -.3, -.2], HAND.fist, [-6, 8]),
  legL: { ball: [.15, 0, .52], yaw: 4, heel: 0, knee: [.5, .1, 1] },
  legR: { ...garde.legR, yaw: -52, heel: 22, knee: [-.85, .1, .55] },
}), 'chest')
const failleTenue = vary(failleImpact, { pelvis: { ...failleImpact.pelvis, pos: [-.04, .615, .1], pitch: 20 }, chest: { twist: -4, bend: 38, lean: 0 } })
const failleRepli = attach(vary(garde, {
  pelvis: { pos: [-.03, .82, .03], yaw: -34, pitch: 9, roll: 0 },
  chest: { twist: -4, bend: 20, lean: 0 },
}), 'chest')
export const faille: Move = {
  name: 'faille',
  data: { startup: 22, active: 5, recovery: 30, limb: 'legL' },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 14, pose: failleArme, label: 'armé', ease: { legL: u => (.5 - .5 * Math.cos(Math.PI * u)) ** 1.7, pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, lift: { legL: .05 } },
    { f: 16, pose: vary(failleArme, { pelvis: { ...failleArme.pelvis, pos: [-.115, .98, -.12] } }), label: 'suspens', ease: 'sine' },
    { f: 22, pose: failleImpact, label: 'impact', ease: { legL: 'in', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' } },
    { f: 26, pose: failleTenue, label: 'tenue', ease: 'out' },
    { f: 40, pose: failleRepli, label: 'repli', ease: 'sine', lift: { legL: .06 } },
    { f: 57, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// ---------------------------------------------------------------- Archer (super) : deux paumes rapides, le corps se bande comme un arc, puis tout part.
const ar1M = extend(vary(garde, {
  pelvis: { pos: [-.012, .87, .03], yaw: -52, pitch: 7, roll: 0 }, chest: { twist: -16, bend: 14, lean: -2 }, head: { yaw: -6, pitch: 9, roll: 0 },
  armL: { ...bras([.02, 1.36, .76], [.6, -.75, 0], [-.1, .15, 1], paumeAvant, [12, 24]), fwd: [0, .5, .87] },
  armR: bras([-.26, 1.2, -.02], [-.6, -.6, -.7], [.6, -.6, .3], HAND.claw, [4, -8]),
}), 'L', .96)
const ar1 = attach(ar1M, 'chest', 'R')
const ar2M = extend(vary(garde, {
  pelvis: { pos: [-.018, .88, .035], yaw: -8, pitch: 7, roll: 0 }, chest: { twist: 22, bend: 13, lean: 2 }, head: { yaw: 2, pitch: 8, roll: 0 },
  armR: { ...bras([-.02, 1.3, .8], [-.6, -.75, 0], [.1, .15, 1], paumeAvant, [12, 24]), fwd: [0, .5, .87] },
  armL: bras([.24, 1.2, .12], [.6, -.6, -.7], [-.6, -.6, .3], HAND.claw, [4, -8]), legR: { ...garde.legR, yaw: -20, heel: 38 },
}), 'R', .96)
const ar2 = attach(ar2M, 'chest', 'L')
const arcBande = attach(vary(garde, {
  pelvis: { pos: [-.07, .76, -.05], yaw: -66, pitch: 2, roll: 0 },
  chest: { twist: -12, bend: 6, lean: -6 },
  head: { yaw: -26, pitch: 6, roll: 0 },
  armL: bras([.06, 1.42, .58], [.6, -.8, 0], [-.6, -.3, .7], HAND.knife, [10, 14]),
  armR: bras([-.3, 1.46, -.3], [-.35, .45, -1], [.5, -.8, .1], HAND.claw, [16, -22]),
  legR: { ...garde.legR, ball: [-.21, 0, -.25], yaw: -64, heel: 6, knee: [-.95, .1, .2] },
}), 'chest')
const arcBande2 = vary(arcBande, { pelvis: { ...arcBande.pelvis, pos: [-.075, .735, -.06], yaw: -69 }, chest: { twist: -14, bend: 5, lean: -7 } })
const arcMonde = extend(vary(garde, {
  pelvis: { pos: [-.01, .76, .12], yaw: 0, pitch: 12, roll: 0 },
  chest: { twist: 32, bend: 12, lean: 2 },
  head: { yaw: 2, pitch: 5, roll: 0 },
  armR: bras([-.03, 1.36, 1.0], [-.6, -.75, 0], [.2, -1, 0], HAND.fist, [16, 28]),
  armL: bras([.4, 1.2, -.12], [.6, .1, -1], [-.7, -.4, .3], HAND.fist, [6, -16]),
  legR: { ...garde.legR, yaw: -14, heel: 50, knee: [-.35, .1, .9] },
}), 'R', .985)
const arcImpact = attach(arcMonde, 'chest')
const arcTenue = vary(arcImpact, { armR: arcMonde.armR, pelvis: { ...arcImpact.pelvis, pos: [-.008, .755, .138], yaw: 2 }, chest: { twist: 33, bend: 13, lean: 2 } })
const arcSouffle = attach(vary(garde, {
  pelvis: { pos: [-.03, .83, .01], yaw: -28, pitch: 9, roll: 0 }, chest: { twist: 4, bend: 18, lean: 0 },
  armR: bras([-.2, 1.1, .46], [-.6, -1, -.2], [.5, -.8, 0], HAND.relaxed, [2, 8]), armL: bras([.24, 1.2, .3], [.6, -1, -.3], [-.8, -.4, 0], HAND.fist, [6, 4]),
}), 'chest')
export const archer: Move = {
  name: 'archer',
  data: { startup: 50, active: 5, recovery: 31, limb: 'armR', power: true, range: .7 },
  pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 8, pose: ar1, label: 'paume 1', ease: { armL: late(1.2), pelvis: lead(1.2), chest: lead(1.1), head: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 15, pose: ar2, label: 'paume 2', ease: { armR: late(1.1), pelvis: lead(1.15), chest: lead(1.1), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.15) } },
    { f: 20, pose: vary(ar2, { pelvis: { ...ar2.pelvis, yaw: -6 }, chest: { twist: 23.5, bend: 13.5, lean: 2 } }), label: 'appui', ease: 'out' },
    { f: 33, pose: arcBande, label: 'arc bandé', ease: 'sine' },
    { f: 44, pose: arcBande2, label: 'tension', ease: 'sine' },
    { f: 50, pose: arcImpact, label: 'impact', ease: { armR: late(1.25), pelvis: lead(1.12), chest: lead(1.04), head: 'sine', armL: 'sine', legL: 'sine', legR: lead(1.15) } },
    { f: 54, pose: arcTenue, label: 'tenue', ease: 'out' },
    { f: 68, pose: arcSouffle, label: 'souffle', ease: 'sine' },
    { f: 86, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// ---------------------------------------------------------------- Pliure : réaction à un coup lourd au corps. Le ventre rentre, la tête et les bras suivent en retard.
const plie = attach(vary(garde, {
  pelvis: { pos: [-.03, .8, -.12], yaw: -34, pitch: 20, roll: 0 },
  chest: { twist: -4, bend: 46, lean: 4 },
  head: { yaw: -10, pitch: 50, roll: 6 },
  armL: bras([.1, .98, .42], [.7, -.6, .1], [-.6, -.6, -.4], HAND.relaxed, [-4, 20]),
  armR: bras([-.14, .94, .26], [-.7, -.5, 0], [.5, -.4, -.7], HAND.relaxed, [-4, 18]),
  legL: { ...garde.legL, heel: 0 }, legR: { ...garde.legR, heel: 26 },
}), 'chest')
const titube = attach(vary(garde, {
  pelvis: { pos: [-.03, .81, -.08], yaw: -40, pitch: 16, roll: 0 },
  chest: { twist: -8, bend: 32, lean: 2 },
  head: { yaw: -10, pitch: 28, roll: -4 },
  armL: bras([.12, 1.08, .36], [.6, -.9, -.1], [-.8, -.4, -.3], HAND.relaxed, [0, 12]),
  armR: bras([-.18, 1.0, .18], [-.6, -.8, -.2], [.6, -.2, -.7], HAND.relaxed, [0, 10]),
}), 'chest')
export const pliure: Move = {
  name: 'pliure', react: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: plie, label: 'choc', ease: 'out', shift: { chest: 1, head: 3, armL: 2, armR: 3 } },
    { f: 22, pose: titube, label: 'titube', ease: 'sine' },
    { f: 38, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
