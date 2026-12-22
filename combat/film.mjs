// Filme combat/film.ts.  node combat/film.mjs <dossier> --perso x.glb --clips dir [--carteA a.png --carteB b.png --persoB y.glb --clipsB dir --source rig.glb] [--suite garde,jab,cross,garde] [--encre glace] [--w 1280 --h 720 --images 0,20 --part 0/3]
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {dirname,join,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const ici=dirname(fileURLToPath(import.meta.url)),a=process.argv.slice(2),opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=a[i+1];a.splice(i,2);return v}
const w=+opt('w',1280),h=+opt('h',720),images=opt('images',''),part=opt('part','0/1').split('/').map(Number),perso=opt('perso'),carteA=opt('carteA',''),carteB=opt('carteB',''),clips=opt('clips'),persoB=opt('persoB',''),clipsB=opt('clipsB',''),source=opt('source',''),suite=opt('suite',''),encre=opt('encre',''),mesure=a.includes('--mesure')&&!!a.splice(a.indexOf('--mesure'),1),[dossier]=a;mkdirSync(dossier,{recursive:true})
const js=buildSync({entryPoints:[join(ici,'film.ts')],bundle:true,write:false,format:'iife',logLevel:'error'}).outputFiles[0].contents,F={'/perso.glb':perso,'/carteA.png':carteA,'/carteB.png':carteB,'/source.glb':source,'/persoB.glb':persoB}
const s=createServer((r,o)=>{const u=r.url.split('?')[0];if(u==='/'){o.setHeader('content-type','text/html');o.end(`<!doctype html><meta charset=utf-8><body><script>demande=${JSON.stringify({film:'combat',carteA:!!carteA,carteB:!!carteB,persoB:!!persoB,clipsB:!!clipsB,w,h,suite,encre,source:!!source})}</script><script src=/j.js></script>`)}else if(u==='/j.js'){o.setHeader('content-type','text/javascript');o.end(js)}else{const f=F[u]??join(u.startsWith('/clipsB/')?clipsB:clips,basename(u));if(f&&existsSync(f))o.end(readFileSync(f));else{o.statusCode=404;o.end()}}}).listen(0)
const b=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:w,height:h}})
p.on('console',m=>{if(/rror|WARN/i.test(m.text()))console.log(m.text().slice(0,900))});p.on('pageerror',e=>{console.log('ERREUR',e.message,e.stack?.slice(0,500));process.exit(1)})
await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction('window.fini===true',null,{timeout:120000});const n=await p.evaluate('window.duree'),bloc=Math.ceil(n/part[1]),l=new Set(images?images.split(',').map(Number):[...Array(n).keys()].filter(i=>Math.floor(i/bloc)===part[0])),max=Math.max(...l)
if(!part[0])console.log(n,'images',JSON.stringify(await p.evaluate('[window.contacts,window.charge]')))
// --mesure : pas d'image, la liste des endroits où la peau ou le tissu s'étire trop, sur toutes les images demandées.
if(mesure){const t={};for(let i=0;i<=max;i++){const r=await p.evaluate(async([i,g])=>{await window.image(i,false);return g?window.mesurer():null},[i,l.has(i)]);r?.forEach((v,q)=>{for(const [d,k,o] of v){const e=t['AB'[q]+' '+o]??={images:new Set(),aretes:0,pire:0,quand:0};e.images.add(i);e.aretes++;if(d>e.pire){e.pire=d;e.quand=i}}})}
  for(const [o,e] of Object.entries(t).sort((x,y)=>y[1].pire-x[1].pire))console.log(o,'| images',e.images.size,'| arêtes',e.aretes,'| pire',(e.pire*100).toFixed(1)+' cm image',e.quand);await b.close();s.close();process.exit(0)}
for(let i=0;i<n&&i<=max;i++){const d=await p.evaluate(async([i,g])=>{await window.image(i,g);return g?document.querySelector('canvas').toDataURL('image/jpeg',.94):''},[i,l.has(i)]);if(d)writeFileSync(`${dossier}/${String(i).padStart(3,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
await b.close();s.close()
