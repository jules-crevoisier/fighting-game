// Ce qui se pose par-dessus l'image : barres de vie, jauge, annonces, menu, commandes tactiles.
import type {Bouton,Duel} from './duel'
import {PERSOS,type Id} from './persos'

const STYLE=`
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0d0a1c;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Anton,Impact,sans-serif;color:#fff6e6}
#vue{position:fixed;inset:0;width:100%;height:100%;display:block}
#hud{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;--u:min(1vw,1.7vh)}
#hud.la{opacity:1}
.camp{position:absolute;top:calc(env(safe-area-inset-top) + 2.2*var(--u));width:41%}.camp.g{left:calc(env(safe-area-inset-left) + 2.4%)}.camp.d{right:calc(env(safe-area-inset-right) + 2.4%)}
.vie{position:relative;height:calc(2.5*var(--u));background:#150c26;transform:skewX(-24deg);box-shadow:0 0 0 calc(.28*var(--u)) #150c26,0 0 0 calc(.42*var(--u)) #fff1d6}
.d .vie{transform:skewX(24deg)}
.vie i{position:absolute;inset:0;transform-origin:100% 50%}.d .vie i{transform-origin:0 50%}
.vie .perte{background:#e8374a}.vie .reste{background:linear-gradient(#ffe37a 0 42%,#ffb52e 42% 100%)}.vie.bas .reste{background:linear-gradient(#ff9a5a 0 42%,#ff5a3c 42% 100%)}
.ligne{display:flex;justify-content:space-between;align-items:center;margin-top:calc(.9*var(--u));padding:0 calc(.6*var(--u))}.d .ligne{flex-direction:row-reverse}
.nom{font-size:calc(2.5*var(--u));line-height:1;letter-spacing:.02em;text-shadow:0 calc(.22*var(--u)) 0 #150c26,0 0 calc(.5*var(--u)) #150c26}
.manches{display:flex;gap:calc(.7*var(--u))}.manches b{width:calc(1.4*var(--u));height:calc(1.4*var(--u));transform:rotate(45deg);background:#150c26;border:calc(.2*var(--u)) solid #fff1d6}.manches b.ok{background:#ffb52e}
#temps{position:absolute;top:calc(env(safe-area-inset-top) + 1*var(--u));left:50%;transform:translateX(-50%);font-size:calc(5.4*var(--u));line-height:1;text-shadow:0 calc(.35*var(--u)) 0 #150c26,0 0 calc(.8*var(--u)) #150c26}
.jauge{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 2.4*var(--u));width:27%;height:calc(1.5*var(--u));background:#150c26;transform:skewX(-24deg);box-shadow:0 0 0 calc(.22*var(--u)) #150c26,0 0 0 calc(.34*var(--u)) #fff1d6}
.jauge.g{left:calc(env(safe-area-inset-left) + 3%)}.jauge.d{right:calc(env(safe-area-inset-right) + 3%);transform:skewX(24deg)}
.jauge i{position:absolute;inset:0;background:linear-gradient(#a78bff 0 42%,#6a49f2 42% 100%);transform-origin:0 50%}.jauge.d i{transform-origin:100% 50%}.jauge.plein i{background:linear-gradient(#fff 0 42%,#ffd23c 42% 100%);animation:plein .5s steps(2) infinite}@keyframes plein{50%{filter:brightness(1.35)}}
.jauge span{position:absolute;bottom:130%;left:0;font-size:calc(1.9*var(--u));white-space:nowrap;transform:skewX(24deg);opacity:0;text-shadow:0 calc(.2*var(--u)) 0 #150c26}.jauge.d span{left:auto;right:0;transform:skewX(-24deg)}.jauge.plein span{opacity:1}
.serie{position:absolute;top:26%;font-size:calc(7*var(--u));line-height:.9;opacity:0;text-shadow:0 calc(.4*var(--u)) 0 #150c26,0 0 calc(1*var(--u)) #150c26;transition:opacity .3s}.serie.g{left:4%;transform:rotate(-5deg)}.serie.d{right:4%;transform:rotate(5deg);text-align:right}.serie.la{opacity:1;transition:none}.serie small{display:block;font-size:calc(2.2*var(--u));color:#ffd23c}
.serie.coup b{animation:coup .16s ease-out}@keyframes coup{0%{transform:scale(1.5)}100%{transform:scale(1)}}.serie b{display:inline-block;font-weight:400;color:#fff6e6}
#annonce{position:absolute;top:19%;left:0;right:0;text-align:center;font-size:calc(11*var(--u));line-height:1;opacity:0;text-shadow:0 calc(.7*var(--u)) 0 #150c26,0 0 calc(2*var(--u)) #150c26}#annonce.la{animation:annonce .22s ease-out forwards}@keyframes annonce{0%{opacity:0;transform:scale(1.7)}100%{opacity:1;transform:scale(1)}}
#menu{position:fixed;inset:0;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:4vh max(6vw,env(safe-area-inset-left));background:linear-gradient(90deg,#0d0a1cf2 0,#0d0a1cb8 44%,#0d0a1c00 78%);overflow:auto}#menu[hidden]{display:none}
#menu h1{margin:0;font-weight:400;font-size:clamp(38px,8.5vmin,92px);line-height:.95}#menu p{margin:0;font:500 clamp(14px,2.2vmin,19px)/1.45 system-ui,sans-serif;max-width:32em;color:#e9dff2}
#menu .choix{display:flex;flex-wrap:wrap;gap:10px;margin:6px 0}#menu button{font:400 clamp(18px,3.2vmin,28px)/1 Anton,Impact,sans-serif;color:#150c26;background:#ffc23c;border:0;padding:.55em .95em;min-height:48px;cursor:pointer;clip-path:polygon(.5em 0,100% 0,calc(100% - .5em) 100%,0 100%)}#menu button.deux{background:#fff1d6}#menu button:hover,#menu button:focus-visible{background:#fff;outline:none}#menu button:active{transform:translateY(2px)}
#menu .qui{display:flex;align-items:center;gap:10px;font-size:clamp(15px,2.4vmin,20px)}#menu .qui span{width:4.2em;color:#e9dff2}#menu .qui button{font-size:clamp(15px,2.5vmin,22px);background:#3a2d63;color:#fff1d6}#menu .qui button[aria-pressed=true]{background:#8fe9e0;color:#150c26}#menu button:disabled{opacity:.45;cursor:default}
#panne{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;background:#0d0a1cee;font:500 18px/1.4 system-ui,sans-serif;text-align:center;padding:24px}#panne button{font:400 22px/1 Anton,Impact,sans-serif;color:#150c26;background:#ffc23c;border:0;padding:.6em 1em;cursor:pointer}
#menu #carte{font-size:12px;opacity:.75;margin:10px 0 0}#menu #carte b{color:#ffd23c}
#menu table{border-collapse:collapse;font:500 clamp(13px,2vmin,17px)/1.3 system-ui,sans-serif}#menu td{padding:3px 16px 3px 0;color:#e9dff2}#menu td:first-child{color:#ffd23c;white-space:nowrap}
#charge{height:8px;width:min(340px,60vw);background:#2a2048}#charge i{display:block;height:100%;width:8%;background:#ffc23c;transition:width .3s}
#tactile{position:fixed;inset:0;display:none;pointer-events:none}@media (pointer:coarse){#tactile.la{display:block}.jauge{bottom:auto;top:calc(env(safe-area-inset-top) + 11.5*var(--u));height:calc(1.2*var(--u));width:20%}.jauge span{bottom:auto;top:130%}#menu table{display:none}}
#croix{position:absolute;left:calc(env(safe-area-inset-left) + 3vmin);bottom:calc(env(safe-area-inset-bottom) + 4vmin);width:42vmin;height:42vmin;border-radius:50%;background:#150c2670;border:2px solid #fff1d655;pointer-events:auto}#croix i{position:absolute;left:50%;top:50%;width:17vmin;height:17vmin;margin:-8.5vmin;border-radius:50%;background:#fff1d6b0}
.rond{position:absolute;width:19vmin;height:19vmin;border-radius:50%;display:grid;place-items:center;font-size:3.7vmin;background:#150c2690;border:.6vmin solid var(--c);pointer-events:auto}.rond.on{background:var(--c);color:#150c26}
#stop{position:absolute;top:calc(env(safe-area-inset-top) + 9*var(--u,1vmin));left:50%;transform:translateX(-50%);padding:10px 16px;font-size:15px;pointer-events:auto;opacity:.8}`

export class Ecran {
  /** Boutons tenus sur l'écran tactile. */ touches=new Set<Bouton>()
  surLancer:(m:'combat'|'entrainement',niveau:number)=>void=()=>{};surPause:()=>void=()=>{};surChoix:(moi:Id,lui:Id)=>void=()=>{}
  /** Un bouton tactile vient d'être touché. */ surTouche:(b:Bouton)=>void=()=>{}
  private infos='';private logiciel=false;private liste=(window as any).page.persos as Id[];private choix:[Id,Id]=[this.liste[0],this.liste[1]??this.liste[0]]
  private perte=[1,1];private vu=[-1,-1];private serie=[0,0];private cache=[0,0];private annonceFin=0;private $=(s:string)=>document.querySelector(s) as HTMLElement
  constructor(){
    document.head.insertAdjacentHTML('beforeend',`<style>${STYLE}</style>`)
    const camp=(c:string,n:string)=>`<div class="camp ${c}"><div class="vie"><i class="perte"></i><i class="reste"></i></div><div class="ligne"><span class="nom">${n}</span><span class="manches"><b></b><b></b></span></div></div><div class="jauge ${c}"><span>${c==='g'?'SPÉCIAL PRÊT':'PRÊT'}</span><i></i></div><div class="serie ${c}"></div>`
    document.body.insertAdjacentHTML('beforeend',`<div id="hud">${camp('g','')}${camp('d','')}<div id="temps"></div><div id="annonce"></div></div>
<div id="tactile"><div id="croix"><i></i></div><div class="rond" data-b="leger" style="--c:#ffd23c;right:25vmin;bottom:7vmin">LÉGER</div><div class="rond" data-b="lourd" style="--c:#ff6a3c;right:5vmin;bottom:16vmin">LOURD</div><div class="rond" data-b="special" style="--c:#a78bff;right:25vmin;bottom:29vmin">SPÉCIAL</div><div class="rond" data-b="dash" style="--c:#8fe9e0;right:5vmin;bottom:38vmin">BOND</div><div id="stop">PAUSE</div></div>
<div id="menu"><h1>${this.titre()}</h1><div id="charge"><i></i></div><p id="mot">Chargement</p></div>`)
    this.tactile()
  }
  avance(v:number){const e=this.$('#charge i');if(e)e.style.width=v*100+'%'}
  pret(){this.menu(this.titre(),'Deux manches gagnantes.',false)}
  private titre(){const [a,b]=this.choix;return PERSOS[a].nom+'<br>CONTRE '+(a===b?PERSOS[b].double:PERSOS[b].nom)}
  noms(a:string,b:string){document.querySelectorAll('.nom').forEach((e,i)=>e.textContent=[a,b][i])}
  /** Combattants en train d'arriver : on ne peut pas encore lancer. */
  occupe(o:boolean){document.querySelectorAll<HTMLButtonElement>('#menu .choix button').forEach(b=>b.disabled=o)}
  private menu(t:string,mot:string,reprendre:boolean){
    const m=this.$('#menu');m.hidden=false;this.$('#tactile').classList.remove('la')
    m.innerHTML=`<h1>${t}</h1><p>${mot}</p>${reprendre||this.liste.length<2?'':['Toi','En face'].map((n,i)=>`<div class="qui"><span>${n}</span>${this.liste.map(p=>`<button data-i="${i}" data-p="${p}" aria-pressed="${this.choix[i]===p}">${PERSOS[p].nom}</button>`).join('')}</div>`).join('')}<div class="choix">${reprendre?'<button data-r>Reprendre</button>':''}<button data-n=".15"${reprendre?' class="deux"':''}>Facile</button><button data-n=".5"${reprendre?' class="deux"':''}>Normal</button><button data-n=".9"${reprendre?' class="deux"':''}>Difficile</button><button class="deux" data-e>S'entraîner</button></div>
<table><tr><td>Flèches ou ZQSD</td><td>se déplacer, sauter, s'accroupir</td></tr><tr><td>Reculer</td><td>bloquer les coups</td></tr><tr><td>J</td><td>léger : répète ou garde enfoncé pour toute la série</td></tr><tr><td>K</td><td>lourd : puis K, uppercut, puis K, coup spécial</td></tr><tr><td>Bas + J, bas + K</td><td>balayage, uppercut</td></tr><tr><td>Haut, puis haut en l'air</td><td>saut, puis double saut. Bas puis haut : grand saut</td></tr><tr><td>Bas + K, puis haut</td><td>envoie en l'air et part à la poursuite</td></tr><tr><td>En l'air : J, K, bas + J, bas + K</td><td>série aérienne, relance vers le haut, écrase au sol</td></tr><tr><td>L</td><td>coup spécial, et grand spécial quand la jauge est pleine</td></tr><tr><td>Espace, ou deux fois la direction, même en l'air</td><td>bond, puis course si tu gardes la direction</td></tr><tr><td>À essayer</td><td>J J J, Espace, bas + K, haut, J, K</td></tr></table><p id="carte">${this.texteCarte()}</p>`
    m.querySelectorAll<HTMLElement>('.qui button').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.i),p=b.dataset.p as Id;if(this.choix[i]===p)return;this.choix[i]=p;this.menu(this.titre(),mot,false);(m.querySelector(`[data-i="${i}"][data-p="${p}"]`) as HTMLElement).focus({preventScroll:true});this.surChoix(...this.choix)}))
    m.querySelectorAll<HTMLElement>('.choix button').forEach(b=>b.addEventListener('click',()=>{if('r' in b.dataset)this.surPause();else this.surLancer('e' in b.dataset?'entrainement':'combat',Number(b.dataset.n??0))}));(m.querySelector('.choix button') as HTMLElement).focus({preventScroll:true})
  }
  commencer(m:string){this.$('#menu').hidden=true;(document.activeElement as HTMLElement)?.blur();this.$('#hud').classList.add('la');this.$('#tactile').classList.add('la');this.perte=[1,1];this.$('#temps').style.visibility=m==='combat'?'':'hidden'}
  pause(p:boolean){if(p)this.menu('PAUSE','Le combat attend.',true);else{this.$('#menu').hidden=true;this.$('#tactile').classList.add('la')}}
  fin(gagne:boolean){this.menu(gagne?'VICTOIRE':'DÉFAITE',gagne?'La ruelle est à toi. Une autre ?':'Perdu cette fois. On remet ça ?',false)}
  /** Carte graphique utilisée et vitesse mesurée, en bas du menu. */
  carte(t:string,logiciel:boolean){this.infos=t;this.logiciel=logiciel;const e=document.querySelector('#carte');if(e)e.innerHTML=this.texteCarte()}
  private texteCarte(){return (this.logiciel?'<b>Le navigateur dessine sans ta carte graphique. Active « accélération matérielle » dans ses réglages, puis relance-le.</b><br>':'')+this.infos.replace(/[<&]/g,'')}
  /** La carte graphique a décroché. */
  panne(oui:boolean){document.querySelector('#panne')?.remove();if(!oui)return;document.body.insertAdjacentHTML('beforeend',`<div id="panne"><p>La carte graphique a décroché. Le jeu se relance en plus léger.</p><button>Recharger la page</button></div>`);this.$('#panne button').addEventListener('click',()=>location.reload())}
  annonce(t:string,duree:number){const e=this.$('#annonce');e.textContent=t;e.classList.remove('la');void e.offsetWidth;e.classList.add('la');this.annonceFin=duree}
  /** Une image du combat. */
  jouer(d:Duel,vie:number,jauge:number){
    if(this.annonceFin>0&&--this.annonceFin===0){const e=this.$('#annonce');e.classList.remove('la')}
    this.$('#hud').style.opacity=d.plan>0?'0':'';const s=String(Math.ceil(d.temps/60)),T=this.$('#temps');if(T.textContent!==s)T.textContent=s
    ;['g','d'].forEach((c,i)=>{
      const f=d.c[i],v=f.vie/vie;if(!d.c[1-i].combo)this.perte[i]=Math.max(v,this.perte[i]-.012);this.perte[i]=Math.max(v,this.perte[i])
      const b=this.$(`.${c} .vie`);(b.children[0] as HTMLElement).style.transform=`scaleX(${this.perte[i]})`;(b.children[1] as HTMLElement).style.transform=`scaleX(${v})`;b.classList.toggle('bas',v<.25)
      const j=this.$(`.jauge.${c}`);(j.lastElementChild as HTMLElement).style.transform=`scaleX(${f.jauge/jauge})`;j.classList.toggle('plein',f.jauge>=jauge)
      if(this.vu[i]!==f.manches){this.vu[i]=f.manches;document.querySelectorAll(`.${c} .manches b`).forEach((e,k)=>e.classList.toggle('ok',k<f.manches))}
      const e=this.$(`.serie.${c}`);if(f.combo!==this.serie[i]){this.serie[i]=f.combo;if(f.combo>1){e.innerHTML=`<b>${f.combo}</b> COUPS<small>${f.degatsCombo} DÉGÂTS</small>`;e.classList.add('la');e.classList.remove('coup');void e.offsetWidth;e.classList.add('coup');this.cache[i]=70}}
      if(f.combo<2&&this.cache[i]>0&&--this.cache[i]===0)e.classList.remove('la')
    })
  }
  private tactile(){
    const croix=this.$('#croix'),p=croix.firstElementChild as HTMLElement,D:Bouton[]=['gauche','droite','haut','bas'];let id=-1
    const lacher=()=>{id=-1;p.style.transform='';for(const d of D)this.touches.delete(d)},viser=(e:PointerEvent)=>{const r=croix.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l};p.style.transform=`translate(${x*R*.6}px,${y*R*.6}px)`;for(const [d,o] of [['gauche',x<-.32],['droite',x>.32],['haut',y<-.55],['bas',y>.45]] as [Bouton,boolean][])o?this.touches.add(d):this.touches.delete(d)}
    croix.addEventListener('pointerdown',e=>{id=e.pointerId;croix.setPointerCapture(id);viser(e)});croix.addEventListener('pointermove',e=>{if(e.pointerId===id)viser(e)});for(const t of ['pointerup','pointercancel'])croix.addEventListener(t,lacher)
    document.querySelectorAll<HTMLElement>('.rond').forEach(b=>{const n=b.dataset.b as Bouton;b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);b.classList.add('on');this.touches.add(n);this.surTouche(n)});for(const t of ['pointerup','pointercancel'])b.addEventListener(t,()=>{b.classList.remove('on');this.touches.delete(n)})})
    this.$('#stop').addEventListener('click',()=>this.surPause())
  }
}
