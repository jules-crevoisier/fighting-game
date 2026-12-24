// Regarder un GLB tel quel (pose de repos) : npx tsx kata/voir.ts modele.glb sortie.png "x,y,z" "cx,cy,cz" [fov]
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const [file, out, pos, target, fov = '25'] = process.argv.slice(2)
const js = await build({ stdin: { contents: `
import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
window.go = async (b64, pos, target, fov) => {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(900, 900); document.body.appendChild(r.domElement)
  const s = new T.Scene(); s.background = new T.Color(0x30343f); s.add(new T.HemisphereLight(0xffffff, 0x555555, 2.2)); const d = new T.DirectionalLight(0xffffff, 2); d.position.set(-2, 4, 3); s.add(d)
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const g = await new Promise((a, b) => new GLTFLoader().parse(bin.buffer, '', a, b)); s.add(g.scene)
  g.scene.traverse(o => { if (o.isMesh) o.frustumCulled = false })
  const c = new T.PerspectiveCamera(fov, 1, .01, 50); c.position.set(...pos); c.lookAt(...target); r.render(s, c)
}`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, write: false, format: 'iife' })
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 900, height: 900 } })
await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: js.outputFiles[0].text })
await p.evaluate(([b64, pos, target, fov]) => (window as any).go(b64, pos, target, fov), [readFileSync(file).toString('base64'), pos.split(',').map(Number), target.split(',').map(Number), +fov] as const)
writeFileSync(out, await p.screenshot()); await b.close()
