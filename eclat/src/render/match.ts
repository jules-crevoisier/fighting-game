import * as T from 'three'
import { Figure } from './figure'
import { Stage, type StageDef } from './stage'
import { FX, Trail } from './fx'
import { Animator } from '../anim/animator'
import { movesOf } from '../anim/moves'
import { Fight, type FightEvent } from '../sim/fight'
import { HZ, type Input } from '../sim/types'
import type { CharacterSpec } from '../char/build'
import { dataOf } from '../sim/roster'
import { B } from '../anim/rig'

// Mise en scène d'un duel : simulation à pas fixe, animation interpolée,
// caméra dirigée, effets d'impact et retour sensoriel.

export interface MatchOptions {
  p1: CharacterSpec; p2: CharacterSpec
  pal1?: number; pal2?: number
  stage: StageDef
  rounds?: number
  training?: boolean
}

const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(0,0,0,.75)'); grd.addColorStop(.6, 'rgba(0,0,0,.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
})()

export class Match {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(30, 1, .1, 120)
  fight: Fight
  figs: [Figure, Figure]
  anims: [Animator, Animator]
  stage: Stage
  fx = new FX()
  trails: Trail[][] = []
  shadows: T.Mesh[] = []
  colors: T.Color[]
  private acc = 0
  private time = 0
  private shake = 0
  private shakeDir = new T.Vector2()
  private zoomKick = 0
  private camPos = new T.Vector3(0, 1.4, 8)
  private camLook = new T.Vector3(0, 1, 0)
  private flash = [0, 0]
  private prevTip: T.Vector3[][] = []
  private darken = 0
  private slow = 0
  listeners: ((e: FightEvent) => void)[] = []
  inputs: () => [Input, Input]
  paused = false
  constructor(public o: MatchOptions, inputs: () => [Input, Input]) {
    this.inputs = inputs
    this.fight = new Fight({ p1: dataOf(o.p1.id), p2: dataOf(o.p2.id), rounds: o.rounds ?? 3, training: o.training })
    this.stage = new Stage(o.stage)
    this.scene.add(this.stage.group)
    const pal2 = o.p1.id === o.p2.id && (o.pal2 ?? 0) === (o.pal1 ?? 0) ? 1 : (o.pal2 ?? 0)
    this.figs = [new Figure(o.p1, o.pal1 ?? 0), new Figure(o.p2, pal2)]
    this.anims = [new Animator(movesOf(o.p1.id)), new Animator(movesOf(o.p2.id))]
    this.colors = this.figs.map(f => new T.Color(f.spec.palettes[f.palette].mats[4]?.color ?? '#ffffff'))
    for (const f of this.figs) {
      this.scene.add(f.root)
      const u = f.mats.body.uniforms
      u.keyColor.value.set(o.stage.key)
      u.rimColor.value.set(o.stage.rim)
      u.fillColor.value.set(o.stage.fill)
      const sh = new T.Mesh(new T.PlaneGeometry(1.1, .55), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
      sh.rotation.x = -Math.PI / 2
      sh.renderOrder = 0
      this.scene.add(sh)
      this.shadows.push(sh)
    }
    for (let i = 0; i < 2; i++) {
      const tr = [0, 1, 2, 3].map(() => new Trail(this.colors[i]))
      for (const t of tr) this.scene.add(t.mesh)
      this.trails.push(tr)
      this.prevTip.push([0, 1, 2, 3].map(() => new T.Vector3()))
    }
    this.scene.add(this.fx.group)
    this.scene.fog = null
  }

  resize(w: number, h: number) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix() }

  update(dt: number) {
    if (this.paused) dt = 0
    this.time += dt
    this.acc += Math.min(dt, .1)
    const step = 1 / HZ
    // ralenti du K.-O. : la simulation avance à 1/3
    const rate = this.fight.slowmo > 0 ? .33 : 1
    while (this.acc >= step / rate) {
      this.acc -= step / rate
      const inp = this.inputs()
      this.fight.step(inp)
      if (this.fight.slowmo > 0) this.fight.slowmo--
      for (const e of this.fight.events) this.onEvent(e)
    }
    const alpha = Math.min(1, this.acc / (step / rate))
    this.render(dt, alpha)
  }

  private onEvent(e: FightEvent) {
    const att = this.fight.f[e.side], vic = this.fight.f[1 - e.side]
    const dir = att.facing
    const col = this.colors[e.side]
    switch (e.type) {
      case 'hit':
        this.fx.impact(e.x, e.y, dir, e.weight, col, e.counter)
        this.flash[1 - e.side] = e.weight >= 2 ? 3 : 2
        this.shake = Math.max(this.shake, [.03, .06, .12, .2][e.weight])
        this.shakeDir.set(dir, .4)
        if (e.weight >= 2) this.zoomKick = Math.max(this.zoomKick, e.weight === 3 ? .9 : .45)
        if (vic.air) this.fx.dustPuff(vic.x, 0, 0, 0)
        break
      case 'block': this.fx.block(e.x, e.y, dir, e.weight); this.shake = Math.max(this.shake, .025 + e.weight * .01); break
      case 'parry':
        this.fx.parry(e.x, e.y); this.shake = .1; this.zoomKick = .6
        this.flash = [2, 2]
        break
      case 'land': this.fx.dustPuff(att.x, 0, 4, 1); break
      case 'dash': this.fx.dustPuff(att.x - att.facing * .2 * (e.dir ?? 1), 0, 6, 2); break
      case 'jump': this.fx.dustPuff(att.x, 0, e.weight ? 8 : 4, 1.4); break
      case 'down': this.fx.dustPuff(att.x, 0, 12, 2.5); this.shake = Math.max(this.shake, .07); break
      case 'bounce': this.fx.dustPuff(att.x, 0, 14, 3); this.fx.shockwave(att.x, .1, new T.Color('#ffffff'), .8); this.shake = .14; break
      case 'super': case 'ultimate':
        this.darken = 1
        this.fx.shockwave(att.x, 1.1, col, e.type === 'ultimate' ? 1.6 : 1.1)
        this.zoomKick = 1
        break
      case 'burst': this.fx.shockwave(att.x, 1, new T.Color('#ffffff'), 2); this.fx.parry(att.x, 1.1); this.shake = .2; break
      case 'tech': this.fx.parry(e.x, e.y); break
      case 'ko': this.shake = .3; this.zoomKick = 1.2; this.fx.shockwave(e.x, e.y, new T.Color('#ffffff'), 2.4); break
      case 'shot': this.fx.shockwave(e.x, e.y, col, .4); break
      case 'cancel': if (e.move && e.move !== 'jc') this.fx.shockwave(att.x, 1, col, .5); break
    }
    for (const l of this.listeners) l(e)
  }

  private tv = new T.Vector3(); private tv2 = new T.Vector3()
  private render(dt: number, alpha: number) {
    const fight = this.fight
    const frozen = fight.hitstop > 0 || fight.freeze > 0
    for (let i = 0; i < 2; i++) {
      const f = fight.f[i], fig = this.figs[i], an = this.anims[i]
      an.update(f, fig, alpha, frozen)
      // position interpolée ; pendant le gel, la cible tremble
      let x = f.x + (frozen ? 0 : f.vx * alpha), y = f.y + (frozen ? 0 : f.vy * alpha)
      if (frozen && fight.hitstop > 0 && (f.state === 'hit' || f.state === 'crouchHit' || f.state === 'juggle' || f.state === 'block' || f.state === 'crouchBlock')) {
        const k = Math.min(1, fight.hitstop / 10)
        x += Math.sin(this.time * 90 + i) * .035 * k
      }
      if (y < 0) y = 0
      fig.place(x, y, f.facing, i === 0 ? .06 : -.06)
      fig.update(frozen ? 0 : dt, frozen)
      // éclair blanc sur la cible
      const u = fig.mats.body.uniforms
      if (this.flash[i] > 0) { u.flash.value.set(1, 1, 1, .85); if (!frozen || this.flash[i] > 1) this.flash[i] -= dt * 30 } else u.flash.value.w = 0
      if (f.state === 'parried' || f.state === 'stagger') u.flash.value.set(1, .3, .3, .25 + .2 * Math.sin(this.time * 30))
      u.glowBoost.value = (f.state === 'attack' && (f.move?.kind === 'super' || f.move?.kind === 'ultimate')) ? .6 + .4 * Math.sin(this.time * 40) : f.meter >= 100 ? .15 + .1 * Math.sin(this.time * 6) : 0
      u.tint.value.w = this.darken * (fight.freezeSide === i ? 0 : .35)
      // ombre portée
      const sh = this.shadows[i]
      const hy = fig.skel.world[B.hips].elements[13]
      sh.position.set(fig.skel.world[B.hips].elements[12], .005, i === 0 ? .06 : -.06)
      const s = Math.max(.4, 1 - f.y * .25)
      sh.scale.set(s, s, 1)
      ;(sh.material as T.MeshBasicMaterial).opacity = Math.max(.25, 1 - (hy - 1) * .3)
      // traînées des membres
      const tips = [B.handR, B.handL, B.footR, B.footL], roots = [B.foreR, B.foreL, B.shinR, B.shinL]
      for (let k = 0; k < 4; k++) {
        fig.skel.joint(tips[k], this.tv)
        fig.skel.joint(roots[k], this.tv2)
        // pointe : un peu au-delà du poignet / de la cheville
        this.tv.addScaledVector(this.tv.clone().sub(this.tv2).normalize(), .08)
        const speed = this.tv.distanceTo(this.prevTip[i][k])
        this.prevTip[i][k].copy(this.tv)
        const w = frozen ? -1 : an.smear * Math.min(1, Math.max(0, (speed - .02) / .06))
        if (w >= 0) this.trails[i][k].push(this.tv, this.tv2, w)
      }
    }
    // arcs électriques sur les gantelets (Volta) en super ou spécial
    this.fx.arcs.begin()
    for (let i = 0; i < 2; i++) {
      const f = fight.f[i], fig = this.figs[i]
      if (fig.spec.id !== 'volta') continue
      const charged = f.state === 'attack' && f.move && f.move.kind !== 'normal'
      const ambient = f.meter >= 100 && Math.random() < .2
      if (charged || ambient) {
        for (const h of [B.handR, B.handL]) {
          fig.skel.joint(h, this.tv)
          for (let n = 0; n < (charged ? 3 : 1); n++) {
            this.tv2.set(this.tv.x + (Math.random() - .5) * .5, this.tv.y + (Math.random() - .5) * .5, this.tv.z + (Math.random() - .5) * .3)
            this.fx.arcs.bolt(this.tv, this.tv2, .08, 5)
          }
        }
        if (charged && Math.random() < .5) { fig.skel.joint(B.handR, this.tv); this.fx.ember(this.tv.x, this.tv.y, this.colors[i]) }
      }
    }
    // projectiles
    for (const s of fight.shots) {
      const c = this.colors[s.side]
      this.fx.ember(s.x, s.y + .4, c)
      if (Math.random() < .7) { this.tv.set(s.x, s.y + .1, .1); this.tv2.set(s.x - Math.sign(s.vx) * .5, s.y + .5 + Math.random() * .3, .1); this.fx.arcs.bolt(this.tv, this.tv2, .12, 6) }
      this.fx.glow.spawn({ type: 2, x: s.x, y: s.y + .35, z: .2, size: .9, life: .06, r: c.r, g: c.g, b: c.b })
    }
    this.fx.arcs.end()
    this.fx.update(frozen ? dt * .25 : dt)
    this.stage.update(this.time)
    this.darken = Math.max(fight.freeze > 0 ? 1 : 0, this.darken - dt * 2.5)
    this.direct(dt)
  }

  private direct(dt: number) {
    const [a, b] = this.fight.f
    const fight = this.fight
    const mx = (a.x + b.x) / 2
    const gap = Math.abs(a.x - b.x)
    const top = Math.max(a.y, b.y)
    let dist = Math.min(9.2, Math.max(5.6, 4.4 + gap * 1.05 + top * .5))
    let tx = mx, ty = 1.15 + Math.max(0, top - .4) * .55
    // gel de super : la caméra plonge vers l'attaquant
    if (fight.freeze > 0 && fight.freezeSide >= 0) {
      const s = fight.f[fight.freezeSide]
      tx = s.x + s.facing * .3; ty = 1.25 + s.y; dist = 3.4
    }
    if (fight.phase === 'ko' && fight.phaseT < 80) dist *= .8
    if (fight.phase === 'intro') { dist = 6.5 + Math.max(0, 1 - fight.phaseT / 70) * 2; ty = 1.2 }
    dist -= this.zoomKick * .8
    this.zoomKick = Math.max(0, this.zoomKick - dt * 3.2)
    const k = 1 - Math.exp(-dt * (fight.freeze > 0 ? 9 : 5))
    this.camLook.x += (tx - this.camLook.x) * k
    this.camLook.y += (ty - .15 - this.camLook.y) * k
    this.camPos.x += (tx - this.camPos.x) * k
    this.camPos.y += (ty + .28 - this.camPos.y) * k
    this.camPos.z += (dist - this.camPos.z) * k
    const c = this.camera
    c.position.copy(this.camPos)
    // tremblement directionnel décroissant
    if (this.shake > .001) {
      const s = this.shake
      c.position.x += (Math.random() - .5) * s * .6 + this.shakeDir.x * s * .3 * Math.sin(this.time * 60)
      c.position.y += (Math.random() - .5) * s * .5
      this.shake *= Math.exp(-dt * 14)
    }
    c.lookAt(this.camLook.x, this.camLook.y, 0)
  }

  dispose() {
    this.scene.traverse(o => {
      const m = o as T.Mesh
      if (m.geometry && !(m.geometry as any).__shared) { /* les géométries de personnages sont partagées */ }
    })
  }
}
