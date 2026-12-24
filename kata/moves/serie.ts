// Série de déplacements commune (Ninja, Colosse) : marche, gardes, saut, accroupi, relevé, balayage, coups sautés,
// recul. Toutes les poses sont écrites en écarts par rapport à la garde du personnage, pour que chacun garde sa
// silhouette. Mêmes noms, durées et clés que les séries écrites à la main de la Bagarreuse et du Boxeur.
import { HAND, type Pose } from '../src/pose.ts'
import { attach, between, extend, vary, within } from '../src/kit.ts'
import { late, type Move } from '../src/motion.ts'
import { couche as coucheCommune } from './projection.ts'

type V3 = [number, number, number]
export type Reglages = {
  vitesse?: number            // marche, m/s
  quart?: number              // marche : images par quart de cycle (4 = boucle de 16 images)
  leve?: number               // marche : hauteur du pied levé (m)
  ondule?: number             // marche : glissement latéral du bassin, épaules à l'opposé (m)
  ecrase?: number             // marche : descente du bassin quand le pied avant se pose (m)
  flotte?: number             // marche : la main avant flotte (m), mains et tête suivent le bassin avec deux ou trois images de retard
  rase?: boolean              // marche : le pied rase le sol ; il se lève et se pose à la verticale (clés ajoutées autour des appuis)
  accroupi?: number           // hauteur du bassin accroupi
  genoux?: number             // ouverture des genoux vers l'extérieur dans le relevé (corps épais)
  portee?: number             // z du pied au balayage
  groupe?: number             // hauteur des pieds au sommet du saut
  leveAv?: number             // pied avant plus haut en l'air (m)
  replieAr?: number           // pied arrière replié plus haut en l'air (m)
  tourAr?: number             // rotation du pied arrière replié (°)
  genouAr?: [number, number, number]  // direction du genou arrière replié
  reculAr?: number            // pied arrière plus loin derrière en l'air (m)
  arKick?: [number, number]   // pied arrière au coup de pied sauté : hauteur et recul en plus (m)
  genouKick?: [number, number, number]  // direction du genou arrière au coup de pied sauté
  tourAir?: number            // rotation du bassin vers l'avant à l'impact du coup de pied sauté (°)
  brasAir?: number            // bras de garde tenu plus loin du buste au poing sauté (m)
  ouvreAir?: number           // jambes plus écartées en l'air (m, par jambe)
  hautAir?: number            // hauteur du pied à l'impact du coup de pied sauté (m)
  pencheAir?: number          // bascule du bassin à l'impact du coup de pied sauté (°, négatif = en arrière)
  ecart?: number              // écarte le pied qui fauche (cuisses épaisses)
  fente?: number              // écarte (ou resserre, négatif) les pieds au milieu du relevé
  couche?: Pose               // sa pose couchée si elle n'est pas la commune (corps épais)
  porteeAir?: number          // z du pied au coup de pied sauté
  poseAuSol?: boolean         // recul rapide sans quitter le sol (corps lourds)
  coude?: number              // écarte le gant arrière du buste en garde haute (corps de profil)
  releve?: number             // hauteur du bassin au milieu du relevé (jambes courtes : plus haut)
  piedsReleve?: number        // éloigne les pieds dans le relevé (cuisses courtes)
  assise?: number             // bascule du bassin assise dans le relevé (cuisses courtes : plus en arrière)
  tourBalai?: number          // rotation du bassin à l'impact du balayage (garde déjà de profil : moins)
  leveBalai?: number          // hauteur du pied à l'armé du balayage
  piedBalai?: number          // part de cette rotation suivie par le pied d'appui
  armeBalai?: number          // remonte le bassin à l'armé du balayage (cuisses courtes)
}
export const serieDe = (brut: Pose, garde: Pose, o: Reglages = {}) => {
  const [bx, by, bz] = brut.pelvis.pos, Y = brut.pelvis.yaw, couche = o.couche ?? coucheCommune
  const T = brut.chest.twist, HY = brut.head.yaw
  const xl = brut.legL.ball[0], xr = brut.legR.ball[0], zl = brut.legL.ball[2], zr = brut.legR.ball[2]
  const hl0 = brut.legL.heel, hr0 = brut.legR.heel, yl = brut.legL.yaw, yr = brut.legR.yaw
  const A = brut.armL.hand as V3, B = brut.armR.hand as V3
  const pv = (dx: number, dy: number, dz: number, dyaw: number, pitch: number, roll = 0) => ({ pos: [bx + dx, by + dy, bz + dz] as V3, yaw: Y + dyaw, pitch, roll })
  const ch = (dt: number, bend: number, lean = 0) => ({ twist: T + dt, bend, lean })
  const hd = (dy: number, pitch: number, roll = 0) => ({ yaw: HY + dy, pitch, roll })
  const mL = (dx: number, dy: number, dz: number) => ({ ...brut.armL, hand: [A[0] + dx, A[1] + dy, A[2] + dz] as V3 })
  const mR = (dx: number, dy: number, dz: number) => ({ ...brut.armR, hand: [B[0] + dx, B[1] + dy, B[2] + dz] as V3 })
  const pose = (p: Partial<Pose>) => attach(vary(brut, p), 'chest')

  // --- Marche avant et arrière (boucles de 16 images)
  const VM = o.vitesse ?? 1.8, Q = o.quart ?? 4, LV = o.leve ?? .09, OND = o.ondule ?? 0, FL = o.flotte ?? 0, EC = o.ecrase ?? .045, PM = VM / 60 * Q, zm = Math.min(zl, .38) - .04
  const pL = (z: number, y = 0, heel = hl0) => ({ ...brut.legL, ball: [xl, y, z] as V3, heel })
  const pR = (z: number, y = 0, heel = hr0) => ({ ...brut.legR, ball: [xr, y, z] as V3, heel })
  const marche = (dy: number, legL: Pose['legL'], legR: Pose['legR'], db = 0, ond = 0) => pose({ pelvis: pv(ond * OND, dy, -bz, ond * OND * 60, brut.pelvis.pitch + 1, ond * OND * 70), chest: ch(-ond * OND * 120, brut.chest.bend + db, brut.chest.lean - ond * OND * 110), legL, legR, ...(FL ? { armL: mL(0, ond * FL + (ond ? 0 : -dy * .6), ond * FL * .6), head: hd(0, brut.head.pitch + (ond ? 0 : 3), brut.head.roll - ond * 4) } : {}) })
  const jm = { legL: 'linear', legR: 'linear', pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine' } as const
  const m0 = marche(0, pL(zm - PM, 0, hl0 + 18), pR(-zm + PM, 0, Math.max(hr0 - 4, 14)))
  const m1 = marche(.012, pL(zm, LV, hl0 + 5), pR(-zm, 0, hr0 + 6), .5, 1)
  const m2 = marche(-EC, pL(zm + PM, 0, hl0), pR(-zm - PM, 0, hr0 + 16), 2 + (EC - .045) * 100)
  const m3 = marche(.012, pL(zm, 0, hl0 + 9), pR(-zm, LV * .9, hr0 + 10), .5, -1)
  const pas = (noms: [Pose, string][]): Move['keys'] => [{ f: 0, pose: m0, label: 'pieds rapprochés' }, ...noms.map(([q, label], i) => ({ f: Q * (i + 1), pose: q, label, ease: jm })), { f: 4 * Q, pose: m0, label: 'pieds rapprochés', ease: jm }]
  // Pas qui rase le sol : sans clé de plus, le pied avancerait encore au ras du sol sur l'image qui précède la pose.
  // On ajoute une clé une image après chaque lever et une image avant chaque pose : le pied y est à l'aplomb de son appui.
  const es = (u: number) => (1 - Math.cos(Math.PI * u)) / 2, mx = (a: number, b: number, u: number) => a + (b - a) * u, pq = PM / Q
  type PK = { dy: number, db: number, ond: number, L: [number, number, number], R: [number, number, number] }
  const PKS: PK[] = [
    { dy: 0, db: 0, ond: 0, L: [zm - PM, 0, hl0 + 18], R: [-zm + PM, 0, Math.max(hr0 - 4, 14)] },
    { dy: .012, db: .5, ond: 1, L: [zm, LV, hl0 + 5], R: [-zm, 0, hr0 + 6] },
    { dy: -EC, db: 2 + (EC - .045) * 100, ond: 0, L: [zm + PM, 0, hl0], R: [-zm - PM, 0, hr0 + 16] },
    { dy: .012, db: .5, ond: -1, L: [zm, 0, hl0 + 9], R: [-zm, LV * .9, hr0 + 10] },
  ]
  const entre = (i: number, u: number, pied: 'L' | 'R', z: number): Pose => {
    const a = PKS[i], b = PKS[(i + 1) % 4], e = es(u), l = (x: [number, number, number], y: [number, number, number]) => [mx(x[0], y[0], u), mx(x[1], y[1], u), mx(x[2], y[2], u)] as [number, number, number]
    const L = l(a.L, b.L), R = l(a.R, b.R), f = pied === 'L' ? L : R
    f[0] = z; f[1] = Math.min(LV, .022)
    return marche(mx(a.dy, b.dy, e), pL(...L), pR(...R), mx(a.db, b.db, e), mx(a.ond, b.ond, e))
  }
  const ras = (sens: 1 | -1): Move['keys'] => {
    const k = [m0, m1, m2, m3], noms = ['pieds rapprochés', 'pied avant en l\'air', 'pied avant posé', 'pied arrière en l\'air']
    const ord = sens === 1 ? [0, 1, 2, 3] : [0, 3, 2, 1], out: Move['keys'] = []
    ord.forEach((i, n) => {
      out.push({ f: n * Q, pose: k[i], label: noms[i], ...(n ? { ease: jm, ...(FL ? { shift: { head: 3, armL: 3, armR: 2 } } : {}) } : {}) })
      const j = ord[(n + 1) % 4], lo = Math.min(i, j) === 0 && Math.max(i, j) === 3 ? 3 : Math.min(i, j)      // segment lo -> lo+1 du cycle avant
      const u1 = sens === 1 ? 1 / Q : 1 - 1 / Q, u2 = sens === 1 ? 1 - 1 / Q : 1 / Q
      // pied en l'air sur ce segment : L sur 0-1 et 1-2, R sur 2-3 et 3-0
      const pied = lo < 2 ? 'L' : 'R', A = PKS[lo][pied][0], Bz = PKS[(lo + 1) % 4][pied][0]
      const leve = PKS[lo][pied][1] === 0, pose = PKS[(lo + 1) % 4][pied][1] === 0                          // ce segment commence par un lever / finit par une pose (sens avant)
      const debut = sens === 1 ? leve : pose, fin = sens === 1 ? pose : leve
      if (debut) out.push({ f: n * Q + 1, pose: entre(lo, u1, pied, (sens === 1 ? A : Bz) - pq * sens), label: '', ease: jm })
      if (fin) out.push({ f: (n + 1) * Q - 1, pose: entre(lo, u2, pied, (sens === 1 ? Bz : A) + pq * sens), label: '', ease: jm })
    })
    out.push({ f: 4 * Q, pose: m0, label: 'pieds rapprochés', ease: jm })
    return out
  }
  const walk: Move = { name: 'walk', loop: true, travel: VM, keys: o.rase ? ras(1) : pas([[m1, 'pied avant en l\'air'], [m2, 'pied avant posé'], [m3, 'pied arrière en l\'air']]) }
  const back: Move = { name: 'back', loop: true, travel: -VM, keys: o.rase ? ras(-1) : pas([[m3, 'pied arrière en l\'air'], [m2, 'pied arrière posé'], [m1, 'pied avant en l\'air']]) }

  // --- Garde haute et choc
  const epaule = by + .56
  const brasHaut = (dy = 0, dz = 0) => ({
    armL: { space: 'world' as const, hand: [bx + .09, epaule + .03 + dy, bz + .33 + dz] as V3, elbow: [.35, -1, -.1] as V3, palm: [-.9, 0, -.3] as V3, clav: [6, 6] as [number, number], fingers: HAND.fist },
    armR: { space: 'world' as const, hand: [bx - .08 - (o.coude ?? 0), epaule + .02 + dy, bz + .25 + dz] as V3, elbow: [-.3, -1, -.2] as V3, palm: [.9, 0, .3] as V3, clav: [6, 4] as [number, number], fingers: HAND.fist },
  })
  const bouclier = pose({ pelvis: pv(-.01, -.03, -.03, 4, brut.pelvis.pitch + 2), chest: ch(3, brut.chest.bend + 6), head: hd(0, brut.head.pitch + 5), ...brasHaut(), legR: { ...brut.legR, heel: Math.max(hr0 - 8, 0) } })
  const bouclier2 = vary(bouclier, { pelvis: { ...bouclier.pelvis, pos: [bx - .01, by - .038, bz - .032] }, chest: ch(3, brut.chest.bend + 7.5) })
  const bouclierChoc = pose({ pelvis: pv(-.02, -.05, -.08, 2, brut.pelvis.pitch - 1), chest: ch(0, brut.chest.bend + 3), head: hd(0, brut.head.pitch + 8), ...brasHaut(-.03, -.08), legR: { ...brut.legR, heel: Math.max(hr0 - 18, 0) } })
  const guard: Move = { name: 'guard', loop: true, keys: [{ f: 0, pose: bouclier, label: 'garde haute' }, { f: 15, pose: bouclier2, label: 'respire', ease: 'sine' }, { f: 30, pose: bouclier, label: 'garde haute', ease: 'sine' }] }
  const block: Move = { name: 'block', react: true, keys: [{ f: 0, pose: bouclier, label: 'garde haute' }, { f: 3, pose: bouclierChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } }, { f: 13, pose: bouclier, label: 'garde haute', ease: 'inOut' }] }

  // --- Saut (37 images), bassin à hauteur constante en l'air
  const g = o.groupe ?? .41, gl = g + (o.leveAv ?? 0), gr = g + (o.replieAr ?? 0), dzr = o.reculAr ?? 0, xa = o.ouvreAir ?? 0, yrA = o.replieAr ? o.tourAr ?? -14 : 0
  const kr = (k: V3): V3 => o.replieAr ? o.genouAr ?? [-.25, -.6, .8] : k
  const sautAppel = pose({ pelvis: pv(0, -.16, -bz, 0, 12), chest: ch(0, brut.chest.bend + 8), head: hd(0, brut.head.pitch - 11), armL: mL(.01, -.2, -.02), armR: mR(-.02, -.21, -.02), legR: { ...brut.legR, heel: hr0 + 10 } })
  const sautMonte = pose({ pelvis: pv(0, 0, -bz, 0, 0), chest: ch(0, Math.max(brut.chest.bend - 6, 2)), head: hd(0, brut.head.pitch + 3), armL: mL(0, .04, -.02), armR: mR(0, .05, -.01), legL: { ball: [xl, .08, zl - .1], yaw: yl, heel: 50 }, legR: { ball: [xr, .1, zr + .06], yaw: yr, heel: 60 } })
  const sautSommet = pose({ pelvis: pv(0, 0, -bz, 0, 8), chest: ch(0, brut.chest.bend + 3), head: hd(0, brut.head.pitch - 4), armL: mL(0, -.02, .02), armR: mR(-.01, -.01, .01), legL: { ball: [xl + xa, gl + .01, .32], yaw: yl, heel: 20, knee: [.2, .5, 1] }, legR: { ball: [xr - xa, gr - .01, -.14 + dzr], yaw: yr + 10 + yrA, heel: 40, knee: kr([-.4, .4, 1]) } })
  const sautDescend = pose({ pelvis: pv(0, 0, -bz, 0, 4), chest: ch(0, brut.chest.bend - 1), head: hd(0, brut.head.pitch - 6), armL: mL(.01, .02, 0), armR: mR(-.02, .05, -.02), legL: { ball: [xl, .1, zl], yaw: yl, heel: 30 }, legR: { ball: [xr, .08, zr + .02], yaw: yr, heel: 44 } })
  const sautRecep = pose({ pelvis: pv(0, -.12, -bz, 0, 10), chest: ch(0, brut.chest.bend + 6), head: hd(0, brut.head.pitch - 9), armL: mL(.01, -.14, -.02), armR: mR(-.02, -.15, -.02), legR: { ...brut.legR, heel: hr0 + 6 } })
  const jump: Move = {
    name: 'jump', air: [5, 29],
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 4, pose: sautAppel, label: 'appel', ease: 'out' },
      { f: 9, pose: sautMonte, label: 'montée', ease: 'out', shift: { armL: 1, armR: 2 }, offBalance: true },
      { f: 17, pose: sautSommet, label: 'sommet', ease: 'sine', offBalance: true },
      { f: 26, pose: sautDescend, label: 'descente', ease: 'sine', offBalance: true },
      { f: 30, pose: sautRecep, label: 'réception', ease: 'in' },
      { f: 36, pose: garde, label: 'garde', ease: 'out' },
    ],
  }

  // --- Accroupi, garde basse, choc et coup reçu accroupi
  const ya = o.accroupi ?? Math.min(by - .27, .6), da = ya - by
  const jbas = { legL: { ...brut.legL, heel: 0 }, legR: { ...brut.legR, heel: Math.max(hr0 + 22, 50) } }
  const accroupi = pose({ pelvis: pv(-.01, da, -.05, 2, 8), chest: ch(1, 16), head: hd(0, 2), armL: mL(0, da + .03, -.04), armR: mR(0, da + .05, -.02), ...jbas })
  const accroupi2 = vary(accroupi, { pelvis: { ...accroupi.pelvis, pos: [bx - .01, ya - .008, bz - .052] }, chest: ch(1, 17.5) })
  const basBras = (dz = 0) => ({
    armL: { space: 'world' as const, hand: [A[0] + .01, ya + .12, A[2] + .02 + dz] as V3, elbow: [.6, -.3, -.4] as V3, palm: [-.9, 0, -.3] as V3, clav: [0, 6] as [number, number], fingers: HAND.fist },
    armR: { space: 'world' as const, hand: [B[0] + .01, ya + .52 + dz * .4, B[2] + .01 + dz] as V3, elbow: [-.4, -1, -.2] as V3, palm: [.9, 0, .3] as V3, clav: [5, 4] as [number, number], fingers: HAND.fist },
  })
  const bouclierBas = pose({ pelvis: pv(-.015, da, -.06, 2, 8), chest: ch(2, 18), head: hd(0, 4), ...basBras(), ...jbas })
  const bouclierBas2 = vary(bouclierBas, { pelvis: { ...bouclierBas.pelvis, pos: [bx - .015, ya - .007, bz - .062] }, chest: ch(2, 19.4) })
  const bouclierBasChoc = pose({ pelvis: pv(-.025, da - .015, -.1, 2, 5), chest: ch(0, 22), head: hd(0, 13), ...basBras(-.08), legL: jbas.legL, legR: { ...brut.legR, heel: jbas.legR.heel - 10 } })
  const touchBas = within(within(pose({
    pelvis: pv(-.025, da + .02, -.12, -4, -4), chest: ch(-5, -6, 3), head: hd(-16, -20, 6),
    armL: { space: 'world', hand: [A[0] + .16, ya + .42, A[2] - .08], elbow: [.8, -.6, -.2], palm: [-.8, -.4, .3], clav: [0, -4], fingers: HAND.fist },
    armR: { space: 'world', hand: [B[0] - .19, ya + .4, B[2] - .25], elbow: [-.8, -.5, -.3], palm: [.8, -.3, .4], clav: [0, -6], fingers: HAND.fist },
    legL: jbas.legL, legR: { ...brut.legR, heel: jbas.legR.heel - 12 },
  }), 'L', .95), 'R', .95)
  const touchBas2 = vary(touchBas, { pelvis: { ...touchBas.pelvis, pos: [bx - .025, ya + .015, bz - .132] }, chest: ch(-6, -7.5, 3), head: hd(-18, -23, 7) })
  const crouchIn: Move = { name: 'crouch_in', react: true, keys: [{ f: 0, pose: garde, label: 'garde' }, { f: 6, pose: accroupi, label: 'accroupie', ease: 'out', shift: { armL: 1, armR: 1 } }] }
  const crouch: Move = { name: 'crouch', loop: true, keys: [{ f: 0, pose: accroupi, label: 'accroupie' }, { f: 16, pose: accroupi2, label: 'respire', ease: 'sine' }, { f: 32, pose: accroupi, label: 'accroupie', ease: 'sine' }] }
  const crouchOut: Move = { name: 'crouch_out', react: true, keys: [{ f: 0, pose: accroupi, label: 'accroupie' }, { f: 7, pose: garde, label: 'garde', ease: 'inOut' }] }
  const lowGuard: Move = { name: 'low_guard', loop: true, keys: [{ f: 0, pose: bouclierBas, label: 'garde basse' }, { f: 15, pose: bouclierBas2, label: 'respire', ease: 'sine' }, { f: 30, pose: bouclierBas, label: 'garde basse', ease: 'sine' }] }
  const blockLow: Move = { name: 'block_low', react: true, keys: [{ f: 0, pose: bouclierBas, label: 'garde basse' }, { f: 3, pose: bouclierBasChoc, label: 'choc', ease: 'out', shift: { chest: 1, pelvis: 1 } }, { f: 13, pose: bouclierBas, label: 'garde basse', ease: 'inOut' }] }
  const hitLow: Move = { name: 'hit_low', react: true, keys: [{ f: 0, pose: accroupi, label: 'accroupie' }, { f: 2, pose: touchBas, label: 'touchée', ease: 'out', shift: { armL: 1, armR: 1 } }, { f: 8, pose: touchBas2, label: 'encaisse', ease: 'out' }, { f: 28, pose: accroupi, label: 'accroupie', ease: 'inOut', shift: { head: -2 } }] }

  // --- Se relever (27 images) depuis « couché »
  const k = o.genoux ?? 0, pr = o.piedsReleve ?? 0, ec = o.ecart ?? 0
  const releveAssise: Pose = attach({
    pelvis: { pos: [-.04, .27, -.04], yaw: -30, pitch: o.assise ?? -30, roll: 0 }, chest: { twist: 0, bend: 26 - 30 - (o.assise ?? -30), lean: 0 }, head: { yaw: -10, pitch: 6, roll: 0 },
    armL: { space: 'world', hand: [.36, .5, .3], elbow: [.7, -.3, -.4], palm: [-.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
    armR: { space: 'world', hand: [-.42, .6, .2], elbow: [-.7, -.3, -.4], palm: [.6, -.6, .2], clav: [0, 0], fingers: HAND.relaxed },
    legL: { ball: [.22, 0, .66 + pr], yaw: 10, heel: 0, knee: [.7 + k, 1, .3] },
    legR: { ball: [-.36, 0, .6 + pr], yaw: -36, heel: 0, knee: [-1.7 - k, 1, .3] },
  }, 'chest')
  const releveAccroupie: Pose = attach({
    pelvis: { pos: [-.03, o.releve ?? ya + .01, .18], yaw: Y + 4, pitch: 5, roll: 0 }, chest: { twist: -4, bend: 8, lean: 0 }, head: { yaw: -4, pitch: -2, roll: 0 },
    armL: { space: 'world', hand: [.16, ya + .32, .6], elbow: [.6, -.6, -.3], palm: [-.9, -.1, -.3], clav: [0, 2], fingers: HAND.fist },
    armR: { space: 'world', hand: [-.26, ya + .26, .38], elbow: [-.7, -.5, -.3], palm: [.7, -.4, .4], clav: [0, 0], fingers: HAND.fist },
    legL: { ball: [xl + .03 + (o.fente ?? 0), 0, .52 + pr], yaw: -4, heel: 0, knee: [.3, .4, 1] },
    legR: { ball: [xr - .1 - (o.fente ?? 0), 0, .12], yaw: yr + 6, heel: 46, knee: [-1.4 - k, .3, .5] },
  }, 'chest')
  const relevePousse = pose({ pelvis: pv(0, -.13, .07, 0, 12), chest: ch(0, 16), armL: mL(.01, -.16, .08), armR: mR(-.02, -.15, .07), legL: { ...brut.legL, ball: [xl + .01, 0, zl + .08] }, legR: { ball: [xr, .07, zr + .22], yaw: yr + 5, heel: 38 } })
  const rise: Move = {
    name: 'rise', react: true, free: ['legL', 'legR'],
    keys: [
      { f: 0, pose: couche, label: 'couché' },
      { f: 8, pose: releveAssise, label: 'assise', ease: 'inOut', shift: { armL: 1, armR: 2, ...(o.couche ? { legL: 3, legR: -1 } : {}) } },
      { f: 15, pose: releveAccroupie, label: 'accroupie', ease: 'sine', shift: { chest: -2, legR: 1 } },
      { f: 21, pose: relevePousse, label: 'pousse', ease: 'sine', offBalance: true },
      { f: 26, pose: garde, label: 'garde', ease: 'out' },
    ],
  }

  // --- Balayage accroupi (28 images, impact à 9)
  const zb = o.portee ?? .9, tb = o.tourBalai ?? -18, ab = o.armeBalai ?? 0
  const balaiArme = pose({ pelvis: pv(-.02, da - .02 + (o.armeBalai ?? 0), -.11, 6, 6), chest: ch(-3, 18), head: hd(0, 2), armL: mL(0, da + .01, -.1), armR: mR(-.02, da + .02, -.09), legL: { ball: [xl + ec * .3, o.leveBalai ?? .08, zl], yaw: yl, heel: 10, knee: [.4, .4, 1] }, legR: { ...brut.legR, heel: jbas.legR.heel } })
  const balaiImpact = pose({ pelvis: pv(-.02, da - .06 + ab * .5, -.07, tb, -4, 14 - ab * 60), chest: ch(12, 12, -8), head: hd(-6, 4), armL: mL(.06, da - .07, -.28), armR: mR(-.11, da - .02, -.27), legL: { ball: [xl - .05 + ec, .1, zb], yaw: yl - 30, heel: -10, roll: 50, knee: [-.4, .6, .6] }, legR: { ...brut.legR, yaw: yr + tb * (o.piedBalai ?? 1.25), heel: jbas.legR.heel } })
  const balaiTenue = vary(balaiImpact, { pelvis: { ...balaiImpact.pelvis, pos: [bx - .02, ya - .06 + ab * .5, bz - .065], yaw: Y + tb - 1 }, legL: { ...balaiImpact.legL, ball: [xl - .06 + ec, .1, zb + .005] } })
  const balaiRetour = pose({ pelvis: pv(-.015, da - .02 + (o.armeBalai ?? 0), -.08, tb > 0 ? tb * .5 : -4, 4, 4), chest: ch(2, 16, -2), head: hd(0, 2), armL: mL(0, da + .01, -.1), armR: mR(-.02, da + .03, -.07), legL: { ball: [xl + ec * .3, Math.max(.1 - ab * .4, .05), zl + .08 + ab * .5], yaw: yl - 4, heel: 10, knee: [.3, .5, 1] }, legR: { ...brut.legR, yaw: yr + tb * (o.piedBalai ?? 1.25) * .22, heel: jbas.legR.heel } })
  const sweep: Move = {
    name: 'sweep', data: { startup: 9, active: 3, recovery: 15, limb: 'legL' }, pivots: ['legR'],
    keys: [
      { f: 0, pose: accroupi, label: 'accroupie' },
      { f: 4, pose: balaiArme, label: 'armé', ease: 'sine', offBalance: true },
      { f: 9, pose: balaiImpact, label: 'impact', ease: { legL: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' }, offBalance: true },
      { f: 12, pose: balaiTenue, label: 'tenue', ease: 'out', offBalance: true },
      { f: 19, pose: balaiRetour, label: 'repli', ease: 'sine', offBalance: true },
      { f: 24, pose: vary(accroupi, { legL: { ...brut.legL, ball: [xl, Math.max(.04 - ab * .1, .025), zl], heel: 0 } }), label: 'pose le pied', ease: 'linear', offBalance: true },
      { f: 27, pose: accroupi, label: 'accroupie', ease: 'out' },
    ],
  }

  // --- Coups sautés (20 images, du « sommet » du saut au « sommet »)
  const sauteArme = pose({ pelvis: pv(0, 0, -bz, 2, -2), chest: ch(1, brut.chest.bend + 1), head: hd(0, brut.head.pitch - 3), armL: mL(.02, -.02, -.04), armR: mR(-.02, -.01, -.03), legL: { ball: [xl + xa, gl + .09, .28], yaw: yl, heel: 10, knee: [.2, .7, 1] }, legR: { ball: [xr - xa, gr + (o.replieAr ? -.05 : .01), -.18 + dzr], yaw: yr + 10 + yrA, heel: 40, knee: kr([-.4, .3, 1]) } })
  const sauteImpact = pose({ pelvis: pv(0, 0, -bz, o.tourAir ?? 6, o.pencheAir ?? -16), chest: ch(8, brut.chest.bend - 1), head: hd(0, brut.head.pitch + 3), armL: mL(.06, -.06, -.18), armR: mR(-.09, -.11, -.25), legL: { ball: [xl - .03 + xa, o.hautAir ?? gl - .04, o.porteeAir ?? zb], yaw: -8, heel: -34, knee: [.1, 1, .3] }, legR: { ball: [xr - xa, gr + (o.hautAir ? o.arKick?.[0] ?? -.08 : .09), -.1 + dzr + (o.arKick?.[1] ?? 0)], yaw: yr + 10 + yrA, heel: 50, knee: o.genouKick ?? kr([-.5, .3, 1]) } })
  const sauteTenue = vary(sauteImpact, { legL: { ...sauteImpact.legL, ball: [xl - .03 + xa, (o.hautAir ?? gl - .04) - .005, (o.porteeAir ?? zb) + .004] } })
  const air = (name: string, data: Move['data'], keys: Move['keys']): Move => ({ name, air: true, data, keys })
  const jumpKick = air('jump_kick', { startup: 6, active: 4, recovery: 9, limb: 'legL', straight: true }, [
    { f: 0, pose: sautSommet, label: 'sommet' },
    { f: 3, pose: sauteArme, label: 'armé', ease: 'sine' },
    { f: 6, pose: sauteImpact, label: 'impact', ease: { legL: late(1.3), pelvis: 'sine', chest: 'sine', head: 'sine', armL: 'sine', armR: 'sine', legR: 'sine' } },
    { f: 10, pose: sauteTenue, label: 'tenue', ease: 'out' },
    { f: 19, pose: sautSommet, label: 'sommet', ease: 'inOut' },
  ])
  const poingArme = pose({ pelvis: pv(0, 0, -bz, -8, 3), chest: ch(-6, Math.max(brut.chest.bend - 4, 4)), head: hd(-4, brut.head.pitch - 3), armL: mL(.03, -.08, -.06), armR: { space: 'world', hand: [B[0] - .13, by + .71, B[2] - .26], elbow: [-.8, .2, -.6], palm: [.6, -.2, .8], clav: [8, -8], fingers: HAND.fist }, legL: { ball: [xl + xa, gl + .03, .3], yaw: yl, heel: 20, knee: [.2, .5, 1] }, legR: { ball: [xr - xa, gr - .05, -.18 + dzr], yaw: yr + 10 + yrA, heel: 40, knee: kr([-.4, .4, 1]) } })
  const poingMonde = extend(vary(brut, { pelvis: pv(0, 0, -bz, 26, 15), chest: ch(30, 20), head: hd(0, brut.head.pitch + 5), armL: mL(.1 + (o.brasAir ?? 0), -.2, -.26 + (o.brasAir ?? 0) * 1.5), armR: { space: 'world', hand: [.02, by + .11, .9], elbow: [-.7, .5, -.4], palm: [0, -1, .2], clav: [-2, 14], fingers: HAND.fist }, legL: { ball: [xl + xa, gl - .07, .3], yaw: yl, heel: 20, knee: [.2, .5, 1] }, legR: { ball: [xr - xa, gr + .03, -.22 + dzr], yaw: yr + 13 + yrA, heel: 50, knee: kr([-.4, .3, 1]) } }), 'R', .99)
  const poingImpact = attach(poingMonde, 'chest', ['armL'])
  const poingTenue = between(poingImpact, vary(poingImpact, { pelvis: pv(0, 0, -bz, 28, 16), chest: ch(31, 21) }), .4)
  const jumpPunch = air('jump_punch', { startup: 5, active: 4, recovery: 10, limb: 'armR', straight: true }, [
    { f: 0, pose: sautSommet, label: 'sommet' },
    { f: 2, pose: poingArme, label: 'armé', ease: { armL: 'in', armR: 'sine', pelvis: 'sine', chest: 'sine', head: 'sine', legL: 'sine', legR: 'sine' } },
    { f: 5, pose: poingImpact, label: 'impact', ease: { pelvis: 'sine', chest: 'sine', head: 'sine', armR: late(1.5), armL: 'linear', legL: 'sine', legR: 'sine' } },
    { f: 9, pose: poingTenue, label: 'tenue', ease: 'out' },
    { f: 19, pose: sautSommet, label: 'sommet', ease: 'inOut' },
  ])

  // --- Recul rapide (17 images)
  const sol = o.poseAuSol ?? false
  const reculPousse = pose({ pelvis: pv(0, -.11, .06, 0, 11), chest: ch(0, brut.chest.bend + 10), head: hd(0, brut.head.pitch - 6), armL: mL(.01, -.1, .02), armR: mR(-.02, -.09, .03), legL: { ...brut.legL, heel: hl0 + 18 } })
  const reculVol = pose({ pelvis: pv(-.02, -.1, -.14, sol ? 0 : -6, -10), chest: ch(-4, brut.chest.bend + 10), head: hd(0, brut.head.pitch + 1), armL: mL(.04, -.08, -.1), armR: mR(-.06, -.09, -.13), legL: { ball: [xl, sol ? 0 : .16, sol ? zl : zl + .12], yaw: sol ? yl : yl + 2, heel: sol ? hl0 : -14, ...(sol ? {} : { knee: [.2, .3, 1] as V3 }) }, legR: sol ? { ...brut.legR, heel: Math.max(hr0 - 6, 0) } : { ball: [xr, .14, zr - .22], yaw: yr + 10, heel: 30 } })
  const reculRecep = pose({ pelvis: pv(-.025, -.14, -.12, -2, 8), chest: ch(0, brut.chest.bend + 10), head: hd(0, brut.head.pitch - 6), armL: mL(0, -.12, -.08), armR: mR(-.02, -.11, -.07), legR: { ...brut.legR, heel: Math.max(hr0 - 12, 0) } })
  const backdash: Move = {
    name: 'backdash', ...(sol ? { pivots: ['legL'] as Move['pivots'] } : { air: [4, 10] as [number, number] }),
    keys: [
      { f: 0, pose: garde, label: 'garde' },
      { f: 3, pose: reculPousse, label: 'poussée', ease: 'out' },
      { f: 7, pose: reculVol, label: 'élan', ease: 'sine', offBalance: true },
      { f: 11, pose: reculRecep, label: 'réception', ease: 'sine', offBalance: true },
      { f: 16, pose: garde, label: 'garde', ease: 'out' },
    ],
  }
  return { walk, back, guard, block, jump, crouchIn, crouch, crouchOut, lowGuard, blockLow, hitLow, rise, sweep, jumpKick, jumpPunch, backdash, sautSommet }
}
