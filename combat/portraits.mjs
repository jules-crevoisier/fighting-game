// Rend le portrait de chaque combattant (buste détouré) depuis son modèle, avec le rendu du jeu.
// node combat/portraits.mjs <page construite avec --test> <dossier>   puis jeu.mjs ... --portraits <dossier>
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
const [page,dossier]=process.argv.slice(2),L=960,H=1200;mkdirSync(dossier,{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:L,height:H}})
p.on('pageerror',e=>{console.log('ERREUR',e.message);process.exit(1)})
await p.goto('file://'+resolve(page));await p.waitForFunction('window.pret',null,{timeout:300000})
for(const id of await p.evaluate('window.page.persos')){
  // Le même buste sur noir puis sur gris : la différence donne la découpe exacte, cheveux compris.
  const d=await p.evaluate(async id=>{
    const lire=async(g,vide)=>{await window.essai.portrait(id,g,vide);const c=document.createElement('canvas');c.width=480;c.height=600;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(document.querySelector('#vue'),0,0,480,600);return x.getImageData(0,0,480,600)}
    const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,srgb=v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055),N=await lire(0,false),G=await lire(.4,false),F=await lire(.4,true)
    for(let i=0;i<N.data.length;i+=4){let a=0;for(let k=0;k<3;k++)a+=1-(lin(G.data[i+k])-lin(N.data[i+k]))/Math.max(.001,lin(F.data[i+k]));a=Math.min(1,Math.max(0,a/3));if(a<.02)a=0;for(let k=0;k<3;k++)N.data[i+k]=a?Math.min(255,srgb(Math.min(1,lin(N.data[i+k])/a))):0;N.data[i+3]=a*255}
    const c=document.createElement('canvas');c.width=480;c.height=600;c.getContext('2d').putImageData(N,0,0);return c.toDataURL('image/webp',.86)},id)
  const o=Buffer.from(d.split(',')[1],'base64');writeFileSync(`${dossier}/${id}.webp`,o);console.log(id,(o.length/1024).toFixed(0)+' Ko')
}
await b.close()
