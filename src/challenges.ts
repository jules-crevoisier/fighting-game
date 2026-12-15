import {cast,pad} from './data'
import {trials,type TrialRun} from './trials'
import {SEAL_CREDITS,SEAL_XP,type Career} from './career'
import {btn,ib,icon,cash} from './marks'
import type {Setup} from './routes'
import {ui,$} from './viewport'

export const roman=['I','II','III']

export function scrolls(g:Setup,c:Career){
  const total=c.badges(g.hero)
  const rows=trials(g.hero).map(({name,tiers},index)=>{
    const seals=c.seal(g.hero,index)
    const selected=g.trial?.index===index
    const buttons=tiers.map(({text,steps},n)=>{
      const key=`test:${index}:${n}`
      return btn(key,`<em>${n<seals?icon('check'):roman[n]}</em><span>${steps.join(' › ')}</span>`,
        'dojo-seal'+(n<seals?' stamped':'')+(selected&&n===g.trial?.tier?' selected':''),
        `${name} · Sceau ${n+1}${n<seals?' obtenu':''} · ${text}`)
    })
    return `<section class="dojo-row"><h3><span>${pad(index+1)}</span>${name}</h3>${buttons.join('')}</section>`
  })
  return `<div class="spread dojo-guide">
    <strong>${icon('dojo')}${cast[g.hero].name} <em>${total} / 12</em></strong>
    <span>Par nouveau sceau &nbsp; +${SEAL_XP} XP &nbsp; ${cash(SEAL_CREDITS)}</span>
    </div><div class="dojo-book">${rows.join('')}</div>
    <div class="spread dojo-exit">${btn('lessons',icon('prev')+'Les bases','action')}
    <span>Choisis un sceau pour voir la démo.</span>
    ${btn('lesson:-1','Libre'+icon('next'),'action')}</div>`
}

function examplePad(trial?:TrialRun){
  const input=trial?.status==='demo'?trial.keys:undefined
  for(const node of ui.querySelectorAll<HTMLElement>('[data-pad]')){
    const name=node.dataset.pad as 'light'|'heavy'|'skill'|'super'|'guard'|'dash'
    node.classList.toggle('guided',!!input?.[name])
  }
}

export function resetTrial(){
  examplePad()
  $('lesson').classList.remove('in-trial')
}

/** Les quatre zones de texte peuvent changer pendant une pression. Les boutons
 * eux-mêmes sont conservés jusqu'à la fin de la tentative. */
export class ChallengeBar {
  private texts:HTMLElement[]
  private steps:HTMLElement[]
  private phase=''
  private gesture=''
  private progress=-1
  private panel:HTMLElement
  private next:HTMLButtonElement
  constructor(readonly run:TrialRun){
    const panel=this.panel=$('lesson')
    panel.classList.add('in-trial')
    panel.innerHTML=ib('again','retry','Replacer')+
      btn('masks',`<span class="test-state"></span><strong>${run.trial.name} <i>${roman[run.tier]}</i></strong>
      <span class="test-task"></span>
      <span class="test-combo">${run.goal.steps.map(g=>`<b>${g}</b>`).join('')}</span>`,'test-hint','Choisir une épreuve')+
      ib('demo','film','Démonstration')
    this.texts=[panel.querySelector('.test-state')!,panel.querySelector('.test-task')!]
    this.steps=[...panel.querySelectorAll<HTMLElement>('.test-combo b')]
    this.next=panel.lastElementChild as HTMLButtonElement
    this.update()
  }
  update(gained=0){
    const t=this.run,status=t.status
    const command=status==='demo'?t.command:''
    if(status!==this.phase||command!==this.gesture){
      examplePad(t)
      this.gesture=command
      const changed=this.phase!==status
      this.phase=this.panel.dataset.phase=status
      const won=status==='won'
      this.texts[0].textContent=status==='play'?'À toi':status==='failed'?'Raté':
        status==='shown'?'Prêt ?':won?'Réussi':'Démo'
      if(changed){
        const final=t.tier===2&&t.index===3
        this.next.dataset.cmd=won?'tier':'demo'
        this.next.innerHTML=icon(won?(final?'dojo':'next'):'film')
        this.next.setAttribute('aria-label',won?final?'Épreuves':'Sceau suivant':'Démonstration')
      }
    }
    const task=this.texts[1]
    if(status==='won'&&gained){
      task.innerHTML=`Sceau obtenu <em>+${SEAL_XP*gained} XP</em> ${cash(SEAL_CREDITS*gained)}`
    }else if(status!=='won'||!task.children.length){
      const label=status==='failed'||status==='shown'||status==='won'?t.tip:
        command?'Geste  ·  '+command:status==='play'&&t.progress&&t.tip?t.tip:t.goal.text
      if(task.textContent!==label)task.textContent=label
    }
    if(t.progress!==this.progress){
      this.progress=t.progress
      this.steps.forEach((s,i)=>s.className=i<t.progress?'done':i===t.progress?'now':'')
    }
  }
}
