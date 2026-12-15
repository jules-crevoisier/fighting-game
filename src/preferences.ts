import {stages} from './data'
import {clamp} from './mesh'
export const prefKey='fangshift.options.1'
export const preferences={
  music:56,sfx:81,mute:false,vibration:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  // 0 Éco, 1 Équilibré, 2 Ultra
  quality:1,buttons:100,opacity:83,left:false,assist:true,
  trace:!matchMedia('(pointer:coarse)').matches,
  last:0,stage:0,difficulty:1,rounds:2,lessons:0,seen:false
}
export type Preferences=typeof preferences
let unread=true
export function savePreferences(){
  try{
    // Une lecture interdite au démarrage ne doit pas faire écraser les
    // anciennes leçons par zéro avant que la carrière ait pu les reprendre.
    if(unread)loadPreferences(true)
    localStorage.setItem(prefKey,JSON.stringify(preferences))
    return true
  }
  catch{return false}
}
const bounds:Record<string,[number,number]>={
  quality:[0,2],buttons:[83,124],opacity:[34,100],last:[0,3],stage:[0,stages.length-1],difficulty:[0,2],rounds:[1,2],lessons:[0,65535]
}
function loadPreferences(lessonsOnly=false){
  const raw=localStorage.getItem(prefKey)
  unread=false
  const data=JSON.parse(raw||'{}')
  for(const key of Object.keys(preferences) as Array<keyof Preferences>){
    if(lessonsOnly&&key!=='lessons')continue
    const value=data[key]
    if(typeof value!==typeof preferences[key])continue
    if(typeof value==='boolean')Object.assign(preferences,{[key]:value})
    if(Number.isFinite(value))Object.assign(preferences,{[key]:Math.round(clamp(value,...(bounds[key]??[0,100])))})
  }
}
try{loadPreferences()}catch{ /* Navigation privée ou réglages d'une ancienne version. */ }
