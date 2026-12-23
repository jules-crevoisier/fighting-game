// Simulation déterministe à 60 Hz. Unités : mètres, images.

export const HZ = 60
export const GRAVITY = 32 / (HZ * HZ) // m / image²
export const STAGE = 6.2 // demi-largeur de l'arène
export const MAX_GAP = 5.2 // écart maximal entre les combattants (caméra)

export type Btn = 'L' | 'M' | 'H' | 'S1' | 'S2' | 'dash' | 'parry' | 'throw' | 'super'
export interface Input {
  x: -1 | 0 | 1 // gauche / droite écran
  y: -1 | 0 | 1 // bas / haut
  L?: boolean; M?: boolean; H?: boolean; S1?: boolean; S2?: boolean
  dash?: boolean; parry?: boolean; throw?: boolean; super?: boolean
}
export const BUTTONS: Btn[] = ['L', 'M', 'H', 'S1', 'S2', 'dash', 'parry', 'throw', 'super']

export type Guard = 'mid' | 'low' | 'high' | 'throw' | 'unblockable'

export interface Box { x: number; y: number; w: number; h: number }

export interface Hit {
  /** Image (depuis le début du coup) où la frappe devient active. */
  at: number
  /** Nombre d'images actives. */
  len: number
  box: Box
  dmg: number
  chip?: number
  guard?: Guard
  hitstun: number
  blockstun: number
  hitstop: number
  /** Recul du défenseur au sol (m / image). */
  push: number
  /** Projection : vitesse donnée à la cible touchée (repère avant/haut). */
  launch?: [number, number]
  /** Contre l'adversaire en l'air : vitesse donnée. */
  air?: [number, number]
  /** Écrase au sol et rebondit (une fois par combo). */
  spike?: boolean
  /** Renverse durablement. */
  knockdown?: boolean
  /** Coût en points de jonglage. */
  juggle?: number
  /** Gain de jauge à l'attaquant. */
  meter?: number
  /** Niveau d'impact pour les effets (0 léger, 1 moyen, 2 lourd, 3 super). */
  weight: 0 | 1 | 2 | 3
  /** Mur : écrase la cible contre le bord. */
  wall?: boolean
  sfx?: string
}

export type MoveKind = 'normal' | 'special' | 'super' | 'ultimate' | 'throw' | 'parry'
export interface Move {
  id: string
  anim: string
  kind: MoveKind
  /** Rang pour l'enchaînement L → M → H (1, 2, 3). */
  rank?: number
  total: number
  hits: Hit[]
  air?: boolean
  /** Déplacement propre : [image, vitesse avant, vitesse verticale]. */
  move?: [number, number, number?][]
  /** Invulnérabilité [début, fin]. */
  invuln?: [number, number]
  /** Super armure [début, fin] (absorbe un coup). */
  armor?: [number, number]
  /** Annulable en saut sur touche (lanceur). */
  jumpCancel?: boolean
  /** Peut annuler en spécial / super sur contact. */
  cancel?: ('chain' | 'special' | 'super')[]
  /** Coût de jauge. */
  cost?: number
  /** Projectile lancé à l'image donnée. */
  shot?: { at: number; speed: number; life: number; hit: Hit; anim: string }
  /** Atterrissage : récupération forcée (coups aériens). */
  landing?: number
  /** Accroupi pendant le coup (boîte basse). */
  crouch?: boolean
  /** Pour la mise en scène : caméra de super. */
  cinematic?: number
}

export interface CharacterData {
  id: string
  hp: number
  walkF: number
  walkB: number
  dash: { len: number; speed: number }
  backdash: { len: number; speed: number; invuln: number }
  jump: { squat: number; vy: number; vx: number; superVy: number }
  height: number
  width: number
  moves: Record<string, Move>
  /** Commandes : bouton + direction → identifiant de coup. */
  table: { btn: Btn; dir?: 'down' | 'fwd' | 'back' | 'up'; air?: boolean; move: string }[]
}

export type State =
  | 'intro' | 'idle' | 'walkF' | 'walkB' | 'crouch' | 'squat' | 'air' | 'land' | 'dash' | 'backdash'
  | 'attack' | 'hit' | 'crouchHit' | 'juggle' | 'bounce' | 'down' | 'rise' | 'airRecover'
  | 'block' | 'crouchBlock' | 'airBlock' | 'thrown' | 'parried' | 'stagger' | 'burst' | 'ko' | 'win' | 'lose' | 'techThrow'
