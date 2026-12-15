/**
 * Prises de jeu dans un onglet Chromium éphémère, sans capture du bureau.
 *
 * node tools/trailer.mjs --prise=duel --hauteur=720 --fps=30 --nom=essai
 * node tools/trailer.mjs --prise=dojo --hero=2 --rival=3 --arene=1 --hauteur=1080 --fps=60
 * node tools/trailer.mjs --prise=studio --hero=2 --hauteur=1080 --fps=60
 * node tools/trailer.mjs --prise=portrait --hero=1 --arene=2 --fps=60
 * node tools/trailer.mjs --plan=output/trailer/mon-plan.json
 * node tools/trailer.mjs --aide
 */
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { config } from './config.mjs'
import { trial,samplePlugins } from './essayage.mjs'
import { guideClavier,installerGuide } from './guide-clavier.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

function exiger(expr,msg){if(!expr)throw Error(msg)}

function scenario(nom,h,r,lieu){
  if(nom==='clavier')return guideClavier()
  const actions=[]
  const tap=(t,c)=>actions.push([t,'tap',c])
  const touche=(t,c,n=4)=>actions.push([t,'touche',c,n])
  const photo=(t,c)=>actions.push([t,'photo',c])
  const choisir=(t,h,r)=>{
    tap(t,'pick:'+h)
    tap(t+41,'side:1')
    tap(t+57,'pick:'+r)
  }
  let debut=0,duree
  photo(34,'accueil')
  if(nom==='accueil'){
    for(let i=1;i<4;i++){tap(i*123,'next');photo(i*123+58,'portrait-'+i)}
    duree=8.1
  }else if(nom==='studio'||nom==='portrait'){
    const studio=nom==='studio'
    tap(32,'gallery');tap(57,'pick:'+h);tap(98,'photo');photo(139,'studio')
    if(studio){
      tap(148,'ph:sheet');tap(165,'ph:auto');photo(196,'planche')
      tap(220,'ph:list:material');tap(245,'ph:select:1');photo(274,'argile')
      tap(309,'ph:list:material');tap(330,'ph:select:0')
      tap(366,'ph:sheet')
    }
    const t=studio?390:116
    tap(t,'ph:list:set');tap(t+23,'ph:select:'+(3+lieu))
    tap(t+32,'ph:move:1');tap(t+42,'ph:zoom:1');tap(t+58,'ph:clear')
    // Deux glissements sur le canevas de jeu. Le premier cadre le masque
    // pendant la disparition du rappel tactile, le second donne le mouvement.
    const hauteur=[.082,.039,.072,.09][h]
    actions.push([t+74,'glisse','studio',70,[.516,.5,.473,.5+hauteur]])
    actions.push([t+200,'glisse','studio',223,[.45,.49,.59,.49]])
    photo(t+222,'profil');photo(t+308,'portrait');photo(t+409,'masque')
    if(!studio)debut=(t+220)/60
    duree=(t+424)/60-debut
  }else if(nom==='galerie'){
    tap(70,'gallery');tap(123,'pick:'+h);tap(188,'book:1')
    tap(242,'move:skill');tap(320,'move:super');photo(347,'ultime')
    tap(441,'move:win');tap(578,'zoom');tap(625,'auto');photo(695,'portrait')
    duree=13.2
  }else if(nom==='dojo'){
    tap(49,'dojo');choisir(84,h,r);tap(170,'accept');tap(200,'stage:'+lieu)
    tap(266,'go')
    touche(283,'i');touche(297,'j');touche(311,'j');touche(325,'k');touche(348,'l')
    touche(409,'i');touche(426,'o');photo(472,'ultime')
    tap(568,'reset');touche(590,'d',27);touche(598,'w');touche(619,'k');touche(666,'l')
    duree=13.4
  }else if(nom==='duel'||nom==='local'){
    tap(83,'play');tap(140,nom);choisir(173,h,r)
    photo(196,'choix');photo(262,'rival')
    if(nom==='duel')tap(270,'level:0')
    tap(285,'rounds:0')
    tap(309,'accept');tap(334,'stage:'+lieu);photo(370,'arene')
    const combat=408, depart=combat+77
    tap(combat,'go');photo(combat+36,'round')
    touche(depart,'i',6)
    touche(depart+8,'u',965)
    const cycle=['j','j','j','k','l','j','j','l','i','k']
    for(let i=0;i<80;i++){
      const n=depart+14+i*12
      actions.push([n,'super','o',4])
      touche(n+2,cycle[i%cycle.length])
    }
    if(nom==='local'){
      for(let i=0;i<48;i++){
        touche(depart+17+i*18,['Numpad1','Numpad1','Numpad2','Numpad3','Numpad4','Numpad5'][i%6],8)
      }
    }
    photo(depart+140,'contact');photo(depart+410,'pression')
    duree=nom==='duel'&&h===0&&r===3?22.5:26
  }else throw Error('Prise inconnue '+nom)
  return {nom,debut,duree,actions:actions.sort((a,b)=>a[0]-b[0])}
}


// L'onglet ne connaît que les API de la plate-forme. Le jeu n'expose aucun
// état interne à l'outil. Un pas du moteur garde une durée exacte de 1/60 s
// quelle que soit la durée nécessaire à la capture de l'image précédente.
function installer({graine,hz,fin}){
  let alea=graine
  Math.random=()=>{alea^=alea<<13;alea^=alea>>>17;alea^=alea<<5;return (alea>>>0)/4294967296}
  localStorage.setItem('fangshift.options.1',JSON.stringify({quality:2,vibration:false}))
  let temps=1000,origine=0,prochain=0,contexte,sortie
  const files=new Map(),minuteries=new Map(),animations=new WeakMap()
  Object.defineProperty(performance,'now',{value:()=>temps})
  window.requestAnimationFrame=f=>{files.set(++prochain,f);return prochain}
  window.cancelAnimationFrame=id=>{files.delete(id)}
  const delai=(repetition,f,attente=0,...args)=>{
    const duree=Math.max(1,Number(attente)||1)
    minuteries.set(++prochain,{f,fin:temps+duree,pas:repetition?duree:0,args})
    return prochain
  }
  window.setInterval=(...args)=>delai(true,...args)
  window.setTimeout=(...args)=>delai(false,...args)
  window.clearInterval=window.clearTimeout=id=>{minuteries.delete(id)}

  // Aucune piste audio rapportée. Le bus de sortie de l'AudioEngine reste
  // connecté à sa destination native Web Audio sur deux canaux. Seul le
  // contexte est hors ligne afin de rendre toute la prise sans retard ni
  // lecture en double. Les gestes ouvrent le contexte comme en jeu.
  class Prise extends OfflineAudioContext {
    constructor(){
      if(contexte)throw Error('Plusieurs contextes audio dans une même prise')
      super(2,Math.ceil(hz*(fin/60+.1)),hz)
      this.debut=temps;this.etat='running';contexte=this
    }
    get currentTime(){return Math.max(0,(temps-this.debut)/1000)}
    get state(){return this.etat||'running'}
    async resume(){this.etat='running'}
    async suspend(){this.etat='suspended'}
    async close(){this.etat='closed'}
  }
  window.AudioContext=Prise
  const avancer=(avant,dessiner=true)=>{
    temps=avant
    for(const [id,m] of minuteries){
      if(m.fin>temps)continue
      if(m.pas)m.fin+=m.pas
      else minuteries.delete(id)
      m.f(...m.args)
    }
    if(!dessiner)return
    const liste=[...files.entries()]
    for(const [id,f] of liste){
      if(!files.delete(id))continue
      f(temps)
    }
    // Garder les animations CSS et leurs délais sur le même temps que le
    // canevas WebGL. Les transitions du HUD gardent leurs propres courbes.
    for(const a of document.getAnimations()){
      if(!animations.has(a)){
        animations.set(a,temps)
        a.pause()
      }
      a.currentTime=temps-animations.get(a)
    }
  }
  function hud(){
    const lire=s=>document.querySelector(s)?.textContent?.trim()||''
    const full=i=>!!document.querySelector('#meter'+i+'.full')
    const hp=i=>Number(document.getElementById('life'+i)?.style.transform?.match(/[0-9.]+/)?.[0]??1)
    return {ecran:document.querySelector('#ui')?.className??'',charge:[full(0),full(1)],vie:[hp(0),hp(1)],
      texte:[lire('#banner'),lire('#technique'),lire('.score-final')].filter(Boolean).join(' · ').slice(0,142)}
  }
  window.__prise={
    preparer(){
      avancer(temps+1000/60)
      origine=temps+1000/60
    },
    avant(i){avancer(origine+i*(1000/60+1e-8),false)},
    image(i){avancer(origine+i*(1000/60+1e-8));window.__guideClavier?.(i);return hud()},
    async son(){
      if(!contexte)throw Error('Aucun contexte Web Audio')
      const audio=await contexte.startRendering()
      if(audio.numberOfChannels!==2||audio.sampleRate!==hz)throw Error('Sortie stéréo incorrecte')
      sortie=audio
      return {hz,canaux:audio.numberOfChannels,decalage:Math.round((contexte.debut-origine)*hz/1000)}
    },
    extrait(debut,n){
      const l=sortie.getChannelData(0),r=sortie.getChannelData(1)
      const pcm=new Int16Array(n*2)
      let pic=0,energie=0,difference=0
      for(let i=0;i<n;i++){
        const a=l[debut+i]??0,b=r[debut+i]??0
        pic=Math.max(pic,Math.abs(a),Math.abs(b))
        energie+=(a*a+b*b)*.5
        difference+=(a-b)**2
        pcm[2*i]=Math.round(32767*Math.min(1,Math.max(-1,a)))
        pcm[2*i+1]=Math.round(32767*Math.min(1,Math.max(-1,b)))
      }
      const octets=new Uint8Array(pcm.buffer)
      let texte=''
      for(let n=0;n<octets.length;n+=16384)texte+=String.fromCharCode(...octets.subarray(n,n+16384))
      return {donnees:btoa(texte),pic,energie,difference}
    }
  }
}

// Des prises d'un même tournage partagent les mêmes octets du jeu.
// Un navigateur, un stockage local et un mixage neufs à chaque prise.
export function tournage(){
  const versions=new Map()
  return commandes=>filmer(commandes,versions)
}

async function filmer(commandes,versions){
  process.chdir(fileURLToPath(new URL('../',import.meta.url)))
  const options=new Map()
  for(const mot of commandes){
    const paire=mot.match(/^--([a-z]+)(?:=(.+))?$/)
    if(!paire||!['prise','hero','rival','arene','fps','hauteur','duree','nom','plan','graine','aide','dist','clavier','debut','photos','png','son'].includes(paire[1]))throw Error('Option inconnue '+mot)
    options.set(paire[1],paire[2]??true)
  }
  if(options.has('aide')){
    console.log(`FANGSHIFT · Prises de jeu avec la bande son stéréo du moteur
  --prise=duel|dojo|clavier|galerie|accueil|local|studio|portrait
                                                Parcours d'interface et entrées de jeu
  --hero=0 --rival=3 --arene=0                 Valeurs de 0 à 3
  --hauteur=720|1080 --fps=30|60               Dimensions de l'image 16/9 et cadence
  --duree=24 --debut=0                          Durée et point de départ en secondes
  --nom=duel                                   Sous-dossier d'output/trailer
  --graine=88                                  Graine aléatoire du navigateur
  --clavier                                    Montrer les commandes de bureau
  --dist                                       Utiliser dist au lieu de compiler en mémoire
                                                Sinon FANGSHIFT_TRIAL=1 charge les patrons d'essai
  --photos                                     Planche de contrôle, pas de vidéo
  --son                                        Audition stéréo sans compression vidéo
  --png                                        Capture CDP sans perte, plus lente
  --plan=chemin.json                            Relire un plan de tournage
  Le fichier plan.json est écrit pour chaque prise. Le temps est en pas de 1/60 s.
  Gestes acceptés dans le tableau "actions" du plan
    [80, "tap", "play"]       Bouton visible portant data-cmd="play"
    [242, "touche", "j", 4]   Maintien de la touche J pendant quatre pas
    [620, "super", "o", 5]    Touche O si l'indicateur du joueur est plein
    [125, "pad", "light", 5]  Bouton tactile du jeu pendant cinq pas
    [201, "glisse", "studio", 90, [0.4,0.5,0.6,0.5]]
                               Rotation en glissant sur la surface tactile
                               Coordonnées de départ puis d'arrivée en fractions de l'écran
    [96, "photo", "masque"]   Sauvegarde supplémentaire dans le dossier photos`)
    return
  }

  function nombre(cle,parDefaut,min,max,entier=true){
    const n=Number(options.get(cle)??parDefaut)
    exiger(Number.isFinite(n)&&n>=min&&n<=max&&(!entier||Number.isInteger(n)),'Valeur incorrecte pour --'+cle)
    return n
  }
  const preset=options.get('prise')||'duel'
  const hero=nombre('hero',0,0,3), rival=nombre('rival',hero===3?1:3,0,3), arene=nombre('arene',0,0,3)
  const hz=48000, cadence=60, largeurPas=hz/cadence
  const fps=nombre('fps',30,30,60), hauteur=nombre('hauteur',720,720,1080)
  exiger([30,60].includes(fps)&&[720,1080].includes(hauteur),'Formats admis 720p ou 1080p en 30 ou 60 images par seconde')
  const largeur=hauteur*16/9, pas=cadence/fps
  const photos=options.has('photos')
  const base=options.has('plan')?JSON.parse(await readFile(options.get('plan'),'utf8')):scenario(preset,hero,rival,arene)
  const graine=nombre('graine',base.graine??88,1,2147483647)
  const mobile=options.has('clavier')?false:base.mobile??true
  const debut=Math.round(nombre('debut',base.debut??0,0,90,false)*cadence)
  const duree=Math.round(nombre('duree',base.duree,1,95,false)*fps)*pas
  const fin=debut+duree
  const nom=options.get('nom')||base.nom||preset
  exiger(/^[A-Za-z0-9_-]{1,60}$/.test(nom),'Nom de prise invalide')
  const dossier=join('output','trailer',nom)
  const entree=join(dossier,'plan.json'), fichierVideo=join(dossier,'image.mp4')
  const fichierSon=join(dossier,'son.wav'), fichierFinal=join(dossier,'Fangshift.mp4')
  const ecrire=(chemin,contenu)=>writeFile(chemin,JSON.stringify(contenu,null,2))
  await mkdir(join(dossier,'photos'),{recursive:true})
  const plan={nom,graine,mobile,debut:debut/60,duree:duree/60,actions:base.actions,guide:base.guide}
  const ordre=new Map(), images=new Map()
  function placer(n,action){
    if(!ordre.has(n))ordre.set(n,[])
    ordre.get(n).push(action)
  }
  for (const [t,type,nom,n,points] of plan.actions){
    exiger(Number.isInteger(t)&&t>=0&&typeof nom==='string'&&/^[A-Za-z0-9_:-]{1,72}$/.test(nom),'Geste invalide '+[t,type,nom,n])
    if(type==='tap')placer(t,['tap',nom])
    else if(type==='photo')images.set(t,nom)
    else if(type==='glisse'){
      exiger(['studio','actor','stage','camera'].includes(nom)&&Number.isInteger(n)&&n>=2&&n<=5400&&
        Array.isArray(points)&&points.length===4&&points.every(x=>Number.isFinite(x)&&x>0&&x<1),
        'Surface, durée ou coordonnées de glissement incorrectes')
      const [x0,y0,x1,y1]=points
      for(let i=0;i<=n;i++){
        const u=i/n, a=u*u*(3-2*u)
        placer(t+i,[i?'traine':'glisse',nom,{x:(x0+a*(x1-x0))*largeur,y:(y0+a*(y1-y0))*hauteur,id:1}])
      }
      placer(t+n+1,['relache',nom])
    }
    else {
      exiger(['touche','super','pad'].includes(type)&&Number.isInteger(n)&&n>0&&n<=5400,'Durée ou geste invalide '+[t,type,nom,n])
      placer(t,[type,nom]);placer(t+n,[type==='pad'?'finPad':'fin',nom])
    }
  }
  await ecrire(entree,plan)

  async function extraire(page){
    const audio=await page.evaluate(()=>window.__prise.son())
    const n=duree*largeurPas, brut=Buffer.alloc(44+4*n)
    brut.write('RIFF',0);brut.writeUInt32LE(36+4*n,4);brut.write('WAVEfmt ',8)
    brut.writeUInt32LE(16,16);brut.writeUInt16LE(1,20);brut.writeUInt16LE(2,22)
    brut.writeUInt32LE(hz,24);brut.writeUInt32LE(hz*4,28);brut.writeUInt16LE(4,32);brut.writeUInt16LE(16,34)
    brut.write('data',36);brut.writeUInt32LE(4*n,40)
    let pic=0,energie=0,difference=0
    for(let i=0;i<n;i+=hz){
      const passe=await page.evaluate(([n,d])=>window.__prise.extrait(n,d),[debut*largeurPas+i-audio.decalage,Math.min(n-i,hz)])
      Buffer.from(passe.donnees,'base64').copy(brut,44+4*i)
      pic=Math.max(pic,passe.pic);energie+=passe.energie;difference+=passe.difference
    }
    const db=v=>Math.round(100*Math.log10(v))/10
    const rapport={...audio,echantillons:n,creteDb:db(pic*pic),niveauDb:db(energie/n),stereoDb:db(difference/n)}
    exiger(pic>.001&&pic<1&&difference/n>1e-10,'Mix absent, saturé ou mono '+JSON.stringify(rapport))
    await writeFile(fichierSon,brut)
    return rapport
  }

  async function sources(){
    const rep=options.has('dist')?'dist/':''
    const fichiers=new Map()
    for(const [nom,type] of Object.entries({'index.html':'text/html; charset=utf-8','icon.svg':'image/svg+xml','manifest.webmanifest':'application/manifest+json'})){
      fichiers.set(nom,{contentType:type,body:await readFile(rep+nom)})
    }
    const js=rep?await readFile(rep+'game.js'):Buffer.from((await build({...config,plugins:samplePlugins,write:false,define:{__DEV__:'false'},minify:true,legalComments:'inline',treeShaking:true})).outputFiles[0].contents)
    fichiers.set('game.js',{contentType:'text/javascript; charset=utf-8',body:js})
    return fichiers
  }

  function encodeur(){
    // Un tuyau sans accumulation d'images. Le lecteur FFmpeg fixe les horodatages
    // à la cadence de sortie, y compris si Chromium travaille sous cette cadence.
    const codec=options.has('png')?'png':'mjpeg'
    const filtre='scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p'
    // Pour le guide téléchargeable, encoder directement depuis les images
    // du navigateur. Les prises à remonter gardent leur réglage de travail.
    const profil=plan.guide&&hauteur===720
      ?['-preset','medium','-crf','20','-maxrate','5M','-bufsize','8M']
      :['-preset','fast','-crf','15']
    const proc=spawn('ffmpeg',['-hide_banner','-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v',codec,'-i','pipe:0',
      '-an','-vf',filtre,'-c:v','libx264','-threads','5',...profil,'-g',String(fps),'-pix_fmt','yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',fichierVideo],
      {windowsHide:true,stdio:['pipe','ignore','pipe']})
    let erreur=''
    proc.stderr.on('data',e=>erreur+=e)
    proc.stdin.on('error',e=>erreur+=e.message)
    const fin=once(proc,'close')
    return {
      async image(contenu){
        exiger(!erreur&&!proc.stdin.destroyed,'Erreur de compression vidéo '+erreur)
        if(!proc.stdin.write(contenu)){
          await Promise.race([once(proc.stdin,'drain'),fin.then(()=>{throw Error('Arrêt vidéo '+erreur)})])
        }
      },
      async terminer(){
        proc.stdin.end()
        const [code]=await fin
        exiger(code===0,'Erreur FFmpeg '+erreur)
      },
      interrompre(){if(proc.exitCode===null)proc.kill()}
    }
  }

  function muxer(){
    const sonGuide=plan.guide?['-af','afade=t=out:st='+(duree/60-.6)+':d=0.6','-b:a','192k']:['-b:a','288k']
    execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-i',fichierVideo,'-i',fichierSon,
      '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac',...sonGuide,'-movflags','+faststart',
      '-metadata','title=FANGSHIFT · '+nom,'-metadata','language=fra',fichierFinal],{windowsHide:true})
    const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type,codec_name,width,height,sample_rate,channels,nb_frames,duration,r_frame_rate',
      '-of','json',fichierFinal],{windowsHide:true,encoding:'utf8'}))
    const video=streams.find(s=>s.codec_type==='video'),son=streams.find(s=>s.codec_type==='audio')
    exiger(video?.width===largeur&&video?.height===hauteur&&Number(video?.nb_frames)===duree/pas,'Dimensions ou nombre d’images incorrect')
    exiger(son?.channels===2&&Number(son.sample_rate)===hz&&Math.abs(Number(video.duration)-Number(son.duration))<.002,'Durées audio et vidéo différentes')
    return streams
  }


  const origine='http://127.0.0.1:5188'
  const origineJeu=options.has('dist')?'dist':trial?'essayage':'atelier'
  if(!versions.has(origineJeu))versions.set(origineJeu,await sources())
  const fichiers=versions.get(origineJeu)
  const debutReel=Date.now(), ecoule=()=>Math.round((Date.now()-debutReel)/100)/10
  const log=s=>console.log('['+ecoule()+' s] '+s)
  const erreurs=[]
  const journal={plan:nom,largeur,hauteur,fps,simulationHz:cadence,images:0,
    source:origineJeu,
    empreinte:createHash('sha256').update(fichiers.get('game.js').body).digest('hex'),
    commandes:[],evenements:[],erreurs}
  const etat=()=>ecrire(join(dossier,'rapport.json'),journal)
  const parametres={headless:true,args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']}
  const navigateur=await chromium.launch({...parametres,channel:'chrome'}).catch(()=>chromium.launch(parametres))
  let video
  try{
    const contexte=await navigateur.newContext({
      viewport:{width:largeur,height:hauteur},screen:{width:largeur,height:hauteur},hasTouch:mobile,isMobile:mobile,
      locale:'fr-FR',deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'no-preference'
    })
    // Toutes les requêtes restent dans le processus, même pour le document
    // principal. Aucun serveur local, aucune page d'une session utilisateur.
    await contexte.route('**/*',route=>{
      const url=new URL(route.request().url())
      const contenu=url.origin===origine&&fichiers.get(url.pathname.slice(1)||'index.html')
      return contenu?route.fulfill(contenu):route.abort()
    })
    const page=await contexte.newPage()
    const cdp=await contexte.newCDPSession(page)
    page.on('pageerror',err=>erreurs.push('Page '+err.message))
    page.on('console',ev=>{if(ev.type()==='error')erreurs.push(ev.text())})
    await page.addInitScript(installer,{graine,hz,fin})
    if(plan.guide)await page.addInitScript(h=>{
      Object.defineProperty(window,'innerHeight',{value:h})
    },hauteur*5/6)
    await page.goto(origine)
    const attendre=ms=>new Promise(r=>setTimeout(r,ms))
    let charge=false
    for(let i=0;i<220&&!charge&&!erreurs.length;i++){
      charge=await page.evaluate(()=>!!document.querySelector('[data-cmd="play"]'))
      if(!charge)await attendre(50)
    }
    exiger(charge,'Démarrage incomplet '+erreurs.join(' · '))
    journal.pilote=await page.evaluate(()=>{
      const gl=document.querySelector('#view').getContext('webgl2')
      const detail=gl.getExtension('WEBGL_debug_renderer_info')
      return {gpu:detail?gl.getParameter(detail.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),navigateur:navigator.userAgent}
    })
    log(journal.pilote.gpu)
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    if(plan.guide)await page.evaluate(installerGuide,plan.guide)
    for(let n=0;n<40;n++)await page.evaluate(()=>window.__prise.preparer())
    await page.evaluate(()=>window.__prise.avant(0))
    // La première interaction déverrouille le son sans modifier le menu.
    await page.keyboard.press('Shift')
    const presses=new Set()
    async function geste(type,nom,etat,i,pointGeste){
      if(type==='super'&&!etat?.charge[nom==='Numpad6'?1:0])return
      if(type==='glisse'||type==='traine'||type==='relache'){
        if(type==='glisse'){
          const cible=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset?.orbit,pointGeste)
          exiger(cible===nom,'Surface de glissement masquée '+nom+' à '+(i/60).toFixed(2)+' s')
        }
        if(mobile){
          const evt=type==='glisse'?'touchStart':type==='traine'?'touchMove':'touchEnd'
          await cdp.send('Input.dispatchTouchEvent',{type:evt,touchPoints:pointGeste?[pointGeste]:[]})
        }else if(type==='relache')await page.mouse.up()
        else{
          await page.mouse.move(pointGeste.x,pointGeste.y)
          if(type==='glisse')await page.mouse.down()
        }
        if(type!=='traine')journal.commandes.push([i,type,nom])
        return
      }
      if(type==='touche'||type==='super'){
        if(presses.has(nom))return
        await page.keyboard.down(nom);presses.add(nom)
      }else if(type==='fin'){
        if(!presses.delete(nom))return
        await page.keyboard.up(nom)
      }else if(type==='finPad')await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      else{
        const selecteur='[data-'+(type==='tap'?'cmd':'pad')+'="'+nom+'"]'
        const point=await page.evaluate(s=>{
          for(const e of document.querySelectorAll(s)){
            if(e.disabled)continue
            const r=e.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5
            if(r.width>0&&r.height>0&&e.contains(document.elementFromPoint(x,y)))return {x,y,id:1}
          }
          return null
        },selecteur)
        exiger(point,'Commande absente ou masquée '+nom+' à '+(i/60).toFixed(2)+' s')
        if(mobile){
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
          if(type==='tap')await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        }else{
          exiger(type==='tap','Le geste pad demande une prise tactile')
          await page.mouse.click(point.x,point.y)
        }
      }
      journal.commandes.push([i,type,nom])
    }
    if(!photos&&!options.has('son'))video=encodeur()
    let precedent
    for(let i=0;i<fin;i++){
      if(ordre.has(i)){
        await page.evaluate(n=>window.__prise.avant(n),i)
        for(const [type,nom,point] of ordre.get(i))await geste(type,nom,precedent,i,point)
      }
      const hud=await page.evaluate(n=>window.__prise.image(n),i)
      if(!precedent||JSON.stringify(hud)!==JSON.stringify(precedent)){
        journal.evenements.push({pas:i,...hud})
        if(!precedent||hud.ecran!==precedent.ecran||hud.texte&&hud.texte!==precedent.texte)
          log((i/60).toFixed(2)+' · '+hud.ecran+' '+hud.texte)
        precedent=hud
      }
      exiger(!erreurs.length,erreurs.join(' · '))
      if(i<debut)continue
      const prise=(i-debut)%pas===0
      const photo=images.get(i)||(photos&&i%60===0||i===debut||i===fin-pas?'image':'')
      const voir=prise&&video
      if(voir||photo){
        const format=options.has('png')||photos?'png':'jpeg'
        const argumentsImage={format,fromSurface:true,optimizeForSpeed:true}
        if(format==='jpeg')argumentsImage.quality=98
        const {data}=await cdp.send('Page.captureScreenshot',argumentsImage)
        const image=Buffer.from(data,'base64')
        if(voir){await video.image(image);journal.images++}
        if(photo)await writeFile(join(dossier,'photos',String(i).padStart(5,'0')+'-'+photo+(format==='jpeg'?'.jpg':'.png')),image)
      }
      if(i%240===0){log('Pas '+i+' / '+fin);await etat()}
    }
    if(video||options.has('son')){
      if(video)await video.terminer()
      log('Mixage Web Audio')
      journal.audio=await extraire(page)
      if(video)journal.flux=muxer()
      log((video?fichierFinal+' · '+journal.images+' images':fichierSon)+' · '+journal.audio.creteDb+' dBFS')
    }
    journal.secondes=ecoule()
    journal.termine=true
  }catch(e){
    video?.interrompre()
    erreurs.push(e.message)
    throw e
  }finally{
    await navigateur.close()
    await etat()
  }
  return journal
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  await tournage()(process.argv.slice(2))
}
