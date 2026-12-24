//! Le mélangeur : il tourne sur le fil de la carte son. Il n'alloue rien, ne libère rien et n'attend personne.

use realfft::num_complex::Complex;
use realfft::{ComplexToReal, RealFftPlanner, RealToComplex};
use rtrb::Consumer;
use std::sync::Arc;

pub type Echantillon = Arc<[[i16; 2]]>;
pub const SR: f64 = 48000.;
const VOIES: usize = 56;
/// Le mélange avance par blocs de 2,7 ms.
const BLOC: usize = 128;
pub const PLACES: usize = 16;
pub const GROUPES: usize = 10;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Bus {
    Impact,
    Mouvement,
    Bete,
    Ambiance,
    Musique,
    Interface,
}
pub const BUS: usize = 6;
type Bloc = [[f32; 2]; BLOC];

pub struct Note {
    pub son: Echantillon,
    /// Gauche vers gauche, droite vers gauche, gauche vers droite, droite vers droite.
    pub gain: [f32; 4],
    pub pas: f64,
    /// En secondes.
    /// Négatif : le son est pris en route, quand le geste est plus court que lui.
    pub retard: f64,
    pub voie: Option<usize>,
    pub bus: Bus,
    /// Quand il n'y a plus de place, le plus petit cède.
    pub rang: u8,
    /// S'entend pendant la coupure du SHIFT.
    pub dehors: bool,
}
pub enum Ordre {
    Jouer(Note),
    Taire(usize),
    ToutTaire,
    Reglages(Mixage),
    /// Pose une boucle à sa place ; les places d'un même groupe avancent ensemble.
    Boucle { place: usize, groupe: usize, bus: Bus, son: Echantillon },
    /// `mesure` : le changement attend la prochaine barre de mesure, en images de son.
    Gain { place: usize, gain: f32, temps: f32, mesure: u32 },
    Rembobiner(usize),
    /// Ouverture de la musique : 1 claire, 0 derrière un mur.
    Voile(f32),
    /// Présence de la musique et du lieu : 1 en plein échange, moins quand on se tourne autour.
    Fond(f32),
    /// Un court vide dans la musique et le lieu, juste avant un gros coup : dans combien de temps, et combien de temps.
    Creux(f32, f32, f32),
    /// Le monde s'arrête pour cette durée, en secondes, puis reprend où il en était.
    Couper(f32),
    Echo(Box<Salle>),
}
#[derive(Clone, Copy, Debug)]
pub struct Mixage {
    pub volume: f32,
    pub bus: [f32; BUS],
    pub echo: [f32; BUS],
    /// De combien un impact fait baisser chaque bus, en dB.
    pub baisse: [f32; BUS],
    /// Ce qu'on demande au limiteur, en dB.
    pub pousse: f32,
}

struct Voie {
    n: Note,
    pos: f64,
    baisse: f32,
    /// Un son pris en route entre en 3 ms, sans claquer.
    monte: f32,
    tait: bool,
}
struct Place {
    son: Option<Echantillon>,
    groupe: usize,
    bus: Bus,
    gain: f32,
    cible: f32,
    /// Changement par image de son.
    vitesse: f32,
    attend: Option<(f32, f32, u32)>,
}

// ── L'écho du lieu ─────────────────────────────────────────────────────────
const TRANCHE: usize = 512;
const RAIES: usize = TRANCHE + 1;
/// Convolution par tranches : tout ce qui passe ici sonne dans la fosse. Le retard d'une tranche, 10,7 ms, est repris sur la réponse :
/// aucun mur n'est plus près que ça.
pub struct Salle {
    aller: Arc<dyn RealToComplex<f32>>,
    retour: Arc<dyn ComplexToReal<f32>>,
    reponse: [Vec<Complex<f32>>; 2],
    passe: Vec<Complex<f32>>,
    tranches: usize,
    ici: usize,
    entree: Vec<f32>,
    sortie: [Vec<f32>; 2],
    k: usize,
    temps: Vec<f32>,
    somme: Vec<Complex<f32>>,
    brouillon: Vec<Complex<f32>>,
}
impl Salle {
    pub fn nouvelle(r: &[[i16; 2]], niveau: f32) -> Self {
        let mut plan = RealFftPlanner::<f32>::new();
        let (aller, retour) = (plan.plan_fft_forward(2 * TRANCHE), plan.plan_fft_inverse(2 * TRANCHE));
        let r = r.get(TRANCHE..).unwrap_or(&[]);
        let tranches = r.len().div_ceil(TRANCHE).max(1);
        let zero = Complex::new(0f32, 0.);
        // La réponse est ramenée à une énergie de 1 : son niveau se règle au mixage, jamais dans le fichier.
        let e = (r.iter().flatten().map(|&v| (v as f32 / 32768.).powi(2)).sum::<f32>() / 2.).sqrt().max(1e-6);
        let reponse = [0, 1].map(|c| {
            let mut o = vec![zero; tranches * RAIES];
            let mut t = vec![0.; 2 * TRANCHE];
            for (b, s) in r.chunks(TRANCHE).zip(o.chunks_exact_mut(RAIES)) {
                t.fill(0.);
                t.iter_mut().zip(b).for_each(|(t, b)| *t = b[c] as f32 / 32768. / e * niveau / (2 * TRANCHE) as f32);
                let _ = aller.process(&mut t, s);
            }
            o
        });
        let brouillon = vec![zero; aller.get_scratch_len().max(retour.get_scratch_len())];
        Salle {
            aller,
            retour,
            reponse,
            passe: vec![zero; tranches * RAIES],
            tranches,
            ici: 0,
            entree: vec![0.; 2 * TRANCHE],
            sortie: [vec![0.; TRANCHE], vec![0.; TRANCHE]],
            k: 0,
            temps: vec![0.; 2 * TRANCHE],
            somme: vec![zero; RAIES],
            brouillon,
        }
    }
    fn image(&mut self, x: f32) -> [f32; 2] {
        let o = [self.sortie[0][self.k], self.sortie[1][self.k]];
        self.entree[TRANCHE + self.k] = x;
        self.k += 1;
        if self.k == TRANCHE {
            self.k = 0;
            self.tranche()
        }
        o
    }
    fn tranche(&mut self) {
        let a = self.ici * RAIES;
        self.temps.copy_from_slice(&self.entree);
        let (n, b) = (self.aller.get_scratch_len(), &mut self.brouillon);
        let _ = self.aller.process_with_scratch(&mut self.temps, &mut self.passe[a..a + RAIES], &mut b[..n]);
        for (r, s) in self.reponse.iter().zip(&mut self.sortie) {
            self.somme.fill(Complex::new(0., 0.));
            for t in 0..self.tranches {
                let p = (self.ici + self.tranches - t) % self.tranches * RAIES;
                for ((o, x), h) in self.somme.iter_mut().zip(&self.passe[p..p + RAIES]).zip(&r[t * RAIES..(t + 1) * RAIES]) {
                    o.re += x.re * h.re - x.im * h.im;
                    o.im += x.re * h.im + x.im * h.re
                }
            }
            // Un signal réel n'a pas de phase à ses deux bouts.
            self.somme[0].im = 0.;
            self.somme[RAIES - 1].im = 0.;
            let n = self.retour.get_scratch_len();
            let _ = self.retour.process_with_scratch(&mut self.somme, &mut self.temps, &mut b[..n]);
            s.copy_from_slice(&self.temps[TRANCHE..])
        }
        self.entree.copy_within(TRANCHE.., 0);
        self.ici = (self.ici + 1) % self.tranches
    }
}

// ── Le dernier étage ───────────────────────────────────────────────────────
const AVANCE: usize = 96;
/// Limiteur : il voit les crêtes 2 ms avant qu'elles passent, et se baisse en douceur. Rien ne dépasse -1,5 dB : la carte son arrondit parfois plus haut entre deux points.
/// Demi-longueur de la courbe qui retrouve ce que la carte son jouera entre deux échantillons.
const DEMI: usize = 6;
struct Limiteur {
    /// Les 12 derniers échantillons, et la courbe aux trois quarts intermédiaires.
    vus: [[f32; 2]; DEMI * 2],
    entre: [[f32; DEMI * 2]; 3],
    retard: [[f32; 2]; AVANCE],
    /// Plus petit gain des 2 dernières millisecondes : file des candidats, de plus en plus grands.
    file: [(u32, f32); AVANCE + 1],
    tete: usize,
    long: usize,
    gains: [f32; AVANCE],
    somme: f64,
    lache: f32,
    n: u32,
}
/// Crête réelle de -1 dB, entre les échantillons compris : la carte son n'a jamais à écrêter.
const PLAFOND: f32 = 0.88;
impl Limiteur {
    fn neuf() -> Self {
        // Sinus cardinal adouci, calculé une fois pour les quarts 1, 2 et 3.
        let entre = std::array::from_fn(|q| {
            let c: [f32; DEMI * 2] = std::array::from_fn(|i| {
                let x = i as f32 - (DEMI as f32 - 1.) - (q + 1) as f32 / 4.;
                let p = std::f32::consts::PI * x;
                p.sin() / p * (0.5 + 0.5 * (p / DEMI as f32).cos())
            });
            let t: f32 = c.iter().sum();
            c.map(|v| v / t)
        });
        Limiteur { vus: [[0.; 2]; DEMI * 2], entre, retard: [[0.; 2]; AVANCE], file: [(0, 1.); AVANCE + 1], tete: 0, long: 0, gains: [1.; AVANCE], somme: AVANCE as f64, lache: 1., n: 0 }
    }
    fn image(&mut self, x: [f32; 2]) -> [f32; 2] {
        const F: usize = AVANCE + 1;
        let k = self.n as usize % AVANCE;
        self.vus.copy_within(1.., 0);
        self.vus[DEMI * 2 - 1] = x;
        let x = self.vus[DEMI - 1];
        let mut crete = x[0].abs().max(x[1].abs()).max(1e-9);
        for c in &self.entre {
            let mut o = [0f32; 2];
            for (v, k) in self.vus.iter().zip(c) {
                o[0] += v[0] * k;
                o[1] += v[1] * k
            }
            crete = crete.max(o[0].abs()).max(o[1].abs())
        }
        let voulu = (PLAFOND / crete).min(1.);
        while self.long > 0 && self.file[(self.tete + self.long - 1) % F].1 >= voulu {
            self.long -= 1
        }
        self.file[(self.tete + self.long) % F] = (self.n, voulu);
        self.long += 1;
        while self.n.wrapping_sub(self.file[self.tete].0) >= AVANCE as u32 {
            self.tete = (self.tete + 1) % F;
            self.long -= 1
        }
        // Descend tout de suite, remonte en 120 ms.
        self.lache = self.file[self.tete].1.min(self.lache + (1. - self.lache) * 1.7e-4 + 1e-7);
        self.somme += (self.lache - self.gains[k]) as f64;
        self.gains[k] = self.lache;
        let g = (self.somme / AVANCE as f64) as f32;
        let o = std::mem::replace(&mut self.retard[k], x);
        self.n = self.n.wrapping_add(1);
        o.map(|v| (v * g).clamp(-1., 1.))
    }
}

pub struct Melange {
    rx: Consumer<Ordre>,
    sr: f64,
    m: Mixage,
    voies: Vec<Voie>,
    places: [Place; PLACES],
    pos: [f64; GROUPES],
    salle: Option<Box<Salle>>,
    lim: Limiteur,
    /// Force des impacts et des bêtes, suivie de près.
    choc: f32,
    bete: f32,
    voile: f32,
    voile_cible: f32,
    fond: f32,
    fond_cible: f32,
    /// Images de son avant le début et la fin du vide.
    creux: [i64; 2],
    fond_du_creux: f32,
    vide: f32,
    filtre: [[f32; 2]; 2],
    /// Images de son avant la fin de la coupure, et le gain du monde.
    coupe: i64,
    monde: f32,
    niveau: f32,
    prets: Bloc,
    lus: usize,
}
fn lire(s: &[[i16; 2]], pos: f64, tour: bool) -> [f32; 2] {
    let (i, k, l) = (pos as usize, pos.fract() as f32, s.len());
    let a = |j: usize| if j < l { s[j] } else if tour { s[j - l] } else { [0; 2] };
    let (p, q, r, t) = (a(if i > 0 { i - 1 } else if tour { l - 1 } else { 0 }), a(i), a(i + 1), a(i + 2));
    // Courbe par quatre points : un son accéléré ne se couvre pas de poussière.
    [0, 1].map(|c| {
        let (p, q, r, t) = (p[c] as f32, q[c] as f32, r[c] as f32, t[c] as f32);
        let (a, b, d) = ((r - p) * 0.5, p - 2.5 * q + 2. * r - 0.5 * t, (t - p) * 0.5 + 1.5 * (q - r));
        (((d * k + b) * k + a) * k + q) * (1. / 32768.)
    })
}
impl Melange {
    pub fn nouveau(rx: Consumer<Ordre>, sr: f64, m: Mixage) -> Self {
        Melange {
            rx,
            sr,
            m,
            voies: Vec::with_capacity(VOIES),
            places: std::array::from_fn(|_| Place { son: None, groupe: 0, bus: Bus::Ambiance, gain: 0., cible: 0., vitesse: 1., attend: None }),
            pos: [0.; GROUPES],
            salle: None,
            lim: Limiteur::neuf(),
            choc: 0.,
            bete: 0.,
            voile: 1.,
            voile_cible: 1.,
            fond: 1.,
            fond_cible: 1.,
            creux: [0; 2],
            fond_du_creux: 1.,
            vide: 1.,
            filtre: [[0.; 2]; 2],
            coupe: 0,
            monde: 1.,
            niveau: m.volume,
            prets: [[0.; 2]; BLOC],
            lus: BLOC,
        }
    }
    fn ordres(&mut self) {
        while let Ok(o) = self.rx.pop() {
            match o {
                Ordre::Jouer(n) => {
                    if self.voies.len() == VOIES {
                        let (i, v) = self.voies.iter().enumerate().min_by(|(_, a), (_, b)| a.n.rang.cmp(&b.n.rang).then(b.pos.total_cmp(&a.pos))).unwrap();
                        if v.n.rang > n.rang {
                            continue;
                        }
                        self.voies.swap_remove(i);
                    }
                    let pas = n.pas * SR / self.sr;
                    let pos = -n.retard * if n.retard < 0. { SR } else { self.sr };
                    self.voies.push(Voie { pos, n: Note { pas, ..n }, baisse: 1., monte: if n.retard < 0. { 0. } else { 1. }, tait: false })
                }
                Ordre::Taire(i) => self.voies.iter_mut().filter(|v| v.n.voie == Some(i)).for_each(|v| v.tait = true),
                Ordre::ToutTaire => self.voies.iter_mut().for_each(|v| v.tait = true),
                Ordre::Reglages(m) => self.m = m,
                Ordre::Boucle { place, groupe, bus, son } => {
                    let p = &mut self.places[place];
                    (p.son, p.groupe, p.bus) = (Some(son), groupe, bus)
                }
                Ordre::Gain { place, gain, temps, mesure } => {
                    let p = &mut self.places[place];
                    if mesure > 0 && p.son.is_some() {
                        p.attend = Some((gain, temps, mesure))
                    } else {
                        p.attend = None;
                        p.regle(gain, temps, self.sr)
                    }
                }
                Ordre::Rembobiner(g) => self.pos[g] = 0.,
                Ordre::Voile(v) => self.voile_cible = v,
                Ordre::Fond(v) => self.fond_cible = v,
                Ordre::Creux(a, d, g) => (self.creux, self.fond_du_creux) = ([(a as f64 * self.sr) as i64, ((a + d) as f64 * self.sr) as i64], g),
                Ordre::Couper(d) => self.coupe = (d as f64 * self.sr) as i64,
                Ordre::Echo(s) => match &self.salle {
                    // Libérer ici ferait attendre la carte son : la seconde salle est oubliée, elle ne sert jamais.
                    Some(_) => std::mem::forget(s),
                    None => self.salle = Some(s),
                },
            }
        }
    }
    fn bloc(&mut self) {
        self.ordres();
        let mut bus = [[[0f32; 2]; BLOC]; BUS];
        let mut hors = [[0f32; 2]; BLOC];
        let fige = self.coupe > 0 && self.monde <= 0.;
        let (fin, entre) = (1. / (0.03 * self.sr) as f32, 1. / (0.003 * self.sr) as f32);
        self.voies.retain_mut(|v| {
            if fige && !v.n.dehors {
                return true;
            }
            let o = if v.n.dehors { &mut hors } else { &mut bus[v.n.bus as usize] };
            for o in o.iter_mut() {
                if v.tait {
                    v.baisse -= fin;
                    if v.baisse <= 0. || v.pos < 0. {
                        return false;
                    }
                }
                if v.pos >= 0. {
                    if v.pos as usize >= v.n.son.len() {
                        return false;
                    }
                    let ([g, d], k) = (lire(&v.n.son, v.pos, false), v.n.gain);
                    let n = v.baisse * v.monte;
                    o[0] += (g * k[0] + d * k[1]) * n;
                    o[1] += (g * k[2] + d * k[3]) * n;
                    v.monte = (v.monte + entre).min(1.);
                    v.pos += v.n.pas
                } else {
                    v.pos = if v.pos + 1. >= 0. { 0. } else { v.pos + 1. }
                }
            }
            true
        });
        if !fige {
            self.boucles(&mut bus)
        }
        self.finir(&bus, &hors, fige)
    }
    fn boucles(&mut self, bus: &mut [Bloc; BUS]) {
        let pas = SR / self.sr;
        for p in &mut self.places {
            let Some(long) = p.son.as_ref().map(|s| s.len() as f64) else { continue };
            let mut pos = self.pos[p.groupe] % long;
            if let Some((g, t, m)) = p.attend {
                let m = m as f64;
                if p.gain == 0. && p.cible == 0. && g == 0. || (pos / m).floor() != ((pos + BLOC as f64 * pas) / m).floor() {
                    p.attend = None;
                    p.regle(g, t, self.sr)
                }
            }
            if p.gain == 0. && p.cible == 0. {
                continue;
            }
            let Some(s) = &p.son else { continue };
            for o in &mut bus[p.bus as usize] {
                p.gain += (p.cible - p.gain).clamp(-p.vitesse, p.vitesse);
                let x = lire(s, pos, true);
                o[0] += x[0] * p.gain;
                o[1] += x[1] * p.gain;
                pos += pas;
                if pos >= long {
                    pos -= long
                }
            }
        }
        self.pos.iter_mut().for_each(|p| *p += BLOC as f64 * pas)
    }
    fn finir(&mut self, bus: &[Bloc; BUS], hors: &Bloc, fige: bool) {
        let sr = self.sr as f32;
        let suit = |t: f32| 1. - (-1. / (t * sr)).exp();
        let (monte, retombe, glisse, ouvre) = (suit(0.0015), suit(0.22), suit(0.02), suit(0.10));
        let (present, absent, serre) = (suit(0.06), suit(0.7), suit(0.008));
        let pousse = 10f32.powf(self.m.pousse / 20.);
        // Baisse d'un bus en dB, changée en gain par une exponentielle.
        let db = std::f32::consts::LN_10 / 20.;
        for i in 0..BLOC {
            if self.coupe > 0 {
                self.coupe -= 1
            }
            let but = if self.coupe > 0 { 0. } else { 1. };
            // S'éteint en 4 ms, revient en 1 ms.
            self.monde += (but - self.monde).clamp(-1. / (0.004 * sr), 1. / (0.001 * sr));
            self.niveau += (self.m.volume - self.niveau) * glisse;
            let crete = |b: Bus| bus[b as usize][i][0].abs().max(bus[b as usize][i][1].abs());
            for (e, c) in [(&mut self.choc, crete(Bus::Impact) * 2.2), (&mut self.bete, crete(Bus::Bete) * 5.)] {
                let c = c.min(1.);
                *e += (c - *e) * if c > *e { monte } else { retombe }
            }
            self.fond += (self.fond_cible - self.fond) * if self.fond_cible > self.fond { present } else { absent };
            self.creux = self.creux.map(|c| (c - 1).max(0));
            let v = if self.creux[0] == 0 && self.creux[1] > 0 { self.fond_du_creux } else { 1. };
            self.vide += (v - self.vide) * serre;
            let mut o = [0f32; 2];
            let mut envoi = 0.;
            for b in 0..BUS {
                let mut x = bus[b][i];
                if b == Bus::Musique as usize {
                    // Deux étages : la musique passe derrière un mur sans changer de volume dans le grave.
                    self.voile += (self.voile_cible - self.voile) * ouvre;
                    let f = 320. * 56f32.powf(self.voile);
                    let k = if self.voile > 0.995 { 1. } else { (std::f32::consts::TAU * f / sr).min(1.) };
                    for z in &mut self.filtre {
                        for c in 0..2 {
                            z[c] += (x[c] - z[c]) * k + 1e-20;
                            x[c] = z[c]
                        }
                    }
                }
                // Un cri, même loin du micro, fait la moitié de la place d'un impact : 4 dB sur la musique et le public.
                let bete = if b == Bus::Impact as usize || b == Bus::Bete as usize { 0. } else { self.bete * 0.5 };
                let g = self.m.bus[b] * (-self.m.baisse[b] * self.choc.max(bete) * db).exp();
                let g = if b == Bus::Musique as usize || b == Bus::Ambiance as usize { g * self.fond * self.vide } else { g };
                x = x.map(|v| v * g);
                envoi += (x[0] + x[1]) * 0.5 * self.m.echo[b];
                o[0] += x[0];
                o[1] += x[1]
            }
            if !fige && let Some(s) = &mut self.salle {
                let e = s.image(envoi);
                o[0] += e[0];
                o[1] += e[1]
            }
            let h = hors[i];
            let o = [0, 1].map(|c| (o[c] * self.monde + h[c]) * self.niveau * pousse);
            self.prets[i] = self.lim.image(o)
        }
        self.lus = 0
    }
    /// Remplit la sortie, quelle que soit la taille demandée par la carte son.
    pub fn remplir<T: Copy>(&mut self, sortie: &mut [T], canaux: usize, en: impl Fn(f32) -> T) {
        for c in sortie.chunks_exact_mut(canaux.max(1)) {
            if self.lus == BLOC {
                self.bloc()
            }
            let o = self.prets[self.lus];
            self.lus += 1;
            match c {
                [m] => *m = en((o[0] + o[1]) * 0.5),
                [g, d, reste @ ..] => {
                    *g = en(o[0]);
                    *d = en(o[1]);
                    reste.fill(en(0.))
                }
                [] => {}
            }
        }
    }
}
impl Place {
    fn regle(&mut self, gain: f32, temps: f32, sr: f64) {
        self.cible = gain;
        self.vitesse = ((gain - self.gain).abs() / (temps * sr as f32).max(1.)).max(1e-9)
    }
}

#[cfg(test)]
mod essais {
    use super::*;
    use rtrb::{Producer, RingBuffer};

    const PLAT: Mixage = Mixage { volume: 1., bus: [1.; BUS], echo: [0.; BUS], baisse: [0.; BUS], pousse: 0. };
    fn monter(m: Mixage) -> (Producer<Ordre>, Melange) {
        let (tx, rx) = RingBuffer::new(64);
        (tx, Melange::nouveau(rx, SR, m))
    }
    fn note(son: Vec<[i16; 2]>, bus: Bus) -> Ordre {
        Ordre::Jouer(Note { son: son.into(), gain: [1., 0., 0., 1.], pas: 1., retard: 0., voie: None, bus, rang: 1, dehors: false })
    }
    fn tirer(m: &mut Melange, n: usize) -> Vec<f32> {
        let mut o = vec![0f32; n * 2];
        m.remplir(&mut o, 2, |v| v);
        o.chunks(2).map(|c| c[0]).collect()
    }
    /// Convolution directe et par tranches : même résultat.
    #[test]
    fn echo_exact() {
        let mut h = 9u32;
        let mut alea = || {
            h = h.wrapping_mul(1664525).wrapping_add(1013904223);
            (h >> 16) as i16 / 8
        };
        let r: Vec<[i16; 2]> = (0..2000).map(|i| if i < TRANCHE { [0; 2] } else { [alea(), alea()] }).collect();
        let e = (r.iter().flatten().map(|&v| (v as f32 / 32768.).powi(2)).sum::<f32>() / 2.).sqrt();
        let x: Vec<f32> = (0..4000).map(|_| alea() as f32 / 32768.).collect();
        let mut s = Salle::nouvelle(&r, 1.);
        for i in 0..x.len() {
            let o = s.image(x[i]);
            for c in 0..2 {
                let v: f32 = (0..r.len().min(i + 1)).map(|k| x[i - k] * r[k][c] as f32 / 32768. / e).sum();
                assert!((v - o[c]).abs() < 1e-3, "{i} {v} {}", o[c])
            }
        }
    }
    #[test]
    fn rien_ne_depasse() {
        let (mut tx, mut m) = monter(Mixage { pousse: 18., ..PLAT });
        let _ = tx.push(note((0..9000).map(|i| [if i / 37 % 2 == 0 { 30000 } else { -30000 }; 2]).collect(), Bus::Impact));
        let o = tirer(&mut m, 9000);
        // Une onde carrée dépasse ses échantillons : ils restent plus bas pour que la crête réelle tienne sous le plafond.
        assert!(o.iter().all(|v| v.abs() <= PLAFOND + 1e-3));
        assert!(o.iter().any(|v| v.abs() > PLAFOND * 0.7))
    }
    /// Une note au quart de la cadence, prise entre ses crêtes : ses échantillons mentent de 3 dB, pas le limiteur.
    #[test]
    fn crete_entre_les_echantillons() {
        let (mut tx, mut m) = monter(Mixage { pousse: 12., ..PLAT });
        let _ = tx.push(note((0..9000).map(|i| [if i % 4 < 2 { 20000 } else { -20000 }; 2]).collect(), Bus::Impact));
        let o = tirer(&mut m, 9000);
        let haut = o[2000..8000].iter().fold(0f32, |m, v| m.max(v.abs()));
        assert!((haut * std::f32::consts::SQRT_2 - PLAFOND).abs() < 0.03, "{haut}")
    }
    /// Le SHIFT : silence complet, puis le son reprend là où il s'était arrêté.
    #[test]
    fn coupure() {
        let (mut tx, mut m) = monter(PLAT);
        let _ = tx.push(note((0..40000).map(|i| [(i / 2) as i16; 2]).collect(), Bus::Impact));
        let a = tirer(&mut m, 9600);
        let _ = tx.push(Ordre::Couper(0.2));
        let b = tirer(&mut m, 9600);
        let c = tirer(&mut m, 2400);
        assert!(b[600..9500].iter().all(|v| *v == 0.));
        let (fin, suite) = (*a.last().unwrap(), c[1200]);
        assert!(suite > fin && suite - fin < 0.06, "{fin} {suite}")
    }
    /// Une boucle change de volume sur la barre de mesure, et tourne sans trou.
    #[test]
    fn boucle_en_mesure() {
        let (mut tx, mut m) = monter(PLAT);
        let _ = tx.push(Ordre::Boucle { place: 0, groupe: 0, bus: Bus::Musique, son: vec![[8000; 2]; 4800].into() });
        tirer(&mut m, 512);
        let _ = tx.push(Ordre::Gain { place: 0, gain: 1., temps: 0.001, mesure: 2400 });
        let o = tirer(&mut m, 12000);
        let debut = o.iter().position(|v| *v > 0.01).unwrap() + 512 - AVANCE;
        assert!((2400 - BLOC..=2400 + BLOC).contains(&debut), "{debut}");
        assert!(o[3000..].iter().all(|v| (v - 8000. / 32768.).abs() < 0.01))
    }
    /// Un impact fait de la place : la musique baisse, puis revient.
    #[test]
    fn priorite() {
        let mut baisse = [0.; BUS];
        baisse[Bus::Musique as usize] = 12.;
        let (mut tx, mut m) = monter(Mixage { baisse, ..PLAT });
        let _ = tx.push(Ordre::Boucle { place: 0, groupe: 0, bus: Bus::Musique, son: vec![[3000; 2]; 4800].into() });
        let _ = tx.push(Ordre::Gain { place: 0, gain: 1., temps: 0., mesure: 0 });
        let avant = tirer(&mut m, 4800)[4000];
        let _ = tx.push(note(vec![[20000, 0]; 480], Bus::Impact));
        let o = tirer(&mut m, 96000);
        assert!(o[900] < avant * 0.5 && (o[95000] - avant).abs() < 0.005, "{avant} {} {}", o[900], o[95000])
    }
    /// Un son plus long que l'élan est pris en route : son sommet tombe quand même à l'heure, et il n'entre pas d'un coup.
    #[test]
    fn pris_en_route() {
        let (mut tx, mut m) = monter(PLAT);
        let mut s = vec![[3000; 2]; 9600];
        s[4800] = [20000; 2];
        let Ordre::Jouer(n) = note(s, Bus::Mouvement) else { unreachable!() };
        let _ = tx.push(Ordre::Jouer(Note { retard: -0.05, ..n }));
        let o = tirer(&mut m, 4800);
        let sommet = (0..o.len()).max_by(|&a, &b| o[a].total_cmp(&o[b])).unwrap();
        assert!((2400..=2400 + AVANCE + DEMI).contains(&sommet), "{sommet}");
        assert!(o.windows(2).take(1000).all(|v| (v[1] - v[0]).abs() < 0.005))
    }
    /// Le vide avant un gros coup touche la musique, jamais le coup.
    #[test]
    fn vide_avant_le_coup() {
        let (mut tx, mut m) = monter(PLAT);
        let _ = tx.push(Ordre::Boucle { place: 0, groupe: 0, bus: Bus::Musique, son: vec![[6000; 2]; 4800].into() });
        let _ = tx.push(Ordre::Gain { place: 0, gain: 1., temps: 0., mesure: 0 });
        let avant = tirer(&mut m, 4800)[4000];
        let _ = tx.push(Ordre::Creux(0.05, 0.075, 0.16));
        let o = tirer(&mut m, 9600);
        assert!((o[2000] - avant).abs() < 0.01 && o[5800] < avant * 0.25 && (o[9000] - avant).abs() < 0.01, "{} {} {}", o[2000], o[5800], o[9000])
    }
}
