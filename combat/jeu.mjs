// Construit le combat jouable en une seule page, modèles et gestes compris.
// node combat/jeu.mjs <sortie.html> --combattant bagarreuse,rig.glb,a.webp,b.webp,clips [--combattant boxeur,...] [--test]
// La page contient les modèles : elle va dans les fichiers du projet, jamais dans le dépôt.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),persos=[]
for(let i;(i=a.indexOf('--combattant'))>=0;)persos.push(a.splice(i,2)[1].split(','))
const test=a.includes('--test')&&!!a.splice(a.indexOf('--test'),1),[sortie]=a
if(!sortie||!persos.length)throw Error('il faut une sortie et au moins un --combattant')
const lier=f=>buildSync({entryPoints:[join(ici,f)],bundle:true,minify:true,write:false,format:'iife',target:'es2022',logLevel:'error'}).outputFiles[0].text
const js=lier('jeu.ts'),sons=lier('sons-ouvrier.ts')
const b64=f=>readFileSync(f).toString('base64'),glb='model/gltf-binary',F={}
for(const [id,rig,A,B,clips] of persos){
  F[`/${id}/perso.glb`]=[glb,b64(rig)];F[`/${id}/A`]=['image/webp',b64(A)];F[`/${id}/B`]=['image/webp',b64(B)]
  for(const f of readdirSync(clips))if(f.endsWith('.glb'))F[`/${id}/clips/${f}`]=[glb,b64(join(clips,f))]
}
const police=b64(join(ici,'../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'))
writeFileSync(sortie,`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Combat dans la ruelle</title><style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,${police})}</style><body>
<script>window.demande={film:'jeu'};window.page={test:${test},persos:${JSON.stringify(persos.map(p=>p[0]))},fichiers:{},sons:${JSON.stringify(sons).replaceAll('</','<\\/')}};for(const [k,[t,d]] of Object.entries(${JSON.stringify(F)})){const b=atob(d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);window.page.fichiers[k]=URL.createObjectURL(new Blob([u],{type:t}))}</script>
<script>${js.replaceAll('</script','<\\/script')}</script></body></html>`)
console.log(sortie,(readFileSync(sortie).length/1048576).toFixed(1)+' Mo')
