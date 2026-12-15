import * as T from 'three'
import {materials,runs,slots,vertices,pitches,seams} from './palette-data'

// Pour chaque pièce, deux points prélevés dans son albédo, leur teinte cible et
// le traitement du motif imprimé. Les plis, coutures et usures restent en relief
// grâce aux valeurs intermédiaires et aux canaux de matière de l'atelier.
const solid=1,ink=2,ember=3,foil=4,lamp=5,seal=6,stencil=7,brocade=8
const enamel=9,woven=10,pearl=11,transfer=12,paleCrest=13
type Dye=[base:number,color:number,peak:number,highlight:number,print?:number,shadow?:number]
type Finish=[color:number,highlight:number,print?:number,shadow?:number]
type Range<I extends number,A>=Record<typeof materials[I][number],A>
type Collection<A>=[Range<0,A>,Range<1,A>,Range<2,A>,Range<3,A>]
const dyes:Collection<Dye>=[
  { // Kiba • obsidienne et filets de laiton
    foundation:[47,0x262634,112,0x81796e],
    mask:[29,0x181725,94,0x4c4854],
    jaw:[81,0x55515d,148,0xb5aa9b],
    hood:[227,0x171929,248,0x40435f,foil],
    braid:[138,0xba7931,220,0xffdb82,solid],
    kimono:[52,0x2d2332,93,0x644338],
    jacket:[205,0x1e1e2d,245,0x45495f,foil],
    revers:[197,0xc2833a,244,0xffde90,solid],
    cuff:[87,0x614231,163,0xe29d3e],
    harness:[37,0x181726,83,0x605451],
    lamella:[63,0x454052,133,0x93724c],
    linen:[44,0x391f2a,95,0x99422d],
    metal:[43,0x2a2937,106,0x817776],
    articulation:[85,0xb47c36,152,0xffdf8d],
    pauldron:[222,0xd78b30,244,0xffde86,seal],
    clasp:[159,0x996028,232,0xffcb5e,solid],
    shell:[206,0x2d303f,238,0x54586a],
    silk:[35,0x201e2b,78,0x514b5d],
    eyes:[185,0xf5780d,251,0xffed85,lamp],
    pin:[131,0xc2782a,202,0xffd871,solid],
    knee:[143,0x875338,187,0xd69738],
  },
  { // Smog • parka polaire, doublure pétrole et tuyaux menthe
    foundation:[45,0x202c3b,103,0x72949d],
    hood:[44,0xe0f3f5,62,0xffffff,solid,0x102338],
    visor:[18,0x07121b,65,0x224257,solid,0x02030a],
    visorMetal:[53,0x32465b,96,0x829eaa],
    coil:[66,0x20344b,226,0x79ffe5,lamp],
    lining:[110,0x285460,160,0x4a7b83],
    shell:[43,0xcddee2,63,0xffffff,solid,0x172b3d],
    lettering:[43,0xcddee2,63,0xffffff,ink,0x172b3d],
    strap:[37,0x1e2d40,81,0x566774],
    hardware:[50,0x3f727c,86,0x92b7b6],
    canister:[73,0x82a8ad,128,0xe6e7dc],
    tape:[135,0x278f7f,247,0x8effd7,lamp],
    boot:[46,0x223447,115,0xafcbd3],
    piping:[37,0x304c5d,80,0x73c0bf],
    trim:[48,0x416376,95,0xbce7ed],
    sole:[57,0x26475a,191,0x44c4ad],
  },
  { // Echo • toile indigo, coques en céramique, diodes cyan
    foundation:[46,0x22243e,109,0x666d95],
    hood:[57,0x454bbd,89,0x8d99ff,solid,0x131232],
    edging:[54,0x302e5a,105,0x5c628b],
    visor:[18,0x0b081b,60,0x273062,solid,0x040418],
    visorMetal:[53,0x38456d,96,0x94b6c4],
    led:[182,0x19acd2,243,0x7affff,lamp],
    tape:[149,0x268ca8,245,0x65e7f2,lamp],
    jacket:[57,0x2c3484,91,0x6068bc,solid,0x0c0b21],
    stripe:[47,0x343c61,91,0x7487a1],
    collar:[64,0x324579,97,0x6593b9],
    pants:[24,0x161832,67,0x454368],
    metal:[46,0x333956,100,0x717995],
    titanium:[44,0x92acc9,102,0xe4faf7],
    sleeve:[54,0x3c44a6,79,0x6e7feb],
    pauldron:[61,0xafc7d7,95,0xf1ffff],
    lamp:[54,0x327693,107,0x61dfec],
  },
  { // Oni • masque en laque ambre, graphite et toile ivoire
    foundation:[49,0x281e27,105,0x7d6361,ember],
    hood:[206,0xdad7ce,243,0xfff9ea,stencil,0x2a2736],
    hem:[148,0x905927,238,0xffce65,ember],
    horn:[38,0x2b2830,152,0x968484,ember],
    bone:[217,0xe1dfd0,255,0xfff9e9,solid,0x4e3a34],
    mask:[184,0xd5620e,240,0xffbe37,ember],
    eyes:[186,0x74ffec,244,0xe8ffff,solid],
    jersey:[55,0x36333d,106,0x71676e,ember],
    haori:[124,0x393844,218,0x61606b,brocade],
    crest:[61,0x483033,222,0xffdaa4,ember],
    jerseyMark:[179,0xce4b0d,241,0xffb52a,ember],
    brass:[161,0xb9732a,233,0xffdf8d,solid,0x241315],
    prayer:[43,0x282834,194,0xe56413,solid],
    trousers:[50,0x3d3947,144,0x8c817b,ember],
    sash:[58,0x42343a,156,0x87593e,ember],
    rope:[157,0xbf3a17,239,0xff8430,solid,0x2c1117],
    gauntlet:[58,0x4c454c,185,0xd3c4b8,ember],
    lamella:[65,0x35323b,128,0x907453,ember],
    glove:[55,0x403543,125,0x775948,ember],
  }
]

// Les deux nouveaux nuanciers réutilisent les seuils de l'albédo source.
// Chaque vêtement a ses propres ombres, tons moyens, reflets et impressions.
const second:Collection<Finish>=[
  { // Kiba • laque vermillon, soie ivoire et contre-jour cyan
    foundation:[0x1b2537,0x697f89],
    mask:[0x0d1523,0x294457],
    jaw:[0x858489,0xf2ebd8],
    hood:[0xe12a22,0xff7150,pearl,0x370c1c],
    braid:[0xc3aea1,0xfffae7,solid],
    kimono:[0x402130,0x9c3c39],
    jacket:[0xbe1b24,0xfb4a32,pearl,0x351026],
    revers:[0xd6c6b7,0xfff9dd,solid],
    cuff:[0x224358,0x78a4aa],
    harness:[0x112131,0x42546a],
    lamella:[0x482131,0xb33533],
    linen:[0x153049,0x1b7290],
    metal:[0x262e3d,0x7e8d9b],
    articulation:[0x196575,0x8befea],
    pauldron:[0xdcd3c4,0xfff6df,seal],
    clasp:[0x8d1e26,0xfa5135,solid],
    shell:[0xaf1928,0xf53e2b,pearl],
    silk:[0x151f34,0x435276],
    eyes:[0x12c6eb,0xb5ffff,lamp],
    pin:[0x2988a6,0x86faf7,solid],
    knee:[0x982131,0xfa5539],
  },
  { // Smog • toile de sauvetage et filtres bleu électrique
    foundation:[0x141d2e,0x4c6986],
    hood:[0xff822b,0xffcf6c,solid,0x501b18],
    visor:[0x080d1a,0x1a355a,solid,0x070817],
    visorMetal:[0x2d3e56,0x748cae],
    coil:[0x1c3455,0xa6e8ff,lamp],
    lining:[0x1b2c4b,0x4b6786],
    shell:[0xef5b15,0xffaa32,solid,0x521518],
    lettering:[0xef5b15,0xffaa32,ink,0x521518],
    strap:[0x151f30,0x4d6379],
    hardware:[0x7c939c,0xe5e2c6],
    canister:[0x879ba6,0xf8f2ce],
    tape:[0x227ab6,0x93dfff,lamp],
    boot:[0x263244,0xc45c29],
    piping:[0xc5c5b7,0xfff0cc],
    trim:[0x2e4154,0x75939d],
    sole:[0x233d5b,0x4a92ef],
  },
  { // Echo • céramique crème et coupe-vent jade
    foundation:[0x112e33,0x427269],
    hood:[0xe4e7d2,0xffffed,solid,0x203337],
    edging:[0x164449,0x368a76],
    visor:[0x061721,0x203f46,solid,0x031016],
    visorMetal:[0x29615d,0x81b3aa],
    led:[0x6bb716,0xd1ff63,lamp],
    tape:[0x6fa71c,0xcaff58,lamp],
    jacket:[0x147e6b,0x3fc5a6,solid,0x082a34],
    stripe:[0xbfbda8,0xfafbe6],
    collar:[0x1b5659,0x568b76],
    pants:[0x132730,0x325052],
    metal:[0x21353f,0x587576],
    titanium:[0x6a8a82,0xdfebcf],
    sleeve:[0x11615b,0x2ba88e],
    pauldron:[0xdbd6c3,0xfffdeb],
    lamp:[0x599a48,0xbbe54e],
  },
  { // Oni • masque en jade, piqûres étain et bleu de Prusse
    foundation:[0x14283a,0x527b83,enamel],
    hood:[0x15426a,0x2b83a4,paleCrest,0x062039],
    hem:[0x64989f,0xe4efd5,enamel],
    horn:[0x142638,0x6aa293,enamel],
    bone:[0xd4e1d5,0xfff8d3,solid,0x433941],
    mask:[0x0fb690,0x6affcb,solid,0x073335],
    eyes:[0xff721d,0xffc553,solid],
    jersey:[0x172b3b,0x385566,enamel],
    haori:[0x164160,0x348b98,woven],
    crest:[0x264452,0xc4e4cb,enamel],
    jerseyMark:[0x179980,0x48f8c7,enamel],
    brass:[0xb17a3d,0xffe6a7,solid,0x2c181d],
    prayer:[0x1f3842,0x24b199,solid],
    trousers:[0x172439,0x3c6175,enamel],
    sash:[0x284c5b,0x5ca698,enamel],
    rope:[0x8e552b,0xfbb157,solid,0x251427],
    gauntlet:[0x213d52,0xabccc4,enamel],
    lamella:[0x263749,0x486570,enamel],
    glove:[0x1e3047,0x4c6575,enamel],
  }
]

const third:Collection<Finish>=[
  { // Kiba • cobalt, acier givré et passepoils lilas
    foundation:[0x241d42,0x786ba3],
    mask:[0x120f28,0x45377c],
    jaw:[0x666795,0xcfd4ef],
    hood:[0x2849cc,0x6e96ff,pearl,0x11114a],
    braid:[0x8f80e2,0xf0cdff,solid],
    kimono:[0x261944,0x573479],
    jacket:[0x193caa,0x5480ff,pearl,0x140e38],
    revers:[0x8b7fd5,0xdecfff,solid],
    cuff:[0x504288,0xa18bd8],
    harness:[0x211d39,0x5d5791],
    lamella:[0x56628d,0xc4e6f4],
    linen:[0x301b59,0x8647bb],
    metal:[0x2a3050,0x828fb5],
    articulation:[0x84899b,0xe2f3ff],
    pauldron:[0xa0bddb,0xf1fbff,seal],
    clasp:[0x5f318a,0xc881ff,solid],
    shell:[0x799dd2,0xd0ebff],
    silk:[0x211b40,0x564f85],
    eyes:[0xa454fa,0xf4c9ff,lamp],
    pin:[0x995cd9,0xe7beff,solid],
    knee:[0x3866c6,0x8aaff4],
  },
  { // Smog • velours prune, sérigraphie perle et néons fuchsia
    foundation:[0x18152c,0x686380],
    hood:[0x5b215f,0xab4c92,solid,0x190f2d],
    visor:[0x140d21,0x46204a,solid,0x090514],
    visorMetal:[0x313347,0x8491a8],
    coil:[0x56144e,0xff9fdf,lamp],
    lining:[0x932e61,0xe775a2],
    shell:[0x3a1d53,0x774187,solid,0x110e23],
    lettering:[0x3a1d53,0x774187,transfer,0x110e23],
    strap:[0x161526,0x47506c],
    hardware:[0x986654,0xffcd94],
    canister:[0x7d7a93,0xffdfce],
    tape:[0xc63397,0xff8ad3,lamp],
    boot:[0x271e41,0x885177],
    piping:[0xb07969,0xffc9ae],
    trim:[0x282342,0x676185],
    sole:[0x5c275e,0xe6569f],
  },
  { // Echo • écarlate de piste et diodes couleur citron
    foundation:[0x241628,0x78565c],
    hood:[0xd72433,0xff6a54,solid,0x431022],
    edging:[0x30202d,0x805157],
    visor:[0x160d1c,0x411e2c,solid,0x090718],
    visorMetal:[0x373142,0x95868a],
    led:[0xf19220,0xfff27c,lamp],
    tape:[0xe68618,0xffed51,lamp],
    jacket:[0xad1328,0xfb392d,solid,0x300e24],
    stripe:[0x2a2330,0x726573],
    collar:[0x271e2a,0x615059],
    pants:[0x151428,0x433448],
    metal:[0x252031,0x6e5861],
    titanium:[0x393348,0xa9a2ad],
    sleeve:[0xba1627,0xfa513a],
    pauldron:[0x3a2936,0x766071],
    lamp:[0xd07327,0xffdd3e],
  },
  { // Oni • porcelaine fumée, cornes d'obsidienne et mantelet de braise
    foundation:[0x251d28,0x87615c,enamel],
    hood:[0xab2025,0xf45530,paleCrest,0x330d1f],
    hem:[0xbf8e54,0xffe59e,enamel],
    horn:[0x201523,0x754246,enamel],
    bone:[0xe5cdaf,0xfff3d9,solid,0x522328],
    mask:[0xe4d3bb,0xfff0cd,solid,0x5d3930],
    eyes:[0xff1007,0xff5620,solid],
    jersey:[0x221b28,0x69535f,enamel],
    haori:[0x761723,0xcd3120,woven],
    crest:[0x6b322c,0xecc88f,enamel],
    jerseyMark:[0xc92819,0xff5729,enamel],
    brass:[0x985e37,0xf2cc87,solid,0x27171c],
    prayer:[0x291e2c,0xb63b25,solid],
    trousers:[0x211c2c,0x624b60,enamel],
    sash:[0x74202c,0xd84229,enamel],
    rope:[0x937857,0xffe6ae,solid,0x371c1e],
    gauntlet:[0x252033,0x726774,enamel],
    lamella:[0x181932,0x664451,enamel],
    glove:[0x241b2a,0x5a4854,enamel],
  }
]

const tables=new WeakMap<T.BufferGeometry,Float32Array[]>()
export function weave(g:T.BufferGeometry,id:number,n:number){
  // Les cinq bits faibles codent la matière. Une seule expansion par modèle,
  // partagée entre la galerie, les duels miroir et les différentes passes.
  const fabric=new Uint8Array(n*2)
  if(vertices[id]===n){
    // Garder les indices de teinture (x) et d'assemblage (y) ensemble.
    // Les listes sont compressées indépendamment dans les données du jeu.
    for(const [k,ranges] of [runs[id],seams[id]].entries()){
      ranges.forEach((v,i)=>{
        const stop=i+1<ranges.length?ranges[i+1]>>>5:n
        for(let j=v>>>5;j<stop;j++)fabric[2*j+k]=v&31
      })
    }
  }else{
    console.warn('Livrée à régénérer avec node tools/palette.mjs',id)
  }
  g.setAttribute('fabric',new T.BufferAttribute(fabric,2))
  const pitch=pitches[id],density=new Uint16Array(n*2)
  if(vertices[id]===n)for(let k=0;k<pitch.length;k++){
    const a=pitch[k]&65535, b=k+1<pitch.length?pitch[k+1]&65535:n
    const code=Math.trunc(pitch[k]/65536), x=code>>>12, y=code&4095
    for(let i=a;i<b;i++){density[2*i]=x;density[2*i+1]=y}
  }
  g.setAttribute('density',new T.BufferAttribute(density,2))
  tables.set(g,[pigments(id),pigments(id,second),pigments(id,third)])
}
function pigments(id:number,line?:Collection<Finish>){
  const table=new Float32Array(slots*12)
  const tone=(i:number,color:number,a:number)=>{
    table[i]=(color>>16)/255
    table[i+1]=((color>>8)&255)/255
    table[i+2]=(color&255)/255
    table[i+3]=a
  }
  const palette:Record<string,Dye>=dyes[id]
  const finish:Record<string,Finish>|undefined=line?.[id]
  materials[id].forEach((key,i)=>{
    const [base,a,peak,b,mode,tint]=palette[key]
    const [color,light,print=0,shadow=0x090816]=finish?.[key]??[a,b,mode,tint]
    tone(12*i,shadow,print)
    tone(12*i+4,color,base/255)
    tone(12*i+8,light,peak/255)
  })
  return table
}
export function paletteUniforms(g:T.BufferGeometry,skin=1){
  // Les trois tables CPU partagent les mêmes attributs et le même programme.
  // Une seule part sur le GPU, même pour un duel entre deux livrées.
  const table=tables.get(g)!
  return {pigment:{value:table[skin-1]??table[0]}}
}

export const paletteFragment=`
varying float paint;
uniform vec4 pigment[${slots*3}];
vec3 alternate(vec3 raw,float value,float chroma,vec3 accent,float light){
  int i=int(paint+.5)*3;
  vec4 low=pigment[i],base=pigment[i+1],high=pigment[i+2];
  vec3 c=mix(low.rgb*smoothstep(0.,.062,value),base.rgb,clamp((value-.036)/(base.a-.036),0.,1.));
  c=mix(c,high.rgb,clamp((value-base.a)/(high.a-base.a),0.,1.));
  int mode=int(low.a);
  if(mode==0){
    // Teintes des motifs d'origine, hors gris des pièces métalliques.
    float mark=smoothstep(.096,.218,chroma)*smoothstep(.24,.56,value);
    c=mix(c,accent*value,mark);
  }else if(mode==${ink}||mode==${transfer}){
    vec3 glyph=mode==${ink}?vec3(.034,.151,.22):vec3(1.,.823,.893);
    c=mix(c,glyph,smoothstep(.259,.391,value));
  }else if(mode==${ember}||mode==${brocade}||mode==${enamel}||mode==${woven}){
    // Même griffe sur le textile et la laque, avec deux tons de lumière.
    if(mode==${brocade}||mode==${woven}){
      float stitch=smoothstep(.51,.694,raw.g/max(.1,raw.b))*smoothstep(.34,.6,value);
      c=mix(c,vec3(1.,.959,.86)*value,stitch);
    }
    float red=smoothstep(.065,.228,raw.r-raw.g)*smoothstep(-.03,.12,raw.r-raw.b);
    bool lacquer=mode==${enamel}||mode==${woven};
    vec3 dark=lacquer?accent*.202:vec3(.255,.043,.018);
    vec3 edge=lacquer?mix(accent,vec3(1.),.78):vec3(1.,.95,.74);
    vec3 stripe=mix(dark,accent,smoothstep(.33,.965,value));
    stripe+=(lacquer?vec3(.054):vec3(.02,.127,.1))*smoothstep(.88,1.,value);
    stripe=mix(stripe,edge,smoothstep(.321,.822,raw.g));
    c=mix(c,stripe,red);
    float ice=smoothstep(.17,.5,raw.g-raw.r)*smoothstep(.065,.15,raw.b-raw.r);
    c=mix(c,(lacquer?vec3(1.,.863,.52):vec3(.72,1.,.992))*value,ice);
  }else if(mode==${foil}||mode==${pearl}){
    float stamp=smoothstep(.045,.157,value)*(1.-smoothstep(.349,.595,value));
    vec3 glaze=mode==${foil}?vec3(.91,.594,.22):mix(accent,vec3(.99,.961,.926),.77);
    c=mix(c,glaze,stamp);
  }else if(mode==${lamp}){
    c=mix(c,accent*(.08+value),max(light,smoothstep(.17,.36,chroma)));
  }else if(mode==${seal}){
    c=mix(c,vec3(.149,.067,.067),smoothstep(.097,.427,raw.r-raw.g));
  }else if(mode==${stencil}||mode==${paleCrest}){
    float crest=smoothstep(.535,.65,raw.g/max(.1,raw.b))*smoothstep(.503,.817,value);
    c=mix(c,mode==${stencil}?vec3(.467,.286,.123):vec3(.987,.895,.691),crest);
  }
  return c;
}
`
