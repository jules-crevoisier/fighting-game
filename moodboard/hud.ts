import anton from '@fontsource/anton/files/anton-latin-400-normal.woff2'
import teko from '@fontsource/teko/files/teko-latin-700-normal.woff2'
import marker from '@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff2'
import barlow from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2'
export async function polices(){
  await Promise.all(Object.entries({Anton:anton,Teko:teko,Marker:marker,Etroit:barlow} as Record<string,string>).map(async([n,u])=>{const f=new FontFace(n,`url(${u})`);await f.load();document.fonts.add(f)}))
}
type S={f:string,noms:string,g:string,d:string,vide:string,cadre:string,temps:string,ft:string,biais:number,h:number,rond?:number,coup:[string,string],texte:string,bord?:string,jauge:string,mots:[string,string]}
const S:Record<string,S>={
  arcade:{f:'Anton',noms:'#fff3d6',g:'#ffc24a',d:'#ffc24a',vide:'#3b1f4d',cadre:'#fff3d6',temps:'#fff3d6',ft:'#ff5a1f',biais:-14,h:24,coup:['#ffc24a','#fff3d6'],texte:'#fff3d6',jauge:'#46e0c8',mots:['5','COUPS']},
  anime:{f:'Marker',noms:'#ffffff',g:'#ffe14a',d:'#ffe14a',vide:'#7a1f3d',cadre:'#1c1630',temps:'#ffffff',ft:'#1c1630',biais:-22,h:26,coup:['#ffe14a','#ff3d2e'],texte:'#ffffff',bord:'#1c1630',jauge:'#4bd4ff',mots:['5','HITS !']},
  graphique:{f:'Etroit',noms:'#7d1230',g:'#d62839',d:'#14405e',vide:'#eab58e',cadre:'none',temps:'#7d1230',ft:'#7d1230',biais:0,h:8,coup:['#fff8ec','#7d1230'],texte:'#7d1230',jauge:'#7d1230',mots:['5','coups']},
  jouet:{f:'Anton',noms:'#ffffff',g:'#ff5a4a',d:'#3e7bfa',vide:'#e4d3b4',cadre:'#ffffff',temps:'#ff5a4a',ft:'#ffffff',biais:0,h:26,rond:13,coup:['#ffd45e','#ff5a4a'],texte:'#ffffff',bord:'#214a78',jauge:'#ffc928',mots:['5','COUPS !']},
  console98:{f:'Teko',noms:'#f4f0dc',g:'#ffd23e',d:'#ffd23e',vide:'#8a1a1a',cadre:'#e8e4d0',temps:'#ffd23e',ft:'#10203a',biais:0,h:16,coup:['#ffd23e','#ff6a1f'],texte:'#f4f0dc',bord:'#0a0f1c',jauge:'#46b8ff',mots:['5','HITS']},
  svg:{f:'Anton',noms:'#fff4dc',g:'#ff5b3a',d:'#19b3a6',vide:'#0c2b3f',cadre:'#fff4dc',temps:'#fff4dc',ft:'#0c2b3f',biais:-10,h:20,coup:['#ffcf4a','#ff5b3a'],texte:'#fff4dc',bord:'#0c2b3f',jauge:'#ffcf4a',mots:['5','COUPS']}
}
/** Affichage de combat, 1280 × 720. */
export function dessinHud(style:string,tetes:string[]){
  const s=S[style],h=s.h,y=40,ct=s.bord?`paint-order="stroke" stroke="${s.bord}" stroke-width="7" stroke-linejoin="round"`:'',P=style==='graphique'?0:104
  const cote=(d:number)=>{
    const x0=34+P+(P?10:0),l=556-x0+(style==='graphique'?20:0),v=d?.34:.86,c=d?s.d:s.g,p=(a:number,b:number,e=0)=>s.rond?`<rect x="${a-e}" y="${y-e}" width="${b-a+2*e}" height="${h+2*e}" rx="${s.rond+e}"/>`:`<path d="M${a-e} ${y-e}H${b+e-(s.biais*.0)}L${b+e+s.biais} ${y+h+e}H${a-e+s.biais*(P?0:0)}Z"/>`
    const tete=P?(style==='anime'?`<clipPath id="k${d}"><path d="M28 22H146L122 110H28Z"/></clipPath><path d="M28 22H146L122 110H28Z" fill="${d?'#4bd4ff':'#ff7a3c'}"/><image href="${tetes[d]}" x="6" y="14" width="150" height="100" clip-path="url(#k${d})"/><path d="M28 22H146L122 110H28Z" fill="none" stroke="#1c1630" stroke-width="6"/>`
      :`<clipPath id="k${d}"><rect x="30" y="22" width="${P}" height="84" rx="${s.rond?22:0}"/></clipPath><rect x="30" y="22" width="${P}" height="84" rx="${s.rond?22:0}" fill="${d?s.jauge:s.coup[1]}"/><image href="${tetes[d]}" x="19" y="22" width="126" height="84" clip-path="url(#k${d})"/><rect x="30" y="22" width="${P}" height="84" rx="${s.rond?22:0}" fill="none" stroke="${s.cadre}" stroke-width="5"/>`):''
    const nom=d?'BROK':'NAYA',tx=x0+(s.biais?4:0),T=`<text x="${d?1280-tx:tx}" y="${y+h+36}" font-size="${style==='graphique'?34:30}" fill="${s.noms}" text-anchor="${d?'end':'start'}" ${ct} letter-spacing="${style==='graphique'?6:1}">${nom}</text>`
    const man=[0,1].map(i=>{const X=x0+l-22-i*28,Y=y+h+24;return `<circle cx="${X}" cy="${Y}" r="8" fill="${i<(d?0:1)?s.jauge:'none'}" stroke="${s.cadre==='none'?s.noms:s.cadre}" stroke-width="3"/>`}).join('')
    return `<g ${d?'transform="translate(1280 0) scale(-1 1)"':''}>${s.cadre!=='none'?`<g fill="${s.cadre}">${p(x0,x0+l,4)}</g>`:''}<g fill="${s.vide}">${p(x0,x0+l)}</g><g fill="${c}">${p(x0+(1-v)*l,x0+l)}</g>${tete}${man}</g>${T}`
  }
  const jauge=(d:number)=>{const a=[0,1,2].map(i=>`<rect x="${34+i*76}" y="${style==='graphique'?690:676}" width="70" height="${style==='graphique'?6:16}" rx="${s.rond?8:0}" fill="${i<(d?1:2)?s.jauge:s.vide}" ${s.cadre!=='none'?`stroke="${s.cadre}" stroke-width="3"`:''}/>`).join('');return `<g ${d?'transform="translate(1280 0) scale(-1 1)"':''}>${a}</g>`}
  const t=style==='graphique'?`<text x="640" y="66" font-size="58" text-anchor="middle" fill="${s.temps}">47</text>`:`${s.rond?`<circle cx="640" cy="60" r="44" fill="${s.temps}" stroke="#fff" stroke-width="6"/>`:`<path d="M${590} 18H690L${676} 100H604Z" fill="${s.temps}" stroke="${s.bord??'none'}" stroke-width="6"/>`}<text x="640" y="${style==='console98'?88:80}" font-size="${style==='console98'?72:54}" text-anchor="middle" fill="${s.ft}">47</text>`
  const co=`<g transform="translate(66 290) rotate(${s.biais?-7:0})"><text font-size="128" fill="${s.coup[0]}" ${s.bord?ct.replace('"7"','"14"'):''}>${s.mots[0]}</text><text x="${style==='graphique'?66:style==='anime'?88:76}" font-size="${style==='graphique'?40:46}" fill="${s.coup[1]}" ${s.bord?ct.replace(s.bord,style==='anime'?'#fff':s.bord).replace('"7"','"10"'):''}>${s.mots[1]}</text></g>`
  return `<g font-family="${s.f}">${cote(0)}${cote(1)}${t}${jauge(0)}${jauge(1)}${co}</g>`
}
export function hud(style:string,tetes:string[]){
  const d=document.createElement('div');d.style.cssText='position:fixed;inset:0';d.innerHTML=`<svg viewBox="0 0 1280 720" width="100%" height="100%" style="image-rendering:${style==='console98'?'pixelated':'auto'}">${dessinHud(style,tetes)}</svg>`;document.body.append(d)
}
