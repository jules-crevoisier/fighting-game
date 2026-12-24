// Contact à deux : mesure, image par image, de combien les deux corps d'une prise se traversent et à quelle distance
// les mains de celui qui saisit sont du corps de l'autre. Les volumes sont ceux du contrôle (capsules du squelette).
// Le second corps est placé en face à la distance du moteur : 0,72 m, puis repoussé à 1,25 m entre les images 10 et 30.
//   npx tsx kata/contact.ts <mouvementsA.ts> <nomA> <rigA.glb> <mouvementsB.ts> <nomB> <rigB.glb> [images 3,5,9] [d0] [d1]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import * as T from 'three'
import { bake, type Move } from './src/motion.ts'
import { capsulesAt, segClosest } from './src/check.ts'
const [fa, na, ra, fb, nb, rb, images, d0 = '.72', d1 = '1.25'] = process.argv.slice(2)
const cote = process.env.DUO_COTE
if (cote) {
  const { rig } = await import('./src/kit.ts')
  const [f, n] = cote === 'a' ? [fa, na] : [fb, nb]
  const move = Object.values(await import(resolve(f))).find((m: any) => m && m.keys && m.name === n) as Move
  const bk = bake(rig, move)
  writeFileSync(process.env.DUO_SORTIE!, JSON.stringify(bk.frames.map(fr => capsulesAt(rig, fr).map(c => ({ a: [c.a.x, c.a.y - rig.floor, c.a.z], b: [c.b.x, c.b.y - rig.floor, c.b.z], r: c.r, part: c.part })))))
  process.exit(0)
}
const dir = mkdtempSync(join(tmpdir(), 'contact-'))
type C = { a: number[], b: number[], r: number, part: string }
const corps: Record<string, C[][]> = {}
for (const [tag, r] of [['a', ra], ['b', rb]]) {
  const x = spawnSync('npx', ['tsx', ...process.argv.slice(1)], { env: { ...process.env, DUO_COTE: tag, KATA_RIG: r, DUO_SORTIE: join(dir, tag + '.json') }, stdio: ['ignore', 'ignore', 'inherit'] })
  if (x.status) process.exit(x.status ?? 1)
  corps[tag] = JSON.parse(readFileSync(join(dir, tag + '.json'), 'utf8'))
}
const lisse = (t: number) => { const u = Math.min(1, Math.max(0, (t - 10) / 20)); return u * u * (3 - 2 * u) }
const n = Math.min(corps.a.length, corps.b.length)
const liste = images ? images.split(',').map(Number) : Array.from({ length: n }, (_, i) => i)
let pire = 0, pireA = 0
console.log('image  écart   traversée la plus forte (cm)                 main G de A → B (cm)        main D de A → B (cm)')
for (const t of liste) {
  if (t >= n) continue
  const D = +d0 + (+d1 - +d0) * lisse(t)
  const va = (p: number[]) => new T.Vector3(p[0], p[1], p[2]), vb = (p: number[]) => new T.Vector3(-p[0], p[1], D - p[2])
  let pen = -1e9, ou = ''
  const main: Record<string, [number, string]> = { L: [1e9, ''], R: [1e9, ''] }
  for (const ca of corps.a[t]) for (const cb of corps.b[t]) {
    const [p, q] = segClosest(va(ca.a), va(ca.b), vb(cb.a), vb(cb.b)), g = p.distanceTo(q) - ca.r - cb.r
    if (-g > pen) { pen = -g; ou = `${ca.part} × ${cb.part}` }
    const m = /^hand(L|R)/i.exec(ca.part)
    if (m && g < main[m[1]][0]) main[m[1]] = [g, cb.part]
  }
  if (pen > pire) { pire = pen; pireA = t }
  const fm = (m: [number, string]) => `${(m[0] * 100).toFixed(1).padStart(6)} ${m[1].padEnd(18)}`
  console.log(`${String(t).padStart(5)}  ${D.toFixed(2)}  ${(Math.max(0, pen) * 100).toFixed(1).padStart(5)}  ${ou.padEnd(36)}  ${fm(main.L)}  ${fm(main.R)}`)
}
console.log(`traversée la plus forte : ${(pire * 100).toFixed(1)} cm à l'image ${pireA}`)
