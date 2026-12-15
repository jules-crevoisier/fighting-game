import type {FighterState} from './combat-types'

/** Une onde persiste après le geste qui l'a créée. C'est l'impact subi qui
 * verrouille l'évasion jusqu'à la reprise de contrôle, pas la pose actuelle
 * de l'attaquant. L'interface et les commandes utilisent le même critère. */
export const trapped=(f:FighterState)=>f.action==='hit'||f.action==='launch'||f.action==='block'
export const canEscape=(f:FighterState)=>f.burst===100&&trapped(f)&&!f.escapeLocked
