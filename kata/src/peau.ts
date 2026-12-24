// Kata : tenue de la peau aux articulations.
// Le maillage est déformé comme dans un moteur (mélange linéaire des os), puis on mesure, autour de chaque
// articulation qui plie, ce que devient la surface : une zone qui perd sa surface s'écrase (pli en « papier de
// bonbon »), une zone dont les facettes se retournent se traverse elle-même.
import * as T from 'three'
import { accessor, type Rig } from './rig.ts'
import type { Solved } from './pose.ts'

export type Peau = {
  v0: Float32Array                 // sommets au repos (monde)
  bones: Uint16Array, weights: Float32Array   // 4 influences par sommet (index dans rig.joints)
  tris: Uint32Array
  zones: { name: string, tris: number[], area0: number }[]
}

const ZONES = ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].flatMap(n => ['Left' + n, 'Right' + n])
const NOMS: Record<string, string> = { Arm: 'épaule', ForeArm: 'coude', Hand: 'poignet', UpLeg: 'hanche', Leg: 'genou', Foot: 'cheville' }
const RAYON: Record<string, number> = { Arm: .11, ForeArm: .09, Hand: .07, UpLeg: .17, Leg: .13, Foot: .1 }   // mètres, corps de référence
export const nomZone = (z: string) => `${NOMS[z.replace(/^(Left|Right)/, '')]} ${z.startsWith('Left') ? 'G' : 'D'}`

const cache = new WeakMap<Rig, Peau | null>()
export function peau(rig: Rig): Peau | null {
  if (cache.has(rig)) return cache.get(rig)!
  const { json, bin, joints } = rig
  const byNode = new Map(joints.map((j, i) => [j.node, i]))
  const parentOf = new Map<number, number>()
  json.nodes.forEach((nd: any, i: number) => (nd.children || []).forEach((c: number) => parentOf.set(c, i)))
  const V: number[] = [], B: number[] = [], W: number[] = [], I: number[] = []
  for (const nd of json.nodes) {
    if (nd.mesh == null || nd.skin == null) continue
    const skin = json.skins[nd.skin], ibm = accessor(json, bin, skin.inverseBindMatrices).data
    // Sommet au repos, en monde : somme pondérée de (monde de l'os au repos × matrice inverse de liaison × sommet).
    const rest = skin.joints.map((node: number, k: number) => {
      const ji = byNode.get(node)
      if (ji == null) return null
      const j = joints[ji]
      return new T.Matrix4().compose(j.p0, j.r0, new T.Vector3(1, 1, 1).multiplyScalar(rig.rootScale)).multiply(new T.Matrix4().fromArray(Array.from(ibm).slice(k * 16, k * 16 + 16)))
    })
    for (const prim of json.meshes[nd.mesh].primitives) {
      const P = accessor(json, bin, prim.attributes.POSITION), Jn = accessor(json, bin, prim.attributes.JOINTS_0), Wt = accessor(json, bin, prim.attributes.WEIGHTS_0)
      const base = V.length / 3, wn = Wt.type === 5121 ? 255 : Wt.type === 5123 ? 65535 : 1
      const v = new T.Vector3(), acc = new T.Vector3()
      for (let k = 0; k < P.count; k++) {
        acc.set(0, 0, 0)
        let sum = 0
        const bs: number[] = [], ws: number[] = []
        for (let c = 0; c < 4; c++) {
          const w = Wt.data[k * 4 + c] / wn, sj = Jn.data[k * 4 + c]
          if (w <= 0 || !rest[sj]) { bs.push(0); ws.push(0); continue }
          acc.addScaledVector(v.set(P.data[k * 3], P.data[k * 3 + 1], P.data[k * 3 + 2]).applyMatrix4(rest[sj]), w)
          sum += w; bs.push(byNode.get(skin.joints[sj])!); ws.push(w)
        }
        if (sum > 0) acc.multiplyScalar(1 / sum)
        V.push(acc.x, acc.y, acc.z); B.push(...bs); W.push(...ws.map(w => sum > 0 ? w / sum : 0))
      }
      const idx = prim.indices != null ? accessor(json, bin, prim.indices).data : Array.from({ length: P.count }, (_, k) => k)
      for (let k = 0; k < idx.length; k++) I.push(base + idx[k])
    }
  }
  if (!I.length) { cache.set(rig, null); return null }
  const v0 = new Float32Array(V), tris = new Uint32Array(I)
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  const zones = ZONES.filter(z => rig.idx.has(z)).map(z => {
    const p = joints[rig.idx.get(z)!].p0, r = RAYON[z.replace(/^(Left|Right)/, '')] * rig.scale, list: number[] = []
    let area0 = 0
    for (let t = 0; t < tris.length; t += 3) {
      a.fromArray(v0, tris[t] * 3); b.fromArray(v0, tris[t + 1] * 3); c.fromArray(v0, tris[t + 2] * 3)
      if (a.clone().add(b).add(c).multiplyScalar(1 / 3).distanceTo(p) > r) continue
      list.push(t); area0 += b.sub(a).cross(c.sub(a)).length() / 2
    }
    return { name: z, tris: list, area0 }
  }).filter(z => z.tris.length > 8)
  const out = { v0, bones: new Uint16Array(B), weights: new Float32Array(W), tris, zones }
  cache.set(rig, out)
  return out
}

/** Sommets déformés pour une pose résolue. */
export function deforme(rig: Rig, pe: Peau, sv: Solved, out = new Float32Array(pe.v0.length)): Float32Array {
  const v = new T.Vector3(), acc = new T.Vector3(), n = pe.v0.length / 3
  for (let k = 0; k < n; k++) {
    acc.set(0, 0, 0)
    for (let c = 0; c < 4; c++) {
      const w = pe.weights[k * 4 + c]
      if (!w) continue
      const j = pe.bones[k * 4 + c]
      acc.addScaledVector(v.fromArray(pe.v0, k * 3).sub(rig.joints[j].p0).applyQuaternion(sv.D[j]).add(sv.P[j]), w)
    }
    out[k * 3] = acc.x; out[k * 3 + 1] = acc.y; out[k * 3 + 2] = acc.z
  }
  return out
}

export type Tenue = { zone: string, surface: number, retourne: number }
/** Par articulation : surface restante (1 = intacte) et part de la surface dont les facettes se sont retournées. */
export function tenue(rig: Rig, pe: Peau, sv: Solved, buf?: Float32Array): Tenue[] {
  const v = deforme(rig, pe, sv, buf)
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n0 = new T.Vector3(), q = new T.Quaternion()
  return pe.zones.map(z => {
    let area = 0, flip = 0
    for (const t of z.tris) {
      const i = pe.tris[t], j = pe.tris[t + 1], k = pe.tris[t + 2]
      a.fromArray(pe.v0, i * 3); b.fromArray(pe.v0, j * 3); c.fromArray(pe.v0, k * 3)
      n0.copy(b.sub(a).cross(c.sub(a)))
      const ar0 = n0.length() / 2
      // la facette au repos est tournée comme l'os qui la porte le plus : sa normale ne doit pas s'en écarter de plus d'un angle droit
      let best = 0
      for (let s = 1; s < 4; s++) if (pe.weights[i * 4 + s] > pe.weights[i * 4 + best]) best = s
      q.copy(sv.D[pe.bones[i * 4 + best]])
      n0.applyQuaternion(q)
      a.fromArray(v, i * 3); b.fromArray(v, j * 3); c.fromArray(v, k * 3)
      const n = b.sub(a).cross(c.sub(a))
      area += n.length() / 2
      if (n.dot(n0) < 0) flip += ar0
    }
    return { zone: z.name, surface: area / z.area0, retourne: flip / z.area0 }
  })
}
