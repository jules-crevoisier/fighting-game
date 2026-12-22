// Visages peints : cinq expressions par perso, dessinées ici en vecteur.
// node art/persos/visages.mjs drisse sortie.png
// Une case couvre le cadre du visage de peinture.py (200 × 230 mm, 1 unité = 1 mm).
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
const INK='#14222b',BLANC='#f4f1e6',OMBRE='#b4524d',LEVRE='#a83a3f',ROUGE='#e8472f'
export const ordre=['calme','effort','touche','ko','victoire']
// Œil dessiné d'un côté puis retourné : paupière lourde, iris posé contre elle.
function oeil(o){
  const {ouvert=1,regard=0,colere=0}=o
  if(ouvert===0)return `<path d="M-19 2 Q0 ${o.joie?-9:9} 19 -1" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
  const h=10*ouvert,b=7*ouvert
  return `<path d="M-19 3 Q-12 ${-h-colere*2} 2 ${-h+colere*2} Q14 ${-h+1} 20 -3 Q16 ${b} 2 ${b+1} Q-12 ${b} -19 3Z" fill="${BLANC}"/>
    <path d="M${-6.5+regard} ${-h+1} h13 v${h+b-5} q-6.5 7 -13 0Z" fill="${INK}"/>
    <rect x="${-3.4+regard}" y="${-h+4.5}" width="4" height="4" fill="${BLANC}"/>
    <path d="M-21 4 Q-13 ${-h-4-colere*2} 2 ${-h-3+colere*2} Q15 ${-h-2} 24 -5 L20 1 Q13 ${-h+4} 2 ${-h+3+colere*2} Q-11 ${-h+3} -21 4Z" fill="${INK}"/>`
}
const sourcil=(a,y,e=7)=>`<path transform="translate(0 ${y}) rotate(${-a})" d="M-23 ${e*.45} L-19 ${-e*.55} L14 ${-e*.75} L25 ${e*.2} L13 ${e*.3}Z" fill="${INK}"/>`
const deux=(y,g,d=g)=>`<g transform="translate(62 ${y})"><g transform="scale(-1.18 1.18)">${g}</g></g><g transform="translate(138 ${y}) scale(1.18)">${d}</g>`
const nez=`<path d="M103 112 L112 122 L97 124 L90 120Z" fill="${OMBRE}"/>`
const pansement=`<g transform="rotate(-7 100 96)"><rect x="78" y="90" width="44" height="12" fill="${BLANC}"/><rect x="93" y="90" width="14" height="12" fill="#c9d3d2"/></g>`
const taches=[[48,112],[57,117],[66,111],[134,111],[143,117],[152,112]].map(([x,y])=>`<rect x="${x}" y="${y}" width="4.4" height="3" fill="${OMBRE}"/>`).join('')
const balafre=`<path d="M151 38 L158 41 L149 62 L145 60Z" fill="#e8a07a"/>`
const bouche={
  calme:`<path d="M77 158 Q96 154 124 151 L127 154 Q104 162 77 161Z" fill="${INK}"/><path d="M86 166 Q101 171 116 163 Q102 178 86 166Z" fill="${OMBRE}"/>`,
  effort:`<path d="M74 150 Q100 143 127 150 L122 170 Q100 175 79 170Z" fill="${INK}"/><path d="M79 153 Q100 148 122 153 L119 166 Q100 170 82 166Z" fill="${BLANC}"/><path d="M80 159.5 H121 M91 151 V168 M100.5 150 V169 M110 151 V168" stroke="${INK}" stroke-width="2"/>`,
  touche:`<path d="M80 152 Q104 142 124 158 Q122 182 100 180 Q80 178 80 152Z" fill="${INK}"/><path d="M88 170 Q101 163 116 172 Q108 180 100 178 Q92 177 88 170Z" fill="${LEVRE}"/><path d="M84 153 Q104 146 119 156 L117 160 Q102 152 85 158Z" fill="${BLANC}"/>`,
  ko:`<path d="M82 160 Q91 152 100 160 T120 160" fill="none" stroke="${INK}" stroke-width="5"/>`,
  victoire:`<path d="M72 146 Q100 158 131 140 Q126 176 101 178 Q78 177 72 146Z" fill="${INK}"/><path d="M76 149 Q100 160 127 145 L124 155 Q100 168 79 158Z" fill="${BLANC}"/><path d="M89 171 Q102 164 115 169 Q104 178 89 171Z" fill="${ROUGE}"/>`
}
const regard={
  calme:deux(76,oeil({ouvert:.95,colere:.5}))+deux(51,sourcil(9,0)),
  effort:deux(78,oeil({ouvert:.6,colere:2}))+deux(58,sourcil(20,0,9)),
  touche:deux(78,`<path d="M-18 -8 L10 1 L-18 9" fill="none" stroke="${INK}" stroke-width="5.5"/>`,oeil({ouvert:1.15,regard:3}))+deux(50,sourcil(-9,0,8)),
  ko:deux(78,`<path d="M-13 -11 L13 11 M13 -11 L-13 11" stroke="${INK}" stroke-width="6"/>`)+deux(52,sourcil(-12,0)),
  victoire:deux(78,oeil({ouvert:0,joie:1}),oeil({ouvert:.9}))+deux(48,sourcil(-3,0),sourcil(8,0))
}
const cell=n=>`<g>${taches}${regard[n]}${balafre}${pansement}${nez}${bouche[n]}</g>`
const W=200,H=230
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W*3} ${H*2}">${ordre.map((n,i)=>`<svg x="${i%3*W}" y="${(i/3|0)*H}" width="${W}" height="${H}">${cell(n)}</svg>`).join('')}</svg>`
writeFileSync(process.argv[3],new Resvg(svg,{fitTo:{mode:'width',value:1536}}).render().asPng())
