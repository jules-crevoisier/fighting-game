// Roulade arrière au relevé (27 images, même durée que `rise`) : couché sur le dos, le corps ramène les genoux, passe
// les jambes par-dessus la tête en roulant sur le dos rond et l'épaule, retombe en fente basse et se déplie dans sa
// garde. Les poses sont écrites dans le repère du corps (`rel`) : pieds donnés par rapport au bassin, tête par rapport
// au buste. Le clip reste sur place : le moteur recule le corps de 1,1 m en 26 images, à vitesse constante, et les
// pieds posés avancent d'autant dans le clip pour rester plantés dans le jeu.
import * as T from 'three'
import { HAND, enCorps, ypr, type Pose, type Arm, type V3 } from '../src/pose.ts'
import { attach } from '../src/kit.ts'
import { type Move } from '../src/motion.ts'
import { couche as coucheCommune } from './projection.ts'

type J = { l: V3, yaw: number, heel: number, knee: V3 }   // pied dans le repère du bassin : côté, haut, avant
const corps = (o: { pos: V3, yaw: number, th: number, bend: number, twist?: number, tete: [number, number], roul?: number, L: J, R: J, aL: Arm, aR: Arm }): Pose => {
  const q = ypr(o.yaw, o.th, o.roul ?? 0)
  const pied = (j: J) => ({ ball: new T.Vector3(...j.l).applyQuaternion(q).add(new T.Vector3(...o.pos)).toArray() as V3, yaw: j.yaw, heel: j.heel, knee: j.knee })
  return { rel: true, pelvis: { pos: o.pos, yaw: o.yaw, pitch: o.th, roll: o.roul ?? 0 }, chest: { twist: o.twist ?? 0, bend: o.bend, lean: 0 },
    head: { yaw: o.tete[0], pitch: o.tete[1], roll: (o.roul ?? 0) * 1.2 }, armL: o.aL, armR: o.aR, legL: pied(o.L), legR: pied(o.R) }
}
const bras = (g: V3, d: V3, eg: V3, ed: V3, pg: V3, pd: V3, f = HAND.open): { aL: Arm, aR: Arm } => ({
  aL: { space: 'chest', hand: g, elbow: eg, palm: pg, clav: [0, 0], fingers: f },
  aR: { space: 'chest', hand: d, elbow: ed, palm: pd, clav: [0, 0], fingers: f },
})
/** `ouvre` écarte les cuisses du buste (corps épais), `haut` relève le bassin pendant le passage sur les épaules,
 *  `raide` replie moins les jambes au passage (corps épais), `penche` incline le corps sur une épaule. */
export function rouladeDe(garde: Pose, o: { couche?: Pose, ouvre?: number, haut?: number, penche?: number, raide?: number, rond?: number, jambe13?: V3, jambe15?: V3 } = {}): Move {
  const ou = o.ouvre ?? 0, ha = o.haut ?? 0, ro = o.rond ?? 0, ra = o.raide ?? 0, pe = o.penche ?? 28   // penche : le corps roule sur une épaule, tête dégagée sur le côté
  const large = (j: J): J => ({ ...j, l: [j.l[0] + Math.sign(j.l[0]) * ou, j.l[1] - ou * (j.l[1] > -.15 ? 1.3 : .6), j.l[2]] })
  const C = (x: Parameters<typeof corps>[0]) => corps({ ...x, pos: [x.pos[0], x.pos[1] + ha, x.pos[2]], L: large(x.L), R: large(x.R) })
  // Roulade de combat : bras ramassés contre le buste (poing arrière au col comme en garde), elle roule sur le dos rond
  // et l'épaule sans poser les mains. Les bras ne bougent presque pas dans le repère du buste.
  const dA = attach(garde, 'chest').armR
  const ramasse = (dy = 0, dz = 0): { aL: Arm, aR: Arm } => ({
    aL: { space: 'chest', hand: [.3, .1 + dy, .27 + dz], elbow: [.7, -.7, 0], palm: [-.8, -.2, .5], clav: [0, 0], fingers: HAND.fist },
    aR: { ...dA, hand: [dA.hand[0] - .06, dA.hand[1] + dy, dA.hand[2] + dz], elbow: [-.9, -.45, .2] },
  })
  const leve = bras([.4, .08, .17], [-.4, .04, .16], [.8, .2, 0], [-.9, .1, .05], [-.35, -.2, -.8], [.5, -.1, -.75], HAND.relaxed)
  const serre = leve, oreilles9 = ramasse(), oreilles = ramasse(.05, -.03), appui = ramasse(.03, 0), pousseB = ramasse(-.04, .04)
  const groupe = C({ pos: [-.04, .3, .04], yaw: -24, th: -108, bend: 17, tete: [0, 28], ...serre,
    L: { l: [.23, -.38, .55], yaw: 8, heel: -10, knee: [.25, .4, 1] }, R: { l: [-.18, -.32, .5], yaw: -8, heel: -10, knee: [-.25, .4, 1] } })
  const bascule = C({ pos: [-.04, .54, .06], yaw: -24, th: -150, bend: 38, roul: pe * .45, tete: [0, 40], ...oreilles9,
    L: { l: [.22, -.22, .62], yaw: 6, heel: -60, knee: [.2, 1, .5] }, R: { l: [-.18, -.18, .6], yaw: -6, heel: -60, knee: [-.2, 1, .5] } })
  const epaules = C({ pos: [-.04, .62, .1], yaw: -26, th: -188, bend: 46 + ro, roul: pe, tete: [30, 44], ...oreilles,
    L: { l: [.19, -.02, .66], yaw: 6, heel: -70, knee: [.2, 1, .5] }, R: { l: o.jambe13 ?? [-.28, .04 - ra, .76], yaw: 6, heel: -60, knee: [-.2, 1, .5] } })
  const passe = C({ pos: [-.04, .7, -.1], yaw: -30, th: -232, bend: 36 + ro * .7, roul: pe * .8, tete: [30, 20], ...appui,
    L: { l: o.jambe15 ?? [.22, -.24 - ra, .52 + ra * .6], yaw: 15, heel: -60, knee: [.7, .45, .9] }, R: { l: [-.28, -.12, .71], yaw: 0, heel: -40, knee: [-.2, 1, .6] } })
  const g = garde.legL.ball, d = garde.legR.ball
  // le moteur recule le corps de 1,1 m pendant le clip, en partant et en s'arrêtant en douceur : x(u) = 1,1 u² (3 − 2u),
  // u = image / 26. Un pied posé avance d'autant dans le clip pour rester planté dans le jeu.
  const reste = (f: number) => { const u = f / 26; return 1.1 * (1 - u * u * (3 - 2 * u)) }
  const pg = (f: number, y = 0): V3 => [g[0], y, g[2] - reste(f)], pd = (f: number, y = 0): V3 => [d[0], y, d[2] - reste(f)]
  const retombe: Pose = (() => {
    const p = corps({ pos: [-.04, .55 + ha * .7, -.2], yaw: -34, th: -282, bend: 20, tete: [22, -2], ...pousseB,
      L: { l: [.13, -.1, .5], yaw: 18, heel: -30, knee: [1, .3, .8] }, R: { l: [-.14, -.1, .6], yaw: -10, heel: -18, knee: [-.3, .2, 1] } })
    return { ...p, legL: { ...p.legL, ball: [g[0] + .1, .1, pg(17)[2] - .46] }, legR: { ...p.legR, ball: pd(17, .09) } }
  })()
  const tour = (p: Pose): Pose => enCorps({ ...p, pelvis: { ...p.pelvis, pitch: p.pelvis.pitch - 360 } })
  const fin = tour(garde)
  const accroupie: Pose = tour({ ...garde, pelvis: { pos: [-.03, .6, -.12], yaw: -38, pitch: 38, roll: 0 }, chest: { twist: -4, bend: 16, lean: 0 }, head: { yaw: 0, pitch: 10, roll: 0 },
    armL: { space: 'chest', hand: [.34, .02, .34], elbow: [.8, -.6, -.2], palm: [-.6, -.6, .3], clav: [0, 0], fingers: HAND.relaxed },
    armR: { space: 'chest', hand: [-.1, .04, .3], elbow: [-.7, -.7, .1], palm: [.8, -.2, .3], clav: [0, 0], fingers: HAND.fist },
    legL: { ...garde.legL, ball: [g[0], .07, pg(21)[2] - .22], heel: 20, knee: [.3, .3, 1] }, legR: { ...garde.legR, ball: pd(21), heel: 50 } })
  const pas: Pose = tour({ ...garde, pelvis: { ...garde.pelvis, pos: [garde.pelvis.pos[0], garde.pelvis.pos[1] - .08, garde.pelvis.pos[2] - .05], pitch: 15 }, chest: { ...garde.chest, bend: garde.chest.bend + 6 },
    legL: { ...garde.legL, ball: pg(24) }, legR: { ...garde.legR, ball: pd(24), heel: 40 } })

  return {
    name: 'roulade_arriere', react: true, free: ['legL', 'legR'],
    keys: [
      { f: 0, pose: enCorps(o.couche ?? coucheCommune), label: 'couché' },
      { f: 5, pose: groupe, label: 'groupée', ease: 'inOut' },
      { f: 9, pose: bascule, label: 'bascule', ease: 'linear' },
      { f: 13, pose: epaules, label: 'sur les épaules', ease: 'linear' },
      { f: 15, pose: passe, label: 'passe', ease: 'linear' },
      { f: 17, pose: retombe, label: 'retombe', ease: 'linear' },
      { f: 21, pose: accroupie, label: 'accroupie', ease: 'linear' },
      { f: 24, pose: pas, label: 'pousse', ease: 'sine', offBalance: true },
      { f: 26, pose: fin, label: 'garde', ease: 'out' },
    ],
  }
}
