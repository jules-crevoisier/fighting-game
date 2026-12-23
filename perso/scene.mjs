// Rend le personnage dans la scène de jeu.
//   node perso/scene.mjs sortie.png <pieces,séparées,par,virgule> [--cadre match|heros|portrait] [--geste kick --image 11]
//     [--geste2 garde --image2 0]  l'adversaire   [--angle 45]  rotation du perso, en plus du quart de tour de la garde   [--ecart 2.4]  mètres entre les deux
//     --miroir 0 : montre son côté droit (la mèche cache le visage). Par défaut le perso de gauche est retourné, comme dans les jeux du genre.
//       [--w 1600 --h 900]
//     --dpr 2 : densité d'écran (un téléphone est à 2 ou 3) ; l'image est réduite à w × h.
import {readFileSync,writeFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=a[i+1];a.splice(i,2);return typeof d==='string'?v:+v}
const cadre=opt('cadre','match'),haut=cadre!=='match',q={cadre,geste:opt('geste',cadre==='portrait'?'A':'garde'),image:opt('image',0),geste2:opt('geste2','garde'),image2:opt('image2',20),angle:opt('angle',undefined),miroir:opt('miroir',1),ecart:opt('ecart',2.4),w:opt('w',haut?1200:1600),h:opt('h',haut?1350:900),dpr:opt('dpr',2)},[sortie,pieces]=a
if(!pieces){console.error('usage : node perso/scene.mjs sortie.png <pieces> [--geste kick --image 11 --cadre match|heros|portrait]');process.exit(1)}
const tmp=mkdtempSync(join(tmpdir(),'scene-')),glb=pieces.endsWith('.glb')?pieces:join(tmp,'p.glb')
if(glb!==pieces)process.stdout.write(execFileSync('python3',[join(ici,'commun.py'),glb,...pieces.split(',')]))
const clips=process.env.MB_CLIPS??'/mnt/project-files/direction/moodboard/clips'
const js=buildSync({entryPoints:[join(ici,'scene.ts')],bundle:true,write:false,format:'iife',logLevel:'error'}).outputFiles[0].contents
const s=createServer((r,o)=>{const u=r.url.split('?')[0];if(u==='/'){o.setHeader('content-type','text/html');o.end(`<!doctype html><meta charset=utf-8><body><script>demande=${JSON.stringify(q)}</script><script src=/j.js></script>`)}else if(u==='/j.js'){o.setHeader('content-type','text/javascript');o.end(js)}else{const f=u==='/perso.glb'?glb:join(clips,u.replace('/clips/',''));if(existsSync(f))o.end(readFileSync(f));else{o.statusCode=404;o.end()}}}).listen(0)
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:900,height:600}})
p.on('console',m=>{if(/INFO|rror|WARN/.test(m.text()))console.log(m.text().slice(0,900))});p.on('pageerror',e=>{console.log('ERREUR',e.message);process.exit(1)})
try{await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction('window.fini===true',null,{timeout:180000});writeFileSync(sortie,Buffer.from((await p.evaluate('window.planche()')).split(',')[1],'base64'));console.log(sortie)}finally{await b.close();s.close();rmSync(tmp,{recursive:true,force:true})}
