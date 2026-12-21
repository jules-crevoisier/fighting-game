// Kata VFX : interface de la salle d'essai (page autonome fabriquée par kata/vfx/page.ts).
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Salle, type Vue } from './scene.ts'
import { FICHES, MOUVEMENTS } from './table.ts'
declare const PACK: string
const $ = (i: string) => document.getElementById(i)!, canvas = $('c') as HTMLCanvasElement
const s = new Salle(canvas), orb = new OrbitControls(s.cam, canvas); orb.enabled = false
let t = 0, joue = true, vit = 1, avant = 0
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
const bouton = (hote: string, txt: string, on: () => void, id?: string) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = on; if (id) b.dataset.id = id; $(hote).append(b); return b }
const marquer = (hote: string, id: string) => $(hote).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)))

function choisir(nom: string) {
  s.choisir(nom); t = 0; orb.enabled = s.vue === 'libre'
  const F = FICHES[nom], i = s.infos.get(nom)!, n = s.duree
  $('titre').textContent = F?.titre ?? MOUVEMENTS[nom].titre; $('note').textContent = F?.note ?? ''
  document.querySelectorAll<HTMLElement>('nav button').forEach(b => { const o = b.dataset.id === nom; b.setAttribute('aria-current', String(o)); if (o) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }) })
  const p = $('piste'), barre = (a: number, b: number, c: string) => { const e = document.createElement('i'); e.className = c; e.style.left = a / n * 100 + '%'; e.style.width = Math.max(0, b - a) / n * 100 + '%'; p.append(e) }
  p.replaceChildren(); barre(0, n, ''); const lu = $('lu'); lu.replaceChildren()
  const mot = (c: string, x: string) => { const e = document.createElement('s'); e.style.setProperty('--c', c); e.textContent = x; lu.append(e) }
  if (i.startup != null) {
    const a = s.jeu(1), b = s.jeu(i.startup), c = s.jeu(i.startup + i.active!), d = s.jeu(i.frames)
    barre(a, b, 'd'); barre(b, c, 'a'); barre(c, d, 'r')
    mot('#58a9b3', `Départ ${i.startup}`); mot('#ff5130', `Actif ${i.active}`); mot('#3a8290', `Retour ${i.recovery}`)
  } else mot('#58a9b3', `${i.frames} images${i.loop ? ', en boucle' : ''}`)
  const e = document.createElement('b'); e.id = 'img'; lu.append(e)
  const u = document.createElement('u'); u.id = 'tete'; p.append(u); p.setAttribute('aria-valuemax', String(n - 1)); dessin()
}
function dessin() { if (!$('tete')) return; s.aller(t); $('tete').style.left = t / s.duree * 100 + '%'; $('img').textContent = `Image ${Math.round(s.image(t))}`; $('piste').setAttribute('aria-valuenow', String(Math.round(t))) }
const pause = (p: boolean) => { joue = !p; $('jouer').textContent = p ? 'Lecture' : 'Pause' }
const pas = (d: number) => { pause(true); t = (Math.round(t) + d + s.duree) % s.duree; dessin() }
$('jouer').onclick = () => pause(joue); $('moins').onclick = () => pas(-1); $('plus').onclick = () => pas(1)
for (const [x, v] of [['Vitesse réelle', 1], ['½', .5], ['¼', .25]] as const) bouton('vit', x, () => { vit = v; marquer('vit', String(v)) }, String(v)); marquer('vit', '1')
for (const [x, v] of [['Côté', 'cote'], ['Trois quarts', 'trois'], ['Libre', 'libre']] as const) bouton('vues', x, () => { if (v === 'libre' && s.vue !== 'libre') orb.target.set(0, .98, .55); s.vue = v as Vue; orb.enabled = v === 'libre'; marquer('vues', v); dessin() }, v); marquer('vues', 'cote')
$('vfx').onclick = () => { s.vfx = !s.vfx; $('vfx').setAttribute('aria-pressed', String(s.vfx)); dessin() }
$('adv').onclick = () => { s.adversaire = !s.adversaire; $('adv').setAttribute('aria-pressed', String(s.adversaire)); choisir(s.nom) }
const viser = (e: PointerEvent) => { const r = $('piste').getBoundingClientRect(); pause(true); t = Math.max(0, Math.min(s.duree - 1, Math.round((e.clientX - r.left) / r.width * s.duree))); dessin() }
$('piste').onpointerdown = e => { $('piste').setPointerCapture(e.pointerId); viser(e) }; $('piste').onpointermove = e => { if (e.buttons) viser(e) }
$('piste').onkeydown = e => { if (e.key === 'ArrowRight') pas(1); else if (e.key === 'ArrowLeft') pas(-1); else return; e.preventDefault() }
addEventListener('keydown', e => { if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); pause(joue) } })
const taille = () => { const r = canvas.parentElement!.getBoundingClientRect(); s.cadre(Math.max(1, r.width), Math.max(1, r.height), Math.min(2, devicePixelRatio)); if (s.a) dessin() }
const boucle = (h: number) => { const dt = Math.min(50, h - avant); avant = h; if (joue) { t += dt * .06 * vit; if (t >= s.duree) t %= s.duree } ; if (joue || s.vue === 'libre') { if (s.vue === 'libre') orb.update(); dessin() } requestAnimationFrame(boucle) }
s.charger(Uint8Array.from(atob(PACK), c => c.charCodeAt(0)).buffer).then(() => {
  for (const [n, f] of Object.entries(FICHES)) bouton(f.groupe, f.titre, () => { choisir(n); pause(false) }, n)
  for (const [n, m] of Object.entries(MOUVEMENTS)) bouton('mouv', m.titre, () => { choisir(n); pause(false) }, n)
  $('attente').remove(); new ResizeObserver(taille).observe(canvas.parentElement!); taille(); choisir('vrille'); pause(calme); if (calme) { t = 41; dessin() } requestAnimationFrame(boucle)
}).catch(e => { $('attente').textContent = 'Affichage impossible : ' + e.message })
