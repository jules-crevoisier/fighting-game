import type {Career} from './career'
import {cast} from './data'
import {preferences as pref} from './preferences'
import {btn,icon,face,clean,ib,logo,cash} from './marks'
export const bar=(current:number,max:number)=>`<span class="bar"><i style="width:${100*Math.min(1,current/max)}%"></i></span>`
export function alert(c:Career){return [...c.daily,...c.achievements].some(g=>g.ready)?'alert':''}
export function nav(title:string,extra='',subtitle=''){
  return `<header class="top enter"><div class="row">${ib('back','back','Retour')}<h1>${title}</h1>${subtitle?' <span class="subline">'+subtitle+'</span>':''}</div><div class="right">${extra}</div></header>`
}
export function controls(){
  const showScreen=document.fullscreenEnabled&&!('FangshiftAndroid' in window)
  return `${ib('audio',pref.mute?'muted':'sound',pref.mute?'Activer le son':'Couper le son')}${showScreen?ib('fullscreen','fullscreen','Plein écran'):''}${ib('settings','settings','Réglages')}`
}
export function confetti(id:number){
  return `<div class="skybits visual">${Array.from({length:28},(_,i)=>`<i style="left:${(i*23+31)%97}%;animation-delay:-${i*1.14}s;animation-duration:${9+i*13%9}s;scale:${.22+i%5*.18};background:${i%4===0?'#14131e':i%3===0?'#fff':cast[id].color}"></i>`).join('')}</div>`
}
export const dragzone=`<div class="dragzone" data-orbit="actor"></div>`
export function switcher(id:number){
  const hero=cast[id]
  return `<div class="hero-switch">${ib('prev','prev','Combattant précédent')}
    ${btn('gallery',icon(id===2?'soundwave':hero.emblem)+`<span><em>${hero.role}</em><strong>${hero.name}</strong></span>`,'hero-title','Voir '+hero.name)}
    ${ib('next','next','Combattant suivant')}
    <div class="pips">${cast.map((_,i)=>`<i class="${i===id?'selected':''}"></i>`).join('')}</div>
  </div>`
}
export function lobby(c:Career,id:number){
  const p=c.profile,r=c.rank
  const avatar=face(id,p.heroes[id].skin)+`<span class="profile-name"><b>${clean(p.name)}</b><span class="rank">NIV. ${r.level} ${bar(r.current,r.next)}</span></span>`+icon('next')
  const item=(key:string,name:string,label:string)=>btn(key,icon(name)+label+icon(key==='play'?'speed':'next'),key)
  return `${confetti(id)}${dragzone}
    <header class="homebar">
      ${btn('profile',avatar,'profile','Profil de '+clean(p.name))}
      <div class="toolbar">
        ${btn('missions',cash(p.coins),'iconbtn','Crédits et missions')}
        ${ib('missions','missions','Missions',alert(c))}${controls()}
      </div>
    </header>
    <div class="lobby">${logo()}
      <nav class="lobbynav" aria-label="Menu principal">
        ${item('play','fight','Jouer')}
        ${item('dojo','dojo','Dojo')}
        ${item('gallery','wolf','Combattants')}
        ${item('profile','career','Carrière')}
      </nav>
    </div>
    ${switcher(id)}`
}
