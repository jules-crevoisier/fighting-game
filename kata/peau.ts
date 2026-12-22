// Kata : audit de la tenue de la peau sur tous les mouvements.   npx tsx kata/peau.ts [--rig x.glb]
import { resolve } from 'node:path'
import { readdirSync } from 'node:fs'
if (process.argv.includes('--rig')) process.env.KATA_RIG = process.argv[process.argv.indexOf('--rig') + 1]
import { bake } from './src/motion.ts'
import { peau, tenue, nomZone } from './src/peau.ts'
const { rig } = await import('./src/kit.ts')
const pe = peau(rig)
if (!pe) { console.log('rig sans maillage'); process.exit(0) }
const pire = new Map<string, { min: number, max: number, flip: number, ou: string }>()
for (const f of readdirSync('kata/moves')) {
  if (f === 'essais.ts') continue
  const mod = await import(resolve('kata/moves/' + f))
  for (const m of Object.values(mod) as any[]) {
    if (!m || !m.keys || !m.name) continue
    bake(rig, m).frames.forEach((sv, t) => { for (const r of tenue(rig, pe, sv)) {
      const w = pire.get(r.zone) ?? { min: 9, max: 0, flip: 0, ou: '' }
      if (r.surface < w.min) { w.min = r.surface; w.ou = `${m.name} @${t}` }
      w.max = Math.max(w.max, r.surface); w.flip = Math.max(w.flip, r.retourne)
      pire.set(r.zone, w)
    } })
  }
}
for (const [z, w] of pire) console.log(`${nomZone(z).padEnd(12)} surface ${(w.min * 100).toFixed(0)} à ${(w.max * 100).toFixed(0)} %   retournée ${(w.flip * 100).toFixed(1)} %   (pire : ${w.ou})`)
