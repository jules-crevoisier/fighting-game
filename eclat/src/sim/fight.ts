import {
  type Btn, type CharacterData, type Hit, type Input, type Move, type State, type Box,
  BUTTONS, GRAVITY, STAGE, MAX_GAP, HZ,
} from './types'

// Moteur de duel 1 contre 1 inspiré des jeux de combat « tag » modernes :
// enchaînements L → M → H, lanceur et super saut, jonglages avec décroissance,
// écrasement aérien avec rebond, parade, projection, Break et supers.

export type EventType =
  | 'hit' | 'block' | 'parry' | 'whiff' | 'land' | 'jump' | 'dash' | 'throw' | 'tech' | 'bounce'
  | 'down' | 'ko' | 'round' | 'fight' | 'super' | 'ultimate' | 'burst' | 'shot' | 'wall' | 'counter' | 'timeout' | 'cancel' | 'armor'
export interface FightEvent {
  type: EventType
  side: number
  x: number
  y: number
  weight: number
  dmg?: number
  move?: string
  combo?: number
  counter?: boolean
  dir?: number
}

export interface Projectile { side: number; x: number; y: number; vx: number; life: number; hit: Hit; anim: string; age: number; dead?: boolean }

const BUFFER = 6
const JUGGLE_LIMIT = 9

export class Fighter {
  x = 0; y = 0; vx = 0; vy = 0
  facing: 1 | -1 = 1
  hp: number
  meter = 0
  breakMeter = 1
  state: State = 'intro'
  t = 0 // images dans l'état
  move?: Move
  mt = 0 // image dans le coup
  hitMask = 0 // frappes déjà portées
  contact: '' | 'hit' | 'block' = ''
  stun = 0
  juggle = 0
  combo = 0 // compteur de coups subis (côté défenseur)
  comboDmg = 0
  bounced = false
  inv = 0
  armorHits = 0
  landing = 0
  air = false
  superJump = false
  counterable = false
  lockBy = -1
  spiked = false
  serial = 0
  throwing?: { victim: number; dmg: number; t: number; back: boolean }
  lockT = 0
  press: Record<Btn, number> = Object.fromEntries(BUTTONS.map(b => [b, 99])) as Record<Btn, number>
  held: Input = { x: 0, y: 0 }
  prev: Input = { x: 0, y: 0 }
  lastFwdTap = 99
  lastDown = 99
  wins = 0
  hitstopShake = 0
  /** Pour l'animation : dernier coup reçu (poids, hauteur). */
  react = { weight: 0, high: true, t: 0 }
  stats = { hits: 0, maxCombo: 0, dmg: 0, parries: 0, supers: 0 }
  constructor(public side: number, public data: CharacterData) { this.hp = data.hp }
  get actionable() {
    return ['idle', 'walkF', 'walkB', 'crouch', 'land'].includes(this.state) && this.landing === 0
  }
  get grounded() { return this.y <= 0 && !this.air }
  get crouching() { return this.state === 'crouch' || this.state === 'crouchBlock' || this.state === 'crouchHit' || !!this.move?.crouch }
  /** Boîte de vulnérabilité en coordonnées monde. */
  hurt(out: Box): Box {
    const w = this.data.width
    let h = this.data.height, y = this.y
    if (this.crouching) h *= .62
    if (this.state === 'down' || this.state === 'rise') h = .35
    if (this.air && this.state !== 'attack') { h *= .8; y += .2 }
    out.x = this.x - w; out.w = w * 2; out.y = y; out.h = h
    return out
  }
}

export interface FightOptions { p1: CharacterData; p2: CharacterData; rounds?: number; time?: number; training?: boolean }

export class Fight {
  f: [Fighter, Fighter]
  shots: Projectile[] = []
  events: FightEvent[] = []
  frame = 0
  hitstop = 0
  freeze = 0 // gel de super (mise en scène)
  freezeSide = -1
  timer: number
  round = 1
  phase: 'intro' | 'fight' | 'ko' | 'over' = 'intro'
  phaseT = 0
  winner = -1
  slowmo = 0
  constructor(public o: FightOptions) {
    this.f = [new Fighter(0, o.p1), new Fighter(1, o.p2)]
    this.timer = (o.time ?? 99) * HZ
    this.reset()
  }
  reset() {
    const [a, b] = this.f
    for (const f of this.f) {
      f.hp = f.data.hp; f.vx = f.vy = f.y = 0; f.air = false; f.move = undefined; f.state = 'intro'; f.t = 0
      f.stun = 0; f.juggle = 0; f.combo = 0; f.comboDmg = 0; f.inv = 0; f.lockBy = -1; f.landing = 0; f.breakMeter = 1
    }
    a.x = -1.3; b.x = 1.3; a.facing = 1; b.facing = -1
    this.shots = []
    this.phase = 'intro'; this.phaseT = 0
    this.timer = (this.o.time ?? 99) * HZ
    this.emit('round', 0, 0, 0, 0)
  }
  private emit(type: EventType, side: number, x: number, y: number, weight: number, extra: Partial<FightEvent> = {}) {
    this.events.push({ type, side, x, y, weight, ...extra })
  }

  step(inputs: [Input, Input]) {
    this.events.length = 0
    this.frame++
    const frozen = this.freeze > 0 || this.hitstop > 0
    for (let i = 0; i < 2; i++) this.read(this.f[i], inputs[i], frozen)
    if (this.freeze > 0) { this.freeze--; return }
    if (this.hitstop > 0) { this.hitstop--; return }
    this.phaseT++
    if (this.phase === 'intro') {
      for (const f of this.f) { f.t++ }
      if (this.phaseT >= 90) { this.phase = 'fight'; this.phaseT = 0; for (const f of this.f) this.set(f, 'idle'); this.emit('fight', 0, 0, 0, 0) }
      return
    }
    if (this.phase === 'fight' && !this.o.training) {
      this.timer--
      if (this.timer <= 0) { this.timeout(); }
    }
    for (const f of this.f) this.think(f)
    for (const f of this.f) this.physics(f)
    this.collide()
    this.hits()
    this.projectiles()
    this.faceUpdate()
    if (this.phase === 'ko' || this.phase === 'over') this.endPhase()
    if (this.o.training) for (const f of this.f) {
      if (f.hp <= 0) f.hp = 1
      if (f.combo === 0 && ['idle', 'crouch', 'walkF', 'walkB'].includes(f.state) && f.t > 40) { f.hp = Math.min(f.data.hp, f.hp + 25) }
      f.meter = Math.min(300, f.meter + .5)
    }
  }

  private read(f: Fighter, i: Input, frozen: boolean) {
    f.prev = f.held
    f.held = { ...i }
    for (const b of BUTTONS) {
      if (i[b] && !f.prev[b]) f.press[b] = 0
      else if (!frozen) f.press[b] = Math.min(99, f.press[b] + 1)
    }
    const fwd = i.x * f.facing
    const prevFwd = f.prev.x * f.facing
    if (fwd > 0 && prevFwd <= 0) {
      if (f.lastFwdTap < 12) f.press.dash = 0
      f.lastFwdTap = 0
    } else if (!frozen) f.lastFwdTap = Math.min(99, f.lastFwdTap + 1)
    if (i.y < 0) f.lastDown = 0
    else if (!frozen) f.lastDown = Math.min(99, f.lastDown + 1)
  }
  private pressed(f: Fighter, b: Btn, within = BUFFER) { return f.press[b] < within }
  private consume(f: Fighter, ...bs: Btn[]) { for (const b of bs) f.press[b] = 99 }
  private dir(f: Fighter) {
    const fwd = f.held.x * f.facing
    return { fwd, down: f.held.y < 0, up: f.held.y > 0 }
  }

  private set(f: Fighter, s: State) { f.state = s; f.t = 0 }

  private start(f: Fighter, id: string) {
    const m = f.data.moves[id]
    if (!m) return false
    if (m.cost && f.meter < m.cost) return false
    if (m.cost) f.meter -= m.cost
    f.move = m; f.mt = 0; f.hitMask = 0; f.contact = ''; f.serial++
    f.armorHits = 0
    this.set(f, 'attack')
    if (!m.air) { f.vx = 0 }
    if (m.kind === 'super' || m.kind === 'ultimate') {
      this.freeze = m.cinematic ?? 20; this.freezeSide = f.side
      f.stats.supers++
      this.emit(m.kind === 'super' ? 'super' : 'ultimate', f.side, f.x, f.y + 1, 3, { move: m.id })
    }
    if (m.kind === 'special') this.emit('cancel', f.side, f.x, f.y + 1, 1, { move: m.id })
    return true
  }

  /** Décode les commandes en tenant compte de l'état. Renvoie l'identifiant du coup. */
  private command(f: Fighter, air: boolean): string | undefined {
    const d = this.dir(f)
    const both = (a: Btn, b: Btn) => this.pressed(f, a) && this.pressed(f, b) && (f.press[a] < 3 || f.press[b] < 3)
    if (!air) {
      if (this.pressed(f, 'super') || both('S1', 'S2')) {
        const ult = (d.down || f.lastDown < 8) && f.meter >= 200
        this.consume(f, 'super', 'S1', 'S2')
        if (ult) return 'ultimate'
        if (f.meter >= 100) return 'super'
        return undefined
      }
      if (this.pressed(f, 'throw') || both('L', 'M')) { this.consume(f, 'throw', 'L', 'M'); return 'throw' }
      if (this.pressed(f, 'parry') || both('M', 'H')) { this.consume(f, 'parry', 'M', 'H'); return 'parry' }
    }
    for (const b of ['S1', 'S2', 'H', 'M', 'L'] as Btn[]) {
      if (!this.pressed(f, b)) continue
      for (const row of f.data.table) {
        if (row.btn !== b) continue
        if (!!row.air !== air) continue
        if (row.dir === 'down' && !d.down) continue
        if (row.dir === 'fwd' && !(d.fwd > 0 && !d.down)) continue
        if (row.dir === 'back' && !(d.fwd < 0)) continue
        this.consume(f, b)
        return row.move
      }
    }
    return undefined
  }

  private think(f: Fighter) {
    const o = this.f[1 - f.side]
    f.t++
    if (f.inv > 0) f.inv--
    if (this.phase !== 'fight') {
      if (f.state === 'attack') this.runMove(f, o)
      if (this.phase === 'ko' && f.hp > 0 && f.grounded && f.state !== 'attack' && this.phaseT > 50 && f.state !== 'win') this.set(f, 'win')
      if (f.state === 'idle' || f.state === 'walkF' || f.state === 'walkB' || f.state === 'crouch') f.vx = 0
      this.recover(f)
      return
    }
    if (f.lockBy >= 0) return
    if (f.landing > 0) { f.landing--; if (f.landing === 0 && f.state === 'land') this.set(f, 'idle') }
    // Break : sortie de combo
    if ((f.state === 'hit' || f.state === 'crouchHit' || f.state === 'juggle' || f.state === 'block' || f.state === 'crouchBlock') && f.breakMeter >= 1 && f.combo >= 2 &&
      (this.pressed(f, 'super', 3) || (this.pressed(f, 'S1', 3) && this.pressed(f, 'S2', 3)))) {
      this.consume(f, 'super', 'S1', 'S2')
      f.breakMeter = 0
      this.set(f, 'burst'); f.inv = 40; f.stun = 0; f.vx = 0; f.vy = f.air ? .02 : 0
      this.hitstop = 14
      this.emit('burst', f.side, f.x, f.y + 1, 3)
      const d = Math.abs(o.x - f.x)
      if (d < 2.2 && o.lockBy < 0) this.knock(o, f, { vx: .14, vy: .14 })
      return
    }
    switch (f.state) {
      case 'attack': this.runMove(f, o); return
      case 'squat':
        if (f.t >= f.data.jump.squat) this.takeoff(f)
        return
      case 'dash':
        f.vx = f.facing * f.data.dash.speed * (f.t < 4 ? 1 : Math.max(.15, 1 - (f.t - 4) / f.data.dash.len))
        if (f.t >= f.data.dash.len) this.set(f, 'idle')
        else if (f.t > 5) { const c = this.command(f, false); if (c) { this.start(f, c); return } }
        if (f.t > 3 && this.dir(f).up) { this.set(f, 'squat'); f.vx *= .5 }
        return
      case 'backdash':
        f.vx = -f.facing * f.data.backdash.speed * Math.max(0, 1 - f.t / f.data.backdash.len)
        if (f.t >= f.data.backdash.len) this.set(f, 'idle')
        return
      case 'hit': case 'crouchHit': case 'block': case 'crouchBlock': case 'airBlock': case 'parried': case 'stagger':
        f.stun--
        f.vx *= .82
        if (f.stun <= 0) {
          if (f.state === 'airBlock') { this.set(f, 'air'); return }
          this.endCombo(f)
          this.set(f, f.state === 'crouchHit' || f.state === 'crouchBlock' ? 'crouch' : 'idle')
        }
        return
      case 'juggle': case 'bounce':
        f.stun--
        if (f.stun <= 0 && f.vy < .05 && !f.bounced && f.juggle < JUGGLE_LIMIT + 4) { this.set(f, 'airRecover'); f.inv = 20; f.vy = .09; f.vx = -f.facing * .04; this.endCombo(f) }
        else if (f.stun <= 0 && f.vy < .05 && f.combo > 0 && (f.bounced || f.juggle >= JUGGLE_LIMIT + 4)) { this.set(f, 'airRecover'); f.inv = 20; f.vy = .09; f.vx = -f.facing * .04; this.endCombo(f) }
        return
      case 'down':
        f.vx *= .8
        if (f.t >= 40) { this.set(f, 'rise'); f.inv = 26; this.endCombo(f) }
        return
      case 'rise':
        if (f.t >= 26) this.set(f, 'idle')
        return
      case 'airRecover':
        return
      case 'thrown':
        return
      case 'burst':
        if (f.t >= 34) this.set(f, f.air ? 'air' : 'idle')
        return
      case 'techThrow':
        f.vx *= .85
        if (f.t >= 20) this.set(f, 'idle')
        return
      case 'land':
        if (f.landing <= 0 && f.t >= 3) this.set(f, 'idle')
        else return
        break
      case 'air': {
        const c = this.command(f, true)
        if (c && f.y > .35) { this.start(f, c); return }
        return
      }
      case 'ko': case 'win': case 'lose': return
    }
    if (!f.actionable) return
    // ---------- neutre ----------
    const c = this.command(f, false)
    if (c) { this.start(f, c); return }
    const d = this.dir(f)
    if (this.pressed(f, 'dash')) {
      this.consume(f, 'dash')
      if (d.fwd < 0) { this.set(f, 'backdash'); f.inv = f.data.backdash.invuln; this.emit('dash', f.side, f.x, 0, 0, { dir: -1 }) }
      else { this.set(f, 'dash'); this.emit('dash', f.side, f.x, 0, 0, { dir: 1 }) }
      return
    }
    if (d.up) {
      f.superJump = f.lastDown < 10
      this.set(f, 'squat'); f.vx = 0
      return
    }
    if (d.down) { if (f.state !== 'crouch') this.set(f, 'crouch'); f.vx = 0; return }
    if (d.fwd > 0) { if (f.state !== 'walkF') this.set(f, 'walkF'); f.vx = f.facing * f.data.walkF; return }
    if (d.fwd < 0) { if (f.state !== 'walkB') this.set(f, 'walkB'); f.vx = -f.facing * f.data.walkB; return }
    if (f.state !== 'idle') this.set(f, 'idle')
    f.vx = 0
  }

  private takeoff(f: Fighter, superJump = f.superJump, dirOverride?: number) {
    const d = dirOverride ?? Math.sign(this.dir(f).fwd)
    f.vy = superJump ? f.data.jump.superVy : f.data.jump.vy
    f.vx = d * f.facing * f.data.jump.vx * (superJump ? 1.15 : 1)
    f.air = true; f.y = .001
    this.set(f, 'air')
    this.emit('jump', f.side, f.x, 0, superJump ? 1 : 0)
  }

  private runMove(f: Fighter, o: Fighter) {
    const m = f.move!
    f.mt++
    // déplacement propre
    if (m.move) {
      let cur: [number, number, number?] | undefined
      for (const k of m.move) if (f.mt >= k[0]) cur = k
      if (cur) {
        f.vx = cur[1] * f.facing
        if (cur[2] !== undefined && m.air) f.vy = cur[2]
      }
    } else if (!m.air) f.vx *= .7
    // super armure / invulnérabilité
    if (m.invuln && f.mt >= m.invuln[0] && f.mt <= m.invuln[1]) f.inv = Math.max(f.inv, 1)
    // projectile
    if (m.shot && f.mt === m.shot.at) {
      this.shots.push({ side: f.side, x: f.x + f.facing * .6, y: f.y, vx: f.facing * m.shot.speed, life: m.shot.life, hit: m.shot.hit, anim: m.shot.anim, age: 0 })
      this.emit('shot', f.side, f.x + f.facing * .6, f.y + .5, 1)
    }
    // amélioration d'entrée : L puis M dans les 2 images = projection, etc.
    if (f.mt <= 2 && m.kind === 'normal' && !m.air) {
      const c = this.command(f, false)
      if (c === 'throw' || c === 'parry' || c === 'super' || c === 'ultimate') { this.start(f, c); return }
      if (c) { // remettre le bouton dans le tampon s'il ne s'agit pas d'une combinaison
        const row = f.data.table.find(r => r.move === c)
        if (row) f.press[row.btn] = 1
      }
    }
    // annulations sur contact
    if (f.contact) {
      const canChain = m.cancel?.includes('chain')
      const canSpecial = m.cancel?.includes('special')
      const canSuper = m.cancel?.includes('super')
      if (m.jumpCancel && f.contact === 'hit' && this.dir(f).up && f.mt > (m.hits[0]?.at ?? 0)) {
        f.move = undefined
        this.takeoff(f, true, 1)
        // le super saut suit la cible
        f.vx = f.facing * .05
        this.emit('cancel', f.side, f.x, f.y, 0, { move: 'jc' })
        return
      }
      const c = this.command(f, m.air ?? false)
      if (c) {
        const n = f.data.moves[c]
        let ok = false
        if (n.kind === 'normal' && canChain && n.air === m.air) {
          ok = (n.rank ?? 0) > (m.rank ?? 0) || (m.id === 'L' && c === 'L')
          if (m.id === 'L' && c === 'L') { this.start(f, 'L2'); return }
        }
        if (n.kind === 'special' && canSpecial) ok = true
        if ((n.kind === 'super' || n.kind === 'ultimate') && canSuper) ok = true
        if (ok && this.start(f, c)) return
        // garder l'entrée pour le prochain coup
        const row = f.data.table.find(r => r.move === c)
        if (row && !ok) f.press[row.btn] = 2
      }
    }
    // parade active
    if (m.kind === 'parry') { if (f.mt >= m.total) this.finishMove(f) ; return }
    if (f.mt >= m.total) this.finishMove(f)
    void o
  }

  private finishMove(f: Fighter) {
    const m = f.move!
    if (!f.contact && m.hits.length && m.kind !== 'throw') this.emit('whiff', f.side, f.x, f.y, 0, { move: m.id })
    f.move = undefined
    if (f.air) this.set(f, 'air')
    else this.set(f, m.crouch && this.dir(f).down ? 'crouch' : 'idle')
  }

  private physics(f: Fighter) {
    if (f.lockBy >= 0) return
    if (f.state === 'thrown') return
    const scale = f.state === 'juggle' || f.state === 'bounce' ? 1 + Math.min(.6, f.juggle * .045) : 1
    if (f.air) {
      // pas de gravité pendant certains coups (S2 en suspension courte)
      let g = GRAVITY * scale
      if (f.state === 'attack' && f.move?.air && f.move.move?.some(k => k[2] !== undefined && f.mt >= k[0])) g = 0
      f.vy -= g
      f.x += f.vx; f.y += f.vy
      if (f.y <= 0) {
        f.y = 0
        this.landOn(f)
      }
    } else {
      f.x += f.vx
      if (f.state === 'attack' && f.move && f.move.id !== 'S2') { /* rien */ }
    }
  }

  private landOn(f: Fighter) {
    f.air = false
    const st = f.state
    if (st === 'juggle' || st === 'bounce') {
      if (f.vy < -.13 && !f.bounced && f.react.weight >= 2 && f.spiked) {
        f.bounced = true; f.air = true; f.y = .001; f.vy = .13; f.vx *= .5
        this.set(f, 'bounce'); f.stun = Math.max(f.stun, 26)
        this.emit('bounce', f.side, f.x, 0, 2)
        f.spiked = false
        return
      }
      f.vy = 0; f.vx *= .3
      this.set(f, 'down')
      this.emit('down', f.side, f.x, 0, 2)
      if (f.hp <= 0) this.set(f, 'ko')
      return
    }
    if (st === 'ko') { f.vy = 0; f.vx *= .3; return }
    f.vy = 0
    if (st === 'attack' && f.move?.air) {
      f.landing = f.move.landing ?? 4
      f.move = undefined
      this.set(f, 'land')
    } else if (st === 'airRecover' || st === 'air' || st === 'burst' || st === 'airBlock') {
      this.set(f, 'land'); f.landing = 3
    }
    f.vx = 0
    this.emit('land', f.side, f.x, 0, 0)
  }

  private collide() {
    const [a, b] = this.f
    // poussée mutuelle (pas en l'air au-dessus)
    const w = a.data.width + b.data.width
    const dx = b.x - a.x
    const overlapY = Math.abs(a.y - b.y) < 1.3
    if (Math.abs(dx) < w && overlapY && a.lockBy < 0 && b.lockBy < 0 && a.state !== 'down' && b.state !== 'down') {
      const push = (w - Math.abs(dx)) / 2
      const s = dx === 0 ? (a.facing > 0 ? 1 : -1) : Math.sign(dx)
      a.x -= s * push; b.x += s * push
    }
    for (const f of this.f) f.x = Math.max(-STAGE, Math.min(STAGE, f.x))
    // écart caméra
    const gap = b.x - a.x
    if (Math.abs(gap) > MAX_GAP) {
      const ex = (Math.abs(gap) - MAX_GAP) / 2 * Math.sign(gap)
      a.x += ex; b.x -= ex
    }
    // repousse les bords : si coincé au mur, l'attaquant recule
    for (const f of this.f) {
      const o = this.f[1 - f.side]
      if ((f.state === 'hit' || f.state === 'block' || f.state === 'crouchBlock' || f.state === 'crouchHit') && Math.abs(f.x) >= STAGE - .001 && f.vx * Math.sign(f.x) > 0) {
        o.x -= f.vx * .9
        f.vx = 0
      }
    }
  }

  private faceUpdate() {
    const [a, b] = this.f
    for (const f of this.f) {
      const o = f === a ? b : a
      if (!f.actionable && f.state !== 'squat') continue
      const want = o.x >= f.x ? 1 : -1
      if (want !== f.facing && Math.abs(o.x - f.x) > .05) f.facing = want as 1 | -1
    }
  }

  private hits() {
    const results: [Fighter, Fighter, Hit, number][] = []
    for (const f of this.f) {
      const o = this.f[1 - f.side]
      if (f.state !== 'attack' || !f.move) continue
      const m = f.move
      m.hits.forEach((h, i) => {
        if (f.hitMask & (1 << i)) return
        if (f.mt < h.at || f.mt >= h.at + h.len) return
        if (!this.overlap(f, h.box, o)) return
        results.push([f, o, h, i])
      })
    }
    // échange simultané : chaque coup est appliqué
    for (const [f, o, h, i] of results) {
      f.hitMask |= 1 << i
      this.apply(f, o, h, f.move!)
    }
  }

  private overlap(f: Fighter, b: Box, o: Fighter) {
    const x0 = f.facing > 0 ? f.x + b.x : f.x - b.x - b.w
    const box = { x: x0, y: f.y + b.y, w: b.w, h: b.h }
    const hb = o.hurt({ x: 0, y: 0, w: 0, h: 0 })
    return box.x < hb.x + hb.w && box.x + box.w > hb.x && box.y < hb.y + hb.h && box.y + box.h > hb.y
  }

  private blocking(o: Fighter, attacker: Fighter, h: Hit) {
    if (h.guard === 'unblockable' || h.guard === 'throw') return false
    const canAct = o.actionable || o.state === 'block' || o.state === 'crouchBlock' || o.state === 'airBlock' || (o.state === 'air')
    if (!canAct) return false
    const towards = Math.sign(attacker.x - o.x) || o.facing
    const holdBack = o.held.x !== 0 && Math.sign(o.held.x) === -towards
    if (!holdBack) return false
    if (o.air) return true
    const crouch = o.held.y < 0
    if (h.guard === 'low' && !crouch) return false
    if (h.guard === 'high' && crouch) return false
    return true
  }

  private apply(f: Fighter, o: Fighter, h: Hit, m: Move) {
    const ex = (f.x + o.x) / 2 + f.facing * .1
    const ey = Math.min(f.y + h.box.y + h.box.h * .5, o.y + (o.crouching ? .8 : 1.25))
    // invulnérabilité / chute
    if (o.inv > 0 || o.state === 'down' || o.state === 'rise' || o.state === 'airRecover' || o.lockBy >= 0) return
    // projection
    if (h.guard === 'throw') {
      if (o.air || o.state === 'hit' || o.state === 'block' || o.state === 'crouchHit' || o.state === 'crouchBlock' || o.state === 'juggle' || o.state === 'thrown') return
      // échappement
      if (o.state === 'attack' && o.move?.kind === 'throw' && o.mt < 8) { this.tech(f, o); return }
      o.lockBy = f.side; o.lockT = 0
      this.set(o, 'thrown')
      f.move = { ...m, total: 46 }
      this.emit('throw', f.side, ex, ey, 2)
      f.throwing = { victim: o.side, dmg: h.dmg, t: 0, back: this.dir(f).fwd < 0 }
      return
    }
    // parade
    if (o.state === 'attack' && o.move?.kind === 'parry' && o.mt >= 2 && o.mt <= 12) {
      o.stats.parries++
      this.hitstop = 20
      f.move = undefined
      this.set(f, 'parried'); f.stun = 32; f.vx = -f.facing * .04
      o.move = undefined; this.set(o, 'idle')
      o.meter = Math.min(300, o.meter + 25)
      this.emit('parry', o.side, ex, ey, 3)
      return
    }
    f.contact = this.blocking(o, f, h) ? 'block' : 'hit'
    if (f.contact === 'block') {
      const st = o.air ? 'airBlock' : o.held.y < 0 ? 'crouchBlock' : 'block'
      this.set(o, st)
      o.stun = h.blockstun
      o.vx = f.facing * h.push * 1.1
      const chip = Math.round((m.kind === 'special' || m.kind === 'super' ? h.dmg * .12 : 0))
      if (chip && o.hp - chip > 0) o.hp -= chip
      f.meter = Math.min(300, f.meter + (h.meter ?? 5) * .5)
      o.meter = Math.min(300, o.meter + (h.meter ?? 5) * .4)
      this.hitstop = Math.round(h.hitstop * .75)
      this.emit('block', f.side, ex, ey, h.weight, { move: m.id })
      return
    }
    // armure
    if (o.state === 'attack' && o.move?.armor && o.mt >= o.move.armor[0] && o.mt <= o.move.armor[1] && o.armorHits === 0) {
      o.armorHits++
      o.hp -= Math.round(h.dmg * .5)
      this.hitstop = h.hitstop
      this.emit('armor', o.side, ex, ey, h.weight)
      return
    }
    // touché
    const counter = o.state === 'attack' && !!o.move && o.mt < (o.move.hits[0]?.at ?? o.move.total) + 2 && o.move.kind !== 'parry'
    const punish = o.state === 'attack' && !!o.move && o.mt >= (o.move.hits[0]?.at ?? 0) + (o.move.hits[0]?.len ?? 0)
    o.combo++
    const n = o.combo
    let scale = n <= 2 ? 1 : Math.max(m.kind === 'super' || m.kind === 'ultimate' ? .5 : .3, Math.pow(.88, n - 2))
    if (counter) scale *= 1.15
    const dmg = Math.max(1, Math.round(h.dmg * scale))
    o.hp = Math.max(0, o.hp - dmg)
    o.comboDmg += dmg
    f.stats.hits++; f.stats.dmg += dmg
    f.stats.maxCombo = Math.max(f.stats.maxCombo, n)
    f.meter = Math.min(300, f.meter + (h.meter ?? 8))
    o.meter = Math.min(300, o.meter + (h.meter ?? 8) * .5)
    o.breakMeter = Math.min(1, o.breakMeter + dmg / 4000)
    o.move = undefined
    o.react = { weight: h.weight, high: (h.box.y + h.box.h * .5) > .8, t: 0 }
    const decay = Math.max(.4, 1 - (n - 1) * .04)
    this.hitstop = h.hitstop + (counter ? 4 : 0)
    o.hitstopShake = this.hitstop
    if (o.air || h.launch) {
      const v = (o.air ? h.air : h.launch) ?? h.air ?? [.03, .1]
      o.air = true; o.y = Math.max(o.y, .001)
      o.vx = f.facing * v[0]; o.vy = v[1] * (o.air && !h.launch ? Math.max(.6, 1 - o.juggle * .03) : 1)
      o.juggle += h.juggle ?? 1
      this.set(o, 'juggle')
      o.stun = Math.round(h.hitstun * decay) + (counter ? 8 : 0)
      o.spiked = !!h.spike
      if (h.spike) o.react.weight = 2
    } else if (h.knockdown && !o.air) {
      o.air = true; o.y = .001; o.vy = .1; o.vx = f.facing * .06
      this.set(o, 'juggle'); o.stun = 999; o.bounced = true
    } else {
      this.set(o, o.crouching || o.held.y < 0 ? 'crouchHit' : 'hit')
      o.stun = Math.round(h.hitstun * decay) + (counter ? 6 : 0)
      o.vx = f.facing * h.push
    }
    if (h.knockdown && o.air) { o.bounced = true; o.stun = Math.max(o.stun, 60) }
    this.emit('hit', f.side, ex, ey, h.weight, { dmg, move: m.id, combo: n, counter: counter || punish })
    if (counter) this.emit('counter', f.side, ex, ey, h.weight)
    if (o.hp <= 0) this.ko(o, f)
  }

  private tech(a: Fighter, b: Fighter) {
    for (const f of [a, b]) {
      f.move = undefined; this.set(f, 'techThrow'); f.vx = (f === a ? -1 : 1) * a.facing * .09
    }
    this.hitstop = 10
    this.emit('tech', a.side, (a.x + b.x) / 2, 1.1, 1)
  }

  private knock(o: Fighter, from: Fighter, v: { vx: number; vy: number }) {
    o.move = undefined
    o.air = true; o.y = Math.max(.001, o.y)
    o.vx = from.facing * v.vx; o.vy = v.vy
    this.set(o, 'juggle'); o.stun = 40; o.bounced = true
    o.combo = Math.max(o.combo, 1)
  }

  private endCombo(f: Fighter) {
    f.combo = 0; f.comboDmg = 0; f.juggle = 0; f.bounced = false; f.spiked = false
  }

  /** Projections et verrous (prises, ultime). */
  private recover(f: Fighter) { void f }

  private projectiles() {
    for (const s of this.shots) {
      s.x += s.vx; s.age++; s.life--
      const o = this.f[1 - s.side]
      if (Math.abs(s.x) > STAGE + 1 || s.life <= 0) s.dead = true
      if (s.dead) continue
      // collisions entre projectiles
      for (const t of this.shots) if (t !== s && t.side !== s.side && !t.dead && Math.abs(t.x - s.x) < .4) { s.dead = t.dead = true; this.emit('hit', s.side, s.x, .6, 1, { move: 'clash' }) }
      if (s.dead) continue
      const hb = o.hurt({ x: 0, y: 0, w: 0, h: 0 })
      const bx = s.x + s.hit.box.x, by = s.y + s.hit.box.y
      if (bx < hb.x + hb.w && bx + s.hit.box.w > hb.x && by < hb.y + hb.h && by + s.hit.box.h > hb.y) {
        if (o.inv > 0 || o.state === 'down' || o.state === 'rise') continue
        s.dead = true
        const f = this.f[s.side]
        const saved = f.facing
        f.facing = (s.vx > 0 ? 1 : -1)
        this.apply(f, o, s.hit, { id: 'shot', anim: '', kind: 'special', total: 0, hits: [] })
        f.facing = saved
      }
    }
    this.shots = this.shots.filter(s => !s.dead)
    // prises en cours
    for (const f of this.f) {
      const th = f.throwing
      if (!th) continue
      const o = this.f[th.victim]
      th.t++
      // la victime suit l'attaquant
      const k = Math.min(1, th.t / 14)
      o.x = f.x + f.facing * (.55 - .2 * k)
      o.y = .3 * Math.sin(Math.min(1, th.t / 24) * Math.PI)
      if (th.t === 24) {
        o.lockBy = -1
        o.hp = Math.max(0, o.hp - th.dmg)
        o.combo = 1; o.comboDmg = th.dmg
        f.stats.dmg += th.dmg
        const dir = th.back ? -1 : 1
        o.air = true; o.y = .5; o.vy = .1; o.vx = f.facing * dir * .09
        this.set(o, 'juggle'); o.stun = 999; o.bounced = true
        o.react = { weight: 2, high: true, t: 0 }
        this.hitstop = 12
        this.emit('hit', f.side, o.x, .8, 2, { dmg: th.dmg, move: 'throw', combo: 1 })
        if (th.back) f.facing = (f.facing * -1) as 1 | -1
        f.throwing = undefined
        if (o.hp <= 0) this.ko(o, f)
      }
    }
  }

  private ko(o: Fighter, f: Fighter) {
    if (this.phase !== 'fight') return
    this.phase = 'ko'; this.phaseT = 0
    this.winner = f.side
    f.wins++
    o.state = o.air ? 'juggle' : 'juggle'
    if (!o.air) { o.air = true; o.y = .001; o.vy = .14; o.vx = f.facing * .07 }
    o.stun = 999; o.bounced = true
    this.slowmo = 70
    this.hitstop = 30
    this.emit('ko', f.side, o.x, 1, 3)
  }

  private timeout() {
    if (this.phase !== 'fight') return
    const [a, b] = this.f
    const w = a.hp / a.data.hp > b.hp / b.data.hp ? 0 : b.hp / b.data.hp > a.hp / a.data.hp ? 1 : -1
    this.phase = 'ko'; this.phaseT = 0; this.winner = w
    if (w === 0 || w === 1) this.f[w].wins++
    this.emit('timeout', Math.max(0, w), 0, 1, 2)
  }

  private endPhase() {
    if (this.phase === 'ko') {
      const loser = this.winner >= 0 ? this.f[1 - this.winner] : undefined
      if (loser && loser.hp <= 0 && loser.state === 'down') loser.state = 'ko'
      if (this.phaseT === 60 && this.winner >= 0) { const w = this.f[this.winner]; if (w.state !== 'attack') this.set(w, 'win') }
      if (this.phaseT > 170) {
        const need = Math.ceil((this.o.rounds ?? 3) / 2)
        if (this.f.some(f => f.wins >= need)) { this.phase = 'over'; this.phaseT = 0; this.emit('round', -1, 0, 0, 0) }
        else { this.round++; this.reset() }
      }
    }
  }
}

