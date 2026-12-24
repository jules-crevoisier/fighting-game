// Garde de combat (pose de référence de tous les coups). Mesures en mètres pour un
// corps de 1,78 m ; l'outil les met à l'échelle du squelette.
// Garde « orthodoxe » : pied gauche devant, buste ouvert vers la caméra de jeu (côté -X).
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

// Garde haute de boxeur, lue sur un vrai corps : genoux fléchis d'une vingtaine de degrés seulement, poids sur
// l'avant des pieds, talon arrière décollé, pied avant tourné comme le bassin (une hanche ne tourne pas à plus
// de 45 à 50° : pied droit devant avec le bassin de profil est impossible), menton rentré derrière l'épaule avant.
const brut: Pose = {
  pelvis: { pos: [-.02, .965, .0], yaw: -36, pitch: 4, roll: 0 },
  chest: { twist: -8, bend: 11, lean: 0 },
  head: { yaw: -6, pitch: 8, roll: 0 },
  armL: { space: 'world', hand: [.09, 1.43, .41], elbow: [.25, -1, -.15], palm: [-1, -.15, -.2], clav: [4, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.13, 1.38, .17], elbow: [-.3, -1, -.3], palm: [.8, -.1, .6], clav: [5, 0], fingers: HAND.fist },
  legL: { ball: [.10, 0, .27], yaw: -14, heel: 0 },
  legR: { ball: [-.17, 0, -.22], yaw: -48, heel: 20 },
}
/** Garde : les mains sont attachées au buste, elles suivent donc tout mouvement du corps. */
export const garde = attach(brut, 'chest')

// Respiration de garde : léger rebond sur les appuis, le buste respire, les pieds ne bougent pas.
const bas = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .945, .014], pitch: 5.5 }, chest: { twist: -9.5, bend: 13, lean: 0 }, legR: { ...brut.legR, heel: 25 } }), 'chest')
const haut = vary(garde, { chest: { twist: -7, bend: 10, lean: 0 }, pelvis: { ...garde.pelvis, pos: [-.02, .972, -.006] } })
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 13, pose: bas, label: 'appui', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 27, pose: haut, label: 'souffle', ease: 'flow', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 40, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
