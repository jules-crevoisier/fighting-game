import {cast,pad,stages} from './data'
import type {Career} from './career'
import {accent,cloth,owns,namesByHero,price} from './dyes'
import type {LanClient} from './lan'
import type {NativeRoom} from './wifi'
import type {Final} from './session'
import {preferences as pref} from './preferences'
import {bar,nav,confetti,dragzone} from './home'
import {trials} from './trials'
import {btn,icon,face,clean,ib,cash} from './marks'
import {type Setup,levels,names,rounds,passages,dummies,hasLan,localWifi} from './routes'

export function options(key:string,choices:string[],chosen:number,cls=''){
  return `<div class="slat ${cls}">${choices.map((v,i)=>btn(key+':'+i,v,'option '+(i===chosen?'active':''),'','aria-pressed="'+(i===chosen)+'"')).join('')}</div>`
}
const more=(label:string)=>icon('next')+label
function heroRow(c:Career,selected:number,other=-1,side=0,preview?:number){
  return `<div class="roster-icons">${cast.map((f,i)=>{
    const selectedHere=i===selected
    const skin=selectedHere&&preview!==undefined?preview:c.profile.heroes[i].skin^Number(side===1&&other===i)
    const marker=selectedHere?(other===-1?'':other===i?'J1 / J2':side===0?'J1':'J2'):i===other?(side===0?'J2':'J1'):''
    return btn('pick:'+i,face(i,skin)+`<span class="fighter-name">${f.name}</span>${marker?'<span class="flag">'+marker+'</span>':''}`,'tile '+(selectedHere?'selected':'')+(side===1?' second':''),f.name,'aria-pressed="'+selectedHere+'"')
  }).join('')}</div>`
}
export function gameModes(hero:number){
  const entry=(id:string,image:string,title:string,details:string)=>btn(id,icon(image)+`<span><b>${title}</b><small>${details}</small></span>`+icon('next'),'lane')
  return `${nav('Jouer',ib('moves','info','Commandes'))}${dragzone}${confetti(hero)}
  <nav class="modes enter">
    ${entry('arcade','campaign','Arcade','Trois adversaires jusqu’au bal du port')}
    ${entry('duel','fight','Duel rapide','Choisis un rival et une arène')}
    ${entry('local','local','Face-à-face','À deux sur le même écran')}
    ${entry('lan','lan','Duel Wi-Fi',hasLan()?'Crée ou rejoins un salon privé':'Deux écrans sur le même réseau')}
  </nav>`
}
export function gallery(c:Career,hero:number,skin:number,tab:number){
  const h=cast[hero],data=c.profile.heroes[hero],m=c.mastery(hero)
  function stat(n:number,title:string,i:number){
    return `<div class="aptitude"><b>${title}</b><span>${Array.from({length:5},(_,k)=>'<i class="'+(k<n?'earned':'')+'"></i>').join('')}</span></div>`
  }
  const moving=tab===1
  const story=`<p>${h.lore}</p><div class="aptitudes">${h.stats.map((n,i)=>stat(n,['Impact','Vitesse','Défense'][i],i)).join('')}</div>
    <button data-cmd="toDojo" class="mastery" aria-label="Épreuves du hangar"><span class="spread"><b>Maîtrise ${m.level}</b><span>${m.current} / ${m.next} XP</span></span>${bar(m.current,m.next)}<span class="spread"><b>Épreuves</b><span>${c.badges(hero)} / 12 ${icon('next')}</span></span></button>`
  const preview=`<p>${h.hint}</p><div class="exhibit"><span class="micro">Aperçu des mouvements</span>
    <div class="row">${btn('move:skill',icon('skill')+h.skill,'action')}${btn('move:super',icon('super')+h.ult,'action')}</div>
    <div class="row">${btn('move:kick',icon('heavy')+'Pied','action')}${btn('move:win',icon('career')+'Victoire','action')}</div></div>`
  const choice=(name:string,n:number)=>btn('dye:'+n,`<i style="--cloth:${cloth[hero][n]};--swatch:${accent(hero,n)}"></i>${name}${!owns(data,n)?icon('lock'):data.skin===n?icon('check'):''}`,'palette '+(skin===n?'chosen':''),name,`aria-pressed="${skin===n}"`)
  const personal=`<div class="palettes"><div class="swatches">${namesByHero[hero].map(choice).join('')}</div>
    ${!owns(data,skin)?btn('unlock',icon('lock')+'Débloquer '+cash(price(skin)),'primary'):btn('equip',data.skin===skin?icon('check')+'Équipé':'Équiper','primary','',data.skin===skin?'disabled':'')}
    <p>Gagne des crédits en combat et en mission.</p>
    </div>`
  return `${nav('Combattants',btn('photo',icon('camera')+'Studio','action studio-door')+btn('missions',cash(c.profile.coins),'action')+ib('moves','info','Commandes'))}
    ${dragzone}<div class="book-list">${heroRow(c,hero,-1,0,skin)}</div>
    <div class="book-tools">${ib('zoom','zoom','Zoom')}${ib('auto','orbit','Rotation automatique')}${ib('clay','clay','Rendu argile')}${ib('resetView','retry','Recentrer')}</div>
    <aside class="book-info">
      <div class="fighter-head"><span class="tagline" style="color:${skin?accent(hero,skin):h.light}">${h.role} &nbsp; / &nbsp; ${h.life.toLocaleString('fr-FR')} PV</span>
        <h1>${h.name}</h1><h3>${h.title}</h3>
      </div>
      ${options('book',['Identité','Techniques','Tenues'],tab)}
      <div class="book-copy enter">${tab===0?story:moving?preview:personal}</div>
      <div class="book-footer">${btn('dojo',icon('dojo')+'Hangar','action')}${btn('play','Jouer'+icon('speed'),'primary')}</div>
    </aside>`
}
export function roster(g:Setup,c:Career){
  const {mode,side}=g
  const hero=side?g.rival:g.hero,h=cast[hero]
  const train=mode==='dojo',arcade=mode==='arcade',lan=mode==='lan',local=mode==='local'
  const opponent=local?'J2':train?'Cible':'Rival'
  const switcher=(id:number,i:number,label:string)=>{
    const tone=c.profile.heroes[id].skin^Number(i===1&&g.rival===g.hero)
    const name=cast[id].name,player=label+' · '+name
    return btn('side:'+i,face(id,tone)+'<span><small>'+label+'</small>'+name+'</span>',
      'rival-switch '+(i===side?'chosen':''),player,'aria-pressed="'+(i===side)+'"')
  }
  const relay=arcade?c.checkpoint(g.hero,g.difficulty,g.rounds):0
  const switchers=arcade||lan?`<div class="tagline ink">Ton combattant</div>`:
    `<div class="duo">${switcher(g.hero,0,'J1')}${icon('fight')}${switcher(g.rival,1,opponent)}${ib('random','shuffle','Adversaire aléatoire')}</div>`
  const difficulty=`<div class="line"><b>Difficulté</b>${options('level',arcade?levels.map((level,i)=>level+(c.cleared(g.hero,i,g.rounds)?icon('check'):'')):levels,g.difficulty)}</div>`
  const count=`<div class="line"><b>Manches à gagner</b>${options('rounds',['1','2'],g.rounds-1)}</div>`
  const conf=train?
    `<div class="line"><b>Entraînement</b>${btn(g.trial?'masks':'lessons',(g.trial?trials(g.hero)[g.trial.index].name:g.lesson<0?'Libre':'Exercice '+(g.lesson+1))+icon('next'),'option')}</div>
    <div class="line"><b>${g.trial?'Sceau '+(g.trial.tier+1)+' / 3':'Mannequin'}</b>${g.trial?btn('lesson:-1','Mode libre'+icon('next'),'option'):btn('dummy',dummies[g.dummy]+icon('next'),'option')}</div>`:
    local?count+`<div class="line"><b>Commandes tactiles</b>${options('pads',['J1','J1 et J2'],Number(!!g.dualTouch))}</div>`:
    lan?'<p class="note">Les deux joueurs choisissent leur combattant. L’hôte choisit l’arène. Le premier à gagner deux manches remporte le duel.</p>':difficulty+count
  return `${nav(names[mode],ib('moves','info','Afficher les commandes'),'Sélection')}
    ${dragzone}${confetti(hero)}
    <div class="roster-pane">
      ${switchers}
      <div class="roster-name"><h1>${h.name}</h1><div><span class="tagline ink">${h.role}</span><b>${h.life.toLocaleString('fr-FR')} PV</b></div></div>
      <p class="roster-hint">${h.hint}</p>
      ${heroRow(c,hero,arcade||lan?-1:side?g.hero:g.rival,side)}
      <div class="config">${conf}</div>
      <div class="end${relay?' checkpoint':''}">${relay?btn('startOver','Du début','action'):''}
        ${btn('accept', (relay?'Reprendre · '+(relay+1)+'/3':arcade?'Parcours':'Arènes')+icon('speed'),'primary')}
      </div>
    </div>`
}
export function stageSelect(g:Setup){
  const h=stages[g.stage]
  return `${nav('Arène','',names[g.mode])}
    <section class="arena-select">
      <div class="stage-info"><span class="tagline">${h.region} &nbsp; / &nbsp; ${h.time}</span><h2>${h.name}</h2></div>
      <div class="stage-list">
        ${stages.map((s,i)=>btn('stage:'+i,'<b>'+pad(i+1)+'</b>'+s.name,'option '+(i===g.stage?'active':''))).join('')}
        ${ib('randomArena','shuffle','Arène aléatoire')}
      </div>
      ${btn('go',g.mode==='lan'?'Salon'+icon('lan'):g.mode==='dojo'?'Entrer'+icon('dojo'):'Combattre'+icon('fight'),'primary')}
    </section>`
}
export function chapter(g:Setup,c:Career){
  const index=g.progress,hero=g.route[index]
  return `${nav('Arcade','','Combat '+(index+1)+' / 3')}${dragzone}
    <div class="chapter enter">
      <div class="row line-up">${g.route.map((id,i)=>`<div class="road ${i===index?'now':i<index?'done':''}">${face(id,c.profile.heroes[id].skin)}${i<index?icon('check'):''}</div>`).join(icon('speed'))}</div>
      <div><span class="tagline ink">${stages[g.stage].name}</span><h1>${rounds[index]}</h1></div>
      <p>${passages[g.hero][index]}</p>
      <div class="rival"><span class="micro">Adversaire</span><h2>${cast[hero].name}</h2></div>
      ${btn('go','Combattre'+icon('fight'),'primary')}
    </div>`
}
export function lanRoom(g:Setup,peer?:LanClient,radio?:NativeRoom){
  if(localWifi()&&(!peer||peer.status==='closed'||peer.status==='error'))return wifiLobby(radio,peer?.message)
  const status=peer?.status||'idle',m=peer?.match
  const waiting=status==='waiting'||status==='connecting',ready=status==='ready'||status==='result'
  const description=peer?.message||'Lance le duel sur deux appareils connectés au même réseau.'
  const body=ready&&m&&peer?
    `<div class="checkin">${[m.p1,m.p2].map(({id,skin},i)=>`<div>${face(id,skin)}<h3>${cast[id].name}</h3><span class="${peer.ready[i]?'ink':''}">${peer.ready[i]?'Prêt':'En attente'}</span></div>`).join(icon('fight'))}</div>
     <p>${stages[m.stage].name} · Tu joues en J${peer.side+1}</p>
     ${btn('ready',peer.ready[peer.side]?'Annuler':'Je suis prêt'+icon('check'),'primary')}`:
    waiting?btn('leave','Annuler','action'):
    `${btn('host',icon('lan')+'Créer un salon','primary')}
    <div class="row"><input id="code" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Code" aria-label="Code de salon à 4 chiffres" autocomplete="off">
    ${btn('join','Rejoindre'+icon('next'),'action')}</div>`
  return `${nav('Duel Wi-Fi',ib('wifi','info','Aide réseau'))}${dragzone}
    <div class="room chapter">
      <h2>${peer?.code?'Salon &nbsp;'+peer.code:'Salon privé'}</h2>
      <p>${clean(description)}</p>${body}
    </div>`
}
export function result(outcome:Final,g:Setup,replay:boolean,online:boolean){
  const {winner:f,reward,side}=outcome
  const target=f.winner===side,draw=f.winner===-1,mode=g.mode,s=f.stats[side]
  const clear=mode==='arcade'&&target,final=clear&&g.progress===2
  const message=replay?'Fin du replay':draw?'Égalité':mode==='local'?'J'+(f.winner+1)+' gagne':final?'Raison jusqu’à l’été':target?'Victoire':'Défaite'
  const one=cast[f.fighters[side].id],two=cast[f.fighters[1-side].id]
  const m=reward?.after,old=reward?.before
  const cashout=reward&&m&&old?`<div class="payout ${reward.levelUp?'promoted':''}" style="--before:${100*old.current/old.next}%">
    <div class="spread"><b class="ink">+ ${reward.xp} XP</b>${reward.levelUp?'<b>Niveau '+m.level+' atteint</b>':'Niv. '+m.level} ${cash(reward.coins)}</div>${bar(m.current,m.next)}
    ${reward.masteryUp?'<div class="micro">Maîtrise de '+one.name+' augmentée</div>':''}
    </div>`:''
  const tools=(!replay?btn('analysis',icon('challenge')+'Analyse','action review-duel'):'')+ib('home','home','Accueil')
  const keys=replay?btn('history',g.afterMatch?'Bilan':'Historique','action')+btn('rewind',icon('retry')+'Revoir','primary'):
    online?btn('leave','Quitter','action')+btn('revanche','Revanche'+icon('retry'),'primary'):
    (clear?'':btn('reselect','Changer','action'))+
    btn(clear?'continue':'retry',clear?(final?'Épilogue':'Combat suivant')+icon('speed'):'Revanche'+icon('retry'),'primary')
  return `${nav(names[mode],tools,stages[g.stage].name)}${confetti(f.fighters[Math.max(0,f.winner)].id)}${dragzone}
    <div class="result-pane enter">
    <h1 class="${target?'ink':'hot'}">${message}</h1>
    <div class="score-final"><b>${one.name}</b> <span>${f.wins[side]} <i>/</i> ${f.wins[1-side]}</span> <b>${two.name}</b></div>
    <div>
      ${mode==='local'?'<div class="local-bilan ink">Bilan J'+(side+1)+'</div>':''}
      <div class="figures">${figure(s.damage.toLocaleString('fr-FR'),'Dégâts')+figure(s.maxCombo,'Combo max.')+figure(s.hits,'Impacts')+figure(s.parries,'Parades')}</div>
    </div>
    ${cashout}
    <div class="end">${keys}</div>
    </div>`
}
export function figure(n:number|string,label:string){return `<span><b>${n}</b><small>${label}</small></span>`}
function wifiLobby(radio?:NativeRoom,notice=''){
  const state=radio?.state
  const exit=btn('hangup','Annuler','action')
  let body=''
  if(radio&&state==='waiting'){
    const direct=radio.direct
    body=`<h2>Salon privé</h2>${radio.short?`<div><div class="tagline ink">Code du salon</div><strong>${clean(radio.code)}</strong></div>`:''}
      ${direct?`<div><div class="tagline quiet">Code direct</div><strong class="local-code">${clean(direct.slice(0,4)+' '+direct.slice(4))}</strong></div>`:''}
      <p>${radio.short?'Sur le même Wi-Fi, ton adversaire saisit les 4 chiffres. Si le salon reste introuvable, utilise le code direct.':'Demande à ton adversaire de saisir tout le code direct sur son écran.'}</p>${exit}`
  }else if(radio&&(state==='pair'||state==='approving')){
    body=`<div class="tagline ink">Salon ${clean(radio.code)}</div><h2>Vérification</h2>
      <strong>${clean(radio.proof.slice(0,3)+' '+radio.proof.slice(3))}</strong>
      <p>${state==='approving'?'Confirmation reçue. On attend l’autre joueur.':'Compare les six chiffres sur les deux écrans. Si un chiffre diffère, annule cette invitation.'}</p>
      <div class="row">${exit}${state==='pair'?btn('pair','Identiques'+icon('check'),'primary'):''}</div>`
  }else if(radio&&state==='connecting'){
    body=`<h2>${radio.host?'Ouverture':'Recherche'}</h2><p>Connexion au salon privé sur le réseau Wi-Fi…</p>${exit}`
  }else{
    body=`<h2>Salon privé</h2>
      <p>${clean(notice||radio?.failure||'Connecte les deux téléphones au même Wi-Fi. Un joueur crée le salon, l’autre entre le code affiché.')}</p>
      ${btn('host',icon('lan')+'Créer un salon','primary')}
      <div class="row"><input id="code" type="text" inputmode="numeric" enterkeyhint="go" maxlength="14" placeholder="Code" aria-label="Code de salon ou code direct" autocomplete="off">
      ${btn('join','Rejoindre'+icon('next'),'action')}</div>`
  }
  return `${nav('Duel Wi-Fi',ib('wifi','info','Aide réseau'))}${dragzone}<section class="chapter room phone-room">${body}</section>`
}
