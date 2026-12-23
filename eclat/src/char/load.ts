import { roster } from './roster'
import { registerBaked, cached } from './build'
import { decodeGeometry } from './pack'

/** Charge les maillages cuits de tous les personnages. */
export async function loadCharacters(onProgress?: (k: number) => void) {
  let done = 0
  await Promise.all(roster.map(async spec => {
    if (cached(spec.id)) return
    const r = await fetch(`assets/${spec.id}.bin`)
    if (!r.ok) throw new Error('Personnage introuvable : ' + spec.id)
    registerBaked(spec, decodeGeometry(await r.arrayBuffer()))
    onProgress?.(++done / roster.length)
  }))
}
