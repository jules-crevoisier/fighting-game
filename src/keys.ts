import type {Side} from './combat-types'

export const keyNames=['left','right','up','down','light','heavy','skill','guard','dash','super'] as const
export const captions=['Gauche','Droite','Saut','Bas','Poing','Pied','Spécial','Garde','Dash','Super']
export type InputKey=typeof keyNames[number]
export const inputBit=(key:InputKey)=>1<<keyNames.indexOf(key)

const defaults=[
  'KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'Numpad1','Numpad2','Numpad3','Numpad4','Numpad5','Numpad6'
]
const extra:Record<string,InputKey>={KeyQ:'left',KeyZ:'up',ShiftLeft:'guard',Space:'dash'}
const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const marks:Record<string,string>={
  ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'Espace',
  ShiftLeft:'Maj G',ShiftRight:'Maj D',Enter:'Entrée',NumpadEnter:'Pavé ↵',
  NumpadAdd:'Pavé +',NumpadSubtract:'Pavé −',NumpadMultiply:'Pavé ×',
  NumpadDivide:'Pavé /',NumpadDecimal:'Pavé .',Insert:'Inser',Delete:'Suppr',
  Comma:',',Period:'.',Slash:'/',Semicolon:';',BracketLeft:'[',BracketRight:']',
  Minus:'−',Equal:'=',Backquote:'`',Quote:"'",Backslash:'\\',IntlBackslash:'<'
}
const safe=(code:unknown):code is string=>typeof code==='string'&&
  (/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)||Object.hasOwn(marks,code))
const glyph=(key:unknown):key is string=>typeof key==='string'&&/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(key)&&!/[<>&"']/u.test(key)
const slot='fangshift.keyboard.1'
type Bindings={codes:string[],labels:Record<string,string>}
export function resetKeys():Bindings{return {codes:defaults.slice(),labels:{}}}
function readKeys():Bindings{
  try{
    const data=JSON.parse(localStorage.getItem(slot)??'null')
    if(Array.isArray(data?.codes)&&data.codes.length===20&&data.codes.every(safe)&&new Set(data.codes).size===20){
      const labels:Bindings['labels']={}
      for(const k of data.codes)if(glyph(data.labels?.[k]))labels[k]=data.labels[k]
      return {codes:data.codes,labels}
    }
  }catch{/* Le jeu reste utilisable quand la navigation privée interdit l'écriture. */}
  return resetKeys()
}
let actual=readKeys()
export function copyKeys():Bindings{return {codes:actual.codes.slice(),labels:{...actual.labels}}}
export function commitKeys(b:Bindings){
  actual={codes:b.codes.slice(),labels:{...b.labels}}
  try{localStorage.setItem(slot,JSON.stringify(actual));return true}catch{return false}
}
export function physicalKey(e:KeyboardEvent){
  if(e.code&&e.code!=='Unidentified')return e.code
  if(e.location===3&&/^\d$/.test(e.key))return 'Numpad'+e.key
  if(/^[a-z]$/i.test(e.key))return 'Key'+e.key.toUpperCase()
  if(/^\d$/.test(e.key))return 'Digit'+e.key
  if(e.key===' ')return 'Space'
  if(e.key==='Shift')return e.location===2?'ShiftRight':'ShiftLeft'
  return e.key
}

const country=()=>typeof navigator!=='undefined'&&/^fr(-fr|-be)?$/i.test(navigator.language??'')
let azerty=country()
let useAlternate=false
const fr:Record<string,string>={A:'Q',Z:'W',Q:'A',W:'Z',M:',',Semicolon:'M'}
export function formatKey(code:string,b=actual){
  if(b.labels[code])return b.labels[code]
  if(/^Key/.test(code)){
    const c=code[3]
    return (azerty&&fr[c])||c
  }
  if(/^Numpad\d/.test(code))return 'Pavé '+code[6]
  if(/^Digit\d/.test(code))return code[5]
  if(azerty&&code==='Semicolon')return 'M'
  return marks[code]??'–'
}

export function assignKey(b:Bindings,index:number,e:KeyboardEvent){
  const code=physicalKey(e)
  if(!safe(code)||e.ctrlKey||e.altKey||e.metaKey||!Number.isInteger(index)||index<0||index>=20)return -2
  const swap=b.codes.indexOf(code)
  if(swap>=0)b.codes[swap]=b.codes[index]
  b.codes[index]=code
  if(!code.startsWith('Numpad')&&glyph(e.key)&&glyph(e.key.toUpperCase()))b.labels[code]=e.key.toUpperCase()
  return swap
}

export function keyName(idx:number,short=false,b=actual){
  const name=formatKey(b.codes[idx],b)
  if(!short)return name
  return compactKey(name)
}

export function compactKey(name:string){
  return name.replace(/^Pavé /,'').replace(/^Maj (G|D)$/,'⇧$1').replace('Espace','ESP').replace('Entrée','↵').replace('Inser','Ins').replace('Suppr','Sup')
}

export function shortcuts(index:number,b=actual){
  if(defaults[index]!==b.codes[index])return []
  const primary=keyNames[index]
  return Object.keys(extra).filter(code=>extra[code]===primary&&!b.codes.includes(code))
}

export function resolveKey(code:string,solo=false):[Side,number]|undefined{
  const {codes}=actual
  const index=codes.indexOf(code)
  // Les flèches servent aussi en solo, sans voler une attribution explicite.
  if(solo&&index>=10&&index<14&&code===arrows[index-10])return [0,1<<(index-10)]
  if(index>=0)return [index<10?0:1,1<<(index%10)]
  if(Object.hasOwn(extra,code)){
    const n=keyNames.indexOf(extra[code])
    if(codes[n]===defaults[n])return [0,1<<n]
  }
}

export function detectLayout(e:KeyboardEvent){
  const code=e.code
  if(!/^Key[AZQW]$/.test(code)||!e.key)return false
  const c=e.key.toUpperCase()
  const next=fr[code[3]]===c
  if(!next&&code[3]!==c)return false
  const alternate=code==='KeyQ'||code==='KeyZ'
  const idx=code==='KeyA'||code==='KeyQ'?0:2
  // La disposition du système et le groupe choisi sont indépendants.
  // Une personne sur QWERTY peut utiliser les touches Q et Z, et inversement.
  const layoutChanged=azerty!==next
  azerty=next
  if(actual.codes[idx]!==defaults[idx]||alternate&&actual.codes.includes(code))return layoutChanged
  if(useAlternate===alternate)return layoutChanged
  useAlternate=alternate
  return true
}

/** Réserver la touche de remplacement au HUD. Le menu garde les deux choix. */
export function directionLabel(index:number){
  const alias=useAlternate&&(index===0||index===2)?shortcuts(index)[0]:undefined
  return alias?compactKey(formatKey(alias)):keyName(index,true)
}
