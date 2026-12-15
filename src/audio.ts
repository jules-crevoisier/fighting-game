import { Banque, hasard, type Jouer, type Timbre } from './audio-samples'
import { Partition, type Theme } from './audio-score'
import { bruitage, effets, intervalles, priorite, type Effet, type GesteSonore } from './audio-fx'

export type { Theme, Effet }
const bornes = (n: number, min=0, max=1) => Number.isFinite(n) ? Math.min(max,Math.max(min,n)) : 0
const noms = new Set<string>(effets)
const site = (n: number) => Math.round(bornes(n,0,3))
const titres = new Set<Effet>(['versus','round','fight','ko','perfect','victory','defeat','draw','countdown'])
const contacts = new Set<Effet>(['hit','hitHeavy','hitSkill','hitSuper','parry','guardBreak','block','clash'])

function gain(ctx: BaseAudioContext, niveau=1) {
  const voie = ctx.createGain()
  voie.gain.value = niveau
  return voie
}

// Première réflexion et traîne courte, fabriquées à la fréquence du périphérique.
// L'impulsion est normalisée par énergie pour garder le même niveau d'un mobile à l'autre.
function piece(ctx: BaseAudioContext) {
  const bruit = hasard(678)
  const n = Math.round(ctx.sampleRate*.577)
  const ir = ctx.createBuffer(2,n,ctx.sampleRate)
  for (let canal=0;canal<2;canal++) {
    const a=ir.getChannelData(canal)
    let filtre=0, energie=0
    for (let i=Math.floor(ctx.sampleRate*(.018+canal*.0024));i<n;i++) {
      filtre += (.51-.39*i/n)*(bruit()-filtre)
      a[i]=filtre*Math.exp(-6.11*i/n)
      energie+=a[i]*a[i]
    }
    // Quatre premières réflexions séparées de la traîne. Une petite
    // dissymétrie évite une image stéréo creuse sur un seul haut-parleur.
    const rebonds=canal?[.0113,.0247,.0381,.0569]:[.0086,.0213,.0417,.0602]
    const e=.803/Math.sqrt(energie)
    for (let i=0;i<n;i++) a[i]*=e
    rebonds.forEach((s,i)=>{a[Math.floor(ctx.sampleRate*s)]+=[.431,.297,-.192,.174][i]})
  }
  const convolver=ctx.createConvolver()
  convolver.normalize=false
  convolver.buffer=ir
  return convolver
}

type Voix = { source: AudioBufferSourceNode, enveloppe: GainNode, debut: number, fin: number, volume: number, bus: GainNode, apercu: boolean }

// Même console en jeu et dans le banc de rendu OfflineAudioContext.
export class Mixeur {
  readonly banque: Banque
  private readonly musique: GainNode
  private readonly sons: GainNode
  private readonly attenuation: GainNode
  private readonly bruit = hasard(3701)
  private readonly derniere = new Map<string,number>()
  private readonly appuis = new Map<string,number>()
  private readonly impacts = new Map<string,{t:number,rang:number,combo?:number}>()
  private relief={niveau:1,fin:-1}
  private actives: Voix[] = []
  private piste?: { entree: GainNode, decor: GainNode, partition: Partition, debut: number, tic: number }
  private energie = 0
  private volumeMusique = 1
  private volumeEffets = 1

  constructor(readonly ctx: BaseAudioContext) {
    this.banque = new Banque(ctx)
    this.musique = gain(ctx)
    this.sons = gain(ctx)
    this.attenuation = gain(ctx)
    this.attenuation.connect(this.musique)

    const sortie = gain(ctx,1.04)
    const espace = piece(ctx)
    // Conserver la dynamique des coups au-dessus de la batterie de fond.
    // Le grave doit laisser les cordes et les instruments à vent audibles
    // quand le téléphone ne reproduit quasiment rien sous 180 Hz.
    const grave=ctx.createBiquadFilter()
    grave.type='lowshelf'; grave.frequency.value=186; grave.gain.value=-3.26
    const chant=ctx.createBiquadFilter()
    chant.type='peaking'; chant.frequency.value=1160; chant.Q.value=.55; chant.gain.value=2.56
    const lit = this.musique.connect(grave).connect(chant).connect(gain(ctx,.662))
    lit.connect(sortie)
    this.sons.connect(sortie)
    lit.connect(gain(ctx,.194)).connect(espace)
    this.sons.connect(gain(ctx,.155)).connect(espace)
    espace.connect(sortie)

    const coupeBas = ctx.createBiquadFilter()
    coupeBas.type='highpass'; coupeBas.frequency.value=31; coupeBas.Q.value=-.8
    const presence=ctx.createBiquadFilter()
    presence.type='highshelf'; presence.frequency.value=7180; presence.gain.value=-1.64
    const dynamique = ctx.createDynamicsCompressor()
    dynamique.threshold.value=-10
    dynamique.knee.value=9
    dynamique.attack.value=.002
    dynamique.release.value=.149
    dynamique.ratio.value=5
    // Sécurité de sortie sur les cumuls de supers, impacts et jingle de fin.
    const courbe = new Float32Array(4097)
    for (let i=0;i<courbe.length;i++) {
      const x = i/2048 - 1
      courbe[i] = Math.abs(x)<.75 ? x : Math.sign(x)*(.75+.16*Math.tanh((Math.abs(x)-.75)/.16))
    }
    const limite = ctx.createWaveShaper()
    limite.curve=courbe
    sortie.connect(coupeBas).connect(presence).connect(dynamique).connect(limite).connect(ctx.destination)
  }

  volume(musique: number, sons: number) {
    const t = this.ctx.currentTime
    this.volumeMusique = bornes(musique)
    this.volumeEffets = bornes(sons)
    if(t===0){
      this.musique.gain.setValueAtTime(this.volumeMusique,t)
      this.sons.gain.setValueAtTime(this.volumeEffets,t)
    }else{
      this.musique.gain.setTargetAtTime(this.volumeMusique,t,.019)
      this.sons.gain.setTargetAtTime(this.volumeEffets,t,.019)
    }
  }

  private elaguer(t: number) {
    // De courtes notes sont déjà programmées en avance, d'où cette marge.
    this.actives=this.actives.filter(v=>v.fin>t-.24)
  }

  private jouer(bus: GainNode, t: number, panBase: number, apercu=false, attaque=false): Jouer {
    return (son: Timbre, volume: number, vitesse=1, pan=0, retard=0, duree=Infinity, inflexion=0) => {
      const ctx=this.ctx
      const debut=t+retard
      const fx=bus===this.sons
      // Garder trois voix pour les attaques à venir. Compter aussi les
      // sons déjà programmés dans le prochain dixième de seconde, sinon
      // leurs départs décalés s'accumulent en relecture accélérée.
      const secondaire=fx&&!attaque
      const limite=fx?(secondaire?25:28):bus===this.piste?.decor?7:32
      attaque=false
      const horizon=debut+(fx?.114:0)
      let compte=0
      for (const v of this.actives) if (v.bus===bus && v.debut<=horizon && debut<v.fin) compte++
      // Si les deux combattants déclenchent tout en même temps, on préserve
      // d'abord les transitoires et on écourte seulement une traîne plus faible.
      if (compte>=limite) {
        if(secondaire)return
        let faible: Voix | undefined
        for (const v of this.actives) {
          if (v.bus!==bus || v.debut>debut-.036 || v.fin<=debut+.014 || v.volume>=volume) continue
          if (!faible || v.volume<faible.volume) faible=v
        }
        if (!faible) return
        faible.enveloppe.gain.cancelScheduledValues(debut)
        faible.enveloppe.gain.setTargetAtTime(0,debut,.002)
        faible.fin=debut+.009
        faible.source.stop(faible.fin)
      }
      const buf=this.banque.lire(son)
      const longueur=Math.min(buf.duration/vitesse,duree)
      const fin=debut+longueur
      const s=ctx.createBufferSource()
      s.buffer=buf
      s.playbackRate.value=vitesse
      if (inflexion) {
        const finCourbe=debut+Math.min(longueur*.58,.189)
        const attaque=debut+(finCourbe-debut)*.379
        s.playbackRate.setValueAtTime(vitesse,debut)
        s.playbackRate.exponentialRampToValueAtTime(vitesse*2**(inflexion/12),attaque)
        s.playbackRate.exponentialRampToValueAtTime(vitesse,finCourbe)
      }
      const position=bornes(panBase+pan,-.93,.93)
      // Un tampon mono raccordé directement au bus stéréo est dupliqué.
      // Compenser les 3 dB qu'il gagnerait au centre face au panoramique.
      const niveau=fx&&Math.abs(position)<=.019&&typeof ctx.createStereoPanner==='function'
        ?volume*Math.SQRT1_2:volume
      const voie=gain(ctx,niveau)
      if (longueur<buf.duration/vitesse||inflexion<0) {
        const queue=Math.min(longueur*.41,son==='nappe'?.207:son==='sub'||son==='reese'?.028:.049)
        voie.gain.setValueAtTime(niveau,fin-queue)
        voie.gain.linearRampToValueAtTime(0,fin)
      }
      s.connect(voie)
      if (Math.abs(position)>.019 && ctx.createStereoPanner) {
        const place=ctx.createStereoPanner()
        place.pan.value=position
        voie.connect(place).connect(bus)
      } else voie.connect(bus)
      s.start(debut)
      s.stop(fin)
      this.actives.push({source:s,enveloppe:voie,debut,fin,volume,bus,apercu})
    }
  }

  musiqueVers(theme: Theme, lieu=0, t=this.ctx.currentTime) {
    this.elaguer(t)
    const ancienne=this.piste
    if (ancienne) {
      for (const voie of [ancienne.entree,ancienne.decor]) {
        voie.gain.cancelScheduledValues(t)
        voie.gain.setTargetAtTime(0,t,.042)
      }
      for (const v of this.actives) if ((v.bus===ancienne.entree||v.bus===ancienne.decor) && v.fin>t+.23) {
        v.fin=t+.23
        v.source.stop(v.fin)
      }
    }
    this.piste=undefined
    if(theme!=='result'&&ancienne){
      this.relief={niveau:1,fin:-1}
      this.attenuation.gain.cancelScheduledValues(t)
      this.attenuation.gain.setTargetAtTime(1,t,.032)
    }
    this.energie=0
    if (theme==='off') return
    // Garder les arrangements légers audibles après le passage d'une arène
    // à la victoire ou au dojo, même sans les deux premières octaves.
    const niveau=theme==='dojo'?1.26:theme==='menu'?1.174:theme==='result'?1.12:1.074
    const entree=gain(this.ctx,ancienne?0:niveau)
    if (ancienne) entree.gain.setTargetAtTime(niveau,t,.043)
    entree.connect(this.attenuation)
    // Le paysage sonore reste audible dans les pauses d'une série. Il suit
    // le volume de la musique sans pomper à chaque coup.
    const decor=gain(this.ctx,ancienne?0:1)
    if (ancienne) decor.gain.setTargetAtTime(1,t,.09)
    decor.connect(this.musique)
    this.piste={ entree, decor, partition:new Partition(theme,site(lieu)), debut:t+.027, tic:0 }
    this.impacts.clear()
    this.appuis.clear()
  }

  avance(jusqua: number, energie: number) {
    const piste=this.piste
    if (!piste) return
    const p=piste.partition
    const t=this.ctx.currentTime
    // Si l'onglet a été ralenti, rester sur la grille musicale sans rejouer
    // toutes les notes manquées dans une seule image.
    if (piste.debut+p.seconde(piste.tic)<t-.023)
      piste.tic=Math.max(0,Math.ceil((t-piste.debut)/p.pas))
    while (piste.debut+p.seconde(piste.tic)<jusqua) {
      const debut=piste.debut+p.seconde(piste.tic)
      this.elaguer(debut)
      this.energie+=(bornes(energie)-this.energie)*.21
      if (this.volumeMusique>0) p.jouer(piste.tic,this.energie,this.jouer(piste.entree,debut,0),this.jouer(piste.decor,debut,0))
      piste.tic++
    }
  }

  effet(nom: string, pan=0, perso=0, t=this.ctx.currentTime, direction=0, geste?:GesteSonore) {
    if (!noms.has(nom) || this.volumeEffets===0) return
    // La technique fixe la masse de l'impact, y compris si la cible n'a
    // plus qu'un point de vie ou si les dégâts de série ont été réduits.
    let id=nom as Effet
    const a=geste?.action
    if(a&&(id==='hit'||id==='hitHeavy'))
      id=a==='kick'||a==='uppercut'||a==='sweep'||a==='airKick'||a==='throw'?'hitHeavy':'hit'
    if(geste?.burst&&(id==='dash'||id==='dodge'))id='burst'
    const i=Math.round(bornes(perso,0,3))
    const sens=Math.sign(bornes(direction,-1,1))
    const cle=id+'-'+i+'-'+(sens||Math.round(bornes(pan*3,-1,1)))
    const ecart=t-(this.derniere.get(cle)??-1)
    if(ecart<(intervalles[id]??.025)){
      // À vitesse double sur écran lent, plusieurs contacts d'une même
      // technique peuvent parvenir ensemble. Le premier reste immédiat.
      if(!geste||ecart<0||id!=='projectile'&&id!=='block'&&id!=='hitSuper'&&id!=='hitSkill')return
      t+=Math.max(0,.018-ecart)
    }
    // Le dernier pas du gel peut avoir le même âge que l'appui.
    if(id==='step'&&geste?.tick!==undefined){
      if(ecart<1&&this.appuis.get(cle)===geste.tick)return
      this.appuis.set(cle,geste.tick)
    }
    this.derniere.set(cle,t)
    this.elaguer(t)
    if(id==='arena'||id==='versus'||id==='round') {
      // Quand on balaie rapidement les quatre cartes, la prochaine ambiance
      // prend le relais de la précédente, même sur les notes à venir.
      for (const v of this.actives) if (v.apercu&&v.fin>t) {
        v.enveloppe.gain.cancelScheduledValues(t)
        v.enveloppe.gain.setTargetAtTime(0,t,.022)
        v.fin=Math.min(t+.108,v.fin)
        v.source.stop(v.fin)
      }
    }
    const accent=(geste?.counter||geste?.punish)&&id.startsWith('hit')&&id!=='hitSuper'
      ?[.548,.085]:priorite[id]
    if (accent) {
      const duck=this.attenuation.gain
      if (this.relief.fin<t||this.relief.niveau>=accent[0]) {
        this.relief={niveau:accent[0],fin:t+accent[1]}
        duck.cancelScheduledValues(t)
        duck.setTargetAtTime(accent[0],t,.009)
        duck.setTargetAtTime(1,this.relief.fin,.13)
      }
    }
    let rang=0
    const ligne=i+'-'+sens
    // Le rang des contacts suit le combo simulé, y compris au ralenti.
    // Les essais de timbres seuls conservent le repérage temporel.
    if(id==='skill'||id==='super')this.impacts.delete((id==='skill'?'hitSkill':'hitSuper')+ligne)
    if(id==='hitSkill'||id==='hitSuper'||id==='hit'){
      const dernier=this.impacts.get(id+ligne), combo=geste?.combo
      if(id==='hit'&&combo)rang=combo-1
      else if(dernier&&(combo?combo===(dernier.combo??0)+1:t-dernier.t<(id==='hit'?.374:.407)))rang=dernier.rang+1
      this.impacts.set(id+ligne,{t,rang,combo})
    }
    // La caméra suit le milieu du duo. Au bord de l'arène, les coordonnées
    // du monde placeraient toutes les voix du même côté. La direction du
    // personnage rétablit sa position par rapport au centre de l'image.
    const pos=bornes(pan,-1,1)
    const place=titres.has(id)?0:!sens?pos*.68:pos*.147-sens*(contacts.has(id)?.292:.339)
    bruitage(id,i,this.bruit(),this.jouer(this.sons,t,place,id==='arena',id!=='step'),rang,geste,sens)
  }
}

export class AudioEngine {
  private contexte?: AudioContext
  private console?: Mixeur
  private theme: Theme='off'
  private lieu=0
  private musique=.56
  private effets=.81
  private energie=0
  private enPause=false
  private minuterie?: number
  private chauffe?: ()=>void
  private prete=false

  // Ne rien créer avant la première interaction, y compris sur un WebView.
  unlock() {
    if (typeof window==='undefined') return
    if (!this.contexte || this.contexte.state==='closed') {
      this.arreter()
      this.reposer()
      const Contexte = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext
      if (!Contexte) return
      try {
        this.contexte=new Contexte({latencyHint:'interactive'})
        this.console=new Mixeur(this.contexte)
      } catch {
        // La partie doit rester jouable si le périphérique audio est indisponible.
        void this.contexte?.close().catch(()=>{})
        this.contexte=undefined
        this.console=undefined
        return
      }
      this.console.volume(this.musique,this.effets)
      this.console.musiqueVers(this.theme,this.lieu)
      this.prete=false
      this.preparer()
    }
    if (!this.enPause) {
      if (this.contexte.state!=='running') void this.contexte.resume().catch(()=>{})
      this.planifier()
    }
  }

  // Répartir les timbres restant à fabriquer sur les moments creux du menu.
  // Aucun contexte ni travail en tâche de fond avant le premier geste.
  private preparer() {
    const banque=this.console?.banque
    if (!banque||this.prete||this.chauffe||this.enPause||(!this.musique&&!this.effets)) return
    const priorite:Timbre[]=['koto','nappe','cadre','graines','sub','kick','charley','mains','tissu',
      'boucles','plectre','rails','archet','bambou','mobile','taiko','bronze',
      'semelle','fibre','elan','sillage','glisse','direct','crochet','choc','appui','verrou','reflet','reprise','palier','parade',
      'respiration','cassure','mer','corne','loup','voixFiltre','cri','ogre',
      'rafale','balise','verre','convoi','essieux','bol','gouttes','givre']
    // Une reprise directe au dojo peut arriver avant la fin de la
    // préparation du menu. Priorité aux gestes dès l'entrée en combat.
    const gestes:Timbre[]=this.effets&&(this.theme==='fight'||this.theme==='dojo')?
      ['semelle','cuir','glisse','fibre','tissu','elan','aile','sillage','direct',
       'frappe','cassure','choc','appui','masse','crochet','verrou','reflet','reprise',
       'eclats','palier','boucles','plectre','graines','fer','vapeur','psalterion',
       'respiration','cadre','bronze','effort']:[]
    const noms=Array.from(new Set([...gestes,...priorite,...banque.liste()]))
    const suite=(libre?:IdleDeadline)=>{
      this.chauffe=undefined
      if (this.console?.banque!==banque||this.enPause||(!this.musique&&!this.effets)) return
      const limite=performance.now()+(libre?bornes(libre.timeRemaining()-.8,.6,1.9):1.23)
      do {
        if(banque.preparer(noms[0]))noms.shift()
      } while(noms.length&&performance.now()<limite)
      if(noms.length)programmer()
      else this.prete=true
    }
    const programmer=()=>{
      if(typeof window.requestIdleCallback==='function'){
        const id=window.requestIdleCallback(suite,{timeout:57})
        this.chauffe=()=>window.cancelIdleCallback(id)
      }else{
        const id=window.setTimeout(suite,11)
        this.chauffe=()=>window.clearTimeout(id)
      }
    }
    programmer()
  }
  private reposer(){
    this.chauffe?.()
    this.chauffe=undefined
  }

  private planifier() {
    const ctx=this.contexte
    if (!ctx || !this.console || !this.musique || this.enPause || this.theme==='off' || this.minuterie!==undefined) return
    const cycle=()=>{
      this.console?.avance(ctx.currentTime+.19,this.theme==='fight'?this.energie:0)
    }
    cycle()
    this.minuterie=window.setInterval(cycle,59)
  }
  private arreter() {
    if (this.minuterie!==undefined) window.clearInterval(this.minuterie)
    this.minuterie=undefined
  }
  music(theme: Theme, stage=0) {
    stage=site(stage)
    if (this.theme===theme && ((theme!=='fight'&&theme!=='dojo')||stage===this.lieu)) return
    this.theme=theme
    this.lieu=stage
    this.arreter()
    this.console?.musiqueVers(theme,stage)
    if(!this.prete&&this.effets&&(theme==='fight'||theme==='dojo')){
      this.reposer()
      this.preparer()
    }
    this.planifier()
  }
  intensity(v: number) { this.energie=bornes(v) }
  volume(music: number,sfx: number) {
    this.musique=bornes(music)
    this.effets=bornes(sfx)
    this.console?.volume(this.musique,this.effets)
    if (this.musique) this.planifier()
    else this.arreter()
    if (!this.musique&&!this.effets)this.reposer()
    else this.preparer()
  }
  sfx(name: string,pan=0,character=0,direction=0,geste?:GesteSonore) {
    if (!this.enPause) this.console?.effet(name,pan,character,this.contexte?.currentTime,direction,geste)
  }
  pause(paused: boolean) {
    this.enPause=paused
    if (!this.contexte) return
    if (paused) {
      this.arreter()
      this.reposer()
      const ctx=this.contexte
      void ctx.suspend().then(()=>{
        if (ctx===this.contexte && !this.enPause && ctx.state==='suspended') return ctx.resume()
      }).catch(()=>{})
    } else {
      if (this.contexte.state!=='running') void this.contexte.resume().catch(()=>{})
      this.preparer()
      this.planifier()
    }
  }
  dispose() {
    this.arreter()
    this.reposer()
    this.prete=false
    void this.contexte?.close().catch(()=>{})
    this.contexte=undefined
    this.console=undefined
  }
}
