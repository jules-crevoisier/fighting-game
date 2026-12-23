// Le combat jouable : règles (duel.ts), rendu et effets des films (peint.ts, effets.ts), commandes, affichage et sons.
// Construit en une seule page par jeu.mjs.
import * as T from 'three'
import {Scene} from '../perso/scene'
import {reglages} from '../perso/rendu'
import {Combattant,clip,eclair,membre,type Membre} from './peint'
import {Fourche,Croissant,Biseau,Onde,Gerbe,Bouffee,Boule,Grenade,Voile,Sortie,plan,LEGER,LEGERE,FRANCHE,GRANDE,type Lame} from './effets'
import {GESTES_CHARGE,PRISE,MECHE,RAYON,SAUT,RELEVE,Duel,Ordinateur,COUPS,GROS_PLAN,CHARGE,VIE,JAUGE,lisse,rien,type Bouton,type Combattante,type Commande,type Ecarts,type NomCoup,type Style} from './duel'
import {PERSOS,FEU,ETINCELLE,type Montre,type Id} from './persos'
import {Son} from './son'
import {Ecran} from './ecran'
import {Lobby,type Choix,type Fiche} from './lobby'
import {Vitrine,type Montre as Exposee} from './vitrine'

const rad=Math.PI/180,V=(x:number,y:number,z=0)=>new T.Vector3(x,y,z),mix=(a:number,b:number,t:number)=>a+(b-a)*t,Z=V(0,0,1),Y=V(0,1,0)
/** Ce que chaque coup montre : os qui frappe, angle de l'éclat, traînée [ouverture, axe, part du rayon]. */
const VUE:Record<NomCoup,Montre>={
  jab:{os:'LeftHandMiddle1',pivot:'LeftArm',angle:.12,taille:.62,lames:LEGERE,attente:2},
  cross:{os:'RightHandMiddle1',pivot:'RightArm',angle:-.05,taille:.74,lames:LEGERE,attente:2},
  hook:{os:'LeftHandMiddle1',pivot:'LeftArm',angle:.75,taille:1.25,lames:FRANCHE,attente:2,trace:[185,V(-.12,1,.40),.46]},
  kick:{os:'LeftToeBase',pivot:'LeftUpLeg',angle:.10,taille:1.7,lames:FRANCHE,attente:2,trace:[160,V(-.35,1,.42),.40]},
  uppercut:{os:'RightHandMiddle1',pivot:'RightArm',angle:1.25,taille:1.75,lames:GRANDE,attente:3,trace:[205,V(0,.12,1),.40]},
  sweep:{os:'RightToeBase',pivot:'RightUpLeg',angle:.5,taille:1.0,lames:FRANCHE,attente:2,trace:[150,V(-.05,1,.12),.40]},
  percee:{os:'RightHandMiddle1',pivot:'RightArm',angle:.03,taille:1.9,lames:GRANDE,attente:2,trace:[120,V(-.08,1,.2),.40]},
  super:{os:'RightHandMiddle1',pivot:'RightArm',angle:.05,taille:2.4,lames:GRANDE,attente:2},
  airPunch:{os:'RightHandMiddle1',pivot:'RightArm',angle:-.5,taille:.8,lames:LEGERE,attente:2},
  airKick:{os:'RightToeBase',pivot:'RightUpLeg',angle:-.4,taille:1.2,lames:FRANCHE,attente:2},
  airUppercut:{os:'RightHandMiddle1',pivot:'RightArm',angle:1.35,taille:1.5,lames:FRANCHE,attente:2,trace:[190,V(0,.12,1),.42]},
  airSmash:{os:'RightHandMiddle1',pivot:'RightArm',angle:-1.0,taille:2.1,lames:GRANDE,attente:2,trace:[130,V(0,.12,-1),.42]},
}
/** Coups qui empruntent encore le geste d'un autre. */
const EMPRUNTS:{[n in NomCoup]?:string}={percee:'super'},CLIP=(n:NomCoup)=>EMPRUNTS[n]??n
/** Inclinaison ajoutée au buste pendant la course, en radians : à l'échelle du jeu, celle du clip se lit à peine. */
const PENCHE=.3
/** Corps basculé dans un coup aérien, en radians : vers l'avant quand il plonge, en arrière quand il monte. */
const BASCULE:{[n in NomCoup]?:number}={airSmash:.5,airUppercut:-.14,airKick:-.42}
/** Coups dont le geste a déjà la bonne direction : le jeu n'y ajoute rien. */
const JUSTES:{[i in Id]?:NomCoup[]}={ninja:['airKick']},bascule=(id:Id,n:NomCoup)=>JUSTES[id]?.includes(n)?0:BASCULE[n]??0
/** Direction de la jambe à l'impact, avant bascule du corps : devant, hauteur. Le pied arrive dans le ventre, jamais dans les tibias. */
const JAMBE:{[n in NomCoup]?:[number,number]}={airKick:[.92,-.40]}
const GESTES=['garde','walk','run','back','crouch_in','crouch','crouch_out','guard','lowGuard','block','block_low','hit_low','dash','backdash','airDash','airHit','doubleJump','jump','launch','rise','ko','win','hit_haut','hit_ventre','priseSubi',...Object.keys(COUPS).filter(n=>CLIP(n as NomCoup)===n)]
const GARDEE:[string,string]=['#4a8cff','#d8f2ff']
/** Pose de chaque image d'un coup : élan tenu, pas d'approche, impact en une image, geste qui traverse, retour. */
type Repere={C:number,E:number,P?:number,V?:number,fin:number}
/** Membre tendu pendant un coup : direction prise à l'impact, ouverture du coude ou du genou en degrés. */
type Allonge={m:Membre,dir:T.Vector3,angle:number,buste:number,/** Degrés de buste en plus, pour frapper plus bas que soi. */penche?:number}
const OUVERTURE:Record<NomCoup,number>={jab:175,cross:176,hook:140,kick:174,uppercut:168,sweep:174,percee:175,super:174,airPunch:174,airKick:174,airUppercut:170,airSmash:175}
type Vue={id:Id,base:Record<NomCoup,T.Vector3>,allonges:Record<NomCoup,Allonge[]>,R:Record<NomCoup,Repere>,vue:Record<NomCoup,Montre>,finKo:number,/** Longueur de la garde en boucle, en images. */finGarde:number,/** Longueur d'un cycle de course, en images. */finCourse:number,o:Combattant,/** Ce que montre la sélection, tiré des règles et des gestes. */fiche:Fiche,/** Porte son autre tenue. */double:boolean,cle:string,de:Map<string,T.Quaternion>,depuis:number,fond:number}

const page=(window as any).page as {fichiers:Record<string,string>,persos:Id[],test?:boolean}
T.DefaultLoadingManager.setURLModifier(u=>page.fichiers[u]??u)
const attendre=()=>new Promise(r=>setTimeout(r,0))

export async function demarrer(){
  const portraits=Object.fromEntries(page.persos.map(p=>[p,page.fichiers[`/${p}/portrait`]])),ecran=new Ecran(),lobby=new Lobby(page.persos,portraits),son=new Son(),telephone=matchMedia('(pointer:coarse)').matches
  const r=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:!!page.test});r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping
  document.querySelector('#amorce')?.remove();document.body.prepend(r.domElement);r.domElement.id='vue'
  const sc=new Scene('match'),W=sc.scene,K=sc.camera;reglages.contour.value=.0024;if(telephone)reglages.creux.value=0
  // Au-dessus du décor peint, le ciel continue de la même couleur : la caméra peut monter.
  W.background=new T.Color('#22417c');W.add(sc.lumiere.target);await attendre()
  // ── Combattants : chacun est chargé une fois, avec ses gestes et ses repères ──
  const prets=new Map<string,Promise<Vue>>()
  const prendre=(id:Id,couleurs:'A'|'B')=>{
    const cle=id+couleurs;let p=prets.get(cle);if(p)return p
    prets.set(cle,p=(async()=>{
      const o=await Combattant.charger(`/${id}/perso.glb`,{carte:`/${id}/${couleurs}`,clips:`/${id}/clips/`,relief:telephone?1024:2048}),R={} as Record<NomCoup,Repere>,vue=Object.fromEntries(Object.entries(VUE).map(([n,v])=>[n,{...v,...PERSOS[id].montre?.[n as NomCoup]}])) as Record<NomCoup,Montre>;await o.charger([...GESTES,...PERSOS[id].gestes??[]])
      for(const n of Object.keys(COUPS) as NomCoup[]){
        const u=(await clip(CLIP(n),`/${id}/clips/`)).userData as {contact:number,frames:number,limb?:string,keys?:{f:number,label:string}[]},f=(re:RegExp)=>u.keys?.find(k=>re.test(k.label))?.f
        const C=u.contact,E=(n==='kick'?f(/^armé$/):undefined)??f(/lan|arm|charge/)??f(/descente/)??Math.round(C*.5),P=f(/^pas$/);R[n]={C,E:Math.min(E,C-1),P,V:f(/travers/),fin:u.frames-1}
        // Le membre qui frappe est écrit dans le geste.
        const m=/^(arm|leg)([LR])$/.exec(u.limb??'');if(m){const c=m[2]==='L'?'Left':'Right',v=vue[n];v.os=c+(m[1]==='arm'?'HandMiddle1':'ToeBase');v.pivot=c+(m[1]==='arm'?'Arm':'UpLeg')}
      }
      // Coup de pied de face : la jambe se détend tout droit, sa traînée est courte.
      if(vue.kick.os.startsWith('Right')&&vue.kick.trace)vue.kick.trace=[80,vue.kick.trace[1],vue.kick.trace[2]]
      o.aura.a.value.set(PERSOS[id].encre.aura[0]);o.aura.b.value.set(PERSOS[id].encre.aura[1]);const duree=async(g:string)=>Math.round((await clip(g,`/${id}/clips/`)).duration*60),finKo=await duree('ko'),finGarde=await duree('garde'),finCourse=await duree('run')
      const allonges=Object.fromEntries((Object.keys(COUPS) as NomCoup[]).map(n=>{
        const os=vue[n].os,c=os.startsWith('Left')?'Left':'Right',j=os.includes('Toe'),m=membre(c,j);o.poserPret(CLIP(n),R[n].C,false)
        const l:Allonge[]=[{m,dir:o.visee(m),angle:OUVERTURE[n],buste:1}]
        // Double paume : l'autre main accompagne si elle est au même endroit à l'impact.
        const a=membre(c==='Left'?'Right':'Left',j);if(!j&&o.lieu(a.fin).distanceTo(o.lieu(m.fin))<.35){l[0].buste=.3;l.push({m:a,dir:o.visee(a),angle:OUVERTURE[n],buste:0})}
        return [n,l]})) as Record<NomCoup,Allonge[]>
      if(!JUSTES[id]?.includes('airKick')){const [z,y]=JAMBE.airKick!,d=allonges.airKick[0].dir;d.set(d.x*.3,y,z).normalize()}
      const base=Object.fromEntries(Object.entries(allonges).map(([n,l])=>[n,l[0].dir.clone()])) as Record<NomCoup,T.Vector3>
      // La fiche : dégâts moyens, allure et vitesse du jab, distance du poing ou du pied le plus lointain.
      const st=PERSOS[id].style,l=(Object.keys(COUPS) as NomCoup[]).map(n=>({...COUPS[n],...st?.coups?.[n]})),note=(x:number,a:number,b:number)=>Math.max(1,Math.min(5,Math.round(1+4*(x-a)/(b-a))))
      const loin=Math.max(...(['cross','kick'] as const).map(n=>{o.poserPret(CLIP(n),R[n].C);for(const a of allonges[n])o.tendre(a.m,a.dir,a.angle,1,a.buste);o.root.updateMatrixWorld(true);return o.lieu(vue[n].os).z}))
      const fiche={force:note(l.reduce((t,k)=>t+k.degats,0)/l.length,60,150),vitesse:note((st?.allure??1)-.06*((st?.coups?.jab?.debut??COUPS.jab.debut)-COUPS.jab.debut),.65,1.15),allonge:note(loin,.6,1.5)};if(page.test)console.log('fiche',id,JSON.stringify(fiche),loin.toFixed(2),l.reduce((t,k)=>t+k.degats,0)/l.length)
      return {id,allonges,base,R,vue,finKo,finGarde,finCourse,o,fiche,double:couleurs==='B',cle:'',de:new Map(),depuis:0,fond:0} as Vue
    })());return p
  }
  const vues=[] as unknown as [Vue,Vue],recents=new Map<string,Vue>()
  const voile=new Voile();W.add(voile.o);let chauffe=false;const grenades=[new Grenade(RAYON),new Grenade(RAYON)];for(const g of grenades)W.add(g.o)
  const sortie=new Sortie(r,8,8),vitrine=new Vitrine(sc,sortie,voile);let w=8,h=8
  const etat=(o:Combattant)=>new Map([...o.os].map(([k,b])=>[k,b.quaternion.clone()]))
  const fondre=(v:Vue,k:number)=>{if(k>=1||!v.de.size)return;for(const [n,b] of v.o.os)b.quaternion.copy(v.de.get(n)!.clone().slerp(b.quaternion,k));v.o.root.updateMatrixWorld(true)}
  const plier=(o:Combattant,n:string,axe:T.Vector3,a:number)=>{const b=o.os.get(n)!,q=b.parent!.getWorldQuaternion(new T.Quaternion()),t=new T.Quaternion().setFromAxisAngle(axe,a);b.quaternion.premultiply(q.clone().invert().multiply(t).multiply(q));b.updateMatrixWorld(true)}
  /** Pied gauche devant : tournée vers la droite, la combattante montre sa poitrine ; vers la gauche, elle est vue en miroir. */
  const caler=(o:Combattant,x:number,y:number,face:number,angle=80)=>{const s=o.root,b=s.position.y;s.position.set(x,b+y,0);s.rotation.set(0,face*angle*rad,0);s.scale.x=face<0?-1:1;s.updateMatrixWorld(true)}

  /** Fait tourner tout le corps autour du bassin, vers l'avant si l'angle est positif. */
  const basculer=(o:Combattant,a:number,face:number)=>{if(!a)return;const c=o.lieu('Hips'),q=new T.Quaternion().setFromAxisAngle(Z,-a*face);o.root.position.sub(c).applyQuaternion(q).add(c);o.root.quaternion.premultiply(q);o.root.updateMatrixWorld(true)}

  /** Pose un coup, membre tendu à la force k. */
  const poserCoup=(v:Vue,n:NomCoup,im:number,sol:boolean,k=1)=>{v.o.poserPret(CLIP(n),im,sol);for(const a of v.allonges[n])v.o.tendre(a.m,a.dir,a.angle,k,a.buste,a.penche)}

  /** Un grand face à une petite vise plus bas : le poing arrive au visage, pas au-dessus de la tête. */
  const viser=(v:Vue,b:Vue)=>{
    b.o.poserPret('garde',0);const cible=b.o.lieu('Head').y-.01
    for(const n of ['jab','cross','hook'] as const){
      const a=v.allonges[n][0],bas=v.base[n];a.dir.copy(bas);a.penche=0
      for(let i=0;i<4;i++){poserCoup(v,n,v.R[n].C,true);const e=v.o.lieu(v.vue[n].os).y-cible;if(e<.015&&!i)break;if(!i)a.penche=Math.min(9,e*30);else{a.dir.y-=e/v.o.lieu(a.m.fin).distanceTo(v.o.lieu(a.m.haut));a.dir.normalize()}}
    }
  }

  // ── Portée de chaque coup : distance à laquelle le poing entre un peu dans le corps touché ──
  const mesurer=(v:Vue,b:Vue)=>{
    const A=v.o,B=b.o,T0=PERSOS[v.id].style?.coups,l={} as Record<NomCoup,number>
    for(const n of Object.keys(COUPS) as NomCoup[]){
      const c={...COUPS[n],...T0?.[n]};poserCoup(v,n,v.R[n].C,!c.air);caler(A,0,0,1,82);basculer(A,bascule(v.id,n),1);const p=A.lieu(v.vue[n].os);let f=-.08
      if(n==='uppercut'||n==='airUppercut'||n==='airSmash')B.poserPret('launch',5,false);else B.poserPret(c.reaction==='ventre'?'hit_ventre':'hit_haut',5);caler(B,0,0,-1);if(!c.air&&c.reaction!=='fauche'&&n!=='super'&&n!=='percee'&&!c.air){const s=B.surface(p.y);if(isFinite(s))f=s}else if(n==='super'||n==='percee')f=B.surface(1.0)
      l[n]=Math.max((PERSOS[v.id].corps??.33)+(PERSOS[b.id].corps??.33),p.x-f-.08*Math.min(1,c.fort))
    }
    return l
  }
  let portees=[] as unknown as [Record<NomCoup,number>,Record<NomCoup,number>]
  /** Où arrive chaque coup aérien sur un corps en vol : la poitrine, le ventre, le menton, la nuque. */
  const CIBLES:{[n in NomCoup]?:[string,string,number]}={airPunch:['airHit','Spine2',0],airKick:['airHit','Spine',.04],airUppercut:['launch','Hips',.12],airSmash:['airHit','Neck',0]}
  const ecarter=(v:Vue,b:Vue)=>{
    const l:Ecarts={};for(const n in CIBLES){const c=n as NomCoup,[g,os,plus]=CIBLES[c]!;poserCoup(v,c,v.R[c].C,false);caler(v.o,0,0,1,82);basculer(v.o,bascule(v.id,c),1);b.o.poserPret(g,5,false);caler(b.o,0,0,-1);l[c]=v.o.lieu(v.vue[c].os).y-b.o.lieu(os).y-plus}
    if(page.test)console.log('ecarts',v.id,b.id,JSON.stringify(l));return l
  }
  let ecarts=[{},{}] as [Ecarts,Ecarts]
  /** Met deux combattants dans la rue. Le même des deux côtés : celui d'en face porte ses autres couleurs. */
  const tenue=(c:Choix)=>c.double?'B':'A',plafond=telephone?4:6
  /** Au-delà du plafond, les combattants vus il y a le plus longtemps rendent leur mémoire. */
  const garder=(k:string,v:Vue)=>{recents.delete(k);recents.set(k,v);for(const [c,x] of recents){if(recents.size<=plafond)break;if(vues.includes(x)||vitrine.montres.some(m=>m?.o===x.o)||x===v)continue;recents.delete(c);prets.delete(c);x.o.liberer()}}
  const installer=async(ca:Choix,cb:Choix)=>{
    const a=ca.id,b=cb.id,[x,y]=await Promise.all([prendre(a,tenue(ca)),prendre(b,tenue(cb))]);for(const v of vues)v.o.root.removeFromParent()
    vues[0]=x;vues[1]=y;for(const v of vues){v.cle='';v.o.root.visible=true;W.add(v.o.root)}
    viser(x,y);viser(y,x);portees=[mesurer(x,y),mesurer(y,x)];ecarts=[ecarter(x,y),ecarter(y,x)]
    garder(a+tenue(ca),x);garder(b+tenue(cb),y);const nom=(c:Choix)=>c.double?PERSOS[c.id].double:PERSOS[c.id].nom;ecran.noms(nom(ca),nom(cb))
  }
  lobby.avance(.15);await installer(...lobby.choisis)
  lobby.avance(.5);await attendre()

  // ── Commandes ──
  const touches=new Set<string>(),CLAVIER:Record<string,Bouton>={ArrowLeft:'gauche',KeyA:'gauche',KeyQ:'gauche',ArrowRight:'droite',KeyD:'droite',ArrowUp:'haut',KeyW:'haut',KeyZ:'haut',ArrowDown:'bas',KeyS:'bas',KeyJ:'leger',KeyK:'lourd',KeyL:'special',Space:'dash',ShiftLeft:'dash'}
  addEventListener('keydown',e=>{if(lobby.ouvert)return;if(e.code==='Escape'){suspendre();return}if(CLAVIER[e.code]){e.preventDefault();if(!e.repeat)appuyer(CLAVIER[e.code]);touches.add(e.code)}});addEventListener('keyup',e=>touches.delete(e.code));addEventListener('blur',()=>touches.clear())
  // Chaque appui compte, même plus court qu'une image ou répété très vite : il attend ici son tour.
  const appuis=new Map<Bouton,number>(),appuyer=(b:Bouton)=>{if(lance&&!pause)appuis.set(b,Math.min(2,(appuis.get(b)??0)+1))};let tenu=rien()
  ecran.surTouche=appuyer
  const lire=():Commande=>{
    const c=manettes();for(const t of touches)c[CLAVIER[t]]=true;for(const b of ecran.touches)c[b]=true
    // Déjà enfoncé à l'image d'avant : on relâche une image pour que le nouvel appui se voie.
    for(const [b,k] of appuis){if(tenu[b])c[b]=false;else{c[b]=true;k>1?appuis.set(b,k-1):appuis.delete(b)}}
    return tenu=c
  }
  const manettes=():Commande=>{
    const c=rien()
    for(const g of navigator.getGamepads?.()??[]){if(!g)continue;const b=(i:number)=>!!g.buttons[i]?.pressed,[x=0,y=0]=g.axes;if(x<-.45||b(14))c.gauche=true;if(x>.45||b(15))c.droite=true;if(y<-.6||b(12)||b(0))c.haut=true;if(y>.5||b(13))c.bas=true;if(b(2))c.leger=true;if(b(3)||b(1))c.lourd=true;if(b(5)||b(7))c.special=true;if(b(4)||b(6))c.dash=true}
    return c
  }
  const styles=()=>vues.map(v=>PERSOS[v.id].style??{}) as [Style,Style]
  let duel=new Duel(portees,false,styles(),ecarts),ordi=new Ordinateur(1),pause=false,n=0,mode:'combat'|'entrainement'='combat',lance=false
  const nouveau=(m:'combat'|'entrainement',niveau:number)=>{mode=m;duel=new Duel(portees,m==='entrainement',styles(),ecarts);ordi=new Ordinateur(1,niveau);for(const f of fx)jeter(f.o);fx.length=0;trauma=0;choc=null;lance=true;pause=false;coupe=true;vitrine.fermer();appuis.clear();touches.clear();ecran.commencer(m);ecran.annonce(m==='entrainement'?'ENTRAÎNEMENT':'MANCHE 1',54);son.fait('manche')}
  // ── Le lobby : il montre les combattants dans la vitrine, puis rend la rue au combat ──
  const suspendre=()=>{if(lobby.ouvert||!lance||duel.phase==='fini')return;pause=true;ecran.montrer(true,false);lobby.pause()}
  const vitrineSeule=()=>{if(!lance)return;lance=false;pause=false;choc=null;trauma=0;for(const f of fx)jeter(f.o);fx.length=0;ecran.montrer(false);for(const v of vues){v.o.root.removeFromParent();v.cle=''}}
  const exposer=(v:Vue):Exposee=>({id:v.id,o:v.o,finGarde:v.finGarde,double:v.double}),demandes=[0,0]
  lobby.surPlan=(p,fondu)=>{vitrineSeule();vitrine.aller(p,fondu)}
  // Chaque combattant visé arrive dès qu'il est prêt ; s'il faut le charger, on attend que le curseur se pose.
  lobby.surVise=async(i,c)=>{
    const m=++demandes[i],k=c.id+tenue(c);if(!recents.has(k)){lobby.attend(i,c.id);vitrine.vider(i);await new Promise(r=>setTimeout(r,160));if(m!==demandes[i])return}
    const v=await prendre(c.id,tenue(c));garder(k,v);if(m!==demandes[i]||lance)return;vitrine.montrer(i,exposer(v));lobby.arrive(i)}
  lobby.surChoisi=(i,oui)=>vitrine.choisir(i,oui);lobby.surCote=i=>{vitrine.cote=i;if(!i){demandes[1]++;vitrine.vider(1);lobby.arrive(1)}};lobby.fiche=id=>recents.get(id+'A')?.fiche??recents.get(id+'B')?.fiche
  lobby.surPreparer=async(a,b)=>{demandes[0]++;demandes[1]++;await installer(a,b);vitrine.montrer(0,exposer(vues[0]));vitrine.montrer(1,exposer(vues[1]))}
  lobby.surCombat=(m,niveau)=>nouveau(m,niveau);lobby.surSon=()=>son.basculer();lobby.surPause=p=>{pause=p;if(!p){ecran.montrer(true);touches.clear();appuis.clear()}}
  lobby.bruit=b=>son.menu(b);ecran.surPause=suspendre

  // ── Effets en cours : chacun connaît son âge et disparaît tout seul ──
  type Effet={o:T.Object3D,maj:(a:number,k:T.Camera)=>void};const fx:{o:T.Object3D,n:number,vie:number,m:(a:number)=>void}[]=[]
  const suivre=(e:Effet,attente=0,vie=70)=>{W.add(e.o);e.maj(-1,K);fx.push({o:e.o,n:n+attente,vie,m:a=>e.maj(a,K)})}
  const jeter=(o:T.Object3D)=>{o.removeFromParent();o.traverse(x=>{const m=x as T.Mesh;if(m.geometry&&m.geometry!==plan)m.geometry.dispose();for(const k of [m.material].flat())k?.dispose?.();if((m as T.InstancedMesh).isInstancedMesh)(m as T.InstancedMesh).dispose()})}
  /** Dernier impact, pour la lumière, l'écran et la caméra. */
  /** Nouvelle manche : la caméra et les poses repartent sans transition. */
  let coupe=false
  let choc:{n:number,p:T.Vector3,fort:number,par:0|1,bloque:boolean,coup:NomCoup,attente:number}|null=null,trauma=0,graine=0
  const cam={x:0,y:1.12,h:2.78,o:1.2}

  /** Image du geste montrée par un coup, à l'image t des règles. */
  const imageCoup=(i:0|1,c:Combattante,gel:number)=>{
    const k=duel.coups[i][c.coup!],q=vues[i].R[c.coup!],{C,E,P,fin}=q,V=q.V??Math.min(fin,C+3),t=c.t,S=k.debut,p=P?k.pas:1
    if(t<S){const a=S-p,m=Math.max(2,Math.round(a*(c.coup==='super'?.45:.5)));return t<m?E*(1-(1-t/m)**2):t<a?E:P?mix(E,P,(t-a+1)/p):mix(E,C,.12)}
    if(c.touche&&gel>0)return C+(V-C)*.4*lisse(3,duel.gelTotal,duel.gelTotal-gel)
    const u=t-S,d=c.touche?(V-C)*.4:0,b=k.actif+k.retour,v=Math.min(b*.4,Math.max(2,(V-C-d)*1.0));if(k.air)return Math.min(fin,C+u*.7)
    return u<v?C+d+(V-C-d)*(u/v):Math.min(fin,mix(V,fin,Math.min(1,(u-v)/(b-v))))
  }
  /** Le membre se tend d'un coup à l'impact, reste tendu pendant l'arrêt et la traversée, puis se replie. */
  const allonge=(i:0|1,c:Combattante)=>{
    const k=duel.coups[i][c.coup!],u=c.t-k.debut;if(u<0)return JAMBE[c.coup!]?lisse(-4,0,u):0
    const tenu=c.coup==='super'?14:k.fort>.5?8:4;return 1-lisse(tenu,tenu+Math.min(12,k.actif+k.retour-tenu-2),u)
  }
  type Pose={clip:string,im:number,sol:boolean,y:number,fond:number,cle:string}
  /** Dernière image hors de la garde : la boucle repart toujours de sa première pose, celle d'où partent les coups. */
  const calme=[0,-17]
  const poseDe=(i:0|1,gel:number):Pose=>{
    const c=duel.c[i],t=c.t;if(c.etat!=='libre'||c.garde||c.marche)calme[i]=n;const b=(clip:string,im:number,fond=6,sol=true,y=c.y,cle=clip):Pose=>({clip,im,sol,y,fond,cle})
    switch(c.etat){
      // Un cycle de marche fait 16 images et 48 cm : la foulée suit la distance, les pieds ne glissent pas.
      case 'libre':return c.garde?b('guard',(n+i*13)%30,4):c.marche>0?b('walk',(c.pas/.48*16)%16,5):c.marche<0?b('back',(c.pas/.48*16)%16,5):n-poses[i]<6?b('jump',30+n-poses[i],2):n-basse[i]<8?b('crouch_out',n-basse[i],2):b('garde',(n-calme[i])%vues[i].finGarde,6)
      case 'accroupi':{
        // Elle ne redescend pas si elle sort d'un balayage : elle est déjà en bas.
        if(n-basse[i]>2)descente[i]=n;basse[i]=n;const d=n-descente[i]
        return c.garde?b('lowGuard',(n+i*9)%30,4):d<7?b('crouch_in',d,2):b('crouch',(d-7)%32,2)}
      case 'appel':return b('jump',t*1.2,3)
      case 'saut':return c.garde?b('guard',(n+i*13)%30,4,false):c.vrille<22?b('doubleJump',c.vrille*19/21,2,false):b('jump',mix(5,29,Math.min(1,Math.max(0,(SAUT-c.vy)/(2*SAUT)))),3,false)
      case 'dash air':return b('airDash',Math.min(13,1+t*.86),2,false)
      case 'dash':return b('dash',Math.min(16,t*1.7+1),2)
      // Course : la foulée suit la distance. Les clips avancent de 5 m par seconde, quelle que soit la longueur du cycle.
      case 'course':return b('run',(c.pas*12)%vues[i].finCourse,3)
      case 'bond':return b('backdash',Math.min(16,t),2,false)
      case 'coup':if(c.coup==='sweep')basse[i]=n
        return b(CLIP(c.coup!),imageCoup(i,c,gel),c.t<duel.coups[i][c.coup!].debut?3:0,!COUPS[c.coup!].air,c.y,c.coup!+'#'+debuts[i])
      case 'geste':{const g=c.geste!,k=GESTES_CHARGE[g],[L,F]=({lancer:[16,36],lancerAir:[11,21],declencher:[6,17]} as const)[g];return b(g,t<k.lache?L*t/k.lache:Math.min(F,L+(t-k.lache)*(F-L)/(k.fin-k.lache)),3,g!=='lancerAir')}
      // Les deux gestes de la prise sont écrits ensemble : même image pour les deux, à écart fixe.
      case 'prise':{const u=t-PRISE.debut-PRISE.actif;return b('prise',u<0?Math.min(6,6*t/PRISE.debut):6*(1-lisse(6,PRISE.retour-2,u)),3)}
      case 'tient':return b('prise',Math.min(61,6+t),2)
      case 'tenu':return b('priseSubi',Math.min(61,6+t),4,false,0)
      case 'touche':{const k=duel.coups[1-i][c.recu!],g=gel>0&&t===0,bas=n-basse[i]<5;if(bas)basse[i]=n
        return b(bas?'hit_low':k.reaction==='ventre'?'hit_ventre':'hit_haut',g?5:Math.min(28,5+t*(20/Math.max(16,k.etourdi))),0,true,c.y,'touche#'+debuts[i])}
      case 'bloque':{
        // Accroupie, elle bloque sans se relever.
        const bas=COUPS[c.recu!].hauteur==='bas'||n-basse[i]<5;if(bas)basse[i]=n
        return b(bas?'block_low':'block',gel>0&&t===0?3:Math.min(13,3+t*.8),0,true,c.y,'bloque#'+debuts[i])}
      case 'envol':{
        // Rebond après le marteau : elle reste sur le dos et décolle à peine.
        if(c.ecrase===2)return b('launch',27-6*Math.sin(Math.PI*Math.min(1,Math.max(0,(.087-c.vy)/.174))),2,false,c.y,'envol')
        // Touchée en l'air par un poing ou un pied : le corps se casse sur le coup avant de repartir sur le dos.
        if((c.recu==='airPunch'||c.recu==='airKick')&&c.y>.3&&t<18)return b('airHit',gel>0&&t===0?2+3*lisse(0,4,duel.gelTotal-gel):Math.min(19,5+t*.8),t?0:2,false,c.y,'casse#'+debuts[i])
        const leve=gel>0&&t===0&&c.recu==='uppercut'?.16*lisse(0,6,duel.gelTotal-gel):0
        const v=c.vy,im=gel>0&&t===0?(c.envols>1?9:4+2*lisse(0,4,duel.gelTotal-gel)):v>.05?mix(12,5,Math.min(1,(v-.05)/.08)):v>-.06?mix(17,12,(v+.06)/.11):Math.min(26,mix(17,26,Math.min(1,(-v-.06)/.08)));return b('launch',im,dernier[i]==='envol'&&(c.recu==='airPunch'||c.recu==='airKick')?6:2,false,c.y+leve,'envol')}
      case 'couche':if(pris[i])return b('launch',52,9,false,0,'pris');return b('launch',Math.min(52,27+t*1.25),0,false,0)
      case 'releve':return b('rise',Math.min(26,t*26/RELEVE),2)
      case 'ko':if(pris[i])return b('launch',52,9,false,0,'pris');if(gel>0&&t===0&&dernier[i]!=='envol')return b(COUPS[c.recu!].reaction==='ventre'?'hit_ventre':'hit_haut',5,0)
        return duel.phase==='ko'||duel.phase==='victoire'||duel.phase==='fini'?dernier[i]==='envol'||dernier[i]==='couche'?b('launch',Math.min(52,27+t),0,false,0):b('ko',Math.min(vues[i].finKo,t),2):b('ko',vues[i].finKo)
      case 'victoire':return b('win',t<110?t:40+(t-40)%70,12)
    }
  }
  const debuts=[0,0],/** Image de la dernière réception de saut. */poses=[-99,-99],/** Dernière image passée accroupie, et début de la descente. */basse=[-99,-99],descente=[-99,-99],/** Tenue dans une prise, ou couchée juste après. */pris=[false,false],dernier:[string,string]=['','']
  const lumiere0=sc.lumiere.position.clone()

  /** Traduit ce qui vient d'arriver en éclats, traînées, poussière et sons. */
  const reagir=()=>{
    for(const f of duel.faits){
      const m=duel.c[f.par],a=duel.c[1-f.par],g=++graine,qui=vues[f.par].id,N=PERSOS[qui].encre,cote=(m.x-cam.x)/4
      if(f.type==='reception')poses[f.par]=n
      if(f.type==='elan'){debuts[f.par]=n;const k=duel.coups[f.par][f.coup];son.elan(f.par,qui,f.coup,k.fort,k.debut-m.t,cote)}
      else if(f.type==='saut')son.fait('saut',cote,qui)
      else if(f.type==='releve')son.fait('releve',cote,qui)
      else if(f.type==='dash'||f.type==='bond'){suivre(new Biseau(V(m.x-(f.type==='dash'?.5:-.5)*m.face,0,.2),m.face*(f.type==='dash'?1:-1),1.5,g,18),2);son.fait(f.type,cote,qui)}
      else if(f.type==='reception'){suivre(new Bouffee(V(m.x,0,.15),4,.18,g,22,1));son.fait('reception',cote,qui)}
      else if(f.type==='super saut'){suivre(new Bouffee(V(m.x,0,.15),9,.3,g,30,1.9));suivre(new Onde(LEGER,.2,1.5,18,V(0,1,.0001),8,.10),0,24);fx[fx.length-1].o.position.set(m.x,.04,0);son.fait('super saut',cote,qui)}
      else if(f.type==='double saut'||f.type==='reprise'){suivre(new Onde(LEGER,.12,.95,16,V(-.25*(Math.sign(m.vx)||0),1,.35),8,.10),0,22);fx[fx.length-1].o.position.set(m.x,m.y+.1,.1);son.fait(f.type,cote,qui)}
      else if(f.type==='dash air'){suivre(new Onde(LEGER,.15,1.05,15,V(1,.05,.35),8,.11),0,22);fx[fx.length-1].o.position.set(m.x-.25*m.sensAir,m.y+.95,.05);son.fait('dash air',cote,qui)}
      else if(f.type==='mur'){const s=Math.sign(m.x),F=PERSOS[vues[1-f.par].id].encre;suivre(new Onde(F.gerbe,.2,1.8,22,V(1,0,.3),9,.12),0,30);fx[fx.length-1].o.position.set(m.x+.2*s,m.y+.9,0);suivre(new Gerbe(F.gerbe,30,V(m.x+.2*s,m.y+.9,.1),V(-s,.4),4,g,1));trauma=Math.max(trauma,.05);son.fait('mur',cote,qui)}
      else if(f.type==='chute'){suivre(new Bouffee(V(m.x,0,.2),9,.34,g,34,1.5));suivre(new Biseau(V(m.x-.5*m.face,0,.25),1,1.7,g,22));trauma=Math.max(trauma,.03);son.fait('chute',cote,qui)}
      else if(f.type==='lancer'){suivre(new Gerbe(ETINCELLE.gerbe,8,V(f.x,f.y,.15),V(m.face*.6,.5),2,g,.5));son.jouer('allume poing',{cote});son.jouer('souffle poing moyen',{cote})}
      else if(f.type==='prise'){son.jouer('souffle poing lourd',{cote});suivre(new Bouffee(V(m.x-.3*m.face,0,.15),4,.2,g,22,1.2))}
      else if(f.type==='saisie'){const e=new Fourche(.8,m.face>0?0:Math.PI,LEGERE,8,...N.lame);e.o.position.set(m.x+.62*m.face,1.2,.35);suivre(e,0,16);son.jouer('garde poing lourde',{cote,ton:.85})}
      else if(f.type==='dechope'){const x=(m.x+a.x)/2,e=new Fourche(1.3,Math.PI/2,FRANCHE,10,...GARDEE);e.o.position.set(x,1.15,.3);suivre(e,0,20);suivre(new Gerbe(LEGER,16,V(x,1.15,.3),V(0,1),3,g,.8),0,40);debuts[0]=debuts[1]=n;ecran.annonce('DÉGAGÉ',34);son.jouer('garde poing lourde',{cote,ton:1.2})}
      else if(f.type==='ecrase'){
        const p=V(f.x,.25,.3),e=new Fourche(2.2,Math.PI/2,GRANDE,12,...N.lame);e.o.position.copy(p);suivre(e,0,22)
        suivre(new Onde(N.gerbe,.3,2.8,28,V(0,1,.0001),9,.12),0,34);fx[fx.length-1].o.position.set(f.x,.04,0)
        suivre(new Bouffee(V(f.x,0,.25),16,.5,g,46,2.6));suivre(new Gerbe(N.gerbe,60,p,V(.1*m.face,1),5,g,1),0,60);suivre(new Biseau(V(f.x+.7*m.face,0,.25),-m.face,2.2,g,24));suivre(new Biseau(V(f.x-.7*m.face,0,.25),m.face,2.2,g+1,24))
        trauma=Math.max(trauma,.10);choc={n,p,fort:1,par:f.par,bloque:false,coup:'uppercut',attente:0};son.fait('marteau',cote);son.jouer('coup poing special',{cote})
        if(f.ko){ecran.annonce('K.O.',110);son.fait('ko')}
      }
      else if(f.type==='pose'){suivre(new Bouffee(V(f.x,0,.1),4,.14,g,20,1));son.fait('reception',(f.x-cam.x)/4)}
      else if(f.type==='eteinte')suivre(new Bouffee(V(f.x,f.y,.15),5,.16,g,24,1))
      else if(f.type==='renvoi'){const e=new Fourche(1.1,Math.PI/2,FRANCHE,9,...PERSOS[vues[1-f.par].id].encre.lame);e.o.position.set(f.x,f.y,.2);suivre(e,0,20);son.jouer('coup poing moyen',{cote:(f.x-cam.x)/4})}
      else if(f.type==='souffle'){
        // Celle qui explose peut être une charge renvoyée : le feu garde les couleurs de l'artificière.
        const F=ETINCELLE,p=V(f.x,Math.max(.25,f.y),.2),d=duel.c[1-f.par],lieu=(f.x-cam.x)/4
        if(f.touche)debuts[1-f.par]=n
        if(f.boum){
          suivre(new Boule(F.gerbe,p.clone().setY(p.y+.35),1.2,26,g),0,28);const e=new Fourche(2.3,Math.PI/2,GRANDE,10,...F.lame);e.o.position.copy(p).setY(p.y+.4);suivre(e,0,18)
          suivre(new Gerbe(F.gerbe,46,p.clone().setY(p.y+.2),V(0,1),5.5,g,1.2),0,60);if(f.y<.6){suivre(new Onde(F.gerbe,.3,2.3,24,V(0,1,.0001),9,.12),0,30);fx[fx.length-1].o.position.set(f.x,.04,0);suivre(new Bouffee(V(f.x,0,.25),11,.42,g,44,2.2,'#d6e6de','#5d9a9c','#23545c'),2)}
          trauma=Math.max(trauma,.07);son.jouer('explosion poing',{cote:lieu,vol:.8})
        }else if(f.touche){const e=new Fourche(.8,f.par===0?.1:Math.PI-.1,LEGERE,9,...F.lame);e.o.position.copy(p);suivre(e,1,20);suivre(new Gerbe(F.gerbe,12,p,V(-Math.sign(d.x-f.x)*.3,.6),2.4,g,.7));son.jouer('coup poing leger',{cote:lieu})}
        if(f.bloque)son.garde(f.par,qui,f.boum?.8:.3,lieu)
        if(f.touche)choc={n,p:p.clone(),fort:(f.boum?.95:.3)*(f.bloque?.4:1),par:f.par,bloque:f.bloque,coup:'kick',attente:1}
        if(f.ko){ecran.annonce('K.O.',110);son.fait('ko')}
      }
      else if(f.type==='marteau'){const F=PERSOS[vues[1-f.par].id].encre;suivre(new Onde(F.gerbe,.3,2.6,26,V(0,1,.0001),9,.12),0,34);fx[fx.length-1].o.position.set(m.x,.04,0);suivre(new Bouffee(V(m.x,0,.25),14,.5,g,44,2.4));suivre(new Gerbe(F.gerbe,60,V(m.x,.1,.1),V(-.2*m.face,1),5,g,1));suivre(new Biseau(V(m.x+.8*m.face,0,.25),-m.face,2.4,g,24));trauma=Math.max(trauma,.07);son.fait('marteau',cote)}
      else if(f.type==='gros plan'){suivre(new Onde(N.gerbe,.3,1.9,24,V(0,1,.0001),8,.12),0,30);fx[fx.length-1].o.position.set(m.x,.04,0);suivre(new Bouffee(V(m.x,0,.1),9,.3,g,34,1.6));son.charge(f.par,qui,cote)}
      else if(f.type==='combat'){ecran.annonce('COMBAT !',32);son.fait('combat')}
      else if(f.type==='manche'){ecran.annonce('MANCHE '+duel.manche,44);son.fait('manche');coupe=true;choc=null}
      else if(f.type==='temps'){ecran.annonce('TEMPS ÉCOULÉ',110);son.fait('temps')}
      else if(f.type==='fin'){ecran.montrer(false);lobby.fin(f.par===0);son.fait(f.par===0?'gagne':'perdu')}
      else if(f.type==='impact'){
        const k=duel.coups[f.par][f.coup],v=vues[f.par],u=v.vue[f.coup],at=f.bloque?1:u.attente;debuts[1-f.par]=n
        // Pose exacte de l'impact : c'est elle qui donne le point touché et la traînée.
        poserCoup(v,f.coup,v.R[f.coup].C,!k.air);caler(v.o,m.x,m.y,m.face,82);basculer(v.o,bascule(v.id,f.coup),m.face);const p=v.o.lieu(u.os),o=v.o.lieu(u.pivot),ang=m.face>0?u.angle:Math.PI-u.angle,sens=V(Math.cos(ang),Math.sin(ang))
        if(f.coup==='super'||f.coup==='percee')p.y=Math.max(p.y,1.0);// Un grand face à une petite : l'éclat reste à hauteur du corps touché.
        else if(f.coup!=='uppercut'&&a.y<=0&&!k.air)p.y=Math.min(p.y,vues[1-f.par].o.lieu('Head').y+.04)
        p.addScaledVector(sens,.10);p.z+=.15
        if(f.bloque){const e=new Fourche(.55+k.fort*.35,ang,LEGERE,8,...GARDEE);e.o.position.copy(p);suivre(e,at,20);suivre(new Gerbe(LEGER,5,p,sens,2,g,.35),at,40);son.garde(f.par,qui,k.fort,(a.x-cam.x)/4)}
        else{
          const e=new Fourche(u.taille,ang,u.lames,k.fort>=1?14:k.fort>.5?11:9,...N.lame);e.o.position.copy(p);suivre(e,at,24);suivre(new Gerbe(N.gerbe,Math.round(5+k.fort*22),p,sens,2+k.fort*2.4,g*17+5,.35),at,60)
          if(k.fort>.5)suivre(new Biseau(V(m.x-.75*m.face,0,.25),m.face,1.7,g,20))
          if(k.fort>=1)suivre(new Bouffee(V(a.x,0,.15),6,.26,g,30),at)
          son.coup(f.par,qui,f.coup,k.fort,k.gel,m.combo,(a.x-cam.x)/4)
        }
        if(u.trace){const [ouv,axe0,part]=u.trace,axe=axe0.clone().normalize();if(m.face<0)axe.set(axe.x,-axe.y,-axe.z);const b=v.o.lieu(u.os).sub(o),ch=Array.from({length:15},(_,i)=>b.clone().applyAxisAngle(axe,-ouv*rad*(1-i/14)).add(o));suivre(new Croissant(ch,o,part,k.gel-2,8,g,...N.arc),0,k.gel+14)}
        if(f.coup==='super'&&!f.bloque){const a0=k.marteau?-1.1:.05,e=new Fourche(2.8,m.face>0?a0:Math.PI-a0,GRANDE,12,...N.lame);e.o.position.set(p.x,1.1,.05);suivre(e,k.gel,24);suivre(new Gerbe(N.gerbe,110,p.clone().setY(1.1),k.marteau?V(.3*m.face,1):V(m.face,.1),7,g,1),k.gel,70);if(!k.marteau){suivre(new Bouffee(V(p.x+.5*m.face,0,.2),12,.42,g,46,2.6),k.gel+1);suivre(new Bouffee(V(p.x+1.9*m.face,0,.1),10,.46,g+1,46,2.2),k.gel+4)}}
        choc={n,p,fort:f.bloque?k.fort*.3:k.fort,par:f.par,bloque:f.bloque,coup:f.coup,attente:at}
        if(f.ko){ecran.annonce('K.O.',110);son.fait('ko')}
      }
    }
    dernier[0]=duel.c[0].etat==='ko'?dernier[0]:duel.c[0].etat;dernier[1]=duel.c[1].etat==='ko'?dernier[1]:duel.c[1].etat
  }

  const peindre=(pasFaits:number)=>{
    if(coupe)for(const v of vues)v.cle=''
    const gel=duel.gel,plan=duel.plan>0,ap0=GROS_PLAN-duel.plan,q=duel.auteur
    for(const i of [0,1] as const){
      const c=duel.c[i],v=vues[i],p=poseDe(i,gel);if(p.cle!==v.cle){v.de=v.cle?etat(v.o):new Map();if(!v.cle)v.o.secouer(0);v.cle=p.cle;v.depuis=n;v.fond=p.fond}
      if(c.etat==='coup')poserCoup(v,c.coup!,p.im,p.sol,allonge(i,c));else v.o.poserPret(p.clip,p.im,p.sol);const a=n-v.depuis+1;if(v.fond&&a<v.fond)fondre(v,a/v.fond)
      const frappe=c.etat==='coup',ang=plan&&i===q?mix(22,34,lisse(0,GROS_PLAN,ap0)):frappe?82:80;let x=c.x
      // Pendant l'arrêt, le corps touché vibre et glisse un peu sous le coup.
      if(choc&&choc.par!==i&&gel>0&&c.t===0){const e=duel.gelTotal-gel;x+=duel.c[choc.par].face*(.08*Math.min(1,.4+choc.fort)*lisse(0,duel.gelTotal,e)+(e%2?.012:-.012)*choc.fort*(1-e/duel.gelTotal))}
      caler(v.o,x,p.sol||p.clip!=='launch'?p.y:Math.max(0,p.y),c.face,ang)
      // Double saut : un tour complet, groupé. Course en l'air et coups aériens : le corps entier plonge ou se cambre.
      if(c.etat==='saut'&&c.vrille<22)basculer(v.o,2*Math.PI*lisse(0,21,c.vrille),Math.sign(c.vx)||c.face)
      // Course : le buste part devant les hanches, la tête reste sur l'adversaire.
      else if(c.etat==='course'){const e=PENCHE*lisse(0,7,c.t);for(const [o,k] of [['Spine',-.4],['Spine1',-.35],['Spine2',-.25],['Neck',.3],['Head',.25]] as const)plier(v.o,o,Z,k*e*c.face)}
      else if(c.etat==='dash air')basculer(v.o,.38*lisse(0,3,c.t)*(1-.6*lisse(10,14,c.t)),c.sensAir)
      else if(c.etat==='coup'&&bascule(v.id,c.coup!)){const k=duel.coups[i][c.coup!];basculer(v.o,bascule(v.id,c.coup!)*(lisse(k.debut*.3,k.debut,c.t)-lisse(k.debut+k.actif+2,k.debut+k.actif+k.retour,c.t)),c.face)}
      if(c.etat==='touche'){const k=duel.coups[1-i][c.recu!],f=Math.exp(-Math.max(0,c.t-1)/9)*(k.reaction==='ventre'?.25:.55+k.fort*.6),s=-c.face;if(k.reaction==='ventre')for(const [o,a] of [['Spine',.42],['Spine1',.40],['Spine2',.26],['Neck',.25],['Head',.22]] as const)plier(v.o,o,Z,a*f*s);else{for(const [o,a] of [['Spine',-.12],['Spine1',-.15],['Spine2',-.15],['Neck',-.20],['Head',-.28]] as const)plier(v.o,o,Z,a*f*s);plier(v.o,'Head',Y,(c.recu==='cross'?-.5:c.recu==='hook'?.75:.2)*f*s)}}
      if(plan&&i===q){plier(v.o,'Neck',Y,-.12*c.face);plier(v.o,'Head',Y,-.24*c.face)}
      v.o.secouer(pasFaits?(gel>0?1/240:plan?1/90:pasFaits/60):1/240);v.o.root.visible=!plan||i===q;v.o.finesse(plan||cam.h<2.2)
      const s=c.etat==='coup'&&c.coup==='super'&&!(c.touche&&c.t>COUPS.super.debut)?plan?1:lisse(4,CHARGE,c.t):c.coup==='percee'&&c.etat==='coup'&&c.t<=COUPS.percee.debut?.55*lisse(0,6,c.t):0;v.o.flammes(s,n,plan?.016:.03)
    }
    // ── Lumière et encres d'impact ──
    const age=choc?n-choc.n:999,ae=choc?age-choc.attente:-1,gros=!!choc&&choc.fort>=1&&gel>0
    if(choc){const f=choc.fort;eclair.force.value=Math.max(ae>=0?Math.exp(-ae/5)*(.9+f*1.1)*(choc.bloque?.4:1):0,plan?1.1+.3*Math.sin(n*.7):0);eclair.lieu.value.copy(choc.p).add(V(.05,0,.3))}else eclair.force.value=plan?1.1+.3*Math.sin(n*.7):0
    if(plan)eclair.lieu.value.set(duel.c[q].x+.5*duel.c[q].face,1.05,.55);const N=PERSOS[vues[plan?q:choc?.par??0].id].encre;eclair.teinte.value.set(choc?.bloque&&!plan?'#6ab4ff':N.lueur);sortie.u.encreA.value.set(N.impact)
    for(const i of [0,1] as const){const o=vues[i].o,v=choc&&choc.par!==i;o.u.electro.value=gros?choc!.fort>1?v?1:.55:v&&age<9?1:0:0;o.u.blanc.value=v&&!choc!.bloque&&age===choc!.attente&&choc!.fort>.5?.28:0;o.u.flash.value.set('#fff3cf');N.corps.forEach((c,k)=>o.u[(['e0','e1','e2','e3'] as const)[k]].value.set(c))}
    const finGel=choc?n-choc.n-duel.gelTotal:0
    voile.u.k.value=choc&&choc.fort>=1?(choc.fort>1?.62:.40)*(gros?1:Math.exp(-Math.max(0,finGel)/6)):0;voile.u.plein.value=plan?1:0;{const z=PERSOS[vues[plan?q:choc?.par??0].id].voile;voile.u.c.value.set(z[0]);voile.u.d.value.set(z[1])}voile.u.g.value=Math.floor(n/3)%5
    // ── Caméra ──
    const [a,b]=duel.c,as=w/h,d=Math.abs(a.x-b.x),porte=(c:Combattante)=>c.etat==='tenu'?.75*lisse(2,14,c.t)*(1-lisse(24,34,c.t)):c.y,haut=Math.max(porte(a),porte(b)),but={x:(a.x+b.x)/2,y:0,h:Math.max(2.78,(d+1.7)/as*1.0),o:1.2};but.h+=.22*lisse(.15,.9,haut);but.y=but.h*.403+.30*lisse(.15,.9,haut)
    // Combat en l'air : la caméra monte avec les corps, et recule assez pour garder le plus bas des deux dans l'image.
    const bas=Math.min(a.y,b.y),monte=Math.max(...[a,b].map(c=>c.y+Math.max(0,c.vy)*(c.y>0?7:0)));if(monte>.6){const e=lisse(.6,1.5,monte),t=monte+2.6,p=Math.max(-.32,bas-.75),H=Math.min(5.5,Math.max(but.h,t-p));but.y=mix(but.y,t-H/2,e);but.h=mix(but.h,H,e)}
    let vit=haut>.3?.17:.12;const g=duel.gagnant
    if((duel.phase==='victoire'||duel.phase==='fini')&&g!==null){const e=lisse(4,40,duel.phase==='fini'?99:duel.age),t=vues[g].o.lieu('Head'),[vh,vy]=PERSOS[vues[g].id].victoire;but.x=mix(but.x,t.x,e);but.h=mix(but.h,as<1?1.5:vh,e);but.y=mix(but.y,t.y+vy,e);but.o=mix(1.2,1.38,e);vit=.10}
    else{const l=Math.max(0,5.9-but.h*as/2);but.x=Math.max(-l,Math.min(l,but.x))}
    if(pasFaits&&!plan){const k=coupe?1:1-(1-vit)**pasFaits;coupe=false;for(const z of ['x','y','h','o'] as const)cam[z]=mix(cam[z],but[z],k)}
    const sec=(choc&&!choc.bloque&&ae>=0&&choc.fort>=.6?.016*choc.fort*Math.exp(-ae/4):0);trauma*=.86**pasFaits
    if(plan){const e=lisse(0,GROS_PLAN,ap0),t=vues[q].o.lieu('Head'),s=duel.c[q].face,[z,dx,dy]=PERSOS[vues[q].id].plan??[1,.17,1],l=(as<1?1.5:1)*z;sc.viser(as,t.x+dx*s,t.y+mix(-.15,-.06,e)*dy,mix(1.28,.96,e)*l,mix(1,1.12,e));K.rotateZ(-.07*s)}
    else sc.viser(as,cam.x+Math.sin(ae*2.7)*sec,cam.y+Math.cos(ae*3.4)*sec-trauma*Math.cos(n*2.2),cam.h,cam.o)
    K.updateMatrixWorld(true);sc.lumiere.position.copy(lumiere0).x+=cam.x;sc.lumiere.target.position.x=cam.x;sc.lumiere.target.updateMatrixWorld()
    for(let i=fx.length-1;i>=0;i--){const f=fx[i],a=n-f.n;if(a>f.vie){jeter(f.o);fx.splice(i,1);continue}f.m(a);if(plan)f.o.visible=false}
    // ── Charges : dans la main avant le lancer, puis en vol ou au sol ──
    for(const i of [0,1] as const){
      const g=grenades[i],c=duel.c[i],ch=duel.charges.find(k=>k.par===i);g.o.visible=false;if(chauffe){g.poser(V(0,1,0),1,0,10,K);continue}if(plan)continue
      if(ch)g.poser(V(ch.x,ch.y+.03,.12),n,ch.sol?.35:-ch.t*.32*Math.sign(ch.vx||1),ch.sol?ch.feu>0?ch.feu:MECHE-ch.t:null,K)
      else if(c.etat==='geste'&&c.geste!=='declencher'&&c.t<GESTES_CHARGE[c.geste!].lache)g.poser(vues[i].o.lieu('RightHandMiddle1').add(V(0,.05,.06)),n,-.4*c.face,null,K,.115)
    }
    // ── Dernière passe ──
    const u=sortie.u,P=(choc?.p??V(0,1)).clone().project(K);u.centre.value.set(P.x*.5+.5,P.y*.5+.5);u.graine.value=Math.floor(n/2)%7
    const sup=!!choc&&choc.fort>1;u.lignes.value=sup?(gel>0?.6:.6*Math.exp(-Math.max(0,finGel)/12)):0;u.flou.value=choc&&choc.fort>=1&&ae>=0?.07*Math.exp(-ae/4):0
    u.impact.value=sup&&!plan?finGel>=-2&&finGel<0?1:finGel>=0&&finGel<2?2:0:0;u.blanc.value=plan?(ap0<5?.8*(1-ap0/5):0):0
    let j=0;for(const v of vues)for(const m of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const p=v.o.lieu(m);p.y=Math.max(0,p.y-(m.endsWith('Foot')?.13:.05));sc.pieds.value[j++].copy(p)}
    sortie.dessiner(W,K)
  }
  /** Taille de l'image dessinée, plafonnée : au-delà, la mémoire de la carte part en fumée pour un gain invisible. */
  /** Du plus beau au plus léger : pixels, lissage des bords, carte d'ombre. */
  const NIVEAUX=[[2.07e6,4,2048],[1.45e6,4,2048],[.95e6,2,1024],[.62e6,0,1024]] as const
  const ajuster=()=>{const e=Math.min(devicePixelRatio||1,telephone?1.25:1.5,Math.sqrt(NIVEAUX[niveau][0]/Math.max(1,innerWidth*innerHeight)));w=Math.max(2,Math.round(innerWidth*e));h=Math.max(2,Math.round(innerHeight*e));r.setSize(w,h,false);sortie.tailler(w,h,NIVEAUX[niveau][1]);const o=sc.lumiere.shadow,c=NIVEAUX[niveau][2];if(o.mapSize.x!==c){o.mapSize.set(c,c);o.map?.dispose();o.map=null}}
  let niveau=telephone?2:0;ajuster();let minuteur=0;addEventListener('resize',()=>{clearTimeout(minuteur);minuteur=window.setTimeout(ajuster,150)})
  // La carte graphique peut décrocher (mémoire pleine, pilote relancé) : on met en pause, on allège, et on repart.
  let perdu=false
  r.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();perdu=true;ecran.panne(true)})
  r.domElement.addEventListener('webglcontextrestored',()=>{perdu=false;niveau=Math.min(3,niveau+1);setTimeout(()=>{ajuster();ecran.panne(false)},50)})
  const tic=(cmd:Commande,cmd2:Commande)=>{n++;duel.pas([cmd,cmd2]);for(const i of [0,1] as const){const e=duel.c[i].etat;pris[i]=e==='tenu'||pris[i]&&(e==='couche'||e==='ko')}reagir();for(const [i,k] of son.suivre(duel,[vues[0].id,vues[1].id],JAUGE,cam.x,vues.map(v=>v.finCourse/24)))if(duel.gel===0)suivre(new Bouffee(V(duel.c[i].x-.12*duel.c[i].face,0,.12),3,.13,k*7+i,20,1),0,24);ecran.jouer(duel,VIE,JAUGE)}

  // Tout est dessiné une fois avant de commencer : pas d'à-coup au premier impact.
  {const p=V(0,1,0);for(const e of [new Fourche(1,0,GRANDE,9,...FEU.lame),new Gerbe(FEU.gerbe,4,p,V(1,0),2,1),new Bouffee(p,3,.2,1),new Biseau(p,1,1,1,20),new Boule(ETINCELLE.gerbe,p,1,8,1),new Onde(FEU.gerbe,.3,1,20,V(0,1,.0001),1,.12),new Croissant([p,V(1,1),V(1,2)],p,.4,5,8,1,...FEU.arc)])suivre(e,0,3);for(const v of vues)v.o.flammes(1,0);n=1;chauffe=true;peindre(1);chauffe=false;
    // Gardés sans être montrés : tant qu'un exemplaire de chaque effet existe, la carte graphique ne recompile rien pendant le combat.
    for(const f of fx)f.o.removeFromParent();fx.length=0}
  vitrine.montrer(0,exposer(vues[0]));vitrine.montrer(1,exposer(vues[1]));vitrine.aller('titre');vitrine.peindre(w/h,1)
  // Banc d'essai : on dessine pour de bon quelques images et on descend jusqu'à tenir 60 images par seconde, avec de la marge.
  const gl=r.getContext() as WebGL2RenderingContext,un=new Uint8Array(4),attendreCarte=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,un)
  const chrono=()=>{peindre(1);attendreCarte();const t=performance.now();for(let i=0;i<4;i++)peindre(1);attendreCarte();return (performance.now()-t)/4}
  let cout=0;if(!page.test)for(;;){cout=chrono();if(cout<10||niveau===3)break;niveau++;ajuster();await attendre()}
  const info=gl.getExtension('WEBGL_debug_renderer_info'),puce=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)),logiciel=/swiftshader|llvmpipe|basic render|software/i.test(puce)
  const etatCarte=(ips?:number)=>lobby.carte(`${puce.replace(/^ANGLE \((.*)\)$/,'$1').replace(/ Direct3D.*$/,'').replace(/\(0x[^)]*\)/g,'').trim()} · ${ips?ips+' images par seconde':cout.toFixed(1)+' ms par image'} · dessin ${['complet','allégé','léger','minimal'][niveau]}`,logiciel);etatCarte()
  // Les autres combattants arrivent avant l'entrée : la sélection n'attend plus rien, tant que la mémoire suffit.
  if(!page.test)for(const [i,p] of page.persos.slice(0,plafond).entries()){lobby.avance(.6+.4*i/page.persos.length);await attendre();const k=p+'A';if(!recents.has(k))garder(k,await prendre(p,'A'))}
  vitrine.montrer(0,exposer(vues[0]));lobby.accueillir()
  let avant=performance.now(),reste=0,lents=0,mesures=0,debutMesure=avant
  const image=(t:number)=>{
    requestAnimationFrame(image);if(perdu){avant=t;return}const dt=Math.min(100,t-avant);avant=t
    // Sur une machine trop lente, l'image baisse de définition plutôt que de ralentir le combat.
    if(lance&&!pause&&dt<100){if(!mesures)debutMesure=t-dt;mesures++;if(dt>21)lents++;if(mesures>=90){if(lents>40&&niveau<3){niveau++;ajuster()}etatCarte(Math.round(mesures*1000/(t-debutMesure)));mesures=lents=0}}else mesures=lents=0
    lobby.manette(t);if(!lance){n++;vitrine.peindre(w/h,Math.min(4,dt*.06));return}if(pause)return
    for(const g of navigator.getGamepads?.()??[])if(g?.buttons[9]?.pressed&&!lobby.ouvert&&duel.age>20){suspendre();return}
    // Un écran à 60, 120 ou 30 images par seconde n'est jamais tout à fait régulier : on arrondit, sinon le combat saute ou répète une image.
    let f=dt*.06;for(const m of [.5,1,2,3])if(Math.abs(f-m)<m*.12)f=m;reste+=f;let k=0;while(reste>=1&&k<6){reste--;k++;tic(lire(),mode==='entrainement'?rien():ordi.jouer(duel))}if(reste>6)reste=0;if(k)peindre(k)
  }
  if(page.test)Object.assign(window,{essai:{lobby,vitrine,montrerVitrine:(k:number)=>vitrine.peindre(w/h,k),portrait:async(id:Id,g:number,vide:boolean)=>{const v=await prendre(id,'A');for(const x of vues)x.o.root.visible=false;vitrine.portrait(exposer(v),g,vide,w/h)},nouveau,installer,vues:()=>vues,poserCoup,tic,peindre,lire,rien,duel:()=>duel,ordi:()=>ordi,portees:()=>portees,effets:()=>fx.length,son,infos:()=>r.info.memory,compter:()=>n,ecranX:(x:number)=>V(x,1).project(K).x},pret:true});else requestAnimationFrame(image)
}
demarrer().catch(e=>{document.body.insertAdjacentHTML('beforeend',`<p style="position:fixed;inset:40% 10%;color:#fff;font:18px sans-serif">Le jeu n'a pas pu démarrer : ${String(e?.message??e)}</p>`);throw e})
