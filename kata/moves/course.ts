// La course de combat : buste penché, bras qui balancent, grandes foulées. Boucle de 38 images
// (deux foulées, 3,1 pas par seconde, comme une vraie course à 5 m/s), sur place : le jeu déplace (`travel`). Le mouvement est écrit image par image, parce qu'un pied
// posé doit reculer exactement à la vitesse du sol, puis fouetter vers l'arrière et revenir genou haut.
import type { Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

type V3 = [number, number, number]
export type Course = {
  cycle?: number      // images par cycle (deux foulées) : 24 = 5 pas par seconde, la cadence d'un sprint
  talon?: number      // flexion du pied pendant le retour (°)
  attaque?: number    // angle du talon à la pose du pied (°)
  bascule?: number    // roulis du bassin à chaque appui (°)
  deport?: number     // déport latéral du bassin vers le pied d'appui (m)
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
  // Mesures d'une vraie course à 5 m/s (Clark et al., cuisse filmée de 3 à 10 m/s) : 3,1 pas par seconde, pied au sol
  // 0,17 s, la cuisse ne monte qu'à 35-40° devant (pas à l'horizontale : ça, c'est un exercice de montées de genoux),
  // elle part à 30-35° derrière à la poussée, et le talon remonte vers la fesse pendant le retour.
  const { cycle: N = 38, vitesse: V = 5, appui: S = 10, pose: zc = .41, lever: H = .44, griffe = .1, penche = 9, buste = 9, hauteur = .89, rebond = .035, epaules = 15, ecart = .7, recul = -.04, bras = 1, talon = 40, attaque = 13, bascule = 5, deport = .015 } = o
  const v = V / 60, pas = N / 2, sm = (u: number) => .5 - .5 * Math.cos(Math.PI * u)
  const bx = brut.pelvis.pos[0]
  // Trajet du pied pendant le retour, par rapport à la hanche : il continue d'abord vers l'arrière en montant,
  // le talon passe haut derrière la cuisse, puis le pied file bas vers l'avant et se pose en reculant déjà.
  const zTd = zc, zTo = zc - v * S, D = .2 * (N - S) * v
  const P: [number, number][] = [[zTo + D, 0], [zTo, 0], [zTo - .08, .26 * H / .5], [zTo + .12, H], [-.16, .8 * H], [zTd + griffe, .13], [zTd, 0], [zTd - D, 0]]
  const cr = (i: number, t: number, k: 0 | 1) => { const [a, b, c, d] = [P[i][k], P[i + 1][k], P[i + 2][k], P[i + 3][k]]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) }
  const jambe = (leg: Pose['legL'], ph: number, yaw: number): Pose['legL'] => {
    ph = ((ph % N) + N) % N
    const x = leg.ball[0] * ecart
    if (ph <= S) return { ball: [x, 0, recul + zc - v * ph], yaw, heel: attaque + (58 - attaque) * (ph / S) ** 2 }
    const u = (ph - S) / (N - S), i = Math.min(4, Math.floor(u * 5)), t = u * 5 - i
    return { ball: [x, Math.max(0, cr(i, t, 1)), recul + cr(i, t, 0)], yaw, heel: 58 - (58 - attaque) * sm(Math.min(1, u / .9)) + talon * Math.sin(Math.PI * u) ** 2, knee: [x > 0 ? .1 : -.1, .1, 1] }
  }
  // Les bras balancent à l'opposé des jambes, coudes pliés, poings fermés : devant, le poing monte à hauteur du
  // menton ; derrière, il passe la hanche. Positions données par rapport à l'épaule, qui avance avec le buste penché.
  const incl = (penche + buste * .7) * Math.PI / 180
  // Bras : devant, le poing monte au menton, coude serré ; derrière, le bras s'ouvre et le poing passe loin derrière
  // la hanche. Le trajet est une courbe (le poing descend en passant le long du corps), pas un aller-retour droit.
  const poing = (cote: 1 | -1, k: number, py: number, tw: number): Pose['armL'] => {   // k : -1 derrière, +1 devant
    const ey = py + .5 * Math.cos(incl), ez = recul + .5 * Math.sin(incl), f = (k + 1) / 2, bas = 1 - k * k
    const y = ey - .4 + .38 * f ** 1.3 * bras - .05 * bas, z = ez - .3 * bras + (.3 * bras + .32) * f - cote * tw * .004
    return { space: 'world', hand: [cote * (.24 - .13 * f), y, z], elbow: [cote * (.5 - .2 * f), -.5, -.8], palm: [-cote, 0, .1], clav: [2 + 5 * f, 8 * k], fingers: brut.armL.fingers }
  }
  const image = (t: number): Pose => {
    // ph : 0 au milieu de l'appui gauche, pi au milieu de l'appui droit. Tout le haut du corps réagit aux appuis avec
    // un peu de retard, de bas en haut : bassin, puis buste, puis tête, puis bras. C'est ce décalage qui fait vivant.
    const a = 2 * Math.PI * t / N, ph = 2 * Math.PI * (t - S / 2) / N, c1 = Math.cos(ph), c2 = Math.cos(2 * ph - .5)
    const py = hauteur - rebond * (Math.cos(2 * ph) + .25 * Math.cos(4 * ph - .8)), sw = Math.sin(a + .5), swB = Math.sin(a + .15), swT = Math.sin(a - .1)
    const tw = -epaules * swB
    return attach(vary(brut, {
      pelvis: { pos: [bx * .3 + deport * c1, py, recul + .012 * c2], yaw: brut.pelvis.yaw * .15 + 9 * sw, pitch: penche + 2.5 * c2, roll: bascule * c1 },
      chest: { twist: tw, bend: brut.chest.bend * .5 + buste + 3.5 * Math.cos(2 * ph - 1.1), lean: -bascule * .8 * Math.cos(ph - .3) },
      head: { yaw: brut.head.yaw * .3 - tw * .45 - 4 * swT, pitch: brut.head.pitch - 6 - 2.5 * Math.cos(2 * ph - 1.6), roll: -bascule * .25 * Math.cos(ph - .6) },
      // jambe gauche devant (sw > 0 vers la pose du pied gauche) : bras droit devant ; le bras gauche a un temps de retard
      armL: poing(1, -Math.sin(a + .6), py, tw), armR: poing(-1, Math.sin(a + .78), py, tw),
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
