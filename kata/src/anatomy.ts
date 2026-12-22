// Kata : anatomie. Mesure les angles cliniques de chaque articulation d'une pose résolue
// et les compare aux amplitudes d'un corps humain.
// Amplitudes de référence : Luttgens & Hamilton, « Kinesiology » (table reprise par wikem.org, Joint ROM),
// proches des valeurs AAOS. Là où un combattant entraîné dépasse nettement la moyenne (flexion de hanche
// jambe tendue, abduction de hanche), la limite est majorée et c'est indiqué.
// Le squelette au repos est en T, paumes vers le bas, coudes pliant vers l'avant.
import * as T from 'three'
import type { Rig } from './rig.ts'
import type { Solved } from './pose.ts'

export type Angle = { region: string, motion: string, side: '' | 'G' | 'D', value: number, min: number, max: number }
const DEG = 180 / Math.PI
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const ang = (a: T.Vector3, b: T.Vector3) => Math.acos(clamp(a.clone().normalize().dot(b.clone().normalize()), -1, 1)) * DEG
/** Angle signé de la torsion de q autour de l'axe (décomposition balancement puis torsion). */
function twist(q: T.Quaternion, axis: T.Vector3) {
  const d = axis.x * q.x + axis.y * q.y + axis.z * q.z
  let a = 2 * Math.atan2(d, q.w) * DEG
  if (a > 180) a -= 360; if (a < -180) a += 360
  return a
}
/** Angle signé de a vers b autour de l'axe. */
function signed(a: T.Vector3, b: T.Vector3, axis: T.Vector3) {
  const n = axis.clone().normalize()
  const pa = a.clone().addScaledVector(n, -a.dot(n)), pb = b.clone().addScaledVector(n, -b.dot(n))
  if (pa.lengthSq() < 1e-10 || pb.lengthSq() < 1e-10) return 0
  return Math.atan2(pa.clone().cross(pb).dot(n), pa.dot(pb)) * DEG
}
const arc = (a: T.Vector3, b: T.Vector3) => new T.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())

/** Limites de rotation de l'épaule selon la position du bras (le bras devant soi tourne moins vers l'intérieur). */
export function shoulderRotLimits(up: number, fwd: number): [number, number] {
  const f = clamp(fwd, 0, 1), down = clamp(-up, 0, 1)
  return [-(75 - 35 * f), 95 + 15 * f - 30 * down]      // [rotation interne max (négatif), rotation externe max]
}

export type Lim = [motion: string, value: number, min: number, max: number]
export type ArmRest = { a0: T.Vector3, hf0: T.Vector3, palm0: T.Vector3 }
export type LegRest = { t0: T.Vector3, toe0: T.Vector3 }
export function armRest(rig: Rig, S: string, sg: number): ArmRest {
  const p0 = (n: string) => rig.joints[rig.idx.get(S + n)!].p0
  const hf0 = p0('HandMiddle1').clone().sub(p0('Hand')).normalize()
  const palm0 = p0('HandIndex1').clone().sub(p0('Hand')).cross(p0('HandPinky1').clone().sub(p0('Hand'))).normalize().multiplyScalar(-sg)
  palm0.addScaledVector(hf0, -palm0.dot(hf0)).normalize()
  return { a0: p0('ForeArm').clone().sub(p0('Arm')).normalize(), hf0, palm0 }
}
export function legRest(rig: Rig, S: string): LegRest {
  const p0 = (n: string) => rig.joints[rig.idx.get(S + n)!].p0
  const toe0 = p0('ToeBase').clone().sub(p0('Foot')); toe0.y = 0; toe0.normalize()
  return { t0: p0('Leg').clone().sub(p0('UpLeg')).normalize(), toe0 }
}
/** Épaule, coude, avant-bras et poignet. chestI = inverse de l'orientation du buste ; dA, dH = rotations monde du bras et de la main ; u, f = directions du bras et de l'avant-bras. */
export function armAngles(chestI: T.Quaternion, dA: T.Quaternion, dH: T.Quaternion, u: T.Vector3, f: T.Vector3, r: ArmRest, sg: number): Record<string, Lim[]> {
  const uc = u.clone().applyQuaternion(chestI), lat = uc.x * sg, up = uc.y, fwd = uc.z
  const [ri, re] = shoulderRotLimits(up, fwd)
  const Q0 = arc(u, f).multiply(dA)                       // avant-bras sans aucune torsion
  const palm = r.palm0.clone().applyQuaternion(dH), h = r.hf0.clone().applyQuaternion(dH), side = h.clone().cross(palm)
  return {
    'épaule': [
      ['élévation du bras', Math.acos(clamp(-up, -1, 1)) * DEG, 0, 175],
      ['bras en arrière du buste', Math.asin(clamp(-fwd, -1, 1)) * DEG, -90, up < -.5 ? 55 : 45],
      ['bras croisé devant le buste', Math.asin(clamp(-lat, -1, 1)) * DEG, -90, 50],
      ['rotation externe (+) / interne (−)', -sg * twist(chestI.clone().multiply(dA), r.a0), ri, re],
    ],
    'coude': [['flexion', ang(u, f), 0, 145]],
    // au repos (T, paume vers le bas, coude vers l'arrière) l'avant-bras est neutre : c'est la position bras le long
    // du corps, paume contre la cuisse, levée sur le côté. 80 à 90° de chaque côté, poignet compris.
    'avant-bras': [['pronation (+) / supination (−)', sg * signed(r.palm0.clone().applyQuaternion(Q0), palm, f), -90, 90]],
    'poignet': [
      ['extension (+) / flexion (−)', Math.atan2(f.dot(palm), f.dot(h)) * DEG, -75, 70],
      ['inclinaison radiale (+) / ulnaire (−)', sg * Math.atan2(f.dot(side), f.dot(h)) * DEG, -35, 25],
    ],
  }
}
/** Hanche et genou. pelvisI = inverse de l'orientation du bassin ; dU, dF = rotations monde de la cuisse et du pied ; th, sh = directions de la cuisse et du tibia. */
export function legAngles(pelvisI: T.Quaternion, dU: T.Quaternion, dF: T.Quaternion, th: T.Vector3, sh: T.Vector3, r: LegRest, sg: number): Record<string, Lim[]> {
  const tc = th.clone().applyQuaternion(pelvisI), knee = ang(th, sh), k = clamp(knee / 60, 0, 1)
  const QL = arc(th, sh).multiply(dU)
  return {
    'hanche': [
      // genou plié : 125° ; jambe tendue, les ischio-jambiers arrêtent la cuisse vers 95° chez un combattant entraîné (80 à 90° en moyenne)
      ['flexion (+) / extension (−)', Math.atan2(tc.z, -tc.y) * DEG, -30, 95 + 30 * k],
      ['abduction (+) / adduction (−)', Math.asin(clamp(tc.x * sg, -1, 1)) * DEG, -30, 50],   // 40 à 45° en moyenne, 50° entraîné
      ['rotation externe (+) / interne (−)', -sg * twist(pelvisI.clone().multiply(dU), r.t0), -40, 50],
    ],
    'genou': [
      ['flexion', knee, 0, 150],
      // charnière : le tibia ne tourne sous le fémur que genou plié
      ['pied tourné par rapport au genou : dehors (+) / dedans (−)', -sg * signed(r.toe0.clone().applyQuaternion(QL), r.toe0.clone().applyQuaternion(dF), sh), -(15 + 15 * k), 20 + 20 * k],
    ],
  }
}
/** Dépassement total (degrés) d'un jeu de mesures. */
export const excess = (m: Record<string, Lim[]>) => Object.values(m).flat().reduce((s, [, v, a, b]) => s + Math.max(0, a - v, v - b), 0)

export function anatomy(rig: Rig, sv: Solved): Angle[] {
  const { joints, idx } = rig, out: Angle[] = []
  const I = (n: string) => idx.get(n)!
  const P = (n: string) => sv.P[I(n)], D = (n: string) => sv.D[I(n)], p0 = (n: string) => joints[I(n)].p0
  const add = (region: string, motion: string, side: '' | 'G' | 'D', value: number, min: number, max: number) => out.push({ region, motion, side, value, min, max })
  const chest = D('Spine2'), chestI = chest.clone().invert(), pelvis = D('Hips'), pelvisI = pelvis.clone().invert()

  // Colonne (buste par rapport au bassin) et nuque (tête par rapport au buste)
  const eu = (q: T.Quaternion) => { const e = new T.Euler().setFromQuaternion(q, 'YXZ'); return [e.y * DEG, e.x * DEG, e.z * DEG] }
  const [sy, sx, sz] = eu(pelvisI.clone().multiply(chest))
  add('colonne', 'rotation', '', sy, -45, 45)
  add('colonne', 'flexion (+) / extension (−)', '', sx, -25, 50)
  add('colonne', 'inclinaison latérale', '', sz, -30, 30)
  const [ny, nx, nz] = eu(chestI.clone().multiply(D('Head')))
  add('nuque', 'rotation', '', ny, -80, 80)
  add('nuque', 'flexion (+) / extension (−)', '', nx, -70, 55)
  add('nuque', 'inclinaison latérale', '', nz, -45, 45)

  for (const [S, sg, sd] of [['Left', 1, 'G'], ['Right', -1, 'D']] as const) {
    const spread = (m: Record<string, Lim[]>) => { for (const [region, l] of Object.entries(m)) for (const [motion, v, a, b] of l) add(region, motion, sd, v, a, b) }
    // ---- Ceinture scapulaire (clavicule)
    const c0 = p0(S + 'Arm').clone().sub(p0(S + 'Shoulder')).normalize()
    const c1 = P(S + 'Arm').clone().sub(P(S + 'Shoulder')).applyQuaternion(chestI).normalize()
    add('clavicule', 'élévation', sd, signed(c0, c1, new T.Vector3(0, 0, sg)), -10, 40)
    add('clavicule', 'antépulsion (+) / rétropulsion (−)', sd, signed(c0, c1, new T.Vector3(0, -sg, 0)), -25, 30)
    const u = P(S + 'ForeArm').clone().sub(P(S + 'Arm')).normalize(), f = P(S + 'Hand').clone().sub(P(S + 'ForeArm')).normalize()
    spread(armAngles(chestI, D(S + 'Arm'), D(S + 'Hand'), u, f, armRest(rig, S, sg), sg))
    const th = P(S + 'Leg').clone().sub(P(S + 'UpLeg')).normalize(), sh = P(S + 'Foot').clone().sub(P(S + 'Leg')).normalize()
    spread(legAngles(pelvisI, D(S + 'UpLeg'), D(S + 'Foot'), th, sh, legRest(rig, S), sg))

    // ---- Cheville et orteils
    const ft0 = p0(S + 'ToeBase').clone().sub(p0(S + 'Foot')), s0 = p0(S + 'Foot').clone().sub(p0(S + 'Leg'))
    const ft = P(S + 'ToeBase').clone().sub(P(S + 'Foot'))
    add('cheville', 'flexion plantaire (+) / dorsale (−)', sd, ang(s0, ft0) - ang(sh, ft), -35, 50)
    const te = idx.get(S + 'Toe_End')
    if (te != null) {
      const tb0 = joints[te].p0.clone().sub(p0(S + 'ToeBase')), tb = sv.P[te].clone().sub(P(S + 'ToeBase'))
      add('orteils', 'extension', sd, Math.abs(ang(ft, tb) - ang(ft0, tb0)), 0, 75)
    }
  }
  return out
}

/** Pire dépassement par région sur toutes les images. */
export function anatomyReport(rig: Rig, frames: Solved[]) {
  const by = new Map<string, { over: number, frame: number, detail: string }>()
  frames.forEach((sv, t) => {
    for (const a of anatomy(rig, sv)) {
      const over = Math.max(a.min - a.value, a.value - a.max, 0)
      const cur = by.get(a.region)
      if (!cur) by.set(a.region, { over, frame: t, detail: '' })
      if (over > (by.get(a.region)!.over) || (over > 0 && !by.get(a.region)!.detail)) by.set(a.region, { over, frame: t, detail: `${a.motion}${a.side ? ' ' + a.side : ''} : ${a.value.toFixed(0)}° (amplitude ${a.min.toFixed(0)} à ${a.max.toFixed(0)}°)` })
    }
  })
  return by
}
