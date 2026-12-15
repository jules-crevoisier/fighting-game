// Kata : un mouvement = des poses clés + un rythme par partie du corps.
// Chaque groupe (bassin, buste, tête, bras, jambes) a sa propre courbe et peut
// partir en avance ou en retard : c'est ce qui donne la chaîne hanche → buste → bras.
import type { Rig } from './rig.ts'
import { solve, type Pose, type FramePose, type Arm, type Leg, type Solved, type Mix } from './pose.ts'

export const FPS = 60
export const GROUPS = ['pelvis', 'chest', 'head', 'armL', 'armR', 'legL', 'legR'] as const
export type Group = typeof GROUPS[number]
export type EaseName = 'linear' | 'in' | 'out' | 'inOut' | 'snap' | 'settle' | 'flow' | 'hold' | 'whip'
export type Ease = EaseName | ((u: number) => number)
export type Key = {
  f: number                                   // image (60 par seconde)
  pose: Pose
  label?: string
  ease?: Ease | Partial<Record<Group, Ease>>  // courbe d'arrivée sur cette pose
  shift?: Partial<Record<Group, number>>      // avance (-) ou retard (+) en images, par groupe
}
export type FrameData = { startup: number, active: number, recovery: number, limb: 'armL' | 'armR' | 'legL' | 'legR', power?: boolean, range?: number }
export type Move = {
  name: string
  loop?: boolean
  keys: Key[]
  data?: FrameData                            // coup : images de départ, actives, de retour
  pivots?: ('legL' | 'legR')[]                // pieds autorisés à pivoter sur la plante
  note?: string
}

const EASES: Record<Exclude<EaseName, 'flow'>, (u: number) => number> = {
  linear: u => u,
  in: u => u * u,
  out: u => 1 - (1 - u) ** 3,
  inOut: u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2,
  snap: u => 1 - (1 - u) ** 5,                       // arrivée très sèche (impact)
  whip: u => u < .35 ? .12 * (u / .35) ** 2 : .12 + .88 * (1 - (1 - (u - .35) / .65) ** 3.2),   // départ retenu puis fouetté
  settle: u => 1 - (1 - u) ** 2 * Math.cos(u * Math.PI * 1.15) * (1 - u * .35),   // léger dépassement puis retour
  hold: u => u >= 1 ? 1 : 0,
}
/** Courbe en avance : le groupe finit son trajet avant la pose (les hanches mènent le coup). */
export const early = (k: number): Ease => u => EASES.inOut(Math.min(1, u * k))
/** Fouetté retardé : le membre attend que le corps soit lancé, puis part d'un coup. */
export const late = (k: number): Ease => u => EASES.whip(u ** k)
const easeOf = (k: Key, g: Group): Ease => typeof k.ease === 'object' ? (k.ease[g] ?? 'inOut') : (k.ease ?? 'inOut')

const flatArm = (a: Arm) => [...a.hand, ...a.elbow, ...a.palm, ...(a.fwd ?? [0, 0, 0]), a.fwd ? 1 : 0, ...(a.clav ?? [0, 0]), ...a.fingers]
const unflatArm = (n: number[], like: Arm): Arm => ({ space: like.space, hand: n.slice(0, 3) as any, elbow: n.slice(3, 6) as any, palm: n.slice(6, 9) as any, fwd: n[12] > .5 ? n.slice(9, 12) as any : undefined, clav: [n[13], n[14]], fingers: n.slice(15) })
const flatLeg = (l: Leg) => [...l.ball, l.yaw, l.heel, l.roll ?? 0, l.toe ?? NaN, ...(l.knee ?? [NaN, NaN, NaN])]
const unflatLeg = (n: number[]): Leg => ({ ball: n.slice(0, 3) as any, yaw: n[3], heel: n[4], roll: n[5], toe: Number.isNaN(n[6]) ? undefined : n[6], knee: Number.isNaN(n[7]) ? undefined : n.slice(7, 10) as any })
const flat = (p: Pose, g: Group): number[] => g === 'pelvis' ? [...p.pelvis.pos, p.pelvis.yaw, p.pelvis.pitch, p.pelvis.roll] : g === 'chest' ? [p.chest.twist, p.chest.bend, p.chest.lean] : g === 'head' ? [p.head.yaw, p.head.pitch, p.head.roll] : g === 'armL' || g === 'armR' ? flatArm(p[g]) : flatLeg(p[g])
const lerp = (a: number[], b: number[], u: number) => a.map((x, i) => x + (b[i] - x) * u)
const catmull = (p0: number[], p1: number[], p2: number[], p3: number[], u: number) => p1.map((_, i) => {
  const a = p0[i], b = p1[i], c = p2[i], d = p3[i], u2 = u * u, u3 = u2 * u
  return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3)
})

export const length = (m: Move) => m.keys[m.keys.length - 1].f

/** Pose d'une image : interpole chaque groupe avec sa courbe et son décalage. */
export function evaluate(m: Move, t: number): FramePose {
  const K = m.keys, n = K.length, total = length(m)
  const out: any = {}
  for (const g of GROUPS) {
    const times = K.map(k => Math.max(0, Math.min(total, k.f + (k.shift?.[g] ?? 0))))
    let i = 0
    while (i < n - 2 && t >= times[i + 1]) i++
    const span = times[i + 1] - times[i]
    let u = span > 1e-6 ? Math.max(0, Math.min(1, (t - times[i]) / span)) : 1
    const e = easeOf(K[i + 1], g)
    const a = K[i].pose, b = K[i + 1].pose
    const isArm = g === 'armL' || g === 'armR'
    let val: number[] | null = null
    if (e === 'flow') {
      const prev = i > 0 ? K[i - 1].pose : m.loop ? K[n - 2].pose : a, next = i < n - 2 ? K[i + 2].pose : m.loop ? K[1].pose : b
      if (!isArm || [prev, a, b, next].every(p => (p as any)[g].space === (a as any)[g].space)) val = catmull(flat(prev, g), flat(a, g), flat(b, g), flat(next, g), u)
      else u = EASES.inOut(u)
    } else u = typeof e === 'function' ? e(u) : EASES[e](u)
    if (isArm) {
      const A = a[g], B = b[g]
      if (val) out[g] = [{ w: 1, v: unflatArm(val, A) }]
      else if (A.space === B.space) out[g] = [{ w: 1, v: unflatArm(lerp(flatArm(A), flatArm(B), u), A) }]
      else out[g] = [{ w: 1 - u, v: A }, { w: u, v: B }] as Mix<Arm>
    } else {
      val ??= lerp(flat(a, g), flat(b, g), u)
      if (g === 'pelvis') out.pelvis = { pos: val.slice(0, 3), yaw: val[3], pitch: val[4], roll: val[5] }
      else if (g === 'chest') out.chest = { twist: val[0], bend: val[1], lean: val[2] }
      else if (g === 'head') out.head = { yaw: val[0], pitch: val[1], roll: val[2] }
      else out[g] = unflatLeg(val)
    }
  }
  return out as FramePose
}

export type Baked = { move: Move, frames: Solved[], poses: FramePose[] }
/** Calcule toutes les images (une par 1/60 s). Une boucle ne répète pas sa dernière image. */
export function bake(rig: Rig, m: Move): Baked {
  const n = length(m) + (m.loop ? 0 : 1)
  const poses = Array.from({ length: n }, (_, t) => evaluate(m, t))
  return { move: m, poses, frames: poses.map(p => solve(rig, p)) }
}
