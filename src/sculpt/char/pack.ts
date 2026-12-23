import * as T from 'three'
// Format binaire compact : en-tête (nombre de sommets, d'indices, boîte),
// positions quantifiées 16 bits, normales 8 bits, os, poids, matériau, cavité.
export function encodeGeometry(g: T.BufferGeometry): Uint8Array {
  const pos = g.getAttribute('position'), nrm = g.getAttribute('normal'), bone = g.getAttribute('bone'), w = g.getAttribute('weight'), mat = g.getAttribute('mat'), ao = g.getAttribute('ao')
  const index = g.index!.array
  const n = pos.count, ni = index.length
  g.computeBoundingBox()
  const bb = g.boundingBox!
  const size = 32 + n * 6 + n * 3 + n * 2 + n + n + n + ni * 4
  const buf = new ArrayBuffer(size + 8)
  const dv = new DataView(buf)
  dv.setUint32(0, n, true); dv.setUint32(4, ni, true)
  const lo = [bb.min.x, bb.min.y, bb.min.z], ext = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z]
  for (let c = 0; c < 3; c++) { dv.setFloat32(8 + c * 4, lo[c], true); dv.setFloat32(20 + c * 4, ext[c] || 1, true) }
  let o = 32
  const u16 = new Uint16Array(buf, o, n * 3); o += n * 6
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) u16[i * 3 + c] = Math.round((pos.getComponent(i, c) - lo[c]) / (ext[c] || 1) * 65535)
  const i8 = new Int8Array(buf, o, n * 3); o += n * 3
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) i8[i * 3 + c] = Math.round(nrm.getComponent(i, c) * 127)
  const u8 = new Uint8Array(buf)
  for (let i = 0; i < n; i++) { u8[o + i * 2] = bone.getX(i); u8[o + i * 2 + 1] = bone.getY(i) } o += n * 2
  for (let i = 0; i < n; i++) u8[o + i] = Math.round(w.getX(i) * 255); o += n
  for (let i = 0; i < n; i++) u8[o + i] = mat.getX(i); o += n
  for (let i = 0; i < n; i++) u8[o + i] = Math.round(ao.getX(i) * 255); o += n
  o = Math.ceil(o / 4) * 4
  const u32 = new Uint32Array(buf, o, ni)
  u32.set(index as ArrayLike<number>)
  return new Uint8Array(buf, 0, o + ni * 4)
}

export function decodeGeometry(data: ArrayBuffer): T.BufferGeometry {
  const dv = new DataView(data)
  const n = dv.getUint32(0, true), ni = dv.getUint32(4, true)
  const lo = [0, 1, 2].map(c => dv.getFloat32(8 + c * 4, true)), ext = [0, 1, 2].map(c => dv.getFloat32(20 + c * 4, true))
  let o = 32
  const u16 = new Uint16Array(data, o, n * 3); o += n * 6
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n * 3; i++) pos[i] = lo[i % 3] + u16[i] / 65535 * ext[i % 3]
  const i8 = new Int8Array(data, o, n * 3); o += n * 3
  const nrm = new Float32Array(n * 3)
  for (let i = 0; i < n * 3; i++) nrm[i] = i8[i] / 127
  const u8 = new Uint8Array(data)
  const bone = new Float32Array(n * 2)
  for (let i = 0; i < n * 2; i++) bone[i] = u8[o + i]; o += n * 2
  const w = new Float32Array(n), mat = new Float32Array(n), ao = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = u8[o + i] / 255; o += n
  for (let i = 0; i < n; i++) mat[i] = u8[o + i]; o += n
  for (let i = 0; i < n; i++) ao[i] = u8[o + i] / 255; o += n
  o = Math.ceil(o / 4) * 4
  const index = new Uint32Array(data.slice(o, o + ni * 4))
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.BufferAttribute(nrm, 3))
  g.setAttribute('bone', new T.BufferAttribute(bone, 2))
  g.setAttribute('weight', new T.BufferAttribute(w, 1))
  g.setAttribute('mat', new T.BufferAttribute(mat, 1))
  g.setAttribute('ao', new T.BufferAttribute(ao, 1))
  g.setIndex(new T.BufferAttribute(index, 1))
  g.computeBoundingSphere()
  return g
}
