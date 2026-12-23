// Écrit tous les sons du combat en WAV, pour les mesurer et les regarder au spectre (outils/spectre.py).
// node combat/outils/sons.mjs <dossier> [filtre]
import {buildSync} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const [dossier,voulu='']=process.argv.slice(2),ici=dirname(fileURLToPath(import.meta.url));if(!dossier)throw Error('il faut un dossier')
const js=buildSync({entryPoints:[join(ici,'../sons.ts')],bundle:true,write:false,format:'esm'}).outputFiles[0].text,{catalogue,SR}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
mkdirSync(dossier,{recursive:true});let total=0,octets=0,n=0;const durees=[]
for(const [nom,l] of Object.entries(catalogue()))if(nom.includes(voulu))l.forEach((f,i)=>{
  const t=performance.now(),[g,d]=f(),dt=performance.now()-t;total+=dt;octets+=g.length*8;n++;durees.push([dt,nom])
  const b=Buffer.alloc(44+g.length*4);b.write('RIFF');b.writeUInt32LE(36+g.length*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(g.length*4,40)
  for(let k=0;k<g.length;k++){if(!Number.isFinite(g[k]+d[k]))throw Error(nom+' : valeur impossible');b.writeInt16LE(Math.max(-1,Math.min(1,g[k]))*32767|0,44+k*4);b.writeInt16LE(Math.max(-1,Math.min(1,d[k]))*32767|0,46+k*4)}
  writeFileSync(join(dossier,`${nom.replaceAll(' ','-')}-${i+1}.wav`),b)})
console.log(`${n} sons, ${total.toFixed(0)} ms de calcul, ${(octets/1048576).toFixed(1)} Mo en mémoire ; les plus longs : ${durees.sort((a,b)=>b[0]-a[0]).slice(0,4).map(([t,m])=>m+' '+t.toFixed(0)+' ms').join(', ')}`)
