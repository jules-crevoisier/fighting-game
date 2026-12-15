// Cuisson des personnages sculptés : npx tsx tools/sculpt-bake.ts [id]
// Sculpte chaque personnage (SDF), simplifie le maillage et l'écrit dans
// assets/<id>.sculpt, embarqué ensuite dans le programme.
import { MeshoptSimplifier } from 'meshoptimizer'
import { writeFileSync } from 'node:fs'
import { specs } from '../src/sculpt/specs'
import { buildCharacter } from '../src/sculpt/char/build'
import { encodeGeometry } from '../src/sculpt/char/pack'

await MeshoptSimplifier.ready
const only = process.argv[2]
for (const spec of specs) {
  if (only && spec.id !== only) continue
  const t = Date.now()
  let before = 0
  const b = buildCharacter(spec, (index, pos, nrm) => {
    before += index.length / 3
    const [out] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, nrm, 3, [.6, .6, .6], null, Math.floor(index.length * .12 / 3) * 3, .0011, ['ErrorAbsolute'])
    return out
  })
  const bin = encodeGeometry(b.geometry)
  writeFileSync(new URL(`../assets/${spec.id}.sculpt`, import.meta.url), bin)
  console.log(spec.id, before, '->', b.triangles, 'tris', (bin.length / 1024).toFixed(0) + ' Kio', Date.now() - t + ' ms')
}
