// Prise, vue par celui qui la subit, et échappée. Le moteur tient les deux corps face à face à 0,72 m pendant dix
// images (on peut encore s'échapper), puis éloigne le corps tenu jusqu'à 1,25 m pendant qu'il tombe ; à la 34e image
// il est couché. Le clip reste donc sur place : tiré vers l'avant et plié tant qu'on le tient, puis rejeté sur le dos.
// Clés lues par le jeu : « tenu », « jeté », « sol », « couché ».
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import { couche, posesKo } from './projection.ts'

type V3 = [number, number, number]
export type Tenu = { plie?: number, tire?: number, bas?: number, recul?: number, haut?: number, debat?: number, vrille?: number, mains?: [V3, V3], sol?: Pose, couche?: Pose }

/** `plie` : buste cassé vers l'avant quand on le tire (degrés), `tire` : avancée du bassin, `bas` : descente. */
export function subiDe(brut: Pose, touche: Pose, o: Tenu = {}): Move {
  const { plie = 30, tire = .07, bas = .08, recul = 0, haut = 0, debat = 5, vrille: v0 = -6 } = o
  const G = brut.pelvis, [mg, md] = o.mains ?? [[.2, 1.22, .3], [-.27, 1.2, .14]] as [V3, V3]
  const pris = (k: number, vrille = 0): Pose => attach(vary(brut, {
    pelvis: { pos: [G.pos[0], G.pos[1] - bas * k, G.pos[2] + tire * k], yaw: G.yaw + 8 * k + vrille, pitch: G.pitch + 12 * k, roll: 0 },
    chest: { twist: brut.chest.twist + vrille, bend: brut.chest.bend + plie * k, lean: brut.chest.lean },
    head: { yaw: brut.head.yaw + vrille, pitch: brut.head.pitch + 10 * k, roll: brut.head.roll },
    armL: { space: 'world', hand: [mg[0], mg[1] - .14 * k, mg[2] + tire * k], elbow: [.7, -.6, -.3], palm: [-.6, -.5, .6], clav: [4, 6], fingers: HAND.open },
    armR: { space: 'world', hand: [md[0], md[1] - .14 * k, md[2] + tire * k], elbow: [-.7, -.7, -.1], palm: [.6, -.5, .6], clav: [4, 6], fingers: HAND.open },
    legL: { ...brut.legL, heel: 10 * k }, legR: { ...brut.legR, heel: (brut.legR.heel ?? 0) + 20 * k },
  }), 'chest')
  return {
    name: 'prise_subi', react: true, porte: true, free: ['legL', 'legR'],
    visage: [{ nom: 'effort', de: 2, a: 11 }, { nom: 'douleur', de: 11, a: 30 }],
    keys: [
      { f: 0, pose: attach(brut, 'chest'), label: 'garde' },
      { f: 3, pose: pris(.6), label: 'saisi', ease: 'out', shift: { head: 1 } },
      { f: 7, pose: pris(1, v0), label: 'tenu', ease: 'sine' },
      { f: 10, pose: pris(.9, debat), label: 'se débat', ease: 'sine' },
      { f: 14, pose: touche, label: 'jeté', ease: 'sine', shift: { armL: 1 } },
      { f: 21, pose: posesKo.genou(recul, haut), label: 'genou', ease: 'sine', shift: { armL: 2, armR: 3, head: 1 } },
      { f: 28, pose: o.sol ?? posesKo.sol, label: 'sol', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' }, shift: { armL: 2, armR: 3 } },
      { f: 34, pose: o.couche ?? couche, label: 'couché', ease: 'out' },
    ],
  }
}

/** Échappée (18 images) : les deux se repoussent, bras ouverts d'un coup, buste rejeté ; le moteur donne le recul. */
export function echappeeDe(brut: Pose, o: { ouvre?: number, bas?: number } = {}): Move {
  const { ouvre = .4, bas = .04 } = o, G = brut.pelvis
  const casse = attach(vary(brut, {
    pelvis: { pos: [G.pos[0], G.pos[1] - bas * .5, G.pos[2] - .04], yaw: G.yaw, pitch: G.pitch - 7, roll: 0 },
    chest: { twist: brut.chest.twist, bend: brut.chest.bend - 10, lean: brut.chest.lean },
    head: { yaw: brut.head.yaw, pitch: brut.head.pitch + 6, roll: 0 },
    armL: { space: 'world', hand: [ouvre, 1.38, .34], elbow: [.8, -.6, -.2], palm: [-.2, -.3, .9], clav: [6, -4], fingers: HAND.open },
    armR: { space: 'world', hand: [-ouvre + .04, 1.36, .08], elbow: [-.8, -.6, -.2], palm: [.2, -.3, .9], clav: [6, -4], fingers: HAND.open },
  }), 'chest')
  const recule = attach(vary(brut, {
    pelvis: { pos: [G.pos[0], G.pos[1] - bas, G.pos[2] - .06], yaw: G.yaw - 3, pitch: G.pitch + 5, roll: 0 },
    chest: { twist: brut.chest.twist - 3, bend: brut.chest.bend + 5, lean: brut.chest.lean },
  }), 'chest')
  const g = attach(brut, 'chest')
  return {
    name: 'echappee', react: true,
    visage: [{ nom: 'effort', de: 0, a: 8 }],
    keys: [
      { f: 0, pose: g, label: 'garde' },
      { f: 3, pose: casse, label: 'rompt', ease: 'out', shift: { head: 1 } },
      { f: 9, pose: recule, label: 'recule', ease: 'sine' },
      { f: 18, pose: g, label: 'garde', ease: 'sine' },
    ],
  }
}
