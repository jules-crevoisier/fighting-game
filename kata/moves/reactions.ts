// Réactions aux gros coups, communes à tous les corps et écrites en écarts par rapport à la garde de chacun.
// Règle mesurée sur les jeux de référence : la silhouette change en UNE ou deux images avec le contact, et le corps
// part en cascade : la tête d'abord (ou le ventre, là où le coup arrive), puis le buste, puis le bassin, puis les
// bras qui traînent. La pose extrême est tenue, le retour en garde est lent. Le recul est donné par le moteur.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

type V3 = [number, number, number]
export type Reactions = { recul?: number, bas?: number, cambre?: number, plie?: number, bras?: number, serre?: boolean, visse?: number, pied?: number, cede?: number, epaules?: number, blocR?: V3 }

export function reactionsDe(brut: Pose, garde: Pose, o: Reactions = {}) {
  const { recul = 1, bas = 1, cambre = 1, plie = 1, bras = 0, serre = true, visse = 1, pied = .1, cede = 1, epaules = 0 } = o
  const [px, py, pz] = brut.pelvis.pos, Y = brut.pelvis.yaw, P = brut.pelvis.pitch, T = brut.chest.twist, B = brut.chest.bend
  const bassin = (dy: number, dz: number, yaw: number, pitch: number) => ({ pos: [px, py + dy * bas, pz + dz * recul] as V3, yaw: Y + yaw, pitch: P + pitch, roll: 0 })
  const main = (x: number, y: number, z: number, coude: V3, paume: V3, doigts = HAND.relaxed) => ({ space: 'world' as const, hand: [x + Math.sign(x) * bras, y, z + pz] as V3, elbow: coude, palm: paume, clav: [0, -4] as [number, number], fingers: doigts })

  // --- Gros coup en haut : la tête claque en arrière, le buste suit et se dévisse, le bassin recule, les bras s'ouvrent.
  const hautTete = attach(vary(brut, {
    head: { yaw: brut.head.yaw - 10 - 14 * visse, pitch: -36, roll: 10 },
    chest: { twist: T - 6, bend: B - 14, lean: 2 },
  }), 'chest')
  // Le bas du corps répond aussi : le bassin tourne, le genou arrière cède, le pied avant décolle et recule.
  const leve = (l: Pose['legL'], h: number, dz: number): Pose['legL'] => ({ ...l, ball: [l.ball[0], l.ball[1] + h, l.ball[2] + dz], heel: h > 0 ? -14 : l.heel })
  // Le bloc : coudes serrés, mais le gant avant est chassé vers l'épaule par le coup, pour qu'on voie la tête claquer.
  const bloc = serre ? {} : {
    armL: { ...main(.34, 1.2, .4, [.7, -.8, -.2], [-.9, -.1, -.3], HAND.fist), clav: [14 * epaules, 6] as [number, number] },
    armR: { ...main(...(o.blocR ?? [-.27, 1.12, -.04] as V3), [-.6, -.9, -.2], [.9, -.1, .3], HAND.fist), clav: [14 * epaules, 4] as [number, number] },
  }
  const hautRejet = attach(vary(brut, {
    pelvis: bassin(-.07 - .05 * cede, -.11, -8 * visse - 10, -14),
    chest: { twist: T - 20 * visse, bend: -24 * cambre, lean: 6 },
    head: { yaw: brut.head.yaw - 12 - 18 * visse, pitch: -30, roll: 12 },
    ...(serre ? { armL: main(.34, 1.26, .48, [.9, -.3, -.2], [-.5, -.6, .6]), armR: main(-.38, 1.06, -.14, [-.9, -.3, -.3], [.5, -.6, .6]) } : bloc),
    legL: leve(brut.legL, pied, -.1 * recul), legR: { ...brut.legR, heel: 2 },
  }), 'chest')
  const hautSonne = attach(vary(brut, {
    pelvis: bassin(-.09, -.08, -4, -4),
    chest: { twist: T - 8, bend: B - 12, lean: 3 },
    head: { yaw: brut.head.yaw - 12, pitch: 10, roll: 6 },
    ...(serre ? { armL: main(.32, 1.08, .42, [.8, -.6, -.2], [-.7, -.5, .3]), armR: main(-.34, 1.1, .02, [-.8, -.6, -.3], [.7, -.4, .4]) } : { armL: garde.armL, armR: garde.armR }),
    legL: leve(brut.legL, 0, -.1 * recul), legR: { ...brut.legR, heel: 10 },
  }), 'chest')
  const hitHautFort: Move = {
    name: 'hit_haut_fort', react: true, free: ['legL'], visage: [{ nom: 'douleur', de: 1, a: 20 }],
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 1, pose: hautRejet, label: 'rejetée', ease: 'out', shift: { armL: 1, armR: 2 } },
      { f: 12, pose: hautRejet, label: 'tenue', ease: 'sine', shift: { armL: 2, armR: 3 } },
      { f: 22, pose: hautSonne, label: 'encaisse', ease: 'inOut', shift: { head: 2 } },
      { f: 30, pose: attach(vary(brut, { legL: leve(brut.legL, .05, -.05 * recul) }), 'chest'), label: 'revient', ease: 'inOut' },
      { f: 38, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
    ],
  }

  // --- Gros coup au ventre : le ventre recule d'abord, le buste se casse dessus, la tête plonge en dernier,
  // les bras se referment sur le coup, les talons décollent.
  const ventreCreux = attach(vary(brut, {
    pelvis: bassin(-.02, -.12, 6, 12),
    chest: { twist: T + 2, bend: B + 18, lean: -2 },
    head: { yaw: brut.head.yaw, pitch: 6, roll: 0 },
    // le gant arrière passe devant la poitrine avant de descendre sur le ventre, sinon l'avant-bras la traverse
    ...(serre ? { armR: main(-.2, 1.06, .2, [-.8, -.5, -.3], [.8, -.1, .4], HAND.fist) } : { armL: garde.armL, armR: garde.armR }),
  }), 'chest')
  const ventrePlie = attach(vary(brut, {
    pelvis: bassin(-.07, -.24, 4, 21),
    chest: { twist: T + 4, bend: 50 * plie, lean: -3 },
    head: { yaw: brut.head.yaw - 8, pitch: 32, roll: 0 },
    ...(serre ? { armL: main(.1, .86, .26, [.9, -.3, -.3], [-.8, .3, -.5], HAND.fist), armR: main(-.12, .82, .16, [-.8, -.5, -.3], [.8, -.1, .4], HAND.fist) } : { armL: garde.armL, armR: garde.armR }),   // sinon les gants restent en garde, portés par le buste
    legL: { ...brut.legL, heel: 26 }, legR: { ...brut.legR, heel: 44 },
  }), 'chest')
  const ventreSouffle = attach(vary(brut, {
    pelvis: bassin(-.1, -.2, 2, 20),
    chest: { twist: T + 2, bend: 42 * plie, lean: -2 },
    head: { yaw: brut.head.yaw - 12, pitch: 20, roll: 0 },
    ...(serre ? { armL: main(.12, .84, .28, [.9, -.3, -.3], [-.8, .3, -.5], HAND.fist), armR: main(-.12, .8, .18, [-.8, -.5, -.3], [.8, -.1, .4], HAND.fist) } : { armL: garde.armL, armR: garde.armR }),
    legL: { ...brut.legL, heel: 8 }, legR: { ...brut.legR, heel: 30 },
  }), 'chest')
  const hitVentreFort: Move = {
    name: 'hit_ventre_fort', react: true, visage: [{ nom: 'douleur', de: 1, a: 26 }],
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 2, pose: ventreCreux, label: 'touchée', ease: 'out' },
      { f: 5, pose: ventrePlie, label: 'pliée', ease: 'out', shift: { head: 1, armL: 1, armR: 2 } },
      { f: 13, pose: ventrePlie, label: 'tenue', ease: 'sine', shift: { head: 1 } },
      { f: 24, pose: ventreSouffle, label: 'souffle coupé', ease: 'inOut' },
      { f: 42, pose: garde, label: 'garde', ease: 'inOut' },
    ],
  }
  return { hitHautFort, hitVentreFort }
}
