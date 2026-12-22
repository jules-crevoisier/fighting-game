// Construit le combat jouable en une seule page, modèle et gestes compris.
// node combat/jeu.mjs <sortie.html> --perso rig.glb --carteA a.webp --carteB b.webp --clips dossier [--test]
// La page contient les modèles : elle va dans les fichiers du projet, jamais dans le dépôt.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),opt=n=>{const i=a.indexOf('--'+n);if(i<0)throw Error('option manquante : --'+n);const v=a[i+1];a.splice(i,2);return v}
const test=a.includes('--test')&&!!a.splice(a.indexOf('--test'),1),perso=opt('perso'),A=opt('carteA'),B=opt('carteB'),clips=opt('clips'),[sortie]=a
const js=buildSync({entryPoints:[join(ici,'jeu.ts')],bundle:true,minify:true,write:false,format:'iife',target:'es2022',logLevel:'error'}).outputFiles[0].contents
const b64=f=>readFileSync(f).toString('base64'),glb='model/gltf-binary',F={'/perso.glb':[glb,b64(perso)],'/carteA':['image/webp',b64(A)],'/carteB':['image/webp',b64(B)]}
for(const f of readdirSync(clips))if(f.endsWith('.glb'))F['/clips/'+f]=[glb,b64(join(clips,f))]
const police=b64(join(ici,'../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'))
writeFileSync(sortie,`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>La bagarreuse</title><style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,${police})}</style><body>
<script>window.demande={film:'jeu'};window.page={test:${test},fichiers:{}};for(const [k,[t,d]] of Object.entries(${JSON.stringify(F)})){const b=atob(d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);window.page.fichiers[k]=URL.createObjectURL(new Blob([u],{type:t}))}</script>
<script>${Buffer.from(js).toString().replaceAll('</script','<\\/script')}</script></body></html>`)
console.log(sortie,(readFileSync(sortie).length/1048576).toFixed(1)+' Mo')
