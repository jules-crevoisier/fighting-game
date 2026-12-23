// ILSE, dite la Murène (cible du studio, section 6) : docker, cogneuse, sèche et large d'épaules. Sa garde est une
// longue ligne oblique : poids sur la jambe arrière, hanches en avant, épaules en retrait, main avant basse et
// molle qui ondule comme la tête d'une murène, menton rentré, tête penchée. Elle ne sautille pas : elle ondule.
// Écrite pour l'instant sur le squelette de la bagarreuse, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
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
    { f: 76, pose: eLache, label: 'lâche la hanche', ease: 'sine', shift: { armR: 3, head: 2 } },
    { f: 79, pose: vary(eLache, { legL: PG(.0, .03, -70, 12) }), label: 'décolle', offBalance: true, ease: 'sine' },
    { f: 86, pose: eGlisse, label: 'glisse le pied', offBalance: true, ease: 'sine', shift: { armL: 2, armR: 3 } },
    { f: 92, pose: attach(vary(brut, { pelvis: { pos: [-.03, .835, -.03], yaw: -56, pitch: -2, roll: 0 }, legL: { ...brut.legL, ball: [.14, .025, .46], heel: 6 }, legR: { ...brut.legR, heel: 6 } }), 'chest'), label: 'pose le pied', offBalance: true, ease: 'sine', shift: { armL: 3, armR: 3, head: 2 } },
    { f: 100, pose: eCoule, label: 'coule dans la garde', ease: 'sine', shift: { armL: 4, armR: 3, head: 3 } },
    { f: 118, pose: garde, label: 'garde', ease: 'flow', shift: { armL: 4 } },
  ],
}
