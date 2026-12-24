// Le dogue de Bastien : massif, bas, collé au sol, gueule ouverte derrière lui. Vu de profil, tourné vers
// l'adversaire. Squelette : bassin, poitrail, tête et quatre pattes à deux os (plus le jarret à l'arrière), queue
// courte, oreille cassée. Tout le poids est devant : poitrail énorme, arrière-train plus étroit.
import { ease, genou, mix, mixP, piste, type Chaine, type Geste, type Image, type P2 } from './bete.ts'
type Pose = { h: P2, c: P2, t: P2, ang: number, gueule: number, pa: P2, pb: P2, qa: P2, qb: P2, queue: number, epais?: number }
const melange = (a: Pose, b: Pose, u: number): Pose => ({
  h: mixP(a.h, b.h, u), c: mixP(a.c, b.c, u), t: mixP(a.t, b.t, u), ang: mix(a.ang, b.ang, u), gueule: mix(a.gueule, b.gueule, u),
  pa: mixP(a.pa, b.pa, u), pb: mixP(a.pb, b.pb, u), qa: mixP(a.qa, b.qa, u), qb: mixP(a.qb, b.qb, u), queue: mix(a.queue, b.queue, u), epais: mix(a.epais ?? 1, b.epais ?? 1, u),
})
const dir = (o: P2, ang: number, len: number): P2 => [o[0] + Math.cos(ang * Math.PI / 180) * len, o[1] + Math.sin(ang * Math.PI / 180) * len]
function corps(p: Pose, souffle = 0): Image {
  // la tête est faite pour une gueule ouverte de 38 degrés au plus : au-delà il redevient un crocodile. On borne ici,
  // et les poses qui veulent « plus ouvert » renversent la tête et le cou entiers.
  p = { ...p, gueule: Math.min(p.gueule, 34) }
  const e = p.epais ?? 1, c: P2 = [p.c[0], p.c[1] + souffle * .04], milieu = mixP(p.h, c, .5)
  const garrot: P2 = [c[0] - .05, c[1] + .38], nuque = mixP(garrot, p.t, .55)
  const avant = (pied: P2, dx: number, k: number): Chaine => { const ep: P2 = [c[0] + dx, c[1] - .25], co0 = genou(ep, [pied[0], pied[1] + .16], .72, .7, -1), co: P2 = [co0[0], Math.max(co0[1], .2)]; return { nom: 'patte_avant', pts: [ep, co, [pied[0], pied[1] + .16], [pied[0] + .2, pied[1] + .1]], r: [.42 * k * e, .26 * k * e, .19 * k, .17 * k] } }
  const arriere = (pied: P2, dx: number, k: number): Chaine => { const ha: P2 = [p.h[0] + dx, p.h[1] - .1], jarret: P2 = [pied[0] - .22, pied[1] + .52], gr0 = genou(ha, jarret, .7, .62, 1), gr: P2 = [gr0[0], Math.max(gr0[1], .2)]; return { nom: 'patte_arriere', pts: [ha, gr, jarret, [pied[0], pied[1] + .13], [pied[0] + .18, pied[1] + .1]], r: [.34 * k * e, .2 * k * e, .12 * k, .12 * k, .12 * k] } }
  const chaines: Chaine[] = [
    { nom: 'tronc', pts: [p.h, milieu, c, garrot], r: [.36 * e, .5 * e, (.84 + souffle * .03) * e, .62 * e] },
    { nom: 'cou', pts: [garrot, nuque, p.t], r: [.62 * e, .6 * e, .54 * e] },
    // tête : point fixe au crâne, charnière, puis chaque mâchoire jusqu'à son bout (le moteur habille la gueule dessus)
    { nom: 'crane', pts: [p.t, dir(p.t, p.ang + 60, .3)], r: [.54 * e, .4 * e] },
    { nom: 'machoire_haut', pts: [p.t, dir(p.t, p.ang + p.gueule * .35 + 6, .44), dir(p.t, p.ang + p.gueule * .35 + 2, .8)], r: [.52 * e, .44 * e, .34 * e] },   // gueule courte et massive : jamais un museau de crocodile
    { nom: 'machoire_bas', pts: [dir(p.t, p.ang - 80, .2), dir(p.t, p.ang - p.gueule * .75 - 22, .46), dir(p.t, p.ang - p.gueule * .75 - 14, .76)], r: [.38 * e, .3 * e, .22 * e] },
    { nom: 'oreille', pts: [dir(p.t, p.ang + 115, .38), dir(p.t, p.ang + 128, .66), dir(p.t, p.ang + 136, .9)], r: [.18, .13, .05] },
    arriere(p.qb, .18, .88), avant(p.pb, .3, .88), arriere(p.qa, -.1, 1), avant(p.pa, -.05, 1),
    { nom: 'queue', pts: [dir(p.h, 170, .4), dir(dir(p.h, 170, .4), p.queue, .4), dir(dir(dir(p.h, 170, .4), p.queue, .4), p.queue + 20, .3)], r: [.16, .1, .05] },
  ]
  // pleine taille (six crocs) : à trois crocs le garrot arrive à la tête du combattant
  const K = 1.5, g = (q: P2): P2 => [q[0] * K, q[1] * K]
  return { chaines: chaines.map(c => ({ nom: c.nom, pts: c.pts.map(g), r: c.r.map(x => x * K) })), oeil: g(dir(p.t, p.ang + 62, .3)), gueule: p.gueule }
}
const sol = { pa: [-1.35, 0] as P2, pb: [-.95, 0] as P2, qa: [-3.25, 0] as P2, qb: [-2.85, 0] as P2 }
const guetA: Pose = { h: [-3.05, 1.42], c: [-1.55, 1.56], t: [-.45, 1.95], ang: -10, gueule: 20, ...sol, queue: 150 }
const guetB: Pose = { h: [-3.05, 1.46], c: [-1.5, 1.46], t: [-.42, 1.82], ang: -14, gueule: 34, ...sol, queue: 140 }
const arme: Pose = { h: [-3.3, 1.05], c: [-1.95, 1.2], t: [-1.0, 1.3], ang: 10, gueule: 56, ...sol, queue: 110 }                     // il s'écrase sur l'arrière-train, tête rentrée
const mord: Pose = { h: [-1.55, 1.6], c: [-.05, 1.7], t: [1.25, 1.82], ang: 8, gueule: 74, pa: [.5, .5], pb: [.95, .7], qa: [-3.0, 0], qb: [-2.6, 0], queue: 190 }
const ferme: Pose = { ...mord, t: [1.3, 1.62], ang: -12, gueule: 0, pa: [.25, 0], pb: [.7, 0], c: [0, 1.55] }
const retour: Pose = { h: [-2.6, 1.45], c: [-1.1, 1.5], t: [-.1, 1.8], ang: -8, gueule: 14, pa: [-.9, 0], pb: [-.5, 0], qa: [-3.0, 0], qb: [-2.6, 0], queue: 160 }
const charge1: Pose = { h: [-2.0, 1.25], c: [-.5, 1.15], t: [.55, 1.0], ang: -22, gueule: 16, pa: [.3, .25], pb: [.7, .45], qa: [-2.9, 0], qb: [-2.5, 0], queue: 185 }   // tête basse, épaules en bélier
const charge2: Pose = { h: [-.3, 1.4], c: [1.1, 1.15], t: [2.15, .95], ang: -24, gueule: 20, pa: [1.2, 0], pb: [1.6, 0], qa: [-.2, .5], qb: [.2, .65], queue: 190 }
const charge3: Pose = { h: [.9, 1.25], c: [2.35, 1.2], t: [3.4, 1.1], ang: -18, gueule: 30, pa: [2.9, .2], pb: [3.3, .4], qa: [.6, 0], qb: [1.0, 0], queue: 185 }
const freine: Pose = { h: [1.0, 1.2], c: [2.4, 1.45], t: [3.3, 1.95], ang: 2, gueule: 12, pa: [3.1, 0], pb: [3.5, 0], qa: [.7, 0], qb: [1.1, 0], queue: 120 }
const couche: Pose = { h: [-3.1, .5], c: [-1.7, .66], t: [-.5, 1.0], ang: -2, gueule: 4, pa: [.7, 0], pb: [-.6, 0], epais: .7, qa: [-2.6, 0], qb: [-2.4, 0], queue: 175 }
const couche2: Pose = { ...couche, c: [-1.7, .7], t: [-.47, 1.08], ang: 2, gueule: 10 }
const bondit: Pose = { h: [-1.9, 1.3], c: [-.4, 2.0], t: [.75, 2.66], ang: 32, gueule: 72, pa: [.4, 1.3], pb: [.8, 1.5], qa: [-2.7, 0], qb: [-2.4, 0], queue: 200 }
const touche: Pose = { h: [-3.5, 1.3], c: [-2.2, 1.75], t: [-1.5, 2.6], ang: 48, gueule: 46, pa: [-1.7, .35], pb: [-1.3, .5], qa: [-3.6, 0], qb: [-3.2, 0], queue: 100, epais: .92 }   // la tête part en l'air, il recule sur l'arrière
const tasse: Pose = { h: [-3.3, 1.15], c: [-1.9, 1.2], t: [-.95, 1.2], ang: -20, gueule: 10, pa: [-1.5, 0], pb: [-1.1, 0], qa: [-3.45, 0], qb: [-3.05, 0], queue: 100, epais: .94 }
const rentre: Pose = { h: [-.6, .1], c: [-.3, .1], t: [0, .1], ang: 0, gueule: 0, pa: [-.2, 0], pb: [-.1, 0], qa: [-.6, 0], qb: [-.5, 0], queue: 180, epais: .2 }

const geste = (nom: string, images: number, cles: { f: number, nom: string, v: Pose, e?: keyof typeof ease }[], o: Partial<Geste> & { souffle?: (t: number) => number } = {}): Geste => {
  const p = piste(cles, melange)
  return { nom, images, cles: cles.map(c => ({ f: c.f, nom: c.nom })), ...o, image: t => corps(p(t), o.souffle ? o.souffle(t) : 0) }
}
export const guet = geste('guet', 96, [{ f: 0, nom: 'guet', v: guetA }, { f: 48, nom: 'halète', v: guetB }, { f: 96, nom: 'guet', v: guetA }], { boucle: true, souffle: t => Math.sin(t / 96 * Math.PI * 8) })
export const morsure = geste('morsure', 54, [
  { f: 0, nom: 'guet', v: guetA }, { f: 16, nom: 'armé', v: arme, e: 'out' }, { f: 22, nom: 'armé tenu', v: arme },
  { f: 24, nom: 'impact', v: mord, e: 'in' }, { f: 26, nom: 'se referme', v: ferme, e: 'lin' }, { f: 34, nom: 'tenue', v: ferme }, { f: 44, nom: 'recule', v: retour }, { f: 53, nom: 'guet', v: guetA },
], { donnees: { depart: 24, actif: 4, retour: 26 } })
export const ordre = geste('ordre', 60, [
  { f: 0, nom: 'guet', v: guetA }, { f: 14, nom: 'armé', v: arme, e: 'out' }, { f: 20, nom: 'armé tenu', v: arme }, { f: 22, nom: 'impact', v: charge1, e: 'in' },
  { f: 29, nom: 'charge', v: charge2, e: 'lin' }, { f: 36, nom: 'charge', v: charge3, e: 'lin' }, { f: 42, nom: 'freine', v: freine, e: 'out' }, { f: 59, nom: 'guet', v: guetA },
], { donnees: { depart: 22, actif: 14, retour: 24 } })
export const embuscade = geste('embuscade', 96, [{ f: 0, nom: 'couché', v: couche }, { f: 48, nom: 'gronde', v: couche2 }, { f: 96, nom: 'couché', v: couche }], { boucle: true, souffle: t => Math.sin(t / 96 * Math.PI * 4) })
export const coucher = geste('coucher', 24, [{ f: 0, nom: 'guet', v: guetA }, { f: 23, nom: 'couché', v: couche }])
export const sortie = geste('sortie', 40, [
  { f: 0, nom: 'couché', v: couche }, { f: 7, nom: 'armé', v: couche2, e: 'out' }, { f: 10, nom: 'impact', v: bondit, e: 'in' }, { f: 16, nom: 'tenue', v: { ...bondit, gueule: 0 }, e: 'sec' }, { f: 39, nom: 'guet', v: guetA },
], { donnees: { depart: 10, actif: 4, retour: 26 } })
export const blessee = geste('blessee', 30, [{ f: 0, nom: 'guet', v: guetA }, { f: 2, nom: 'touché', v: touche, e: 'sec' }, { f: 12, nom: 'se tasse', v: tasse }, { f: 29, nom: 'guet', v: guetA }])
export const rentrer = geste('rentrer', 20, [{ f: 0, nom: 'guet', v: guetA }, { f: 8, nom: 'se tasse', v: tasse, e: 'in' }, { f: 19, nom: 'rentré', v: rentre, e: 'in' }])
// Victoire : il s'assoit lourdement derrière Bastien, poitrail haut, tête levée, gueule fermée, et il souffle.
const assis: Pose = { h: [-3.0, .7], c: [-2.0, 1.95], t: [-1.2, 2.75], ang: 4, gueule: 6, pa: [-1.6, 0], pb: [-1.25, 0], qa: [-2.7, 0], qb: [-2.4, 0], queue: 170 }
const assis2: Pose = { ...assis, c: [-2.0, 2.0], t: [-1.18, 2.82], ang: 8, gueule: 18 }
export const victoire = geste('victoire', 150, [
  { f: 0, nom: 'guet', v: guetA }, { f: 26, nom: 'recule', v: tasse, e: 'io' }, { f: 54, nom: 'assis', v: assis, e: 'io' },
  { f: 100, nom: 'souffle', v: assis2, e: 'io' }, { f: 149, nom: 'assis', v: assis, e: 'io' },
], { souffle: t => Math.sin(t / 48 * Math.PI) })
