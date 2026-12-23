// Bande de silhouettes noires : c'est là-dessus que la direction artistique juge un geste (cible du studio, critère
// Animation 1). Une image par numéro demandé, caméra de jeu, corps en noir plein sur fond clair.
//   npx tsx kata/bande.ts <mouvements.ts> <nom> <rig.glb> <images séparées par des virgules> <sortie.png>
import { loadRig } from './src/rig.ts'
import { bake, type Move } from './src/motion.ts'
import { Studio, CAMS, sheet } from './src/studio.ts'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
const [f, n, r, liste, out] = process.argv.slice(2)
const move = Object.values(await import(resolve(f))).find((m: any) => m && m.keys && m.name === n) as Move
const rig = loadRig(r), bk = bake(rig, move), st = await new Studio(rig, +(process.env.BANDE_L ?? 600), +(process.env.BANDE_H ?? 560)).open(), tmp = `${dirname(resolve(out))}/.bande`
mkdirSync(tmp, { recursive: true })
const images = liste === 'cles' ? move.keys.map(k => k.f).filter(t => t < bk.frames.length) : liste.split(',').map(Number)
const fichiers = [] as string[]
for (const t of images) { const p = `${tmp}/${fichiers.length}.png`; writeFileSync(p, await st.shot(bk.frames[t], CAMS.jeu, { silhouette: true, tag: `${t}` })); fichiers.push(p) }
sheet(fichiers, fichiers.length, out)
rmSync(tmp, { recursive: true, force: true })
await st.close()
