// Rend les vues du moodboard en PNG.
//   node moodboard/rendre.mjs <panneaux|vecteur|planche> <dossier> 'nom::style=anime&coup=kick&im=11' …
// MB_CLIPS : dossier qui contient drisse-rig.glb et les gestes Kata (<geste>.glb).
import {readFileSync, mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const [entree, dossier, ...vues] = process.argv.slice(2)
const clips = process.env.MB_CLIPS ?? 'moodboard/clips'
const js = buildSync({entryPoints: [`moodboard/${entree}.ts`], bundle: true, write: false, format: 'iife', loader: {'.woff2': 'dataurl'}}).outputFiles[0].contents
mkdirSync(dossier, {recursive: true})
const serveur = createServer((q, r) => {
  const u = q.url.split('?')[0]
  if (u === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><meta charset=utf-8><body><script src=/j.js></script>') }
  else if (u === '/j.js') { r.setHeader('content-type', 'text/javascript'); r.end(js) }
  else try { r.end(readFileSync(`${clips}/${u.replace('/mb/', '')}`)) } catch { r.statusCode = 404; r.end() }
}).listen(0)
const nav = await chromium.launch({executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
await Promise.all(vues.map(async v => {
  const [nom, qs = ''] = v.split('::')
  const p = await nav.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 2})
  p.on('pageerror', e => { console.error(nom, e.message); process.exitCode = 1 })
  await p.goto(`http://127.0.0.1:${serveur.address().port}/?${qs}`)
  await p.waitForFunction('window.fini===true')
  await p.screenshot({path: `${dossier}/${nom}.png`})
  console.log(`${dossier}/${nom}.png`)
}))
await nav.close(); serveur.close()
