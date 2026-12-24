// BASTIEN, dit le Dogue (cible du studio, section 6) : ancien champion poids lourd, bloc, économe, las. Garde carrée
// et fermée, gants hauts collés aux joues, coudes rentrés, menton dans la poitrine, pieds à plat. Il ne sautille
// pas : il respire, pèse d'un pied sur l'autre, et bouge le moins possible.
// Écrit pour l'instant sur le squelette du boxeur, en attendant son corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary } from '../src/kit.ts'
import { lead, type Move } from '../src/motion.ts'
import { serieDe } from './serie.ts'
import { courseDe } from './course.ts'
import { airsDe } from './airs.ts'
import { dashDe } from './elan.ts'
import { reactionsDe } from './reactions.ts'
import { agripper, echappeeDe, subiDe } from './saisie.ts'
import { rouladeDe } from './roulade.ts'
import { couche, ko as chuteKo, projection } from './projection.ts'

const brut: Pose = {
  pelvis: { pos: [-.02, .855, 0], yaw: -52, pitch: 6, roll: 0 },
  chest: { twist: -8, bend: 14, lean: 0 },
  head: { yaw: -2, pitch: 12, roll: 0 },
  armL: { space: 'world', hand: [.21, 1.18, .42], elbow: [.6, -.9, -.1], palm: [-.9, -.1, -.3], clav: [5, 4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.14, .12], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [5, 2], fingers: HAND.fist },
  legL: { ball: [.2, 0, .38], yaw: -10, heel: 0 },
  legR: { ball: [-.27, 0, -.38], yaw: -56, heel: 6 },
}
export const garde = attach(brut, 'chest')

// L'attente : une longue respiration (les épaules montent, le buste se gonfle), puis le poids passe lentement sur
// le pied arrière et revient. Les gants ne quittent pas les joues.
const [X, Y, Z] = brut.pelvis.pos
const pese = (dx: number, dy: number, dz: number, bend: number, clav: number, tete: number, talonL = 0, talonR = 0) => attach(vary(brut, {
  pelvis: { ...brut.pelvis, pos: [X + dx, Y + dy, Z + dz], roll: dx * 60 },
  chest: { ...brut.chest, bend: brut.chest.bend + bend, lean: dx * -80 },
  head: { ...brut.head, pitch: brut.head.pitch + tete, roll: dx * 60 },
  armL: { ...brut.armL, hand: [brut.armL.hand[0] + dx, brut.armL.hand[1] + dy + clav * .005, brut.armL.hand[2] + dz], clav: [5 + clav, 4] },
  armR: { ...brut.armR, hand: [brut.armR.hand[0] + dx, brut.armR.hand[1] + dy + clav * .005, brut.armR.hand[2] + dz], clav: [5 + clav, 2] },
  legL: { ...brut.legL, heel: brut.legL.heel + talonL }, legR: { ...brut.legR, heel: brut.legR.heel + talonR },
}), 'chest')
const retard = { chest: 2, head: 5, armL: 3, armR: 4 }
export const attente: Move = {
  name: 'garde', loop: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 24, pose: pese(.01, .03, .01, -7, 9, -5), label: 'inspire', ease: 'flow', shift: retard },
    { f: 46, pose: pese(-.03, -.03, -.07, 3, -2, 3, 16, 0), label: 'pèse arrière', ease: 'flow', shift: retard },
    { f: 68, pose: pese(0, .025, 0, -6, 8, -4), label: 'inspire', ease: 'flow', shift: retard },
    { f: 90, pose: pese(.03, -.03, .07, 4, -2, 3, 0, 18), label: 'pèse avant', ease: 'flow', shift: retard },
    { f: 112, pose: garde, label: 'garde', ease: 'flow' },
  ],
}
const serie = serieDe(brut, garde, { vitesse: 1.1, quart: 6, leve: .035, ecrase: .075, rase: true, poseAuSol: true })   // pas courts qui écrasent, le pied ne quitte presque pas le sol
export const { walk, back } = serie
// Il encaisse sans céder : la tête part, le bloc bouge à peine.
export const { hitHautFort } = reactionsDe(brut, garde, { recul: 1.25, cambre: .55, bas: .7, serre: false, pied: .08, cede: 1.2, epaules: 1, visse: .3, blocR: [-.34, 1.16, -.16] })
export const { hitVentreFort } = reactionsDe(brut, garde, { recul: .6, cambre: .5, bas: .6, plie: .8, serre: false, pied: 0, cede: 1.2, epaules: 1, visse: .8 })

// --- Victoire : las, mais immense. Il avance le pied et s'ouvre de trois quarts, prend son col à deux gants et le
// remonte d'un coup d'épaules (il garde son peignoir, il ne le jette jamais) : tout le poids retombe. Pose finale : un
// coude haut et détaché, main accrochée au revers, l'autre gant pendu loin de la cuisse, jambes larges, menton levé.
type V3 = [number, number, number]
const PG = (z: number, y: number, yaw: number, heel = 0) => ({ ...brut.legL, ball: [.2, y, z] as V3, yaw, heel })
const debout = (p: Partial<Pose>) => attach(vary(brut, { legL: PG(.5, 0, -36), legR: { ...brut.legR, yaw: -84, heel: 0 }, ...p }), 'chest')
const gantG = (y: number, z: number, x = .02) => ({ space: 'world' as const, hand: [x, y, z] as V3, elbow: [.4, -.3, .6] as V3, palm: [-.6, 0, -.6] as V3, clav: [0, -3] as [number, number], fingers: HAND.fist })
const vLeve = debout({
  pelvis: { pos: [-.02, .87, .03], yaw: -58, pitch: 4, roll: 0 }, chest: { twist: -7, bend: 10, lean: 0 }, head: { yaw: -6, pitch: 10, roll: 0 },
  armL: { space: 'world', hand: [.2, 1.12, .4], elbow: [.6, -.6, -.4], palm: [-.8, -.2, -.4], clav: [0, -2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.25, 1.1, .05], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist },
  legL: PG(.44, .05, -20, 10), legR: { ...brut.legR, yaw: -64, heel: 4 },
})
const vRedresse = debout({
  pelvis: { pos: [-.02, .885, .06], yaw: -70, pitch: 3, roll: 0 }, chest: { twist: -6, bend: 6, lean: 0 }, head: { yaw: -14, pitch: 8, roll: 0 },
  armL: gantG(1.0, .42, .08),
  armR: { space: 'world', hand: [-.2, 1.0, -.12], elbow: [-.3, -.6, -.8], palm: [.6, -.2, .6], clav: [0, -2], fingers: HAND.fist },
})
// Le col : le gant arrière monte s'accrocher au revers, près de l'épaule, puis les deux épaules montent d'un coup
// et tout le poids retombe. Il garde son peignoir : il le remet d'aplomb, il ne le jette pas.
const vMonte = debout({ pelvis: { pos: [-.02, .89, .05], yaw: -80, pitch: 0, roll: -1 }, chest: { twist: -10, bend: -1, lean: -2 }, head: { yaw: -40, pitch: 3, roll: 0 }, armL: gantG(.97, .5, .02),
  armR: { space: 'world', hand: [-.16, 1.14, -.28], elbow: [-.3, -.35, -1], palm: [.7, -.4, .5], clav: [0, 2], fingers: HAND.fist } })
const vHausse = debout({
  pelvis: { pos: [-.02, .9, .07], yaw: -76, pitch: -1, roll: 2 }, chest: { twist: 0, bend: -4, lean: 3 }, head: { yaw: -16, pitch: -4, roll: 0 },
  armL: { ...gantG(1.03, .5, .02), clav: [18, -3] },
  armR: { space: 'world', hand: [-.25, 1.31, .0], elbow: [-.2, -.25, -1], palm: [.9, -.2, .1], clav: [18, 2], fingers: HAND.fist },
})
const vRetombe = debout({
  pelvis: { pos: [-.02, .865, .08], yaw: -76, pitch: 2, roll: 1 }, chest: { twist: -2, bend: 5, lean: 1 }, head: { yaw: -14, pitch: 8, roll: 0 },
  armL: gantG(.93, .5, .02),
  armR: { space: 'world', hand: [-.25, 1.22, .0], elbow: [-.2, -.3, -1], palm: [.9, -.2, .1], clav: [0, 0], fingers: HAND.fist },
})
const vMenton = debout({
  pelvis: { pos: [-.02, .895, .07], yaw: -76, pitch: -1, roll: 0 }, chest: { twist: -3, bend: -4, lean: 0 }, head: { yaw: -18, pitch: -13, roll: 0 },
  armL: gantG(.97, .5, .02),
  armR: { space: 'world', hand: [-.25, 1.25, .0], elbow: [-.2, -.25, -1], palm: [.9, -.2, .1], clav: [4, 2], fingers: HAND.fist },
})
const vMenton2 = vary(vMenton, { pelvis: { ...vMenton.pelvis, pos: [-.02, .887, .07] }, chest: { twist: -3, bend: -2, lean: 0 } })
export const win: Move = {
  name: 'win', pose: true, pivots: ['legL', 'legR'], visage: [{ nom: 'effort', de: 52, a: 74 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.2, .03, .38], heel: 12 } }), 'chest'), label: 'décolle', ease: 'sine' },
    { f: 10, pose: vLeve, label: 'avance le pied', ease: 'sine' },
    { f: 16, pose: vary(vRedresse, { pelvis: { ...vRedresse.pelvis, pos: [-.02, .872, .05], yaw: -64 }, legL: PG(.5, .025, -36, 0) }), label: 'pose le pied', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 22, pose: vRedresse, label: 'se redresse', ease: 'sine', shift: { armL: 3, armR: 2, head: 2 } },
    { f: 40, pose: vMonte, label: 'le gant monte au col', ease: { pelvis: 'inOut', chest: 'inOut', head: 'inOut', armL: 'inOut', armR: 'in', legL: 'inOut', legR: 'inOut' }, shift: { head: 2 } },
    { f: 45, pose: vary(between(vMonte, vRetombe, .5), { armR: { space: 'world', hand: [-.21, 1.2, -.14], elbow: [-.25, -.3, -1], palm: [.8, -.3, .4], clav: [0, 2], fingers: HAND.fist } }), label: 'vers le revers', ease: 'linear' },
    { f: 51, pose: vRetombe, label: 'accroche le col', ease: 'out', shift: { head: 2 } },
    { f: 56, pose: vRetombe, label: 'col tenu' },
    { f: 61, pose: vHausse, label: 'hausse le col', ease: 'out', shift: { head: 1 } },
    { f: 67, pose: vHausse, label: 'col haut' },
    { f: 74, pose: vRetombe, label: 'le poids retombe', ease: 'in', shift: { armL: 2 } },
    { f: 100, pose: vMenton, label: 'menton levé', ease: 'inOut', shift: { head: 5 } },
    { f: 136, pose: vMenton2, label: 'respire', ease: 'sine' },
    { f: 172, pose: vMenton, label: 'menton levé', ease: 'sine' },
  ],
}

// --- Entrée : il est déjà là, menton levé. Il remonte son col d'un coup d'épaules, cogne ses deux gants l'un contre
// l'autre, ramène le pied et monte ses gants l'un après l'autre : le bloc se ferme.
const eLache = debout({
  pelvis: { pos: [-.02, .89, .04], yaw: -82, pitch: 0, roll: -3 }, chest: { twist: -18, bend: -1, lean: -6 }, head: { yaw: -46, pitch: 2, roll: 0 },
  armL: gantG(.97, .5, .02),
  armR: { space: 'world', hand: [.08, 1.1, -.5], elbow: [.2, -.3, -1], palm: [.8, 0, .4], clav: [-6, 0], fingers: HAND.fist },
})
const eBas = debout({
  pelvis: { pos: [-.02, .875, .06], yaw: -72, pitch: 2, roll: 0 }, chest: { twist: -6, bend: 4, lean: 3 }, head: { yaw: -24, pitch: 8, roll: 0 },
  armL: gantG(.95, .48, .04),
  armR: { space: 'world', hand: [-.22, .95, -.2], elbow: [-.3, -.5, -1], palm: [.6, -.2, .6], clav: [0, -3], fingers: HAND.fist },
})
const cogne = (ec: number, y: number) => ({
  armL: { space: 'world' as const, hand: [-.3 + ec * .3, y, .16 + .08 + ec] as V3, elbow: [.5, -.5, .7] as V3, palm: [.3, 0, -1] as V3, clav: [0, -3] as [number, number], fingers: HAND.fist },
  armR: { space: 'world' as const, hand: [-.35 + ec * .2, y, .16 - .08 - ec] as V3, elbow: [-.3, -.5, -.9] as V3, palm: [.3, 0, 1] as V3, clav: [0, -3] as [number, number], fingers: HAND.fist },
})
const eEcarte = debout({ pelvis: { pos: [-.02, .875, .06], yaw: -72, pitch: 2, roll: 0 }, chest: { twist: -4, bend: 2, lean: 0 }, head: { yaw: -10, pitch: 4, roll: 0 }, ...cogne(.34, 1.3) })
const eCogne = debout({ pelvis: { pos: [-.02, .865, .07], yaw: -72, pitch: 4, roll: 0 }, chest: { twist: -4, bend: 8, lean: 0 }, head: { yaw: -14, pitch: 10, roll: 0 }, ...cogne(0, 1.36) })
const eCogne2 = debout({ pelvis: { pos: [-.02, .87, .07], yaw: -72, pitch: 3, roll: 0 }, chest: { twist: -4, bend: 6, lean: 0 }, head: { yaw: -14, pitch: 8, roll: 0 }, ...cogne(.035, 1.36) })
const eGauche = attach(vary(brut, {
  pelvis: { pos: [-.02, .87, .02], yaw: -58, pitch: 5, roll: 0 }, chest: { twist: -8, bend: 10, lean: 0 }, head: { yaw: 0, pitch: 10, roll: 0 },
  armR: { space: 'world', hand: [-.24, 1.0, .0], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist },
  legL: PG(.44, .04, -20, 8),
}), 'chest')
const eBloc = attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .825, 0] }, chest: { twist: -8, bend: 15.5, lean: 0 } }), 'chest')
export const intro: Move = {
  name: 'intro', pose: true, pivots: ['legL', 'legR'],
  keys: [
    { f: 0, pose: vMenton, label: 'attend' },
    { f: 30, pose: vMenton2, label: 'respire', ease: 'sine' },
    { f: 36, pose: vHausse, label: 'hausse le col', ease: 'out', shift: { head: 1 } },
    { f: 41, pose: vHausse, label: 'col haut' },
    { f: 47, pose: vRetombe, label: 'le poids retombe', ease: 'in' },
    { f: 52, pose: vary(between(vRetombe, eLache, .4), { armR: { space: 'world', hand: [-.21, 1.2, -.14], elbow: [-.25, -.3, -1], palm: [.8, -.3, .4], clav: [0, 2], fingers: HAND.fist } }), label: 'décroche le gant', ease: 'in' },
    { f: 55, pose: vary(between(vRetombe, eLache, .7), { armR: { space: 'world', hand: [-.16, 1.14, -.28], elbow: [-.3, -.35, -1], palm: [.7, -.4, .5], clav: [0, 2], fingers: HAND.fist } }), label: 'le gant descend', ease: 'linear' },
    { f: 60, pose: eLache, label: 'lâche le col', ease: 'out', shift: { head: 2 } },
    { f: 68, pose: eBas, label: 'le bras retombe', ease: 'sine' },
    { f: 78, pose: eEcarte, label: 'écarte les gants', ease: 'inOut', shift: { head: 2 } },
    { f: 82, pose: eCogne, label: 'contact des gants', ease: 'in' },
    { f: 84, pose: eCogne, label: 'arrêt' },
    { f: 87, pose: eCogne2, label: 'rebond', ease: 'out' },
    { f: 96, pose: eCogne2, label: 'gants joints' },
    { f: 99, pose: vary(eCogne2, { legL: PG(.5, .03, -36, 0), pelvis: { pos: [-.02, .865, .07], yaw: -70, pitch: 2, roll: 0 } }), label: 'décolle', offBalance: true, ease: 'sine' },
    { f: 106, pose: eGauche, label: 'ramène le pied, gant avant', offBalance: true, ease: 'sine' },
    { f: 112, pose: attach(vary(brut, { pelvis: { ...brut.pelvis, pos: [-.02, .86, .01] }, legL: { ...brut.legL, ball: [.2, .025, .38] }, armR: { space: 'world', hand: [-.22, 1.1, .1], elbow: [-.5, -.8, -.5], palm: [.8, -.2, .4], clav: [0, -2], fingers: HAND.fist } }), 'chest'), label: 'pose le pied', offBalance: true, ease: 'sine' },
    { f: 122, pose: eBloc, label: 'le bloc se ferme', ease: 'sine', shift: { head: 2 } },
    { f: 140, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Assaut blindé (22 / 4 / 26) : le dogue qui charge. Dès l'image 6 il s'est tassé derrière son épaule avant,
// menton dans le gant, poing arrière descendu à la hanche : il va encaisser en avançant. Il pèse jusqu'à 14, puis
// le pied avant écrase le sol et le crochet arrière monte du sol dans les côtes, coude plié, tout le dos derrière.
const aArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .79, -.05], yaw: -62, pitch: 9, roll: -2 },
  chest: { twist: -14, bend: 19, lean: 4 },
  head: { yaw: -12, pitch: 17, roll: 0 },
  armL: { space: 'world', hand: [.17, 1.2, .3], elbow: [.7, -.6, -.2], palm: [-.9, -.1, -.3], clav: [8, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.33, .86, -.2], elbow: [-.5, -.1, -.9], palm: [.6, .3, .7], clav: [0, -8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, yaw: -66, heel: 0 },
}), 'chest')
const aArme2 = attach(vary(brut, {
  pelvis: { pos: [-.035, .765, -.07], yaw: -66, pitch: 10, roll: -3 },
  chest: { twist: -17, bend: 21, lean: 5 },
  head: { yaw: -22, pitch: 18, roll: 0 },
  armL: { space: 'world', hand: [.17, 1.17, .28], elbow: [.7, -.6, -.2], palm: [-.9, -.1, -.3], clav: [8, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.34, .82, -.24], elbow: [-.5, -.1, -.9], palm: [.6, .3, .7], clav: [0, -9], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 16 }, legR: { ...brut.legR, yaw: -68, heel: 0 },
}), 'chest')
const PB: V3 = [.2, 0, .5]            // le pied avant avance de 12 cm
const aImpact = attach(vary(brut, {
  pelvis: { pos: [0, .76, .2], yaw: 12, pitch: 17, roll: 2 },
  chest: { twist: 30, bend: 22, lean: 5 },
  head: { yaw: 22, pitch: -6, roll: -3 },
  armR: { space: 'world', hand: [.02, 1.24, 1.12], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 10], fingers: HAND.fist },
  armL: { space: 'world', hand: [.27, 1.2, .52], elbow: [.6, -.9, -.1], palm: [-.9, -.2, -.2], clav: [-2, -5], fingers: HAND.fist },
  legL: { ...brut.legL, ball: PB },
  legR: { ...brut.legR, yaw: -16, heel: 62 },
}), 'chest', 'L')
const aTenue = vary(aImpact, { pelvis: { pos: [.003, .755, .22], yaw: 13, pitch: 18, roll: 2 }, chest: { twist: 31, bend: 23.5, lean: 5 } })
const aTraverse = vary(aImpact, {
  pelvis: { pos: [.01, .74, .29], yaw: 17, pitch: 21, roll: 3 }, chest: { twist: 33, bend: 28, lean: 6 }, head: { yaw: 28, pitch: -8, roll: -3 },
  armR: { space: 'world', hand: [.04, 1.2, 1.26], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 14], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -6, heel: 72 },
})
const aPas = vary(between(aArme2, aImpact, { pelvis: .62, armR: .15, chest: .5, armL: .4 }), { legL: { ...brut.legL, ball: PB }, armL: { space: 'world', hand: [.22, 1.185, .45], elbow: [.65, -.75, -.15], palm: [-.9, -.15, -.25], clav: [3, 2], fingers: HAND.fist } })
const aRetour = attach(vary(brut, { pelvis: { pos: [-.02, .84, .06], yaw: -36, pitch: 7, roll: 0 }, chest: { twist: -2, bend: 13, lean: 2 }, legL: { ...brut.legL, ball: [.2, .04, .45], heel: 8 },
  armR: { space: 'world', hand: [-.12, 1.16, .3], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [2, 2], fingers: HAND.fist } }), 'chest')
export const assaut: Move = {
  name: 'assaut',
  data: { startup: 22, active: 4, recovery: 26, limb: 'armR', power: true, range: .8, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 6, a: 20 }, { nom: 'cri', de: 20, a: 32 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: aArme, label: 'armé', ease: { pelvis: 'out', chest: 'out', head: 'out', armL: 'out', armR: 'sine', legL: 'out', legR: 'out' }, shift: { armR: 1 } },
    { f: 14, pose: aArme2, label: 'armé tenu', ease: 'sine' },
    { f: 16, pose: vary(between(aArme2, aImpact, { pelvis: .26, armR: 0, chest: .18, armL: .1 }), { legL: { ...brut.legL, ball: [.2, .04, .44], heel: 10 }, armL: { space: 'world', hand: [.185, 1.175, .35], elbow: [.7, -.65, -.2], palm: [-.9, -.1, -.3], clav: [6, 6], fingers: HAND.fist } }), label: 'le pied part', ease: { pelvis: 'in', chest: 'in', head: 'in', armL: 'in', armR: 'in', legL: 'out', legR: 'in' }, offBalance: true },
    { f: 18, pose: aPas, label: 'pas', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'in', legR: 'linear' }, offBalance: true },
    { f: 22, pose: aImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'out', legL: 'linear', legR: 'linear' } },
    { f: 25, pose: aTenue, label: 'tenue', ease: 'linear' },
    { f: 32, pose: aTraverse, label: 'traverse', ease: { pelvis: 'out', chest: 'out', head: 'out', armL: 'out', armR: 'sine', legL: 'out', legR: 'out' } },
    { f: 36, pose: attach(vary(aTraverse, { armR: { space: 'world', hand: [.05, 1.2, 1.1], elbow: [-.55, -.8, 0], palm: [.3, -.95, .04], clav: [4, 10], fingers: HAND.fist }, legL: { ...brut.legL, ball: [PB[0], .03, PB[2]], heel: 8 } }), 'chest', 'R'), label: 'décolle', ease: 'sine', offBalance: true },
    { f: 43, pose: aRetour, label: 'ramène le pied', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'inOut', legL: 'sine', legR: 'sine' }, offBalance: true },
    { f: 49, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.2, .025, .38] } }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 52, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Esquive (20 images) : il ne recule pas, il roule. L'épaule avant monte et couvre le menton, le buste tourne et
// plonge sous la ligne du coup, genoux pliés, gants serrés : le coup glisse sur son dos. Puis il se redéplie, déjà chargé.
const eqRoule = attach(vary(brut, {
  pelvis: { pos: [-.03, .76, -.04], yaw: -66, pitch: 12, roll: 4 },
  chest: { twist: -16, bend: 26, lean: -8 },
  head: { yaw: -24, pitch: 20, roll: -6 },
  armL: { space: 'world', hand: [.14, 1.08, .3], elbow: [.7, -.5, -.3], palm: [-.9, -.1, -.3], clav: [10, 8], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.04, .08], elbow: [-.5, -.8, -.4], palm: [.8, -.2, .4], clav: [4, 2], fingers: HAND.fist },
}), 'chest')
const eqSous = attach(vary(brut, {
  pelvis: { pos: [-.03, .66, -.03], yaw: -58, pitch: 20, roll: 0 },
  chest: { twist: -5, bend: 38, lean: 0 },
  head: { yaw: -5, pitch: 26, roll: 10 },
  armL: { space: 'world', hand: [.16, .9, .4], elbow: [.7, -.5, -.3], palm: [-.9, -.1, -.3], clav: [8, 6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, .92, .13], elbow: [-.5, -.8, -.4], palm: [.8, -.2, .4], clav: [4, 2], fingers: HAND.fist },
}), 'chest')
const eqSort = attach(vary(brut, { pelvis: { pos: [-.02, .8, .02], yaw: -48, pitch: 9, roll: -3 }, chest: { twist: -4, bend: 20, lean: 6 } }), 'chest')
export const esquive: Move = {
  name: 'esquive', pose: true,
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: eqRoule, label: 'hors de la ligne', ease: 'out' },
    { f: 10, pose: eqSous, label: 'passe dessous', ease: 'sine', shift: { head: 1 } },
    { f: 13, pose: eqSous, label: 'tenue', ease: 'sine' },
    { f: 19, pose: eqSort, label: 'ressort', ease: 'sine' },
    { f: 24, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Direct lourd (cross, 8/3/13) : il ne lance pas son poing, il pousse un mur. Il s'assoit d'abord sur la jambe arrière,
// plus bas que sa garde, puis la hanche arrière passe et tout le bloc tombe sur le pied avant qui encaisse, genou plié.
// Le gant avant reste à hauteur du menton mais écarté : son visage se voit à l'impact. Après les images actives le
// poing traverse encore une dizaine de centimètres, l'épaule suit, puis c'est la hanche qui ramène tout.
const dArme = attach(vary(brut, {
  pelvis: { pos: [-.05, .79, -.1], yaw: -58, pitch: 8, roll: -2 },
  chest: { twist: -12, bend: 16, lean: 4 },
  head: { yaw: -8, pitch: 12, roll: 4 },
  armR: { space: 'world', hand: [-.32, 1.1, -.26], elbow: [-.7, -.3, -.7], palm: [.9, -.3, .2], clav: [1, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.22, 1.2, .38], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [5, 6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -70, heel: 0 },
}), 'chest')
const dMonde = extend(vary(brut, {
  pelvis: { pos: [0, .77, .1], yaw: 12, pitch: 15, roll: 0 },
  chest: { twist: 28, bend: 20, lean: 4 },
  head: { yaw: 22, pitch: -4, roll: -4 },
  armR: { space: 'world', hand: [0, 1.26, 1.0], elbow: [-.55, -.8, 0], palm: [.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.34, 1.2, .14], elbow: [.7, -.6, -.5], palm: [-1, -.1, -.3], clav: [0, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -10, heel: 58 },
}), 'R', .99)
const dImpact = attach(dMonde, 'chest', 'L')
const dDepasse = vary(dImpact, { pelvis: { pos: [.004, .762, .13], yaw: 14, pitch: 16.5, roll: 0 }, chest: { twist: 29, bend: 22, lean: 5 }, legR: { ...brut.legR, yaw: -8, heel: 62 } })
const dTraverse = vary(dImpact, { pelvis: { pos: [.01, .75, .2], yaw: 18, pitch: 19, roll: 0 }, chest: { twist: 31, bend: 26, lean: 6 }, head: { yaw: 28, pitch: -5, roll: -4 }, armR: { ...dMonde.armR, hand: [.02, 1.22, 1.14] }, legR: { ...brut.legR, yaw: -4, heel: 70 } })
const dHanche = vary(dTraverse, { pelvis: { pos: [-.01, .79, .06], yaw: -14, pitch: 12, roll: 0 }, chest: { twist: 30, bend: 18, lean: 3 }, head: { yaw: 12, pitch: 2, roll: -2 }, armR: { space: 'world', hand: [-.06, 1.26, .66], elbow: [-.6, -.8, -.1], palm: [.6, -.7, .2], clav: [4, 8], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -30, heel: 36 } })
export const cross: Move = {
  name: 'cross',
  data: { startup: 8, active: 3, recovery: 13, limb: 'armR', power: true, range: .72, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 1, a: 7 }, { nom: 'cri', de: 7, a: 16 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: dArme, label: 's\'assoit', ease: 'out', shift: { armL: 1 } },
    { f: 6, pose: between(dArme, dImpact, { pelvis: .5, armR: 0, chest: .45, armL: .5 }), label: 'la hanche passe', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 8, pose: dImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 10, pose: dDepasse, label: 'dépasse', ease: 'out' },
    { f: 14, pose: dTraverse, label: 'traverse', ease: 'out' },
    { f: 18, pose: dHanche, label: 'la hanche ramène', ease: 'sine' },
    { f: 24, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Uppercut (11/3/22) : il plie les genoux jusqu'à s'asseoir, le gant arrière descend à la hanche, puis le sol le
// renvoie : jambes qui se tendent, dos qui se redresse, bras droit en une seule ligne du pied arrière au poing.
// Les talons décollent à peine, c'est un poids lourd : c'est le sol qui encaisse. Menton levé, visage dégagé.
const vArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .62, -.02], yaw: -60, pitch: 16, roll: 0 },
  chest: { twist: -8, bend: 28, lean: 6 },
  head: { yaw: -20, pitch: 4, roll: 4 },
  armR: { space: 'world', hand: [-.38, .62, -.06], elbow: [-.6, -.3, -.8], palm: [.3, .2, .9], clav: [-4, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.24, 1.04, .4], elbow: [.6, -.8, -.2], palm: [-.9, -.1, -.3], clav: [2, 4], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const vMonde = extend(vary(brut, {
  pelvis: { pos: [-.02, .9, .1], yaw: 4, pitch: -6, roll: 0 },
  chest: { twist: 24, bend: -8, lean: 3 },
  head: { yaw: 6, pitch: -16, roll: -4 },
  armR: { space: 'world', hand: [-.1, 2.06, .38], elbow: [-1, -.1, 0], palm: [.5, .1, -.85], clav: [36, 4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.34, 1.1, .0], elbow: [.6, -.5, -.7], palm: [-1, -.1, -.3], clav: [0, -8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 22 },
  legR: { ...brut.legR, yaw: -16, heel: 54 },
}), 'R', .99)
const vImpact = attach(vMonde, 'chest', 'L')
const vDepasse = attach(vary(vImpact, { pelvis: { pos: [-.02, .915, .1], yaw: 5, pitch: -6.5, roll: 0 }, chest: { twist: 25, bend: -9, lean: 3 }, legL: { ...brut.legL, heel: 26 }, legR: { ...brut.legR, yaw: -14, heel: 58 } }), 'chest', 'L')
const vTraverse = attach(vary(vImpact, { pelvis: { pos: [-.02, .93, .09], yaw: 8, pitch: -9, roll: 0 }, chest: { twist: 28, bend: -13, lean: 3 }, head: { yaw: 8, pitch: -22, roll: -4 }, armR: { ...vMonde.armR, hand: [-.1, 2.16, .3] }, legL: { ...brut.legL, heel: 32 }, legR: { ...brut.legR, yaw: -12, heel: 64 } }), 'chest', 'L')
export const uppercut: Move = {
  name: 'uppercut',
  data: { startup: 11, active: 3, recovery: 22, limb: 'armR', power: true, straight: .99 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 2, a: 10 }, { nom: 'cri', de: 10, a: 20 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: vArme, label: 's\'assoit', ease: 'sine', shift: { head: 1 } },
    { f: 9, pose: between(vArme, vImpact, { pelvis: .5, armR: .15, chest: .4 }), label: 'le sol renvoie', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 11, pose: vImpact, label: 'impact', ease: 'linear' },
    { f: 13, pose: vDepasse, label: 'dépasse', ease: 'out' },
    { f: 18, pose: vTraverse, label: 'traverse suspendue', ease: 'out' },
    { f: 26, pose: vary(brut, { pelvis: { pos: [-.02, .88, .04], yaw: -24, pitch: 0, roll: 0 }, chest: { twist: 8, bend: 2, lean: 2 }, head: { yaw: 2, pitch: -2, roll: 0 }, armR: { space: 'world', hand: [-.16, 1.52, .36], elbow: [-.8, -.6, -.1], palm: [.8, -.1, .5], clav: [14, 4], fingers: HAND.fist }, armL: { space: 'world', hand: [.3, 1.16, .16], elbow: [.6, -.7, -.4], palm: [-1, -.1, -.3], clav: [2, -2], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -36, heel: 30 } }), label: 'le bras retombe', ease: 'inOut' },
    { f: 36, pose: garde, label: 'garde', ease: 'sine', shift: { head: 1 } },
  ],
}

// --- Touché (coups légers) : il encaisse comme un mur qu'on cogne. La tête part en arrière, visible, les deux gants
// s'ouvrent de chaque côté du visage au lieu de le couvrir, le bassin recule à peine : c'est le buste qui absorbe.
const tHaut = attach(vary(brut, {
  pelvis: { pos: [-.035, .83, -.19], yaw: -56, pitch: -11, roll: 0 },
  chest: { twist: -6, bend: -22, lean: 4 },
  head: { yaw: -34, pitch: -24, roll: 20 },
  armL: { space: 'world', hand: [.4, 1.22, .26], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [-8, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, 1.0, -.36], elbow: [-.6, -.5, -.6], palm: [.8, -.3, .4], clav: [-8, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 30 }, legR: { ...brut.legR, heel: 0 },
}), 'chest')
const tHaut2 = vary(tHaut, { pelvis: { pos: [-.035, .825, -.205], yaw: -57, pitch: -12, roll: 0 }, chest: { twist: -7, bend: -23.5, lean: 4 }, head: { yaw: -36, pitch: -26, roll: 22 } })
export const hitHaut: Move = {
  name: 'hit_haut', react: true, visage: [{ nom: 'douleur', de: 1, a: 12 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: tHaut, label: 'touché', ease: 'out', shift: { chest: 1, armL: 2, armR: 2 } },
    { f: 8, pose: tHaut2, label: 'encaisse', ease: 'out' },
    { f: 26, pose: garde, label: 'garde', ease: 'inOut', shift: { head: -2 } },
  ],
}
// Touché au ventre : le ventre rentre, les épaules tombent en avant, le menton tombe vers la poitrine et la tête
// passe devant le genou avant ; les gants s'écartent sur les côtes.
const tVentre = attach(vary(brut, {
  pelvis: { pos: [-.03, .8, -.22], yaw: -40, pitch: 24, roll: 0 },
  chest: { twist: 10, bend: 44, lean: -3 },
  head: { yaw: -4, pitch: 36, roll: 0 },
  armL: { space: 'world', hand: [.3, .98, .3], elbow: [.9, -.4, -.2], palm: [-.9, -.1, -.3], clav: [-2, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.3, .94, .08], elbow: [-.8, -.5, -.2], palm: [.8, -.1, .4], clav: [-2, 10], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 24 },
  legR: { ...brut.legR, heel: 40 },
}), 'chest')
const tVentre2 = vary(tVentre, { pelvis: { pos: [-.03, .792, -.235], yaw: -41, pitch: 25.5, roll: 0 }, chest: { twist: 10, bend: 46, lean: -3 }, head: { yaw: -4, pitch: 39, roll: 0 } })
export const hitVentre: Move = {
  name: 'hit_ventre', react: true, visage: [{ nom: 'douleur', de: 1, a: 14 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: tVentre, label: 'plié', ease: 'out', shift: { head: 1 } },
    { f: 10, pose: tVentre2, label: 'souffle coupé', ease: 'out' },
    { f: 28, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// Projeté par un coup qui soulève : voir projection.ts (bras ouverts, menton vers le ciel).
export const launch = projection(garde)

// --- Se relever depuis la fin de la projection : il se redresse assis d'un coup de reins, ramène les pieds sous lui,
// bascule le poids dessus et repousse le sol, gants déjà remontés.
const releveAssis: Pose = attach({
  pelvis: { pos: [-.04, .27, -.04], yaw: -30, pitch: -30, roll: 0 },
  chest: { twist: 0, bend: 26, lean: 0 },
  head: { yaw: -10, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.36, .5, .3], elbow: [.7, -.3, -.4], palm: [-.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  armR: { space: 'world', hand: [-.42, .6, .2], elbow: [-.7, -.3, -.4], palm: [.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
  legL: { ball: [.22, 0, .66], yaw: 10, heel: 0, knee: [.7, 1, .3] },
  legR: { ball: [-.36, 0, .6], yaw: -36, heel: 0, knee: [-1.7, 1, .3] },
}, 'chest')
const releveAccroupi: Pose = attach({
  pelvis: { pos: [-.03, .61, .18], yaw: -38, pitch: 5, roll: 0 },
  chest: { twist: -4, bend: 8, lean: 0 },
  head: { yaw: -4, pitch: -2, roll: 0 },
  armL: { space: 'world', hand: [.16, .92, .6], elbow: [.6, -.6, -.3], palm: [-.9, -.1, -.3], clav: [0, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, .86, .38], elbow: [-.7, -.5, -.3], palm: [.7, -.4, .4], clav: [0, 0], fingers: HAND.fist },
  legL: { ball: [.15, 0, .52], yaw: -4, heel: 0, knee: [.3, .4, 1] },
  legR: { ball: [-.3, 0, .12], yaw: -52, heel: 46, knee: [-1.4, .3, .5] },
}, 'chest')
const relevePousse: Pose = attach(vary(brut, {
  pelvis: { pos: [-.02, .8, .06], yaw: -42, pitch: 12, roll: 0 },
  chest: { twist: -6, bend: 16, lean: 0 },
  armL: { ...brut.armL, hand: [.11, 1.26, .46] },
  armR: { ...brut.armR, hand: [-.15, 1.2, .24] },
  legL: { ...brut.legL, ball: [.13, 0, .42] },
  legR: { ball: [-.17, .07, -.12], yaw: -50, heel: 38 },
}), 'chest')
export const rise: Move = {
  name: 'rise', react: true, free: ['legL', 'legR'],
  keys: [
    { f: 0, pose: couche, label: 'couché' },
    { f: 8, pose: releveAssis, label: 'assis', ease: 'inOut', shift: { armL: 1, armR: 2 } },
    { f: 15, pose: releveAccroupi, label: 'accroupi', ease: 'sine', shift: { chest: -2, legR: 1 } },
    { f: 21, pose: relevePousse, label: 'pousse', ease: 'sine', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- K.-O. : voir projection.ts. La chute commence par la pose « touché en haut ».
export const ko = chuteKo(garde, tHaut)

// --- Jab (5/3/10) : un piston. L'épaule avant recule d'un rien, puis tout le côté avant part d'un bloc, le gant
// arrière reste sous le menton, écarté. Après les images actives le poing pousse encore, puis l'épaule ramène.
const jArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .84, -.03], yaw: -48, pitch: 7, roll: 0 },
  chest: { twist: -4, bend: 15, lean: 2 },
  armL: { space: 'world', hand: [.24, 1.16, .32], elbow: [.7, -.7, -.3], palm: [-.9, -.1, -.3], clav: [2, -4], fingers: HAND.fist },
}), 'chest')
const jMonde = extend(vary(brut, {
  pelvis: { pos: [-.015, .83, .07], yaw: -58, pitch: 9, roll: 0 },
  chest: { twist: -10, bend: 14, lean: -3 },
  head: { yaw: -12, pitch: 8, roll: -2 },
  armL: { space: 'world', hand: [.06, 1.3, 1.0], elbow: [.55, -.8, 0], palm: [-.2, -1, 0], clav: [4, 12], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 20 },
}), 'L', .99)
const jImpact = attach(jMonde, 'chest', 'R')
const jDepasse = vary(jImpact, { pelvis: { pos: [-.012, .826, .09], yaw: -59, pitch: 9.6, roll: 0 }, chest: { twist: -10.5, bend: 15, lean: -3 } })
const jTraverse = vary(jImpact, { pelvis: { pos: [-.008, .82, .14], yaw: -60, pitch: 11, roll: 0 }, chest: { twist: -12, bend: 17, lean: -4 }, armL: { ...jMonde.armL, hand: [.06, 1.28, 1.1] }, legR: { ...brut.legR, heel: 28 } })
export const jab: Move = {
  name: 'jab',
  data: { startup: 5, active: 3, recovery: 10, limb: 'armL', range: .6, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 9 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: jArme, label: 'l\'épaule recule', ease: 'out' },
    { f: 5, pose: jImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 7, pose: jDepasse, label: 'dépasse', ease: 'out' },
    { f: 10, pose: jTraverse, label: 'traverse', ease: 'out' },
    { f: 18, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Crochet du bras avant (11/3/16) : coude à hauteur d'épaule, avant-bras à l'horizontale, c'est le tour du buste qui
// porte. Il ouvre l'épaule, s'assoit, puis hanche et pied avant pivotent, le poids passe sur la jambe arrière et le
// gant traverse la ligne loin devant son visage. Le gant arrière reste au menton, écarté.
const cArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .8, -.04], yaw: -40, pitch: 8, roll: 2 },
  chest: { twist: 8, bend: 16, lean: -4 },
  head: { yaw: -4, pitch: 12, roll: 2 },
  armL: { space: 'world', hand: [.4, 1.2, .2], elbow: [.9, .1, -.2], palm: [-.6, -.6, -.4], clav: [2, -12], fingers: HAND.fist },
}), 'chest')
const cMonde = vary(brut, {
  pelvis: { pos: [-.04, .81, -.08], yaw: -74, pitch: 6, roll: -2 },
  chest: { twist: -20, bend: 12, lean: -4 },
  head: { yaw: -31, pitch: 8, roll: 2 },
  armL: { space: 'world', hand: [-.08, 1.36, .5], elbow: [1, .2, .5], palm: [-.3, -.9, -.3], clav: [4, 14], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.2, -.04], elbow: [-.3, -1, -.4], palm: [.8, -.1, .6], clav: [3, -4], fingers: HAND.fist },
  legL: { ...brut.legL, yaw: -50, heel: 24 },
})
const cImpact = attach(cMonde, 'chest', 'R')
const cDepasse = vary(cImpact, { pelvis: { pos: [-.043, .808, -.085], yaw: -74.6, pitch: 6.2, roll: -2 }, chest: { twist: -20.5, bend: 12.2, lean: -4.2 }, armL: { ...cMonde.armL, hand: [-.09, 1.36, .498] }, legL: { ...brut.legL, yaw: -53, heel: 27 } })
const cTraverse = vary(cImpact, { pelvis: { pos: [-.05, .8, -.1], yaw: -76, pitch: 7, roll: -2 }, chest: { twist: -22.5, bend: 14, lean: -5 }, head: { yaw: -34, pitch: 8, roll: 2 }, armL: { ...cMonde.armL, hand: [-.32, 1.34, .36] }, legL: { ...brut.legL, yaw: -56, heel: 30 } })
export const hook: Move = {
  name: 'hook',
  data: { startup: 11, active: 3, recovery: 16, limb: 'armL', power: true },
  pivots: ['legL'], visage: [{ nom: 'effort', de: 3, a: 10 }, { nom: 'cri', de: 10, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: cArme, label: 'ouvre', ease: 'sine' },
    { f: 9, pose: between(cArme, cImpact, { pelvis: .6, chest: .45, armL: .1 }), label: 'les hanches tournent', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'in', legL: 'in', legR: 'in' } },
    { f: 11, pose: cImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 13, pose: cDepasse, label: 'dépasse', ease: 'out' },
    { f: 17, pose: cTraverse, label: 'traverse', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: 2, head: 1 } },
  ],
}

// --- Coup au corps (clip `kick`, 13/3/19) : la pelle au foie. Il s'assoit sur la jambe arrière, gant arrière à la
// hanche, puis remonte du sol dans les côtes, coude plié à hauteur des côtes, tout le dos derrière. Il regarde
// sa cible par en dessous, visage dégagé. Le poing traverse vers le haut, puis la hanche ramène.
const fArme = attach(vary(brut, {
  pelvis: { pos: [-.05, .74, -.1], yaw: -60, pitch: 10, roll: -2 },
  chest: { twist: -14, bend: 20, lean: 5 },
  head: { yaw: -14, pitch: 10, roll: 2 },
  armR: { space: 'world', hand: [-.34, .84, -.22], elbow: [-.5, -.1, -.9], palm: [.6, .3, .7], clav: [0, -8], fingers: HAND.fist },
  armL: { space: 'world', hand: [.22, 1.16, .36], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [5, 6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -68, heel: 0 },
}), 'chest')
const fMonde = vary(brut, {
  pelvis: { pos: [0, .74, .1], yaw: 6, pitch: 12, roll: 2 },
  chest: { twist: 26, bend: 18, lean: 7 },
  head: { yaw: 14, pitch: -4, roll: -2 },
  armR: { space: 'world', hand: [.06, 1.0, .66], elbow: [-.8, -.5, -.3], palm: [.6, .5, -.6], clav: [0, 3], fingers: HAND.fist },
  armL: { space: 'world', hand: [.27, 1.18, .32], elbow: [.6, -.9, -.1], palm: [-.9, -.2, -.2], clav: [-2, -5], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -16, heel: 54 },
})
const fImpact = attach(fMonde, 'chest', 'L')
const fDepasse = vary(fImpact, { pelvis: { pos: [.002, .745, .11], yaw: 8, pitch: 11.5, roll: 2 }, chest: { twist: 27, bend: 17.5, lean: 7 }, armR: { ...fMonde.armR, hand: [.065, 1.02, .675] } })
const fTraverse = vary(fImpact, { pelvis: { pos: [.01, .79, .12], yaw: 14, pitch: 6, roll: 3 }, chest: { twist: 33, bend: 10, lean: 8 }, head: { yaw: 20, pitch: -8, roll: -2 }, armR: { ...fMonde.armR, hand: [.1, 1.17, .66], clav: [0, 2] }, legR: { ...brut.legR, yaw: -10, heel: 62 } })
const fHanche = vary(fTraverse, { pelvis: { pos: [-.01, .8, .06], yaw: -16, pitch: 9, roll: 0 }, chest: { twist: 26, bend: 14, lean: 3 }, head: { yaw: 8, pitch: 4, roll: 0 }, armR: { space: 'world', hand: [-.06, 1.12, .5], elbow: [-.7, -.7, -.2], palm: [.7, -.2, .3], clav: [0, 2], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -32, heel: 34 } })
export const kick: Move = {
  name: 'kick',
  data: { startup: 13, active: 3, recovery: 19, limb: 'armR', power: true, range: .4 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 12 }, { nom: 'cri', de: 12, a: 22 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: fArme, label: 's\'assoit', ease: 'sine', shift: { armL: 1 } },
    { f: 10, pose: between(fArme, fImpact, { pelvis: .5, armR: .1, chest: .45, armL: .5 }), label: 'la hanche passe', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 13, pose: fImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 15, pose: fDepasse, label: 'dépasse', ease: 'out' },
    { f: 20, pose: fTraverse, label: 'traverse', ease: 'out' },
    { f: 26, pose: fHanche, label: 'la hanche ramène', ease: 'sine' },
    { f: 35, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Mise à mort (20/4/24, clip `super`) : le marteau. Il s'assoit, puis se grandit en levant le gant arrière haut derrière la tête, et
// tout son poids retombe avec le poing, en diagonale, sur la tête de l'adversaire : le pied avant écrase le sol, le
// buste suit le coup jusqu'en bas. Menton levé vers la cible, gant avant écarté : on voit son visage tout du long.
const mAssis = attach(vary(brut, {
  pelvis: { pos: [-.05, .78, -.1], yaw: -58, pitch: 9, roll: -2 },
  chest: { twist: -12, bend: 17, lean: 4 },
  head: { yaw: -10, pitch: 12, roll: 0 },
  armR: { space: 'world', hand: [-.3, 1.2, -.14], elbow: [-.7, -.5, -.5], palm: [.9, -.2, .2], clav: [2, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -68, heel: 0 },
}), 'chest')
const mLeve = attach(vary(brut, {
  pelvis: { pos: [-.05, .9, -.12], yaw: -60, pitch: -4, roll: -3 },
  chest: { twist: -14, bend: 2, lean: 6 },
  head: { yaw: -14, pitch: 2, roll: 4 },
  armR: { space: 'world', hand: [-.34, 1.72, -.2], elbow: [-.9, .2, -.5], palm: [.6, .5, .6], clav: [26, -4], fingers: HAND.fist },
  armL: { space: 'world', hand: [.2, 1.2, .46], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [4, 8], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 14 }, legR: { ...brut.legR, yaw: -70, heel: 10 },
}), 'chest')
const mMonde = vary(brut, {
  pelvis: { pos: [0, .73, .13], yaw: 14, pitch: 19, roll: 2 },
  chest: { twist: 30, bend: 26, lean: 7 },
  head: { yaw: 24, pitch: -6, roll: -4 },
  armR: { space: 'world', hand: [.03, 1.2, .9], elbow: [-.7, .5, -.2], palm: [.3, -.9, -.2], clav: [10, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.34, 1.08, .12], elbow: [.7, -.6, -.4], palm: [-.9, -.2, -.2], clav: [-2, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -8, heel: 64 },
})
const mImpact = attach(mMonde, 'chest', 'L')
const mTenue = vary(mImpact, { pelvis: { pos: [.004, .718, .15], yaw: 15.5, pitch: 20.5, roll: 2 }, chest: { twist: 32, bend: 29.2, lean: 7 }, armR: { ...mMonde.armR, hand: [.031, 1.2, .9] } })
const mTraverse = vary(mImpact, { pelvis: { pos: [.01, .705, .17], yaw: 17, pitch: 21, roll: 3 }, chest: { twist: 32, bend: 29, lean: 7 }, head: { yaw: 28, pitch: -4, roll: -4 }, armR: { ...mMonde.armR, hand: [.06, .96, .9], elbow: [-.8, .2, -.3] }, legR: { ...brut.legR, yaw: -4, heel: 72 } })
const mHanche = vary(mTraverse, { pelvis: { pos: [-.01, .76, .08], yaw: -14, pitch: 14, roll: 0 }, chest: { twist: 28, bend: 20, lean: 3 }, head: { yaw: 10, pitch: 0, roll: 0 }, armR: { space: 'world', hand: [-.06, 1.08, .56], elbow: [-.7, -.7, -.2], palm: [.7, -.2, .3], clav: [0, 2], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -30, heel: 36 } })
export const superCoup: Move = {
  name: 'super',
  data: { startup: 20, active: 4, recovery: 24, limb: 'armR', power: true, range: .6 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 2, a: 18 }, { nom: 'cri', de: 18, a: 32 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: mAssis, label: 's\'assoit', ease: 'out' },
    { f: 14, pose: mLeve, label: 'se grandit, gant levé', ease: 'sine', shift: { armR: 1 } },
    { f: 17, pose: between(mLeve, mImpact, { pelvis: .46, armR: .2, chest: .46, armL: .5 }), label: 'tombe', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 20, pose: mImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 23, pose: mTenue, label: 'dépasse', ease: 'out' },
    { f: 29, pose: mTraverse, label: 'traverse', ease: 'out' },
    { f: 38, pose: mHanche, label: 'la hanche ramène', ease: 'sine' },
    { f: 48, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Petit bas (6/3/10) : le dogue s'écrase. Dès la première image il tombe sur ses cuisses, bassin à hauteur du
// genou avant, jambe arrière allongée derrière, buste couché, et le gant avant part au tibia comme une pelle.
const pbArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .66, .0], yaw: -52, pitch: 14, roll: 0 },
  chest: { twist: -8, bend: 26, lean: 2 },
  head: { yaw: -16, pitch: 6, roll: 0 },
  armL: { space: 'world', hand: [.23, 1.0, .36], elbow: [.6, -.7, -.3], palm: [-.9, -.1, -.3], clav: [2, -4], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, .96, .2], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [5, 2], fingers: HAND.fist },
  legR: { ...brut.legR, ball: [-.27, .03, -.5], yaw: -58, heel: 30 },
}), 'chest')
const pbMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .5, .07], yaw: -45, pitch: 20, roll: 0 },
  chest: { twist: -8, bend: 35, lean: 2 },
  head: { yaw: -28, pitch: 12, roll: 0 },
  armR: { space: 'world', hand: [-.34, .8, .36], elbow: [-.5, -.8, -.5], palm: [.9, -.1, .3], clav: [0, -5], fingers: HAND.fist },
  armL: { space: 'world', hand: [.06, .32, 1.04], elbow: [.55, -.8, 0], palm: [-.2, -1, 0], clav: [4, 8], fingers: HAND.fist },
  legR: { ...brut.legR, ball: [-.27, 0, -.6], yaw: -50, heel: 54 },
}), 'L', .97)
const pbImpact = attach(pbMonde, 'chest', 'R')
const pbDepasse = vary(pbImpact, { pelvis: { pos: [-.008, .495, .085], yaw: -45, pitch: 21, roll: 0 }, chest: { twist: -9, bend: 36.5, lean: 2 }, legR: { ...brut.legR, ball: [-.27, 0, -.6], yaw: -50, heel: 57 } })
export const petitBas: Move = {
  name: 'petit_bas',
  data: { startup: 6, active: 3, recovery: 10, limb: 'armL', range: .6, straight: true },
  pivots: ['legR'], free: ['legR'], visage: [{ nom: 'effort', de: 2, a: 10 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: pbArme, label: 's\'écrase', ease: 'linear' },
    { f: 6, pose: pbImpact, label: 'impact', ease: { armL: 'whip', pelvis: 'out', chest: 'out', head: 'linear', armR: 'linear', legL: 'linear', legR: 'out' } },
    { f: 8, pose: pbDepasse, label: 'dépasse', ease: 'out' },
    { f: 10, pose: pbDepasse, label: 'tenue', ease: 'sine' },
    { f: 15, pose: attach(vary(brut, { pelvis: { pos: [-.03, .74, 0], yaw: -52, pitch: 10, roll: 0 }, chest: { twist: -8, bend: 20, lean: 0 }, legR: { ...brut.legR, ball: [-.27, .03, -.48], heel: 24 },
      armL: { space: 'world', hand: [.2, 1.0, .46], elbow: [.6, -.9, -.1], palm: [-.35, -.93, -.05], clav: [3, 6], fingers: HAND.fist } }), 'chest'), label: 'ramène le pied', ease: 'in' },
    { f: 19, pose: garde, label: 'garde', ease: 'out' },
  ],
}

// --- Plongeant (23/3/18) : le marteau lent. Il s'assoit, se grandit gant levé derrière la tête et tient deux images,
// puis tout son poids tombe : à l'impact le bras est presque tendu devant le menton adverse, l'épaule passée devant
// la tête, et le gant continue de descendre jusqu'au genou.
const plMonde = extend(vary(brut, {
  pelvis: { pos: [0, .78, .18], yaw: 14, pitch: 15, roll: 2 },
  chest: { twist: 30, bend: 22, lean: 6 },
  head: { yaw: 22, pitch: 0, roll: -4 },
  armR: { space: 'world', hand: [.02, 1.26, 1.06], elbow: [-.6, .6, -.1], palm: [.3, -.95, -.1], clav: [8, 12], fingers: HAND.fist },
  armL: { space: 'world', hand: [.46, .96, .18], elbow: [.6, -.2, -.8], palm: [-.9, -.3, 0], clav: [-2, -6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -8, heel: 64 },
}), 'R', .9)
const plTenue = vary(plMonde, { pelvis: { pos: [.004, .77, .195], yaw: 15, pitch: 16.5, roll: 2 }, chest: { twist: 31, bend: 24.5, lean: 6 } })
const plTraverse = vary(plMonde, { pelvis: { pos: [.01, .71, .24], yaw: 16, pitch: 22, roll: 3 }, chest: { twist: 31, bend: 36, lean: 6 }, head: { yaw: 26, pitch: 2, roll: -4 }, armR: { space: 'world', hand: [.06, .62, .9], elbow: [-.8, .3, -.3], palm: [.3, -.9, -.3], clav: [6, 12], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -4, heel: 72 } })
const plHanche = vary(plTraverse, { pelvis: { pos: [-.01, .78, .08], yaw: -14, pitch: 14, roll: 0 }, chest: { twist: 26, bend: 20, lean: 3 }, head: { yaw: 10, pitch: 4, roll: 0 },
  armR: { space: 'world', hand: [-.06, 1.08, .56], elbow: [-.7, -.7, -.2], palm: [.7, -.2, .3], clav: [0, 2], fingers: HAND.fist },
  armL: { space: 'world', hand: [.36, 1.02, .22], elbow: [.65, -.4, -.6], palm: [-.9, -.3, -.1], clav: [0, -3], fingers: HAND.fist }, legR: { ...brut.legR, yaw: -30, heel: 46 } })
export const plongeant: Move = {
  name: 'plongeant',
  data: { startup: 23, active: 3, recovery: 18, limb: 'armR', power: true, range: .6 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 4, a: 22 }, { nom: 'cri', de: 22, a: 32 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 6, pose: mAssis, label: 's\'assoit', ease: 'out' },
    { f: 16, pose: mLeve, label: 'se grandit, gant levé', ease: 'sine', shift: { armR: 1 } },
    { f: 18, pose: mLeve, label: 'suspendu' },
    { f: 20, pose: vary(between(mLeve, plMonde, { pelvis: .4, chest: .46 }), { armR: { space: 'world', hand: [-.33, 1.68, .08], elbow: [-.9, .2, -.5], palm: [.6, .5, .6], clav: [24, 0], fingers: HAND.fist },
      armL: { space: 'world', hand: [.32, 1.1, .36], elbow: [.6, -.6, -.4], palm: [-.9, -.2, -.25], clav: [2, 2], fingers: HAND.fist } }), label: 'tombe', ease: { armR: 'sine', pelvis: 'in', chest: 'in', head: 'in', armL: 'in', legL: 'in', legR: 'in' } },
    { f: 22, pose: vary(between(mLeve, plMonde, { pelvis: .8, chest: .8 }), { armR: { space: 'world', hand: [-.14, 1.54, .46], elbow: [-.8, .6, -.2], palm: [.5, -.5, .3], clav: [16, 8], fingers: HAND.fist },
      armL: { space: 'world', hand: [.42, 1.0, .24], elbow: [.6, -.3, -.7], palm: [-.9, -.3, -.07], clav: [-1, -4], fingers: HAND.fist } }), label: 'le gant part', ease: 'linear' },
    { f: 23, pose: plMonde, label: 'impact', ease: 'linear' },
    { f: 25, pose: plTenue, label: 'dépasse', ease: 'out' },
    { f: 31, pose: plTraverse, label: 'traverse', ease: 'out' },
    { f: 37, pose: plHanche, label: 'la hanche ramène', ease: 'sine' },
    { f: 44, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Riposte (8/4/30, projette) : après son esquive roulée, le gant avant remonte de la cuisse à la verticale, comme
// une pelle qui arrache. Les jambes poussent, les deux talons décollent à peine (il est lourd), le dos se cambre.
const rpArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .68, -.02], yaw: -48, pitch: 14, roll: 0 },
  chest: { twist: -4, bend: 24, lean: 2 },
  head: { yaw: -8, pitch: 4, roll: 0 },
  armL: { space: 'world', hand: [.32, .72, .26], elbow: [.7, -.3, -.6], palm: [-.5, .1, .8], clav: [-4, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.26, .98, .14], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [3, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const rpMonde = extend(vary(brut, {
  pelvis: { pos: [-.01, .91, .1], yaw: -72, pitch: -5, roll: 0 },
  chest: { twist: -12, bend: -6, lean: -3 },
  head: { yaw: -26, pitch: -14, roll: 4 },
  armL: { space: 'world', hand: [.06, 2.0, .44], elbow: [1, -.1, 0], palm: [-.5, .1, -.85], clav: [34, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.34, 1.08, -.1], elbow: [-.55, -.8, -.4], palm: [.85, -.1, .5], clav: [0, -6], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 30 },
  legR: { ...brut.legR, heel: 46 },
}), 'L', .99)
const rpImpact = attach(rpMonde, 'chest', 'R')
const rpDepasse = attach(vary(rpImpact, { pelvis: { pos: [-.01, .918, .1], yaw: -72.5, pitch: -5.2, roll: 0 }, chest: { twist: -12.5, bend: -6.5, lean: -3 }, head: { yaw: -26, pitch: -16, roll: 4 }, legL: { ...brut.legL, heel: 34 }, legR: { ...brut.legR, heel: 50 } }), 'chest', 'L')
export const riposte: Move = {
  name: 'riposte',
  data: { startup: 8, active: 4, recovery: 30, limb: 'armL', power: true, straight: .99 },
  visage: [{ nom: 'effort', de: 2, a: 7 }, { nom: 'cri', de: 7, a: 18 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: rpArme, label: 'se tasse', ease: 'sine', shift: { head: 1 } },
    { f: 6, pose: between(rpArme, rpImpact, { pelvis: .55, armL: .15, chest: .4, armR: .45 }), label: 'remonte', ease: { armL: 'sine', pelvis: 'in', chest: 'in', head: 'in', armR: 'linear', legL: 'in', legR: 'in' } },
    { f: 8, pose: rpImpact, label: 'impact', ease: 'linear' },
    { f: 12, pose: rpDepasse, label: 'dépasse', ease: 'sine' },
    { f: 17, pose: rpDepasse, label: 'traverse suspendue', ease: 'sine' },
    { f: 42, pose: garde, label: 'garde', ease: 'inOut', shift: { armL: 2, head: 1 } },
  ],
}

// --- Contre léger (7/3/14) : le piston au ventre. Même départ que son jab, mais il plie sur la jambe avant et le
// gant avant entre sous les côtes ; le gant arrière ne quitte pas le menton.
const clArme = attach(vary(brut, {
  pelvis: { pos: [-.03, .82, -.03], yaw: -48, pitch: 8, roll: 0 },
  chest: { twist: -4, bend: 17, lean: 2 },
  armL: { space: 'world', hand: [.24, 1.08, .32], elbow: [.7, -.7, -.3], palm: [-.9, -.1, -.3], clav: [2, -4], fingers: HAND.fist },
}), 'chest')
const clMonde = extend(vary(brut, {
  pelvis: { pos: [-.015, .76, .08], yaw: -58, pitch: 13, roll: 0 },
  chest: { twist: -10, bend: 24, lean: -3 },
  head: { yaw: -12, pitch: 6, roll: -2 },
  armL: { space: 'world', hand: [.06, 1.02, 1.0], elbow: [.55, -.8, 0], palm: [-.2, -1, 0], clav: [4, 10], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.24, 1.08, .2], elbow: [-.6, -.9, -.2], palm: [.9, -.1, .3], clav: [3, 0], fingers: HAND.fist },
  legR: { ...brut.legR, heel: 26 },
}), 'L', .99)
const clImpact = attach(clMonde, 'chest', 'R')
const clDepasse = vary(clImpact, { pelvis: { pos: [-.012, .755, .1], yaw: -59, pitch: 13.6, roll: 0 }, chest: { twist: -10.5, bend: 25, lean: -3 } })
const clTraverse = vary(clImpact, { pelvis: { pos: [-.008, .75, .15], yaw: -59, pitch: 15, roll: 0 }, chest: { twist: -10.5, bend: 27, lean: -4 }, head: { yaw: -15, pitch: 8, roll: -2 }, armL: { ...clMonde.armL, hand: [.06, 1.0, 1.1] }, legR: { ...brut.legR, heel: 34 } })
export const contreLeger: Move = {
  name: 'contre_leger',
  data: { startup: 7, active: 3, recovery: 14, limb: 'armL', range: .6, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 11 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: clArme, label: 'l\'épaule recule', ease: 'out' },
    { f: 7, pose: clImpact, label: 'impact', ease: { armL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 9, pose: clDepasse, label: 'dépasse', ease: 'out' },
    { f: 13, pose: clTraverse, label: 'traverse', ease: 'out' },
    { f: 24, pose: garde, label: 'garde', ease: 'inOut' },
  ],
}

// --- Contre lourd (11/3/22, projette) : de la famille de son uppercut, mais il est assis plus tôt et attend deux
// images sous la garde adverse avant que le sol le renvoie.
export const contreLourd: Move = {
  name: 'contre_lourd',
  data: { startup: 11, active: 3, recovery: 22, limb: 'armR', power: true, straight: .99 },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 2, a: 10 }, { nom: 'cri', de: 10, a: 20 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: vArme, label: 's\'assoit', ease: 'out', shift: { head: 1 } },
    { f: 7, pose: vary(vArme, { pelvis: { pos: [-.04, .61, -.025], yaw: -60, pitch: 16.5, roll: 0 } }), label: 'attend', ease: 'sine' },
    uppercut.keys[2], uppercut.keys[3], uppercut.keys[4], uppercut.keys[5], uppercut.keys[6], uppercut.keys[7],
  ],
}

// --- Balayage (8/3/15) : le pied arrière vient se poser sous lui, il tombe assis derrière ce talon, genou d'appui
// pointé vers l'avant, un gant au sol derrière, et la jambe avant fauche tendue au ras du sol. Le buste part en arrière,
// à l'opposé de la jambe. Le poids recule à peine : c'est le pied qui vient dessous. Le gant avant reste haut, il ne s'ouvre pas.
type S3 = [number, number, number]
const sPied = { ball: [-.24, 0, .27] as S3, yaw: -40, heel: 44, knee: [-.3, .8, .5] as S3 }
const sBas = (p: S3, yaw: number, pitch: number, roll: number) => ({ pos: p, yaw, pitch, roll })
const sGant = (h: S3, palm: S3, cl = -4, coude: S3 = [-.6, .1, -.8]) => ({ space: 'world' as const, hand: h, elbow: coude, palm, clav: [cl, -6] as [number, number], fingers: HAND.fist })
const sSol = sGant([-.14, .172, -.36], [.5, 0, .85], -6)
const sAvant = (h: S3) => ({ ...brut.armL, hand: h })
const sGenou: S3 = [.05, .5, 1]
const sLeve = attach(vary(brut, { pelvis: sBas([-.02, .77, -.01], -50, 2, 2), armL: sAvant([.22, 1.1, .42]), armR: sGant([-.26, 1.06, .06], [.9, -.2, .3], 2, [-.6, -.7, -.3]), legR: { ball: [-.26, .07, -.08], yaw: -50, heel: 30, knee: sPied.knee } }), 'chest')
const sCharge = attach(vary(brut, {
  pelvis: sBas([-.05, .64, .02], -44, -6, 6), chest: { twist: -10, bend: 6, lean: 0 },
  armL: sAvant([.24, .98, .4]), armR: sGant([-.34, .92, -.16], [.8, -.4, .3], 0, [-.6, -.4, -.6]),
  legR: { ...sPied, heel: 30 },
}), 'chest')
const sAssise = attach(vary(brut, {
  pelvis: sBas([-.08, .52, .05], -40, -22, 12), chest: { twist: -18, bend: -6, lean: 0 },
  head: { yaw: -10, pitch: -4, roll: 0 },
  armL: sAvant([.3, .86, .34]), armR: sGant([-.28, .58, -.34], [.6, -.5, .6]),
  legL: { ball: [.16, .3, .5], yaw: -8, heel: -10, knee: sGenou }, legR: { ...sPied, heel: 36 },
}), 'chest')
const sImpact = attach(vary(brut, {
  pelvis: sBas([-.09, .42, .09], -36, -40, 18), chest: { twist: -30, bend: -18, lean: 0 },
  head: { yaw: -14, pitch: -16, roll: 0 },
  armL: { space: 'world', hand: [.28, .82, .36], elbow: [.6, -.5, -.5], palm: [-.9, -.2, -.2], clav: [0, 4], fingers: HAND.fist },
  armR: sSol,
  legL: { ball: [.12, .14, .96], yaw: -8, heel: -25, knee: sGenou }, legR: sPied,
}), 'chest')
const sDepasse = vary(sImpact, { pelvis: sBas([-.088, .42, .09], -34, -41, 18) })
const sRepli = vary(sImpact, { pelvis: sBas([-.088, .42, .09], -35, -41, 18), legL: { ball: [.14, .21, .7], yaw: -8, heel: -12, knee: sGenou } })
const sPose = vary(sRepli, { pelvis: sBas([-.088, .423, .094], -36, -40, 18), legL: { ...brut.legL, knee: sGenou }, legR: { ...sPied, heel: 34 } })
const sRecule = attach(vary(brut, {
  pelvis: sBas([-.055, .57, .06], -44, -18, 9), chest: { twist: -12, bend: -2, lean: 0 },
  armL: sAvant([.3, .9, .36]), armR: sGant([-.32, .56, -.24], [.7, -.25, .55], -2),
  legL: { ...brut.legL, knee: sGenou }, legR: { ball: [-.25, .07, .02], yaw: -50, heel: 30, knee: sPied.knee },
}), 'chest')
const sArrive = attach(vary(brut, {
  pelvis: sBas([-.035, .74, .02], -50, 0, 2), chest: { twist: -8, bend: 10, lean: 0 },
  armL: sAvant([.23, 1.08, .42]), armR: sGant([-.3, .98, .06], [.8, -.3, .4], 2, [-.6, -.7, -.3]),
  legL: { ...brut.legL, knee: sGenou }, legR: { ...brut.legR, ball: [-.27, .02, -.38], knee: sPied.knee },
}), 'chest')
export const sweep: Move = {
  name: 'sweep',
  data: { startup: 8, active: 3, recovery: 15, limb: 'legL', straight: true },
  pivots: ['legR'], free: ['legL'], visage: [{ nom: 'effort', de: 3, a: 12 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 2, pose: sLeve, label: 'le pied arrière se décolle', ease: 'in', offBalance: true },
    { f: 4, pose: sCharge, label: 'il vient sous lui', ease: 'linear', offBalance: true },
    { f: 6, pose: sAssise, label: 'assis, la jambe part', ease: 'linear', offBalance: true },
    { f: 8, pose: sImpact, label: 'impact', ease: { legL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', armR: 'linear', legR: 'linear' }, offBalance: true },
    { f: 10, pose: sDepasse, label: 'dépasse', ease: 'out', offBalance: true },
    { f: 13, pose: sDepasse, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 16, pose: sRepli, label: 'repli', ease: 'in', offBalance: true },
    { f: 19, pose: sPose, label: 'le pied avant se repose', ease: { legL: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', armR: 'linear', legR: 'linear' }, offBalance: true },
    { f: 21, pose: sRecule, label: 'le pied arrière repart, le gant quitte le sol', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'linear', legR: 'in' }, offBalance: true },
    { f: 24, pose: sArrive, label: 'il se repose', ease: 'linear', offBalance: true },
    { f: 26, pose: garde, label: 'garde', ease: { armR: 'linear', pelvis: 'out', chest: 'out', head: 'out', armL: 'out', legL: 'out', legR: 'out' } },
  ],
}

// --- Gestes communs, écrits une fois pour tous les corps et construits ici sur sa garde : accroupi, blocages, saut,
// élans, course, coups en l'air. Provisoires tant qu'ils n'ont pas reçu sa manière propre.
export const { guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, backdash } = serie
export const dash = dashDe(brut)
export const run = courseDe(brut, { cycle: 36, appui: 9, lever: .4 })
export const { airDash, airHit, doubleJump } = airsDe(brut, serie.sautSommet, { jambeAr: { ball: [serie.sautSommet.legR.ball[0], .14, -.16], yaw: brut.legR.yaw + 10, heel: 40, knee: [-.4, .4, 1] }, choc: 0, cambre: .5, arme: .6, suit: .14, pousse: 1.4 })

// --- Coups en l'air. Tous partent du sommet de son saut et y reviennent : le moteur porte le corps. Il ne vole pas,
// il tombe : chaque coup est tout son poids qui descend derrière un gant ou un talon.
const sommet = serie.sautSommet
const enAir = (p: Partial<Pose>) => vary(brut, { legL: sommet.legL, legR: sommet.legR, ...p })
const traine = (y: number, z: number, heel = 44): Pose['legR'] => ({ ...sommet.legR, ball: [-.27, y, z], heel })

// Poing en l'air (4/6/8) : le direct du gant avant, court, piqué vers le bas. L'épaule avant tombe derrière le gant,
// le gant arrière ne quitte pas le menton.
const apArme = attach(enAir({
  pelvis: { pos: [-.02, .855, -.02], yaw: -56, pitch: 13, roll: 0 }, chest: { twist: -9, bend: 19, lean: 0 },
  armL: { ...brut.armL, hand: [.24, 1.12, .3] },
  legR: { ...traine(.37, -.26), yaw: -66, knee: [-.3, .4, 1] },
}), 'chest')
const apMonde = extend(enAir({
  pelvis: { pos: [-.02, .855, .03], yaw: -60, pitch: 20, roll: 0 }, chest: { twist: -10, bend: 22, lean: 0 },
  head: { yaw: -20, pitch: 12, roll: 0 },
  armR: sommet.armR,
  armL: { space: 'world', hand: [.06, .98, 1.0], elbow: [.55, -.8, 0], palm: [-.25, -1, 0], clav: [2, 12], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.2, .46, .24] }, legR: { ...traine(.34, -.36), yaw: -84, knee: [-.2, .4, 1] },
}), 'L', .99)
const apImpact = attach(apMonde, 'chest', 'R')
const apDepasse = vary(apImpact, { pelvis: { pos: [-.02, .855, .05], yaw: -62, pitch: 22, roll: 0 }, chest: { twist: -11, bend: 23, lean: 0 }, legR: { ...traine(.35, -.39), yaw: -86, knee: [-.2, .4, 1] } })
export const airPunch: Move = {
  name: 'air_punch', air: true,
  data: { startup: 4, active: 6, recovery: 8, limb: 'armL', straight: true },
  visage: [{ nom: 'effort', de: 2, a: 9 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 2, pose: apArme, label: 'élan', ease: 'out' },
    { f: 4, pose: apImpact, label: 'impact', ease: { armL: 'whip', pelvis: lead(1.4), chest: lead(1.3), head: 'linear', armR: 'linear', legL: 'linear', legR: 'linear' } },
    { f: 6, pose: apDepasse, label: 'dépasse', ease: 'out' },
    { f: 9, pose: attach(apDepasse, 'chest', 'L'), label: 'tenue', ease: 'sine' },
    { f: 18, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Pied en l'air (6/7/10) : pas un coup de pied de danseur, un écrasement. Le genou avant monte, puis le talon descend
// droit devant lui avec tout le poids, gants serrés, buste à peine en arrière.
const akArme = attach(enAir({
  pelvis: { pos: [-.02, .855, -.03], yaw: -52, pitch: 2, roll: 0 }, chest: { twist: -6, bend: 16, lean: 0 },
  armL: { ...brut.armL, hand: [.3, 1.2, .2] },
  legL: { ball: [.2, .5, .34], yaw: -30, heel: 10, knee: [.1, .8, .8] }, legR: { ...traine(.38, -.2, 36), yaw: -54, knee: [-.3, .4, 1] },
}), 'chest')
const akImpact = attach(enAir({
  pelvis: { pos: [-.02, .855, .04], yaw: -42, pitch: -14, roll: 0 }, chest: { twist: 4, bend: 6, lean: 0 },
  head: { yaw: -6, pitch: 14, roll: 0 },
  armL: { ...brut.armL, hand: [.32, 1.14, .24] },
  legL: { ball: [.1, .34, .74], yaw: -20, heel: -24, knee: [.05, .6, 1] }, legR: { ...traine(.4, -.18, 34), yaw: -48, knee: [-.3, .4, 1] },
}), 'chest')
const akDepasse = vary(akImpact, { pelvis: { pos: [-.02, .855, .06], yaw: -40, pitch: -16, roll: 0 } })
export const airKick: Move = {
  name: 'air_kick', air: true,
  data: { startup: 6, active: 7, recovery: 10, limb: 'legL', straight: true },
  visage: [{ nom: 'effort', de: 3, a: 12 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 3, pose: akArme, label: 'genou monté', ease: 'sine' },
    { f: 6, pose: akImpact, label: 'impact', ease: { legL: 'in', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' } },
    { f: 9, pose: akDepasse, label: 'dépasse', ease: 'out' },
    { f: 12, pose: akDepasse, label: 'tenue', ease: 'sine' },
    { f: 23, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Montant en l'air (6/6/12) : il se tasse sous lui-même, puis le gant arrière monte droit au-dessus de sa tête,
// tout le dos derrière, jambe arrière allongée vers le bas.
const auArme = attach(enAir({
  pelvis: { pos: [-.02, .855, -.02], yaw: -60, pitch: 14, roll: 0 }, chest: { twist: -14, bend: 17, lean: 0 },
  head: { yaw: -12, pitch: 14, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.14, .36] },
  armR: { ...sommet.armR, hand: [-.17, -.07, .1], clav: [0, -4] },
  legL: { ...sommet.legL, ball: [.2, .44, .28] }, legR: { ...traine(.37, -.16), yaw: -54 },
}), 'chest')
const auMonde = extend(enAir({
  pelvis: { pos: [-.02, .855, .03], yaw: -40, pitch: -6, roll: 0 }, chest: { twist: 12, bend: 2, lean: 0 },
  head: { yaw: 14, pitch: -2, roll: 0 },
  armL: { space: 'world', hand: [.3, 1.0, .2], elbow: [.6, -.5, -.6], palm: [-.9, -.3, -.3], clav: [0, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.06, 1.97, .34], elbow: [-.6, -.2, .6], palm: [.6, 0, .8], clav: [16, 6], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.2, .44, .36], knee: [.2, .8, 1] }, legR: traine(.26, -.24),
}), 'R', .99)
const auImpact = attach(auMonde, 'chest', 'L')
const auTenue = vary(auImpact, { pelvis: { pos: [-.02, .855, .035], yaw: -39, pitch: -7, roll: 0 } })
export const airUppercut: Move = {
  name: 'air_uppercut', air: true,
  data: { startup: 6, active: 6, recovery: 12, limb: 'armR', power: true, straight: .99 },
  visage: [{ nom: 'cri', de: 4, a: 12 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 3, pose: auArme, label: 'tassé', ease: 'out' },
    { f: 6, pose: auImpact, label: 'impact', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armR: 'in', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 11, pose: auTenue, label: 'tenue', ease: 'out' },
    { f: 24, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// Plongeant en l'air (9/7/14) : son marteau, en tombant. Le gant arrière monte au-dessus de la tête, dos ouvert,
// puis tout le corps se casse en deux et l'abat devant lui. Le gant avant est ramené contre le ventre.
const asArme = attach(enAir({
  pelvis: { pos: [-.02, .855, .0], yaw: -48, pitch: -8, roll: 0 }, chest: { twist: -2, bend: 2, lean: 0 },
  head: { yaw: 0, pitch: 6, roll: 0 },
  armL: { ...brut.armL, hand: [.24, 1.14, .34] },
  armR: { space: 'world', hand: [-.26, 1.66, .08], elbow: [-.9, .1, .3], palm: [.3, .3, 1], clav: [14, 0], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.2, .36, .24] }, legR: traine(.32, -.24),
}), 'chest')
const asMonde = extend(enAir({
  pelvis: { pos: [-.02, .855, -.03], yaw: -16, pitch: 14, roll: 0 }, chest: { twist: 20, bend: 24, lean: 0 },
  head: { yaw: 14, pitch: 0, roll: 0 },
  armL: { space: 'world', hand: [.28, .92, .2], elbow: [.6, -.4, -.7], palm: [-.9, -.3, -.3], clav: [0, -6], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.04, .95, .82], elbow: [-.7, .3, -.3], palm: [.4, -.9, .2], clav: [-2, 12], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.2, .27, .08], heel: 30, yaw: 4 }, legR: { ...traine(.34, -.3), yaw: -18 },
}), 'R', .98)
const asImpact = attach(asMonde, 'chest', 'L')
const asTombe = attach(enAir({
  pelvis: { pos: [-.02, .855, -.015], yaw: -32, pitch: 3, roll: 0 }, chest: { twist: 9, bend: 13, lean: 0 },
  head: { yaw: 7, pitch: 3, roll: 0 },
  armL: { space: 'world', hand: [.26, 1.02, .28], elbow: [.6, -.5, -.6], palm: [-.9, -.3, -.3], clav: [0, -2], fingers: HAND.fist },
  armR: { space: 'world', hand: [-.2, 1.62, .34], elbow: [-.9, .2, 0], palm: [.4, -.3, .9], clav: [12, 6], fingers: HAND.fist },
  legL: { ...sommet.legL, ball: [.2, .31, .16], heel: 25, yaw: -2 }, legR: { ...traine(.33, -.27), yaw: -32 },
}), 'chest')
const asDepasse = vary(asImpact, { pelvis: { pos: [-.02, .855, -.035], yaw: -15, pitch: 15, roll: 0 }, chest: { twist: 21, bend: 26, lean: 0 } })
export const airSmash: Move = {
  name: 'air_smash', air: true,
  data: { startup: 9, active: 7, recovery: 14, limb: 'armR', power: true, straight: true },
  visage: [{ nom: 'cri', de: 6, a: 16 }],
  keys: [
    { f: 0, pose: sommet, label: 'sommet' },
    { f: 5, pose: asArme, label: 'armé', ease: 'sine' },
    { f: 7, pose: asTombe, label: 'tombe', ease: 'in' },
    { f: 9, pose: asImpact, label: 'impact', ease: { pelvis: 'linear', chest: 'linear', head: 'linear', armR: 'in', armL: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 12, pose: asDepasse, label: 'dépasse', ease: 'out' },
    { f: 15, pose: attach(asDepasse, 'chest'), label: 'tenue', ease: 'sine' },
    { f: 30, pose: sommet, label: 'sommet', ease: 'sine' },
  ],
}

// --- Prise. Avec des gants il n'agrippe rien : il croche. Le gant avant passe derrière la nuque, le gant arrière
// bloque l'épaule, il ramène la tête de l'adversaire contre sa poitrine en se tassant, puis le repousse des deux
// gants de tout son poids et le couche. `prise` est la tentative (5 images, 3 actives, puis le raté) ;
// `prise_tient` suit dès que les gants se ferment (34 images, l'adversaire à 0,72 m).
type V3 = [number, number, number]
const pGants = (g: V3, d: V3): Partial<Pose> => ({
  armL: { space: 'world', hand: g, elbow: [.7, -.6, -.3], palm: [-.8, -.5, .2], clav: [1, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: d, elbow: [-.7, -.6, -.3], palm: [.8, -.5, .2], clav: [1, 0], fingers: HAND.fist },
})
const pElan = attach(vary(brut, {
  pelvis: { pos: [-.02, .84, -.01], yaw: -46, pitch: 8, roll: 0 }, chest: { twist: -4, bend: 15, lean: 0 },
  ...pGants([.3, 1.34, .56], [-.36, 1.26, .22]),
}), 'chest')
const pSaisie = attach(vary(brut, {
  pelvis: { pos: [-.01, .82, .1], yaw: -26, pitch: 11, roll: 0 }, chest: { twist: 8, bend: 18, lean: 0 },
  head: { yaw: 6, pitch: 8, roll: 0 },
  ...pGants([.12, 1.42, .76], [-.2, 1.34, .58]),
  legR: { ...brut.legR, heel: 30 },
}), 'chest')
const pRate = attach(vary(brut, {
  pelvis: { pos: [0, .78, .15], yaw: -22, pitch: 18, roll: 0 }, chest: { twist: 10, bend: 24, lean: 0 },
  head: { yaw: 6, pitch: 0, roll: 0 },
  ...pGants([.08, 1.12, .62], [-.14, 1.1, .5]),
  legR: { ...brut.legR, heel: 38 },
}), 'chest')
const pRevient = attach(vary(brut, {
  pelvis: { pos: [-.02, .84, .04], yaw: -42, pitch: 9, roll: 0 }, chest: { twist: -2, bend: 17, lean: 0 },
  ...pGants([.2, 1.12, .46], [-.22, 1.1, .2]),
  legR: { ...brut.legR, heel: 20 },
}), 'chest')
export const prise: Move = {
  name: 'prise', pivots: ['legR'],
  visage: [{ nom: 'effort', de: 3, a: 14 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: pElan, label: 'ouvre', ease: 'out' },
    { f: 5, pose: pSaisie, label: 'saisie', ease: 'sine' },
    { f: 8, pose: pSaisie, label: 'tenue' },
    { f: 14, pose: pRate, label: 'raté', ease: 'sine' },
    { f: 22, pose: pRevient, label: 'se reprend', ease: 'sine' },
    { f: 32, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
const ptTire0 = vary(brut, {
  pelvis: { pos: [-.02, .8, 0], yaw: -22, pitch: 8, roll: 0 }, chest: { twist: 6, bend: 14, lean: 0 },
  head: { yaw: 0, pitch: 10, roll: 0 },
  ...pGants([.1, 1.26, .58], [-.26, 1.24, .42]),
  legR: { ...brut.legR, heel: 18 },
})
const ptAgrippe = attach(agripper(ptTire0, 3, { large: .18, retrait: .35, ecart: 1.05, seule: true }), 'chest')
const ptTire = attach(agripper(ptTire0, 5, { large: .18, retrait: .35, ecart: 1.05, seule: true }), 'chest')
const ptTasse = attach(agripper(vary(brut, {
  pelvis: { pos: [-.03, .75, -.03], yaw: -24, pitch: 9, roll: 0 }, chest: { twist: 6, bend: 18, lean: 0 },
  head: { yaw: -6, pitch: 12, roll: 0 },
  ...pGants([.1, 1.16, .52], [-.28, 1.14, .34]),
  legR: { ...brut.legR, heel: 6 },
}), 9, { large: .18, retrait: .35, ecart: 1.05, seule: true }), 'chest')
const ptPousse = attach(vary(brut, {
  pelvis: { pos: [0, .78, .2], yaw: -22, pitch: 16, roll: 0 }, chest: { twist: 10, bend: 19, lean: 0 },
  head: { yaw: 8, pitch: 2, roll: 0 },
  ...pGants([.16, 1.18, .84], [-.18, 1.16, .74]),
  legR: { ...brut.legR, yaw: -36, heel: 52 },
}), 'chest')
const ptSuit = attach(vary(brut, {
  pelvis: { pos: [.005, .77, .23], yaw: -20, pitch: 18, roll: 0 }, chest: { twist: 11, bend: 21, lean: 0 },
  head: { yaw: 8, pitch: 0, roll: 0 },
  ...pGants([.17, 1.14, .88], [-.17, 1.12, .78]),
  legR: { ...brut.legR, yaw: -36, heel: 56 },
}), 'chest')
const ptRedresse = attach(vary(brut, {
  pelvis: { pos: [-.01, .83, .06], yaw: -40, pitch: 9, roll: 0 }, chest: { twist: 0, bend: 16, lean: 0 },
  ...pGants([.2, 1.14, .5], [-.22, 1.12, .22]),
  legR: { ...brut.legR, yaw: -48, heel: 22 },
}), 'chest')
export const priseTient: Move = {
  name: 'prise_tient', pivots: ['legR'],
  visage: [{ nom: 'effort', de: 0, a: 12 }, { nom: 'cri', de: 12, a: 22 }],
  keys: [
    { f: 0, pose: pSaisie, label: 'saisie' },
    { f: 3, pose: ptAgrippe, label: 'agrippe', ease: 'sine' },
    { f: 5, pose: ptTire, label: 'tire', ease: 'sine' },
    { f: 9, pose: ptTasse, label: 'se tasse', ease: 'sine' },
    { f: 14, pose: ptPousse, label: 'jette', ease: 'sine' },
    { f: 18, pose: ptSuit, label: 'accompagne', ease: 'out' },
    { f: 22, pose: ptSuit, label: 'tenue' },
    { f: 28, pose: ptRedresse, label: 'se redresse', ease: 'sine' },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
export const priseSubi = subiDe(brut, tHaut, { mains: [[.25, 1.22, .34], [-.36, 1.18, .22]], debat: 2, plie: 26, vrille: -2, ecarte: .3, uneMain: true })
// Prise dans le dos : mêmes poses, tenues pendant le demi-tour que donne le moteur (14 images) ; il piétine pour
// tourner avec l'autre, puis jette plus tard. Clés : « retourné » (fin du demi-tour), « jette ».
const leve = (p: Pose, c: 'legL' | 'legR'): Pose => ({ ...p, [c]: { ...p[c], ball: [p[c].ball[0], p[c].ball[1] + .06, p[c].ball[2]] } })
export const priseDos: Move = {
  name: 'prise_dos', free: ['legL', 'legR'],
  visage: [{ nom: 'effort', de: 0, a: 19 }, { nom: 'cri', de: 19, a: 28 }],
  keys: [
    { f: 0, pose: pSaisie, label: 'saisie' },
    { f: 3, pose: ptAgrippe, label: 'agrippe', ease: 'sine' },
    { f: 6, pose: leve(ptTire, 'legL'), label: 'tourne', ease: 'sine' },
    { f: 9, pose: ptTire, label: 'tire', ease: 'sine' },
    { f: 12, pose: leve(ptTire, 'legR'), label: 'tourne encore', ease: 'sine' },
    { f: 14, pose: ptTire, label: 'retourné', ease: 'sine' },
    { f: 17, pose: ptTasse, label: 'se ramasse', ease: 'sine' },
    { f: 21, pose: ptPousse, label: 'jette', ease: 'sine' },
    { f: 24, pose: ptSuit, label: 'accompagne', ease: 'out' },
    { f: 27, pose: ptSuit, label: 'tenue' },
    { f: 31, pose: ptRedresse, label: 'se redresse', ease: 'sine' },
    { f: 34, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
export const priseDosSubi = subiDe(brut, tHaut, { mains: [[.25, 1.22, .34], [-.36, 1.18, .22]], debat: 2, plie: 26, vrille: -2, ecarte: .3, uneMain: true, dos: true })

export const echappee = echappeeDe(brut)

// --- Gestes de l'ombre. Pieds plantés, tout est dans le dos et les épaules : le moteur dessine la bête autour.
const oGants = (g: V3, d: V3, o: { coudeG?: V3, coudeD?: V3, paumeG?: V3, paumeD?: V3 } = {}): Partial<Pose> => ({
  armL: { space: 'world', hand: g, elbow: o.coudeG ?? [.7, -.6, -.3], palm: o.paumeG ?? [-.8, -.5, .2], clav: [1, 2], fingers: HAND.fist },
  armR: { space: 'world', hand: d, elbow: o.coudeD ?? [-.7, -.6, -.3], palm: o.paumeD ?? [.8, -.5, .2], clav: [1, 0], fingers: HAND.fist },
})
// Rupture (24) : frappé, il rentre la tête et serre les gants contre lui, puis se redresse d'un bloc, coudes
// écartés, gants à hauteur de tête, poitrine en avant : un aboiement de tout le corps. Il tient, puis se referme.
const ruSerre = attach(vary(brut, {
  pelvis: { pos: [-.02, .79, -.02], yaw: -54, pitch: 12, roll: 0 }, chest: { twist: -9, bend: 26, lean: 0 },
  head: { yaw: -2, pitch: 22, roll: 0 },
  ...oGants([.2, 1.06, .32], [-.24, 1.04, .1]),
}), 'chest')
const ruOuvre = attach(vary(brut, {
  pelvis: { pos: [-.02, .87, .02], yaw: -56, pitch: -6, roll: 0 }, chest: { twist: -6, bend: -8, lean: 0 },
  head: { yaw: -4, pitch: -10, roll: 0 },
  ...oGants([.34, 1.56, .46], [-.44, 1.56, -.26], { coudeG: [.8, -.6, .2], coudeD: [-.8, -.6, -.2], paumeG: [-.5, .1, -.9], paumeD: [.5, .1, .9] }),
  legL: { ...brut.legL, heel: 8 }, legR: { ...brut.legR, heel: 24 },
}), 'chest')
const ruTient = vary(ruOuvre, { pelvis: { pos: [-.02, .875, .025], yaw: -56, pitch: -7, roll: 0 }, chest: { twist: -6, bend: -10, lean: 0 } })
const ruRevient = attach(vary(brut, {
  pelvis: { pos: [-.02, .86, .01], yaw: -54, pitch: 2, roll: 0 }, chest: { twist: -7, bend: 6, lean: 0 },
  head: { yaw: -3, pitch: 4, roll: 0 },
  ...oGants([.28, 1.36, .44], [-.32, 1.34, -.04]),
  legR: { ...brut.legR, heel: 16 },
}), 'chest')
export const rupture: Move = {
  name: 'rupture',
  visage: [{ nom: 'douleur', de: 0, a: 4 }, { nom: 'cri', de: 4, a: 16 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: ruSerre, label: 'se ramasse', ease: 'out' },
    { f: 8, pose: ruOuvre, label: 'explose', ease: 'sine', shift: { head: 1 } },
    { f: 14, pose: ruTient, label: 'tenue', ease: 'out' },
    { f: 19, pose: ruRevient, label: 'se referme', ease: 'sine' },
    { f: 24, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// SHIFT (30) : la bête prend son corps. Il est tiré vers le haut par la poitrine, tête renversée, gants qui
// pendent ; puis il retombe très bas, dos rond, gants presque au sol comme sur ses pattes avant, et se redresse.
const shPrise = attach(vary(brut, {
  pelvis: { pos: [-.02, .91, .02], yaw: -56, pitch: -12, roll: 0 }, chest: { twist: -6, bend: -14, lean: 0 },
  head: { yaw: -4, pitch: -22, roll: 4 },
  ...oGants([.32, 1.04, .44], [-.38, 1.06, .04], { coudeD: [-.8, -.3, -.5], paumeG: [-.9, 0, .3], paumeD: [.9, 0, .3] }),
  legL: { ...brut.legL, heel: 30 }, legR: { ...brut.legR, heel: 44 },
}), 'chest')
const shVoute = attach(vary(brut, {
  pelvis: { pos: [-.02, .7, .0], yaw: -48, pitch: 16, roll: 0 }, chest: { twist: -6, bend: 34, lean: 0 },
  head: { yaw: -2, pitch: 14, roll: 0 },
  ...oGants([.26, .76, .5], [-.3, .76, .22], { coudeD: [-.8, -.3, -.5], paumeG: [-.6, -.7, .3], paumeD: [.9, -.2, .3] }),
  legR: { ...brut.legR, heel: 10 },
}), 'chest')
const shTient = vary(shVoute, { pelvis: { pos: [-.02, .695, .005], yaw: -48, pitch: 17, roll: 0 }, chest: { twist: -6, bend: 36, lean: 0 } })
export const shift: Move = {
  name: 'shift',
  visage: [{ nom: 'douleur', de: 2, a: 12 }, { nom: 'cri', de: 12, a: 24 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 7, pose: shPrise, label: 'pris par la bête', ease: 'out', shift: { armL: 2, armR: 3 } },
    { f: 10, pose: shPrise, label: 'suspendu' },
    { f: 16, pose: shVoute, label: 'retombe voûté', ease: 'sine', shift: { head: 1 } },
    { f: 22, pose: shTient, label: 'tenue', ease: 'out' },
    { f: 30, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// Volte (12) : il coupe son coup d'un coup d'épaule. Le dos plonge, les gants reviennent au menton, il ressort.
const voPlonge = attach(vary(brut, {
  pelvis: { pos: [-.03, .74, -.04], yaw: -62, pitch: 14, roll: -3 }, chest: { twist: -14, bend: 28, lean: 0 },
  head: { yaw: -16, pitch: 14, roll: 0 },
  ...oGants([.2, 1.02, .34], [-.26, 1.0, .08]),
  legL: { ...brut.legL, heel: 10 },
}), 'chest')
const voSort = attach(vary(brut, {
  pelvis: { pos: [-.02, .83, -.02], yaw: -55, pitch: 8, roll: 0 }, chest: { twist: -10, bend: 17, lean: 0 },
}), 'chest')
export const volte: Move = {
  name: 'volte',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 4, pose: voPlonge, label: 'se dérobe', ease: 'out', shift: { head: 1 } },
    { f: 8, pose: voSort, label: 'ressort', ease: 'sine' },
    { f: 12, pose: garde, label: 'garde', ease: 'sine' },
  ],
}
// Ordre (12) : un coup de menton et le gant avant qui désigne, bas, comme on lâche un chien.
const orArme = attach(vary(brut, {
  pelvis: { pos: [-.02, .855, -.01], yaw: -54, pitch: 5, roll: 0 }, chest: { twist: -10, bend: 12, lean: 0 },
  head: { yaw: -2, pitch: 2, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.2, .36] },
}), 'chest')
const orDonne = attach(vary(brut, {
  pelvis: { pos: [-.02, .85, .03], yaw: -48, pitch: 8, roll: 0 }, chest: { twist: -3, bend: 16, lean: 0 },
  head: { yaw: 0, pitch: 20, roll: 0 },
  armL: { ...brut.armL, hand: [.22, 1.08, .64], elbow: [.6, -.7, -.2], palm: [-.6, -.8, .1] },
}), 'chest')
export const ordre: Move = {
  name: 'ordre',
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 3, pose: orArme, label: 'arme', ease: 'out' },
    { f: 6, pose: orDonne, label: 'ordre', ease: 'sine' },
    { f: 8, pose: orDonne, label: 'tenue' },
    { f: 12, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Percée (14/4/22) : la charge. Il se tasse sur la jambe arrière, gant avant en bouclier devant le visage,
// puis entre d'un grand pas lourd et enfonce le gant arrière dans le ventre, épaule derrière, dos rond.
const PP: V3 = [.2, 0, .62]
const pcArme = attach(vary(brut, {
  pelvis: { pos: [-.04, .76, -.08], yaw: -64, pitch: 12, roll: -2 },
  chest: { twist: -14, bend: 22, lean: 0 },
  head: { yaw: -20, pitch: 14, roll: 0 },
  armR: { space: 'world', hand: [-.34, .92, -.26], elbow: [-.6, -.3, -.8], palm: [.9, -.3, .2], clav: [-2, -6], fingers: HAND.fist },
  armL: { space: 'world', hand: [.16, 1.26, .4], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [5, 4], fingers: HAND.fist },
  legL: { ...brut.legL, heel: 20 },
  legR: { ...brut.legR, yaw: -70, heel: 0 },
}), 'chest')
const pcMonde = extend(vary(brut, {
  pelvis: { pos: [0, .76, .2], yaw: 6, pitch: 20, roll: 0 },
  chest: { twist: 24, bend: 26, lean: 0 },
  head: { yaw: 22, pitch: -6, roll: 0 },
  armR: { space: 'world', hand: [.02, 1.02, 1.1], elbow: [-.6, -.7, 0], palm: [.2, -1, 0], clav: [4, 10], fingers: HAND.fist },
  armL: { space: 'world', hand: [.34, 1.1, .3], elbow: [.7, -.6, -.4], palm: [-.9, -.2, -.2], clav: [0, -4], fingers: HAND.fist },
  legL: { ...brut.legL, ball: PP },
  legR: { ...brut.legR, yaw: -10, heel: 62 },
}), 'R', .99)
const pcImpact = attach(pcMonde, 'chest', 'L')
const pcDepasse = vary(pcImpact, { pelvis: { pos: [.01, .75, .25], yaw: 7, pitch: 21, roll: 0 }, chest: { twist: 23, bend: 28, lean: 0 }, head: { yaw: 26, pitch: -5, roll: 0 } })
const pcTenue = attach(vary(pcImpact, { pelvis: { pos: [.004, .755, .225], yaw: 6, pitch: 20.5, roll: 0 } }), 'chest', 'R')
const pcRetour = attach(vary(brut, { pelvis: { pos: [-.02, .81, .1], yaw: -28, pitch: 9, roll: 0 }, chest: { twist: -2, bend: 18, lean: 0 }, legL: { ...brut.legL, ball: [.2, .05, .52], heel: 10 } }), 'chest')
export const percee: Move = {
  name: 'percee',
  data: { startup: 14, active: 4, recovery: 22, limb: 'armR', power: true, range: .8, straight: true },
  pivots: ['legR'], visage: [{ nom: 'effort', de: 3, a: 12 }, { nom: 'cri', de: 12, a: 24 }],
  keys: [
    { f: 0, pose: garde, label: 'garde' },
    { f: 5, pose: pcArme, label: 'se tasse', ease: 'out' },
    { f: 8, pose: vary(pcArme, { pelvis: { pos: [-.045, .75, -.09], yaw: -66, pitch: 13, roll: -2 } }), label: 'tassé', ease: 'sine' },
    { f: 10, pose: vary(between(pcArme, pcImpact, { pelvis: .3, armR: 0, chest: .18, armL: .3 }), { legL: { ...brut.legL, ball: [.2, .05, .48], heel: 12 } }), label: 'le pied part', ease: 'in', offBalance: true },
    { f: 12, pose: vary(between(pcArme, pcImpact, { pelvis: .66, armR: 0, chest: .5, armL: .65 }), { legL: { ...brut.legL, ball: PP } }), label: 'pas', ease: { armR: 'sine', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'linear', legL: 'in', legR: 'linear' } },
    { f: 14, pose: pcImpact, label: 'impact', ease: { armR: 'in', pelvis: 'linear', chest: 'linear', head: 'linear', armL: 'sine', legL: 'linear', legR: 'linear' } },
    { f: 16, pose: pcDepasse, label: 'dépasse', ease: 'out' },
    { f: 22, pose: pcTenue, label: 'tenue', ease: 'sine', offBalance: true },
    { f: 24, pose: vary(pcTenue, { legL: { ...pcTenue.legL, ball: [PP[0], .03, PP[2]] } }), label: 'décolle', ease: 'sine', offBalance: true },
    { f: 31, pose: pcRetour, label: 'ramène le pied', ease: 'sine', offBalance: true },
    { f: 37, pose: attach(vary(brut, { legL: { ...brut.legL, ball: [.2, .025, .38] } }), 'chest'), label: 'pose le pied', ease: 'sine', offBalance: true },
    { f: 40, pose: garde, label: 'garde', ease: 'sine' },
  ],
}

// --- Charge tenue du coup lourd (boucle de 16 images, clip `kick_tenue`). Tant que le bouton reste enfoncé, il
// ne se fige pas sur son armé : il s'enfonce encore, le gant arrière recule et tremble, puis il remonte d'un
// souffle. Elle part de la clé « s'assoit » du coup lourd et y revient, écarts de 2 à 3 cm pour que la reprise
// du coup soit propre à n'importe quelle image.
const ctSerre = attach(vary(brut, {
  pelvis: { pos: [-.055, .722, -.115], yaw: -62, pitch: 11, roll: -2 },
  chest: { twist: -17, bend: 22, lean: 5 },
  head: { yaw: -15, pitch: 11, roll: 2 },
  armR: { space: 'world', hand: [-.36, .83, -.25], elbow: [-.5, -.1, -.9], palm: [.6, .3, .7], clav: [-2, -10], fingers: HAND.fist },
  armL: { space: 'world', hand: [.22, 1.15, .35], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [5, 6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -68, heel: 0 },
}), 'chest')
const ctSouffle = attach(vary(brut, {
  pelvis: { pos: [-.05, .748, -.095], yaw: -59, pitch: 9, roll: -2 },
  chest: { twist: -13, bend: 18, lean: 5 },
  head: { yaw: -13, pitch: 9, roll: 2 },
  armR: { space: 'world', hand: [-.335, .85, -.21], elbow: [-.5, -.1, -.9], palm: [.6, .3, .7], clav: [1, -7], fingers: HAND.fist },
  armL: { space: 'world', hand: [.22, 1.17, .365], elbow: [.6, -.8, -.1], palm: [-.9, -.1, -.3], clav: [5, 6], fingers: HAND.fist },
  legR: { ...brut.legR, yaw: -68, heel: 0 },
}), 'chest')
export const kickTenue: Move = {
  name: 'kick_tenue', loop: true,
  visage: [{ nom: 'effort', de: 0, a: 16 }],
  keys: [
    { f: 0, pose: fArme, label: 'armé' },
    { f: 6, pose: ctSerre, label: 'serre', ease: 'flow', shift: { head: 1, armR: 1 } },
    { f: 11, pose: ctSouffle, label: 'souffle', ease: 'flow', shift: { head: 1, armR: 1 } },
    { f: 16, pose: fArme, label: 'armé', ease: 'flow' },
  ],
}

// --- Roulade arrière au relevé : voir roulade.ts.
export const roulade = rouladeDe(garde, { ouvre: .14, haut: .17, jambe13: [-.3, -.3, .7], jambe15: [.2, -.05, .6] })
