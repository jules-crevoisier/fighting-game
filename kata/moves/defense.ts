// Défense et réactions aux coups. Durées données par le jeu : blocage 14 images, parade 10, touché 18, étourdi 22.
import { HAND } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import { garde } from './garde.ts'
import { accroupi } from './deplacements.ts'

// --- Garde haute (boucle) : avant-bras remontés devant le visage, menton rentré, poids un peu en arrière.
export const bouclier = attach(vary(garde, {
  pelvis: { pos: [-.04, .89, -.02], yaw: -44, pitch: 4, roll: 0 },
  chest: { twist: -4, bend: 18, lean: 0 },
  head: { yaw: -8, pitch: 15, roll: 0 },
  armL: { space: 'world', hand: [.03, 1.5, .31], elbow: [.25, -1, .1], palm: [-.9, 0, -.4], clav: [14, 14], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.13, 1.47, .2], elbow: [-.3, -1, 0], palm: [.9, 0, .1], clav: [14, 8], fingers: HAND.fist },
}), 'chest')
const bouclierBas = vary(bouclier, { pelvis: { ...bouclier.pelvis, pos: [-.04, .88, -.016] }, chest: { twist: -4.5, bend: 19.2, lean: 0 } })
export const guard: Move = {
  name: 'guard', loop: true,
  keys: [
    { f: 0, pose: bouclier, label: 'garde haute' },
    { f: 18, pose: bouclierBas, label: 'souffle', ease: 'sine', shift: { chest: 2, head: 3 } },
    { f: 36, pose: bouclier, label: 'garde haute', ease: 'sine' },
  ],
}
// --- Garde basse (boucle) : accroupi, bras avant descendu devant le tibia, bras arrière au menton.
export const bouclierAccroupi = attach(vary(accroupi, {
  chest: { twist: -8, bend: 28, lean: 0 },
  head: { yaw: -8, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.1, .8, .36], elbow: [.5, -.2, -.6], palm: [-.6, 0, -.8], clav: [6, 14], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.12, 1.12, .2], elbow: [-.3, -1, 0], palm: [.9, 0, .1], clav: [12, 8], fingers: HAND.fist },
}), 'chest')
const bouclierAccroupiBas = vary(bouclierAccroupi, { pelvis: { ...bouclierAccroupi.pelvis, pos: [-.04, .55, -.016] }, chest: { twist: -8.5, bend: 29.2, lean: 0 } })
export const lowGuard: Move = {
  name: 'lowGuard', loop: true,
  keys: [
    { f: 0, pose: bouclierAccroupi, label: 'garde basse' },
    { f: 18, pose: bouclierAccroupiBas, label: 'souffle', ease: 'sine', shift: { chest: 2, head: 3 } },
    { f: 36, pose: bouclierAccroupi, label: 'garde basse', ease: 'sine' },
  ],
}
// --- Blocage (14 images) : le coup arrive sur les avant-bras, le corps encaisse en reculant sur la jambe arrière, puis revient.
const encaisse = vary(bouclier, {
  pelvis: { pos: [-.055, .875, -.05], yaw: -46, pitch: 1, roll: 0 },
  chest: { twist: -2, bend: 21, lean: 0 },
  head: { yaw: -8, pitch: 19, roll: 0 },
  legR: { ...garde.legR, heel: 6 },
})
export const block: Move = {
  name: 'block',
  keys: [
    { f: 0, pose: bouclier, label: 'garde haute' },
    { f: 3, pose: encaisse, label: 'encaisse', ease: 'out' },
    { f: 14, pose: bouclier, label: 'garde haute', ease: 'sine', shift: { head: -1 } },
  ],
}
// --- Parade (10 images) : la main avant s'ouvre et chasse le coup vers l'extérieur, le buste accompagne.
const chasse = attach(vary(garde, {
  pelvis: { pos: [-.025, .895, .01], yaw: -34, pitch: 5, roll: 0 },
  chest: { twist: 6, bend: 13, lean: 1 },
  head: { yaw: -6, pitch: 9, roll: 0 },
  armL: { space: 'world', hand: [.25, 1.33, .5], elbow: [.6, -.8, -.1], palm: [-.55, -.45, .7], clav: [10, 16], fingers: HAND.open },
}), 'chest')
export const parry: Move = {
  name: 'parry',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: chasse, label: 'chasse', ease: 'sine' },
    { f: 10, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// --- Touché (18 images) : la tête part en premier, le buste suit, les bras se desserrent, puis retour en garde.
const secoue = attach(vary(garde, {
  pelvis: { pos: [-.05, .89, -.05], yaw: -44, pitch: 0, roll: 0 },
  chest: { twist: -12, bend: 4, lean: 3 },
  head: { yaw: -22, pitch: -14, roll: 6 },
  armL: { space: 'world', hand: [.14, 1.33, .34], elbow: [.5, -1, -.2], palm: [-1, -.15, -.2], clav: [4, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.22, .08], elbow: [-.5, -1, -.3], palm: [.8, -.1, .6], clav: [4, -4], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 6 },
}), 'chest')
export const hit: Move = {
  name: 'hit',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: secoue, label: 'touché', ease: 'out', shift: { chest: 1, pelvis: 1, armL: 2, armR: 2 } },
    { f: 18, pose: garde, label: 'garde', ease: 'sine', shift: { head: -2 } },
  ],
}
// --- Étourdi (22 images) : coup au corps. Le ventre rentre, le buste se casse, un genou fléchit, puis le corps se redresse.
const plie = attach(vary(garde, {
  pelvis: { pos: [-.05, .82, -.07], yaw: -38, pitch: 14, roll: 0 },
  chest: { twist: -4, bend: 34, lean: -3 },
  head: { yaw: -8, pitch: 24, roll: 0 },
  armL: { space: 'world', hand: [.1, 1.08, .3], elbow: [.6, -.7, -.3], palm: [-.8, .3, -.5], clav: [-2, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.08, 1.0, .2], elbow: [-.7, -.6, -.2], palm: [.7, .4, -.5], clav: [-2, 10], fingers: HAND.fist },
  legR: { ...garde.legR, heel: 26 },
}), 'chest')
const plie2 = vary(plie, { pelvis: { pos: [-.05, .835, -.06], yaw: -39, pitch: 12, roll: 0 }, chest: { twist: -5, bend: 30, lean: -2 }, head: { yaw: -8, pitch: 20, roll: 0 } })
export const stun: Move = {
  name: 'stun',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: plie, label: 'plié', ease: 'out', shift: { head: 1, armL: 1, armR: 1 } },
    { f: 11, pose: plie2, label: 'souffle coupé', ease: 'sine' },
    { f: 22, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
