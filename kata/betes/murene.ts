// La murène d'Ilse : un long ruban (6 m) dressé derrière elle, tête haute au-dessus de sa tête, gueule entrouverte.
// Son corps est une courbe passant par cinq points de contrôle ; une onde court de la queue vers la tête et
// s'éteint avant le cou (la tête guette, immobile, c'est ce qui la rend menaçante). La frappe s'étire.
import { courbe, ease, mix, mixP, piste, type Chaine, type Geste, type Image, type P2 } from './bete.ts'
const N = 26
type Pose = { c: P2[], gueule: number, onde: number, epais?: number }       // 5 points de contrôle, de la queue à la tête
const melange = (a: Pose, b: Pose, u: number): Pose => ({ c: a.c.map((p, i) => mixP(p, b.c[i], u)), gueule: mix(a.gueule, b.gueule, u), onde: mix(a.onde, b.onde, u), epais: mix(a.epais ?? 1, b.epais ?? 1, u) })
const rayon = (k: number) => { const u = k / (N - 1); return .06 + .3 * Math.sin(Math.PI * Math.min(1, u * 1.25) ** .7) * (u < .8 ? 1 : 1 - (u - .8) * .6) }
function corps(p: Pose, t: number, vitesse = 1): Image {
  const pts = courbe(p.c, N)
  // onde transversale : part de la queue, nulle sur le dernier quart (cou et tête)
  const o = pts.map((q, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = k / (N - 1)
    const amp = p.onde * .16 * Math.sin(Math.PI * Math.min(1, u / .75)) * (u < .75 ? 1 : 0), ph = Math.sin(u * 9 - t * .11 * vitesse)
    return [q[0] - (b[1] - a[1]) / l * amp * ph, q[1] + (b[0] - a[0]) / l * amp * ph] as P2
  })
  const tete = o[N - 1], cou = o[N - 3], dx = tete[0] - cou[0], dy = tete[1] - cou[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l
  const tourne = (ang: number, len: number): P2 => { const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [tete[0] + (ux * c - uy * s) * len, tete[1] + (uy * c + ux * s) * len] }
  const e = p.epais ?? 1
  const chaines: Chaine[] = [
    { nom: 'corps', pts: o, r: o.map((_, k) => rayon(k) * e) },
    { nom: 'machoire_haut', pts: [tete, tourne(p.gueule * .45, .34), tourne(p.gueule * .45, .62)], r: [.27 * e, .19 * e, .07 * e] },
    { nom: 'machoire_bas', pts: [tete, tourne(-p.gueule * .55 - 6, .3), tourne(-p.gueule * .55 - 6, .54)], r: [.22 * e, .13 * e, .05 * e] },
    { nom: 'crete', pts: [o[N - 9], o[N - 6], o[N - 4]].map((q, i) => [q[0] - uy * (.3 + i * .04), q[1] + ux * (.3 + i * .04)] as P2), r: [.05, .09, .06] },
  ]
  return { chaines, oeil: [tete[0] + ux * .1 - uy * .12, tete[1] + uy * .1 + ux * .12], gueule: p.gueule }
}
// Poses : queue ancrée au sol derrière Ilse, corps en S, tête au-dessus d'elle.
const guetA: Pose = { c: [[-2.2, .1], [-1.0, .7], [-1.7, 2.0], [-.5, 3.0], [.45, 2.75]], gueule: 14, onde: 1 }
const guetB: Pose = { c: [[-2.2, .1], [-1.1, .8], [-1.6, 2.1], [-.6, 3.1], [.35, 2.95]], gueule: 9, onde: 1 }
const arme: Pose = { c: [[-2.2, .1], [-1.3, .6], [-2.0, 1.7], [-1.4, 2.9], [-.5, 2.6]], gueule: 34, onde: .5 }          // elle se ramasse en arrière, gueule qui s'ouvre
const mord: Pose = { c: [[-2.0, .1], [-.9, .9], [.2, 1.5], [1.6, 1.45], [3.1, 1.25]], gueule: 58, onde: 0, epais: .9 }    // détente : tout le corps devient une ligne
const ferme: Pose = { c: [[-2.0, .1], [-.9, .9], [.2, 1.5], [1.6, 1.4], [3.0, 1.15]], gueule: 2, onde: 0, epais: .9 }
const boucle: Pose = { c: [[-2.0, .1], [-.4, .5], [2.2, .9], [3.3, 1.9], [2.3, 2.2]], gueule: 40, onde: .2 }             // elle passe autour de l'adversaire
const serre: Pose = { c: [[-2.0, .1], [-.2, .6], [2.0, .8], [2.9, 1.6], [2.0, 1.5]], gueule: 6, onde: 0, epais: 1.05 }
const tire: Pose = { c: [[-2.3, .1], [-1.2, .7], [.2, 1.1], [1.3, 1.7], [.9, 1.3]], gueule: 6, onde: 0, epais: 1.1 }      // tout revient vers Ilse : l'autre est tiré de 1,1 m
const couchee: Pose = { c: [[-2.4, .08], [-1.5, .12], [-.6, .1], [.3, .14], [1.2, .2]], gueule: 4, onde: .5, epais: .8 }
const couchee2: Pose = { c: [[-2.4, .08], [-1.5, .1], [-.6, .14], [.3, .1], [1.25, .26]], gueule: 8, onde: .5, epais: .8 }
const jaillit: Pose = { c: [[-2.2, .08], [-1.0, .15], [.2, .3], [1.3, 1.1], [2.2, 2.1]], gueule: 56, onde: 0, epais: .92 }
const touchee: Pose = { c: [[-2.3, .1], [-1.6, .8], [-2.3, 1.7], [-1.9, 2.5], [-1.2, 1.9]], gueule: 48, onde: 1.6, epais: .9 }  // rejetée en arrière, elle se tord
const tasse: Pose = { c: [[-2.2, .1], [-1.2, .5], [-1.8, 1.4], [-.9, 2.0], [0, 1.8]], gueule: 10, onde: 1.3, epais: .92 }
const rentree: Pose = { c: [[-.7, .02], [-.5, .03], [-.3, .02], [-.1, .03], [.1, .02]], gueule: 0, onde: 0, epais: .35 }     // elle redevient l'ombre d'Ilse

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
