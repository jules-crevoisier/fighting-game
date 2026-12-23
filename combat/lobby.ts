// L'entrée du jeu : écran titre, lobby, sélection des combattants, face à face, pause et fin de combat.
// Clavier, manette, souris et doigt passent tous par les mêmes boutons.
import {PERSOS,type Id} from './persos'
import {COMMANDES,ESSAI} from './commandes'
import {STYLE} from './lobby-style'
import type {Plan} from './vitrine'

export type Mode='combat'|'entrainement'
export type Ecr='titre'|'accueil'|'choix'|'versus'|'combat'|'pause'|'fin'|'commandes'
export type Fiche={force:number,vitesse:number,allonge:number}
export type Choix={id:Id,double:boolean}
type Geste='haut'|'bas'|'gauche'|'droite'|'valide'|'retour'|'tenue'
export type Bruit='bouge'|'valide'|'retour'|'choisi'|'versus'|'titre'
const CLAVIER:Record<string,Geste>={ArrowUp:'haut',KeyW:'haut',KeyZ:'haut',ArrowDown:'bas',KeyS:'bas',ArrowLeft:'gauche',KeyA:'gauche',KeyQ:'gauche',ArrowRight:'droite',KeyD:'droite',Enter:'valide',NumpadEnter:'valide',Space:'valide',KeyJ:'valide',Escape:'retour',Backspace:'retour',KeyK:'retour',KeyL:'tenue'}
const LOGO='<h1 class="logo" aria-label="Fangshift"><b>FANG<br><i>SHIFT</i></b><b aria-hidden="true">FANG<br><i>SHIFT</i></b></h1>'
const doigt=matchMedia('(pointer:coarse)').matches,attendre=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))

export class Lobby {
  ecran:Ecr='titre'
  /** Ce que le jeu branche. */
  surPlan:(p:Plan,fondu:boolean)=>void=()=>{};surVise:(i:0|1,c:Choix)=>void=()=>{};surChoisi:(i:0|1,oui:boolean)=>void=()=>{};surCote:(i:0|1)=>void=()=>{}
  /** Prépare les deux combattants ; le face à face attend qu'ils soient là. */ surPreparer:(a:Choix,b:Choix)=>Promise<void>=async()=>{};surCombat:(m:Mode,niveau:number)=>void=()=>{}
  surPause:(p:boolean)=>void=()=>{};surSon:()=>boolean=()=>false;bruit:(b:Bruit)=>void=()=>{};fiche:(id:Id)=>Fiche|undefined=()=>undefined
  private r:HTMLElement;private volet:HTMLElement;private pret=false;private occupe=false;private mode:Mode='combat';private niveau=.5;private avant:Ecr='accueil';private saute=()=>{}
  /** 0 : je me choisis. 1 : je choisis en face. 2 : la difficulté. */ private pas:0|1|2=0
  private choix:[Choix,Choix];private vus:[Id|'',Id|'']=['','']
  private $=(s:string)=>this.r.querySelector(s) as HTMLElement
  constructor(private liste:Id[],private portraits:Partial<Record<string,string>>){
    let garde:Partial<{a:Id,b:Id,n:number}>={};try{garde=JSON.parse(localStorage.getItem('fangshift')??'{}')}catch{/* fichier local sans mémoire */}
    const bon=(x:Id|undefined,d:Id)=>x&&liste.includes(x)?x:d;this.choix=[{id:bon(garde.a,liste[0]),double:false},{id:bon(garde.b,liste[1]??liste[0]),double:false}];this.niveau=garde.n??.5;this.demeler()
    document.head.insertAdjacentHTML('beforeend',`<style>${STYLE}</style>`)
    const camp=(c:string)=>`<div class="camp2 ${c}"><span class="titre nom2"></span><span class="titre pret">PRÊT</span><div class="fiche"><p></p><dl>${['Force','Vitesse','Allonge'].map(n=>`<dt>${n}</dt><dd>${'<i></i>'.repeat(5)}</dd>`).join('')}</dl></div></div>`
    const tuile=(id:Id)=>{const p=portraits[id],[c0,c1]=PERSOS[id].voile;return `<button data-id="${id}" aria-label="${PERSOS[id].nom}" style="--c0:${c0};--c1:${c1}">${p?`<img src="${p}" alt="">`:`<span class="titre initiale">${PERSOS[id].nom[0]}</span>`}<em class="a">TOI</em><em class="b">EN FACE</em></button>`}
    document.body.insertAdjacentHTML('beforeend',`<div id="lobby" data-e="titre">
<section data-s="titre" class="la entre"><div class="bloc">${LOGO}<div id="charge"><i></i></div><button class="titre" data-a="entrer" hidden>${doigt?'Touche l’écran':'Appuie sur une touche'}</button></div></section>
<section data-s="accueil"><nav>${LOGO}<button data-a="combat" data-mot="Choisis ton combattant, puis ton adversaire.">Combattre</button><button data-a="entrainement" data-mot="Un adversaire qui se laisse faire, sans chrono.">S’entraîner</button><button data-a="commandes" data-mot="Tous les coups, au clavier et à la manette.">Commandes</button><button data-a="son" data-mot="Couper ou remettre le son du jeu.">Son activé</button><p class="mot"></p></nav><p class="carte"></p></section>
<section data-s="choix" data-pas="0"><img class="fantome g" alt=""><img class="fantome d" alt="">${camp('g')}${camp('d')}<div class="bas"><header class="titre"></header><div class="liste">${liste.map(tuile).join('')}${liste.length>1?'<button data-id="?" aria-label="Au hasard" style="--c0:#150c26;--c1:#3a2d63"><span class="titre hasard">?</span></button>':''}</div><div class="rang actions"><button data-a="retour">Retour</button><button data-a="tenue">Autre tenue</button><button data-a="choisir" class="fort">Choisir</button></div><div class="rang niveaux"><button data-n=".15">Facile</button><button data-n=".5">Normal</button><button data-n=".9">Difficile</button></div></div><p class="aide">Entrée : choisir · L : autre tenue · Échap : retour</p></section>
<section data-s="versus"><span class="titre nomv g"></span><span class="titre nomv d"></span><span class="titre vs">VS</span></section>
<section data-s="pause"><nav><h2 class="titre">Pause</h2><button data-a="reprendre">Reprendre</button><button data-a="commandes">Commandes</button><button data-a="changer">Changer de combattant</button><button data-a="accueil">Quitter le combat</button></nav></section>
<section data-s="fin"><nav><h2 class="titre"></h2><button data-a="revanche">Revanche</button><button data-a="changer">Changer de combattant</button><button data-a="accueil">Retour au lobby</button></nav></section>
<section data-s="commandes"><div class="page"><h2 class="titre">Commandes</h2><table><tr><th></th>${doigt?'<th>Écran tactile</th>':'<th>Clavier</th><th>Manette</th>'}</tr>${[...COMMANDES,...liste.flatMap(p=>{const a=PERSOS[p].aide;return a?[[PERSOS[p].nom[0]+PERSOS[p].nom.slice(1).toLowerCase()+'. '+a[0],...a.slice(1)]]:[]})].map(l=>`<tr>${(doigt?[l[0],l[3]]:l.slice(0,3)).map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>${doigt?'':`<p>À essayer : ${ESSAI}</p>`}<div class="rang" style="justify-content:flex-start"><button class="fort" data-a="retour">Retour</button></div></div></section>
</div><div id="volet"><i></i><i></i></div>`)
    this.r=document.querySelector('#lobby')!;this.volet=document.querySelector('#volet')!
    this.r.addEventListener('click',e=>{if(!this.pret)return;if(this.ecran==='titre'){this.entrer();return}if(this.ecran==='versus'){this.saute();return}const b=(e.target as HTMLElement).closest('button');if(b)this.activer(b)})
    // La souris vise ; le doigt, lui, choisit d'un coup.
    this.r.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||this.occupe)return;const b=(e.target as HTMLElement).closest('button');if(b&&!b.classList.contains('vise')&&this.ecran!=='titre')this.viser(b)})
    addEventListener('keydown',e=>{
      if(this.ecran==='combat'||e.ctrlKey||e.metaKey||e.altKey)return
      if(this.ecran==='titre'){if(!e.repeat&&!/^F\d/.test(e.code))this.entrer();e.preventDefault();return}
      const g=CLAVIER[e.code];if(!g)return;e.preventDefault();if(e.repeat&&(g==='valide'||g==='retour'||g==='tenue'))return;this.faire(g)})
  }
  get ouvert(){return this.ecran!=='combat'}
  avance(v:number){this.$('#charge i').style.transform=`scaleX(${v})`}
  /** Tout est chargé : on peut entrer. */
  accueillir(){this.pret=true;this.$('#charge').hidden=true;this.$('#charge').style.display='none';this.$('[data-a=entrer]').hidden=false}
  /** Carte graphique et vitesse, en bas du lobby. */
  carte(t:string,logiciel:boolean){this.$('.carte').innerHTML=(logiciel?'<b>Le navigateur dessine sans ta carte graphique. Active « accélération matérielle » dans ses réglages, puis relance-le.</b><br>':'')+t.replace(/[<&]/g,'')}
  get choisis(){return this.choix}
  private sauver(){try{localStorage.setItem('fangshift',JSON.stringify({a:this.choix[0].id,b:this.choix[1].id,n:this.niveau}))}catch{/* tant pis */}}
  /** Deux fois le même : celui d'en face change de tenue. */
  private demeler(){const [a,b]=this.choix;if(a.id===b.id&&a.double===b.double)b.double=!b.double}

  private montrer(e:Ecr){
    this.ecran=e;this.r.dataset.e=e;this.r.querySelectorAll('section').forEach(s=>s.classList.toggle('la',s.dataset.s===e))
    const s=this.$('section.la');if(!s){(document.activeElement as HTMLElement|null)?.blur();return}
    if(e==='choix')this.etape(0);else{const b=s.querySelector<HTMLElement>(`[data-a="${this.avant==='commandes'&&e!=='titre'?'commandes':''}"]`)??s.querySelector('button');if(b)this.viser(b,true)}
  }
  /** Ferme le volet, change ce qui est derrière, rouvre. */
  private async balayer(f:()=>void|Promise<void>){
    if(this.occupe)return;this.occupe=true;const c=this.volet.classList;c.remove('ouvre');void this.volet.offsetWidth;c.add('ferme');await attendre(300);await f();await attendre(60)
    c.add('ouvre');c.remove('ferme');this.occupe=false;setTimeout(()=>{if(!this.occupe)c.remove('ouvre')},380)
  }
  private entrer(){if(!this.pret||this.occupe||this.ecran!=='titre')return;this.bruit('titre');this.surPlan('accueil',true);this.montrer('accueil')}
  private viser(b:HTMLElement,muet=false){
    const s=this.$('section.la');s.querySelectorAll('.vise').forEach(x=>x.classList.remove('vise'));b.classList.add('vise');b.focus({preventScroll:true});if(!muet)this.bruit('bouge')
    const m=s.querySelector('.mot');if(m)m.textContent=b.dataset.mot??''
    if(b.dataset.id&&this.pas<2)this.survoler(b.dataset.id as Id|'?')
  }
  private survoler(id:Id|'?'){
    const i=this.pas as 0|1;if(id!=='?'&&this.choix[i].id!==id){this.choix[i]={id,double:false};if(i)this.demeler()}
    this.vus[i]=id==='?'?'':id;this.peindreChoix();if(id!=='?')this.surVise(i,this.choix[i])
  }
  /** Un combattant est arrivé à l'écran : son ombre d'attente s'efface et sa fiche se remplit. */
  arrive(i:0|1){this.r.querySelectorAll('.fantome')[i].classList.remove('la');this.peindreChoix()}
  attend(i:0|1,id:Id){const f=this.r.querySelectorAll<HTMLImageElement>('.fantome')[i],p=this.portraits[id];if(p){f.src=p;f.classList.add('la')}}
  private peindreChoix(){
    this.r.querySelectorAll<HTMLElement>('.camp2').forEach((c,i)=>{
      const {id,double}=this.choix[i],vu=this.vus[i],P=PERSOS[id],f=this.fiche(id);c.classList.toggle('vide',i>this.pas);c.classList.toggle('ok',i<this.pas)
      c.querySelector('.nom2')!.textContent=vu?double?P.double:P.nom:'AU HASARD';c.querySelector('p')!.textContent=vu?P.mot??'':'Le sort décide.'
      const dl=c.querySelector('dl')!;dl.style.visibility=vu&&f?'':'hidden';if(f)dl.querySelectorAll('dd').forEach((d,k)=>[...d.children].forEach((e,n)=>e.classList.toggle('oui',n<[f.force,f.vitesse,f.allonge][k])))
    })
    this.r.querySelectorAll<HTMLElement>('.liste button').forEach(b=>{for(const i of [0,1])b.classList.toggle('p'+i,i<=this.pas&&(this.vus[i]||'?')===b.dataset.id)})
  }
  private etape(p:0|1|2){
    this.pas=p;const s=this.$('[data-s=choix]');s.dataset.pas=String(p);s.querySelector('header')!.textContent=['Choisis ton combattant',this.mode==='combat'?'Choisis ton adversaire':'Choisis ton partenaire','Choisis la difficulté'][p]
    if(p===2){this.peindreChoix();this.viser(s.querySelector<HTMLElement>(`[data-n="${String(this.niveau).replace(/^0/,'')}"]`)??s.querySelector<HTMLElement>('[data-n]')!,true);return}
    this.surCote(p);for(const i of [0,1] as const)if(i<=p)this.vus[i]=this.choix[i].id;this.viser(s.querySelector<HTMLElement>(`.liste [data-id="${this.choix[p].id}"]`)!,true)
  }
  private choisir(){
    const i=this.pas as 0|1
    if(!this.vus[i]){const l=this.liste.filter(x=>i===0||x!==this.choix[0].id);this.survoler((l.length?l:this.liste)[Math.floor(Math.random()*(l.length||this.liste.length))])}
    this.bruit('choisi');this.surChoisi(i,true);if(i===0){this.demeler();this.etape(1)}else if(this.mode==='combat')this.etape(2);else void this.lancer()
  }
  /** Durée du face à face, en millisecondes. */ duree=2300
  private async lancer(){
    this.sauver();const [a,b]=this.choix
    await this.balayer(async()=>{
      await this.surPreparer(a,b);const n=(c:Choix)=>c.double?PERSOS[c.id].double:PERSOS[c.id].nom;this.$('.nomv.g').textContent=n(a);this.$('.nomv.d').textContent=n(b);this.montrer('versus');this.surPlan('versus',false)});this.bruit('versus')
    await new Promise<void>(r=>{const t=setTimeout(r,this.duree);this.saute=()=>{clearTimeout(t);r()}});this.saute=()=>{}
    await this.balayer(()=>{this.montrer('combat');this.surCombat(this.mode,this.niveau)})
  }
  private activer(b:HTMLElement){
    if(this.occupe)return;const {a,n,id}=b.dataset
    if(id){const deja=b.classList.contains('vise')&&(this.vus[this.pas as 0|1]||'?')===id;if(!deja)this.viser(b);if(deja||!doigt)this.choisir();return}
    if(n){this.niveau=Number(n);this.bruit('choisi');void this.lancer();return}
    switch(a){
      case 'combat':case 'entrainement':this.mode=a;this.bruit('valide');void this.versChoix();break
      case 'commandes':this.bruit('valide');this.avant=this.ecran;this.montrer('commandes');break
      case 'son':{const muet=this.surSon();b.textContent=muet?'Son coupé':'Son activé';this.bruit('valide');break}
      case 'choisir':this.choisir();break
      case 'tenue':this.faire('tenue');break
      case 'retour':this.faire('retour');break
      case 'reprendre':this.bruit('valide');this.montrer('combat');this.surPause(false);break
      case 'revanche':this.bruit('valide');void this.balayer(()=>{this.montrer('combat');this.surCombat(this.mode,this.niveau)});break
      case 'changer':this.bruit('valide');void this.versChoix();break
      case 'accueil':this.bruit('retour');void this.balayer(()=>{this.avant='accueil';this.surVise(0,this.choix[0]);this.surPlan('accueil',false);this.montrer('accueil')});break
    }
  }
  private versChoix(){return this.balayer(()=>{this.surPlan('choix',false);this.montrer('choix')})}
  private faire(g:Geste){
    if(this.occupe)return;if(this.ecran==='versus'){if(g==='valide')this.saute();return}
    const s=this.$('section.la'),vise=s?.querySelector<HTMLElement>('.vise')
    if(g==='valide'){if(vise)this.activer(vise);return}
    if(g==='tenue'){if(this.ecran!=='choix'||this.pas>1||!this.vus[this.pas as 0|1])return;const i=this.pas as 0|1,c=this.choix[i];c.double=!c.double;if(i)this.demeler();this.bruit('bouge');this.peindreChoix();this.surVise(i,c);return}
    if(g==='retour'){
      if(this.ecran==='commandes'){this.bruit('retour');const v=this.avant;this.avant='commandes';this.montrer(v);this.avant='accueil'}
      else if(this.ecran==='choix'){this.bruit('retour');if(this.pas){const p=(this.pas-1) as 0|1;this.surChoisi(p,false);this.etape(p)}else void this.balayer(()=>{this.surPlan('accueil',false);this.montrer('accueil')})}
      else if(this.ecran==='pause'){this.bruit('retour');this.montrer('combat');this.surPause(false)}
      return}
    // Le plus proche bouton dans la direction demandée ; au bout de la rangée, on repart de l'autre côté.
    const l=[...s.querySelectorAll<HTMLElement>('button')].filter(b=>b.offsetParent);if(!vise){if(l[0])this.viser(l[0]);return}
    const c=(b:HTMLElement)=>{const r=b.getBoundingClientRect();return [r.left+(b.closest('nav')?0:r.width/2),r.top+r.height/2]},[x,y]=c(vise),h=g==='gauche'||g==='droite',k=g==='droite'||g==='bas'?1:-1
    const d=l.filter(b=>b!==vise).map(b=>{const [u,v]=c(b),av=(h?u-x:v-y)*k,cote=Math.abs(h?v-y:u-x);return {b,av,cote}}).filter(z=>h?z.cote<20:true),dev=d.filter(z=>z.av>4).sort((p,q)=>p.av+p.cote*.6-q.av-q.cote*.6)
    const but=dev[0]??(h||vise.closest('nav')?d.sort((p,q)=>p.av-q.av)[0]:undefined);if(but&&but.av!==0)this.viser(but.b)
  }
  // ── Manette : lue à chaque image tant que le lobby est ouvert ──
  private tenus=new Map<Geste,number>()
  manette(t:number){
    if(!this.ouvert)return;const c=new Set<Geste>();for(const g of navigator.getGamepads?.()??[]){if(!g)continue;const b=(i:number)=>!!g.buttons[i]?.pressed,[x=0,y=0]=g.axes;if(x<-.5||b(14))c.add('gauche');if(x>.5||b(15))c.add('droite');if(y<-.5||b(12))c.add('haut');if(y>.5||b(13))c.add('bas');if(b(0)||b(9))c.add('valide');if(b(1))c.add('retour');if(b(3))c.add('tenue')}
    for(const g of this.tenus.keys())if(!c.has(g))this.tenus.delete(g)
    for(const g of c){const q=this.tenus.get(g);if(q===undefined||q>0&&t>q){const dir=g==='gauche'||g==='droite'||g==='haut'||g==='bas';this.tenus.set(g,dir?t+(q===undefined?380:120):-1);if(this.ecran==='titre')this.entrer();else this.faire(g)}}
  }
  pause(){this.avant='pause';this.montrer('pause');this.surPause(true)}
  fin(gagne:boolean){this.$('[data-s=fin] h2').textContent=gagne?'Victoire':'Défaite';this.montrer('fin')}
}
