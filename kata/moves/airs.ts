// Les gestes aériens, pour le combat vertical. Tous sur place (le jeu porte le corps), tous partent de la pose
// « sommet » du saut du combattant ; les coups y reviennent. Écrits en écarts par rapport à cette pose, pour
// servir aux quatre corps.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, extend, vary, within } from '../src/kit.ts'
import { late, lead, type Move } from '../src/motion.ts'

type V3 = [number, number, number]
export type Airs = {
  ouvreTouche?: number     // jambes plus écartées quand elle est touchée en l'air (m, par jambe)
  jambeAr?: Pose['legR']   // jambe arrière dépliée de départ, si le sommet la tient repliée
  groupe?: number     // montée des pieds quand elle se groupe (m) : moins pour des cuisses courtes ou épaisses
  cambre?: number     // part de la cambrure (0 à 1) : un buste épais se cambre moins
  ecart?: number      // écartement des jambes en plus (m), pour des cuisses épaisses
  fouet?: number      // sécheresse du départ du poing montant (1 = régulier) : moins pour un bras lourd
  plonge?: number     // hauteur en plus du poing plongeant à l'impact (m), pour qu'il reste lisible devant un corps large
  choc?: number       // part du jeté des jambes vers l'avant quand le corps est touché (0 à 1) : cuisses épaisses
  replie?: number     // part du repli du poing avant pendant le coup plongeant (0 à 1)
  arme?: number       // part de la descente du poing à l'armé du coup montant (0 à 1) : moins pour un bras lourd
  allonge?: number    // part de l'allongement des jambes vers l'arrière dans l'élan (0 à 1)
  jette?: number      // part du jeté des bras quand le corps est touché en l'air (0 à 1) : moins pour des épaules larges
  suit?: number       // recul des mains avec le buste quand le corps est touché en l'air (m) : pour un buste qui part loin en arrière
  pousse?: number     // part de l'avancée des poings dans l'élan en l'air (0 à 1) : moins pour des bras lourds
  tire?: number       // part du tiré des bras vers l'arrière à l'appel du double saut (0 à 1) : moins pour une garde aux mains éloignées
}

export function airsDe(brut: Pose, sommet: Pose, o: Airs = {}) {
  const { groupe = .04, cambre = 1, allonge = 1, ecart = 0, fouet = 1.4, plonge = 0, choc = 1, replie = 0, arme = 1, tire = 1, jette = 1, suit = 0, pousse = 1 } = o
  const [px, py, pz] = sommet.pelvis.pos, Y = sommet.pelvis.yaw, T = brut.chest.twist, B = brut.chest.bend, HP = brut.head.pitch
  const L = sommet.legL, R = sommet.legR
  const pv = (dz: number, dyaw: number, pitch: number): Pose['pelvis'] => ({ pos: [px, py, pz + dz], yaw: Y + dyaw, pitch, roll: 0 })
  const jL = (dy: number, dz: number, more: Partial<Pose['legL']> = {}): Pose['legL'] => ({ ...L, ball: [L.ball[0] + ecart, L.ball[1] + dy, L.ball[2] + dz], ...more })
  const jR = (dy: number, dz: number, more: Partial<Pose['legR']> = {}): Pose['legR'] => ({ ...R, ball: [R.ball[0] - ecart, R.ball[1] + dy, R.ball[2] + dz], ...more })
  // Jambe arrière dépliée (ruée, touchée) quand le sommet du saut la tient repliée sous le corps
  const R2 = o.jambeAr ?? R
  const jR2 = (dy: number, dz: number, more: Partial<Pose['legR']> = {}): Pose['legR'] => ({ ...R2, ball: [R2.ball[0] - ecart, R2.ball[1] + dy, R2.ball[2] + dz], ...more })
  const poing = (hand: V3, elbow: V3, palm: V3, clav: [number, number] = [4, 4]) => ({ space: 'world' as const, hand, elbow, palm, clav, fingers: HAND.fist })
  const hd = (tour: number, pitch: number): Pose['head'] => ({ yaw: brut.head.yaw + tour * .6, pitch: HP + pitch, roll: 0 })   // la tête suit à moitié le corps
  const A = brut.armL.hand as V3, Bh = brut.armR.hand as V3
  // un bras qui ne frappe pas garde les repères de la garde (coude, paume) : seul le poing se déplace, sans vrille
  const gL = (dx: number, dy: number, dz: number) => ({ ...brut.armL, hand: [A[0] + dx, A[1] + dy, A[2] + dz] as V3 })
  const gR = (dx: number, dy: number, dz: number) => ({ ...brut.armR, hand: [Bh[0] + dx, Bh[1] + dy, Bh[2] + dz] as V3 })
  const sh = py + .5   // hauteur des épaules, à peu près
  const pose = (p: Partial<Pose>) => attach(vary(brut, { legL: L, legR: R, ...p }), 'chest')
  // corps renversé : les mains, posées dans le monde, sont ramenées à portée avant d'être confiées au buste
  const large = <T extends Pose['legL']>(j: T, c: number): T => ({ ...j, ball: [j.ball[0] + c * (o.ouvreTouche ?? 0), j.ball[1], j.ball[2]] })
  const ouverte = (p: Partial<Pose>) => attach(within(within(vary(brut, { legL: L, legR: R, ...p }), 'L', .93), 'R', .93), 'chest')

  // --- Coup montant en l'air (20 images) : elle se visse, puis tout le corps se détend vers le haut derrière le poing
  // arrière, bras tendu au-dessus de la tête, dos cambré, jambe arrière allongée vers le bas.
  const montArme = pose({ pelvis: pv(-.02, -8, 8), chest: { twist: T - 10, bend: B + 6, lean: 0 }, head: hd(-18, 2),
    armL: gL(.02, .02, -.06), armR: gR(-.05 * arme, -.24 * arme, -.08 * arme),
    legL: jL(groupe * .6, -.04), legR: jR(groupe * .4, .04) })
  const montMonde = extend(vary(brut, { pelvis: pv(.03, 14, -8 * cambre), chest: { twist: T + 20, bend: B - 9 * cambre, lean: 0 }, head: hd(34, -10),
    armL: gL(.08, -.18, -.22), armR: poing([px - .02, sh + .62, pz + .34], [-.6, -.2, .6], [.6, 0, .8], [16, 6]),
    legL: jL(groupe * .5, .04, { knee: [.2, .8, 1] }), legR: jR(-.14, -.1, { heel: 60 }) }), 'R', .99)
  const montImpact = attach(montMonde, 'chest', ['armL'])
  const montTenue = vary(montImpact, { pelvis: pv(.035, 15, -9 * cambre) })
  const airUppercut: Move = {
    name: 'air_uppercut', air: true, data: { startup: 5, active: 4, recovery: 10, limb: 'armR', power: true },
    keys: [
      { f: 0, pose: sommet, label: 'sommet' },
      { f: 2, pose: montArme, label: 'armé', ease: 'out' },
      { f: 5, pose: montImpact, label: 'impact', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armR: late(fouet), armL: 'sine', legL: 'sine', legR: 'sine' } },
      { f: 9, pose: montTenue, label: 'tenue', ease: 'out' },
      { f: 19, pose: sommet, label: 'sommet', ease: 'inOut' },
    ],
  }

  // --- Coup plongeant (24 images) : le poing arrière monte au-dessus de la tête, dos cambré, puis le corps se plie
  // et l'abat devant elle comme un marteau, l'autre poing ramené à la hanche.
  const plongeArme = pose({ pelvis: pv(-.03, 6, -10 * cambre), chest: { twist: T + 6, bend: B - 9 * cambre, lean: 0 }, head: hd(6, -6),
    armL: gL(.02, .04, -.06), armR: poing([px - .2, sh + .34, pz + .08], [-.9, .1, .3], [.3, .3, 1], [14, 0]),
    legL: jL(-.06, -.08), legR: jR(-.1, -.12, { heel: 55 }) })
  const plongeMonde = extend(vary(brut, { pelvis: pv(.02, 10, 15), chest: { twist: T + 10, bend: B + 20, lean: 0 }, head: hd(10, -12),
    armL: gL(.01 + .05 * replie, -.02 - .2 * replie, -.03 - .22 * replie), armR: poing([px - .14, py + .3 + plonge, pz + .76], [-.7, .3, -.3], [.4, -.9, 0], [2, 12]),
    legL: jL(-.14, -.08), legR: jR(-.12, -.04) }), 'R', .98)
  const plongeImpact = attach(plongeMonde, 'chest')
  const plongeTenue = plongeImpact
  const airSmash: Move = {
    name: 'air_smash', air: true, data: { startup: 8, active: 4, recovery: 11, limb: 'armR', power: true, straight: true },
    keys: [
      { f: 0, pose: sommet, label: 'sommet' },
      { f: 4, pose: plongeArme, label: 'armé', ease: 'sine' },
      { f: 8, pose: plongeImpact, label: 'impact', ease: { pelvis: lead(1.25), chest: lead(1.1), head: 'sine', armR: late(1.3), armL: 'sine', legL: 'sine', legR: 'sine' } },
      { f: 11, pose: plongeTenue, label: 'tenue', ease: 'linear' },
      { f: 23, pose: sommet, label: 'sommet', ease: 'inOut' },
    ],
  }

  // --- Élan en l'air (14 images) : le corps s'allonge d'un coup vers l'avant, poing avant
  // devant, jambes à la traîne.
  const elanAllonge = pose({ pelvis: pv(.04, 20, 26), chest: { twist: T, bend: B + 6, lean: 0 }, head: hd(0, -12),
    armL: gL(-.02 * pousse, -.06 * pousse, .2 * pousse), armR: gR(0, -.04 * pousse, .1 * pousse),
    legL: jL(-.02, -.3 * allonge, { heel: 50 }), legR: jR2(.1, -.42 * allonge, { heel: 70 }) })
  const elanTenue = vary(elanAllonge, { pelvis: pv(.045, 20, 27) })
  const airDash: Move = {
    name: 'air_dash', air: true,
    keys: [
      { f: 0, pose: sommet, label: 'sommet' },
      { f: 4, pose: elanAllonge, label: 'élan', ease: 'out' },
      { f: 9, pose: elanTenue, label: 'tenue', ease: 'sine' },
      { f: 13, pose: sommet, label: 'sommet', ease: 'inOut' },
    ],
  }

  // --- Touchée en l'air (20 images) : le corps casse en arrière, bras et jambes jetés devant par le choc, puis
  // elle reste suspendue, ouverte. Le clip finit sur cette pose tenue.
  const touchee = ouverte({ pelvis: pv(-.06, -6, -14 * cambre), chest: { twist: T - 6, bend: B - 10 * cambre, lean: 0 }, head: hd(-8, -12),
    armL: gL(.08 * jette, .02 * jette, -.02 * jette - suit * .6), armR: gR(-.06 * jette, .04 * jette, -.04 * jette - suit * .6),
    legL: large(jL(.02 * choc, .12 * choc), 1), legR: large(jR2(.04 * choc, .16 * choc), -1) })
  const casse = ouverte({ pelvis: pv(-.1, -8, -20 * cambre), chest: { twist: T - 8, bend: B - 12 * cambre, lean: 0 }, head: hd(-10, -16),
    armL: gL(.12 * jette, .08 * jette, -.04 * jette - suit), armR: gR(-.1 * jette, .1 * jette, -.06 * jette - suit),
    legL: large(jL(-.04 * choc, .22 * choc), 1), legR: large(jR2(0, .26 * choc), -1) })
  const casseTenue = vary(casse, { pelvis: pv(-.106, -8, -20 * cambre) })
  const airHit: Move = {
    name: 'air_hit', air: true, react: true,
    keys: [
      { f: 0, pose: sommet, label: 'sommet' },
      { f: 2, pose: touchee, label: 'touchée', ease: 'out' },
      { f: 8, pose: casse, label: 'cassée', ease: 'out', shift: { armL: 2, armR: 3, head: 1 } },
      { f: 19, pose: casseTenue, label: 'tenue', ease: 'sine' },
    ],
  }

  // --- Double saut (20 images) : elle pousse dans le vide, jambes détendues vers le bas et bras tirés en arrière,
  // puis les genoux claquent vers le haut et les poings remontent : elle retrouve le sommet.
  const dsAppel = pose({ pelvis: pv(0, 0, 2), chest: { twist: T, bend: B + 6, lean: 0 }, head: hd(0, 2),
    armL: gL(.04 * tire, -.22 * tire, -.14 * tire), armR: gR(-.04 * tire, -.26 * tire, -.1 * tire),
    legL: jL(-.26, -.14, { heel: 50 }), legR: jR(-.3, -.06, { heel: 58 }) })
  const dsMonte = pose({ pelvis: pv(0, 0, sommet.pelvis.pitch - 4), chest: { twist: T, bend: B - 2 * cambre, lean: 0 }, head: hd(0, -6),
    armL: gL(.02, .14, 0), armR: gR(-.02, .12, .02) })
  const doubleJump: Move = {
    name: 'double_jump', air: true,
    keys: [
      { f: 0, pose: sommet, label: 'sommet' },
      { f: 4, pose: dsAppel, label: 'appel', ease: 'out' },
      { f: 9, pose: dsMonte, label: 'groupée', ease: { legL: 'out', legR: 'out', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine' } },
      { f: 19, pose: sommet, label: 'sommet', ease: 'inOut' },
    ],
  }
  return { airUppercut, airSmash, airDash, airHit, doubleJump }
}
