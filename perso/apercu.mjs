// Planche de contrôle d'une ou plusieurs pièces, avec le vrai rendu du jeu.
//   node perso/apercu.mjs sortie.png <pieces,séparées,par,virgule> <vue> [vue…] [--w 820 --h 820 --dpr 1]
// Vue : cadre@angle[@geste:image][@zoom]   cadres : corps buste tete visage jambes pieds bassin mainG mainD
//   angle : 0 face, 35 trois quarts, 90 profil (on voit son côté gauche), 180 dos.   ex. tete@35  corps@60@kick:11
import {readFileSync,writeFileSync,existsSync,mkdtempSync} from 'node:fs'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=+a[i+1];a.splice(i,2);return v}
const w=opt('w',820),h=opt('h',820),dpr=opt('dpr',1),[sortie,pieces,...v]=a
const vues=v.map(x=>{const [cadre,angle='0',...r]=x.split('@');const o={cadre,angle:+angle};for(const y of r)if(y.includes(':')){const [g,i]=y.split(':');o.geste=g;o.image=+i}else o.zoom=+y;return o})
const glb=pieces.endsWith('.glb')?pieces:join(mkdtempSync(join(tmpdir(),'perso-')),'p.glb')
if(glb!==pieces)process.stdout.write(execFileSync('python3',[join(ici,'commun.py'),glb,...pieces.split(',')]))
const clips=process.env.MB_CLIPS??'/mnt/project-files/direction/moodboard/clips'
const js=buildSync({entryPoints:[join(ici,'apercu.ts')],bundle:true,write:false,format:'iife',logLevel:'error'}).outputFiles[0].contents
const s=createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/'){r.setHeader('content-type','text/html');r.end(`<!doctype html><meta charset=utf-8><body><script>demande=${JSON.stringify({vues,w,h,dpr})}</script><script src=/j.js></script>`)}else if(u==='/j.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{const f=u==='/perso.glb'?glb:join(clips,u.replace('/clips/',''));if(existsSync(f))r.end(readFileSync(f));else{r.statusCode=404;r.end()}}}).listen(0)
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:900,height:600}})
p.on('console',m=>{if(/INFO|rror|WARN/.test(m.text()))console.log(m.text().slice(0,600))});p.on('pageerror',e=>console.log('ERREUR',e.message))
await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction('window.fini===true',null,{timeout:120000})
writeFileSync(sortie,Buffer.from((await p.evaluate('window.planche()')).split(',')[1],'base64'));await b.close();s.close();console.log(sortie)
