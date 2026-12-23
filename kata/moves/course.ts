// La course de combat : buste penché, bras qui balancent, grandes foulées. Boucle de 30 images
// (deux foulées, 4 pas par seconde, autant de temps en l'air qu'au sol : plus court, c'est un piétinement genoux hauts), sur place : le jeu déplace (`travel`). Le mouvement est écrit image par image, parce qu'un pied
// posé doit reculer exactement à la vitesse du sol, puis fouetter vers l'arrière et revenir genou haut.
import type { Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

type V3 = [number, number, number]
export type Course = {
  cycle?: number      // images par cycle (deux foulées) : 24 = 5 pas par seconde, la cadence d'un sprint
  bras?: number       // ampleur du balancier des bras (1 = normal)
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
  const { cycle: N = 30, vitesse: V = 5, appui: S = 8, pose: zc = .3, lever: H = .42, griffe = .1, penche = 12, buste = 10, hauteur = .92, rebond = .035, epaules = 10, ecart = .7, recul = -.07, bras = 1 } = o
  const v = V / 60, pas = N / 2, sm = (u: number) => .5 - .5 * Math.cos(Math.PI * u)
  const bx = brut.pelvis.pos[0]
  const jambe = (leg: Pose['legL'], ph: number, yaw: number): Pose['legL'] => {
    ph = ((ph % N) + N) % N
    const x = leg.ball[0] * ecart
    if (ph <= S) return { ball: [x, 0, zc - v * ph], yaw, heel: 4 + 50 * (ph / S) ** 2 }
    // Retour : le talon fouette haut derrière, le genou monte devant, le pied dépasse sa place de pose puis
    // revient vers le sol en reculant déjà (il « griffe »), si bien qu'il touche à la vitesse du sol.
    // Le talon monte d'abord vers la fesse, pied encore derrière (l'autre pied se pose à ce moment) ; puis le genou
    // part devant, pied sous le genou ; enfin le pied dépasse sa place de pose et redescend en reculant déjà.
    const u = (ph - S) / (N - S), up = Math.sin(Math.PI * u ** .7), z0 = zc - v * S
    const w = Math.min(1, Math.max(0, (u - .12) / .68))
    const z = u < .8 ? z0 - .06 * Math.sin(Math.PI * Math.min(1, u / .3)) + (zc + griffe - z0) * sm(w) : zc + griffe * (1 - ((u - .8) / .2) ** 2)
    return { ball: [x, H * up, z], yaw, heel: 54 - 50 * sm(u) + 30 * up, knee: [x > 0 ? .1 : -.1, .2, 1] }
  }
  // Les bras balancent à l'opposé des jambes, coudes pliés, poings fermés : devant, le poing monte à hauteur du
  // menton ; derrière, il passe la hanche. Positions données par rapport à l'épaule, qui avance avec le buste penché.
  const incl = (penche + buste * .7) * Math.PI / 180
  const poing = (cote: 1 | -1, k: number, py: number): Pose['armL'] => {   // k : -1 derrière, +1 devant
    const ey = py + .5 * Math.cos(incl), ez = recul + .5 * Math.sin(incl), f = (k + 1) / 2
    return { space: 'world', hand: [cote * (.2 - .06 * f), ey - .34 + .3 * f * bras, ez - .2 * bras + (.2 * bras + .3) * f], elbow: [cote * .35, -.5, -.8], palm: [-cote, 0, .1], clav: [2 + 4 * f, 6 * k], fingers: brut.armL.fingers }
  }
  const image = (t: number): Pose => {
    const a = 2 * Math.PI * t / N, py = hauteur - rebond * Math.cos(2 * Math.PI * (t - S / 2) / pas), sw = Math.sin(a + .5)
    return attach(vary(brut, {
      pelvis: { pos: [bx * .3, py, recul], yaw: brut.pelvis.yaw * .15 + 6 * sw, pitch: penche, roll: 0 },
      chest: { twist: -epaules * sw, bend: brut.chest.bend * .5 + buste, lean: 0 },
      head: { yaw: brut.head.yaw * .3, pitch: brut.head.pitch - 6, roll: 0 },
      // jambe gauche devant (sw > 0 vers la pose du pied gauche) : bras droit devant
      armL: poing(1, -Math.sin(a + .9), py), armR: poing(-1, Math.sin(a + .9), py),
      legL: jambe(brut.legL, t, brut.legL.yaw * .4),
      legR: jambe(brut.legR, t + pas, brut.legR.yaw * .2),
    }), 'chest')
  }
  const noms: Record<number, string> = { 0: 'pose du pied avant', [S]: 'poussée', [pas]: 'pose du pied arrière', [pas + S]: 'poussée' }
  return {
    name: 'run', loop: true, travel: V,
    keys: Array.from({ length: N + 1 }, (_, t) => ({ f: t, pose: image(t % N), label: noms[t % N] ?? '', ...(t ? { ease: 'linear' as const } : {}) })),
  }
}
