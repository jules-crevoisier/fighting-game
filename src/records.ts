import {type Career,type Goal} from './career'
import {cast,pad,stages} from './data'
import {bar,nav,alert} from './home'
import {btn,icon,face,clean,ib,cash} from './marks'
import {names,levels,endings} from './routes'
import {accent} from './dyes'
import {options,figure} from './screens'
function log(c:Career){
  const me=c.profile
  if(!me.history.length)return `<div class="blank">${icon('fight')}<h2>Aucun combat terminé</h2><p>Le résultat de chaque duel apparaîtra ici. Tu pourras revoir tes trois derniers combats hors Wi-Fi.</p>${btn('play','Jouer'+icon('speed'),'primary')}</div>`
  return `<div class="list-scroll fights" tabindex="0">${me.history.map(m=>{
    const f=cast[m.hero],a=cast[m.opponent],at=new Date(m.at)
    const tape=me.replays.find(x=>x.id===m.id)
    return `<div class="rec"><div class="duel-faces">${face(m.hero,tape?.skins[0])}${face(m.opponent,tape?.skins[1])}</div>
      <div class="rec-mode"><h3>${f.name} <i>vs</i> ${a.name}</h3>
      <p>${names[m.mode]} · ${stages[m.stage].name}</p></div>
      <div class="rec-date">${pad(at.getDate())}/${pad(at.getMonth()+1)} · ${pad(at.getHours())} h ${pad(at.getMinutes())}</div>
      <h3 class="${m.won?'ink':'hot'}">${m.won?'Victoire':'Défaite'}</h3>
      <b>${m.score[0]} – ${m.score[1]}</b>
      <div class="rec-replay">${tape?btn('replay:'+tape.id,icon('replay')+'Revoir','action'):''}</div></div>`
  }).join('')}</div>`
}
export function profile(c:Career,hero:number,tab:number,archive=hero){
  const p=c.profile,s=p.stats,r=c.rank
  const facts=`<div class="records enter">
    <article class="passport">
      <div class="row">${face(hero,p.heroes[hero].skin)}<div><span class="micro ink">Niveau ${r.level}</span><div class="row"><h2>${clean(p.name)}</h2>${ib('edit','edit','Modifier le pseudo')}</div></div></div>
      <div class="spread"><h3>Progression</h3><span>${r.current} / ${r.next} XP</span></div>${bar(r.current,r.next)}
      <div class="figures">${figure(p.matches,'Duels')+figure(p.wins,'Victoires')+figure(p.matches?Math.round(p.wins/p.matches*100)+' %':'–','Réussite')}</div>
      <div class="figures">${figure(p.bestStreak,'Série max.')+figure(s.maxCombo,'Combo max.')+figure(p.arcadeWins,'Tours libérées')}</div>
    </article>
    <div class="ranks">
      <div class="rank-line micro"><span>Combattant</span><span>Maîtrise</span><span>Duels</span><span>Victoires</span></div>
      ${p.heroes.map((h,i)=>{
        const level=c.mastery(i)
        return btn('openHero:'+i,`<span class="row">${face(i,h.skin)}<strong>${cast[i].name}</strong></span>
          <span class="levels"><span>Niv. ${level.level}</span>${bar(level.current,level.next)}</span><span>${h.matches}</span><span>${h.wins}</span>`,'rank-line')
      }).join('')}
    </div>
    </div>`
  return `${nav('Carrière',btn('transfer',icon('shuffle')+'Transférer','action','Transférer le profil')+btn('missions',icon('missions')+'Missions','action '+alert(c))+ib('settings','settings','Réglages'))}
    ${tab===2?'<div class="archive-turn" data-orbit="actor"></div>':''}<section class="ledger${tab===2?' albums':''}"><div class="spread">${options('career',['Bilan','Historique','La Tour'],tab)}${tab===2?'':cash(p.coins)}</div>${tab===2?tower(c,archive):tab?log(c):facts}
      <div class="save-state">${c.saved?(c.limited?'Espace limité, certains replays ne sont plus disponibles.':'Profil enregistré sur cet appareil'):'Stockage indisponible. Les progrès seront perdus en fermant le jeu.'}</div>
    </section>`
}
function goal(g:Goal){
  const ready=g.ready,claimed=g.claimed
  return `<div class="objective ${ready?'valid':claimed?'done':''}">
    <div class="seal">${icon(claimed?'check':ready?'career':'challenge')}</div>
    <div class="desc"><h3>${g.title}</h3><p>${g.description}</p></div>
    <div class="goal-track"><b>${g.current.toLocaleString('fr-FR')} / ${g.target.toLocaleString('fr-FR')}</b>${bar(g.current,g.target)}</div>
    <div class="prize">${cash(g.coins)} <b>+${g.xp} XP</b></div>
    ${ready?btn('claim:'+g.id,'Réclamer','primary'):claimed?'<span class="claim-text ink">Obtenu</span>':'<span class="claim-text">En cours</span>'}
    </div>`
}
export function missions(c:Career,tab:number){
  const daily=c.daily,ach=c.achievements
  const goals=tab?ach:daily
  const details=tab?'Défis permanents':'Nouvelles missions à minuit'
  const choices=['Du jour','Succès']
  for(const [i,pool] of [daily,ach].entries()){
    const n=pool.filter(x=>x.ready).length
    if(n)choices[i]+=' ('+n+')'
  }
  return `${nav('Missions',cash(c.profile.coins)+btn('closet',icon('wolf')+'Tenues','action'))}
    <section class="ledger">
      <div class="spread">${options('goals',choices,tab)}<span class="tagline quiet">${details}</span></div>
      <div class="objectives list-scroll ${tab?'all':''}" tabindex="0">${goals.map(goal).join('')}</div>
      <p class="save-state">${goals.filter(g=>g.claimed).length} / ${goals.length} récompenses obtenues &nbsp; · &nbsp; Le dojo et les replays ne comptent pas.</p>
    </section>`
}
// L'archive conserve les dénouements sur tous les formats de combat.
// Consulter un autre masque ne change pas le héros actif sur l'accueil.
function tower(c:Career,index:number){
  const me=c.profile,f=cast[index]
  const read=(id:number)=>levels.some((_,k)=>c.cleared(id,k))
  const total=cast.filter((_,k)=>read(k)).length
  const portrait=cast.map((h,i)=>{
    const stats=levels.map((_,k)=>c.cleared(i,k))
    const color=accent(i,me.heroes[i].skin)
    return btn('archive:'+i,`${face(i,me.heroes[i].skin)}<span><b>${h.name}</b>
      <span class="rank-stamps">${stats.map(x=>`<i class="${x?'lit':''}"></i>`).join('')}</span></span>
      ${icon(read(i)?'campaign':'lock')}`,'archive-mask',h.name,
      `style="--tone:${color}" aria-pressed="${index===i}"`)
  }).join('')
  const entries=[1,2].map(n=>`<div class="archive-line"><b>${n} manche${n===2?'s':''}</b>
    ${levels.map((label,j)=>{
      const part=c.checkpoint(index,j,n),ended=c.cleared(index,j,n)
      const action=part?'Reprendre · '+(part+1)+'/3':ended?'Rejouer':'Démarrer'
      const word=ended?icon('check'):icon('next')
      const legs=part||Number(ended)*3
      const meter=[1,2,3].map(i=>'<i class="'+(i<=legs?'lit':'')+'"></i>').join('')
      return btn('ascent:'+index+':'+j+':'+n,'<span>'+label+'<small class="rank-stamps">'+meter+'</small></span>'+word,`option climb ${part?'started':''}`,
        f.name+' · '+label+' · '+n+(n===1?' manche':' manches')+' · '+action)
    }).join('')}</div>`).join('')
  return `<article class="archive enter" style="--tone:${accent(index,me.heroes[index].skin)}">
    <div class="archive-list">${portrait}</div>
    <div class="dispatch">
      <div class="spread"><div class="tagline ink">${read(index)?'Épilogue':'Avant le premier relais'}</div><span class="micro quiet">${total} / 4 récits</span></div>
      <h2>${f.title}</h2><p>${read(index)?endings[index]:f.lore}</p>
      <div class="archive-grid">
        <div class="spread"><b class="micro ink">Lancer le parcours</b><span class="micro">3 relais</span></div>
        ${entries}
      </div>
    </div>
  </article>`
}
