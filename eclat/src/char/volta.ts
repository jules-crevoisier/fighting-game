import * as T from 'three'
import { B } from '../anim/rig'
import type { CharacterSpec, Atelier } from './build'

// VOLTA — boxeuse survoltée. Gantelets-batteries surdimensionnés, casque
// ovoïde à visière lumineuse, veste courte blanche, longue écharpe jaune qui
// fouette derrière elle. Silhouette en V : épaules hautes, taille fine,
// avant-bras massifs, jambes nerveuses.
const M = { suit: 0, prim: 1, white: 2, metal: 3, glow: 4, rubber: 5, red: 6, skin: 7 }

function sculpt(a: Atelier) {
  const j = a.j, J = (b: number) => j[b]
  // ===================== corps souple =====================
  const body = a.group('body', [B.hips, B.spine, B.chest, B.neck, B.clavR, B.clavL],
    [J(B.spine), J(B.chest), J(B.neck), J(B.head), J(B.armR), J(B.armL)], .0105, 6)
  // anatomie
  body.add({ t: 'ell', r: [.112, .095, .148] }, { pos: [0, .95, 0], mat: M.suit })
  body.add({ t: 'ell', r: [.092, .13, .122] }, { pos: [.012, 1.12, 0], mat: M.suit, k: .08 })
  body.add({ t: 'ell', r: [.118, .135, .152] }, { pos: [-.005, 1.31, 0], rot: [0, 0, -6], mat: M.suit, k: .08 })
  body.add({ t: 'ell', r: [.09, .12, .165] }, { pos: [-.035, 1.34, 0], mat: M.suit, k: .06 })
  for (const s of [1, -1]) body.add({ t: 'cone', a: [0, 0, 0], b: [.01, -.02, s * .14], ra: .062, rb: .052 }, { pos: [-.02, 1.47, s * .04], mat: M.suit, k: .06 })
  body.add({ t: 'cone', a: [0, 0, 0], b: [.015, .17, 0], ra: .056, rb: .046 }, { pos: [-.005, 1.44, 0], mat: M.suit, k: .04 })
  // haut de sport jaune visible sous la veste
  body.add({ t: 'ell', r: [.3, .095, .3] }, { pos: [0, 1.34, 0], mat: M.prim, op: 'paint' })
  // éclair diagonal sur l'abdomen
  body.add({ t: 'box', h: [.3, .013, .3], r: 0 }, { pos: [.1, 1.13, 0], rot: [28, 0, 0], mat: M.prim, op: 'paint' })
  // veste courte : coque, ouverture frontale, puis haut de nouveau visible
  body.add({ t: 'ell', r: [.132, .148, .17] }, { pos: [-.012, 1.335, 0], rot: [0, 0, -6], mat: M.white, k: .015 })
  body.add({ t: 'box', h: [.08, .16, .075], r: .03 }, { pos: [.145, 1.31, 0], mat: M.white, op: 'sub', k: .02 })
  body.add({ t: 'ell', r: [.112, .125, .135] }, { pos: [.005, 1.31, 0], rot: [0, 0, -6], mat: M.prim, k: .01 })
  body.add({ t: 'ell', r: [.3, .012, .3] }, { pos: [0, 1.245, 0], mat: M.rubber, op: 'paint' }) // ourlet
  // col montant
  body.add({ t: 'cyl', h: .048, r: .088, round: .03 }, { pos: [-.018, 1.5, 0], rot: [0, 0, -10], mat: M.white, k: .02 })
  body.add({ t: 'cyl', h: .07, r: .058, round: .01 }, { pos: [-.008, 1.53, 0], rot: [0, 0, -10], mat: M.suit, op: 'sub', k: .01 })
  body.add({ t: 'cone', a: [0, 0, 0], b: [.01, .1, 0], ra: .05, rb: .045 }, { pos: [-.004, 1.5, 0], mat: M.suit, k: .01 })
  // ceinture
  body.add({ t: 'ell', r: [.122, .03, .158] }, { pos: [0, 1.0, 0], mat: M.rubber, k: .015 })
  body.add({ t: 'box', h: [.022, .03, .045], r: .012 }, { pos: [.118, 1.0, 0], mat: M.metal, k: .008 })
  body.add({ t: 'box', h: [.03, .008, .02], r: .004 }, { pos: [.14, 1.0, 0], mat: M.glow, k: .004 })
  // batterie dorsale
  body.add({ t: 'box', h: [.045, .095, .085], r: .035 }, { pos: [-.155, 1.33, 0], mat: M.metal, k: .025 })
  body.add({ t: 'cyl', h: .07, r: .03, round: .012 }, { pos: [-.198, 1.34, 0], rot: [90, 0, 0], mat: M.glow, k: .008 })
  for (const s of [1, -1]) body.add({ t: 'cyl', h: .012, r: .038, round: .006 }, { pos: [-.198, 1.34, s * .06], rot: [90, 0, 0], mat: M.metal, k: .004 })

  // ===================== bras =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 4
    const arm = B.armR + o, fore = B.foreR + o, hand = B.handR + o
    const sh = J(arm), el = J(fore), wr = J(hand)
    const g = a.group('arm' + side, [arm, fore], [el, wr], .0095, 6)
    // épaule de veste bouffante
    g.add({ t: 'ell', r: [.078, .074, .074] }, { pos: [sh.x - .005, sh.y - .005, sh.z], mat: M.white })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, -.12, 0], ra: .068, rb: .058 }, { pos: [sh.x, sh.y - .02, sh.z], mat: M.white, k: .03 })
    g.add({ t: 'cyl', h: .006, r: .2, round: 0 }, { pos: [sh.x, sh.y - .135, sh.z], mat: M.rubber, op: 'paint' })
    // bras nu sous la manche (combinaison)
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, el.y - sh.y + .02, 0], ra: .05, rb: .04 }, { pos: [sh.x, sh.y - .03, sh.z], mat: M.suit, k: .015 })
    g.add({ t: 'sphere', r: .041 }, { pos: [el.x, el.y, el.z], mat: M.suit, k: .02 })
    // gantelet-batterie
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, wr.y - el.y + .015, 0], ra: .062, rb: .079 }, { pos: [el.x, el.y - .045, el.z], mat: M.prim, k: .012 })
    g.add({ t: 'torus', R: .074, r: .012 }, { pos: [wr.x, wr.y + .03, wr.z], mat: M.rubber, k: .006 })
    g.add({ t: 'cyl', h: .006, r: .2, round: 0 }, { pos: [el.x, el.y - .1, el.z], mat: M.rubber, op: 'paint' })
    for (const k of [0, 1, 2]) g.add({ t: 'box', h: [.014, .016, .03], r: .006 }, { pos: [el.x + .066 + k * .003, el.y - .135 - k * .038, el.z], mat: M.glow, k: .006 })
    g.add({ t: 'box', h: [.014, .07, .02], r: .007 }, { pos: [el.x - .07, el.y - .15, el.z], mat: M.metal, k: .01 })
    // poing ganté (rigide)
    a.step(hand, .006)
    a.add(hand, { t: 'box', h: [.05, .048, .044], r: .026 }, { pos: [wr.x + .012, wr.y - .058, wr.z], mat: M.rubber })
    a.add(hand, { t: 'cyl', h: .038, r: .021, round: .014 }, { pos: [wr.x + .054, wr.y - .074, wr.z], rot: [90, 0, 0], mat: M.prim, k: .01 })
    a.add(hand, { t: 'ell', r: [.022, .028, .02] }, { pos: [wr.x + .036, wr.y - .032, wr.z + s * .036], mat: M.rubber, k: .01 })
    a.add(hand, { t: 'box', h: [.03, .02, .036], r: .012 }, { pos: [wr.x + .005, wr.y - .012, wr.z], mat: M.rubber, k: .02 })
  }

  // ===================== jambes =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 3
    const thigh = B.thighR + o, shin = B.shinR + o, foot = B.footR + o
    const hp = J(thigh), kn = J(shin), an = J(foot)
    const g = a.group('leg' + side, [thigh, shin], [kn, an], .0105, 6)
    // pantalon de jogging ample, resserré à la cheville
    g.add({ t: 'cone', a: [0, 0, 0], b: [.012, kn.y - hp.y, s * .008], ra: .102, rb: .072 }, { pos: [hp.x - .005, hp.y + .03, hp.z], mat: M.suit })
    g.add({ t: 'ell', r: [.06, .09, .07] }, { pos: [hp.x + .03, hp.y - .14, hp.z + s * .02], mat: M.suit, k: .06 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, an.y + .2 - kn.y, 0], ra: .072, rb: .058 }, { pos: [kn.x + .01, kn.y, kn.z], mat: M.suit, k: .04 })
    // bande latérale réfléchissante
    g.add({ t: 'box', h: [.3, .5, .012], r: 0 }, { pos: [hp.x, (hp.y + an.y) / 2, hp.z + s * .1], mat: M.prim, op: 'paint', inflate: .002 })
    // genouillère métal
    g.add({ t: 'box', h: [.03, .05, .055], r: .025 }, { pos: [kn.x + .065, kn.y, kn.z], mat: M.metal, k: .02 })
    // botte montante
    g.add({ t: 'cone', a: [0, 0, 0], b: [.005, -.2, 0], ra: .064, rb: .066 }, { pos: [an.x - .005, an.y + .21, an.z], mat: M.white, k: .02 })
    g.add({ t: 'cyl', h: .01, r: .2, round: 0 }, { pos: [an.x, an.y + .16, an.z], mat: M.red, op: 'paint' })
    g.add({ t: 'torus', R: .064, r: .012 }, { pos: [an.x - .003, an.y + .21, an.z], mat: M.rubber, k: .01 })
    // pied (rigide)
    a.step(foot, .0075)
    a.add(foot, { t: 'ell', r: [.05, .045, .062] }, { pos: [an.x, an.y + .005, an.z], mat: M.white })
    a.add(foot, { t: 'box', h: [.115, .044, .058], r: .04 }, { pos: [an.x + .055, an.y - .03, an.z], mat: M.white, k: .04 })
    a.add(foot, { t: 'box', h: [.13, .016, .064], r: .014 }, { pos: [an.x + .055, an.y - .07, an.z], mat: M.rubber, k: .01 })
    a.add(foot, { t: 'box', h: [.03, .05, .07], r: .01 }, { pos: [an.x - .045, an.y - .03, an.z], mat: M.red, op: 'paint' })
    a.add(foot, { t: 'box', h: [.06, .006, .2], r: 0 }, { pos: [an.x + .08, an.y - .01, an.z], rot: [0, 0, -20], mat: M.rubber, op: 'paint' })
  }

  // ===================== casque =====================
  a.step(B.head, .006)
  const h = J(B.head), hy = h.y + .085
  a.add(B.head, { t: 'ell', r: [.118, .122, .104] }, { pos: [-.008, hy + .005, 0], rot: [0, 0, 12], mat: M.prim })
  a.add(B.head, { t: 'ell', r: [.075, .062, .076] }, { pos: [.05, hy - .07, 0], rot: [0, 0, -10], mat: M.rubber, k: .03 })
  // visière enveloppante
  a.add(B.head, { t: 'box', h: [.09, .024, .12], r: .016 }, { pos: [.085, hy + .0, 0], rot: [0, 0, -4], mat: M.rubber, op: 'sub', k: .012 })
  a.add(B.head, { t: 'ell', r: [.1, .02, .094] }, { pos: [.012, hy + .0, 0], rot: [0, 0, -4], mat: M.glow, k: .006 })
  // lame-éclair
  a.add(B.head, { t: 'box', h: [.075, .02, .011], r: .009 }, { pos: [.0, hy + .13, 0], rot: [0, 0, -18], mat: M.rubber, k: .03 })
  a.add(B.head, { t: 'box', h: [.05, .016, .011], r: .008 }, { pos: [-.075, hy + .135, 0], rot: [0, 0, 25], mat: M.rubber, k: .02 })
  a.add(B.head, { t: 'box', h: [.045, .008, .013], r: .004 }, { pos: [.012, hy + .148, 0], rot: [0, 0, -18], mat: M.glow, k: .004 })
  for (const s of [1, -1]) {
    a.add(B.head, { t: 'cyl', h: .014, r: .036, round: .007 }, { pos: [-.012, hy - .01, s * .1], rot: [90, 0, 0], mat: M.metal, k: .008 })
    a.add(B.head, { t: 'cyl', h: .008, r: .016, round: .004 }, { pos: [-.012, hy - .01, s * .114], rot: [90, 0, 0], mat: M.glow })
  }

  // ===================== écharpe =====================
  a.chains.forEach((chain, k) => {
    chain.forEach((b, i) => {
      const p = a.chainPoints[k][i], q = a.chainPoints[k][i + 1]
      const w = .045 - i * .004
      a.step(b, .008)
      a.add(b, { t: 'box', h: [p.distanceTo(q) / 2 + .02, .012, w], r: .01 }, { pos: [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], rot: [0, 0, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI], mat: i === chain.length - 1 ? M.rubber : M.prim })
    })
  })
}

export const volta: CharacterSpec = {
  id: 'volta',
  name: 'VOLTA',
  title: 'La Surtension',
  height: 1.78,
  sculpt,
  proportions: {
    hip: .98, spine: .13, chest: .14, neck: .07, head: .07,
    shoulderY: 1.47, shoulderW: .205, clav: .06, upper: .27, fore: .25,
    hipW: .095, thigh: .43, shin: .425, ankle: .085,
  },
  palettes: [
    { name: 'Surtension', mats: [
      { color: '#23253d', gloss: .35 }, { color: '#ffc81a', gloss: .8 }, { color: '#f1ede4', gloss: .45 },
      { color: '#5d6478', gloss: 1 }, { color: '#45f0ff', glow: 1 }, { color: '#15151d', gloss: .6 },
      { color: '#ff3b4e', gloss: .6 }, { color: '#c98a62', gloss: .2 },
    ] },
    { name: 'Court-circuit', mats: [
      { color: '#efe9f5', gloss: .35 }, { color: '#9b4dff', gloss: .8 }, { color: '#22202d', gloss: .45 },
      { color: '#8a8fa3', gloss: 1 }, { color: '#ff4fd8', glow: 1 }, { color: '#16151d', gloss: .6 },
      { color: '#ffd23e', gloss: .6 }, { color: '#c98a62', gloss: .2 },
    ] },
  ],
  chains: j => {
    const n = j[B.neck]
    const mk = (z: number, len: number) => ({
      parent: B.chest,
      points: Array.from({ length: 6 }, (_, i) => new T.Vector3(n.x - .09 - i * len, n.y - .03 - i * .02, z)),
      stiffness: .08, damping: .9, gravity: .35, drag: 1,
    })
    return [mk(.04, .1), mk(-.045, .085)]
  },
}
