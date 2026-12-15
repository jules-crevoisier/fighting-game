// Petites prises de son virtuelles. Une fréquence et une enveloppe sont
// propres à chaque mode de vibration. Le reste du mix réemploie le tampon
// comme on réemploierait une prise sur un échantillonneur.
import { hz, tau, tone, env, bend, filtre, hasard, type Tampon } from './audio-dsp'

const { min, max, sin, exp, tanh, abs, floor, cos } = Math
const pente = (t: number)=>min(1,max(0,t))
const fin = (reste: number, long: number)=>pente(reste/long)
type Mode = [hz: number, poids: number, extinction: number]

// Modes libres d'un corps frappé. La rotation amortie évite un calcul
// trigonométrique par mode et par échantillon sur les téléphones.
function modes(partiels: Mode[]) {
  const part=partiels.map(([f,gain,duree])=>{
    const a=tau*f/hz, k=exp(-1/(duree*hz))
    return {x:gain,y:0,c:k*cos(a),s:k*sin(a)}
  })
  return ()=>{
    let v=0
    for(let i=0;i<part.length;i++){
      const m=part[i], ancien=m.x
      m.x=m.c*m.x-m.s*m.y
      m.y=m.c*m.y+m.s*ancien
      v+=m.y
    }
    return v
  }
}

// Corde à deux points de lecture, dont le second est la réflexion sur le
// chevalet. L'excitation commence par une position triangulaire, puis la
// boucle perd un peu de brillance à chaque aller-retour.
function corde(frequence: number, position: number, excitation: number, seed: number) {
  const alea=hasard(seed)
  const periode=hz/frequence-.5, n=floor(periode), ecart=periode-n
  const a=new Float32Array(n)
  for(let i=0;i<n;i++){
    const u=i/n, v=u<position?u/position:(1-u)/(1-position)
    a[i]=v-.5+alea()*excitation
  }
  let i=0, avant=0, retour=0
  return ()=>{
    const y=a[i], moyenne=.5*(y+avant)
    const v=y-.68*a[(i+floor(n*.17))%n]
    a[i]=.997*(moyenne+(retour-moyenne)*ecart)
    retour=moyenne
    avant=y
    i=(i+1)%n
    return v
  }
}

function pince(tampon: Tampon, dru: boolean) {
  const alea=hasard(dru?1229:449)
  const corps=corde(261.626,dru?.128:.234,dru?.3:.18,333)
  const double=corde(dru?260.91:524.73,.27,.15,3721)
  const bois=filtre(393,4.1), table=filtre(874,3.8), ongle=filtre(3260,2.4)
  const sillage=modes([[733,.18,.46],[1310,.117,.37],[1574,.097,.58],[2101,.064,.24]])
  let doux=0
  return tampon(dru?.92:1.88,t=>{
    const x=corps()+(t>.0035?(dru?.67:.35)*double():0)
    const attaque=(alea()*.43+ongle(alea())*1.12)*env(t,.00044,.011)
    doux+=(x-doux)*.33
    const vibration=.42*x+.4*doux+.67*bois(x)+.91*table(x)
    const frottement=dru?.47*env(t,.004,.094)*tanh(7.5*x):.47*sillage()*env(t,.013,.84)
    return (tanh(2.5*vibration)+frottement)*env(t,.0013,dru?.21:.51)+.53*attaque
  })
}

// Cordes de métal frappées au feutre. La désaccorde entre deux brins
// et la légère inharmonicité du registre aigu prolongent l'éclat initial.
function psalterion(tampon: Tampon){
  const f=523.251, alea=hasard(125), feutre=filtre(2263,.89)
  const p=modes([[f,.87,.389],[f*1.005,.42,.51],[f*1.994,.46,.39],
    [f*2.013,.29,.26],[f*3.017,.44,.237],[f*3.035,.13,.17],[f*4.05,.21,.17],
    [f*5.096,.18,.108],[f*6.168,.12,.099],[f*7.26,.14,.088],[f*9.39,.12,.065]])
  return tampon(1.47,t=>{
    const corde=p()*pente(t/.0028)
    const ongle=feutre(alea())*env(t,.0013,.012)
    return (corde+.74*ongle)*fin(1.47-t,.17)
  })
}

// Pression de l'archet, frottement sur la corde et vibration du bois.
// Une brève montée ouvre chaque note avant un léger vibrato de la main.
function archet(tampon: Tampon) {
  const alea=hasard(7816), crin=filtre(3977,2.2), table=filtre(654,2.3), caisse=filtre(1115,4.8)
  let phase=0, souffle=0, main=0
  return tampon(1.63,t=>{
    main+=(alea()-main)*.005
    const vibration=6.9*tone(5.87*t)*pente((t-.05)/.21)
    phase+=(261.626-18*exp(-t/.015)+vibration+main*18)/hz
    const source=phase-floor(phase)
    const excitation=tanh(4.7*(source-.5))-.31*tone(2*phase)
    const grain=crin(alea())*(.21+exp(-t/.038))*(1.13+.34*tone(phase))
    souffle+=(excitation-souffle)*(.127+.28*exp(-t/.134))
    const y=1.1*souffle+.39*table(excitation)+.46*caisse(excitation)+grain
    return y*env(t,.021,.87)*fin(1.63-t,.18)*(.95+.05*tone(4.4*t))
  })
}

// Une arrivée d'air précède le début de l'oscillation et la surpression
// initiale se résorbe. Le bruit dans l'embouchure suit la hauteur.
function bambou(tampon: Tampon) {
  const alea=hasard(32768), air=filtre(2026,1.8), flute=filtre(1043,5.2), fibre=filtre(3690,1.9)
  let phase=0, derive=0
  return tampon(1.8,t=>{
    derive+=(alea()-derive)*.0046
    const pression=env(t,.042,1.22)*fin(1.8-t,.29)
    const vib=9.8*tone(4.87*t+.24)*pente((t-.081)/.17)
    phase+=(523.251-95*exp(-t/.022)+vib+derive*27)/hz
    const n=alea()
    const onde=tone(phase)+(.25+.81*exp(-t/.061))*tone(2*phase+.046)+.066*tone(3*phase+.13)
    const vent=air(n)+.46*fibre(n)+flute(n)*1.23
    return onde*pression*(.88+.08*tone(6*t)+derive*1.5)+vent*(.97*env(t,.011,.078)+.39*pression)
  })
}

function peau(tampon: Tampon, grand: boolean) {
  const f=grand?82.407:177.6, alea=hasard(grand?471:129)
  const fut=modes([[f*.996,.53,.42],[f*1.595,.39,.295],[f*2.15,.22,.262],
    [f*2.298,.29,.12],[f*2.985,.25,.185],[f*3.549,.16,.102],[f*5.182,.13,.076]])
  const air=filtre(f*2.1,1.63), peau=filtre(grand?1544:2616,1.17)
  return tampon(grand?1.13:.594,t=>{
    const n=alea(), frappe=tone(bend(t,f,61,.021))*env(t,.002,grand?.24:.088)
    const main=peau(n)*1.12*env(t,.0018,.024)+air(n)*2.1*env(t,.0016,.106)
    const bord=env(t-.031,.003,.085)*alea()*.43
    return tanh(1.37*frappe+fut()*env(t,.0024,grand?1.91:.21)+main+bord)
  })
}

// Chaque arène a sa propre caisse. La peau, le cercle et le timbre
// résonnent séparément. La seconde impulsion vient du rebond de baguette.
function caisseLocale(tampon: Tampon, i: number) {
  const matieres: Mode[][]=[
    [[684,.18,.087],[968,.163,.126],[1321,.18,.134],[2316,.116,.063],[3652,.135,.071]],
    [[612,.462,.037],[794,.184,.042],[833,.115,.033],[1289,.246,.024],[1798,.122,.039]],
    [[711,.174,.031],[893,.219,.047],[1264,.157,.041],[2602,.226,.018],[3488,.197,.025]],
    [[955,.104,.167],[1395,.114,.138],[1401,.154,.155],[2094,.11,.102],[3137,.085,.081]]
  ]
  const f=[147.,215.,241.,176.][i],d=[.063,.073,.031,.045][i]
  const retard=[.041,.032,.014,.028][i],duree=[.439,.363,.19,.477][i]
  const hauteur=[2640,1560,3970,5060][i],fil=[.842,.227,1.3,1.237][i]
  const cercle=modes(matieres[i]),peau=modes([[f,.819,d],[f*1.596,.418,d*.91],[f*2.15,.282,d*.62]])
  const alea=hasard(8421+211*i), frappe=filtre(hauteur*.507,1.27), timbre=filtre(hauteur,1.18)
  return tampon(duree,t=>{
    const n=alea()
    const bois=(n*.18+1.6*frappe(n))*(env(t,.0006,.009)+.581*env(t-retard,.0012,.012))
    const brosse=timbre(n)*fil*(env(t,.003,d*1.21)+.53*env(t-retard,.0017,d*.71))
    const note=.73*tone(bend(t,f,126,.011))*env(t,.0008,d*.646)
    return tanh(note+peau()*pente(t/.002)+cercle()*pente(t/.0008)+bois+brosse)*fin(duree-t,.047)
  })
}

function bronze(tampon: Tampon) {
  const alea=hasard(931), laine=filtre(971,2.8)
  const centre=modes([[113,.73,.92],[113.81,.57,.98],[173.27,.39,.74],[237.41,.4,.72],
    [265.23,.26,.88],[336,.37,.52],[395,.3,.49],[478,.27,.39],[702.8,.29,.55],[1110,.13,.21]])
  const couronne=modes([[609,.58,.96],[620,.26,.63],[1037,.46,1.21],[1129,.35,1.01],
    [1548,.48,.65],[1773,.23,.47],[1951,.24,.63],[2723,.21,.56],[3261,.15,.41],[3984,.11,.24]])
  return tampon(2.57,t=>{
    const choc=centre()*env(t,.005,3.69)
    const bord=couronne()*env(t,.119,2.44)*(.61+.23*tone(1.91*t))
    return tanh(.68*(choc+bord)+1.62*laine(alea())*env(t,.0019,.077))*fin(2.57-t,.35)
  })
}

function mobiles(tampon: Tampon, verre: boolean) {
  const alea=hasard(verre?147:729), aigu=filtre(4041,1.42)
  const coups=(verre?[0,.063,.193,.294,.491]:[0,.011,.038,.057,.089,.151]).map((t,i)=>{
    const f=verre?[1174.66,1760,1396.91,2637.02,2349.3][i]:1181+496*alea()
    const d=verre?.44:.046
    return {debut:t,gain:(1-.111*i)*(1+.12*alea()),son:modes([[f,.8,d],[f*1.007,.4,d*.82],
      [f*1.763,.47,d*.35],[f*2.816,.39,d*.39],[f*3.319,.23,d*.26]])}
  })
  return tampon(verre?1.67:.347,t=>{
    let s=0
    const n=aigu(alea())
    for(const c of coups) if(t>=c.debut) {
      const dt=t-c.debut
      s+=c.gain*(c.son()*pente(dt/.0011)+n*env(dt,.0005,.007)*(verre?.39:2.1))
    }
    return s
  })
}

function grains(tampon: Tampon, tissu:boolean) {
  const alea=hasard(tissu?975:584), resonance=filtre(tissu?1599:5671,1.49), bas=filtre(tissu?597:3540,1.8)
  const quantite=tissu?.06:.041
  let grain=0, mouvement=0
  return tampon(tissu?.49:.215,t=>{
    const n=alea()
    if (alea()>1-quantite) grain+=.2+abs(alea())
    grain*=tissu?.959:.927
    mouvement+=.03*(grain-mouvement)
    const rythme=tissu?env(t,.022,.031)+.7*env(t-.066,.019,.076)+.33*env(t-.17,.003,.047)
      :env(t,.014,.026)+.46*env(t-.036,.003,.038)
    return (resonance(n)+.94*bas(n))*(grain+mouvement*.37)*rythme
  })
}

// Le choc se propage à des vitesses différentes dans trois matières. Les
// cassures arrivent en bouquet irrégulier entre le premier et le second pic.
function cassure(tampon: Tampon) {
  const alea=hasard(103), haut=filtre(3290,1.1), bas=filtre(418,1.5), bois=filtre(1048,3.6)
  const coups=[0,.0027,.0053,.009,.014,.026,.041,.059,.071,.11]
  let g=0,i=0
  return tampon(.26,t=>{
    const n=alea()
    if(t>=coups[i]) g+=1-.076*i++
    g*=.989
    return (n*.45+haut(n)+1.19*bois(n)+bas(n)*3.1)*g
  })
}

// Percussion de contact. Trois matériaux souples donnent une attaque courte,
// un second appui décalé, puis la détente de la matière. Les résonances du
// bord et de la paume gardent la frappe lisible sur un haut-parleur de mobile.
function contact(tampon: Tampon, rang: number) {
  const f=[121,96,72][rang], d=[.043,.062,.1][rang]
  const alea=hasard([268,314,9001][rang])
  const paume=modes([[f*1.77,.58,d*.77],[f*2.99,.39,d*.5],[f*4.4,.31,d*.47],
    [f*5.87,.17,d*.37],[f*8.92,.17,d*.27],[f*14.12,.13,d*.19]])
  const feutre=filtre(381-72*rang,1.14), bord=filtre([912,1338,783][rang],2.08)
  const gant=filtre(2931-rang*507,.93), fibre=filtre(5137-rang*663,1.44)
  const delai=[.013,.0187,.0253][rang], duree=d*4.2
  let grain=0
  return tampon(duree,t=>{
    const n=alea()
    grain*=.934
    if(n>.802)grain+=n-.713
    const touche=env(t,.00051,.0081)+.52*env(t-.0043,.0005,.014)
    const repli=env(t-delai,.0011,d*.33)
    const mat=(1.87*bord(n)+1.62*gant(n)+1.046*fibre(n)*grain)*(touche+.63*repli)
    const masse=1.21*tone(bend(t,f,f*2.18,.0079))*env(t,.0013,d)
    const froissement=feutre(alea())*5.54*(env(t,.0035,d*.67)+.79*repli)
    const amorti=paume()*pente(t/.0018)
    const retour=tone(bend(max(0,t-delai),f*1.67,f*1.94,.0088))*.624*repli
    return tanh((masse+mat+froissement+retour+amorti)*1.153)*fin(duree-t,.043)
  })
}

// Dans une garde, deux surfaces rigides se rencontrent. Le frottement
// s'arrête vite, seuls les rivets et la plaque continuent à vibrer.
function parade(tampon: Tampon) {
  const alea=hasard(1382), frottement=filtre(1914,1.12), appui=filtre(455,.84)
  const caisse=modes([[224,.59,.056],[347,.491,.084],[622,.341,.13],[965,.215,.142],
    [1522,.227,.098],[1879,.149,.153],[2491,.128,.071],[3481,.102,.107]])
  return tampon(.429,t=>{
    const n=alea()
    const glisse=.77*env(t,.001,.031)+.83*env(t-.024,.001,.034)
    const claquement=env(t,.0008,.008)+.61*env(t-.012,.001,.013)
    return tanh(caisse()*pente(t/.0011)+appui(n)*4.57*glisse+frottement(n)*3.2*claquement)*fin(.429-t,.107)
  })
}

// Modèle de phonation sans mots. Chaque masque dispose d'une courbe de
// hauteur, de son propre rapport de fermeture glottique et de voyelles
// interpolées. Les doubles impulsions donnent une voix plus rocailleuse.
type Portrait = {
  f: number, duree: number, arrivee: number, crete: number, relache: number,
  filtreA: number[], filtreB: number[], rauque: number, air: number, timbre:number
}
const voix: Portrait[] = [
  {f:201,duree:.706,arrivee:.037,crete:142,relache:.25,filtreA:[684,1420,2544],filtreB:[398,927,2189],rauque:.078,air:.17,timbre:.46},
  {f:89,duree:.634,arrivee:.078,crete:42,relache:.27,filtreA:[351,931,1982],filtreB:[490,1093,2226],rauque:.4,air:.4,timbre:.69},
  {f:247,duree:.562,arrivee:.04,crete:170,relache:.19,filtreA:[461,2269,3133],filtreB:[863,1547,3078],rauque:.047,air:.14,timbre:.43},
  {f:78,duree:.86,arrivee:.04,crete:78,relache:.21,filtreA:[579,1030,2294],filtreB:[364,795,1857],rauque:.52,air:.22,timbre:.68}
]
function chant(tampon: Tampon, i:number) {
  const p=voix[i], bruit=hasard(740+i)
  const bouche=(f:number[])=>{
    const f1=filtre(f[0],4.6),f2=filtre(f[1],6.1),f3=filtre(f[2],6.2)
    return (n:number)=>1.4*f1(n)+.94*f2(n)+.36*f3(n)
  }
  const a=bouche(p.filtreA),b=bouche(p.filtreB), gorge=filtre(243,1.42), air=filtre(2074,1.73)
  let cycles=0, pression=0, avant=0, alea=0
  return tampon(p.duree,t=>{
    const u=t/p.duree, e=env(t,p.arrivee,p.relache), n=bruit()
    alea+=.014*(n-alea)
    const portee=i===2?.31*env(t-.083,.057,.21):0
    const courbe=i===0?191+238*env(t-.008,.124,.51)-73*u:p.f*(1-.235*u)+p.crete*(e+portee)
    cycles+=(courbe+5.4*tone(8*t)+6*tone(16*t)*p.rauque+p.f*alea*.49)/hz
    const phase=cycles-floor(cycles), ouverture=phase/p.timbre
    const impulsion=ouverture<1?sin(Math.PI*ouverture)**2:0
    const excitation=(impulsion-avant)*19
    avant=impulsion
    const vibration=excitation*(1+p.rauque*tone(cycles*.5+.011*tone(13*t)))+n*p.air
    const souffle=air(n), v=1.2*gorge(vibration)
    const voyelle=pente((u-.095)/.52)
    pression+=(a(vibration)*(1-voyelle)+b(vibration)*voyelle+.15*v-pression)*.71
    const debut=env(t,.009,.091), finVoix=fin(p.duree-t,p.duree*.32)
    const force=e+.34*env(t-.086,.025,.29)+.17*env(t-.251,.034,.116)
    const expiration=env(t-p.duree*.49,.067,.117)
    return (tanh(1.64*pression)*force+souffle*(.62*debut+.44*e+.59*expiration))*finVoix
  })
}

function respirateur(tampon: Tampon) {
  const alea=hasard(1476)
  const metal=filtre(2170,4.64), gorge=filtre(413,2.44), chambre=filtre(1099,2.17), haut=filtre(5353,2.1)
  let phase=0, charge=0
  return tampon(1.14,t=>{
    const n=alea(), entree=env(t,.123,.114), sortie=env(t-.19,.041,.27)
    charge+=(alea()-charge)*.009
    phase+=(48+154*entree+39*sortie+177*charge)/hz
    const soupape=.83+.25*tone(phase)
    const v=gorge(n)*2.11+chambre(n)*1.34+.67*haut(n)
    const detente=env(t-.191,.00091,.017)+.79*env(t-.217,.003,.021)
    return (v*soupape*(entree+1.35*sortie)+metal(n)*(entree+3.89*detente))*fin(1.14-t,.17)
  })
}

// Plans d'environnement. Le rythme des rails se resserre à l'approche,
// le souffle du convoi couvre l'intervalle de deux passages de roues.
function rails(tampon: Tampon) {
  const alea=hasard(1207), fond=filtre(148,.63), rail=filtre(847,4.3), large=filtre(1614,1.6)
  let phase=0, roue=0, clic=0
  return tampon(3.21,t=>{
    const n=alea(), x=t-1.43, arrivee=(1-tanh(4.6*x))*.5
    phase+=(166+26*arrivee)/hz
    roue+=(3.61+.82*arrivee)/hz
    if(roue>=1){roue-=1;clic=.7+.31*alea()}
    clic*=.9977
    const galet=clic+.37*env(roue-.22,.005,.041)
    const air=fond(n)*2.73+large(n)*.37
    const metal=rail(n)*2*galet+.13*tone(.5*phase)*galet+.063*tone(phase*3.006)
    return (air+metal)*(.16+.84/(1+3.8*x*x))*pente(t/.21)*fin(3.21-t,.45)
  })
}
function mer(tampon: Tampon) {
  const alea=hasard(371), fond=filtre(422,.72), ecume=filtre(2247,1.93), lame=filtre(112,1.51)
  return tampon(3.5,t=>{
    const n=alea(), arrivee=env(t,.623,.77), poussee=env(t-1.13,.37,1.35)
    return ((fond(n)+.36*ecume(n))*(.86*arrivee+poussee)+lame(n)*4*arrivee)*fin(3.5-t,.55)
  })
}
function corne(tampon: Tampon) {
  const alea=hasard(197), brume=filtre(710,1.63)
  return tampon(2.38,t=>{
    const a=bend(t,93.22,-9,.088)+.028*tone(5.3*t)
    const harmonique=tone(a)+.61*tone(2*a)+.46*tone(3*a)+.13*tone(5*a)
    const deux=tone(a*1.495)+.51*tone(a*3.004)
    return (tanh(1.26*(harmonique+.53*deux))+.118*brume(alea()))*env(t,.246,2.02)*fin(2.38-t,.88)
  })
}

// Points de repère brefs des quatre sites. Leur énergie dans le médium
// complète le plan large de rails, de vent ou de mer sur un petit appareil.
function essieux(tampon: Tampon) {
  const air=filtre(1337,.79), rail=filtre(543,4.52), grave=filtre(221,1.56)
  const alea=hasard(1867)
  let phase=0
  return tampon(.948,t=>{
    const n=alea(), x=t-.384
    phase+=(737-93*tanh(4.5*x)+4*tone(6*t))/hz
    const premier=env(t,.0013,.047)+.81*env(t-.075,.001,.038)
    const second=env(t-.319,.001,.055)+.83*env(t-.39,.001,.049)
    const choc=(1.68*rail(n)+4.67*grave(n)+air(n))*(premier+.81*second)
    const glisse=.137*tone(phase)+.092*tone(phase*1.613)+.036*tone(phase*2.013)
    return tanh(choc+glisse*env(t,.26,.56))*fin(.948-t,.27)
  })
}

function bol(tampon: Tampon) {
  const alea=hasard(7174), contact=filtre(1936,1.17)
  const bronze=modes([[329.628,.821,1.727],[331.11,.491,1.238],[493.91,.132,.732],
    [831.31,.367,1.143],[834.88,.243,.569],[1490.57,.196,.387],[2245.22,.119,.413]])
  return tampon(1.803,t=>{
    const attaque=contact(alea())*1.46*env(t,.002,.023)
    return (tanh(.92*bronze())*pente(t/.009)+attaque)*fin(1.803-t,.592)
  })
}

function gouttes(tampon: Tampon) {
  const alea=hasard(5973), eau=filtre(2871,.821), tuyau=filtre(716,4.56)
  const bulles=Array.from({length:11},(_,i)=>({
    t:[0,.016,.027,.063,.151,.208,.22,.331,.337,.359,.51][i],
    f:880+alea()*341, volume:i===0||i===5||i===7?.65:.12+.056*alea()
  }))
  return tampon(.712,t=>{
    const n=alea()
    let g=0, bruit=0
    for (const b of bulles) {
      const u=t-b.t
      if (u<0||u>.191)continue
      g+=b.volume*tone(bend(u,b.f*1.42,-.57*b.f,.019))*env(u,.00165,.021)
      bruit+=b.volume*env(u,.001,.035)
    }
    return (g+.87*eau(n)*bruit+1.56*tuyau(n)*bruit)*fin(.712-t,.093)
  })
}

function banquise(tampon: Tampon) {
  const alea=hasard(9185), eclat=filtre(3342,3.98), souffle=filtre(597,.79)
  const glace=modes([[916,.49,.18],[1627,.32,.317],[1936,.141,.35],[2911,.231,.44]])
  let phase=0
  return tampon(.969,t=>{
    const n=alea(), impulsion=env(t,.001,.016)+.63*env(t-.039,.002,.019)
    phase+=(217+863*exp(-t/.102)+9*n)/hz
    const glissement=tone(phase)*env(t,.018,.131)
    const reponse=glace()*(env(t,.003,.576)+.43*env(t-.117,.004,.137))
    return (eclat(n)*impulsion*2.361+souffle(n)*env(t,.023,.24)+.391*glissement+reponse)*fin(.969-t,.311)
  })
}

// Mât 88. Le léger désaccord des deux bords du verre fait battre la note.
// Au premier contact, le maillet excite aussi les modes non harmoniques.
function verre(tampon: Tampon) {
  const f=261.626, alea=hasard(8803), neige=filtre(4365,.96), tube=filtre(1639,8.4)
  const fond=modes([[f,.819,.72],[f*1.006,.39,.516],[f*2.013,.42,.41],
    [f*2.694,.33,.173],[f*2.713,.2,.217],[f*3.97,.23,.147],[f*5.39,.31,.078],
    [f*6.28,.154,.118],[f*8.01,.126,.071],[f*10.36,.129,.054],[f*13.75,.108,.042]])
  return tampon(1.619,t=>{
    const n=alea()
    const contact=(neige(n)+tube(n)*3.3)*env(t,.0013,.018)
    const reflet=.21*env(t,.063,.527)*tone(t*f*2+.032*tone(4.79*t))
    return (fond()*pente(t/.002)+contact+reflet)*fin(1.619-t,.33)
  })
}

// Bord d'une coupe frotté. La pression de la main amène progressivement
// la résonance sous les doigts. Le partiel aigu bat contre une quinte.
function cristal(tampon: Tampon) {
  const alea=hasard(8805), bord=filtre(3190,5.7), main=filtre(1129,3.8)
  let phase=0, rotation=0
  return tampon(1.947,t=>{
    const n=alea()
    rotation+=.0057*(n-rotation)
    phase+=(523.251-13.6*exp(-t/.031)+2.19*tone(4.09*t)+14.4*rotation)/hz
    const pression=.81+.17*tone(2.31*t)+.23*rotation
    const note=.71*tone(phase)+.39*tone(phase*1.005)+.24*tone(phase*1.493)
    const brillance=.22*tone(phase*2.52)+.141*tone(phase*3.017)+.095*tone(phase*4.29)
    const excitation=(bord(n)+main(n))*(.21+exp(-t/.071))
    return (note*pression+brillance*pression*pression+excitation)*env(t,.073,1.016)*fin(1.947-t,.57)
  })
}
// Grains de glace sur la passerelle, souffle entre les haubans et sifflement
// qui monte puis retombe avec les deux rafales successives.
function rafale(tampon: Tampon) {
  const alea=hasard(8801), vent=filtre(367,1.71), poudre=filtre(5370,1.37)
  const grave=filtre(124,1.17), givre=filtre(1231,5.1)
  let phase=0, grain=0, balancement=0
  return tampon(3.075,t=>{
    const n=alea(), souffle=env(t,.536,1.05)+.87*env(t-1.312,.447,.973)
    balancement+=.0012*(n-balancement)
    phase+=(583+117*souffle+86*balancement+1.67*tone(4.6*t))/hz
    grain*=.986
    if(alea()>.991)grain+=.48*abs(n)
    const neige=poudre(n)*(.163+grain)
    const cable=.073*tone(phase)*souffle+.131*givre(n)
    return (neige+vent(n)*1.45+grave(n)*2.06+cable)*souffle*fin(3.075-t,.51)
  })
}

// Le fret passe au-dessus du mât. Les deux moteurs et leurs pales prennent
// simultanément de la vitesse à l'approche du micro puis perdent une tierce.
function convoi(tampon: Tampon) {
  const alea=hasard(8802), cote=filtre(594,1.52), bas=filtre(128,.72), air=filtre(2291,1.64)
  let phase=0
  return tampon(2.937,t=>{
    const n=alea(), x=t-1.51
    phase+=(25.4-3.74*tanh(4.67*x))/hz
    const pale=(.73+.27*tone(phase))*(.71+.28*tone(phase*1.021))
    const moteur=.14*tone(phase*3)+.09*tone(phase*7.08)+.046*tone(phase*13.92)
    const vent=bas(n)*3.22+cote(n)*1.15+air(n)*.37
    return (vent*pale+moteur)*(.12+.88/(1+3.46*x*x))*pente(t/.44)*fin(2.937-t,.73)
  })
}

// Brève impulsion radio, sa quinte et le petit crépitement du relais.
function balise(tampon: Tampon) {
  const alea=hasard(8804), liaison=filtre(2641,3.55)
  return tampon(.433,t=>{
    const signal=tone(bend(t,523.251,83,.008))+.31*tone(784.73*t+.017*tone(16*t))
    const clic=liaison(alea())*(env(t,.001,.019)+.48*env(t-.096,.001,.016))
    return signal*env(t,.018,.137)*fin(.433-t,.178)+clic*1.79
  })
}

// Départ franc de la semelle et glissement sur le sol. La percussion courte
// donne le départ du geste, même si le grave des pas est coupé sur mobile.
function semelle(tampon:Tampon) {
  const alea=hasard(2161), gomme=filtre(793,1.3), grain=filtre(2395,1.24), sol=filtre(387,.78)
  return tampon(.131,t=>{
    const n=alea()
    const appui=env(t,.00068,.014)+.53*env(t-.0044,.001,.012)
    const glisse=env(t-.004,.009,.038)*(.67+.33*tone(bend(t,44,154,.024)))
    const trace=bend(t,405,460,.024)
    const talon=tone(bend(t,117,356,.0071))*env(t,.0013,.029)
    return tanh((sol(n)*4.37+gomme(n)*2.87+grain(n)*1.95)*appui+
      (.57*tone(trace)+.21*tone(trace*1.748)+.49*n)*glisse+.81*talon)*fin(.131-t,.039)
  })
}

// Mise en tension de la manche. Les deux fibres se tendent à quelques
// millisecondes d'écart. Le froissement se confond avec le souffle du geste.
function fibre(tampon:Tampon) {
  const alea=hasard(898), bord=filtre(3670,1.69), tissu=filtre(1388,1.14), pli=filtre(632,.85)
  return tampon(.102,t=>{
    const n=alea()
    const tension=env(t,.00063,.0067)+.77*env(t-.0041,.00069,.0082)
    const pliure=env(t-.0013,.0033,.0178)+.38*env(t-.011,.001,.013)
    const aiguille=tone(bend(t,364,1182,.0054))
    return tanh((1.33*bord(n)+.32*n+.377*aiguille)*tension+
      (1.72*tissu(n)+3.67*pli(n))*pliure)*fin(.102-t,.036)
  })
}

// Le premier appui fait claquer la surface avant la compression du corps.
// Le rebond grave est doublé à plusieurs octaves pour les petites enceintes.
function appui(tampon:Tampon) {
  const alea=hasard(4781), bas=filtre(529,.82), peau=filtre(1231,1.53), claquant=filtre(2931,1.11)
  const caisse=modes([[291,.39,.029],[476,.52,.021],[742,.38,.018],[975,.221,.023],[1908,.245,.009]])
  return tampon(.22,t=>{
    const n=alea(), u=max(0,t-.0213)
    const touche=env(t,.00033,.0054)+.79*env(t-.0028,.00047,.0125)
    const souffle=env(t,.0011,.024)+.56*env(t-.0213,.0013,.017)
    const pli=.89*tone(bend(t,94,474,.0049))*env(t,.00091,.037)
    const rebond=(.74*tone(bend(u,106,108,.015))+.57*tone(bend(u,339,382,.009)))*env(u,.0014,.0291)
    return tanh((1.73*claquant(n)+3.16*peau(n))*touche+4.43*bas(n)*souffle+
      caisse()*pente(t/.0006)+pli+rebond)*fin(.22-t,.04)
  })
}

// Deux pièces courtes se verrouillent à la garde. La plaque arrête sa
// vibration au second contact. La parade libère au contraire le métal.
function verrou(tampon:Tampon) {
  const alea=hasard(721), corps=filtre(561,1.18), bord=filtre(2084,1.82)
  const butee=modes([[276,.518,.032],[559,.422,.029],[1091,.332,.027],[1367,.251,.015],[2411,.162,.016]])
  const retour=modes([[419,.425,.025],[798,.391,.034],[1642,.274,.021],[3256,.13,.013]])
  return tampon(.154,t=>{
    const n=alea(), u=t-.0174
    const contact=env(t,.00049,.0088)+.89*env(u,.00045,.011)
    const prise=butee()*pente(t/.0006)*(1-.77*pente((u+.003)/.005))
    return tanh(prise+(u>=0?retour()*pente(u/.0007):0)+
      (3.86*corps(n)+1.62*bord(n)+.23*n)*contact)*fin(.154-t,.055)
  })
}

function reflet(tampon:Tampon) {
  const alea=hasard(431), bord=filtre(3198,1.08), frottement=filtre(1458,2.52)
  const plaque=modes([[469,.452,.055],[827,.387,.096],[1008,.27,.12],[1773,.347,.077],
    [2479,.251,.086],[2805,.144,.069],[4377,.093,.044]])
  const verre=modes([[1157,.348,.12],[1351,.18,.083],[1671,.221,.104],[2053,.157,.089],
    [3117,.138,.074],[4241,.092,.064]])
  return tampon(.404,t=>{
    const n=alea(),u=t-.0224
    const contact=(2.18*bord(n)+2.96*frottement(n))*(env(t,.0006,.009)+.57*env(u,.0005,.0067))
    return tanh(contact+plaque()*pente(t/.0009)+(u>0?verre()*pente(u/.0019):0))*fin(.404-t,.14)
  })
}

// Le timbre du contre éclate en deux temps. La punition joue les mêmes
// accents plus bas, comme une réponse au coup manqué de l'autre joueur.
function reprise(tampon:Tampon) {
  const alea=hasard(3287), coque=filtre(1570,1.29), claque=filtre(3162,.89)
  const heurt=modes([[473,.322,.07],[685,.214,.057],[1173,.174,.071],[2051,.115,.041]])
  return tampon(.216,t=>{
    const n=alea(),u=t-.0377
    const a=bend(t,541,357,.015), b=bend(max(0,u),889,419,.009)
    const crete=env(t,.0004,.007)+.86*env(t-.0047,.00038,.0085)+1.2*env(u,.0005,.014)
    const corde=(.737*tone(a)+.21*tone(a*2.087))*env(t,.0013,.029)+.677*tone(b)*env(u,.0012,.046)
    return tanh(corde+(3.11*coque(n)+1.55*claque(n)+.277*n)*crete+heurt()*pente(t/.002))*fin(.216-t,.074)
  })
}

// La pression de l'air se déplace du grave à l'aigu puis retombe. La
// couleur se resserre au retour du pas, même en sommant les deux canaux.
function elan(tampon:Tampon) {
  const alea=hasard(9599), devant=filtre(794,1.04), chant=filtre(1896,1.61), fond=filtre(358,.917)
  const haut=filtre(4424,1.05), sol=filtre(158,.9)
  return tampon(.247,t=>{
    const n=alea(), q=.926+.074*tone(68*t)
    const bas=1.46*tone(bend(t,73,137,.029))+.47*tone(bend(t,245,303,.018))+sol(n)*6.12
    const medium=4.62*devant(n)+1.07*chant(n)
    const suspension=(3.79*fond(n)+2.27*haut(n))*.737
    return tanh((bas*env(t,.007,.054)+medium*env(t,.013,.043)+
      suspension*env(t-.011,.021,.049))*q)*fin(.247-t,.068)
  })
}

// Une lamelle de métal qui résonne librement. Les partiels montent avec
// le palier du combo, sans doubler à chaque fois la frappe elle-même.
function palier(tampon:Tampon) {
  const alea=hasard(5779), n=filtre(2213,2.38)
  const voix=modes([[739.99,.613,.061],[1113,.377,.071],[1521,.16,.042],[2141,.205,.048],[2646,.097,.022]])
  return tampon(.298,t=>{
    const a=bend(t,740,-77,.008)
    return (voix()*pente(t/.0032)+.58*tone(a)*env(t,.005,.074)+
      n(alea())*1.29*env(t,.0021,.011))*fin(.298-t,.065)
  })
}

// Filet d'air d'une impulsion en hauteur. Les partiels montent brièvement
// avec la pression, suivis du froissement du vêtement dans le sillage.
function sillage(tampon:Tampon) {
  const alea=hasard(7945), souffle=filtre(1672,1.34), froid=filtre(3951,1.54)
  const bas=filtre(481,.94), pli=filtre(1027,.96)
  return tampon(.284,t=>{
    const n=alea()
    const hauteur=bend(t,1648,-1321,.076)
    const vent=(.46*tone(hauteur)+.219*tone(1.283*hauteur)+2.21*bas(n)+1.85*pli(n))*env(t,.013,.046)
    const souffleCourt=(2.18*souffle(n)+1.08*froid(n))*(env(t,.004,.046)+.53*env(t-.031,.009,.054))
    return tanh((vent+souffleCourt)*.92)*fin(.284-t,.093)
  })
}

// Appui glissé après une chute. Le grain sec du sol s'éteint très vite
// pour ne pas brouiller le départ de l'action suivante.
function glisse(tampon:Tampon) {
  const alea=hasard(641), bord=filtre(2404,1.22), mat=filtre(627,.87), bas=filtre(251,1.03)
  let grain=0
  return tampon(.156,t=>{
    const n=alea()
    const froisse=env(t,.002,.025)+.737*env(t-.027,.004,.027)
    if(n>.872)grain=.6+n*.4
    grain*=.967
    const noir=bas(n)*3.61+mat(n)*2.77
    return tanh((noir+2.35*bord(n)*grain)*froisse+
      .477*tone(bend(t,136,499,.017))*env(t,.0009,.025))*fin(.156-t,.052)
  })
}

export function acoustique(tampon: Tampon) {
  return {
    koto:()=>pince(tampon,false), plectre:()=>pince(tampon,true), psalterion:()=>psalterion(tampon),
    archet:()=>archet(tampon), bambou:()=>bambou(tampon),
    acier:()=>caisseLocale(tampon,0), bois:()=>caisseLocale(tampon,1),
    cercle:()=>caisseLocale(tampon,2), brosse:()=>caisseLocale(tampon,3),
    taiko:()=>peau(tampon,true), cadre:()=>peau(tampon,false),
    bronze:()=>bronze(tampon), mobile:()=>mobiles(tampon,true), boucles:()=>mobiles(tampon,false),
    graines:()=>grains(tampon,false), tissu:()=>grains(tampon,true), cassure:()=>cassure(tampon),
    direct:()=>contact(tampon,0), crochet:()=>contact(tampon,1), choc:()=>contact(tampon,2),
    parade:()=>parade(tampon),
    semelle:()=>semelle(tampon), fibre:()=>fibre(tampon), appui:()=>appui(tampon),
    verrou:()=>verrou(tampon), reflet:()=>reflet(tampon),
    sillage:()=>sillage(tampon), glisse:()=>glisse(tampon),
    reprise:()=>reprise(tampon), palier:()=>palier(tampon), elan:()=>elan(tampon),
    loup:()=>chant(tampon,0), voixFiltre:()=>chant(tampon,1),
    cri:()=>chant(tampon,2), ogre:()=>chant(tampon,3), respiration:()=>respirateur(tampon),
    rails:()=>rails(tampon), mer:()=>mer(tampon), corne:()=>corne(tampon),
    essieux:()=>essieux(tampon), bol:()=>bol(tampon), gouttes:()=>gouttes(tampon), givre:()=>banquise(tampon),
    verre:()=>verre(tampon), cristal:()=>cristal(tampon),
    rafale:()=>rafale(tampon), convoi:()=>convoi(tampon), balise:()=>balise(tampon)
  }
}
