// Garde de combat (pose de référence de tous les coups). Mesures en mètres pour un
// corps de 1,78 m ; l'outil les met à l'échelle du squelette.
// Garde « orthodoxe » : pied gauche devant, buste ouvert vers la caméra de jeu (côté -X).
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

const brut: Pose = {
  pelvis: { pos: [-.03, .9, .0], yaw: -40, pitch: 5, roll: 0 },
  chest: { twist: -6, bend: 14, lean: 0 },
  head: { yaw: -8, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.07, 1.36, .40], elbow: [.3, -1, -.2], palm: [-1, -.15, -.2], clav: [8, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.15, 1.29, .15], elbow: [-.35, -1, -.3], palm: [.8, -.1, .6], clav: [10, 2], fingers: HAND.fist },
  legL: { ball: [.13, 0, .31], yaw: -6, heel: 0, knee: [.22, .1, 1] },
  legR: { ball: [-.21, 0, -.25], yaw: -50, heel: 16, knee: [-.75, .1, .65] },
}
/** Garde : les mains sont attachées au buste, elles suivent donc tout mouvement du corps. */
export const garde = attach(brut, 'chest')

// Respiration de garde : léger rebond sur les appuis, le buste respire, les pieds ne bougent pas.
const bas = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.03, .885, .012], pitch: 6 }, chest: { twist: -7, bend: 15.5, lean: 0 }, legR: { ...brut.legR, heel: 19 } }), 'chest')
const haut = vary(garde, { chest: { twist: -5.2, bend: 13.2, lean: 0 }, pelvis: { ...garde.pelvis, pos: [-.03, .903, -.006] } })
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 13, pose: bas, label: 'appui', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 27, pose: haut, label: 'souffle', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 40, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
