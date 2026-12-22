import compressed from '@fontsource/anton/files/anton-latin-400-normal.woff2'
import heavy from '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2'
import slant from '@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2'
import pen from '@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff2'
import text from '@fontsource/barlow/files/barlow-latin-600-normal.woff2'
import bold from '@fontsource/barlow/files/barlow-latin-800-normal.woff2'
import pochoir from '@fontsource/big-shoulders-stencil/files/big-shoulders-stencil-latin-800-normal.woff2'
import affiche from '@fontsource/big-shoulders/files/big-shoulders-latin-800-normal.woff2'
import css from './ui.css'
import menu from './menu.css'
import hud from './hud.css'
import photo from './photo.css'
import panels from './panels.css'
import challenges from './challenges.css'
import dual from './dual.css'
import theatre from './theatre.css'
import analysis from './analysis.css'
import drill from './drill.css'
import keyboard from './keyboard.css'
export function styling(...more:string[]){
  const face=(name:string,src:string,w=400,style='normal')=>
    `@font-face{font-family:${name};src:url(${src}) format('woff2');font-style:${style};font-weight:${w};font-display:swap;}`
  const style=document.createElement('style')
  style.textContent=[face('Coque',pochoir,800),face('Affiche',affiche,800),face('Cut',compressed),face('Print',heavy),face('Drive',slant),face('Brush',pen),face('Body',text),face('Body',bold,700),css,menu,panels,hud,photo,challenges,dual,theatre,analysis,drill,keyboard,...more].join('\n')
  document.head.append(style)
  return Promise.all(['Cut','Print','Drive','Brush','Body','Coque','Affiche'].map(n=>document.fonts.load((n==='Coque'||n==='Affiche'?'800 ':'')+'20px '+n)))
}
