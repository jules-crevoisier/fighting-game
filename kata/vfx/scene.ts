// Kata VFX : la salle d'essai. Un attaquant, un adversaire, une caméra ; `aller(t)` affiche l'image de jeu t.
// Les arrêts d'impact, le recul de l'adversaire et les effets sont tous calculés à partir de t.
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Anneau, Arc, Copeaux, Eclat, Effet, Fissure, Lance, Poussiere, Trainee, type Trace } from './effets.ts'
import { FICHES, MOUVEMENTS, teinteDe, type Fiche, type Membre } from './table.ts'

export type Infos = { startup?: number, active?: number, recovery?: number, frames: number, loop: boolean }
const ARRET = { 1: 5, 2: 8, 3: 13 } as const, ENTREE = 16, clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const OS: Record<Membre, [string, string, string]> = { mainG: ['LeftHandMiddle2', 'LeftForeArm', 'LeftHand'], mainD: ['RightHandMiddle2', 'RightForeArm', 'RightHand'], piedG: ['LeftToe_End', 'LeftLeg', 'LeftFoot'], piedD: ['RightToe_End', 'RightLeg', 'RightFoot'] }
const nomOs = (m: Membre) => OS[m]

/** Un mannequin affiché : maillage dessiné en aplats, contour à l'encre, et mélange de deux clips au plus. */
class Acteur {
  racine = new T.Group(); mixer: T.AnimationMixer; act = new Map<string, T.AnimationAction>(); os = new Map<string, T.Object3D>(); mats: any[] = []; contour: any[] = []
  constructor(modele: T.Object3D, clips: T.AnimationClip[], peau: number, joints: number, rampe: T.Texture) {
    this.racine.add(modele)
    const peaux: T.SkinnedMesh[] = []
    modele.traverse((o: any) => { this.os.set(o.name, o); if (o.isSkinnedMesh) peaux.push(o) })
    for (const o of peaux) {
      const j = /Joints/i.test((o.material as any).name)
      o.material = new T.MeshToonMaterial({ color: j ? joints : peau, gradientMap: rampe }); (o.material as any).userData = { c: j ? joints : peau }
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.mats.push(o.material)
      const enc = new T.MeshBasicMaterial({ color: 0x10181f, side: T.BackSide })
      enc.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .0062;') }
      const c = new T.SkinnedMesh(o.geometry, enc); c.bind(o.skeleton, o.bindMatrix); c.frustumCulled = false; o.parent!.add(c); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); this.contour.push(c)
    }
    this.mixer = new T.AnimationMixer(modele)
    for (const c of clips) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.act.set(c.name, a) }
  }
  /** Pose : clip A à l'image fa, mélangé avec B (poids w). */
  poser(a: string, fa: number, b?: string, fb = 0, w = 0) {
    for (const x of this.act.values()) x.setEffectiveWeight(0)
    const put = (n: string, f: number, k: number) => { const x = this.act.get(n)!, d = x.getClip().duration; x.time = Math.max(0, Math.min(d - 1e-5, f / 60)); x.setEffectiveWeight(k) }
    if (b && b !== a && w > 0) { put(a, fa, 1 - w); put(b, fb, w) } else put(a, fa, 1)
    this.mixer.update(0); this.racine.updateMatrixWorld(true)
  }
  p(n: string) { return this.os.get(n)!.getWorldPosition(new T.Vector3()) }
  aplat(c: number | null) { for (const m of this.mats) { m.color.set(c ?? m.userData.c); m.emissive.set(c ?? 0) } }
}

export type Vue = 'cote' | 'trois' | 'libre'
export class Salle {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 16 / 9, .05, 60); rendu: T.WebGLRenderer
  a!: Acteur; b!: Acteur; clips = new Map<string, T.AnimationClip>(); infos = new Map<string, Infos>()
  nom = 'garde'; duree = 60; vfx = true; adversaire = true; vue: Vue = 'cote'; largeur = 16 / 9
  private fx: Effet[] = []; private gfx = new T.Group(); private anim: number[] = []; private D = 1.2; private touches: { t: number, force: number }[] = []
  private pos = new Map<string, Map<string, T.Vector3[]>>(); private mur!: T.Mesh; private sol!: T.Mesh; private marques!: T.Group; private flash = -99; private reculs: number[] = []
  constructor(canvas?: HTMLCanvasElement, garder = false) {
    this.rendu = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: garder })
    this.rendu.shadowMap.enabled = true; this.rendu.shadowMap.type = T.PCFShadowMap
    this.decor()
  }
  private decor() {
    const s = this.scene; s.background = new T.Color(0x1b5867); s.fog = new T.Fog(0x1b5867, 9, 20)
    s.add(new T.HemisphereLight(0xfff4e2, 0x2a6675, 1.55))
    const k = new T.DirectionalLight(0xfff0d8, 2.5); k.position.set(-3.6, 5.2, 1.2); k.target.position.set(0, 0, .8); k.castShadow = true; k.shadow.mapSize.set(2048, 2048)
    Object.assign(k.shadow.camera, { left: -4, right: 4, top: 3.4, bottom: -3, near: .5, far: 14 }); k.shadow.bias = -.0005; k.shadow.normalBias = .02; s.add(k, k.target)
    this.sol = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshToonMaterial({ color: 0x1d6272 })); this.sol.rotation.x = -Math.PI / 2; this.sol.receiveShadow = true
    this.mur = new T.Mesh(new T.PlaneGeometry(60, 14), new T.ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ float y=(p.y+7.)/14.; vec3 c=mix(vec3(.016,.105,.14),vec3(.06,.30,.36),smoothstep(.0,.42,y)); float r=length(vec2(p.x-.6,(p.y+5.4)*1.0)); c=mix(c,vec3(.11,.42,.47),1.-smoothstep(2.55,2.56,r)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }))
    this.mur.position.set(5, 6.98, .6); this.mur.rotation.y = -Math.PI / 2
    this.marques = new T.Group()
    const trait = (x: number, z: number, w: number, l: number, o = .34) => { const m = new T.Mesh(new T.PlaneGeometry(w, l), new T.MeshBasicMaterial({ color: 0xcfe6df, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .003, z); this.marques.add(m) }
    trait(-.95, .6, .02, 12); trait(.95, .6, .02, 12)
    for (let i = -10; i <= 14; i++) trait(-.95 + (i % 2 ? .05 : .09), i * .5, i % 2 ? .1 : .18, .014, .6)
    s.add(this.mur, this.sol, this.marques, this.gfx)
  }
  async charger(glb: ArrayBuffer) {
    const g: any = await new Promise((ok, non) => new GLTFLoader().parse(glb, '', ok, non))
    const rampe = new T.DataTexture(new Uint8Array([118, 176, 255]), 3, 1, T.RedFormat); rampe.magFilter = rampe.minFilter = T.NearestFilter; rampe.needsUpdate = true
    for (const c of g.animations as T.AnimationClip[]) { this.clips.set(c.name, c); this.infos.set(c.name, { ...(c as any).userData, frames: Math.round(c.duration * 60) }) }
    const deux = clone(g.scene)
    this.a = new Acteur(g.scene, g.animations, 0xf3ead8, 0x26323c, rampe); this.b = new Acteur(deux, g.animations, 0x8fa3ad, 0x1f2a33, rampe)
    this.b.racine.scale.z = -1      // miroir : l'adversaire fait face et garde le buste ouvert vers la caméra
    this.scene.add(this.a.racine, this.b.racine)
    this.choisir('garde')
  }
  /** Positions des articulations utiles, image par image, pour un clip. */
  private releve(nom: string) {
    let m = this.pos.get(nom); if (m) return m
    m = new Map(); const noms = [...new Set(Object.values(OS).flat()), 'LeftToeBase', 'RightToeBase', 'Hips'], n = this.infos.get(nom)!.frames
    for (const o of noms) m.set(o, [])
    for (let f = 0; f <= n; f++) { this.a.poser(nom, f); for (const o of noms) m.get(o)!.push(this.a.p(o)) }
    this.pos.set(nom, m); return m
  }
  private lire(nom: string, os: string, f: number) {      // interpolation lisse entre deux images
    const P = this.releve(nom).get(os)!, n = P.length - 1, i = clamp(Math.floor(f), 0, n - 1), u = clamp(f - i), g = (k: number) => P[clamp(k, 0, n)]
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], q = (x: number, y: number, z: number, w: number) => .5 * (2 * y + (z - x) * u + (2 * x - 5 * y + 4 * z - w) * u * u + (3 * y - x - 3 * z + w) * u ** 3)
    return new T.Vector3(q(a.x, b.x, c.x, d.x), q(a.y, b.y, c.y, d.y), q(a.z, b.z, c.z, d.z))
  }
  /** Image d'animation montrée à l'image de jeu t. */
  image(t: number) { const i = clamp(Math.floor(t), 0, this.anim.length - 1), j = Math.min(i + 1, this.anim.length - 1); return this.anim[i] + (this.anim[j] - this.anim[i]) * clamp(t - i) }
  /** Première image de jeu où l'animation atteint f. */
  jeu(f: number) { const i = this.anim.findIndex(x => x >= f - 1e-6); return i < 0 ? this.anim.length : i }

  choisir(nom: string) {
    this.nom = nom; for (const e of this.fx) { this.gfx.remove(e.objet); e.jeter() } this.fx = []; this.touches = []; this.flash = -99
    const inf = this.infos.get(nom)!, F = FICHES[nom] as Fiche | undefined
    if (!F) {
      const boucle = inf.loop, n = inf.frames, tours = boucle ? Math.max(1, Math.round(72 / n)) : 1
      this.anim = boucle ? Array.from({ length: n * tours }, (_, i) => i % n) : [...Array(ENTREE).fill(0), ...Array.from({ length: n + 1 }, (_, i) => i), ...Array(ENTREE + 8).fill(n)]
      this.duree = this.anim.length
      for (const p of MOUVEMENTS[nom]?.pas ?? []) this.poudre(nom, p.f, p.membre, p.force ?? 1, p.sens ?? 0)
      return
    }
    const T3 = teinteDe(F), Z = new T.Vector3(0, 0, 1)
    // --- Temps : garde, coup, avec un arrêt sur chaque impact
    const an: number[] = Array(ENTREE).fill(0)
    for (let f = 0; f <= inf.frames; f++) { an.push(f); const c = this.adversaire && F.coups.find(c => c.f === f); if (c) for (let i = 0; i < ARRET[c.force]; i++) an.push(f) }
    this.anim = an
    // --- Place de l'adversaire : au contact du coup le plus lourd
    const fort = [...F.coups].sort((x, y) => y.force - x.force)[0]
    const bout = (m: Membre, f: number) => this.lire(nom, OS[m][0], f)
    this.D = F.distance ?? Math.max(.88, bout(fort.membre, fort.f).z + .2)
    this.reculs = F.coups.map((c, i) => i < F.coups.length - 1 ? c.recul ?? .06 : 0)
    F.coups.forEach((c, i) => {
      const t = this.jeu(c.f), P = bout(c.membre, c.f), dir = new T.Vector3(...(c.dir ?? [0, .08, 1])).normalize(), g = i * 3.7 + nom.length
      if (c.y != null) P.y = c.y
      P.z = Math.max(P.z, this.D + this.reculs.slice(0, i).reduce((a, b) => a + b, 0) - .2)
      P.x -= .06; P.addScaledVector(dir, .04)
      this.touches.push({ t, force: c.force })
      if (!this.adversaire) return
      const taille = [0, .34, .52, .78][c.force], n = [0, 9, 16, 30][c.force]
      this.fx.push(new Eclat(t, P, dir, taille, T3, g, 10 + c.force * 2, 11 + c.force * 4), new Copeaux(t, P, dir, T3, n, 3.4 + c.force * 1.5, .75, g, 20 + c.force * 5))
      if (c.force > 1) this.fx.push(new Anneau(t + 1, P, dir.clone().add(new T.Vector3(-.5, 0, 0)).normalize(), taille * 1.7, T3, g, 13 + c.force * 3, .13))
      if (c.force > 2) this.fx.push(new Eclat(t + 4, P.clone().addScaledVector(dir, .12), dir, taille * .62, T3, g + 5, 9, 15), new Anneau(t, new T.Vector3(P.x, .02, P.z), new T.Vector3(0, 1, 0), 1.5, { ...T3, corps: 0xe7dccb, encre: 0x4d5f66 }, g + 2, 24, .1))
    })
    // --- Traînées
    // une traînée se dissout dès l'arrêt d'impact, sinon elle resterait figée à l'écran
    const finTrait = (a: number) => Math.min(this.jeu(a), ...F.coups.filter(c => this.adversaire && c.f <= a && c.f >= a - 3).map(c => this.jeu(c.f) + 2))
    F.traits.forEach((r, i) => {
      const [e, i1, i2] = nomOs(r.membre)
      const trace: Trace = f => { const a = this.lire(nom, e, f), b = this.lire(nom, i1, f).lerp(this.lire(nom, i2, f), .5); return [a.lerp(b, -.08), b] }
      this.fx.push(new Trainee(trace, t => this.image(t), this.jeu(r.de), finTrait(r.a), r.long ?? 6, T3, i * 2.3 + nom.length, 9, r.membre.startsWith('pied') ? .3 : .19))
    })
    for (const p of F.appuis ?? []) this.poudre(nom, p.f, p.membre, p.force ?? 1, p.sens ?? 0)
    // --- Spéciaux
    if (F.special === 'faille') {
      const t = this.jeu(22), P = this.lire(nom, 'LeftToeBase', 22), v = 8.5
      const fi = new Fissure(t, new T.Vector3(P.x * .4, 0, P.z + .02), T3, 2.9, v); this.fx.push(fi)
      const sol = new T.Vector3(P.x, .02, P.z), Y = new T.Vector3(0, 1, 0)
      this.fx.push(new Anneau(t, sol, Y, 1.15, T3, 3, 20, .16), new Eclat(t, new T.Vector3(P.x - .1, .1, P.z), Y, .42, T3, 6, 11, 13), new Copeaux(t, sol, new T.Vector3(0, 1, .35), { ...T3, corps: 0x8a7480 }, 22, 5.2, .9, 8, 34, 14))
      const th = t + (this.D - P.z - .15) / v * 60, H = new T.Vector3(-.08, .75, this.D - .12)
      if (this.adversaire) { this.touches.push({ t: th, force: 3 }); this.fx.push(new Eclat(th, H, Y, .72, T3, 9, 14, 20), new Copeaux(th, new T.Vector3(0, .2, this.D), Y, T3, 24, 7, .6, 5, 32, 10), new Poussiere(th, new T.Vector3(0, 0, this.D), null, 10, .8, .16, 6)) }
    }
    if (F.special === 'archer') {
      const t = this.jeu(50), P = this.lire(nom, 'RightHandMiddle2', 50)
      this.fx.push(new Arc(f => [this.lire(nom, 'LeftHandMiddle2', Math.min(f, 45)), this.lire(nom, 'RightHandMiddle2', Math.min(f, 45))], x => this.image(x), this.jeu(29), this.jeu(46), T3))
      this.fx.push(new Lance(t, P.clone().add(new T.Vector3(0, 0, -.1)), 5.6, T3, .2, 26))
      ;[.5, 1.15, 1.9].forEach((z, i) => this.fx.push(new Anneau(t + 1 + i * 2, P.clone().add(new T.Vector3(0, 0, z)), Z.clone().add(new T.Vector3(-.32, 0, 0)).normalize(), .62 + i * .16, T3, i, 18, .12)))
      for (const f of [33, 40]) this.fx.push(new Anneau(this.jeu(f), new T.Vector3(-.05, .02, -.05), new T.Vector3(0, 1, 0), 1, T3, f, 22, .07))
    }
    if (F.choc && this.adversaire) this.flash = this.jeu(fort.f)
    const fin = Math.max(this.anim.length, this.adversaire && this.touches.length ? this.touches[this.touches.length - 1].t + this.sequence(F).fin : 0) + 10
    while (this.anim.length < fin) this.anim.push(inf.frames)
    this.duree = this.anim.length
    for (const e of this.fx) this.gfx.add(e.objet)
  }
  private poudre(nom: string, f: number, m: 'piedG' | 'piedD', force: number, sens: -1 | 0 | 1) {
    const P = this.lire(nom, m === 'piedG' ? 'LeftToeBase' : 'RightToeBase', f), e = new Poussiere(this.jeu(f), new T.Vector3(P.x, 0, P.z), sens ? new T.Vector3(0, 0, sens) : null, Math.round(6 + 4 * force), .45 * force, .085 * (.6 + .4 * force), f + nom.length)
    this.fx.push(e); this.gfx.add(e.objet)
  }
  private sequence(F: Fiche) { return { fin: F.reaction === 'launch' ? 26 + 11 + 14 + 26 : F.reaction === 'ko' ? 92 : F.reaction === 'pliure' ? 40 : 24 } }

  /** Adversaire : quel clip, à quelle image, et où, `x` images après le dernier impact. */
  private subir(t: number, F: Fiche) {
    const i = this.touches.findLastIndex(h => t >= h.t), g = (t * .8 + 21) % this.infos.get('garde')!.frames
    if (i < 0) { this.b.poser('garde', g); this.b.racine.position.set(0, 0, this.D); return }
    const h = this.touches[i], der = i === this.touches.length - 1, stop = F.special === 'faille' ? 6 : ARRET[h.force as 1 | 2 | 3], brut = t - h.t, x = Math.max(0, brut - stop)
    const nom = der ? F.reaction : 'hit', R = der ? F.recul ?? .4 : this.reculs[i], avant = this.reculs.slice(0, i).reduce((a, b) => a + b, 0)
    const secoue = brut < stop ? Math.sin(brut * 2.6) * .022 * (1 - brut / stop) : 0
    let z = this.D + avant + secoue + R * (1 - (1 - clamp(x / (nom === 'launch' ? 30 : 20))) ** 2.4), y = 0
    const deb = brut < stop ? 1.6 : 1.6 + x, n = (k: string) => this.infos.get(k)!.frames
    if (nom === 'launch') {
      const vol = 28
      if (x < vol) { y = 1.75 * (x / vol) * (1 - x / vol) * 1.9; this.b.poser('launch', x % n('launch'), 'garde', g, 1 - clamp((brut + 1) / (stop + 4))) }
      else if (x < vol + 11) this.b.poser('down', x - vol, 'launch', 4, 1 - clamp((x - vol) / 3))
      else if (x < vol + 11 + 14) this.b.poser('rise', x - vol - 11, 'down', 11, 1 - clamp((x - vol - 11) / 3))
      else this.b.poser('garde', (x - vol - 25) % n('garde'))
    } else if (deb < n(nom)) this.b.poser(nom, deb, 'garde', g, 1 - clamp((brut + 2) / 4))
    else this.b.poser(nom === 'ko' ? 'ko' : 'garde', nom === 'ko' ? n('ko') : (deb - n(nom)) % n('garde'))
    this.b.racine.position.set(0, y, z)
  }

  cadre(l: number, h: number, ratio = 1) { this.largeur = l / h; this.rendu.setPixelRatio(ratio); this.rendu.setSize(l, h, false); this.cam.aspect = l / h; this.cam.updateProjectionMatrix() }
  private camera(t: number, F?: Fiche) {
    const etroit = clamp(1.5 / this.largeur, 1, 2.1), seul = !(F && this.adversaire)
    let c = seul ? .1 : Math.min(1.45, this.D * .55 + (F!.recul ?? 0) * .3)
    if (this.vue !== 'libre') {
      let d = (seul ? 5.4 : 5.35 + (F!.recul ?? 0) * .6 + Math.max(0, this.D - 1.4) * 1.1) * etroit
      const cible = new T.Vector3(0, seul ? .98 : 1, c)
      if (F?.special === 'archer' && this.adversaire) { const k = clamp((t - this.jeu(24)) / 24) * (1 - clamp((t - this.jeu(50)) / 5)); d *= 1 - .24 * k; cible.z -= .42 * k; cible.y += .12 * k }
      if (!seul && this.vue === 'cote') {      // la caméra suit l'adversaire projeté hors du cadre
        const bord = c + d * Math.tan(13 * Math.PI / 180) * this.largeur, m = Math.max(0, this.b.racine.position.z + (F!.reaction === 'ko' ? 1.3 : .95) - bord)
        c += m * .35; cible.z += m * .35; d += m * .65 / (Math.tan(13 * Math.PI / 180) * this.largeur)
      }
      const p = this.vue === 'cote' ? new T.Vector3(-d, 1.22, c - .25) : new T.Vector3(-d * .74, 1.75, c + d * .62)
      let s = 0; if (this.vfx) for (const h of this.touches) { const a = t - h.t; if (a >= 0 && a < 16) s += h.force * .011 * (1 - a / 16) ** 2 }
      if (this.vfx && F?.special === 'faille') { const a = t - this.jeu(22); if (a >= 0 && a < 18) s += .03 * (1 - a / 18) ** 2 }
      this.cam.position.copy(p).add(new T.Vector3(0, Math.sin(t * 2.9) * s, Math.sin(t * 2.3 + 1) * s)); this.cam.lookAt(cible.add(new T.Vector3(0, Math.sin(t * 2.9) * s, 0)))
    }
    this.cam.updateMatrixWorld()
  }
  aller(t: number) {
    const F = FICHES[this.nom] as Fiche | undefined
    this.a.poser(this.nom, this.image(t)); this.b.racine.visible = !!F && this.adversaire
    if (F && this.adversaire) this.subir(t, F)
    this.camera(t, F)
    this.gfx.visible = this.vfx; if (this.vfx) for (const e of this.fx) e.placer(t, this.cam)
    // Image d'impact : deux images où la salle s'efface et où les corps deviennent des aplats
    const a = Math.floor(t - this.flash), on = this.vfx && a >= 1 && a < 3
    this.mur.visible = this.sol.visible = this.marques.visible = !on; (this.scene.background as T.Color).set(on ? 0xfff1cf : 0x1b5867)
    this.a.aplat(on ? 0x24101c : null); this.b.aplat(on ? (F?.special ? 0x0a7f6c : 0xff5130) : null); for (const c of [...this.a.contour, ...this.b.contour]) c.visible = !on
    // L'adversaire s'éclaire au moment où il est touché
    if (!on && this.vfx && F) for (const h of this.touches) { const d = t - h.t; if (d >= 0 && d < 1) this.b.aplat(0xe9d6b4) }
    this.rendu.render(this.scene, this.cam)
  }
}
