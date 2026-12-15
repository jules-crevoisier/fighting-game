import type { Fight, FightEvent } from '../sim/fight'
import type { CharacterSpec } from '../char/build'

// Interface de combat : barres de vie à double couche (la barre blanche
// suit avec retard pour montrer les dégâts du combo), jauge de super en
// trois segments, minuteur, compteur de combo et annonces.
export class Hud {
  root: HTMLElement
  private hp: HTMLElement[] = []
  private lag: HTMLElement[] = []
  private meters: HTMLElement[] = []
  private bars: HTMLElement[] = []
  private brk: HTMLElement[] = []
  private wins: HTMLElement[] = []
  private combo: HTMLElement[] = []
  private timer: HTMLElement
  private banner: HTMLElement
  private lagV = [1, 1]
  private comboT = [0, 0]
  private bannerT = 0
  constructor(host: HTMLElement, private fight: Fight, specs: [CharacterSpec, CharacterSpec], names: [string, string]) {
    const r = document.createElement('div')
    r.className = 'hud'
    r.innerHTML = [0, 1].map(i => `
      <div class="side s${i}">
        <div class="plate"><b>${specs[i].name}</b><i>${names[i]}</i><span class="wins"></span></div>
        <div class="life"><div class="lag"></div><div class="hp"></div></div>
        <div class="meter"><div class="fill"></div><span class="n">0</span><div class="brk"></div></div>
        <div class="combo"><b>0</b><span>COUPS</span><em></em></div>
      </div>`).join('') + `<div class="timer">99</div><div class="banner"></div>`
    host.appendChild(r)
    this.root = r
    for (let i = 0; i < 2; i++) {
      const s = r.querySelector('.s' + i)!
      this.hp.push(s.querySelector('.hp')!); this.lag.push(s.querySelector('.lag')!)
      this.meters.push(s.querySelector('.fill')!); this.bars.push(s.querySelector('.n')!)
      this.brk.push(s.querySelector('.brk')!); this.wins.push(s.querySelector('.wins')!); this.combo.push(s.querySelector('.combo')!)
    }
    this.timer = r.querySelector('.timer')!
    this.banner = r.querySelector('.banner')!
  }
  announce(text: string, cls = '', time = 1.2) {
    this.banner.className = 'banner show ' + cls
    this.banner.innerHTML = text
    this.bannerT = time
  }
  event(e: FightEvent) {
    const f = this.fight
    if (e.type === 'round') { if (e.side >= 0) this.announce(`MANCHE <b>${f.round}</b>`, 'round', 1.4) }
    if (e.type === 'fight') this.announce('COMBAT&nbsp;!', 'fight', .9)
    if (e.type === 'ko') this.announce('K.O.', 'ko', 2.4)
    if (e.type === 'timeout') this.announce('TEMPS&nbsp;!', 'ko', 2)
    if (e.type === 'parry') this.flashTag(1 - e.side, 'PARADE')
    if (e.type === 'counter') this.flashTag(e.side, 'CONTRE')
    if (e.type === 'burst') this.flashTag(e.side, 'BREAK')
    if (e.type === 'tech') this.flashTag(e.side, 'DÉGAGEMENT')
    if (e.type === 'hit' && e.combo && e.combo >= 2) { this.comboT[e.side] = 1.6; this.combo[e.side].classList.remove('pop'); void this.combo[e.side].offsetWidth; this.combo[e.side].classList.add('pop') }
  }
  private flashTag(side: number, t: string) {
    const em = this.combo[side].querySelector('em')!
    em.textContent = t
    em.classList.remove('tag'); void em.clientWidth; em.classList.add('tag')
  }
  update(dt: number) {
    const f = this.fight
    for (let i = 0; i < 2; i++) {
      const p = f.f[i], v = p.hp / p.data.hp
      this.hp[i].style.transform = `scaleX(${v})`
      if (p.combo === 0) this.lagV[i] += (v - this.lagV[i]) * Math.min(1, dt * 3)
      if (this.lagV[i] < v) this.lagV[i] = v
      this.lag[i].style.transform = `scaleX(${this.lagV[i]})`
      this.hp[i].classList.toggle('low', v < .3)
      this.meters[i].style.transform = `scaleX(${p.meter / 300})`
      this.bars[i].textContent = String(Math.floor(p.meter / 100))
      this.brk[i].classList.toggle('on', p.breakMeter >= 1)
      this.wins[i].innerHTML = '<u></u>'.repeat(p.wins)
      const o = f.f[1 - i]
      const c = this.combo[i]
      if (o.combo >= 2) { c.querySelector('b')!.textContent = String(o.combo); c.querySelector('span')!.textContent = `COUPS · ${o.comboDmg}` }
      this.comboT[i] -= dt
      c.classList.toggle('show', this.comboT[i] > 0)
    }
    this.timer.textContent = String(Math.ceil(f.timer / 60))
    this.timer.classList.toggle('low', f.timer < 600)
    this.bannerT -= dt
    if (this.bannerT <= 0) this.banner.classList.remove('show')
  }
  dispose() { this.root.remove() }
}
