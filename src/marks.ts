import {accent} from './dyes'
import {portraits} from './lookbook'
export const clean=(s:string)=>s.replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]!)
const d:Record<string,string>={
  back:'M17 3 2 16l15 13 3-5-7-6h17v-5H13l7-6z',
  arrow:'M4 13h16l-7-6 4-4 14 13-14 13-4-4 7-7H4z',
  prev:'m20 3-13 13 13 13h7L14 16 27 3Z',
  next:'m12 3 13 13-13 13H5l13-13L5 3Z',
  frameLeft:'M3 4v24h5V4zm7 12 18-12v24Z',
  frameRight:'M24 4v24h5V4zM4 4v24l18-12Z',
  speed:'M1 4h8l10 12L9 28H1l10-12zm13 0h8l10 12-10 12h-8l10-12z',
  play:'M6 3v26l24-13Z',pause:'M6 4h7v24H6zm13 0h7v24h-7z',
  close:'m6 2 10 10L26 2l4 4-10 10 10 10-4 4-10-10L6 30l-4-4 10-10L2 6z',
  check:'m1 16 5-5 7 7L26 4l5 4-18 20Z',
  coin:'M8 2h16l8 14-8 14H8L0 16zm2 4-5.8 10L10 26h12l5.8-10L22 6Zm4 2h9l-3 5h-3l-5 10H7zm5 7h5l-5 8h-5z',
  settings:'M13 1h6l1 4 3 1 4-1 3 5-3 3v5l3 3-3 5-4-1-3 2-1 4h-6l-1-4-4-2-3 1-3-5 3-3v-5l-3-3 3-5 4 1 3-1zm3 8a7 7 0 1 0 .01 0ZM16 12a4 4 0 1 1-.01 0Z',
  muted:'M2 11h6l8-7v24l-8-7H2zm19 0 3 3 4-4 2 3-3 3 3 3-2 3-4-4-3 3-2-2 3-3-3-3z',
  sound:'M2 11h6l8-7v24l-8-7H2zm18-2a11 11 0 0 1 0 14l-2-3q3-4 0-8zm4-5q13 12 0 24l-2-3q9-9 0-18z',
  fullscreen:'M3 3h10v4H7v6H3zm16 0h10v10h-4V7h-6zM3 19h4v6h6v4H3zm22 0h4v10H19v-4h6Z',
  missions:'M4 5h6v4h12V5h6v24H4zm8-3h8v5h-8ZM8 12h3v3H8zm6 0h10v3H14zM8 19h3v3H8zm6 0h10v3H14Z',
  wolf:'M1 3 10 7h12l9-4-5 18-6 6 1-6-5 10-5-10 1 6-6-6Zm5 7 3 7 6 3-2-6zm20 0-7 4-2 6 6-3Z',
  career:'M8 3h16v3h7v5q-1 8-11 8l-2 2v3h6v5H8v-5h6v-3l-2-2Q1 19 1 11V6h7zM5 9q0 6 5 6L8 9zm19 0-2 6q5 0 5-6ZM16 6l-1 3-3 .5 2 2-.4 3 2.4-1 2.4 1-.4-3 2-2-3-.5z',
  dojo:'M1 4h30l-2 5H3zm7 6h4v3h8v-3h4v3h5v4h-5l2 12h-5l-1-12h-8l-1 12H6l2-12H3v-4h5zm6 0h4v3h-4z',
  fight:'M1 1l6 1 15 15-5 5L2 7zm19 21 5-5 3 2-2 2 5 5-5 5-5-5-2 2-2-3zM31 1l-1 6-8 8-5-5 8-8zM4 17l3 2 2-2 6 6-2 2 2 2-3 2-2-2-5 5-5-5 5-5-3-2z',
  campaign:'M11 1h10v4H11zM8 7h16l3 5H5zm1 7h5v5h4v-5h5v5l7 7H2l7-7zM3 28h26v3H3z',
  local:'M6 6h20l4 5 2 15-5 2-6-5H11l-6 5-5-2 2-15zm1 6v3H4v3h3v3h3v-3h3v-3h-3v-3zm16 0h3v3h-3zm-4 4h3v3h-3Z',
  lan:'M0 10Q16-5 32 10l-3 3Q16 1 3 13zm5 5q11-10 22 0l-3 4q-8-8-16 0zm6 6q5-5 10 0l-5 6z',
  challenge:'M13 0h6v5a12 12 0 0 1 8 8h5v6h-5a12 12 0 0 1-8 8v5h-6v-5a12 12 0 0 1-8-8H0v-6h5a12 12 0 0 1 8-8ZM16 8a8 8 0 1 0 .03 0zm0 4a4 4 0 1 1-.01 0Z',
  light:'m4 8 4-2 4 9-4 2zm6-4 4-2 4 10-4 2zm6-2 4-1 4 10-4 1zm6-1 4 0 4 9-4 1zm-4 13 13-2-1 9-3 7-14 3-9-9-2-7 4 2 4 4 6-2-1-2 2-2z',
  heavy:'m12 2 15 3-2 9-2 6 1 7-22 2v-5l9-6 4-5zm4 4 1 3 6 1 1-3zm-2 11-2 3 7 2 2-3zM2 30l22-2v2Z',
  skill:'M17 1h14L19 13h9L7 31l5-13H4L13 6 1 14 7 4h8Z',
  dash:'M1 5h11l9 11-9 11H2l9-11zm15 0h7l9 11-9 11h-7l9-11z',
  guard:'M16 1q7 5 14 5-1 17-14 25Q3 23 2 6q9 0 14-5zm0 5v20q9-6 10-16z',
  super:'M2 6 9 10 14 1 15 10l10-9-2 9 9-2-7 8 5 4-10 1-9 11 1-8-11 4 6-9-7-3 6-2zm15 3-9 8h6l-2 6 11-11h-6z',
  retry:'M5 10Q8 2 17 2a14 14 0 1 1-13 20l5-2a9 9 0 1 0 1-8l5 3H1V4z',
  home:'M0 15 16 1l16 14-4 3-2-1v13h-7V19h-6v11H6V17l-2 1z',
  info:'M16 1a15 15 0 1 0 .05 0ZM14 7h4v4h-4zm0 7h4v11h-4z',
  zoom:'M13 2a11 11 0 0 1 9 18l9 8-4 4-9-10A11 11 0 1 1 13 2ZM13 6a7 7 0 1 0 .01 0Zm-1 2h2v4h4v2h-4v4h-2v-4H8v-2h4Z',
  camera:'M1 8h6l3-5h12l3 5h6v21H1zm15 2a8 8 0 1 0 .1 0zm0 3a5 5 0 1 1-.1 0zm9-2h3v3h-3z',
  shade:'M16 1l14 7v16l-14 7-14-7V8zm0 4L6 10l10 5 10-5zM5 13v9l9 5v-9z',
  film:'M2 4h8v24H2zm10 0h8v24h-8zm10 0h8v24h-8z',
  off:'M4 1 31 28l-3 3L1 4ZM0 16l6-6 3 3a8 8 0 0 0 10 10l3 3Q9 30 0 16Zm11-9Q23 3 32 16l-6 6-3-3a8 8 0 0 0-9-9Z',
  minus:'M5 14h22v4H5Z',
  plus:'M5 14h9V5h4v9h9v4h-9v9h-4v-9H5Z',
  lightbox:'M14 1h4v5h-4zM2 7l3-3 4 4-3 3zm21 1 4-4 3 3-4 4zM1 14h5v4H1zm25 0h5v4h-5zM2 25l4-4 3 3-4 4zm21-1 3-3 4 4-3 3zM14 26h4v5h-4zm2-18a8 8 0 1 0 .1 0Z',
  backdrop:'M1 4h30v24H1zm4 4v13l6-6 5 5 7-9 4 5V8zm1 4a2 2 0 1 1 4 0 2 2 0 1 1-4 0Z',
  pan:'M16 0l6 7h-4v7h7v-4l7 6-7 6v-4h-7v7h4l-6 7-6-7h4v-7H7v4l-7-6 7-6v4h7V7h-4Z',
  loop:'M1 13Q3 5 10 5h11V1l9 6-9 6V9H10l-5 4zm30 6q-2 8-9 8H11v4l-9-6 9-6v4h11l5-4Z',
  orbit:'M2 18q-5-8 13-9l-2-4 10 5-10 6 2-4q-13 1-10 5zm28-4q5 8-13 9l2 4-10-5 10-6-2 4q13-1 10-5Z',
  clay:'M16 1 30 9v14l-14 8-14-8V9zm0 4L8 10l8 5 8-5zM6 13l8 5v8l-8-5zm12 5v8l8-5v-8z',
  lock:'M5 13h3V9a8 8 0 1 1 16 0v4h3v17H5zm7 0h8V9a4 4 0 0 0-8 0zm2 6v6h4v-6z',
  edit:'M2 30l3-10L24 1l7 7-19 19zm5-8-1 5 5-1zM20 5l7 7-2 2-7-7z',
  shuffle:'M1 7h8l4 5-3 4-3-4H1zm19-3 11 5-11 6v-3h-1L9 26H1v-5h5L17 7h3zm-2 14 2 3v-4l11 6-11 6v-3h-3l-3-4z',
  replay:'M2 4h28v24H2zm3 3v4h3V7zm0 7v4h3v-4zm0 7v4h3v-4zm19-14v4h3V7zm0 7v4h3v-4zm0 7v4h3v-4zm-12-11 10 6-10 6z',
  gas:'M2 4 16 2l14 2-3 16-6-1-5 8-5-8-6 1Zm4 4 2 6h5l1-4zm12 2 2 4h5l1-6zM1 21h7v7H1zm23 0h7v7h-7Z',
  soundwave:'M2 10h4v13H2zm6-5h4v20H8zm6-4h4v29h-4zm6 6h4v17h-4zm6 3h4v12h-4Z',
  oni:'m0 1 11 6 5-5 5 5 11-6-4 14-3 10-9 6-9-6-3-10zm6 9 8 3v4L8 15zm12 3v4l6-2 2-5zM9 19l1 5h2v-3l4 4 4-4v3h2l1-5-7 2Z'
}
export function icon(name:string){
  return `<svg class="ic ic-${name}" viewBox="0 0 32 32" focusable="false" aria-hidden="true"><path fill-rule="evenodd" d="${d[name]||d.wolf}"/></svg>`
}
export function btn(key:string,html:string,cls='',label='',attrs=''){
  return `<button type="button" class="${cls}" data-cmd="${key}" ${label?'aria-label="'+clean(label)+'"':''} ${attrs}>${html}</button>`
}
export function ib(key:string,name:string,label:string,cls=''){
  return btn(key,icon(name),'iconbtn '+cls,label)
}
export function face(id:number,skin=0){
  return `<span class="portrait" style="--ink:${accent(id,skin)}"><img data-portrait="${id}" data-skin="${skin}" src="${portraits[id][skin]}" alt="" draggable="false"></span>`
}
export function cash(n:number){
  return `<span class="cash">${icon('coin')}${n.toLocaleString('fr-FR')}</span>`
}
// Original interlocked glyphs drawn as outlines, not a raster title.
export function logo(){
  return `<svg class="logo" role="img" aria-label="Fangshift" viewBox="0 0 400 205">
  <g transform="translate(67 7) skewX(-14)">
    <path d="M-19 1H90L84 21H25V39H72L63 59H25L-1 101V17Z M98 1h46l14 86h-31l-1-14h-29l-4 14H64zM104 54h20l-4-35Z M165 1h30l29 47V1h27V87h-30l-29-44V87h-27z M277 1h74l-10 21h-49l-6 5v34l5 6h25V51h-18V32h46v55h-69l-17-16V17Z" fill="#faf8ef" fill-rule="evenodd"/>
    <path d="M-8 94h77l-9 20H8v12h48l12 10v32l-14 14h-84l12-21h56v-13h-47l-11-11v-32Z M75 94h29v32h25V94h29v88h-29v-33h-25v33H75Z M166 94h29v88h-29Z M203 94h77l-7 21h-41v14h37l-7 21h-30l-29 46z M288 94h72l-14 21h-17v62l-29 17v-79h-19Z" fill="var(--acid)"/>
    <path d="M-25 34 56 31-4 36ZM173 167l142-10-118 13zM117 84l80-17-70 23zM276 39l82-15-64 17zM17 117l-46 6 76-5z" fill="#181720"/>
    <path d="M-52 135H13l-48 5zM232 66l144-11-82 12zM293 132l77-10-91 4z" fill="#fcfcf6"/>
  </g></svg>`
}
