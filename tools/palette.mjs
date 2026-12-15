/** À lancer après la fabrication des quatre héros. Les pièces ne partagent
 * aucun sommet. Une suite de plages suffit à peindre chaque pièce en entier. */
import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync,gunzipSync} from 'node:zlib'
import {fittings} from './panels.mjs'
import {sampleURL as root} from './essayage.mjs'
const heroes=['kiba','smog','echo','oni']
const slots=24
// D'abord les exceptions à un patron, puis les grandes familles de pièces.
const assignments={
  kiba:[
    ['eyes',/^Iris|diode$|voyant$|liseré$/],
    ['hood',/^Capuche • sergé$/],
    ['braid',/^Capuche • (passepoil|ourlet|biais|crête|surjet|revers|prise)|^Passepoil • Capuche/],
    ['jacket',/^Veste courte|^Veste • poche|^Manche courte/],
    ['revers',/^Revers • (entoilage|rabat)|^Manche • revers|^Kimono • (patte|liseré)/],
    ['cuff',/^Revers • parement|^Veste • bas|^Manche • biais|^Passepoil • (Manche|Veste)/],
    ['kimono',/^Kimono (croisé|• col)/],
    ['jaw',/^Mâchoire • (écaille|jugulaire|menton)|^Pavillon • arête/],
    ['mask',/^Masque|^Pavillon|^Capuche|^Mâchoire/],
    ['pauldron',/^Épaulière • (segment|bord clair)/],
    ['articulation',/^Épaulière • (ourlet|retour|bord)|^Coude • axe|^Grève • arc/],
    ['clasp',/^Gantelet • (métacarpe|articulation)|^Avant-bras • (renfort|nervure)/],
    ['shell',/^Sous-bras • coque|^Avant-bras • émail|^Gantelet|^Doigt|^Pouce/],
    ['pin',/^.* • laçage|^Genou • jonc|^Tabi • cheville • jonc|^Vérin • noyau/],
    ['lamella',/ • plaque$|^Ceinture$|^Tabi • spatule/],
    ['knee',/^Genou • carénage/],
    ['linen',/^Pan de lin/],
    ['silk',/^Sarouel/],
    ['harness',/^Harnais • (oblique|flanc|retour|dos)/],
    ['metal',/^Avant-bras|^Sous-bras|^Étui|^Grève|^Genou|^Tabi|^Vérin|boucle acier/]
  ],
  smog:[
    ['visor',/^Visière/],
    ['coil',/^Flex|^Filtre • lumière|^Œil|^Diode|^Tricot/],
    ['tape',/^Ruban|^Tirette|^Basket • tirette/],
    ['sole',/^Basket • semelle/],
    ['boot',/^Basket • (quartier|talon)|^Sangle de basket/],
    ['lining',/^Doublure • poncho|^Jupe • (pan|lisière)/],
    ['hood',/^Capuche • sergé/],
    ['trim',/^Capuche • revers|^Imperméable • (tranche|ourlet|double patte)|^Poignet • patte/],
    ['shell',/^Imperméable$|^Manche • gauche/],
    ['lettering',/^Manche • droite/],
    ['piping',/^Passepoil • (Capuche|Imperméable|Manche)/],
    ['visorMetal',/^Filtration|^Filtre$|^Embout/],
    ['canister',/^Sac • flacon|^Sac • anneau|^Pochette • clip|^Sangle • (boucle|bloqueur)/],
    ['hardware',/^Gantelet • renfort|^Sac • rabat|^Pochette • (rabat|attache)|^Sangle • bride/],
    ['strap',/^Sangle|^Sac • (poignée|lien|sangle|passant)|^Poignet$|^Pochette$|^Sac • dos/]
  ],
  echo:[
    ['visor',/^Visière/],
    ['led',/^Spirale|^HUD •|^Filtre • lumière/],
    ['tape',/^Languette|^Ruban/],
    ['hood',/^Capuche • sergé/],
    ['edging',/^Capuche • (revers|passepoil)|^Col • biais|^Imperméable • (biais|fermeture)/],
    ['jacket',/^Imperméable$|^Imperméable • (rabat|poche poitrine)/],
    ['collar',/^Col • (repli|fermeture)/],
    ['sleeve',/^Manche • (gauche|droite)/],
    ['pauldron',/^Épaule$|^Épaule • patte|^Poignet • patte/],
    ['visorMetal',/^Filtration|^Filtre$|^Embout/],
    ['titanium',/^Insert de tibia|^Insert • vis|^Talon • écaille|^Tarse • plastron/],
    ['metal',/^Servomoteur|^Prothèse|^Genou|^Tarse|^Patte|^Talon|^Vérin/],
    ['lamp',/^Sangle • (poinçon|voyant)|^Insert • cavalier|^Épaule • raccord|^Col • clip/],
    ['stripe',/^Sangle • (bande|dos)|^Gantelet • renfort|^Pochette • rabat/],
    ['pants',/^Sarouel/]
  ],
  oni:[
    ['mask',/^Masque • (laque|pommette)/],
    ['eyes',/^Iris/],
    ['bone',/^Émail/],
    ['horn',/^Corne|^Mâchoire|^Masque • mandibule/],
    ['hood',/^Capuche • sergé/],
    ['hem',/^Capuche • biais/],
    ['haori',/^Manche • orage|^Veste courte/],
    ['jersey',/^Justaucorps|^Empiècement|^Coude • nervures/],
    ['jerseyMark',/^Maille • chevrons|^Chapelet • grenat|^Diode • axe/],
    ['prayer',/^Chapelet • onyx/],
    ['brass',/^Cloche|^Chapelet|^Obi • (sertissage|rivet)|^Gantelet • tête|^Cordon/],
    ['rope',/^Obi • corde|^Botte • lacet/],
    ['crest',/^Pagne|^Lanière|^Obi • (passant|écusson)|^Revers • fermeture/],
    ['sash',/^Obi • sangles|^Guêtre/],
    ['gauntlet',/^Anneau|^Diode|^Botte • serrage/],
    ['lamella',/^Grève|^Gantelet|^Botte • (tige|tirette)/],
    ['trousers',/^Sarouel|^Fond de braies|^Soufflet • poche/],
    ['glove',/^Paume|^Doigt|^Pouce/]
  ]
}
const runs=[],materials=[],counts=[],pitches=[],features=[]
const stamps=[]
const panels=[],seams=[]
let stitch=[0,'']
// Classes de mouvement des masques. La première rangée des dents se fixe
// au crâne, la deuxième est solidaire de la mandibule.
function maskRig(hero,groups){
  const rig=[]
  let teeth=0
  for(const [name,start,count] of groups){
    let role=0
    if(/^Iris|^Œil$/.test(name))role=1
    else if(/^Spirale|^HUD •/.test(name))role=2
    else if(hero==='oni'&&name.startsWith('Émail'))role=++teeth<=12?0:3
    else if(hero==='oni'&&name==='Masque • mandibule')role=3
    else if(hero==='oni'&&name==='Mâchoire')role=4
    else if(/^(Filtre • lumière|Flex •|Diode|Embout • diode)/.test(name))role=5
    else if(name==='Visière • paupière'||name==='Masque • arcade')role=6
    // Le second octet des sommets de main est libre. Les phalanges
    // peuvent donc se replier séparément sans attribut de plus.
    else if(/^Doigt [1-4]$/.test(name))role=-Number(name.slice(-1))
    else if(name==='Pouce')role=-5
    if(!role)continue
    const prev=rig.at(-1)
    if(prev&&prev[2]===role&&role!==1&&prev[0]+prev[1]===start)prev[1]+=count
    else rig.push([start,count,role])
  }
  if(hero==='oni'&&teeth!==23)throw Error('Mâchoire incomplète')
  return rig
}
for(const hero of heroes){
  const mesh=JSON.parse(await readFile(new URL('output/mesh/'+hero+'.json',root),'utf8'))
  const packed=gunzipSync(await readFile(new URL('assets/'+hero+'.mesh',root)))
  const collection=fittings(hero,mesh.groups,packed,slots)
  panels.push(collection.labels)
  seams.push(collection.ranges)
  const names=['foundation'],rle=[]
  let cursor=0,last=-1
  for(const [name,start,count] of mesh.groups){
    if(cursor!==start||!Number.isInteger(count)||count<=0)throw Error('Plage invalide '+name)
    const role=assignments[hero].find(([,pattern])=>pattern.test(name))?.[0]??'foundation'
    if(!names.includes(role))names.push(role)
    const slot=names.indexOf(role)
    if(slot>=slots)throw Error('Plus de '+slots+' matières pour '+hero)
    if(slot!==last)rle.push((start<<5)|slot)
    last=slot
    cursor+=count
  }
  if(cursor!==mesh.v)throw Error('Nombre de sommets incompatible '+hero)
  runs.push(rle)
  // Largeur et longueur réelles des pièces, centimètres par unité UV.
  // Une entrée par îlot texturé suffit, y compris pour un UV contracté.
  const scale=[]
  let before=-1
  for(let i=0;i<mesh.groups.length;i++){
    const [u,v]=mesh.densities?.[i]??[0,0]
    const uv=u*4096+v
    if(uv!==before)scale.push(uv*65536+mesh.groups[i][1])
    before=uv
  }
  pitches.push(scale)
  features.push(maskRig(hero,mesh.groups))
  const marks=hero==='oni'?{}:JSON.parse(await readFile(new URL('output/mesh/'+hero+'.print.json',root),'utf8'))
  const marksUV=(marks.printBox??[]).flat()
  if(marksUV.length%4||marksUV.length>8)throw Error('Impressions incompatibles')
  stamps.push([...marksUV,...Array(8-marksUV.length).fill(0)])
  if(hero==='kiba')stitch=marks.insignia
  counts.push(cursor)
  materials.push(names)
  console.log(hero,mesh.groups.length,'pièces,',rle.length,'plages,',names.length,'matières')
}
const table=data=>'[\n'+data.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n] as const'
const file=[
  '// Généré par node tools/palette.mjs depuis les groupes des quatre héros.',
  'export const slots='+slots,
  'export const vertices='+JSON.stringify(counts)+' as const',
  'export const materials='+table(materials),
  'export const runs='+table(runs),
  'export const pitches='+table(pitches),
  'export const features='+table(features),
  'export const stamps='+table(stamps),
  'export const panels='+table(panels),
  'export const seams='+table(seams),
  'export const stitch='+JSON.stringify(stitch)+' as const',
  ''
].join('\n')
await writeFile(new URL('src/palette-data.ts',root),file)
console.log('src/palette-data.ts',file.length,'octets,',gzipSync(file).length,'compressés')
