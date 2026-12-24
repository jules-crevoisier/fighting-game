// Prise, vue par celui qui la subit, et échappée. Le moteur tient les deux corps face à face à 0,95 m pendant dix
// images (on peut encore s'échapper), puis éloigne le corps tenu jusqu'à 1,48 m pendant qu'il tombe ; à la 34e image
// il est couché. Le clip reste donc sur place : tiré vers l'avant et plié tant qu'on le tient, puis rejeté sur le dos.
// Clés lues par le jeu : « tenu », « jeté », « sol », « couché ».
//
// Contact entre les deux corps : celui qui saisit et celui qui subit visent le même point, écrit ici en mètres dans le
// repère de celui qui saisit (`pointPrise`) : le haut du sternum de l'autre. Le corps tenu y amène son buste
// (`poserBuste`), l'autre y pose ses mains (`agripper`), quel que soit le gabarit de chacun. `kata/contact.ts` mesure
// le résultat pour chaque couple.
import * as T from 'three'
import { HAND, poseToFrame, solve, type Pose } from '../src/pose.ts'
import { attach, rig, vary } from '../src/kit.ts'
import { capsulesAt } from '../src/check.ts'
import type { Move } from '../src/motion.ts'
import { couche, posesKo } from './projection.ts'

type V3 = [number, number, number]
export type Tenu = { plie?: number, tire?: number, bas?: number, recul?: number, haut?: number, debat?: number, vrille?: number, mains?: [V3, V3], ecarte?: number, avance?: number, suit?: number, uneMain?: boolean, dos?: boolean, sol?: Pose, couche?: Pose }

export const PRISE = { pres: .95, loin: 1.48 }
/** Écart entre les deux corps à l'image t de la prise (mètres), tel que le moteur le tient. */
export const ecartPrise = (t: number) => { const u = Math.min(1, Math.max(0, (t - 10) / 20)); return PRISE.pres + (PRISE.loin - PRISE.pres) * u * u * (3 - 2 * u) }
const POINTS: [number, V3][] = [[3, [0, 1.16, .66]], [5, [0, 1.13, .58]], [7, [.02, 1.1, .55]], [9, [.03, 1.08, .55]], [11, [.02, 1.08, .6]]]
/** Haut du sternum du corps tenu à l'image t, en mètres, dans le repère de celui qui saisit. */
export function pointPrise(t: number): V3 {
  if (t <= POINTS[0][0]) return POINTS[0][1]
  for (let i = 1; i < POINTS.length; i++) if (t <= POINTS[i][0]) {
    const [t0, a] = POINTS[i - 1], [t1, b] = POINTS[i], u = (t - t0) / (t1 - t0)
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
  }
  return POINTS[POINTS.length - 1][1]
}
const metres = (v: T.Vector3): V3 => [v.x, v.y - rig.floor, v.z]
const decale = (p: Pose, d: V3): Pose => {
  const k = (v: V3): V3 => [v[0] + d[0] / rig.scale, v[1] + d[1] / rig.scale, v[2] + d[2] / rig.scale]
  const bras = (a: Pose['armL']) => a.space === 'world' ? { ...a, hand: k(a.hand) } : a
  return { ...p, pelvis: { ...p.pelvis, pos: k(p.pelvis.pos) }, armL: bras(p.armL), armR: bras(p.armR) }
}
/** Avance et baisse le corps (bassin et mains) pour que le devant de son buste soit à la hauteur et à la profondeur du point donné (m). */
export function poserBuste(p: Pose, cible: V3): Pose {
  let q = p
  for (let i = 0; i < 4; i++) {
    // devant du tronc sur la ligne qui va vers l'autre corps (x et hauteur du point visé) : le plus avancé des volumes
    const sv = solve(rig, poseToFrame(q)), y = cible[1] + rig.floor
    let z = -Infinity, haut = -Infinity
    for (const c of capsulesAt(rig, sv)) {
      if (!/^(Spine|Hips|Shoulder|Neck)/.test(c.part)) continue
      for (let k = 0; k <= 4; k++) {
        const m = c.a.clone().lerp(c.b, k / 4), d2 = (m.x - cible[0]) ** 2 + (m.y - y) ** 2
        if (d2 < c.r * c.r) z = Math.max(z, m.z + Math.sqrt(c.r * c.r - d2))
        if (/^Spine2/.test(c.part)) haut = Math.max(haut, m.y - rig.floor)
      }
    }
    // hauteur : le haut du sternum est pris 12 cm sous le sommet des volumes du haut du buste
    const dy = cible[1] - (haut - .12 * rig.scale)
    q = decale(q, [0, i < 2 ? dy : 0, z > -Infinity ? cible[2] - z : 0])
  }
  return q
}
/** Amène les poignets aux points donnés (m, repère du personnage), quel que soit son gabarit. Bras en repère monde. */
export function viser(p: Pose, c: { L?: V3, R?: V3 }): Pose {
  let q = p
  for (const [cote, os, cle] of [['L', 'LeftHand', 'armL'], ['R', 'RightHand', 'armR']] as const) {
    const but = c[cote]; if (!but) continue
    // pas amorti (le reciblage change l'échelle du bras), on garde le meilleur essai ; hors de portée, le contrôle le dira
    let meilleur = q, reste = Infinity
    for (let i = 0; i < 14; i++) {
      const a = q[cle]; if (a.space !== 'world') throw new Error('viser : bras en repère monde attendu')
      const m = metres(solve(rig, poseToFrame(q)).P[rig.idx.get(os)!]), e = [but[0] - m[0], but[1] - m[1], but[2] - m[2]], n = Math.hypot(e[0], e[1], e[2])
      if (n < reste) { reste = n; meilleur = q }
      if (n < .003) break
      const k = .6 / rig.scale
      q = { ...q, [cle]: { ...a, hand: [a.hand[0] + e[0] * k, a.hand[1] + e[1] * k, a.hand[2] + e[2] * k] } }
    }
    q = meilleur
  }
  return q
}
/** Les deux mains de celui qui saisit, posées sur l'autre corps autour du point de prise à l'image t.
 *  `ecart` : distance à laquelle ce combattant tient l'autre (un corps épais tient plus loin) ; le moteur doit la suivre. */
export function agripper(p: Pose, t: number, o: { large?: number, retrait?: number, haut?: number, arriere?: V3, ecart?: number, seule?: boolean } = {}): Pose {
  const g0 = pointPrise(t), g: V3 = [g0[0], g0[1], g0[2] + (o.ecart ?? PRISE.pres) - PRISE.pres], l = o.large ?? .14, r = o.retrait ?? .16, h = o.haut ?? 0, ar = o.arriere ?? [-.1, -.1, -.1]
  // main avant au col ; main arrière plus bas et plus près : elle tient le poignet avant de l'autre
  return viser(p, { L: [g[0] + l, g[1] + h, g[2] - r], ...(o.seule ? {} : { R: [g[0] - l + ar[0], g[1] + h + ar[1], g[2] - r + ar[2]] as V3 }) })
}
/** Le point de prise vu par le corps tenu (il fait face à l'autre, à la distance du moteur). */
const vuDuTenu = (t: number): V3 => { const g = pointPrise(t); return [-g[0], g[1], ecartPrise(t) - g[2]] }

/** `plie` : buste cassé vers l'avant quand on le tire (degrés), `tire` : avancée du bassin, `bas` : descente. */
export function subiDe(brut: Pose, touche: Pose, o: Tenu = {}): Move {
  const { plie = 30, tire = .07, bas = .08, recul = 0, haut = 0, debat = 5, vrille: v0 = -6, ecarte = .25, avance = 0, suit = .14 } = o
  const G = brut.pelvis, [mg, md] = o.mains ?? [[.2, 1.22, .3], [-.27, 1.2, .14]] as [V3, V3]
  // tenu : le buste va au point de prise, les mains agrippent les avant-bras de l'autre, juste devant ce point
  const pris = (k: number, t: number, vrille = 0, leve?: 'L' | 'R'): Pose => {
    const pas = (j: Pose['legL'], c: 'L' | 'R') => leve === c ? { ...j, ball: [j.ball[0], j.ball[1] + .06, j.ball[2]] as V3 } : j
    const g = vuDuTenu(t)
    const p = poserBuste(vary(brut, {
      pelvis: { pos: [G.pos[0], G.pos[1] - bas * k, G.pos[2] + tire * k], yaw: G.yaw * (1 - .9 * k) + vrille, pitch: G.pitch + 12 * k, roll: 0 },
      chest: { twist: brut.chest.twist + vrille, bend: brut.chest.bend + plie * k, lean: brut.chest.lean },
      head: { yaw: brut.head.yaw + vrille, pitch: brut.head.pitch + 10 * k, roll: brut.head.roll },
      armL: { space: 'world', hand: [mg[0], mg[1] - .14 * k, mg[2] + tire * k], elbow: [.7, -.6, -.3], palm: [-.6, -.5, .6], clav: [4, 6], fingers: HAND.open },
      armR: { space: 'world', hand: [md[0], md[1] - .14 * k, md[2] + tire * k], elbow: [-.7, -.7, -.1], palm: [.6, -.5, .6], clav: [4, 6], fingers: HAND.open },
      legL: pas({ ...brut.legL, heel: 10 * k }, 'L'), legR: pas({ ...brut.legR, ball: [brut.legR.ball[0], brut.legR.ball[1], brut.legR.ball[2] + suit * k], heel: (brut.legR.heel ?? 0) + 20 * k }, 'R'),
    }), g)
    return attach(viser(p, { L: [g[0] + ecarte, g[1] - .14, g[2] + avance], ...(o.uneMain ? {} : { R: [g[0] - ecarte + .04, g[1] - .16, g[2] + avance * .3] as V3 }) }), 'chest')
  }
  // Prise dans le dos : le moteur fait tourner les deux corps d'un demi-tour pendant les 14 premières images ; le corps
  // tenu reste agrippé et piétine pour suivre, puis il est jeté plus tard (image 21) et touche le sol à la même image 34.
  if (o.dos) return {
    name: 'prise_dos_subi', react: true, porte: true, free: ['legL', 'legR'],
    visage: [{ nom: 'effort', de: 2, a: 18 }, { nom: 'douleur', de: 18, a: 32 }],
    keys: [
      { f: 0, pose: attach(brut, 'chest'), label: 'garde' },
      { f: 3, pose: pris(.6, 3), label: 'saisi', ease: 'out', shift: { head: 1 } },
      { f: 6, pose: pris(1, 5, v0, 'R'), label: 'tourne', ease: 'sine' },
      { f: 9, pose: pris(1, 5, v0), label: 'tenu', ease: 'sine' },
      { f: 12, pose: pris(1, 5, v0, 'L'), label: 'tourne encore', ease: 'sine' },
      { f: 14, pose: pris(1, 5, v0), label: 'retourné', ease: 'sine' },
      { f: 17, pose: pris(.9, 10, debat), label: 'se débat', ease: 'sine' },
      { f: 21, pose: touche, label: 'jeté', ease: 'sine', shift: { armL: 1, armR: 2 } },
      { f: 26, pose: posesKo.genou(recul, haut), label: 'genou', ease: 'sine', shift: { armL: 2, armR: 3, head: 1 } },
      { f: 31, pose: o.sol ?? posesKo.sol, label: 'sol', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' }, shift: { armL: 2, armR: 3 } },
      { f: 34, pose: o.couche ?? couche, label: 'couché', ease: 'out' },
    ],
  }
  return {
    name: 'prise_subi', react: true, porte: true, free: ['legL', 'legR'],
    visage: [{ nom: 'effort', de: 2, a: 11 }, { nom: 'douleur', de: 11, a: 30 }],
    keys: [
      { f: 0, pose: attach(brut, 'chest'), label: 'garde' },
      { f: 3, pose: pris(.6, 3), label: 'saisi', ease: 'out', shift: { head: 1 } },
      { f: 7, pose: pris(1, 7, v0), label: 'tenu', ease: 'sine' },
      { f: 10, pose: pris(.9, 10, debat), label: 'se débat', ease: 'sine' },
      { f: 14, pose: touche, label: 'jeté', ease: 'sine', shift: { armL: 1, armR: 2 } },
      { f: 21, pose: posesKo.genou(recul, haut), label: 'genou', ease: 'sine', shift: { armL: 2, armR: 3, head: 1 } },
      { f: 28, pose: o.sol ?? posesKo.sol, label: 'sol', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' }, shift: { armL: 2, armR: 3 } },
      { f: 34, pose: o.couche ?? couche, label: 'couché', ease: 'out' },
    ],
  }
}

/** Échappée (18 images) : les deux se repoussent, bras ouverts d'un coup, buste rejeté ; le moteur donne le recul. */
export function echappeeDe(brut: Pose, o: { ouvre?: number, bas?: number } = {}): Move {
  const { ouvre = .4, bas = .04 } = o, G = brut.pelvis
  const casse = attach(vary(brut, {
    pelvis: { pos: [G.pos[0], G.pos[1] - bas * .5, G.pos[2] - .04], yaw: G.yaw, pitch: G.pitch - 7, roll: 0 },
    chest: { twist: brut.chest.twist, bend: brut.chest.bend - 10, lean: brut.chest.lean },
    head: { yaw: brut.head.yaw, pitch: brut.head.pitch + 6, roll: 0 },
    armL: { space: 'world', hand: [ouvre, 1.38, .34], elbow: [.8, -.6, -.2], palm: [-.2, -.3, .9], clav: [6, -4], fingers: HAND.open },
    armR: { space: 'world', hand: [-ouvre + .04, 1.36, .08], elbow: [-.8, -.6, -.2], palm: [.2, -.3, .9], clav: [6, -4], fingers: HAND.open },
  }), 'chest')
  const recule = attach(vary(brut, {
    pelvis: { pos: [G.pos[0], G.pos[1] - bas, G.pos[2] - .06], yaw: G.yaw - 3, pitch: G.pitch + 5, roll: 0 },
    chest: { twist: brut.chest.twist - 3, bend: brut.chest.bend + 5, lean: brut.chest.lean },
  }), 'chest')
  const g = attach(brut, 'chest')
  return {
    name: 'echappee', react: true,
    visage: [{ nom: 'effort', de: 0, a: 8 }],
    keys: [
      { f: 0, pose: g, label: 'garde' },
      { f: 3, pose: casse, label: 'rompt', ease: 'out', shift: { head: 1 } },
      { f: 9, pose: recule, label: 'recule', ease: 'sine' },
      { f: 18, pose: g, label: 'garde', ease: 'sine' },
    ],
  }
}
