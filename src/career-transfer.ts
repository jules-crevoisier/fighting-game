import type {Career,ProfileSummary} from './career'
import {INPUT_LIMIT} from './career-code'
import {btn,clean,face,ib,icon} from './marks'
import css from './career-transfer.css'

type Ticket=ReturnType<Career['previewCode']>
type Tab='out'|'in'|'undo'
const status={
  storage:'Écriture impossible. Vérifie le stockage local avant de réessayer.',
  quota:'Espace insuffisant pour garder ton profil précédent. Libère de la place et réessaie.',
  conflict:'Le profil a changé. Vérifie de nouveau le code.',
  future:'Ce profil provient d’une version plus récente du jeu.',
  same:'Ce profil est déjà sur cet appareil.'
}
const short=new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1})
const number=(n:number)=>n<1000000?n.toLocaleString('fr-FR'):short.format(n)
function card(title:string,p:ProfileSummary,incoming=false){
  const cell=(label:string,n:number)=>`<div><strong title="${n}">${number(n)}</strong><span>${label}</span></div>`
  return `<article class="port-card${incoming?' arrival':''}">
    <h3>${title}</h3>
    <div class="port-id">${face(p.hero,p.skin)}<div>
      <h2>${clean(p.name)}</h2>
      <div>Niv. ${number(p.level)} · ${number(p.xp)} XP</div>
    </div></div>
    <div class="port-grid">${cell('Duels',p.matches)+cell('Victoires',p.wins)+cell('Crédits',p.coins)}
      ${cell('Coloris',p.colors)+cell('Sceaux',p.seals)+cell('Tours',p.tours)}
      ${cell('Leçons',p.lessons)+cell('Succès',p.achievements)+cell('Missions',p.today)}</div>
  </article>`
}
const action=(id:string,label:string,cls='action')=>btn('port:'+id,label,cls)
const details=`<aside class="port-notes">
  <p><b>Le code emporte</b> ton pseudo, les stats, XP, crédits, maîtrises, coloris, leçons, sceaux, succès, missions du jour et parcours de la Tour.</p>
  <p><b>Sur cet appareil</b> restent l’historique, les replays, les séquences du mannequin et les réglages. Le code est privé, garde-le en lieu sûr.</p>
</aside>`

/** Le panneau est autonome. Aucun accès au presse-papiers à l'ouverture.
 * Toutes les actions, sauf Retour, restent dans le panneau. */
export function mountTransfer(host:HTMLElement,career:Career,refresh:()=>void){
  const root=document.createElement('section')
  root.className='port'
  root.setAttribute('role','dialog')
  root.setAttribute('aria-modal','true')
  root.setAttribute('aria-labelledby','port-heading')
  root.tabIndex=-1
  host.replaceChildren(root)
  let tab:Tab='out',draft='',ticket:Ticket|undefined
  const field=()=>root.querySelector<HTMLTextAreaElement>('#port-code')!
  const tell=(text:string,bad=false)=>{
    const node=root.querySelector<HTMLElement>('#port-note')!
    node.textContent=text
    node.classList.toggle('bad',bad)
  }
  const problem=(e:unknown)=>tell(e instanceof Error?e.message:'Code illisible.',true)
  function select(el:HTMLTextAreaElement){
    el.focus({preventScroll:true})
    el.select()
    el.setSelectionRange(0,el.value.length)
  }
  const header=(locked:boolean)=>{
    const choice=(k:Tab,name:string)=>btn('port:'+k,name,'option '+(tab===k?'active':''),'',
      'aria-pressed="'+(tab===k)+'" '+(k==='undo'&&!career.rescueCode?'disabled':''))
    return `<style>${css}</style><header>
      ${ib('back','back','Retour à la carrière')}
      <h2 id="port-heading">${locked?'Vérifie le profil':'Transfert de profil'}</h2>
      ${locked?'<span class="tagline ink">Hors ligne</span>':'<nav>'+choice('out','Mon code')+choice('in','Importer')+choice('undo','Secours')+'</nav>'}
    </header>`
  }
  function show(next:Tab='out',notice=''){
    ticket=undefined
    tab=next
    career.refresh()
    if(tab==='undo'){preview(career.rescueCode??'');return}
    const out=tab==='out'
    let code=draft,error:unknown
    if(out)try{code=career.exportCode()}catch(e){code='';error=e}
    root.innerHTML=header(false)+`
      <main>${card('Sur cet appareil',career.summary)}
        <section class="port-box">
          <label for="port-code">${out?'Ton code hors ligne':'Code du profil à importer'}</label>
          <textarea id="port-code" autocorrect="off" autocomplete="off" autocapitalize="off" spellcheck="false"
            translate="no" maxlength="${INPUT_LIMIT}" ${out?'readonly':''} placeholder="FS1.…" rows="3"></textarea>
          <p id="port-note" role="status" aria-live="polite"></p>
          <div class="port-actions">${out?
            action('select','Sélectionner')+action('copy','Copier le code','primary'):
            action('paste','Coller')+action('preview','Vérifier'+icon('next'),'primary')}</div>
        </section>
      </main>`+details
    const input=field()
    input.value=code
    if(error){
      root.querySelectorAll<HTMLButtonElement>('.port-actions button').forEach(b=>b.disabled=true)
      problem(error)
    }else tell(notice||(out?'Sur l’autre appareil, ouvre Carrière › Transférer › Importer.':'Tu verras les deux profils avant de choisir.'))
    root.focus({preventScroll:true})
  }
  function preview(code:string){
    try{
      const t=career.previewCode(code)
      if(t.same)throw new Error(status.same)
      ticket=t
    }catch(error){
      if(tab==='undo')show('out')
      problem(error)
      return
    }
    const back=tab==='undo',t=ticket
    const caution=career.rescueCode&&!back?'Le secours précédent sera remplacé. ':''
    root.innerHTML=header(true)+`
      <main class="port-compare">${card('Profil actuel',t.before)}
        ${card(back?'Profil de secours':'Profil à importer',t.after,true)}
      </main>
      <aside class="port-warning">
        <p id="port-note" role="status"></p>
        <div class="port-actions">
          ${action('cancel','Annuler')+action('apply',back?'Rétablir le secours':'Remplacer mon profil','action port-apply')}
        </div>
      </aside>`
    tell(caution+'Le profil actuel deviendra ton seul secours. Historique et replays restent ici.'+
      (t.expired?' La date diffère, les missions du jour repartent à zéro.':''))
    root.querySelector<HTMLButtonElement>('[data-cmd="port:cancel"]')!.focus({preventScroll:true})
  }
  async function copy(el:HTMLTextAreaElement){
    select(el)
    try{
      await navigator.clipboard.writeText(el.value)
      if(el.isConnected)tell('Code copié. Colle-le sur l’autre appareil ou dans une note privée.')
    }catch{
      if(!el.isConnected)return
      select(el)
      try{if(document.execCommand('copy')){tell('Code copié.');return}}catch{ /* Sélection native disponible. */ }
      tell('Code sélectionné. Maintiens le doigt sur le texte puis choisis Copier.')
    }
  }
  async function paste(el:HTMLTextAreaElement){
    const was=el.value
    try{
      const text=await navigator.clipboard.readText()
      if(!el.isConnected||el.value!==was)return
      if(text.length>INPUT_LIMIT){tell('Le code est trop long.',true);return}
      if(!text)throw new Error()
      el.value=draft=text
      tell('Vérifie le code pour afficher les deux profils.')
    }catch{
      if(!el.isConnected)return
      select(el)
      tell('Maintiens le doigt dans le champ et choisis Coller. Sur PC, utilise Ctrl + V.')
    }
  }
  root.addEventListener('contextmenu',e=>e.stopPropagation())
  root.addEventListener('paste',e=>{
    if((e.clipboardData?.getData('text')?.length??0)>INPUT_LIMIT){
      e.preventDefault()
      tell('Le code est trop long.',true)
    }
  })
  root.addEventListener('input',e=>{
    if(e.target instanceof HTMLTextAreaElement&&tab==='in'){
      draft=e.target.value
      tell('Vérifie le code pour afficher les deux profils.')
    }
  })
  root.addEventListener('click',e=>{
    const cmd=(e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')?.dataset.cmd
    if(!cmd?.startsWith('port:'))return
    e.stopPropagation()
    const key=cmd.slice(5),input=field()
    switch(key){
      case 'out':case 'in':case 'undo':show(key);break
      case 'select':select(input);tell('Maintiens le doigt sur le texte puis choisis Copier.');break
      case 'copy':void copy(input);break
      case 'paste':void paste(input);break
      case 'preview':draft=input.value;preview(draft);break
      case 'cancel':show(tab==='in'?'in':'out');break
      case 'apply':{
        if(!ticket)return
        const result=ticket.confirm()
        if(result!=='saved'){
          show(tab==='in'?'in':'out')
          tell(status[result],true)
          break
        }
        draft=''
        refresh()
        show('out','Profil enregistré. Pour annuler, ouvre Secours.')
      }
    }
  })
  show()
}
