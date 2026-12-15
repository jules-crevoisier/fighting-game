import * as T from 'three'
import { B, CORE, Pose, quatDeg, Skeleton } from './rig'

// Format d'animation écrit à la main, image par image (60 images/s).
// Chaque clé ne précise que les canaux qui changent ; les autres héritent de
// la clé précédente. Les courbes sont des splines de Catmull-Rom par canal,
// reparamétrées par une courbe d'accélération : on obtient la souplesse
// d'un logiciel d'animation et des frappes sèches là où on le demande.

export type Ease = 'lin' | 'io' | 'out' | 'in' | 'snap' | 'hold' | 'back'
/** Description d'une pose : canaux nommés. Les os en degrés (ZXY). */
export type Desc = Partial<Record<BoneKey | 'root' | 'fist' | 'squash' | 'ikR' | 'ikL' | 'ik' | 'smear', number[]>>
export type BoneKey = keyof typeof B
export interface Key { f: number; p: Desc; e?: Ease }
export interface Clip {
  name: string
  len: number
  loop?: boolean
  keys: Key[]
  /** Images de fondu en entrée. */
  blend?: number
  /** Première image active (contact), pour caler le clip sur le moteur. */
  hit?: number
}

const ease = (e: Ease | undefined, t: number) => {
  switch (e) {
    case 'lin': return t
    case 'out': return 1 - (1 - t) ** 3
    case 'snap': return 1 - (1 - t) ** 5
    case 'in': return t * t * t
    case 'hold': return t < 1 ? 0 : 1
    case 'back': { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 }
    default: return t * t * (3 - 2 * t)
  }
}

/** Clés résolues : chaque clé porte toutes les valeurs. */
interface Baked { frames: number[]; eases: (Ease | undefined)[]; ch: Map<string, number[][]> }
const bakedCache = new WeakMap<Clip, Baked>()

function bake(c: Clip, base: Desc): Baked {
  const b = bakedCache.get(c)
  if (b) return b
  const ch = new Map<string, number[][]>()
  const names = new Set<string>(Object.keys(base))
  for (const k of c.keys) for (const n of Object.keys(k.p)) names.add(n)
  for (const n of names) {
    let cur = (base as any)[n] ?? defaultOf(n)
    const vals: number[][] = []
    for (const k of c.keys) { if ((k.p as any)[n]) cur = (k.p as any)[n]; vals.push(cur) }
    ch.set(n, vals)
  }
  const out = { frames: c.keys.map(k => k.f), eases: c.keys.map(k => k.e), ch }
  bakedCache.set(c, out)
  return out
}

function defaultOf(n: string) {
  if (n === 'fist') return [1, 1]
  if (n === 'squash') return [1]
  if (n === 'ik') return [0, 0]
  if (n === 'smear') return [0]
  return [0, 0, 0]
}

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  // Catmull-Rom centripète simplifiée (uniforme) ; tension réduite pour
  // éviter les dépassements involontaires.
  const t2 = t * t, t3 = t2 * t, k = .4
  const m1 = (p2 - p0) * k, m2 = (p3 - p1) * k
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2
}

/** Échantillonne un clip : renvoie une description complète. */
export function sample(c: Clip, frame: number, base: Desc, out: Map<string, number[]> = new Map()) {
  const b = bake(c, base)
  const f = c.loop ? ((frame % c.len) + c.len) % c.len : Math.max(0, Math.min(frame, c.len))
  const F = b.frames
  let i = 0
  while (i < F.length - 1 && f >= F[i + 1]) i++
  const j = Math.min(i + 1, F.length - 1)
  const span = F[j] - F[i]
  let t = span > 0 ? (f - F[i]) / span : 0
  const e = b.eases[j]
  t = ease(e, Math.max(0, Math.min(1, t)))
  const spline = e !== 'hold' && e !== 'lin' && e !== 'back'
  for (const [n, vals] of b.ch) {
    const a = vals[i], bb = vals[j]
    const p0 = vals[Math.max(0, i - 1)], p3 = vals[Math.min(vals.length - 1, j + 1)]
    let o = out.get(n)
    if (!o || o.length !== a.length) { o = new Array(a.length).fill(0); out.set(n, o) }
    for (let k = 0; k < a.length; k++) o[k] = spline && i !== j ? cr(p0[k], a[k], bb[k], p3[k], t) : a[k] + (bb[k] - a[k]) * t
  }
  return out
}

/** Mélange deux descriptions échantillonnées. */
export function mixDesc(a: Map<string, number[]>, b: Map<string, number[]>, t: number, out: Map<string, number[]>) {
  for (const [n, va] of a) {
    const vb = b.get(n) ?? va
    let o = out.get(n)
    if (!o || o.length !== va.length) { o = new Array(va.length).fill(0); out.set(n, o) }
    for (let k = 0; k < va.length; k++) o[k] = va[k] + ((vb[k] ?? va[k]) - va[k]) * t
  }
  for (const [n, vb] of b) if (!a.has(n)) out.set(n, [...vb])
  return out
}

const BONES = Object.entries(B) as [BoneKey, number][]
const tq = new T.Quaternion(), tq2 = new T.Quaternion(), tq3 = new T.Quaternion(), tm = new T.Matrix4(), ident = new T.Matrix4()
const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vd = new T.Vector3(), vp = new T.Vector3(), vx = new T.Vector3(), vy = new T.Vector3(), vz = new T.Vector3()

/** Convertit une description en pose (rotations locales) avec IK des jambes. */
export function toPose(d: Map<string, number[]>, pose: Pose, skel: Skeleton) {
  for (const [name, i] of BONES) {
    const v = d.get(name)
    if (v) quatDeg(v[0], v[1], v[2], tq).toArray(pose.q, i * 4)
    else pose.q.set([0, 0, 0, 1], i * 4)
  }
  const r = d.get('root') ?? [0, 0, 0]
  pose.root.set(r[0], r[1], r[2])
  const fist = d.get('fist') ?? [1, 1]
  pose.fist[0] = fist[0]; pose.fist[1] = fist[1]
  for (let i = 0; i < pose.n * 3; i++) pose.scale[i] = 1
  const sq = (d.get('squash') ?? [1])[0]
  if (sq !== 1) {
    // étirement à volume constant du bassin vers le haut
    const side = 1 / Math.sqrt(sq)
    pose.scale[B.hips * 3] = side; pose.scale[B.hips * 3 + 1] = sq; pose.scale[B.hips * 3 + 2] = side
  }
  const ik = d.get('ik') ?? [0, 0]
  if (ik[0] > .001 || (ik[1] ?? ik[0]) > .001) legIK(d, pose, skel, ik[0], ik[1] ?? ik[0])
}

function legIK(d: Map<string, number[]>, pose: Pose, skel: Skeleton, wR: number, wL: number) {
  skel.solve(pose, ident, CORE)
  const hipsRot = tq.setFromRotationMatrix(tm.extractRotation(skel.world[B.hips]))
  for (const side of [0, 1]) {
    const target = d.get(side ? 'ikL' : 'ikR')
    const w = side ? wL : wR
    if (!target || w <= .001) continue
    const thigh = side ? B.thighL : B.thighR, shin = thigh + 1, foot = thigh + 2
    const l1 = skel.rest[thigh].distanceTo(skel.rest[shin]), l2 = skel.rest[shin].distanceTo(skel.rest[foot])
    skel.joint(thigh, va)
    // cible : position de cheville au sol ; target[1] = hauteur du talon
    vc.set(target[0], skel.rest[foot].y + target[1], target[2])
    // cible FK actuelle, pour mélanger avec le poids
    skel.joint(foot, vd)
    vc.lerpVectors(vd, vc, w)
    const dir = vb.subVectors(vc, va)
    let dist = dir.length()
    dist = Math.max(.05, Math.min(dist, (l1 + l2) * .999))
    dir.normalize()
    // pôle : genou vers l'avant du bassin, légèrement ouvert
    const yaw = (d.get(side ? 'footL' : 'footR') ?? [0, 0, 0])[1] * Math.PI / 180
    vp.set(Math.cos(yaw), 0, -Math.sin(yaw) + (side ? -.25 : .25)).normalize()
    vp.addScaledVector(dir, -vp.dot(dir)).normalize()
    const x = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist)
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x))
    const knee = vd.copy(va).addScaledVector(dir, x).addScaledVector(vp, h)
    // repère de la cuisse : X = avant (pôle), Y = -direction du membre
    const thighW = basis(va, knee, vp, tq2)
    const local = tq3.copy(hipsRot).invert().multiply(thighW)
    local.toArray(pose.q, thigh * 4)
    const ankle = vc.copy(va).addScaledVector(dir, dist)
    const shinW = basis(knee, ankle, vp, tq3)
    tq2.invert()
    const shinLocal = tq2.clone().multiply(shinW)
    shinLocal.toArray(pose.q, shin * 4)
    // pied : orientation absolue (relative au personnage)
    const f = d.get(side ? 'footL' : 'footR') ?? [0, 0, 0]
    const footW = quatDeg(f[0], f[1], f[2], tq2)
    shinW.invert().multiply(footW).toArray(pose.q, foot * 4)
  }
}

function basis(a: T.Vector3, b: T.Vector3, pole: T.Vector3, out: T.Quaternion) {
  vy.subVectors(a, b).normalize() // le membre pointe vers -Y au repos
  vx.copy(pole).addScaledVector(vy, -pole.dot(vy)).normalize()
  vz.crossVectors(vx, vy)
  tm.makeBasis(vx, vy, vz)
  return out.setFromRotationMatrix(tm)
}
