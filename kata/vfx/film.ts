// Kata VFX : photographie et filme la salle d'essai, image par image.
//   npx tsx kata/vfx/film.ts pack.glb sortie/ planche nom[:t1,t2,…] …     (planches d'images)
//   npx tsx kata/vfx/film.ts pack.glb sortie/ film montage.json           (film 1280 × 720, 60 images/s)
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
const [pack, dir, mode, ...reste] = process.argv.slice(2), [W, H] = mode === 'planche' ? [640, 400] : [1280, 720]
mkdirSync(dir, { recursive: true })
const js = await build({ stdin: { contents: `import { Salle } from './scene.ts'; const s = window.s = new Salle(document.getElementById('c'), true); window.go = async b => { await s.charger(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); s.cadre(${W}, ${H}) }
// titre du plan, en bas à gauche, dans la police du jeu
const k = document.createElement('canvas'), g = k.getContext('2d'); k.width = ${W}; k.height = ${H}; window.titre = ''; window.sous = ''
window.im = (t, q = .93) => { s.aller(t); if (!window.titre) return s.rendu.domElement.toDataURL('image/jpeg', q)
  g.drawImage(s.rendu.domElement, 0, 0); g.fillStyle = s.mur.visible ? '#fff1cf' : '#24101c'; g.font = '64px Anton'; g.fillText(window.titre, 48, ${H} - 72); g.font = '600 24px Barlow'; g.fillText(window.sous, 50, ${H} - 34); return k.toDataURL('image/jpeg', q) }`, resolveDir: 'kata/vfx', loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022' })
const nav = await chromium.launch({ executablePath: existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ouvrir = async () => {
  const p = await nav.newPage({ viewport: { width: W, height: H } })
  p.on('pageerror', e => console.error('[page]', e.message)); p.on('console', m => { if (m.type() === 'error') console.error('[console]', m.text().slice(0, 600)) })
  await p.setContent('<body style="margin:0"><canvas id="c"></canvas>'); await p.addScriptTag({ content: js.outputFiles[0].text })
  await p.evaluate(async polices => { for (const [n, w, b] of polices) document.fonts.add(await new FontFace(n, `url(data:font/woff2;base64,${b})`, { weight: w }).load()) },
    [['Anton', '400', 'anton/files/anton-latin-400-normal'], ['Barlow', '600', 'barlow/files/barlow-latin-600-normal']].map(([n, w, f]) => [n, w, readFileSync(`node_modules/@fontsource/${f}.woff2`).toString('base64')]))
  await p.evaluate(b => (window as any).go(b), readFileSync(pack).toString('base64')); return p
}
const img = async (p: any, t: number) => Buffer.from((await p.evaluate((x: number) => (window as any).im(x), t)).slice(23), 'base64')
if (mode === 'planche') {
  const p = await ouvrir()
  for (const r of reste) {
    const [nom, ts, vue = 'cote'] = r.split(':')
    const duree = await p.evaluate(([n, v]: any) => { const s = (window as any).s; s.vue = v; s.choisir(n); return s.duree }, [nom, vue])
    const temps = ts ? ts.split(',').map(Number) : Array.from({ length: 12 }, (_, i) => Math.round(i * duree / 12))
    const fs: string[] = []
    for (const t of temps) { const f = `${dir}/_${nom}-${vue}-${t}.jpg`; writeFileSync(f, await img(p, t)); fs.push(f) }
    const col = Math.min(4, fs.length)
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...fs.flatMap(f => ['-i', f]), '-filter_complex', fs.length > 1 ? fs.map((_, i) => `[${i}]`).join('') + `xstack=inputs=${fs.length}:layout=${fs.map((_, i) => `${i % col * W}_${Math.floor(i / col) * H}`).join('|')}:fill=black` : 'null', `${dir}/${nom}${vue === 'cote' ? '' : '-' + vue}.jpg`])
    fs.forEach(f => rmSync(f)); console.log(`${nom} : ${duree} images`)
  }
} else {
  // Montage : [{ nom, vue, vitesse, de?, a?, vfx?, titre?, sous? }] ; chaque plan est rendu à part puis les plans sont réunis.
  const plans = JSON.parse(readFileSync(reste[0], 'utf8')) as any[], N = 3, sorties: string[] = []
  const pages = await Promise.all(Array.from({ length: N }, ouvrir)); let k = 0
  await Promise.all(pages.map(async p => {
    while (k < plans.length) {
      const i = k++, c = plans[i], out = `${dir}/_plan${String(i).padStart(2, '0')}.mp4`; sorties[i] = out
      const duree = await p.evaluate((c: any) => { const s = (window as any).s; s.vue = c.vue ?? 'cote'; s.vfx = c.vfx ?? true; (window as any).titre = c.titre ?? ''; (window as any).sous = c.sous ?? ''; s.choisir(c.nom); return s.duree }, c)
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '60', out], { stdio: ['pipe', 'inherit', 'inherit'] })
      for (let t = c.de ?? 0; t < Math.min(c.a ?? duree, duree); t += c.vitesse ?? 1) if (!ff.stdin.write(await img(p, t))) await new Promise(r => ff.stdin.once('drain', r))
      ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`plan ${i} ${c.nom}`)
    }
  }))
  writeFileSync(`${dir}/_liste.txt`, sorties.map(f => `file '${f.split('/').pop()}'`).join('\n'))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/_liste.txt`, '-c', 'copy', '-movflags', '+faststart', `${dir}/film.mp4`])
}
await nav.close()
