import * as T from 'three'
import { buildCharacter, type CharacterSpec, type BuiltCharacter } from '../char/build'
import { Skeleton, Pose, CORE, type Chain } from '../anim/rig'
import { toonMaterials, applyPalette, type ToonSet } from './toon'

// Chaîne souple simulée en Verlet. Le premier point est accroché à l'os
// parent ; les suivants sont tirés vers leur position « rigide » puis
// contraints en longueur. Donne le fouetté des écharpes et des crêtes.
class Spring {
  p: T.Vector3[]
  prev: T.Vector3[]
  len: number[]
  target: T.Vector3[]
  first = true
  constructor(public c: Chain, public bone0: number) {
    this.p = c.points.map(v => v.clone())
    this.prev = c.points.map(v => v.clone())
    this.target = c.points.map(v => v.clone())
    this.len = c.points.slice(1).map((v, i) => v.distanceTo(c.points[i]))
  }
}

const tv = new T.Vector3(), tv2 = new T.Vector3(), tq = new T.Quaternion(), tq2 = new T.Quaternion(), ts = new T.Vector3(), tm = new T.Matrix4()

export class Figure {
  root = new T.Group()
  built: BuiltCharacter
  skel: Skeleton
  pose: Pose
  mats: ToonSet
  body: T.Mesh
  ink: T.Mesh
  springs: Spring[] = []
  /** Matrice racine (position monde + miroir). */
  base = new T.Matrix4()
  constructor(public spec: CharacterSpec, public palette = 0) {
    this.built = buildCharacter(spec)
    this.skel = new Skeleton(this.built.rest, this.built.parent)
    this.pose = new Pose(this.built.rest.length)
    this.mats = toonMaterials(spec.palettes[palette])
    this.body = new T.Mesh(this.built.geometry, this.mats.body)
    this.ink = new T.Mesh(this.built.geometry, this.mats.ink)
    for (const m of [this.body, this.ink]) { m.frustumCulled = false; this.root.add(m) }
    this.body.renderOrder = 1
    let b = CORE
    for (const c of this.built.chains) { this.springs.push(new Spring(c, b)); b += c.points.length - 1 }
  }
  setPalette(i: number) { this.palette = i; applyPalette(this.mats.body, this.spec.palettes[i]) }
  /** Place la racine : x, y monde, orientation ±1. */
  place(x: number, y: number, facing: number, z = 0) {
    this.base.makeTranslation(x, y, z)
    if (facing < 0) this.base.multiply(tm.makeScale(-1, 1, 1))
    // le miroir inverse l'enroulement : les faces avant deviennent arrière
    const flip = facing < 0
    this.mats.body.side = flip ? T.BackSide : T.FrontSide
    this.mats.ink.side = flip ? T.FrontSide : T.BackSide
  }
  /** Applique la pose courante. dt en secondes pour les chaînes. */
  update(dt: number, freeze = false) {
    this.skel.solve(this.pose, this.base, CORE)
    for (const s of this.springs) this.simulate(s, dt, freeze)
    const out = this.mats.bones
    for (let i = 0; i < this.skel.count && i < out.length; i++) out[i].copy(this.skel.skin[i])
  }
  /** Repère les chaînes sur la pose actuelle (après une téléportation). */
  settle() { for (const s of this.springs) s.first = true }
  private simulate(s: Spring, dt: number, freeze: boolean) {
    const c = s.c, sk = this.skel, par = sk.skin[c.parent]
    for (let i = 0; i < c.points.length; i++) s.target[i].copy(c.points[i]).applyMatrix4(par)
    if (s.first) {
      for (let i = 0; i < s.p.length; i++) { s.p[i].copy(s.target[i]); s.prev[i].copy(s.target[i]) }
      s.first = false
    }
    s.p[0].copy(s.target[0])
    if (!freeze && dt > 0) {
      const steps = 2, h = Math.min(dt, 1 / 30) / steps
      for (let k = 0; k < steps; k++) {
        for (let i = 1; i < s.p.length; i++) {
          const p = s.p[i], q = s.prev[i]
          tv.subVectors(p, q).multiplyScalar(c.damping)
          q.copy(p)
          p.add(tv)
          p.y -= c.gravity * 9.8 * h * h * 60
          // rappel vers la forme rigide
          p.lerp(s.target[i], c.stiffness)
        }
        for (let it = 0; it < 2; it++) for (let i = 1; i < s.p.length; i++) {
          const a = s.p[i - 1], b = s.p[i]
          tv.subVectors(b, a)
          const l = tv.length() || 1e-6
          b.copy(a).addScaledVector(tv, s.len[i - 1] / l)
        }
        // le sol bloque
        for (let i = 1; i < s.p.length; i++) if (s.p[i].y < .02) s.p[i].y = .02
      }
    }
    // matrices des maillons
    par.decompose(tv2, tq2, ts)
    for (let i = 0; i < s.p.length - 1; i++) {
      const bone = s.bone0 + i
      const r0 = c.points[i], r1 = c.points[i + 1]
      tv.subVectors(r1, r0).normalize().applyQuaternion(tq2)
      tv2.subVectors(s.p[i + 1], s.p[i]).normalize()
      tq.setFromUnitVectors(tv, tv2).multiply(tq2)
      const m = sk.skin[bone]
      m.compose(s.p[i], tq, ts)
      m.multiply(tm.makeTranslation(-r0.x, -r0.y, -r0.z))
    }
  }
}
