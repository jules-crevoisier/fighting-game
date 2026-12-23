// ILSE, dite la Murène (cible du studio, section 6) : docker, cogneuse, sèche et large d'épaules. Sa garde est une
// longue ligne oblique : poids sur la jambe arrière, hanches en avant, épaules en retrait, main avant basse et
// molle qui ondule comme la tête d'une murène, menton rentré, tête penchée. Elle ne sautille pas : elle ondule.
// Écrite pour l'instant sur le squelette de la bagarreuse, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { lead, type Move } from '../src/motion.ts'
import { serieDe } from './serie.ts'
import { reactionsDe } from './reactions.ts'

type V3 = [number, number, number]
const brut: Pose = {
  pelvis: { pos: [-.03, .855, -.05], yaw: -54, pitch: -2, roll: 0 },
  chest: { twist: -7, bend: 3, lean: 5 },
  head: { yaw: -4, pitch: 9, roll: 6 },
  armL: { space: 'world', hand: [.2, .96, .36], elbow: [.6, -.5, -.5], palm: [-.8, -.4, -.4], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.17, 1.33, .08], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ball: [.14, 0, .46], yaw: -8, heel: 0 },
  legR: { ball: [-.2, 0, -.46], yaw: -64, heel: 18 },
}
export const garde = attach(brut, 'chest')

// L'attente : une ondulation lente en huit. Le bassin glisse vers l'avant et sur le côté, les épaules partent à
// l'opposé avec un temps de retard, la tête reste sur l'adversaire, la main avant dessine une boucle molle.
const [X, Y, Z] = brut.pelvis.pos
const onde = (dx: number, dy: number, dz: number, twist: number, lean: number, main: V3, roll: number, talon = 0) => attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [X + dx, Y + dy, Z + dz], roll: 0 },
  chest: { twist: brut.chest.twist - twist, bend: brut.chest.bend + dy * -40, lean: brut.chest.lean + lean },
  head: { ...brut.head, roll: brut.head.roll + roll, yaw: brut.head.yaw },
  armL: { ...brut.armL, hand: [brut.armL.hand[0] + dx + main[0], brut.armL.hand[1] + dy + main[1], brut.armL.hand[2] + dz + main[2]] },
  armR: { ...brut.armR, hand: [brut.armR.hand[0] + dx * .8, brut.armR.hand[1] + dy, brut.armR.hand[2] + dz * .8] },
  legR: { ...brut.legR, heel: brut.legR.heel + talon },
}), 'chest')
const retard = { chest: 2, head: 4, armL: 5, armR: 3 }
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 14, pose: onde(.035, -.04, .075, 4, -7, [.03, .07, .05], -6, 14), label: 'glisse avant', ease: 'flow', shift: retard },
    { f: 28, pose: onde(.01, -.006, .03, 0, 0, [.04, -.03, .04], 0, 6), label: 'remonte', ease: 'flow', shift: retard },
    { f: 42, pose: onde(-.03, -.03, -.045, -4, 7, [-.03, -.07, 0], 6), label: 'glisse arrière', ease: 'flow', shift: retard },
    { f: 56, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
const serie = serieDe(brut, garde, { vitesse: 1.7, quart: 5, leve: .05, ondule: .045, flotte: .04, rase: true })   // elle glisse en crabe, le bassin ondule
export const { walk, back } = serie
// Elle encaisse en roulant avec le coup : grand rejet, grand recul.
export const { hitHautFort, hitVentreFort } = reactionsDe(brut, garde, { recul: .35, bas: 1.2, cambre: 1.04, visse: .6, pied: .16 })

// --- Victoire : elle ne regarde pas le perdant. Elle ramène le pied avant, lui tourne à moitié le dos, renoue les
// manches de son ciré sur ses hanches d'un coup sec, puis tient la pose : tout le poids sur une jambe, poing sur
// la hanche, coude large, l'autre bras ballant, menton levé et profil tourné à l'opposé du perdant.
const PG = (z: number, y: number, yaw: number, heel = 0) => ({ ...brut.legL, ball: [.1, y, z] as V3, yaw, heel })
const debout = (p: Partial<Pose>) => attach(vary(brut, { legL: PG(.0, 0, -70), legR: { ...brut.legR, yaw: -110, heel: 0 }, ...p }), 'chest')
const vLeve = debout({
  pelvis: { pos: [-.03, .89, -.12], yaw: -66, pitch: 0, roll: -2 }, chest: { twist: -8, bend: 1, lean: 3 }, head: { yaw: -30, pitch: 6, roll: 4 },
  armL: { space: 'world', hand: [.06, .96, .26], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.2, 1.12, -.06], elbow: [-.4, -1, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed },
  legL: PG(.24, .06, -40, 20), legR: { ...brut.legR, yaw: -80, heel: 6 },
})
const vTourne = debout({
  pelvis: { pos: [-.03, .93, -.22], yaw: -100, pitch: 0, roll: 0 }, chest: { twist: -6, bend: 2, lean: 0 }, head: { yaw: -110, pitch: 8, roll: 0 },
  armL: { space: 'world', hand: [-.16, 1.0, .0], elbow: [.2, -.4, 1], palm: [.3, .1, -1], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.2, 1.02, -.36], elbow: [.1, -.5, -1], palm: [.3, .1, 1], clav: [0, 0], fingers: HAND.relaxed },
})
const vAttrape = debout({
  pelvis: { pos: [-.03, .935, -.24], yaw: -112, pitch: 4, roll: 2 }, chest: { twist: -4, bend: 9, lean: 1 }, head: { yaw: -122, pitch: 24, roll: 2 },
  armL: { space: 'world', hand: [-.23, 1.02, -.31], elbow: [.4, -.3, 1], palm: [.4, .1, -1], clav: [0, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.19, 1.01, -.45], elbow: [-.2, -.3, -1], palm: [.2, .1, 1], clav: [0, 0], fingers: HAND.fist },
})
const vSerre = debout({
  pelvis: { pos: [-.03, .94, -.25], yaw: -114, pitch: -1, roll: 4 }, chest: { twist: -4, bend: -3, lean: -2 }, head: { yaw: -140, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [-.3, 1.03, -.2], elbow: [.2, -.1, 1], palm: [.4, .1, -1], clav: [6, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.1, 1.01, -.6], elbow: [.2, -.1, -1], palm: [.2, .1, 1], clav: [6, 0], fingers: HAND.fist },
})
const vPose = debout({
  pelvis: { pos: [-.03, .94, -.3], yaw: -118, pitch: -2, roll: 8 }, chest: { twist: -6, bend: -5, lean: -7 }, head: { yaw: -172, pitch: -12, roll: -3 },
  armL: { space: 'world', hand: [-.16, 1.03, -.17], elbow: [0, -.1, 1], palm: [.5, .3, -1], clav: [5, 0], fingers: HAND.fist },
  armR: { space: 'world', hand: [0, .88, -.56], elbow: [.4, -.4, -1], palm: [.6, 0, .6], clav: [0, -3], fingers: HAND.relaxed },
})
const vPose2 = vary(vPose, { pelvis: { ...vPose.pelvis, pos: [-.03, .933, -.3] }, chest: { twist: -6, bend: -3.4, lean: -7 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'], visage: [{ nom: 'effort', de: 50, a: 60 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.14, .03, .46], heel: 14 } }), 'chest'), label: 'décolle', ease: 'sine' },
    { f: 9, pose: vLeve, label: 'ramène le pied', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 17, pose: vary(vTourne, { pelvis: { ...vTourne.pelvis, pos: [-.03, .92, -.2], yaw: -94 }, legL: PG(.0, .025, -70, 8) }), label: 'pose le pied', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 21, pose: vTourne, label: 'se détourne', ease: 'sine', shift: { armL: 2, armR: 2, head: 2 } },
    { f: 38, pose: vAttrape, label: 'attrape les manches', ease: 'inOut', shift: { head: 2 } },
    { f: 50, pose: vAttrape, label: 'noue' },
    { f: 54, pose: vSerre, label: 'serre', ease: 'out' },
    { f: 62, pose: vSerre, label: 'serre tenu' },
    { f: 84, pose: vPose, label: 'pose', ease: 'inOut', shift: { head: 4, armR: 3 } },
    { f: 114, pose: vPose2, label: 'respire', ease: 'sine' },
    { f: 144, pose: vPose, label: 'pose', ease: 'sine' },
  ],
}

// --- Entrée : elle attend de dos à moitié, poing sur la hanche, sans un regard. Sa tête tourne enfin vers l'autre,
// elle laisse tomber le bras, glisse le pied avant et coule dans sa garde, la main avant lâchée d'un coup de poignet.
const eRegarde = vary(vPose, { head: { yaw: -70, pitch: 2, roll: 5 }, chest: { twist: -2, bend: -3, lean: -5 } })
const eLache = debout({
  pelvis: { pos: [-.03, .93, -.24], yaw: -96, pitch: 0, roll: 3 }, chest: { twist: 0, bend: 0, lean: -2 }, head: { yaw: -40, pitch: 4, roll: 5 },
  armL: { space: 'world', hand: [-.14, .9, -.02], elbow: [.3, -.4, 1], palm: [.3, .1, -1], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.06, .9, -.5], elbow: [.3, -.5, -1], palm: [.5, 0, .7], clav: [0, -2], fingers: HAND.relaxed },
})
const eGlisse = attach(vary(brut, {
  pelvis: { pos: [-.03, .86, -.08], yaw: -66, pitch: 0, roll: 0 }, chest: { twist: -4, bend: 2, lean: 2 }, head: { yaw: -14, pitch: 6, roll: 6 },
  armL: { space: 'world', hand: [.02, .98, .16], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.16, 1.12, -.14], elbow: [-.4, -1, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed },
  legL: PG(.24, .05, -30, 14), legR: { ...brut.legR, yaw: -84, heel: 0 },
}), 'chest')
const eCoule = attach(vary(brut, {
  pelvis: { pos: [-.03, .82, -.03], yaw: -54, pitch: -1, roll: 0 }, chest: { twist: -9, bend: 6, lean: 6 }, head: { yaw: -4, pitch: 11, roll: 8 },
  armL: { ...brut.armL, hand: [.22, .88, .4] }, armR: { ...brut.armR, hand: [-.17, 1.28, .1] },
}), 'chest')
export const intro: Move = {
  name: 'intro', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: vPose, label: 'attend' },
    { f: 30, pose: vPose2, label: 'respire', ease: 'sine' },
    { f: 46, pose: eRegarde, label: 'regarde enfin', ease: 'inOut' },
    { f: 60, pose: eRegarde, label: 'regard tenu' },
    { f: 76, pose: eLache, label: 'lâche la hanche', ease: 'sine', shift: { armL: 5, armR: 1, head: 2 } },
    { f: 79, pose: vary(eLache, { legL: PG(.0, .03, -70, 12) }), label: 'décolle', offBalance: true, ease: 'sine' },
    { f: 86, pose: eGlisse, label: 'glisse le pied', offBalance: true, ease: 'sine', shift: { armL: 2, armR: 3 } },
    { f: 92, pose: attach(vary(brut, { pelvis: { pos: [-.03, .835, -.03], yaw: -56, pitch: -2, roll: 0 }, legL: { ...brut.legL, ball: [.14, .025, .46], heel: 6 }, legR: { ...brut.legR, heel: 6 } }), 'chest'), label: 'pose le pied', offBalance: true, ease: 'sine', shift: { armL: 3, armR: 3, head: 2 } },
    { f: 100, pose: eCoule, label: 'coule dans la garde', ease: 'sine', shift: { armL: 4, armR: 3, head: 3 } },
    { f: 118, pose: garde, label: 'garde', ease: 'flow', shift: { armL: 4 } },
  ],
}

// --- Assaut blindé (22 / 4 / 26) : la murène qui se détend. Dès l'image 6 tout est dit : elle s'est ramassée sur la
// jambe arrière, buste vrillé loin, poing arrière parti derrière la hanche, main avant tendue vers l'autre pour
// prendre la mesure, menton rentré derrière l'épaule (c'est là qu'elle encaisse). Elle s'enfonce encore jusqu'à 18,
// puis tout part d'un seul trait oblique : le pied avant plonge, la hanche passe, le bras se déplie jusqu'au bout.
const aArme = attach(vary(brut, {
  pelvis: { pos: [-.05, .8, -.075], yaw: -64, pitch: 2, roll: -3 },
  chest: { twist: -14, bend: 10, lean: 8 },
  head: { yaw: -14, pitch: 14, roll: 8 },
  armR: { space: 'world', hand: [-.3, 1.0, -.5], elbow: [-.6, -.2, -.8], palm: [.9, -.3, .2], clav: [0, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.1, 1.26, .34], elbow: [.6, -.6, -.2], palm: [-1, -.1, -.1], clav: [6, 6], fingers: HAND.open },
  legL: { ...brut.legL, heel: 20 },
  legR: { ...brut.legR, yaw: -78, heel: 0 },
}), 'chest')
const aArme2 = attach(vary(brut, {
  pelvis: { pos: [-.055, .78, -.085], yaw: -68, pitch: 3, roll: -4 },
  chest: { twist: -16, bend: 13, lean: 9 },
  head: { yaw: -18, pitch: 15, roll: 8 },
  armR: { space: 'world', hand: [-.31, .97, -.56], elbow: [-.6, -.2, -.8], palm: [.9, -.3, .2], clav: [0, -9], fingers: HAND.fist },
  armL: { space: 'world', hand: [.1, 1.24, .3], elbow: [.6, -.6, -.2], palm: [-1, -.1, -.1], clav: [6, 6], fingers: HAND.open },
  legL: { ...brut.legL, heel: 30 },
  legR: { ...brut.legR, yaw: -80, heel: 0 },
}), 'chest')
const PA: V3 = [.14, 0, .7]          // le pied avant plonge de 24 cm : tout le corps part derrière le poing
const aMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .74, .15], yaw: 14, pitch: 23, roll: 0 },
  chest: { twist: 30, bend: 27, lean: 6 },
  head: { yaw: 24, pitch: -10, roll: -6 },          // menton rentré derrière l'épaule qui frappe
  armR: { space: 'world', hand: [0, 1.2, 1.12], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.02, .2], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, ball: PA },
  legR: { ...brut.legR, yaw: -4, heel: 70 },
}), 'R', .99)
const aImpact = attach(aMonde, 'chest', 'L')
const aTenue = between(aImpact, vary(aImpact, { pelvis: { pos: [-.008, .737, .175], yaw: 15, pitch: 23.4, roll: 0 }, chest: { twist: 31, bend: 28, lean: 6.2 } }), 1)
const aTraverse = vary(aImpact, { pelvis: { pos: [0, .73, .21], yaw: 17, pitch: 25, roll: 0 }, chest: { twist: 30, bend: 30, lean: 7 }, head: { yaw: 33, pitch: -9, roll: -4 } })
const aPas = vary(between(aArme2, aImpact, { pelvis: .66, armR: 0, chest: .5, armL: .35 }), { legL: { ...brut.legL, ball: PA } })
const aRetour = attach(vary(brut, { pelvis: { pos: [-.03, .83, .06], yaw: -30, pitch: 4, roll: 0 }, chest: { twist: -2, bend: 8, lean: 4 }, legL: { ...brut.legL, ball: [.14, .05, .54], heel: 10 } }), 'chest')
export const assaut: Move = {
  name: 'assaut',
  data: { startup: 22, active: 4, recovery: 26, limb: 'armR', power: true, range: .75, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 6, a: 20 }, { nom: 'cri', de: 20, a: 32 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: aArme, label: 'armé', ease: 'out', shift: { armL: 1 } },
    { f: 14, pose: aArme2, label: 'armé tenu', ease: 'sine' },
    { f: 16, pose: vary(between(aArme2, aImpact, { pelvis: .3, armR: 0, chest: .18, armL: .1 }), { legL: { ...brut.legL, ball: [.14, .05, .52], heel: 12 } }), label: 'le pied part', ease: 'in', offBalance: true },
    { f: 18, pose: aPas, label: 'pas', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'in', legR: 'linear' }, offBalance: true },
    { f: 22, pose: aImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 24, pose: aTraverse, label: 'dépasse', ease: 'out' },          // deux images de dépassement après l'impact
    { f: 31, pose: attach(aTenue, 'chest', 'R'), label: 'tenue', ease: 'sine' },
    { f: 33, pose: vary(attach(aTenue, 'chest', 'R'), { legL: { ...brut.legL, ball: [PA[0], .03, PA[2]], heel: 10 } }), label: 'décolle', ease: 'sine', offBalance: true },
    { f: 42, pose: aRetour, label: 'ramène le pied', ease: 'inOut', offBalance: true },
    { f: 49, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.14, .025, .46] } }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 52, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Esquive (20 images) : elle se dérobe comme une anguille. En quatre images la tête a quitté la ligne : le bassin
// part en arrière et s'enfonce, le buste se couche de côté, épaules loin derrière les hanches, la main avant reste
// tendue là où elle était, comme un leurre. Tenue jusqu'à 11, puis elle remonte par l'épaule.
const eqFuit = attach(vary(brut, {
  pelvis: { pos: [-.06, .76, -.2], yaw: -66, pitch: -8, roll: -6 },
  chest: { twist: -12, bend: -6, lean: 20 },
  head: { yaw: -16, pitch: 12, roll: 14 },
  armL: { space: 'world', hand: [.16, 1.0, .34], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, 4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.26, 1.12, -.26], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -72, heel: 0 },
}), 'chest')
const eqTenue = attach(vary(brut, {
  pelvis: { pos: [-.065, .74, -.22], yaw: -68, pitch: -9, roll: -7 },
  chest: { twist: -13, bend: -7, lean: 22 },
  head: { yaw: -16, pitch: 12, roll: 15 },
  armL: { space: 'world', hand: [.16, .97, .32], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, 4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.27, 1.1, -.28], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -72, heel: 0 },
}), 'chest')
const eqRemonte = attach(vary(brut, { pelvis: { pos: [-.04, .82, -.1], yaw: -58, pitch: -4, roll: -2 }, chest: { twist: -9, bend: 1, lean: 10 }, head: { ...brut.head, roll: 9 } }), 'chest')
export const esquive: Move = {
  name: 'esquive', pose: true, pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: eqFuit, label: 'hors de la ligne', ease: 'out', shift: { armL: 2 } },
    { f: 11, pose: eqTenue, label: 'tenue', ease: 'sine' },
    { f: 16, pose: eqRemonte, label: 'remonte', ease: 'sine', shift: { head: 1, armL: 1 } },
    { f: 20, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Jab : la tête de la murène. La main avant, basse et molle en garde, part du bas comme un fouet : l'épaule avant
// plonge derrière elle, le menton se cache contre l'épaule, le bassin se met de profil pour allonger. Léger : il engage
// l'épaule et la tête, pas les jambes. Deux images de dépassement après le contact, puis la main retombe en garde.
const jArme = attach(vary(brut, {
  pelvis: { pos: [-.035, .85, -.06], yaw: -50, pitch: 1, roll: 0 },
  chest: { twist: -3, bend: 6, lean: 6 },
  armL: { ...brut.armL, hand: [.26, .86, .22], clav: [-2, -8] },
}), 'chest')
const jMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .825, .07], yaw: -68, pitch: 10, roll: 0 },
  chest: { twist: -19, bend: 20, lean: 3 },
  head: { yaw: -30, pitch: 16, roll: 7 },
  armL: { space: 'world', hand: [.04, 1.32, 1.05], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [4, 14], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 44 },
}), 'L', .99)
const jImpact = attach(jMonde, 'chest', 'R')
const jDepasse = vary(jImpact, { pelvis: { pos: [-.004, .815, .12], yaw: -70, pitch: 12, roll: 0 }, chest: { twist: -21, bend: 24, lean: 2 }, head: { yaw: -31, pitch: 17, roll: 8 }, legR: { ...brut.legR, heel: 52 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 4, active: 3, recovery: 9, limb: 'armL', range: .74, straight: true },
  visage: [{ nom: 'effort', de: 2, a: 8 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: jArme, label: 'élan', ease: 'out' },
    { f: 4, pose: jImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: jDepasse, label: 'dépasse', ease: 'out' },
    { f: 8, pose: attach(jDepasse, 'chest', 'L'), label: 'tenue', ease: 'sine' },
    { f: 16, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Cross (le lourd de la série) : le direct du bras arrière, tout le corps derrière. La hanche arrière passe devant, le pied arrière
// pivote sur la plante, la jambe arrière se tend, le buste se couche sur le coup. Pas de fente : elle reste sur place.
const lArme = attach(vary(brut, {
  pelvis: { pos: [-.045, .83, -.07], yaw: -55, pitch: 3, roll: -2 },
  chest: { twist: -7, bend: 7, lean: 6 },
  head: { yaw: -12, pitch: 12, roll: 7 },
  armR: { space: 'world', hand: [-.3, 1.16, -.3], elbow: [-.7, -.3, -.7], palm: [.9, -.3, .2], clav: [1, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.14, 1.16, .36], elbow: [.6, -.6, -.2], palm: [-1, -.1, -.1], clav: [4, 5], fingers: HAND.open },
  legR: { ...brut.legR, yaw: -74, heel: 6 },
}), 'chest')
const lMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .775, .1], yaw: 14, pitch: 19, roll: 0 },
  chest: { twist: 30, bend: 24, lean: 6 },
  head: { yaw: 24, pitch: -10, roll: -6 },
  armR: { space: 'world', hand: [0, 1.24, 1.02], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, 1.04, .16], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -6, heel: 66 },
}), 'R', .99)
const lImpact = attach(lMonde, 'chest', 'L')
const lDepasse = vary(lImpact, { pelvis: { pos: [0, .765, .15], yaw: 17, pitch: 21, roll: 0 }, chest: { twist: 30, bend: 27, lean: 7 }, head: { yaw: 31, pitch: -9, roll: -4 }, legR: { ...brut.legR, yaw: -4, heel: 72 } })
const lTenue = attach(vary(lImpact, { pelvis: { pos: [-.004, .77, .13], yaw: 15.5, pitch: 20, roll: 0 } }), 'chest', 'R')
export const cross: Move = {
  name: 'cross',
  data: { startup: 7, active: 3, recovery: 13, limb: 'armR', power: true, range: .72, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 1, a: 6 }, { nom: 'cri', de: 6, a: 14 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: lArme, label: 'armé', ease: 'out', shift: { armL: 1 } },
    { f: 5, pose: between(lArme, lImpact, { pelvis: .5, armR: 0, chest: .45, armL: .3 }), label: 'la hanche passe', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 7, pose: lImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 9, pose: lDepasse, label: 'dépasse', ease: 'out' },
    { f: 13, pose: lTenue, label: 'tenue', ease: 'sine' },
    { f: 23, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: 2, head: 1 } },
  ],
}

// --- Uppercut : elle se tasse sous la garde adverse puis tout remonte d'un bloc, des plantes au poing. À l'impact
// les deux talons décollent, le dos se cambre, le menton suit le poing. Le poing dépasse encore deux images.
const uArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .62, -.02], yaw: -60, pitch: 16, roll: 0 },
  chest: { twist: -6, bend: 28, lean: 8 },
  head: { yaw: -14, pitch: 0, roll: 6 },
  armR: { space: 'world', hand: [-.37, .6, -.08], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, .96, .42], elbow: [.6, -.7, -.3], palm: [-.8, -.3, -.5], clav: [0, 2], fingers: HAND.open },
  legR: { ...brut.legR, ball: [-.2, 0, -.42], heel: 44 },
}), 'chest')
const uMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .92, .12], yaw: 4, pitch: -7, roll: 0 },          // bassin projeté sous le coup
  chest: { twist: 24, bend: -8, lean: 3 },
  head: { yaw: 6, pitch: -18, roll: -6 },
  armR: { space: 'world', hand: [-.06, 1.98, .52], elbow: [-.6, -.2, .6], palm: [.5, .1, -.85], clav: [32, 4], fingers: HAND.fist },      // bras presque tendu, épaule contre l'oreille
  armL: { space: 'world', hand: [.3, 1.06, .0], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 48 },
  legR: { ...brut.legR, ball: [-.2, 0, -.36], yaw: -14, heel: 68 },      // le pied arrière est tiré vers l'avant par la montée
}), 'R', .99)
const uImpact = attach(uMonde, 'chest', 'L')
const uDepasse = attach(vary(uImpact, { pelvis: { pos: [-.02, .945, .12], yaw: 5, pitch: -7.5, roll: 0 }, chest: { twist: 25, bend: -9.5, lean: 3 }, head: { yaw: 8, pitch: -22, roll: -6 }, legL: { ...brut.legL, heel: 50 }, legR: { ...brut.legR, ball: [-.2, 0, -.35], yaw: -12, heel: 72 } }), 'chest', 'R')
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 10, active: 3, recovery: 22, limb: 'armR', power: true },
  pivots: ['legR'], free: ['legR'], visage: [{ nom: 'effort', de: 2, a: 9 }, { nom: 'cri', de: 9, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: uArme, label: 'se tasse', ease: 'sine', shift: { head: 1 } },
    { f: 8, pose: between(uArme, uImpact, { pelvis: .55, armR: .15, chest: .4 }), label: 'remonte', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 10, pose: uImpact, label: 'impact', ease: 'linear' },
    { f: 12, pose: uDepasse, label: 'dépasse', ease: 'out' },
    { f: 17, pose: uDepasse, label: 'suspendue', ease: 'sine' },
    { f: 35, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: 2, head: 1 } },
  ],
}
