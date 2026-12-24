// Déplacements. Le clip reste sur place : c'est le jeu qui déplace le personnage (`travel`, vitesses d'Echo).
// Les pieds posés reculent donc exactement à la vitesse du jeu : aucune glisse une fois en jeu.
import { vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'
import type { Leg, Pose } from '../src/pose.ts'
import { garde } from './garde.ts'

const L = (z: number, y = 0, heel = 0): Leg => ({ ...garde.legL, ball: [.13, y, z], heel })
const R = (z: number, y = 0, heel = 16): Leg => ({ ...garde.legR, ball: [-.21, y, z], heel })
const pas = (z: number, y: number, legL: Leg, legR: Leg, bend = 14, pitch = 6): Pose => vary(garde, { pelvis: { pos: [-.03, y, z], yaw: -40, pitch, roll: 0 }, chest: { twist: -6, bend, lean: 0 }, legL, legR })
const jambes = { legL: 'linear', legR: 'linear', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine' } as const

// --- Marche avant : pas chassés. Le pied avant se pose loin devant, le corps passe dessus, le pied arrière rattrape.
const V = 5.53 / 60
const m0 = pas(.03, .82, L(.5), R(-.25, .09, 50), 15)
export const walk: Move = {
  name: 'walk', loop: true, travel: 5.53,
  keys: [
    { f: 0, pose: m0, label: 'pose avant' },
    { f: 5, pose: pas(0, .845, L(.5 - 5 * V, 0, 8), R(-.06, .05, 24), 13), label: 'passage', ease: jambes },
    { f: 8, pose: pas(-.01, .82, L(.17, .09, 34), R(-.02)), label: 'pose arrière', ease: jambes },
    { f: 12, pose: pas(-.04, .845, L(.43, .05, 6), R(-.02 - 4 * V, 0, 40), 13), label: 'poussée', ease: jambes },
    { f: 16, pose: m0, label: 'pose avant', ease: jambes },
  ],
}

// --- Marche arrière : le pied arrière se pose loin derrière, le corps recule dessus, le pied avant suit.
const B = 4.46 / 60
const b0 = pas(-.06, .82, L(.3, .07, 20), R(-.36, 0, 10), 12, 3)
export const back: Move = {
  name: 'back', loop: true, travel: -4.46,
  keys: [
    { f: 0, pose: b0, label: 'pose arrière' },
    { f: 4, pose: pas(-.04, .845, L(.14, .05, 8), R(-.36 + 4 * B, 0, 16), 11, 3), label: 'passage', ease: jambes },
    { f: 8, pose: pas(0, .82, L(.1), R(-.2, .08, 40), 12, 3), label: 'pose avant', ease: jambes },
    { f: 12, pose: pas(.0, .845, L(.1 + 4 * B, 0, 0), R(-.33, .05, 22), 11, 3), label: 'poussée', ease: jambes },
    { f: 16, pose: b0, label: 'pose arrière', ease: jambes },
  ],
}

// --- Dash avant (11 images) : poussée de la jambe arrière, le corps file au ras du sol, réception en garde.
export const dash: Move = {
  name: 'dash', air: [1, 10],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: vary(pas(.07, .83, L(.44, .05, -12), R(-.34, .08, 62), 20, 12), { head: { yaw: -8, pitch: 4, roll: 0 } }), label: 'élan', ease: 'out' },
    { f: 8, pose: pas(.03, .85, L(.36, .03, -4), R(-.28, .04, 36), 17, 9), label: 'glisse', ease: 'sine' },
    { f: 11, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// --- Dash arrière (12 images) : petit bond en arrière, buste qui reste face à l'adversaire.
export const backdash: Move = {
  name: 'backdash', air: [1, 11],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: pas(-.07, .87, L(.22, .09, 44), R(-.38, .06, 4), 9, 0), label: 'bond', ease: 'out' },
    { f: 9, pose: pas(-.05, .86, L(.29, .03, 14), R(-.3, .03, 8), 12, 3), label: 'retombée', ease: 'sine' },
    { f: 12, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Accroupi (boucle) : assis sur les talons, garde tenue, respiration.
export const accroupi: Pose = vary(garde, {
  pelvis: { pos: [-.04, .56, -.02], yaw: -40, pitch: 16, roll: 0 },
  chest: { twist: -6, bend: 24, lean: 0 },
  head: { yaw: -8, pitch: -4, roll: 0 },
  legL: { ...garde.legL, knee: [.3, .1, 1] },
  legR: { ...garde.legR, heel: 44 },
})
const accroupiBas = vary(accroupi, { pelvis: { ...accroupi.pelvis, pos: [-.04, .55, -.016] }, chest: { twist: -6.6, bend: 25.5, lean: 0 } })
export const crouch: Move = {
  name: 'crouch', loop: true,
  keys: [
    { f: 0, pose: accroupi, label: 'accroupi' },
    { f: 20, pose: accroupiBas, label: 'souffle', ease: 'sine', shift: { chest: 2, head: 3, armL: 3, armR: 4 } },
    { f: 40, pose: accroupi, label: 'accroupi', ease: 'sine' },
  ],
}
