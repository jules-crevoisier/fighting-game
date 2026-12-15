import * as T from 'three'
import { B } from '../anim/rig'
import type { CharacterSpec, Atelier } from './build'

// SYLPHE — coursière des courants d'air. Corps long et sec, jambes
// interminables, veste courte à col cheminée qui cache le bas du visage,
// grandes lunettes relevées sur le front, deux longues tresses qui fouettent
// à chaque changement de direction. Lames-ailerons sur les avant-bras et
// les mollets : la silhouette dessine des flèches vers l'avant.
const M = { suit: 0, prim: 1, white: 2, metal: 3, glow: 4, dark: 5, accent: 6, skin: 7, hair: 8 }

function sculpt(a: Atelier) {
  const j = a.j, J = (b: number) => j[b]
  // ===================== corps =====================
  const body = a.group('body', [B.hips, B.spine, B.chest, B.neck, B.clavR, B.clavL],
    [J(B.spine), J(B.chest), J(B.neck), J(B.head), J(B.armR), J(B.armL)], .0095, 6)
  body.add({ t: 'ell', r: [.095, .09, .135] }, { pos: [0, 1.0, 0], mat: M.suit })
  body.add({ t: 'ell', r: [.075, .12, .1] }, { pos: [.01, 1.15, 0], mat: M.suit, k: .07 })
  body.add({ t: 'ell', r: [.095, .11, .13] }, { pos: [0, 1.31, 0], rot: [0, 0, -5], mat: M.suit, k: .07 })
  for (const s of [1, -1]) body.add({ t: 'cone', a: [0, 0, 0], b: [0, -.015, s * .12], ra: .05, rb: .042 }, { pos: [-.015, 1.44, s * .03], mat: M.suit, k: .05 })
  // brassière blanche sous la veste
  body.add({ t: 'ell', r: [.3, .035, .3] }, { pos: [0, 1.33, 0], mat: M.white, op: 'paint' })
  // veste coupe-vent courte, ouverte devant
  body.add({ t: 'ell', r: [.11, .125, .145] }, { pos: [-.01, 1.33, 0], rot: [0, 0, -5], mat: M.prim, k: .012 })
  body.add({ t: 'box', h: [.08, .14, .06], r: .03 }, { pos: [.13, 1.31, 0], mat: M.prim, op: 'sub', k: .02 })
  body.add({ t: 'ell', r: [.092, .108, .12] }, { pos: [.004, 1.31, 0], rot: [0, 0, -5], mat: M.suit, k: .01 })
  body.add({ t: 'ell', r: [.3, .01, .3] }, { pos: [0, 1.225, 0], mat: M.dark, op: 'paint' })
  // bandes réfléchissantes en chevron sur le dos
  for (const k of [0, 1]) body.add({ t: 'box', h: [.3, .008, .3], r: 0 }, { pos: [-.14, 1.36 - k * .05, 0], rot: [0, 0, 30], mat: M.accent, op: 'paint' })
  // col cheminée haut, qui couvre la bouche
  body.add({ t: 'cyl', h: .07, r: .075, round: .025 }, { pos: [-.005, 1.53, 0], rot: [0, 0, -8], mat: M.prim, k: .02 })
  body.add({ t: 'cyl', h: .1, r: .05, round: .01 }, { pos: [0, 1.57, 0], rot: [0, 0, -8], mat: M.prim, op: 'sub', k: .01 })
  body.add({ t: 'cone', a: [0, 0, 0], b: [.005, .12, 0], ra: .04, rb: .036 }, { pos: [0, 1.48, 0], mat: M.skin, k: .01 })
  // ceinture fine et sacoche de coursière sur la hanche
  body.add({ t: 'ell', r: [.1, .022, .14] }, { pos: [0, 1.04, 0], mat: M.dark, k: .012 })
  body.add({ t: 'box', h: [.04, .045, .025], r: .014 }, { pos: [-.06, .99, .13], rot: [0, -20, 0], mat: M.accent, k: .01 })
  body.add({ t: 'box', h: [.02, .006, .02], r: .003 }, { pos: [.1, 1.04, 0], mat: M.glow, k: .003 })

  // ===================== bras =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 4
    const arm = B.armR + o, fore = B.foreR + o, hand = B.handR + o
    const sh = J(arm), el = J(fore), wr = J(hand)
    const g = a.group('arm' + side, [arm, fore], [el, wr], .0085, 6)
    // manche ample de la veste jusqu'au coude
    g.add({ t: 'ell', r: [.058, .058, .058] }, { pos: [sh.x, sh.y - .005, sh.z], mat: M.prim })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, el.y - sh.y + .05, 0], ra: .052, rb: .05 }, { pos: [sh.x, sh.y - .02, sh.z], mat: M.prim, k: .02 })
    g.add({ t: 'cyl', h: .006, r: .2, round: 0 }, { pos: [sh.x, el.y + .06, sh.z], mat: M.white, op: 'paint' })
    // avant-bras fin en combinaison, lame-aileron sur le dessus
    g.add({ t: 'sphere', r: .034 }, { pos: [el.x, el.y, el.z], mat: M.suit, k: .02 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, wr.y - el.y + .01, 0], ra: .036, rb: .03 }, { pos: [el.x, el.y - .01, el.z], mat: M.suit, k: .015 })
    g.add({ t: 'box', h: [.012, .1, .03], r: .006 }, { pos: [el.x - .035, el.y - .1, el.z], rot: [0, 0, 14], mat: M.white, k: .008 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [-.08, .1, 0], ra: .012, rb: .002 }, { pos: [el.x - .03, el.y - .04, el.z], mat: M.white, k: .01 })
    g.add({ t: 'box', h: [.004, .07, .032], r: .002 }, { pos: [el.x - .047, el.y - .1, el.z], rot: [0, 0, 14], mat: M.glow, k: .002 })
    // main gantée (rigide), doigts serrés
    a.step(hand, .005)
    a.add(hand, { t: 'box', h: [.03, .042, .03], r: .016 }, { pos: [wr.x + .008, wr.y - .045, wr.z], mat: M.dark })
    a.add(hand, { t: 'box', h: [.022, .028, .028], r: .012 }, { pos: [wr.x + .03, wr.y - .07, wr.z], mat: M.dark, k: .012 })
    a.add(hand, { t: 'ell', r: [.014, .022, .013] }, { pos: [wr.x + .025, wr.y - .03, wr.z + s * .025], mat: M.dark, k: .008 })
    a.add(hand, { t: 'box', h: [.026, .01, .03], r: .004 }, { pos: [wr.x + .005, wr.y - .02, wr.z], mat: M.accent, k: .004 })
  }

  // ===================== jambes =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 3
    const thigh = B.thighR + o, shin = B.shinR + o, foot = B.footR + o
    const hp = J(thigh), kn = J(shin), an = J(foot)
    const g = a.group('leg' + side, [thigh, shin], [kn, an], .0095, 6)
    // collant sombre, short court par-dessus
    g.add({ t: 'cone', a: [0, 0, 0], b: [.01, kn.y - hp.y, 0], ra: .082, rb: .05 }, { pos: [hp.x, hp.y + .03, hp.z], mat: M.suit })
    g.add({ t: 'ell', r: [.05, .08, .055] }, { pos: [hp.x + .025, hp.y - .12, hp.z], mat: M.suit, k: .05 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, -.13, 0], ra: .09, rb: .078 }, { pos: [hp.x, hp.y + .04, hp.z], mat: M.dark, k: .02 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, an.y + .1 - kn.y, 0], ra: .05, rb: .036 }, { pos: [kn.x, kn.y, kn.z], mat: M.suit, k: .03 })
    g.add({ t: 'ell', r: [.035, .08, .04] }, { pos: [kn.x - .03, kn.y - .12, kn.z], mat: M.suit, k: .04 })
    // botte haute blanche avec aileron arrière
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, -.22, 0], ra: .046, rb: .048 }, { pos: [an.x, an.y + .24, an.z], mat: M.white, k: .015 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [-.1, .12, 0], ra: .014, rb: .002 }, { pos: [an.x - .04, an.y + .18, an.z], mat: M.white, k: .012 })
    g.add({ t: 'cyl', h: .008, r: .2, round: 0 }, { pos: [an.x, an.y + .22, an.z], mat: M.prim, op: 'paint' })
    g.add({ t: 'box', h: [.3, .006, .3], r: 0 }, { pos: [an.x, an.y + .12, an.z], rot: [0, 0, 25], mat: M.glow, op: 'paint' })
    // genouillère légère
    g.add({ t: 'ell', r: [.022, .035, .04] }, { pos: [kn.x + .045, kn.y, kn.z], mat: M.prim, k: .015 })
    // pied (rigide) : chaussure de course effilée
    a.step(foot, .0065)
    a.add(foot, { t: 'ell', r: [.042, .04, .048] }, { pos: [an.x, an.y + .005, an.z], mat: M.white })
    a.add(foot, { t: 'box', h: [.105, .034, .044], r: .03 }, { pos: [an.x + .06, an.y - .035, an.z], mat: M.white, k: .03 })
    a.add(foot, { t: 'box', h: [.12, .012, .048], r: .01 }, { pos: [an.x + .055, an.y - .07, an.z], mat: M.accent, k: .008 })
    a.add(foot, { t: 'box', h: [.3, .005, .3], r: 0 }, { pos: [an.x + .06, an.y - .04, an.z], rot: [0, 0, -12], mat: M.prim, op: 'paint' })
  }

  // ===================== tête =====================
  a.step(B.head, .0055)
  const h = J(B.head), hy = h.y + .09
  // visage fin, menton pointu (le bas est caché par le col)
  // cheveux : casque de mèches, frange en pointe vers l'avant
  a.add(B.head, { t: 'ell', r: [.088, .1, .084] }, { pos: [-.03, hy + .035, 0], mat: M.hair, k: .01 })
  a.add(B.head, { t: 'box', h: [.06, .07, .1], r: .02 }, { pos: [.085, hy - .035, 0], mat: -1, op: 'sub', k: .02 })
  a.add(B.head, { t: 'ell', r: [.082, .1, .075] }, { pos: [.0, hy, 0], mat: M.skin, k: .015 })
  a.add(B.head, { t: 'ell', r: [.05, .05, .05] }, { pos: [.035, hy - .055, 0], mat: M.skin, k: .04 })
  // yeux : deux traits sombres, sourcils
  for (const s of [1, -1]) {
    a.add(B.head, { t: 'box', h: [.01, .006, .016], r: .003 }, { pos: [.078, hy - .005, s * .03], rot: [0, s * -10, 0], mat: M.dark, k: .003 })
    a.add(B.head, { t: 'box', h: [.008, .004, .02], r: .002 }, { pos: [.08, hy + .022, s * .032], rot: [s * 10, 0, 0], mat: M.hair, k: .002 })
  }
  a.add(B.head, { t: 'cone', a: [0, 0, 0], b: [.07, -.06, .03], ra: .03, rb: .004 }, { pos: [.04, hy + .07, .02], mat: M.hair, k: .02 })
  a.add(B.head, { t: 'cone', a: [0, 0, 0], b: [.06, -.07, -.04], ra: .026, rb: .004 }, { pos: [.03, hy + .07, -.02], mat: M.hair, k: .02 })
  // grandes lunettes relevées sur le front
  a.add(B.head, { t: 'torus', R: .093, r: .009 }, { pos: [-.005, hy + .06, 0], rot: [0, 0, 70], mat: M.dark, k: .004 })
  for (const s of [1, -1]) {
    a.add(B.head, { t: 'cyl', h: .014, r: .032, round: .008 }, { pos: [.055, hy + .085, s * .038], rot: [0, 0, 60], mat: M.metal, k: .006 })
    a.add(B.head, { t: 'cyl', h: .008, r: .025, round: .005 }, { pos: [.064, hy + .09, s * .038], rot: [0, 0, 60], mat: M.glow })
  }

  // ===================== tresses =====================
  a.chains.forEach((chain, k) => {
    chain.forEach((b, i) => {
      const p = a.chainPoints[k][i], q = a.chainPoints[k][i + 1]
      a.step(b, .0065)
      const r = .026 - i * .0028
      a.add(b, { t: 'ell', r: [p.distanceTo(q) * .62, r, r] }, { pos: [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], rot: [0, 0, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI], mat: M.hair })
      if (i === 0) a.add(b, { t: 'torus', R: .022, r: .007 }, { pos: [p.x, p.y, p.z], rot: [0, 0, 90], mat: M.accent, k: .004 })
      if (i === chain.length - 1) a.add(b, { t: 'cone', a: [0, 0, 0], b: [q.x - p.x, q.y - p.y, 0], ra: .012, rb: .002 }, { pos: [q.x, q.y, q.z], mat: M.glow, k: .004 })
    })
  })
}

export const sylphe: CharacterSpec = {
  id: 'sylphe',
  name: 'SYLPHE',
  title: 'Le courant d\'air',
  height: 1.74,
  sculpt,
  proportions: {
    hip: 1.0, spine: .12, chest: .13, neck: .08, head: .06,
    shoulderY: 1.47, shoulderW: .175, clav: .05, upper: .27, fore: .245,
    hipW: .085, thigh: .45, shin: .445, ankle: .08,
  },
  palettes: [
    { name: 'Alizé', mats: [
      { color: '#1f2440', gloss: .35 }, { color: '#1fd6c0', gloss: .7 }, { color: '#f4f1ea', gloss: .45 },
      { color: '#7d8aa8', gloss: 1 }, { color: '#9dffe9', glow: 1 }, { color: '#14141c', gloss: .5 },
      { color: '#ff5d7a', gloss: .6 }, { color: '#e0a684', gloss: .2 }, { color: '#2a1d3f', gloss: .55 },
    ] },
    { name: 'Sirocco', mats: [
      { color: '#3b1f1f', gloss: .35 }, { color: '#ff8a2a', gloss: .7 }, { color: '#fff1d6', gloss: .45 },
      { color: '#a88a6a', gloss: 1 }, { color: '#ffe36a', glow: 1 }, { color: '#1c1210', gloss: .5 },
      { color: '#3fd0ff', gloss: .6 }, { color: '#9c6a4c', gloss: .2 }, { color: '#f2efe8', gloss: .55 },
    ] },
  ],
  chains: j => {
    const hd = j[B.head]
    const mk = (z: number) => ({
      parent: B.head,
      points: Array.from({ length: 7 }, (_, i) => new T.Vector3(hd.x - .1 - i * .085, hd.y + .1 - i * .03, z)),
      stiffness: .06, damping: .9, gravity: .3, drag: 1,
    })
    return [mk(.05), mk(-.05)]
  },
}
