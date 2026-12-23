// Cuisson : sculpte chaque personnage, simplifie le maillage et l'écrit en binaire.
import { MeshoptSimplifier } from 'meshoptimizer'
import { writeFileSync, mkdirSync } from 'node:fs'
import { roster } from '../src/char/roster'
import { buildCharacter } from '../src/char/build'
import { encodeGeometry } from '../src/char/pack'

await MeshoptSimplifier.ready
mkdirSync(new URL('../assets/', import.meta.url), { recursive: true })
const only = process.argv[2]
for (const spec of roster) {
  if (only && spec.id !== only) continue
  const t = Date.now()
  let before = 0
  const b = buildCharacter(spec, (index, pos, nrm) => {
    before += index.length / 3
    const [out] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, nrm, 3, [.6, .6, .6], null, Math.floor(index.length * .12 / 3) * 3, .0011, ['ErrorAbsolute'])
    return out
  })
  const bin = encodeGeometry(b.geometry)
  writeFileSync(new URL(`../assets/${spec.id}.bin`, import.meta.url), bin)
  console.log(spec.id, before, '->', b.triangles, 'tris', (bin.length / 1024).toFixed(0) + ' Kio', Date.now() - t + ' ms')
}
