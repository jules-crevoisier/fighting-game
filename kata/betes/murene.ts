// La murène d'Ilse : un long ruban (6 m) dressé derrière elle, tête haute au-dessus de sa tête, gueule entrouverte.
// Son corps est une courbe passant par cinq points de contrôle ; une onde court de la queue vers la tête et
// s'éteint avant le cou (la tête guette, immobile, c'est ce qui la rend menaçante). La frappe s'étire.
import { courbe, ease, mix, mixP, piste, type Chaine, type Geste, type Image, type P2 } from './bete.ts'
const N = 40
type Pose = { c: P2[], gueule: number, onde: number, epais?: number }       // 5 points de contrôle, de la queue à la tête
const melange = (a: Pose, b: Pose, u: number): Pose => ({ c: a.c.map((p, i) => mixP(p, b.c[i], u)), gueule: mix(a.gueule, b.gueule, u), onde: mix(a.onde, b.onde, u), epais: mix(a.epais ?? 1, b.epais ?? 1, u) })
// Fine à la queue (qui traîne au sol), de plus en plus épaisse jusqu'au cou, tête large.
const rayon = (k: number) => { const u = k / (N - 1); return .07 + .5 * u ** .75 + (u > .9 ? .08 * Math.sin(Math.PI * (u - .9) / .1 * .5) : 0) }
function corps(p: Pose, t: number, vitesse = 1): Image {
  const pts = courbe(p.c, N), e = p.epais ?? 1
  const normale = (q: P2[], k: number): P2 => { const a = q[Math.max(0, k - 1)], b = q[Math.min(q.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
  // onde transversale : part de la base, s'éteint avant le cou (la tête guette, immobile)
  const o = pts.map((q, k) => {
    const u = k / (N - 1), n = normale(pts, k), amp = p.onde * .22 * Math.max(0, 1 - u / .8) ** .6 * (u < .8 ? 1 : 0) * Math.min(1, u * 8), ph = Math.sin(u * 11 - t * .11 * vitesse)
    return [q[0] + n[0] * amp * ph, q[1] + n[1] * amp * ph] as P2
  })
  const tete = o[N - 1], cou = o[N - 4], dx = tete[0] - cou[0], dy = tete[1] - cou[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l
  const tourne = (ang: number, len: number): P2 => { const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [tete[0] + (ux * c - uy * s) * len, tete[1] + (uy * c + ux * s) * len] }
  // nageoire dorsale : un ruban continu sur le dos, de la base à la nuque, qui ondule avec un temps de retard
  const dos = [] as P2[], rd = [] as number[]
  for (let k = 3; k <= N - 4; k += 2) { const n = normale(o, k), u = k / (N - 1), cr = .1 + .2 * Math.sin(Math.PI * (k - 3) / (N - 7)) + .05 * Math.sin(u * 14 - t * .11 * vitesse - 1), h = rayon(k) * e + cr * .45; dos.push([o[k][0] + n[0] * h, o[k][1] + n[1] * h]); rd.push(cr) }   // sa base reste dans le corps, seule la crête dépasse
  const chaines: Chaine[] = [
    { nom: 'corps', pts: o, r: o.map((_, k) => rayon(k) * e) },
    { nom: 'nageoire', pts: dos, r: rd },
    // tête : un point fixe au crâne, la charnière, puis chaque mâchoire jusqu'à son bout (le moteur habille la gueule dessus)
    { nom: 'crane', pts: [o[N - 3], tete, tourne(40, .34)], r: [rayon(N - 3) * e, .62 * e, .4 * e] },
    { nom: 'machoire_haut', pts: [tete, tourne(p.gueule * .45 + 6, .8), tourne(p.gueule * .45 + 2, 1.7)], r: [.56 * e, .38 * e, .1 * e] },
    { nom: 'machoire_bas', pts: [tourne(-60, .25), tourne(-p.gueule * .55 - 12, .75), tourne(-p.gueule * .55 - 8, 1.5)], r: [.42 * e, .24 * e, .07 * e] },
  ]
  return { chaines, oeil: [tete[0] + ux * .3 - uy * .3, tete[1] + uy * .3 + ux * .3], gueule: p.gueule }
}
// Poses : onze points de contrôle, de la queue à la tête, en mètres à pleine taille (six crocs). La queue traîne au
// sol loin derrière Ilse, le corps fait une boucle complète, le cou se dresse et la tête passe au-dessus d'elle.
const B: P2[] = [[-6.2, .1], [-4.0, .2], [-2.0, .7], [-2.1, 2.9], [-4.3, 3.1], [-4.6, 1.0], [-2.9, .75]]      // queue et boucle, communes aux poses dressées
const guetA: Pose = { c: [...B, [-1.7, 2.7], [-1.7, 4.7], [-.3, 5.7], [1.3, 5.0]], gueule: 16, onde: 1 }
const guetB: Pose = { c: [...B, [-1.8, 2.8], [-1.9, 4.9], [-.6, 6.0], [1.0, 5.6]], gueule: 26, onde: 1 }
const arme: Pose = { c: [[-6.2, .1], [-4.1, .2], [-2.2, .7], [-2.3, 2.9], [-4.5, 3.1], [-4.8, 1.0], [-3.1, .75], [-2.3, 2.7], [-3.3, 4.4], [-2.4, 5.8], [-1.0, 5.2]], gueule: 58, onde: .4 }   // le cou se replie en arrière, gueule grande ouverte
const mord: Pose = { c: [[-5.6, .1], [-3.7, .2], [-1.9, .7], [-1.9, 2.6], [-3.8, 2.8], [-4.1, 1.0], [-2.5, .75], [-.6, 1.9], [1.5, 2.4], [3.6, 2.3], [5.6, 1.9]], gueule: 60, onde: 0, epais: .9 }  // détente : le cou devient une ligne
const ferme: Pose = { ...mord, c: [...mord.c.slice(0, 9), [3.6, 2.2], [5.5, 1.7]], gueule: 0 }
const vieux = (c: P2[]): P2[] => courbe(c.map(q => [q[0] * 1.5, q[1] * 1.5] as P2), 11)
// Les autres gestes gardent le même corps : même longueur (16 m à pleine taille), queue qui traîne loin derrière Ilse.
const recule = (dx: number): P2[] => B.map(q => [q[0] + dx, q[1]] as P2)
const Q: P2[] = [[-6.2, .1], [-4.0, .2], [-2.0, .5], [-.5, .9], [1.0, .8]]                                  // elle se déroule : la boucle part dans la frappe
const boucle: Pose = { c: [...Q, [2.6, .7], [4.4, .9], [5.5, 2.0], [5.1, 3.6], [3.7, 4.0], [2.8, 3.0]], gueule: 50, onde: .2 }                // elle passe derrière l'adversaire
const serre: Pose = { c: [...Q, [2.4, .6], [4.0, .8], [4.7, 1.8], [4.2, 2.9], [3.0, 2.8], [2.5, 2.0]], gueule: 4, onde: 0, epais: 1.05 }
const tire: Pose = { c: [[-6.2, .1], [-4.6, .3], [-3.3, 1.3], [-4.6, 2.5], [-3.0, 3.0], [-1.6, 1.5], [-.2, .8], [1.3, 1.1], [1.9, 2.2], [1.2, 3.1], [.1, 2.4]], gueule: 4, onde: 0, epais: 1.1 }   // tout revient vers Ilse : l'autre est tiré de 2 m
const couchee: Pose = { c: [[-2.2, .1], [-4.2, .1], [-5.9, .3], [-6.7, .9], [-5.9, 1.5], [-4.2, 1.4], [-2.5, .95], [-1.0, .5], [.4, .3], [1.6, .3], [2.6, .4]], gueule: 4, onde: .5, epais: .7 }   // repliée à plat
const couchee2: Pose = { c: [[-2.2, .1], [-4.2, .12], [-5.9, .3], [-6.7, .95], [-5.9, 1.55], [-4.2, 1.45], [-2.5, 1.0], [-1.0, .55], [.4, .32], [1.6, .38], [2.65, .58]], gueule: 10, onde: .5, epais: .7 }
const jaillit: Pose = { c: [[-6.2, .1], [-4.6, .15], [-3.2, .2], [-1.9, .2], [-.7, .22], [.3, .35], [1.1, .8], [1.8, 1.4], [2.5, 2.0], [3.1, 2.4], [3.8, 2.7]], gueule: 60, onde: 0, epais: .9 }
const touchee: Pose = { c: [...recule(-.4), [-2.6, 2.8], [-2.9, 4.6], [-3.8, 5.8], [-4.9, 6.3]], gueule: 52, onde: 1.7, epais: .95 }     // rejetée en arrière, elle se tord
const tasse: Pose = { c: [...recule(-.2), [-2.1, 2.4], [-2.8, 3.6], [-1.7, 4.3], [-.5, 3.7]], gueule: 12, onde: 1.3, epais: .97 }
const rentree: Pose = { c: vieux([[-.8, 0], [-.6, .02], [-.4, .01], [-.2, .02], [0, .01], [.15, .02]]), gueule: 0, onde: 0, epais: .3 }          // elle redevient l'ombre d'Ilse

const geste = (nom: string, images: number, cles: { f: number, nom: string, v: Pose, e?: keyof typeof ease }[], o: Partial<Geste> & { vitesse?: (t: number) => number } = {}): Geste => {
  const p = piste(cles, melange)
  return { nom, images, cles: cles.map(c => ({ f: c.f, nom: c.nom })), ...o, image: t => corps(p(t), o.vitesse ? o.vitesse(t) : t) }
}
export const guet = geste('guet', 120, [{ f: 0, nom: 'guet', v: guetA }, { f: 60, nom: 'se hausse', v: guetB }, { f: 120, nom: 'guet', v: guetA }], { boucle: true, vitesse: t => t / 120 * 2 * Math.PI * 2 / .11 })
export const morsure = geste('morsure', 54, [
  { f: 0, nom: 'guet', v: guetA }, { f: 16, nom: 'armé', v: arme, e: 'out' }, { f: 22, nom: 'armé tenu', v: arme },
  { f: 24, nom: 'impact', v: mord, e: 'in' }, { f: 26, nom: 'se referme', v: ferme, e: 'lin' }, { f: 34, nom: 'tenue', v: ferme }, { f: 53, nom: 'guet', v: guetA },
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
// Victoire : pendant qu'Ilse renoue son ciré sans regarder le perdant, la murène se love derrière elle, le cou
// en arche au-dessus de sa tête, la gueule presque close tournée vers le vaincu. Elle, elle le regarde.
const love: Pose = { c: [...recule(.3), [-1.6, 2.6], [-2.0, 4.6], [-.6, 6.0], [1.0, 5.9]], gueule: 34, onde: .8 }
// elle se déroule et passe une arche par-dessus Ilse, la tête posée bas devant elle, tournée vers le vaincu : elle est à elle
const veille: Pose = { c: [[-6.2, .1], [-4.2, .2], [-2.6, .5], [-1.9, 1.8], [-1.7, 3.6], [-.4, 4.9], [1.3, 4.5], [2.0, 3.0], [1.7, 1.7], [2.5, 1.2], [3.7, 1.6]], gueule: 8, onde: .4 }
const veille2: Pose = { c: [[-6.2, .1], [-4.2, .2], [-2.6, .5], [-1.9, 1.8], [-1.7, 3.7], [-.4, 5.0], [1.3, 4.6], [2.0, 3.1], [1.7, 1.8], [2.5, 1.35], [3.7, 1.85]], gueule: 16, onde: .4 }
export const victoire = geste('victoire', 150, [
  { f: 0, nom: 'guet', v: guetA }, { f: 26, nom: 'se hausse', v: love, e: 'io' }, { f: 48, nom: 'se déroule', v: { c: [[-6.2, .1], [-4.2, .2], [-2.8, .6], [-2.6, 2.0], [-2.8, 3.8], [-2.0, 5.4], [-.4, 6.0], [1.0, 5.4], [1.6, 4.2], [1.9, 3.2], [2.6, 2.6]], gueule: 20, onde: .5 }, e: 'lin' }, { f: 72, nom: 'se love', v: veille, e: 'sec' },
  { f: 106, nom: 'veille', v: veille2, e: 'io' }, { f: 149, nom: 'se love', v: veille, e: 'io' },
])
