import * as T from 'three'

// Effets visuels : une seule passe instanciée pour toutes les particules
// additives, une pour la poussière, des rubans de traînée et des arcs
// électriques. Tout est procédural (formes dessinées dans le shader).

export const P = { star: 0, ring: 1, flare: 2, shard: 3, puff: 4, line: 5, hex: 6, cross: 7 } as const

interface Part {
  type: number
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  size: number; grow: number; stretch: number
  rot: number; spin: number
  r: number; g: number; b: number; a: number
  life: number; age: number
  drag: number; grav: number
  seed: number
}

const vert = /* glsl */`
attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iColor; attribute vec4 iParam;
varying vec2 vUv; varying vec4 vColor; varying vec4 vParam;
void main(){
  vUv = position.xy;
  vColor = iColor; vParam = iParam;
  vec4 mv = viewMatrix * vec4(iPos, 1.);
  float c = cos(iSize.z), s = sin(iSize.z);
  vec2 q = position.xy * vec2(iSize.x * iSize.w, iSize.x);
  mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mv;
}`
const frag = /* glsl */`
varying vec2 vUv; varying vec4 vColor; varying vec4 vParam;
void main(){
  int t = int(vParam.x + .5);
  float age = vParam.y, seed = vParam.z;
  vec2 p = vUv * 2.;
  float r = length(p), a = atan(p.y, p.x);
  float v = 0.;
  vec3 col = vColor.rgb;
  if(t == 0){ // étoile d'impact : rayons irréguliers
    float n = 7. + floor(seed * 4.);
    float spikes = pow(abs(cos(a * n * .5 + seed * 6.)), 18. + seed * 20.);
    float len = mix(.35, 1., fract(sin(floor((a + 3.1416) / 6.2832 * n) * 91.7 + seed * 13.) * 43758.5));
    v = smoothstep(len, len * .2, r) * spikes + smoothstep(.42, .0, r) * 1.2;
    v *= 1. - age;
    col = mix(col, vec3(1.), smoothstep(.35, 0., r));
  } else if(t == 1){ // anneau d'onde
    float rr = mix(.2, 1., sqrt(age));
    v = smoothstep(.09, .0, abs(r - rr)) * (1. - age);
  } else if(t == 2){ // halo
    v = exp(-r * r * 5.) * (1. - age);
  } else if(t == 3){ // éclat (losange)
    v = step(abs(p.x) * .5 + abs(p.y), 1.) * (1. - age * age);
    col = mix(col, vec3(1.), .35);
  } else if(t == 4){ // poussière
    v = smoothstep(1., .55, r) * (1. - age) * .8;
  } else if(t == 5){ // trait de vitesse
    v = smoothstep(1., .0, abs(p.y)) * smoothstep(1., .6, abs(p.x)) * (1. - age);
  } else if(t == 6){ // hexagone de garde
    vec2 q = abs(p);
    float h = max(q.x * .866 + q.y * .5, q.y);
    float rr = mix(.55, .95, age);
    v = smoothstep(.08, .0, abs(h - rr)) * (1. - age) + step(h, rr) * .18 * (1. - age);
  } else { // croix lumineuse
    v = (exp(-abs(p.y) * 30.) + exp(-abs(p.x) * 30.)) * smoothstep(1., .2, r) * (1. - age);
  }
  if(v < .003) discard;
  gl_FragColor = vec4(col * v * vColor.a, v * vColor.a);
}`

class Pool {
  parts: Part[] = []
  mesh: T.InstancedMesh
  pos: T.InstancedBufferAttribute
  size: T.InstancedBufferAttribute
  color: T.InstancedBufferAttribute
  param: T.InstancedBufferAttribute
  constructor(public max: number, blending: T.Blending, dark: boolean) {
    const g = new T.InstancedBufferGeometry()
    const quad = new T.PlaneGeometry(1, 1)
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    this.pos = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3)
    this.size = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.color = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.param = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    for (const a of [this.pos, this.size, this.color, this.param]) a.setUsage(T.DynamicDrawUsage)
    g.setAttribute('iPos', this.pos); g.setAttribute('iSize', this.size); g.setAttribute('iColor', this.color); g.setAttribute('iParam', this.param)
    const m = new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: !dark, blending })
    if (dark) m.blending = T.NormalBlending
    this.mesh = new T.InstancedMesh(g, m, max)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.mesh.renderOrder = dark ? 3 : 5
  }
  spawn(p: Partial<Part>) {
    if (this.parts.length >= this.max) this.parts.shift()
    this.parts.push({ type: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: .5, grow: 0, stretch: 1, rot: 0, spin: 0, r: 1, g: 1, b: 1, a: 1, life: .3, age: 0, drag: 0, grav: 0, seed: Math.random(), ...p })
  }
  update(dt: number) {
    const ps = this.parts
    let n = 0
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]
      p.age += dt
      if (p.age >= p.life) continue
      const k = Math.exp(-p.drag * dt)
      p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      p.rot += p.spin * dt
      p.size += p.grow * dt
      ps[n++] = p
    }
    ps.length = n
    for (let i = 0; i < n; i++) {
      const p = ps[i]
      this.pos.setXYZ(i, p.x, p.y, p.z)
      this.size.setXYZW(i, Math.max(0, p.size), 0, p.rot, p.stretch)
      this.color.setXYZW(i, p.r, p.g, p.b, p.a)
      this.param.setXYZW(i, p.type, p.age / p.life, p.seed, 0)
    }
    this.mesh.count = n
    for (const a of [this.pos, this.size, this.color, this.param]) a.needsUpdate = true
  }
}

// Ruban de traînée : surface balayée entre coude et poing sur les
// dernières images. Donne l'équivalent 3D d'un « smear frame ».
export class Trail {
  mesh: T.Mesh
  private n = 9
  private a: T.Vector3[] = []
  private b: T.Vector3[] = []
  private w: number[] = []
  private geo: T.BufferGeometry
  private posAttr: T.BufferAttribute
  private alphaAttr: T.BufferAttribute
  constructor(color: T.Color) {
    this.geo = new T.BufferGeometry()
    this.posAttr = new T.BufferAttribute(new Float32Array(this.n * 2 * 3), 3)
    this.alphaAttr = new T.BufferAttribute(new Float32Array(this.n * 2), 1)
    this.posAttr.setUsage(T.DynamicDrawUsage); this.alphaAttr.setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute('position', this.posAttr)
    this.geo.setAttribute('alpha', this.alphaAttr)
    const idx: number[] = []
    for (let i = 0; i < this.n - 1; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    this.geo.setIndex(idx)
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { color: { value: color } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(mix(color, vec3(1.), vA * vA * .6) * vA, vA); }',
    })
    this.mesh = new T.Mesh(this.geo, mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    for (let i = 0; i < this.n; i++) { this.a.push(new T.Vector3()); this.b.push(new T.Vector3()); this.w.push(0) }
  }
  push(tip: T.Vector3, root: T.Vector3, weight: number) {
    const a = this.a.pop()!, b = this.b.pop()!
    this.w.pop()
    a.copy(tip); b.lerpVectors(tip, root, .55)
    this.a.unshift(a); this.b.unshift(b); this.w.unshift(weight)
    for (let i = 0; i < this.n; i++) {
      const f = (1 - i / (this.n - 1)) * this.w[i]
      this.posAttr.setXYZ(i * 2, this.a[i].x, this.a[i].y, this.a[i].z)
      this.posAttr.setXYZ(i * 2 + 1, this.b[i].x, this.b[i].y, this.b[i].z)
      this.alphaAttr.setX(i * 2, f * .9)
      this.alphaAttr.setX(i * 2 + 1, 0)
    }
    this.posAttr.needsUpdate = true; this.alphaAttr.needsUpdate = true
  }
}

// Arcs électriques : segments brisés régénérés à chaque image.
export class Arcs {
  mesh: T.LineSegments
  private attr: T.BufferAttribute
  private n = 0
  constructor(private max = 240, color = new T.Color('#9ff8ff')) {
    const g = new T.BufferGeometry()
    this.attr = new T.BufferAttribute(new Float32Array(max * 2 * 3), 3)
    this.attr.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', this.attr)
    this.mesh = new T.LineSegments(g, new T.LineBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }
  begin() { this.n = 0 }
  bolt(a: T.Vector3, b: T.Vector3, jag = .06, segs = 6) {
    let px = a.x, py = a.y, pz = a.z
    for (let i = 1; i <= segs; i++) {
      if (this.n >= this.max) return
      const t = i / segs
      const j = i === segs ? 0 : jag
      const x = a.x + (b.x - a.x) * t + (Math.random() - .5) * j
      const y = a.y + (b.y - a.y) * t + (Math.random() - .5) * j
      const z = a.z + (b.z - a.z) * t + (Math.random() - .5) * j
      this.attr.setXYZ(this.n * 2, px, py, pz)
      this.attr.setXYZ(this.n * 2 + 1, x, y, z)
      this.n++
      px = x; py = y; pz = z
    }
  }
  end() {
    this.mesh.geometry.setDrawRange(0, this.n * 2)
    this.attr.needsUpdate = true
  }
}

export class FX {
  group = new T.Group()
  glow = new Pool(400, T.AdditiveBlending, false)
  dust = new Pool(120, T.NormalBlending, true)
  arcs = new Arcs()
  constructor() {
    this.group.add(this.dust.mesh, this.glow.mesh, this.arcs.mesh)
  }
  update(dt: number) { this.glow.update(dt); this.dust.update(dt) }

  /** Impact. weight 0..3, dir = sens de la frappe (±1), color = teinte du personnage. */
  impact(x: number, y: number, dir: number, weight: number, color: T.Color, counter = false) {
    const z = .35
    const s = [.55, .8, 1.15, 1.6][weight]
    const c = counter ? new T.Color('#ff3b3b') : color
    this.glow.spawn({ type: P.flare, x, y, z, size: s * 1.6, life: .18 + weight * .04, r: c.r, g: c.g, b: c.b, a: .9 })
    this.glow.spawn({ type: P.star, x, y, z, size: s * 1.3, grow: s * 2, life: .14 + weight * .05, rot: Math.random() * 6, r: 1, g: .95, b: .8 })
    this.glow.spawn({ type: P.star, x, y, z: z + .05, size: s * .9, grow: s * 3, life: .1 + weight * .04, rot: Math.random() * 6, r: c.r, g: c.g, b: c.b })
    this.glow.spawn({ type: P.ring, x, y, z, size: s * 1.2, grow: s * 6, life: .22 + weight * .06, r: c.r, g: c.g, b: c.b, a: .9 })
    if (weight >= 2) this.glow.spawn({ type: P.cross, x, y, z: z + .1, size: s * 3.2, grow: s * 2, life: .16, r: 1, g: 1, b: 1, a: .9, rot: .3 })
    const shards = 6 + weight * 5
    for (let i = 0; i < shards; i++) {
      const a = (Math.random() - .5) * Math.PI * 1.2 + (dir > 0 ? 0 : Math.PI)
      const v = 3 + Math.random() * (4 + weight * 3)
      this.glow.spawn({
        type: P.shard, x, y, z: z + (Math.random() - .5) * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, vz: (Math.random() - .5) * 2,
        size: .05 + Math.random() * .06 * (1 + weight * .3), stretch: 3, rot: a - Math.PI / 2, life: .25 + Math.random() * .25, drag: 4, grav: 9,
        r: Math.random() < .5 ? 1 : c.r, g: Math.random() < .5 ? 1 : c.g, b: Math.random() < .5 ? .9 : c.b,
      })
    }
    // traits de vitesse dans le sens du coup
    for (let i = 0; i < 2 + weight * 2; i++) {
      const a = (Math.random() - .5) * .5 + (dir > 0 ? 0 : Math.PI)
      this.glow.spawn({ type: P.line, x: x + Math.cos(a) * .2, y: y + (Math.random() - .5) * .4, z, vx: Math.cos(a) * 14, vy: Math.sin(a) * 2, size: .03, stretch: 22, rot: a, life: .12, drag: 6, r: 1, g: 1, b: 1, a: .7 })
    }
  }
  block(x: number, y: number, dir: number, weight: number) {
    const z = .35
    this.glow.spawn({ type: P.hex, x, y, z, size: .7 + weight * .15, life: .22, r: .45, g: .85, b: 1 })
    this.glow.spawn({ type: P.flare, x, y, z, size: .7, life: .12, r: .5, g: .8, b: 1, a: .7 })
    for (let i = 0; i < 5 + weight * 2; i++) {
      const a = (Math.random() - .5) * 2.2 + (dir > 0 ? Math.PI : 0)
      const v = 2 + Math.random() * 3
      this.glow.spawn({ type: P.shard, x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, size: .04, stretch: 3, rot: a - Math.PI / 2, life: .2, drag: 5, grav: 6, r: .7, g: .9, b: 1 })
    }
  }
  parry(x: number, y: number) {
    const z = .4
    this.glow.spawn({ type: P.flare, x, y, z, size: 3, life: .35, r: 1, g: 1, b: 1, a: .9 })
    this.glow.spawn({ type: P.ring, x, y, z, size: 1, grow: 14, life: .4, r: 1, g: 1, b: 1 })
    this.glow.spawn({ type: P.cross, x, y, z, size: 5, grow: 3, life: .3, r: 1, g: .95, b: .7 })
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2
      this.glow.spawn({ type: P.line, x, y, z, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, size: .03, stretch: 18, rot: a, life: .2, drag: 5, r: 1, g: 1, b: 1 })
    }
  }
  dustPuff(x: number, y: number, n: number, spread: number, color = new T.Color('#c9b9e8')) {
    for (let i = 0; i < n; i++) {
      const s = Math.random() < .5 ? -1 : 1
      this.dust.spawn({ type: P.puff, x: x + (Math.random() - .5) * .3, y: y + .05, z: (Math.random() - .5) * .4, vx: s * (1 + Math.random() * spread), vy: .4 + Math.random() * .8, size: .18 + Math.random() * .18, grow: .9, life: .35 + Math.random() * .3, drag: 4, r: color.r, g: color.g, b: color.b, a: .55 })
    }
  }
  shockwave(x: number, y: number, color: T.Color, size = 1) {
    this.glow.spawn({ type: P.ring, x, y, z: .3, size: .4 * size, grow: 9 * size, life: .45, r: color.r, g: color.g, b: color.b })
    this.glow.spawn({ type: P.flare, x, y, z: .3, size: 2 * size, life: .3, r: color.r, g: color.g, b: color.b, a: .8 })
  }
  ember(x: number, y: number, color: T.Color) {
    this.glow.spawn({ type: P.flare, x: x + (Math.random() - .5) * .2, y: y + (Math.random() - .5) * .2, z: .2, vx: (Math.random() - .5), vy: 1 + Math.random(), size: .08 + Math.random() * .08, life: .3 + Math.random() * .3, drag: 2, r: color.r, g: color.g, b: color.b })
  }
}
