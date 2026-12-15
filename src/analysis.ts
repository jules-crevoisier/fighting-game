import type {Final} from './session'
import type {Stats} from './combat'
import type {Setup} from './routes'
import {btn,icon,face,clean,ib} from './marks'
import {cast} from './data'
import {accent} from './dyes'

const fields:[keyof Stats,string][]=[
  ['damage','Dégâts'],['hits','Impacts'],['maxCombo','Combo max.'],['specials','Spéciaux'],
  ['supers','Supers'],['dashes','Dashs'],['throws','Saisies'],['blocks','Blocages'],['parries','Parades']
]
export function analysis(final:Final,g:Setup,point:number,online:boolean){
  const c=final.winner,pair=g.mode==='local'
  const focus=pair?point:final.side
  const tip=final.tips?.[pair?point:0],hero=c.fighters[focus]
  const summary=fields.map(([field,name])=>{
    const a=c.stats[0][field],b=c.stats[1][field]
    const high=Math.max(a,b,1)
    const cell=(value:number,other:number)=>`<span class="${value>other?'better':''}"><b>${value.toLocaleString('fr-FR')}</b><i style="--score:${100*value/high}%"></i></span>`
    return `<li>${cell(a,b)}<label>${name}</label>${cell(b,a)}</li>`
  }).join('')
  const profiles=c.fighters.map((f,i)=>{
    const name=cast[f.id].name,title=`J${i+1} · ${name}`
    const front=`${face(f.id,final.skins[i])}<span><em>${pair||i!==focus?'J'+(i+1):'Toi'}</em>${name}</span><b>${c.wins[i]}</b>`
    return pair?btn('point:'+i,front,'review-mask '+(focus===i?'focus':''),'Conseil pour '+title,`aria-pressed="${focus===i}"`):`<div class="review-mask">${front}</div>`
  }).join('')
  const film=final.film&&!online?btn('film',icon('play')+'Revoir','action','Revoir le duel'):''
  const launch=tip&&!online?btn('practice',icon('dojo')+'Essayer au dojo','primary'):''
  const hue=accent(hero.id,final.skins[focus])
  const action=tip?`<h3>${clean(tip.fact)}</h3><p>${clean(tip.tip)}</p>
    <div class="lesson-cue">${icon(tip.trial?'challenge':'dojo')}<span><small>${tip.trial?'Épreuve du masque':'Exercice '+(tip.lesson+1)}</small><b>${clean(tip.label)}</b></span></div>`:
    `<h3>Observe le duel</h3><p>Compare la portée des coups et repère la première ouverture après chaque blocage.</p>`
  return `<div class="veil"><article class="window review-window" role="dialog" aria-modal="true" aria-label="Analyse du duel">
    <header class="spread"><h2>Analyse du duel</h2>${pair?'<small>Touche ton masque pour voir ton conseil</small>':''}${ib('back','close','Bilan du duel')}</header>
    <section class="review-pair"><div><div class="review-masks">${profiles}</div><ul class="review-bars">${summary}</ul></div>
      <section class="advice" style="--dye:${hue}">
        <div class="tip-hero">${face(hero.id,final.skins[focus])}<span>${pair?'J'+(focus+1)+' · ':''}${cast[hero.id].name}<b>Conseil</b></span></div>
        ${action}
        <footer>${online?btn('back',icon('back')+'Retour au bilan','action'):film+launch}</footer>
      </section>
    </section>
  </article></div>`
}
