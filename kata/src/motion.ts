// Kata : un mouvement = des poses clés + un rythme par partie du corps.
// Chaque groupe (bassin, buste, tête, bras, jambes) a sa propre courbe et peut
// partir en avance ou en retard : c'est ce qui donne la chaîne hanche → buste → bras.
import type { Rig } from './rig.ts'
import * as T from 'three'
import { collisions, restBase, centerOfMass } from './check.ts'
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

export type Baked = { move: Move, frames: Solved[], poses: FramePose[], adapted: number }

/** Adapte une pose clé à la morphologie du squelette : une main ou un avant-bras qui entrerait
 * dans le buste, la tête ou une jambe est écarté juste assez. Renvoie la pose et l'écart appliqué. */
export function fit(rig: Rig, pose: Pose): { pose: Pose, moved: number } {
  const base = restBase(rig), margin = .005 * rig.scale
  const armOf = (part: string) => /^(ForeArm|hand)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
  let p = pose, moved = 0
  for (let it = 0; it < 24; it++) {
    const sv = solve(rig, { ...p, armL: [{ w: 1, v: p.armL }], armR: [{ w: 1, v: p.armR }] })
    const push: Partial<Record<'L' | 'R', { d: number, v: T.Vector3 }>> = {}
    for (const h of collisions(rig, sv, base, margin)) {
      const sa = armOf(h.pa), sb = armOf(h.pb)
      for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) {
        if (!sd) continue
        const k = sa && sb ? .5 : 1
        if (!push[sd] || h.depth > push[sd]!.d) push[sd] = { d: h.depth, v: h.push.clone().multiplyScalar(sg * k * (h.depth + margin) * .8) }
      }
    }
    if (!push.L && !push.R) break
    const next: Pose = { ...p }
    for (const sd of ['L', 'R'] as const) {
      const u = push[sd]; if (!u) continue
      const key = sd === 'L' ? 'armL' : 'armR', a = p[key]
      const q = a.space === 'world' ? new T.Quaternion() : sv.D[rig.idx.get(a.space === 'chest' ? 'Spine2' : a.space === 'pelvis' ? 'Hips' : 'Head')!]
      const v = u.v.clone().applyQuaternion(q.clone().invert()).multiplyScalar(1 / rig.scale)
      next[key] = { ...a, hand: [a.hand[0] + v.x, a.hand[1] + v.y, a.hand[2] + v.z] }
      moved = Math.max(moved, u.d)
    }
    p = next
  }
  return { pose: p, moved }
}

/** Accélération horizontale maximale du centre de masse (m/s² pour un corps de référence), mesurée sur ±2 images. */
function peakAccel(c: [number, number][], loop: boolean, scale: number) {
  const n = c.length, at = (t: number) => loop ? c[(t % n + n) % n] : c[Math.max(0, Math.min(n - 1, t))]
  let pk = 0
  for (let t = 0; t < n; t++) { const a = at(t - 2), b = at(t + 2); pk = Math.max(pk, Math.hypot(a[0] + b[0] - 2 * c[t][0], a[1] + b[1] - 2 * c[t][1]) * FPS * FPS / 4 / scale) }
  return pk
}
/** Trajectoire la plus proche de `c` dont l'accélération est adoucie (moindres carrés), extrémités conservées. */
function smoothPath(c: number[], lambda: number, loop: boolean) {
  const n = c.length, A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n)
  const idx = (t: number) => loop ? (t % n + n) % n : Math.max(0, Math.min(n - 1, t))
  for (let t = 0; t < n; t++) {
    const row: [number, number][] = [[idx(t - 1), 1], [t, -2], [idx(t + 1), 1]]
    for (const [i, wi] of row) for (const [j, wj] of row) A[i][j] += wi * wj
    A[t][t] += lambda; b[t] += lambda * c[t]
  }
  if (!loop) for (const t of [0, n - 1]) { A[t].fill(0); A[t][t] = 1; b[t] = c[t] }
  for (let i = 0; i < n; i++) {           // élimination de Gauss avec pivot
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (!f) continue; for (let k = i; k < n; k++) A[r][k] -= f * A[i][k]; b[r] -= f * b[i] }
  }
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) { let v = b[i]; for (let k = i + 1; k < n; k++) v -= A[i][k] * x[k]; x[i] = v / A[i][i] }
  return x
}
/** Physique : si le centre de masse accélère plus qu'un corps ne le peut sur ses appuis, le bassin
 * compense (il recule quand un bras part, il se laisse emporter ensuite). Pieds et poing d'impact inchangés. */
function steady(rig: Rig, m: Move, poses: FramePose[], frames: Solved[], limit = 24) {
  const com = () => frames.map(f => { const c = centerOfMass(rig, f); return [c.x, c.z] as [number, number] })
  for (let pass = 0; pass < 4; pass++) {
    const c = com()
    if (peakAccel(c, !!m.loop, rig.scale) <= limit) break
    let lo = 1e-3, hi = 50, best = c
    for (let k = 0; k < 18; k++) {
      const lam = Math.sqrt(lo * hi)
      const xs = smoothPath(c.map(p => p[0]), lam, !!m.loop), zs = smoothPath(c.map(p => p[1]), lam, !!m.loop)
      const cand = xs.map((x, t) => [x, zs[t]] as [number, number])
      if (peakAccel(cand, !!m.loop, rig.scale) <= limit * .92) { best = cand; lo = lam } else hi = lam
    }
    poses.forEach((p, t) => { p.pelvis = { ...p.pelvis, pos: [p.pelvis.pos[0] + (best[t][0] - c[t][0]) / rig.scale, p.pelvis.pos[1], p.pelvis.pos[2] + (best[t][1] - c[t][1]) / rig.scale] } })
    frames = poses.map(p => solve(rig, p))
  }
  return frames
}

/** Calcule toutes les images (une par 1/60 s). Une boucle ne répète pas sa dernière image.
 * Chaque pose clé est d'abord adaptée à la morphologie du squelette (voir `fit`). */
export function bake(rig: Rig, m: Move, adapt = true): Baked {
  let adapted = 0
  if (adapt) {
    const seen = new Map<Pose, Pose>()
    m = { ...m, keys: m.keys.map(k => { if (!seen.has(k.pose)) { const r = fit(rig, k.pose); seen.set(k.pose, r.pose); adapted = Math.max(adapted, r.moved) } return { ...k, pose: seen.get(k.pose)! } }) }
  }
  const n = length(m) + (m.loop ? 0 : 1)
  const poses = Array.from({ length: n }, (_, t) => evaluate(m, t))
  let frames = poses.map(p => solve(rig, p))
  if (adapt) frames = steady(rig, m, poses, frames)
  if (adapt) {
    // Entre deux poses clés, un bras peut encore frôler le corps (trajet en ligne droite).
    // On ajoute alors une déviation en cloche, nulle sur les poses clés : le rythme ne change pas.
    const base = restBase(rig), margin = .005 * rig.scale
    const armOf = (part: string) => /^(ForeArm|hand)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
    const src = frames.map(f => f.arms!)
    const humps: { sd: 'L' | 'R', a: number, b: number, c: number, v: T.Vector3 }[] = []
    const sm = (u: number) => u * u * (3 - 2 * u)
    const offset = (sd: 'L' | 'R', t: number) => humps.reduce((o, h) => h.sd !== sd || t <= h.a || t >= h.b ? o : o.addScaledVector(h.v, t <= h.c ? sm((t - h.a) / (h.c - h.a)) : sm((h.b - t) / (h.b - h.c))), new T.Vector3())
    for (let it = 0; it < 6; it++) {
      let any = false
      for (let k = 0; k < m.keys.length - 1; k++) {
        const a = m.keys[k].f, b = m.keys[k + 1].f
        const worst: Partial<Record<'L' | 'R', { d: number, t: number, v: T.Vector3 }>> = {}
        for (let t = a + 1; t < Math.min(b, n); t++) for (const h of collisions(rig, frames[t], base, margin)) {
          const sa = armOf(h.pa), sb = armOf(h.pb)
          for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) if (sd && (!worst[sd] || h.depth > worst[sd]!.d)) worst[sd] = { d: h.depth, t, v: h.push.clone().multiplyScalar(sg * (sa && sb ? .5 : 1) * (h.depth + margin)) }
        }
        for (const sd of ['L', 'R'] as const) if (worst[sd]) { humps.push({ sd, a, b, c: worst[sd]!.t, v: worst[sd]!.v }); adapted = Math.max(adapted, worst[sd]!.d); any = true }
      }
      if (!any) break
      frames = poses.map((p, t) => {
        const oL = offset('L', t), oR = offset('R', t)
        if (!oL.lengthSq() && !oR.lengthSq()) return frames[t]
        const shift = (arm: Arm, o: T.Vector3): Arm => ({ ...arm, hand: [arm.hand[0] + o.x / rig.scale, arm.hand[1] + o.y / rig.scale, arm.hand[2] + o.z / rig.scale] })
        return solve(rig, { ...p, armL: oL.lengthSq() ? [{ w: 1, v: shift(src[t].L, oL) }] : p.armL, armR: oR.lengthSq() ? [{ w: 1, v: shift(src[t].R, oR) }] : p.armR })
      })
    }
  }
  return { move: m, poses, frames, adapted }
}
