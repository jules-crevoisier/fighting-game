import type { Clip, Desc } from './clip'

// Bibliothèque de mouvements. Toutes les durées sont en images à 60 Hz et
// correspondent exactement aux données de frappe du simulateur : les poses
// clés de « contact » tombent sur la première image active.

export interface MoveSet {
  base: Desc
  clips: Record<string, Clip>
}

export const clipList = (m: MoveSet) => Object.keys(m.clips)
