import type { Jouer, Timbre } from './audio-samples'

export const effets = [
  'hover','click','select','back','open','close','deny','equip','ready','versus','reward','unlock','levelup','arena',
  'round','salute','settle','curtain','flourish','fight','countdown','ko','perfect','victory','defeat','draw','pause','resume',
  'step','jump','land','dash','dodge','light','heavy','skill','super','throw','burst','projectile',
  'hit','hitHeavy','hitSkill','hitSuper','block','parry','guardBreak','clash','wall','fall','combo','charge','hurt'
] as const
export type Effet = typeof effets[number]
// La session peut transmettre le geste d'origine. Les relectures des
// anciennes parties et les essais de timbres restent lisibles sans lui.
export type GesteSonore = {
  action?:string, combo?:number, counter?:boolean, punish?:boolean,
  air?:boolean, cancel?:boolean, escape?:boolean, burst?:boolean,
  variant?:'ground'|'low'|'air', tick?:number
}
const hauteur = (demiTons: number) => 2 ** (demiTons/12)

// Les accents les plus importants réservent de la place dans le mix.
// Niveau résiduel, temps avant détente (s).
export const priorite: Partial<Record<Effet,[number,number]>> = {
  hit:[.887,.038], hitHeavy:[.718,.072], hitSkill:[.704,.084], hitSuper:[.44,.137], guardBreak:[.57,.108],
  parry:[.63,.068], super:[.38,.47], burst:[.57,.128], versus:[.61,.189], round:[.57,.48], curtain:[.47,.182],
  fight:[.57,.31], ko:[.209,1.645], perfect:[.46,.46], victory:[.31,1.31], defeat:[.33,1.1],
  draw:[.48,.67], unlock:[.59,.48], levelup:[.51,.49], arena:[.594,.43]
}
export const intervalles: Partial<Record<Effet,number>> = {
  hover:.059, step:.129, combo:.119, hurt:.127, select:.049, countdown:.39, charge:.23,
  ko:.73, round:.29, victory:1.04, defeat:1.04, draw:1.04, fight:.35, arena:.15
}

// La hauteur du corps, des appuis et de la voix dépend du porteur du masque.
const poids = [1,.845,1.164,.728], voix = [1.01,.794,1.46,.671]
const masques:Timbre[]=['loup','voixFiltre','cri','ogre']
export function bruitage(nom: Effet, perso: number, variation: number, joue: Jouer, rang=0, geste?:GesteSonore, orientation=0) {
  const x = poids[perso], voixPerso = voix[perso], grain = 1+variation*.065
  const p = grain*x, pan = variation*.097
  const touche = (note: number, volume: number, apres=0, duree=.24, cote=0) =>
    joue('touche',volume,hauteur(note),cote,apres,duree)
  const signal = (note: number, volume: number, apres=0) => joue('bip',volume,hauteur(note),0,apres)
  const appel = (intense: boolean, volume: number, apres=0) => {
    const vitesse=[.94,.97,.97,.98][perso]*grain
    const niveau=volume*[.96,1.37,.91,1.58][perso]
    if(intense || variation<-.091) {
      joue(masques[perso],niveau,vitesse*(intense?1:1.01+.157*variation),-.018,apres,intense?.78:.152+.041*variation)
    } else joue('effort',volume,voixPerso*grain,0,apres,.147+variation*.033)
    if(intense) {
      joue('tissu',volume*.73,.82*p,.18,apres+.057)
      if(perso===2) {
        joue('cri',niveau*.32,vitesse,.41,apres+.149,.397,.91)
        joue('cri',niveau*.18,vitesse*.965,-.34,apres+.278,.271,-.37)
      }
    }
  }
  const phrases = (notes: number[], intervalle: number, niveau: number, fin=.65) => {
    notes.forEach((note,i) => {
      const t = i*intervalle, dernier = i===notes.length-1
      touche(note,niveau*(dernier?1:.86),t,dernier?fin:intervalle*2,(i%2?.18:-.18))
      if (dernier) joue('cloche',niveau*.48,hauteur(note-3),.28,t+.035,fin*1.22)
    })
  }
  // Timbre de proximité de chaque masque. Un même détail revient dans la
  // sélection, le déplacement et l'attaque pour relier ces trois moments.
  function matiere(niveau: number, retard=0) {
    if(perso===0) {
      joue('tissu',niveau,p*1.14,-.07,retard)
      joue('boucles',niveau*.48,p*1.16,.19,retard+.043,.158)
    } else if (perso===1) {
      joue('respiration',niveau*.79,1.32*grain,.07,retard,.53)
      joue('cuir',niveau*.8,p,-.04,retard+.041)
    } else if (perso===2) {
      joue('boucles',niveau*.56,p,.11,retard)
      joue('graines',niveau*.78,grain*1.12,-.05,retard+.024)
    } else {
      joue('cuir',niveau,.88*grain,-.11,retard)
      joue('cadre',niveau*.46,.769*grain,.066,retard+.017,.18)
    }
  }

  // Les attaques sont une levée. L'impact termine la figure, et les coups
  // suivants répondent dans un autre registre sans redéclencher le cri.
  function signature(niveau: number, apres=0, longue=false) {
    switch (perso) {
      case 0:
        joue('plectre',.294*niveau,1.47*grain,.13,apres,.285,1.81)
        joue('arc',.103*niveau,1.32*grain,.03,apres)
        joue('miroir',.105*niveau,.715*grain,-.19,apres+.046,longue?.62:.236)
        if (longue) {
          joue('archet',.176*niveau,1.987*grain,-.33,apres+.091,.38)
          joue('koto',.143*niveau,3.015*grain,.28,apres+.17,.52)
          joue('aile',.29,.84,.29,apres+.2)
        }
        break
      case 1:
        joue('respiration',.566*niveau,.968*grain,-.17,apres,longue?1.12:.45)
        joue('turbine',.141*niveau,1.29*grain,.12,apres,longue?.57:.28)
        joue('boucles',.183*niveau,.693*grain,.21,apres+.125)
        if (longue) {
          joue('fer',.217,.57,.36,apres+.219)
          joue('vapeur',.291*niveau,.699,-.29,apres+.278)
        }
        break
      case 2:
        for (let i=0;i<(longue?4:2);i++) {
          const note = [0,7,12,15][i]
          const cote=i%2?.46:-.46
          joue(i%2?'touche':'koto',.195*niveau,hauteur(note+(i%2?0:9)),cote,apres+i*.065,.254)
          joue('arc',.057*niveau,1.02*hauteur(note),-cote*.48,apres+i*.062,.117)
        }
        if(longue) joue('mobile',.095*niveau,.752,.34,apres+.192,.69)
        break
      case 3:
        joue('bronze',.313*niveau,.91*grain,-.12,apres,longue?1.85:.67)
        joue('taiko',.361*niveau,.769*grain,.081,apres+.019,.74)
        if (longue) {
          joue('cadre',.216,.79,.22,apres+.088,.248)
          joue('taiko',.294,.888,-.21,apres+.168)
        }
    }
  }
  function reponse(superCoup:boolean) {
    const hauteurSerie=hauteur([0,5,7,12][rang%4])
    const puissance=superCoup?1:.76
    const sens=rang%2?1:-1
    if(perso===0) {
      joue('plectre',.275*puissance,hauteurSerie*1.498*grain,sens*.26,.018,.284)
      joue('miroir',.123*puissance,.512*hauteurSerie*grain,-sens*.25,.022,.34)
      if(rang===2)joue('archet',.113,1.47*grain,-.3,.035,.416)
    } else if(perso===1) {
      joue('vapeur',.357*puissance,.812*grain,-.11,.017,.41)
      joue('fer',.241*puissance,.511*grain*hauteurSerie,.14,.026)
      if(rang===2)joue('respiration',.314,.861,-.31,.073,.956)
    } else if(perso===2) {
      joue('psalterion',.262*puissance,.847*hauteurSerie,sens*.36,.017)
      joue('touche',.195*puissance,hauteurSerie,-sens*.38,.073,.229)
      joue('bambou',.113*puissance,.816*hauteurSerie,sens*.17,.11,.206)
      if(rang===3)joue('mobile',.131,.817,.27,.11,.74)
    } else {
      joue('bronze',.375*puissance,.682*grain,-.05,.018,superCoup?1.28:.67)
      joue('taiko',.391*puissance,.96*grain,.16,.053)
    }
  }

  // La résonance des gantelets prolonge chaque contact. On entend encore
  // qui frappe en mono, sans imposer une hauteur fixe à toute la série.
  function gantelet(force:number,retard:number) {
    const note=hauteur([0,5,-2,7][rang%4])*grain
    switch(perso) {
      case 0:
        joue('plectre',force*.231,note*1.164,.061,retard,.137)
        joue('tissu',force*.212,grain*1.47,-.137,retard+.029,.124)
        break
      case 1:
        joue('fer',force*.219,note*.593,.09,retard,.146)
        joue('vapeur',force*.231,grain*1.245,-.083,retard+.009,.163)
        break
      case 2:
        joue('psalterion',force*.249,note*1.378,-.116,retard,.165)
        joue('graines',force*.218,grain*1.02,.108,retard+.011,.115)
        break
      case 3:
        joue('cadre',force*.251,grain*.739,.059,retard,.221)
        joue('bronze',force*.229,note*.983,-.088,retard+.02,.23)
        break
    }
  }

  // Le contre intercepte une attaque. La punition répond plus bas,
  // après la récupération adverse. Un seul accent traverse le choc.
  if((geste?.counter||geste?.punish)&&nom.startsWith('hit')){
    const retour=geste.punish
    joue('reprise',retour?.366:.383,(retour?.682:1.065)*grain,.055*orientation,.017,.24,retour?-2.28:.89)
    if(retour)joue('verrou',.202,.671*grain,-.077*orientation,.037,.119)
  }

  switch (nom) {
    case 'hover': joue('bouton',.105,1.45*grain); signal(4,.037); break
    case 'click': joue('bouton',.256,1.04*grain); joue('cuir',.153,1.59*grain,.04,.019); signal(-6,.081,.006); break
    case 'select':
      joue('bouton',.196,.87); matiere(.194,.013)
      touche(-3,.126); touche(4,.11,.053,.18,.11)
      if(perso===0) joue('plectre',.126,1.414,-.19,.128,.31)
      if(perso===1) joue('vapeur',.104,.72,.24,.209,.31)
      if(perso===2) joue('mobile',.075,.792,-.16,.116,.42)
      if(perso===3) joue('bronze',.144,1.03,-.13,.089,.69)
      break
    case 'back': joue('bouton',.215,.91); signal(-8,.09); signal(-15,.109,.059); break
    case 'open': joue('aile',.185,1.28,-.16); touche(-3,.15); touche(4,.128,.077); break
    case 'close': joue('aile',.139,.88,.12); touche(-8,.153,0,.165); break
    case 'deny': joue('fer',.134,.59); signal(-16,.137); signal(-17,.119,.099); break
    case 'equip':
      joue('fer',.255,1.19); joue('bouton',.24,.721,.16,.053)
      signature(.49,.048)
      break
    case 'ready':
      joue('tom',.314,1.29); joue('mains',.144,1.11)
      phrases([-3,4,9],.053,.14,.42); signature(.48,.107)
      break
    case 'versus':
      // Entrée au dojo. Les défis commencent immédiatement, sans face-à-face.
      joue('tissu',.172,1.191,-.18); joue('cadre',.152,1.054,.14,.037)
      joue('aile',.187,1.17,.08); joue('boucles',.088,.933,-.17,.059,.148)
      break
    case 'arena':
      if(perso===1){
        joue('bol',.21,1.122,-.246,.017,1.33)
        joue('mobile',.153,.932,.36,.19,1.23); joue('bronze',.171,1.286,.23,.087,1.57)
        joue('vent',.093,1.37,.26,.092,1.54)
      }else if(perso===2){
        joue('gouttes',.192,.846,.34,.037)
        joue('mer',.197,1.426,.12,.021,1.78); joue('corne',.146,.993,-.41,.148,1.32)
        joue('boucles',.151,.67,-.29,.108)
      }else if(perso===3){
        joue('givre',.197,1.05,.231,.009)
        joue('rafale',.162,1.589,-.19,.01,1.87); joue('convoi',.101,1.62,.29,.096,1.83)
        joue('balise',.112,hauteur(-6),-.38,.083); joue('balise',.101,hauteur(-1),.43,.321)
        joue('verre',.137,hauteur(6),.21,.131,1.28)
        joue('cristal',.071,hauteur(-1),-.36,.28,1.343)
      }else{
        joue('essieux',.239,1.137,-.36,.017)
        joue('rails',.195,1.643,.13,.016)
        joue('fer',.113,.638,.35,.573); joue('fer',.089,.619,.13,.656)
      }
      break
    case 'reward':
      joue('bouton',.132,1.25); phrases([0,4,7,12],.053,.16)
      break
    case 'unlock':
      joue('levee',.218,3.8); joue('fer',.175,.868,-.21,.197)
      phrases([-3,4,9,16],.092,.194,.95); joue('tom',.314,.85,0,.26)
      matiere(.16,.311)
      break
    case 'levelup':
      phrases([0,4,7,11,12,16],.075,.181,1.05); joue('tom',.314,1.22); joue('crash',.178,1.21,.05,.364)
      break
    case 'round':
      joue('taiko',.362,.873*grain); joue('cadre',.178,1.196*grain,.155,.061)
      joue('bronze',.164,1.512*grain,-.17,.019,.677)
      joue('levee',.142,1.728,-.14,.041,.588)
      joue('tissu',.187,.928*grain,.12,.026)
      break
    case 'salute':
      // Le verrou du gantelet, la valve du col, le moniteur d'oreille
      // et les poings joints marquent quatre gestes d'entrée différents.
      if(perso===0){
        joue('cuir',.211,.789*grain); joue('fer',.183,1.16*grain,.06,.008,.179)
        joue('plectre',.19,1.313*grain,-.041,.034,.267,.91)
        joue('boucles',.15,.921*grain,-.08,.044,.16)
      }else if(perso===1){
        joue('respiration',.342,1.21*grain,.043,0,.47)
        joue('fer',.14,.544*grain,-.024,.012,.166)
        joue('vapeur',.236,.836*grain,-.075,.045,.403)
      }else if(perso===2){
        joue('psalterion',.184,1.68*grain); touche(-3,.153,.009,.226,.069)
        joue('koto',.165,2.52*grain,-.051,.109,.282)
        joue('graines',.12,1.163*grain,.039,.123)
      }else{
        joue('cadre',.282,.729*grain); joue('bronze',.231,1.031*grain,.052,.006,.743)
        joue('cuir',.221,.812*grain,-.036,.009); joue('taiko',.197,.901*grain,.031,.013,.484)
      }
      break
    case 'settle':
      joue('cuir',.195,.91*p); joue('cadre',.112,.897*p,.041,.013,.147)
      matiere(.157,.018)
      break
    case 'curtain':
      // Le volet repart dans l'autre sens sur le raccord entre les plans.
      joue('tissu',.289,1.718,-.42); joue('aile',.237,1.547,.32,.017)
      joue('boucles',.155,1.272,.07,.029,.141)
      joue('cadre',.221,.733,.02,.004,.255)
      joue('caisse',.13,1.112,.14,.006,.102)
      break
    case 'fight':
      joue('rupture',.392,1.473); joue('mains',.21,.87); joue('miroir',.155,.63)
      joue('aile',.244,.92,-.26,.092); joue('cadre',.238,.948,.29,.1)
      joue('tissu',.253,.791,.13,.012); joue('boucles',.171,.771,-.17,.113)
      break
    case 'countdown': signal(-3,.185); joue('bouton',.139,.977); break
    case 'ko':
      // La touche décisive tombe sur ce même pas. Laisser passer son
      // attaque avant la seconde impulsion qui accompagne le ralenti.
      joue('masse',.447,.764,0,.033); joue('eclats',.266,.751,-.17,.031)
      joue('rupture',.421,.806,.12,.086); joue('fer',.171,.43,-.21,.117)
      joue('miroir',.132,.53,.21,.168); joue('vapeur',.134,.568,.27,.249)
      joue('cassure',.221,.53,.19,.037); joue('bronze',.221,.739,-.32,.219,1.31)
      break
    case 'flourish':
      // Geste de victoire au premier arrêt de la pose, avant le podium.
      matiere(.187)
      if(perso===0){
        joue('archet',.145,1.68*grain,-.19,.017,.452)
        joue('koto',.226,1.683*grain,.116,.048,.722)
        joue('plectre',.152,2.52*grain,-.109,.192,.511)
      }else if(perso===1){
        joue('respiration',.322,.924*grain,-.134,.008,.97)
        joue('vapeur',.191,.863*grain,.063,.133,.646)
        joue('fer',.122,.517*grain,.041,.059,.242)
      }else if(perso===2){
        joue('psalterion',.186,.841*grain,.124,.015,.712)
        joue('koto',.157,2.522*grain,-.11,.146,.535)
        joue('psalterion',.154,1.682*grain,.081,.271,.581)
      }else{
        joue('taiko',.228,.796*grain,.08,.019,.879)
        joue('bronze',.168,1.01*grain,-.13,.052,1.06)
        joue('cadre',.121,.784*grain,.161,.409,.281)
      }
      break
    case 'perfect':
      joue('cristal',.132,1.6818,.247,.043,.538)
      joue('graines',.144,1.1); joue('cloche',.133,.841,-.158,.006,.58)
      break
    case 'victory':
      phrases([-12,-8,-5,0,4,7,12],.102,.196,1.21)
      for (const n of [-12,-8,-5,0]) joue('accord',.096,hauteur(n+9),n===0?.37:-.24,.61)
      joue('tom',.306,1.24); joue('kick',.31,1.05,0,.6); joue('crash',.21,.92,.21,.61)
      break
    case 'defeat':
      touche(-3,.195,0,.65); touche(-8,.163,.284,.64); touche(-12,.189,.526,.71)
      joue('cloche',.192,.353,-.19,.673,1.42); joue('rupture',.223,.794,.13,.52)
      break
    case 'draw': touche(-5,.171); touche(-5,.171,.224); joue('fer',.147,.72,0,.238); break
    case 'pause': touche(0,.14,0,.148); touche(-7,.13,.073,.156); break
    case 'resume': touche(-7,.14,0,.148); touche(0,.13,.073,.185); break
    case 'step': {
      // Confirmer le changement de posture sans sonner comme une frappe.
      // Aucun cycle de pas sur une direction ou une garde maintenue.
      const pose=geste?.action
      if(pose==='guard'||pose==='lowGuard'){
        joue('cuir',.086,(pose==='guard'?1.271:.873)*p,pan,0,.076)
        joue('fibre',.049,.872*p,-pan,.001,.052)
      }else if(pose==='crouch'){
        joue('tissu',.089,.966*p,pan,0,.109)
        joue('glisse',.053,.897*p,0,0,.081)
      }else if(pose==='back'){
        joue('glisse',.089,1.163*p,0,0,.079)
        joue('cuir',.061,1.117*p,-pan,.004,.071)
      }else{
        joue('semelle',.086,.997*p,pan,0,.073)
        joue('cuir',.073,.796*p,0,.006,.093)
      }
      break
    }
    case 'jump':
      joue('semelle',.138,1.235*p)
      joue('cuir',.158,p); joue('sillage',.131,1.118*p,.071,0,.191)
      matiere(.078,.042)
      break
    case 'land': {
      const chute=geste?.action==='down'
      joue('cuir',chute?.224:.208,chute?.615*p:.971*p,0,0,chute?.147:.119)
      if(chute)joue('masse',.219,.815*p,.047,.005,.193)
      else joue('semelle',.157,.854*p,-.057)
      joue('tissu',chute?.141:.107,.959*p,pan,.019,.132)
      break
    }
    case 'dash': case 'dodge': {
      const recul=nom==='dodge', distance=(recul?-.16:.18)*orientation
      // Les déplacements en hauteur n'emportent pas le bruit du sol.
      // Le relevé survient trois à six trames après le bruit de chute.
      if(geste?.escape){
        joue('glisse',.231,1.147*p)
        joue('tissu',.156,.92*p,distance,.017,.127)
        joue('aile',.159,1.331*p,distance,.007,.132,recul?-2.71:1.817)
      }else if(geste?.air){
        joue('fibre',.113,1.615*p)
        joue('sillage',.317,1.059*grain,distance,0,.224,recul?-2.71:1.348)
        joue('aile',.196,.912*p,-distance,.015,.193)
      }else if(geste?.cancel){
        joue('semelle',.153,1.247*p)
        joue('reflet',.161,1.69*grain,-distance,.004,.132)
        joue('elan',.272,1.171*p,distance,.001,.197,5.47)
        joue('fibre',.134,1.39*p,distance,.032,.105)
      }else if(recul){
        joue('semelle',.177,.884*p)
        joue('sillage',.247,.728*p,distance,.001,.158,-4.88)
        joue('tissu',.148,1.108*p,-distance,.016,.149)
      }else{
        joue('semelle',.213,1.064*p)
        joue('elan',.227,.987*p,distance,.002,.218,3.407)
        joue('aile',.196,1.041*p,distance,.012,.191,2.51)
        matiere(.086,.033)
      }
      break
    }
    case 'light':
      joue('fibre',.151,(geste?.action==='airPunch'?1.698:1.449)*p)
      joue('aile',.217,1.82*p,.073*orientation,0,.103,2.19)
      joue('tissu',.12,1.54*p,.09,.009,.101)
      if(variation>.33)appel(false,.074,.006)
      break
    case 'heavy':
      joue('fibre',.20,.996*p)
      if(geste?.action==='uppercut')joue('sillage',.233,1.098*p,.113*orientation,.001,.154,2.794)
      else if(geste?.action==='sweep')joue('glisse',.227,.916*p,.111*orientation)
      else joue('elan',.189,.967*p,.132*orientation,.001,.158,-2.61)
      appel(false,.12); matiere(.128,.022)
      break
    case 'skill': {
      const air=geste?.variant==='air', bas=geste?.variant==='low'
      if(bas){
        joue('glisse',.223,.876*p)
        joue('elan',.159,.797*p,.097*orientation,.011,.167,-2.31)
      }else if(air){
        joue('fibre',.147,1.247*p)
        joue('sillage',.239,1.117*grain,.152*orientation,0,.209,3.611)
      }else{
        joue('fibre',.193,1.164*p)
        joue('aile',.226,.919*p,.14*orientation,.002,.19)
      }
      signature(.946,.017)
      appel(false,.138,.007); matiere(.119,.017)
      break
    }
    case 'super':
      joue('fibre',.188,.964*p)
      joue('rupture',perso===3?.337:.218,1.34*x)
      signature(1.054,.021,true); appel(true,.314,.031)
      if(perso===1) joue('levee',.218,1.751,.12)
      if(perso===2) joue('psalterion',.233,1.682,-.29,.223,.519,-1.47)
      if(perso===0) joue('aile',.263,1.41,.11,.309)
      joue('aile',.252,.727*p,-.11,.366)
      break
    case 'throw':
      joue('cuir',.331,.738*p); joue('fibre',.17,.791*p,.09,.003)
      joue('aile',.244,.718*p,.069,.023,.18); appel(false,.121,.005)
      break
    case 'burst':
      joue('verrou',.301,1.07*grain)
      joue('rupture',.421,1.614); joue('crash',.158,1.174,.23,.012,.244)
      joue('reflet',.195,.57,-.19,.018,.294,-5.7)
      joue('sillage',.287,.768,.21,.015,.306,3.87)
      matiere(.132,.043)
      break
    case 'projectile':
      // La signature vient déjà du geste. Garder la traînée à part,
      // surtout si la cible est touchée au départ de la décharge.
      joue('aile',.174,.953*p)
      if(perso===0)joue('plectre',.138,1.867*grain,.083,.012,.169,-1.7)
      else if(perso===1)joue('vapeur',.184,1.255*grain,-.071,.009,.221)
      else joue('psalterion',.125,1.671*grain,.113,.021,.142,-1.4)
      break
    case 'hit': {
      const crochet=geste?.action==='hook'
      const etape=crochet?2:geste?.action==='cross'?1:rang%3
      const vitesse=(1+.09*variation)*Math.sqrt(x)
      joue(etape===0?'direct':'crochet',[.36,.391,.468][etape],vitesse*[1.123,1.196,.914][etape],0,0,crochet?.176:.117)
      joue('frappe',etape===2?.198:.14,p,pan,.002,crochet?.157:.11)
      joue('cassure',[.107,.145,.182][etape],grain*[1.32,1.169,.932][etape],-pan,.001,.072)
      gantelet(.57+.095*etape,.011)
      break
    }
    case 'hitHeavy': {
      const haut=geste?.action==='uppercut'
      const bas=geste?.action==='sweep'||geste?.action==='throw'
      const choc=grain*(haut?1.091:bas?.775:geste?.action==='airKick'?.846:.95)
      joue('appui',.439,choc)
      joue('choc',.426,grain*Math.sqrt(x),0,.003,.271)
      joue('masse',.273,p,pan,.011,.222)
      joue('cassure',.204,.867*grain,-pan,.003,.133)
      if(haut||bas)joue('aile',.207,1.257*grain,.055*orientation,.024,.153,haut?6.21:-5.82)
      gantelet(.977,.018)
      break
    }
    case 'hitSkill': {
      const air=geste?.variant==='air', bas=geste?.variant==='low'
      const lourd=rang>0||perso===3||bas
      const vitesse=grain*(air?1.14:bas?.837:1)
      joue(lourd?'appui':'crochet',lourd?.487:.412,vitesse*Math.sqrt(x),0,0,.179)
      joue('masse',lourd?.321:.244,(bas?.94:1.119)*p,pan,.003,.207)
      joue('eclats',.15,1.129*vitesse,pan,.012,.128)
      joue('cassure',.186,.89*vitesse,-pan,.002,.118)
      reponse(false)
      break
    }
    case 'hitSuper': {
      const final=rang>=[2,2,3,0][perso]
      if(final){
        joue('appui',.456,.953*grain); joue('choc',.492,.843*grain,.027,.009,.325)
        joue('masse',.338,.86*p,0,.018,.304)
        joue('cassure',.284,.71*grain,-pan,.003,.162)
        joue('rupture',.356,1.068,0,.055,.698)
        joue('tissu',.158,.667*p,pan+.22,.118,.24)
      }else{
        const vitesse=grain*[1.228,1.018,1.154][rang]
        joue(rang===1?'appui':'crochet',.401+.037*rang,vitesse*Math.sqrt(x),0,0,.136)
        joue('cassure',.18+.012*rang,vitesse,-pan,.002,.091)
        joue('taiko',.19,vitesse,.13,.017,.155)
      }
      reponse(true)
      break
    }
    case 'block': {
      const a=geste?.action, dur=a==='skill'||a==='super'||a==='kick'||a==='uppercut'||a==='airKick'
      joue('verrou',dur?.379:.331,(dur?.903:1.136)*grain)
      joue('cuir',dur?.19:.141,.753*p,.036,.012,.091)
      if(dur)joue('frappe',.147,1.135,.018,.003,.115)
      break
    }
    case 'parry':
      joue('verrou',.281,1.207*grain); joue('reflet',.409,1.054*grain,.044,.001)
      joue('eclats',.196,1.164,-.094,.013,.177); joue('kick',.196,1.31,0,0,.176)
      break
    case 'guardBreak':
      joue('verrou',.34,.673*grain); joue('appui',.327,.736*grain,.053,.012)
      joue('eclats',.39,.873,-.163,.015,.327); joue('masse',.398,.88)
      joue('reflet',.218,.541,.19,.038,.431,-5.624)
      break
    case 'clash':
      joue('frappe',.446,1.17); joue('fer',.352,1.076); joue('eclats',.283,.91,-.11,.024)
      break
    case 'wall': joue('masse',.438,.761*p); joue('fer',.244,.552,.09,.019); joue('eclats',.32,.81,-.19,.045); break
    case 'fall': joue('masse',.451,.765*p); joue('cuir',.329,.584*p,.04,.032); joue('eclats',.117,.896,.19,.015); break
    case 'combo': {
      const niveau=Math.min(2,Math.max(0,Math.floor((geste?.combo||3)/3)-1))
      const note=hauteur([0,5,9][niveau])
      joue('palier',.198+.017*niveau,note,.13,.034,.202+.032*niveau)
      joue('palier',.15+.01*niveau,note*1.498,-.123,.082,.177)
      break
    }
    case 'charge': joue('turbine',.212,1.61*p); joue('levee',.211,2.241); break
    case 'hurt': appel(false,.161); joue('cuir',.09,.75*p,0,.019); break
  }
}
