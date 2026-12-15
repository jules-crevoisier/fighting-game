import {assignKey,copyKeys,resetKeys,commitKeys,keyName,captions,shortcuts,formatKey} from './keys'
import {btn,icon,clean} from './marks'

/** Une seule table pour les deux pilotes. Les modifications ne quittent
 * le brouillon qu'à l'enregistrement, y compris en cas d'échange de touches. */
export function mountKeys(root:HTMLElement,done:(saved:boolean)=>void){
  let keys=copyKeys(),side=0,listening=-1,message=''
  const label=(index:number)=>captions[index%10]+' J'+(index<10?1:2)
  const paint=()=>{
    const note=listening>=0?'Presse la touche pour '+label(listening)+' ou Échap pour annuler.':message||'Sélectionne une action puis presse une touche. Les doublons sont échangés.'
    root.innerHTML=`<div class="bind-info"><div class="bind-sides">${[0,1].map(i=>
      btn('pilot:'+i,'J'+(i+1),side===i?'picked':'','Joueur '+(i+1),'aria-pressed="'+(side===i)+'"')).join('')}</div>
      <p role="status">${clean(note)}</p></div><div class="bind-keys">${[0,4,1,5,2,6,3,7,8,9].map(n=>{
        const k=n+side*10
        const name=keyName(k,false,keys),other=shortcuts(k,keys).map(code=>formatKey(code,keys))
        return btn('bind:'+k,`<b>${captions[n]}</b><kbd>${k===listening?'…':clean([name,...other].join(' / '))}</kbd>`,k===listening?'listening':'',label(k)+' · '+name)
      }).join('')}</div><footer class="spread">${btn('bindDefault',icon('retry')+'Par défaut','action')}${btn('bindDone','Enregistrer'+icon('check'),'primary')}</footer>`
  }
  const click=(ev:MouseEvent)=>{
    const el=ev.target instanceof Element?ev.target.closest<HTMLElement>('[data-cmd]'):null
    if(!el)return
    const [kind,raw]=el.dataset.cmd!.split(':')
    const n=Number(raw)
    ev.stopPropagation()
    message=''
    if(kind==='pilot'){
      side=n
      listening=-1
    }else if(kind==='bind')listening=listening===n?-1:n
    else if(kind==='bindDefault'){
      keys=resetKeys()
      listening=-1
      message='Touches d’origine de J1 et J2. Enregistre pour confirmer.'
    }else if(kind==='bindDone'){
      done(commitKeys(keys))
      return
    }else return
    paint()
  }
  const onKey=(e:KeyboardEvent)=>{
    if(listening<0||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    e.stopPropagation()
    if(e.repeat)return
    if(e.key==='Escape'){listening=-1;paint();return}
    const swap=assignKey(keys,listening,e)
    if(swap===-2){
      root.querySelector('p')!.textContent='Touche réservée. Choisis une lettre, un chiffre ou une touche de direction.'
      return
    }
    message=swap>=0&&swap!==listening?label(listening)+' et '+label(swap)+' échangent leurs touches.':
      label(listening)+' · '+keyName(listening,false,keys)
    listening=-1
    paint()
  }
  root.addEventListener('click',click)
  window.addEventListener('keydown',onKey,true)
  paint()
  return ()=>{
    root.removeEventListener('click',click)
    window.removeEventListener('keydown',onKey,true)
  }
}
