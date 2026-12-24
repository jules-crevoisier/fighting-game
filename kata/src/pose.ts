// Kata : description d'une pose en termes de combat, puis résolution sur un squelette.
// Une pose se décrit par le bassin, le buste, la tête, la cible de chaque main
// (IK), l'appui de chaque pied (IK) et la forme des mains (doigts complets).
import * as T from 'three'
import type { Rig } from './rig.ts'
import { armAngles, legAngles, armRest, legRest, excess } from './anatomy.ts'

export type V3 = [number, number, number]
export type Space = 'world' | 'chest' | 'pelvis' | 'head'
/** Doigts : index, majeur, annulaire, auriculaire × (base, milieu, bout), écartement, puis pouce (opposition, écart, base, milieu, bout). Degrés. */
export type Fingers = number[]
export const HAND = {
  fist: [84, 102, 62, 86, 104, 62, 88, 104, 62, 90, 104, 62, 0, 58, -16, 24, 50, 58],
  open: [4, 6, 4, 2, 5, 4, 4, 6, 4, 8, 8, 6, 8, 0, 14, 0, 4, 4],
  relaxed: [22, 30, 18, 28, 36, 22, 34, 40, 24, 40, 44, 26, 3, 14, 6, 4, 14, 18],
  knife: [0, 2, 2, 0, 2, 2, 0, 2, 2, 2, 4, 2, -3, 30, -14, 6, 22, 26],
  claw: [28, 72, 50, 26, 74, 52, 28, 74, 52, 34, 72, 50, 12, 6, 22, 4, 30, 42],
} satisfies Record<string, Fingers>

export type Arm = {
  space: Space
  hand: V3            // position du poignet
  elbow: V3           // direction vers laquelle pointe le coude
  palm: V3            // direction de la paume
  fwd?: V3            // direction des phalanges (par défaut : l'avant-bras)
  clav?: [number, number]  // épaule : montée, avancée (degrés)
  fingers: Fingers
  raw?: boolean       // déjà en coordonnées monde du squelette cible (pas de reciblage)
}
export type Leg = {
  ball: V3            // plante du pied (articulation des orteils) ; y = hauteur au-dessus du sol
  yaw: number         // orientation du pied (0 = vers l'adversaire, + = vers la gauche du personnage)
  heel: number        // talon levé (degrés) ; pied pointé pour un coup de pied
  roll?: number
  toe?: number        // flexion des orteils ; par défaut ils restent à plat au sol
  knee?: V3           // direction du genou ; par défaut au-dessus des orteils
}
export type Pose = {
  rel?: boolean       // corps renversé (roulade) : la tête est donnée par rapport au buste, les pieds et les genoux par rapport au bassin
  pelvis: { pos: V3, yaw: number, pitch: number, roll: number }
  chest: { twist: number, bend: number, lean: number }   // par rapport au bassin
  head: { yaw: number, pitch: number, roll: number }      // absolu (repère du personnage)
  armL: Arm, armR: Arm
  legL: Leg, legR: Leg
}
export type Mix<A> = { w: number, v: A }[]
export type FramePose = Omit<Pose, 'armL' | 'armR'> & { armL: Mix<Arm>, armR: Mix<Arm> }

export type Solved = {
  D: T.Quaternion[]      // rotation monde de chaque os par rapport au repos
  P: T.Vector3[]         // position monde de chaque articulation
  issues: string[]
  reach: { armL: number, armR: number, legL: number, legR: number }   // extension (1 = tendu)
  arms?: { L: Arm, R: Arm }   // bras réellement résolus, en repère monde (pour les corrections automatiques)
}

const DEG = Math.PI / 180
const AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1)
const v3 = (a: V3 | T.Vector3) => Array.isArray(a) ? new T.Vector3(a[0], a[1], a[2]) : a.clone()
const rot = (axis: T.Vector3, deg: number) => new T.Quaternion().setFromAxisAngle(axis, deg * DEG)
export const ypr = (yaw: number, pitch: number, roll: number) => rot(AY, yaw).multiply(rot(AX, pitch)).multiply(rot(AZ, roll))
/** Repère orthonormé : x = visée, y = seconde direction rendue perpendiculaire. */
function frame(aim: T.Vector3, up: T.Vector3) {
  const x = aim.clone().normalize()
  let y = up.clone().addScaledVector(x, -up.dot(x))
  if (y.lengthSq() < 1e-10) { y = Math.abs(x.y) < .9 ? AY.clone() : AX.clone(); y.addScaledVector(x, -y.dot(x)) }
  y.normalize()
  const z = x.clone().cross(y)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
}
const delta = (aim: T.Vector3, up: T.Vector3, aim0: T.Vector3, up0: T.Vector3) => frame(aim, up).multiply(frame(aim0, up0).invert())

/** IK à deux os : renvoie l'articulation médiane. `pole` = direction vers laquelle elle pointe. */
function ik2(a: T.Vector3, c: T.Vector3, l1: number, l2: number, pole: T.Vector3) {
  const ac = c.clone().sub(a)
  const raw = ac.length(), max = (l1 + l2) * .9985, min = Math.abs(l1 - l2) * 1.02 + 1e-4
  const d = Math.min(max, Math.max(min, raw))
  const axis = raw > 1e-6 ? ac.multiplyScalar(1 / raw) : AZ.clone()
  const end = a.clone().addScaledVector(axis, d)
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x))
  let pp = pole.clone().addScaledVector(axis, -pole.dot(axis))
  if (pp.lengthSq() < 1e-8) pp = (Math.abs(axis.y) < .9 ? AY : AZ).clone().addScaledVector(axis, -(Math.abs(axis.y) < .9 ? axis.y : axis.z))
  pp.normalize()
  const mid = a.clone().addScaledVector(axis, x).addScaledVector(pp, h)
  return { mid, end, n: pp.clone().cross(axis).normalize(), ext: raw / (l1 + l2), miss: Math.abs(raw - d) }
}
function twistAbout(q: T.Quaternion, axis: T.Vector3) {
  const d = axis.x * q.x + axis.y * q.y + axis.z * q.z
  const t = new T.Quaternion(axis.x * d, axis.y * d, axis.z * d, q.w)
  if (t.lengthSq() < 1e-12) return new T.Quaternion()
  t.normalize()
  if (t.w < 0) t.set(-t.x, -t.y, -t.z, -t.w)
  return t
}

/** Cherche, autour de la direction demandée pour le coude ou le genou, l'orientation la plus proche qui respecte
 * les amplitudes de l'articulation (rotation de l'épaule ou de la hanche, torsion de l'avant-bras ou du tibia).
 * `cost(pôle)` = dépassement total en degrés. Renvoie le pôle retenu. */
function anatomicPole(axis: T.Vector3, pole: T.Vector3, cost: (p: T.Vector3) => number) {
  const c0 = cost(pole)
  if (c0 < .01) return pole
  const at = (deg: number) => pole.clone().applyAxisAngle(axis, deg * DEG)
  let best = 0, bc = c0, found: number | null = null
  for (let a = 4; a <= 120 && found == null; a += 4) for (const sgn of [1, -1]) {
    const c = cost(at(sgn * a))
    if (c < .01) { found = sgn * a; break }
    if (c < bc - 1e-6) { bc = c; best = sgn * a }
  }
  if (found == null) return at(best)          // aucune orientation ne convient : la pose elle-même est à revoir, le contrôle le dira
  let lo = found - Math.sign(found) * 4, hi = found      // frontière exacte, pour que le résultat varie sans saut
  for (let k = 0; k < 8; k++) { const mid = (lo + hi) / 2; if (cost(at(mid)) < .01) hi = mid; else lo = mid }
  return at(hi)
}

export function solve(rig: Rig, f: FramePose): Solved {
  const { joints, idx } = rig, s = rig.scale
  const D = joints.map(() => new T.Quaternion()), P = joints.map(() => new T.Vector3())
  const done = joints.map(() => false)
  const issues: string[] = []
  const I = (n: string) => { const i = idx.get(n); if (i == null) throw new Error('os manquant : ' + n); return i }
  const p0 = (n: string) => joints[I(n)].p0
  const set = (n: string, q: T.Quaternion) => { const i = I(n); D[i].copy(q); done[i] = true; place(i) }
  const place = (i: number) => { const j = joints[i]; if (j.parent >= 0) P[i].copy(P[j.parent]).add(j.p0.clone().sub(joints[j.parent].p0).applyQuaternion(D[j.parent])) }
  const pos = (n: string) => { const i = I(n); place(i); return P[i] }

  // Bassin, colonne, tête
  const hips = I('Hips')
  P[hips].set(f.pelvis.pos[0] * s, rig.floor + f.pelvis.pos[1] * s, f.pelvis.pos[2] * s)
  D[hips].copy(ypr(f.pelvis.yaw, f.pelvis.pitch, f.pelvis.roll)); done[hips] = true
  const share = [.22, .33, .45]
  let q = D[hips].clone()
  ;['Spine', 'Spine1', 'Spine2'].forEach((n, k) => { q = q.clone().multiply(ypr(f.chest.twist * share[k], f.chest.bend * share[k], f.chest.lean * share[k])); set(n, q) })
  const chestQ = D[I('Spine2')].clone()
  const headQ = f.rel ? chestQ.clone().multiply(ypr(f.head.yaw, f.head.pitch, f.head.roll)) : ypr(f.head.yaw, f.head.pitch, f.head.roll)
  set('Neck', chestQ.clone().slerp(headQ, .45))
  set('Head', headQ)

  const spaceOf = (sp: Space): [T.Vector3, T.Quaternion] => sp === 'world' ? [new T.Vector3(0, rig.floor, 0), new T.Quaternion()] : sp === 'chest' ? [pos('Spine2'), chestQ] : sp === 'pelvis' ? [P[hips], D[hips]] : [pos('Head'), headQ]
  const reach = { armL: 0, armR: 0, legL: 0, legR: 0 }
  const arms: any = {}
  const R = rig.ref ? solve(rig.ref, f) : null

  for (const [side, sg] of [['Left', 1], ['Right', -1]] as const) {
    // ---- Bras
    const mix = side === 'Left' ? f.armL : f.armR
    const A = side + 'Arm', F = side + 'ForeArm', H = side + 'Hand'
    const l1 = p0(F).distanceTo(p0(A)), l2 = p0(H).distanceTo(p0(F))
    const hand = new T.Vector3(), elbow = new T.Vector3(), palm = new T.Vector3(), fwd = new T.Vector3()
    let fwdW = 0, cu = 0, cf = 0
    let fingers = new Array(18).fill(0)
    const viaRef = R && !mix.every(m => m.v.raw)
    if (viaRef) {
      // Reciblage : la pose est écrite pour le corps de référence. On reprend la position de la main
      // par rapport à l'épaule, à l'échelle de la longueur du bras ; coude, paume et doigts sont repris tels quels.
      const ref = rig.ref!, ra = R!.arms![side[0] as 'L' | 'R'], ri = (n: string) => ref.idx.get(n)!
      const rl = ref.joints[ri(F)].p0.distanceTo(ref.joints[ri(A)].p0) + ref.joints[ri(H)].p0.distanceTo(ref.joints[ri(F)].p0)
      hand.set(ra.hand[0] * ref.scale, ra.hand[1] * ref.scale + ref.floor, ra.hand[2] * ref.scale).sub(R!.P[ri(A)]).multiplyScalar((l1 + l2) / rl)
      cu = ra.clav?.[0] ?? 0; cf = ra.clav?.[1] ?? 0
      elbow.copy(v3(ra.elbow)); palm.copy(v3(ra.palm)); if (ra.fwd) { fwd.copy(v3(ra.fwd)); fwdW = 1 }
      fingers = [...ra.fingers]
    } else for (const { w, v } of mix) {
      if (w <= 0) continue
      const [o, r] = v.raw ? [new T.Vector3(0, rig.floor, 0), new T.Quaternion()] as [T.Vector3, T.Quaternion] : spaceOf(v.space)
      hand.addScaledVector(v3(v.hand).multiplyScalar(s).applyQuaternion(r).add(o), w)
      elbow.addScaledVector(v3(v.elbow).applyQuaternion(r), w)
      palm.addScaledVector(v3(v.palm).normalize().applyQuaternion(r), w)
      if (v.fwd) { fwd.addScaledVector(v3(v.fwd).normalize().applyQuaternion(r), w); fwdW += w }
      cu += w * (v.clav?.[0] ?? 0); cf += w * (v.clav?.[1] ?? 0)
      v.fingers.forEach((x, k) => fingers[k] += w * x)
    }
    const girdle = (up: number, fw: number) => set(side + 'Shoulder', chestQ.clone().multiply(rot(AZ, sg * up)).multiply(rot(AY, -sg * fw)))
    girdle(cu, cf)
    {
      // Ceinture scapulaire : l'omoplate et la clavicule accompagnent le bras (rythme scapulo-huméral, environ
      // un tiers de l'élévation). L'épaule monte quand le bras se lève, avance quand il part devant ou croise
      // le buste, recule quand le coude est tiré en arrière. La valeur écrite dans la pose s'y ajoute.
      const s0 = pos(A).clone(), tgt = viaRef ? hand.clone().add(s0) : hand
      const uc = ik2(s0, tgt, l1, l2, elbow).mid.sub(s0).normalize().applyQuaternion(chestQ.clone().invert())
      const c = (x: number) => Math.max(0, Math.min(1, x))
      const elev = Math.acos(Math.max(-1, Math.min(1, -uc.y))) / DEG
      const up = 30 * c((elev - 30) / 130), fw = 24 * c(uc.z) - 16 * c(-uc.z) + 8 * c(-uc.x * sg)
      girdle(Math.max(-9, Math.min(36, cu + up)), Math.max(-22, Math.min(26, cf + fw)))
    }
    const sh = pos(A)
    if (viaRef) hand.add(sh)     // la main reciblée se place par rapport à l'épaule du personnage
    arms[side[0]] = { space: 'world', raw: true, hand: [hand.x / s, (hand.y - rig.floor) / s, hand.z / s], elbow: elbow.toArray(), palm: palm.toArray(), fwd: fwdW > .5 ? fwd.toArray() : undefined, clav: [cu, cf], fingers: [...fingers] }
    const aim0 = p0(F).clone().sub(p0(A)).normalize(), n0 = new T.Vector3(0, 0, -1).cross(aim0).normalize()
    const hf0 = p0(side + 'HandMiddle1').clone().sub(p0(H)).normalize()
    // paume au repos : perpendiculaire au plan index–auriculaire (vaut pour une pose en T comme en A)
    const palm0 = p0(side + 'HandIndex1').clone().sub(p0(H)).cross(p0(side + 'HandPinky1').clone().sub(p0(H))).normalize().multiplyScalar(-sg)
    palm0.addScaledVector(hf0, -palm0.dot(hf0)).normalize()
    {
      // Le coude ne se plie pas au-delà de 145° : une main demandée trop près de l'épaule est repoussée d'autant.
      const dmin = Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(36.5 * DEG)), d = hand.distanceTo(sh)
      if (d < dmin && d > 1e-5) hand.sub(sh).multiplyScalar(dmin / d).add(sh)
    }
    const aRest = armRest(rig, side, sg), chestI = chestQ.clone().invert()
    const handQ = (fore: T.Vector3) => delta(fore.clone().multiplyScalar(1 - fwdW).add(fwd).normalize(), palm, hf0, palm0)
    if (sh.distanceTo(hand) > 1e-4) elbow.copy(anatomicPole(hand.clone().sub(sh).normalize(), elbow, pole => {
      const q = ik2(sh, hand, l1, l2, pole), u = q.mid.clone().sub(sh).normalize(), fo = q.end.clone().sub(q.mid).normalize()
      const m = armAngles(chestI, delta(u, q.n, aim0, n0), handQ(fo), u, fo, aRest, sg)
      return excess({ e: m['épaule'].slice(3), a: m['avant-bras'] })
    }))
    const k = ik2(sh, hand, l1, l2, elbow)
    reach[side === 'Left' ? 'armL' : 'armR'] = k.ext
    if (k.miss > .01 * s) issues.push(`main ${side === 'Left' ? 'gauche' : 'droite'} hors de portée de ${(k.miss * 100).toFixed(1)} cm`)
    set(A, delta(k.mid.clone().sub(sh), k.n, aim0, n0))
    // Os de torsion (s'ils existent) : la rotation du membre autour de son axe se répartit sur sa longueur.
    // Près de l'articulation d'origine la peau ne tourne pas, près de l'articulation suivante elle tourne entièrement.
    const spreadTwist = (bone: string, base: T.Quaternion, axis0: T.Vector3) => {
      if (!idx.has(bone + 'Twist1')) return
      const L = base.clone().invert().multiply(D[I(bone)]), tw = twistAbout(L, axis0), swing = L.clone().multiply(tw.clone().invert())
      ;[0, 1 / 3, 2 / 3].forEach((fr, q) => set(`${bone}Twist${q + 1}`, base.clone().multiply(swing).multiply(new T.Quaternion().slerp(tw, fr))))
    }
    spreadTwist(A, D[I(side + 'Shoulder')], aim0)
    const fore = k.end.clone().sub(k.mid).normalize()
    // l'avant-bras a son propre axe de repos : sur un squelette dont le coude est un peu plié au repos, ce n'est pas celui du bras
    const fa0 = p0(H).clone().sub(p0(F)).normalize(), nf0 = n0.clone().addScaledVector(fa0, -n0.dot(fa0)).normalize()
    const f0 = delta(fore, k.n, fa0, nf0)
    // Main : phalanges dans l'axe de l'avant-bras sauf indication contraire
    const hq = handQ(fore)
    const tw = twistAbout(f0.clone().invert().multiply(hq), fa0)
    if (idx.has(F + 'Twist1')) { set(F, f0); [1 / 3, 2 / 3, 1].forEach((fr, q) => set(`${F}Twist${q + 1}`, f0.clone().multiply(new T.Quaternion().slerp(tw, fr)))) }
    else set(F, f0.clone().multiply(new T.Quaternion().slerp(tw, .7)))
    set(H, hq)
    // Doigts
    const names = ['Index', 'Middle', 'Ring', 'Pinky']
    names.forEach((nm, fi) => {
      const fd = p0(`${side}Hand${nm}2`).clone().sub(p0(`${side}Hand${nm}1`)).normalize()
      const curlAxis = fd.cross(palm0).normalize()
      const spread = fingers[12] * (fi - 1.2) * -1
      let fq = hq.clone().multiply(rot(palm0, sg * spread))
      for (let seg = 0; seg < 3; seg++) { fq = fq.clone().multiply(rot(curlAxis, fingers[fi * 3 + seg])); set(`${side}Hand${nm}${seg + 1}`, fq) }
    })
    let t0 = p0(side + 'HandThumb2').clone().sub(p0(side + 'HandThumb1')).normalize()
    // Les réglages du pouce supposent un pouce au repos écarté de la paume, comme sur le corps de référence.
    // Sur une main livrée pouce collé le long de l'index, on le ramène d'abord à cette position de référence.
    let thumbRest = new T.Quaternion()
    {
      const cote = p0(side + 'HandIndex1').clone().sub(p0(side + 'HandPinky1'))
      cote.addScaledVector(hf0, -cote.dot(hf0)).addScaledVector(palm0, -cote.dot(palm0)).normalize()
      const ref = hf0.clone().multiplyScalar(.77).addScaledVector(cote, .44).addScaledVector(palm0, .45).normalize()
      if (t0.angleTo(ref) > 18 * DEG) { thumbRest = new T.Quaternion().setFromUnitVectors(t0, ref); t0 = ref }
    }
    const sideDir = t0.clone().addScaledVector(hf0, -t0.dot(hf0)).addScaledVector(palm0, -t0.dot(palm0)).normalize()
    const oppAxis = sideDir.clone().cross(palm0).normalize()
    const pad0 = palm0.clone().multiplyScalar(.55).addScaledVector(sideDir, -.83)
    pad0.addScaledVector(t0, -pad0.dot(t0)).normalize()
    const flexAxis = t0.clone().cross(pad0).normalize()
    let tq = hq.clone().multiply(rot(oppAxis, fingers[13])).multiply(rot(palm0, sg * fingers[14]))
    const tqs: T.Quaternion[] = []
    for (let seg = 0; seg < 3; seg++) { tq = tq.clone().multiply(rot(flexAxis, fingers[15 + seg])); tqs.push(tq.clone().multiply(thumbRest)) }
    // Poing fermé : les angles ci-dessus supposent une main faite comme celle du corps de référence. Sur une autre main
    // le pouce part à côté. On le pose donc par sa cible : le bout du pouce vient en travers de la deuxième phalange de
    // l'index et du majeur repliés, chaque articulation tournant vers cette cible dans ses limites.
    const poing = Math.max(0, Math.min(1, (fingers[0] - 45) / 30))
    if (poing > 0) {
      const has = (n: string) => idx.has(n)
      const replie = (nm: string, fi: number) => {
        const j = [1, 2, 3].map(q => p0(`${side}Hand${nm}${q}`).clone())
        j.push(has(`${side}Hand${nm}4`) ? p0(`${side}Hand${nm}4`).clone() : j[2].clone().add(j[2].clone().sub(j[1]).multiplyScalar(.8)))
        const axis = j[1].clone().sub(j[0]).normalize().cross(palm0).normalize()
        const out = [j[0].clone()]; let q = new T.Quaternion()
        for (let seg = 0; seg < 3; seg++) { q = q.clone().multiply(rot(axis, fingers[fi * 3 + seg])); out.push(out[seg].clone().add(j[seg + 1].clone().sub(j[seg]).applyQuaternion(q))) }
        return out
      }
      const Ix = replie('Index', 0), Md = replie('Middle', 1)
      const mid = Ix[1].clone().add(Ix[2]).multiplyScalar(.15).add(Md[1].clone().add(Md[2]).multiplyScalar(.35))      // le pouce barre l'index et vient reposer sur le majeur
      const centre = p0(side + 'Hand').clone().lerp(p0(side + 'HandMiddle1'), .6).addScaledVector(palm0, .01)
      const ph = Ix[2].clone().sub(Ix[1]).normalize()
      const dehors = mid.clone().sub(centre); dehors.addScaledVector(ph, -dehors.dot(ph)).normalize()
      const ep = p0(side + 'HandIndex2').distanceTo(p0(side + 'HandIndex3'))
      // Écart au dos des doigts : au moins la vraie épaisseur du doigt et du pouce de ce corps (gros gants, gantelet).
      const rayon = (n: string) => Math.max(0, ...rig.capsules.filter(c => rig.joints[c.joint].name.endsWith(n)).map(c => c.r))
      const epais = Math.max(rayon(side + 'HandIndex2'), rayon(side + 'HandMiddle2')) + Math.max(rayon(side + 'HandThumb3'), rayon(side + 'HandThumb2')) - .004 * rig.scale
      const cible = mid.clone().addScaledVector(dehors, Math.max(ep * .62, epais))
      const J3 = [1, 2, 3].map(q => p0(`${side}HandThumb${q}`).clone())
      let bout = has(`${side}HandThumb4`) ? p0(`${side}HandThumb4`).clone() : J3[2].clone().add(J3[2].clone().sub(J3[1]).multiplyScalar(.9))
      const R = [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], max = [55, 70, 80]
      for (let it = 0; it < 6; it++) for (let k = 2; k >= 0; k--) {
        const v1 = bout.clone().sub(J3[k]).normalize(), v2 = cible.clone().sub(J3[k]).normalize()
        let dq = new T.Quaternion().setFromUnitVectors(v1, v2)
        // limite : la rotation propre de cette articulation (par rapport à son parent) reste dans son amplitude
        const parent = k > 0 ? R[k - 1] : new T.Quaternion()
        let own = parent.clone().invert().multiply(dq.clone().multiply(R[k]))
        const ang = 2 * Math.acos(Math.min(1, Math.abs(own.w))) / DEG
        if (ang > max[k]) { own = new T.Quaternion().slerp(own, max[k] / ang); dq = parent.clone().multiply(own).multiply(R[k].clone().invert()) }
        for (let m = k; m < 3; m++) { R[m] = dq.clone().multiply(R[m]); if (m > k) J3[m].sub(J3[k]).applyQuaternion(dq).add(J3[k]) }
        bout.sub(J3[k]).applyQuaternion(dq).add(J3[k])
      }
      for (let seg = 0; seg < 3; seg++) tqs[seg] = tqs[seg].clone().slerp(hq.clone().multiply(R[seg]), poing)
    }
    tqs.forEach((q, seg) => set(`${side}HandThumb${seg + 1}`, q))

    // ---- Jambe
    const leg = side === 'Left' ? f.legL : f.legR
    const U = side + 'UpLeg', Lg = side + 'Leg', Ft = side + 'Foot', Tb = side + 'ToeBase'
    const ball = new T.Vector3(leg.ball[0] * s, p0(Tb).y + leg.ball[1] * s, leg.ball[2] * s)
    const hip = pos(U)
    const t1 = p0(Lg).distanceTo(p0(U)), t2 = p0(Ft).distanceTo(p0(Lg))
    // Cheville : elle ne se plie vers l'avant que d'une trentaine de degrés. Quand le tibia se couche davantage sur le
    // pied (appui très fléchi, corps loin devant le pied), le talon décolle, comme sur un vrai corps.
    const foot0 = p0(Tb).clone().sub(p0(Ft)), shin0 = p0(Ft).clone().sub(p0(Lg))
    const rest = foot0.angleTo(shin0) / DEG
    const piedQ = (h: number) => f.rel ? D[hips].clone().multiply(ypr(leg.yaw, h, leg.roll ?? 0)) : ypr(leg.yaw, h, leg.roll ?? 0)
    const duBassin = (v: T.Vector3) => f.rel ? v.applyQuaternion(D[hips]) : v
    let heel = leg.heel, footQ = piedQ(heel)
    for (let it = 0; it < 6; it++) {
      const fv = foot0.clone().applyQuaternion(footQ), a = ball.clone().sub(fv)
      if (hip.distanceTo(a) < 1e-4) break
      const q = ik2(hip, a, t1, t2, f.rel ? duBassin(new T.Vector3(0, .15, 1).applyQuaternion(rot(AY, leg.yaw))) : new T.Vector3(0, .15, 1).applyQuaternion(rot(AY, leg.yaw * .7 + f.pelvis.yaw * .3)))
      const over = fv.angleTo(q.end.clone().sub(q.mid)) / DEG - rest - 32
      if (over <= .2) break
      heel += over * .85; footQ = piedQ(heel)
    }
    const ankle = ball.clone().sub(foot0.clone().applyQuaternion(footQ))
    if (R && leg.ball[1] > .04) {
      // Reciblage d'une jambe levée : la cheville reprend sa place par rapport à la hanche, à l'échelle de la longueur
      // de la jambe, pour qu'un coup de pied tendu sur le corps de référence le soit aussi sur ce corps.
      const ref = rig.ref!, ri = (n: string) => ref.idx.get(n)!
      const rl = ref.joints[ri(Lg)].p0.distanceTo(ref.joints[ri(U)].p0) + ref.joints[ri(Ft)].p0.distanceTo(ref.joints[ri(Lg)].p0)
      const w = Math.min(1, (leg.ball[1] - .04) / .2), sm = w * w * (3 - 2 * w)
      ankle.lerp(R.P[ri(Ft)].clone().sub(R.P[ri(U)]).multiplyScalar((t1 + t2) / rl).add(hip), sm)
    }
    const kneeDir = leg.knee ? duBassin(v3(leg.knee)) : f.rel ? duBassin(new T.Vector3(0, .15, 1).applyQuaternion(rot(AY, leg.yaw))) : new T.Vector3(0, 0, 1).applyQuaternion(rot(AY, leg.yaw * .7 + f.pelvis.yaw * .3)).add(new T.Vector3(0, .15, 0))
    const la0 = p0(Lg).clone().sub(p0(U)).normalize(), ln0 = new T.Vector3(0, 0, 1).cross(la0).normalize()
    const lRest = legRest(rig, side), pelvisI = D[hips].clone().invert()
    if (hip.distanceTo(ankle) > 1e-4) kneeDir.copy(anatomicPole(ankle.clone().sub(hip).normalize(), kneeDir, pole => {
      const q = ik2(hip, ankle, t1, t2, pole), th = q.mid.clone().sub(hip).normalize(), shn = q.end.clone().sub(q.mid).normalize()
      const m = legAngles(pelvisI, delta(th, q.n, la0, ln0), footQ, th, shn, lRest, sg)
      return excess({ h: m['hanche'].slice(1), g: m['genou'].slice(1) })
    }))
    const kk = ik2(hip, ankle, t1, t2, kneeDir)
    reach[side === 'Left' ? 'legL' : 'legR'] = kk.ext
    if (kk.miss > .008 * s) issues.push(`pied ${side === 'Left' ? 'gauche' : 'droit'} hors de portée de ${(kk.miss * 100).toFixed(1)} cm`)
    const sa0 = p0(Ft).clone().sub(p0(Lg)).normalize()
    set(U, delta(kk.mid.clone().sub(hip), kk.n, la0, ln0))
    spreadTwist(U, D[hips], la0)
    set(Lg, delta(kk.end.clone().sub(kk.mid), kk.n, sa0, new T.Vector3(0, 0, 1).cross(sa0).normalize()))
    set(Ft, footQ)
    const te = rig.idx.get(side + 'Toe_End'), toeLen = te != null ? rig.joints[te].p0.distanceTo(p0(Tb)) / s * 1.25 : .1
    // orteils : à plat tant que le pied est au sol ; quand il se lève, ils se détendent sans jamais passer sous le sol
    // corps renversé : le talon est donné par rapport au bassin, on reprend ici l'inclinaison réelle du pied
    const talon = f.rel ? Math.asin(Math.max(-1, Math.min(1, -new T.Vector3(0, 0, 1).applyQuaternion(footQ).y))) / DEG : heel
    const flat = -Math.max(0, talon - Math.asin(Math.min(1, Math.max(0, leg.ball[1]) / toeLen)) / DEG)
    set(Tb, footQ.clone().multiply(rot(AX, leg.toe ?? flat)))
  }
  // Os restants : suivent leur parent
  joints.forEach((j, i) => { if (!done[i] && j.parent >= 0) { D[i].copy(D[j.parent]); place(i) } })
  return { D, P, issues, reach, arms }
}

/** Rotations locales et translation du bassin, dans les unités du fichier d'origine. */
export function locals(rig: Rig, sv: Solved) {
  const { joints } = rig
  const W = joints.map((j, i) => sv.D[i].clone().multiply(j.r0))
  const q = joints.map((j, i) => (j.parent >= 0 ? W[j.parent].clone().invert() : rig.rootQ.clone().invert()).multiply(W[i]).normalize())
  const hips = sv.P[0].clone().applyMatrix4(rig.rootM.clone().invert())
  return { q, hips }
}

export const poseToFrame = (p: Pose): FramePose => ({ ...p, armL: [{ w: 1, v: p.armL }], armR: [{ w: 1, v: p.armR }] })

/** Réexprime les bras d'une pose dans un autre repère (buste, tête…) sans changer la pose. */
export function rebase(rig: Rig, p: Pose, space: Space, which: 'L' | 'R' | 'LR' = 'LR'): Pose {
  const sv = solve(rig, poseToFrame(p)), s = rig.scale
  const I = (n: string) => rig.idx.get(n)!
  const frameOf = (sp: Space): [T.Vector3, T.Quaternion] => sp === 'world' ? [new T.Vector3(0, rig.floor, 0), new T.Quaternion()] : sp === 'chest' ? [sv.P[I('Spine2')], sv.D[I('Spine2')]] : sp === 'pelvis' ? [sv.P[0], sv.D[0]] : [sv.P[I('Head')], sv.D[I('Head')]]
  const conv = (a: Arm): Arm => {
    const [o1, r1] = frameOf(a.space), [o2, r2] = frameOf(space), inv = r2.clone().invert()
    const pt = (v: V3) => v3(v).multiplyScalar(s).applyQuaternion(r1).add(o1).sub(o2).applyQuaternion(inv).multiplyScalar(1 / s).toArray() as V3
    const dir = (v: V3) => v3(v).applyQuaternion(r1).applyQuaternion(inv).toArray() as V3
    return { ...a, space, hand: pt(a.hand), elbow: dir(a.elbow), palm: dir(a.palm), fwd: a.fwd && dir(a.fwd) }
  }
  return { ...p, armL: which.includes('L') ? conv(p.armL) : p.armL, armR: which.includes('R') ? conv(p.armR) : p.armR }
}

/** Réécrit une pose debout ou couchée dans le repère du corps (`rel`) : même posture, mais la tête suit le buste et
 * les pieds le bassin. Sert aux clés de départ et d'arrivée d'un geste où le corps se renverse. */
export function enCorps(p: Pose): Pose {
  if (p.rel) return p
  const hq = ypr(p.pelvis.yaw, p.pelvis.pitch, p.pelvis.roll)
  let cq = hq.clone()
  for (const k of [.22, .33, .45]) cq = cq.multiply(ypr(p.chest.twist * k, p.chest.bend * k, p.chest.lean * k))
  const angles = (q: T.Quaternion) => { const e = new T.Euler().setFromQuaternion(q, 'YXZ'); return [e.y / DEG, e.x / DEG, e.z / DEG] }
  const hi = hq.clone().invert()
  const [hy, hp, hr] = angles(cq.clone().invert().multiply(ypr(p.head.yaw, p.head.pitch, p.head.roll)))
  const jambe = (l: Leg): Leg => {
    const [yaw, heel, roll] = angles(hi.clone().multiply(ypr(l.yaw, l.heel, l.roll ?? 0)))
    return { ...l, yaw, heel, roll, ...(l.knee ? { knee: v3(l.knee).applyQuaternion(hi).toArray() as V3 } : {}) }
  }
  return { ...p, rel: true, head: { yaw: hy, pitch: hp, roll: hr }, legL: jambe(p.legL), legR: jambe(p.legR) }
}
