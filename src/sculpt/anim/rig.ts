import * as T from 'three'

// Squelette commun. Au repos, tous les os sont alignés sur les axes du monde :
// le personnage regarde +X, son côté droit est vers +Z (vers la caméra).
// Les rotations locales s'écrivent en degrés, ordre ZXY :
//   Z = balancier dans le plan du combat (avant / arrière)
//   X = écart latéral (vers la caméra / vers le fond)
//   Y = torsion autour de l'os
export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4,
  clavR: 5, armR: 6, foreR: 7, handR: 8,
  clavL: 9, armL: 10, foreL: 11, handL: 12,
  thighR: 13, shinR: 14, footR: 15,
  thighL: 16, shinL: 17, footL: 18,
} as const
export type BoneName = keyof typeof B
export const CORE = 19
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17]
export const MAX_BONES = 40

export interface Chain {
  /** Os parent du premier maillon. */
  parent: number
  /** Positions de repos des articulations (monde), du point d'attache à la pointe. */
  points: T.Vector3[]
  stiffness: number
  damping: number
  gravity: number
  /** Le maillon suit la vitesse du personnage plus ou moins. */
  drag: number
}

export interface Proportions {
  hip: number // hauteur du bassin
  spine: number
  chest: number
  neck: number
  head: number
  shoulderW: number
  shoulderY: number
  clav: number
  upper: number
  fore: number
  hipW: number
  thigh: number
  shin: number
  ankle: number
}

export function restJoints(p: Proportions): T.Vector3[] {
  const j: T.Vector3[] = []
  const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  j[B.hips] = v(0, p.hip, 0)
  j[B.spine] = v(0, p.hip + p.spine, 0)
  j[B.chest] = v(0, p.hip + p.spine + p.chest, 0)
  j[B.neck] = v(0, p.shoulderY + .06, 0)
  j[B.head] = v(0, p.shoulderY + .06 + p.neck, 0)
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 4
    j[B.clavR + o] = v(0, p.shoulderY - .02, s * p.clav)
    j[B.armR + o] = v(0, p.shoulderY, s * p.shoulderW)
    j[B.foreR + o] = v(0, p.shoulderY - p.upper, s * p.shoulderW)
    j[B.handR + o] = v(0, p.shoulderY - p.upper - p.fore, s * p.shoulderW)
    const l = s > 0 ? 0 : 3
    j[B.thighR + l] = v(0, p.hip - .04, s * p.hipW)
    j[B.shinR + l] = v(0, p.hip - .04 - p.thigh, s * p.hipW)
    j[B.footR + l] = v(0, p.ankle, s * p.hipW)
  }
  return j
}

/** Pose : rotations locales (quaternions), décalage du bassin, échelles. */
export class Pose {
  q: Float32Array
  root = new T.Vector3()
  scale: Float32Array
  /** 0 = main ouverte, 1 = poing. Index 0 = droite, 1 = gauche. */
  fist: [number, number] = [1, 1]
  constructor(public n: number) {
    this.q = new Float32Array(n * 4)
    this.scale = new Float32Array(n * 3).fill(1)
    for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1
  }
  copy(o: Pose) {
    this.q.set(o.q.subarray(0, Math.min(o.q.length, this.q.length)))
    this.scale.set(o.scale.subarray(0, Math.min(o.scale.length, this.scale.length)))
    this.root.copy(o.root); this.fist[0] = o.fist[0]; this.fist[1] = o.fist[1]
    return this
  }
  reset() {
    this.q.fill(0); this.scale.fill(1)
    for (let i = 0; i < this.n; i++) this.q[i * 4 + 3] = 1
    this.root.set(0, 0, 0); this.fist[0] = this.fist[1] = 1
    return this
  }
}

const tq = new T.Quaternion(), tq2 = new T.Quaternion()
export function slerpPose(out: Pose, a: Pose, b: Pose, t: number) {
  const n = Math.min(out.n, a.n, b.n)
  for (let i = 0; i < n; i++) {
    tq.fromArray(a.q, i * 4); tq2.fromArray(b.q, i * 4)
    tq.slerp(tq2, t).toArray(out.q, i * 4)
    for (let c = 0; c < 3; c++) out.scale[i * 3 + c] = a.scale[i * 3 + c] + (b.scale[i * 3 + c] - a.scale[i * 3 + c]) * t
  }
  out.root.lerpVectors(a.root, b.root, t)
  out.fist[0] = a.fist[0] + (b.fist[0] - a.fist[0]) * t
  out.fist[1] = a.fist[1] + (b.fist[1] - a.fist[1]) * t
  return out
}

const eul = new T.Euler(0, 0, 0, 'ZXY')
const D = Math.PI / 180
export function quatDeg(x: number, y: number, z: number, out = new T.Quaternion()) {
  return out.setFromEuler(eul.set(x * D, y * D, z * D, 'ZXY'))
}

/** Cinématique directe : calcule les matrices monde de chaque os. */
export class Skeleton {
  world: T.Matrix4[] = []
  /** Matrices de peau (monde × inverse du repos). */
  skin: T.Matrix4[] = []
  rest: T.Vector3[]
  parent: number[]
  private local = new T.Matrix4()
  private t = new T.Vector3()
  private q = new T.Quaternion()
  private s = new T.Vector3()
  constructor(rest: T.Vector3[], parent: number[]) {
    this.rest = rest
    this.parent = parent
    for (let i = 0; i < rest.length; i++) { this.world.push(new T.Matrix4()); this.skin.push(new T.Matrix4()) }
  }
  get count() { return this.rest.length }
  /** Applique la pose pour les os du corps. Les chaînes souples sont gérées à part. */
  solve(p: Pose, rootMatrix: T.Matrix4, upto = this.rest.length) {
    for (let i = 0; i < upto; i++) {
      const par = this.parent[i]
      this.t.copy(this.rest[i])
      if (par >= 0) this.t.sub(this.rest[par])
      else this.t.add(p.root)
      this.q.fromArray(p.q, i * 4)
      this.s.fromArray(p.scale, i * 3)
      this.local.compose(this.t, this.q, this.s)
      if (par >= 0) this.world[i].multiplyMatrices(this.world[par], this.local)
      else this.world[i].multiplyMatrices(rootMatrix, this.local)
      this.skin[i].copy(this.world[i]).multiply(this.local.makeTranslation(-this.rest[i].x, -this.rest[i].y, -this.rest[i].z))
    }
  }
  /** Position monde d'un point exprimé dans l'espace de repos, attaché à l'os i. */
  point(i: number, restPoint: T.Vector3, out: T.Vector3) {
    return out.copy(restPoint).applyMatrix4(this.skin[i])
  }
  joint(i: number, out: T.Vector3) {
    return out.setFromMatrixPosition(this.world[i])
  }
}
