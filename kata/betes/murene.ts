// La murène d'Ilse : un long ruban (6 m) dressé derrière elle, tête haute au-dessus de sa tête, gueule entrouverte.
// Son corps est une courbe passant par cinq points de contrôle ; une onde court de la queue vers la tête et
// s'éteint avant le cou (la tête guette, immobile, c'est ce qui la rend menaçante). La frappe s'étire.
import { courbe, ease, mix, mixP, piste, type Chaine, type Geste, type Image, type P2 } from './bete.ts'
const N = 30
type Pose = { c: P2[], gueule: number, onde: number, epais?: number }       // 5 points de contrôle, de la queue à la tête
const melange = (a: Pose, b: Pose, u: number): Pose => ({ c: a.c.map((p, i) => mixP(p, b.c[i], u)), gueule: mix(a.gueule, b.gueule, u), onde: mix(a.onde, b.onde, u), epais: mix(a.epais ?? 1, b.epais ?? 1, u) })
// Épaisse à la base (elle sort de l'ombre d'Ilse), à peine plus fine au cou, tête large.
const rayon = (k: number) => { const u = k / (N - 1); return u < .06 ? .2 + u * 2.6 : .36 - .1 * u + (u > .88 ? .07 * Math.sin(Math.PI * (u - .88) / .12 * .5) : 0) }
function corps(p: Pose, t: number, vitesse = 1): Image {
  const pts = courbe(p.c, N), e = p.epais ?? 1
  const normale = (q: P2[], k: number): P2 => { const a = q[Math.max(0, k - 1)], b = q[Math.min(q.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
  // onde transversale : part de la base, s'éteint avant le cou (la tête guette, immobile)
  const o = pts.map((q, k) => {
    const u = k / (N - 1), n = normale(pts, k), amp = p.onde * .15 * Math.sin(Math.PI * Math.min(1, u / .78)) * (u < .78 ? 1 : 0), ph = Math.sin(u * 9 - t * .11 * vitesse)
    return [q[0] + n[0] * amp * ph, q[1] + n[1] * amp * ph] as P2
  })
  const tete = o[N - 1], cou = o[N - 3], dx = tete[0] - cou[0], dy = tete[1] - cou[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l
  const tourne = (ang: number, len: number): P2 => { const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [tete[0] + (ux * c - uy * s) * len, tete[1] + (uy * c + ux * s) * len] }
  // nageoire dorsale : un ruban continu sur le dos, de la base à la nuque, qui ondule avec un temps de retard
  const dos = [] as P2[], rd = [] as number[]
  for (let k = 3; k <= N - 4; k += 2) { const n = normale(o, k), u = k / (N - 1), h = (rayon(k) * e + .17 + .06 * Math.sin(u * 14 - t * .11 * vitesse - 1)); dos.push([o[k][0] + n[0] * h, o[k][1] + n[1] * h]); rd.push(.04 + .11 * Math.sin(Math.PI * (k - 3) / (N - 7))) }
  const chaines: Chaine[] = [
    { nom: 'corps', pts: o, r: o.map((_, k) => rayon(k) * e) },
    { nom: 'nageoire', pts: dos, r: rd },
    { nom: 'machoire_haut', pts: [tete, tourne(p.gueule * .5 + 4, .42), tourne(p.gueule * .5 + 2, .8)], r: [.33 * e, .23 * e, .07 * e] },
    { nom: 'machoire_bas', pts: [tete, tourne(-p.gueule * .8 - 8, .38), tourne(-p.gueule * .8 - 6, .7)], r: [.27 * e, .15 * e, .05 * e] },
  ]
  return { chaines, oeil: [tete[0] + ux * .16 - uy * .16, tete[1] + uy * .16 + ux * .16], gueule: p.gueule }
}
// Poses (six points de contrôle, de la base à la tête) : base ancrée au sol derrière Ilse, corps en S, tête au-dessus d'elle.
const guetA: Pose = { c: [[-2.3, 0], [-.9, .8], [-2.0, 1.9], [-1.1, 3.2], [-.1, 3.75], [.8, 3.3]], gueule: 22, onde: 1 }
const guetB: Pose = { c: [[-2.3, 0], [-1.0, .9], [-1.9, 2.0], [-1.2, 3.35], [-.2, 3.95], [.7, 3.6]], gueule: 14, onde: 1 }
const arme: Pose = { c: [[-2.3, 0], [-1.2, .7], [-2.4, 1.6], [-2.2, 3.0], [-1.3, 3.5], [-.6, 3.0]], gueule: 44, onde: .5 }           // elle se ramasse en arrière, gueule qui s'ouvre
const mord: Pose = { c: [[-2.1, 0], [-1.0, .9], [0, 1.6], [1.3, 1.75], [2.5, 1.55], [3.6, 1.3]], gueule: 62, onde: 0, epais: .88 }   // détente : tout le corps devient une ligne
const ferme: Pose = { c: [[-2.1, 0], [-1.0, .9], [0, 1.6], [1.3, 1.7], [2.5, 1.45], [3.5, 1.2]], gueule: 0, onde: 0, epais: .88 }
const boucle: Pose = { c: [[-2.1, 0], [-.5, .6], [1.6, .7], [3.4, 1.2], [3.5, 2.5], [2.4, 2.6]], gueule: 44, onde: .2 }               // elle passe derrière l'adversaire
const serre: Pose = { c: [[-2.1, 0], [-.3, .6], [1.6, .6], [3.1, 1.0], [3.1, 2.0], [2.2, 1.7]], gueule: 4, onde: 0, epais: 1.05 }
const tire: Pose = { c: [[-2.4, 0], [-1.3, .7], [-.2, .8], [1.3, 1.1], [1.6, 1.9], [.9, 1.5]], gueule: 4, onde: 0, epais: 1.1 }       // tout revient vers Ilse : l'autre est tiré de 1,3 m
const couchee: Pose = { c: [[-2.6, 0], [-1.8, .1], [-.9, .08], [0, .12], [.8, .1], [1.5, .2]], gueule: 4, onde: .5, epais: .7 }
const couchee2: Pose = { c: [[-2.6, 0], [-1.8, .08], [-.9, .12], [0, .08], [.8, .14], [1.55, .28]], gueule: 10, onde: .5, epais: .7 }
const jaillit: Pose = { c: [[-2.3, 0], [-1.2, .1], [-.1, .25], [1.0, .9], [1.8, 1.8], [2.5, 2.7]], gueule: 60, onde: 0, epais: .9 }
const touchee: Pose = { c: [[-2.4, 0], [-1.6, .8], [-2.7, 1.5], [-2.9, 2.6], [-2.3, 3.0], [-1.7, 2.3]], gueule: 52, onde: 1.7, epais: .9 }  // rejetée en arrière, elle se tord
const tasse: Pose = { c: [[-2.3, 0], [-1.2, .5], [-2.0, 1.2], [-1.4, 2.1], [-.6, 2.5], [.2, 2.2]], gueule: 12, onde: 1.3, epais: .92 }
const rentree: Pose = { c: [[-.8, 0], [-.6, .02], [-.4, .01], [-.2, .02], [0, .01], [.15, .02]], gueule: 0, onde: 0, epais: .3 }          // elle redevient l'ombre d'Ilse

const geste = (nom: string, images: number, cles: { f: number, nom: string, v: Pose, e?: keyof typeof ease }[], o: Partial<Geste> & { vitesse?: (t: number) => number } = {}): Geste => {
  const p = piste(cles, melange)
  return { nom, images, cles: cles.map(c => ({ f: c.f, nom: c.nom })), ...o, image: t => corps(p(t), o.vitesse ? o.vitesse(t) : t) }
}
export const guet = geste('guet', 120, [{ f: 0, nom: 'guet', v: guetA }, { f: 60, nom: 'se hausse', v: guetB }, { f: 120, nom: 'guet', v: guetA }], { boucle: true, vitesse: t => t / 120 * 2 * Math.PI * 2 / .11 })
export const morsure = geste('morsure', 54, [
  { f: 0, nom: 'guet', v: guetA }, { f: 16, nom: 'armé', v: arme, e: 'out' }, { f: 22, nom: 'armé tenu', v: arme },
  { f: 24, nom: 'impact', v: mord, e: 'in' }, { f: 27, nom: 'se referme', v: ferme, e: 'sec' }, { f: 34, nom: 'tenue', v: ferme }, { f: 53, nom: 'guet', v: guetA },
], { donnees: { depart: 24, actif: 4, retour: 26 } })
export const ordre = geste('ordre', 54, [
  { f: 0, nom: 'guet', v: guetA }, { f: 14, nom: 'armé', v: arme, e: 'out' }, { f: 22, nom: 'boucle', v: boucle, e: 'in' },
  { f: 26, nom: 'impact', v: serre, e: 'sec' }, { f: 30, nom: 'serre', v: serre }, { f: 40, nom: 'tire', v: tire, e: 'io' }, { f: 53, nom: 'guet', v: guetA },
], { donnees: { depart: 26, actif: 4, retour: 24 } })
export const embuscade = geste('embuscade', 96, [{ f: 0, nom: 'couchée', v: couchee }, { f: 48, nom: 'frémit', v: couchee2 }, { f: 96, nom: 'couchée', v: couchee }], { boucle: true, vitesse: t => t / 96 * 2 * Math.PI / .11 })
export const coucher = geste('coucher', 24, [{ f: 0, nom: 'guet', v: guetA }, { f: 23, nom: 'couchée', v: couchee, e: 'io' }])
export const sortie = geste('sortie', 40, [
  { f: 0, nom: 'couchée', v: couchee }, { f: 7, nom: 'armé', v: couchee2, e: 'out' }, { f: 10, nom: 'impact', v: jaillit, e: 'in' }, { f: 16, nom: 'tenue', v: { ...jaillit, gueule: 4 }, e: 'sec' }, { f: 39, nom: 'guet', v: guetA },
], { donnees: { depart: 10, actif: 4, retour: 26 } })
export const blessee = geste('blessee', 30, [{ f: 0, nom: 'guet', v: guetA }, { f: 2, nom: 'touchée', v: touchee, e: 'sec' }, { f: 12, nom: 'se tord', v: tasse, e: 'io' }, { f: 29, nom: 'guet', v: guetA }])
export const rentrer = geste('rentrer', 20, [{ f: 0, nom: 'guet', v: guetA }, { f: 8, nom: 'se tasse', v: tasse, e: 'in' }, { f: 19, nom: 'rentrée', v: rentree, e: 'in' }])
