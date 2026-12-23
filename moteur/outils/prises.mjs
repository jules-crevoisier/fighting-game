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
// La rumeur : douze lecteurs français de LibriVox, enregistrements versés au domaine public. On ne prend que le début de chaque fichier.
const LECTEURS = {
  'jl': ['fables_de_la_fontaine_05_jl_librivox/fables_vol05_02_lafontaine_64kb.mp3', '1d4075b1b3d5f78f19ed5bcf004e7b16805f0742b89d81c00fef316ede232d85'],
  'ezwa': ['keraban-le-tetu_ezwa_1001_librivox/kerabanletetu_02_verne_64kb.mp3', 'a312382d15a043267bb32a0d7b5b95e15d1369b84e54c7495e6b7cabacf1fe24'],
  'ar': ['princesse_monpensier_ar_librivox/monpensier_lafayette_64kb.mp3', '05183c7a01645dc59af1a525fa835a46f893a5e95d78e2c7a5ce9ddf942c53b7'],
  'jcg': ['maria_chapdelaine_jcg_0810_librivox/mariachapdelaine_fr_02_hemon_64kb.mp3', '2fa8a106846f84d8ba12770f2b6f91c7fdbaa463569675cd9c1ab80026d66ff8'],
  'enko': ['regrets_sur_ma_vieille_robe_de_chambre_enko_0808_librivox/regrets_diderot_64kb.mp3', '3e4616c49d3a68e05b2258b0e649e08af091ff6b978be6fddfe372404b2bf8ce'],
  'aldr': ['discours_sur_les_sciences_et_les_arts_aldr_0812_librivox/discourssciencesetarts_2_rousseau_64kb.mp3', '684b318c31f35670ffbddbe8f5eb13190030519c1bee7d2764ab71d284873920'],
  'cj': ['grand_meaulnes_2004_librivox/grandmeaulnes_02_alainfournier_64kb.mp3', '3e3ee4644b40424b36acdf5f92c6b00776bcf40f659e456372175aec446bd1c9'],
  'aida': ['cassenoisette_1904_librivox/cassenoisette_02_hoffmann_64kb.mp3', 'b0bb510c4656887caefc3b288f7037c9f52388764b2fe404e4ea0334378827fc'],
  'bernard': ['dernier_des_mohicans_1604_librivox/derniermohicans_02_cooper_64kb.mp3', '37705792f5116ddb582e540ae78053248c480762d27fbfa98569a009db81c28c'],
  'margot': ['homme_a_loreille_cassee_1904_librivox/hommeoreillecassee_01_about_64kb.mp3', '0dcd3e8938b5d8761c1a65453e2c39cdea3aff97561aa14af14977beebe461eb'],
  'contes': ['contes_du_jour_et_de_la_nuit_1910_librivox/contesjouretnuit_02_maupassant_64kb.mp3', '83120bb0d30fd71244ea57aa91426f39a1c30efbd91c1fe07234f862fbb06d62'],
  'maldoror': ['chantsmaldoror_1110_librivox/chantsmaldoror_1_02_lautreamont_64kb.mp3', 'cfbe319609792a4ba47adc89400ff7bd64afb2ff01fec7daabe99045531b4e54'],
}
const H = n => `yelling sounds/${n}.wav`
const C = (t, n) => `RPG Voice Starter Pack/Type ${t}/${n}.wav`

// Une seule personne par combattant et par registre. [source, fichier dans l'archive, départ, durée, demi-tons]
const VOIX = {
  // Le troisième homme de HaelDB, la gorge la plus longue des quatre, encore descendue : las et profond.
  bastien: {
    effort: [-19, ['hael', H('3grunt3'), 0, 0.42, -5], ['hael', H('3grunt4'), 0.25, 0.26, -5], ['hael', H('3grunt5'), 0.14, 0.36, -5], ['hael', H('3yell4'), 0.2, 0.42, -5]],
    'gros-effort': [-15, ['hael', H('3grunt2'), 0.28, 0.6, -5], ['hael', H('3yell5'), 0.53, 0.65, -5], ['hael', H('3yell8'), 0.17, 0.7, -5]],
    'grand-coup': [-12, ['hael', H('3yell14'), 0.23, 0.9, -5], ['hael', H('3yell11'), 0.47, 0.95, -4], ['hael', H('3yell12'), 0.08, 0.85, -4]],
    douleur: [-17, ['hael', H('3grunt6'), 0.4, 0.5, -5], ['hael', H('3grunt2'), 0.28, 0.45, -5], ['hael', H('3yell3'), 0.23, 0.35, -5]],
    'grosse-douleur': [-13.5, ['hael', H('3yell10'), 0.2, 0.95, -4], ['hael', H('3yell13'), 0.3, 0.9, -4], ['hael', H('3yell16'), 0.24, 0.95, -4]],
    ko: [-12.5, ['hael', H('3yell1'), 0.38, 1.5, -4], ['hael', H('3yell16'), 0.24, 2.4, -4], ['hael', H('3yell9'), 0.36, 1.6, -4]],
    souffle: [-29, ['fatigue', '', 0.1, 0.55, -2], ['fatigue', '', 1.26, 0.45, -2], ['fatigue', '', 2.4, 0.55, -2]],
  },
  // Efforts et douleurs brèves : cicifyre, sa voix la plus mûre. Longues douleurs et rage : AuraVoice. Descendues à la même taille.
  ilse: {
    effort: [-19.5, ['cici', C(3, 'attack1'), 0.01, 0.25, -4], ['cici', C(3, 'jump1'), 0.01, 0.25, -4], ['cici', C(2, 'attack1'), 0.02, 0.3, -5]],
    'gros-effort': [-15, ['cici', C(3, 'attack3'), 0, 0.38, -4], ['cici', C(2, 'attack3'), 0.01, 0.32, -5]],
    'grand-coup': [-12, ['rage', '', 0.11, 1.25, -3], ['rage', '', 0.11, 1.05, -4]],
    douleur: [-17.5, ['cici', C(3, 'damaged1'), 0, 0.3, -4], ['cici', C(3, 'damaged3'), 0, 0.36, -4], ['cici', C(3, 'damaged2'), 0.01, 0.3, -4], ['cici', C(2, 'damaged1'), 0.01, 0.46, -5], ['cici', C(2, 'damaged2'), 0.01, 0.31, -5]],
    'grosse-douleur': [-13.5, ['aura', '', 0.34, 0.8, -3], ['aura', '', 2.09, 0.62, -3], ['aura', '', 7.33, 0.76, -3]],
    ko: [-12.5, ['aura', '', 4.91, 1.2, -3], ['aura', '', 9.38, 0.92, -3], ['aura', '', 11.69, 0.9, -3]],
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

function telecharger(f, url, sha, debut) {
  mkdirSync(CACHE, { recursive: true })
  if (!existsSync(f)) execFileSync('curl', ['-sfL', '--retry', '3', ...(debut ? ['-r', `0-${debut - 1}`] : []), '-o', f, url])
  if (createHash('sha256').update(readFileSync(f)).digest('hex') !== sha) throw Error(`${f} : ce n'est pas le fichier attendu, efface-le et recommence`)
  return f
}
function chercher(nom) {
  if (nom === 'lecteur') return qui => telecharger(join(CACHE, `lecteur-${qui}.mp3`), 'https://archive.org/download/' + LECTEURS[qui][0], LECTEURS[qui][1], 1200000)
  const s = SOURCES[nom], f = join(CACHE, nom + (s.fichier.endsWith('.zip') ? '.zip' : s.fichier.slice(-4)))
  telecharger(f, OGA + s.fichier, s.sha)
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
/** Une cloche ou une étagère d'aigus : `db` à partir de `f`, ou autour de `f` si `q` est donné. */
function egaliser(y, f, db, q) {
  const A = 10 ** (db / 40), w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * (q ?? 0.707)), r = 2 * Math.sqrt(A) * al
  const [b0, b1, b2, a0, a1, a2] = q ? [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]
    : [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < y.length; i++) {
    const x = y[i], v = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1; x1 = x; y2 = y1; y1 = v; y[i] = v
  }
  return y
}
// Les deux actrices d'Ilse, ramenées au même timbre : celle des longues douleurs était plus sourde et plus nasale.
const TIMBRE = { cici: [[3500, -1.5]], aura: [[3500, 5], [850, -3, 0.8], [260, 2.5, 0.9]], rage: [[3500, 3], [600, -3, 0.9], [260, 4, 0.9]] }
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
/** Les quais renvoient les voix : des échos au hasard, de plus en plus faibles et sourds. `tour` : la fin revient au début. */
function quais(m, h, part, tour) {
  const n = m[0].length, sourd = m.map(v => passe(Float32Array.from(v), 2600, false))
  for (let k = 0; k < 260; k++) {
    const t = 0.02 + 1.3 * h() ** 1.5, g = part * Math.exp(-t / 0.42) * (h() < 0.5 ? -1 : 1), d = Math.floor(t * SR), de = sourd[k % 2], vers = m[h() < 0.5 ? 0 : 1]
    for (let i = tour ? 0 : d; i < n; i++) vers[i] += g * de[i >= d ? i - d : i - d + n]
  }
  return m
}
const moyenne = voies => 10 * Math.log10(voies.reduce((s, v) => s + v.reduce((s, x) => s + x * x, 0) / v.length, 0) / voies.length)
function ecrire(nom, voies, niveau, mesure = force) {
  const g = 10 ** ((niveau - mesure(voies)) / 20), n = voies[0].length, o = new Float32Array(n * voies.length)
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
  for (const [f, db, q] of (qui === 'ilse' && TIMBRE[s]) || []) egaliser(y, f, db, q)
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
  quais(m, h, 0.12)
  ecrire(nom, m.map(v => passe(fondre(v, 0.02, Math.min(0.9, duree / 3)), 160, true)), niveau); faits++
}
// Deux boucles de 32 s : le public qui attend, puis qui s'échauffe. [niveau, bouches, cris, mains]
for (const [nom, [niveau, bouches, cris, mains]] of Object.entries({ murmure: [-36, 26, 5, 0], chaude: [-29, 34, 70, 0.7] })) {
  if (!voulu(nom)) continue
  const n = 32 * SR, h = hasard(createHash('md5').update(nom).digest().readInt32LE()), m = [new Float32Array(n), new Float32Array(n)]
  const poser = (y, o, g, place) => { for (const [c, sens] of [[0, -1], [1, 1]]) { const k = g * Math.sqrt((1 + sens * place) / 2); for (let j = 0; j < y.length; j++) m[c][(o + j) % n] += y[j] * k } }
  const qui = Object.keys(LECTEURS)
  for (let i = 0; i < bouches; i++) {
    // Chacun dit deux ou trois bouts de phrase, se tait, reprend : jamais assez pour qu'on suive.
    const x = prise('lecteur', qui[i % qui.length]), place = h() * 2 - 1, loin = 0.35 + 0.65 * h(), demi = h() * 5 - 2.5
    for (let t = h() * 3; t < 32;) {
      const d = 1 + 2.6 * h(), y = passe(fondre(lire(x, 35 + h() * (x.length / SR - 45), d, demi), 0.05, 0.15), 6000 - 4000 * loin, false)
      poser(y, Math.floor(t * SR), (1.1 - loin) * 10 ** ((-26 - force([y])) / 20), place)
      t += d + 1.6 * h() * h()
    }
  }
  const pool = [...COURTS, ...LONGS]
  for (let i = 0; i < cris; i++) {
    const x = prise(...pool[Math.floor(h() * pool.length)]), t = debut(x), y = passe(fondre(lire(x, t, Math.min(x.length / SR - t, 1.6), h() * 6 - 4), 0.02, 0.25), 3200, false)
    poser(y, Math.floor(h() * n), 10 ** ((-27 - 6 * h() - force([y])) / 20), h() * 2 - 1)
  }
  if (mains) for (let t = 0; t < 32; t += 4) {
    // Des bouffées d'applaudissements, là où le combat a plu.
    const x = prise('mains', ''), y = fondre(lire(x, 2 + h() * (x.length / SR - 9), 3 + 2 * h(), -1), 0.8, 1.5)
    if (h() < mains) poser(y, Math.floor((t + h()) * SR), 10 ** ((-25 - 5 * h() - force([y])) / 20), h() * 1.6 - 0.8)
  }
  quais(m, h, 0.14, true)
  ecrire(nom, m.map(v => { passe(v, 170, true); return v }), niveau, moyenne); faits++
}
console.log(`${faits} sons de voix`)
