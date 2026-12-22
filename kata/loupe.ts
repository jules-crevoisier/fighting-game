// Kata : regarder de près une image d'un mouvement (mains, épaules, genoux…).
//   npx tsx kata/loupe.ts <fichier> <mouvement> <image> <sortie.png> "x,y,z" "cx,cy,cz"|@Os [fov] [--rig x.glb]
// Plusieurs vues : répéter "x,y,z" "cx,cy,cz" fov ; elles sont mises côte à côte.
import { bake } from './src/motion.ts'
import { Studio, sheet } from './src/studio.ts'
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
const a = process.argv.slice(2)
if (a.includes('--rig')) { process.env.KATA_RIG = a[a.indexOf('--rig') + 1]; a.splice(a.indexOf('--rig'), 2) }
const { rig } = await import('./src/kit.ts')
const [file, name, frame, out, ...cams] = a
const mod = await import(resolve(file))
const move = Object.values(mod).find((m: any) => m?.keys && m.name === name) as any
const bk = bake(rig, move), st = await new Studio(rig, 800, 800).open()
mkdirSync('/tmp/loupe', { recursive: true })
const files: string[] = []
for (let k = 0; k + 1 < cams.length; k += 3) {
  const f = `/tmp/loupe/v${k}.png`
  // cible « @Os » : on vise cet os, et la position de la caméra est donnée par rapport à lui
  let pos = cams[k].split(',').map(Number), target: number[]
  if (cams[k + 1].startsWith('@')) { target = bk.frames[+frame].P[rig.idx.get(cams[k + 1].slice(1))!].toArray(); pos = pos.map((x, i) => x + target[i]) }
  else target = cams[k + 1].split(',').map(Number)
  writeFileSync(f, await st.shot(bk.frames[+frame], { pos, target, fov: +(cams[k + 2] ?? 20) } as any, {})); files.push(f)
}
sheet(files, files.length, out); await st.close()
