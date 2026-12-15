import * as T from 'three'

// Arènes générées par le code. Chaque arène : ciel peint par shader, plan
// de sol à motifs, silhouettes en couches pour la profondeur, enseignes
// lumineuses. Tout reste lisible derrière les combattants (valeurs sombres,
// saturation contrôlée au centre).

export interface StageDef {
  id: string
  name: string
  sky: [string, string, string] // haut, horizon, sol lointain
  sun: string
  floor: [string, string]
  accent: string
  accent2: string
  rim: string
  key: string
  fill: string
  fog: string
}

export const stages: StageDef[] = [
  { id: 'toit', name: 'TOIT SOLAIRE', sky: ['#1a1240', '#ff6b5a', '#ffb07a'], sun: '#ffe6a8', floor: ['#2b2140', '#3a2d55'], accent: '#ff4f8b', accent2: '#3df2ff', rim: '#ffb38a', key: '#fff1de', fill: '#5b3fd0', fog: '#4b2a5e' },
  { id: 'quai', name: 'QUAI MINUIT', sky: ['#050816', '#123a66', '#1f6f8f'], sun: '#bff4ff', floor: ['#121a2c', '#1c2a42'], accent: '#3df2ff', accent2: '#ffcf1f', rim: '#7fe7ff', key: '#dff4ff', fill: '#2a3fb0', fog: '#0f2340' },
  { id: 'serre', name: 'SERRE ÉMERAUDE', sky: ['#062217', '#2a8a5c', '#c9f27a'], sun: '#f6ffd0', floor: ['#14261d', '#1f3a2b'], accent: '#c6ff3d', accent2: '#ff7ad9', rim: '#d4ff9a', key: '#fffbe8', fill: '#2f6b7a', fog: '#173a2c' },
]

const skyVert = /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`
const skyFrag = /* glsl */`
uniform vec3 top, mid, low, sun; uniform float time; varying vec3 vP;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main(){
  vec3 d = normalize(vP);
  float h = d.y;
  vec3 c = mix(low, mid, smoothstep(-.05, .12, h));
  c = mix(c, top, smoothstep(.1, .55, h));
  // disque solaire graphique avec bandes horizontales
  vec2 s = vec2(atan(d.x, -d.z), h) - vec2(.0, .16);
  float r = length(s * vec2(1., 1.1));
  float disc = smoothstep(.2, .195, r);
  float bands = step(.5, fract((h - .05) * 38.)) + step(.17, h);
  c = mix(c, sun, disc * clamp(bands, 0., 1.) );
  c += sun * .35 * exp(-r * 4.5);
  // étoiles
  vec2 g = floor(vec2(atan(d.x, -d.z) * 120., h * 120.));
  float st = step(.997, hash(g)) * smoothstep(.25, .6, h);
  c += st * .6 * (.6 + .4 * sin(time * 2. + g.x));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`

const floorFrag = /* glsl */`
uniform vec3 a, b, accent, accent2, fog; uniform float time; varying vec3 vW;
void main(){
  vec2 p = vW.xz;
  // dalles et bande centrale peinte
  vec2 g = abs(fract(p * vec2(.8, 1.2)) - .5);
  float tile = step(.48, max(g.x, g.y));
  vec3 c = mix(a, b, .5 + .5 * sin(p.x * .7) * .2);
  c = mix(c, c * .75, tile);
  float lane = smoothstep(.04, .02, abs(abs(p.y) - 1.3)) ;
  c = mix(c, accent * .8, lane * .7);
  float ring = smoothstep(.04, .0, abs(length(p * vec2(1., 2.2)) - 3.)) ;
  c = mix(c, accent2, ring * .55);
  // chevrons au centre
  float chev = step(.75, fract(p.x * .5 + abs(p.y) * .5 - time * .05)) * step(abs(p.y), .25) * step(abs(p.x), 5.6);
  c = mix(c, accent * .55, chev * .35);
  float d = length(vW.xz - vec2(0., 0.));
  c = mix(c, fog, smoothstep(6., 16., d) * .9 + smoothstep(-1., -6., vW.z) * .4);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`
const floorVert = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

const cityFrag = /* glsl */`
uniform vec3 col, win, fog; uniform float depth, time; varying vec3 vW; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 cell = floor(vW.xy * vec2(2.2, 2.6));
  float lit = step(.78, hash(cell + floor(vW.z)));
  vec2 f = fract(vW.xy * vec2(2.2, 2.6));
  float w = step(.25, f.x) * step(f.x, .75) * step(.3, f.y) * step(f.y, .7);
  vec3 c = mix(col, win, w * lit * (.6 + .3 * sin(time * .5 + cell.x)));
  // haut des toits éclairé par le ciel
  c += fog * .25 * smoothstep(.0, 1., fract(vW.y * .1));
  c = mix(c, fog, depth);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`
const cityVert = /* glsl */`varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

export class Stage {
  group = new T.Group()
  uniforms: { time: { value: number } } = { time: { value: 0 } }
  constructor(public def: StageDef) {
    const c = (h: string) => new T.Color(h)
    const time = this.uniforms.time
    const sky = new T.Mesh(new T.SphereGeometry(60, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, vertexShader: skyVert, fragmentShader: skyFrag,
      uniforms: { top: { value: c(def.sky[0]) }, mid: { value: c(def.sky[1]) }, low: { value: c(def.sky[2]) }, sun: { value: c(def.sun) }, time },
    }))
    sky.renderOrder = -10
    this.group.add(sky)
    const floor = new T.Mesh(new T.PlaneGeometry(60, 30), new T.ShaderMaterial({
      vertexShader: floorVert, fragmentShader: floorFrag,
      uniforms: { a: { value: c(def.floor[0]) }, b: { value: c(def.floor[1]) }, accent: { value: c(def.accent) }, accent2: { value: c(def.accent2) }, fog: { value: c(def.fog) }, time },
    }))
    floor.rotation.x = -Math.PI / 2
    this.group.add(floor)
    // couches de silhouettes urbaines
    let seed = def.id.length * 977
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let layer = 0; layer < 3; layer++) {
      const z = -18 - layer * 12
      const depth = .3 + layer * .22
      const mat = new T.ShaderMaterial({
        vertexShader: cityVert, fragmentShader: cityFrag,
        uniforms: { col: { value: c(def.floor[0]).multiplyScalar(.45) }, win: { value: c(layer % 2 ? def.accent : def.accent2).multiplyScalar(.8) }, fog: { value: c(def.sky[2]).lerp(c(def.fog), .45) }, depth: { value: depth }, time },
      })
      const geos: T.BufferGeometry[] = []
      for (let x = -60 - layer * 20; x < 60 + layer * 20;) {
        const w = 2 + rnd() * 4, h = 1.5 + rnd() * (3 + layer * 5) + (rnd() < .12 ? 8 : 0)
        const g = new T.BoxGeometry(w, h, 1.5)
        g.translate(x + w / 2, h / 2 - .1, z - rnd() * 2)
        geos.push(g)
        x += w + rnd() * .5
      }
      this.group.add(new T.Mesh(merge(geos), mat))
    }
    // balustrade et projecteurs au premier plan arrière
    const railMat = new T.MeshBasicMaterial({ color: c(def.accent) })
    const rail = new T.Mesh(new T.BoxGeometry(30, .05, .05), railMat)
    rail.position.set(0, 1.1, -3.6)
    this.group.add(rail)
    const rail2 = rail.clone(); rail2.position.y = .55; this.group.add(rail2)
    const postGeo = new T.BoxGeometry(.08, 1.15, .08)
    const postMat = new T.MeshBasicMaterial({ color: c(def.floor[0]).multiplyScalar(.5) })
    for (let x = -14; x <= 14; x += 1.6) { const p = new T.Mesh(postGeo, postMat); p.position.set(x, .57, -3.6); this.group.add(p) }
    // panneaux holographiques
    for (const [x, y, w, h, col] of [[-6.5, 3.4, 2.6, 1.3, def.accent], [7, 4.2, 3.2, 1.1, def.accent2], [1.5, 6.2, 4, .7, def.accent]] as [number, number, number, number, string][]) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c(col), transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false }))
      m.position.set(x, y, -6.5)
      this.group.add(m)
      const edge = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(w, h)), new T.LineBasicMaterial({ color: c(col) }))
      edge.position.copy(m.position)
      this.group.add(edge)
    }
  }
  update(t: number) { this.uniforms.time.value = t }
}

function merge(gs: T.BufferGeometry[]) {
  let n = 0, ni = 0
  for (const g of gs) { n += g.attributes.position.count; ni += g.index!.count }
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni)
  let o = 0, oi = 0
  for (const g of gs) {
    pos.set(g.attributes.position.array as Float32Array, o * 3)
    uv.set(g.attributes.uv.array as Float32Array, o * 2)
    const I = g.index!.array
    for (let i = 0; i < I.length; i++) idx[oi + i] = I[i] + o
    o += g.attributes.position.count; oi += I.length
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(new T.BufferAttribute(idx, 1))
  return g
}
