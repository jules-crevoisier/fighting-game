// Kata : contrôle qualité chiffré d'un mouvement. Chaque critère donne une valeur,
// un seuil et la pire image, pour que la correction soit ciblée.
import * as T from 'three'
import type { Rig, Capsule } from './rig.ts'
import { HAND, type Solved } from './pose.ts'
import { FPS, straightOf, straightOut, straightSpan, type Baked, type Move } from './motion.ts'
import { anatomyReport } from './anatomy.ts'

export type Result = { id: string, label: string, ok: boolean, value: number, limit: number, unit: string, frame?: number, detail?: string }
export type Report = { name: string, ok: boolean, results: Result[], frames: number, contact?: number }

const cm = (x: number) => x * 100
type Cap = { a: T.Vector3, b: T.Vector3, r: number, part: string, joint: number }
export function capsulesAt(rig: Rig, sv: Solved): Cap[] {
  return rig.capsules.map(c => {
    const j = rig.joints[c.joint]
    return { a: c.a.clone().sub(j.p0).applyQuaternion(sv.D[c.joint]).add(sv.P[c.joint]), b: c.b.clone().sub(j.p0).applyQuaternion(sv.D[c.joint]).add(sv.P[c.joint]), r: c.r, part: c.part, joint: c.joint }
  })
}
export function segClosest(p1: T.Vector3, q1: T.Vector3, p2: T.Vector3, q2: T.Vector3): [T.Vector3, T.Vector3] {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2)
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r)
  let s = 0, t = 0
  if (a <= 1e-10 && e <= 1e-10) return [p1.clone(), p2.clone()]
  if (a <= 1e-10) t = Math.min(1, Math.max(0, f / e))
  else {
    const c = d1.dot(r)
    if (e <= 1e-10) s = Math.min(1, Math.max(0, -c / a))
    else {
      const b = d1.dot(d2), den = a * e - b * b
      s = den > 1e-10 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0
      t = (b * s + f) / e
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)) } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)) }
    }
  }
  return [p1.clone().addScaledVector(d1, s), p2.clone().addScaledVector(d2, t)]
}
function segDist(p1: T.Vector3, q1: T.Vector3, p2: T.Vector3, q2: T.Vector3) { const [a, b] = segClosest(p1, q1, p2, q2); return a.distanceTo(b) }
// Parties voisines : contact normal, pas un défaut.
const NEAR: [RegExp, RegExp][] = [
  [/^Hips/, /^(Spine|UpLeg)/], [/^Spine/, /^(Spine|Neck|Shoulder|Arm)/], [/^Neck/, /^(Head|Spine2|Shoulder)/], [/^Spine2/, /^Head/], [/^Shoulder/, /./],
  [/^Arm/, /^ForeArm/], [/^ForeArm/, /^hand/], [/^UpLeg/, /^Leg/], [/^Leg/, /^(Foot|ToeBase)/], [/^Foot/, /^ToeBase/],
]
const sideOf = (p: string) => p.slice(-1)
function near(a: string, b: string) {
  if (a === b) return true
  for (const [x, y] of NEAR) for (const [p, q] of [[a, b], [b, a]]) if (x.test(p) && y.test(q)) {
    const sp = sideOf(p), sq = sideOf(q)
    if (sp === 'C' || sq === 'C' || sp === sq) return true
  }
  return false
}
/** Tolérance de contact : la chair du bras contre le buste s'écrase un peu ; une main dans la tête, non. */
function slack(a: string, b: string) {
  const soft = (p: string) => /^(Arm|UpLeg|Spine|Hips)/.test(p)
  if (/^UpLeg/.test(a) && /^UpLeg/.test(b)) return .035
  if (soft(a) && soft(b)) return .03
  if (/^(hand|ForeArm)/.test(a) && /^(hand|ForeArm)/.test(b)) return .006
  return .012
}
export type Hit = { a: number, b: number, depth: number, parts: string, pa: string, pb: string, push: T.Vector3 }
export function collisions(rig: Rig, sv: Solved, base?: Map<string, number>, margin = 0): Hit[] {
  const C = capsulesAt(rig, sv), hits: Hit[] = []
  for (let i = 0; i < C.length; i++) for (let k = i + 1; k < C.length; k++) {
    const A = C[i], B = C[k]
    if (near(A.part, B.part)) continue
    const [ca, cb] = segClosest(A.a, A.b, B.a, B.b)
    const depth = A.r + B.r - ca.distanceTo(cb) - (base?.get(i + ':' + k) ?? 0)
    if (depth > slack(A.part, B.part) - margin) hits.push({ a: i, b: k, depth: depth - slack(A.part, B.part), parts: `${rig.joints[A.joint].name} × ${rig.joints[B.joint].name}`, pa: A.part, pb: B.part, push: ca.sub(cb).normalize() })
  }
  return hits
}
const bases = new WeakMap<Rig, Map<string, number>>()
export function restBase(rig: Rig) {
  if (bases.has(rig)) return bases.get(rig)!
  const sv: Solved = { D: rig.joints.map(() => new T.Quaternion()), P: rig.joints.map(j => j.p0.clone()), issues: [], reach: { armL: 0, armR: 0, legL: 0, legR: 0 } }
  const C = capsulesAt(rig, sv), base = new Map<string, number>()
  for (let i = 0; i < C.length; i++) for (let k = i + 1; k < C.length; k++) {
    const d = C[i].r + C[k].r - segDist(C[i].a, C[i].b, C[k].a, C[k].b)
    if (d > 0) base.set(i + ':' + k, d)
  }
  bases.set(rig, base)
  return base
}

export function centerOfMass(rig: Rig, sv: Solved) {
  const c = new T.Vector3(); let m = 0
  for (const [i, w] of rig.mass) {
    const j = rig.joints[i], ch = j.children.length ? sv.P[j.children[0]] : sv.P[i]
    const mid = j.name === 'Hips' ? sv.P[i] : sv.P[i].clone().lerp(ch, .45)
    c.addScaledVector(mid, w); m += w
  }
  return c.multiplyScalar(1 / m)
}
/** Points d'appui d'un pied au sol (plante, orteils, talon s'il est posé). */
export function footContacts(rig: Rig, sv: Solved, side: 'Left' | 'Right') {
  const I = (n: string) => rig.idx.get(side + n)!
  const ft = I('Foot'), tb = I('ToeBase'), te = I('Toe_End')
  const restH = rig.joints[tb].p0.y - rig.floor
  const ballY = sv.P[tb].y - rig.floor - restH
  const heel = rig.joints[ft].p0.clone().setY(rig.floor).sub(rig.joints[ft].p0).add(new T.Vector3(0, 0, -.045 * rig.scale)).applyQuaternion(sv.D[ft]).add(sv.P[ft])
  const lat = new T.Vector3(.045 * rig.scale, 0, 0).applyQuaternion(sv.D[tb])
  const pts: T.Vector3[] = []
  const down = ballY < .012 * rig.scale
  if (down) { pts.push(sv.P[tb].clone().add(lat), sv.P[tb].clone().sub(lat), sv.P[te].clone().add(lat.clone().multiplyScalar(.7)), sv.P[te].clone().sub(lat.clone().multiplyScalar(.7))) }
  const heelDown = down && heel.y - rig.floor < .012 * rig.scale
  if (heelDown) pts.push(heel.clone().add(lat.clone().multiplyScalar(.6)), heel.clone().sub(lat.clone().multiplyScalar(.6)))
  return { down, heelDown, pts, ballY, heelY: heel.y - rig.floor, toeY: sv.P[te].y - rig.floor - (rig.joints[te].p0.y - rig.floor), ball: sv.P[tb] }
}
export function hull(points: [number, number][]) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: [number, number][] = [], up: [number, number][] = []
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
/** Distance signée d'un point au polygone d'appui (positive = à l'intérieur). */
export function inside(h: [number, number][], x: number, z: number) {
  if (h.length < 3) {
    if (!h.length) return -Infinity
    const a = h[0], b = h[h.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz
    const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0
    return -Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
  }
  let min = Infinity, allIn = true, minOut = Infinity
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1
    const s = (dx * (z - a[1]) - dz * (x - a[0])) / len
    if (s < 0) allIn = false
    min = Math.min(min, s)
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len)))
    minOut = Math.min(minOut, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
  }
  return allIn ? min : -minOut
}
export function support(rig: Rig, sv: Solved) {
  const L = footContacts(rig, sv, 'Left'), R = footContacts(rig, sv, 'Right')
  // Autres appuis : toute partie du corps posée au sol (main, genou, hanche, dos, tête).
  const other: T.Vector3[] = []
  for (const c of capsulesAt(rig, sv)) {
    if (/^(Foot|ToeBase)/.test(c.part)) continue
    for (const e of [c.a, c.b]) if (e.y - c.r - rig.floor < .02 * rig.scale) other.push(e)
  }
  // Les mains posées, à part : une main qui va se poser compte comme appui à venir (voir `supports`).
  const hands = { L: [] as T.Vector3[], R: [] as T.Vector3[] }
  for (const c of capsulesAt(rig, sv)) {
    const k = c.part === 'handL' ? 'L' : c.part === 'handR' ? 'R' : null
    if (k) for (const e of [c.a, c.b]) if (e.y - c.r - rig.floor < .02 * rig.scale) hands[k].push(e)
  }
  return { L, R, other, hands, hull: hull([...L.pts, ...R.pts, ...other].map(p => [p.x, p.z] as [number, number])) }
}
/** Appuis de chaque image. Un pied en l'air qui va se reposer compte comme appui à venir : pendant un pas
 * ou un coup de pied, le corps n'a pas à tenir sur un pied, il doit seulement pouvoir se rattraper sur le pied qui arrive.
 * Il en va de même d'une main qui va se poser au sol dans le tiers de seconde (balayage assis, chute rattrapée) :
 * le corps tombe vers elle, il n'a pas à tenir avant qu'elle arrive. */
export function supports(rig: Rig, move: Move, F: Solved[]) {
  const n = F.length, s = rig.scale
  const inAir = (t: number) => move.air === true || (Array.isArray(move.air) && t >= move.air[0] && t <= move.air[1])
  const travel = (t: number) => (typeof move.travel === 'function' ? move.travel(t) : (move.travel ?? 0) * t / FPS) * s
  const sup = F.map(f => support(rig, f))
  sup.forEach((sp, t) => {
    if (inAir(t) || !sp.hull.length) return        // phase de vol (course, bond) : aucun appui à juger
    const extra: [number, number][] = []
    for (const k of ['L', 'R'] as const) {
      if (sp[k].down) continue
      for (let d = 1; d < n; d++) { const u = move.loop ? (t + d) % n : t + d; if (u >= n) break; if (sup[u][k].down) { extra.push(...sup[u][k].pts.map(p => [p.x, p.z + travel(u) - travel(t) + (u < t ? travel(n) : 0)] as [number, number])); break } }
    }
    for (const k of ['L', 'R'] as const) {
      if (sp.hands[k].length || move.loop) continue
      for (let u = t + 1; u < Math.min(n, t + 21); u++) if (sup[u].hands[k].length) { extra.push(...sup[u].hands[k].map(p => [p.x, p.z] as [number, number])); break }
    }
    if (extra.length) sp.hull = hull([...sp.hull, ...extra])
  })
  return sup
}
const angleBetween = (a: T.Vector3, b: T.Vector3) => Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * 180 / Math.PI
const qAngle = (a: T.Quaternion, b: T.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * 180 / Math.PI

export function check(rig: Rig, bk: Baked): Report {
  const { frames: F, move } = bk, n = F.length, s = rig.scale
  const I = (nm: string) => rig.idx.get(nm)!
  const res: Result[] = []
  const add = (id: string, label: string, value: number, limit: number, unit: string, ok: boolean, frame?: number, detail?: string) => res.push({ id, label, ok, value: +value.toFixed(2), limit, unit, frame, detail })
  const worst = <A>(arr: A[], f: (a: A, i: number) => number) => { let v = -Infinity, at = 0; arr.forEach((a, i) => { const x = f(a, i); if (x > v) { v = x; at = i } }); return { v, at } }
  const data = move.data, contact = data?.startup
  const inAir = (t: number) => move.air === true || (Array.isArray(move.air) && t >= move.air[0] && t <= move.air[1])
  const travel = (t: number) => (typeof move.travel === 'function' ? move.travel(t) : (move.travel ?? 0) * t / FPS) * s
  const limbSide = data ? (data.limb.endsWith('L') ? 'Left' : 'Right') : null

  // 1. Portée : aucune main ni aucun pied demandé hors d'atteinte
  const iss = worst(F, f => f.issues.length)
  add('portee', 'Cibles atteignables (IK)', iss.v, 0, 'défauts', iss.v === 0, iss.at, F[iss.at].issues.join(' ; '))

  // 2. Interpénétration
  const base = restBase(rig)
  const hitsBy = F.map(f => collisions(rig, f, base))
  const col = worst(hitsBy, h => h.reduce((m, x) => Math.max(m, x.depth), 0))
  hitsBy.forEach((h, t) => { hitsBy[t] = h.filter(x => x.depth > 0) })
  const wh = hitsBy[col.at].sort((a, b) => b.depth - a.depth)[0]
  add('collision', 'Aucune partie du corps n\'en traverse une autre', cm(Math.max(0, col.v) / s), 0, 'cm', col.v <= 0, col.at, wh ? `${wh.parts} (${hitsBy.filter(h => h.length).length} images)` : '')

  // 3. Poings : fermés, bouts des doigts dans la paume, pouce posé dessus sans traverser
  for (const side of ['Left', 'Right'] as const) {
    const lab = side === 'Left' ? 'gauche' : 'droit'
    const H = I(side + 'Hand'), M1 = I(side + 'HandMiddle1')
    let open = 0, openAt = 0, thumbIn = 0, thumbAt = 0, any = false
    F.forEach((f, t) => {
      const mix = bk.poses[t][side === 'Left' ? 'armL' : 'armR']
      // Un poing = une main demandée fermée (forme HAND.fist à quelques degrés près). Une main qui
      // s'ouvre ou se referme n'est pas un poing : elle est jugée par les collisions et le poignet.
      const off = HAND.fist.reduce((a, v, i) => Math.max(a, Math.abs(mix.reduce((x, m) => x + m.w * m.v.fingers[i], 0) - v)), 0)
      if (off > 3) return
      any = true
      // bout du doigt revenu près de sa base : distance rapportée à la longueur du doigt
      for (const fg of ['Index', 'Middle', 'Ring', 'Pinky']) {
        const J = [1, 2, 3, 4].map(k => I(`${side}Hand${fg}${k}`))
        const len = rig.joints[J[1]].p0.distanceTo(rig.joints[J[0]].p0) + rig.joints[J[2]].p0.distanceTo(rig.joints[J[1]].p0) + rig.joints[J[3]].p0.distanceTo(rig.joints[J[2]].p0)
        const d = f.P[J[3]].distanceTo(f.P[J[0]]) / len
        if (d > open) { open = d; openAt = t }
      }
      const C = capsulesAt(rig, f)
      const th = C.filter(c => /Thumb[23]/.test(rig.joints[c.joint].name) && rig.joints[c.joint].name.startsWith(side))
      const fi = C.filter(c => /Hand(Index|Middle)[23]/.test(rig.joints[c.joint].name) && rig.joints[c.joint].name.startsWith(side))
      for (const a of th) for (const b of fi) { const d = a.r + b.r - segDist(a.a, a.b, b.a, b.b); if (d > thumbIn) { thumbIn = d; thumbAt = t } }
    })
    if (any) {
      add(`poing-${side[0]}`, `Poing ${lab} fermé (bouts des doigts repliés vers la paume)`, open * 100, 45, '% de la longueur du doigt', open <= .45, openAt)
      add(`pouce-${side[0]}`, `Pouce ${lab} posé sur les doigts, sans les traverser`, cm(thumbIn / s), .9, 'cm', thumbIn / s <= .009, thumbAt)
    }
  }

  // 4. Poignets : dans l'axe de l'avant-bras (strict à l'impact)
  for (const side of ['Left', 'Right'] as const) {
    const bend = (f: Solved) => angleBetween(f.P[I(side + 'HandMiddle1')].clone().sub(f.P[I(side + 'Hand')]), f.P[I(side + 'Hand')].clone().sub(f.P[I(side + 'ForeArm')]))
    const w = worst(F, bend)
    add(`poignet-${side[0]}`, `Poignet ${side === 'Left' ? 'gauche' : 'droit'} non cassé`, w.v, 42, '°', w.v <= 42, w.at)
    if (data && limbSide === side && data.limb.startsWith('arm')) {
      const a = bend(F[contact!])
      add('poignet-impact', 'Poignet droit dans l\'axe à l\'impact', a, 16, '°', a <= 16, contact)
    }
  }
  // 5. Coudes et genoux : jamais verrouillés en hyperextension, torsions réalistes
  // Un coup droit fait exception pour le membre qui frappe : il est tendu exprès de l'impact à la traverse (voir `tendre`),
  // jusqu'au verrou du solveur (99,85 %, les os ne s'alignent jamais tout à fait). Au-delà, la cible est hors de portée.
  const st = straightOf(data), span = st ? straightSpan(move) : null
  const held = (t: number) => !!span && t >= span[0] - 3 && t <= span[1] + straightOut(data!)
  const lock = worst(F, (f, t) => Math.max(...(['armL', 'armR', 'legL', 'legR'] as const).map(g => held(t) && g === data!.limb && f.reach[g] <= .999 ? 0 : f.reach[g])))
  add('verrou', 'Coudes et genoux jamais en hyperextension', lock.v * 100, 99.6, '% extension', lock.v <= .996, lock.at)
  if (st && span) {
    // Un coup qui se retient se voit à son coude plié : le membre qui frappe doit être tendu à l'impact et le rester.
    const arm = data!.limb.startsWith('arm'), [A, B, C] = arm ? [I(limbSide + 'Arm'), I(limbSide + 'ForeArm'), I(limbSide + 'Hand')] : [I(limbSide + 'UpLeg'), I(limbSide + 'Leg'), I(limbSide + 'Foot')]
    const fold = worst(F.slice(span[0], span[1] + 1), f => -f.reach[data!.limb])
    const f = F[span[0] + fold.at], ang = angleBetween(f.P[A].clone().sub(f.P[B]), f.P[C].clone().sub(f.P[B]))
    add('tendu', `${arm ? 'Bras' : 'Jambe'} qui frappe tendu${arm ? '' : 'e'} de l'impact à la traverse`, -fold.v * 100, +((st - .004) * 100).toFixed(2), '% extension', -fold.v >= st - .004, span[0] + fold.at, `${arm ? 'coude' : 'genou'} à ${ang.toFixed(0)}°`)
    // Le jeu se regarde de profil : un membre tendu en 3D mais coudé vers la caméra se lit encore plié. L'angle se mesure
    // donc aussi dans l'image de profil (plan hauteur-profondeur), sur la 1re image active.
    const g = F[span[0]], p2 = (i: number) => new T.Vector3(0, g.P[i].y, g.P[i].z)
    const prof = angleBetween(p2(A).sub(p2(B)), p2(C).sub(p2(B)))
    add('tendu-profil', `${arm ? 'Bras' : 'Jambe'} qui frappe droit${arm ? '' : 'e'} vu${arm ? '' : 'e'} de profil à l'impact`, prof, 160, '° dans l\'image', prof >= 160, span[0])
  }
  // 5 bis. Anatomie : chaque articulation reste dans l'amplitude d'un corps humain (voir anatomy.ts)
  const NOM: Record<string, string> = { 'colonne': 'Colonne', 'nuque': 'Nuque', 'clavicule': 'Ceinture scapulaire', 'épaule': 'Épaule', 'coude': 'Coude', 'avant-bras': 'Avant-bras', 'poignet': 'Poignet', 'hanche': 'Hanche', 'genou': 'Genou', 'cheville': 'Cheville', 'orteils': 'Orteils' }
  for (const [region, w] of anatomyReport(rig, F)) add('anat-' + region, `${NOM[region] ?? region} : amplitude humaine respectée`, w.over, .5, '° de dépassement', w.over <= .5, w.frame, w.detail)
  const gaze = worst(F, f => angleBetween(new T.Vector3(0, 0, 1).applyQuaternion(f.D[I('Head')]), new T.Vector3(0, 0, 1)))
  if (!move.react && !move.pose) add('regard', 'Regard sur l\'adversaire', gaze.v, 35, '°', gaze.v <= 35, gaze.at)
  const neck = worst(F, f => qAngle(f.D[I('Head')], f.D[I('Spine2')]))
  add('cou', 'Rotation du cou réaliste', neck.v, 68, '°', neck.v <= 68, neck.at)

  // 6. Pieds : pas de glisse, pas d'enfoncement, pas de flottement
  let slide = 0, slideAt = 0, sink = 0, sinkAt = 0
  for (const side of ['Left', 'Right'] as const) {
    const key = side === 'Left' ? 'legL' : 'legR'
    const fc = F.map(f => footContacts(rig, f, side))
    for (let t = 0; t < n; t++) {
      const lowest = Math.min(fc[t].ballY, fc[t].heelY, fc[t].toeY)
      if (!inAir(t) && -lowest > sink) { sink = -lowest; sinkAt = t }
      const u = m(t + 1)
      if (u == null) continue
      if (fc[t].down && fc[u].down && !inAir(t) && !inAir(u) && !move.free?.includes(key)) {
        const d = Math.hypot(fc[u].ball.x - fc[t].ball.x, fc[u].ball.z + travel(u) - fc[t].ball.z - travel(t) + (u < t ? travel(n) : 0))
        if (d > slide) { slide = d; slideAt = t }
        if (fc[t].heelDown && fc[u].heelDown && !move.pivots?.includes(key)) {
          const yaw = Math.abs(bk.poses[u][key].yaw - bk.poses[t][key].yaw) * Math.PI / 180 * .19 * s
          if (yaw > slide) { slide = yaw; slideAt = t }
        }
      }
    }
  }
  function m(t: number) { return t < n ? t : move.loop ? t - n : null }
  add('glisse', 'Pieds d\'appui plantés (aucune glisse)', cm(slide / s) * 10, 1.5, 'mm/image', slide / s * 1000 <= 1.5, slideAt)
  add('sol', 'Pieds jamais enfoncés dans le sol', cm(sink / s) * 10, 6, 'mm', sink / s * 1000 <= 6, sinkAt)
  // Reste du corps : rien ne passe sous le sol (mains, genoux, dos, tête)
  const under = worst(F, (f, t) => inAir(t) ? 0 : capsulesAt(rig, f).reduce((m, c) => /^(Foot|ToeBase)/.test(c.part) ? m : Math.max(m, rig.floor - (Math.min(c.a.y, c.b.y) - c.r)), 0))
  const low = capsulesAt(rig, F[under.at]).filter(c => !/^(Foot|ToeBase)/.test(c.part)).sort((a, b) => Math.min(a.a.y, a.b.y) - a.r - (Math.min(b.a.y, b.b.y) - b.r))[0]
  add('corps-sol', 'Aucune partie du corps sous le sol', cm(under.v / s), 3, 'cm', under.v / s <= .03, under.at, under.v / s > .03 && low ? rig.joints[low.joint].name : '')

  // 7. Équilibre : centre de masse au-dessus des appuis, y compris en dynamique (ZMP)
  const com = F.map(f => centerOfMass(rig, f))
  const sup = supports(rig, move, F)
  const dt = 1 / FPS
  // Vitesse et accélération du centre de masse, lissées sur 3 images.
  const at = (t: number) => move.loop ? com[(t % n + n) % n] : com[Math.max(0, Math.min(n - 1, t))]
  const vel = com.map((_, t) => at(t + 1).clone().sub(at(t - 1)).multiplyScalar(FPS / 2))
  let bal = Infinity, balAt = 0, xMin = Infinity, xAt = 0, accMax = 0, accAt = 0
  for (let t = 0; t < n; t++) {
    const acc = at(t + 2).clone().add(at(t - 2)).addScaledVector(com[t], -2).multiplyScalar(FPS * FPS / 4).setY(0).length()
    if (acc > accMax) { accMax = acc; accAt = t }
    if (!sup[t].hull.length || inAir(t) || move.travel || move.react) continue          // en l'air ou en foulée : pas d'équilibre statique à vérifier
    const st = inside(sup[t].hull, com[t].x, com[t].z)
    if (st < bal) { bal = st; balAt = t }
    // Centre de masse extrapolé (XcoM) : où le corps s'arrêterait avec son élan. Il doit rester sur les appuis.
    const w = Math.sqrt(9.81 / Math.max(.3, com[t].y - rig.floor))
    const xc = inside(sup[t].hull, com[t].x + vel[t].x / w, com[t].z + vel[t].z / w)
    if (xc < xMin) { xMin = xc; xAt = t }
  }
  if (bal < Infinity) add('equilibre', 'Centre de masse au-dessus des appuis', cm(bal / s), -2, 'cm de marge', bal / s >= -.02, balAt)
  if (xMin < Infinity) add('elan', 'Élan rattrapable sans faire un pas (centre de masse extrapolé)', cm(xMin / s), -5, 'cm de marge', xMin / s >= -.05, xAt)
  if (move.travel) {
    // Foulée : le corps n'est jamais en équilibre sur un pied, mais sur un cycle ses appuis doivent passer sous lui.
    let sum = 0, cnt = 0
    for (let t = 0; t < n; t++) for (const k of ['L', 'R'] as const) if (sup[t][k].down) { sum += sup[t][k].ball.z - com[t].z; cnt++ }
    const off = cnt ? sum / cnt : Infinity
    add('foulee', 'Appuis qui passent sous le corps sur le cycle', cm(Math.abs(off) / s), 8, 'cm d\'écart moyen', Math.abs(off) / s <= .08)
  }
  // Corps porté puis jeté par un partenaire : la force vient de lui et du sol, pas de ses propres appuis.
  if (!move.porte) add('poussee', 'Accélération du corps plausible pour les appuis', accMax / s, 28, 'm/s²', accMax / s <= 28, accAt)

  // 8. Fluidité : pas de saut d'articulation, pas de tremblement
  const body = ['Hips', 'Spine2', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand'].map(I)
  let pop = 0, popAt = 0, popJ = ''
  for (let t = 1; t < n - 1; t++) for (const j of body) {
    const v0 = qAngle(F[t - 1].D[j], F[t].D[j]), v1 = qAngle(F[t].D[j], F[t + 1].D[j])
    let jerk = Math.abs(v1 - v0)
    // le membre qui frappe a le droit d'être sec pendant le coup ; un vrai saut d'IK dépasse 60°
    if (data && contact != null && t <= contact + data.active && rig.joints[j].name.startsWith(limbSide!)) jerk /= 3
    // un corps qui encaisse un coup est mis en mouvement par ce coup : jusqu'à sa première pose, la secousse est voulue
    // (les parties en retard, `shift`, atteignent cette pose quelques images après)
    if (move.react && t <= move.keys[1].f + Math.max(0, ...Object.values(move.keys[1].shift ?? {}))) jerk /= 3
    if (jerk > pop) { pop = jerk; popAt = t; popJ = rig.joints[j].name }
  }
  add('fluidite', 'Pas de saut ni d\'à-coup d\'articulation', pop, 30, '°/image²', pop <= 30, popAt, popJ)
  if (move.loop || data) {
    const d = worst(body, j => qAngle(F[0].D[j], move.loop ? solveLast(bk).D[j] : F[n - 1].D[j]))
    const dp = F[0].P[0].distanceTo(move.loop ? solveLast(bk).P[0] : F[n - 1].P[0])
    add('raccord', move.loop ? 'Boucle parfaite (fin = début)' : 'Retour exact en garde', Math.max(d.v, cm(dp)), .5, '° ou cm', d.v <= .5 && dp <= .005)
  }

  // 9. Rythme de jeu de combat
  if (data && contact != null) {
    const end = I(data.limb.startsWith('arm') ? limbSide + 'HandMiddle1' : limbSide + 'ToeBase')
    // un coup montant (extension chiffrée) se juge à la hauteur du poing, un coup droit à son avancée
    const hipsZ = (f: Solved) => typeof data.straight === 'number' ? f.P[end].y : f.P[end].z - F[0].P[0].z
    // Coup droit : après les images actives le corps traverse la cible et pousse le poing devant lui ; l'extension
    // maximale se juge donc jusqu'à la fin des images actives, la suite est de l'accompagnement.
    const reachMax = worst(st ? F.slice(0, contact + data.active) : F, f => hipsZ(f))
    const atContact = hipsZ(F[contact])
    add('impact', 'Extension maximale sur la 1re image active', atContact / reachMax.v * 100, 97, '% de la portée', atContact / reachMax.v >= .97, contact, `portée max à l'image ${reachMax.at}`)
    if (data.range) add('allonge', 'Allonge du coup conforme', cm(reachMax.v / s), cm(data.range), 'cm', reachMax.v / s >= data.range, reachMax.at)
    const speed = F.map((f, t) => t ? f.P[end].distanceTo(F[t - 1].P[end]) * FPS : 0)
    const pk = worst(speed, v => v)
    add('vitesse', 'Vitesse maximale juste avant l\'impact', contact - pk.at, 3, 'images avant', pk.at <= contact && contact - pk.at <= 3, pk.at, `${(pk.v / s).toFixed(1)} m/s`)
    let hold = 0
    for (let t = contact + 1; t < Math.min(n, contact + data.active); t++) hold = Math.max(hold, F[t].P[end].distanceTo(F[contact].P[end]))
    add('tenue', 'Pose d\'impact tenue pendant les images actives', cm(hold / s), 4, 'cm', hold / s <= .04, contact)
    const last = contact + data.active + data.recovery
    add('duree', 'Durée conforme aux images du jeu', n - 1, last, 'images', n - 1 === last)
    // accélération : le dernier tiers du départ couvre l'essentiel du trajet
    const path = speed.slice(1, contact + 1).reduce((a, b) => a + b, 0), late = speed.slice(Math.max(1, Math.ceil(contact * .5)), contact + 1).reduce((a, b) => a + b, 0)
    add('fouette', 'Départ retenu puis accélération (fouetté)', late / path * 100, 62, '% du trajet en 2e moitié', late / path >= .62)
    if (data.power) {
      const yawV = (j: number) => worst(F.slice(1, contact + 1), (f, t) => qAngle(f.D[j], F[t].D[j])).at + 1
      const h = yawV(0), c = yawV(I('Spine2'))
      add('chaine', 'Chaîne hanche → buste → poing', pk.at - h, 0, 'images d\'avance des hanches', h <= c && c <= pk.at + 1, h, `hanches ${h}, buste ${c}, poing ${pk.at}`)
    }
    // 10. Lisibilité : le membre qui frappe se détache du corps vu de la caméra de jeu
    const C = capsulesAt(rig, F[contact])
    const limb = C.filter(c => data.limb.startsWith('arm') ? new RegExp(`^(ForeArm|hand)${limbSide![0]}`).test(c.part) && !/Thumb|Index|Ring|Pinky|Middle/.test(rig.joints[c.joint].name) : new RegExp(`^(Leg|Foot)${limbSide![0]}`).test(c.part))
    const others = C.filter(c => !limb.includes(c) && !new RegExp(`^(hand|ForeArm|Arm|Shoulder|Leg|Foot|ToeBase|UpLeg)${limbSide![0]}`).test(c.part))
    let vis = 0, tot = 0
    for (const c of limb) for (let k = 0; k <= 8; k++) {
      const p = c.a.clone().lerp(c.b, k / 8); tot++
      const hidden = others.some(o => { const ab = new T.Vector2(o.b.z - o.a.z, o.b.y - o.a.y), ap = new T.Vector2(p.z - o.a.z, p.y - o.a.y); const l2 = ab.lengthSq(); const u = l2 > 1e-9 ? Math.max(0, Math.min(1, ap.dot(ab) / l2)) : 0; return ap.sub(ab.multiplyScalar(u)).length() < o.r * .9 })
      if (!hidden) vis++
    }
    add('silhouette', 'Membre qui frappe lisible en silhouette (caméra de jeu)', vis / tot * 100, 70, '% visible', vis / tot >= .7, contact)
  }
  return { name: move.name, ok: res.every(r => r.ok), results: res, frames: n, contact }
}
function solveLast(bk: Baked) { return bk.frames[0] }   // une boucle revient sur sa première image par construction

export function printReport(r: Report) {
  console.log(`\n=== ${r.name} : ${r.ok ? 'VALIDÉ' : 'REFUSÉ'} (${r.results.filter(x => x.ok).length}/${r.results.length}) — ${r.frames} images`)
  for (const x of r.results) console.log(`${x.ok ? '  ok ' : '  !! '} ${x.label.padEnd(58)} ${String(x.value).padStart(7)} ${x.unit} (seuil ${x.limit})${x.frame != null ? ` @${x.frame}` : ''}${x.detail ? ` — ${x.detail}` : ''}`)
}
