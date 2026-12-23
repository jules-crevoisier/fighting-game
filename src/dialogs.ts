import {keyName,shortcuts,formatKey} from './keys'
import type {Setup,Modal} from './routes'
import {dummies,endings,localWifi} from './routes'
import {preferences as pref,type Preferences} from './preferences'
import type {Career} from './career'
import {price,namesByHero} from './dyes'
import {cast} from './data'
import {icon,btn,ib,clean,cash} from './marks'
import {options} from './screens'
import {lessons} from './lessons'
import {scrolls} from './challenges'
import {trials} from './trials'
export function box(title:string,html:string,cls=''){
  return `<div class="veil"><article class="window ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
    <header class="spread"><h2>${title}</h2>${ib('back','close','Fermer')}</header>
    ${html}</article></div>`
}
function slider(key:keyof Preferences,title:string,min=0,max=100){
  const value=Number(pref[key])
  return `<label class="field"><b>${title}</b><input aria-label="${title}" type="range" min="${min}" max="${max}" data-option="${key}" value="${value}"><output>${value} %</output></label>`
}
function toggle(key:keyof Preferences,title:string,negative=false){
  const state=!!pref[key]!==negative
  return `<div class="field"><b>${title}</b>${btn('toggle:'+key,state?'Oui':'Non','switch '+(state?'active':''),title,'aria-pressed="'+state+'"')}</div>`
}
function settings(){
  return box('Réglages',`<div class="columns">
    <div><h3>Son et commandes</h3>
      ${toggle('mute','Audio',true)}
      ${slider('music','Musique')+slider('sfx','Effets sonores')+toggle('vibration','Vibrations')+toggle('left','Mode gaucher')}
    </div>
    <div><h3>Image</h3>
      <div class="field">${options('quality',['Éco','Équilibré','Ultra'],pref.quality)}</div>
      ${slider('buttons','Taille tactile',83,124)+slider('opacity','Opacité tactile',34,100)+toggle('reduced','Effets atténués')+toggle('assist','Aide au combat')}
    </div></div>
    <footer class="spread">${btn('about','Crédits','action')+btn('moves',icon('local')+'Commandes','action')+btn('padEditor',icon('pan')+'Disposition','action','Disposition tactile')+btn('back',icon('check')+'Terminé','primary')}</footer>`,'large settings')
}
function guide(tab:number,hero:number){
  const key=(id:number)=>clean([keyName(id),...shortcuts(id).map(k=>formatKey(k))].join(' / '))
  const motion=(side:number)=>[2,0,3,1].map(i=>key(i+10*side).split(' / ')[0]).join(' ')
  const data=cast[hero]
  const pad=[
    ['light','Poing','X / Carré'],['heavy','Pied','Y / Triangle'],['skill','Spécial','B / Rond'],
    ['guard','Garde','LT / LB'],['dash','Dash','RB'],['super','Super','RT']
  ]
  const recipe=(list:string[][])=>list.map(([title,d])=>`<div class="recipe"><b>${title}</b><p>${d}</p></div>`).join('')
  const [low,air,tip]=[
    ['Griffe montante · Glisse sous la garde haute, puis projette.','Piqué · Rebondis à l’impact et repars avec Dash.','Après le deuxième impact de la glissade, saute et enchaîne Poing puis Pied.'],
    ['Aspiration · Ramène le rival à portée de poing.','Réacteur · Traverse les airs coude en avant.','Après l’aspiration, maintiens Poing pour lancer la série au contact.'],
    ['Onde rase · Recule en envoyant une onde au sol.','Retour · Tire en diagonale vers le bas et recule.','Utilise tes deux ruées en vol pour choisir la distance avant de tirer.'],
    ['Étau · Avance, saisis la garde et projette en hauteur.','Séisme · Écrase la cible ou frappe le sol à la réception.','Saute dès qu’Étau projette le rival, puis frappe en l’air.']
  ][hero]
  const rows=tab===3?'<div id="bindings"></div>':tab===0?
    `<div class="pad-row head"><b>Action</b><b>Clavier J1</b><b>Clavier J2</b><b>Manette</b></div>`+
    pad.map(([symbol,title,c],n)=>`<div class="pad-row"><b>${icon(symbol)}${title}</b><span>${key(n+4)}</span><span>${key(n+14)}</span><span>${c}</span></div>`).join('')+
    `<p>Déplacement J1 · ${motion(0)}. J2 · ${motion(1)}. Haut ou A / Croix pour sauter. Bas pour s’accroupir. Échap ou Start pour la pause. Modifie tes touches dans Clavier.</p>`:
    tab===1?recipe([
      ['Approche','Dash + Poing. Maintiens Poing pour trois coups au contact.'],
      ['Course','Garde Avant et Dash enfoncés. Freine avec Garde.'],
      ['Uppercut','Bas + Poing. Saute à l’impact puis fais Poing et Pied.'],
      ['Balayage','Bas + Pied touche sous une garde haute.'],
      ['Projection','Tout près, Avant + Pied bat la garde.'],
      ['En vol','Poing puis Pied ou Spécial. Une ruée en vol, deux pour Goéland.'],
      ['Relance','Dash à l’impact coûte 25 % de Super. Une fois par série.'],
      ['Super','Jauge pleine, presse Super après un coup au sol ou un Spécial.']
    ]):tab===4?recipe([
      ['Garde','Maintiens Garde ou recule. Dans les airs, garde aussi.'],
      ['Garde basse','Bas + Arrière ou Bas + Garde. Relève-toi face à un saut.'],
      ['Parade','Presse Garde juste avant l’impact à la bonne hauteur.'],
      ['Esquive','Arrière + Dash ou deux appuis vers l’arrière.'],
      ['Déprise','Face à une projection normale, fais aussi Avant + Pied.'],
      ['Évasion','Sous les coups ou en blocage, presse Garde + Dash.'],
      ['Une par manche','Évasion repousse le rival, sauf contre une saisie ou un Super.'],
      ['Relevé rapide','Au sol, maintiens une direction pour te relever en glissant.']
    ]):
    `<div class="tagline ink">${data.name} · ${data.role}</div>`+recipe([
      ['Spécial',data.skill+' · '+data.hint],
      ['Bas + Spécial',low],
      ['En vol + Spécial',air],
      ['Super',data.ult+' · Remplis la jauge en frappant ou en encaissant.'],
      ['À essayer',tip]
    ])+`<p>Les trois spéciaux partagent la recharge affichée sur le bouton.</p>`
  return box('Commandes',options('guide',['Touches','Techniques',data.name,'Clavier','Défense'],tab)+`<div class="guide">${rows}</div>`,'large manual')
}
function pause(g:Setup,replay:boolean){
  if(g.mode==='lan'&&!replay)return box('Duel en cours',`<p>Le combat continue dans le salon. Si tu le quittes, le duel s’arrête pour vous deux.</p><div class="end">${btn('leave','Quitter','action')+btn('resume','Revenir','primary')}</div>`)
  const dojo=g.mode==='dojo',extra=dojo?btn('training',icon('dojo')+'Entraînement','action')+btn('camera',icon('orbit')+'Caméra libre','action'):''
  return box('Pause',`<div class="pause-menu">
    ${btn('resume',icon('play')+'Reprendre','primary')}
    ${extra}
    ${btn(replay?'rewind':'retry',icon('retry')+'Recommencer','action')}
    ${btn('moves',icon('local')+'Commandes','action')}
    ${btn('settings',icon('settings')+'Réglages','action')}
    ${btn(g.afterMatch?'report':replay?'history':'cancel',g.afterMatch?icon('back')+'Bilan du duel':icon('home')+(replay?'Historique':'Quitter'),'action')}
    </div>`,'pause-window')
}
function exercise(g:Setup){
  return box('Entraînement',`<h3 class="ink">Mannequin</h3>
    <div class="dummy-choices">${Object.entries(dummies).map(([id,name])=>btn('setDummy:'+id,name,'option '+(id===g.dummy?'active':''))).join('')}</div>
    <h3 class="ink">Exercice</h3><div class="spread">${btn(g.trial?'masks':'lessons',(g.trial?trials(g.hero)[g.trial.index].name:lessons[g.lesson]?.name||'Libre')+icon('next'),'action')+btn('reset',icon('retry')+'Replacer','action')}</div>
    <footer class="end">${btn('resume','Reprendre'+icon('play'),'primary')}</footer>`,'dojo-window')
}
function tutorial(g:Setup,c:Career){
  const exercises=lessons.map(({name},i)=>{
    const done=!!(c.lessons&1<<i)
    return btn('lesson:'+i,`<em>${i+1}</em>${name}${done?icon('check'):''}`,'action '+(g.lesson===i?'current':''))
  })
  return box('Exercices',`<div class="lesson-list">${exercises.join('')}</div><div class="spread">${btn('lesson:-1','Entraînement libre','action')+btn('masks',icon('challenge')+'Épreuves de '+cast[g.hero].name+icon('next'),'primary')}</div>`,'large basics')
}
export function dialog(key:Modal,c:Career,g:Setup,id:number,tab=0,replay=false,message='',dye=1){
  const h=cast[id]
  switch(key){
    case 'pause':return pause(g,replay)
    case 'settings':return settings()
    case 'training':return exercise(g)
    case 'lessons':return tutorial(g,c)
    case 'masks':return box('Épreuves',scrolls(g,c),'large scrolls')
    case 'moves':return guide(tab,id)
    case 'about':return box('Crédits',`<div><h2 class="ink">Fangshift</h2><p>Jeu de combat 3D · Édition 1.0</p></div>
      <p>Direction des personnages et planches originales fournies par le créateur du projet. Modélisation, simulation textile, animation, musique et effets réalisés pour Fangshift.</p>
      <p>Création 3D avec Blender. Moteur graphique Three.js. Compression fflate. Police Barlow de Jeremy Tribby, Anton de Vernon Adams et Permanent Marker de Font Diner.</p>
      <p>Licences MIT et SIL Open Font License disponibles avec les sources. Les données de carrière restent sur l’appareil.</p>`,'credits')
    case 'edit':return box('Profil',`<label class="stack"><b>Pseudo</b><input id="nickname" type="text" maxlength="14" value="${clean(c.profile.name)}" autocomplete="off"></label>
      <p>De 1 à 14 caractères. Commence par une lettre ou un chiffre.</p>
      <div class="end">${btn('saveName','Valider'+icon('check'),'primary')}</div>`)
    case 'confirm':return box('Débloquer la tenue',`<p>Utiliser ${price(dye)} crédits pour le coloris ${namesByHero[id][dye]} de ${h.name} et l’équiper maintenant ?</p>
      <div class="spread"><span>Solde</span>${cash(c.profile.coins)}</div><div class="end">${btn('back','Annuler','action')+btn('purchase','Confirmer','primary')}</div>`)
    case 'wifi':
      if(localWifi())return box('Duel Wi-Fi',`<p>Utilise l’édition Wi-Fi sur les deux Android, connectés au même réseau privé.</p>
        <ol><li>L’hôte choisit l’arène et crée un salon.</li><li>L’invité saisit le code court. Si la recherche échoue, essaie le code direct affiché chez l’hôte.</li><li>Comparez les six chiffres affichés sur les deux écrans avant de confirmer l’invitation.</li></ol>
        <p>Restez dans le jeu jusqu’à la fin du combat. Le Wi-Fi de certains hôtels ou réseaux invités empêche les téléphones de communiquer.</p>`,'credits')
      return box('Duel Wi-Fi',`<p>Pour jouer sur deux écrans, lance le serveur Fangshift sur un ordinateur du même réseau Wi-Fi.</p>
      <ol><li>Dans le dossier du jeu sur le PC, lance <b>Duel Wi-Fi.cmd</b>.</li><li>Ouvre l’adresse locale affichée dans le navigateur des deux appareils.</li><li>Choisis <b>Jouer › Duel Wi-Fi</b>. Crée un salon et partage le code à quatre chiffres avec ton adversaire.</li></ol>
      <p>Les deux joueurs utilisent la version navigateur servie par le PC. Les profils de chaque appareil restent séparés.</p>`,'credits')
    case 'cancel':return box('Quitter le combat',`<p>La manche en cours sera perdue. Les récompenses des duels terminés sont conservées.</p><div class="end">${btn('home','Quitter','action')+btn('resume','Reprendre','primary')}</div>`)
    case 'ending':return `<article class="chapter final-story enter" role="dialog" aria-modal="true" aria-label="Épilogue">
      <span class="tagline ink">Épilogue &nbsp; / &nbsp; Le bal du port</span>
      <h1>Raison jusqu’à l’été</h1><h2>${h.name}</h2><p>${endings[id]}</p>
      <div class="row">${ib('back','back','Voir le bilan')}${btn('home','Accueil'+icon('home'),'primary')}</div></article>`
    case 'disconnect':return box('Salon fermé',`<p>${clean(message)}</p><div class="end">${btn('leave','Retour','primary')}</div>`)
    default:return ''
  }
}
