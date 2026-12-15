import { voltaMoves } from './volta'
import type { MoveSet } from './library'
const table: Record<string, MoveSet> = { volta: voltaMoves }
export const movesOf = (id: string) => table[id] ?? voltaMoves
