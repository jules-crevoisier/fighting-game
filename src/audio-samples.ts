// Banque de timbres de FANGSHIFT. Les instruments et les bruitages sont fabriqués
// en mémoire au premier usage. Un seul tampon par timbre pour toutes les hauteurs.
import { hz, env, tone, bend, saw, filtre, hasard, type Prise } from './audio-dsp'
import { acoustique } from './audio-organic'
export { hasard } from './audio-dsp'
const { sin, exp, tanh, abs, min, max } = Math

function fabrique(ctx: BaseAudioContext) {
  const tampon = (dur: number, synth: (t: number) => number) => {
    const n = Math.round(dur * hz), son = ctx.createBuffer(1, n, hz)
    const a = son.getChannelData(0)
    let pic = .00001, continu = 0, i = 0
    // On peut reprendre une prise sans réinitialiser ses résonateurs.
    // Une demande urgente termine la prise en un seul appel.
    const calculer=(taille:number)=>{
      const limite=min(n,i+taille)
      for (;i<limite;i++) {
        const v = synth(i / hz)
        // Coupe le continu, et ferme chaque bord pour les rééchantillonnages rapides.
        continu += .0032 * (v - continu)
        a[i] = (v - continu) * min(1, i / 9, (n - i - 1) / 180)
        pic = max(pic, abs(a[i]))
      }
      if(i<n)return false
      const gain = .96 / pic
      for (let k=0;k<n;k++) a[k]*=gain
      return true
    }
    return {son,calculer}
  }

  function cymbale(dur: number, decay: number, seed: number) {
    const bruit = hasard(seed), haut = filtre(7820, 1.15), mid = filtre(4350, 1.9)
    return tampon(dur, t => {
      const v = bruit() + .18 * Math.sign(tone(883*t)) * Math.sign(tone(1224*t))
      return (haut(v) + .57 * mid(v)) * env(t,.0009,decay) * (1 + .4 * exp(-t/.015))
    })
  }
  function basse(saturee: boolean) {
    const bande = filtre(835,1.25)
    let grave = 0
    return tampon(1.35, t => {
      const a = bend(t,55,18,.013)
      const lfo = .52 + .46 * tone(3.42*t-.13)
      const harmonique = .49 * saw(a*.99) + .49 * saw(a*1.011) + .26 * saw(2*a+.017*sin(45*t))
      grave += (harmonique - grave) * (saturee ? .045 + lfo*.37 : .04 + .18*exp(-t/.072))
      const souffle = bande(harmonique)
      const mix = .89*tone(a) + .21*tone(2.002*a) + .13*tone(3*a) + grave + (saturee ? lfo*2.35*souffle : 0)
      return (.3*tone(a) + tanh(mix*(saturee ? 2.95 : 1.34))) * env(t,.008,1.32)
    })
  }
  function air(dur: number, centre: number, attaque: number, dec: number, seed: number) {
    const bruit = hasard(seed), souffle = filtre(centre,1.7), plein = filtre(centre*.29,1.04)
    return tampon(dur, t => {
      const n = bruit()
      return (souffle(n) + 1.26*plein(n)) * env(t,attaque,dec) * min(1, (dur-t)/(dur*.32)) * (.84+.16*tone(3.4*t))
    })
  }
  function impact(lourd: boolean) {
    const bruit = hasard(lourd ? 117 : 83)
    const os = filtre(lourd ? 551 : 841,1.35), peau = filtre(2500,1.5), cuir = filtre(237,.82)
    const large=filtre(lourd?122:182,1.73), tissu=filtre(1627,.86)
    return tampon(lourd ? .57 : .32,t => {
      const n = bruit()
      const choc = tone(bend(t,lourd ? 64 : 98,lourd ? 112 : 188,.011)) * env(t,.002,lourd ? .109 : .071)
      const craque = .68*env(t,.0008,.019) + .47*env(t-.012,.001,.029) + .22*env(t-.039,.002,.033)
      const corps = env(t,.005,lourd ? .12 : .068)
      const rebond=tissu(n)*env(t-.062,.01,lourd?.061:.029)
      return tanh(1.191*choc+(n*.367+peau(n)*2.04)*craque+.31*rebond+
        (os(n)*1.33+cuir(n)*3.94+large(n)*4.635)*corps)
    })
  }
  function voyelle() {
    // Impulsions glottiques synthétiques. Trois formants et l'expulsion d'air
    // suggèrent l'effort sous un masque sans texte ni voix enregistrée.
    const bruit = hasard(337), f1 = filtre(712,5.1), f2 = filtre(1190,7.1), f3 = filtre(2480,6.6)
    const air = filtre(2550,1.1)
    let cycles = 0
    return tampon(.285,t => {
      const e = .088
      cycles += (101 + 53*env(t,.042,e) + 7*tone(24*t) + bruit()*7) / hz
      const pression = tanh(saw(cycles)*2) * (.8+.21*tone(cycles*.5)) + bruit()*.29
      const v = f1(pression)*1.2 + f2(pression)*.89 + .42*f3(pression)
      return tanh(3.4*v+.26*air(bruit())) * env(t,.021,e) * min(1,(.285-t)/.088)
    })
  }
  return {
    kick: () => {
      const bruit = hasard(14)
      return tampon(.47,t => {
        const a = bend(t,49,152,.021) + .13*(1-exp(-t/.0013))
        const grave = tone(a) + .2*tone(a*2)
        return tanh(1.85*grave*env(t,.0013,.124) + bruit()*.42*env(t,.0005,.0085)) * min(1,(.47-t)/.1)
      })
    },
    caisse: () => {
      const bruit = hasard(723), timbre = filtre(3570,.89), peau = filtre(876,1.12)
      return tampon(.39,t => {
        const n = bruit()
        const cercle = .7*tone(bend(t,186,115,.018)) + .29*tone(bend(t,298,164,.023))
        return tanh(1.6*cercle*env(t,.0008,.046) + (timbre(n)*1.47+peau(n)*.91+n*.3)*env(t,.001,.068))
      })
    },
    mains: () => {
      const bruit = hasard(231), f = filtre(1270,.94), h = filtre(3340,.99)
      return tampon(.38,t => {
        const n = bruit()
        const g = env(t,.001,.01) + env(t-.013,.001,.009) + env(t-.021,.001,.013) + env(t-.032,.002,.07)
        return g*(f(n)+h(n)*.39)
      })
    },
    charley: () => cymbale(.099,.018,313),
    ouvert: () => cymbale(.386,.079,521),
    crash: () => cymbale(1.58,.36,201),
    tom: () => {
      const bruit = hasard(75), f = filtre(370,.8)
      return tampon(.71,t => {
        const a = bend(t,88,36,.024)
        return (tone(a)+.47*tone(a*1.58)+.14*tone(a*2.17))*env(t,.002,.148) +
          (1.14*f(bruit()) + bruit()*.19)*env(t,.0006,.036)
      })
    },
    sub: () => basse(false), reese: () => basse(true),
    corde: () => {
      // Deux cordes pincées, à la quinte. Le retour dans le retard de la
      // modélisation Karplus-Strong absorbe d'abord le haut du spectre.
      const bruit = hasard(1047)
      const pince = (f: number) => {
        const n = Math.round(hz/f-.5)
        const a = Float32Array.from({length:n},(_,i)=>bruit()*.52+tone(i/n)*.43)
        let i=0, avant=0
        return () => {
          const v=a[i]
          a[i]=(avant+v)*.492
          avant=v
          i=(i+1)%n
          return v
        }
      }
      const bas=pince(130.81), haut=pince(195.998), caisse=filtre(1627,.95)
      let doux=0
      return tampon(.649,t=>{
        const corde=bas()+.51*haut()
        const v=tanh(4.14*corde)
        doux+=(v-doux)*.34
        return (doux+.54*caisse(v))*env(t,.002,.212)
      })
    },
    accord: () => {
      let haut = 0
      return tampon(.59,t=>{
        const a = bend(t,261.626,12,.025)
        const v = saw(a) + saw(a*.989+.11) + saw(a*1.007+.2) + .38*saw(2*a+.13)
        haut += (v - haut)*(.095+.53*exp(-t/.079))
        return tanh(.86*haut) * env(t,.003,.123)
      })
    },
    nappe: () => {
      let doux = 0
      return tampon(3.66,t => {
        const a = t*261.626 + .029*tone(4.2*t)
        const x = .72*saw(a*.994) + .49*saw(a*1.006+.23) + .26*saw(2*a+.118) + .58*tone(a)
        doux += (x - doux)*(.13+.041*tone(.57*t))
        return doux*env(t,.154,3.54) * min(1,(3.66-t)/.49)
      })
    },
    touche: () => tampon(1.45,t => {
      const a = t*440
      const fm = (.16*exp(-t/.076)+.028)*tone(3.003*a)
      const note = tone(a+fm) + .4*tone(a*2.006+.039) + .12*tone(4.001*a)
      return note * env(t,.0027,.308)
    }),
    cloche: () => tampon(2.89,t => {
      const a = t*523.251
      return (tone(a)*.95+.43*tone(a*1.0031))*env(t,.006,.738) +
        (.57*tone(a*2.011)+.36*tone(a*2.764)+.27*tone(a*4.18)+.16*tone(a*5.451))*env(t,.002,.31)
    }),
    riff: () => {
      let f = 0
      return tampon(1.03,t=>{
        const a = bend(t,523.251,-53,.016) + .052*tone(t*5.7)*min(1,t/.19)
        const brut = .61*tone(a) + saw(a) + .74*saw(a*1.006) + .34*saw(a*.995)
        f += (.105+.43*exp(-t/.096))*(brut-f)
        return tanh(1.41*f)*env(t,.011,.448)*min(1,(1.03-t)/.15)
      })
    },
    bouton: () => {
      const bruit = hasard(220), net = filtre(2670,2.4)
      return tampon(.09,t=>net(bruit())*env(t,.0004,.012) + .23*tone(bend(t,841,725,.008))*env(t,.0005,.014))
    },
    bip: () => tampon(.196,t => (tone(880*t) + .22*tone(1772*t)) * env(t,.002,.041)),
    cuir: () => {
      const bruit = hasard(667), f = filtre(446,1.09), h = filtre(1890,1.43)
      return tampon(.215,t => {
        const n = bruit()
        return (f(n)+.39*h(n))*(env(t,.002,.019)+.51*env(t-.036,.003,.031))
      })
    },
    aile: () => {
      const bruit = hasard(33), souffle = filtre(1250,1.32), fond = filtre(335,1.1), depart=filtre(4140,1.31)
      return tampon(.295,t => {
        const n = bruit()
        return (souffle(n)*(.51+.64*tone(2.9*t)) + fond(n)*1.81 + .18*tone(bend(t,105,143,.047))) * env(t,.063,.052)
          + depart(n)*.142*env(t,.026,.067)
      })
    },
    frappe: () => impact(false), masse: () => impact(true),
    eclats: () => {
      const bruit = hasard(738), f = filtre(3100,.74)
      return tampon(.558,t => {
        const n = bruit()
        const grains = env(t,.001,.025)+.88*env(t-.022,.003,.036)+.59*env(t-.056,.005,.041)+.42*env(t-.132,.004,.065)+.22*env(t-.183,.003,.052)
        return (.17*n+f(n)) * grains * (.57+.43*Math.sign(tone(94*t)))
      })
    },
    fer: () => {
      const bruit = hasard(858), f = filtre(1210,3.17)
      return tampon(.61,t => {
        const a = t*414
        return (tone(a)+.58*tone(a*1.78)+.48*tone(a*2.37)+.33*tone(a*4.24))*env(t,.001,.081) +
          (2.12*f(bruit())+bruit()*.81)*env(t,.0007,.029)
      })
    },
    miroir: () => tampon(.995,t => {
      const a = bend(t,1126,163,.021)
      return (tone(a)+tone(a*1.005)+.83*tone(a*1.48)+.32*tone(a*2.34))*env(t,.001,.227)
    }),
    arc: () => {
      const bruit = hasard(412)
      return tampon(.486,t => {
        const a = bend(t,107,951,.089)
        return (tone(a+(.23+.14*tone(t*31))*tone(a*1.98)) + .21*bruit())*env(t,.0014,.095)
      })
    },
    turbine: () => {
      const bruit = hasard(611), f = filtre(2300,1.11)
      let doux = 0
      return tampon(.86,t => {
        const a = 87*t+245*t*t
        doux += (.066+.18*t)*(saw(a)+.69*saw(a*1.029)+f(bruit())-doux)
        return doux*env(t,.405,.57)*min(1,(.86-t)/.34)
      })
    },
    rupture: () => {
      const bruit = hasard(155), grave = filtre(115,.65), medium = filtre(552,1.28)
      return tampon(1.7,t => {
        const n = bruit(), a = bend(t,39,92,.079)
        return tanh((tone(a)+.34*tone(2.01*a))*env(t,.011,.329) +
          (grave(n)*6.3+medium(n)*1.25)*env(t,.012,.311) + .53*n*env(t,.001,.076))
      })
    },
    vapeur: () => air(.83,3790,.032,.22,127),
    vent: () => air(3.56,804,.87,3.21,917),
    levee: () => {
      const bruit = hasard(914), large = filtre(2763,1.06), fin = filtre(6840,.76)
      return tampon(1,t => {
        const n = bruit()
        return (large(n)+fin(n)*t)*t*t*min(1,(1-t)/.03)
      })
    },
    effort: () => voyelle(),
    ...acoustique(tampon)
  }
}

export type Timbre = keyof ReturnType<typeof fabrique>
export type Jouer = (son: Timbre, niveau: number, vitesse?: number, pan?: number, retard?: number, duree?: number, inflexion?: number) => void

export class Banque {
  private cache = new Map<Timbre,AudioBuffer>()
  private enCours = new Map<Timbre,Prise>()
  private usine: ReturnType<typeof fabrique>
  constructor(ctx: BaseAudioContext) { this.usine = fabrique(ctx) }
  preparer(son:Timbre,taille=1024){
    if(this.cache.has(son))return true
    let prise=this.enCours.get(son)
    if(!prise){prise=this.usine[son]();this.enCours.set(son,prise)}
    if(!prise.calculer(taille))return false
    this.enCours.delete(son)
    this.cache.set(son,prise.son)
    return true
  }
  lire(son:Timbre){
    this.preparer(son,Infinity)
    return this.cache.get(son)!
  }
  liste() { return Object.keys(this.usine) as Timbre[] }
}
