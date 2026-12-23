// Joue les sons du combat. Ils sont tous calculés une fois au chargement (sons.ts), dans un ouvrier à part :
// pendant le combat, il ne reste qu'à lire de la mémoire. Aucun fichier à charger.
import {SR,PASSAGE,catalogue,type Matiere,type Poids,type Elan} from './sons'
import type {Duel,NomCoup} from './duel'

/** Ce qu'on entend chez chacun : ce qui frappe, et le poids de ses pas. Un combattant absent d'ici frappe à mains nues. */
const VOIX:Record<string,{matiere:Matiere,poids:Poids}>={bagarreuse:{matiere:'poing',poids:'normal'},boxeur:{matiere:'gant',poids:'normal'},ninja:{matiere:'glace',poids:'vif'},colosse:{matiere:'metal',poids:'lourd'},artificiere:{matiere:'poing',poids:'normal'},lutteur:{matiere:'poing',poids:'lourd'}}
const voix=(id:string)=>VOIX[id]??{matiere:'poing',poids:'normal'}
/** Son des menus. */
export type Menu='bouge'|'valide'|'retour'|'choisi'|'versus'|'titre'
type Option={vol?:number,/** Position à l'écran, -1 à gauche, 1 à droite. */cote?:number,ton?:number,/** En secondes. */retard?:number}
type Voie={g:GainNode,s:AudioBufferSourceNode,fin:number}
const VOLUME=.62,VOIES=28

export class Son {
  private c?:AudioContext;private sortie!:GainNode;muet=false
  private sons=new Map<string,AudioBuffer[]>();private dernier=new Map<string,[number,number]>();private voies:Voie[]=[]
  private elans:[Voie?,Voie?]=[];private foulee=[0,0];private pleine=[false,false]
  constructor(){this.preparer();for(const e of ['pointerdown','keydown'])addEventListener(e,()=>this.reveiller(),true)}

  private ranger(nom:string,i:number,g:Float32Array,d:Float32Array){const b=new AudioBuffer({length:g.length,numberOfChannels:2,sampleRate:SR});b.copyToChannel(g as Float32Array<ArrayBuffer>,0);b.copyToChannel(d as Float32Array<ArrayBuffer>,1);const l=this.sons.get(nom)??[];l[i]=b;this.sons.set(nom,l)}
  private preparer(){
    const code=(window as unknown as {page?:{sons?:string}}).page?.sons
    // Sans ouvrier (page de développement, navigateur qui le refuse) : un son à la fois, entre deux images.
    let secours=false;const seul=()=>{if(secours)return;secours=true;const L=Object.entries(catalogue()).flatMap(([n,l])=>l.map((f,i)=>({n,i,f}))).sort((a,b)=>a.i-b.i),un=()=>{let x=L.shift();while(x&&this.sons.get(x.n)?.[x.i])x=L.shift();if(!x)return;this.ranger(x.n,x.i,...x.f());setTimeout(un,30)};un()}
    if(!code)return seul()
    try{const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),o=new Worker(u);o.onmessage=e=>this.ranger(...(e.data as [string,number,Float32Array,Float32Array]));o.onerror=()=>{o.terminate();seul()}}catch{seul()}
  }
  /** Le navigateur n'autorise le son qu'après un premier geste du joueur. */
  reveiller(){
    if(this.c){if(this.c.state!=='running')void this.c.resume();return}
    const c=this.c=new AudioContext({latencyHint:'interactive'}),k=c.createDynamicsCompressor();k.threshold.value=-9;k.knee.value=6;k.ratio.value=9;k.attack.value=.002;k.release.value=.09
    this.sortie=c.createGain();this.sortie.gain.value=this.muet?0:VOLUME;this.sortie.connect(k).connect(c.destination)
  }
  basculer(){this.muet=!this.muet;if(this.c)this.sortie.gain.value=this.muet?0:VOLUME;return this.muet}

  /** Joue une variante au hasard, jamais la même deux fois de suite, à peine plus haute ou plus basse. */
  jouer(nom:string,o:Option={}):Voie|undefined{
    const c=this.c,l=this.sons.get(nom)?.filter(Boolean);if(!c||c.state!=='running'||this.muet||!l?.length)return
    const t=c.currentTime,[i0,t0]=this.dernier.get(nom)??[-1,-9];if(t-t0<.03&&!o.retard)return
    let i=Math.floor(Math.random()*l.length);if(i===i0)i=(i+1)%l.length;this.dernier.set(nom,[i,t])
    const s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner(),r=t+(o.retard??0);s.buffer=l[i];s.playbackRate.value=(o.ton??1)*(.975+Math.random()*.05);g.gain.value=o.vol??1;p.pan.value=Math.max(-.7,Math.min(.7,o.cote??0));s.connect(g).connect(p).connect(this.sortie);s.start(r)
    const v:Voie={g,s,fin:r+l[i].duration/s.playbackRate.value};s.onended=()=>p.disconnect()
    this.voies=this.voies.filter(x=>x.fin>t);if(this.voies.length>=VOIES)this.taire(this.voies.shift());this.voies.push(v);return v
  }
  private taire(v?:Voie,duree=.03){const c=this.c;if(!v||!c||v.fin<=c.currentTime)return;const t=c.currentTime;v.g.gain.cancelScheduledValues(t);v.g.gain.setValueAtTime(v.g.gain.value,t);v.g.gain.linearRampToValueAtTime(0,t+duree);v.s.stop(t+duree+.01);v.fin=t}

  /** Un coup part. L'air siffle juste avant l'instant de l'impact, quel que soit l'élan du coup. */
  elan(i:0|1,id:string,n:NomCoup,fort:number,debut:number,cote:number){
    const m=voix(id).matiere,e:Elan=n==='super'||n==='percee'?'special':fort>=.7?'lourd':fort>=.35?'moyen':'leger'
    this.taire(this.elans[i]);if(n==='percee')this.jouer('allume '+m,{cote})
    // Le grand spécial passe par sa montée : l'air ne siffle qu'à la fin.
    this.elans[i]=n==='super'?undefined:this.jouer(`souffle ${m} ${e}`,{cote,retard:Math.max(0,debut/60-PASSAGE[e]-.012)})
  }
  charge(i:0|1,id:string,cote:number){this.elans[i]=this.jouer('charge '+voix(id).matiere,{cote:cote*.5})}
  /** Le coup arrive. gel : arrêt sur l'image, en images ; après celui du grand spécial, tout part d'un coup. */
  coup(i:0|1,id:string,n:NomCoup,fort:number,gel:number,serie:number,cote:number){
    this.taire(this.elans[0]);this.taire(this.elans[1]);const m=voix(id).matiere,f=n==='super'?'super':n==='percee'?'special':fort>=.7?'lourd':fort>=.35?'moyen':'leger'
    // Une série monte à peine : on entend qu'elle continue.
    this.jouer(`coup ${m} ${f}`,{cote,ton:f==='super'?1:1+Math.min(.10,.012*(serie-1))});if(n==='super')this.jouer('explosion '+m,{retard:gel/60,vol:.9})
  }
  garde(i:0|1,id:string,fort:number,cote:number){this.taire(this.elans[i]);this.jouer(`garde ${voix(id).matiere} ${fort>=.7?'lourde':'legere'}`,{cote})}
  /** Tout ce qui se nomme simplement : dash, bond, saut, double saut, super saut, dash air, reception, chute, marteau, releve, manche, combat, temps, ko, gagne, perdu. */
  fait(nom:string,cote=0,id=''){const p=id?voix(id).poids:'normal';this.jouer(nom,{cote,ton:p==='lourd'?.86:p==='vif'?1.08:1})}
  menu(nom:Menu){this.reveiller();this.jouer(nom)}

  /** Une image du combat : les pas suivent la distance parcourue, comme les pieds. */
  suivre(d:Duel,ids:[string,string],plein:number,milieu:number,/** Mètres entre deux appuis de course, par combattant. */appui:number[]):[0|1,number][]{
    const poses:[0|1,number][]=[]
    for(const i of [0,1] as const){
      const c=d.c[i],cours=c.etat==='course',marche=c.etat==='libre'&&c.marche!==0,k=cours?Math.floor(c.pas/appui[i]):marche?Math.floor(c.pas/.24+.5):0
      if((cours||marche)&&k>this.foulee[i])this.jouer(`${cours?'course':'pas'} ${voix(ids[i]).poids}`,{cote:(c.x-milieu)/4});if(cours&&k!==this.foulee[i])poses.push([i,k]);this.foulee[i]=k
      const j=c.jauge>=plein;if(j&&!this.pleine[i]&&d.phase==='combat'&&!d.entrainement)this.jouer('jauge',{vol:i?.45:1});this.pleine[i]=j
    }
    return poses
  }
}
