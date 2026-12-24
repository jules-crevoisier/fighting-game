// Projection : touchée par un coup qui soulève, elle décolle cambrée (menton et poitrine vers le ciel), flotte au
// sommet bras et jambes à la traîne, retombe sur le dos, rebondit un peu et reste couchée. Sur place : la hauteur et
// le recul sont donnés par le moteur, sauf la hauteur du bassin une fois au sol. Clés lues par le film : « sommet »,
// « sol », « couché ».
import { HAND, type Pose } from '../src/pose.ts'
import { attach, vary, within } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
const bras = (p: Pose): Pose => attach(within(within(p, 'L', .94), 'R', .94), 'chest')   // mains à portée, bras portés par le buste

const decolle: Pose = bras({
  pelvis: { pos: [-.04, 0.6, -.08], yaw: -34, pitch: -28, roll: 0 },
  chest: { twist: 4, bend: -22, lean: 0 },
  head: { yaw: -20, pitch: -66, roll: 0 },
  armL: { space: 'world', hand: [.42, 1.1, .34], elbow: [.8, -.4, .2], palm: [0, -.6, .8], clav: [4, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.52, 1.04, .26], elbow: [-.8, -.4, .2], palm: [0, -.6, .8], clav: [4, -6], fingers: HAND.relaxed },
  legL: { ball: [.16, -0.2, .36], yaw: 0, heel: -40, knee: [.2, .4, 1] },
  legR: { ball: [-.22, -0.28, .16], yaw: -20, heel: -40, knee: [-.4, .3, 1] },
})
const sommet: Pose = bras({
  pelvis: { pos: [-.04, 0.6, -.08], yaw: -30, pitch: -68, roll: 0 },
  chest: { twist: 6, bend: -24, lean: 0 },
  head: { yaw: -24, pitch: -104, roll: 0 },
  armL: { space: 'world', hand: [.52, 1.12, .0], elbow: [.8, -.2, .3], palm: [0, -.4, .9], clav: [6, -8], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.6, 1.06, -.06], elbow: [-.8, -.2, .3], palm: [0, -.4, .9], clav: [6, -8], fingers: HAND.relaxed },
  legL: { ball: [.18, 0.62, .78], yaw: 0, heel: -50, knee: [.2, 1, .2] },
  legR: { ball: [-.24, 0.44, .74], yaw: -10, heel: -40, knee: [-.3, 1, .3] },
})
const retombe: Pose = bras({
  pelvis: { pos: [-.04, 0.6, -.08], yaw: -28, pitch: -92, roll: 0 },
  chest: { twist: 4, bend: -14, lean: 0 },
  head: { yaw: -28, pitch: -96, roll: 0 },
  armL: { space: 'world', hand: [.5, 1.02, -.1], elbow: [.8, .2, -.4], palm: [-.3, -.3, 1], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.56, .98, -.18], elbow: [-.8, .2, -.4], palm: [.3, -.3, 1], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.2, 0.9, .66], yaw: 10, heel: -50, knee: [.3, 1, .1] },
  legR: { ball: [-.26, 0.76, .6], yaw: -16, heel: -40, knee: [-.4, 1, .2] },
})
const sol: Pose = bras({
  pelvis: { pos: [-.04, .24, -.1], yaw: -24, pitch: -80, roll: 0 },
  chest: { twist: 4, bend: 6, lean: 0 },
  head: { yaw: -28, pitch: -50, roll: 0 },
  armL: { space: 'world', hand: [.5, .16, -.34], elbow: [.5, .3, -1], palm: [-.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.56, .16, -.48], elbow: [-.3, .2, -1], palm: [.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.2, .56, .78], yaw: 20, heel: -50, knee: [.4, 1, .1] },
  legR: { ball: [-.26, .44, .64], yaw: -24, heel: -40, knee: [-.45, .8, .2] },
})
const rebond = bras(vary(sol, {
  pelvis: { pos: [-.04, .31, -.09], yaw: -24, pitch: -76, roll: 0 }, chest: { twist: 4, bend: -6, lean: 0 }, head: { yaw: -28, pitch: -60, roll: 0 },
  legL: { ...sol.legL, ball: [.2, .5, .8] }, legR: { ...sol.legR, ball: [-.26, .42, .66] },
}))
export const couche: Pose = bras({
  pelvis: { pos: [-.04, .25, -.1], yaw: -24, pitch: -80, roll: 0 },
  chest: { twist: 4, bend: -4, lean: 0 },
  head: { yaw: -30, pitch: -70, roll: 0 },
  armL: { space: 'world', hand: [.46, .13, -.28], elbow: [.5, .3, -1], palm: [-.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.52, .13, -.44], elbow: [-.3, .2, -1], palm: [.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.2, .2, .84], yaw: 24, heel: -50, knee: [.4, 1, .1] },
  legR: { ball: [-.26, .19, .66], yaw: -24, heel: -40, knee: [-.45, .8, .2] },
})
const inerte = vary(couche, { chest: { twist: 4, bend: -3, lean: 0 } })
/** Les poses, pour les corps qui ont besoin des leurs (voir la Colosse). */
export const posesProjection = { decolle, sommet, retombe, sol, rebond, couche, inerte }
/** `ecart` écarte les jambes (corps larges), `sol` relève le bassin et les mains une fois couchée (corps épais). */
export const projection = (garde: Pose, { ecart = 0, sol: h = 0 } = {}): Move => {
  const jambe = (l: Pose['legL'], sg: number) => ({ ...l, ball: [l.ball[0] + sg * ecart, l.ball[1], l.ball[2]] as [number, number, number], ...(l.knee ? { knee: [l.knee[0] + sg * ecart * 5, l.knee[1], l.knee[2]] as [number, number, number] } : {}) })
  const large = (q: Pose, bas = false): Pose => ({ ...q, pelvis: { ...q.pelvis, pos: [q.pelvis.pos[0], q.pelvis.pos[1] + (bas ? h : 0), q.pelvis.pos[2]] }, legL: jambe(q.legL, 1), legR: jambe(q.legR, -1) })
  return {
  name: 'launch', react: true, air: [1, 26], free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: large(decolle), label: 'décollage', ease: 'out', shift: { armL: 2, armR: 3, legL: 2, legR: 3 } },
    { f: 14, pose: large(sommet), label: 'sommet', ease: 'sine', shift: { armL: 2, armR: 3, legL: 2, legR: 3, head: 1 } },
    { f: 23, pose: large(retombe), label: 'retombée', ease: 'sine', shift: { armL: 2, armR: 3 } },
    { f: 27, pose: large(sol, true), label: 'sol', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'sine', armR: 'sine', legL: 'in', legR: 'in' }, shift: { armL: 2, armR: 3 } },
    { f: 31, pose: large(rebond, true), label: 'rebond', ease: { pelvis: 'out', chest: 'out', head: 'out', armL: 'sine', armR: 'sine', legL: 'out', legR: 'out' } },
    { f: 38, pose: large(couche, true), label: 'couché', ease: 'sine' },
    { f: 52, pose: large(inerte, true), label: 'inerte', ease: 'sine' },
  ],
}
}

// --- K.-O. (45 images) : chute en arrière sur place, sans envol. Le coup rejette la tête, les jambes lâchent
// (elle s'affaisse assise sur ses talons, buste qui part en arrière), le dos touche le sol, et elle finit
// exactement sur la pose « couché » de la projection. Clés lues par le jeu : « touché », « genou », « sol ».
const koGenou = (recul: number, haut: number): Pose => bras({
  pelvis: { pos: [-.04, .46 + haut, -.2], yaw: -40, pitch: -22, roll: 0 },
  chest: { twist: -4, bend: -10, lean: 2 },
  head: { yaw: -22, pitch: -40, roll: 4 },
  armL: { space: 'world', hand: [.4, .7, .1], elbow: [.8, -.4, -.2], palm: [-.3, -.8, .3], clav: [0, -4], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.5, .66, -.2], elbow: [-.8, -.4, -.2], palm: [.3, -.8, .3], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.16, 0, .4 + recul * .4], yaw: -6, heel: 10, knee: [.3, .6, 1] },
  legR: { ball: [-.22, 0, -.2 - recul], yaw: -50, heel: 60, knee: [-.6, .3, 1] },
})
const koSol: Pose = bras({
  pelvis: { pos: [-.04, .24, -.1], yaw: -24, pitch: -78, roll: 0 },
  chest: { twist: 4, bend: 8, lean: 0 },
  head: { yaw: -28, pitch: -48, roll: 0 },
  armL: { space: 'world', hand: [.5, .2, -.3], elbow: [.5, .3, -1], palm: [-.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.56, .2, -.46], elbow: [-.3, .2, -1], palm: [.3, -1, 0], clav: [0, -6], fingers: HAND.relaxed },
  legL: { ball: [.2, .3, .7], yaw: 20, heel: -40, knee: [.4, 1, .1] },
  legR: { ball: [-.26, .22, .52], yaw: -24, heel: -30, knee: [-.45, .8, .2] },
})
/** Poses de la chute sur place, pour les prises subies. */
export const posesKo = { genou: koGenou, sol: koSol }
/** `recul` éloigne le pied arrière et `haut` remonte le bassin quand les jambes lâchent (cuisses courtes). */
export const ko = (garde: Pose, touche: Pose, recul = 0, haut = 0, fin: { sol?: Pose, couche?: Pose, jambe?: number, genou?: Partial<Pose> } = {}): Move => ({
  name: 'ko', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: touche, label: 'touché', ease: 'out', shift: { armL: 1, armR: 1 } },
    { f: 16, pose: fin.genou ? bras(vary(koGenou(recul, haut), fin.genou)) : koGenou(recul, haut), label: 'genou', ease: 'in', shift: { armL: 2, armR: 3, head: 1 } },
    { f: 30, pose: fin.sol ?? koSol, label: 'sol', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'sine', armR: 'sine', legL: 'sine', legR: 'sine' }, shift: { armL: 2, armR: 3, ...(fin.jambe ? { legL: fin.jambe } : {}) } },
    { f: 44, pose: fin.couche ?? couche, label: 'couché', ease: 'out' },
  ],
})
