// Film à deux : rejoue le clip d'un combattant et celui de son adversaire (placé en face, à `distance`) et sort les
// images des deux, plus la silhouette du second, pour les superposer. Sert à juger une prise à deux avant de la livrer.
//   npx tsx kata/duo.ts <mouvementsA.ts> <nomA> <rigA.glb> <mouvementsB.ts> <nomB> <rigB.glb> <distance> <dossier>
import { loadRig } from './src/rig.ts'
import { bake, type Move } from './src/motion.ts'
import { Studio } from './src/studio.ts'
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
const [fa, na, ra, fb, nb, rb, dist, out] = process.argv.slice(2)
const D = +dist, C = +(process.argv[10] ?? D / 2 + .1)
const prendre = async (f: string, n: string) => Object.values(await import(resolve(f))).find((m: any) => m && m.keys && m.name === n) as Move
mkdirSync(out, { recursive: true })
for (const [f, n, r, cam, tag] of [[fa, na, ra, { pos: [-7.5, 1.3, C], target: [0, 1.15, C], fov: 22 }, 'a'], [fb, nb, rb, { pos: [7.5, 1.3, D - C], target: [0, 1.15, D - C], fov: 22 }, 'b']] as const) {
  const rig = loadRig(r), bk = bake(rig, await prendre(f, n)), st = await new Studio(rig, 960, 720).open()
  for (let t = 0; t < bk.frames.length; t++) {
    const nom = String(t).padStart(3, '0')
    writeFileSync(`${out}/${tag}${nom}.png`, await st.shot(bk.frames[t], cam, { raw: true }))
    if (tag === 'b') writeFileSync(`${out}/s${nom}.png`, await st.shot(bk.frames[t], cam, { raw: true, silhouette: true }))
  }
  await st.close()
}
