// Kata : aides pour écrire un mouvement.
import { loadRig } from './rig.ts'
import { rebase, solve, poseToFrame, type Pose, type Space } from './pose.ts'

/** Corps de référence : toutes les poses sont écrites pour lui. */
export const ref = loadRig('kata/rigs/xbot.glb')
/** Personnage animé (KATA_RIG ou --rig) : les poses y sont reciblées automatiquement. */
export const rig = process.env.KATA_RIG && process.env.KATA_RIG !== 'kata/rigs/xbot.glb' ? loadRig(process.env.KATA_RIG) : ref
if (rig !== ref) rig.ref = ref
type Patch = { [G in keyof Pose]?: Partial<Pose[G]> }
/** Copie une pose en changeant seulement ce qui est indiqué. */
export function vary(p: Pose, patch: Patch): Pose {
  const out: any = { ...p }
  for (const g of Object.keys(patch) as (keyof Pose)[]) out[g] = { ...(p as any)[g], ...(patch as any)[g] }
  return out
}
/** Attache les mains au buste (ou à la tête) : elles suivent alors le corps. */
export const attach = (p: Pose, space: Space = 'chest', which: 'L' | 'R' | 'LR' = 'LR') => rebase(ref, p, space, which)
/** Règle l'extension d'un bras (1 = tendu) en avançant ou reculant la cible de la main sur la ligne épaule → main. */
export function extend(p: Pose, side: 'L' | 'R', ext: number, onlyIfBeyond = false): Pose {
  const key = side === 'L' ? 'armL' : 'armR', S = side === 'L' ? 'Left' : 'Right'
  const w = rebase(ref, p, 'world', side)
  const sv = solve(ref, poseToFrame(w))
  const I = (n: string) => ref.idx.get(S + n)!
  const sh = sv.P[I('Arm')], len = (ref.joints[I('ForeArm')].p0.distanceTo(ref.joints[I('Arm')].p0) + ref.joints[I('Hand')].p0.distanceTo(ref.joints[I('ForeArm')].p0))
  const h = w[key].hand, s = ref.scale
  const d = [h[0] * s - sh.x, h[1] * s + ref.floor - sh.y, h[2] * s - sh.z], l = Math.hypot(d[0], d[1], d[2]), k = ext * len / l
  if (onlyIfBeyond && k >= 1) return p
  return { ...w, [key]: { ...w[key], hand: [(sh.x + d[0] * k) / s, (sh.y + d[1] * k - ref.floor) / s, (sh.z + d[2] * k) / s] } }
}
/** Ramène la cible d'une main à portée si le corps s'en est éloigné (le coude ne se verrouille jamais). */
export const within = (p: Pose, side: 'L' | 'R', ext = .99) => extend(p, side, ext, true)
/** Règle l'extension d'une jambe (1 = tendue) en déplaçant le pied sur la ligne hanche → pied. */
export function extendLeg(p: Pose, side: 'L' | 'R', ext: number): Pose {
  const key = side === 'L' ? 'legL' : 'legR', hip = solve(ref, poseToFrame(p)).P[ref.idx.get((side === 'L' ? 'Left' : 'Right') + 'UpLeg')!]
  const h = [hip.x / ref.scale, (hip.y - ref.floor) / ref.scale, hip.z / ref.scale], b = p[key].ball
  let lo = .2, hi = 2.5
  const at = (k: number): Pose => ({ ...p, [key]: { ...p[key], ball: [0, 1, 2].map(i => h[i] + (b[i] - h[i]) * k) as any } })
  for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (solve(ref, poseToFrame(at(k))).reach[key] > ext) hi = k; else lo = k }
  return at(lo)
}
