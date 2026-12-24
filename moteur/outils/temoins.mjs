// Enregistre des combats joués par les règles d'origine (combat/duel.ts), pour vérifier que le moteur Rust rejoue exactement les mêmes.
// node outils/temoins.mjs <dépôt qui contient combat/> <sortie>
import {writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createRequire} from 'node:module'
const [depot,sortie]=process.argv.slice(2).map(x=>resolve(x)),{buildSync}=createRequire(join(depot,'package.json'))('esbuild')
const lire=async f=>import('data:text/javascript;base64,'+Buffer.from(buildSync({entryPoints:[join(depot,f)],bundle:true,write:false,format:'esm',logLevel:'error',absWorkingDir:depot}).outputFiles[0].text).toString('base64'))
const {Duel,Ordinateur,BOUTONS,COUPS,rien}=await lire('combat/duel.ts'),{PERSOS}=await lire('combat/persos.ts')
const ETATS=['libre','accroupi','appel','saut','dash','dash air','course','bond','coup','geste','touche','bloque','envol','couche','releve','ko','victoire'],NOMS=Object.keys(COUPS)
const P=Object.fromEntries(NOMS.map((n,i)=>[n,.70+.05*(i%5)])),l=[]
for(const [s,[a,b],mode] of [[1,['bagarreuse','boxeur'],'ordi'],[2,['ninja','colosse'],'ordi'],[3,['colosse','ninja'],'mains'],[4,['boxeur','ninja'],'mains'],[5,['ninja','ninja'],'entrainement'],[6,['artificiere','boxeur'],'ordi'],[7,['artificiere','ninja'],'mains'],[8,['colosse','artificiere'],'mains'],[9,['artificiere','artificiere'],'ordi'],[10,['artificiere','artificiere'],'mains']]){
  const d=new Duel([P,P],mode==='entrainement',[PERSOS[a].style??{},PERSOS[b].style??{}]),o=[new Ordinateur(0,.9),new Ordinateur(1,.6)];let g=s*7919;const h=()=>(g=(g*48271)%2147483647)/2147483647
  let c=rien();l.push(['D',a,b,mode==='entrainement'?1:0,mode==='ordi'?1:0].join(' '))
  for(let n=0;n<6000&&d.phase!=='fini';n++){
    // Des doigts au hasard : chaque bouton change de temps en temps.
    if(mode!=='ordi'){c={...c};for(const b of BOUTONS)if(h()<(['gauche','droite'].includes(b)?.06:.10))c[b]=h()<(['gauche','droite'].includes(b)?.5:.3)}
    const x=mode==='ordi'?o[0].jouer(d):c,y=o[1].jouer(d);d.pas([x,y]);const m=k=>BOUTONS.reduce((t,b,i)=>t|(k[b]?1<<i:0),0)
    l.push([m(x),m(y),d.gel,d.plan,d.temps,d.faits.length,...d.c.flatMap(k=>[ETATS.indexOf(k.etat),k.t,k.coup?NOMS.indexOf(k.coup):-1,k.face,+k.x.toFixed(6),+k.y.toFixed(6),k.vie,+k.jauge.toFixed(6),k.combo]),...d.charges.flatMap(k=>[k.par,k.cible,+k.x.toFixed(6),+k.y.toFixed(6),k.feu])].join(' '))
  }
  console.log(a,b,mode,l.length,'images, fin :',d.phase)
}
writeFileSync(sortie,l.join('\n')+'\n')
