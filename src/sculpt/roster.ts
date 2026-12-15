import voltaBin from '../../assets/volta.sculpt'
import basalteBin from '../../assets/basalte.sculpt'
import { volta } from './char/volta'
import { basalte } from './char/basalte'
import { registerBaked, type CharacterSpec } from './char/build'
import { decodeGeometry } from './char/pack'
import { voltaMoves } from './anim/volta'
import { basalteMoves } from './anim/basalte'
import type { MoveSet } from './anim/library'

export interface Sculpted { spec: CharacterSpec; moves: MoveSet; /** Gabarit relatif. */ size: number }

// Les maillages cuits sont embarqués dans le programme : aucun chargement
// réseau, chaque personnage est prêt dès le premier rendu.
const load = (spec: CharacterSpec, bin: Uint8Array) =>
  registerBaked(spec, decodeGeometry(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer))
load(volta, voltaBin)
load(basalte, basalteBin)

const VOLTA: Sculpted = { spec: volta, moves: voltaMoves, size: 1 }
const BASALTE: Sculpted = { spec: basalte, moves: basalteMoves, size: 1.1 }

/** Personnage sculpté pour chaque place du casting (Polyvalent, Pression, Vitesse, Puissance). */
export const sculpted: Sculpted[] = [VOLTA, VOLTA, VOLTA, BASALTE]
