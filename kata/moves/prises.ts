// Prises du lutteur, côté victime : un seul clip écrit pour tous les corps, joué en même temps que celui du lutteur.
// Repère de la victime : elle regarde vers +Z, le lutteur se tient à `distance` devant elle (0,95 m par défaut).
// Mêmes repères que le clip du lutteur : « saisie », « lever », « écrasement », « couché ».
import type { Pose } from '../src/pose.ts'
import { vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import { posesProjection } from './projection.ts'

type V3 = [number, number, number]
const add = (a: V3, d: V3): V3 => [a[0] + d[0], a[1] + d[1], a[2] + d[2]]
/** Déplace une pose entière (bassin et pieds ; les bras suivent le buste). */
const vers = (p: Pose, cible: V3, more: Partial<Pose> = {}): Pose => {
  const d: V3 = [cible[0] - p.pelvis.pos[0], cible[1] - p.pelvis.pos[1], cible[2] - p.pelvis.pos[2]]
  return { ...p, pelvis: { ...p.pelvis, pos: cible }, legL: { ...p.legL, ball: add(p.legL.ball, d) }, legR: { ...p.legR, ball: add(p.legR.ball, d) }, ...more }
}
export type Subi = { distance?: number, chute?: number, haut?: number, sol?: number, ecart?: number, nom?: string, derriere?: boolean, depart?: number, porte?: number, poses?: Partial<Record<'decolle' | 'sommet' | 'retombe' | 'sol' | 'rebond' | 'couche', Pose>> }

/** Soulevée au-dessus de la tête du lutteur puis écrasée devant lui, à `chute` mètres de lui (1,3 m). */
export function priseSubi(garde: Pose, o: Subi = {}): Move {
  const { distance: D = .95, chute = 1.3, haut = 1.85, sol: h = 0, ecart = 0, nom = 'prise_subi', derriere = false, depart = 6, porte = .28 } = o
  const k = depart - 6      // la saisie arrive plus tard (prise en course, spéciale) : tout le reste suit
  const P = { ...posesProjection, ...o.poses }, G = garde.pelvis
  const jambe = (l: Pose['legL'], sg: number) => ({ ...l, ball: add(l.ball, [sg * ecart, 0, 0]), ...(l.knee ? { knee: [l.knee[0] + sg * ecart * 5, l.knee[1], l.knee[2]] as V3 } : {}) })
  const large = (q: Pose): Pose => ({ ...q, legL: jambe(q.legL, 1), legR: jambe(q.legR, -1) })
  const saisie = vary(garde, { pelvis: { pos: [G.pos[0], G.pos[1] - .03, G.pos[2] + .12], yaw: G.yaw + 6, pitch: G.pitch + 10, roll: 0 }, chest: { ...garde.chest, bend: garde.chest.bend + 12 }, head: { ...garde.head, pitch: garde.head.pitch - 10 } })
  const z = derriere ? D + chute : D - chute      // « retournée » : jetée par-dessus lui, elle finit derrière lui
  const arrache = large(vers(P.decolle, [G.pos[0] * .5, G.pos[1] + (haut - G.pos[1]) * .42, G.pos[2] + (D - porte - G.pos[2]) * .5]))
  const doux = (q: Pose): Pose => ({ ...q, legL: { ...q.legL, heel: Math.max(q.legL.heel ?? 0, -30) }, legR: { ...q.legR, heel: Math.max(q.legR.heel ?? 0, -22) } })   // chevilles moins fléchies : le pied traîne pendant la montée
  const portee = doux(large(vers(P.sommet, [0, haut, D - porte])))
  // la descente accélère jusqu'à « retombée » puis file à vitesse constante jusqu'au sol : hauteur et recul choisis pour que la vitesse ne casse pas
  const retombe = large(vers(P.retombe, [P.retombe.pelvis.pos[0], haut - (haut - P.sol.pelvis.pos[1] - h) * .474, D - porte - (D - porte - z) * .64]))
  const ecrase = large(vers(P.sol, [P.sol.pelvis.pos[0], P.sol.pelvis.pos[1] + h, z]))
  const rebond = large(vers(P.rebond, [P.rebond.pelvis.pos[0], P.rebond.pelvis.pos[1] + h, z - .01]))
  const fin = P.couche
  const couche = large(vers(fin, [fin.pelvis.pos[0], fin.pelvis.pos[1] + h, z - .02]))
  return {
    name: nom, react: true, porte: true, air: [7 + k, 39 + k], free: ['legL', 'legR'],
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 6 + k, pose: saisie, label: 'saisie', ease: 'out' },
      { f: 12 + k, pose: arrache, label: 'arraché', ease: 'in', shift: { armL: 1, armR: 2 } },
      { f: 20 + k, pose: portee, label: 'lever', ease: 'out', shift: { armL: 2, armR: 3, legL: 2, legR: 3, head: 1 } },
      { f: 26 + k, pose: portee, label: 'portée', ease: 'sine' },
      { f: 35 + k, pose: retombe, label: 'retombée', ease: 'in', shift: { armL: 2, armR: 3 } },
      { f: 40 + k, pose: ecrase, label: 'écrasement', ease: { pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', armR: 'sine', legL: 'linear', legR: 'linear' }, shift: { armL: 2, armR: 3 } },
      { f: 44 + k, pose: rebond, label: 'rebond', ease: 'out' },
      { f: 50 + k, pose: couche, label: 'couché', ease: 'sine' },
      { f: 61 + k, pose: couche, label: 'inerte' },
    ],
  }
}
