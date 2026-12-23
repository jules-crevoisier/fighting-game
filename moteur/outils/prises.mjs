// Les voix du jeu : de vraies gorges, enregistrées par des gens et données au domaine public (CC0).
// `node outils/prises.mjs donnees/sons [début de nom]…` : télécharge les prises, les coupe, les descend, les met à niveau, et en fait aussi le public.
// Aucun enregistrement n'entre dans le dépôt : les fichiers restent dans cache/prises, vérifiés par leur empreinte.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [sortie, ...choix] = process.argv.slice(2)
if (!sortie) throw Error('prises.mjs <dossier des sons> [début de nom]…')
const CACHE = join(dirname(fileURLToPath(import.meta.url)), '../cache/prises')
const SR = 48000
const OGA = 'https://opengameart.org/sites/default/files/'

// Toutes ces pages portent la licence CC0 1.0, lue à la source le 23 décembre 2026. Page : opengameart.org/content/<page>.
const SOURCES = {
  hael: { page: 'male-gruntyelling-sounds', auteur: 'HaelDB', fichier: 'yelling%20sounds.zip', sha: 'e9100a4e3b9dcd146993089970dc6097dcf9935fa4683b196040012bad65d67a' },
  cici: { page: 'female-rpg-voice-starter-pack', auteur: 'cicifyre', fichier: 'RPG%20Voice%20Starter%20Pack.zip', sha: '6ad46457e66c25e1318f2d45251afc549df22c3cab05b553dd6717ca2a1c7d04' },
  aura: { page: 'female-hurt-grunts-groans', auteur: 'Nocturnal_ (AuraVoice)', fichier: 'female_hurt_grunts_groans_1.ogg', sha: '80a9fb09203bb8feb065ba15197609b118cbe167c9a2264670a31ee22c384adb' },
  rage: { page: 'female-exasperated-yell', auteur: 'Nocturnal_ (AuraVoice)', fichier: 'female_exasperated_yell.ogg', sha: 'ba1daab62b8b80099bc2fa715b49753885ed897057fa770375b0e7a7fdb29c7c' },
  mains: { page: 'applause-in-a-large-hall-or-church', auteur: 'eXpl0it3r', fichier: 'applause-clapping-church-crowd-immersive.wav', sha: '0d3bfde5a050f3c5e6685bd7f1efc7ab1d289fbad65c88c1ce9b4691228c69c9' },
  fatigue: { page: 'breathing-tired', auteur: 'mikeask', fichier: 'breathing%20tired.wav', sha: '08d9c9e15426f0cd889b63867a3bc68bafd985e8d39fd57f805d4372b23aeeca' },
}
const H = n => `yelling sounds/${n}.wav`
const C = (t, n) => `RPG Voice Starter Pack/Type ${t}/${n}.wav`

// Une seule personne par combattant et par registre. [source, fichier dans l'archive, départ, durée, demi-tons]
const VOIX = {
  // Le troisième homme de HaelDB, la gorge la plus longue des quatre, encore descendue : las et profond.
  bastien: {
    effort: [-19, ['hael', H('3grunt1'), 0.52, 0.36, -5], ['hael', H('3grunt3'), 0, 0.42, -5], ['hael', H('3grunt4'), 0.25, 0.26, -5], ['hael', H('3grunt5'), 0.14, 0.36, -5], ['hael', H('3yell4'), 0.2, 0.42, -5]],
    'gros-effort': [-15, ['hael', H('3grunt2'), 0.28, 0.6, -5], ['hael', H('3yell5'), 0.53, 0.65, -5], ['hael', H('3yell8'), 0.17, 0.7, -5]],
    'grand-coup': [-12, ['hael', H('3yell14'), 0.23, 0.9, -5], ['hael', H('3yell11'), 0.47, 0.95, -4], ['hael', H('3yell12'), 0.08, 0.85, -4]],
    douleur: [-17, ['hael', H('3grunt6'), 0.4, 0.5, -5], ['hael', H('3grunt2'), 0.28, 0.45, -5], ['hael', H('3yell3'), 0.23, 0.35, -5]],
    'grosse-douleur': [-13.5, ['hael', H('3yell10'), 0.2, 0.95, -4], ['hael', H('3yell13'), 0.3, 0.9, -4], ['hael', H('3yell16'), 0.24, 0.95, -4]],
    ko: [-12.5, ['hael', H('3yell1'), 0.38, 1.5, -4], ['hael', H('3yell16'), 0.24, 2.4, -4], ['hael', H('3yell9'), 0.36, 1.6, -4]],
    souffle: [-29, ['fatigue', '', 0.1, 0.55, -2], ['fatigue', '', 1.26, 0.45, -2], ['fatigue', '', 2.4, 0.55, -2]],
  },
  // Efforts et douleurs brèves : cicifyre, sa voix la plus mûre. Longues douleurs et rage : AuraVoice. Descendues à la même taille.
  ilse: {
    effort: [-19.5, ['cici', C(3, 'attack1'), 0.01, 0.25, -4], ['cici', C(3, 'jump1'), 0.01, 0.25, -4], ['cici', C(3, 'jump2'), 0.01, 0.26, -4], ['cici', C(3, 'jump3'), 0, 0.3, -4], ['cici', C(2, 'attack1'), 0.02, 0.3, -5]],
    'gros-effort': [-15, ['cici', C(3, 'attack3'), 0, 0.38, -4], ['cici', C(2, 'attack3'), 0.01, 0.32, -5], ['aura', '', 3.71, 0.42, -4]],
    'grand-coup': [-12, ['rage', '', 0.11, 1.25, -3], ['rage', '', 0.11, 1.05, -5]],
    douleur: [-17.5, ['cici', C(3, 'damaged1'), 0, 0.3, -4], ['cici', C(3, 'damaged3'), 0, 0.36, -4], ['cici', C(3, 'damaged2'), 0.01, 0.3, -4], ['cici', C(2, 'damaged1'), 0.01, 0.46, -5], ['cici', C(2, 'damaged2'), 0.01, 0.31, -5]],
    'grosse-douleur': [-13.5, ['aura', '', 0.34, 0.8, -4], ['aura', '', 2.09, 0.62, -4], ['aura', '', 7.33, 0.76, -4]],
    ko: [-12.5, ['aura', '', 4.91, 1.2, -4], ['aura', '', 9.38, 0.92, -4], ['aura', '', 11.69, 0.9, -4]],
    souffle: [-30, ['fatigue', '', 0.1, 0.55, 2], ['fatigue', '', 1.26, 0.45, 2], ['fatigue', '', 2.4, 0.55, 2]],
  },
}
// Le public : ces mêmes gens et leurs voisins, à cinquante, sur les deux quais. [niveau, durée, voix, étalement des départs, demi-tons, part d'applaudissements]
const COURTS = [...['1yell1', '1yell2', '1yell7', '1yell9', '1yell14', '1yell15', '2yell1', '2yell9', '2yell10', '3yell3', '3yell4', '3grunt1', '3grunt5', 'yell7', 'yell12', 'yell13'].map(n => ['hael', H(n)]), ...['attack1', 'attack3', 'damaged1', 'jump3'].flatMap(n => [1, 2, 3].map(t => ['cici', C(t, n)]))]
const LONGS = [...['1yell3', '1yell10', '1yell12', '2yell2', '2yell3', '2yell4', '2yell8', '3yell1', '3yell2', '3yell9', '3yell10', '3yell11', 'yell1', 'yell2', 'yell4', 'yell10', 'yell11'].map(n => ['hael', H(n)]), ['rage', '']]
const FOULE = {
  oh: [4, -19.5, 2, 50, 0.6, [-4, 3], 0, [...COURTS, ...LONGS]],
  ouh: [3, -19, 2.1, 45, 0.4, [-6, 1], 0, [...COURTS, ...LONGS]],
  rale: [3, -19.5, 2.2, 36, 0.7, [-8, -1], 0, [...COURTS, ...LONGS]],
  acclame: [3, -19, 3.6, 60, 1.6, [-3, 3], 0.9, [...LONGS, ...COURTS]],
  ko: [2, -14.5, 5.4, 90, 2.6, [-3, 3], 1.1, [...LONGS, ...COURTS]],
}

function chercher(nom) {
  const s = SOURCES[nom], f = join(CACHE, nom + (s.fichier.endsWith('.zip') ? '.zip' : s.fichier.slice(-4)))
  mkdirSync(CACHE, { recursive: true })
  if (!existsSync(f)) execFileSync('curl', ['-sfL', '--retry', '3', '-o', f, OGA + s.fichier])
  if (createHash('sha256').update(readFileSync(f)).digest('hex') !== s.sha) throw Error(`${f} : ce n'est pas le fichier attendu, efface-le et recommence`)
  if (!f.endsWith('.zip')) return () => f
  const d = join(CACHE, nom)
  if (!existsSync(d)) execFileSync('unzip', ['-qo', f, '-d', d])
  return dedans => join(d, dedans)
}
const ouvertes = {}, decodees = {}
/** Une prise entière, en mono à 48 kHz. */
function prise(source, dedans) {
  const f = (ouvertes[source] ??= chercher(source))(dedans)
  // Le souffle est enregistré tout bas : on retire le bruit de la pièce.
  const filtre = source === 'fatigue' ? ['-af', 'afftdn=nr=18:nf=-44'] : []
  return decodees[f] ??= new Float32Array(new Uint8Array(execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, ...filtre, '-ac', '1', '-ar', SR, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })).buffer)
}
/** Rejoue plus lentement : la note descend et la gorge s'allonge, comme chez quelqu'un de plus grand. Interpolation d'Hermite. */
function lire(x, depart, duree, demiTons) {
  const pas = 2 ** (demiTons / 12), n = Math.floor(duree * SR / pas), y = new Float32Array(n), d = depart * SR
  for (let i = 0; i < n; i++) {
    const p = d + i * pas, k = Math.floor(p), u = p - k, [a, b, c, e] = [x[k - 1] ?? 0, x[k] ?? 0, x[k + 1] ?? 0, x[k + 2] ?? 0]
    y[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)))
  }
  return y
}
function fondre(y, entree, fin) {
  const a = entree * SR, b = Math.min(fin * SR, y.length * 0.5)
  for (let i = 0; i < y.length; i++) y[i] *= Math.min(1, i / a) * Math.sin(Math.PI / 2 * Math.min(1, (y.length - i) / b))
  return y
}
/** Passe-haut ou passe-bas du second ordre. */
function passe(y, f, haut) {
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / 1.414, k = haut ? (1 + c) / 2 : (1 - c) / 2
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < y.length; i++) {
    const x = y[i], v = (k * (x + x2) + (haut ? -2 : 2) * k * x1 + 2 * c * y1 - (1 - al) * y2) / (1 + al)
    x2 = x1; x1 = x; y2 = y1; y1 = v; y[i] = v
  }
  return y
}
/** Le moment le plus fort, sur 50 ms, en dB. */
function force(voies) {
  let max = 0
  for (let i = 0; i + 2400 <= voies[0].length; i += 480) {
    let s = 0
    for (const v of voies) for (let j = i; j < i + 2400; j++) s += v[j] * v[j]
    max = Math.max(max, s / 2400 / voies.length)
  }
  return 10 * Math.log10(max + 1e-12)
}
function ecrire(nom, voies, niveau) {
  const g = 10 ** ((niveau - force(voies)) / 20), n = voies[0].length, o = new Float32Array(n * voies.length)
  // Au-dessus de 0,7, la crête s'arrondit au lieu de casser.
  const doux = v => Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.25 * Math.tanh((Math.abs(v) - 0.7) / 0.25))
  voies.forEach((v, c) => { for (let i = 0; i < n; i++) o[i * voies.length + c] = doux(v[i] * g) })
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', SR, '-ac', voies.length, '-i', '-', '-c:a', 'libvorbis', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-q:a', '7', join(sortie, nom + '.ogg')].map(String), { input: Buffer.from(o.buffer) })
}
/** Un hasard qui retombe toujours pareil. */
const hasard = graine => () => { graine = graine + 0x6d2b79f5 | 0; let t = Math.imul(graine ^ graine >>> 15, 1 | graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 }
/** Le début utile d'une prise : là où elle passe à 26 dB sous son sommet. */
function debut(x) {
  let max = 0, i = 0
  for (const v of x) max = Math.max(max, Math.abs(v))
  while (Math.abs(x[i]) < max * 0.05) i++
  return Math.max(0, i / SR - 0.01)
}

mkdirSync(sortie, { recursive: true })
const voulu = nom => !choix.length || choix.some(c => nom.startsWith(c))
let faits = 0
for (const [qui, gestes] of Object.entries(VOIX)) for (const [geste, [niveau, ...prises]] of Object.entries(gestes)) prises.forEach(([s, f, t, d, demi], k) => {
  const nom = `voix-${qui}-${geste}-${k + 1}`
  if (!voulu(nom)) return
  const y = passe(fondre(lire(prise(s, f), t, d, demi), 0.004, Math.min(0.3, d * 0.28)), qui === 'ilse' ? 130 : 80, true)
  ecrire(nom, [y], niveau); faits++
})
for (const [genre, [tirages, niveau, duree, voix, etale, [bas, haut], claque, pool]] of Object.entries(FOULE)) for (let k = 1; k <= tirages; k++) {
  const nom = `foule-${genre}-${k}`
  if (!voulu(nom)) continue
  const h = hasard(createHash('md5').update(nom).digest().readInt32LE()), n = Math.floor(duree * SR), m = [new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < voix; i++) {
    const [s, f] = pool[Math.floor(h() * pool.length)], x = prise(s, f), loin = 0.35 + 0.65 * h(), t = debut(x)
    const y = passe(fondre(lire(x, t, Math.min(x.length / SR - t, 2.2), bas + (haut - bas) * h()), 0.02, 0.3), 7500 - 4500 * loin, false)
    let e = 1e-9
    for (const v of y) e = Math.max(e, Math.abs(v))
    const place = (h() < 0.5 ? -1 : 1) * (0.25 + 0.7 * h()), g = (1.1 - loin) * (0.6 + 0.4 * h()) / e, o = Math.floor(etale * h() * h() * SR)
    for (const [c, sens] of [[0, -1], [1, 1]]) {
      const gc = g * Math.sqrt((1 + sens * place) / 2)
      for (let j = 0; j < y.length && o + j < n; j++) m[c][o + j] += y[j] * gc
    }
  }
  if (claque) {
    // Les mains partent après les gorges et durent plus qu'elles.
    const x = prise('mains', ''), y = lire(x, 2 + h() * (x.length / SR - duree - 3), duree, -1)
    const [fm, fy] = [force(m), force([y])], g = claque * 10 ** ((fm - fy) / 20)
    for (let i = 0; i < n && i < y.length; i++) for (const v of m) v[i] += y[i] * g * Math.min(1, i / (0.5 * SR))
  }
  ecrire(nom, m.map(v => passe(fondre(v, 0.02, Math.min(0.9, duree / 3)), 160, true)), niveau); faits++
}
console.log(`${faits} voix`)
