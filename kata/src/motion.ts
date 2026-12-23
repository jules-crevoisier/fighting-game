// Kata : un mouvement = des poses clés + un rythme par partie du corps.
// Chaque groupe (bassin, buste, tête, bras, jambes) a sa propre courbe et peut
// partir en avance ou en retard : c'est ce qui donne la chaîne hanche → buste → bras.
import type { Rig } from './rig.ts'
import * as T from 'three'
import { collisions, restBase, centerOfMass, support, supports, inside } from './check.ts'
import { solve, type Pose, type FramePose, type Arm, type Leg, type Solved, type Mix } from './pose.ts'

export const FPS = 60
export const GROUPS = ['pelvis', 'chest', 'head', 'armL', 'armR', 'legL', 'legR'] as const
export type Group = typeof GROUPS[number]
export type EaseName = 'sine' | 'linear' | 'in' | 'out' | 'inOut' | 'snap' | 'settle' | 'flow' | 'hold' | 'whip'
export type Ease = EaseName | ((u: number) => number)
export type Key = {
  f: number                                   // image (60 par seconde)
  pose: Pose
  label?: string
  offBalance?: boolean                        // pose volontairement hors d'équilibre (chute, élan) : pas de rééquilibrage
  ease?: Ease | Partial<Record<Group, Ease>>  // courbe d'arrivée sur cette pose
  shift?: Partial<Record<Group, number>>      // avance (-) ou retard (+) en images, par groupe
}
export type FrameData = { startup: number, active: number, recovery: number, limb: 'armL' | 'armR' | 'legL' | 'legR', power?: boolean, range?: number,
  /** Coup droit : le membre qui frappe est tendu à l'impact et le reste jusqu'à la clé « traverse » (voir `tendre`).
   * Un nombre fixe l'extension visée (1 = os alignés) ; `true` vaut STRAIGHT.
   */
  straight?: boolean | number }
/** Extension visée d'un coup droit : coude ou genou à 172° environ, juste sous le verrou du solveur (99,85 %). */
export const STRAIGHT = .9975
export const straightOf = (d?: FrameData) => !d?.straight ? 0 : d.straight === true ? STRAIGHT : d.straight
/** Images de relâchement après la traverse : une jambe est lourde, elle se replie moins sèchement qu'un bras. */
export const straightOut = (d: FrameData) => d.limb.startsWith('arm') ? 6 : 9
/** Images où le membre d'un coup droit est tenu tendu : de l'impact à la clé « traverse » (ou à la fin des images actives). */
export const straightSpan = (m: Move): [number, number] => [m.data!.startup, Math.max(m.data!.startup + m.data!.active - 1, m.keys.find(k => k.label?.includes('traverse'))?.f ?? 0)]
export type Move = {
  name: string
  loop?: boolean
  keys: Key[]
  data?: FrameData                            // coup : images de départ, actives, de retour
  pivots?: ('legL' | 'legR')[]                // pieds autorisés à pivoter sur la plante
  air?: boolean | [number, number]            // en l'air (tout le clip, ou de telle image à telle image) : le moteur porte le corps
  porte?: boolean                             // porté par un partenaire puis jeté au sol (prise subie) : le bassin suit le partenaire, pas de correction d'équilibre
  travel?: number | ((t: number) => number)   // déplacement appliqué par le moteur : vitesse (m/s) ou distance (m) à l'image t, vers l'avant
  react?: boolean                             // le personnage subit (projeté, chute, KO) : ni équilibre ni regard à tenir
  pose?: boolean                              // hors combat (victoire) : le regard est libre
  free?: ('legL' | 'legR')[]                  // pieds qui glissent volontairement au sol (balayage, glissade)
  visage?: { nom: 'cri' | 'douleur' | 'effort', de: number, a: number }[]   // repères d'expression, lus par le moteur (formes du visage)
  note?: string
}

const EASES: Record<Exclude<EaseName, 'flow'>, (u: number) => number> = {
  linear: u => u,
  sine: u => .5 - .5 * Math.cos(Math.PI * u),               // le plus doux : aucune secousse au milieu
  in: u => u * u,
  out: u => 1 - (1 - u) ** 3,
  inOut: u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2,
  snap: u => 1 - (1 - u) ** 5,                       // arrivée très sèche (impact)
  whip: u => u < .35 ? .12 * (u / .35) ** 2 : .12 + .88 * (1 - (1 - (u - .35) / .65) ** 3.2),   // départ retenu puis fouetté
  settle: u => 1 - (1 - u) ** 2 * Math.cos(u * Math.PI * 1.15) * (1 - u * .35),   // léger dépassement puis retour
  hold: u => u >= 1 ? 1 : 0,
}
/** Courbe en avance : le groupe finit son trajet avant la pose (les hanches mènent le coup). */
export const early = (k: number): Ease => u => EASES.inOut(Math.min(1, u * k))
/** Comme `early`, en plus doux (sinus) : pour le tronc, qui est lourd. */
export const lead = (k: number): Ease => u => EASES.sine(Math.min(1, u * k))
/** Fouetté retardé : le membre attend que le corps soit lancé, puis part d'un coup. */
export const late = (k: number): Ease => u => EASES.whip(u ** k)
const easeOf = (k: Key, g: Group): Ease => typeof k.ease === 'object' ? (k.ease[g] ?? 'inOut') : (k.ease ?? 'inOut')

const flatArm = (a: Arm) => [...a.hand, ...a.elbow, ...a.palm, ...(a.fwd ?? [0, 0, 0]), a.fwd ? 1 : 0, ...(a.clav ?? [0, 0]), ...a.fingers]
const unflatArm = (n: number[], like: Arm): Arm => ({ space: like.space, hand: n.slice(0, 3) as any, elbow: n.slice(3, 6) as any, palm: n.slice(6, 9) as any, fwd: n[12] > .5 ? n.slice(9, 12) as any : undefined, clav: [n[13], n[14]], fingers: n.slice(15) })
const flatLeg = (l: Leg) => [...l.ball, l.yaw, l.heel, l.roll ?? 0, l.toe ?? NaN, ...(l.knee ?? [NaN, NaN, NaN])]
const unflatLeg = (n: number[]): Leg => ({ ball: n.slice(0, 3) as any, yaw: n[3], heel: n[4], roll: n[5], toe: Number.isNaN(n[6]) ? undefined : n[6], knee: Number.isNaN(n[7]) ? undefined : n.slice(7, 10) as any })
const flat = (p: Pose, g: Group): number[] => g === 'pelvis' ? [...p.pelvis.pos, p.pelvis.yaw, p.pelvis.pitch, p.pelvis.roll] : g === 'chest' ? [p.chest.twist, p.chest.bend, p.chest.lean] : g === 'head' ? [p.head.yaw, p.head.pitch, p.head.roll] : g === 'armL' || g === 'armR' ? flatArm(p[g]) : flatLeg(p[g])
const lerp = (a: number[], b: number[], u: number) => a.map((x, i) => x + (b[i] - x) * u)
const catmull = (p0: number[], p1: number[], p2: number[], p3: number[], u: number) => p1.map((_, i) => {
  const a = p0[i], b = p1[i], c = p2[i], d = p3[i], u2 = u * u, u3 = u2 * u
  return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3)
})

/** Une main qui se ferme : les doigts s'enroulent d'abord, le pouce se pose en dernier (et l'inverse à l'ouverture),
 * sinon le pouce traverse les doigts en chemin. */
function blendFingers(a: number[], b: number[], u: number) {
  if (Math.abs(b[1] - a[1]) < 8) return lerp(a, b, u)
  const closing = b[1] > a[1], c = (x: number) => Math.max(0, Math.min(1, x))
  // pouce : il se déplie et s'écarte avant de quitter les doigts ; à la fermeture il vient se poser puis se replie
  const flex = closing ? c((u - .55) / .45) : c(u / .45), opp = closing ? c((u - .35) / .5) : c((u - .3) / .7)
  return a.map((x, i) => x + (b[i] - x) * (i < 13 ? u : i === 13 ? opp : flex))
}
export const length = (m: Move) => m.keys[m.keys.length - 1].f

/** Pose d'une image : interpole chaque groupe avec sa courbe et son décalage. */
export function evaluate(m: Move, t: number): FramePose {
  const K = m.keys, n = K.length, total = length(m)
  const out: any = {}
  for (const g of GROUPS) {
    const times = K.map(k => Math.max(0, Math.min(total, k.f + (k.shift?.[g] ?? 0))))
    let i = 0
    while (i < n - 2 && t >= times[i + 1]) i++
    const span = times[i + 1] - times[i]
    let u = span > 1e-6 ? Math.max(0, Math.min(1, (t - times[i]) / span)) : 1
    const e = easeOf(K[i + 1], g)
    const a = K[i].pose, b = K[i + 1].pose
    const isArm = g === 'armL' || g === 'armR'
    let val: number[] | null = null
    if (e === 'flow') {
      const prev = i > 0 ? K[i - 1].pose : m.loop ? K[n - 2].pose : a, next = i < n - 2 ? K[i + 2].pose : m.loop ? K[1].pose : b
      if (!isArm || [prev, a, b, next].every(p => (p as any)[g].space === (a as any)[g].space)) val = catmull(flat(prev, g), flat(a, g), flat(b, g), flat(next, g), u)
      else u = EASES.inOut(u)
    } else u = typeof e === 'function' ? e(u) : EASES[e](u)
    if (isArm) {
      const A = a[g], B = b[g]
      const fg = blendFingers(A.fingers, B.fingers, u)
      if (val) out[g] = [{ w: 1, v: unflatArm(val, A) }]
      else if (A.space === B.space) out[g] = [{ w: 1, v: { ...unflatArm(lerp(flatArm(A), flatArm(B), u), A), fingers: fg } }]
      else out[g] = [{ w: 1 - u, v: { ...A, fingers: fg } }, { w: u, v: { ...B, fingers: fg } }] as Mix<Arm>
    } else {
      val ??= lerp(flat(a, g), flat(b, g), u)
      if (g === 'pelvis') out.pelvis = { pos: val.slice(0, 3), yaw: val[3], pitch: val[4], roll: val[5] }
      else if (g === 'chest') out.chest = { twist: val[0], bend: val[1], lean: val[2] }
      else if (g === 'head') out.head = { yaw: val[0], pitch: val[1], roll: val[2] }
      else out[g] = unflatLeg(val)
    }
  }
  if (K.some(k => k.pose.rel)) { if (!K.every(k => k.pose.rel)) throw new Error(`${m.name} : toutes les clés doivent être dans le même repère (rel)`); out.rel = true }
  return out as FramePose
}

export type Baked = { move: Move, frames: Solved[], poses: FramePose[], adapted: number }

/** Adapte une pose clé à la morphologie du squelette : une main ou un avant-bras qui entrerait
 * dans le buste, la tête ou une jambe est écarté juste assez. Renvoie la pose et l'écart appliqué. */
export function fit(rig: Rig, pose: Pose, balance = true): { pose: Pose, moved: number } {
  const base = restBase(rig), margin = .005 * rig.scale
  const armOf = (part: string) => /^(ForeArm|hand)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
  let p = pose, moved = 0, balanced = false
  for (let it = 0; it < 24; it++) {
    const sv = solve(rig, { ...p, armL: [{ w: 1, v: p.armL }], armR: [{ w: 1, v: p.armR }] })
    const push: Partial<Record<'L' | 'R', { d: number, v: T.Vector3 }>> = {}
    for (const h of collisions(rig, sv, base, margin)) {
      const sa = armOf(h.pa), sb = armOf(h.pb)
      for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) {
        if (!sd) continue
        const k = sa && sb ? .5 : 1
        if (!push[sd] || h.depth > push[sd]!.d) push[sd] = { d: h.depth, v: h.push.clone().multiplyScalar(sg * k * (h.depth + margin) * .8) }
      }
    }
    // Équilibre : sur deux appuis, le centre de masse doit garder une marge au-dessus des pieds.
    // Sur un seul pied (coup de pied), il doit rester au-dessus de ce pied.
    const sp = support(rig, sv), both = sp.L.down && sp.R.down, need = (both ? .045 : .02) * rig.scale
    let lean: T.Vector3 | null = null
    if (balance && (sp.L.down || sp.R.down) && sp.hull.length > 2) {
      const c = centerOfMass(rig, sv), mg = inside(sp.hull, c.x, c.z)
      if (mg < need) {
        const cx = sp.hull.reduce((a, h) => a + h[0], 0) / sp.hull.length, cz = sp.hull.reduce((a, h) => a + h[1], 0) / sp.hull.length
        const d = new T.Vector3(cx - c.x, 0, cz - c.z)
        if (d.length() > 1e-4) lean = d.normalize().multiplyScalar(Math.min(.02 * rig.scale, (need - mg) * .8 + .002 * rig.scale))
      }
    }
    // Jambe libre (pied en l'air) qui entre dans le bassin, le buste ou l'autre jambe : on écarte son pied.
    const legOf = (part: string) => /^(UpLeg|Leg|Foot|ToeBase)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
    const kick: Partial<Record<'L' | 'R', { d: number, v: T.Vector3 }>> = {}
    for (const h of collisions(rig, sv, base, margin)) {
      const sa = legOf(h.pa), sb = legOf(h.pb)
      if (armOf(h.pa) || armOf(h.pb)) continue
      for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) {
        if (!sd || p[sd === 'L' ? 'legL' : 'legR'].ball[1] < .02) continue
        if (!kick[sd] || h.depth > kick[sd]!.d) kick[sd] = { d: h.depth, v: h.push.clone().multiplyScalar(sg * (sa && sb ? .5 : 1) * (h.depth + margin) * .8) }
      }
    }
    for (const sd of ['L', 'R'] as const) {
      const u = kick[sd]; if (!u) continue
      const key = sd === 'L' ? 'legL' : 'legR', l = p[key], v = u.v.clone().multiplyScalar(1 / rig.scale)
      p = { ...p, [key]: { ...l, ball: [l.ball[0] + v.x, Math.max(.02, l.ball[1] + v.y), l.ball[2] + v.z] } }
      moved = Math.max(moved, u.d)
    }
    if (!push.L && !push.R && !lean && !kick.L && !kick.R) break
    if (lean) {
      // tout le haut du corps se déplace d'un bloc : une main visée dans l'espace suit le bassin
      const dx = lean.x / rig.scale, dz = lean.z / rig.scale
      const follow = (a: Arm): Arm => a.space === 'world' ? { ...a, hand: [a.hand[0] + dx, a.hand[1], a.hand[2] + dz] } : a
      // une jambe levée appartient au corps qui se déplace : elle suit, sinon le coup de pied se déforme
      const carry = (l: Leg): Leg => { const w = Math.min(1, Math.max(0, (l.ball[1] - .04) / .2)); return w ? { ...l, ball: [l.ball[0] + dx * w, l.ball[1], l.ball[2] + dz * w] } : l }
      p = { ...p, pelvis: { ...p.pelvis, pos: [p.pelvis.pos[0] + dx, p.pelvis.pos[1], p.pelvis.pos[2] + dz] }, armL: follow(p.armL), armR: follow(p.armR), legL: carry(p.legL), legR: carry(p.legR) }
      balanced = true
    }
    void balanced
    const next: Pose = { ...p }
    for (const sd of ['L', 'R'] as const) {
      const u = push[sd]; if (!u) continue
      const key = sd === 'L' ? 'armL' : 'armR', a = p[key]
      const q = a.space === 'world' ? new T.Quaternion() : sv.D[rig.idx.get(a.space === 'chest' ? 'Spine2' : a.space === 'pelvis' ? 'Hips' : 'Head')!]
      const v = u.v.clone().applyQuaternion(q.clone().invert()).multiplyScalar(1 / rig.scale)
      next[key] = { ...a, hand: [a.hand[0] + v.x, a.hand[1] + v.y, a.hand[2] + v.z] }
      moved = Math.max(moved, u.d)
    }
    p = next
  }
  return { pose: p, moved }
}

/** Accélération horizontale maximale du centre de masse (m/s² pour un corps de référence), mesurée sur ±2 images. */
function peakAccel(c: [number, number][], loop: boolean, scale: number) {
  const n = c.length, at = (t: number) => loop ? c[(t % n + n) % n] : c[Math.max(0, Math.min(n - 1, t))]
  let pk = 0
  for (let t = 0; t < n; t++) { const a = at(t - 2), b = at(t + 2); pk = Math.max(pk, Math.hypot(a[0] + b[0] - 2 * c[t][0], a[1] + b[1] - 2 * c[t][1]) * FPS * FPS / 4 / scale) }
  return pk
}
/** Trajectoire la plus proche de `c` dont l'accélération est adoucie (moindres carrés), extrémités conservées. */
function smoothPath(c: number[], lambda: number, loop: boolean) {
  const n = c.length, A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n)
  const idx = (t: number) => loop ? (t % n + n) % n : Math.max(0, Math.min(n - 1, t))
  for (let t = 0; t < n; t++) {
    const row: [number, number][] = [[idx(t - 1), 1], [t, -2], [idx(t + 1), 1]]
    for (const [i, wi] of row) for (const [j, wj] of row) A[i][j] += wi * wj
    A[t][t] += lambda; b[t] += lambda * c[t]
  }
  if (!loop) for (const t of [0, n - 1]) { A[t].fill(0); A[t][t] = 1; b[t] = c[t] }
  for (let i = 0; i < n; i++) {           // élimination de Gauss avec pivot
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (!f) continue; for (let k = i; k < n; k++) A[r][k] -= f * A[i][k]; b[r] -= f * b[i] }
  }
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) { let v = b[i]; for (let k = i + 1; k < n; k++) v -= A[i][k] * x[k]; x[i] = v / A[i][i] }
  return x
}
/** Physique : si le centre de masse accélère plus qu'un corps ne le peut sur ses appuis, le bassin
 * compense (il recule quand un bras part, il se laisse emporter ensuite). Pieds et poing d'impact inchangés. */
function steady(rig: Rig, m: Move, poses: FramePose[], frames: Solved[], limit = 24, xlimit = -.03) {
  const loop = !!m.loop, n = frames.length
  const inAir = (t: number) => m.air === true || (Array.isArray(m.air) && t >= m.air[0] && t <= m.air[1])
  const com = () => frames.map(f => centerOfMass(rig, f))
  for (let pass = 0; pass < 4; pass++) {
    const c3 = com(), c = c3.map(p => [p.x, p.z] as [number, number]), sup = supports(rig, m, frames)
    // Élan : le centre de masse extrapolé (où le corps s'arrêterait) doit rester sur les appuis.
    const xcom = (q: [number, number][]) => {
      let worst = Infinity
      const at = (t: number) => loop ? q[(t % n + n) % n] : q[Math.max(0, Math.min(n - 1, t))]
      for (let t = 0; t < n; t++) {
        if (inAir(t) || sup[t].hull.length < 3) continue
        const w = Math.sqrt(9.81 / Math.max(.3, c3[t].y - rig.floor)), a = at(t - 1), b = at(t + 1)
        worst = Math.min(worst, inside(sup[t].hull, q[t][0] + (b[0] - a[0]) * FPS / 2 / w, q[t][1] + (b[1] - a[1]) * FPS / 2 / w))
      }
      return worst / rig.scale
    }
    if (m.travel || m.react) xlimit = -Infinity      // foulée : l'équilibre se juge sur le cycle, pas image par image
    const ok = (q: [number, number][]) => peakAccel(q, loop, rig.scale) <= limit * .92 && xcom(q) >= xlimit
    if (peakAccel(c, loop, rig.scale) <= limit && xcom(c) >= xlimit - .01) break
    // Le lissage le plus léger qui suffit. Trop lisser fait traîner le corps derrière ses appuis : la réussite n'est pas
    // monotone, on essaie donc chaque force du plus léger au plus fort au lieu d'une dichotomie.
    let best: [number, number][] | null = null
    for (let k = 0; k <= 26 && !best; k++) {
      const lam = 50 * 10 ** (-k / 4.5)
      const xs = smoothPath(c.map(p => p[0]), lam, loop), zs = smoothPath(c.map(p => p[1]), lam, loop)
      const cand = xs.map((x, t) => [x, zs[t]] as [number, number])
      if (ok(cand)) best = cand
    }
    if (!best) break          // rien à faire par le seul bassin : le contrôle le signalera
    poses.forEach((p, t) => { p.pelvis = { ...p.pelvis, pos: [p.pelvis.pos[0] + (best![t][0] - c[t][0]) / rig.scale, p.pelvis.pos[1], p.pelvis.pos[2] + (best![t][1] - c[t][1]) / rig.scale] } })
    frames = poses.map(p => solve(rig, p))
  }
  return frames
}

/** Coup droit : un coup qui se retient se voit à son coude plié. Le membre qui frappe est donc amené à l'extension
 * visée à l'impact, et il y reste pendant que le corps traverse la cible : c'est le buste et l'épaule qui avancent,
 * le poing est poussé devant eux. Avant l'impact le membre arrive (3 images), après la traverse il se relâche (6 images). */
function tendre(rig: Rig, m: Move, poses: FramePose[], frames: Solved[], plant = false) {
  const d = m.data!, ext = straightOf(d), [a, tr] = straightSpan(m)
  const arm = d.limb.startsWith('arm'), S = d.limb.endsWith('L') ? 'Left' : 'Right'
  const I = (nm: string) => rig.idx.get(S + nm)!
  const [A, B, C] = arm ? [I('Arm'), I('ForeArm'), I('Hand')] : [I('UpLeg'), I('Leg'), I('Foot')]
  const len = rig.joints[B].p0.distanceTo(rig.joints[A].p0) + rig.joints[C].p0.distanceTo(rig.joints[B].p0)
  const sm = (u: number) => u * u * (3 - 2 * u), out = straightOut(d)
  const w = (t: number) => t <= a - 3 ? 0 : t < a ? sm((t - (a - 3)) / 3) : t <= tr ? 1 : t < tr + out ? sm(1 - (t - tr) / out) : 0
  if (arm && plant && d.straight === true) {   // un coup montant (extension chiffrée) ne se plante pas : il traverse vers le haut
    // À l'impact le poing rencontre la cible : c'est elle qui arrête le corps. Pendant les images actives le poing reste
    // donc près d'où il a touché (le bassin encaisse l'élan restant), puis le corps repart et traverse.
    const e = Math.min(frames.length - 1, a + d.active - 1), fade = Math.max(4, tr - e)
    const drift = (t: number) => frames[t].P[C].clone().sub(frames[a].P[C]).multiplyScalar(1 / rig.scale)
    // seul l'excès est repris : 2,5 cm de pénétration restent (2,5 % de la portée pour un coup court), un corps
    // lancé ne s'arrête pas net
    const reste = Math.min(.025, .025 * Math.abs(frames[a].P[C].z - frames[0].P[0].z) / rig.scale)
    const keep = (v: T.Vector3) => v.multiplyScalar(Math.max(0, 1 - reste / Math.max(1e-6, Math.hypot(end0.x, end0.z))))
    const end0 = drift(e), end = keep(end0.clone())
    for (let t = a + 1; t < Math.min(frames.length, e + fade); t++) {
      const o = t <= e ? keep(drift(t)) : end.clone().multiplyScalar(1 - sm((t - e) / fade)), p = poses[t].pelvis
      poses[t].pelvis = { ...p, pos: [p.pos[0] - o.x, p.pos[1], p.pos[2] - o.z] }
      frames[t] = solve(rig, poses[t])
    }
  }
  return frames.map((f, t) => {
    const wt = w(t)
    if (!wt) return f
    for (let it = 0; it < 4; it++) {
      // extension demandée (elle dépasse 1 quand la cible est hors de portée : le membre est alors ramené, jamais étiré)
      const cur = f.reach[d.limb], v = f.P[C].clone().sub(f.P[A]).normalize()
      const goal = cur + (ext - cur) * (cur > ext ? Math.max(wt, Math.min(1, (cur - ext) / .004)) : wt)
      if (Math.abs(goal - cur) < 2e-4) break
      const o = v.multiplyScalar((goal - cur) * len / rig.scale)
      if (arm) {
        const src = f.arms![S[0] as 'L' | 'R']
        ;(poses[t] as any)[d.limb] = [{ w: 1, v: { ...src, hand: [src.hand[0] + o.x, src.hand[1] + o.y, src.hand[2] + o.z] } }]
      } else {
        const leg = (poses[t] as any)[d.limb] as Leg
        ;(poses[t] as any)[d.limb] = { ...leg, ball: [leg.ball[0] + o.x, leg.ball[1] + o.y, leg.ball[2] + o.z] }
      }
      f = solve(rig, poses[t])
    }
    return f
  })
}

/** Calcule toutes les images (une par 1/60 s). Une boucle ne répète pas sa dernière image.
 * Chaque pose clé est d'abord adaptée à la morphologie du squelette (voir `fit`). */
export function bake(rig: Rig, m: Move, adapt = true): Baked {
  let adapted = 0
  if (adapt) {
    const seen = new Map<Pose, Pose>()
    m = { ...m, keys: m.keys.map(k => { if (!seen.has(k.pose)) { const r = fit(rig, k.pose, m.air !== true && !k.offBalance && !m.travel && !m.react); seen.set(k.pose, r.pose); adapted = Math.max(adapted, r.moved) } return { ...k, pose: seen.get(k.pose)! } }) }
  }
  {
    // Un genou dirigé sur une pose et laissé libre sur la voisine sauterait d'une direction à l'autre à la pose clé :
    // dès qu'une pose du mouvement dirige un genou, les autres reçoivent la direction par défaut (au-dessus des orteils).
    const done = new Map<Pose, Pose>()
    for (const side of ['legL', 'legR'] as const) if (m.keys.some(k => k.pose[side].knee) && m.keys.some(k => !k.pose[side].knee))
      m = { ...m, keys: m.keys.map(k => {
        if (k.pose[side].knee) return k
        const key = k.pose
        if (!done.has(key)) done.set(key, { ...key })
        const q = done.get(key)!, a = (key[side].yaw * .7 + key.pelvis.yaw * .3) * Math.PI / 180
        ;(q as any)[side] = { ...key[side], knee: [Math.sin(a), .15, Math.cos(a)] }
        return { ...k, pose: q }
      }) }
  }
  const n = length(m) + (m.loop ? 0 : 1)
  const poses = Array.from({ length: n }, (_, t) => evaluate(m, t))
  let frames = poses.map(p => solve(rig, p))
  // membre tendu d'abord (l'équilibre se règle sur les vraies masses), puis de nouveau après le déplacement du bassin
  if (adapt && m.data?.straight) frames = tendre(rig, m, poses, frames)
  if (adapt && !m.porte) frames = steady(rig, m, poses, frames)
  if (adapt && m.data?.straight) frames = tendre(rig, m, poses, frames, true)
  if (adapt) {
    // Entre deux poses clés, un bras peut encore frôler le corps (trajet en ligne droite).
    // On ajoute alors une déviation en cloche, nulle sur les poses clés : le rythme ne change pas.
    const base = restBase(rig), margin = .005 * rig.scale
    const armOf = (part: string) => /^(ForeArm|hand)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
    const src = frames.map(f => f.arms!)
    const humps: { sd: 'L' | 'R', a: number, b: number, c: number, v: T.Vector3 }[] = []
    const sm = (u: number) => u * u * (3 - 2 * u)
    const offset = (sd: 'L' | 'R', t: number) => humps.reduce((o, h) => h.sd !== sd || t <= h.a || t >= h.b ? o : o.addScaledVector(h.v, t <= h.c ? sm((t - h.a) / (h.c - h.a)) : sm((h.b - t) / (h.b - h.c))), new T.Vector3())
    const legOf = (part: string) => /^(UpLeg|Leg|Foot|ToeBase)[LR]$/.test(part) ? part.slice(-1) as 'L' | 'R' : null
    const legHumps: typeof humps = []
    const legOffset = (sd: 'L' | 'R', t: number) => legHumps.reduce((o, h) => h.sd !== sd || t <= h.a || t >= h.b ? o : o.addScaledVector(h.v, t <= h.c ? sm((t - h.a) / (h.c - h.a)) : sm((h.b - t) / (h.b - h.c))), new T.Vector3())
    for (let it = 0; it < 6; it++) {
      let any = false
      for (let k = 0; k < m.keys.length - 1; k++) {
        const a = m.keys[k].f, b = m.keys[k + 1].f
        const worst: Partial<Record<'L' | 'R', { d: number, t: number, v: T.Vector3 }>> = {}
        for (let t = a + 1; t < Math.min(b, n); t++) for (const h of collisions(rig, frames[t], base, margin)) {
          const sa = armOf(h.pa), sb = armOf(h.pb)
          for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) if (sd && (!worst[sd] || h.depth > worst[sd]!.d)) worst[sd] = { d: h.depth, t, v: h.push.clone().multiplyScalar(sg * (sa && sb ? .5 : 1) * (h.depth + margin)) }
        }
        for (const sd of ['L', 'R'] as const) if (worst[sd]) { humps.push({ sd, a, b, c: worst[sd]!.t, v: worst[sd]!.v }); adapted = Math.max(adapted, worst[sd]!.d); any = true }
        // même chose pour une jambe libre (pied en l'air) qui frôle le bassin ou l'autre jambe en chemin
        const worstLeg: Partial<Record<'L' | 'R', { d: number, t: number, v: T.Vector3 }>> = {}
        for (let t = a + 1; t < Math.min(b, n); t++) for (const h of collisions(rig, frames[t], base, margin)) {
          if (armOf(h.pa) || armOf(h.pb)) continue
          const sa = legOf(h.pa), sb = legOf(h.pb)
          for (const [sd, sg] of [[sa, 1], [sb, -1]] as const) if (sd && poses[t][sd === 'L' ? 'legL' : 'legR'].ball[1] >= .02 && (!worstLeg[sd] || h.depth > worstLeg[sd]!.d)) worstLeg[sd] = { d: h.depth, t, v: h.push.clone().multiplyScalar(sg * (sa && sb ? .5 : 1) * (h.depth + margin)) }
        }
        for (const sd of ['L', 'R'] as const) if (worstLeg[sd]) { legHumps.push({ sd, a, b, c: worstLeg[sd]!.t, v: worstLeg[sd]!.v }); adapted = Math.max(adapted, worstLeg[sd]!.d); any = true }
      }
      if (!any) break
      frames = poses.map((p, t) => {
        const oL = offset('L', t), oR = offset('R', t), lL = legOffset('L', t), lR = legOffset('R', t)
        if (!oL.lengthSq() && !oR.lengthSq() && !lL.lengthSq() && !lR.lengthSq()) return frames[t]
        const kickOut = (l: Leg, o: T.Vector3): Leg => o.lengthSq() ? { ...l, ball: [l.ball[0] + o.x / rig.scale, Math.max(l.ball[1], l.ball[1] + o.y / rig.scale), l.ball[2] + o.z / rig.scale] } : l
        p = { ...p, legL: kickOut(p.legL, lL), legR: kickOut(p.legR, lR) }
        const shift = (arm: Arm, o: T.Vector3): Arm => ({ ...arm, hand: [arm.hand[0] + o.x / rig.scale, arm.hand[1] + o.y / rig.scale, arm.hand[2] + o.z / rig.scale] })
        return solve(rig, { ...p, armL: oL.lengthSq() ? [{ w: 1, v: shift(src[t].L, oL) }] : p.armL, armR: oR.lengthSq() ? [{ w: 1, v: shift(src[t].R, oR) }] : p.armR })
      })
    }
  }
  return { move: m, poses, frames, adapted }
}
