// La garde vivante : un boxeur ne reste jamais planté. Il rebondit sur la plante des pieds, le poids passe du pied
// avant au pied arrière (le « pendule »), les talons ne se posent pas, les épaules roulent et les poings suivent
// avec un temps de retard. Deux rebonds par boucle : un sur l'avant, un sur l'arrière. La pose 0 reste la garde
// du combattant, d'où partent tous ses coups.
import type { Pose } from '../src/pose.ts'
import { attach, vary } from '../src/kit.ts'
import type { Move } from '../src/motion.ts'

export type Rebond = {
  temps?: number      // images entre deux poses (un rebond = 2 temps)
  bas?: number        // descente du bassin à l'appui (m)
  haut?: number       // montée du bassin au rebond (m)
  pendule?: number    // trajet avant/arrière du bassin (m)
  roulis?: number     // balancement latéral du bassin (m)
  epaules?: number    // rotation du buste d'un appui à l'autre (°)
  talons?: number     // levée des talons au rebond (°)
  mains?: number      // les poings montent et descendent à contretemps (m)
  tete?: number       // la tête compense (°)
  retard?: number     // images de retard du haut du corps
  degage?: number     // avancée du poing arrière au rebond, pour un buste épais (m)
}

export function rebondDe(brut: Pose, o: Rebond = {}): Move {
  const { temps: a = 10, bas = .045, haut = .025, pendule = .035, roulis = .012, epaules = 4, talons = 14, mains = .025, tete = 2, retard = 2, degage = .01 } = o
  const [x, y, z] = brut.pelvis.pos
  // les poings sont posés dans le monde : ils suivent le bassin (à 85 %), plus leur propre contretemps
  const main = (arm: Pose['armL'], d: [number, number, number], dy: number, dz = 0) => ({ ...arm, hand: [arm.hand[0] + d[0] * .85, arm.hand[1] + d[1] * .85 + dy, arm.hand[2] + d[2] * .85 + dz] as [number, number, number] })
  const appui = (dir: 1 | -1) => attach(vary(brut, {
    pelvis: { ...brut.pelvis, pos: [x + roulis * dir, y - bas, z + pendule * dir], pitch: brut.pelvis.pitch + (dir > 0 ? 2.5 : .5), yaw: brut.pelvis.yaw + epaules * .4 * dir },
    chest: { twist: brut.chest.twist + epaules * dir, bend: brut.chest.bend + 2.5, lean: brut.chest.lean + 1.5 * dir },
    head: { ...brut.head, yaw: brut.head.yaw - tete * dir, pitch: brut.head.pitch + 1 },
    armL: main(brut.armL, [roulis * dir, -bas, pendule * dir], mains * (dir > 0 ? .4 : 1), dir > 0 ? .02 : -.01),
    armR: main(brut.armR, [roulis * dir, -bas, pendule * dir], mains * (dir > 0 ? 1 : .4)),
    legL: { ...brut.legL, heel: brut.legL.heel + (dir > 0 ? 2 : talons) },
    legR: { ...brut.legR, heel: brut.legR.heel + (dir > 0 ? talons : 2) },
  }), 'chest')
  const sommet = (dir: 1 | -1) => attach(vary(brut, {
    pelvis: { ...brut.pelvis, pos: [x, y + haut, z + pendule * .25 * dir] },
    chest: { twist: brut.chest.twist + epaules * .3 * dir, bend: brut.chest.bend - 1.5, lean: brut.chest.lean },
    head: { ...brut.head, pitch: brut.head.pitch - 1 },
    armL: main(brut.armL, [0, haut, pendule * .25 * dir], -mains * .6),
    armR: main(brut.armR, [0, haut, pendule * .25 * dir], -mains * .3, degage),   // le poing arrière s'écarte du buste en redescendant
    legL: { ...brut.legL, heel: brut.legL.heel + talons },
    legR: { ...brut.legR, heel: brut.legR.heel + talons * .8 },
  }), 'chest')
  const shift = { chest: Math.round(retard / 2), head: retard, armL: retard, armR: retard + 1 }
  return {
    name: 'garde', loop: true,
    keys: [
      { f: 0, pose: attach(brut, 'chest'), label: 'garde' },
      { f: a, pose: appui(1), label: 'appui avant', ease: 'flow', shift },
      { f: 2 * a, pose: sommet(1), label: 'rebond', ease: 'flow', shift },
      { f: 3 * a, pose: appui(-1), label: 'appui arrière', ease: 'flow', shift },
      { f: 4 * a, pose: attach(brut, 'chest'), label: 'garde', ease: 'flow' },
    ],
  }
}
