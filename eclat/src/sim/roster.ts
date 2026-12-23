import { voltaData } from './volta'
import type { CharacterData } from './types'
const table: Record<string, CharacterData> = { volta: voltaData }
export const dataOf = (id: string) => table[id] ?? voltaData
