// Sort du jeu d'origine tout ce qui se voit, vers le dossier `donnees` du moteur : modèles, tenues, gestes, décor peint, police.
// Les sons ne viennent plus d'ici : `cargo run --release -p sonotheque -- donnees/sons`.
// node outils/exporter.mjs <dépôt qui contient combat/> <page jouable .html> <dossier donnees>
import {writeFileSync,mkdirSync,readFileSync,rmSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {createRequire} from 'node:module'
const [depot,page,sortie]=process.argv.slice(2).map(x=>resolve(x)),req=createRequire(join(depot,'package.json')),{build}=req('esbuild')
const ecrire=(f,b)=>{f=join(sortie,f);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,b)}
// ── Combattants : la page contient les fichiers les plus récents ──
{
  const s=readFileSync(page,'utf8'),i=s.indexOf('Object.entries({"/')+15,F=JSON.parse(s.slice(i,s.indexOf('})){const b=atob(d)',i)+1))
  const NOMS={'perso.glb':'modele.glb',A:'tenue-a.webp',B:'tenue-b.webp',portrait:'portrait.webp'}
  for(const [k,[,d]] of Object.entries(F)){const [,id,...r]=k.split('/'),n=r.join('/');ecrire(`combattants/${id}/${NOMS[n]??n.replace('clips/','gestes/')}`,Buffer.from(d,'base64'))}
  console.log(Object.keys(F).length,'fichiers de combattants')
}
// ── Décor : les plans peints par code dans perso/scene.ts ──
{
  const {chromium}=req('playwright'),scene=join(depot,'perso/scene.ts')
  const js=(await build({stdin:{contents:`import {fond,ruelle,rue,pave,flaques} from './scene';const f=fond(),v=ruelle(),b=rue()
const e=document.createElement('canvas');e.width=1024;e.height=512;const g=e.getContext('2d'),mx=1024/18,my=512/8,met=(c,l,h,y,k)=>g.drawImage(c,512-l*k/2*mx,512-(y+h)*k*my,l*k*mx,h*k*my);met(f,30,15,-1.2,.62);met(v,12,9.8,-.8,.8);met(b,18,8,0,1)
window.images=Object.fromEntries(Object.entries({fond:f,ruelle:v,rue:b,pave:pave(),flaques:flaques(),facade:e}).map(([n,c])=>[n,c.toDataURL('image/png')]))`,resolveDir:join(depot,'perso'),loader:'ts'},bundle:true,write:false,format:'iife',logLevel:'error',absWorkingDir:depot,plugins:[{name:'ouvrir',setup(b){b.onLoad({filter:/perso[\\/]scene\.ts$/},()=>({contents:readFileSync(scene,'utf8')+'\nexport {fond,ruelle,rue,pave,flaques}',loader:'ts',resolveDir:join(depot,'perso')}))}}]})).outputFiles[0].text
  const nav=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium'}),p=await nav.newPage();await p.setContent('<body></body>');await p.evaluate("window.demande={film:'x'}");await p.addScriptTag({content:js})
  for(const [n,d] of Object.entries(await p.evaluate('window.images')))ecrire(`decors/rue/${n}.png`,Buffer.from(d.split(',')[1],'base64'))
  await nav.close();console.log('décor peint')
}
