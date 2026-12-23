// La course de combat : buste penché, garde haute, grandes foulées. Boucle de 16 images
// (deux foulées), sur place : le jeu déplace (`travel`). Le mouvement est écrit image par image, parce qu'un pied
// posé doit reculer exactement à la vitesse du sol, puis fouetter vers l'arrière et revenir genou haut.
import type { Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

type V3 = [number, number, number]
export type Course = {
  vitesse?: number    // m/s, pour un corps de 1,78 m
  appui?: number      // images au sol par foulée (sur 8)
  pose?: number       // où le pied se pose, devant le bassin (m)
  lever?: number      // hauteur du pied pendant le retour (m)
  griffe?: number     // dépassement du pied vers l'avant avant la pose (m)
  penche?: number     // inclinaison du bassin vers l'avant (°)
  buste?: number      // flexion du buste en plus de la garde (°)
  hauteur?: number    // hauteur du bassin (m) : plus haut qu'en garde, les jambes se tendent à la poussée
  rebond?: number     // oscillation verticale (m)
  epaules?: number    // contre-rotation du buste (°)
  recul?: number      // place du bassin par rapport aux appuis (m, négatif = en arrière)
  ecart?: number      // écart des pieds, en part de celui de la garde
}

export function courseDe(brut: Pose, o: Course = {}): Move {
  const { vitesse: V = 5, appui: S = 5, pose: zc = .25, lever: H = .34, griffe = .14, penche = 18, buste = 9, hauteur = .975, rebond = .025, epaules = 8, ecart = .7, recul = -.035 } = o
  const v = V / 60, sm = (u: number) => .5 - .5 * Math.cos(Math.PI * u)
  const [bx, by] = brut.pelvis.pos, garde = attach(brut, 'chest')
  const jambe = (leg: Pose['legL'], ph: number, yaw: number): Pose['legL'] => {
    ph = ((ph % 16) + 16) % 16
    const x = leg.ball[0] * ecart
    if (ph <= S) return { ball: [x, 0, zc - v * ph], yaw, heel: 4 + 50 * (ph / S) ** 2 }
    // Retour : le talon fouette haut derrière, le genou monte devant, le pied dépasse sa place de pose puis
    // revient vers le sol en reculant déjà (il « griffe »), si bien qu'il touche à la vitesse du sol.
    const u = (ph - S) / (16 - S), up = Math.sin(Math.PI * u), z0 = zc - v * S
    const z = u < .8 ? z0 + (zc + griffe - z0) * sm(u / .8) : zc + griffe * (1 - ((u - .8) / .2) ** 2)
    return { ball: [x, H * up ** .8, z], yaw, heel: 54 - 50 * sm(u) + 24 * up, knee: [x > 0 ? .1 : -.1, .2, 1] }
  }
  const image = (t: number): Pose => {
    const a = 2 * Math.PI * t / 16, dy = hauteur - by - rebond * Math.cos(2 * Math.PI * (t - S / 2) / 8), sw = Math.sin(a + .6)
    // les bras restent ceux de la garde, portés par le buste : c'est sa contre-rotation qui les fait pomper
    return vary(garde, {
      pelvis: { pos: [bx * .3, by + dy, recul], yaw: brut.pelvis.yaw * .3 + 5 * sw, pitch: penche, roll: 0 },
      chest: { twist: brut.chest.twist * .3 - epaules * sw, bend: brut.chest.bend + buste, lean: 0 },
      head: { yaw: brut.head.yaw * .3, pitch: brut.head.pitch - buste * .6, roll: 0 },
      legL: jambe(brut.legL, t, brut.legL.yaw * .4),
      legR: jambe(brut.legR, t + 8, brut.legR.yaw * .2),
    })
  }
  const noms: Record<number, string> = { 0: 'pose du pied avant', [S]: 'poussée', 8: 'pose du pied arrière', [8 + S]: 'poussée' }
  return {
    name: 'run', loop: true, travel: V,
    keys: Array.from({ length: 17 }, (_, t) => ({ f: t, pose: image(t % 16), label: noms[t % 16] ?? '', ...(t ? { ease: 'linear' as const } : {}) })),
  }
}
