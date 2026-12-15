import type { Fight, Fighter } from './fight'
import type { Input, Btn } from './types'

// Adversaire géré par l'ordinateur. Il lit l'état comme un joueur (avec un
// temps de réaction), enchaîne de vrais combos quand il touche et varie
// son approche. Trois niveaux : 0 Novice, 1 Rival, 2 Champion.

interface Plan { at: number; input: Input }

export class AI {
  private plan: Plan[] = []
  private t = 0
  private seed: number
  private hold: Input = { x: 0, y: 0 }
  private mood = 0 // >0 agressif, <0 prudent
  private nextThink = 0
  constructor(public side: number, public level: 0 | 1 | 2 = 1, seed = 7) { this.seed = seed }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }

  private queue(delay: number, input: Input) { this.plan.push({ at: this.t + delay, input }) }
  private press(delay: number, btn: Btn, x = 0, y = 0) {
    this.queue(delay, { x: x as -1 | 0 | 1, y: y as -1 | 0 | 1, [btn]: true })
  }

  step(fight: Fight): Input {
    this.t++
    const me = fight.f[this.side], op = fight.f[1 - this.side]
    const fwd = me.facing as 1 | -1
    const due = this.plan.filter(p => p.at <= this.t)
    this.plan = this.plan.filter(p => p.at > this.t)
    if (fight.phase !== 'fight') { this.plan = []; return { x: 0, y: 0 } }
    const react = [20, 13, 8][this.level]
    const d = Math.abs(op.x - me.x)
    // ---------- combos : suite logique sur contact ----------
    if (me.state === 'attack' && me.move && me.contact === 'hit' && this.plan.length === 0) {
      const id = me.move.id
      const skill = [.35, .75, .97][this.level]
      if (this.rnd() < skill) {
        const next: Record<string, [Btn, number, number] | 'jc'> = {
          L: ['L', 0, 0], L2: ['M', 0, 0], '2L': ['M', 0, -1], M: ['H', 0, 0], '2M': ['H', 0, 0], H: ['H', 0, -1],
          '2H': 'jc', jL: ['M', 0, 0], jM: ['H', 0, 0], jH: ['S1', 0, 0], '6M': ['S1', 0, 0],
        }
        const n = next[id]
        if (n === 'jc') { this.queue(1, { x: fwd, y: 1 }); this.queue(2, { x: fwd, y: 1 }); this.queue(3, { x: fwd, y: 1 }); this.queue(12, { x: 0, y: 0, L: true }) }
        else if (n) {
          // super en fin de chaîne si la jauge le permet
          if ((id === 'H' || id === 'S1') && me.meter >= 100 && this.rnd() < .5 + this.level * .2) this.press(2, 'super')
          else this.press(2, n[0], n[1] * fwd, n[2])
        }
        if (id === 'H' && me.meter < 100 && this.rnd() < .25) { this.plan = []; this.press(2, 'S1') }
      }
    }
    // poursuite aérienne après super saut
    if (me.state === 'air' && op.state === 'juggle' && this.plan.length === 0 && Math.abs(op.y - me.y) < 1 && d < 1.3) this.press(1, 'L')
    // ---------- défense ----------
    const threat = (op.state === 'attack' && op.move && op.move.hits.length && op.mt >= react - 6) || fight.shots.some(s => s.side !== this.side && Math.abs(s.x - me.x) < 2.5)
    if (me.actionable || me.state === 'block' || me.state === 'crouchBlock') {
      if (threat && d < 2.6) {
        const skill = [.35, .7, .92][this.level]
        if (this.rnd() < skill || me.state === 'block' || me.state === 'crouchBlock') {
          const low = op.move?.hits.some(h => h.guard === 'low') || fight.shots.some(s => s.side !== this.side && s.hit.guard === 'low')
          const high = op.move?.hits.some(h => h.guard === 'high') || op.air
          this.hold = { x: (-fwd) as -1 | 1, y: low && !high ? -1 : 0 }
          if (this.level === 2 && op.move?.kind === 'normal' && this.rnd() < .04) this.press(0, 'parry')
          return this.out(due)
        }
      }
      // anti-aérien
      if (op.air && op.vy < .05 && d < 1.6 && op.y > .4 && op.state === 'air' && this.rnd() < [.04, .14, .3][this.level]) {
        this.press(0, this.rnd() < .6 ? 'H' : 'S2', 0, this.rnd() < .6 ? -1 : 0)
      }
      // punition
      if (op.state === 'attack' && op.move && op.mt > (op.move.hits[0]?.at ?? 0) + 4 && op.move.total - op.mt > 10 && d < 1.3 && this.rnd() < [.05, .2, .45][this.level]) this.press(0, 'L')
      if ((op.state === 'parried' || op.state === 'stagger') && d < 1.4) this.press(0, 'M')
    }
    // ---------- neutre ----------
    if (this.t >= this.nextThink && me.actionable && this.plan.length === 0) {
      this.nextThink = this.t + 8 + Math.floor(this.rnd() * [30, 20, 14][this.level])
      this.mood += (this.rnd() - .45) * .6
      this.mood = Math.max(-1, Math.min(1, this.mood))
      const r = this.rnd()
      if (d > 3) {
        if (r < .2) this.press(0, 'S1', 0, -1) // projectile
        else if (r < .45) this.press(0, 'dash', fwd)
        else this.hold = { x: fwd, y: 0 }
      } else if (d > 1.6) {
        if (r < .25) this.hold = { x: fwd, y: 0 }
        else if (r < .4) { this.press(0, 'dash', fwd); if (this.rnd() < .5) this.press(9, 'M') }
        else if (r < .52) { this.queue(0, { x: fwd, y: 1 }); this.queue(16, { x: 0, y: 0, H: true }) }
        else if (r < .62) this.hold = { x: (-fwd) as -1 | 1, y: 0 }
        else if (r < .7) this.press(0, 'S1', 0, -1)
        else this.hold = { x: this.mood > 0 ? fwd : 0, y: 0 }
      } else {
        if (r < .22) this.press(0, 'L')
        else if (r < .34) this.press(0, 'L', 0, -1)
        else if (r < .44) this.press(0, 'M', 0, -1)
        else if (r < .52) this.press(0, 'throw')
        else if (r < .58) this.press(0, 'M', fwd, 0)
        else if (r < .66) this.press(0, 'dash', (-fwd) as -1 | 1)
        else if (r < .74) this.press(0, 'S2')
        else this.hold = { x: (this.mood > 0 ? 0 : -fwd) as -1 | 0 | 1, y: this.rnd() < .3 ? -1 : 0 }
      }
      if (me.meter >= 200 && d < 1.6 && this.rnd() < .08 * this.level) this.queue(0, { x: 0, y: -1, super: true })
    }
    // Break quand le combo dure
    if (me.combo >= 5 && me.breakMeter >= 1 && this.rnd() < [0, .02, .06][this.level]) this.press(0, 'super')
    return this.out(due)
  }

  private out(due: Plan[]): Input {
    const i: Input = { ...this.hold }
    for (const p of due) Object.assign(i, p.input)
    return i
  }
}
