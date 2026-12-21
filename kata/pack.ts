// Kata : réunit le personnage et tous ses mouvements dans un seul GLB, prêt pour un moteur.
//   npx tsx kata/pack.ts --rig kata/rigs/mannequin.glb sortie.glb [--ue] kata/moves/a.ts kata/moves/b.ts …
// --ue : remet les noms d'os Unreal (pelvis, spine_01, upperarm_l…) si le squelette les a gardés.
// Le fichier n'est écrit que si chaque mouvement passe tous les contrôles.
import { resolve } from 'node:path'
const args = process.argv.slice(2), ri = args.indexOf('--rig')
if (ri >= 0) { process.env.KATA_RIG = args[ri + 1]; args.splice(ri, 2) }
const ue = args.includes('--ue'); if (ue) args.splice(args.indexOf('--ue'), 1)
const [out, ...files] = args
const { rig } = await import('./src/kit.ts')
const { bake } = await import('./src/motion.ts')
const { check } = await import('./src/check.ts')
const { clipParts, writeGlb } = await import('./src/export.ts')
const src = rig.json, chunks: Buffer[] = [Buffer.from(rig.bin)], views = [...src.bufferViews], accessors = [...src.accessors], animations: any[] = []
let offset = rig.bin.length, bad = 0
const seen = new Set<string>()
for (const f of files) for (const m of Object.values(await import(resolve(f))) as any[]) {
  if (!m?.keys || !m.name || seen.has(m.name)) continue
  seen.add(m.name)
  const bk = bake(rig, m), rep = check(rig, bk)
  if (!rep.ok) { bad++; console.log(`REFUSÉ ${m.name} : ${rep.results.filter(r => !r.ok).map(r => r.label).join(' ; ')}`) }
  const pad = (4 - offset % 4) % 4; chunks.push(Buffer.alloc(pad)); offset += pad
  const c = clipParts(rig, bk, offset, views.length, accessors.length)
  chunks.push(...c.chunks); offset += c.bytes; views.push(...c.views); accessors.push(...c.accessors); animations.push(c.animation)
}
if (bad) process.exit(1)
const nodes = ue ? src.nodes.map((n: any) => n.extras?.ue ? { ...n, name: n.extras.ue } : n) : src.nodes
writeGlb(out, { ...src, nodes, animations, accessors, bufferViews: views, buffers: [{ byteLength: offset }] }, chunks)
console.log(`→ ${out} : ${animations.length} animations, ${(offset / 1e6).toFixed(1)} Mo`)
