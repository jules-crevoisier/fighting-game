// Kata : fabrique, contrôle et filme un mouvement.
//   npx tsx kata/kata.ts <fichier du mouvement> [--sans-rendu] [--debug] [--rig chemin.glb] [--seul jab,cross]
// Sorties dans kata/out/<nom>/ : rapport.json, planche.png, film.mp4, ralenti.mp4, <nom>.glb
import { bake, FPS, type Move } from './src/motion.ts'
import { check, printReport, capsulesAt, collisions, centerOfMass, support } from './src/check.ts'
import { Studio, CAMS, sheet, video } from './src/studio.ts'
import { exportGlb, exportJson } from './src/export.ts'
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const flag = (n: string) => args.includes(n)
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const file = args.find(a => !a.startsWith('--') && a !== opt('--rig') && a !== opt('--sortie') && a !== opt('--seul'))!
if (opt('--rig')) process.env.KATA_RIG = opt('--rig')
const { rig } = await import('./src/kit.ts')
const mod = await import(resolve(file))
const seul = opt('--seul')?.split(',')   // --seul jab,cross : ne refait que ces mouvements
const moves: Move[] = (Object.values(mod).filter((m: any) => m && m.keys && m.name) as Move[]).filter(m => !seul || seul.includes(m.name))
let allOk = true
const st = flag('--sans-rendu') ? null : await new Studio(rig, 640, 720).open()
for (const move of moves) {
  const bk = bake(rig, move), rep = check(rig, bk)
  printReport(rep); allOk &&= rep.ok
  if (bk.adapted) console.log(`  poses adaptées à la morphologie : bras écartés du corps de ${(bk.adapted / rig.scale * 100).toFixed(1)} cm au plus`)
  const dir = resolve(`kata/out/${opt('--sortie') ? opt('--sortie') + '/' : ''}${move.name}`), tmp = `${dir}/tmp`
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true })
  writeFileSync(`${dir}/rapport.json`, JSON.stringify(rep, null, 1))
  exportGlb(rig, bk, `${dir}/${move.name}.glb`)
  exportJson(rig, bk, `${dir}/${move.name}.json`)
  if (flag('--fbx')) {
    exportGlb(rig, bk, `${dir}/${move.name}-avec-modele.glb`, true)
    try { console.log('  ' + execFileSync('python3', ['kata/tools/glb2fbx.py', `${dir}/${move.name}-avec-modele.glb`, `${dir}/${move.name}.fbx`], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n').pop()) } catch (e: any) { console.log('  export FBX impossible (pip install bpy) :', String(e.message).split('\n')[0]); allOk = false }
  }
  if (!st) continue
  // Contre-épreuve de l'export : le clip rejoué par un lecteur standard doit redonner les mêmes poses.
  const back = await st.page.evaluate(([b, fr, fps]) => (window as any).clipError(b, fr, fps), [readFileSync(`${dir}/${move.name}.glb`).toString('base64'), bk.frames.map(f => st.frameOf(f)), FPS] as const)
  console.log(`  export ${move.name}.glb : ${back.tracks} pistes, ${back.duration.toFixed(3)} s, écart maximal ${(back.worst * 1000).toFixed(2)} mm ${back.worst < .001 ? '(ok)' : '(REFUSÉ)'}`)
  if (back.worst >= .001) allOk = false
  const d = move.data, n = bk.frames.length
  const phase = (t: number) => !d ? ['', 'transparent'] : t < d.startup ? ['départ', '#3aa0ff'] : t < d.startup + d.active ? ['ACTIF', '#ff3b30'] : ['retour', '#39d98a']
  const dbgOf = (t: number) => {
    const sv = bk.frames[t], hits = collisions(rig, sv), bad = new Set(hits.flatMap(h => [h.a, h.b])), sp = support(rig, sv), c = centerOfMass(rig, sv)
    return { capsules: capsulesAt(rig, sv).map((k, i) => ({ a: k.a.toArray(), b: k.b.toArray(), r: k.r, hit: bad.has(i) })), com: c.toArray(), support: sp.hull }
  }
  // Planche des poses clés (caméra de jeu + 3/4)
  const keyFiles: string[] = []
  const ks = move.keys.filter(k => k.f < n)
  for (const cam of [CAMS.jeu, CAMS.trois]) for (const k of ks) {
    const f = `${tmp}/k${keyFiles.length}.png`
    writeFileSync(f, await st.shot(bk.frames[k.f], cam, { tag: `${k.label ?? ''}\nimage ${k.f} ${phase(k.f)[0]}`, bar: phase(k.f)[1] })); keyFiles.push(f)
  }
  sheet(keyFiles, ks.length, `${dir}/planche.png`)
  // Planche de contrôle : toutes les 2 images, caméra de jeu
  const step = Math.max(1, Math.round(n / 24)), all: string[] = []
  for (let t = 0; t < n; t += step) { const f = `${tmp}/a${all.length}.png`; writeFileSync(f, await st.shot(bk.frames[t], CAMS.jeu, { tag: `${t} ${phase(t)[0]}`, bar: phase(t)[1] })); all.push(f) }
  sheet(all, Math.min(8, all.length), `${dir}/deroule.png`)
  if (d) writeFileSync(`${dir}/silhouette.png`, await st.shot(bk.frames[d.startup], CAMS.jeu, { silhouette: true, tag: 'silhouette à l\'impact' }))
  // Images de contrôle avec volumes de collision et centre de masse
  if (flag('--debug') || !rep.ok) {
    const worst = [...new Set(rep.results.filter(r => !r.ok && r.frame != null).map(r => r.frame!))].slice(0, 4)
    const picks = worst.length ? worst : [d?.startup ?? 0]
    const dbg: string[] = []
    for (const t of picks) for (const cam of [CAMS.jeu, CAMS.face, CAMS.trois, CAMS.dessus]) { const f = `${tmp}/d${dbg.length}.png`; writeFileSync(f, await st.shot(bk.frames[t], cam, { tag: `contrôle image ${t}`, debug: dbgOf(t), xray: true })); dbg.push(f) }
    sheet(dbg, 4, `${dir}/controle.png`)
  }
  if (!flag('--sans-film')) {
    // Film : 2 vues côte à côte. Pour un coup : garde tenue, coup, garde, deux fois.
    const order: number[] = []
    const reps = move.loop ? 3 : 2
    for (let r = 0; r < reps; r++) { if (!move.loop) for (let i = 0; i < 18; i++) order.push(0); for (let t = 0; t < n; t++) order.push(t) }
    if (!move.loop) for (let i = 0; i < 18; i++) order.push(0)
    const cache = new Map<number, string>()
    let k = 0
    for (const t of order) {
      if (!cache.has(t)) {
        const a = `${tmp}/va${t}.png`, b = `${tmp}/vb${t}.png`, c = `${tmp}/v${t}.png`
        writeFileSync(a, await st.shot(bk.frames[t], CAMS.jeu, { tag: `${move.name}  image ${t}  ${phase(t)[0]}`, bar: phase(t)[1] }))
        writeFileSync(b, await st.shot(bk.frames[t], CAMS.trois, { bar: phase(t)[1] }))
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', a, '-i', b, '-filter_complex', 'hstack', c])
        cache.set(t, c)
      }
      execFileSync('cp', [cache.get(t)!, `${tmp}/f${String(k++).padStart(4, '0')}.png`])
    }
    video(`${tmp}/f%04d.png`, FPS, `${dir}/film.mp4`)
    video(`${tmp}/f%04d.png`, FPS / 4, `${dir}/ralenti.mp4`)
  }
  rmSync(tmp, { recursive: true, force: true })
  console.log(`→ ${dir}`)
}
await st?.close()
process.exit(allOk ? 0 : 1)
