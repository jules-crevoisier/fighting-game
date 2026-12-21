// Kata VFX : fabrique la salle d'essai en une seule page HTML, sans serveur.
//   npx tsx kata/vfx/page.ts pack.glb sortie.html
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const [pack, out] = process.argv.slice(2)
const js = await build({ entryPoints: ['kata/vfx/salle.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', minifySyntax: true, minifyWhitespace: true, charset: 'utf8', define: { PACK: JSON.stringify(readFileSync(pack).toString('base64')) } })
writeFileSync(out, readFileSync('kata/vfx/salle.html', 'utf8').replace('/*CODE*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script')))
console.log('→', out)
