import * as T from 'three'
import { loadCharacters } from './char/load'
import { roster } from './char/roster'
import { stages } from './render/stage'
import { Match } from './render/match'
import { Hud } from './ui/hud'
import { Controls } from './ui/input'
import { AI } from './sim/ai'
import type { Input } from './sim/types'

export class App {
  renderer: T.WebGLRenderer
  controls = new Controls()
  ui = document.getElementById('ui')!
  match?: Match
  hud?: Hud
  ai?: AI
  private last = 0
  constructor(public q: URLSearchParams) {
    const canvas = document.getElementById('view') as HTMLCanvasElement
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('shot') })
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    addEventListener('resize', () => this.resize())
    this.resize()
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight)
    this.match?.resize(innerWidth, innerHeight)
  }
  async boot() {
    await loadCharacters()
    this.startMatch()
    requestAnimationFrame(t => this.frame(t))
  }
  startMatch() {
    const p1 = roster[0], p2 = roster[Math.min(1, roster.length - 1)]
    const stage = stages[Number(this.q.get('stage') ?? 0)]
    this.ai = new AI(1, Number(this.q.get('lvl') ?? 1) as 0 | 1 | 2)
    const script = this.q.get('script')
    let frame = 0
    const m = new Match({ p1, p2, stage, training: this.q.has('training') }, () => {
      frame++
      const p: Input = script ? scripted(script, frame) : this.controls.read()
      const cpu: Input = this.q.has('idle') ? { x: 0, y: 0 } : this.ai!.step(m.fight)
      return [p, cpu]
    })
    this.match = m
    m.resize(innerWidth, innerHeight)
    this.hud = new Hud(this.ui, m.fight, [p1, p2], ['J1', 'CPU'])
    m.listeners.push(e => this.hud!.event(e))
    if (matchMedia('(pointer:coarse)').matches || this.q.has('touch')) this.controls.mountTouch(this.ui)
  }
  frame(t: number) {
    const dt = Math.min(.05, (t - this.last) / 1000 || 1 / 60)
    this.last = t
    if (this.match) {
      this.match.update(dt)
      this.hud?.update(dt)
      const me = this.match.fight.f[0]
      this.controls.setMeter(Math.floor(me.meter / 100), me.breakMeter >= 1 && me.combo > 0)
      this.renderer.render(this.match.scene, this.match.camera)
    }
    ;(window as any).ready = true
    requestAnimationFrame(t => this.frame(t))
  }
}

// Entrées scriptées pour les captures automatiques : "frame:keys;frame:keys"
function scripted(s: string, f: number): Input {
  let cur = ''
  for (const part of s.split(';')) { const [at, k] = part.split(':'); if (f >= Number(at)) cur = k ?? '' }
  const i: Input = { x: 0, y: 0 }
  for (const c of cur.split(',')) {
    if (c === 'r') i.x = 1; else if (c === 'l') i.x = -1; else if (c === 'u') i.y = 1; else if (c === 'd') i.y = -1
    else if (c) (i as any)[c] = true
  }
  return i
}
