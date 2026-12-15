import { sample, mixDesc, toPose, type Clip } from './anim/clip'
import type { MoveSet } from './anim/library'
import type { Figure } from './render/figure'
import type { FighterState } from '../combat-types'
import { move } from '../combat-moves'

// Image de contact de chaque clip (première image active). Les gestes du
// moteur de Fangshift ont leurs propres durées : on étire chaque clip pour
// que sa pose de contact tombe exactement sur la première image active du
// coup, et que sa récupération remplisse le reste du geste.
const CONTACT: Record<string, number> = {
  jab: 5, cross: 6, lowJab: 5, body: 8, lowKick: 9, overhead: 20, hook: 12, launcher: 10,
  jL: 5, jM: 7, jH: 9, throw: 4, rush: 13, rising: 5, spark: 15, dive: 7, super: 50, ultimate: 18,
}

// Geste de Fangshift → clip du nouveau personnage.
const ATTACK: Record<string, string> = {
  jab: 'jab', cross: 'cross', hook: 'hook', kick: 'body', sweep: 'lowKick', uppercut: 'launcher',
  airPunch: 'jM', airKick: 'jH', throw: 'throw', super: 'super',
}

const JUMP_VY = 9.35

export interface Shot { clip: Clip; frame: number; key: string }

/** Choisit le clip et l'image à partir de l'état du moteur. */
export function choose(c: Record<string, Clip>, f: Readonly<FighterState>, serial: number, side: number, t: number): Shot {
  const a = f.action, age = f.age
  const at = (clip: Clip | undefined, frame: number, key: string = a) => ({ clip: clip ?? c.stance, frame, key: key + ':' + serial })
  let name = ATTACK[a]
  if (a === 'skill') name = f.variant === 'air' ? 'dive' : f.variant === 'low' ? 'spark' : 'rush'
  if (name && c[name]) {
    const clip = c[name], data = move(f.id, a)
    const contact = clip.hit ?? CONTACT[name] ?? Math.round(clip.len * .3)
    const hit = data?.hits[0]?.from ?? contact
    const dur = Math.max(hit + 1, f.duration || data?.duration || clip.len)
    const frame = age <= hit ? age * contact / Math.max(1, hit) : contact + (age - hit) * (clip.len - contact) / Math.max(1, dur - hit)
    return at(clip, frame)
  }
  switch (a) {
    case 'idle': return { clip: c.stance, frame: t * 60 + side * 17, key: 'stance' }
    case 'walk': return { clip: c.walkF, frame: t * 60, key: 'walkF' }
    case 'back': return { clip: c.walkB, frame: t * 60, key: 'walkB' }
    case 'crouch': return { clip: c.crouch, frame: t * 60, key: 'crouch' }
    case 'jump': case 'fall':
      if (f.onGround) return at(c.land, age, 'land')
      return { clip: c.jump, frame: Math.max(0, Math.min(40, (1 - f.vy / JUMP_VY) * 20)), key: 'jump' }
    case 'dash': return at(c.dash, age * c.dash.len / Math.max(1, f.duration || c.dash.len))
    case 'backdash': return at(c.backdash, age * c.backdash.len / Math.max(1, f.duration || c.backdash.len))
    case 'guard': return { clip: c.block, frame: 4, key: 'guard' }
    case 'lowGuard': return { clip: c.crouchBlock, frame: 4, key: 'lowGuard' }
    case 'block': return at(f.onGround ? c.block : c.airBlock, Math.min(age, 6) + Math.max(0, age - 6) * .5)
    case 'parry': return at(c.parry, age * c.parry.len / Math.max(1, f.duration || c.parry.len))
    case 'hit':
      if (!f.onGround) return at(c.juggle, Math.max(0, Math.min(30, (1 - f.vy / JUMP_VY) * 15)), 'air')
      return at(f.combo % 2 ? c.hitMid : c.hitHigh, age * c.hitHigh.len / Math.max(1, f.duration || 20), 'hit' + f.combo)
    case 'launch':
      if (f.onGround && age > 2) return at(c.bounce, age, 'bounce')
      return { clip: c.juggle, frame: Math.max(0, Math.min(30, (1 - f.vy / JUMP_VY) * 15)), key: 'juggle:' + serial }
    case 'down': return at(c.down, Math.min(c.down.len, age))
    case 'rise': return at(c.rise, age * c.rise.len / Math.max(1, f.duration || c.rise.len))
    case 'stun': return { clip: c.stagger, frame: 6 + Math.sin(t * 5) * 4 + 4, key: 'stun:' + serial }
    case 'ko':
      if (!f.onGround) return { clip: c.juggle, frame: Math.max(0, Math.min(30, (1 - f.vy / JUMP_VY) * 15)), key: 'ko-air:' + serial }
      return at(c.ko, Math.min(c.ko.len, 18 + age * .7))
    case 'win': return at(c.win, age)
  }
  return { clip: c.stance, frame: t * 60, key: 'stance' }
}

/** Lecteur de clips avec fondu, appliqué à une figure. */
export class Player {
  private curKey = ''
  private from = new Map<string, number[]>()
  private now = new Map<string, number[]>()
  private out = new Map<string, number[]>()
  private blendT = 0
  private blendLen = 0
  private lastAction = ''
  private lastAge = 0
  serial = 0
  smear = 0
  constructor(public moves: MoveSet) {}
  /** Numéro de geste : change à chaque nouveau geste, même identique. */
  track(f: Readonly<FighterState>) {
    if (f.action !== this.lastAction || f.age < this.lastAge) this.serial++
    this.lastAction = f.action; this.lastAge = f.age
    return this.serial
  }
  play(shot: Shot, fig: Figure, steps: number, blend?: number) {
    if (shot.key !== this.curKey) {
      if (this.out.size) for (const [k, v] of this.out) this.from.set(k, [...v])
      this.blendLen = this.curKey ? (blend ?? shot.clip.blend ?? 4) : 0
      this.blendT = 0
      this.curKey = shot.key
    }
    sample(shot.clip, shot.frame, this.moves.base, this.now)
    if (this.blendLen > 0 && this.blendT < this.blendLen) {
      this.blendT += steps
      const k = Math.min(1, this.blendT / this.blendLen)
      // une vrille (360°) ne doit pas se dérouler pendant le fondu
      for (const [n, v] of this.from) {
        if (n === 'root' || n.startsWith('ik') || v.length !== 3) continue
        const t = this.now.get(n)
        if (t) for (let i = 0; i < 3; i++) v[i] = t[i] + ((((v[i] - t[i]) % 360) + 540) % 360 - 180)
      }
      mixDesc(this.from, this.now, k * k * (3 - 2 * k), this.out)
    } else {
      for (const [k, v] of this.now) {
        const o = this.out.get(k)
        if (o && o.length === v.length) for (let i = 0; i < v.length; i++) o[i] = v[i]
        else this.out.set(k, [...v])
      }
    }
    this.smear = (this.out.get('smear') ?? [0])[0]
    toPose(this.out, fig.pose, fig.skel)
  }
  reset() { this.curKey = ''; this.out.clear(); this.from.clear(); this.blendT = this.blendLen = 0 }
}
