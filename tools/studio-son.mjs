// FANGSHIFT · Les quatre masques, mouvement pour le film d'atelier.
// Les timbres, les gestes et le thème viennent du jeu. L'arrangement de
// huit mesures à 120 BPM suit les coupes d'art/atelier/blender_prise.py.
import {build} from 'esbuild'
import {runInThisContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const options={}
for(const option of process.argv.slice(2)){
  if(option==='--aide'){
    console.log('node tools/studio-son.mjs [--pistes] [--nom=studio] [--film=output/blender/prises/identifiant]\n'+
      'Sans --film, produit seulement le mix WAV stéréo et les mesures dans output/audio/nom.\n'+
      'Avec --film, crée aussi Fangshift-Studio-son.mp4 à côté de la version muette, sans réencoder les images.')
    process.exit(0)
  }
  if(option==='--pistes')options.pistes=true
  else if(option.startsWith('--film='))options.film=resolve(option.slice(7))
  else if(/^--nom=[a-zA-Z0-9_-]{1,48}$/.test(option))options.nom=option.slice(6)
  else throw Error('Option inconnue '+option)
}
const verifier=(ok,erreur)=>{if(!ok)throw Error(erreur)}
const sortie=join('output','audio',options.nom||'studio')
await mkdir(sortie,{recursive:true})
const chemin=f=>join(sortie,f)
const ecrire=(f,d)=>writeFile(f,JSON.stringify(d,null,2))
const lire=async f=>JSON.parse(await readFile(f,'utf8'))
const sha=octets=>createHash('sha256').update(octets).digest('hex')
const freq=48000,duree=16,total=freq*duree,images=960,parImage=800
const noms=['kiba','smog','echo','oni']
const coupes=noms.flatMap((personnage,i)=>[['portrait',0],['masque',96],['textile',172]].map(([cadre,f])=>{
  const image=240*i+f
  return {personnage,cadre,image,echantillon:parImage*image}
}))
const filmMuet='Fangshift-Studio.mp4',filmSon='Fangshift-Studio-son.mp4'
if(options.film){
  const dossier=options.film
  const r=await lire(join(dossier,'rapport.json'))
  verifier(r.plan==='details'&&!r.apercu&&r.fps===60&&r.film?.images===images&&r.prises.length===4,
    'Une prise complète de 16 secondes en mode details à 60 images par seconde est requise.')
  verifier(r.film.sha256===sha(await readFile(join(dossier,filmMuet))),'Le film ne correspond pas au rapport.')
  r.prises.forEach((prise,i)=>{
    const debut=prise.chronologie[0]
    verifier(prise.personnage===noms[i]&&prise.chronologie.length===240&&prise.plans?.length===3&&
      prise.plans.every((p,j)=>p.cadre===coupes[3*i+j].cadre&&p.debut-debut+240*i===coupes[3*i+j].image),
      'Le découpage du personnage '+noms[i]+' a changé.')
  })
}

const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:'ts',
  contents:"export {Banque,hasard} from './src/audio-samples';export {bruitage} from './src/audio-fx';export {Partition} from './src/audio-score'"},
  bundle:true,write:false,platform:'node',format:'iife',globalName:'Studio'})
const {Banque,hasard,bruitage,Partition}=runInThisContext('(()=>{'+outputFiles[0].text+'\nreturn Studio})()')
const banque=new Banque({createBuffer:(c,n,hz)=>{
  verifier(c===1&&hz===24000,'Instruments mono à 24 kHz attendus')
  const prise=new Float32Array(n)
  return {getChannelData:()=>prise}
}})
const theme=new Partition('menu').piste
const alea=hasard(8067),accord=demiTons=>2**(demiTons/12)
const bloc=()=>new Float32Array(total*2)
const pistes={percussion:bloc(),basse:bloc(),cordes:bloc(),masques:bloc(),souffle:bloc()}
const nomsTimbres=new Set(),gestes=[]
let nombre=0

// Pour les notes jouées à plus du double de leur vitesse, supprimer les
// fréquences qui dépasseraient la nouvelle limite de Nyquist.
const filtres=new Map()
function source(nom,rapport){
  const prise=banque.lire(nom).getChannelData(0)
  if(rapport<2.01)return prise
  const taux=Math.ceil(rapport*16),cle=nom+'/'+taux
  if(!filtres.has(cle)){
    const largeur=18,frequence=.91*16/taux
    const noyau=Array.from({length:2*largeur+1},(_,i)=>{
      const x=i-largeur,phi=x*Math.PI/largeur
      const fenetre=.42+.5*Math.cos(phi)+.08*Math.cos(2*phi)
      return x?Math.sin(2*Math.PI*frequence*x)/(Math.PI*x)*fenetre:2*frequence
    })
    const somme=noyau.reduce((a,b)=>a+b),p=new Float32Array(prise.length)
    for(let i=largeur;i<prise.length-largeur;i++){
      let total=0
      for(let j=0;j<noyau.length;j++)total+=noyau[j]*prise[i+j-largeur]
      p[i]=total/somme
    }
    filtres.set(cle,p)
  }
  return filtres.get(cle)
}

// Lecture cubique à vitesse variable. Le même lecteur permet de remonter
// une attaque à rebours vers une coupe et de déplacer la source en stéréo.
function poser(piste,debut,nom,force,vitesse=1,pan=0,longueur=Infinity,inflexion=0,vers=pan){
  verifier(Number.isFinite(debut)&&Number.isFinite(force)&&Number.isFinite(vitesse)&&vitesse!==0,'Paramètres de prise invalides')
  nomsTimbres.add(nom)
  nombre++
  const a=source(nom,Math.abs(vitesse)*Math.max(1,accord(inflexion)))
  const n=Math.min(Math.round(longueur*freq),Math.floor((a.length-4)*2/Math.abs(vitesse)))
  const attaque=vitesse<0?Math.min(n*.17,1340):Math.min(n*.11,45)
  const chute=Math.min(n*.38,vitesse<0?455:nom==='nappe'?8900:nom==='sub'||nom==='reese'?1140:3400)
  const origine=Math.round(debut*freq)
  const bus=pistes[piste]
  let x=vitesse>0?1:1-.5*(n-1)*vitesse
  const pente=accord(inflexion)-1
  for(let i=0;i<n;++i){
    const instant=origine+i
    if(instant>=total||x<1||x>=a.length-2)break
    const l=x|0,f=x-l,z=a[l],p=a[l-1],q=a[l+1],r=a[l+2]
    const y=z+.5*f*(q-p+f*(2*p-5*z+4*q-r+f*(3*(z-q)+r-p)))
    const u=i/n
    x+=.5*vitesse*(1+pente*u)
    if(instant<0)continue
    const angle=(1+Math.min(1,Math.max(-1,pan+(vers-pan)*u)))*Math.PI*.25
    const v=y*force*Math.min(1,i/attaque,(n-i-1)/chute)
    bus[2*instant]+=v*Math.cos(angle)
    bus[2*instant+1]+=v*Math.sin(angle)
  }
}

function note(t,nom,midi,force,duree,pan=0,bend=0){
  const base={sub:33,reese:33,touche:69,psalterion:72,bambou:72,cloche:72,cristal:72}[nom]??60
  const bus=base===33?'basse':'cordes'
  poser(bus,t,nom,force,accord(midi-base),pan,duree,bend)
}
function signe(id,nom,t,gain,cote,grain){
  gestes.push({nom,masque:noms[id],echantillon:Math.round(t*freq)})
  bruitage(nom,id,grain,(son,niveau,vitesse=1,pan=0,apres=0,duree=Infinity,bend=0)=>{
    poser('masques',t+apres,son,niveau*gain,vitesse,cote+pan,duree,bend)
  })
}
function air(t,son,niveau,vitesse,pan=0,duree=Infinity,vers=pan){
  poser('souffle',t,son,niveau,vitesse,pan,duree,0,vers)
}
function peau(t,son,force,vitesse=1,pan=0,duree=Infinity){
  poser('percussion',t,son,force,vitesse,pan,duree)
}
function aspire(coupe,son,duree,volume,pan){
  const a=banque.lire(son).getChannelData(0)
  air(coupe-duree,son,volume,-Math.min(1.83,(a.length-4)/(24000*duree)),pan,duree,-pan*.36)
}

// Quatre couleurs de caisse claire, un même motif de basse et le dessin
// des cinq premières notes de « Sous tension » exposé au plectre par Kiba.
const basse=[
  [[0,0,5],[6,12,2],[9,0,3]], [[0,0,5],[7,7,3],[11,12,3]],
  [[0,0,4],[5,7,2],[7,0,4]], [[0,0,5],[7,7,3],[11,12,2],[14,7,1]],
  [[0,0,5],[6,12,2],[9,0,3]], [[0,0,3],[4,12,2],[7,7,3],[11,12,2]],
  [[0,0,6],[7,7,3]], [[0,0,4],[5,12,1],[7,0,7]]
]
const coups=[[0,6,9],[0,7,11],[0,5,7],[0,7,11,14],[0,6,9],[0,4,7,11],[0,7],[0,5,7]]
const accords=[0,1,2,3,4,5,6,0].map(i=>theme.grille[i])
const motifs=[
  theme.theme[0],
  [[0,7,3],[6,3,2],[10,0,4]],
  [[0,3,4],[5,7,2],[7,14,4]],
  [[0,12,6],[7,10,3],[11,7,4]],
  [[0,7,2],[3,10,1],[4,12,2],[6,15,2],[9,14,3]],
  [[0,12,2],[3,7,2],[6,3,3],[11,7,2],[13,3,1]],
  [[0,5,3],[3,3,1],[4,0,2],[7,5,3]],
  [[0,7,3],[5,3,1],[7,0,8]]
]
for(let mesure=0;mesure<8;++mesure){
  const id=mesure>>1,t=2*mesure
  const seconde=mesure%2,fin=mesure===7
  const [offset,...notes]=accords[mesure]
  const racine=theme.base+offset
  const accent=['acier','bois','cercle','brosse'][id]
  const humeur=[.95,.87,1.,1.02][id]
  const pose=pas=>t+pas*.125+(pas%2?.006:0)
  const frappe=pas=>seconde&&pas===7?t+52/60:pose(pas)
  for(const p of coups[mesure]){
    const fort=p===0||seconde&&p===7
    peau(frappe(p),'kick',humeur*(fort?.334:.249),id===3?.944:1.)
    if(fort)peau(frappe(p)+.009,'cadre',.154,.95-.035*id,.13,.22)
  }
  for(const p of (fin?[4]:seconde?[4,12]:[4,10])){
    const instant=pose(p)+.009
    peau(instant,accent,p===4?.238:.182,.979+alea()*.017,-.057)
    peau(instant+.012,p===4?'mains':'caisse',p===4?.153:.071,1.076,.22,.21)
  }
  for(let pas=0;pas<(fin?7:seconde?15:12);++pas){
    if(pas%2!==0&&!(id===2&&pas%4===3))continue
    const accent=pas%4===2
    peau(pose(pas)+.004+alea()*.002,'charley',accent?.118:.074,1+alea()*.047,.13+alea()*.21,.122)
    if(accent)peau(pose(pas)+.012,'graines',.094,1.05+alea()*.082,-.25,.148)
  }
  for(const [p,intervalle,d] of basse[mesure]){
    const fond=racine+intervalle
    const attaque=frappe(p)+.032,tenue=d*.125-.014
    note(attaque,'sub',fond,.163,tenue)
    if(intervalle!==12)note(attaque+.005,'reese',fond+12,.057,tenue)
  }
  for(const [i,p] of notes.entries()){
    if(i===1&&id===3)continue
    note(t+.013*i,'nappe',theme.base+24+p,.081,(fin?1.82:2.06)-.013*i,i%2?-.67:.67)
  }
  for(const [p,intervalle,d] of motifs[mesure]){
    const debut=frappe(p)+.007
    const midi=theme.base+24+intervalle
    const voix=['koto','archet','verre','plectre'][id]
    note(debut,voix,midi,humeur*[.186,.15,.198,.177][id],d*.125+.084,-.116,alea()*.32)
    if(p===0||d>=3)note(debut+.029,'psalterion',midi+12,.093,d*.135+.13,.276)
    if(!fin&&d>1)note(debut+.375,voix,midi,.044,.231,.46)
  }
  if(!seconde){
    notes.slice(0,3).forEach((q,i)=>note(t+i*.063,"psalterion",theme.base+24+q,.129-i*.012,.921,.25*i-.28))
    air(t,'rupture',.155,.91+id*.058,.046,.64)
    air(t,'vent',.058,.84+id*.021,-.45,3.8,.46)
  }
}

// Les gestes frappent les images 0, 96 et 172. L'écho du dernier geste
// prépare l'arrivée du personnage suivant. Le grave reste centré.
for(let id=0;id<4;++id){
  const base=4*id,visage=base+96/60,pli=base+172/60
  const cote=id%2?1:-1
  if(id){
    const [elan,aspiration,force,balayage]=[[.516,'vapeur',.122,.065],[.381,'verre',.106,.091],[.762,'bronze',.12,.086]][id-1]
    aspire(base,'tissu',.22,.138,cote*.55)
    aspire(base,aspiration,elan,force,cote*.28)
    air(base-elan,'levee',balayage,.981/elan,cote*.43,elan,-cote*.31)
  }
  signe(id,'salute',base,.81,.192,id*.17-.23)
  aspire(visage,'aile',.222,.22,-cote*.58)
  air(visage,'miroir',.094,1.27,cote*.1,.48,-cote*.46)
  signe(id,'flourish',visage,[1.15,1.39,1.17,1.08][id],cote*.065,.078)
  signe(id,'settle',pli,.754,-cote*.13,-.183)
  air(pli,'tissu',.242,[1.29,.87,1.1,.705][id],cote*.52,.46,-cote*.43)
  if(id===0){
    note(base+.336,'bambou',73,.124,.948,.31,.52)
    note(visage+.013,'archet',66,.149,.61,-.3,1.14)
    note(visage+.113,'plectre',73,.208,.465,.26)
    air(pli+.013,'fer',.26,.962,-.36,.277,.112)
    air(pli+.17,'boucles',.183,1.15,.152,.28)
    note(pli+.29,'koto',66,.129,.56,-.334)
    note(pli+.479,'plectre',73,.128,.462,.232)
  }else if(id===1){
    air(visage-.12,'respiration',.197,1.19,.293,.92,-.184)
    note(visage+.04,'bambou',69,.155,.684,-.23,-.33)
    air(visage+.18,'turbine',.111,1.291,-.077,.54,.144)
    air(pli+.018,'vapeur',.158,.801,.387,.5,-.177)
    air(pli+.113,'boucles',.172,.65,-.08,.32)
  }else if(id===2){
    for(let i=0;i<4;i++){
      const n=[66,73,78,81][i],instant=visage+.092*i
      note(instant,'touche',n,.135-i*.011,.233,i%2?-.31:.31)
      note(instant+.196,'touche',n,.064-i*.005,.156,i%2?.54:-.54)
    }
    air(pli+.01,'boucles',.212,1.41,.11)
    air(pli+.12,'graines',.125,1.024,-.12)
    note(pli+.167,'cristal',73,.109,.62,.22)
    note(pli+.34,'touche',78,.087,.257,-.52)
    note(pli+.526,'touche',81,.073,.422,.53)
  }else{
    peau(base+.368,'taiko',.162,.913,-.208,.394)
    peau(base+.611,'cadre',.136,1.126,.21,.203)
    peau(visage,'taiko',.247,.73,.11,.84)
    peau(visage+.138,'cadre',.203,.932,-.21,.359)
    air(visage+.124,'cuir',.188,.66,.126,.305)
    peau(pli-.172,'cadre',.176,1.05,.212,.126)
    peau(pli-.078,'cadre',.203,.932,-.21,.106)
    peau(pli,'bronze',.276,.763,-.175,1.09)
    peau(pli+.02,'taiko',.334,.848,.21,.78)
    air(pli+.01,'rupture',.265,.79,0,.94)
    note(pli,'koto',66,.167,.814,.06)
    note(pli+.014,'archet',54,.149,.92,-.193)
    note(pli+.053,'psalterion',73,.123,.85,.247)
    note(pli+.226,'psalterion',78,.142,.791,-.224)
  }
}

// Lignes de retard à réinjection croisée. Le front de chaque note reste
// au premier plan et la réflexion se prolonge au-delà de la coupe.
const espace=bloc()
for(let i=0;i<total;i++)for(let canal=0;canal<2;canal++){
  const j=2*i+canal
  const v=pistes.cordes[j]+.31*pistes.percussion[j]+.483*pistes.masques[j]+.475*pistes.souffle[j]
  const premiere=j+(canal?5742:3892),large=j+(canal?24143:16803),retour=j+36001
  if(premiere<espace.length)espace[premiere]+=.157*v
  if(large<espace.length)espace[large]+=.123*v
  if(retour<espace.length)espace[retour]+=.093*v+.46*espace[j]
}
pistes.espace=espace
const mix=bloc()
for(const x of Object.values(pistes))for(let j=0;j<x.length;j++)mix[j]+=x[j]
for(let i=0;i<total;i++){
  const bord=Math.min(1,i/48,(total-i-1)/17900)
  const gain=bord*bord*(3-2*bord)
  mix[2*i]*=gain
  mix[2*i+1]*=gain
}
const bin=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const outil=(appli,args,input)=>execFileSync(appli,args,{windowsHide:true,maxBuffer:32*1024*1024,input})
const ff=(args,samples)=>outil('ffmpeg',['-hide_banner','-v','error','-nostats','-y',...args],samples)
const brut=['-f','f32le','-ar',String(freq),'-ac','2','-i','pipe:0']
const sortiePcm=['-f','f32le','-ar',String(freq),'-ac','2','pipe:1']
const db=n=>20*Math.log10(Math.max(1e-8,n))
const arr=(x)=>Number(x.toFixed(3))
function niveau(pcm){
  verifier(pcm.length===8*total,'Nombre d’échantillons stéréo incorrect')
  const filtre='ebur128=peak=true:metadata=1,ametadata=mode=print:file=-'
  const mesure=ff([...brut,'-af',filtre,'-f','null','-'],pcm).toString('utf8')
  function valeur(nom){
    const suite=mesure.trim().split('\n').filter(l=>l.startsWith('lavfi.r128.'+nom+'=')).map(l=>Number(l.split('=')[1]))
    verifier(suite.length,'Lecture du niveau impossible pour '+nom)
    return nom==='I'?suite.at(-1):Math.max(...suite)
  }
  const niveau=valeur('I'),pic=db(Math.max(valeur('true_peaks_ch0'),valeur('true_peaks_ch1')))
  const sequence=new Float32Array(pcm.buffer,pcm.byteOffset,2*total)
  let stereo=0,mono=0,gauche=0,droite=0
  for(let i=0;i<sequence.length;i+=2){
    const l=sequence[i],r=sequence[i+1]
    gauche+=l*l
    droite+=r*r
    stereo+=.5*(l*l+r*r)
    mono+=.25*(l+r)**2
  }
  verifier(Number.isFinite(stereo)&&stereo>0&&Number.isFinite(niveau)&&Number.isFinite(pic),'Mix non fini')
  return {LUFS:arr(niveau),dBTP:arr(pic),mono_dB:arr(.5*db(mono/stereo)),balance_dB:arr(.5*db(droite/gauche))}
}
const dynamique=['highpass=f=32','bass=g=-2.4:f=155:w=.72','equalizer=f=1130:t=q:w=.54:g=1.6',
  'acompressor=threshold=0.178:ratio=2.24:attack=13:release=153:knee=2.28:link=maximum:detection=rms'].join(',')
const equilibre=ff([...brut,'-af',dynamique,...sortiePcm],bin(mix))
const cible=-15.3
let gain=cible-niveau(equilibre).LUFS
let pcm,mesures
for(let i=0;i<3;i++){
  const plafond='volume='+gain.toFixed(4)+'dB,aresample=192000,alimiter=limit=0.804:attack=5:release=97:level=0:latency=1,aresample=48000,apad=whole_len='+total+',atrim=end_sample='+total
  pcm=ff([...brut,'-af',plafond,...sortiePcm],equilibre)
  mesures=niveau(pcm)
  if(Math.abs(mesures.LUFS-cible)<.1)break
  gain+=cible-mesures.LUFS
}
verifier(mesures.dBTP<=-1&&Math.abs(mesures.LUFS-cible)<.4&&mesures.mono_dB>-.85,'Vérifier le niveau du mix')
const wav=chemin('Fangshift-Studio.wav')
ff([...brut,'-c:a','pcm_s24le',wav],pcm)
if(options.pistes)for(const [nom,source] of Object.entries(pistes)){
  ff([...brut,'-c:a','pcm_f32le',chemin(nom+'.wav')],bin(source))
}
const rapport={titre:'Fibre optique',bpm:120,frequence:freq,duree,echantillons:total,coupes,gestes,
  timbres:[...nomsTimbres],notes:nombre,mix:mesures,signature:sha(await readFile(wav)),sources:sha(outputFiles[0].contents)}
console.log(wav,nombre,'prises',nomsTimbres.size,'timbres',mesures)

// Décoder la copie AAC et vérifier le décalage sur 125 ms à chaque coupe.
// Le premier et le dernier échantillon de la vidéo correspondent à ceux
// de la version muette. Le flux H.264 est copié à l'identique.
function concordance(reference,decode){
  verifier(reference.length===decode.length&&decode.length===total*8,'Longueur décodée incorrecte')
  const a=new Float32Array(reference.buffer,reference.byteOffset,total*2)
  const b=new Float32Array(decode.buffer,decode.byteOffset,total*2)
  return coupes.map(c=>{
    const i=c.echantillon+240
    let correlation=-Infinity,retard=0
    for(let d=-64;d<=64;d++){
      let xy=0,xx=0,yy=0
      for(let j=i;j<i+6000;j++){
        const x=a[2*j]+a[2*j+1],y=b[2*(j+d)]+b[2*(j+d)+1]
        xy+=x*y
        xx+=x*x
        yy+=y*y
      }
      const r=xy/Math.sqrt(xx*yy)
      if(r>correlation){correlation=r;retard=d}
    }
    verifier(correlation>.96&&Math.abs(retard)<=1,'Décalage AAC à l’image '+c.image)
    return {...c,correlation:arr(correlation),retard}
  })
}
function paquet(fichier,flux){
  return outil('ffmpeg',['-v','error','-i',fichier,'-map','0:'+flux+':0','-c','copy','-f','hash',
                         '-hash','sha256','-']).toString('ascii').trim().split('=')[1]
}
function relever(fichier){
  return JSON.parse(outil('ffprobe',['-v','error','-show_entries',
    'stream=codec_type,codec_name,start_time,duration,duration_ts,sample_rate,channels,nb_frames,width,height,r_frame_rate',
    '-of','json',fichier]).toString('utf8')).streams
}
const aac=chemin('Fangshift-Studio.m4a')
ff(['-i',wav,'-vn','-c:a','aac','-b:a','256k','-movflags','+faststart',aac])
function valider(lecture){
  const retour=ff(['-i',lecture,'-map','0:a:0',...sortiePcm])
  const mix=niveau(retour)
  verifier(mix.dBTP<=-1&&Math.abs(mix.LUFS-cible)<.5&&mix.mono_dB>-.85,'Le niveau AAC sort des tolérances')
  const coupes=concordance(pcm,retour)
  const piste=relever(lecture).find(s=>s.codec_type==='audio')
  verifier(piste?.codec_name==='aac'&&piste.channels===2&&Number(piste.sample_rate)===freq&&
           Number(piste.start_time)===0&&Number(piste.duration_ts)===total,'Piste audio désynchronisée')
  return {mix,coupes,piste,flux:paquet(lecture,'a')}
}
rapport.aac=valider(aac)
await ecrire(chemin('mesures.json'),rapport)
console.log('AAC',rapport.aac.mix,'retards',rapport.aac.coupes.map(c=>c.retard).join(' '))
if(options.film){
  const muet=join(options.film,filmMuet),copie=join(options.film,filmSon)
  const controle=join(options.film,'rapport-son.json')
  const fichier=await lire(join(options.film,'rapport.json'))
  const shaVideo=paquet(muet,'v')
  verifier(shaVideo?.length===64&&rapport.aac.flux?.length===64,'Lecture des flux impossible')
  if(existsSync(copie)){
    verifier(existsSync(controle)&&sha(await readFile(copie))===(await lire(controle)).sha256,
      'Un film sonore distinct existe déjà. Conserver cette copie et choisir un nouveau dossier de prise.')
  }else{
    verifier(!existsSync(controle),'Rapport sonore déjà présent dans le dossier du film.')
    outil('ffmpeg',['-v','error','-n','-i',muet,'-i',aac,'-map','0:v:0','-map','1:a:0',
      '-c','copy','-movflags','+faststart',copie])
  }
  const flux=relever(copie),v=flux.find(f=>f.codec_type==='video')
  verifier(flux.length===2&&v?.codec_name==='h264'&&Number(v.nb_frames)===images&&
    Number(v.duration)===duree&&Number(v.start_time)===0&&v.r_frame_rate==='60/1'&&
    Number(v.width)===fichier.prises[0].largeur&&Number(v.height)===fichier.hauteur,'Flux vidéo incorrect')
  const rendu=valider(copie)
  verifier(shaVideo===paquet(copie,'v'),'Des images ont changé au multiplexage')
  verifier(rapport.aac.flux===rendu.flux,'La piste ne correspond pas au mix de cette version.')
  verifier(fichier.film.sha256===sha(await readFile(muet)),'La prise muette a changé pendant le mixage')
  await ecrire(controle,{...rapport,video:v,flux_video:shaVideo,aac:rendu,muet:fichier.film.sha256,
                          fichier:filmSon,sha256:sha(await readFile(copie))})
  console.log(copie,'vidéo inchangée et douze plans synchronisés')
}
