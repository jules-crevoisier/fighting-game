// Coups de pied. Durées de src/combat-moves.ts (kick : 29 images, actif 10 à 13 ; sweep : 27, actif 8 à 11).
import { attach, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Coup de pied circulaire, jambe arrière. Le pied d'appui pivote vers l'extérieur, le genou monte
// (armé), la hanche bascule et passe, le buste part à l'opposé pour faire contrepoids, la jambe fouette.
// Anatomie du coup : une hanche ne s'écarte que de 45 à 50°. La jambe ne monte à l'horizontale que parce que
// le bassin se couche (hanche qui frappe au-dessus) et se met de profil ; le genou regarde alors dans le sens
// du fouetté et c'est le cou-de-pied qui touche, pied dans le prolongement du tibia.
const kickArme = attach(vary(garde, {
  pelvis: { pos: [.07, .97, .24], yaw: 26, pitch: 0, roll: -20 },
  chest: { twist: -22, bend: -2, lean: 13 },
  head: { yaw: 2, pitch: 6, roll: 0 },
  legL: { ...garde.legL, yaw: 48, heel: 10 },
  legR: { ball: [-.11, .54, .38], yaw: 20, heel: 30, roll: -40, knee: [.25, .45, .8] },
}), 'chest')
const kickImpact = attach(vary(garde, {
  pelvis: { pos: [.08, 1.0, .27], yaw: 76, pitch: 0, roll: -44 },
  chest: { twist: -30, bend: 3, lean: 23 },
  head: { yaw: 10, pitch: 4, roll: 0 },
  legL: { ...garde.legL, yaw: 98, heel: 12 },
  legR: { ball: [.06, 1.07, 1.14], yaw: 42, heel: 0, roll: -90, toe: 0, knee: [1, -.1, .3] },
}), 'chest')
const kickTenue = vary(kickImpact, {
  pelvis: { pos: [.08, 1.0, .27], yaw: 80, pitch: 0, roll: -45 },
  legR: { ...kickImpact.legR, ball: [.085, 1.07, 1.135] },
})
const kickRetour = attach(vary(garde, {
  pelvis: { pos: [.07, .97, .24], yaw: 30, pitch: 1, roll: -18 },
  chest: { twist: -24, bend: -6, lean: 24 },
  legL: { ...garde.legL, yaw: 50, heel: 8 },
  legR: { ball: [-.09, .42, .46], yaw: 16, heel: 30, roll: -40, knee: [.3, .3, .8] },
}), 'chest')
export const kick: Move = {
  name: 'kick',
  data: { startup: 10, active: 4, recovery: 15, limb: 'legR' },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: kickArme, label: 'armé', ease: 'sine' },
    { f: 10, pose: kickImpact, label: 'impact', ease: { legR: late(1.35), pelvis: lead(1.15), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: lead(1.15) } },
    { f: 13, pose: kickTenue, label: 'tenue', ease: 'out' },
    { f: 20, pose: kickRetour, label: 'repli', ease: { legR: lead(1.3), pelvis: 'sine', chest: late(1.3), head: 'sine', armL: 'sine', armR: 'sine', legL: 'sine' } },
    { f: 29, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Balayage : le corps tombe sur la jambe avant pliée, la jambe arrière fauche au ras du sol.
const sweepDesc = attach(vary(garde, {
  pelvis: { pos: [.02, .68, .1], yaw: -24, pitch: 12, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 2, roll: 0 },
  legL: { ...garde.legL, heel: 18 },
  legR: { ball: [-.36, .03, -.02], yaw: -60, heel: 26, knee: [-.9, .2, .3] },
}), 'chest')
const sweepImpact = attach(vary(garde, {
  pelvis: { pos: [.04, .54, .1], yaw: 24, pitch: -4, roll: -6 },
  chest: { twist: -26, bend: 24, lean: 4 },
  head: { yaw: 4, pitch: -6, roll: 0 },
  legL: { ...garde.legL, yaw: 20, heel: 34 },
  legR: { ball: [-.1, .07, .92], yaw: 24, heel: 4, toe: 0, knee: [-.4, 1, .3] },
}), 'chest')
const sweepTenue = vary(sweepImpact, { pelvis: { pos: [.04, .54, .1], yaw: 28, pitch: -4, roll: -6 }, legR: { ...sweepImpact.legR, ball: [-.068, .07, .922] } })
const sweepRepli = attach(vary(garde, {
  pelvis: { pos: [.0, .7, .08], yaw: -14, pitch: 10, roll: 0 },
  chest: { twist: -10, bend: 20, lean: 0 },
  legL: { ...garde.legL, heel: 18 },
  legR: { ball: [-.3, .04, .12], yaw: -40, heel: 14, knee: [-.9, .3, .4] },
}), 'chest')
export const sweep: Move = {
  name: 'sweep',
  data: { startup: 8, active: 4, recovery: 15, limb: 'legR' },
  pivots: ['legL'], free: ['legR'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: sweepDesc, label: 'descente', ease: 'sine' },
    { f: 8, pose: sweepImpact, label: 'impact', ease: { legR: late(1.1), pelvis: lead(1.15), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: lead(1.15) } },
    { f: 11, pose: sweepTenue, label: 'tenue', ease: 'out' },
    { f: 19, pose: sweepRepli, label: 'repli', ease: 'sine' },
    { f: 27, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
