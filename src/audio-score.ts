import type { Jouer, Timbre } from './audio-samples'

export type Theme = 'menu'|'dojo'|'fight'|'result'|'off'
type Accord = [number, ...number[]]
type Note = [number, number, number]
type Piste = {
  titre: string
  bpm: number
  base: number
  swing: number
  sections: string
  grille: Accord[]
  // Chaque note est écrite [position en doubles croches, intervalle, durée].
  theme: Note[][]
  grosse: number[][]
  caisse: number[][]
  basse: Note[][]
}

// Les intervalles sont relatifs à la tonique. La première valeur de chaque
// accord est la fondamentale de basse, les autres dessinent le renversement.
const entree: Piste = {
  titre:'Sous tension', bpm:106, base:30, swing:.087, sections:'ACBDCA',
  grille:[
    [0,0,3,7,14],[-4,0,3,8,12],[3,-2,3,7,14],[-2,-2,2,7,12],
    [0,0,3,10,14],[-4,-4,0,3,7],[5,-2,0,5,8],[7,-2,2,7,12]
  ],
  theme:[
    [[0,7,3],[3,10,1],[4,12,4],[10,7,2],[13,3,2]],
    [[2,7,2],[4,3,3],[9,0,3],[14,2,2]],
    [[0,3,3],[3,7,1],[6,14,4],[11,12,2],[14,10,1]],
    [[0,7,4],[7,2,2],[10,0,3],[15,3,1]],
    [[0,7,2],[3,10,1],[4,12,3],[8,15,2],[11,14,2],[14,12,2]],
    [[2,7,3],[6,3,2],[9,8,3],[13,7,1]],
    [[0,5,3],[3,3,1],[4,0,3],[8,3,2],[11,5,2],[14,7,2]],
    [[2,2,3],[7,0,4],[13,-2,2]]
  ],
  grosse:[[0,6,10,15],[0,3,10,11],[0,6,9,14],[0,2,7,10]],
  caisse:[[4,12],[4,12],[4,12],[4,12,15]],
  basse:[[[0,0,5],[6,12,2],[10,0,3],[15,7,1]],[[0,0,3],[3,12,3],[7,0,2],[10,0,4]],
    [[0,0,3],[6,7,2],[9,0,3],[14,12,2]],[[0,0,6],[7,7,2],[10,0,3],[14,12,1]]]
}
const dojo: Piste = {
  titre:'Respire', bpm:87, base:33, swing:.14, sections:'ACDABA',
  grille:[
    [0,-5,0,3,10],[5,0,5,9,12],[0,-2,3,7,12],[-2,-2,2,5,9],
    [0,-5,0,3,10],[5,-3,0,5,9],[-2,2,5,9,12],[7,-2,2,7,10]
  ],
  theme:[
    [[0,12,4],[6,10,2],[9,7,3]], [[1,5,2],[4,7,2],[7,9,5],[14,7,2]],
    [[2,3,3],[6,0,4],[14,3,2]], [[3,2,3],[9,-2,4]],
    [[0,12,3],[3,10,1],[6,15,5],[13,12,2]], [[0,9,4],[7,7,2],[11,5,3]],
    [[1,2,2],[4,5,3],[8,9,4],[13,7,2]], [[0,2,2],[4,0,6]]
  ],
  grosse:[[0,7,10],[0,6,11],[0,3,10],[0,7,11,14]],caisse:[[4,12],[4,12],[4,12],[4,12]],
  basse:[[[0,0,7],[10,7,2],[14,12,1]],[[0,0,4],[6,0,4],[11,7,3]]]
}
const viaduc: Piste = {
  titre:'Dernier train', bpm:152, base:29, swing:.032, sections:'ABCDBCCA',
  grille:[
    [0,0,7,10,15],[0,0,7,12,15],[-4,0,3,7,12],[-2,-2,2,5,10],
    [0,-5,0,3,10],[3,-2,3,7,10],[-4,-4,3,8,12],[7,-5,2,7,11]
  ],
  theme:[
    [[0,12,2],[3,12,2],[6,15,2],[9,10,2],[12,7,1],[14,10,1]],
    [[0,12,5],[7,7,1],[9,3,2],[12,0,2],[15,3,1]],
    [[0,7,2],[3,8,2],[6,12,3],[10,15,2],[13,12,2]],
    [[0,10,4],[6,5,1],[8,7,1],[10,5,1],[13,2,2]],
    [[0,12,2],[3,12,2],[6,15,2],[9,10,2],[12,7,1],[14,10,1]],
    [[0,15,5],[6,19,3],[10,14,1],[12,12,2]],
    [[0,8,3],[3,7,2],[6,3,2],[9,0,2],[12,3,1],[14,7,2]],
    [[0,11,3],[4,7,2],[7,11,2],[10,14,1],[12,19,3]]
  ],
  grosse:[[0,3,6,11,14],[0,6,10,13],[0,3,6,10,14],[0,5,7,11]],
  caisse:[[8],[8,15],[8],[8,14]],
  basse:[[[0,0,3],[3,0,2],[6,12,2],[10,0,2],[13,7,2]],
    [[0,0,5],[6,0,2],[9,7,1],[10,0,2],[13,12,2]],[[0,0,3],[3,0,2],[6,12,1],[10,0,3],[14,7,1]],
    [[0,0,5],[5,12,2],[7,0,2],[11,7,2],[14,12,2]]]
}
const temple: Piste = {
  titre:'Septième flèche', bpm:134, base:26, swing:0, sections:'ABCDACBC',
  grille:[
    [0,7,12,15,19],[-4,3,8,12,15],[-2,5,10,12,17],[0,7,12,15,22],
    [5,5,8,12,19],[-4,3,8,12,15],[-2,5,10,14,17],[7,7,14,19,24]
  ],
  theme:[
    [[0,12,4],[5,15,2],[7,12,2],[10,7,3],[14,5,2]],
    [[0,3,5],[6,7,2],[10,12,4]], [[1,10,3],[4,12,2],[7,17,4],[13,15,2]],
    [[0,12,6],[9,7,2],[12,10,3]], [[0,12,2],[3,15,2],[6,17,3],[10,19,4]],
    [[1,15,2],[4,12,3],[8,7,3],[14,3,1]], [[0,5,2],[2,7,2],[5,10,4],[11,12,3]],
    [[0,7,3],[6,5,2],[9,0,5]]
  ],
  grosse:[[0,4,8,12],[0,4,8,12],[0,4,8,12],[0,4,8,11,12]],
  caisse:[[4,12],[4,12],[4,12],[4,12]],
  basse:[[[2,0,2],[6,0,2],[10,7,2],[14,0,2]],[[2,0,2],[6,12,2],[10,7,2],[13,0,2]]]
}
const quai: Piste = {
  titre:'Contre-pression', bpm:172, base:32, swing:.026, sections:'BCADCBCA',
  grille:[
    [0,0,3,7,10],[0,0,7,10,14],[-2,-2,2,5,10],[5,0,5,8,12],
    [0,0,3,7,12],[-4,0,3,7,8],[-2,-2,2,5,10],[0,0,3,7,14]
  ],
  theme:[
    [[0,7,2],[3,10,2],[6,3,2],[10,7,2]], [[1,12,5],[10,7,1],[12,10,2]],
    [[0,5,2],[3,2,2],[7,5,1],[10,10,3],[14,7,2]], [[0,8,6],[9,5,2],[12,3,1],[14,5,1]],
    [[0,7,2],[3,10,2],[6,3,2],[10,7,2]], [[0,15,4],[6,12,3],[12,8,3]],
    [[0,10,3],[4,5,1],[6,2,2],[9,5,1],[10,7,2],[13,10,2]], [[0,12,4],[7,7,2],[10,3,1],[12,0,3]]
  ],
  grosse:[[0,10],[0,7,10],[0,9,14],[0,6,10,11]],caisse:[[4,12],[4,12],[4,12],[4,12,15]],
  basse:[[[0,0,6],[7,12,2],[10,0,5]],[[0,0,3],[3,7,3],[7,0,2],[10,0,5]],
    [[0,0,8],[9,7,3],[14,0,2]],[[0,0,5],[6,7,3],[10,0,3],[14,12,2]]]
}
// Mât 88. Un appel de quinte suivi de deux pas descendants. La réponse
// inverse les deux premières notes. Dans les deux dernières mesures la
// balise passe au-dessus du motif en groupes de trois, trois et deux.
const mat: Piste = {
  titre:'Porteuse 88', bpm:148, base:35, swing:.042, sections:'ACBDCBAC',
  grille:[
    [0,0,3,7,14],[-2,2,7,10,14],[-4,-4,0,3,7],[-7,-3,0,3,7],
    [0,0,3,7,17],[-4,0,3,7,8],[3,-2,3,7,12],[-2,-2,2,5,12]
  ],
  theme:[
    [[0,0,2],[3,7,2],[6,5,1],[7,3,4],[12,2,2],[15,0,1]],
    [[0,7,2],[3,0,2],[6,2,3],[11,7,1],[13,10,2]],
    [[0,12,4],[6,7,2],[9,3,3],[12,0,1],[14,7,1]],
    [[0,9,3],[3,5,2],[6,2,3],[10,-3,2],[14,2,2]],
    [[0,0,2],[3,7,2],[6,5,1],[7,3,3],[11,7,2],[14,12,2]],
    [[0,15,4],[6,12,1],[8,7,3],[13,8,2]],
    [[0,7,2],[3,10,2],[6,12,2],[8,15,2],[11,10,2],[14,7,2]],
    [[0,5,2],[3,7,2],[6,2,2],[8,-2,2],[11,2,3]]
  ],
  grosse:[[0,3,6,11,14],[0,6,10,14],[0,3,9,11],[0,6,10,13]],
  caisse:[[8,13],[8],[8,14],[8,15]],
  basse:[
    [[0,0,3],[3,12,1],[6,0,2],[9,7,2],[11,0,2],[14,12,2]],
    [[0,0,5],[6,12,1],[10,0,3],[14,7,2]],
    [[0,0,3],[3,12,3],[7,7,1],[9,0,2],[11,12,2],[14,7,1]],
    [[0,0,4],[6,7,2],[10,0,2],[13,12,2]]
  ]
}
const podium: Piste = {
  titre:'Au matin', bpm:112, base:33, swing:.058, sections:'ACDB',
  grille:[
    [0,0,4,7,11],[4,-1,4,7,14],[-3,0,4,9,12],[5,0,5,9,16],
    [0,0,4,7,14],[7,2,7,11,14],[5,0,5,9,12],[7,2,7,12,14]
  ],
  theme:[
    [[0,7,3],[3,12,2],[6,16,5],[13,14,2]], [[0,11,3],[6,7,3],[11,4,3]],
    [[0,9,2],[3,12,2],[6,16,4],[13,14,2]], [[0,12,6],[10,9,3]],
    [[0,7,3],[3,12,2],[6,16,4],[12,19,3]], [[0,14,4],[7,11,3],[12,7,3]],
    [[0,9,2],[3,12,2],[6,16,4],[12,14,3]], [[0,7,5],[8,11,2],[11,12,4]]
  ],
  grosse:[[0,6,10,14],[0,3,6,10]],caisse:[[4,12]],
  basse:[[[0,0,4],[6,7,2],[10,0,3],[14,12,1]],[[0,0,5],[6,0,2],[10,7,4]]]
}

const gammes = [viaduc, temple, quai, mat]
const accordage = (demiTons: number) => 2 ** (demiTons/12)

export class Partition {
  readonly piste: Piste
  readonly pas: number
  constructor(readonly mode: Theme, readonly lieu = 0) {
    this.piste = mode === 'fight' ? gammes[lieu] || viaduc : mode === 'dojo' ? dojo : mode === 'result' ? podium : entree
    this.pas = 15/this.piste.bpm
  }
  seconde(tic: number) { return this.pas*(tic+(tic%2)*this.piste.swing) }
  jouer(tic: number, intensite: number, joue: Jouer, decor: Jouer=joue) {
    if (this.mode === 'off') return
    const p = this.piste, pas = this.pas
    const barre = Math.floor(tic/16) % (p.sections.length*8), temps = tic%16
    const ligne = barre%8, phrase = Math.floor(barre/8), partie = p.sections[phrase]
    const [tonique,...chord] = p.grille[ligne]
    const combat = this.mode === 'fight'
    const calme = p === dojo, arrivee = p === podium
    const nu = partie === 'D', refrain = partie === 'C', relance = ligne===7 && temps>=12
    const mute = arrivee && tic<8
    const installation=p===entree&&tic<6
    const accent = .91+.083*Math.sin(tic*7.54)
    const nuance=.96+.075*Math.sin(1.195*tic)+.063*Math.sin(3.47*tic+1.23)
    const decalage=(.56+.42*Math.sin(3.193*tic+.7))*pas*(combat?.047:.079)
    const grain=1+.006*Math.sin(2.89*tic+.5)
    const mordant = combat ? .89+.19*intensite : calme?.69:.85
    const retard = (steps: number) => steps*pas
    const hauteur = p.base+24
    const hauteurBasse = p.base+tonique
    const basse = hauteurBasse<25 ? hauteurBasse+12 : hauteurBasse
    const riff = p.theme[ligne].find(n=>n[0]===temps)
    const tintement = (son: Timbre, note: number, force: number, duree: number, pan: number, delai = 0) => {
      const base = son==='touche'?69:son==='koto'||son==='plectre'||son==='archet'||son==='verre'?60:72
      const rate = accordage(note-base)
      const inflexion=duree>3.32 ? son==='koto'?(ligne%2?.83:.44):
        son==='bambou'?(ligne%2?-.59:.31):son==='archet'?.39:0:0
      joue(son,force*nuance,rate*grain,pan,retard(delai)+decalage,retard(duree),inflexion)
    }

    // Plans de lieu. Le train traverse en stéréo, le temple sonne et le
    // quai respire au rythme de ses soupapes, y compris pendant le pont.
    if (combat || calme) {
      const loin=calme?.48:barre===0?1.13:1
      if (temps===0 && barre%2===0) decor('vent',.072*loin,.69+pas,ligne<4?-.26:.26)
      if (this.lieu===0 && (barre%12===6||barre===0)) {
        if (temps===0) {
          decor('rails',.294*loin,barre===0?1.094:.928,-.51)
          decor('rails',.172*loin,barre===0?1.19:1.027,.61,.41)
          decor('essieux',.292*loin,1.011,.264,.478)
        }
        if (temps%4===0) {
          decor('cuir',.175*loin,.53,temps/10-.62)
          decor('cuir',.131*loin,.76,temps/10-.62,.055)
        }
        if (temps===9) decor('vapeur',.189*loin,.52,.62)
      }
      if (this.lieu===1 && ligne===0 && temps===0) {
        decor('bronze',.229*loin,1.291,-.29,.052)
        decor('mobile',.147*loin,.755,.46,.18)
        decor('bol',.235*loin,accordage(p.base+36-64),-.54,.472,retard(17))
        tintement('cloche',p.base+36,.107,21,-.37)
        tintement('cloche',p.base+55,.036,10,.42,1)
      }
      if (this.lieu===1 && ligne===3 && temps===12) decor('mobile',.093*loin,.998,-.56)
      if (this.lieu===2) {
        if (temps===1&&ligne%4===0) decor('mer',.245*loin,.84+pas,ligne===0?-.41:.46)
        if (temps===5&&ligne===0) decor('corne',.138*loin,accordage(p.base-34),.41)
        if (temps===6 && barre%4===0) decor('vapeur',.134*loin,.78,-.66)
        if (temps===13 && ligne===2) decor('boucles',.192*loin,.58,.67)
        if (temps===5 && ligne%4===0) decor('gouttes',.274*loin,ligne===0?.85:1.22,-.419)
      }
      if (this.lieu===3) {
        // Rotation de l'antenne sur deux mesures. La stéréo s'inverse au
        // sommet de la course, les balises changent de hauteur au retour.
        const azimut=Math.sin(Math.PI*(tic%32)/16)
        if (temps===0 && ligne%2===0) decor('rafale',(ligne===0?.272:.189)*loin,.91+.041*ligne,ligne<4?-.48:.51)
        if (temps%4===2) decor('boucles',.074*loin,.613+.21*azimut,azimut*.67,0,.135)
        if (temps===0 && ligne===0) {
          decor('balise',.157*loin,accordage(p.base-41),-.54,.341,retard(4.3))
          decor('balise',.124*loin,accordage(p.base-36),.48,.61,retard(3.2))
          decor('givre',.212*loin,1.226,.347,.425)
        }
        if (temps===12 && (barre%16===5||nu&&ligne===2)) {
          decor('convoi',.195*loin,.94,-.53)
          decor('convoi',.144*loin,1.055,.59,.274)
        }
      }
    }
    if (p===entree&&temps===6&&ligne===0) joue('rails',.064,.789,-.51)
    if (tic===0&&p===entree) {
      // Accord égrené sur les quatre premiers gestes du morceau. Même
      // prise déclinée aux quatre hauteurs dès le déverrouillage du son.
      tintement('psalterion',hauteur,.207,8.2,-.33,0)
      tintement('psalterion',hauteur+7,.172,7.88,.21,.091)
      tintement('psalterion',hauteur+15,.135,6.42,.41,.275)
    }
    if((p===entree||calme)&&ligne%4===3&&temps===14) joue('mobile',.038,.708,.53,.056,.89)

    // Croches fantômes, habillage de fin de phrase et coupure d'une noire.
    if (!mute && !nu && !relance && !installation) {
      const double = p===viaduc && (refrain || intensite>.72) || p===mat && refrain
      if (p.grosse[barre%p.grosse.length].includes(temps)) joue('kick',.472*mordant,p===quai?1.12:calme?.92:1)
      const caisse = double ? temps===4 || temps===12 : p.caisse[barre%p.caisse.length].includes(temps)
      if (caisse) {
        const force = temps%4===0 ? 1 : .47
        const appui=mordant*force
        if(p===viaduc){
          // Le cadre du train et une courte résonance d'essieu.
          joue('acier',.288*appui*nuance,.986*grain,.017,decalage+.003)
          joue('mains',.121*appui,.893*grain,-.11,decalage+.016,.149)
        }else if(p===temple){
          // Les doigts sur le bord du tambour prennent la place du timbre.
          joue('bois',.249*appui*nuance,grain*(temps===4?1.063:.971),.061,decalage+.004)
          joue('mains',.13*appui,.846*grain,-.172,decalage+.014,.202)
        }else if(p===quai){
          joue('cercle',.316*appui*nuance,.962*grain,0,decalage+.002)
          joue('caisse',.103*appui,.978*grain,.069,decalage+.009,.135)
          if(refrain||temps===12)joue('mains',.093*appui,1.24,-.17,.021,.149)
        }else if(p===mat){
          joue('brosse',.263*appui*nuance,grain,.012,decalage+.003)
          joue('givre',.137*appui,grain*(ligne%2?1.043:1.272),-.214,decalage+.014,.243)
        }else{
          joue('caisse',(arrivee?.243:.168)*appui*nuance,calme?.93:1,0,decalage+(calme?.013:.003))
          joue('cadre',(arrivee?.134:.192)*appui,grain*(calme?.839:.97),.079,decalage+.005)
          joue('mains',.124*appui,calme?.83:1.04,-.17,.012)
        }
      }
      if (p===quai && (temps===7 || temps===15 || (temps===9&&ligne%2))) {
        joue('caisse',.082*mordant,1.31,temps===9?.14:-.18,.007,.072)
      }
      if (p===temple && (temps===3 || temps===10 || temps===15)) {
        joue('taiko',.246*mordant*nuance,temps===3?1.323:.89,temps===3?-.23:.25,decalage,.461)
        if (temps===15&&ligne%2) joue('cadre',.106,1.01,-.43,pas*.48)
      }
      if (p===viaduc && (temps===0 || temps===11&&ligne%2)) joue('taiko',.157*mordant,.849*grain,-.13,.008,.395)
      if (p===mat && [0,3,6,8,11,14].includes(temps)) {
        joue('tom',(temps%8===0?.218:.126)*mordant,temps<8?1.52:1.04,temps<8?-.33:.29,decalage,.194)
        if(temps%8===6) joue('graines',.15*mordant,.718*grain,.24,decalage+.032)
      }
      if (p===quai && [3,11,14].includes(temps)) joue('boucles',.103*mordant*nuance,1.32*grain,temps===3?.48:-.47,decalage,.124)
      if ((calme||p===entree||p===temple)&&temps%2) {
        joue('graines',(temps%4===3?.137:.086)*nuance,grain*(temps%4===3?.91:1.27),.31,decalage)
      }
      if (temps%2===0) {
        const lev = temps%4===2, long = lev && (p===temple || temps===14 || (refrain && ligne%2===1))
        joue(long?'ouvert':'charley',(lev?.136:.087)*mordant*accent*nuance,calme?.84:1+(.033*accent),lev?.225:-.12,.003+decalage)
      } else if (p===quai || (temps>=13 && ligne%2===1) || intensite>.78) {
        joue('charley',.066*mordant,1.13,-.31,.005)
      }
      if (refrain && ligne===0 && temps===0) joue('crash',.168,1.03,-.33)
    }
    if (nu && temps===0 && ligne>=4) joue('taiko',.221,.91)
    if (installation && tic===3) joue('cadre',.112,1.11,.32,.021,.19)
    if (ligne===7) {
      if (temps===8 && !calme) joue('levee',.142,1/retard(8),.05)
      if (relance && temps!==15) {
        const fill = temps-12
        if (!nu || fill===0) joue(combat?'taiko':'cadre',(.234-.024*fill)*mordant,1.33-fill*.199,fill*.28-.31)
        if (temps===14 && combat) joue('caisse',.235,1.11,.1,.036)
      }
    }
    // Cœur grave. Les attaques suivent la grosse caisse de quelques ms.
    if (!mute && !nu && !relance && !installation) {
      const basseNote = p.basse[barre%p.basse.length].find(n=>n[0]===temps)
      if (basseNote) {
        const sature = (p===quai || (p===viaduc && (refrain || intensite>.46)) || (p===mat && (refrain||partie==='B'))) && ligne!==7
        joue(sature?'reese':'sub',sature?.173:.196,accordage(basse+basseNote[1]-33),0,.017,retard(basseNote[2]*.94))
        if (p===viaduc) {
          const ton=accordage(basse+12+(basseNote[1]===12?0:basseNote[1])-48)
          joue('corde',.132,ton,-.37,.009,retard(basseNote[2]*.86))
          joue('corde',.095,ton*1.009,.42,.028,retard(basseNote[2]*.87))
        }
      }
    }
    // Voicings en stéréo, contretemps et réponse arpégée.
    if ((temps===0&&!installation||tic===4&&p===entree) && (partie!=='B' || !combat)) {
      for (let i=0;i<chord.length;i++) {
        const force = nu?.081:combat?.038:calme?.069:.056
        joue('nappe',force,accordage(hauteur+chord[i]-60),i%2?.53:-.53,i*.017,retard(16.6-temps))
      }
    }
    const syncope = p===quai ? [2,6,11] : p===temple ? [0,6,11] : combat ? [0,3,6,10] : [2,7,10]
    if (!mute && !nu && !relance && !calme && syncope.includes(temps) && (partie!=='A' || ligne%2===1)) {
      for (let i=0;i<3;i++) {
        joue('accord',(refrain?.086:.066)*(p===temple?.741:1),accordage(hauteur+chord[i]-60),i===0?-.41:.34,i*.004,retard(1.71))
      }
    }
    if ((nu || (refrain&&ligne>=4) || (combat&&intensite>.64)) && temps%2===0) {
      const note = chord[([0,2,1,3,2,1,3,1][temps/2]+(ligne%2))%4]
      tintement('touche',hauteur+note+12,nu?.065:.042,2.77,temps%4?.53:-.53)
    }

    // Des contrechants courts répondent dans les espaces entre deux phrases.
    // Le premier temps ouvre le registre grave, la voix haute le reprend en écho.
    if(!mute&&!installation&&temps===0&&ligne%2===0&&(p===entree||p===temple||calme||arrivee)) {
      tintement('koto',hauteur+chord[0],.116,9.7,-.48)
      tintement('koto',hauteur+chord[2],.093,8.4,.39,.152)
    }
    if(!mute&&!relance&&(p===entree||calme||arrivee)&&temps===8&&ligne%2===1){
      tintement('bambou',hauteur+12+chord[2],.107,4.35,.33,.15)
      tintement('bambou',hauteur+12+chord[1],.091,3.98,.39,4.03)
    }
    if (p===quai&&ligne%2===0&&temps===0){
      tintement('archet',hauteur+chord[0],.107,7.16,-.33)
      tintement('archet',hauteur+chord[1],.082,4.94,.37,7.5)
    }
    if(p===viaduc&&temps===0&&ligne%2===0) {
      tintement('archet',hauteur+chord[2],.095,6.45,.31)
      if(partie!=='C')tintement('archet',hauteur+chord[1]+12,.087,6.29,-.46,7.03)
    }
    if(p===temple&&temps===13&&ligne%2===1) {
      tintement('psalterion',hauteur+chord[0]+12,.136,4.31,-.34)
      tintement('psalterion',hauteur+chord[1]+12,.117,4.24,.25,1.106)
    }
    if(p===quai&&temps===12&&ligne%2===0){
      tintement('psalterion',hauteur+chord[2]+12,.116,3.8,.41)
      tintement('psalterion',hauteur+chord[1]+12,.095,3.5,-.35,1.52)
    }
    if(p===mat && temps===0) {
      tintement('archet',hauteur+chord[0]-12,.122,10.72,-.29)
      tintement('archet',hauteur+chord[1],.079,8.48,.34,.19)
      tintement('cristal',hauteur+chord[2]+12,.087,9.1,.42,.21)
      if(ligne%2===1){
        tintement('cristal',hauteur+chord[1]+12,.066,6.53,-.42,8.78)
        tintement('verre',hauteur+chord[0]+12,.127,5.76,.39,11.02)
      }
      if(nu||partie==='B') {
        tintement('verre',hauteur+chord[2]+12,.151,5.13,.47,.16)
        tintement('verre',hauteur+chord[1]+12,.126,4.43,-.29,3.04)
        tintement('verre',hauteur+chord[0]+12,.137,8.56,.31,6.11)
      }
    }
    // La mélodie se retire au deuxième couplet et change de registre au pont.
    if (riff && !mute && (partie!=='B' || ligne%2===1) && !(relance&&combat)) {
      let voix:Timbre
      if(p===temple) voix=partie==='B'?'koto':'bambou'
      else if(p===viaduc) voix=refrain?'archet':'plectre'
      else if(p===quai) voix=refrain?'riff':'plectre'
      else if(p===mat) voix=partie==='B'?'archet':'verre'
      else if(p===dojo) voix=partie==='C'?'bambou':'koto'
      else if(p===podium) voix=refrain?'koto':'touche'
      else voix=partie==='B'?'bambou':tic===0?'psalterion':'koto'
      if(nu) voix=p===mat?'bambou':ligne<4?'koto':'bambou'
      const registre=voix==='bambou'||voix==='touche'||voix==='riff'||voix==='psalterion'?36:24
      const midi = p.base+registre+riff[1] + (nu && ligne<4?-12:0)
      const force=(voix==='archet'||voix==='riff'?.136:voix==='bambou'?.181:calme?.176:installation?.244:.239)*accent
      const duree = riff[2]+(combat?.41:1.23)
      tintement(voix,midi,force,duree,-.157)
      tintement(voix,midi,force*.249,duree+.4,.59,3.022)
      if(p===entree&&tic!==0&&partie!=='B'&&!nu) {
        tintement('psalterion',midi+12,.159*accent,duree+.55,.26,.081)
        if(temps===0||temps===4) tintement('koto',midi-12,.092,duree+.63,-.43,.15)
      }
      if(p===temple&&voix==='bambou')tintement('koto',midi-12,.11*accent,duree,.29,.12)
      if(p===quai&&ligne%2===0)tintement('psalterion',hauteur+12+riff[1],.112*accent,duree,.286,.121)
      if(p===viaduc&&!nu)tintement('riff',hauteur+12+riff[1],.071*accent,duree,.123,.064)
      if(p===mat&&voix==='verre'){
        tintement('plectre',midi-12,.127*accent,duree,.23,.04)
        if (temps===0||temps===6||temps===11) tintement('verre',midi+12,.157*accent,duree+2.36,.17,.089)
        if(refrain||temps===0) tintement('balise',midi+12,.072*accent,duree*.81,.38,.147)
      }
      if (refrain && (temps%4===0 || temps===6)) tintement(voix==='riff'?'touche':'cloche',midi+12,force*.31,2.98,-.31)
    }
  }
}
