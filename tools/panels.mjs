// Familles de construction des planches techniques. Un tissu et un
// assemblage peuvent coïncider ou non : le sac a ses propres fermetures,
// indépendamment de la teinture appliquée aux sangles de la tenue.
const pieces={
  kiba:[
    ['Capuche et oreilles',0xce92db,/^(Capuche|Pavillon)/],
    ['Masque',0xea9379,/^(Masque|Iris|Mâchoire)/],
    ['Tour de cou',0x8963bc,/^Cou$/],
    ['Kimono',0x88a8cd,/^Kimono/],
    ['Veste',0x83cea5,/^(Veste|Revers|Manche)/],
    ['Harnais',0xd79362,/^Harnais/],
    ['Épaulière',0xffdc75,/^Épaulière/],
    ['Hauts de bras',0x70beca,/^Sous-bras/],
    ['Coudes',0xec856f,/^Coude/],
    ['Avant-bras',0x78aad2,/^(Avant-bras|Optique)/],
    ['Mains',0x59d1c5,/^(Main|Doigt|Pouce|Gantelet)/],
    ['Ceinture',0xba83d3,/^Ceinture/],
    ['Accessoire de taille',0xe8c98c,/^(Étui|Garde|Cercle)/],
    ['Lamelles',0xdb7884,/^(Tablier|Plastron|Cuissard|Dossière)/],
    ['Pans de lin',0x67bdad,/^Pan de lin/],
    ['Sarouel',0x617bb6,/^Sarouel/],
    ['Jambières',0x87ce86,/^(Genou|Grève)/],
    ['Tiges',0x5bbabe,/^Vérin/],
    ['Tabi',0xa977c6,/^Tabi/]
  ],
  smog:[
    ['Capuche',0x1ac4d2,/^(Capuche|Antenne|Sertissage|Lacet|Cordon$)/],
    ['Respirateur',0xb572d6,/^(Visière|Filtr|Œil|Embout|Diode • nez)/],
    ['Flexibles',0x98df41,/^(Flex|Prise)/],
    ['Harnais',0xff9f40,/^Sangle •/],
    ['Sac à dos',0xec4861,/^(Sac|Pochette)/,(_n,z)=>z<0],
    ['Étui de hanche',0xeda632,/^Pochette/],
    ['Manteau',0x305b83,/^(Imperméable|Col |Manche|Cordon •)/],
    ['Mitaines',0x1f376e,/^(Poignet|Main|Doigt|Pouce|Gantelet|Diode)/],
    ['Rubans',0xf45c83,/^(Ruban|Boucle de serrage)/],
    ['Doublure',0xd5c26f,/^(Doublure|Jupe)/],
    ['Jambières',0x494bb2,/^(Legging|Tricot)/],
    ['Baskets',0x35cac4,/^(Basket|Sangle de basket|Tirette)/]
  ],
  echo:[
    ['Capuche',0x0cc8d7,/^Capuche/],
    ['Monocle et agrafes',0xf3429a,/^(Visière|Spirale|Agrafe|Clip de capuche|HUD)/],
    ['Respirateur',0x9745c5,/^(Filtr|Embout)/],
    ['Col montant',0xf3722a,/^(Col |Boucle du col|Cordon)/],
    ['Harnais',0xffc42d,/^(Sangle|Attache|Étui)/],
    ['Parka',0x169c90,/^(Imperméable|Pli |Manche • (gauche|droite|patte))/],
    ['Sous-veste',0xa34b89,/^Sous-veste/],
    ['Épaulières',0x438dcb,/^Épaule/],
    ['Poignets',0xe18b33,/^(Manche • (serrage|passant)|Poignet|Bord côtelé)/],
    ['Gants',0x9742b4,/^(Gantelet|Doigt|Pouce|Main)/],
    ['Pochettes',0x99cc2a,/^Pochette/],
    ['Tirettes',0xed557f,/^(Dragonne|Languette|Ruban)/],
    ['Sarouel',0x4349ae,/^Sarouel/],
    ['Prothèses',0xe53455,/^(Genou|Prothèse|Insert|Servomoteur|Câble$)/],
    ['Pieds',0x58bbc8,/^(Tarse|Patte|Talon|Câble •|Vérin)/]
  ],
  oni:[
    ['Capuche',0x1ec4c0,/^Capuche/],
    ['Coiffe',0xf5bd29,/^(Corne|Embase)/],
    ['Visière',0x9b54cd,/^(Nuque|Boîte|Orbite|Iris)/],
    ['Masque',0xf68180,/^(Masque|Mâchoire)/],
    ['Dents',0x91d5ea,/^Émail/],
    ['Sous-veste',0x364b98,/^(Justaucorps|Empiècement|Maille|Cordon)/],
    ['Veste',0x82d389,/^(Veste|Revers|Manche)/],
    ['Chapelet',0xc56fea,/^Chapelet/],
    ['Ceinture',0xf3b24d,/^(Obi|Cloche)/],
    ['Panneau',0xf35270,/^(Lanière|Pagne)/],
    ['Brassards',0x489cda,/^(Coude|Anneau|Gantelet)/],
    ['Mains',0x82d4c7,/^(Paume|Diode • poing|Doigt|Pouce)/],
    ['Sarouel',0x5652a3,/^(Fond|Sarouel|Soufflet)/],
    ['Jambières',0xcf63ad,/^(Guêtre|Diode • (genou|axe)|Grève)/],
    ['Bottes',0x2fbca3,/^(Botte|Diode • semelle)/]
  ]
}

export function fittings(id,groups,mesh,limit){
  const rules=pieces[id]
  if(rules.length>limit)throw Error('Trop de lots de confection')
  const labels=rules.map(([name,color])=>[name,color,0,0])
  const ranges=[]
  let last=-1
  for(const [part,start,n,triangles] of groups){
    const name=part.replace(/^Passepoil • /,'')
    const index=rules.findIndex(([,_,test,where])=>{
      if(!test.test(name))return false
      if(!where)return true
      let z=0
      for(let j=start;j<start+n;j++)z+=mesh.readInt16LE(8+15*12+6*j+4)
      return where(name,z/n)
    })
    if(index<0)throw Error(id+' • lot absent pour '+part)
    labels[index][2]+=1
    labels[index][3]+=triangles
    if(index!==last)ranges.push((start<<5)|index)
    last=index
  }
  for(const [name,,n] of labels)if(!n)throw Error('Lot vide '+name)
  return {labels,ranges}
}
