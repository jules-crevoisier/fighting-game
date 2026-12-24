// Écrit les gestes d'une bête en JSON :  npx tsx kata/betes/sortir.ts murene|dogue <dossier>
import { resolve } from 'node:path'
import { exporter, type Geste } from './bete.ts'
const [nom, dossier] = process.argv.slice(2)
const mod = await import(resolve(`kata/betes/${nom}.ts`))
for (const g of Object.values(mod) as Geste[]) if (g && typeof g.image === 'function') { exporter(g, dossier); console.log(`${nom} ${g.nom} : ${g.images} images`) }
