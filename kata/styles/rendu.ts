// Essais de styles : filme Echo dans les 4 styles côte à côte, avec les clips Kata.
//   npx tsx kata/styles/rendu.ts film   <clips> <sortie.mp4>
//   npx tsx kata/styles/rendu.ts poses  <clips> <sortie.png>
//   npx tsx kata/styles/rendu.ts mobile <clips> <sortie.png>   (taille réelle sur téléphone)
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const [mode, clipsDir, out] = process.argv.slice(2)
const OUT = 'kata/styles/out'
const STYLES = [
  ['actuel', `${OUT}/echo-base.glb`, 'Actuel (maillage + texture)'],
  ['lowpoly', `${OUT}/echo-lowpoly.glb`, 'A · Low poly facetté'],
  ['toon', `${OUT}/echo-toon.glb`, 'B · Aplats toon'],
  ['epure', `${OUT}/echo-epure.glb`, 'C · Silhouette épurée'],
] as const
const CLIPS = ['garde', 'jab', 'cross', 'hook', 'kick', 'uppercut', 'hit', 'block', 'sweep', 'stun', 'guard']

const js = await build({ stdin: { contents: `
import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
const parse = b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return new Promise((a, b) => new GLTFLoader().parse(bin.buffer, '', a, b)) }
const grad = n => { const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) d.fill(Math.round(255 * (0.35 + 0.65 * i / (n - 1))), i * 4, i * 4 + 4); const t = new T.DataTexture(d, n, 1); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }
function outline(mesh, w) {
  const m = new T.MeshBasicMaterial({ color: 0x0a0a0e, side: T.BackSide })
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\\n transformed += normalize(objectNormal) * ' + w.toFixed(4) + ';') }
  const o = new T.SkinnedMesh(mesh.geometry, m); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; return o
}
function dress(root, style, tint) {
  const meshes = []; root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o) })
  for (const o of meshes) {
    o.frustumCulled = false
    const map = o.material.map
    let m
    if (style === 'actuel') { m = new T.MeshStandardMaterial({ map, roughness: .85 }) }
    else if (style === 'lowpoly') m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    else if (style === 'toon') m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad(3) })
    else m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad(2) })
    if (o.morphTargetInfluences) o.morphTargetInfluences.fill(0)
    m.color.set(tint); o.material = m
    o.parent.add(outline(o, style === 'actuel' ? .006 : style === 'lowpoly' ? .009 : .014))
  }
}
let R, W, H, scenes = []
window.setup = async (styles, clips, w, h, cols, rows) => {
  W = w; H = h
  R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(w * cols, h * rows); R.setScissorTest(true); document.body.appendChild(R.domElement)
  R.outputColorSpace = T.SRGBColorSpace
  const C = {}; for (const [n, b] of Object.entries(clips)) C[n] = (await parse(b)).animations[0]
  window.C = C
  for (const [i, [id, b64]] of styles.entries()) {
    const g = await parse(b64)
    const s = new T.Scene(); s.background = new T.Color(0x1b1d2e); s.fog = new T.Fog(0x1b1d2e, 7, 16)
    s.add(new T.HemisphereLight(0xdfe6ff, 0x3a3048, 2.6)); const d = new T.DirectionalLight(0xffffff, 3.2); d.position.set(-3, 5, 2); s.add(d)
    const rim = new T.DirectionalLight(0x66e0ff, 1.2); rim.position.set(3, 2, -3); s.add(rim)
    const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshLambertMaterial({ color: 0x2b2e44 })); floor.rotation.x = -Math.PI / 2; s.add(floor)
    const grid = new T.GridHelper(40, 40, 0x4b5070, 0x3a3e58); grid.position.y = .002; s.add(grid)
    const a = g.scene, b = clone(g.scene)
    dress(a, id, 0xffffff); dress(b, id, 0xffc27a)
    b.position.z = 1.3; b.rotation.y = Math.PI
    s.add(a, b)
    const ma = new T.AnimationMixer(a), mb = new T.AnimationMixer(b)
    scenes.push({ s, ma, mb, a, b, x: i % cols, y: Math.floor(i / cols) })
  }
}
function pose(mixer, name, t) {
  mixer.stopAllAction(); const act = mixer.clipAction(window.C[name]); act.play(); act.time = 0; mixer.setTime(0); act.time = Math.min(t, window.C[name].duration - 1e-4); mixer.update(0)
}
window.frame = (pa, pb, cam) => {
  for (const S of scenes) {
    pose(S.ma, pa[0], pa[1]); pose(S.mb, pb[0], pb[1])
    const c = new T.PerspectiveCamera(cam[6], W / H, .05, 60); c.position.set(cam[0], cam[1], cam[2]); c.lookAt(cam[3], cam[4], cam[5])
    R.setViewport(S.x * W, (cam[7] - 1 - S.y) * H, W, H); R.setScissor(S.x * W, (cam[7] - 1 - S.y) * H, W, H); R.render(S.s, c)
  }
}
window.duration = n => window.C[n].duration
`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, write: false, format: 'iife' })

const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const cols = mode === 'film' ? 2 : 4, rows = mode === 'film' ? 2 : 1
const [w, h] = mode === 'film' ? [960, 540] : mode === 'mobile' ? [240, 300] : [480, 640]
const p = await b.newPage({ viewport: { width: w * cols, height: h * rows } })
p.on('console', m => console.log('[page]', m.text()))
await p.setContent('<body style="margin:0;overflow:hidden"></body>'); await p.addScriptTag({ content: js.outputFiles[0].text })
const clips = Object.fromEntries(CLIPS.map(c => [c, readFileSync(`${clipsDir}/${c}.glb`).toString('base64')]))
await p.evaluate(([st, cl, w, h, c, r]) => (window as any).setup(st, cl, w, h, c, r),
  [STYLES.map(([id, f]) => [id, readFileSync(f).toString('base64')]), clips, w, h, cols, rows] as const)
const dur: Record<string, number> = {}
for (const c of CLIPS) dur[c] = await p.evaluate(n => (window as any).duration(n), c)

async function label(png: Buffer, file: string, names: string[], cw: number, ch: number) {
  // titres par ffmpeg drawtext
  writeFileSync('/tmp/_l.png', png)
  const f = names.map((n, i) => `drawtext=text='${n}':x=${(i % cols) * cw + 18}:y=${Math.floor(i / cols) * ch + 14}:fontsize=${mode === 'mobile' ? 14 : 30}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8`).join(',')
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', '/tmp/_l.png', '-vf', f, file])
}

if (mode === 'film') {
  // P1 enchaîne, P2 encaisse ou bloque au moment du contact
  const P1 = [['garde', .5], ['jab'], ['cross'], ['garde', .35], ['hook'], ['garde', .3], ['jab'], ['jab'], ['cross'], ['garde', .4], ['kick'], ['garde', .35], ['uppercut'], ['garde', .4], ['sweep'], ['garde', .6]] as [string, number?][]
  const seqA: [string, number, number][] = []; let t = 0
  for (const [n, d] of P1) { const L = d ?? dur[n]; seqA.push([n, t, L]); t += L }
  const T = t
  const contact: Record<string, number> = { jab: 4, cross: 5, hook: 7, kick: 10, uppercut: 7, sweep: 8 }
  const reaction: Record<string, string> = { jab: 'block', cross: 'hit', hook: 'hit', kick: 'block', uppercut: 'stun', sweep: 'hit' }
  const seqB: [string, number][] = []
  for (const [n, s] of seqA) if (contact[n]) seqB.push([reaction[n], s + contact[n] / 60])
  const at = (seq: [string, number, number][], t: number): [string, number] => { for (const [n, s, L] of seq) if (t >= s && t < s + L) return n === 'garde' ? ['garde', (t % dur.garde)] : [n, t - s]; return ['garde', t % dur.garde] }
  const atB = (t: number): [string, number] => { let cur: [string, number] = ['garde', t % dur.garde]; for (const [n, s] of seqB) if (t >= s && t < s + dur[n]) cur = [n, t - s]; return cur }
  const dir = '/tmp/film'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir)
  const fps = 30, n = Math.round(T * fps)
  for (let i = 0; i < n; i++) {
    const tt = i / fps
    await p.evaluate(([a, b, c]) => (window as any).frame(a, b, c), [at(seqA, tt), atB(tt), [-5.4, 1.2, .65, 0, .92, .65, 26, rows]] as const)
    writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, await p.screenshot())
  }
  const f = STYLES.map(([, , nm], i) => `drawtext=text='${nm}':x=${(i % 2) * 960 + 18}:y=${Math.floor(i / 2) * 540 + 14}:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8`).join(',')
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(fps), '-i', `${dir}/%04d.png`, '-vf', f, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out])
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', out, '-vf', 'setpts=2.5*PTS', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out.replace('.mp4', '-ralenti.mp4')])
} else {
  // poses : garde de 3/4 face ; mobile : vue de jeu à la taille d'un téléphone
  const rowsSpec = mode === 'poses'
    ? [[['garde', .2], ['garde', .2], [3.4, 1.4, 4.0, 0, .95, .35, 26, 1]], [['kick', 10 / 60], ['hit', .1], [-4.6, 1.2, 2.6, 0, .9, .65, 30, 1]], [['uppercut', 7 / 60], ['stun', .1], [-4.4, 1.15, -1.3, 0, 1.0, .52, 30, 1]]]
    : [[['cross', 5 / 60], ['hit', .08], [-5.4, 1.2, .65, 0, .92, .65, 26, 1]]]
  const shots: string[] = []
  for (const [i, [a, bb, cam]] of rowsSpec.entries()) {
    await p.evaluate(([a, b, c]) => (window as any).frame(a, b, c), [a, bb, cam] as any)
    const f = `/tmp/_p${i}.png`; await label(await p.screenshot(), f, STYLES.map(s => s[2]), w, h); shots.push(f)
  }
  if (shots.length === 1) writeFileSync(out, readFileSync(shots[0]))
  else execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...shots.flatMap(s => ['-i', s]), '-filter_complex', `vstack=inputs=${shots.length}`, out])
}
await b.close()
console.log('ok', out)
