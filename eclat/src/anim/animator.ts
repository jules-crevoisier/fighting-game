import { sample, mixDesc, toPose, type Clip } from './clip'
import type { MoveSet } from './library'
import type { Fighter } from '../sim/fight'
import type { Figure } from '../render/figure'

// Choisit le clip selon l'état du simulateur et l'âge du geste. Les gestes
// suivent l'horloge de la simulation : pendant le gel d'impact, la pose
// reste figée exactement sur l'image de contact.
export class Animator {
  private cur?: Clip
  private curKey = ''
  private from = new Map<string, number[]>()
  private now = new Map<string, number[]>()
  private out = new Map<string, number[]>()
  private blendT = 0
  private blendLen = 0
  /** Valeur de traînée (smear) courante pour les effets. */
  smear = 0
  constructor(public moves: MoveSet) {}

  /** Renvoie [clip, image] pour l'état courant. */
  pick(f: Fighter, alpha: number): [Clip, number, string] {
    const c = this.moves.clips
    const s = f.state
    const t = f.t + alpha
    switch (s) {
      case 'intro': return [c.intro, t, 'intro']
      case 'idle': return [c.stance, t + f.side * 17, 'stance']
      case 'walkF': return [c.walkF, t, 'walkF']
      case 'walkB': return [c.walkB, t, 'walkB']
      case 'crouch': return [c.crouch, t, 'crouch']
      case 'squat': return [c.squat, t, 'squat']
      case 'air': {
        const vy = f.vy, top = f.superJump ? .215 : .168
        return [c.jump, Math.max(0, Math.min(40, (1 - vy / top) * 20)), 'jump']
      }
      case 'land': return [c.land, t, 'land']
      case 'dash': return [c.dash, t, 'dash']
      case 'backdash': return [c.backdash, t, 'backdash']
      case 'attack': {
        const m = f.move!
        const clip = c[m.anim] ?? c.stance
        return [clip, f.mt + alpha, 'atk:' + m.id + ':' + f.serial]
      }
      case 'hit': return [f.react.high ? c.hitHigh : c.hitMid, t, 'hit' + f.combo]
      case 'crouchHit': return [c.crouchHit, t, 'chit' + f.combo]
      case 'block': return [c.block, t, 'block']
      case 'crouchBlock': return [c.crouchBlock, t, 'cblock']
      case 'airBlock': return [c.airBlock, t, 'ablock']
      case 'juggle': return [c.juggle, Math.max(0, Math.min(30, (1 - f.vy / .2) * 15)), 'juggle']
      case 'bounce': return [c.bounce, t, 'bounce']
      case 'down': return [c.down, t, 'down']
      case 'rise': return [c.rise, t, 'rise']
      case 'airRecover': return [c.airRecover, t, 'airRecover']
      case 'thrown': return [c.thrown, t, 'thrown']
      case 'parried': case 'stagger': return [c.stagger, t, 'stagger']
      case 'burst': return [c.burst, t, 'burst']
      case 'techThrow': return [c.techThrow, t, 'tech']
      case 'ko': return [c.ko, t, 'ko']
      case 'win': return [c.win, t, 'win']
      case 'lose': return [c.lose, t, 'lose']
    }
    return [c.stance, t, 'stance']
  }

  update(f: Fighter, fig: Figure, alpha: number, frozen: boolean) {
    const [clip, frame, key] = this.pick(f, frozen ? 0 : alpha)
    if (key !== this.curKey) {
      // fondu depuis la pose affichée
      if (this.out.size) for (const [k, v] of this.out) this.from.set(k, [...v])
      this.blendLen = this.cur ? (clip.blend ?? 4) : 0
      this.blendT = 0
      this.cur = clip
      this.curKey = key
    }
    sample(clip, frame, this.moves.base, this.now)
    if (this.blendLen > 0 && this.blendT < this.blendLen) {
      if (!frozen) this.blendT += 1
      const k = Math.min(1, this.blendT / this.blendLen)
      const e = k * k * (3 - 2 * k)
      mixDesc(this.from, this.now, e, this.out)
    } else {
      for (const [k, v] of this.now) { const o = this.out.get(k); if (o && o.length === v.length) for (let i = 0; i < v.length; i++) o[i] = v[i]; else this.out.set(k, [...v]) }
    }
    this.smear = (this.out.get('smear') ?? [0])[0]
    toPose(this.out, fig.pose, fig.skel)
  }
}
