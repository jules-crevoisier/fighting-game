// Coups de pied. Durées de src/combat-moves.ts (kick : 29 images, actif 10 à 13 ; sweep : 27, actif 8 à 11).
import { attach, vary } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'
import { garde } from './garde.ts'

// --- Coup de pied circulaire, jambe arrière. Le pied d'appui pivote vers l'extérieur, le genou monte
// (armé), la hanche bascule et passe, le buste part à l'opposé pour faire contrepoids, la jambe fouette.
const kickArme = attach(vary(garde, {
  pelvis: { pos: [.06, .93, .2], yaw: 5, pitch: -2, roll: -10 },
  chest: { twist: -14, bend: 3, lean: 6 },
  head: { yaw: 0, pitch: 6, roll: 0 },
  legL: { ...garde.legL, yaw: 38, heel: 8 },
  legR: { ball: [-.16, .54, .42], yaw: 10, heel: 50, knee: [-.55, .55, .65] },
}), 'chest')
const kickImpact = attach(vary(garde, {
  pelvis: { pos: [.08, .97, .2], yaw: 60, pitch: -4, roll: -36 },
  chest: { twist: -30, bend: 4, lean: 14 },
  head: { yaw: 8, pitch: 4, roll: 0 },
  legL: { ...garde.legL, yaw: 82, heel: 10 },
  legR: { ball: [.02, 1.22, 1.115], yaw: 30, heel: 8, roll: 0, toe: 0, knee: [-.6, .5, .6] },
}), 'chest')
const kickTenue = vary(kickImpact, {
  pelvis: { pos: [.08, .97, .2], yaw: 64, pitch: -4, roll: -37 },
  legR: { ...kickImpact.legR, ball: [.045, 1.22, 1.11] },
})
const kickRetour = attach(vary(garde, {
  pelvis: { pos: [.05, .93, .17], yaw: 14, pitch: 1, roll: -9 },
  chest: { twist: -12, bend: 9, lean: 5 },
  legL: { ...garde.legL, yaw: 40, heel: 6 },
  legR: { ball: [-.18, .52, .42], yaw: 0, heel: 46, knee: [-.6, .5, .6] },
}), 'chest')
export const kick: Move = {
  name: 'kick',
  data: { startup: 10, active: 4, recovery: 15, limb: 'legR' },
  pivots: ['legL'],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: kickArme, label: 'armé', ease: 'sine' },
    { f: 10, pose: kickImpact, label: 'impact', ease: { legR: late(1.1), pelvis: lead(1.15), chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legL: lead(1.15) } },
    { f: 13, pose: kickTenue, label: 'tenue', ease: 'out' },
    { f: 20, pose: kickRetour, label: 'repli', ease: 'sine' },
    { f: 29, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Balayage : le corps tombe sur la jambe avant pliée, la jambe arrière fauche au ras du sol.
const sweepDesc = attach(vary(garde, {
  pelvis: { pos: [.02, .68, .1], yaw: -24, pitch: 12, roll: 0 },
  chest: { twist: -8, bend: 20, lean: 0 },
  head: { yaw: -4, pitch: 2, roll: 0 },
  legL: { ...garde.legL, heel: 6, knee: [.35, .1, 1] },
  legR: { ball: [-.36, .03, -.02], yaw: -60, heel: 10, knee: [-.9, .2, .3] },
}), 'chest')
const sweepImpact = attach(vary(garde, {
  pelvis: { pos: [.04, .54, .1], yaw: 24, pitch: -4, roll: -6 },
  chest: { twist: -26, bend: 24, lean: 4 },
  head: { yaw: 4, pitch: -6, roll: 0 },
  legL: { ...garde.legL, yaw: 20, heel: 8, knee: [.9, .1, .5] },
  legR: { ball: [-.1, .07, .96], yaw: 24, heel: 4, toe: 0, knee: [-.4, 1, .3] },
}), 'chest')
const sweepTenue = vary(sweepImpact, { pelvis: { pos: [.04, .54, .1], yaw: 28, pitch: -4, roll: -6 }, legR: { ...sweepImpact.legR, ball: [-.068, .07, .962] } })
const sweepRepli = attach(vary(garde, {
  pelvis: { pos: [.0, .7, .08], yaw: -14, pitch: 10, roll: 0 },
  chest: { twist: -10, bend: 20, lean: 0 },
  legL: { ...garde.legL, heel: 4, knee: [.35, .1, 1] },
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
