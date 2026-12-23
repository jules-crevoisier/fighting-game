// Poses extrêmes : sert à éprouver un squelette et ses poids (épaules, hanches, taille, cou, mains), pas à être joué.
// npx tsx kata/kata.ts kata/moves/extremes.ts --sans-film --rig <rig.glb> --sortie <dossier>
import { HAND, type Pose } from '../src/pose.ts'
import { vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

const debout: Pose = {
  pelvis: { pos: [0, .97, 0], yaw: 0, pitch: 0, roll: 0 },
  chest: { twist: 0, bend: 0, lean: 0 },
  head: { yaw: 0, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.3, .8, .05], elbow: [.6, -.5, -.5], palm: [-1, 0, 0], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.3, .8, .05], elbow: [-.6, -.5, -.5], palm: [1, 0, 0], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ball: [.16, 0, .08], yaw: 8, heel: 0 },
  legR: { ball: [-.16, 0, .08], yaw: -8, heel: 0 },
}
const main = (x: number, y: number, z: number, coude: [number, number, number], paume: [number, number, number], doigts = HAND.open) =>
  ({ space: 'world' as const, hand: [x, y, z] as [number, number, number], elbow: coude, palm: paume, clav: [0, 0] as [number, number], fingers: doigts })
const P: [string, Pose][] = [
  ['debout', debout],
  ['bras au ciel', vary(debout, { armL: main(.18, 1.98, .0, [1, 0, .3], [-1, 0, 0]), armR: main(-.18, 1.98, .0, [-1, 0, .3], [1, 0, 0]), head: { yaw: 0, pitch: -25, roll: 0 } })],
  ['bras croisés devant', vary(debout, { armL: main(-.28, 1.32, .3, [.3, -1, .2], [0, 0, -1], HAND.fist), armR: main(.28, 1.2, .3, [-.3, -1, .2], [0, 0, -1], HAND.fist), head: { yaw: 0, pitch: 30, roll: 0 } })],
  ['bras en arrière', vary(debout, { armL: main(.3, 1.05, -.5, [.5, .2, -1], [0, 1, 0]), armR: main(-.3, 1.05, -.5, [-.5, .2, -1], [0, 1, 0]), chest: { twist: 0, bend: 0, lean: -14 } })],
  ['bras en croix, tête tournée', vary(debout, { armL: main(.78, 1.42, 0, [0, -1, -.3], [0, -1, 0]), armR: main(-.78, 1.42, 0, [0, -1, -.3], [0, -1, 0], HAND.fist), head: { yaw: 68, pitch: 0, roll: 0 } })],
  ['accroupi profond', vary(debout, { pelvis: { pos: [0, .44, -.08], yaw: 0, pitch: 18, roll: 0 }, chest: { twist: 0, bend: 0, lean: 22 }, legL: { ball: [.3, 0, .12], yaw: 30, heel: 0 }, legR: { ball: [-.3, 0, .12], yaw: -30, heel: 0 }, armL: main(.2, .75, .5, [.6, -.5, 0], [-1, 0, 0]), armR: main(-.2, .75, .5, [-.6, -.5, 0], [1, 0, 0]) })],
  ['coup de pied haut', vary(debout, { pelvis: { pos: [0, .95, -.1], yaw: -40, pitch: -14, roll: 0 }, chest: { twist: 10, bend: 0, lean: -16 }, legL: { ball: [.08, 1.42, .78], yaw: 0, heel: 30 }, legR: { ball: [-.1, 0, -.12], yaw: -60, heel: 0 }, armL: main(.3, 1.1, -.2, [.5, -.5, -.6], [-1, 0, 0], HAND.fist), armR: main(-.2, 1.35, .15, [-.5, -1, -.2], [1, 0, 0], HAND.fist) })],
  ['grande fente', vary(debout, { pelvis: { pos: [0, .56, 0], yaw: -30, pitch: 4, roll: 0 }, legL: { ball: [.16, 0, .82], yaw: 0, heel: 0 }, legR: { ball: [-.18, 0, -.86], yaw: -30, heel: 50 }, armL: main(.2, 1.25, .75, [.5, -.6, 0], [0, -1, 0], HAND.fist), armR: main(-.25, .95, -.3, [-.4, -.2, -1], [1, 0, 0], HAND.fist), chest: { twist: -20, bend: 0, lean: 14 } })],
  ['jambe écartée sur le côté', vary(debout, { pelvis: { pos: [-.12, .95, 0], yaw: 0, pitch: 0, roll: -10 }, legL: { ball: [.95, .75, .05], yaw: 20, heel: 0 }, legR: { ball: [-.2, 0, .05], yaw: -20, heel: 0 }, chest: { twist: 0, bend: -18, lean: 0 } })],
  ['buste vissé et penché', vary(debout, { pelvis: { pos: [0, .88, 0], yaw: 0, pitch: 8, roll: 0 }, chest: { twist: 62, bend: 0, lean: 44 }, head: { yaw: -30, pitch: -20, roll: 0 }, armL: main(.1, .8, .6, [.5, -.5, 0], [-1, 0, 0]), armR: main(.35, 1.3, -.25, [-.3, .3, -1], [1, 0, 0], HAND.fist) })],
  ['buste cambré, penché de côté', vary(debout, { chest: { twist: 0, bend: 30, lean: -30 }, head: { yaw: 0, pitch: -30, roll: 25 }, armL: main(.55, 1.75, -.1, [1, 0, -.3], [-1, 0, 0]), armR: main(-.4, .75, -.1, [-.6, -.5, -.5], [1, 0, 0]) })],
  ['direct tendu, poing fermé', vary(debout, { pelvis: { pos: [0, .9, .08], yaw: -55, pitch: 4, roll: 0 }, chest: { twist: -30, bend: 0, lean: 16 }, legL: { ball: [.14, 0, .5], yaw: -8, heel: 0 }, legR: { ball: [-.2, 0, -.5], yaw: -60, heel: 40 }, armR: main(.0, 1.42, .95, [-.4, -.6, 0], [0, -1, 0], HAND.fist), armL: main(.25, 1.3, .1, [.6, -1, -.3], [-.8, 0, .5], HAND.fist) })],
]
export const extremes: Move = { name: 'extremes', loop: false, keys: P.map(([label, pose], i) => ({ f: i * 12, pose, label, offBalance: true })) } as Move
