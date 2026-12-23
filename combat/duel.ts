// Les règles du combat, sans image ni son : un pas de calcul vaut une image (60 par seconde).
// Même départ et mêmes commandes donnent toujours le même combat. Longueurs en mètres.

export type Bouton='gauche'|'droite'|'haut'|'bas'|'leger'|'lourd'|'special'|'dash'
export type Commande=Record<Bouton,boolean>
export const BOUTONS:Bouton[]=['gauche','droite','haut','bas','leger','lourd','special','dash']
export const rien=():Commande=>({gauche:false,droite:false,haut:false,bas:false,leger:false,lourd:false,special:false,dash:false})

export type Reaction='haut'|'ventre'|'envol'|'fauche'
export type NomCoup='jab'|'cross'|'hook'|'kick'|'uppercut'|'sweep'|'percee'|'super'|'airPunch'|'airKick'|'airUppercut'|'airSmash'
export type Coup={
  /** Images avant l'impact, images où il peut toucher, images pour revenir en garde. */ debut:number,actif:number,retour:number
  degats:number
  /** Arrêt sur l'impact, commun aux deux combattants. */ gel:number
  /** Images pendant lesquelles l'adversaire ne peut rien faire, après l'arrêt. */ etourdi:number,bloque:number
  recul:number
  /** Pas d'approche : distance que le coup peut rattraper, et nombre d'images du pas. */ avance:number,pas:number
  reaction:Reaction
  /** Comment on le bloque : debout ou accroupi, debout seulement, accroupi seulement. */ hauteur:'milieu'|'haut'|'bas'
  /** Coups et déplacements qui peuvent le couper une fois qu'il a touché. */ suite:(NomCoup|'dash'|'saut')[]
  fort:number,air?:boolean,/** Écrase au sol au lieu de projeter : la victime rebondit. */ marteau?:boolean
}
export type Table=Record<NomCoup,Coup>
/** Ce qui change d'un combattant à l'autre dans les règles. */
export type Ecarts={[n in NomCoup]?:number}
const ECARTS:Ecarts={airPunch:.1,airKick:.05,airUppercut:.8,airSmash:-.12}
/** Gestes de l'artificière : image où la charge part, et durée. */
export type Geste='lancer'|'lancerAir'|'declencher'
export const GESTES_CHARGE:Record<Geste,{lache:number,fin:number}>={lancer:{lache:12,fin:30},lancerAir:{lache:7,fin:20},declencher:{lache:5,fin:16}}
/** Une charge lancée : en vol puis au sol, où elle clignote avant d'exploser. */
export type Charge={par:0|1,/** Qui elle peut blesser : change quand elle est renvoyée. */cible:0|1,x:number,y:number,vx:number,vy:number,sol:boolean,t:number,/** Images avant l'explosion demandée, -1 sinon. */feu:number,touche:boolean,/** Dernière image où elle a été frappée. */frappee:number}
export const MECHE=55,/** Portée de l'explosion, jusqu'au milieu du corps touché. */RAYON=1.05
const POIDS_CHARGE=.011,/** Du plus court au plus long : arrière, rien, avant. */PORTEES_CHARGE=[1.1,2,3.3]
/** La prise du lutteur : départ, images où elle attrape, retour si elle rate, portée entre les deux corps. */
export const PRISE={debut:7,actif:4,retour:30,portee:1.28,pas:.6,/** Écart des corps une fois saisis, celui des deux gestes écrits ensemble. */ecart:.95,/** Après la saisie : écrasement au sol, puis fin des deux gestes. */choc:34,fin:54,degats:190,/** Images pour s'en échapper. */echappe:11}
export type Style={/** Son spécial attrape l'autre ; le grand spécial passe sur bas + spécial. */prise?:boolean,/** Son spécial lance des charges ; le grand spécial passe sur bas + spécial. */charges?:boolean,/** Multiplie les dégâts de tous ses coups, sauf le grand spécial. */force?:number,coups?:{[n in NomCoup]?:Partial<Coup>},/** Vitesse de marche, 1 pour la bagarreuse. */allure?:number}
export const COUPS:Record<NomCoup,Coup>={
  jab:{debut:4,actif:3,retour:9,degats:40,gel:5,etourdi:17,bloque:11,recul:.22,avance:.22,pas:3,reaction:'haut',hauteur:'milieu',suite:['jab','cross','hook','kick','sweep','uppercut','percee','super'],fort:.2},
  cross:{debut:7,actif:3,retour:13,degats:60,gel:6,etourdi:21,bloque:14,recul:.28,avance:.50,pas:3,reaction:'haut',hauteur:'milieu',suite:['hook','kick','sweep','uppercut','percee','super'],fort:.35},
  hook:{debut:10,actif:3,retour:16,degats:85,gel:8,etourdi:25,bloque:17,recul:.38,avance:.55,pas:4,reaction:'haut',hauteur:'milieu',suite:['kick','sweep','uppercut','percee','super'],fort:.6},
  kick:{debut:12,actif:3,retour:19,degats:100,gel:8,etourdi:34,bloque:18,recul:.75,avance:.45,pas:8,reaction:'ventre',hauteur:'milieu',suite:['uppercut','sweep','percee','super','dash','saut'],fort:.85},
  uppercut:{debut:10,actif:3,retour:22,degats:110,gel:10,etourdi:0,bloque:18,recul:.3,avance:.75,pas:4,reaction:'envol',hauteur:'milieu',suite:['percee','super','saut'],fort:1},
  sweep:{debut:8,actif:3,retour:15,degats:70,gel:7,etourdi:0,bloque:14,recul:.3,avance:.20,pas:4,reaction:'fauche',hauteur:'bas',suite:['kick','uppercut','percee','super'],fort:.6},
  // Coup spécial sans jauge : un grand direct qui traverse l'écran et finit une série.
  percee:{debut:14,actif:4,retour:22,degats:120,gel:10,etourdi:0,bloque:17,recul:.8,avance:1.5,pas:6,reaction:'envol',hauteur:'milieu',suite:['super','dash'],fort:1},
  super:{debut:20,actif:4,retour:24,degats:320,gel:16,etourdi:0,bloque:26,recul:3.4,avance:1.3,pas:6,reaction:'envol',hauteur:'milieu',suite:[],fort:2},
  // En l'air, tout s'enchaîne : le montant relance le corps vers le haut, le plongeant l'écrase au sol où il rebondit.
  airPunch:{debut:4,actif:6,retour:8,degats:50,gel:5,etourdi:20,bloque:12,recul:.25,avance:0,pas:1,reaction:'haut',hauteur:'haut',suite:['airPunch','airKick','airUppercut','airSmash','saut','dash'],fort:.4,air:true},
  airKick:{debut:6,actif:7,retour:10,degats:75,gel:7,etourdi:24,bloque:15,recul:.45,avance:0,pas:1,reaction:'haut',hauteur:'haut',suite:['airPunch','airUppercut','airSmash','saut','dash'],fort:.6,air:true},
  airUppercut:{debut:6,actif:6,retour:12,degats:80,gel:8,etourdi:24,bloque:15,recul:.2,avance:0,pas:1,reaction:'envol',hauteur:'milieu',suite:['airSmash','saut','dash'],fort:.8,air:true},
  airSmash:{debut:9,actif:7,retour:14,degats:110,gel:11,etourdi:0,bloque:18,recul:.4,avance:0,pas:1,reaction:'envol',hauteur:'haut',suite:[],fort:1,air:true},
}
export const VIE=1000,JAUGE=100,MUR=4.7,LARGEUR=.62,GROS_PLAN=30,CHARGE=8,MANCHES=2,DUREE=60*60
export const SAUT=8.7/60,/** Images pour se relever. */RELEVE=20
const MARCHE=2.7/60,ARRIERE=2.1/60,PESANTEUR=27/3600,APPEL=3,/** Depuis la position accroupie, on saute bien plus haut. */SUPER_SAUT=11.6/60,DOUBLE_SAUT=8/60,/** Course en l'air : durée, longueur, première image coupable. */DASH_AIR=14,LONG_DASH_AIR=1.7,COUPE_DASH_AIR=4,/** Hauteur maximale d'un saut de poursuite. */POURSUITE=14.4/60,DASH=8,/** Première image où un bond peut être coupé. */ COUPE_DASH=2,COUPE_BOND=6,ARRIERE_BOND=15,COURSE=5.2/60,/** Part du retour après laquelle toute action coupe la fin du geste. */ COUPE_RETOUR=.35,COUCHE=20,ENVOLS=9,TAMPON=16

/** Le même bouton répété déroule une série complète, du plus faible au plus fort. */
const SERIE_LEGERE:{[n in NomCoup]?:NomCoup}={jab:'cross',cross:'hook',hook:'kick',kick:'percee',sweep:'kick',uppercut:'percee'},SERIE_LOURDE:{[n in NomCoup]?:NomCoup}={kick:'uppercut',uppercut:'percee',sweep:'uppercut'}
/** En l'air, J répété : poing, pied, montant, puis plongeant. */
const SERIE_AIR:{[n in NomCoup]?:NomCoup}={airPunch:'airKick',airKick:'airUppercut',airUppercut:'airSmash'}
export type Etat='libre'|'accroupi'|'appel'|'saut'|'dash'|'dash air'|'course'|'bond'|'coup'|'geste'|'prise'|'tient'|'tenu'|'touche'|'bloque'|'envol'|'couche'|'releve'|'ko'|'victoire'
export type Combattante={
  x:number,y:number,vx:number,vy:number,face:1|-1
  etat:Etat,/** Images passées dans cet état. */ t:number
  coup:NomCoup|null,touche:boolean,geste:Geste|null,/** Distance visée par le lancer. */lancee:number
  vie:number,jauge:number
  /** Dernier coup reçu, et images d'immobilité restantes. */ recu:NomCoup|null,reste:number,recul:number,ageRecul:number
  /** Garde tenue pendant que l'autre attaque. */ garde:boolean
  /** Marche en cours : -1 recule, 1 avance. */ marche:number,pas:number
  combo:number,degatsCombo:number,envols:number,/** Le coup en cours suit un autre coup : son pas va plus loin. */suite:boolean,/** Écrasée au sol : 1 en descente, 2 pendant le rebond. */ecrase:0|1|2,/** Rebonds déjà pris dans cette série, au sol et contre le bord. */rebonds:number,/** Actions aériennes encore permises avant de retoucher le sol. */sauts:number,dashs:number,/** Images depuis le double saut : le corps fait un tour sur lui-même. */vrille:number,/** Sens de la course en l'air. */sensAir:1|-1,manches:number
  /** Images pendant lesquelles on ne peut pas être saisi. */libre:number
}
export type Fait=
  |{type:'elan',par:0|1,coup:NomCoup}
  |{type:'impact',par:0|1,coup:NomCoup,bloque:boolean,ko:boolean}
  |{type:'gros plan',par:0|1}
  |{type:'dash'|'bond'|'saut'|'reception'|'chute'|'releve'|'marteau'|'super saut'|'double saut'|'dash air'|'mur'|'reprise',par:0|1}
  |{type:'lancer'|'eteinte'|'renvoi'|'pose',par:0|1,x:number,y:number}
  |{type:'souffle',par:0|1,x:number,y:number,boum:boolean,touche:boolean,bloque:boolean,ko:boolean}
  |{type:'prise'|'saisie'|'dechope',par:0|1}
  |{type:'ecrase',par:0|1,x:number,ko:boolean}
  |{type:'manche'|'combat'|'fin'|'temps',par:0|1}

const naitre=(x:number,face:1|-1):Combattante=>({x,y:0,vx:0,vy:0,face,etat:'libre',t:0,coup:null,touche:false,geste:null,lancee:0,vie:VIE,jauge:50,recu:null,reste:0,recul:0,ageRecul:99,garde:false,marche:0,pas:0,combo:0,degatsCombo:0,envols:0,suite:false,ecrase:0,rebonds:0,sauts:1,dashs:1,vrille:99,sensAir:1,manches:0,libre:0})
const freine=(t:number)=>1-(1-Math.min(1,Math.max(0,t)))**3

const adapter=(s:Style):Table=>Object.fromEntries(Object.entries(COUPS).map(([n,k])=>[n,{...k,degats:Math.round(k.degats*(n==='super'?1:s.force??1)),...s.coups?.[n as NomCoup]}])) as Table
export class Duel {
  /** Les coups de chacun, réglés à son poids. */ coups:[Table,Table]
  c:[Combattante,Combattante]=[naitre(-1.05,1),naitre(1.05,-1)]
  /** Arrêt sur image en cours, et sa durée totale. */ gel=0;gelTotal=0
  /** Gros plan du coup spécial : images restantes, et qui le joue. */ plan=0;auteur:0|1=0
  temps=DUREE;manche=1;phase:'annonce'|'combat'|'ko'|'victoire'|'fini'='annonce';age=0;gagnant:0|1|null=null;n=0
  /** Horloge des touches : elle s'arrête avec l'image, une touche tapée pendant l'arrêt n'est donc jamais perdue. */ private h=0
  faits:Fait[]=[]
  /** Une seule charge en jeu par artificière. */ charges:Charge[]=[]
  /** Dernière image où bas était tenu, pour le super saut. */private accroupie:[number,number]=[-99,-99];/** Saut qui poursuit un corps lancé en l'air. */private poursuite:[boolean,boolean]=[false,false]
  private avant:[Commande,Commande]=[rien(),rien()]
  private tampon:[Partial<Record<Bouton,number>>,Partial<Record<Bouton,number>>]=[{},{}]
  /** Direction tenue au moment de l'appui : bas + lourd reste un uppercut même si bas est relâché aussitôt. */
  private sens:[Partial<Record<Bouton,Commande>>,Partial<Record<Bouton,Commande>>]=[{},{}]
  private tape:[{sens:number,n:number},{sens:number,n:number}]=[{sens:0,n:-99},{sens:0,n:-99}]
  /** portees : pour chacun, distance entre les deux corps à laquelle chaque coup touche juste. Mesurée sur les gestes. */
  constructor(public portees:[Record<NomCoup,number>,Record<NomCoup,number>],public entrainement=false,private styles:[Style,Style]=[{},{}],/** Coups aériens : de combien celui qui frappe vole plus bas que l'autre pour toucher juste. Mesuré sur les gestes. */private ecarts:[Ecarts,Ecarts]=[ECARTS,ECARTS]){this.coups=[adapter(styles[0]),adapter(styles[1])]}

  pas(cmd:[Commande,Commande]){
    this.faits=[];this.n++;if(this.plan<=0&&this.gel<=0)this.h++
    for(const i of [0,1] as const)this.lire(i,cmd[i])
    if(this.plan>0){this.plan--;this.retenir(cmd);return}
    if(this.gel>0){this.gel--;this.retenir(cmd);return}
    this.age++
    if(this.phase==='annonce'){if(this.age>=(this.manche===1?60:50)){this.phase='combat';this.age=0;this.faits.push({type:'combat',par:0})}}
    else if(this.phase==='combat'&&!this.entrainement&&--this.temps<=0)this.finir(this.c[0].vie===this.c[1].vie?null:this.c[0].vie>this.c[1].vie?0:1,true)
    else if(this.phase==='ko'&&this.age>95){const g=this.gagnant;if(g!==null){this.poser(this.c[g],'victoire');this.c[g].manches++}this.phase='victoire';this.age=0}
    else if(this.phase==='victoire'&&this.age>(this.gagnant===null?60:110)){if(this.c.some(c=>c.manches>=MANCHES)){this.phase='fini';this.age=0;this.faits.push({type:'fin',par:this.gagnant??0})}else this.relancer()}
    const actif=this.phase==='combat'
    for(const i of [0,1] as const)this.bouger(i,actif?cmd[i]:rien(),actif)
    this.separer()
    for(const i of [0,1] as const)this.frapper(i,cmd[1-i as 0|1])
    if(this.charges.length)this.mener(cmd,actif)
    this.retenir(cmd)
  }
  private retenir(cmd:[Commande,Commande]){this.avant=[{...cmd[0]},{...cmd[1]}]}
  /** Une touche enfoncée un peu trop tôt compte quand même : elle est gardée quelques images. */
  private lire(i:0|1,c:Commande){
    if(c.bas)this.accroupie[i]=this.h
    // Tant qu'elle reste enfoncée et n'a pas servi, elle ne se périme pas.
    for(const b of ['leger','lourd','special','dash'] as const)if(c[b]&&this.avant[i][b]&&this.tampon[i][b]!==undefined)this.tampon[i][b]=this.h
    for(const b of BOUTONS)if(c[b]&&!this.avant[i][b]){this.tampon[i][b]=this.h;this.sens[i][b]={...c}}
    for(const [b,s] of [['gauche',-1],['droite',1]] as const)if(c[b]&&!this.avant[i][b]){const t=this.tape[i];if(t.sens===s&&this.n-t.n<13){this.tampon[i].dash=this.h;t.sens=0}else this.tape[i]={sens:s,n:this.n}}
  }
  private demande(i:0|1,b:Bouton,prendre=true){const n=this.tampon[i][b],ok=n!==undefined&&this.h-n<=TAMPON;if(ok&&prendre)delete this.tampon[i][b];return ok}
  private poser(c:Combattante,e:Etat){c.etat=e;c.t=0;if(e!=='coup')c.coup=null;c.marche=0}
  private relancer(){
    this.charges=[];this.manche++;this.phase='annonce';this.age=0;this.temps=DUREE;this.gagnant=null
    this.c=this.c.map((c,i)=>({...naitre(i?1.05:-1.05,i?-1:1),manches:c.manches,jauge:c.jauge})) as [Combattante,Combattante];this.faits.push({type:'manche',par:0})
  }
  private finir(g:0|1|null,temps=false){this.phase='ko';this.age=0;this.gagnant=g;if(temps)this.faits.push({type:'temps',par:g??0})}

  /** Le coup demandé par les touches, selon la position. */
  private choisir(i:0|1,c:Commande,apres:NomCoup|null):NomCoup|null{
    const m=this.c[i],air=m.y>0
    if(!air&&this.demande(i,'special',false))return m.jauge>=JAUGE&&(!this.poseCharges(i)&&!this.styles[i].prise||(this.sens[i].special??c).bas)?'super':this.styles[i].prise&&apres&&this.c[1-i as 0|1].y>0?null:'percee'
    const la=(b:'leger'|'lourd')=>this.sens[i][b]??c
    if(air){
      if(this.demande(i,'special',false))return 'airSmash'
      if(this.demande(i,'leger',false))return la('leger').bas?'airUppercut':(apres&&SERIE_AIR[apres])??'airPunch'
      if(this.demande(i,'lourd',false))return la('lourd').bas||apres==='airKick'?'airSmash':la('lourd').haut?'airUppercut':'airKick'
      return null
    }
    if(this.demande(i,'leger',false))return la('leger').bas?(apres==='sweep'?'uppercut':'sweep'):(apres&&SERIE_LEGERE[apres])??'jab'
    if(this.demande(i,'lourd',false))return la('lourd').bas?'uppercut':(m.face>0?la('lourd').droite:la('lourd').gauche)&&!apres?'hook':(apres&&SERIE_LOURDE[apres])??'kick'
    return null
  }
  /** suite : enchaîné depuis un autre coup, l'élan est déjà en partie pris. */
  private lancer(i:0|1,n:NomCoup,suite=false){
    const m=this.c[i],special=this.tampon[i].special!==undefined;for(const b of ['leger','lourd','special'] as const)delete this.tampon[i][b]
    if(this.styles[i].charges&&(n==='percee'||n==='airSmash'&&special)){this.charger(i,special);return}
    if(this.styles[i].prise&&n==='percee'){this.poser(m,'prise');this.regarder(i);this.faits.push({type:'prise',par:i});return}
    this.poser(m,'coup');m.coup=n;m.touche=false;m.suite=suite;if(suite){const k=this.coups[i][n];m.t=Math.max(0,Math.min(Math.floor(k.debut*.35),k.debut-k.pas-1))}if(m.y<=0)this.regarder(i)
    if(n==='super')m.jauge=0;this.faits.push({type:'elan',par:i,coup:n})
  }
  /** Le bras se referme : au sol, à portée, et jamais sur quelqu'un qui tombe, se relève ou saute. */
  private attraper(i:0|1){
    const m=this.c[i],j=1-i as 0|1,a=this.c[j],e=a.etat,d=(a.x-m.x)*m.face;if(a.y>0||a.libre>0||d<-.2||d>PRISE.portee||!(e==='libre'||e==='accroupi'||e==='coup'||e==='geste'||e==='touche'||e==='dash'||e==='course'||e==='prise'||e==='bond'&&a.t>=8)||a.vie<=0)return false
    const sonne=e==='touche';this.poser(m,'tient');this.poser(a,'tenu');this.eteindre(j);a.face=-m.face as 1|-1;a.recul=m.recul=0;a.geste=m.geste=null
    // Pris en plein enchaînement, on ne s'échappe pas.
    a.reste=sonne?0:PRISE.echappe;delete this.tampon[j].special;this.gel=this.gelTotal=6;this.faits.push({type:'saisie',par:i});return true
  }
  /** Spécial de l'artificière : lance une charge, ou fait exploser celle qui est déjà en jeu. */
  private charger(i:0|1,special:boolean){
    const m=this.c[i],ch=this.charges.find(k=>k.par===i),s=special?this.sens[i].special:undefined
    if(ch&&m.y>0){if(ch.feu<0)ch.feu=5;return}
    this.regarder(i);const avant=s&&(m.face>0?s.droite:s.gauche),arriere=s&&(m.face>0?s.gauche:s.droite)
    this.poser(m,'geste');m.geste=ch?'declencher':m.y>0?'lancerAir':'lancer';m.lancee=PORTEES_CHARGE[avant?2:arriere?0:1]
  }
  /** Fait partir une charge qui touchera le sol à x, dans n images. */
  private jeter(ch:Charge,x:number,n:number){ch.sol=false;ch.t=0;ch.feu=-1;ch.touche=false;ch.vx=(Math.max(-MUR,Math.min(MUR,x))-ch.x)/n;ch.vy=(.1-ch.y+.5*POIDS_CHARGE*n*n)/n}
  private mener(cmd:[Commande,Commande],actif:boolean){
    const suivre=(ch:Charge)=>{
      if(!actif){this.faits.push({type:'eteinte',par:ch.par,x:ch.x,y:ch.y});return false}
      ch.t++;const a=this.c[ch.cible],haut=a.etat==='accroupi'||a.etat==='coup'&&a.coup==='sweep'?1.2:1.75
      if(ch.sol){ch.x+=ch.vx;ch.vx*=.82}
      else{ch.vy-=POIDS_CHARGE;ch.x+=ch.vx;ch.y+=ch.vy;if(ch.y<=.1&&ch.vy<0){ch.y=.1;ch.sol=true;ch.t=0;ch.vx*=.45;this.faits.push({type:'pose',par:ch.par,x:ch.x,y:ch.y})}}
      if(Math.abs(ch.x)>MUR){ch.x=Math.sign(ch.x)*MUR;ch.vx*=-.5}
      // Frappée par celui qu'elle vise, elle repart d'où elle vient.
      if(a.etat==='coup'&&this.n-ch.frappee>14){const k=this.coups[ch.cible][a.coup!],d=(ch.x-a.x)*a.face;if(a.t>=k.debut&&a.t<k.debut+k.actif&&d>-.1&&d<this.portees[ch.cible][a.coup!]+.3&&Math.abs(ch.y-a.y-.8)<1.25){
        ch.frappee=this.n;ch.cible=1-ch.cible as 0|1;this.jeter(ch,this.c[ch.cible].x,20);this.gel=this.gelTotal=Math.max(this.gel,5);this.faits.push({type:'renvoi',par:ch.par,x:ch.x,y:ch.y});return true}}
      if(!ch.sol&&!ch.touche&&Math.abs(ch.x-a.x)<.42&&ch.y>a.y-.05&&ch.y<a.y+haut&&this.vulnerable(a)){ch.touche=true;this.souffler(ch,cmd[ch.cible],false);ch.vx*=-.2;ch.vy=.05}
      if(ch.feu>0)ch.feu--
      if(ch.feu===0||ch.sol&&ch.t>=MECHE){this.souffler(ch,cmd[ch.cible],true);return false}
      return true
    }
    for(const ch of [...this.charges])if(this.charges.includes(ch)&&!suivre(ch))this.charges=this.charges.filter(k=>k!==ch)
  }
  attrape(i:0|1){return !!this.styles[i].prise}
  poseCharges(i:0|1){return !!this.styles[i].charges}
  private vulnerable(a:Combattante){return !(a.etat==='tenu'||a.etat==='tient'||a.etat==='couche'||a.etat==='releve'||a.etat==='ko'||a.etat==='victoire'||a.vie<=0||a.etat==='bond'&&a.t<8||a.etat==='envol'&&a.envols>=ENVOLS)}
  /** La charge touche au passage (boum faux) ou explose. */
  private souffler(ch:Charge,cmd:Commande,boum:boolean){
    const i=1-ch.cible as 0|1,m=this.c[i],a=this.c[ch.cible],f={type:'souffle' as const,par:i,x:ch.x,y:ch.y,boum,touche:false,bloque:false,ko:false};this.faits.push(f)
    if(boum&&(Math.abs(a.x-ch.x)>RAYON||a.y>ch.y+1.6||a.y<ch.y-1.9||!this.vulnerable(a)))return
    const s=(Math.sign(a.x-ch.x)||m.face) as 1|-1,loin=(Math.sign(a.x-m.x)||m.face) as 1|-1,arriere=a.x>m.x?cmd.droite:cmd.gauche,peut=a.etat==='libre'||a.etat==='accroupi'||a.etat==='bloque'||a.etat==='saut',gel=boum?9:4
    f.touche=true;a.recu=boum?'kick':'cross';a.ageRecul=0;this.gel=this.gelTotal=Math.max(this.gel,gel)
    if(peut&&arriere){f.bloque=true;this.poser(a,'bloque');a.garde=true;a.reste=boum?20:12;a.recul=loin*(boum?.5:.2);a.vie=Math.max(1,a.vie-(boum?10:2));return}
    m.combo++;const dg=Math.max(1,Math.round((boum?140:60)*Math.max(.25,1-.09*(m.combo-1))));m.degatsCombo+=dg;a.vie=Math.max(0,a.vie-dg);m.jauge=Math.min(JAUGE,m.jauge+(boum?13:6));a.combo=0
    this.eteindre(ch.cible,ch);const ko=a.vie<=0&&this.phase==='combat';f.ko=ko
    if(boum||a.y>0||a.etat==='envol'){a.envols=a.etat==='envol'?a.envols+1:1;this.poser(a,'envol');a.recul=0;a.y=Math.max(a.y,.02);a.ecrase=0;a.vy=boum?.175*Math.max(.55,1-.07*a.envols):.05;a.vx=boum?s*.022:loin*.02}
    else{this.poser(a,'touche');a.reste=17;a.recul=loin*.22}
    if(ko){this.gel=this.gelTotal=18;if(a.etat==='touche'){this.poser(a,'ko');a.recul=loin*.3}this.finir(i)}
  }
  /** Touchée, l'artificière perd ses charges. */
  private eteindre(i:0|1,sauf?:Charge){if(this.charges.some(k=>k.par===i&&k!==sauf))this.charges=this.charges.filter(k=>{if(k.par!==i||k===sauf)return true;this.faits.push({type:'eteinte',par:i,x:k.x,y:k.y});return false})}
  /** Bouton gardé enfoncé pendant que ses coups touchent : la série continue toute seule. */
  private tenir(c:Commande,n:NomCoup){return c.leger&&!c.bas?(COUPS[n].air?SERIE_AIR:SERIE_LEGERE)[n]??null:c.lourd&&!c.bas?SERIE_LOURDE[n]??null:null}
  private regarder(i:0|1){const m=this.c[i],a=this.c[1-i];if(Math.abs(a.x-m.x)>.02)m.face=a.x>m.x?1:-1}
  /** Toute action qui peut couper ce que le combattant est en train de faire. Rend vrai si une action est partie. */
  private agir(i:0|1,c:Commande,o:{course?:boolean,garde?:boolean,marche?:boolean}={}){
    const m=this.c[i],k=this.choisir(i,c,null);if(k){this.lancer(i,k);return true}
    const avant=m.face>0?c.droite:c.gauche,arriere=m.face>0?c.gauche:c.droite
    if(this.demande(i,'dash')){this.poser(m,arriere?'bond':'dash');this.faits.push({type:arriere?'bond':'dash',par:i});return true}
    if(c.haut||this.demande(i,'haut')){this.sauter(i,c,o.course?1.55:1);return true}
    if(o.garde&&arriere||o.marche&&(avant||arriere||c.bas)){this.poser(m,'libre');return true}
    return false
  }
  private sauter(i:0|1,c:Commande,elan=1,poursuite=false){const m=this.c[i];delete this.tampon[i].haut;this.poser(m,'appel');m.vx=((c.droite?1:0)-(c.gauche?1:0))*elan;this.poursuite[i]=poursuite;this.haute[i]=!poursuite&&this.h-this.accroupie[i]<=13;this.faits.push({type:this.haute[i]?'super saut':'saut',par:i})}
  private haute:[boolean,boolean]=[false,false]
  /** Après un coup qui envoie en l'air : un saut calculé pour rejoindre le corps en quinze images. */
  private poursuivre(i:0|1,c:Commande){this.sauter(i,c,1,true)}
  private viserCorps(i:0|1){const m=this.c[i],a=this.c[1-i as 0|1],T=15;this.regarder(i);m.vy=Math.min(POURSUITE,Math.max(.075,a.vy+(a.y-m.y-.1)/T));m.vx=a.vx+m.face*Math.max(-.02,Math.min(.075,(Math.abs(a.x-m.x)-.72)/T))}
  /** Ce qu'on peut faire en l'air : frapper, ressauter, filer. enchaine : le coup en cours a touché. */
  private agirEnAir(i:0|1,c:Commande,apres:NomCoup|null,permis?:Coup['suite']):boolean{
    const m=this.c[i],a=this.c[1-i as 0|1],k=this.choisir(i,c,apres)??(permis&&apres?this.tenir(c,apres):null)
    if(k&&(!permis||permis.includes(k))){this.lancer(i,k);if(!permis&&a.y<=0)this.regarder(i);return true}
    if(m.sauts>0&&(!permis||permis.includes('saut'))&&this.demande(i,'haut')){
      m.sauts--;this.poser(m,'saut');m.vrille=0
      if(a.etat==='envol'&&a.y>.5&&Math.abs(a.x-m.x)<2.6)this.viserCorps(i),m.vy=Math.max(m.vy,.09);else{m.vy=DOUBLE_SAUT;m.vx=((c.droite?1:0)-(c.gauche?1:0))*3.4/60}
      this.faits.push({type:'double saut',par:i});return true
    }
    if(m.dashs>0&&(!permis||permis.includes('dash'))&&this.demande(i,'dash')){m.dashs--;if(permis)this.regarder(i);m.sensAir=(c.gauche&&!c.droite?-1:c.droite&&!c.gauche?1:m.face) as 1|-1;this.poser(m,'dash air');m.vy=0;m.vx=0;this.faits.push({type:'dash air',par:i});return true}
    return false
  }

  private bouger(i:0|1,c:Commande,actif:boolean){
    const m=this.c[i],a=this.c[1-i as 0|1];m.t++;m.ageRecul++;m.vrille++;if(m.y<=0&&m.etat!=='appel'){m.sauts=m.dashs=1}
    // Le recul d'un coup reçu part vite et s'amortit en onze images.
    if(m.ageRecul<=11&&m.recul){const d=m.recul*(freine(m.ageRecul/11)-freine((m.ageRecul-1)/11)),x=m.x+d;m.x=Math.max(-MUR,Math.min(MUR,x));if(m.x!==x&&a.y<=0)a.x-=x-m.x}
    m.garde=false
    if(m.libre>0&&m.etat!=='tenu')m.libre--
    switch(m.etat){
      case 'prise':{
        const d=(a.x-m.x)*m.face;if(m.t<=PRISE.debut+PRISE.actif&&d>PRISE.ecart)m.x+=m.face*Math.min(PRISE.pas/PRISE.debut,d-PRISE.ecart)
        if(m.t>=PRISE.debut&&m.t<PRISE.debut+PRISE.actif&&this.attraper(i))break
        if(m.t>=PRISE.debut+PRISE.actif+PRISE.retour)this.poser(m,'libre');break}
      case 'tient':{
        // Les deux corps se placent à l'écart exact des deux gestes, assez loin du bord pour que la chute tienne dans la rue.
        if(m.t<=6){const bord=MUR-PRISE.ecart-.4,x=m.face>0?Math.min(m.x,bord):Math.max(m.x,-bord),r=7-m.t;m.x+=(x-m.x)/r;a.x+=(x+m.face*PRISE.ecart-a.x)/r}
        if(m.t===PRISE.choc){
          m.combo++;const dg=Math.round(PRISE.degats*Math.max(.4,1-.09*(m.combo-1)));m.degatsCombo+=dg;a.vie=Math.max(0,a.vie-dg);a.combo=0;m.jauge=Math.min(JAUGE,m.jauge+18);a.jauge=Math.min(JAUGE,a.jauge+10)
          const ko=a.vie<=0&&this.phase==='combat';this.gel=this.gelTotal=ko?18:11;this.faits.push({type:'ecrase',par:i,x:a.x+.35*m.face,ko});if(ko)this.finir(i)
        }
        if(m.t>=PRISE.fin)this.poser(m,'libre');break}
      case 'tenu':
        if(m.t<=m.reste&&this.tampon[i].special!==undefined){delete this.tampon[i].special;for(const [u,s] of [[m,-m.face],[a,m.face]] as const){this.poser(u,'touche');u.recu='jab';u.reste=12;u.recul=s*.62;u.ageRecul=0;u.libre=24}a.combo=0;a.degatsCombo=0;this.gel=this.gelTotal=7;this.faits.push({type:'dechope',par:i});break}
        if(m.t>=PRISE.fin){m.x-=m.face*.35;this.poser(m,m.vie<=0?'ko':'couche');m.envols=0}break
      case 'libre':case 'accroupi':{
        this.regarder(i);const avant=m.face>0?c.droite:c.gauche,arriere=m.face>0?c.gauche:c.droite,menace=a.etat==='coup'&&!a.touche&&Math.abs(a.x-m.x)<2.6||this.charges.some(k=>k.cible===i&&Math.abs(k.x-m.x)<1.3&&(!k.sol||k.feu>0||k.t>MECHE-22))
        if(!actif){if(m.etat!=='libre')this.poser(m,'libre');m.marche=0;break}
        if(this.agir(i,c))break
        m.garde=menace&&arriere
        if(c.bas){if(m.etat!=='accroupi')this.poser(m,'accroupi');break}
        if(m.etat!=='libre')this.poser(m,'libre')
        const al=this.styles[i].allure??1,v=m.garde?0:avant&&!arriere?MARCHE*al:arriere&&!avant?-ARRIERE*al:0,s=Math.sign(v);if(s!==m.marche){m.marche=s;m.t=0;m.pas=0}m.pas+=Math.abs(v);m.x+=v*m.face;break}
      case 'appel':if(m.t>=APPEL){this.poser(m,'saut');if(this.poursuite[i]&&a.etat==='envol')this.viserCorps(i);else{m.vx*=3.4/60;m.vy=this.haute[i]?SUPER_SAUT:SAUT}m.y=.001}break
      case 'dash air':{const d=(t:number)=>lisse(-3,DASH_AIR,t);m.x+=m.sensAir*LONG_DASH_AIR*(d(m.t)-d(m.t-1));if(m.t>=COUPE_DASH_AIR&&this.agirEnAir(i,c,null)){if((m.etat as Etat)==='coup'){m.vx=m.sensAir*.055;m.vy=.02}break}if(m.t>=DASH_AIR){this.poser(m,'saut');m.vx=m.sensAir*.045;m.vy=0}break}
      case 'saut':{this.agirEnAir(i,c,null);const arriere=m.face>0?c.gauche:c.droite;m.garde=arriere&&a.etat==='coup';this.tomber(i);break}
      // Bond avant : court, coupé dès la deuxième image par un coup, un saut ou un recul. Direction gardée : il devient une course.
      case 'dash':{
        m.x+=m.face*.95*(lisse(0,DASH,m.t)-lisse(0,DASH,m.t-1));const avant=m.face>0?c.droite:c.gauche
        if(m.t>=COUPE_DASH){const k=this.choisir(i,c,null);/* Demandé trop loin, le coup attend que l'élan ait couvert la distance. */if(k){if(m.t>=DASH-1||Math.abs(a.x-m.x)<this.portees[i][k]+this.coups[i][k].avance+.1)this.lancer(i,k)}else this.agir(i,c,{course:true})}
        if(m.etat==='dash'&&m.t>=DASH)this.poser(m,avant||c.dash?'course':'libre');break}
      case 'course':{
        this.regarder(i);const avant=m.face>0?c.droite:c.gauche,s=COURSE*(this.styles[i].allure??1);m.x+=m.face*s;m.pas+=s
        if(!actif||!this.agir(i,c,{course:true,garde:true})&&(!(avant||c.dash)||c.bas||Math.abs(a.x-m.x)<LARGEUR+.12&&a.y<=0))this.poser(m,'libre');break}
      case 'bond':m.x-=m.face*1.05*(lisse(1,9,m.t)-lisse(1,9,m.t-1));if(m.t>=COUPE_BOND&&this.agir(i,c,{garde:a.etat==='coup'}))break;if(m.t>=ARRIERE_BOND)this.poser(m,'libre');break
      case 'coup':{
        const n=m.coup!,k=this.coups[i][n]
        if(k.air){
          // L'élan rapproche du corps en vol : le poing arrive dessus, jamais à côté.
          if(!m.touche&&m.t<=k.debut&&a.etat==='envol'&&!a.ecrase&&Math.abs(a.x-m.x)<1.7&&Math.abs(a.y-m.y)<1.5){
            const r=k.debut-m.t+1,h=a.y-(this.ecarts[i][n]??.1)-m.y,l=Math.abs(a.x-m.x)-this.portees[i][n]+.05
            m.y=Math.max(.05,m.y+Math.max(-.16,Math.min(.15,h/r)));m.x+=m.face*Math.max(-.07,Math.min(.07,l/r))
          }
          if(m.touche&&m.t>k.debut&&this.agirEnAir(i,c,n,k.suite))break
          if(!m.touche&&m.t>=k.debut+k.actif+k.retour*COUPE_RETOUR&&this.agirEnAir(i,c,null))break
          if(m.t>k.debut+k.actif+k.retour)this.poser(m,'saut')
          this.tomber(i);break
        }
        if(n==='super'&&m.t===CHARGE){this.plan=GROS_PLAN;this.auteur=i;this.faits.push({type:'gros plan',par:i})}
        // Pas d'approche : tout le déplacement se fait pendant que le pied avant est levé.
        const p=m.t-(k.debut-k.pas);if(k.avance&&p>=1&&p<=k.pas){const d=(a.x-m.x)*m.face-this.portees[i][n],r=k.pas-p+1,av=k.avance+(m.suite?.6:0);m.x+=m.face*Math.min(av/k.pas*1.6,Math.max(0,d>av+.6?av*.8/k.pas:d/r))}
        // Une fois le coup porté, il peut être coupé par le suivant.
        if(m.touche&&m.t>k.debut){
          const s=this.choisir(i,c,n)??this.tenir(c,n);if(s&&k.suite.includes(s)&&!(s==='percee'&&a.y>0&&this.styles[i].prise)){this.lancer(i,s,true);break}
          if(k.suite.includes('dash')&&this.demande(i,'dash')){this.poser(m,'dash');this.faits.push({type:'dash',par:i});break}
          if(k.suite.includes('saut')&&(c.haut||this.demande(i,'haut',false))&&(a.etat==='envol'||a.etat==='touche')){this.poursuivre(i,c);break}
        }
        // La fin du retour appartient au joueur : la première action demandée la coupe, un déplacement un peu plus tard qu'un coup.
        {const u=m.t-k.debut-k.actif;if(n!=='super'&&u>=k.retour*COUPE_RETOUR&&this.agir(i,c,{garde:u>=k.retour*.5,marche:u>=k.retour*.6}))break}
        if(m.t>=k.debut+k.actif+k.retour)this.poser(m,'libre');break}
      case 'geste':{
        const k=GESTES_CHARGE[m.geste!],u=m.t-k.lache;if(m.y>0){if(u===0)m.vy=Math.max(m.vy,.03);this.tomber(i);if(m.etat!=='geste')break}
        if(u===0){
          if(m.geste==='declencher'){const ch=this.charges.find(k=>k.par===i);if(ch)ch.feu=1}
          else{const ch:Charge={par:i,cible:1-i as 0|1,x:m.x+.45*m.face,y:m.y+(m.y>0?1.4:1.9),vx:0,vy:0,sol:false,t:0,feu:-1,touche:false,frappee:-99};this.jeter(ch,m.x+m.lancee*m.face,m.y>0?16:22);this.charges.push(ch);this.faits.push({type:'lancer',par:i,x:ch.x,y:ch.y})}
        }
        if(u>=4&&(m.y>0?this.agirEnAir(i,c,null):this.agir(i,c,{garde:u>=6,marche:u>=8})))break
        if(m.t>=k.fin)this.poser(m,m.y>0?'saut':'libre');break}
      case 'touche':case 'bloque':if(m.y>0)this.tomber(i);if(--m.reste<=0&&m.y<=0){this.poser(m,'libre');a.combo=0;a.degatsCombo=0}break
      case 'envol':{
        // Le bord de la rue renvoie le corps, une fois par série.
        m.vy-=PESANTEUR;m.y+=m.vy;m.x+=m.vx;if(Math.abs(m.x)>=MUR&&Math.abs(m.vx)>.055&&m.y>.3&&!m.ecrase&&m.rebonds<2&&m.vie>0){m.rebonds+=2;m.vx*=-.45;m.vy=.125;this.faits.push({type:'mur',par:i})}
        // Reprise : passé le plus fort du choc, une direction ou un saut remet le combattant d'aplomb.
        if(m.vie>0&&!m.ecrase&&m.t>34&&m.y>.6&&m.vy<0&&actif&&(this.demande(i,'haut')||this.demande(i,'dash'))){this.poser(m,'saut');m.vy=.06;m.vx=((c.droite?1:0)-(c.gauche?1:0))*3.4/60;m.vrille=0;m.envols=0;m.rebonds=0;a.combo=0;a.degatsCombo=0;this.faits.push({type:'reprise',par:i});break}
        if(m.y<=0&&m.vy<0&&m.ecrase===1){m.y=0;m.ecrase=2;m.vy=m.rebonds%2?.087:.142;m.rebonds|=1;m.vx=Math.sign(m.vx)*(m.vy>.1?.022:.048);this.faits.push({type:'marteau',par:i})}else if(m.y<=0&&m.vy<0){m.y=0;m.vx=0;m.ecrase=0;this.poser(m,m.vie<=0?'ko':'couche');this.faits.push({type:'chute',par:i})}break}
      case 'couche':if(m.t>=COUCHE){this.poser(m,'releve');a.combo=0;a.degatsCombo=0;this.faits.push({type:'releve',par:i})}break
      case 'releve':if(m.t>=RELEVE){m.libre=8;this.poser(m,'libre');m.envols=0;m.rebonds=0}break
      default:
    }
    if(this.entrainement&&m.etat==='libre'&&m.t>40){m.vie=Math.min(VIE,m.vie+12);m.jauge=JAUGE}
    m.x=Math.max(-MUR,Math.min(MUR,m.x))
  }
  private tomber(i:0|1){const m=this.c[i];m.vy-=PESANTEUR;m.y+=m.vy;m.x+=m.vx;if(m.y<=0){m.y=0;m.vy=0;m.vx=0;if(m.etat!=='touche'&&m.etat!=='bloque')this.poser(m,'libre');this.faits.push({type:'reception',par:i})}}
  /** Deux corps debout ne se traversent pas. */
  private separer(){
    const [a,b]=this.c;if(a.etat==='tenu'||b.etat==='tenu')return
    if(Math.abs(a.y-b.y)>.9||a.etat==='couche'||b.etat==='couche'||a.etat==='ko'||b.etat==='ko'||a.etat==='releve'||b.etat==='releve')return
    const d=b.x-a.x,s=d===0?(a.face>0?1:-1):Math.sign(d),e=LARGEUR-Math.abs(d);if(e<=0)return
    a.x-=s*e/2;b.x+=s*e/2;for(const [u,v] of [[a,b],[b,a]] as const){const x=Math.max(-MUR,Math.min(MUR,u.x));if(x!==u.x){v.x+=x-u.x;u.x=x}}
  }
  private frapper(i:0|1,cmd:Commande){
    const m=this.c[i],a=this.c[1-i as 0|1];if(m.etat!=='coup'||m.touche)return
    const n=m.coup!,k=this.coups[i][n];if(m.t<k.debut||m.t>=k.debut+k.actif)return
    const d=(a.x-m.x)*m.face,P=this.portees[i][n]
    // L'uppercut au sol ne craint pas les coups qui viennent d'en haut.
    if(k.air&&m.y>.25&&a.etat==='coup'&&a.coup==='uppercut'&&a.t>=3&&a.t<this.coups[1-i as 0|1].uppercut.debut+this.coups[1-i as 0|1].uppercut.actif)return
    if(a.etat==='tenu'||a.etat==='tient'||a.etat==='couche'||a.etat==='releve'||a.etat==='ko'||a.etat==='victoire'||a.vie<=0&&a.etat!=='envol'||a.etat==='bond'&&a.t<8)return
    if(a.etat==='envol'&&a.envols>=ENVOLS)return
    if(d<(k.air?-.4:-.15)||d>P+(k.air&&a.y>0?.45:.20))return
    const e=a.y-m.y;if(k.air?e>(n==='airUppercut'?1.5:1.05)||e<-1.35:n==='sweep'?a.y>.25:n==='uppercut'?a.y>2.1:n==='super'||n==='percee'?a.y>1.7:a.y>1.25)return
    m.touche=true
    // Le corps touché se place à la bonne distance du poing : l'impact est toujours net.
    if(!k.air&&d>P)m.x+=m.face*(d-P)
    if(!k.air&&d<P){const x=m.x+m.face*P;a.x=Math.max(-MUR,Math.min(MUR,x));if(a.x!==x)m.x=a.x-m.face*P}
    // Un corps en l'air descend à hauteur du poing : le spécial ne frappe jamais sous lui.
    if((n==='super'||n==='percee')&&a.y>.4)a.y=.4
    const arriere=a.face>0?cmd.gauche:cmd.droite,bas=cmd.bas,peut=a.etat==='libre'||a.etat==='accroupi'||a.etat==='bloque'||a.etat==='saut'
    const bloque=peut&&arriere&&(a.y>0||k.hauteur==='milieu'||(k.hauteur==='bas')===bas)
    a.recu=n;a.ageRecul=0;this.gel=this.gelTotal=bloque?Math.round(k.gel*(k.fort>1?.5:.8)):k.gel
    if(bloque){
      a.garde=true;this.poser(a,'bloque');a.garde=true;a.reste=k.bloque;if(a.y>0){a.vx=m.face*.02;a.vy=Math.max(.02,a.vy)}a.recul=m.face*Math.max(.35,Math.min(k.fort>=2?1.2:.65,k.recul*1.1));a.vie=Math.max(1,a.vie-Math.round(k.degats*(k.fort>=1?.12:.04)));m.jauge=Math.min(JAUGE,m.jauge+k.degats*.05)
      this.faits.push({type:'impact',par:i,coup:n,bloque:true,ko:false});return
    }
    m.combo++;const dg=Math.max(1,Math.round(k.degats*Math.max(.25,1-.09*(m.combo-1))));m.degatsCombo+=dg;a.vie=Math.max(0,a.vie-dg)
    if(n!=='super')m.jauge=Math.min(JAUGE,m.jauge+k.degats*.13);a.jauge=Math.min(JAUGE,a.jauge+k.degats*.07)
    a.combo=0;this.eteindre(1-i as 0|1);const ko=a.vie<=0&&this.phase==='combat'
    if(k.reaction==='envol'||k.reaction==='fauche'||a.y>0||a.etat==='envol'){
      a.envols=a.etat==='envol'?a.envols+1:1;this.poser(a,'envol');a.recul=0
      const s=n==='super';a.vy=s||n==='percee'?.075:n==='uppercut'?.205:k.reaction==='fauche'?.045:n==='kick'?.085:.095-.008*a.envols;a.vx=m.face*(s?.098:n==='percee'?.085:n==='uppercut'?.016:k.reaction==='fauche'?.018:n==='kick'?.052:.026);a.y=Math.max(a.y,.02);a.ecrase=0
      if(k.marteau){a.ecrase=1;a.y=Math.max(a.y,.35);a.vy=-a.y/4;a.vx=m.face*.09}
      if(k.air){
        // Les deux corps restent ensemble en l'air : celui qui frappe flotte, celui qui reçoit est tenu à hauteur du coup.
        const h=Math.max(.3,1-.07*a.envols),e=m.y+(this.ecarts[i][n]??.1)-a.y;m.vy=Math.max(m.vy,.05*h);m.vx=m.face*.026;a.vx=m.face*(.030+Math.max(-.03,Math.min(.03,(P-d)*.08)))
        if(n==='airUppercut'){a.y+=Math.max(0,Math.min(.35,m.y+.8-a.y));a.vy=.135*h;a.vx=m.face*.02;m.vy=.07*h}
        else if(n==='airSmash'){a.ecrase=1;a.vy=-.27;a.vx=m.face*.035;m.vy=.045}
        else a.vy=.058*h+Math.max(-.03,Math.min(.03,e/16))
      }
    }else{this.poser(a,'touche');a.reste=Math.max(9,k.etourdi-Math.max(0,m.combo-4)*2);a.recul=m.face*k.recul}
    if(ko){this.gel=this.gelTotal=Math.max(this.gel,18);if(a.etat==='touche'){this.poser(a,'ko');a.recul=m.face*Math.max(.3,k.recul*.6)}this.finir(i)}
    this.faits.push({type:'impact',par:i,coup:n,bloque:false,ko})
  }
}
export const lisse=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}

/** Un adversaire tenu par l'ordinateur. niveau : 0 laisse vivre, 1 ne pardonne rien. */
export class Ordinateur {
  private suite:[Partial<Commande>,number][]=[];private repos=30;private g=7
  constructor(private i:0|1,public niveau=.45){}
  private hasard(){this.g=(this.g*16807)%2147483647;return this.g/2147483647}
  jouer(d:Duel):Commande{
    const c=rien(),m=d.c[this.i],a=d.c[1-this.i],dist=Math.abs(a.x-m.x),av:Bouton=a.x>m.x?'droite':'gauche',ar:Bouton=av==='droite'?'gauche':'droite',N=this.niveau
    if(d.phase!=='combat')return c
    // Garde : décidée au départ de chaque coup, tenue jusqu'au bout.
    for(const f of d.faits)if(f.type==='elan'&&f.par!==this.i&&dist<2.4&&this.hasard()<.22+.6*N){const k=d.coups[f.par][f.coup];this.suite=[[{[ar]:true,bas:k.hauteur==='bas'},k.debut+k.actif+10]]}
    if(this.suite.length){const [x,n]=this.suite[0];Object.assign(c,x);if(d.gel===0&&d.plan===0)this.suite[0]=[x,n-1];if(n<=1)this.suite.shift();return c}
    if(m.etat==='touche'||m.etat==='envol'||m.etat==='couche'||m.etat==='releve'){this.repos=4+this.hasard()*20*(1-N);return c}
    // Saisi : il se dégage parfois. Un bras s'avance : il saute.
    if(m.etat==='tenu'){if(m.t===5&&d.gel===0&&this.hasard()<.08+.35*N)c.special=true;return c}
    if(m.etat==='tient'||m.etat==='prise')return c
    if(a.etat==='prise'&&a.t===4&&dist<1.7&&m.y<=0&&(m.etat==='libre'||m.etat==='accroupi')&&this.hasard()<.5*N){this.suite=[[{haut:true,[ar]:true},3],[{},10]];return c}
    // Lutteur : il attrape de près, surtout celui qui se tient en garde.
    if(d.attrape(this.i)&&m.y<=0&&m.etat==='libre'&&dist<1.55&&a.y<=0&&!a.libre&&(a.etat==='libre'||a.etat==='accroupi')&&this.hasard()<.012+.035*N){c.special=true;return c}
    // Une charge arrive : il se met en garde, la renvoie d'un coup, ou s'écarte.
    const ch=d.charges.find(k=>k.cible===this.i),art=d.poseCharges(this.i),grand=art||d.attrape(this.i);if(ch&&m.y<=0&&(m.etat==='libre'||m.etat==='accroupi')){
      const l=Math.abs(ch.x-m.x);if(l<1.25&&(!ch.sol||ch.t>MECHE-20)&&this.hasard()<.15+.6*N){if(!ch.sol&&this.hasard()<.25*N){c.leger=true;return c}this.suite=[[{[a.x>m.x?'gauche':'droite']:true},ch.sol?22:12]];return c}
      if(ch.sol&&l<1.1&&this.hasard()<.2*N){this.suite=[[{haut:true,[av]:true},3],[{},10]];return c}
    }
    // Artificière : tenir l'autre à distance, et faire sauter la charge quand il est dessus.
    if(art&&m.y<=0&&(m.etat==='libre'||m.etat==='accroupi')){
      const k=d.charges.find(k=>k.par===this.i);if(k&&k.cible!==this.i&&k.sol&&Math.abs(k.x-a.x)<.9&&this.hasard()<.04+.14*N){c.special=true;return c}
      if(!k&&dist>1.5&&this.hasard()<.012+.03*N){this.suite=[[{special:true,[av]:dist>2.7,[ar]:dist<1.7},2],[{[ar]:true},14]];return c}
    }
    // Enchaîne quand son coup a touché.
    // En l'air : il frappe si le corps est à portée, sinon il ressaute ou file vers lui.
    if(m.y>0&&(m.etat==='saut'||m.etat==='dash air'||m.etat==='coup'&&m.touche)){
      const e=a.y-m.y,pres=dist<1.35&&e<1&&e>-1.3,vole=a.etat==='envol';if(d.gel>0||d.n%5)return c
      if(vole||m.etat!=='coup'){const h=this.hasard();if(pres&&h<.35+.6*N){if(m.coup==='airUppercut'||h<.12)c.special=true;else if(h<.75)c.leger=true;else c.lourd=true}else if(vole&&a.y>.8&&h<.7*N){if(m.sauts)c.haut=true;else if(m.dashs){c.dash=true;c[av]=true}}}
      return c
    }
    // Il monte chercher le corps qu'il vient de lancer.
    if(m.etat==='coup'&&m.touche&&m.coup==='uppercut'&&a.etat==='envol'&&d.gel>0){if(this.hasard()<.08+.3*N)c.haut=true;return c}
    if(m.etat==='coup'&&m.touche){if(d.gel>0&&this.hasard()<.05+.26*N){if(m.jauge>=JAUGE&&this.hasard()<.4){c.special=true;c.bas=grand}else if(this.hasard()<.6)c.leger=true;else{c.lourd=true;c.bas=this.hasard()<.5}}return c}
    if(m.etat!=='libre'&&m.etat!=='accroupi')return c
    // Attaque venue d'en haut : l'uppercut la contre.
    if(a.y>.7&&a.etat!=='envol'&&a.vy<0&&dist<1.3&&this.hasard()<.10*N){this.suite=[[{bas:true,lourd:true},2]];return c}
    if(--this.repos>0){if(dist>1.7)c[av]=true;else if(this.repos%50>34)c[ar]=true;return c}
    const h=this.hasard();this.repos=10+this.hasard()*55*(1.15-N)
    if(dist>2.3){this.suite=h<.35?[[{dash:true,[av]:true},2]]:h<.5?[[{haut:true,[av]:true},3],[{},12]]:h<.62?[[{bas:true},2],[{haut:true,[av]:true},3],[{},16],[{dash:true,[av]:true},2],[{},4]]:[[{[av]:true},18]]}
    else if(dist>1.35)this.suite=h<.4?[[{lourd:true},2]]:h<.65?[[{[av]:true},8],[{leger:true},2]]:h<.8?[[{[av]:true,lourd:true},2]]:[[{[ar]:true},14]]
    else this.suite=m.jauge>=JAUGE&&h<.12?[[{special:true,bas:grand},2]]:h<.5?[[{leger:true},2]]:h<.65?[[{bas:true,leger:true},2]]:h<.78?[[{bas:true,lourd:true},2]]:h<.9?[[{lourd:true},2]]:[[{dash:true,[ar]:true},2]]
    return c
  }
}
