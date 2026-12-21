// Kata : export d'un mouvement en clip glTF binaire (GLB) standard, 60 images/s,
// sur place, regard vers +Z. Squelette et noms d'os du rig d'origine, sans maillage.
import { writeFileSync } from 'node:fs'
import type { Rig } from './rig.ts'
import { locals } from './pose.ts'
import { FPS, type Baked } from './motion.ts'

/** Pistes d'un clip, à ajouter à un fichier dont `offset`, `v0` et `a0` donnent la taille actuelle. */
export function clipParts(rig: Rig, bk: Baked, offset: number, v0: number, a0: number) {
  const move = bk.move, start = offset
  const frames = move.loop ? [...bk.frames, bk.frames[0]] : bk.frames
  const n = frames.length, L = frames.map(f => locals(rig, f))
  const chunks: Buffer[] = [], views: any[] = [], accessors: any[] = []
  const push = (arr: Float32Array, type: string, minmax = false) => {
    const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)
    views.push({ buffer: 0, byteOffset: offset, byteLength: b.length }); chunks.push(b); offset += b.length
    const a: any = { bufferView: v0 + views.length - 1, componentType: 5126, count: arr.length / (type === 'SCALAR' ? 1 : type === 'VEC3' ? 3 : 4), type }
    if (minmax) { a.min = [arr[0]]; a.max = [arr[arr.length - 1]] }
    return a0 + accessors.push(a) - 1
  }
  const time = push(Float32Array.from({ length: n }, (_, i) => i / FPS), 'SCALAR', true)
  const samplers: any[] = [], channels: any[] = []
  rig.joints.forEach((j, ji) => {
    const q = new Float32Array(n * 4)
    let px = 0, py = 0, pz = 0, pw = 1
    L.forEach((l, t) => {
      let { x, y, z, w } = l.q[ji]
      if (t && x * px + y * py + z * pz + w * pw < 0) { x = -x; y = -y; z = -z; w = -w }   // continuité des quaternions
      q.set([x, y, z, w], t * 4); px = x; py = y; pz = z; pw = w
    })
    let still = true
    for (let t = 1; t < n && still; t++) for (let c = 0; c < 4; c++) if (Math.abs(q[t * 4 + c] - q[c]) > 1e-6) { still = false; break }
    if (still && /End$|Eye/.test(j.name)) return
    samplers.push({ input: time, output: push(q, 'VEC4'), interpolation: 'LINEAR' })
    channels.push({ sampler: samplers.length - 1, target: { node: j.node, path: 'rotation' } })
  })
  const hp = new Float32Array(n * 3)
  L.forEach((l, t) => hp.set(l.hips.toArray(), t * 3))
  samplers.push({ input: time, output: push(hp, 'VEC3'), interpolation: 'LINEAR' })
  channels.push({ sampler: samplers.length - 1, target: { node: rig.joints[0].node, path: 'translation' } })
  const d = move.data
  const extras = { fps: FPS, frames: bk.frames.length, loop: !!move.loop, ...(d ? { contact: d.startup, startup: d.startup, active: d.active, recovery: d.recovery, limb: d.limb } : {}), keys: move.keys.map(k => ({ f: k.f, label: k.label })) }
  return { chunks, views, accessors, animation: { name: move.name, samplers, channels, extras }, bytes: offset - start }
}

/** Écrit un GLB : une partie JSON, une partie binaire. */
export function writeGlb(out: string, json: any, chunks: Buffer[]) {
  let jb = Buffer.from(JSON.stringify(json)); while (jb.length % 4) jb = Buffer.concat([jb, Buffer.from(' ')])
  let bb = Buffer.concat(chunks); while (bb.length % 4) bb = Buffer.concat([bb, Buffer.alloc(1)])
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jb.length + 8 + bb.length, 8)
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4)
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bb.length, 0); bh.writeUInt32LE(0x004e4942, 4)
  writeFileSync(out, Buffer.concat([head, jh, jb, bh, bb]))
}

/** `full` : garde le maillage du rig dans le fichier (aperçu, conversion FBX). */
export function exportGlb(rig: Rig, bk: Baked, out: string, full = false) {
  const src = rig.json, pad = (4 - rig.bin.length % 4) % 4
  const base = full ? rig.bin.length + pad : 0
  const c = clipParts(rig, bk, base, full ? src.bufferViews.length : 0, full ? src.accessors.length : 0)
  const chunks = full ? [Buffer.from(rig.bin), Buffer.alloc(pad), ...c.chunks] : c.chunks, buffers = [{ byteLength: base + c.bytes }]
  const nodes = src.nodes.map((nd: any) => { const { mesh, skin, ...rest } = nd; return rest })
  writeGlb(out, full ? { ...src, animations: [c.animation], accessors: [...src.accessors, ...c.accessors], bufferViews: [...src.bufferViews, ...c.views], buffers } : {
    asset: { version: '2.0', generator: 'Kata (outil d\'animation de combat)' },
    scene: src.scene ?? 0, scenes: src.scenes, nodes, animations: [c.animation],
    accessors: c.accessors, bufferViews: c.views, buffers,
  }, chunks)
}

/** Export pour un moteur qui anime par positions (le jeu d'origine) : pour chaque image, la position de chaque
 * articulation dans le repère du personnage (mètres, +Z vers l'adversaire), l'orientation des mains et des pieds
 * (quaternion monde par rapport au repos) et la fermeture de chaque main (`grip`, 0 = ouverte, 1 = poing). */
export function exportJson(rig: Rig, bk: Baked, out: string) {
  const move = bk.move, d = move.data, r = (x: number) => +x.toFixed(4)
  const ends = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'Head', 'Hips', 'Spine2'].filter(n => rig.idx.has(n))
  const grip = (t: number, k: 'armL' | 'armR') => r(Math.max(0, Math.min(1, bk.poses[t][k].reduce((a, m) => a + m.w * (m.v.fingers[1] + m.v.fingers[4] + m.v.fingers[7] + m.v.fingers[10]) / 4, 0) / 103)))
  const travel = (t: number) => typeof move.travel === 'function' ? move.travel(t) : (move.travel ?? 0) * t / FPS
  writeFileSync(out, JSON.stringify({
    name: move.name, fps: FPS, frames: bk.frames.length, loop: !!move.loop, scale: r(rig.scale), floor: r(rig.floor),
    ...(d ? { contact: d.startup, startup: d.startup, active: d.active, recovery: d.recovery, limb: d.limb } : {}),
    air: move.air ?? false, travel: move.travel ? bk.frames.map((_, t) => r(travel(t))) : null,
    keys: move.keys.map(k => ({ f: k.f, label: k.label })),
    joints: rig.joints.map(j => j.name),
    pos: bk.frames.map(f => f.P.flatMap(p => [r(p.x), r(p.y - rig.floor), r(p.z)])),
    rot: Object.fromEntries(ends.map(n => [n, bk.frames.map(f => { const q = f.D[rig.idx.get(n)!]; return [r(q.x), r(q.y), r(q.z), r(q.w)] })])),
    grip: bk.frames.map((_, t) => [grip(t, 'armL'), grip(t, 'armR')]),
  }))
}
