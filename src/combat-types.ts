/** Toutes les durées sont des pas de simulation à 60 Hz. Les positions sont en mètres. */
export type Input = Partial<Record<'left'|'right'|'up'|'down'|'light'|'heavy'|'skill'|'guard'|'dash'|'super', boolean>>
export type Dummy = 'idle'|'guard'|'crouch'|'jump'|'attack'|'react'
export type Side = 0|1
export type Direction = -1|1
export type Mode = 'cpu'|'local'|'training'
export type Phase = 'intro'|'fight'|'ko'|'end'
export type Attack = 'jab'|'cross'|'hook'|'kick'|'sweep'|'uppercut'|'airPunch'|'airKick'|'throw'|'skill'|'super'
export type Action = Attack|'idle'|'walk'|'back'|'crouch'|'jump'|'fall'|'dash'|'backdash'|'guard'|'lowGuard'|'block'|'parry'|'hit'|'launch'|'down'|'rise'|'stun'|'ko'|'win'
export const CURRENT_RULES=5
export interface CombatOptions {
  p1:number
  p2:number
  mode?:Mode
  difficulty?:0|1|2
  /** Règles des captures récentes. Une partie neuve utilise toujours ces règles. */
  rules?:2|3|4|typeof CURRENT_RULES
  /** Relecture historique, y compris le calcul de série après une parade v1. */
  legacyAI?:boolean
  wins?:1|2
  seed?:number
  dummy?:Dummy
  /** false commence directement au signal pour chaque manche. */
  intro?:boolean
}
export interface FighterState {
  id:number
  x:number
  y:number
  vx:number
  vy:number
  facing:Direction
  hp:number
  maxHp:number
  /** 100 = super disponible. */
  meter:number
  /** 0 = garde brisée. */
  guard:number
  skillCooldown:number
  skillMax:number
  combo:number
  comboDamage:number
  /** Temps d'affichage du compteur après le dernier impact. */
  comboTimer:number
  action:Action
  age:number
  duration:number
  onGround:boolean
  armored:boolean
  /** Ressource de dégagement. La première version ne l'exposait pas. */
  burst?:number
  /** Saisie ou super en cours. L'évasion reste disponible pour la suite. */
  escapeLocked?:boolean
  /** Nombre de déplacements disponibles avant de retoucher le sol. */
  airSteps?:number
  /** Le geste en cours a atteint la garde ou le rival. */
  contact?:'block'|'hit'
  /** Précise la variante de Spécial pour la lecture de la pose. */
  variant?:'ground'|'low'|'air'
}
export interface Projectile {
  id:number
  owner:Side
  x:number
  y:number
  vx:number
  vy:number
  radius:number
  super:boolean
}
export interface CombatEvent {
  type:'round'|'fight'|'swing'|'dash'|'jump'|'land'|'projectile'|'hit'|'block'|'parry'|'break'|'super'|'ko'|'end'
  /** Source du coup pour hit/block/break, défenseur pour parry, vainqueur pour ko/end. */
  player:Side
  action:Action
  x:number
  y:number
  damage:number
  combo:number
  counter:boolean
  punish?:boolean
  air?:boolean
  cancel?:boolean
  escape?:boolean
  burst?:boolean
  variant?:'ground'|'low'|'air'
}
export interface Stats {
  hits:number
  damage:number
  maxCombo:number
  blocks:number
  parries:number
  supers:number
  throws:number
  specials:number
  dashes:number
}
