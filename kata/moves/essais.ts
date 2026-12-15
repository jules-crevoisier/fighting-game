// Poses d'essai pour régler les mains.
import { HAND, type Pose } from '../src/pose.ts'
const base = (fingers: number[]): Pose => ({
  pelvis: { pos: [0, 1.03, 0], yaw: 0, pitch: 0, roll: 0 },
  chest: { twist: 0, bend: 0, lean: 0 }, head: { yaw: 0, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.3, 1.3, .45], elbow: [.4, -1, 0], palm: [0, -1, 0], fingers },
  armR: { space: 'world', hand: [-.3, 1.3, .45], elbow: [-.4, -1, 0], palm: [1, 0, 0], fingers },
  legL: { ball: [.1, 0, .08], yaw: 8, heel: 0 }, legR: { ball: [-.1, 0, .08], yaw: -8, heel: 0 },
})
export const poing = base(HAND.fist), ouverte = base(HAND.open), detendue = base(HAND.relaxed), tranchant = base(HAND.knife), griffe = base(HAND.claw)
