import baked from '../../assets/volta.sculpt'
import { volta } from './char/volta'
import { registerBaked } from './char/build'
import { decodeGeometry } from './char/pack'
import { voltaMoves } from './anim/volta'
import type { CharacterSpec } from './char/build'
import type { MoveSet } from './anim/library'

export interface Sculpted { spec: CharacterSpec; moves: MoveSet }

// Le maillage cuit est embarqué dans le programme : aucun chargement
// réseau, le personnage est prêt dès le premier rendu.
registerBaked(volta, decodeGeometry(baked.buffer.slice(baked.byteOffset, baked.byteOffset + baked.byteLength) as ArrayBuffer))

const VOLTA: Sculpted = { spec: volta, moves: voltaMoves }

/** Personnage sculpté pour chaque place du casting (Kiba, Smog, Echo, Oni). */
export const sculpted: Sculpted[] = [VOLTA, VOLTA, VOLTA, VOLTA]
