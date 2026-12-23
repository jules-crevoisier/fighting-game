import * as T from 'three'
import { B } from '../anim/rig'
import type { CharacterSpec, Atelier } from './build'

// RIVET — ouvrier des chantiers de la Tour, devenu bulldozer. Silhouette
// asymétrique : le bras droit est un énorme poing hydraulique (vérin le long
// de l'avant-bras, manomètre, rivets), le gauche reste humain, bandé. Gilet
// haute visibilité sur salopette, casque à visière fumée et masque
// respiratoire, compresseur dans le dos d'où partent deux durites souples.
const M = { cloth: 0, prim: 1, white: 2, metal: 3, glow: 4, dark: 5, steel: 6, skin: 7, tape: 8 }

function sculpt(a: Atelier) {
  const j = a.j, J = (b: number) => j[b]
  // ===================== corps =====================
  const body = a.group('body', [B.hips, B.spine, B.chest, B.neck, B.clavR, B.clavL],
    [J(B.spine), J(B.chest), J(B.neck), J(B.head), J(B.armR), J(B.armL)], .011, 6)
  body.add({ t: 'ell', r: [.13, .11, .165] }, { pos: [0, .96, 0], mat: M.cloth })
  body.add({ t: 'ell', r: [.13, .14, .15] }, { pos: [.02, 1.13, 0], mat: M.cloth, k: .09 })
  body.add({ t: 'ell', r: [.15, .15, .19] }, { pos: [0, 1.32, 0], rot: [0, 0, -8], mat: M.cloth, k: .09 })
  for (const s of [1, -1]) body.add({ t: 'cone', a: [0, 0, 0], b: [0, -.02, s * .14], ra: .07, rb: .06 }, { pos: [-.02, 1.47, s * .04], mat: M.cloth, k: .06 })
  // gilet haute visibilité, bandes réfléchissantes
  body.add({ t: 'ell', r: [.162, .14, .2] }, { pos: [-.005, 1.3, 0], rot: [0, 0, -8], mat: M.prim, k: .015 })
  body.add({ t: 'box', h: [.08, .16, .05], r: .02 }, { pos: [.165, 1.3, 0], mat: M.prim, op: 'sub', k: .02 })
  body.add({ t: 'ell', r: [.142, .13, .18] }, { pos: [.0, 1.3, 0], rot: [0, 0, -8], mat: M.cloth, k: .01 })
  for (const y of [1.25, 1.33]) body.add({ t: 'ell', r: [.3, .012, .3] }, { pos: [0, y, 0], mat: M.white, op: 'paint' })
  // bretelles et poche de salopette
  for (const s of [1, -1]) body.add({ t: 'box', h: [.3, .2, .018], r: 0 }, { pos: [0, 1.25, s * .08], rot: [0, 0, -8], mat: M.dark, op: 'paint' })
  body.add({ t: 'box', h: [.03, .06, .07], r: .012 }, { pos: [.12, 1.12, 0], mat: M.dark, k: .01 })
  // ceinture à outils
  body.add({ t: 'ell', r: [.142, .03, .178] }, { pos: [0, 1.0, 0], mat: M.dark, k: .015 })
  body.add({ t: 'box', h: [.03, .035, .05], r: .01 }, { pos: [.14, 1.0, 0], mat: M.steel, k: .006 })
  body.add({ t: 'box', h: [.035, .05, .03], r: .012 }, { pos: [-.04, .97, .17], mat: M.tape, k: .01 })
  body.add({ t: 'box', h: [.035, .05, .03], r: .012 }, { pos: [-.04, .97, -.17], mat: M.tape, k: .01 })
  // compresseur dorsal : réservoir, bandes, voyant
  body.add({ t: 'cyl', h: .14, r: .07, round: .04 }, { pos: [-.2, 1.3, 0], rot: [90, 0, 0], mat: M.metal, k: .03 })
  for (const z of [-.09, .09]) body.add({ t: 'cyl', h: .012, r: .076, round: .006 }, { pos: [-.2, 1.3, z], rot: [90, 0, 0], mat: M.steel, k: .004 })
  body.add({ t: 'cyl', h: .015, r: .022, round: .006 }, { pos: [-.27, 1.36, 0], rot: [0, 0, 90], mat: M.glow })
  body.add({ t: 'cone', a: [0, 0, 0], b: [0, .08, 0], ra: .018, rb: .014 }, { pos: [-.22, 1.38, -.06], mat: M.steel, k: .006 })

  // ===================== bras =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 4
    const arm = B.armR + o, fore = B.foreR + o, hand = B.handR + o
    const sh = J(arm), el = J(fore), wr = J(hand)
    const big = side === 0
    const g = a.group('arm' + side, [arm, fore], [el, wr], .01, 6)
    g.add({ t: 'ell', r: [.08, .075, .075] }, { pos: [sh.x, sh.y - .01, sh.z], mat: M.cloth })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, el.y - sh.y + .03, 0], ra: .066, rb: .055 }, { pos: [sh.x, sh.y - .03, sh.z], mat: M.cloth, k: .03 })
    g.add({ t: 'cyl', h: .025, r: .065, round: .01 }, { pos: [sh.x, sh.y - .13, sh.z], mat: M.cloth, k: .02 })
    if (big) {
      // épaulette d'acier rivetée
      g.add({ t: 'ell', r: [.11, .07, .1] }, { pos: [sh.x - .01, sh.y + .03, sh.z + .02], mat: M.steel, k: .02 })
      for (const dx of [-.05, 0, .05]) g.add({ t: 'sphere', r: .011 }, { pos: [sh.x + dx, sh.y + .09, sh.z + .05], mat: M.metal, k: .004 })
      // avant-bras-vérin : carter massif, tige chromée sur le dessus
      g.add({ t: 'sphere', r: .06 }, { pos: [el.x, el.y, el.z], mat: M.steel, k: .02 })
      g.add({ t: 'cone', a: [0, 0, 0], b: [0, wr.y - el.y, 0], ra: .08, rb: .1 }, { pos: [el.x, el.y - .02, el.z], mat: M.prim, k: .02 })
      g.add({ t: 'cyl', h: .11, r: .026, round: .01 }, { pos: [el.x - .085, el.y - .12, el.z], mat: M.metal, k: .01 })
      g.add({ t: 'cyl', h: .05, r: .034, round: .01 }, { pos: [el.x - .085, el.y - .02, el.z], mat: M.steel, k: .01 })
      g.add({ t: 'cyl', h: .012, r: .2, round: 0 }, { pos: [el.x, el.y - .08, el.z], mat: M.dark, op: 'paint' })
      g.add({ t: 'cyl', h: .012, r: .2, round: 0 }, { pos: [el.x, el.y - .18, el.z], mat: M.dark, op: 'paint' })
      // manomètre
      g.add({ t: 'cyl', h: .012, r: .032, round: .006 }, { pos: [el.x + .01, el.y - .1, el.z + .09], rot: [90, 0, 0], mat: M.white, k: .006 })
      g.add({ t: 'box', h: [.022, .003, .003], r: .001 }, { pos: [el.x + .015, el.y - .095, el.z + .104], rot: [0, 0, 40], mat: M.glow })
      // poing d'acier (rigide)
      a.step(hand, .007)
      a.add(hand, { t: 'box', h: [.075, .07, .072], r: .03 }, { pos: [wr.x + .02, wr.y - .075, wr.z], mat: M.steel })
      a.add(hand, { t: 'box', h: [.03, .065, .074], r: .016 }, { pos: [wr.x + .08, wr.y - .085, wr.z], mat: M.metal, k: .012 })
      for (const z of [-.04, -.014, .014, .04]) a.add(hand, { t: 'sphere', r: .012 }, { pos: [wr.x + .11, wr.y - .06, wr.z + z], mat: M.metal, k: .004 })
      a.add(hand, { t: 'box', h: [.04, .012, .076], r: .006 }, { pos: [wr.x + .02, wr.y - .01, wr.z], mat: M.glow, k: .004 })
    } else {
      // bras humain, avant-bras bandé de ruban
      g.add({ t: 'sphere', r: .042 }, { pos: [el.x, el.y, el.z], mat: M.skin, k: .02 })
      g.add({ t: 'cone', a: [0, 0, 0], b: [0, wr.y - el.y, 0], ra: .046, rb: .04 }, { pos: [el.x, el.y - .01, el.z], mat: M.skin, k: .02 })
      for (const k of [0, 1, 2, 3, 4]) g.add({ t: 'cyl', h: .012, r: .2, round: 0 }, { pos: [el.x, wr.y + .03 + k * .03, el.z], rot: [k % 2 ? 10 : -10, 0, 0], mat: M.tape, op: 'paint' })
      a.step(hand, .0055)
      a.add(hand, { t: 'box', h: [.042, .045, .04], r: .022 }, { pos: [wr.x + .01, wr.y - .052, wr.z], mat: M.tape })
      a.add(hand, { t: 'box', h: [.022, .04, .04], r: .014 }, { pos: [wr.x + .045, wr.y - .065, wr.z], mat: M.skin, k: .012 })
      a.add(hand, { t: 'ell', r: [.018, .026, .018] }, { pos: [wr.x + .032, wr.y - .028, wr.z + s * .034], mat: M.skin, k: .01 })
    }
  }

  // ===================== jambes =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 3
    const thigh = B.thighR + o, shin = B.shinR + o, foot = B.footR + o
    const hp = J(thigh), kn = J(shin), an = J(foot)
    const g = a.group('leg' + side, [thigh, shin], [kn, an], .011, 6)
    g.add({ t: 'cone', a: [0, 0, 0], b: [.01, kn.y - hp.y, 0], ra: .11, rb: .08 }, { pos: [hp.x, hp.y + .03, hp.z], mat: M.cloth })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, an.y + .14 - kn.y, 0], ra: .08, rb: .072 }, { pos: [kn.x, kn.y, kn.z], mat: M.cloth, k: .04 })
    // poches cargo, genouillère orange
    g.add({ t: 'box', h: [.04, .055, .02], r: .012 }, { pos: [hp.x + .01, hp.y - .2, hp.z + s * .1], mat: M.cloth, k: .015 })
    g.add({ t: 'box', h: [.035, .055, .06], r: .025 }, { pos: [kn.x + .075, kn.y, kn.z], mat: M.prim, k: .015 })
    g.add({ t: 'cyl', h: .006, r: .2, round: 0 }, { pos: [kn.x, kn.y - .1, kn.z], mat: M.white, op: 'paint' })
    // bottes de chantier
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, -.15, 0], ra: .075, rb: .072 }, { pos: [an.x, an.y + .16, an.z], mat: M.dark, k: .02 })
    a.step(foot, .0075)
    a.add(foot, { t: 'ell', r: [.06, .05, .07] }, { pos: [an.x, an.y + .005, an.z], mat: M.dark })
    a.add(foot, { t: 'box', h: [.12, .05, .066], r: .045 }, { pos: [an.x + .06, an.y - .03, an.z], mat: M.dark, k: .04 })
    a.add(foot, { t: 'box', h: [.04, .035, .064], r: .03 }, { pos: [an.x + .15, an.y - .04, an.z], mat: M.steel, k: .01 }) // coque
    a.add(foot, { t: 'box', h: [.14, .018, .072], r: .012 }, { pos: [an.x + .055, an.y - .074, an.z], mat: M.tape, k: .01 })
  }

  // ===================== tête =====================
  a.step(B.head, .006)
  const h = J(B.head), hy = h.y + .08
  a.add(B.head, { t: 'ell', r: [.088, .095, .085] }, { pos: [.0, hy, 0], mat: M.skin })
  a.add(B.head, { t: 'box', h: [.05, .04, .07], r: .03 }, { pos: [.03, hy - .06, 0], mat: M.skin, k: .03 })
  // masque respiratoire et ses deux cartouches
  a.add(B.head, { t: 'ell', r: [.05, .045, .065] }, { pos: [.07, hy - .045, 0], mat: M.dark, k: .01 })
  for (const s of [1, -1]) {
    a.add(B.head, { t: 'cyl', h: .018, r: .028, round: .008 }, { pos: [.085, hy - .06, s * .055], rot: [s * 50, 0, -20], mat: M.prim, k: .006 })
    a.add(B.head, { t: 'cyl', h: .004, r: .018, round: .002 }, { pos: [.096, hy - .066, s * .069], rot: [s * 50, 0, -20], mat: M.dark })
  }
  // casque de chantier, visière fumée lumineuse
  a.add(B.head, { t: 'ell', r: [.108, .07, .1] }, { pos: [-.01, hy + .055, 0], mat: M.prim, k: .006 })
  a.add(B.head, { t: 'cyl', h: .008, r: .125, round: .005 }, { pos: [.0, hy + .02, 0], rot: [0, 0, -4], mat: M.prim, k: .01 })
  a.add(B.head, { t: 'box', h: [.012, .1, .016], r: .006 }, { pos: [-.01, hy + .11, 0], rot: [0, 0, 90], mat: M.white, k: .004 })
  a.add(B.head, { t: 'box', h: [.03, .02, .09], r: .012 }, { pos: [.085, hy + .005, 0], rot: [0, 0, -10], mat: M.glow, k: .008 })
  a.add(B.head, { t: 'cyl', h: .006, r: .02, round: .003 }, { pos: [.07, hy + .085, 0], rot: [0, 0, -50], mat: M.glow })

  // ===================== durites =====================
  a.chains.forEach((chain, k) => {
    chain.forEach((b, i) => {
      const p = a.chainPoints[k][i], q = a.chainPoints[k][i + 1]
      a.step(b, .0065)
      a.add(b, { t: 'cone', a: [0, 0, 0], b: [q.x - p.x, q.y - p.y, q.z - p.z], ra: .018, rb: .018 }, { pos: [p.x, p.y, p.z], mat: i % 2 ? M.dark : M.tape, k: .006 })
      if (i === chain.length - 1) a.add(b, { t: 'cyl', h: .02, r: .024, round: .006 }, { pos: [q.x, q.y, q.z], mat: M.steel })
    })
  })
}

export const rivet: CharacterSpec = {
  id: 'rivet',
  name: 'RIVET',
  title: 'Le marteau-piqueur',
  height: 1.8,
  sculpt,
  proportions: {
    hip: .96, spine: .14, chest: .15, neck: .055, head: .06,
    shoulderY: 1.5, shoulderW: .235, clav: .075, upper: .28, fore: .27,
    hipW: .11, thigh: .42, shin: .42, ankle: .09,
  },
  palettes: [
    { name: 'Chantier', mats: [
      { color: '#4a4f5c', gloss: .25 }, { color: '#ff7a1a', gloss: .6 }, { color: '#eef2f2', gloss: .7 },
      { color: '#c9ced8', gloss: 1 }, { color: '#7dffd0', glow: 1 }, { color: '#1a1b22', gloss: .4 },
      { color: '#6f7686', gloss: .9 }, { color: '#b57a55', gloss: .2 }, { color: '#e8d7a8', gloss: .2 },
    ] },
    { name: 'Nuit', mats: [
      { color: '#1f2a36', gloss: .25 }, { color: '#d4ff3a', gloss: .6 }, { color: '#f3f7ff', gloss: .7 },
      { color: '#9aa6bd', gloss: 1 }, { color: '#ff4f6a', glow: 1 }, { color: '#0f1218', gloss: .4 },
      { color: '#3b4558', gloss: .9 }, { color: '#8a5a3e', gloss: .2 }, { color: '#2f3a48', gloss: .2 },
    ] },
  ],
  chains: j => {
    const c = j[B.chest]
    const mk = (z: number, drop: number) => ({
      parent: B.chest,
      points: Array.from({ length: 6 }, (_, i) => new T.Vector3(c.x - .22 - i * .04, c.y + .05 - i * drop, z)),
      stiffness: .14, damping: .85, gravity: .45, drag: 1,
    })
    return [mk(.05, .07), mk(-.05, .06)]
  },
}
