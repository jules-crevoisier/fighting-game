/**
 * Guide du Dojo en 60 pas par seconde. Chaque groupe donne le pas de début
 * et le nombre de pas de maintien par touche. Le film et ses légendes
 * partagent ces données, mais l'allumage jaune suit les événements clavier.
 */
export function guideClavier(){
  const etapes=[
    [0,'Ouvrir le Dojo','Choisis le Dojo avec S, puis valide les trois écrans.',
      [[59,{s:12}],[108,{Enter:11}],[160,{Enter:11}],[211,{Enter:11}]]],
    [255,'Bouger avec ZQSD ou WASD','Avance, recule et baisse-toi. Avec WASD, A remplace Q.',
      [[301,{d:16}],[346,{q:20}],[397,{s:25}]]],
    [450,'Sauter vers l’avant','Saute avec Z ou W, puis frappe en plein vol.',
      [[515,{d:23,z:11}],[532,{k:12}]]],
    [625,'Enchaîner trois coups','Relâche Espace et garde J enfoncé au contact.',
      [[702,{Space:9,j:54}]],638],
    [810,'Changer la fin de la série','Relâche J et presse K pendant la ruée.',
      [[893,{Space:8,j:6}],[902,{k:10}]],823],
    [990,'Poursuivre en l’air','À portée, lance avec S + J. Au choc, passe à Z + J.',
      [[1035,{d:22}],[1113,{s:6,j:6}],[1123,{z:7,j:6}],[1133,{k:10}]],1003],
    [1216,'Placer le Super','Quand la jauge est pleine, presse O après le premier coup.',
      [[1290,{Space:9,j:6}],[1306,{o:11}]],1229],
    [1400,'À toi de jouer','R replace les combattants. Modifie les touches dans Échap → Commandes.',
      [[1450,{r:17}]]]
  ]
  const fin=1530
  const actions=[]
  for(const [,,,groupes,reset] of etapes){
    if(reset)actions.push([reset,'touche','r',6])
    for(const [t,touches] of groupes)
      for(const [touche,n] of Object.entries(touches))actions.push([t,'touche',touche,n])
  }
  for(const [t,nom] of [[64,'dojo'],[166,'arene'],[310,'pas'],[540,'saut'],[742,'trois'],[920,'pied'],
      [1125,'uppercut'],[1148,'aerien'],[1356,'super'],[1456,'retour']])actions.push([t,'photo',nom])
  return {nom:'guide-clavier',debut:0,duree:fin/60,mobile:false,actions:actions.sort((a,b)=>a[0]-b[0]),guide:{etapes,fin}}
}

// Ce bandeau occupe une zone indépendante, en dessous de la fenêtre du jeu.
// L'outil ne modifie ni la page distribuée ni les entrées de la simulation.
export function installerGuide({etapes,fin}){
  const cadre=document.createElement('div')
  cadre.id='guide-film'
  cadre.style.cssText='position:fixed;left:0;bottom:0;z-index:999;pointer-events:none;width:1280px;height:120px;transform-origin:left bottom;transform:scale('+(innerWidth/1280)+')'
  const root=cadre.attachShadow({mode:'closed'})
  root.innerHTML=`<style>
  *{box-sizing:border-box}
  section{position:relative;overflow:hidden;display:flex;align-items:center;width:100%;height:100%;background:linear-gradient(110deg,#161621 5%,#0d0e17 64%,#20212c);color:#faf9ef;border-top:3px solid #06070c}
  section:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(124deg,transparent 0 7px,#fff1 7px 9px);opacity:.28;clip-path:polygon(72% 0,100% 0,100% 100%,65% 100%)}
  .timer{position:absolute;height:4px;bottom:0;left:0;width:100%;transform-origin:0 50%;background:#e5ff28}
  aside{width:123px;flex:none;text-align:center;margin:0 27px 0 0;padding:4px 0 0 4px;position:relative;transform:skew(-10deg);color:#101119}
  aside:before{content:"";position:absolute;inset:-32px 0 -32px -28px;background:#e5ff28;z-index:-1;box-shadow:4px 0 #11111b,8px 0 #e5ff28}
  header{font:400 18px/1 Print;letter-spacing:1.9px}
  span{display:inline-block;font:400 48px/1.26 Drive}
  small{font:400 22px/1 Print;color:#444729}
  article{white-space:nowrap;position:relative}
  strong{display:block;color:#fffff6;font:400 37px/1.27 Drive;transform:skew(-8deg);text-transform:uppercase;letter-spacing:.1px}
  p{margin:5px 0 1px;color:#e3e3ed;font:600 22px/1.22 Body,Arial,sans-serif}
  nav{margin-left:auto;margin-right:35px;display:flex;align-items:center;gap:8px;transform:skew(-6deg)}
  kbd{display:grid;place-items:center;min-width:55px;height:55px;padding:2px 13px 0;background:#292b38;border:2px solid #888c9f;border-radius:6px;box-shadow:0 5px #66697a,0 8px #030306;color:#fcfcff;font:400 26px/1 Print;text-transform:uppercase}
  kbd.done{background:#152a31;border-color:#50cbc9;box-shadow:0 4px #337b7e,0 7px #030306;color:#6afaf5}
  kbd.on{background:#e7ff28;color:#0c0c14;border-color:#f5ff9b;box-shadow:0 1px #929f2c,0 0 18px #eeff2360;translate:0 4px}
  i{font:700 25px/1 Arial;color:#c4c5d0}
  i.next{font-size:32px;color:#fff}
  </style><section><aside><header>CLAVIER</header><span></span><small></small></aside><article><strong></strong><p></p></article><nav></nav><div class="timer"></div></section>`
  document.body.appendChild(cadre)
  const get=selector=>root.querySelector(selector)
  const num=n=>String(n).padStart(2,'0')
  get('small').textContent=' / '+num(etapes.length)
  const tenues=new Set()
  const code=e=>e.code==='Space'?'Space':e.key
  window.addEventListener('keydown',e=>tenues.add(code(e)),true)
  window.addEventListener('keyup',e=>tenues.delete(code(e)),true)
  let index=-1
  const caps=[]
  const ajouter=(tag,texte,classe='')=>{
    const el=document.createElement(tag)
    el.className=classe
    el.textContent=texte
    get('nav').appendChild(el)
    return el
  }
  const series=new Map([[742,3],[920,2],[1148,3],[1356,4]])
  window.__guideClavier=t=>{
    // Éviter de livrer une explication dont la commande ne passe plus.
    if(series.has(t)&&Number(document.querySelector('#combo0 b')?.textContent)!==series.get(t))
      throw Error('Série de '+series.get(t)+' coups attendue au pas '+t)
    if(t===540&&!(parseInt(document.querySelector('#hp1')?.textContent)<100))
      throw Error('Le pied sauté doit toucher le mannequin')
    if(t===1456&&parseInt(document.querySelector('#hp1')?.textContent)!==100)
      throw Error('Le raccourci R doit rétablir les points de vie')
    if(index+1<etapes.length&&t===etapes[index+1][0]){
      const [,titre,detail,groupes]=etapes[++index]
      get('span').textContent=num(index+1)
      get('strong').textContent=titre
      get('p').textContent=detail
      get('nav').replaceChildren()
      caps.length=0
      for(const [depart,touches] of groupes){
        if(caps.length)ajouter('i','→','next')
        let premier=true
        for(const [touche,duree] of Object.entries(touches)){
          if(!premier)ajouter('i','+')
          premier=false
          const el=ajouter('kbd',({Enter:'Entrée',Space:'Espace'})[touche]??touche)
          caps.push({el,touche,depart,duree})
        }
      }
      if(get('article').getBoundingClientRect().right+10>get('nav').getBoundingClientRect().left)
        throw Error('Légende trop longue, étape '+(index+1))
    }
    for(const {el,touche,depart,duree} of caps){
      const on=t>=depart&&t<depart+duree
      if(on&&!tenues.has(touche))throw Error('Événement clavier manquant '+touche+' au pas '+t)
      el.className=on?'on':t>=depart+duree?'done':''
    }
    get('.timer').style.transform='scaleX('+((t+1)/fin)+')'
  }
}
