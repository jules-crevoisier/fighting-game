// Dash avant commun, bâti sur la garde de chaque combattant : il se ramasse sur la jambe arrière, se jette au ras
// du sol buste en avant, jambe avant lancée, et se reçoit bas sur le pied avant. Sur place : le jeu déplace.
// `ampleur` dose le mouvement (1 = Bagarreuse ; moins pour un corps lourd). `lever` à 0 : les pieds restent au sol,
// le corps plonge et se redresse (pas glissé d'un corps très lourd).
import { type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
type V3 = [number, number, number]
export function dashDe(brut: Pose, ampleur = 1, lever = 1, ecart = 0, tourne = 1): Move {
  const k = ampleur, P = brut.pelvis, C = brut.chest, H = brut.head
  const dep = (v: V3, d: V3): V3 => [v[0] + d[0] * k, v[1] + d[1] * k, v[2] + d[2] * k]
  const garde = attach(brut, 'chest')
  const pousse = attach(vary(brut, {
    pelvis: { pos: dep(P.pos, [-.005, -.08, -.05]), yaw: P.yaw + 3, pitch: P.pitch + 7 * k, roll: 0 },
    chest: { twist: C.twist + 1, bend: C.bend + 9 * k, lean: 0 },
    head: { ...H, pitch: H.pitch - 12 * k },
    armL: { ...brut.armL, hand: dep(brut.armL.hand, [.03, -.11, -.12]) },
    armR: { ...brut.armR, hand: dep(brut.armR.hand, [-.04, -.16, -.12]) },
    legR: { ...brut.legR, heel: Math.max(brut.legR.heel, 42 * k) },
  }), 'chest')
  const vol = attach(vary(brut, {
    pelvis: { pos: dep(P.pos, [.01, -.1, .1]), yaw: P.yaw + 10 * k * tourne, pitch: P.pitch + 17 * k * (tourne ? 1 : .5), roll: 0 },
    chest: { twist: C.twist + 9 * k, bend: C.bend + 13 * k, lean: 0 },
    head: { yaw: H.yaw - 8, pitch: H.pitch - 12 * k, roll: 0 },
    armL: { ...brut.armL, hand: dep(brut.armL.hand, [.03, -.13, .1]) },
    armR: { ...brut.armR, hand: dep(brut.armR.hand, [-.25, -.36, .1]) },
    legL: lever ? { ball: [brut.legL.ball[0] + ecart, .12 * lever, brut.legL.ball[2] + .2 * k], yaw: brut.legL.yaw + 4, heel: -10, knee: [.2 + ecart * 8, .3, 1] } : brut.legL,
    legR: lever ? { ball: [brut.legR.ball[0] - ecart, .1 * lever, brut.legR.ball[2] - .18 * k], yaw: brut.legR.yaw + 12, heel: 60 } : { ...brut.legR, heel: 56 },
  }), 'chest')
  const recep = attach(vary(brut, {
    pelvis: { pos: dep(P.pos, [.01, -.1, .07]), yaw: P.yaw + 4, pitch: P.pitch + 6 * k, roll: 0 },
    chest: { twist: C.twist + 4, bend: C.bend + 6 * k, lean: 0 },
    head: { ...H, pitch: H.pitch - 10 * k },
    armL: { ...brut.armL, hand: dep(brut.armL.hand, [.01, -.07, 0]) },
    armR: { ...brut.armR, hand: dep(brut.armR.hand, [-.2, -.05, .12]) },
    legR: { ...brut.legR, heel: Math.max(brut.legR.heel, 50 * k) },
  }), 'chest')
  return {
    name: 'dash', ...(lever ? { air: [4, 10] as [number, number] } : { pivots: ['legR'] as ('legL' | 'legR')[] }),
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 3, pose: pousse, label: 'poussée', ease: 'out' },
      { f: 7, pose: vol, label: 'élan', ease: 'sine', shift: { armR: 1 }, offBalance: true },
      { f: 11, pose: recep, label: 'réception', ease: 'sine', shift: { armR: 2 } },
      { f: 16, pose: garde, label: 'garde', ease: 'out' },
    ],
  }
}
