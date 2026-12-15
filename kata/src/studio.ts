// Kata : studio de rendu automatique (Chromium sans écran + three.js).
import { build } from 'esbuild'
import { chromium, type Page, type Browser } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Rig } from './rig.ts'
import { locals, type Solved } from './pose.ts'

const here = dirname(fileURLToPath(import.meta.url))
export type Cam = { pos: number[], target: number[], fov?: number }
export const CAMS = {
  jeu: { pos: [-6.4, 1.12, .12], target: [0, .98, .12], fov: 18.5 },
  face: { pos: [0, 1.2, 6.2], target: [0, .98, 0], fov: 18.5 },
  dos: { pos: [0, 1.2, -6.2], target: [0, .98, 0], fov: 18.5 },
  trois: { pos: [-3.9, 1.7, 4.3], target: [0, .93, .1], fov: 19 },
  autre: { pos: [6.4, 1.12, .12], target: [0, .98, .12], fov: 18.5 },
  dessus: { pos: [0, 7, .1], target: [0, 0, .1], fov: 20 },
} satisfies Record<string, Cam>

export class Studio {
  browser!: Browser; page!: Page
  constructor(public rig: Rig, public w = 640, public h = 720) { }
  async open() {
    const out = await build({ entryPoints: [join(here, '../viewer/viewer.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'silent' })
    const exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
    this.browser = await chromium.launch({ executablePath: process.env.KATA_CHROMIUM || exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
    this.page = await this.browser.newPage({ viewport: { width: this.w, height: this.h } })
    this.page.on('pageerror', e => console.error('[page]', e.message))
    await this.page.setContent(`<html><body style="margin:0;background:#111;overflow:hidden"><div id="tag" style="position:fixed;left:10px;top:8px;font:600 20px/1.2 system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;white-space:pre"></div><div id="bar" style="position:fixed;left:0;bottom:0;height:10px;width:100%"></div></body></html>`)
    await this.page.addScriptTag({ content: out.outputFiles[0].text })
    const n = await this.page.evaluate(([b, names, w, h]) => (window as any).init(b, names, w, h), [readFileSync(this.rig.file).toString('base64'), this.rig.joints.map(j => j.name), this.w, this.h] as const)
    if (n < this.rig.joints.length - 2) throw new Error(`os non retrouvés dans la visionneuse (${n}/${this.rig.joints.length})`)
    return this
  }
  async close() { await this.browser.close() }
  frameOf(sv: Solved) { const l = locals(this.rig, sv); return { q: l.q.flatMap(q => [q.x, q.y, q.z, q.w]), hips: l.hips.toArray() } }
  async shot(sv: Solved, cam: Cam, opt: { tag?: string, bar?: string, debug?: any, xray?: boolean, silhouette?: boolean, raw?: boolean } = {}) {
    const k = opt.raw ? 1 : this.rig.scale   // cadrage à l'échelle du personnage
    cam = { ...cam, pos: cam.pos.map(x => x * k), target: cam.target.map(x => x * k) }
    const url = await this.page.evaluate(([f, c, o]) => {
      const W = window as any
      W.pose(f); W.camera(c.pos, c.target, c.fov ?? 30); W.debug(o.debug ?? null, !!o.xray); W.silhouette(!!o.silhouette)
      document.getElementById('tag')!.textContent = o.tag ?? ''; document.getElementById('tag')!.style.color = o.silhouette ? '#000' : '#fff'
      document.getElementById('bar')!.style.background = o.bar ?? 'transparent'
      W.shot(); return ''
    }, [this.frameOf(sv), cam, opt] as const)
    void url
    return await this.page.screenshot({ type: 'png' })
  }
}

/** Assemble des images en planche (grille) ou en vidéo avec ffmpeg. */
export function sheet(files: string[], cols: number, out: string) {
  const rows = Math.ceil(files.length / cols)
  const dir = dirname(out); mkdirSync(dir, { recursive: true })
  const list = join(dir, '.sheet.txt'); writeFileSync(list, files.map(f => `file '${f}'\nduration 1`).join('\n'))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `tile=${cols}x${rows}`, '-frames:v', '1', out])
  rmSync(list)
}
export function video(pattern: string, fps: number, out: string) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', pattern, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out])
}
