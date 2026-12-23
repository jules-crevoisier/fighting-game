// L'habillage de l'entrée du jeu. Mêmes encres et mêmes biais que les barres du combat.
export const STYLE=`
#lobby,#volet{--encre:#0d0a1c;--nuit:#150c26;--prune:#3a2d63;--ambre:#ffc23c;--papier:#fff1d6;--eau:#8fe9e0;--u:min(1vw,1.78vh);--g:calc(env(safe-area-inset-left) + 5*var(--u));--d:calc(env(safe-area-inset-right) + 5*var(--u));--b:calc(env(safe-area-inset-bottom) + 4*var(--u))}
#lobby{position:fixed;inset:0;font:600 max(15px,calc(1.45*var(--u)))/1.35 "Barlow Condensed",sans-serif;color:var(--papier)}
#lobby[data-e=combat]{pointer-events:none}
#lobby section{position:absolute;inset:0;display:none}#lobby section.la{display:block}
#lobby button{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}#lobby button:focus{outline:none}
#lobby .titre{font-family:Anton,Impact,sans-serif;font-weight:400;line-height:1}

/* Le nom du jeu, tranché d'un coup de griffe. */
.logo{position:relative;font:400 1em/.9 Anton,Impact,sans-serif;width:max-content;color:var(--papier);margin:0}
.logo b{display:block;font-weight:400;padding:.04em .05em}.logo i{font-style:normal;color:var(--ambre)}.logo b+b{position:absolute;inset:0;transform:translate(.07em,.035em)}
.logo b{clip-path:polygon(-9% -9%,109% -9%,109% 20%,-9% 72%)}.logo b+b{clip-path:polygon(-9% 73.5%,109% 21.5%,109% 120%,-9% 120%)}
#lobby .entre .logo b{animation:tranche .5s cubic-bezier(.2,.9,.2,1) backwards}#lobby .entre .logo b+b{animation-name:tranche2}
@keyframes tranche{from{transform:translate(-.5em,-.17em);opacity:0}}@keyframes tranche2{from{transform:translate(.6em,.22em);opacity:0}}

[data-s=titre]{background:linear-gradient(90deg,#0d0a1ce0,#0d0a1c8c 38%,#0d0a1c00 66%)}
[data-s=titre] .bloc{position:absolute;left:var(--g);top:50%;transform:translateY(-54%)}[data-s=titre] .logo{font-size:calc(17.5*var(--u))}
[data-s=titre] button{display:block;margin-top:calc(3.4*var(--u));font-size:max(20px,calc(2.5*var(--u)))!important;line-height:1.1;animation:souffle 1.8s ease-in-out infinite}@keyframes souffle{50%{opacity:.45}}
#charge{height:max(6px,calc(.6*var(--u)));width:calc(34*var(--u));margin-top:calc(3.6*var(--u));background:#ffffff1f;transform:skewX(-24deg)}#charge i{display:block;height:100%;background:var(--ambre);transform-origin:0 50%;transform:scaleX(.05);transition:transform .3s}

[data-s=accueil],[data-s=pause],[data-s=fin]{background:linear-gradient(90deg,#0d0a1cf0,#0d0a1cb0 34%,#0d0a1c00 64%)}
#lobby nav{position:absolute;left:var(--g);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:flex-start}
#lobby nav .logo{font-size:calc(5.4*var(--u));margin-bottom:calc(3*var(--u))}#lobby nav h2{margin:0 0 calc(2.4*var(--u));font-size:calc(9*var(--u))}
#lobby nav button{position:relative;min-height:48px;font:400 max(27px,calc(4.7*var(--u)))/1 Anton,Impact,sans-serif;padding:calc(.7*var(--u)) calc(2.2*var(--u)) calc(.7*var(--u)) 0;color:#fff1d6b3;transition:transform .12s,color .12s}
#lobby nav button::before{content:"";position:absolute;inset:0 0 0 calc(-1.6*var(--u));background:var(--ambre);clip-path:polygon(calc(1.5*var(--u)) 0,100% 0,calc(100% - 1.5*var(--u)) 100%,0 100%);transform:scaleX(0);transform-origin:0 50%;transition:transform .14s cubic-bezier(.2,.9,.2,1);z-index:-1}
#lobby nav{isolation:isolate}#lobby nav button.vise{color:var(--nuit);transform:translateX(calc(1.6*var(--u)))}#lobby nav button.vise::before{transform:none}
#lobby .mot{margin:calc(2*var(--u)) 0 0;min-height:1.4em;font-size:max(17px,calc(1.9*var(--u)));max-width:25em}
#lobby .carte{position:absolute;left:var(--g);right:var(--d);bottom:calc(env(safe-area-inset-bottom) + 1.6*var(--u));margin:0;font-size:max(12px,calc(1.05*var(--u)));color:#fff1d699}#lobby .carte b{color:var(--ambre);font-weight:700}

/* Sélection */
.camp2{position:absolute;top:calc(env(safe-area-inset-top) + 3.2*var(--u));bottom:var(--b);display:flex;flex-direction:column;align-items:flex-start;pointer-events:none;text-shadow:0 .06em 0 #150c26b0}.camp2.g{left:var(--g)}.camp2.d{right:var(--d);align-items:flex-end;text-align:right}
.camp2 .titre{font-size:calc(8.4*var(--u))}.camp2 .fiche{margin-top:auto;width:calc(19*var(--u))}.camp2.d .fiche{display:flex;flex-direction:column;align-items:flex-end}.camp2 p{margin:0 0 calc(1*var(--u));font-size:max(14px,calc(1.7*var(--u)));line-height:1.2}
.camp2 dl{margin:0;display:grid;grid-template-columns:auto auto;gap:calc(.45*var(--u)) calc(1.2*var(--u));align-items:center;justify-content:start;font-size:max(13px,calc(1.45*var(--u)));line-height:1.1}.camp2 dd{margin:0;display:flex;gap:3px}.camp2 dd i{width:calc(2*var(--u));height:max(6px,calc(.8*var(--u)));background:#150c26b0;transform:skewX(-24deg)}.camp2 dd i.oui{background:var(--papier)}
.camp2.vide{opacity:0}#lobby .camp2 .pret{font-size:calc(2.4*var(--u));color:var(--nuit);background:var(--ambre);padding:.16em .8em;clip-path:polygon(.4em 0,100% 0,calc(100% - .4em) 100%,0 100%);text-shadow:none;margin-top:calc(.9*var(--u));visibility:hidden}#lobby .camp2.d .pret{background:var(--eau)}#lobby .camp2.ok .pret{visibility:visible;animation:pose .18s ease-out}@keyframes pose{from{transform:scale(1.6);opacity:0}}
[data-s=choix] header{text-align:center;font-size:calc(2.9*var(--u));margin-bottom:calc(.4*var(--u));text-shadow:0 .08em 0 #150c26b0}
[data-s=choix]::after{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;height:calc(var(--b) + 22*var(--u));background:linear-gradient(#0d0a1c00,#0d0a1cc7 75%)}
.bas{position:absolute;left:0;right:0;bottom:var(--b);display:flex;flex-direction:column;align-items:center;gap:calc(1.2*var(--u))}
.liste{display:flex;flex-wrap:wrap;justify-content:center;gap:calc(.9*var(--u));max-width:92vw}
#lobby .liste button{position:relative;width:calc(9.6*var(--u));height:calc(11.4*var(--u));transform:skewX(-10deg);overflow:hidden;background:linear-gradient(var(--c1),var(--c0));box-shadow:0 0 0 calc(.3*var(--u)) var(--nuit);transition:transform .12s}
.liste img{position:absolute;left:50%;top:0;width:178%;transform:translate(-52%,-3%) skewX(10deg);pointer-events:none;filter:saturate(.75) brightness(.8)}.liste .hasard{display:grid;place-items:center;height:100%;transform:skewX(10deg);font-size:calc(6*var(--u))}
.liste .initiale{display:grid;place-items:center;height:100%;font-size:calc(5*var(--u));transform:skewX(10deg)}
#lobby .liste button.vise,#lobby .liste button.p0,#lobby .liste button.p1{z-index:1;transform:skewX(-10deg) translateY(calc(-.9*var(--u)))}.liste .vise img,.liste .p0 img,.liste .p1 img{filter:none}
#lobby .liste button.p0{box-shadow:0 0 0 calc(.45*var(--u)) var(--ambre)}#lobby .liste button.p1{box-shadow:0 0 0 calc(.45*var(--u)) var(--eau)}#lobby .liste button.p0.p1{box-shadow:0 0 0 calc(.45*var(--u)) var(--eau),0 0 0 calc(.95*var(--u)) var(--ambre)}
.liste em{position:absolute;bottom:0;font:400 max(11px,calc(1.35*var(--u)))/1 "Barlow Condensed",sans-serif;font-weight:700;padding:.25em .6em;color:var(--nuit);display:none;transform:skewX(10deg)}.liste em.a{left:0;background:var(--ambre)}.liste em.b{right:0;background:var(--eau)}.p0 em.a,.p1 em.b{display:block}
.rang{display:flex;gap:calc(1*var(--u));justify-content:center;flex-wrap:wrap}
#lobby .rang button{min-height:44px;font:400 max(17px,calc(2.3*var(--u)))/1 Anton,Impact,sans-serif;color:var(--papier);background:var(--prune);padding:.55em 1.1em;clip-path:polygon(.5em 0,100% 0,calc(100% - .5em) 100%,0 100%);transition:transform .1s}#lobby .rang button.fort{background:var(--ambre);color:var(--nuit)}#lobby .rang button.vise{background:var(--papier);color:var(--nuit);transform:scale(1.06)}
.niveaux{display:none}[data-pas="2"] .niveaux{display:flex}[data-pas="2"] .liste,[data-pas="2"] .actions{display:none}#lobby [data-pas="2"] .niveaux button{font-size:max(22px,calc(3.6*var(--u)))}
.fantome{position:absolute;bottom:0;height:88%;filter:brightness(0) opacity(.42);opacity:0;pointer-events:none;z-index:-2;transition:opacity .12s}.fantome.g{left:4%}.fantome.d{right:4%;transform:scaleX(-1)}.fantome.la{opacity:1}

/* Face à face */
[data-s=versus]::after{content:"";position:absolute;z-index:-1;inset:55% 0 0;background:linear-gradient(#0d0a1c00,#0d0a1cd0)}
.nomv{position:absolute;bottom:calc(var(--b) + 1*var(--u));font-size:calc(9.4*var(--u))!important;text-shadow:0 .055em 0 var(--nuit)}.nomv.g{left:var(--g)}.nomv.d{right:var(--d)}
.la .nomv.g{animation:venirg .32s cubic-bezier(.2,.9,.2,1) backwards .12s}.la .nomv.d{animation:venird .32s cubic-bezier(.2,.9,.2,1) backwards .12s}@keyframes venirg{from{transform:translateX(-110%)}}@keyframes venird{from{transform:translateX(110%)}}
.vs{position:absolute;left:50%;top:50%;font-size:calc(17*var(--u))!important;transform:translate(-50%,-50%) skewX(-12deg);color:var(--ambre);text-shadow:0 .05em 0 var(--nuit),0 0 .25em #150c26}.la .vs{animation:choc .3s cubic-bezier(.3,1.6,.5,1) backwards .34s}@keyframes choc{from{transform:translate(-50%,-50%) skewX(-12deg) scale(2.6);opacity:0}}

/* Commandes */
[data-s=commandes]{background:#0d0a1ceb;overflow:auto}[data-s=commandes] .page{min-height:100%;display:flex;flex-direction:column;justify-content:center;gap:calc(1.5*var(--u));padding:calc(2*var(--u)) var(--d) calc(3*var(--u)) var(--g)}[data-s=commandes] h2{margin:0;font-size:calc(5*var(--u))}
[data-s=commandes] table{border-collapse:collapse;width:100%;max-width:62em;font-size:max(15px,calc(1.75*var(--u)))}[data-s=commandes] th{text-align:left;color:#fff1d699;font-weight:600;padding:0 1em .4em 0}[data-s=commandes] td{padding:.36em 1em .36em 0;border-top:1px solid #fff1d62e}[data-s=commandes] td+td{color:var(--ambre)}[data-s=commandes] p{margin:0}

.aide{position:absolute;right:var(--d);bottom:calc(env(safe-area-inset-bottom) + 1.4*var(--u));margin:0;font-size:max(12px,calc(1.2*var(--u)));color:#fff1d6b3}@media (pointer:coarse){.aide{display:none}}
#lobby [data-s=choix] .aide{left:0;right:0;text-align:center}

/* Le volet qui passe entre deux écrans. */
#volet{position:fixed;inset:0;pointer-events:none;overflow:hidden;visibility:hidden}#volet i{position:absolute;inset:-2% -40%;background:var(--ambre);transform:translateX(-160%) skewX(-24deg)}#volet i+i{background:var(--encre)}
#volet.ferme{visibility:visible;pointer-events:auto}#volet.ferme i{transform:skewX(-24deg);transition:transform .24s cubic-bezier(.5,0,.3,1)}#volet.ferme i+i{transition-delay:.05s}
#volet.ouvre{visibility:visible}#volet.ouvre i{transform:translateX(160%) skewX(-24deg);transition:transform .28s cubic-bezier(.5,0,.4,1) .05s}#volet.ouvre i+i{transition-delay:0s}

/* Téléphone tenu droit */
@media (max-aspect-ratio:1/1){
  #lobby,#volet{--u:min(1.9vw,1.05vh)}
  [data-s=titre]{background:linear-gradient(#0d0a1ce0,#0d0a1c00 45%,#0d0a1c00 70%,#0d0a1cd0)}[data-s=titre] .bloc{top:calc(env(safe-area-inset-top) + 5*var(--u));transform:none;bottom:0;right:var(--d)}[data-s=titre] .logo{font-size:calc(19*var(--u))}[data-s=titre] button{position:absolute;bottom:calc(var(--b) + 5*var(--u));left:0;right:0;text-align:center}
  [data-s=accueil],[data-s=pause],[data-s=fin]{background:linear-gradient(#0d0a1c00 30%,#0d0a1ce6 62%)}#lobby nav{top:auto;bottom:calc(var(--b) + 7*var(--u));transform:none}#lobby nav .logo{position:fixed;top:calc(env(safe-area-inset-top) + 4*var(--u));left:var(--g);font-size:calc(8*var(--u))}
  .camp2{bottom:calc(var(--b) + 27*var(--u))}#lobby .camp2 .nom2{font-size:calc(5.6*var(--u))}.camp2 .fiche{width:calc(22*var(--u))}.camp2 .fiche p{min-height:2.4em}
  #lobby .liste button{width:calc(8.4*var(--u));height:calc(10.4*var(--u))}#lobby [data-pas="2"] .niveaux button{font-size:calc(3.6*var(--u));padding:.6em .9em}[data-s=choix] header{font-size:calc(4*var(--u))}
  .nomv.d{bottom:auto;top:calc(env(safe-area-inset-top) + 4*var(--u))}
}
@media (prefers-reduced-motion:reduce){#lobby *,#volet i{animation-duration:.01s!important;transition-duration:.01s!important}}`
