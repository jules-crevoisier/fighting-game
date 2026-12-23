// Les bêtes d'ombre (cible du studio : « l'ombre est la bête »). Une bête est une silhouette plate sur le mur :
// son squelette est un jeu de chaînes de points dans le plan du mur, chaque point avec un rayon. Le moteur
// dessine l'encre autour (union des chaînes épaissies), Kata ne fournit que le mouvement.
// Repère : x vers l'adversaire, y vers le haut, en mètres pour une bête à pleine taille (6 crocs) ; l'origine
// est aux pieds du combattant. Le moteur met à l'échelle selon les crocs et ajoute son retard de 4 à 8 images.
import { writeFileSync, mkdirSync } from 'node:fs'
export type P2 = [number, number]
export type Chaine = { nom: string, pts: P2[], r: number[] }
export type Image = { chaines: Chaine[], oeil: P2, gueule: number }          // gueule : ouverture en degrés
export type Geste = { nom: string, boucle?: boolean, images: number, cles: { f: number, nom: string }[], donnees?: { depart: number, actif: number, retour: number }, image: (t: number) => Image }
export const FPS = 60
export const ease = {
  lin: (u: number) => u, in: (u: number) => u * u, out: (u: number) => 1 - (1 - u) * (1 - u),
  io: (u: number) => u * u * (3 - 2 * u), sec: (u: number) => 1 - (1 - u) ** 4,
}
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const mixP = (a: P2, b: P2, u: number): P2 => [mix(a[0], b[0], u), mix(a[1], b[1], u)]
/** Interpole une suite de poses clés (tableaux de nombres de même forme) avec une courbe par clé. */
export function piste<T>(cles: { f: number, v: T, e?: keyof typeof ease }[], melange: (a: T, b: T, u: number) => T) {
  return (t: number): T => {
    if (t <= cles[0].f) return cles[0].v
    for (let i = 1; i < cles.length; i++) if (t <= cles[i].f) {
      const a = cles[i - 1], b = cles[i]
      return melange(a.v, b.v, ease[b.e ?? 'io']((t - a.f) / (b.f - a.f)))
    }
    return cles[cles.length - 1].v
  }
}
/** Courbe de Catmull-Rom passant par les points, rééchantillonnée en n points à distance égale. */
export function courbe(ctrl: P2[], n: number): P2[] {
  const g = (i: number) => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))], fin: P2[] = []
  for (let i = 0; i < ctrl.length - 1; i++) for (let k = 0; k < 16; k++) {
    const u = k / 16, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]
    const h = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)
    fin.push([h(0), h(1)])
  }
  fin.push(ctrl[ctrl.length - 1])
  const L = [0]; for (let i = 1; i < fin.length; i++) L.push(L[i - 1] + Math.hypot(fin[i][0] - fin[i - 1][0], fin[i][1] - fin[i - 1][1]))
  const out: P2[] = []; let j = 1
  for (let k = 0; k < n; k++) {
    const s = L[L.length - 1] * k / (n - 1)
    while (j < L.length - 1 && L[j] < s) j++
    out.push(mixP(fin[j - 1], fin[j], (s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1])))
  }
  return out
}
/** Jambe à deux os dans le plan : renvoie le genou. `sens` choisit de quel côté il plie. */
export function genou(a: P2, b: P2, l1: number, l2: number, sens: 1 | -1): P2 {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), (l1 + l2) * .999) || 1e-6
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy)
  return [a[0] + ux * k - uy * h * sens, a[1] + uy * k + ux * h * sens]
}
export function exporter(g: Geste, dossier: string) {
  mkdirSync(dossier, { recursive: true })
  const r = (x: number) => +x.toFixed(4), im = Array.from({ length: g.images }, (_, t) => g.image(t))
  writeFileSync(`${dossier}/${g.nom}.json`, JSON.stringify({
    name: g.nom, fps: FPS, frames: g.images, loop: !!g.boucle, keys: g.cles.map(c => ({ f: c.f, label: c.nom })),
    ...(g.donnees ? { startup: g.donnees.depart, active: g.donnees.actif, recovery: g.donnees.retour, contact: g.donnees.depart } : {}),
    chains: im[0].chaines.map(c => ({ name: c.nom, n: c.pts.length })),
    radius: im.map(i => i.chaines.flatMap(c => c.r.map(r))),
    pos: im.map(i => i.chaines.flatMap(c => c.pts.flatMap(p => [r(p[0]), r(p[1])]))),
    eye: im.map(i => [r(i.oeil[0]), r(i.oeil[1])]), jaw: im.map(i => r(i.gueule)),
  }))
}
