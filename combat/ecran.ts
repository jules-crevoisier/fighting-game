// Ce qui se pose par-dessus l'image : barres de vie, jauge, annonces, commandes tactiles.
import type {Bouton,Duel} from './duel'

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
#panne{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;background:#0d0a1cee;font:500 18px/1.4 system-ui,sans-serif;text-align:center;padding:24px}#panne button{font:400 22px/1 Anton,Impact,sans-serif;color:#150c26;background:#ffc23c;border:0;padding:.6em 1em;cursor:pointer}
#tactile{position:fixed;inset:0;display:none;pointer-events:none}@media (pointer:coarse){#tactile.la{display:block}.jauge{bottom:auto;top:calc(env(safe-area-inset-top) + 11.5*var(--u));height:calc(1.2*var(--u));width:20%}.jauge span{bottom:auto;top:130%}}
#croix{position:absolute;left:calc(env(safe-area-inset-left) + 3vmin);bottom:calc(env(safe-area-inset-bottom) + 4vmin);width:42vmin;height:42vmin;border-radius:50%;background:#150c2670;border:2px solid #fff1d655;pointer-events:auto}#croix i{position:absolute;left:50%;top:50%;width:17vmin;height:17vmin;margin:-8.5vmin;border-radius:50%;background:#fff1d6b0}
.rond{position:absolute;width:19vmin;height:19vmin;border-radius:50%;display:grid;place-items:center;font-size:3.7vmin;background:#150c2690;border:.6vmin solid var(--c);pointer-events:auto}.rond.on{background:var(--c);color:#150c26}
#stop{position:absolute;top:calc(env(safe-area-inset-top) + 9*var(--u,1vmin));left:50%;transform:translateX(-50%);padding:10px 16px;font-size:15px;pointer-events:auto;opacity:.8}`

export class Ecran {
  /** Boutons tenus sur l'écran tactile. */ touches=new Set<Bouton>()
  surPause:()=>void=()=>{}
  /** Un bouton tactile vient d'être touché. */ surTouche:(b:Bouton)=>void=()=>{}
  private perte=[1,1];private vu=[-1,-1];private serie=[0,0];private cache=[0,0];private annonceFin=0;private $=(s:string)=>document.querySelector(s) as HTMLElement
  constructor(){
    document.head.insertAdjacentHTML('beforeend',`<style>${STYLE}</style>`)
    const camp=(c:string,n:string)=>`<div class="camp ${c}"><div class="vie"><i class="perte"></i><i class="reste"></i></div><div class="ligne"><span class="nom">${n}</span><span class="manches"><b></b><b></b></span></div></div><div class="jauge ${c}"><span>${c==='g'?'SPÉCIAL PRÊT':'PRÊT'}</span><i></i></div><div class="serie ${c}"></div>`
    document.body.insertAdjacentHTML('beforeend',`<div id="hud">${camp('g','')}${camp('d','')}<div id="temps"></div><div id="annonce"></div></div>
<div id="tactile"><div id="croix"><i></i></div><div class="rond" data-b="leger" style="--c:#ffd23c;right:25vmin;bottom:7vmin">LÉGER</div><div class="rond" data-b="lourd" style="--c:#ff6a3c;right:5vmin;bottom:16vmin">LOURD</div><div class="rond" data-b="special" style="--c:#a78bff;right:25vmin;bottom:29vmin">SPÉCIAL</div><div class="rond" data-b="dash" style="--c:#8fe9e0;right:5vmin;bottom:38vmin">BOND</div><div id="stop">PAUSE</div></div>`)
    this.tactile()
  }
  noms(a:string,b:string){document.querySelectorAll('.nom').forEach((e,i)=>e.textContent=[a,b][i])}
  commencer(m:string){this.montrer(true);this.perte=[1,1];this.annonceFin=0;this.$('#annonce').classList.remove('la');this.cache=[0,0];document.querySelectorAll('.serie').forEach(e=>e.classList.remove('la'));this.$('#temps').style.visibility=m==='combat'?'':'hidden'}
  /** Barres et commandes tactiles : seulement pendant le combat. */
  montrer(hud:boolean,tactile=hud){this.$('#hud').classList.toggle('la',hud);this.$('#tactile').classList.toggle('la',tactile);if(!tactile)this.touches.clear()}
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
