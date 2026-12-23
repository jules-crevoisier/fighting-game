// Construit le combat jouable en une seule page, modèles et gestes compris.
// node combat/jeu.mjs <sortie.html> --combattant bagarreuse,rig.glb,a.webp,b.webp,clips [--combattant boxeur,...] [--portraits dossier] [--test]
// La page contient les modèles : elle va dans les fichiers du projet, jamais dans le dépôt.
import {readFileSync,existsSync,writeFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),persos=[]
for(let i;(i=a.indexOf('--combattant'))>=0;)persos.push(a.splice(i,2)[1].split(','))
const portraits=(i=>i<0?'':a.splice(i,2)[1])(a.indexOf('--portraits'))
const test=a.includes('--test')&&!!a.splice(a.indexOf('--test'),1),[sortie]=a
if(!sortie||!persos.length)throw Error('il faut une sortie et au moins un --combattant')
const lier=f=>buildSync({entryPoints:[join(ici,f)],bundle:true,minify:true,write:false,format:'iife',target:'es2022',logLevel:'error'}).outputFiles[0].text
const js=lier('jeu.ts'),sons=lier('sons-ouvrier.ts')
const b64=f=>readFileSync(f).toString('base64'),glb='model/gltf-binary',F={}
for(const [id,rig,A,B,clips] of persos){
  F[`/${id}/perso.glb`]=[glb,b64(rig)];F[`/${id}/A`]=['image/webp',b64(A)];F[`/${id}/B`]=['image/webp',b64(B)]
  const p=portraits&&join(portraits,id+'.webp');if(p&&existsSync(p))F[`/${id}/portrait`]=['image/webp',b64(p)]
  for(const f of readdirSync(clips))if(f.endsWith('.glb'))F[`/${id}/clips/${f}`]=[glb,b64(join(clips,f))]
}
const police=n=>b64(join(ici,'../node_modules/@fontsource/',n))
writeFileSync(sortie,`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Fangshift</title><style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,${police('anton/files/anton-latin-400-normal.woff2')})}@font-face{font-family:"Barlow Condensed";font-weight:600;src:url(data:font/woff2;base64,${police('barlow-condensed/files/barlow-condensed-latin-600-normal.woff2')})}
html{background:#0d0a1c}#amorce{position:fixed;inset:0;display:grid;place-items:center;font:400 9vmin/1 Anton,sans-serif;color:#fff1d6}</style><body><div id="amorce">FANGSHIFT</div>
<script>window.demande={film:'jeu'};window.page={test:${test},persos:${JSON.stringify(persos.map(p=>p[0]))},fichiers:{},sons:${JSON.stringify(sons).replaceAll('</','<\\/')}};for(const [k,[t,d]] of Object.entries(${JSON.stringify(F)})){const b=atob(d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);window.page.fichiers[k]=URL.createObjectURL(new Blob([u],{type:t}))}</script>
<script>${js.replaceAll('</script','<\\/script')}</script></body></html>`)
console.log(sortie,(readFileSync(sortie).length/1048576).toFixed(1)+' Mo')
