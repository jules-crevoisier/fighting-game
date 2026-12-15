import type { Sculpt, V3 } from './sdf'

export interface RawMesh {
  pos: Float32Array
  nrm: Float32Array
  mat: Uint8Array
  /** Occlusion de cavité, 0 = creux, 1 = exposé. */
  ao: Float32Array
  index: Uint32Array
}

// Surface nets : un sommet par cellule traversée par la surface, placé à la
// moyenne des croisements d'arêtes puis projeté sur l'isosurface. Les
// normales viennent du gradient du champ, ce qui donne un rendu lisse.
export function mesh(s: Sculpt, step: number, bounds?: [V3, V3]): RawMesh {
  const [lo, hi] = bounds ?? s.bounds(step * 2)
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1
  const ny = Math.ceil((hi[1] - lo[1]) / step) + 1
  const nz = Math.ceil((hi[2] - lo[2]) / step) + 1
  const field = new Float32Array(nx * ny * nz)
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    field[id(i, j, k)] = s.eval(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)

  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1)
  const cid = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k)
  const P: number[] = []
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const v = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0
    for (let c = 0; c < 8; c++) {
      const [a, b, d] = corners[c]
      v[c] = field[id(i + a, j + b, k + d)]
      if (v[c] < 0) mask |= 1 << c
    }
    if (mask === 0 || mask === 255) continue
    let sx = 0, sy = 0, sz = 0, n = 0
    for (const [e0, e1] of edges) {
      const a = v[e0], b = v[e1]
      if ((a < 0) === (b < 0)) continue
      const t = a / (a - b)
      const c0 = corners[e0], c1 = corners[e1]
      sx += c0[0] + (c1[0] - c0[0]) * t
      sy += c0[1] + (c1[1] - c0[1]) * t
      sz += c0[2] + (c1[2] - c0[2]) * t
      n++
    }
    cellVert[cid(i, j, k)] = P.length / 3
    P.push(lo[0] + (i + sx / n) * step, lo[1] + (j + sy / n) * step, lo[2] + (k + sz / n) * step)
  }
  const I: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) I.push(a, b, c, a, c, d)
    else I.push(a, c, b, a, d, c)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0
    // arête +x
    if (i < nx - 1 && inside !== (field[id(i + 1, j, k)] < 0))
      quad(cellVert[cid(i, j - 1, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i, j - 1, k)], inside)
    if (j < ny - 1 && inside !== (field[id(i, j + 1, k)] < 0))
      quad(cellVert[cid(i - 1, j, k - 1)], cellVert[cid(i - 1, j, k)], cellVert[cid(i, j, k)], cellVert[cid(i, j, k - 1)], inside)
    if (k < nz - 1 && inside !== (field[id(i, j, k + 1)] < 0))
      quad(cellVert[cid(i - 1, j - 1, k)], cellVert[cid(i, j - 1, k)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)], inside)
  }
  const count = P.length / 3
  const pos = new Float32Array(P), nrm = new Float32Array(count * 3), mat = new Uint8Array(count), ao = new Float32Array(count)
  const o = { mat: 0 }, e = step * .5
  for (let q = 0; q < count; q++) {
    let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2]
    // gradient tétraédrique
    let gx = 0, gy = 0, gz = 0
    for (let it = 0; it < 2; it++) {
      const a = s.eval(x + e, y - e, z - e), b = s.eval(x - e, y - e, z + e), c = s.eval(x - e, y + e, z - e), d = s.eval(x + e, y + e, z + e)
      gx = a - b - c + d; gy = -a - b + c + d; gz = -a + b - c + d
      const l = Math.hypot(gx, gy, gz) || 1
      gx /= l; gy /= l; gz /= l
      if (it === 0) {
        // projection sur la surface (réduit l'effet « escalier »)
        const dist = s.eval(x, y, z)
        x -= gx * dist; y -= gy * dist; z -= gz * dist
      }
    }
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z
    nrm[q * 3] = gx; nrm[q * 3 + 1] = gy; nrm[q * 3 + 2] = gz
    s.eval(x - gx * step * .3, y - gy * step * .3, z - gz * step * .3, o)
    mat[q] = o.mat
    // cavité : à quel point le champ s'ouvre le long de la normale
    let occ = 0
    for (const r of [.015, .035, .07]) occ += Math.min(1, Math.max(0, s.eval(x + gx * r, y + gy * r, z + gz * r) / r))
    ao[q] = occ / 3
  }
  return { pos, nrm, mat, ao, index: new Uint32Array(I) }
}

// Affine les triangles situés sur une frontière de matériaux puis donne à
// chaque triangle un matériau unique (sommets dupliqués). Les bords de
// couleur deviennent nets au lieu de suivre l'escalier de la grille.
export function crispMaterials(s: Sculpt, m: RawMesh, levels: number, step: number): RawMesh {
  let P = Array.from(m.pos), N = Array.from(m.nrm), A = Array.from(m.ao)
  let I = Array.from(m.index)
  const o = { mat: 0 }
  const matAt = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    const d = step * .25
    s.eval(x - nx * d, y - ny * d, z - nz * d, o)
    return o.mat
  }
  let M = Array.from(m.mat)
  const project = (i: number) => {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
    for (let it = 0; it < 2; it++) {
      const d = s.eval(x, y, z)
      x -= N[i * 3] * d; y -= N[i * 3 + 1] * d; z -= N[i * 3 + 2] * d
    }
    const e = step * .3
    const a = s.eval(x + e, y - e, z - e), b = s.eval(x - e, y - e, z + e), c = s.eval(x - e, y + e, z - e), dd = s.eval(x + e, y + e, z + e)
    let gx = a - b - c + dd, gy = -a - b + c + dd, gz = -a + b - c + dd
    const l = Math.hypot(gx, gy, gz) || 1
    gx /= l; gy /= l; gz /= l
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z
    N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz
    M[i] = matAt(x, y, z, gx, gy, gz)
  }
  for (let lv = 0; lv < levels; lv++) {
    const tris = I.length / 3
    const mark = new Uint8Array(tris)
    for (let t = 0; t < tris; t++) {
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]
      if (M[a] !== M[b] || M[b] !== M[c]) mark[t] = 1
    }
    const edgeKey = (a: number, b: number) => a < b ? a * 4194304 + b : b * 4194304 + a
    const split = new Map<number, number>()
    // propagation : un triangle dont deux arêtes sont coupées est coupé en 4
    let changed = true
    const cut = new Set<number>()
    while (changed) {
      changed = false
      for (let t = 0; t < tris; t++) {
        const v = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]
        if (mark[t]) {
          for (let e = 0; e < 3; e++) { const k = edgeKey(v[e], v[(e + 1) % 3]); if (!cut.has(k)) { cut.add(k); changed = true } }
          continue
        }
        let n = 0
        for (let e = 0; e < 3; e++) if (cut.has(edgeKey(v[e], v[(e + 1) % 3]))) n++
        if (n >= 2) { mark[t] = 1; changed = true }
      }
    }
    const mid = (a: number, b: number) => {
      const k = edgeKey(a, b)
      let i = split.get(k)
      if (i !== undefined) return i
      i = P.length / 3
      P.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2)
      let nx = N[a * 3] + N[b * 3], ny = N[a * 3 + 1] + N[b * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2]
      const l = Math.hypot(nx, ny, nz) || 1
      N.push(nx / l, ny / l, nz / l)
      A.push((A[a] + A[b]) / 2)
      M.push(0)
      project(i)
      split.set(k, i)
      return i
    }
    const out: number[] = []
    for (let t = 0; t < tris; t++) {
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]
      if (mark[t]) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a)
        out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
        continue
      }
      const kab = cut.has(edgeKey(a, b)), kbc = cut.has(edgeKey(b, c)), kca = cut.has(edgeKey(c, a))
      if (kab) { const x = mid(a, b); out.push(a, x, c, x, b, c) }
      else if (kbc) { const x = mid(b, c); out.push(a, b, x, a, x, c) }
      else if (kca) { const x = mid(c, a); out.push(a, b, x, x, b, c) }
      else out.push(a, b, c)
    }
    I = out
  }
  // matériau par triangle, sommets dupliqués aux frontières
  const key = new Map<number, number>()
  const P2: number[] = [], N2: number[] = [], A2: number[] = [], M2: number[] = [], I2: number[] = []
  for (let t = 0; t < I.length / 3; t++) {
    const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]
    let mat = M[a]
    if (!(M[a] === M[b] && M[b] === M[c])) {
      const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, y = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3
      mat = matAt(x, y, z, N[a * 3], N[a * 3 + 1], N[a * 3 + 2])
    }
    for (const v of [a, b, c]) {
      const k = v * 16 + mat
      let i = key.get(k)
      if (i === undefined) {
        i = P2.length / 3
        P2.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); N2.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); A2.push(A[v]); M2.push(mat)
        key.set(k, i)
      }
      I2.push(i)
    }
  }
  return { pos: new Float32Array(P2), nrm: new Float32Array(N2), ao: new Float32Array(A2), mat: Uint8Array.from(M2), index: new Uint32Array(I2) }
}
