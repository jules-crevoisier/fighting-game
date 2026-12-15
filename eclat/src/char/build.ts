import * as T from 'three'
import { Sculpt, type Shape, type V3, type Prim } from './sdf'
import { mesh, crispMaterials } from './mesher'
import { CORE, PARENT, restJoints, type Proportions, type Chain } from '../anim/rig'

export interface MatDef {
  color: string
  /** Couleur de l'ombre (teinte décalée). Par défaut : calculée. */
  shade?: string
  /** 0 mat, 1 laqué. */
  gloss?: number
  /** 0..1 : lumière propre. */
  glow?: number
  /** Couleur du contour pour ce matériau. */
  ink?: string
}

export interface Palette { name: string; mats: MatDef[] }

/** Atelier : enregistre des primitives par os, puis maille tout. */
export class Atelier {
  parts = new Map<number, { s: Sculpt; step: number }>()
  /** Index des os de chaque chaîne souple, du premier maillon au dernier. */
  chains: number[][] = []
  chainPoints: T.Vector3[][] = []
  constructor(public j: T.Vector3[]) {}
  /** Position d'une articulation de repos, avec décalage. */
  at(bone: number, dx = 0, dy = 0, dz = 0): V3 {
    const p = this.j[bone]
    return [p.x + dx, p.y + dy, p.z + dz]
  }
  /** Groupes souples : plusieurs os partagent une même sculpture, pondérée. */
  groups = new Map<string, { s: Sculpt; step: number; bones: number[]; ends: T.Vector3[]; sharp: number }>()
  /** Déclare un groupe ; ends = extrémité de chaque os (articulation suivante). */
  group(name: string, bones: number[], ends: T.Vector3[], step = .011, sharp = 7) {
    let g = this.groups.get(name)
    if (!g) { g = { s: new Sculpt(), step, bones, ends, sharp }; this.groups.set(name, g) }
    return g.s
  }
  part(bone: number, step = .011) {
    let p = this.parts.get(bone)
    if (!p) { p = { s: new Sculpt(), step }; this.parts.set(bone, p) }
    return p.s
  }
  step(bone: number, step: number) { this.part(bone).prims; this.parts.get(bone)!.step = step }
  add(bone: number, shape: Shape, o: Partial<Omit<Prim, 'shape'>> = {}) { this.part(bone).add(shape, o); return this }
  /** Segment arrondi entre deux points (cône à rayons variables). */
  limb(bone: number, a: V3, b: V3, ra: number, rb: number, o: Partial<Omit<Prim, 'shape'>> = {}) {
    return this.add(bone, { t: 'cone', a: [0, 0, 0], b: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb }, { ...o, pos: a })
  }
}

export interface CharacterSpec {
  id: string
  name: string
  title: string
  proportions: Proportions
  palettes: Palette[]
  sculpt: (a: Atelier) => void
  chains: (j: T.Vector3[]) => Chain[]
  /** Échelle de la silhouette (mètres). */
  height: number
}

export interface BuiltCharacter {
  spec: CharacterSpec
  rest: T.Vector3[]
  parent: number[]
  chains: Chain[]
  geometry: T.BufferGeometry
  triangles: number
}

const cache = new Map<string, BuiltCharacter>()

export type Simplifier = (index: Uint32Array, pos: Float32Array, nrm: Float32Array) => Uint32Array

/** Squelette et chaînes : calculés depuis le code, toujours à l'exécution. */
export function skeletonOf(spec: CharacterSpec) {
  const rest = restJoints(spec.proportions)
  const parent = [...PARENT]
  const chains = spec.chains(rest)
  for (const c of chains) {
    for (let i = 0; i < c.points.length - 1; i++) {
      parent.push(i === 0 ? c.parent : rest.length - 1)
      rest.push(c.points[i].clone())
    }
  }
  return { rest, parent, chains }
}

export function registerBaked(spec: CharacterSpec, geometry: T.BufferGeometry) {
  const { rest, parent, chains } = skeletonOf(spec)
  const built = { spec, rest, parent, chains, geometry, triangles: (geometry.index?.count ?? 0) / 3 }
  cache.set(spec.id, built)
  return built
}
export function cached(id: string) { return cache.get(id) }

export function buildCharacter(spec: CharacterSpec, simplify?: Simplifier): BuiltCharacter {
  const hit = cache.get(spec.id)
  if (hit) return hit
  const rest = restJoints(spec.proportions)
  const parent = [...PARENT]
  const chains = spec.chains(rest)
  // Os des chaînes souples : un os par maillon, ajoutés après le corps.
  const chainBone: number[] = []
  for (const c of chains) {
    chainBone.push(rest.length)
    for (let i = 0; i < c.points.length - 1; i++) {
      parent.push(i === 0 ? c.parent : rest.length - 1)
      rest.push(c.points[i].clone())
    }
  }
  const a = new Atelier(rest)
  a.chainPoints = chains.map(c => c.points)
  a.chains = chains.map((c, k) => Array.from({ length: c.points.length - 1 }, (_, i) => chainBone[k] + i))
  spec.sculpt(a)
  const pos: number[] = [], nrm: number[] = [], bone: number[] = [], weight: number[] = [], mat: number[] = [], ao: number[] = [], idx: number[] = []
  const append = (m: ReturnType<typeof mesh>, w: (x: number, y: number, z: number) => [number, number, number]) => {
    if (simplify) m = compact(m, simplify(m.index, m.pos, m.nrm))
    const base = pos.length / 3
    for (let i = 0; i < m.pos.length; i++) { pos.push(m.pos[i]); nrm.push(m.nrm[i]) }
    for (let i = 0; i < m.mat.length; i++) {
      const [b0, b1, k] = w(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2])
      bone.push(b0, b1); weight.push(k); mat.push(m.mat[i]); ao.push(m.ao[i])
    }
    for (let i = 0; i < m.index.length; i++) idx.push(m.index[i] + base)
  }
  for (const [b, { s, step }] of a.parts) append(crispMaterials(s, mesh(s, step), 3, step), () => [b, b, 1])
  const seg = new T.Vector3(), pv = new T.Vector3(), cl = new T.Line3()
  for (const g of a.groups.values()) {
    append(crispMaterials(g.s, mesh(g.s, g.step), 3, g.step), (x, y, z) => {
      pv.set(x, y, z)
      let b0 = g.bones[0], b1 = g.bones[0], w0 = 0, w1 = 0
      for (let k = 0; k < g.bones.length; k++) {
        cl.set(rest[g.bones[k]], g.ends[k])
        cl.closestPointToPoint(pv, true, seg)
        const d = seg.distanceTo(pv) + .01
        const w = 1 / d ** g.sharp
        if (w > w0) { b1 = b0; w1 = w0; b0 = g.bones[k]; w0 = w }
        else if (w > w1) { b1 = g.bones[k]; w1 = w }
      }
      return [b0, b1, w0 / (w0 + w1 || 1)]
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3))
  g.setAttribute('bone', new T.Float32BufferAttribute(bone, 2))
  g.setAttribute('weight', new T.Float32BufferAttribute(weight, 1))
  g.setAttribute('mat', new T.Float32BufferAttribute(mat, 1))
  g.setAttribute('ao', new T.Float32BufferAttribute(ao, 1))
  g.setIndex(idx)
  g.computeBoundingSphere()
  const built = { spec, rest, parent, chains, geometry: g, triangles: idx.length / 3 }
  void CORE
  cache.set(spec.id, built)
  return built
}

function compact(m: ReturnType<typeof mesh>, index: Uint32Array): ReturnType<typeof mesh> {
  const remap = new Int32Array(m.mat.length).fill(-1)
  let n = 0
  const I = new Uint32Array(index.length)
  for (let i = 0; i < index.length; i++) {
    const v = index[i]
    if (remap[v] < 0) remap[v] = n++
    I[i] = remap[v]
  }
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), mat = new Uint8Array(n), ao = new Float32Array(n)
  for (let v = 0; v < remap.length; v++) {
    const r = remap[v]
    if (r < 0) continue
    for (let c = 0; c < 3; c++) { pos[r * 3 + c] = m.pos[v * 3 + c]; nrm[r * 3 + c] = m.nrm[v * 3 + c] }
    mat[r] = m.mat[v]; ao[r] = m.ao[v]
  }
  return { pos, nrm, mat, ao, index: I }
}
