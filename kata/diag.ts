// Kata : diagnostic image par image (équilibre, élan, appuis) d'un mouvement.
//   npx tsx kata/diag.ts <fichier> <nom> [--rig x.glb]
import { bake, FPS } from './src/motion.ts'
import { centerOfMass, support, inside } from './src/check.ts'
import { resolve } from 'node:path'
const a = process.argv.slice(2), ri = a.indexOf('--rig')
if (ri >= 0) process.env.KATA_RIG = a[ri + 1]
const { rig } = await import('./src/kit.ts')
const mod = await import(resolve(a[0]))
const move = Object.values(mod).find((m: any) => m?.name === a[1]) as any
const bk = bake(rig, move), F = bk.frames, n = F.length, s = rig.scale
const com = F.map(f => centerOfMass(rig, f))
for (let t = 0; t < n; t++) {
  const sp = support(rig, F[t]), c = com[t], p = com[Math.max(0, t - 1)], q = com[Math.min(n - 1, t + 1)]
  const vx = (q.x - p.x) * FPS / 2, vz = (q.z - p.z) * FPS / 2, w = Math.sqrt(9.81 / Math.max(.3, c.y - rig.floor))
  const mg = sp.hull.length ? inside(sp.hull, c.x, c.z) : NaN, xm = sp.hull.length ? inside(sp.hull, c.x + vx / w, c.z + vz / w) : NaN
  const r = F[t].reach
  console.log(`${String(t).padStart(3)} com ${(c.x / s * 100).toFixed(1).padStart(6)} ${(c.z / s * 100).toFixed(1).padStart(6)} y ${(c.y / s * 100).toFixed(0)} v ${(vx / s).toFixed(2).padStart(5)} ${(vz / s).toFixed(2).padStart(5)} marge ${(mg / s * 100).toFixed(1).padStart(6)} élan ${(xm / s * 100).toFixed(1).padStart(6)} appuis ${sp.L.down ? 'G' : '-'}${sp.R.down ? 'D' : '-'} ext ${[r.armL, r.armR, r.legL, r.legR].map(x => (x * 100).toFixed(0)).join(' ')}`)
}
