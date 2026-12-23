import type { Input, Btn } from '../sim/types'

// Entrées : clavier, manette et écran tactile. Tout converge vers une
// structure Input en coordonnées d'écran (x : gauche/droite).

const KEYS: Record<string, Btn | 'left' | 'right' | 'up' | 'down'> = {
  KeyA: 'left', KeyQ: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', KeyZ: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyJ: 'L', KeyK: 'M', KeyL: 'H', KeyU: 'S1', KeyI: 'S2', KeyO: 'super',
  Space: 'dash', KeyP: 'parry', KeyH: 'throw', Semicolon: 'parry',
}

export class Controls {
  private down = new Set<string>()
  private touch: Partial<Record<Btn, boolean>> = {}
  private stick = { x: 0, y: 0 }
  root?: HTMLElement
  enabled = true
  constructor() {
    addEventListener('keydown', e => { if (KEYS[e.code]) { this.down.add(KEYS[e.code]); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault() } })
    addEventListener('keyup', e => { if (KEYS[e.code]) this.down.delete(KEYS[e.code]) })
    addEventListener('blur', () => this.down.clear())
  }
  read(): Input {
    const k = this.down
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) as Gamepad[] : []
    let gx = 0, gy = 0
    const g: Partial<Record<Btn, boolean>> = {}
    for (const p of pads) {
      const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0
      if (ax < -.45 || p.buttons[14]?.pressed) gx = -1
      if (ax > .45 || p.buttons[15]?.pressed) gx = 1
      if (ay < -.55 || p.buttons[12]?.pressed) gy = 1
      if (ay > .55 || p.buttons[13]?.pressed) gy = -1
      const b = (i: number) => !!p.buttons[i]?.pressed
      g.L ||= b(2); g.M ||= b(3); g.H ||= b(1); g.S1 ||= b(4); g.S2 ||= b(5); g.super ||= b(7); g.dash ||= b(6); g.parry ||= b(0) && b(1); g.throw ||= b(2) && b(3)
      if (b(0)) gy = 1
    }
    const x = (k.has('left') || this.stick.x < -.4 || gx < 0 ? -1 : 0) + (k.has('right') || this.stick.x > .4 || gx > 0 ? 1 : 0)
    const y = (k.has('down') || this.stick.y < -.5 || gy < 0 ? -1 : 0) + (k.has('up') || this.stick.y > .5 || gy > 0 ? 1 : 0)
    const b = (n: Btn) => k.has(n) || !!this.touch[n] || !!g[n]
    return {
      x: x as -1 | 0 | 1, y: y as -1 | 0 | 1,
      L: b('L'), M: b('M'), H: b('H'), S1: b('S1'), S2: b('S2'), super: b('super'), dash: b('dash'), parry: b('parry'), throw: b('throw'),
    }
  }

  /** Construit l'interface tactile : stick flottant à gauche, boutons à droite. */
  mountTouch(host: HTMLElement) {
    const root = document.createElement('div')
    root.className = 'pad'
    root.innerHTML = `
      <div class="stick-zone"><div class="stick-base"><div class="stick-knob"></div></div></div>
      <div class="btns">
        <button data-b="L" class="b b-l"><span>L</span></button>
        <button data-b="M" class="b b-m"><span>M</span></button>
        <button data-b="H" class="b b-h"><span>H</span></button>
        <button data-b="S1" class="b b-s1"><span>S1</span></button>
        <button data-b="S2" class="b b-s2"><span>S2</span></button>
        <button data-b="super" class="b b-super"><span>SUPER</span></button>
        <button data-b="dash" class="b b-dash small"><span>RUÉE</span></button>
        <button data-b="parry" class="b b-parry small"><span>PARADE</span></button>
        <button data-b="throw" class="b b-throw small"><span>SAISIE</span></button>
      </div>`
    host.appendChild(root)
    this.root = root
    const zone = root.querySelector('.stick-zone') as HTMLElement
    const base = root.querySelector('.stick-base') as HTMLElement
    const knob = root.querySelector('.stick-knob') as HTMLElement
    let sid = -1, ox = 0, oy = 0
    const R = 46
    const move = (t: Touch) => {
      let dx = t.clientX - ox, dy = t.clientY - oy
      const l = Math.hypot(dx, dy)
      if (l > R) { ox += dx * (1 - R / l); oy += dy * (1 - R / l); dx = t.clientX - ox; dy = t.clientY - oy; base.style.left = ox + 'px'; base.style.top = oy + 'px' }
      knob.style.transform = `translate(${dx}px,${dy}px)`
      this.stick.x = dx / R; this.stick.y = -dy / R
    }
    zone.addEventListener('touchstart', e => {
      e.preventDefault()
      const t = e.changedTouches[0]
      sid = t.identifier; ox = t.clientX; oy = t.clientY
      base.style.left = ox + 'px'; base.style.top = oy + 'px'
      base.classList.add('on')
      move(t)
    }, { passive: false })
    zone.addEventListener('touchmove', e => {
      e.preventDefault()
      for (const t of e.changedTouches) if (t.identifier === sid) move(t)
    }, { passive: false })
    const end = (e: TouchEvent) => {
      for (const t of e.changedTouches) if (t.identifier === sid) {
        sid = -1; this.stick.x = this.stick.y = 0; knob.style.transform = ''; base.classList.remove('on')
      }
    }
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end)
    // boutons : glisser d'un bouton à l'autre fonctionne (combinaisons)
    const btns = [...root.querySelectorAll('.b')] as HTMLElement[]
    const owners = new Map<number, HTMLElement>()
    const hit = (x: number, y: number) => btns.find(b => { const r = b.getBoundingClientRect(); const pad = 6; return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad })
    const sync = () => {
      const on = new Set(owners.values())
      for (const b of btns) {
        const n = b.dataset.b as Btn
        const v = on.has(b)
        if (v && !this.touch[n] && navigator.vibrate) navigator.vibrate(8)
        this.touch[n] = v
        b.classList.toggle('on', v)
      }
    }
    const area = root.querySelector('.btns') as HTMLElement
    area.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const b = hit(t.clientX, t.clientY); if (b) owners.set(t.identifier, b) } sync() }, { passive: false })
    area.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const b = hit(t.clientX, t.clientY); if (b) owners.set(t.identifier, b); else owners.delete(t.identifier) } sync() }, { passive: false })
    const up = (e: TouchEvent) => { for (const t of e.changedTouches) owners.delete(t.identifier); sync() }
    area.addEventListener('touchend', up); area.addEventListener('touchcancel', up)
    // souris (tests sur ordinateur)
    for (const b of btns) {
      b.addEventListener('mousedown', () => { this.touch[b.dataset.b as Btn] = true; b.classList.add('on') })
      b.addEventListener('mouseup', () => { this.touch[b.dataset.b as Btn] = false; b.classList.remove('on') })
      b.addEventListener('mouseleave', () => { this.touch[b.dataset.b as Btn] = false; b.classList.remove('on') })
    }
  }
  setMeter(bars: number, breakReady: boolean) {
    if (!this.root) return
    this.root.querySelector('.b-super')?.classList.toggle('ready', bars >= 1)
    this.root.querySelector('.b-super')?.classList.toggle('ult', bars >= 2)
    this.root.querySelector('.b-super')?.classList.toggle('break', breakReady)
  }
  unmountTouch() { this.root?.remove(); this.root = undefined; this.touch = {}; this.stick = { x: 0, y: 0 } }
}
