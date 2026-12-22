// Filme perso/film.ts image par image.   node perso/film.mjs <dossier> <pieces|x.glb> combo|tour [--w 1280 --h 720 --images 0,20,31]
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=a[i+1];a.splice(i,2);return v}
const w=+opt('w',1280),h=+opt('h',720),choix=opt('images',''),[dossier,pieces,film]=a;mkdirSync(dossier,{recursive:true})
const glb=pieces.endsWith('.glb')?pieces:join(dossier,'p.glb');if(glb!==pieces)execFileSync('python3',[join(ici,'commun.py'),glb,...pieces.split(',')])
const clips=process.env.MB_CLIPS??'/mnt/project-files/direction/moodboard/clips',js=buildSync({entryPoints:[join(ici,'film.ts')],bundle:true,write:false,format:'iife',logLevel:'error'}).outputFiles[0].contents
const s=createServer((r,o)=>{const u=r.url.split('?')[0];if(u==='/'){o.setHeader('content-type','text/html');o.end(`<!doctype html><meta charset=utf-8><body><script>demande=${JSON.stringify({film,w,h})}</script><script src=/j.js></script>`)}else if(u==='/j.js'){o.setHeader('content-type','text/javascript');o.end(js)}else{const f=u==='/perso.glb'?glb:join(clips,u.replace('/clips/',''));if(existsSync(f))o.end(readFileSync(f));else{o.statusCode=404;o.end()}}}).listen(0)
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:w,height:h}})
p.on('console',m=>{if(/rror/.test(m.text()))console.log(m.text().slice(0,600))});p.on('pageerror',e=>{console.log('ERREUR',e.message);process.exit(1)})
await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction('window.fini===true',null,{timeout:120000});const n=await p.evaluate('window.duree'),l=new Set(choix?choix.split(',').map(Number):[...Array(n).keys()])
for(let i=0;i<n;i++){const d=await p.evaluate(async([i,g])=>{await window.image(i);return g?document.querySelector('canvas').toDataURL('image/jpeg',.94):''},[i,l.has(i)]);if(d)writeFileSync(`${dossier}/${String(i).padStart(3,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
console.log(n,'images');await b.close();s.close()
