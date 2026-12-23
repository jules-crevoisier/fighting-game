// Visages peints : cinq expressions par perso, dessinées ici en vecteur.
// node art/persos/visages.mjs drisse|bernique|goeland|lest sortie.png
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
// Deux côtés du visage : écart au milieu et échelle propres à chacun.
const paire=(e,k)=>(y,g,d=g)=>`<g transform="translate(${100-e} ${y})"><g transform="scale(${-k} ${k})">${g}</g></g><g transform="translate(${100+e} ${y}) scale(${k})">${d}</g>`
const deux=paire(38,1.18)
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
const trait=(d,e=4,c=INK)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`
const plein=(d,c=INK)=>`<path d="${d}" fill="${c}"/>`
const drisse=n=>`${taches}${regard[n]}${balafre}${pansement}${nez}${bouche[n]}`

// BERNIQUE : petits yeux vifs, poches, pattes d'oie, sourcils blancs en brosse.
const B='#bd5f5c',b2=paire(45,1.02)
const touffe=(a,y)=>`<path transform="translate(0 ${y}) rotate(${-a})" d="M-24 6 L-27 -4 L-15 -4 L-12 -10 L-2 -6 L4 -12 L12 -6 L24 -8 L21 2 L27 7 L10 6Z" fill="${BLANC}"/>`
const poche=trait('M-17 13 Q-2 21 15 12',3.2,B),oie=trait('M27 -3 L37 -8 M28 3 L39 3 M26 9 L36 14',3,B)
const fossettes=trait('M60 124 Q48 140 54 160 M140 124 Q152 140 146 160',4,B)
const joues=plein('M22 118 L48 112 L50 126 L26 132Z M178 118 L152 112 L150 126 L174 132Z','#dd7a6c')
const berniqueYeux={
  calme:b2(88,oeil({ouvert:.72,colere:.6})+poche+oie)+b2(63,touffe(7,0)),
  effort:b2(90,oeil({ouvert:.45,colere:2})+poche+oie)+b2(72,touffe(19,0)),
  touche:b2(90,trait('M-18 -8 L10 1 L-18 9',5.5)+oie,oeil({ouvert:1.05,regard:3})+poche)+b2(58,touffe(-12,0)),
  ko:b2(90,trait('M-12 -10 L12 10 M12 -10 L-12 10',6)+poche)+b2(62,touffe(-14,0)),
  victoire:b2(90,oeil({ouvert:0,joie:1})+oie+poche)+b2(60,touffe(-2,0))
}
const berniqueBouche={
  calme:trait('M70 158 Q88 151 104 155 T134 149',5),
  effort:plein('M66 150 Q100 144 134 150 L128 168 Q100 172 72 168Z')+plein('M71 153 Q100 148 129 153 L125 164 Q100 167 75 164Z',BLANC)+trait('M73 158.5 H127 M86 151 V165 M100 150 V166 M114 151 V165',2),
  touche:plein('M78 152 Q102 143 124 157 Q122 178 100 177 Q78 175 78 152Z')+plein('M88 168 Q101 161 115 169 Q104 177 88 168Z',LEVRE),
  ko:trait('M74 160 Q87 151 100 160 T126 159',5),
  victoire:plein('M62 146 Q100 154 138 144 Q132 176 100 178 Q68 176 62 146Z')+plein('M67 149 Q100 157 133 147 L130 156 Q100 164 71 158Z',BLANC)+plein('M96 154 h10 v8 h-10Z')+plein('M86 171 Q100 163 116 170 Q102 178 86 171Z',ROUGE)
}
const bernique=n=>`${joues}${fossettes}${berniqueYeux[n]}${berniqueBouche[n]}${plein('M133 170 h7 v6 h-7Z','#6b3340')}`

// GOÉLAND : regard mi-clos, sourcils fins, bandelette de zinc sur le nez.
const G='#6d2f45',g2=paire(38,1.04)
const fin=(a,y)=>`<path transform="translate(0 ${y}) rotate(${-a})" d="M-22 3 L-18 -3 L24 -1 L26 3 L6 3.5Z" fill="${INK}"/>`
const zinc=plein('M74 78 L126 74 L128 86 L76 91Z','#f5b81c'),cerne=trait('M-14 12 Q0 17 14 10',3,G)
const paupiere=`<path d="M-21 1 L23 -5 L22 -12 Q0 -17 -20 -7Z" fill="${G}"/><path d="M-22 3 L24 -4 L21 1 L-20 6Z" fill="${INK}"/>`
const goelandYeux={
  calme:g2(56,oeil({ouvert:.85,regard:3})+paupiere+cerne)+g2(30,fin(4,0)),
  effort:g2(56,oeil({ouvert:.62,colere:2.4})+cerne)+g2(36,fin(20,0)),
  touche:g2(56,oeil({ouvert:1.3,regard:-2}),trait('M-18 -8 L10 1 L-18 9',5.5))+g2(27,fin(-14,0)),
  ko:g2(56,trait('M-12 -10 L12 10 M12 -10 L-12 10',6))+g2(30,fin(-12,0)),
  victoire:g2(56,oeil({ouvert:.85,regard:3})+paupiere,oeil({ouvert:0,joie:1}))+g2(29,fin(-4,0),fin(12,-3))
}
const goelandBouche={
  calme:trait('M78 139 L112 138 L124 132',5)+trait('M88 149 L108 149',4,G),
  effort:plein('M72 131 Q100 126 128 131 L122 150 Q100 154 78 150Z')+plein('M77 134 Q100 130 123 134 L119 146 Q100 149 81 146Z',BLANC)+trait('M79 140 H121 M90 132 V148 M100 131 V149 M110 132 V148',2),
  touche:plein('M84 132 Q100 125 116 132 Q120 158 100 160 Q80 158 84 132Z')+plein('M89 150 Q100 144 111 150 Q102 158 89 150Z',LEVRE),
  ko:trait('M80 142 L90 135 L100 142 L110 135 L120 142',5),
  victoire:plein('M74 134 Q104 140 132 122 Q128 152 102 152 Q82 150 74 134Z')+plein('M79 137 Q104 142 128 127 L125 137 Q104 147 84 142Z',BLANC)
}
const goeland=n=>`${goelandYeux[n]}${plein('M90 110 L100 116 L111 110 L108 119 L92 119Z',G)}${zinc}${goelandBouche[n]}${trait('M70 118 L64 132 M130 118 L136 132',3.4,G)}`

// LEST : yeux clairs enfoncés sous des sourcils roux, la moustache fait le reste.
const l2=paire(45,1.02),ROUX='#d9541f',ROUXO='#8a2a35'
const broussaille=(a,y)=>`<g transform="translate(0 ${y}) rotate(${-a}) scale(.82 1)"><path d="M-30 8 L-28 -6 L-8 -12 L20 -9 L31 3 L22 9 L-6 5Z" fill="${ROUX}"/><path d="M-30 8 L-6 5 L22 9 L31 3 L24 14 L-4 10 L-26 13Z" fill="${ROUXO}"/></g>`
const creux=trait('M-18 13 Q0 19 18 11',3.4,OMBRE)
const lestYeux={
  calme:l2(70,oeil({ouvert:.75,colere:.8})+creux)+l2(43,broussaille(5,0)),
  effort:l2(72,oeil({ouvert:.5,colere:2})+creux)+l2(54,broussaille(17,0)),
  touche:l2(70,oeil({ouvert:1.1,regard:2}),trait('M-18 -8 L10 1 L-18 9',5.5))+l2(38,broussaille(-13,0)),
  ko:l2(70,trait('M-12 -10 L12 10 M12 -10 L-12 10',6)+creux)+l2(40,broussaille(-15,0)),
  victoire:l2(70,oeil({ouvert:0,joie:1})+creux)+l2(38,broussaille(-4,0))
}
const lestBouche={
  calme:trait('M86 183 H114',5),effort:plein('M80 174 H120 L117 190 H83Z')+plein('M84 177 H116 L114 186 H86Z',BLANC)+trait('M92 177 V187 M100 177 V187 M108 177 V187',2),
  touche:plein('M86 174 Q100 168 114 174 Q116 194 100 195 Q84 194 86 174Z'),ko:trait('M82 184 Q91 176 100 184 T118 184',5),
  victoire:plein('M78 172 H122 Q118 194 100 195 Q82 194 78 172Z')+plein('M82 175 H118 L115 181 H85Z',BLANC)+plein('M91 191 Q100 184 110 190 Q100 196 91 191Z',ROUGE)
}
const rides=n=>trait(n==='effort'?'M93 40 L96 54 M107 40 L104 54':'M66 14 Q100 6 134 14 M74 24 Q100 17 126 24',3.4,OMBRE)
const lest=n=>`${rides(n)}${lestYeux[n]}${plein('M150 96 L156 94 L166 112 L160 115Z','#f6c9ae')}${lestBouche[n]}`

const dessin={drisse,bernique,goeland,lest}[process.argv[2]]
const cell=n=>`<g>${dessin(n)}</g>`
const W=200,H=230
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W*3} ${H*2}">${ordre.map((n,i)=>`<svg x="${i%3*W}" y="${(i/3|0)*H}" width="${W}" height="${H}">${cell(n)}</svg>`).join('')}</svg>`
writeFileSync(process.argv[3],new Resvg(svg,{fitTo:{mode:'width',value:1536}}).render().asPng())
