// Sculpture par champs de distance signée. Chaque personnage est un
// assemblage de primitives lissées, puis maillé une fois au chargement.
// Tout est généré par le code : aucune ressource externe.

export type V3 = [number, number, number]

export type Shape =
  | { t: 'sphere'; r: number }
  | { t: 'ell'; r: V3 }
  | { t: 'cone'; a: V3; b: V3; ra: number; rb: number }
  | { t: 'box'; h: V3; r: number }
  | { t: 'cyl'; h: number; r: number; round: number }
  | { t: 'torus'; R: number; r: number }
  | { t: 'hex'; r: number; h: number }

export type Op = 'add' | 'sub' | 'int' | 'paint'

export interface Prim {
  shape: Shape
  pos: V3
  rot: V3 // degrés, ordre XYZ
  mat: number
  op: Op
  k: number // rayon de lissage
  /** Pour paint : épaisseur de bord (0 = net). */
  inflate: number
  /** Déformation : effilement selon Y local. */
  taper: number
}

interface Compiled {
  m: Float64Array // 3x3 inverse + translation
  f: (x: number, y: number, z: number) => number
  mat: number
  op: Op
  k: number
  inflate: number
}

const DEG = Math.PI / 180

function rotMatrix([rx, ry, rz]: V3) {
  const a = rx * DEG, b = ry * DEG, c = rz * DEG
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c)
  // R = Rx * Ry * Rz (identique à THREE.Euler 'XYZ')
  return [
    cb * cc, -cb * sc, sb,
    ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb,
    sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb,
  ]
}

function shapeFn(s: Shape, taper: number): (x: number, y: number, z: number) => number {
  let f: (x: number, y: number, z: number) => number
  switch (s.t) {
    case 'sphere': { const r = s.r; f = (x, y, z) => Math.hypot(x, y, z) - r; break }
    case 'ell': {
      const [a, b, c] = s.r
      f = (x, y, z) => {
        const k0 = Math.hypot(x / a, y / b, z / c)
        const k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c))
        return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1
      }
      break
    }
    case 'cone': {
      // Cône arrondi entre deux sphères (Inigo Quilez).
      const [ax, ay, az] = s.a, [bx, by, bz] = s.b, r1 = s.ra, r2 = s.rb
      const bax = bx - ax, bay = by - ay, baz = bz - az
      const l2 = bax * bax + bay * bay + baz * baz
      const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2
      f = (x, y, z) => {
        const pax = x - ax, pay = y - ay, paz = z - az
        const yv = pax * bax + pay * bay + paz * baz
        const zv = yv - l2
        const qx = pax * l2 - bax * yv, qy = pay * l2 - bay * yv, qz = paz * l2 - baz * yv
        const x2 = qx * qx + qy * qy + qz * qz
        const y2 = yv * yv * l2, z2 = zv * zv * l2
        const k = Math.sign(rr) * rr * rr * x2
        if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2
        if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1
        return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1
      }
      break
    }
    case 'box': {
      const [hx, hy, hz] = s.h, r = s.r
      f = (x, y, z) => {
        const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r, qz = Math.abs(z) - hz + r
        const o = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0))
        return o + Math.min(Math.max(qx, qy, qz), 0) - r
      }
      break
    }
    case 'cyl': {
      const h = s.h, r = s.r, ro = s.round
      f = (x, y, z) => {
        const dx = Math.hypot(x, z) - r + ro, dy = Math.abs(y) - h + ro
        return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - ro
      }
      break
    }
    case 'hex': {
      // prisme hexagonal d'axe Y : r = apothème, h = demi-hauteur
      const r = s.r, h = s.h, kx = -.8660254, kz = .5, kk = .57735
      f = (x, y, z) => {
        let px = Math.abs(x), pz = Math.abs(z)
        const py = Math.abs(y)
        const dd = 2 * Math.min(kx * px + kz * pz, 0)
        px -= dd * kx; pz -= dd * kz
        const cx = Math.max(-kk * r, Math.min(kk * r, px))
        const dx = Math.hypot(px - cx, pz - r) * Math.sign(pz - r), dy = py - h
        return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
      }
      break
    }
    case 'torus': {
      const R = s.R, r = s.r
      f = (x, y, z) => Math.hypot(Math.hypot(x, z) - R, y) - r
      break
    }
  }
  if (taper) {
    const inner = f
    // Effilement : la section rétrécit quand y augmente.
    f = (x, y, z) => { const s = 1 / Math.max(.2, 1 - taper * y); return inner(x * s, y, z * s) / s }
  }
  return f
}

export class Sculpt {
  prims: Prim[] = []
  private compiled: Compiled[] = []
  private dirty = true
  /** Ajoute une primitive. Les options suivent la forme { at, rot, mat, k }. */
  add(shape: Shape, o: Partial<Omit<Prim, 'shape'>> = {}) {
    this.prims.push({ shape, pos: o.pos ?? [0, 0, 0], rot: o.rot ?? [0, 0, 0], mat: o.mat ?? 0, op: o.op ?? 'add', k: o.k ?? 0, inflate: o.inflate ?? 0, taper: o.taper ?? 0 })
    this.dirty = true
    return this
  }
  private compile() {
    this.compiled = this.prims.map(p => {
      const R = rotMatrix(p.rot)
      // inverse = transposée de R
      const m = new Float64Array([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8], p.pos[0], p.pos[1], p.pos[2]])
      return { m, f: shapeFn(p.shape, p.taper), mat: p.mat, op: p.op, k: p.k, inflate: p.inflate }
    })
    this.dirty = false
  }
  /** Distance et matériau au point. */
  eval(x: number, y: number, z: number, out?: { mat: number }): number {
    if (this.dirty) this.compile()
    let d = 1e9, mat = 0
    for (let i = 0; i < this.compiled.length; i++) {
      const c = this.compiled[i], m = c.m
      const px = x - m[9], py = y - m[10], pz = z - m[11]
      const lx = m[0] * px + m[1] * py + m[2] * pz
      const ly = m[3] * px + m[4] * py + m[5] * pz
      const lz = m[6] * px + m[7] * py + m[8] * pz
      const di = c.f(lx, ly, lz)
      switch (c.op) {
        case 'add': {
          if (c.k > 0) {
            const h = Math.max(c.k - Math.abs(d - di), 0) / c.k
            const nd = Math.min(d, di) - h * h * c.k * .25
            if (di < d + c.k * .15) mat = c.mat
            d = nd
          } else if (di < d) { d = di; mat = c.mat }
          break
        }
        case 'sub': {
          const nd = -di
          if (c.k > 0) {
            const h = Math.max(c.k - Math.abs(d - nd), 0) / c.k
            const r = Math.max(d, nd) + h * h * c.k * .25
            if (nd > d - c.k * .2 && c.mat >= 0) mat = c.mat
            d = r
          } else if (nd > d) { d = nd; if (c.mat >= 0) mat = c.mat }
          break
        }
        case 'int': {
          if (di > d) d = di
          break
        }
        case 'paint': {
          if (di < c.inflate) mat = c.mat
          break
        }
      }
    }
    if (out) out.mat = mat
    return d
  }
  /** Boîte englobante des primitives additives (approximation). */
  bounds(pad: number): [V3, V3] {
    const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]
    for (const p of this.prims) {
      if (p.op !== 'add') continue
      const e = extent(p.shape) * (1 + Math.abs(p.taper)) + p.k
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p.pos[i] - e - pad)
        hi[i] = Math.max(hi[i], p.pos[i] + e + pad)
      }
    }
    return [lo, hi]
  }
}

function extent(s: Shape): number {
  switch (s.t) {
    case 'sphere': return s.r
    case 'ell': return Math.max(...s.r)
    case 'cone': return Math.max(Math.hypot(...s.a) + s.ra, Math.hypot(...s.b) + s.rb)
    case 'box': return Math.hypot(...s.h)
    case 'cyl': return Math.hypot(s.h, s.r)
    case 'hex': return Math.hypot(s.h, s.r * 1.16)
    case 'torus': return s.R + s.r
  }
}
