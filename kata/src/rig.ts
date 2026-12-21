// Kata : lecture d'un squelette humanoïde (GLB) et modèle du corps.
// Indépendant du moteur : three.js ne sert que pour les maths.
// Repère du personnage : +Z devant (vers l'adversaire), +Y en haut, +X à sa gauche.
import * as T from 'three'
import { readFileSync } from 'node:fs'

export type Joint = {
  name: string            // nom canonique (sans préfixe « mixamorig: »)
  node: number            // index du nœud glTF
  nodeName: string
  parent: number          // index dans joints, -1 pour le bassin
  children: number[]
  p0: T.Vector3           // position monde au repos (mètres)
  r0: T.Quaternion        // orientation monde au repos
  localT: T.Vector3       // translation locale d'origine (unités du fichier)
}
export type Capsule = { joint: number, a: T.Vector3, b: T.Vector3, r: number, part: string }
export type Rig = {
  file: string
  json: any, bin: Uint8Array
  joints: Joint[], idx: Map<string, number>
  rootM: T.Matrix4, rootQ: T.Quaternion, rootScale: number   // parent du bassin
  scale: number           // taille relative à un corps de référence (bassin à 1,04 m)
  capsules: Capsule[]     // volumes de collision, exprimés au repos (monde)
  mass: Map<number, number>
  floor: number           // hauteur de la semelle au repos
  hipOff: T.Vector3       // écart entre l'os du bassin et le bassin de référence (squelettes Unreal : l'os est sous les hanches)
  ref?: Rig               // corps de référence sur lequel les poses sont écrites (reciblage automatique)
}

const canon = (s: string) => s.replace(/^mixamorig:?/i, '')

export function parseGlb(file: string) {
  const buf = readFileSync(file)
  const jlen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jlen).toString('utf8'))
  const boff = 20 + jlen
  const blen = buf.readUInt32LE(boff)
  const bin = new Uint8Array(buf.buffer, buf.byteOffset + boff + 8, blen)
  return { json, bin }
}
const COMP: Record<number, [any, number]> = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }
const NUM: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
export function accessor(json: any, bin: Uint8Array, i: number): { data: ArrayLike<number>, n: number, count: number, normalized: boolean, type: number } {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView]
  const [Ctor, size] = COMP[a.componentType], n = NUM[a.type]
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || size * n
  const out = new Ctor(a.count * n)
  const dv = new DataView(bin.buffer, bin.byteOffset)
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
    const o = off + k * stride + c * size
    out[k * n + c] = Ctor === Float32Array ? dv.getFloat32(o, true) : Ctor === Uint16Array ? dv.getUint16(o, true) : Ctor === Uint8Array ? dv.getUint8(o) : Ctor === Uint32Array ? dv.getUint32(o, true) : Ctor === Int16Array ? dv.getInt16(o, true) : dv.getInt8(o)
  }
  return { data: out, n, count: a.count, normalized: !!a.normalized, type: a.componentType }
}

function nodeMatrix(nd: any) {
  if (nd.matrix) return new T.Matrix4().fromArray(nd.matrix)
  const t = new T.Vector3(...(nd.translation?.length ? nd.translation : [0, 0, 0]))
  const r = new T.Quaternion(...(nd.rotation?.length ? nd.rotation : [0, 0, 0, 1]))
  const s = new T.Vector3(...(nd.scale?.length ? nd.scale : [1, 1, 1]))
  return new T.Matrix4().compose(t, r, s)
}

// Masses relatives des segments (anthropométrie usuelle).
const MASS: Record<string, number> = {
  Hips: .142, Spine: .10, Spine1: .10, Spine2: .155, Neck: .014, Head: .067,
  Arm: .028, ForeArm: .016, Hand: .006, UpLeg: .10, Leg: .0465, Foot: .0125, ToeBase: .002,
}

export function loadRig(file: string): Rig {
  const { json, bin } = parseGlb(file)
  const nodes = json.nodes as any[]
  const parentOf = new Map<number, number>()
  nodes.forEach((nd, i) => (nd.children || []).forEach((c: number) => parentOf.set(c, i)))
  const world: T.Matrix4[] = []
  const worldOf = (i: number): T.Matrix4 => world[i] ??= (parentOf.has(i) ? worldOf(parentOf.get(i)!).clone().multiply(nodeMatrix(nodes[i])) : nodeMatrix(nodes[i]))
  const hipsNode = nodes.findIndex(nd => canon(nd.name || '') === 'Hips')
  if (hipsNode < 0) throw new Error('squelette sans os « Hips »')
  const joints: Joint[] = [], idx = new Map<string, number>()
  const add = (node: number, parent: number) => {
    const nd = nodes[node], m = worldOf(node)
    const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3()
    m.decompose(p, q, s)
    const j: Joint = { name: canon(nd.name), node, nodeName: nd.name, parent, children: [], p0: p, r0: q, localT: new T.Vector3(...(nd.translation?.length ? nd.translation : [0, 0, 0])) }
    const me = joints.push(j) - 1
    idx.set(j.name, me)
    if (parent >= 0) joints[parent].children.push(me)
    for (const c of nd.children || []) add(c, me)
  }
  add(hipsNode, -1)
  const rootM = parentOf.has(hipsNode) ? worldOf(parentOf.get(hipsNode)!) : new T.Matrix4()
  const rp = new T.Vector3(), rootQ = new T.Quaternion(), rs = new T.Vector3()
  rootM.decompose(rp, rootQ, rs)
  const J = (n: string) => joints[idx.get(n)!]
  // Vérifie la convention : pose en T, face à +Z, bras gauche vers +X.
  if (J('LeftArm').p0.x < J('RightArm').p0.x) throw new Error('le rig ne regarde pas vers +Z')
  const floor = Math.min(J('LeftToeBase').p0.y, J('RightToeBase').p0.y)
  // Squelette de type Mixamo : l'os du bassin est au-dessus des hanches. Type Unreal : il est
  // dessous ; on mesure alors la taille sur l'articulation des hanches et on retient l'écart de l'os.
  const hip = J('LeftUpLeg').p0.clone().add(J('RightUpLeg').p0).multiplyScalar(.5)
  const low = J('Hips').p0.y < hip.y
  const scale = low ? (hip.y - floor) / .972 : (J('Hips').p0.y - floor) / 1.04
  const hipOff = low ? J('Hips').p0.clone().sub(hip).sub(new T.Vector3(0, .068, .016).multiplyScalar(scale)) : new T.Vector3()
  const mass = new Map<number, number>()
  joints.forEach((j, i) => {
    const k = j.name.replace(/^(Left|Right)/, '')
    if (MASS[k] != null) mass.set(i, MASS[k])
  })
  const rig: Rig = { file, json, bin, joints, idx, rootM, rootQ, rootScale: rs.x, scale, capsules: [], mass, floor, hipOff }
  rig.capsules = fitCapsules(rig, world)
  return rig
}

/** Ajuste un volume par os à partir des sommets du maillage qu'il pilote. */
function fitCapsules(rig: Rig, world: T.Matrix4[]): Capsule[] {
  const { json, bin, joints } = rig
  const pts: T.Vector3[][] = joints.map(() => [])
  const byNode = new Map(joints.map((j, i) => [j.node, i]))
  for (const nd of json.nodes) {
    if (nd.mesh == null || nd.skin == null) continue
    const skin = json.skins[nd.skin]
    const ibm = accessor(json, bin, skin.inverseBindMatrices).data
    for (const prim of json.meshes[nd.mesh].primitives) {
      const P = accessor(json, bin, prim.attributes.POSITION), Jn = accessor(json, bin, prim.attributes.JOINTS_0), W = accessor(json, bin, prim.attributes.WEIGHTS_0)
      const v = new T.Vector3(), m = new T.Matrix4()
      for (let k = 0; k < P.count; k++) {
        let best = 0
        for (let c = 1; c < 4; c++) if (W.data[k * 4 + c] > W.data[k * 4 + best]) best = c
        const sj = Jn.data[k * 4 + best], node = skin.joints[sj], ji = byNode.get(node)
        if (ji == null) continue
        m.fromArray(Array.prototype.slice.call(ibm, sj * 16, sj * 16 + 16))
        v.set(P.data[k * 3], P.data[k * 3 + 1], P.data[k * 3 + 2]).applyMatrix4(m).applyMatrix4(world[node])
        pts[ji].push(v.clone())
      }
    }
  }
  const out: Capsule[] = []
  const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] }
  const X = new T.Vector3(1, 0, 0)
  joints.forEach((j, i) => {
    const n = j.name, P = pts[i]
    if (P.length < 12 || /End$|Eye/.test(n)) return
    const side = /^Left/.test(n) ? 'L' : /^Right/.test(n) ? 'R' : 'C'
    const base = n.replace(/^(Left|Right)/, '')
    const torso = /^(Hips|Spine\d?)$/.test(n)
    const part = /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n) ? `hand${side}` : base === 'Hand' ? `hand${side}` : `${base}${side}`
    let axis: T.Vector3, origin: T.Vector3
    if (torso) { axis = X.clone(); origin = P.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / P.length) }
    else if (n === 'Head') { axis = new T.Vector3(0, 1, 0); origin = P.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / P.length) }
    else {
      const mid = j.children.find(c => /Middle1$|ToeBase$/.test(joints[c].name))   // main : vers le majeur ; pied : vers les orteils, pas vers le talon
      const ch = j.children.length ? joints[mid ?? j.children[0]].p0 : null
      if (!ch) return
      axis = ch.clone().sub(j.p0).normalize(); origin = j.p0.clone()
    }
    // Bassin : ce qui pend sous l'entrejambe (pans de manteau, tablier) est du tissu, pas du corps.
    // Le moteur du jeu le fait glisser autour des jambes ; il ne compte donc pas dans le volume du bassin.
    if (n === 'Hips') {
      const up = joints.filter(q => /^(Left|Right)UpLeg$/.test(q.name)).map(q => q.p0.y)
      if (up.length) { const cut = Math.min(...up) - .08 * rig.scale; const keep = P.filter(p => p.y >= cut); if (keep.length >= 12) { P.length = 0; P.push(...keep); if (torso) origin = P.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / P.length) } }
    }
    const t = P.map(p => p.clone().sub(origin).dot(axis))
    const d = P.map((p, k) => p.clone().sub(origin).addScaledVector(axis, -t[k]).length())
    if (torso) {
      // Buste : une pile de sections en « stade » (large de gauche à droite, rayon = demi-épaisseur),
      // une par tranche de hauteur, pour couvrir tout le volume, vêtements compris.
      const ys = P.map(p => p.y), y0 = pct(ys, .02), y1 = pct(ys, .98), step = .085 * rig.scale
      const nb = Math.max(1, Math.round((y1 - y0) / step))
      for (let k = 0; k < nb; k++) {
        const a = y0 + (y1 - y0) * k / nb, b = y0 + (y1 - y0) * (k + 1) / nb
        const S = P.filter(p => p.y >= a && p.y <= b)
        if (S.length < 8) continue
        const cx = S.reduce((m, p) => m + p.x, 0) / S.length, cz = S.reduce((m, p) => m + p.z, 0) / S.length
        const rr = Math.max(pct(S.map(p => Math.abs(p.z - cz)), .85), (b - a) / 2)
        const half = Math.max(0, pct(S.map(p => Math.abs(p.x - cx)), .92) - rr)
        out.push({ joint: i, a: new T.Vector3(cx - half, (a + b) / 2, cz), b: new T.Vector3(cx + half, (a + b) / 2, cz), r: rr, part })
      }
      return
    }
    const r = pct(d, n === 'Head' ? .6 : .62)
    let lo = pct(t, .03) + r, hi = pct(t, .97) - r
    if (hi < lo) lo = hi = (lo + hi) / 2
    out.push({ joint: i, a: origin.clone().addScaledVector(axis, lo), b: origin.clone().addScaledVector(axis, hi), r, part })
  })
  return out
}
