// Kata : audit anatomique de tous les mouvements.   npx tsx kata/anatomie.ts [--rig x.glb]
import { resolve } from 'node:path'
if (process.argv.includes('--rig')) process.env.KATA_RIG = process.argv[process.argv.indexOf('--rig') + 1]
import { bake } from './src/motion.ts'
import { anatomy } from './src/anatomy.ts'
const { rig } = await import('./src/kit.ts')
import { readdirSync } from 'node:fs'
const tot = new Map<string, number>()
for (const f of readdirSync('kata/moves')) {
  if (f === 'essais.ts') continue
  const mod = await import(resolve('kata/moves/' + f))
  for (const m of Object.values(mod) as any[]) {
    if (!m || !m.keys || !m.name) continue
    const bk = bake(rig, m)
    const worst = new Map<string, any>()
    bk.frames.forEach((sv, t) => { for (const a of anatomy(rig, sv)) { const over = Math.max(a.min - a.value, a.value - a.max); const k = a.region + ' / ' + a.motion + ' ' + a.side; if (over > 1 && over > (worst.get(k)?.over ?? 0)) worst.set(k, { over, t, v: a.value, a }) } })
    console.log(`${m.name}: ${worst.size ? '' : 'ok'}`)
    for (const [k, w] of worst) { console.log(`   ${k}: ${w.v.toFixed(0)}° [${w.a.min.toFixed(0)}..${w.a.max.toFixed(0)}] @${w.t}`); tot.set(k.replace(/ [GD]$/, ''), (tot.get(k.replace(/ [GD]$/, '')) ?? 0) + 1) }
  }
}
console.log('\nTOTAL', [...tot].sort((a, b) => b[1] - a[1]))
