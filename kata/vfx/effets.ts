// Kata VFX : effets de combat dessinés à l'encre, calés sur les images des animations.
// Tout est une fonction du temps (aucun état accumulé) : on peut avancer, reculer, mettre en pause,
// ralentir, et une relecture redonne exactement la même image. Dépend seulement de three.js.
import * as T from 'three'

export type Teinte = { encre: number, corps: number, clair: number }
export const TEINTES = {
  braise: { encre: 0x24101c, corps: 0xff5130, clair: 0xfff1cf },   // coups physiques
  ambre: { encre: 0x22130a, corps: 0xffa51f, clair: 0xfff6cc },    // Faille : la roche en fusion
  jade: { encre: 0x05201f, corps: 0x12d6b0, clair: 0xe9fff4 },     // Archer : l'arc de lumière
} satisfies Record<string, Teinte>

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const out = (u: number, p = 3) => 1 - (1 - clamp(u)) ** p
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const rnd = (seed: number) => { let i = seed * 17.31; return () => hash(i += 1.618) }

const NOISE = /* glsl */`
float h1(float n){ return fract(sin(n*91.17)*4379.31); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return n2(p)*.6 + n2(p*2.1+7.)*.28 + n2(p*4.3+3.)*.12; }
float cut(float d){ float w=max(fwidth(d),1e-4); return smoothstep(-w,w,d); }`
const COMMUN = { transparent: true, depthWrite: false, side: T.DoubleSide } as const
const teinteU = (t: Teinte) => ({ encre: { value: new T.Color(t.encre) }, corps: { value: new T.Color(t.corps) }, clair: { value: new T.Color(t.clair) } })

/** Base commune : un effet se place dans le groupe et se dessine pour un âge donné, en images (60 par seconde). */
export abstract class Effet {
  objet = new T.Group()
  constructor(public debut: number, public duree: number) { this.objet.visible = false }
  /** `t` : image du jeu, arrêts d'impact compris. */
  placer(t: number, cam: T.Camera) {
    const a = t - this.debut
    this.objet.visible = a >= 0 && a < this.duree
    if (this.objet.visible) this.dessiner(a, a / this.duree, cam)
  }
  protected abstract dessiner(age: number, u: number, cam: T.Camera): void
  jeter() { this.objet.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose?.() }) }
}

// ------------------------------------------------------------------ Éclat : l'étoile d'impact, face à la caméra.
const ECLAT_F = /* glsl */`
uniform float u, graine, pointes; uniform vec3 encre, corps, clair; varying vec2 p;
${NOISE}
float etoile(vec2 q, float n, float s, float creux){
  float a = atan(q.y,q.x)/6.28318*n + s; float id=floor(a), f=abs(fract(a)-.5)*2.;
  float len = mix(.45,1.,h1(mod(id,n)+graine*7.+s)); 
  return mix(creux, len, pow(1.-f,1.6)) - length(q);
}
void main(){
  float ouv = 1.-pow(1.-min(u*2.6,1.),3.);
  vec2 q = p / max(ouv,.05);
  float mange = smoothstep(.22,1.,u);                      // l'étoile se vide depuis le centre
  float trou = mange*1.15 - length(q) + (fbm(q*5.+graine)-.5)*.5*mange;
  float e0 = etoile(q, pointes, 0., .34), e1 = etoile(q*1.16, pointes, .0, .27), e2 = etoile(q*1.75, pointes, .35, .3);
  float A = cut(e0) * (1.-cut(trou));
  if (A < .01) discard;
  vec3 c = mix(encre, corps, cut(e1)); c = mix(c, clair, cut(e2) * (1.-smoothstep(.45,.7,u)));
  gl_FragColor = vec4(c, A);
  #include <colorspace_fragment>
}`
const FACE_V = 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }'
export class Eclat extends Effet {
  mat: T.ShaderMaterial
  constructor(debut: number, public ou: T.Vector3, public dir: T.Vector3, public taille: number, t: Teinte, graine = 1, pointes = 13, duree = 15) {
    super(debut, duree)
    this.mat = new T.ShaderMaterial({ ...COMMUN, depthTest: false, uniforms: { u: { value: 0 }, graine: { value: graine }, pointes: { value: pointes }, ...teinteU(t) }, vertexShader: FACE_V, fragmentShader: ECLAT_F })
    const m = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), this.mat); m.renderOrder = 20; this.objet.add(m); this.objet.position.copy(ou)
  }
  dessiner(_: number, u: number, cam: T.Camera) {
    this.mat.uniforms.u.value = u
    const m = this.objet.children[0]
    // étiré dans le sens du coup, tel que la caméra le voit
    const d = this.dir.clone().transformDirection(cam.matrixWorldInverse), a = Math.atan2(d.y, d.x), plat = Math.hypot(d.x, d.y)
    m.quaternion.copy(cam.quaternion).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a))
    m.scale.set(this.taille * (1 + .55 * plat), this.taille * (1 - .12 * plat), 1)
  }
}

// ------------------------------------------------------------------ Anneau : onde de choc (au sol, face à la caméra ou perpendiculaire au coup).
const ANNEAU_F = /* glsl */`
uniform float u, graine, epais; uniform vec3 encre, corps, clair; varying vec2 p;
${NOISE}
void main(){
  float r=length(p), a=atan(p.y,p.x);
  float R=.96*(1.-pow(1.-u,2.6)), e=epais*(1.-u)*(1.-.35*u);
  float br=(n2(vec2(a*3.+graine*9., 2.))-.5);
  float d=e*(1.+br*.9)-abs(r-R+e);
  float ronge=fbm(vec2(a*6.+graine, r*9.))-smoothstep(.35,1.,u)*1.05;
  float A=cut(d)*cut(ronge+.02); if(A<.01) discard;
  vec3 c=mix(encre,corps,cut(d-e*.24)); c=mix(c,clair,cut(d-e*.66));
  gl_FragColor=vec4(c,A);
  #include <colorspace_fragment>
}`
export class Anneau extends Effet {
  mat: T.ShaderMaterial
  constructor(debut: number, ou: T.Vector3, public normale: T.Vector3 | null, public rayon: number, t: Teinte, graine = 1, duree = 18, epais = .16) {
    super(debut, duree)
    this.mat = new T.ShaderMaterial({ ...COMMUN, uniforms: { u: { value: 0 }, graine: { value: graine }, epais: { value: epais }, ...teinteU(t) }, vertexShader: FACE_V, fragmentShader: ANNEAU_F })
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat); m.renderOrder = 6; this.objet.add(m); this.objet.position.copy(ou); m.scale.setScalar(rayon)
    if (normale) m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normale)
  }
  dessiner(_: number, u: number, cam: T.Camera) { this.mat.uniforms.u.value = u; 
    const m = this.objet.children[0]
    if (!this.normale) { m.quaternion.copy(cam.quaternion); return }
    if (Math.abs(this.normale.y) > .99) return                  // onde au sol
    // jamais vu par la tranche : la normale garde au moins 40 % vers la caméra
    const v = cam.getWorldPosition(new T.Vector3()).sub(this.objet.position).normalize(), n = this.normale.clone(), k = n.dot(v), s = k < 0 ? -1 : 1
    if (Math.abs(k) < .4) n.addScaledVector(v, -k).normalize().multiplyScalar(Math.sqrt(1 - .16)).addScaledVector(v, .4 * s)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n.normalize())
  }
}

// ------------------------------------------------------------------ Copeaux : éclats d'encre projetés, avec frottement et gravité.
export class Copeaux extends Effet {
  im: T.InstancedMesh; bords: T.InstancedMesh; g: { v: T.Vector3, o: T.Vector3, l: number, w: number, vie: number }[] = []
  constructor(debut: number, public ou: T.Vector3, dir: T.Vector3, t: Teinte, n = 16, force = 5, ouverture = .8, graine = 1, duree = 26, public poids = 7) {
    super(debut, duree)
    const r = rnd(graine + .5), base = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir.clone().normalize())
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, s = Math.sqrt(r()) * ouverture, v = new T.Vector3(Math.cos(a) * s, Math.sin(a) * s, 1).normalize().applyQuaternion(base)
      this.g.push({ v: v.multiplyScalar(force * (.45 + r() * .9)), o: v.clone().multiplyScalar(.012), l: .1 + r() * .2, w: .012 + r() * .02, vie: .55 + r() * .45 })
    }
    const geo = new T.BufferGeometry()   // losange étiré : pointe en avant, queue longue
    geo.setAttribute('position', new T.Float32BufferAttribute([0, .3, 0, .5, 0, 0, 0, -.7, 0, -.5, 0, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3])
    const mat = (c: number) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, depthTest: true })
    this.bords = new T.InstancedMesh(geo, mat(t.encre), n); this.im = new T.InstancedMesh(geo, mat(t.corps), n)
    for (let i = 0; i < n; i++) this.im.setColorAt(i, i % 3 === 0 ? new T.Color(t.clair) : new T.Color(t.corps))
    ;(this.im.material as T.MeshBasicMaterial).color.set(0xffffff)
    for (const m of [this.bords, this.im]) { m.frustumCulled = false; m.renderOrder = 18; this.objet.add(m) }
  }
  dessiner(age: number, _: number, cam: T.Camera) {
    const s = age / 60, k = 6, M = new T.Matrix4(), look = cam.getWorldDirection(new T.Vector3())
    this.g.forEach((g, i) => {
      const f = (1 - Math.exp(-k * s)) / k, p = this.ou.clone().add(g.o).addScaledVector(g.v, f); p.y -= this.poids * s * s * .5
      const vel = g.v.clone().multiplyScalar(Math.exp(-k * s)); vel.y -= this.poids * s
      const u = clamp(age / (this.duree * g.vie)), y = vel.clone().addScaledVector(look, -vel.dot(look)).normalize(), x = y.clone().cross(look).normalize()
      const w = g.w * (1 - u ** 3) * (p.y < .01 ? 0 : 1), l = g.l * clamp(.35 + vel.length() * .22, 0, 1.6) * (1 - u ** 2)
      this.im.setMatrixAt(i, M.makeBasis(x.clone().multiplyScalar(w * 2 + 1e-6), y.clone().multiplyScalar(l + 1e-6), look).setPosition(p))
      this.bords.setMatrixAt(i, M.makeBasis(x.multiplyScalar(w ? w * 2 + .018 : 1e-6), y.multiplyScalar(w ? l + .035 : 1e-6), look).setPosition(p.addScaledVector(look, .012)))
    })
    this.im.instanceMatrix.needsUpdate = this.bords.instanceMatrix.needsUpdate = true
  }
}

// ------------------------------------------------------------------ Traînée : la surface balayée par le membre qui frappe.
const TRAINEE_F = /* glsl */`
uniform float force, graine; uniform vec3 encre, corps, clair; varying vec2 p;
${NOISE}
void main(){                                       // p.x : 0 = tête, 1 = queue ; p.y : 0 = bout du membre, 1 = intérieur
  float larg = pow(1.-p.x,.7) * (.42+.58*smoothstep(0.,.14,p.x)), y = p.y - .2*p.x;   // la queue finit en pointe, sur le trajet du membre
  float fil = n2(vec2(p.x*3.+graine*5., p.y*13.)), gros = n2(vec2(p.x*2.2-graine, p.y*4.5));
  float d = min(larg*.98 - y - .2*p.x*gros, y + .02);
  float A = cut(d) * cut(fil + .5 - p.x*1.25 + (force-1.)*1.6) * step(.001,force);
  if(A<.01) discard;
  vec3 c = mix(corps, encre, cut(y - larg*.62 - (fil-.5)*.4));
  c = mix(c, clair, cut(larg*.26 - y + (gros-.5)*.12) * cut(.72-p.x));
  gl_FragColor=vec4(c, A*mix(.96,.72,p.x));
  #include <colorspace_fragment>
}`
export type Trace = (f: number) => [T.Vector3, T.Vector3]   // bout du membre, point intérieur, à l'image d'animation f
// La bande est tournée vers la caméra : un coup horizontal vu de côté garde ainsi une vraie épaisseur.
export class Trainee extends Effet {
  mat: T.ShaderMaterial; geo: T.BufferGeometry; n = 36
  /** `anim(t)` : image d'animation affichée à l'image de jeu t. La traînée vit de a à b puis se dissout. */
  constructor(public trace: Trace, public anim: (t: number) => number, debut: number, public fin: number, public long: number, t: Teinte, graine = 1, public fonte = 9, public epais = .24) {
    super(debut, fin - debut + fonte)
    this.mat = new T.ShaderMaterial({ ...COMMUN, uniforms: { force: { value: 1 }, graine: { value: graine }, ...teinteU(t) }, vertexShader: 'attribute vec2 st; varying vec2 p; void main(){ p=st; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: TRAINEE_F })
    this.geo = new T.BufferGeometry()
    const st: number[] = [], ix: number[] = [], C = 5
    for (let i = 0; i <= this.n; i++) for (let j = 0; j <= C; j++) { st.push(i / this.n, j / C); if (i < this.n && j < C) { const a = i * (C + 1) + j; ix.push(a, a + 1, a + C + 1, a + 1, a + C + 2, a + C + 1) } }
    this.geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(st.length / 2 * 3), 3)); this.geo.setAttribute('st', new T.Float32BufferAttribute(st, 2)); this.geo.setIndex(ix)
    const m = new T.Mesh(this.geo, this.mat); m.frustumCulled = false; m.renderOrder = 8; this.objet.add(m)
  }
  dessiner(age: number, _: number, cam: T.Camera) {
    const t = this.debut + age, oeil = cam.getWorldPosition(new T.Vector3()), reste = clamp((t - this.fin) / this.fonte)
    const tete = this.anim(Math.min(t, this.fin)), pos = this.geo.attributes.position as T.BufferAttribute
    const deb = Math.max(this.anim(this.debut), tete - this.long * (1 - reste * .75))
    let sens: T.Vector3 | null = null, avant: T.Vector3 | null = null; const vue = cam.getWorldDirection(new T.Vector3()), st = this.geo.attributes.st as T.BufferAttribute, longueur: number[] = []
    for (let i = 0; i <= this.n; i++) {
      const f = tete + (deb - tete) * i / this.n, [a, c] = this.trace(f), ecart = avant ? a.clone().sub(avant) : new T.Vector3(), tan = this.trace(f + .25)[0].sub(this.trace(f - .25)[0])
      const w = tan.cross(oeil.clone().sub(a)); if (w.lengthSq() > 1e-9) w.normalize(); else w.copy(sens ?? c.clone().sub(a).normalize())
      if (w.dot(sens ?? c.clone().sub(a)) < 0) w.negate()      // toujours du même côté, celui du corps
      avant = a.clone(); longueur.push((longueur[i - 1] ?? 0) + ecart.addScaledVector(vue, -ecart.dot(vue)).length())
      sens = w.clone(); const b = a.clone().addScaledVector(w, this.epais * .8).add(c.clone().sub(a).multiplyScalar(.25)); a.addScaledVector(w, -this.epais * .2)
      for (let j = 0; j <= 5; j++) { const q = a.clone().lerp(b, j / 5); pos.setXYZ(i * 6 + j, q.x, q.y, q.z) }
    }
    // l'effilage suit la longueur vue à l'écran : pas de bout carré quand le membre vient vers la caméra
    const L = Math.max(1e-4, longueur[this.n]); for (let i = 0; i <= this.n; i++) for (let j = 0; j <= 5; j++) st.setX(i * 6 + j, longueur[i] / L)
    pos.needsUpdate = st.needsUpdate = true; this.mat.uniforms.force.value = (1 - reste) * clamp((tete - deb) / 1.5)
  }
}

// ------------------------------------------------------------------ Poussière : boules de fumée dessinées, au ras du sol.
const FUMEE_V = /* glsl */`attribute vec2 info; varying vec2 vI; varying vec3 vN, vP; void main(){ vI=info; vP=position; vN=normalize(normalMatrix*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`
const FUMEE_F = /* glsl */`
uniform vec3 ombre, corps, clair; varying vec2 vI; varying vec3 vN, vP; ${NOISE}
void main(){
  float n=fbm(vP.xy*3.2+vI.y*17.)*.6+fbm(vP.zy*3.2+vI.y*5.)*.4;
  if (n < vI.x*1.02-.08) discard;
  float l=dot(normalize(vN), normalize(vec3(-.35,.85,.4)));
  vec3 c=mix(ombre,corps,step(-.05,l)); c=mix(c,clair,step(.55,l));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
export class Poussiere extends Effet {
  im: T.InstancedMesh; info: T.InstancedBufferAttribute; g: { d: T.Vector3, r: number, vie: number, h: number }[] = []
  /** `dir` : sens dominant (null = en couronne). */
  constructor(debut: number, public ou: T.Vector3, dir: T.Vector3 | null, n = 9, public force = .7, public taille = .13, graine = 1, duree = 34) {
    super(debut, duree)
    const r = rnd(graine + 3)
    for (let i = 0; i < n; i++) {
      const a = dir ? Math.atan2(dir.x, dir.z) + (r() - .5) * 1.5 : (i + r() * .6) / n * Math.PI * 2, l = .35 + r() * .75
      this.g.push({ d: new T.Vector3(Math.sin(a) * l, 0, Math.cos(a) * l), r: .5 + r() * .75, vie: .6 + r() * .4, h: r() })
    }
    const geo = new T.IcosahedronGeometry(1, 3); this.info = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('info', this.info)
    this.im = new T.InstancedMesh(geo, new T.ShaderMaterial({ vertexShader: FUMEE_V, fragmentShader: FUMEE_F, uniforms: { ombre: { value: new T.Color(0x77687a) }, corps: { value: new T.Color(0xb9aba6) }, clair: { value: new T.Color(0xece2d2) } } }), n)
    this.im.frustumCulled = false; this.objet.add(this.im)
  }
  dessiner(age: number) {
    const M = new T.Matrix4()
    this.g.forEach((g, i) => {
      const u = clamp(age / (this.duree * g.vie)), s = this.taille * g.r * (.45 + out(u * 2.2) * .75) * (u >= 1 ? 0 : 1), e = out(u, 3.2) * this.force
      M.makeScale(s * 1.15, s * .85, s).setPosition(this.ou.x + g.d.x * e, s * .45 + u * .12 * g.h, this.ou.z + g.d.z * e)
      this.im.setMatrixAt(i, M); this.info.setXY(i, clamp((u - .3) / .7), g.h)
    })
    this.im.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true
  }
}

// ------------------------------------------------------------------ Ruban face à la caméra : arc, corde, fissure, lance.
const RUBAN_F = /* glsl */`
uniform float force, graine, t; uniform vec3 encre, corps, clair; varying vec2 p;
${NOISE}
void main(){                                       // p.x : le long, 0 à 1 ; p.y : -1 à 1 en travers
  float b=fbm(vec2(p.x*9.-t*.11+graine*3., p.y*1.6+graine));
  float d=force*(.72+.5*b)-abs(p.y); float A=cut(d); if(A<.01) discard;
  vec3 c=mix(encre,corps,cut(d-.2*force)); c=mix(c,clair,cut(d-.5*force));
  gl_FragColor=vec4(c,A);
  #include <colorspace_fragment>
}`
export class Ruban {
  mesh: T.Mesh; mat: T.ShaderMaterial; geo = new T.BufferGeometry()
  constructor(public n: number, t: Teinte, graine = 1, ordre = 12, plat = false) {
    this.mat = new T.ShaderMaterial({ ...COMMUN, depthTest: !plat || true, uniforms: { force: { value: 1 }, graine: { value: graine }, t: { value: 0 }, ...teinteU(t) }, vertexShader: 'attribute vec2 st; varying vec2 p; void main(){ p=st; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: RUBAN_F })
    const st: number[] = [], ix: number[] = []
    for (let i = 0; i <= n; i++) { st.push(i / n, -1, i / n, 1); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
    this.geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3)); this.geo.setAttribute('st', new T.Float32BufferAttribute(st, 2)); this.geo.setIndex(ix)
    this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = ordre
  }
  /** `larg(u)` : demi-largeur en mètres. `cote` : direction en travers imposée (ruban posé au sol). */
  tracer(pts: (u: number) => T.Vector3, larg: (u: number) => number, cam: T.Camera, force = 1, t = 0, cote?: T.Vector3) {
    const pos = this.geo.attributes.position as T.BufferAttribute, eye = cam.getWorldPosition(new T.Vector3())
    for (let i = 0; i <= this.n; i++) {
      const u = i / this.n, q = pts(u), tan = pts(Math.min(1, u + .01)).sub(pts(Math.max(0, u - .01)))
      const s = (cote ? cote.clone() : tan.cross(eye.clone().sub(q))).normalize().multiplyScalar(larg(u))
      pos.setXYZ(i * 2, q.x - s.x, q.y - s.y, q.z - s.z); pos.setXYZ(i * 2 + 1, q.x + s.x, q.y + s.y, q.z + s.z)
    }
    pos.needsUpdate = true; this.mat.uniforms.force.value = force; this.mat.uniforms.t.value = t
  }
}

// ------------------------------------------------------------------ Faille (spécial) : le sol se fend vers l'adversaire et des lames de roche en sortent.
export class Fissure extends Effet {
  veine: Ruban; lames: T.InstancedMesh; g: { z: number, x: number, h: number, w: number, rx: number, rz: number, ry: number }[] = []
  constructor(debut: number, public ou: T.Vector3, t: Teinte, public longueur = 3.2, public vitesse = 9, public n = 24, duree = 62, graine = 4) {
    super(debut, duree)
    this.veine = new Ruban(70, t, graine, 3); this.objet.add(this.veine.mesh)
    const r = rnd(graine)
    for (let i = 0; i < n; i++) {
      const u = (i + .35) / n, cote = i % 2 ? 1 : -1, fin = Math.sin(Math.PI * (.22 + .7 * u))
      this.g.push({ z: u * longueur + .1, x: cote * (.05 + r() * .13), h: (.22 + r() * .2 + .5 * u ** 1.6) * (.65 + .5 * fin), w: .06 + r() * .05 + .04 * u, rx: .35 + r() * .3, rz: -cote * (.12 + r() * .4), ry: r() * 6 })
    }
    const geo = new T.ConeGeometry(1, 1, 5, 1).translate(0, .5, 0).toNonIndexed(); geo.computeVertexNormals()
    const mat = new T.ShaderMaterial({ uniforms: { ...teinteU(t), roche: { value: new T.Color(0x4a3a4c) }, haut: { value: new T.Color(0x9a8478) } },
      vertexShader: 'varying vec3 vN; varying float y; void main(){ y=position.y; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 encre,corps,clair,roche,haut; varying vec3 vN; varying float y;
        void main(){ float l=dot(normalize(vN),normalize(vec3(-.7,.45,-.25))); vec3 c=l>.45?haut:l>-.1?roche:encre; float b=y+abs(vN.x)*.08; c=b<.16?clair:b<.34?corps:c; gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` })
    this.lames = new T.InstancedMesh(geo, mat, n); this.lames.frustumCulled = false; this.objet.add(this.lames)
  }
  private x(z: number) { return (hash(Math.floor(z * 4.5)) * (1 - z * 4.5 % 1) + hash(Math.floor(z * 4.5) + 1) * (z * 4.5 % 1) - .5) * .3 * clamp(z * 3) }
  dessiner(age: number, u: number, cam: T.Camera) {
    const front = Math.min(this.longueur, age / 60 * this.vitesse), M = new T.Matrix4(), meurt = clamp((u - .62) / .38)
    this.veine.tracer(k => new T.Vector3(this.ou.x + this.x(k * front), .012, this.ou.z + k * front), k => .14 * (1 - k * .35) * (k > .93 ? (1 - k) / .07 : 1) * (.75 + .5 * hash(Math.floor(k * front * 7))), cam, 1 - meurt, age, new T.Vector3(1, 0, 0))
    this.g.forEach((g, i) => {
      const a = age - g.z / this.vitesse * 60, k = a <= 0 ? 0 : a < 4 ? out(a / 4, 2) * 1.16 : a < 9 ? 1.16 - .16 * ((a - 4) / 5) : 1, s = k * (1 - meurt ** 2)
      const q = new T.Quaternion().setFromEuler(new T.Euler(g.rx, 0, g.rz)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), g.ry))
      M.compose(new T.Vector3(this.ou.x + g.x + this.x(g.z), -.03, this.ou.z + g.z), q, new T.Vector3(g.w * (s > .01 ? 1 : 1e-4), Math.max(1e-4, g.h * s), g.w * (s > .01 ? 1 : 1e-4)))
      this.lames.setMatrixAt(i, M)
    })
    this.lames.instanceMatrix.needsUpdate = true
  }
}

// ------------------------------------------------------------------ Arc de lumière (super) : il se bande entre les deux mains, puis la corde claque.
export class Arc extends Effet {
  bois: Ruban; corde: Ruban; trait: Ruban; flux: Ruban[] = []
  constructor(public mains: (f: number) => [T.Vector3, T.Vector3], public anim: (t: number) => number, debut: number, public lache: number, t: Teinte) {
    super(debut, lache - debut + 8)
    this.bois = new Ruban(40, t, 2, 13); this.corde = new Ruban(24, t, 5, 12); this.trait = new Ruban(20, t, 7, 14)
    this.objet.add(this.bois.mesh, this.corde.mesh, this.trait.mesh)
    for (let i = 0; i < 9; i++) { const r = new Ruban(10, t, i, 11); this.flux.push(r); this.objet.add(r.mesh) }
  }
  dessiner(age: number, _: number, cam: T.Camera) {
    const t = this.debut + age, [av, ar] = this.mains(this.anim(Math.min(t, this.lache))), L = this.lache - this.debut
    const k = out(age / 12, 2), parti = clamp((t - this.lache) / 8), axe = av.clone().sub(ar).normalize(), haut = new T.Vector3(0, 1, 0).addScaledVector(axe, -axe.y).normalize()
    const H = .78 * k, c = av.clone().addScaledVector(axe, .05), f = (1 - parti) * (.75 + .25 * k), courbe = .24 + .1 * age / L
    const P = (v: number) => c.clone().addScaledVector(haut, v * H).addScaledVector(axe, -courbe * v * v * k + (Math.abs(v) > .86 ? (Math.abs(v) - .86) * .5 : 0))
    this.bois.tracer(u => P(u * 2 - 1), u => .045 * (1 - Math.abs(u * 2 - 1) ** 3) + .008, cam, f, age * 3)
    const nock = parti > 0 ? P(1).add(P(-1)).multiplyScalar(.5) : ar
    this.corde.tracer(u => u < .5 ? P(-1).lerp(nock, u * 2) : nock.clone().lerp(P(1), u * 2 - 1), () => .013, cam, f, age)
    this.trait.tracer(u => ar.clone().lerp(av.clone().addScaledVector(axe, .22), u), u => (.016 + .02 * age / L + .004 * Math.sin(age * 1.9)) * (u > .82 ? (1 - u) / .18 * 1.7 : .35 + .65 * u), cam, parti ? 0 : clamp((age - 8) / 10), age * 4)
    this.flux.forEach((r, i) => {                 // traits d'énergie aspirés vers la main arrière
      const v = ((age * .055 + hash(i * 3.3)) % 1), a = hash(i + .7) * 6.28, d = new T.Vector3(Math.sin(a) * .5, Math.cos(a), -.35 + hash(i * 2.1) * .5).multiplyScalar(.75)
      const s = (x: number) => ar.clone().addScaledVector(d, (1 - x) ** 1.4)
      r.tracer(u => s(clamp(v + u * .16)), u => .014 * Math.sin(Math.PI * u), cam, parti || v > .86 ? 0 : clamp(age / 10) * Math.sin(Math.PI * v), age)
    })
  }
}

// ------------------------------------------------------------------ Lance : le trait décoché, avec ses anneaux de percée.
export class Lance extends Effet {
  coeur: Ruban; fils: Ruban[] = []
  constructor(debut: number, public ou: T.Vector3, public portee: number, t: Teinte, public larg = .2, duree = 20) {
    super(debut, duree); this.coeur = new Ruban(50, t, 3, 15); this.objet.add(this.coeur.mesh)
    for (let i = 0; i < 6; i++) { const r = new Ruban(80, t, i * 2.3, 14); this.fils.push(r); this.objet.add(r.mesh) }
  }
  dessiner(age: number, u: number, cam: T.Camera) {
    const tete = out(age / 5, 2) * this.portee, queue = clamp((u - .3) / .7) ** 1.6 * this.portee, w = this.larg * (1 - u ** 1.5)
    const P = (z: number) => this.ou.clone().add(new T.Vector3(0, 0, z))
    this.coeur.tracer(k => P(queue + (tete - queue) * k), k => w * Math.sin(Math.PI * clamp(k * .82 + .16)) ** .7, cam, 1, age * 5)
    this.fils.forEach((r, i) => {
      const a = i / 6 * 6.28, R = (.16 + .1 * hash(i)) * (1 + u * .8)
      r.tracer(k => { const z = queue + (tete - queue) * k, b = a + z * 3.4 - age * .32; return P(z).add(new T.Vector3(Math.cos(b) * R, Math.sin(b) * R, 0)) }, k => .018 * Math.sin(Math.PI * k) * (1 - u), cam, 1, age * 2)
    })
  }
}
