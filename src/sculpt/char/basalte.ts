import * as T from 'three'
import { B } from '../anim/rig'
import type { CharacterSpec, Atelier } from './build'

// BASALTE — colosse de roche volcanique. Épaulières en orgues basaltiques
// (colonnes hexagonales), avant-bras-piliers fendus de magma, tête basse
// enfoncée entre les épaules, masque de pierre à fente lumineuse, couronne
// de petites colonnes. Ceinture de corde rouge dont les pans pendent devant.
// Silhouette en trapèze : tout le poids est en haut, jambes courtes et
// massives, pieds bandés de lin cendré.
const M = { stone: 0, magma: 1, ash: 2, bronze: 3, glow: 4, cloth: 5, sash: 6, dark: 7 }

/** Colonne hexagonale de basalte. */
function column(a: Atelier, bone: number, pos: [number, number, number], r: number, h: number, rot: [number, number, number], mat: number, k = .006) {
  a.add(bone, { t: 'hex', r, h }, { pos, rot, mat, k })
}

type S = ReturnType<Atelier['part']>
/** Fissure lumineuse : segments peints, dans le plan de normale n
 *  (x = face avant, y = côté). pts = suite de points [a, b] dans ce plan. */
function crack(s: S, face: 'x' | 'z', depth: number, pts: [number, number][], mat: number, w = .0055) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a0, b0] = pts[i], [a1, b1] = pts[i + 1]
    const len = Math.hypot(a1 - a0, b1 - b0) / 2 + w
    if (face === 'x') {
      const ang = Math.atan2(b1 - b0, a1 - a0) * 180 / Math.PI // a = z, b = y
      s.add({ t: 'box', h: [.09, w, len], r: 0 }, { pos: [depth, (b0 + b1) / 2, (a0 + a1) / 2], rot: [-ang, 0, 0], mat, op: 'paint' })
    } else {
      const ang = Math.atan2(b1 - b0, a1 - a0) * 180 / Math.PI // a = x, b = y
      s.add({ t: 'box', h: [len, w, .09], r: 0 }, { pos: [(a0 + a1) / 2, (b0 + b1) / 2, depth], rot: [0, 0, ang], mat, op: 'paint' })
    }
  }
}

function sculpt(a: Atelier) {
  const j = a.j, J = (b: number) => j[b]
  // ===================== torse =====================
  const body = a.group('body', [B.hips, B.spine, B.chest, B.neck, B.clavR, B.clavL],
    [J(B.spine), J(B.chest), J(B.neck), J(B.head), J(B.armR), J(B.armL)], .012, 6)
  // bassin large, ventre dur, poitrail énorme penché vers l'avant
  body.add({ t: 'ell', r: [.15, .12, .19] }, { pos: [0, .97, 0], mat: M.stone })
  body.add({ t: 'ell', r: [.16, .15, .18] }, { pos: [.02, 1.14, 0], mat: M.stone, k: .1 })
  body.add({ t: 'ell', r: [.2, .19, .25] }, { pos: [.0, 1.36, 0], rot: [0, 0, -10], mat: M.stone, k: .1 })
  // trapèzes : la tête s'enfonce entre eux
  for (const s of [1, -1]) {
    body.add({ t: 'ell', r: [.13, .1, .12] }, { pos: [-.03, 1.52, s * .15], rot: [s * 20, 0, 0], mat: M.stone, k: .07 })
  }
  body.add({ t: 'cone', a: [0, 0, 0], b: [.04, .09, 0], ra: .075, rb: .065 }, { pos: [.0, 1.5, 0], mat: M.stone, k: .05 })
  // pectoraux, sillon central
  for (const s of [1, -1]) body.add({ t: 'ell', r: [.09, .08, .1] }, { pos: [.13, 1.38, s * .09], rot: [0, 0, -14], mat: M.stone, k: .05 })
  body.add({ t: 'box', h: [.04, .1, .006], r: .003 }, { pos: [.21, 1.35, 0], rot: [0, 0, -14], mat: M.dark, op: 'sub', k: .01 })
  // fissures de magma : poitrail, flanc, dos
  crack(body, 'x', .2, [[.12, 1.5], [.07, 1.43], [.1, 1.36], [.03, 1.28], [.06, 1.2]], M.glow)
  crack(body, 'x', .2, [[.07, 1.43], [-.02, 1.4]], M.glow, .004)
  crack(body, 'x', .18, [[-.13, 1.46], [-.08, 1.38], [-.12, 1.31]], M.glow, .0045)
  crack(body, 'z', .2, [[.05, 1.42], [0, 1.34], [.04, 1.25], [-.02, 1.16]], M.glow)
  crack(body, 'z', -.2, [[.05, 1.42], [0, 1.34], [.04, 1.25]], M.glow)
  crack(body, 'x', -.2, [[.1, 1.48], [.04, 1.4], [.08, 1.3]], M.magma)
  // ceinture de corde rouge, double tour, et nœud avant
  body.add({ t: 'torus', R: .17, r: .03 }, { pos: [0, 1.04, 0], rot: [0, 0, 0], mat: M.sash, k: .02 })
  body.add({ t: 'torus', R: .168, r: .026 }, { pos: [0, .99, 0], rot: [0, 0, 4], mat: M.sash, k: .02 })
  body.add({ t: 'ell', r: [.04, .045, .055] }, { pos: [.17, 1.01, .02], mat: M.sash, k: .015 })
  // pagne de toile sombre sous la ceinture
  body.add({ t: 'ell', r: [.16, .12, .2] }, { pos: [0, .9, 0], mat: M.cloth, k: .02 })
  body.add({ t: 'box', h: [.3, .3, .3], r: 0 }, { pos: [0, .62, 0], mat: M.cloth, op: 'sub', k: .03 })
  // disque de bronze dorsal (foyer)
  body.add({ t: 'cyl', h: .02, r: .085, round: .01 }, { pos: [-.22, 1.36, 0], rot: [0, 0, 90], mat: M.bronze, k: .02 })
  body.add({ t: 'cyl', h: .03, r: .045, round: .008 }, { pos: [-.235, 1.36, 0], rot: [0, 0, 90], mat: M.glow, k: .006 })

  // ===================== bras =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 4
    const arm = B.armR + o, fore = B.foreR + o, hand = B.handR + o
    const sh = J(arm), el = J(fore), wr = J(hand)
    const g = a.group('arm' + side, [arm, fore], [el, wr], .011, 6)
    // deltoïde massif et biceps
    g.add({ t: 'ell', r: [.11, .1, .1] }, { pos: [sh.x, sh.y - .02, sh.z + s * .01], mat: M.stone })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, el.y - sh.y + .03, 0], ra: .085, rb: .068 }, { pos: [sh.x, sh.y - .04, sh.z], mat: M.stone, k: .04 })
    g.add({ t: 'ell', r: [.07, .1, .07] }, { pos: [sh.x + .03, sh.y - .15, sh.z], mat: M.stone, k: .05 })
    g.add({ t: 'sphere', r: .06 }, { pos: [el.x, el.y, el.z], mat: M.stone, k: .03 })
    // avant-bras-pilier : plus large au poignet, cerclé de bronze
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, wr.y - el.y + .01, 0], ra: .072, rb: .095 }, { pos: [el.x, el.y - .02, el.z], mat: M.stone, k: .03 })
    g.add({ t: 'torus', R: .092, r: .014 }, { pos: [wr.x, wr.y + .045, wr.z], mat: M.bronze, k: .008 })
    g.add({ t: 'torus', R: .084, r: .011 }, { pos: [wr.x, wr.y + .085, wr.z], mat: M.bronze, k: .008 })
    // veines de magma le long de l'avant-bras
    crack(g, 'z', el.z + s * .09, [[el.x + .02, el.y - .04], [el.x - .01, el.y - .1], [el.x + .025, el.y - .16], [el.x - .005, el.y - .22]], M.glow)
    crack(g, 'x', el.x + .09, [[el.z + .02, el.y - .06], [el.z - .015, el.y - .13], [el.z + .01, el.y - .2]], M.glow, .0045)
    // poing de pierre (rigide), énorme
    a.step(hand, .007)
    a.add(hand, { t: 'box', h: [.07, .065, .062], r: .035 }, { pos: [wr.x + .015, wr.y - .07, wr.z], mat: M.stone })
    a.add(hand, { t: 'box', h: [.03, .07, .062], r: .02 }, { pos: [wr.x + .075, wr.y - .08, wr.z], mat: M.stone, k: .02 })
    a.add(hand, { t: 'ell', r: [.03, .04, .028] }, { pos: [wr.x + .05, wr.y - .03, wr.z + s * .05], mat: M.stone, k: .015 })
    // jointures de bronze
    for (const z of [-.036, -.012, .012, .036]) a.add(hand, { t: 'sphere', r: .016 }, { pos: [wr.x + .1, wr.y - .06, wr.z + z], mat: M.bronze, k: .006 })
  }

  // ===================== épaulières en orgues basaltiques =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1
    // portées par la clavicule : elles suivent l'épaule sans tourner avec le bras
    const bone = side ? B.clavL : B.clavR
    const sh = J(side ? B.armL : B.armR)
    a.step(bone, .007)
    const cols: [number, number, number, number][] = [
      // x, z (vers l'extérieur), hauteur, rayon
      [.01, .02, .17, .056], [-.07, .03, .14, .05], [.08, .03, .12, .048],
      [-.02, .1, .11, .045], [.06, .1, .09, .04], [-.09, .1, .08, .038], [.0, .16, .06, .034]
    ]
    for (const [x, z, h, r] of cols) {
      column(a, bone, [sh.x + x, sh.y + .03, sh.z + s * (z + .03)], r, h * .5, [s * -58, 0, -x * 90], M.stone)
      // chapeau lumineux sur la tranche
      // tranche supérieure lumineuse
      const up = new T.Vector3(0, h * .5, 0).applyEuler(new T.Euler(s * -58 * Math.PI / 180, 0, -x * 90 * Math.PI / 180))
      a.add(bone, { t: 'hex', r: r * .72, h: .006 }, { pos: [sh.x + x + up.x, sh.y + .03 + up.y, sh.z + s * (z + .03) + up.z], rot: [s * -58, 0, -x * 90], mat: M.glow })
    }
  }

  // ===================== jambes =====================
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, o = side * 3
    const thigh = B.thighR + o, shin = B.shinR + o, foot = B.footR + o
    const hp = J(thigh), kn = J(shin), an = J(foot)
    const g = a.group('leg' + side, [thigh, shin], [kn, an], .012, 6)
    g.add({ t: 'cone', a: [0, 0, 0], b: [.01, kn.y - hp.y, s * .01], ra: .125, rb: .085 }, { pos: [hp.x, hp.y + .03, hp.z], mat: M.stone })
    g.add({ t: 'ell', r: [.08, .12, .08] }, { pos: [hp.x + .04, hp.y - .16, hp.z], mat: M.stone, k: .07 })
    g.add({ t: 'cone', a: [0, 0, 0], b: [0, an.y + .12 - kn.y, 0], ra: .088, rb: .07 }, { pos: [kn.x + .01, kn.y, kn.z], mat: M.stone, k: .05 })
    g.add({ t: 'ell', r: [.06, .1, .06] }, { pos: [kn.x - .04, kn.y - .14, kn.z], mat: M.stone, k: .05 })
    // genouillère : rondelle de basalte
    column(a, shin, [kn.x + .075, kn.y + .01, kn.z], .045, .025, [0, 0, 90], M.stone, .01)
    // bandes de lin cendré sur les mollets
    for (const k of [0, 1, 2, 3]) g.add({ t: 'cyl', h: .014, r: .2, round: 0 }, { pos: [an.x, an.y + .09 + k * .045, an.z], rot: [0, 0, k % 2 ? 6 : -6], mat: M.ash, op: 'paint' })
    // fissure sur la cuisse
    crack(g, 'x', hp.x + .12, [[hp.z + .01, hp.y - .08], [hp.z - .02, hp.y - .16], [hp.z + .015, hp.y - .25]], M.glow, .0045)
    // pied (rigide) : large, bandé
    a.step(foot, .008)
    a.add(foot, { t: 'ell', r: [.065, .055, .075] }, { pos: [an.x, an.y + .005, an.z], mat: M.ash })
    a.add(foot, { t: 'box', h: [.12, .05, .07], r: .045 }, { pos: [an.x + .06, an.y - .03, an.z], mat: M.ash, k: .04 })
    a.add(foot, { t: 'box', h: [.135, .016, .076], r: .014 }, { pos: [an.x + .055, an.y - .074, an.z], mat: M.dark, k: .012 })
    for (const k of [0, 1]) a.add(foot, { t: 'box', h: [.006, .2, .2], r: 0 }, { pos: [an.x + .02 + k * .06, an.y, an.z], rot: [0, 0, 20], mat: M.cloth, op: 'paint' })
    // orteils de pierre qui dépassent
    for (const z of [-.03, 0, .03]) a.add(foot, { t: 'sphere', r: .022 }, { pos: [an.x + .175, an.y - .055, an.z + z], mat: M.stone, k: .01 })
  }

  // ===================== tête =====================
  a.step(B.head, .006)
  const h = J(B.head), hy = h.y + .07
  // crâne bas et large, mâchoire carrée
  a.add(B.head, { t: 'ell', r: [.115, .105, .105] }, { pos: [-.01, hy, 0], mat: M.stone })
  a.add(B.head, { t: 'box', h: [.07, .045, .075], r: .035 }, { pos: [.04, hy - .07, 0], mat: M.stone, k: .04 })
  // masque frontal plat avec fente lumineuse
  a.add(B.head, { t: 'box', h: [.03, .06, .085], r: .02 }, { pos: [.075, hy + .01, 0], mat: M.dark, k: .02 })
  a.add(B.head, { t: 'box', h: [.03, .014, .075], r: .006 }, { pos: [.1, hy + .015, 0], mat: M.glow, k: .004 })
  a.add(B.head, { t: 'box', h: [.03, .02, .1], r: .01 }, { pos: [.095, hy + .045, 0], mat: M.stone, k: .015 }) // arcade
  // couronne de colonnes
  const crown: [number, number, number][] = [[-.04, 0, .07], [-.07, .05, .05], [-.07, -.05, .05], [-.1, 0, .045]]
  for (const [x, z, hh] of crown) {
    column(a, B.head, [x, hy + .085 + hh * .45, z], .022, hh * .5, [z * 180, 0, x * 120], M.stone, .004)
    a.add(B.head, { t: 'cyl', h: .003, r: .015, round: .001 }, { pos: [x + x * hh, hy + .085 + hh * .95, z + z * hh * 2], rot: [z * 180, 0, x * 120], mat: M.glow })
  }

  // ===================== pans de ceinture =====================
  a.chains.forEach((chain, k) => {
    chain.forEach((b, i) => {
      const p = a.chainPoints[k][i], q = a.chainPoints[k][i + 1]
      a.step(b, .008)
      const w = .05 - i * .003
      a.add(b, { t: 'box', h: [.014, p.distanceTo(q) / 2 + .02, w], r: .012 }, { pos: [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], mat: M.sash })
      if (i === chain.length - 1) a.add(b, { t: 'sphere', r: .03 }, { pos: [q.x, q.y + .01, q.z], mat: M.bronze, k: .01 })
    })
  })
}

export const basalte: CharacterSpec = {
  id: 'basalte',
  name: 'BASALTE',
  title: 'La montagne qui marche',
  height: 1.9,
  sculpt,
  proportions: {
    hip: .98, spine: .15, chest: .17, neck: .045, head: .05,
    shoulderY: 1.53, shoulderW: .29, clav: .1, upper: .29, fore: .28,
    hipW: .125, thigh: .43, shin: .42, ankle: .09,
  },
  palettes: [
    { name: 'Coulée', mats: [
      { color: '#4b4753', gloss: .3 }, { color: '#ff5a1f', gloss: .5, glow: .6 }, { color: '#d8cfbd', gloss: .15 },
      { color: '#b07a3a', gloss: .9 }, { color: '#ffb23a', glow: 1 }, { color: '#1c1a22', gloss: .2 },
      { color: '#d22b3c', gloss: .4 }, { color: '#121117', gloss: .3 },
    ] },
    { name: 'Glacier', mats: [
      { color: '#7f93b6', gloss: .4 }, { color: '#36c2ff', gloss: .5, glow: .6 }, { color: '#2a2e3c', gloss: .15 },
      { color: '#6d7690', gloss: .9 }, { color: '#8af2ff', glow: 1 }, { color: '#20242f', gloss: .2 },
      { color: '#3047a8', gloss: .4 }, { color: '#151821', gloss: .3 },
    ] },
  ],
  chains: j => {
    const hp = j[B.hips]
    const mk = (z: number, len: number) => ({
      parent: B.hips,
      points: Array.from({ length: 5 }, (_, i) => new T.Vector3(hp.x + .19 + i * .005, hp.y + .02 - i * len, z)),
      stiffness: .1, damping: .88, gravity: .5, drag: 1,
    })
    return [mk(.05, .075), mk(-.02, .065)]
  },
}
