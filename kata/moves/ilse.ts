// ILSE, dite la Murène (cible du studio, section 6) : docker, cogneuse, sèche et large d'épaules. Sa garde est une
// longue ligne oblique : poids sur la jambe arrière, hanches en avant, épaules en retrait, main avant basse et
// molle qui ondule comme la tête d'une murène, menton rentré, tête penchée. Elle ne sautille pas : elle ondule.
// Écrite pour l'instant sur le squelette de la bagarreuse, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { lead, type Move } from '../src/motion.ts'
import { couche, ko as chuteKo, projection } from './projection.ts'
import { serieDe } from './serie.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { dashDe } from './elan.ts'
import { reactionsDe } from './reactions.ts'
import { agripper, echappeeDe, subiDe } from './saisie.ts'
import { rouladeDe } from './roulade.ts'

type V3 = [number, number, number]
const brut: Pose = {
  pelvis: { pos: [-.03, .855, -.05], yaw: -54, pitch: -2, roll: 0 },
  chest: { twist: -7, bend: 3, lean: 5 },
  head: { yaw: -4, pitch: 9, roll: 6 },
  armL: { space: 'world', hand: [.2, .96, .36], elbow: [.6, -.5, -.5], palm: [-.8, -.4, -.4], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.21, 1.27, .125], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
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
  armR: { space: 'world', hand: [-.31, 1.12, -.02], elbow: [-.4, -1, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed },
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
  armL: { space: 'world', hand: [-.15, .9, .05], elbow: [.3, -.4, 1], palm: [.3, .1, -1], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.06, .9, -.5], elbow: [.3, -.5, -1], palm: [.5, 0, .7], clav: [0, -2], fingers: HAND.relaxed },
})
const eGlisse = attach(vary(brut, {
  pelvis: { pos: [-.03, .86, -.08], yaw: -66, pitch: 0, roll: 0 }, chest: { twist: -4, bend: 2, lean: 2 }, head: { yaw: -14, pitch: 6, roll: 6 },
  armL: { space: 'world', hand: [.02, .98, .16], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, -2], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.33, 1.1, -.06], elbow: [-.4, -1, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed },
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
    { f: 92, pose: attach(vary(brut, { pelvis: { pos: [-.03, .835, -.03], yaw: -56, pitch: -2, roll: 0 }, legL: { ...brut.legL, ball: [.14, .025, .46], heel: 6 }, legR: { ...brut.legR, heel: 6 },
      armR: { space: 'world', hand: [-.31, 1.18, -.01], elbow: [-.4, -1, -.5], palm: [.8, -.1, .6], clav: [0, 0], fingers: HAND.relaxed } }), 'chest'), label: 'pose le pied', offBalance: true, ease: 'sine', shift: { armL: 3, armR: 3, head: 2 } },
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

// --- Esquive (24 images, protégée de 3 à 14) : elle se dérobe comme une anguille. En trois images la tête a quitté la ligne : le bassin
// part en arrière et s'enfonce, le buste se couche de côté, épaules loin derrière les hanches, la main avant reste
// tendue là où elle était, comme un leurre. Tenue jusqu'à 14, puis elle remonte par l'épaule.
const eqFuit = attach(vary(brut, {
  pelvis: { pos: [-.06, .76, -.2], yaw: -66, pitch: -8, roll: -6 },
  chest: { twist: -12, bend: -6, lean: 20 },
  head: { yaw: -20, pitch: 12, roll: 14 },
  armL: { space: 'world', hand: [.16, 1.0, .34], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, 4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.26, 1.12, -.26], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -72, heel: 0 },
}), 'chest')
const eqTenue = attach(vary(brut, {
  pelvis: { pos: [-.065, .74, -.22], yaw: -68, pitch: -9, roll: -7 },
  chest: { twist: -13, bend: -7, lean: 22 },
  head: { yaw: -21, pitch: 12, roll: 15 },
  armL: { space: 'world', hand: [.16, .97, .32], elbow: [.6, -.5, -.3], palm: [-.8, -.4, -.4], clav: [0, 4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.27, 1.1, -.28], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -72, heel: 0 },
}), 'chest')
const eqRemonte = attach(vary(brut, { pelvis: { pos: [-.04, .82, -.1], yaw: -58, pitch: -4, roll: -2 }, chest: { twist: -9, bend: 1, lean: 10 }, head: { ...brut.head, roll: 9 } }), 'chest')
export const esquive: Move = {
  name: 'esquive', pose: true, pivots: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: eqFuit, label: 'hors de la ligne', ease: 'out', shift: { armL: 2 } },
    { f: 14, pose: eqTenue, label: 'tenue', ease: 'sine' },
    { f: 19, pose: eqRemonte, label: 'remonte', ease: 'sine', shift: { head: 1, armL: 1 } },
    { f: 24, pose: garde, label: 'garde', ease: 'sine' },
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
    { f: 18, pose: vary(between(lTenue, garde, { pelvis: .35, chest: .35, head: .35, armR: 0, armL: .3, legL: .35, legR: .35 }), { armR: { ...lTenue.armR, hand: lTenue.armR.hand.map(v => v * .86) as V3 } }), label: 'le poing lâche', ease: 'inOut' },
    { f: 23, pose: garde, label: 'garde', ease: { armR: 'sine', pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' }, shift: { armL: 2, head: 1 } },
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
  armR: { space: 'world', hand: [-.1, 2.06, .38], elbow: [-1, -.1, .0], palm: [.5, .1, -.85], clav: [36, 4], fingers: HAND.fist },      // bras presque tendu, épaule contre l'oreille
  armL: { space: 'world', hand: [.3, 1.06, .0], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 48 },
  legR: { ...brut.legR, ball: [-.2, 0, -.36], yaw: -14, heel: 68 },      // le pied arrière est tiré vers l'avant par la montée
}), 'R', .99)
const uImpact = attach(uMonde, 'chest', 'L')
const uDepasse = attach(vary(uImpact, { pelvis: { pos: [-.02, .945, .12], yaw: 5, pitch: -7.5, roll: 0 }, chest: { twist: 25, bend: -9.5, lean: 3 }, head: { yaw: 8, pitch: -22, roll: -6 }, legL: { ...brut.legL, heel: 50 }, legR: { ...brut.legR, ball: [-.2, 0, -.35], yaw: -12, heel: 72 } }), 'chest', 'R')
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 10, active: 3, recovery: 22, limb: 'armR', power: true, straight: .99 },
  pivots: ['legR'], free: ['legR'], visage: [{ nom: 'effort', de: 2, a: 9 }, { nom: 'cri', de: 9, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: uArme, label: 'se tasse', ease: 'sine', shift: { head: 1 } },
    { f: 8, pose: between(uArme, uImpact, { pelvis: .55, armR: .15, chest: .4 }), label: 'remonte', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 10, pose: uImpact, label: 'impact', ease: 'linear' },
    { f: 12, pose: uDepasse, label: 'dépasse', ease: 'out' },
    { f: 17, pose: uDepasse, label: 'traverse suspendue', ease: 'sine' },
    { f: 35, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: 2, head: 1 } },
  ],
}

// --- Crochet remontant du bras avant : le coude reste plié, c'est le tour du buste qui porte. La main basse de sa garde
// descend encore, épaule avant ouverte vers l'arrière, puis hanches et épaules tournent d'un bloc sur la plante du pied avant ; le poing traverse
// la ligne de l'adversaire, le menton reste derrière l'épaule. Deux images de dépassement, le buste continue de tourner.
const hArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .84, -.06], yaw: -38, pitch: 3, roll: 2 },
  chest: { twist: 10, bend: 8, lean: -4 },
  head: { yaw: -6, pitch: 10, roll: 4 },
  armL: { space: 'world', hand: [.38, 1.22, .2], elbow: [.9, .1, -.2], palm: [-.6, -.6, -.4], clav: [2, -12], fingers: HAND.fist },
  armR: { ...brut.armR, hand: [-.2, 1.36, .14] },
}), 'chest')
const hMonde = vary(brut, {
  pelvis: { pos: [-.04, .85, -.08], yaw: -74, pitch: 2, roll: -2 },
  chest: { twist: -20, bend: 6, lean: -4 },
  head: { yaw: -31, pitch: 8, roll: 4 },
  armL: { space: 'world', hand: [-.06, 1.37, .5], elbow: [1, .25, -.25], palm: [-.3, -.9, -.3], clav: [4, 14], fingers: HAND.fist },      // coude à hauteur d'épaule, avant-bras à l'horizontale, poing loin devant le visage
  armR: { space: 'world', hand: [-.2, 1.4, -.02], elbow: [-.3, -1, -.4], palm: [.8, -.1, .6], clav: [3, -4], fingers: HAND.fist },      // l'autre gant reste au menton
  legL: { ...brut.legL, yaw: -52, heel: 30 },
  legR: { ...brut.legR, heel: 6 },
})
const hImpact = attach(hMonde, 'chest', 'R')
const hDepasse = vary(hImpact, { pelvis: { pos: [-.043, .848, -.085], yaw: -75, pitch: 2.4, roll: -2 }, chest: { twist: -21, bend: 6.4, lean: -4.5 }, armL: { ...hMonde.armL, hand: [-.082, 1.37, .495] }, legL: { ...brut.legL, yaw: -55, heel: 33 } })
const hTraverse = vary(hImpact, { pelvis: { pos: [-.05, .845, -.095], yaw: -76, pitch: 3, roll: -2 }, chest: { twist: -22.5, bend: 7, lean: -5 }, head: { yaw: -34, pitch: 8, roll: 4 }, armL: { ...hMonde.armL, hand: [-.3, 1.36, .38] }, legL: { ...brut.legL, yaw: -58, heel: 35 } })
export const hook: Move = {
  name: 'hook',
  data: { startup: 10, active: 3, recovery: 16, limb: 'armL', power: true },
  pivots: ['legL'], visage: [{ nom: 'effort', de: 3, a: 9 }, { nom: 'cri', de: 9, a: 16 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: hArme, label: 'ouvre', ease: 'sine' },
    { f: 8, pose: between(hArme, hImpact, { pelvis: .6, chest: .45, armL: .1 }), label: 'les hanches tournent', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'in', legL: 'in', legR: 'in' } },
    { f: 10, pose: hImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 12, pose: hDepasse, label: 'dépasse', ease: 'out' },
    { f: 16, pose: hTraverse, label: 'traverse', ease: 'out' },
    { f: 29, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: 2, head: 1 } },
  ],
}

// --- Coup de pied au ventre (4e de la série) : chassé de face de la jambe avant, du talon. Le poids passe sur la jambe
// arrière, le genou monte haut, puis les hanches poussent le talon dans le ventre : le buste part en arrière pour
// allonger, les bras s'ouvrent en balancier. Deux images de dépassement, repli du genou, le pied se repose devant.
const kAppui = { ...brut.legR, heel: 0 }
const kCharge = attach(vary(brut, {
  pelvis: { pos: [-.06, .85, -.15], yaw: -50, pitch: 2, roll: -3 },
  legL: { ...brut.legL, ball: [.14, .03, .46], heel: 24 }, legR: kAppui,
}), 'chest')
const kGenou = attach(vary(brut, {
  pelvis: { pos: [-.08, .9, -.18], yaw: -40, pitch: -6, roll: -5 },
  chest: { twist: -4, bend: 8, lean: 4 },
  head: { yaw: -4, pitch: 10, roll: 4 },
  armL: { ...brut.armL, hand: [.26, 1.1, .1] },
  armR: { space: 'world', hand: [-.36, 1.16, -.34], elbow: [-.6, -.3, -.8], palm: [1, 0, -.1], clav: [0, -8], fingers: HAND.fist },
  legL: { ball: [.12, .52, .16], yaw: -8, heel: 10, knee: [.05, .5, 1] }, legR: { ...kAppui, yaw: -70 },
}), 'chest')
const kImpact = attach(vary(brut, {
  pelvis: { pos: [-.1, .92, -.21], yaw: -30, pitch: -13.5, roll: -4 },
  chest: { twist: 8, bend: -24.5, lean: 2 },
  head: { yaw: -2, pitch: 16, roll: 2 },
  armL: { space: 'world', hand: [.36, .98, -.1], elbow: [.6, -.3, -.8], palm: [-1, 0, 0], clav: [0, -8], fingers: HAND.open },
  armR: { space: 'world', hand: [-.42, 1.0, -.66], elbow: [-.6, -.3, -.8], palm: [1, 0, -.1], clav: [0, -12], fingers: HAND.fist },
  legL: { ball: [.0, 1.04, .58], yaw: -8, heel: -75, knee: [.05, .7, .7] }, legR: { ...kAppui, yaw: -78 },
}), 'chest')
const kDepasse = vary(kImpact, { pelvis: { pos: [-.1, .925, -.17], yaw: -28, pitch: -15, roll: -4 }, legL: { ...kImpact.legL, ball: [.0, 1.04, .62] } })
export const kick: Move = {
  name: 'kick',
  data: { startup: 12, active: 3, recovery: 19, limb: 'legL', straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 4, a: 11 }, { nom: 'cri', de: 11, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: kCharge, label: 'charge la jambe arrière', ease: 'sine', offBalance: true },
    { f: 8, pose: kGenou, label: 'genou haut', ease: 'sine', offBalance: true },
    { f: 12, pose: kImpact, label: 'impact', ease: { legL: 'in', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, offBalance: true },
    { f: 14, pose: kDepasse, label: 'dépasse', ease: 'out', offBalance: true },
    { f: 18, pose: kDepasse, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 24, pose: vary(kGenou, { pelvis: { pos: [-.09, .89, -.26], yaw: -42, pitch: -4, roll: -4 }, legL: { ball: [.12, .42, .26], yaw: -8, heel: 10, knee: [.05, .5, 1] }, armR: { space: 'world', hand: [-.32, 1.22, -.2], elbow: [-.6, -.5, -.6], palm: [.9, -.2, .3], clav: [0, -6], fingers: HAND.fist } }), label: 'repli', ease: 'inOut', offBalance: true },
    { f: 29, pose: attach(vary(brut, { pelvis: { pos: [-.05, .86, -.12], yaw: -52, pitch: 0, roll: -2 }, legL: { ...brut.legL, ball: [.14, .025, .46] }, legR: kAppui }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Percée (5e appui de la série, clip `super`) : le coup qui traverse la garde, au corps. Elle se love bas, main avant
// ouverte tendue devant comme une visée, puis plonge sous la ligne des épaules : fente très longue, buste presque à
// l'horizontale, le poing arrière entre dans le ventre, tête basse derrière l'épaule. Deux images de dépassement.
const PP: V3 = [.14, 0, .7]
const pArme = attach(vary(brut, {
  pelvis: { pos: [-.055, .7, -.1], yaw: -70, pitch: 8, roll: -4 },
  chest: { twist: -14, bend: 20, lean: 10 },
  head: { yaw: -28, pitch: 8, roll: 6 },
  armR: { space: 'world', hand: [-.3, .8, -.5], elbow: [-.6, -.1, -.9], palm: [.9, -.3, .2], clav: [-2, -10], fingers: HAND.fist },
  armL: { space: 'world', hand: [.08, 1.1, .5], elbow: [.6, -.6, -.2], palm: [-.3, -.2, 1], clav: [6, 8], fingers: HAND.open },
  legL: { ...brut.legL, heel: 26 },
  legR: { ...brut.legR, yaw: -80, heel: 0 },
}), 'chest')
const pMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .72, .2], yaw: 12, pitch: 24, roll: 0 },
  chest: { twist: 28, bend: 26, lean: 5 },
  head: { yaw: 25, pitch: -15, roll: -2 },
  armR: { space: 'world', hand: [0, 1.0, 1.2], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, .98, .34], elbow: [.6, -.5, -.6], palm: [-.3, -.2, 1], clav: [0, -4], fingers: HAND.open },
  legL: { ...brut.legL, ball: PP },
  legR: { ...brut.legR, yaw: -4, heel: 70 },
}), 'R', .99)
const pImpact = attach(pMonde, 'chest', 'L')
const pDepasse = vary(pImpact, { pelvis: { pos: [0, .71, .25], yaw: 13, pitch: 25, roll: 0 }, chest: { twist: 27, bend: 28, lean: 6 }, head: { yaw: 31, pitch: -14, roll: -2 } })
const pTenue = attach(vary(pImpact, { pelvis: { pos: [-.004, .715, .225], yaw: 12, pitch: 24.5, roll: 0 }, head: { yaw: 27, pitch: -15, roll: -2 } }), 'chest', 'R')
const pRetour = attach(vary(brut, { pelvis: { pos: [-.03, .8, .1], yaw: -28, pitch: 6, roll: 0 }, chest: { twist: -2, bend: 10, lean: 4 }, armR: { ...brut.armR, hand: [-.12, 1.28, .2] }, legL: { ...brut.legL, ball: [.14, .05, .6], heel: 10 } }), 'chest')
export const percee: Move = {
  name: 'percee',
  data: { startup: 14, active: 4, recovery: 22, limb: 'armR', power: true, range: .8, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 12 }, { nom: 'cri', de: 12, a: 24 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: pArme, label: 'se love', ease: 'out', shift: { armL: 1 } },
    { f: 8, pose: vary(pArme, { pelvis: { pos: [-.06, .69, -.11], yaw: -72, pitch: 9, roll: -4 } }), label: 'lovée', ease: 'sine' },
    { f: 10, pose: vary(between(pArme, pImpact, { pelvis: .3, armR: 0, chest: .18, armL: .3 }), { legL: { ...brut.legL, ball: [.14, .05, .56], heel: 12 } }), label: 'le pied part', ease: 'in', offBalance: true },
    { f: 12, pose: vary(between(pArme, pImpact, { pelvis: .66, armR: 0, chest: .5, armL: .65 }), { legL: { ...brut.legL, ball: PP } }), label: 'pas', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'in', legR: 'linear' }, offBalance: true },
    { f: 14, pose: pImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 16, pose: pDepasse, label: 'dépasse', ease: 'out' },
    { f: 22, pose: pTenue, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 24, pose: vary(pTenue, { legL: { ...pTenue.legL, ball: [PP[0], .03, PP[2]] } }), label: 'décolle', ease: 'sine', offBalance: true },
    { f: 31, pose: pRetour, label: 'ramène le pied', ease: 'inOut', offBalance: true },
    { f: 37, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.14, .025, .46] } }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 40, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Touchée (coups légers) : elle ne bloque pas, elle cède. La tête part et tout le haut du corps ondule derrière
// elle, la main avant basse se lève à peine, ouverte ; le bassin, lui, ne recule presque pas.
const tHaut = attach(vary(brut, {
  pelvis: { pos: [-.04, .83, -.22], yaw: -60, pitch: -11, roll: -2 },
  chest: { twist: -24, bend: -22, lean: 8 },
  head: { yaw: -24, pitch: -30, roll: 12 },
  armL: { space: 'world', hand: [.22, 1.08, .26], elbow: [.7, -.5, -.3], palm: [-.6, -.6, .3], clav: [0, -4], fingers: HAND.open },
  armR: { space: 'world', hand: [-.32, 1.26, -.18], elbow: [-.7, -.6, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ...brut.legL, heel: 32 }, legR: { ...brut.legR, heel: 0 },
}), 'chest')
const tHaut2 = vary(tHaut, { pelvis: { pos: [-.04, .825, -.235], yaw: -61, pitch: -12, roll: -2 }, chest: { twist: -25, bend: -23.5, lean: 8.5 }, head: { yaw: -26, pitch: -33, roll: 13 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true, visage: [{ nom: 'douleur', de: 1, a: 12 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: tHaut, label: 'touchée', ease: 'out', shift: { chest: 1, armL: 2, armR: 2 } },
    { f: 8, pose: tHaut2, label: 'ondule', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touchée au ventre : le ventre fuit en arrière, elle se plie autour du coup, la main arrière vient sur les côtes.
const tVentre = attach(vary(brut, {
  pelvis: { pos: [-.04, .8, -.24], yaw: -46, pitch: 20, roll: 0 },
  chest: { twist: -4, bend: 38, lean: -2 },
  head: { yaw: -6, pitch: 16, roll: 2 },
  armL: { space: 'world', hand: [.2, .9, .3], elbow: [.8, -.4, -.2], palm: [-.8, .2, -.5], clav: [-2, 8], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.16, 1.0, .12], elbow: [-.8, -.5, -.2], palm: [.8, -.1, .4], clav: [-2, 8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 26 },
  legR: { ...brut.legR, heel: 42 },
}), 'chest')
const tVentre2 = vary(tVentre, { pelvis: { pos: [-.04, .792, -.254], yaw: -47, pitch: 21.5, roll: 0 }, chest: { twist: -4, bend: 40, lean: -2 }, head: { yaw: -6, pitch: 19, roll: 2 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true, visage: [{ nom: 'douleur', de: 1, a: 14 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: tVentre, label: 'pliée', ease: 'out', shift: { head: 1 } },
    { f: 10, pose: tVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 28, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// Projetée par un coup qui soulève : voir projection.ts.
export const launch = projection(garde)

// --- Se relever depuis la fin de la projection.
const releveAssis: Pose = attach({
  pelvis: { pos: [-.04, .27, -.04], yaw: -30, pitch: -30, roll: 0 },
  chest: { twist: 0, bend: 26, lean: 0 },
  head: { yaw: -10, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.36, .5, .3], elbow: [.7, -.3, -.4], palm: [-.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.42, .6, .2], elbow: [-.7, -.3, -.4], palm: [.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ball: [.22, 0, .66], yaw: 10, heel: 0, knee: [.7, 1, .3] },
  legR: { ball: [-.36, 0, .6], yaw: -36, heel: 0, knee: [-1.7, 1, .3] },
}, 'chest')
const releveAccroupi: Pose = attach({
  pelvis: { pos: [-.03, .61, .18], yaw: -38, pitch: 5, roll: 0 },
  chest: { twist: -4, bend: 8, lean: 0 },
  head: { yaw: -4, pitch: -2, roll: 0 },
  armL: { space: 'world', hand: [.16, .92, .6], elbow: [.6, -.6, -.3], palm: [-.9, -.1, -.3], clav: [0, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, .86, .38], elbow: [-.7, -.5, -.3], palm: [.7, -.4, .4], clav: [0, 0], fingers: HAND.fist },
  legL: { ball: [.15, 0, .52], yaw: -4, heel: 0, knee: [.3, .4, 1] },
  legR: { ball: [-.3, 0, .12], yaw: -52, heel: 46, knee: [-1.4, .3, .5] },
}, 'chest')
const relevePousse: Pose = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .06], yaw: -42, pitch: 12, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  armL: { ...brut.armL, hand: [.18, 1.0, .4] },
  armR: { ...brut.armR, hand: [-.15, 1.2, .24] },
  legL: { ...brut.legL, ball: [.13, 0, .42] },
  legR: { ball: [-.17, .07, -.12], yaw: -50, heel: 38 },
}), 'chest')
export const posesReleve = { accroupi: releveAccroupi, pousse: relevePousse }
export const rise: Move = {
  name: 'rise', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: couche, label: 'couché' },
    { f: 8, pose: releveAssis, label: 'assis', ease: 'inOut', shift: { armL: 1, armR: 2 } },
    { f: 15, pose: releveAccroupi, label: 'accroupi', ease: 'sine', shift: { chest: -2, legR: 1 } },
    { f: 21, pose: relevePousse, label: 'pousse', ease: 'sine', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- K.-O. : voir projection.ts. La chute commence par la pose « touchée en haut ».
export const ko = chuteKo(garde, tHaut)

// --- Petit bas (5/3/10) : la murène frappe au ras du sol. Dès la première image elle s'effondre : bassin à hauteur du
// genou avant, cuisse avant à l'horizontale, jambe arrière allongée loin derrière, buste couché, et la main avant
// file au tibia. L'adversaire doit comprendre qu'il faut se baisser. Deux images de dépassement et elle remonte.
const pbArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .62, 0], yaw: -54, pitch: 14, roll: 0 },
  chest: { twist: -8, bend: 24, lean: 5 },
  head: { yaw: -20, pitch: 0, roll: 6 },
  armL: { space: 'world', hand: [.22, .86, .3], elbow: [.6, -.5, -.5], palm: [-.8, -.4, -.4], clav: [-2, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, .98, .2], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legR: { ...brut.legR, ball: [-.2, .03, -.58], yaw: -64, heel: 40 },
}), 'chest')
const pbMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .46, .08], yaw: -52, pitch: 24, roll: 0 },
  chest: { twist: -5, bend: 44, lean: 3 },
  head: { yaw: -30, pitch: 12, roll: 0 },
  armR: { space: 'world', hand: [-.3, .78, .4], elbow: [-.5, -.8, -.5], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  armL: { space: 'world', hand: [.05, .3, 1.08], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [4, 14], fingers: HAND.fist },
  legR: { ...brut.legR, ball: [-.2, 0, -.68], yaw: -58, heel: 58 },
}), 'L', .99)
const pbImpact = attach(pbMonde, 'chest', 'R')
const pbDepasse = vary(pbImpact, { pelvis: { pos: [-.008, .455, .095], yaw: -51.5, pitch: 25, roll: 0 }, chest: { twist: -6, bend: 45.5, lean: 2 }, head: { yaw: -30, pitch: 12, roll: 0 }, legR: { ...brut.legR, ball: [-.2, 0, -.68], yaw: -58, heel: 61 } })
export const petitBas: Move = {
  name: 'petit_bas',
  data: { startup: 5, active: 3, recovery: 10, limb: 'armL', range: .7, straight: true },
  pivots: ['legR'], free: ['legR'],
  visage: [{ nom: 'effort', de: 2, a: 9 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: pbArme, label: 's\'effondre', ease: 'linear' },
    { f: 5, pose: pbImpact, label: 'impact', ease: { armL: 'whip', pelvis: 'out', chest: 'out', head: 'linear', armR: 'linear', legL: 'linear', legR: 'out' } },
    { f: 7, pose: pbDepasse, label: 'dépasse', ease: 'out' },
    { f: 9, pose: attach(pbDepasse, 'chest', 'L'), label: 'tenue', ease: 'sine' },
    { f: 14, pose: attach(vary(brut, { pelvis: { pos: [-.03, .72, -.02], yaw: -60, pitch: 6, roll: 0 }, chest: { twist: -8, bend: 14, lean: 5 }, legR: { ...brut.legR, ball: [-.2, .03, -.58], heel: 30 },
      armL: { space: 'world', hand: [.17, .77, .47], elbow: [.57, -.78, -.15], palm: [-.45, -.88, -.1], clav: [2, 4], fingers: HAND.fist } }), 'chest'), label: 'ramène le pied', ease: 'sine' },
    { f: 18, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Plongeant (21/3/18) : le coup qui tombe d'en haut, lent et lisible. Elle s'assoit, puis se grandit sur les
// plantes, poing arrière levé loin derrière la tête, main avant ouverte vers l'autre ; tout retombe en diagonale.
const plAssis = attach(vary(brut, {
  pelvis: { pos: [-.05, .76, -.1], yaw: -58, pitch: 8, roll: -2 },
  chest: { twist: -12, bend: 14, lean: 6 },
  head: { yaw: -10, pitch: 12, roll: 4 },
  armR: { space: 'world', hand: [-.3, 1.2, -.14], elbow: [-.7, -.5, -.5], palm: [.9, -.2, .2], clav: [2, -6], fingers: HAND.fist },
}), 'chest')
const plLeve = attach(vary(brut, {
  pelvis: { pos: [-.05, .92, -.1], yaw: -62, pitch: -5, roll: -3 },
  chest: { twist: -14, bend: -2, lean: 6 },
  head: { yaw: -14, pitch: 2, roll: 6 },
  armR: { space: 'world', hand: [-.3, 1.82, -.2], elbow: [-.9, .2, -.5], palm: [.7, .2, .5], clav: [26, -4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.2, 1.1, .46], elbow: [.65, -.65, -.3], palm: [-.85, -.25, -.3], clav: [4, 8], fingers: HAND.open },
  legL: { ...brut.legL, heel: 30 }, legR: { ...brut.legR, heel: 34 },
}), 'chest')
const plMonde = extend(vary(brut, {
  pelvis: { pos: [0, .78, .2], yaw: 14, pitch: 14, roll: 2 },
  chest: { twist: 30, bend: 22, lean: 6 },
  head: { yaw: 22, pitch: 0, roll: -4 },
  // bras presque tendu, coude haut : le poing arrive d'en haut devant le menton adverse, l'épaule passe devant la tête
  armR: { space: 'world', hand: [.02, 1.28, 1.1], elbow: [-.6, .6, -.1], palm: [.3, -.95, -.1], clav: [8, 14], fingers: HAND.fist },
  armL: { space: 'world', hand: [.44, .94, .2], elbow: [.6, -.2, -.8], palm: [-.9, -.3, 0], clav: [-2, -6], fingers: HAND.fist },   // gant avant tiré à la hanche : contrepoids
  legR: { ...brut.legR, yaw: -8, heel: 68 },
}), 'R', .9)
const plImpact = plMonde
const plTenue = vary(plImpact, { pelvis: { pos: [.004, .77, .215], yaw: 15, pitch: 15.5, roll: 2 }, chest: { twist: 31, bend: 24.5, lean: 6 } })
// le dépassement : tout le poids suit, le poing descend jusqu'au genou
const plTraverse = vary(plImpact, { pelvis: { pos: [.01, .7, .26], yaw: 16, pitch: 22, roll: 3 }, chest: { twist: 31, bend: 38, lean: 6 }, head: { yaw: 26, pitch: 2, roll: -4 }, armR: { space: 'world', hand: [.06, .6, .92], elbow: [-.8, .3, -.3], palm: [.3, -.9, -.3], clav: [6, 14], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -4, heel: 74 } })
const plHanche = vary(plTraverse, { armL: { space: 'world', hand: [.34, .98, .22], elbow: [.65, -.4, -.6], palm: [-.9, -.3, -.1], clav: [0, -3], fingers: HAND.fist }, pelvis: { pos: [-.02, .78, .06], yaw: -16, pitch: 12, roll: 0 }, chest: { twist: 24, bend: 18, lean: 4 }, head: { yaw: 8, pitch: 2, roll: 0 }, armR: { space: 'world', hand: [-.08, 1.1, .54], elbow: [-.7, -.7, -.2], palm: [.7, -.2, .3], clav: [0, 2], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -30, heel: 50 } })
export const plongeant: Move = {
  name: 'plongeant',
  data: { startup: 21, active: 3, recovery: 18, limb: 'armR', power: true, range: .6 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 4, a: 20 }, { nom: 'cri', de: 20, a: 30 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: plAssis, label: 's\'assoit', ease: 'out' },
    { f: 14, pose: plLeve, label: 'se grandit, poing levé', ease: 'sine', shift: { armR: 1 } },
    { f: 16, pose: plLeve, label: 'suspendue' },
    { f: 18, pose: vary(between(plLeve, plImpact, { pelvis: .4, chest: .46, armL: .5 }), { armR: { space: 'world', hand: [-.3, 1.76, .12], elbow: [-.9, .2, -.5], palm: [.7, .15, .5], clav: [24, 0], fingers: HAND.fist },
      armL: { space: 'world', hand: [.3, 1.04, .36], elbow: [.63, -.5, -.5], palm: [-.87, -.27, -.2], clav: [2, 2], fingers: HAND.fist } }), label: 'tombe', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 20, pose: vary(between(plLeve, plImpact, { pelvis: .8, chest: .8, armL: .85 }), { armR: { space: 'world', hand: [-.12, 1.56, .48], elbow: [-.8, .6, -.2], palm: [.5, -.5, .3], clav: [16, 8], fingers: HAND.fist },
      armL: { space: 'world', hand: [.4, .97, .25], elbow: [.61, -.3, -.7], palm: [-.9, -.3, -.07], clav: [-1, -4], fingers: HAND.fist } }), label: 'le poing part', ease: 'linear' },
    { f: 21, pose: plImpact, label: 'impact', ease: { armR: 'linear', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'out', legL: 'linear', legR: 'linear' } },
    { f: 23, pose: plTenue, label: 'dépasse', ease: 'out' },
    { f: 29, pose: plTraverse, label: 'traverse', ease: 'out' },
    { f: 35, pose: plHanche, label: 'la hanche ramène', ease: 'sine' },
    { f: 42, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Riposte (8/4/30, projette) : après l'esquive, la main avant remonte du sol comme la tête de la murène qui
// jaillit de son trou. Tout le corps se déplie derrière elle, les deux talons décollent, le bras finit à la verticale.
const rpArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .66, -.02], yaw: -50, pitch: 14, roll: 0 },
  chest: { twist: -3, bend: 20, lean: 6 },
  head: { yaw: -8, pitch: 0, roll: 6 },
  armL: { space: 'world', hand: [.3, .68, .26], elbow: [.7, -.3, -.6], palm: [-.5, .1, .8], clav: [-4, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.23, .96, .12], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [3, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const rpMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .93, .1], yaw: -74, pitch: -6, roll: 0 },
  chest: { twist: -12, bend: -8, lean: -3 },
  head: { yaw: -26, pitch: -14, roll: 6 },
  armL: { space: 'world', hand: [.06, 2.06, .44], elbow: [1, -.1, 0], palm: [-.5, .1, -.85], clav: [36, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, 1.1, -.1], elbow: [-.55, -.8, -.4], palm: [.85, -.1, .5], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 50 },
  legR: { ...brut.legR, heel: 62 },
}), 'L', .99)
const rpImpact = attach(rpMonde, 'chest', 'R')
const rpDepasse = attach(vary(rpImpact, { pelvis: { pos: [-.01, .955, .1], yaw: -75, pitch: -6.5, roll: 0 }, chest: { twist: -13, bend: -9.5, lean: -3 }, head: { yaw: -26, pitch: -16, roll: 6 }, legL: { ...brut.legL, heel: 54 }, legR: { ...brut.legR, heel: 66 } }), 'chest', 'L')
export const riposte: Move = {
  name: 'riposte',
  data: { startup: 8, active: 4, recovery: 30, limb: 'armL', power: true, straight: .99 },
  visage: [{ nom: 'effort', de: 2, a: 7 }, { nom: 'cri', de: 7, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: rpArme, label: 'se tasse', ease: 'sine', shift: { head: 1 } },
    { f: 6, pose: between(rpArme, rpImpact, { pelvis: .55, armL: .15, chest: .4, armR: .45 }), label: 'remonte', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'linear', legL: 'in', legR: 'in' } },
    { f: 8, pose: rpImpact, label: 'impact', ease: 'linear' },
    { f: 11, pose: rpDepasse, label: 'dépasse', ease: 'out' },
    { f: 17, pose: rpDepasse, label: 'traverse suspendue', ease: 'sine' },
    { f: 42, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: 2, head: 1 } },
  ],
}

// --- Contre léger (6/3/14) : le direct du bras arrière au ventre, court et sec, juste après avoir fait rater l'autre.
// Même mécanique que le cross, plus bas : elle plie sur la jambe avant et le poing entre sous les côtes.
const clArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .825, -.06], yaw: -55, pitch: 4, roll: -1 },
  chest: { twist: -7, bend: 7, lean: 6 },
  head: { yaw: -8, pitch: 10, roll: 6 },
  armR: { space: 'world', hand: [-.25, 1.14, -.1], elbow: [-.7, -.3, -.7], palm: [.9, -.3, .2], clav: [1, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.14, 1.1, .36], elbow: [.6, -.6, -.2], palm: [-1, -.1, -.1], clav: [4, 5], fingers: HAND.open },
  legR: { ...brut.legR, yaw: -74, heel: 6 },
}), 'chest')
const clMonde = extend(vary(brut, {
  pelvis: { pos: [-.015, .73, .08], yaw: 12, pitch: 21, roll: 0 },
  chest: { twist: 30, bend: 28, lean: 6 },
  head: { yaw: 24, pitch: -8, roll: -6 },
  armR: { space: 'world', hand: [0, 1.0, 1.02], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.3, .98, .16], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -6, heel: 66 },
}), 'R', .99)
const clImpact = attach(clMonde, 'chest', 'L')
const clDepasse = vary(clImpact, { pelvis: { pos: [-.005, .72, .13], yaw: 15, pitch: 23, roll: 0 }, chest: { twist: 30, bend: 31, lean: 7 }, head: { yaw: 31, pitch: -7, roll: -4 }, legR: { ...brut.legR, yaw: -4, heel: 72 } })
const clTenue = attach(vary(clImpact, { pelvis: { pos: [-.009, .725, .11], yaw: 13.5, pitch: 22, roll: 0 } }), 'chest', 'R')
export const contreLeger: Move = {
  name: 'contre_leger',
  data: { startup: 6, active: 3, recovery: 14, limb: 'armR', range: .72, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 1, a: 5 }, { nom: 'cri', de: 5, a: 12 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: clArme, label: 'armé', ease: 'out', shift: { armL: 1 } },
    { f: 4, pose: between(clArme, clImpact, { pelvis: .64, armR: 0, chest: .4, armL: .3 }), label: 'la hanche passe', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: clImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 8, pose: clDepasse, label: 'dépasse', ease: 'out' },
    { f: 12, pose: clTenue, label: 'tenue', ease: 'sine' },
    { f: 23, pose: garde, label: 'garde', ease: { armR: 'sine', pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', legL: 'inOut', legR: 'inOut' }, shift: { armL: 2, head: 1 } },
  ],
}

// --- Contre lourd (11/3/22, projette) : de la famille de l'uppercut, mais armé tenu : elle reste lovée deux images
// de plus sous la garde adverse, puis tout remonte. C'est l'attente qui le distingue.
export const contreLourd: Move = {
  name: 'contre_lourd',
  data: { startup: 11, active: 3, recovery: 22, limb: 'armR', power: true, straight: .99 },
  pivots: ['legR'], free: ['legR'], visage: [{ nom: 'effort', de: 2, a: 10 }, { nom: 'cri', de: 10, a: 19 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: uArme, label: 'se love', ease: 'out', shift: { head: 1 } },
    { f: 7, pose: vary(uArme, { pelvis: { pos: [-.04, .61, -.025], yaw: -59.5, pitch: 16.5, roll: 0 } }), label: 'lovée', ease: 'sine' },
    { f: 9, pose: between(uArme, uImpact, { pelvis: .55, armR: .15, chest: .4 }), label: 'remonte', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 11, pose: uImpact, label: 'impact', ease: 'linear' },
    { f: 13, pose: uDepasse, label: 'dépasse', ease: 'out' },
    { f: 18, pose: uDepasse, label: 'traverse suspendue', ease: 'sine' },
    { f: 36, pose: garde, label: 'garde', ease: 'inOut', shift: { armR: 2, head: 1 } },
  ],
}

// --- Balayage (8/3/15) : le pied arrière vient se poser sous elle, elle tombe assise derrière ce talon, genou d'appui
// pointé vers l'avant, une main au sol derrière, et la jambe avant fauche tendue au ras du sol. Le buste part en arrière,
// à l'opposé de la jambe : la tête passe sous la mi-hauteur de garde. Le poids recule à peine : c'est le pied qui vient dessous.
const sPied = { ball: [-.2, 0, .15] as V3, yaw: -40, heel: 44, knee: [-.3, .8, .5] as V3 }
const sBas = (p: V3, yaw: number, pitch: number, roll: number) => ({ pos: p, yaw, pitch, roll })
const sMain = (h: V3, palm: V3, cl = -4, coude: V3 = [-.6, .1, -.8]) => ({ space: 'world' as const, hand: h, elbow: coude, palm, clav: [cl, -6] as [number, number], fingers: HAND.open })
const sSol = sMain([-.2, .13, -.42], [.5, 0, .85], -6)
const sGenou: V3 = [.05, .5, 1]
const sLeve = attach(vary(brut, { pelvis: sBas([-.023, .76, -.065], -50, -4, 2), armR: sMain([-.31, 1.2, -.04], [.9, -.2, .3], 0, [-.6, -.5, -.5]), legR: { ball: [-.2, .07, -.18], yaw: -50, heel: 30, knee: sPied.knee } }), 'chest')
const sCharge = attach(vary(brut, {
  pelvis: sBas([-.058, .62, -.08], -44, -12, 6), chest: { twist: -8, bend: -6, lean: 0 },
  armL: { ...brut.armL, hand: [.26, .9, .16] }, armR: sMain([-.34, 1.04, -.24], [.8, -.4, .3], 0, [-.6, -.4, -.6]),
  legR: { ...sPied, heel: 30 },
}), 'chest')
const sAssise = attach(vary(brut, {
  pelvis: sBas([-.096, .5, -.055], -40, -26, 12), chest: { twist: -16, bend: -14, lean: 0 },
  head: { yaw: -12, pitch: -10, roll: 0 },
  armL: { ...brut.armL, hand: [.3, .8, .2] }, armR: sMain([-.22, .62, -.42], [.6, -.5, .6]),
  legL: { ball: [.12, .24, .5], yaw: -8, heel: -10, knee: sGenou }, legR: { ...sPied, heel: 36 },
}), 'chest')
const sImpact = attach(vary(brut, {
  pelvis: sBas([-.09, .4, -.035], -36, -42, 18), chest: { twist: -30, bend: -22, lean: 0 },
  head: { yaw: -16, pitch: -20, roll: 0 },
  armL: { space: 'world', hand: [.34, .64, .22], elbow: [.6, -.3, -.6], palm: [-1, 0, 0], clav: [0, 4], fingers: HAND.open },
  armR: sSol,
  legL: { ball: [.08, .13, .92], yaw: -8, heel: -25, knee: sGenou }, legR: sPied,
}), 'chest')
const sDepasse = vary(sImpact, { pelvis: sBas([-.088, .4, -.04], -34, -43, 18) })
const sRepli = vary(sImpact, { pelvis: sBas([-.088, .4, -.04], -35, -43, 18), legL: { ball: [.1, .17, .68], yaw: -8, heel: -12, knee: sGenou } })
const sPose = vary(sRepli, { pelvis: sBas([-.088, .403, -.036], -36, -42, 18), legL: { ...brut.legL, knee: sGenou }, legR: { ...sPied, heel: 34 } })
const sRecule = attach(vary(brut, {
  pelvis: sBas([-.055, .56, -.04], -44, -20, 9), chest: { twist: -10, bend: -8, lean: 0 },
  armR: sMain([-.3, .52, -.32], [.7, -.25, .55], -2),
  legL: { ...brut.legL, knee: sGenou }, legR: { ball: [-.2, .07, -.1], yaw: -50, heel: 30, knee: sPied.knee },
}), 'chest')
const sArrive = attach(vary(brut, {
  pelvis: sBas([-.045, .74, -.05], -51, -6, 2), chest: { twist: -2, bend: 0, lean: 0 },
  armR: sMain([-.35, 1.12, .06], [.8, -.3, .4], 0, [-.6, -.5, -.5]),
  legL: { ...brut.legL, knee: sGenou }, legR: { ...brut.legR, ball: [-.2, .02, -.46], knee: sPied.knee },
}), 'chest')
export const sweep: Move = {
  name: 'sweep',
  data: { startup: 8, active: 3, recovery: 15, limb: 'legL', straight: true },
  pivots: ['legR'], free: ['legL'], visage: [{ nom: 'effort', de: 3, a: 12 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: sLeve, label: 'le pied arrière se décolle', ease: 'in', offBalance: true },
    { f: 4, pose: sCharge, label: 'il vient sous elle', ease: 'linear', offBalance: true },
    { f: 6, pose: sAssise, label: 'assise, la jambe part', ease: 'linear', offBalance: true },
    { f: 8, pose: sImpact, label: 'impact', ease: { legL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', armR: 'linear', legR: 'linear' }, offBalance: true },
    { f: 10, pose: sDepasse, label: 'dépasse', ease: 'out', offBalance: true },
    { f: 13, pose: sDepasse, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 16, pose: sRepli, label: 'repli', ease: 'in', offBalance: true },
    { f: 19, pose: sPose, label: 'le pied avant se repose', ease: { legL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', armR: 'linear', legR: 'linear' }, offBalance: true },
    { f: 21, pose: sRecule, label: 'le pied arrière repart, la main quitte le sol', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'in' }, offBalance: true },
    { f: 24, pose: sArrive, label: 'il se repose', ease: 'linear', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: { armR: 'linear', pelvis: 'out', chest: 'out', head: 'out', armL: 'out', legL: 'out', legR: 'out' } },
  ],
}

// --- Gestes communs, écrits une fois pour tous les corps et construits ici sur sa garde : accroupi, blocages, saut,
// élans, course, coups en l'air. Provisoires tant qu'ils n'ont pas reçu sa manière propre.
export const { guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, backdash } = serie
export const dash = dashDe(brut)
export const run = courseDe(brut, { cycle: 36, appui: 9, lever: .4 })
export const { airDash, airHit, doubleJump } = airsDe(brut, serie.sautSommet, { jambeAr: { ball: [serie.sautSommet.legR.ball[0], .14, -.16], yaw: brut.legR.yaw + 10, heel: 40, knee: [-.4, .4, 1] }, cambre: .7, arme: .6, tire: .2 })

// --- Coups en l'air. Tous partent du sommet de son saut et y reviennent : le moteur porte le corps.
const sommet = serie.sautSommet
const enAir = (p: Partial<Pose>) => vary(brut, { legL: sommet.legL, legR: sommet.legR, ...p })
const traine = (y: number, z: number, heel = 44): Pose['legR'] => ({ ...sommet.legR, ball: [-.2, y, z], heel })

// Poing en l'air (4/6/8) : le même fouet que son jab, lancé vers le bas. La main avant part de la hanche, l'épaule
// plonge derrière elle, le corps se couche de profil sur le coup et la jambe arrière s'allonge derrière en balancier.
const apArme = attach(enAir({
  pelvis: { pos: [-.03, .855, -.02], yaw: -57, pitch: 10, roll: 0 }, chest: { twist: -9, bend: 11, lean: 4 },
  armL: { ...brut.armL, hand: [.26, .9, .2], clav: [-2, -8] },
}), 'chest')
const apMonde = extend(enAir({
  pelvis: { pos: [-.03, .855, .03], yaw: -66, pitch: 22, roll: 0 }, chest: { twist: -12, bend: 22, lean: 3 },
  head: { yaw: -26, pitch: 12, roll: 6 },
  armR: sommet.armR,
  armL: { space: 'world', hand: [.04, .92, .98], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [2, 14], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .46, .24] }, legR: { ...traine(.42, -.3), yaw: -86, knee: [-.2, .4, 1] },
}), 'L', .99)
const apImpact = attach(apMonde, 'chest', 'R')
const apDepasse = vary(apImpact, { pelvis: { pos: [-.03, .855, .05], yaw: -68, pitch: 24, roll: 0 }, chest: { twist: -13, bend: 23, lean: 2 }, head: { yaw: -27, pitch: 13, roll: 6 }, legR: { ...traine(.43, -.33), yaw: -88, knee: [-.2, .4, 1] } })
export const airPunch: Move = {
  name: 'air_punch', air: true,
  data: { startup: 4, active: 6, recovery: 8, limb: 'armL', straight: true },
  visage: [{ nom: 'effort', de: 2, a: 9 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 2, pose: apArme, label: 'élan', ease: 'out' },
    { f: 4, pose: apImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: apDepasse, label: 'dépasse', ease: 'out' },
    { f: 9, pose: attach(apDepasse, 'chest', 'L'), label: 'tenue', ease: 'sine' },
    { f: 18, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Pied en l'air (6/7/10) : le genou avant monte contre la poitrine puis la jambe se détend vers le bas et l'avant,
// talon en tête. Le buste part en arrière pour allonger, le bras avant se jette derrière en balancier.
const akArme = attach(enAir({
  pelvis: { pos: [-.03, .855, -.03], yaw: -52, pitch: -4, roll: 0 }, chest: { twist: -4, bend: 8, lean: 2 },
  armL: { ...brut.armL, hand: [.32, 1.1, .12] },
  legL: { ball: [.14, .5, .34], yaw: -30, heel: 10, knee: [.1, .8, .8] }, legR: traine(.4, -.18),
}), 'chest')
const akImpact = attach(enAir({
  pelvis: { pos: [-.03, .855, .04], yaw: -40, pitch: -20, roll: 0 }, chest: { twist: 8, bend: -4, lean: 0 },
  head: { yaw: -6, pitch: 12, roll: 0 },
  armL: { space: 'world', hand: [.34, 1.0, .26], elbow: [.7, -.3, -.6], palm: [-.9, -.3, -.2], clav: [0, -8], fingers: HAND.open },
  armR: { space: 'world', hand: [-.2, 1.2, .0], elbow: [-.6, -.8, -.3], palm: [.8, -.1, .6], clav: [2, 0], fingers: HAND.fist },
  legL: { ball: [.06, .42, .82], yaw: -20, heel: -24, knee: [.05, .6, 1] }, legR: traine(.44, -.14),
}), 'chest')
const akDepasse = vary(akImpact, { pelvis: { pos: [-.03, .855, .06], yaw: -38, pitch: -22, roll: 0 } })
export const airKick: Move = {
  name: 'air_kick', air: true,
  data: { startup: 6, active: 7, recovery: 10, limb: 'legL', straight: true },
  visage: [{ nom: 'effort', de: 3, a: 12 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 3, pose: akArme, label: 'genou monté', ease: 'sine' },
    { f: 6, pose: akImpact, label: 'impact', ease: { legL: 'in', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' } },
    { f: 9, pose: akDepasse, label: 'dépasse', ease: 'out' },
    { f: 12, pose: akDepasse, label: 'tenue', ease: 'sine' },
    { f: 23, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Montant en l'air (6/6/12) : elle se visse sous elle-même, puis tout le corps se détend vers le haut derrière le
// poing arrière, bras tendu au-dessus de la tête, dos cambré, jambe arrière allongée vers le bas.
const auArme = attach(enAir({
  pelvis: { pos: [-.03, .855, -.02], yaw: -62, pitch: 10, roll: 0 }, chest: { twist: -17, bend: 12, lean: 0 },
  head: { yaw: -14, pitch: 11, roll: 0 },
  armL: { ...brut.armL, hand: [.22, .98, .3] },
  armR: { space: 'world', hand: [-.24, 1.08, -.02], elbow: [-.6, -.6, -.5], palm: [.8, -.3, .5], clav: [0, -4], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .44, .28] }, legR: traine(.42, -.1, 44),
}), 'chest')
const auMonde = extend(enAir({
  pelvis: { pos: [-.03, .855, .03], yaw: -40, pitch: -8, roll: 0 }, chest: { twist: 13, bend: -6, lean: 0 },
  head: { yaw: 16, pitch: -5, roll: 0 },
  armL: { space: 'world', hand: [.28, .86, .14], elbow: [.6, -.5, -.6], palm: [-.9, -.3, -.3], clav: [0, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.05, 1.97, .34], elbow: [-.6, -.2, .6], palm: [.6, 0, .8], clav: [16, 6], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .44, .36], knee: [.2, .8, 1] }, legR: traine(.26, -.24),
}), 'R', .99)
const auImpact = attach(auMonde, 'chest', 'L')
const auTenue = vary(auImpact, { pelvis: { pos: [-.03, .855, .035], yaw: -39, pitch: -9, roll: 0 } })
export const airUppercut: Move = {
  name: 'air_uppercut', air: true,
  data: { startup: 6, active: 6, recovery: 12, limb: 'armR', power: true, straight: .99 },
  visage: [{ nom: 'cri', de: 4, a: 12 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 3, pose: auArme, label: 'vissée', ease: 'out' },
    { f: 6, pose: auImpact, label: 'impact', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armR: 'whip', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 11, pose: auTenue, label: 'tenue', ease: 'out' },
    { f: 24, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Plongeant en l'air (9/7/14) : le poing arrière monte au-dessus de la tête, dos cambré, puis tout le corps se casse
// en deux et l'abat devant elle comme une masse. La main avant est ramenée à la hanche, les genoux remontent.
const asArme = attach(enAir({
  pelvis: { pos: [-.03, .855, .0], yaw: -48, pitch: -10, roll: 0 }, chest: { twist: -1, bend: -6, lean: 0 },
  head: { yaw: 0, pitch: 3, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.0, .3] },
  armR: { space: 'world', hand: [-.23, 1.69, .08], elbow: [-.9, .1, .3], palm: [.3, .3, 1], clav: [14, 0], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .36, .24] }, legR: traine(.32, -.24),
}), 'chest')
const asMonde = extend(enAir({
  pelvis: { pos: [-.03, .855, -.05], yaw: -30, pitch: 20, roll: 0 }, chest: { twist: 12, bend: 30, lean: 0 },
  head: { yaw: 4, pitch: -7, roll: 0 },
  armL: { space: 'world', hand: [.3, .93, .17], elbow: [.6, -.4, -.7], palm: [-.9, -.3, -.3], clav: [0, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.08, .76, .74], elbow: [-.7, .3, -.3], palm: [.4, -.9, .2], clav: [-2, 12], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .3, .1], heel: 30 }, legR: { ...traine(.44, -.32, 52), yaw: -36 },
}), 'R', .98)
const asImpact = attach(asMonde, 'chest', 'L')
const asTombe = attach(enAir({
  pelvis: { pos: [-.03, .855, -.025], yaw: -38, pitch: 6, roll: 0 }, chest: { twist: 6, bend: 13, lean: 0 },
  head: { yaw: 2, pitch: 2, roll: 0 },
  armL: { space: 'world', hand: [.26, .98, .26], elbow: [.6, -.5, -.6], palm: [-.9, -.3, -.3], clav: [0, -2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.66, .08], elbow: [-.9, .2, 0], palm: [.4, .1, .9], clav: [12, 6], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.14, .34, .2], heel: 25 }, legR: { ...traine(.4, -.26, 40), yaw: -44 },
}), 'chest')
const asDepasse = vary(asImpact, { pelvis: { pos: [-.03, .855, -.06], yaw: -29, pitch: 22, roll: 0 }, chest: { twist: 13, bend: 32, lean: 0 } })
export const airSmash: Move = {
  name: 'air_smash', air: true,
  data: { startup: 9, active: 7, recovery: 14, limb: 'armR', power: true, straight: true },
  visage: [{ nom: 'cri', de: 6, a: 16 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 5, pose: asArme, label: 'armé', ease: 'sine' },
    { f: 7, pose: asTombe, label: 'tombe', ease: 'in' },
    { f: 9, pose: asImpact, label: 'impact', ease: { pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'in', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 12, pose: asDepasse, label: 'dépasse', ease: 'out' },
    { f: 15, pose: attach(asDepasse, 'chest'), label: 'tenue', ease: 'sine' },
    { f: 30, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// --- Prise. Elle ne soulève personne : elle s'enroule. Les deux mains crochent la nuque et l'épaule, elle tire
// l'adversaire vers sa hanche en se vrillant, puis se détend d'un coup dans l'autre sens et le jette au sol devant
// elle, des deux mains. Les pieds ne quittent pas le sol. `prise` est la tentative (5 images, 3 actives, puis le
// raté) ; `prise_tient` suit dès que les mains se ferment (34 images, l'adversaire à 0,72 m).
type P2 = [V3, V3]
const pMains = ([g, d]: P2, doigts = HAND.open, paume: V3 = [.5, -.8, .2]): Partial<Pose> => ({
  armL: { space: 'world', hand: g, elbow: [.7, -.6, -.3], palm: [-paume[0], paume[1], paume[2]], clav: [4, 8], fingers: doigts },
  armR: { space: 'world', hand: d, elbow: [-.7, -.6, -.3], palm: paume, clav: [4, 8], fingers: doigts },
})
const pElan = attach(vary(brut, {
  pelvis: { pos: [-.03, .84, -.03], yaw: -48, pitch: 2, roll: 0 }, chest: { twist: -4, bend: 6, lean: 3 },
  ...pMains([[.28, 1.3, .46], [-.3, 1.36, .28]]),
}), 'chest')
const pSaisie = attach(vary(brut, {
  pelvis: { pos: [-.02, .825, .07], yaw: -30, pitch: 9, roll: 0 }, chest: { twist: 10, bend: 13, lean: 0 },
  head: { yaw: 8, pitch: 4, roll: 0 },
  ...pMains([[.15, 1.36, .64], [-.13, 1.38, .62]], HAND.relaxed),
  legR: { ...brut.legR, heel: 34 },
}), 'chest')
const pRate = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .11], yaw: -26, pitch: 15, roll: 0 }, chest: { twist: 12, bend: 20, lean: 0 },
  head: { yaw: 8, pitch: -4, roll: 0 },
  ...pMains([[.08, 1.08, .56], [-.08, 1.1, .52]], HAND.fist),
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const pRevient = attach(vary(brut, {
  pelvis: { pos: [-.03, .84, .02], yaw: -42, pitch: 5, roll: 0 }, chest: { twist: 2, bend: 9, lean: 2 },
  ...pMains([[.2, 1.0, .42], [-.16, 1.2, .26]], HAND.relaxed),
  legR: { ...brut.legR, heel: 26 },
}), 'chest')
export const prise: Move = {
  name: 'prise', pivots: ['legR'],
  visage: [{ nom: 'effort', de: 3, a: 14 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: pElan, label: 'ouvre', ease: 'out' },
    { f: 5, pose: pSaisie, label: 'saisie', ease: 'sine' },
    { f: 8, pose: pSaisie, label: 'tenue' },
    { f: 13, pose: pRate, label: 'raté', ease: 'out' },
    { f: 22, pose: pRevient, label: 'se reprend', ease: 'sine' },
    { f: 32, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
const ptTire0 = vary(brut, {
  pelvis: { pos: [-.03, .8, .1], yaw: -26, pitch: 10, roll: 0 }, chest: { twist: 4, bend: 16, lean: 2 },
  head: { yaw: -4, pitch: 6, roll: 0 },
  ...pMains([[.12, 1.22, .52], [-.26, 1.22, .4]], HAND.fist),
  legR: { ...brut.legR, heel: 20 },
})
const ptAgrippe = attach(agripper(ptTire0, 3), 'chest')
const ptTire = attach(agripper(ptTire0, 5), 'chest')
const ptEnroule = attach(agripper(vary(brut, {
  pelvis: { pos: [-.04, .77, .06], yaw: -38, pitch: 12, roll: 0 }, chest: { twist: -4, bend: 20, lean: 4 },
  head: { yaw: -16, pitch: 8, roll: 0 },
  ...pMains([[.06, 1.06, .48], [-.3, 1.08, .34]], HAND.fist),
  legR: { ...brut.legR, heel: 8 },
}), 9), 'chest')
const ptJette = attach(vary(brut, {
  pelvis: { pos: [0, .72, .16], yaw: -14, pitch: 24, roll: 0 }, chest: { twist: 22, bend: 26, lean: 0 },
  head: { yaw: 16, pitch: -10, roll: 0 },
  ...pMains([[.14, .84, .76], [-.1, .88, .76]], HAND.open),
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -30, heel: 56 },
}), 'chest')
const ptSuit = attach(vary(brut, {
  pelvis: { pos: [.005, .7, .18], yaw: -12, pitch: 27, roll: 0 }, chest: { twist: 24, bend: 30, lean: 0 },
  head: { yaw: 16, pitch: -12, roll: 0 },
  ...pMains([[.15, .72, .8], [-.09, .76, .8]], HAND.open),
  legR: { ...brut.legR, yaw: -30, heel: 60 },
}), 'chest')
const ptRedresse = attach(vary(brut, {
  pelvis: { pos: [-.02, .82, .04], yaw: -40, pitch: 6, roll: 0 }, chest: { twist: 4, bend: 9, lean: 2 },
  ...pMains([[.2, .98, .44], [-.15, 1.22, .24]], HAND.relaxed),
  legR: { ...brut.legR, yaw: -52, heel: 28 },
}), 'chest')
export const priseTient: Move = {
  name: 'prise_tient', pivots: ['legR'],
  visage: [{ nom: 'effort', de: 0, a: 12 }, { nom: 'cri', de: 12, a: 22 }],
  keys: [
    { f: 0, pose: pSaisie, label: 'saisie' },
    { f: 3, pose: ptAgrippe, label: 'agrippe', ease: 'sine' },
    { f: 5, pose: ptTire, label: 'tire', ease: 'sine' },
    { f: 9, pose: ptEnroule, label: 's\'enroule', ease: 'sine' },
    { f: 14, pose: ptJette, label: 'jette', ease: 'sine' },
    { f: 18, pose: ptSuit, label: 'accompagne', ease: 'out' },
    { f: 22, pose: ptSuit, label: 'tenue' },
    { f: 28, pose: ptRedresse, label: 'se redresse', ease: 'sine' },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
export const priseSubi = subiDe(brut, tHaut)
// Prise dans le dos : mêmes poses, tenues pendant le demi-tour que donne le moteur (14 images) ; il piétine pour
// tourner avec l'autre, puis jette plus tard. Clés : « retourné » (fin du demi-tour), « jette ».
const leve = (p: Pose, c: 'legL' | 'legR'): Pose => ({ ...p, [c]: { ...p[c], ball: [p[c].ball[0], p[c].ball[1] + .06, p[c].ball[2]] } })
export const priseDos: Move = {
  name: 'prise_dos', free: ['legL', 'legR'],
  visage: [{ nom: 'effort', de: 0, a: 19 }, { nom: 'cri', de: 19, a: 28 }],
  keys: [
    { f: 0, pose: pSaisie, label: 'saisie' },
    { f: 3, pose: ptAgrippe, label: 'agrippe', ease: 'sine' },
    { f: 6, pose: leve(ptTire, 'legL'), label: 'tourne', ease: 'sine' },
    { f: 9, pose: ptTire, label: 'tire', ease: 'sine' },
    { f: 12, pose: leve(ptTire, 'legR'), label: 'tourne encore', ease: 'sine' },
    { f: 14, pose: ptTire, label: 'retourné', ease: 'sine' },
    { f: 17, pose: ptEnroule, label: 'se ramasse', ease: 'sine' },
    { f: 21, pose: ptJette, label: 'jette', ease: 'sine' },
    { f: 24, pose: ptSuit, label: 'accompagne', ease: 'out' },
    { f: 27, pose: ptSuit, label: 'tenue' },
    { f: 31, pose: ptRedresse, label: 'se redresse', ease: 'sine' },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
export const priseDosSubi = subiDe(brut, tHaut, { dos: true })

export const echappee = echappeeDe(brut)

// --- Gestes de l'ombre. Pieds plantés, tout est dans le buste et les bras : le moteur dessine la bête autour.
const oBras = (g: V3, d: V3, o: { coudeG?: V3, coudeD?: V3, paumeG?: V3, paumeD?: V3, doigts?: typeof HAND.open, doigtsD?: typeof HAND.open } = {}): Partial<Pose> => ({
  armL: { space: 'world', hand: g, elbow: o.coudeG ?? [.7, -.6, -.3], palm: o.paumeG ?? [-.5, -.8, .2], clav: [2, 0], fingers: o.doigts ?? HAND.open },
  armR: { space: 'world', hand: d, elbow: o.coudeD ?? [-.7, -.6, -.3], palm: o.paumeD ?? [.5, -.8, .2], clav: [2, 0], fingers: o.doigtsD ?? o.doigts ?? HAND.open },
})
// Rupture (24) : frappée, elle se ramasse sur elle-même deux images, puis s'ouvre d'un coup, bras jetés en V
// au-dessus d'elle, poitrine au ciel : la bête explose autour d'elle. Elle tient l'ouverture, puis reprend sa garde.
const ruSerre = attach(vary(brut, {
  pelvis: { pos: [-.03, .78, -.06], yaw: -56, pitch: 10, roll: 0 }, chest: { twist: -9, bend: 22, lean: 4 },
  head: { yaw: -4, pitch: 22, roll: 0 },
  ...oBras([.16, 1.06, .2], [-.22, 1.08, .0], { doigts: HAND.fist }),
  legR: { ...brut.legR, heel: 8 },
}), 'chest')
const ruOuvre = attach(vary(brut, {
  pelvis: { pos: [-.03, .87, -.03], yaw: -60, pitch: -8, roll: 0 }, chest: { twist: -6, bend: -16, lean: 0 },
  head: { yaw: -6, pitch: -16, roll: 0 },
  ...oBras([.3, 1.6, .4], [-.36, 1.64, -.32], { coudeG: [.8, -.4, 0], coudeD: [-.8, -.4, 0], paumeG: [-.4, .1, .9], paumeD: [.4, .1, .9] }),
  legL: { ...brut.legL, heel: 12 }, legR: { ...brut.legR, heel: 30 },
}), 'chest')
const ruTient = vary(ruOuvre, { pelvis: { pos: [-.03, .875, -.03], yaw: -60, pitch: -9, roll: 0 }, chest: { twist: -6, bend: -18, lean: 0 } })
const ruRevient = attach(vary(brut, {
  pelvis: { pos: [-.03, .86, -.04], yaw: -57, pitch: -5, roll: 0 }, chest: { twist: -7, bend: -6, lean: 3 },
  head: { yaw: -5, pitch: -2, roll: 3 },
  ...oBras([.26, 1.22, .42], [-.32, 1.4, -.12], { coudeD: [-.7, -.6, -.3], paumeG: [-.7, -.4, .4], paumeD: [.7, -.2, .6], doigts: HAND.relaxed }),
  legR: { ...brut.legR, heel: 24 },
}), 'chest')
export const rupture: Move = {
  name: 'rupture',
  visage: [{ nom: 'douleur', de: 0, a: 4 }, { nom: 'cri', de: 4, a: 16 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: ruSerre, label: 'se ramasse', ease: 'out' },
    { f: 8, pose: ruOuvre, label: 'explose', ease: 'sine', shift: { head: 1 } },
    { f: 14, pose: ruTient, label: 'tenue', ease: 'out' },
    { f: 19, pose: ruRevient, label: 'se referme', ease: 'sine' },
    { f: 24, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// SHIFT (30) : la bête prend son corps. Elle est tirée vers le haut par la poitrine, tête renversée, bras qui
// pendent ; puis elle retombe voûtée, tête basse sous les épaules, doigts en crocs, et se déplie dans sa garde.
const shPrise = attach(vary(brut, {
  pelvis: { pos: [-.03, .92, .0], yaw: -58, pitch: -19, roll: 0 }, chest: { twist: -6, bend: -25, lean: 0 },
  head: { yaw: -6, pitch: -30, roll: 6 },
  ...oBras([.3, 1.0, .4], [-.32, .98, .0], { coudeD: [-.8, -.3, -.5], doigts: HAND.relaxed, paumeG: [-.9, 0, .3], paumeD: [.9, 0, .3] }),
  legL: { ...brut.legL, heel: 40 }, legR: { ...brut.legR, heel: 56 },
}), 'chest')
const shVoute = attach(vary(brut, {
  pelvis: { pos: [-.03, .77, -.02], yaw: -50, pitch: 14, roll: 0 }, chest: { twist: -6, bend: 26, lean: 3 },
  head: { yaw: -4, pitch: 10, roll: -6 },
  ...oBras([.26, .98, .5], [-.28, .92, .18], { coudeD: [-.8, -.3, -.5], paumeG: [-.6, -.7, .3], paumeD: [.9, -.2, .3] }),
  legR: { ...brut.legR, heel: 10 },
}), 'chest')
const shTient = vary(shVoute, { pelvis: { pos: [-.03, .765, -.015], yaw: -50, pitch: 15, roll: 0 }, chest: { twist: -6, bend: 28, lean: 3 } })
export const shift: Move = {
  name: 'shift',
  visage: [{ nom: 'douleur', de: 2, a: 12 }, { nom: 'cri', de: 12, a: 24 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: shPrise, label: 'prise par la bête', ease: 'out', shift: { armL: 2, armR: 3 } },
    { f: 10, pose: shPrise, label: 'suspendue' },
    { f: 16, pose: shVoute, label: 'retombe voûtée', ease: 'sine', shift: { head: 1 } },
    { f: 22, pose: shTient, label: 'tenue', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// Volte (12) : elle coupe son coup. Le bassin plonge et se dérobe d'un quart de tour, les mains se referment
// contre elle, et elle ressort en garde : une anguille qui glisse hors de la prise.
const voPlonge = attach(vary(brut, {
  pelvis: { pos: [-.06, .69, -.1], yaw: -72, pitch: 12, roll: -5 }, chest: { twist: -18, bend: 26, lean: 8 },
  head: { yaw: -34, pitch: 8, roll: 4 },
  ...oBras([.14, .9, .2], [-.28, 1.0, .02], { doigts: HAND.relaxed, doigtsD: HAND.fist }),
  legL: { ...brut.legL, heel: 14 }, legR: { ...brut.legR, heel: 6 },
}), 'chest')
const voSort = attach(vary(brut, {
  pelvis: { pos: [-.03, .83, -.06], yaw: -58, pitch: 0, roll: 0 }, chest: { twist: -9, bend: 6, lean: 5 },
}), 'chest')
export const volte: Move = {
  name: 'volte',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: voPlonge, label: 'se dérobe', ease: 'out', shift: { head: 1 } },
    { f: 8, pose: voSort, label: 'ressort', ease: 'sine' },
    { f: 12, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// Ordre (12) : deux doigts de la main avant, un coup de fouet du poignet vers l'adversaire. Le reste ne bouge presque pas.
const orArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .85, -.06], yaw: -56, pitch: -2, roll: 0 }, chest: { twist: -10, bend: 2, lean: 5 },
  armL: { space: 'world', hand: [.2, 1.24, .36], elbow: [.7, -.6, -.3], palm: [-.5, -.6, .5], clav: [2, -2], fingers: HAND.relaxed },
}), 'chest')
const orDonne = attach(vary(brut, {
  pelvis: { pos: [-.03, .85, -.03], yaw: -50, pitch: 0, roll: 0 }, chest: { twist: -2, bend: 4, lean: 4 },
  head: { yaw: -2, pitch: 4, roll: 4 },
  armL: { space: 'world', hand: [.2, 1.3, .58], elbow: [.7, -.6, -.2], palm: [-.3, -.9, .2], clav: [2, 6], fingers: HAND.open },
}), 'chest')
export const ordre: Move = {
  name: 'ordre',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: orArme, label: 'arme', ease: 'out' },
    { f: 6, pose: orDonne, label: 'ordre', ease: 'sine' },
    { f: 8, pose: orDonne, label: 'tenue' },
    { f: 12, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Mise à mort (20/4/24, clip `super`) : la morsure. Elle se love très bas et ses deux bras s'ouvrent comme une
// gueule, main arrière haute derrière la tête, main avant basse devant le genou. Elle tient la gueule ouverte, puis
// plonge : fente longue, et les deux mains se referment sur l'adversaire, l'une par-dessus, l'autre par-dessous.
const mmGueule = attach(vary(brut, {
  pelvis: { pos: [-.055, .7, -.1], yaw: -70, pitch: 8, roll: -4 },
  chest: { twist: -14, bend: 16, lean: 10 },
  head: { yaw: -28, pitch: 4, roll: 6 },
  armR: { space: 'world', hand: [-.34, 1.5, -.26], elbow: [-.8, .3, -.4], palm: [.4, -.5, .7], clav: [12, -6], fingers: HAND.open },
  armL: { space: 'world', hand: [.12, .8, .4], elbow: [.6, -.5, -.4], palm: [-.8, .2, .5], clav: [0, 6], fingers: HAND.open },
  legL: { ...brut.legL, heel: 26 },
  legR: { ...brut.legR, yaw: -80, heel: 0 },
}), 'chest')
const mmBeante = vary(mmGueule, { pelvis: { pos: [-.06, .685, -.115], yaw: -73, pitch: 9, roll: -4 }, chest: { twist: -16, bend: 17, lean: 10 } })
const mmMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .72, .2], yaw: 4, pitch: 22, roll: 0 },
  chest: { twist: 20, bend: 22, lean: 3 },
  head: { yaw: 20, pitch: -14, roll: -2 },
  armR: { space: 'world', hand: [-.04, 1.3, 1.16], elbow: [-.6, .5, -.2], palm: [.2, -1, .1], clav: [8, 12], fingers: HAND.open },
  armL: { space: 'world', hand: [.12, 1.0, .86], elbow: [.6, -.7, -.1], palm: [-.9, .3, .1], clav: [2, 10], fingers: HAND.open },
  legL: { ...brut.legL, ball: PP },
  legR: { ...brut.legR, yaw: -8, heel: 70 },
}), 'R', .99)
const mmImpact = attach(mmMonde, 'chest', 'L')
const mmFerme = vary(mmImpact, {
  pelvis: { pos: [0, .71, .25], yaw: 5, pitch: 23, roll: 0 }, chest: { twist: 20, bend: 24, lean: 4 }, head: { yaw: 24, pitch: -13, roll: -2 },
  armL: { space: 'world', hand: [.1, 1.08, .84], elbow: [.6, -.7, -.1], palm: [-.9, .3, .1], clav: [2, 10], fingers: HAND.fist },
})
const mmTenue = attach(vary(mmFerme, { pelvis: { pos: [-.004, .715, .225], yaw: 4, pitch: 22.5, roll: 0 } }), 'chest')
const mmRetour = attach(vary(brut, { pelvis: { pos: [-.03, .8, .1], yaw: -28, pitch: 6, roll: 0 }, chest: { twist: -2, bend: 10, lean: 4 }, armR: { ...brut.armR, hand: [-.12, 1.28, .2] }, legL: { ...brut.legL, ball: [.14, .05, .6], heel: 10 } }), 'chest')
export const miseAMort: Move = {
  name: 'super',
  data: { startup: 20, active: 4, recovery: 24, limb: 'armR', power: true, range: .8, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 17 }, { nom: 'cri', de: 17, a: 32 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: mmGueule, label: 'la gueule s\'ouvre', ease: 'out', shift: { armL: 1 } },
    { f: 14, pose: mmBeante, label: 'béante', ease: 'sine' },
    { f: 16, pose: vary(between(mmBeante, mmImpact, { pelvis: .3, armR: 0, chest: .18, armL: .2 }), { legL: { ...brut.legL, ball: [.14, .05, .56], heel: 12 } }), label: 'le pied part', ease: 'in', offBalance: true },
    { f: 18, pose: vary(between(mmBeante, mmImpact, { pelvis: .66, armR: 0, chest: .5, armL: .55 }), { legL: { ...brut.legL, ball: PP } }), label: 'pas', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'in', legR: 'linear' } },
    { f: 20, pose: mmImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 22, pose: mmFerme, label: 'se referme', ease: 'out' },
    { f: 30, pose: mmTenue, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 32, pose: vary(mmTenue, { legL: { ...mmTenue.legL, ball: [PP[0], .03, PP[2]] } }), label: 'décolle', ease: 'sine', offBalance: true },
    { f: 39, pose: mmRetour, label: 'ramène le pied', ease: 'sine', offBalance: true },
    { f: 45, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.14, .025, .46] } }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 48, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Roulade arrière au relevé : voir roulade.ts.
export const roulade = rouladeDe(garde)
