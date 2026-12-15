/**
 * Vérification Android locale. Le profil et le serveur ADB vivent uniquement
 * le temps d'un essai. Aucun périphérique n'est accepté en argument.
 *
 * node Android/essai.mjs --verifier
 * node Android/essai.mjs --lancer [--interactif] [--logiciel|--materiel] [--audio|--test]
 * node Android/essai.mjs --lancer --materiel --paire [--test]
 */
import { spawn, execFile } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'
import { access, mkdir, mkdtemp, open, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { dirname, join, relative, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { PassThrough } from 'node:stream'
import { setTimeout as patienter } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const executer = promisify(execFile)
const dossier = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const options = new Set(process.argv.slice(2))
const audio = options.has('--audio')
const paire = options.has('--paire'), wifi = paire || options.has('--wifi')
const fichierAPK = wifi ? 'Fangshift-Wifi' : 'Fangshift'
const apk = audio||options.has('--test') ? join(dossier,'output','android',fichierAPK+'-test.apk') : join(dossier, 'release', fichierAPK+'.apk')
const sdk = resolve(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'))
const adb = join(sdk, 'platform-tools', 'adb.exe')
// Un binaire récent peut résider dans output sans changer le SDK installé.
let emulateur = join(sdk, 'emulator', 'emulator.exe')
const image = join('system-images','android-35','google_apis_playstore','x86_64')
const paquet = wifi ? 'fr.fangshift.wifi' : 'fr.fangshift.game'
const activite = paquet + '/.MainActivity'
const estVivante = p => p && p.pid && p.exitCode === null && p.signalCode === null
const signaler = message => console.log(new Date().toISOString().slice(11,19), message)
function exiger(condition, message) {
  if (!condition) throw new Error(message)
}

async function verifier() {
  exiger(process.platform==='win32','Cet essai est prévu pour le SDK Windows.')
  for (const opt of options) {
    exiger(['--verifier','--lancer','--interactif','--logiciel','--materiel','--audio','--test','--wifi','--paire'].includes(opt),'Argument inconnu')
  }
  exiger(!(wifi && audio),'Le contrôle audio utilise le paquet autonome.')
  exiger(!(options.has('--verifier') && options.has('--lancer')),'Choisir un seul mode.')
  exiger(!(options.has('--logiciel') && options.has('--materiel')),'Choisir une seule configuration graphique.')
  {
    const moderne=async executable=>{
      const version=await readFile(join(dirname(executable),'source.properties'),'utf8').catch(()=>'')
      const [majeur,mineur]=(version.match(/Pkg\.Revision\s*=\s*(\d+\.\d+)/)?.[1]??'0.0').split('.').map(Number)
      return majeur>36||majeur===36&&mineur>=5
    }
    const local=join(dossier,'output','android','sdk-37.3.10','emulator','emulator.exe')
    if(!await moderne(emulateur)&&await moderne(local))emulateur=local
    if(paire)exiger(await moderne(emulateur),'Le mode à deux nécessite Android Emulator 36.5 ou plus récent.')
  }
  for (const fichier of [adb,emulateur, ...['kernel-ranchu','system.img','vendor.img','ramdisk.img','source.properties'].map(f=>join(sdk,image,f))]) {
    await access(fichier)
  }
  const outils=await readFile(join(sdk,'platform-tools','source.properties'),'utf8')
  const niveau=Number(outils.match(/Pkg\.Revision\s*=\s*(\d+)/)?.[1])
  exiger(niveau>=35,'Platform Tools 35 ou ultérieurs requis pour isoler ADB.')
  signaler('SDK et image Android 35 x86_64 disponibles.')
  try { await access(apk) } catch {
    exiger(!options.has('--lancer'),'Construire '+relative(dossier,apk)+' avant le lancement.')
    signaler('Le paquet de jeu reste à construire.')
    return
  }
  const donnees=await readFile(apk)
  const empreinte=createHash('sha256').update(donnees).digest('hex')
  signaler('SHA-256 de l’APK ' + empreinte)
  return {donnees,empreinte}
}

// Chercher des ports libres par liaison locale. Aucune connexion à un
// émulateur existant et aucune interrogation du serveur Android Studio.
function reserver(port=0) {
  const serveur=createServer()
  return new Promise((ok,ko)=>{
    serveur.once('error',ko)
    serveur.listen({host:'127.0.0.1',port,exclusive:true},()=>ok(serveur))
  })
}
async function portsLibres(premier=5680) {
  const serveur=await reserver()
  const prive=serveur.address().port
  serveur.close()
  exiger(prive>5682,'Le port privé doit rester hors de la plage de l’émulateur.')
  for (let port=premier;port>=5600;port-=2) {
    let a,b
    try {
      a=await reserver(port)
      b=await reserver(port+1)
      return {port,prive}
    } catch (e) {
      if (!['EADDRINUSE','EACCES'].includes(e.code)) throw e
    } finally { a?.close(); b?.close() }
  }
  throw new Error('Aucun couple de ports libre pour le test.')
}

async function essai({donnees,empreinte},duo) {
  const {port,prive}=duo?.ports??await portsLibres()
  const signaler = message => console.log(new Date().toISOString().slice(11,19), (duo?duo.cote+' · ':'')+message)
  const suffixe=randomBytes(8).toString('hex')
  const nom='Fangshift_'+suffixe
  const serie='emulator-'+port
  const scene=join(dossier,'output','android','emulateur')
  await mkdir(scene,{recursive:true})
  const base=await realpath(scene)
  exiger(relative(await realpath(dossier),base)===join('output','android','emulateur'),'Répertoire Android inattendu.')
  const session=await mkdtemp(join(base,'essai-'))
  const travail=join(session,'travail')
  const profil=join(travail,'profil')
  const android=join(profil,'.android')
  const avds=join(android,'avd')
  const avd=join(avds,nom+'.avd')
  const temporaire=join(travail,'temp')
  const local=join(profil,'AppData','Local')
  const roaming=join(profil,'AppData','Roaming')
  for (const rep of [avd,temporaire,join(local,'Temp'),roaming]) await mkdir(rep,{recursive:true})
  const env={
    ...process.env,HOME:profil,USERPROFILE:profil,APPDATA:roaming,LOCALAPPDATA:local,TEMP:temporaire,TMP:temporaire,
    ANDROID_HOME:sdk,ANDROID_SDK_ROOT:sdk,ANDROID_AVD_HOME:avds,ANDROID_USER_HOME:android,
    ANDROID_EMULATOR_HOME:android,ANDROID_SDK_HOME:profil,ANDROID_SERIAL:serie,
    ANDROID_ADB_SERVER_PORT:String(prive),ADB_LOCAL_TRANSPORT_MAX_PORT:'1',ADB_MDNS_AUTO_CONNECT:'0'
  }
  for(const k of Object.keys(env)) {
    if (/^(ADB_VENDOR_KEYS|ADB_SERVER_SOCKET|ANDROID_ADB_SERVER_ADDRESS|ANDROID_LOG_TAGS|ADB_TRACE|HTTPS?_PROXY|NETSIM_.*)$/i.test(k)) delete env[k]
  }
  if(duo) {
    // Sous Windows, netsimd annonce le réseau via LOCALAPPDATA/Temp,
    // même lorsque les fichiers temporaires courants vivent ailleurs.
    // Seules nos deux machines ont ce répertoire et ces cinq ports en commun.
    Object.assign(env,{LOCALAPPDATA:duo.local,TEMP:duo.temp,TMP:duo.temp,...duo.netsim})
  }
  const gpu=options.has('--logiciel')?'swiftshader_indirect':options.has('--materiel')?'host':'auto'
  const config=[
    'AvdId='+nom,'avd.ini.displayname='+nom,'avd.ini.encoding=UTF-8','PlayStore.enabled=true',
    'abi.type=x86_64','tag.id=google_apis_playstore','tag.display=Google Play','image.sysdir.1='+image+'\\',
    'hw.cpu.arch=x86_64','hw.cpu.ncore=2','hw.gpu.enabled=yes','hw.gpu.mode='+gpu,
    'hw.lcd.width=720','hw.lcd.height=1560','hw.lcd.density=320','hw.ramSize=2560',
    'hw.initialOrientation=Portrait','hw.keyboard=yes','hw.audioInput=no',
    'hw.camera.back=none','hw.camera.front=none','hw.sdCard=no','hw.dPad=no','hw.mainKeys=no',
    'showDeviceFrame=no','disk.dataPartition.size=3G','vm.heapSize=320',
    'fastboot.forceColdBoot=yes','fastboot.forceFastBoot=no','fastboot.forceChosenSnapshotBoot=no'
  ]
  await writeFile(join(avds,nom+'.ini'),['avd.ini.encoding=UTF-8','path='+avd,'target=android-35',''].join('\n'))
  await writeFile(join(avd,'config.ini'),config.join('\n')+'\n')
  const commun={env,cwd:travail,windowsHide:true}
  const rapport={nom,serie,prive,gpu,emulateur:emulateur===join(sdk,'emulator','emulator.exe')?'sdk':'37.3.10',apk:relative(dossier,apk),sha256APK:empreinte,octetsAPK:donnees.length,captures:[],etapes:[]}
  if(duo) rapport.paire={id:duo.id,cote:duo.cote}
  const selection=['-H','127.0.0.1','-P',String(prive),'-s',serie]
  let serveur,vm,journalJeu,identifie=false,termine=false,interrompu=false
  const couper=()=>{interrompu=true}
  process.once('SIGINT',couper)
  process.once('SIGTERM',couper)
  async function demarrer(binaire,args,journal) {
    const fichier=await open(join(session,journal),'wx')
    try {
      const variables=duo&&binaire===emulateur ? {...env,USERPROFILE:duo.profil} : env
      const tache=spawn(binaire,args,{...commun,env:variables,stdio:['ignore',fichier.fd,fichier.fd]})
      await new Promise((ok,ko)=>{ tache.once('spawn',ok); tache.once('error',ko) })
      return tache
    } finally { await fichier.close() }
  }
  function garder() {
    exiger(!interrompu,'Essai interrompu.')
    exiger(estVivante(serveur),'Le serveur ADB privé s’est interrompu.')
    exiger(estVivante(vm),'La machine virtuelle s’est arrêtée.')
  }
  async function lire(args,delai=10000,binaire=false) {
    exiger(estVivante(serveur),'Serveur privé indisponible.')
    const {stdout}=await executer(adb,[...selection,...args],
      {...commun,timeout:delai,encoding:binaire?'buffer':'utf8',maxBuffer:12*1024*1024})
    return binaire? stdout:stdout.trim()
  }
  async function verifierIdentite() {
    const avdLu=await lire(['emu','avd','name'],5000)
    exiger(avdLu.split(/\r?\n/)[0].trim()===nom,'Le nom de l’AVD est inattendu.')
    const emule=await lire(['shell','getprop','ro.kernel.qemu'],5000)
    exiger(emule==='1','La cible doit être une machine virtuelle.')
    identifie=true
  }
  async function agir(...args) {
    garder()
    exiger(identifie,'Identité de l’AVD non vérifiée.')
    return lire(args,args[0]==='install'?90000:20000)
  }
  const androidShell=(...args)=>agir('shell',...args)
  async function attendreBoot() {
    const fin=Date.now()+210000
    let etat=''
    while (Date.now()<fin) {
      garder()
      try {
        etat=await lire(['get-state'],3000)
        if (etat==='device') {
          if (!identifie) await verifierIdentite()
          if (await androidShell('getprop','sys.boot_completed')==='1') return
        }
      } catch (e) {
        if (e.message.startsWith('Le nom de') || e.message.startsWith('La cible doit')) throw e
        etat='en attente de la WebView'
      }
      await patienter(1300)
    }
    throw new Error('Démarrage incomplet après 210 s. Dernier état '+etat)
  }
  async function lancerJeu() {
    const sortie=await androidShell('am','start','-W','-n',activite)
    exiger(/Status: ok/i.test(sortie),'L’activité Android n’a pas démarré.')
    rapport.etapes.push('Lancement')
  }
  async function capture(titre) {
    exiger(/^[A-Za-z0-9_-]{1,45}$/.test(titre),'Nom de capture invalide.')
    garder()
    exiger(identifie,'Cible non validée.')
    const contenu=await lire(['exec-out','screencap','-p'],18000,true)
    exiger(contenu.length>100&&contenu.toString('ascii',1,4)==='PNG','Capture PNG absente.')
    const largeur=contenu.readUInt32BE(16),hauteur=contenu.readUInt32BE(20)
    const fichier=String(rapport.captures.length+1).padStart(2,'0')+'-'+titre+'.png'
    await writeFile(join(session,fichier),contenu,{flag:'wx'})
    const preuve={fichier,largeur,hauteur}
    rapport.captures.push(preuve)
    if(!duo&&!options.has('--interactif')&&['accueil','reprise','relance'].includes(titre)){
      // Le seul PID du jeu ne suffit pas. Une boîte système peut cacher
      // l'activité pendant une relance même si sa WebView tourne encore.
      const display=await androidShell('dumpsys','window','displays')
      const focus=display.split(/\r?\n/).find(s=>s.includes('mCurrentFocus='))??''
      preuve.auPremierPlan=focus.includes(paquet+'/')
      exiger(preuve.auPremierPlan,'Jeu masqué à la capture '+titre+' · '+focus.trim())
    }
    signaler(fichier+' · '+largeur+' × '+hauteur)
    return {largeur,hauteur}
  }
  // Mesure la cadence effective de la fenêtre Android. Les statistiques ne
  // peuvent pas détecter une image WebGL répétée dans le compositeur WebView.
  async function cadence(titre) {
    const raw=await androidShell('dumpsys','gfxinfo',paquet,'framestats')
    const fichier='cadence-'+titre+'.txt'
    await writeFile(join(session,fichier),raw)
    const images=[]
    let columns
    for (const ligne of raw.split(/\r?\n/)) {
      if (ligne.startsWith('Flags,')&&ligne.includes('IntendedVsync,')) columns=ligne.split(',')
      else if (columns && /^0,\d+,/.test(ligne)) {
        const valeurs=ligne.split(',').map(Number)
        const debut=valeurs[columns.indexOf('IntendedVsync')]
        const fin=valeurs[columns.indexOf('FrameCompleted')]
        if (fin>debut&&fin-debut<1e9) images.push(debut)
      }
    }
    const suite=[...new Set(images)].sort((a,b)=>a-b)
    if (suite.length<2) { signaler('Cadence indisponible.'); return }
    const intervalles=suite.slice(1).map((v,i)=>(v-suite[i])/1e6).sort((a,b)=>a-b)
    const c={fichier,images:suite.length,ips:(suite.length-1)*1e9/(suite.at(-1)-suite[0]),
      medianeMs:intervalles[Math.floor(intervalles.length*.50)],p95Ms:intervalles[Math.floor(intervalles.length*.95)]}
    ;(rapport.cadences??=[]).push(c)
    signaler(JSON.stringify(c))
  }
  // Mesures prises dans le système invité. Le PSS est partagé au prorata
  // entre processus. Les allocations du pilote du PC restent hors mesure.
  async function memoire(titre) {
    garder()
    await verifierIdentite()
    const app=await androidShell('pidof',paquet)
    if(!/^\d+$/.test(app)){signaler("L'application n'est pas active.");return}
    const services=await androidShell('dumpsys','activity','services',paquet)
    const web=services.split(/\r?\n/).filter(s=>/sandboxed|SandboxedProcess|webview/i.test(s))
    const ids=new Set([app])
    for (const l of web) {
      const m=l.match(/\b(\d+):[\w.]*webview[\w.:_]+\/|\b(\d+):fr\.fangshift\.(?:game|wifi):[\w.]+\//i)
      if(m)ids.add(m[1]||m[2])
    }
    // Pour les WebView à service isolé, Android lie le processus dans la
    // fiche d'activité du paquet hôte et non dans la fiche de service.
    const processus=await androidShell('dumpsys','activity','processes',paquet)
    const lignes=processus.split(/\r?\n/).filter(s=>/sandboxed|SandboxedProcess|webview|fr\.fangshift\.(?:game|wifi)/i.test(s))
    for (const l of lignes) {
      const m=l.match(/\b(\d+):[\w.]+webview:sandboxed[\w.:_]+\//i)
      if(m)ids.add(m[1])
    }
    const rapports=[]
    await writeFile(join(session,'liaisons-'+titre+'.txt'),[...web,...lignes].join('\n'))
    for (const pid of ids) {
      if(!/^\d+$/.test(pid)||rapports.length>=4)continue
      const texte=await androidShell('dumpsys','meminfo',pid)
      const nom=texte.match(/MEMINFO in pid \d+ \[([^\]]+)\]/)?.[1]
      if(!nom||!(/fr\.fangshift\.(?:game|wifi)|webview:sandboxed/i.test(nom)))continue
      await writeFile(join(session,'memoire-'+titre+'-'+pid+'.txt'),texte)
      const total=texte.match(/TOTAL PSS:\s*(\d+)\s+TOTAL RSS:\s*(\d+)/)
      const champs={pid,nom,pssKo:Number(total?.[1]??0),rssKo:Number(total?.[2]??0)}
      for (const [k,v] of Object.entries({java:'Java Heap',natif:'Native Heap',graphique:'Graphics',code:'Code',autre:'Private Other'})){
        champs[k+'Ko']=Number(texte.match(new RegExp(v+':\\s*(\\d+)'))?.[1]??0)
      }
      rapports.push(champs)
    }
    const date=Date.now()
    const mesure={date,titre,pssKo:rapports.reduce((n,r)=>n+r.pssKo,0),processus:rapports}
    ;(rapport.memoire??=[]).push(mesure)
    await writeFile(join(session,'memoire.json'),JSON.stringify(rapport.memoire,null,2))
    signaler(titre+' · PSS '+(mesure.pssKo/1024).toFixed(1)+' Mio ('+rapports.map(r=>r.pid+': '+(r.pssKo/1024).toFixed(1)).join(', ')+')')
  }
  // Le numériseur de cette image x86_64 exprime chaque axe sur 15 bits.
  // Les deux contacts transitent par Android, sans injection dans WebView.
  async function deuxContacts(x1,y1,x2,y2,delai) {
    const fenetre=await androidShell('dumpsys','window','displays')
    const angle=Number(fenetre.match(/mDisplayRotation=ROTATION_(90|270)/)?.[1])
    exiger(fenetre.includes('mCurrentFocus=Window')&&/mCurrentFocus=.*fr\.fangshift\.(?:game|wifi)\//.test(fenetre)&&angle,
      'Le jeu doit être actif en paysage.')
    await verifierIdentite()
    const {largeur,hauteur}=rapport.captures.at(-1)
    const envoyer=(...gestes)=>agir('emu','event','send',...gestes)
    const poser=(n,x,y)=>{
      const u=x/largeur, v=y/hauteur
      return envoyer(...(n===0?['EV_KEY:BTN_TOUCH:1']:[]),'EV_ABS:ABS_MT_SLOT:'+n,
        'EV_ABS:ABS_MT_TRACKING_ID:'+(11+n),'EV_ABS:ABS_MT_POSITION_X:'+Math.round((angle===90?1-v:v)*32767),
        'EV_ABS:ABS_MT_POSITION_Y:'+Math.round((angle===90?u:1-u)*32767),
        'EV_ABS:ABS_MT_TOUCH_MAJOR:4','EV_ABS:ABS_MT_PRESSURE:550','EV_SYN:0:0')
    }
    try {
      await poser(0,x1,y1)
      await poser(1,x2,y2)
      await patienter(delai)
      await capture('deux-contacts')
    } finally {
      await envoyer('EV_ABS:ABS_MT_SLOT:1','EV_ABS:ABS_MT_PRESSURE:0','EV_ABS:ABS_MT_TRACKING_ID:-1',
        'EV_SYN:0:0','EV_ABS:ABS_MT_SLOT:0','EV_ABS:ABS_MT_PRESSURE:0','EV_ABS:ABS_MT_TRACKING_ID:-1',
        'EV_KEY:BTN_TOUCH:0','EV_SYN:0:0')
    }
  }
  // Vérifier les PNG du Studio dans le seul album de cet émulateur neuf.
  async function portraits() {
    garder()
    await verifierIdentite()
    const chemin='/sdcard/Pictures/Fangshift'
    const liste=await androidShell('ls','-1',chemin).catch(()=>'')
    const noms=liste.split(/\r?\n/).filter(n=>/^[A-Za-z0-9 _()-]{1,115}\.png$/.test(n)).slice(0,20)
    if(!noms.length){signaler('Aucune photo disponible.');return}
    for (const nom of noms) {
      const recues=(rapport.photos??=[])
      if(recues.some(r=>r.nom===nom))continue
      const local=join(travail,'portrait-'+recues.length+'.png')
      await agir('pull',chemin+'/'+nom,local)
      const png=await readFile(local)
      exiger(png.length>68&&png.toString('ascii',1,4)==='PNG'&&png.toString('ascii',png.length-8,png.length-4)==='IEND',
        'PNG du Studio incomplet.')
      const largeur=png.readUInt32BE(16),hauteur=png.readUInt32BE(20)
      const fichier=String(51+recues.length).padStart(2,'0')+'-studio.png'
      await writeFile(join(session,fichier),png,{flag:'wx'})
      recues.push({nom,fichier,largeur,hauteur,octets:png.length,sha256:createHash('sha256').update(png).digest('hex')})
      signaler(fichier+' · '+nom+' · '+largeur+' × '+hauteur+' · '+png.length+' octets')
    }
  }
  async function interaction() {
    signaler(duo?'Prêt · taper, vue, numero, reseau, associer, lier, couper, fin':
      'taper x y | tenir x y ms | glisser x y x2 y2 ms | deux x y x2 y2 ms | attendre ms | vue nom | photos | cadence nom | memoire nom | retour | fond | reprise | relancer | rotation 1 ou 3 | fin')
    const lignes=createInterface({input:duo?.entree??process.stdin,terminal:false})
    let minuterie
    function limite() {
      clearTimeout(minuterie)
      minuterie=setTimeout(()=>lignes.close(),5*60*1000)
    }
    limite()
    try {
      for await(const ligne of lignes) {
        limite()
        const [action,a,b,c,d,e]=ligne.trim().split(/\s+/)
        if (action==='fin'||interrompu) break
        if(action==='taper'&&[a,b].every(t=>/^\d{1,4}$/.test(t))) {
          const image=rapport.captures.at(-1)
          if (Number(a)>=image.largeur || Number(b)>=image.hauteur) { signaler('Point hors écran.'); continue }
          await androidShell('input','tap',a,b)
        } else if(action==='tenir'||action==='glisser'||action==='deux') {
          const image=rapport.captures.at(-1)
          const [x,y,t]=action==='tenir'?[a,b,c]:[c,d,e]
          if(![a,b,x,y,t].every(v=>/^\d{1,4}$/.test(v)) || Math.max(a,x)>=image.largeur ||
            Math.max(b,y)>=image.hauteur || t>4000) { signaler('Coordonnées ou durée invalides.'); continue }
          if (action==='deux') await deuxContacts(+a,+b,+x,+y,+t)
          else await androidShell('input','swipe',a,b,x,y,t)
        } else if(action==='attendre'&&/^\d{1,4}$/.test(a??'')) await patienter(Number(a))
        else if(action==='vue'&&/^[A-Za-z0-9_-]{1,45}$/.test(a??'')) await capture(a)
        else if(action==='cadence'&&/^[A-Za-z0-9_-]{1,45}$/.test(a??'')) await cadence(a)
        else if(action==='memoire'&&/^[A-Za-z0-9_-]{1,45}$/.test(a??'')) await memoire(a)
        else if(action==='photos') {
          try { await portraits() }
          catch (e) { signaler('Relecture du portrait impossible. '+e.message) }
        }
        else if(duo && action==='numero'&&/^\d{4}(?:\d{3}|\d{8})?$/.test(a??'')) await androidShell('input','text',a)
        else if(duo && action==='reseau') await adresseWifi()
        else if(duo && (action==='lier'||action==='couper')) await androidShell('cmd','wifi','set-wifi-enabled',action==='lier'?'enabled':'disabled')
        else if(duo && action==='associer') await associer()
        else if(action==='recharger' && options.has('--test')) {
          // N'accepte aucun chemin. Seul l'APK temporaire déjà prévu pour
          // ce test peut remplacer la copie de cette machine jetable.
          await verifierIdentite()
          const nouvelle=await readFile(apk)
          const sha256=createHash('sha256').update(nouvelle).digest('hex')
          const chemin=join(travail,'Fangshift-'+sha256+'.apk')
          await writeFile(chemin,nouvelle)
          const ok=await agir('install','-r','--no-streaming',chemin)
          exiger(ok.includes('Success'),'Échec de la mise à jour du paquet de test.')
          ;(rapport.misesAJour??=[]).push({sha256,date:Date.now(),captures:rapport.captures.length})
          signaler('Nouvelle copie de test '+sha256)
          await lancerJeu()
        }
        else if(action==='retour') await androidShell('input','keyevent','KEYCODE_BACK')
        else if(action==='fond') await androidShell('input','keyevent','KEYCODE_HOME')
        else if(action==='reprise') await lancerJeu()
        else if(action==='relancer') { await androidShell('am','force-stop',paquet); await lancerJeu() }
        else if(action==='rotation'&&['1','3'].includes(a)) {
          await agir('emu','sensor','set','acceleration',a==='1'?'9.776:0:0.81':'-9.776:0:0.81')
        } else { signaler('Commande inconnue.'); continue }
        rapport.etapes.push(ligne.trim())
        signaler('Prêt')
      }
    } finally { clearTimeout(minuterie); lignes.close() }
  }
  async function finProcessus(p) {
    for(let i=0;i<60 && estVivante(p);i++) await patienter(200)
    if(estVivante(p)) {
      // Uniquement le processus issu de ce lancement et ses descendants.
      await executer('taskkill.exe',['/PID',String(p.pid),'/T','/F'],{...commun,timeout:10000}).catch(()=>{})
      for(let i=0;i<30 && estVivante(p);i++) await patienter(200)
    }
    return !estVivante(p)
  }

  async function adresseWifi() {
    const resultat=await androidShell('ip','-4','addr','show','wlan0').catch(()=>'')
    const etat=await androidShell('cmd','wifi','status').catch(()=>'')
    const ip=resultat.match(/\binet ([0-9.]+\/\d+)/)?.[1]
    signaler('Wi-Fi simulé '+(ip??'sans adresse')+' · '+etat.split(/\r?\n/).slice(0,2).join(' · '))
    await writeFile(join(session,'wifi.txt'),[resultat,etat].join('\n'))
    if(ip)rapport.ipWifi=ip
    return ip
  }

  async function associer() {
    // L'unique réseau prédéfini dans les deux profils vierges de l'émulateur.
    await verifierIdentite()
    const etat=await androidShell('cmd','wifi','status').catch(()=>'')
    if(!etat.includes('connected to "AndroidWifi"')) {
      const avis=await androidShell('cmd','wifi','connect-network','AndroidWifi','open').catch(()=>'Réseau AndroidWifi indisponible')
      if(avis)signaler(avis)
    }
  }

  signaler('Dossier des preuves '+session)
  try {
    serveur=await demarrer(adb,['-P',String(prive),'--one-device','USB_IGNORED_'+suffixe,'server','nodaemon'],'adb.log')
    await patienter(900)
    exiger(estVivante(serveur),'Impossible de créer le serveur ADB privé.')
    if(duo?.cote==='B')await patienter(4800)
    vm=await demarrer(emulateur,['-avd',nom,'-port',String(port),'-gpu',gpu,
      ...(duo?['-network-user-mode-options','restrict=on','-debug','wifi',
        '-netsim-args','--no-web-ui --no-test-beacons --idle-shutdown-timeout 3000']:[]),
      '-no-window','-no-snapshot','-no-audio','-no-boot-anim','-no-metrics','-camera-back','none','-camera-front','none'],'emulateur.log')
    signaler('Démarrage du profil éphémère '+nom)
    await attendreBoot()
    await verifierIdentite()
    signaler('Émulateur identifié. Installation hors ligne.')
    await androidShell('cmd','connectivity','airplane-mode','enable')
    if (duo) {
      await patienter(1500)
      await androidShell('cmd','wifi','set-wifi-enabled','enabled')
      await patienter(1800)
      await associer()
    }else await androidShell('svc','wifi','disable')
    await androidShell('input','keyevent','KEYCODE_WAKEUP')
    await androidShell('wm','dismiss-keyguard')
    // L'écran d'aide Android du tout premier passage en plein écran recouvre
    // le jeu à chaque profil neuf. Cette préférence disparaît avec le profil.
    await androidShell('settings','put','secure','immersive_mode_confirmations','confirmed')
    // Laisser le prochain build libre de remplacer release/Fangshift.apk
    // pendant le démarrage du système, sans changer l'empreinte testée.
    const copie=join(travail,'Fangshift.apk')
    await writeFile(copie,donnees)
    const installation=await agir('install','--no-streaming',copie)
    exiger(installation.includes('Success'),'Échec de l’installation de l’APK.')
    rapport.etapes.push('Installation')
    journalJeu=await demarrer(adb,[...selection,'logcat','-T','1','-s','chromium:E','AndroidRuntime:E','libc:F','OpenGLRenderer:E','ActivityManager:W','FangProfil:I'],'rendu.log')
    await lancerJeu()
    await patienter(11000)
    if(duo) {
      if(!(await androidShell('cmd','wifi','status')).includes('Wifi is enabled')) {
        await androidShell('cmd','wifi','set-wifi-enabled','enabled')
        await patienter(1600)
        await associer()
        await patienter(3800)
      }
      if(!await adresseWifi()) {
        await associer()
        for(let tentative=0;tentative<3;tentative++) {
          await patienter(3500)
          if(await adresseWifi())break
        }
      }
    }
    const dimensions=await capture(audio?'audio-depart':'accueil')
    exiger(dimensions.largeur>dimensions.hauteur,'Lancement du jeu hors paysage.')
    const pid=await androidShell('pidof',paquet)
    exiger(/^\d+$/.test(pid),'Le jeu n’est plus actif.')
    if (duo||options.has('--interactif')) await interaction()
    else {
      if(audio){
        await androidShell('input','tap','414','156')
        await patienter(20000)
        await capture('audio-mesures')
      }
      await androidShell('input','keyevent','KEYCODE_HOME')
      await patienter(1200)
      await lancerJeu()
      await patienter(2000)
      await capture('reprise')
      await androidShell('am','force-stop',paquet)
      await lancerJeu()
      await patienter(5500)
      await capture('relance')
    }
    const pidFinal=await androidShell('pidof',paquet)
    if(!duo&&!options.has('--interactif'))exiger(/^\d+$/.test(pidFinal),'Jeu arrêté après la relance.')
    if (/^\d+$/.test(pidFinal)) {
      const journal=await androidShell('logcat','-d','--pid='+pidFinal,'-t','80','-s','chromium:E','AndroidRuntime:E')
      await writeFile(join(session,'application.log'),journal)
    }
    rapport.termine=true
  } catch (e) {
    rapport.termine=false
    rapport.erreur=e.message
    throw e
  } finally {
    if(estVivante(journalJeu)) journalJeu.kill()
    if(journalJeu) await finProcessus(journalJeu)
    rapport.sortiePrematuree=vm?.exitCode??null
    if(identifie&&estVivante(vm)&&estVivante(serveur)) {
      try { await verifierIdentite(); await lire(['emu','kill'],4000) } catch {}
    }
    termine=await finProcessus(vm)
    if(estVivante(serveur)) serveur.kill()
    const serveurClos=await finProcessus(serveur)
    rapport.emulateurArrete=termine
    rapport.serveurArrete=serveurClos
    await writeFile(join(session,'rapport.json'),JSON.stringify(rapport,null,2))
    process.removeListener('SIGINT',couper)
    process.removeListener('SIGTERM',couper)
    const reel=await realpath(travail)
    if(termine&&serveurClos&&reel===travail&&dirname(reel)===session&&dirname(session)===base) {
      // Sous Windows, des processus annexes de l'émulateur gardent parfois
      // ce répertoire ouvert quelques secondes après la fermeture normale.
      try {
        await rm(reel,{recursive:true,force:true,maxRetries:10,retryDelay:500})
        signaler('Profil éphémère supprimé. Captures et rapport conservés.')
      } catch(e) {
        rapport.profilConserve=e.code
        await writeFile(join(session,'rapport.json'),JSON.stringify(rapport,null,2))
        signaler('Le profil temporaire est encore occupé. Code '+e.code)
      }
    } else signaler('Le dossier de travail a été conservé pour diagnostic.')
  }
}

// Une seule entrée répartit les gestes entre les deux AVD de ce lancement.
// Les serveurs ADB, répertoires, identifiants et rapports restent distincts.
async function essaiDouble(copie) {
  const a=await portsLibres(),b=await portsLibres(a.port-2)
  const id=randomBytes(8).toString('hex')
  const scene=join(dossier,'output','android','emulateur')
  await mkdir(scene,{recursive:true})
  const temp=await mkdtemp(join(await realpath(scene),'paire-'))
  const profil=join(temp,'profil'),local=join(profil,'AppData','Local')
  await mkdir(join(local,'Temp'),{recursive:true})
  const serveurs=[],netsim={}
  try {
    for (const nom of ['GRPC','HTTP','HCI','TCP','WS']) {
      const socket=await reserver()
      serveurs.push(socket)
      netsim['NETSIM_'+nom+'_PORT']=String(socket.address().port)
    }
    exiger(new Set([String(a.prive),String(b.prive),...Object.values(netsim)]).size===7,'Relancer pour obtenir des ports privés distincts.')
  }finally{for(const socket of serveurs)socket.close()}
  const lignes=createInterface({input:process.stdin,terminal:false})
  const appareils={A:new PassThrough(),B:new PassThrough()}
  let fin=false
  const quitter=()=>{
    if(fin)return
    fin=true
    lignes.close()
    for (const flux of Object.values(appareils))flux.end('fin\n')
  }
  lignes.on('line',s=>{
    if(fin)return
    if(s.trim()==='fin')return quitter()
    const choix=s.trim().match(/^([AB*])\s+(.+)$/i)
    if(!choix){signaler('Choisir A, B ou * avant la commande.');return}
    for (const [cote,flux] of Object.entries(appareils)) {
      if(choix[1].toUpperCase()===cote||choix[1]==='*')flux.write(choix[2]+'\n')
    }
  })
  lignes.on('close',quitter)
  signaler('Paire '+id+' · '+temp+' · A commande, B commande ou * commande. fin arrête les deux profils.')
  const resultats=await Promise.allSettled(Object.entries(appareils).map(([cote,entree])=>
    essai(copie,{id,cote,entree,temp,local,profil,netsim,ports:cote==='A'?a:b}).finally(quitter)))
  for (const r of resultats)if(r.status==='rejected')throw r.reason
}

try {
  const paquetDeTest=await verifier()
  if(options.has('--lancer')) await (paire?essaiDouble(paquetDeTest):essai(paquetDeTest))
  else signaler('Contrôle statique terminé. Aucun serveur ni appareil démarré.')
} catch (e) {
  console.error(e.message)
  process.exitCode=1
}
