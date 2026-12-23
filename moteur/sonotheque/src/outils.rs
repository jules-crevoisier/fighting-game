//! Les outils du bruiteur : bruit, filtres, résonances, grains, cordes, gorges, et la pile où l'on pose les couches.

use std::f64::consts::TAU;
pub const SR: f64 = 48000.;
pub type S = Vec<f32>;
pub type Stereo = [S; 2];

/// Hasard reproductible : la même graine refait exactement le même son.
#[derive(Clone)]
pub struct Hasard(pub u32);
impl Hasard {
    pub fn f(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let mut t = (self.0 ^ (self.0 >> 15)).wrapping_mul(1 | self.0);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        (t ^ (t >> 14)) as f64 / 4294967296.
    }
    /// Entre -1 et 1.
    pub fn pm(&mut self) -> f64 {
        self.f() * 2. - 1.
    }
    pub fn entre(&mut self, a: f64, b: f64) -> f64 {
        a + (b - a) * self.f()
    }
    /// Entre a et b, réparti comme l'oreille : autant de chances par octave.
    pub fn ton(&mut self, a: f64, b: f64) -> f64 {
        a * (b / a).powf(self.f())
    }
}
/// Graine tirée d'un nom : chaque son a la sienne.
pub fn graine(nom: &str) -> u32 {
    nom.bytes().fold(2166136261, |h, b| (h ^ b as u32).wrapping_mul(16777619))
}
pub fn n(d: f64) -> usize {
    (d * SR).ceil() as usize
}
pub fn vide(d: f64) -> S {
    vec![0.; n(d)]
}
pub fn bruit(d: f64, h: &mut Hasard) -> S {
    (0..n(d)).map(|_| h.pm() as f32).collect()
}
/// Montée douce puis chute exponentielle : t est la durée pour perdre 20 dB.
pub fn chute(mut x: S, montee: f64, t: f64) -> S {
    let (k, m) = ((-2.303 / (t * SR)).exp(), (montee * SR).max(1.));
    let mut g = 1.;
    for (i, v) in x.iter_mut().enumerate() {
        if (i as f64) < m {
            *v *= (0.5 - 0.5 * (std::f64::consts::PI * i as f64 / m).cos()) as f32
        } else {
            *v *= g as f32;
            g *= k
        }
    }
    x
}
/// Applique une enveloppe libre.
pub fn forme(mut x: S, f: impl Fn(f64) -> f64) -> S {
    let mut a = f(0.);
    for (k, c) in x.chunks_mut(32).enumerate() {
        let b = f((k + 1) as f64 * 32. / SR);
        for (j, v) in c.iter_mut().enumerate() {
            *v *= (a + (b - a) * j as f64 / 32.) as f32
        }
        a = b
    }
    x
}
#[derive(Clone, Copy, PartialEq)]
pub enum Sorte {
    Bas,
    Bande,
    Haut,
}
pub use Sorte::*;
/// Filtre à état variable : la fréquence peut bouger pendant le son.
pub fn filtre(x: &[f32], sorte: Sorte, f: impl Fn(f64) -> f64, q: f64) -> S {
    let k = 1. / q;
    let (mut a, mut b, mut a1, mut a2, mut a3) = (0., 0., 0., 0., 0.);
    x.iter()
        .enumerate()
        .map(|(i, &v)| {
            if i % 16 == 0 {
                let g = (std::f64::consts::PI * f(i as f64 / SR).clamp(12., SR * 0.45) / SR).tan();
                a1 = 1. / (1. + g * (g + k));
                a2 = g * a1;
                a3 = g * a2
            }
            let v = v as f64;
            let v3 = v - b;
            let v1 = a1 * a + a2 * v3;
            let v2 = b + a2 * a + a3 * v3;
            a = 2. * v1 - a;
            b = 2. * v2 - b;
            (match sorte {
                Bas => v2,
                Bande => k * v1,
                Haut => v - k * v1 - v2,
            }) as f32
        })
        .collect()
}
pub fn fixe(x: &[f32], sorte: Sorte, f: f64, q: f64) -> S {
    filtre(x, sorte, |_| f, q)
}
/// Ramène la crête à un niveau connu : le dosage ne dépend plus du hasard.
pub fn pic(mut x: S, v: f64) -> S {
    let m = x.iter().fold(1e-9f32, |m, a| m.max(a.abs()));
    let k = v as f32 / m;
    x.iter_mut().for_each(|a| *a *= k);
    x
}
pub fn sature(mut x: S, force: f64) -> S {
    let k = 1. / force.tanh();
    x.iter_mut().for_each(|a| *a = ((*a as f64 * force).tanh() * k) as f32);
    x
}
pub fn plus(mut a: S, b: &[f32], g: f64) -> S {
    if b.len() > a.len() {
        a.resize(b.len(), 0.)
    }
    a.iter_mut().zip(b).for_each(|(a, b)| *a += b * g as f32);
    a
}
/// Ondulation lente au hasard, entre -1 et 1.
pub fn lent(d: f64, f: f64, h: &mut Hasard) -> S {
    pic(fixe(&bruit(d, h), Bas, f, 0.7), 1.)
}
/// Masse : une onde grave dont la hauteur s'effondre, vite relayée par un grondement irrégulier.
/// Une onde pure qui dure sonnerait comme une boîte à rythmes.
pub fn masse(d: f64, f0: f64, f1: f64, glisse: f64, t: f64, dure: f64, h: &mut Hasard) -> S {
    let r = pic(fixe(&fixe(&bruit(d, h), Bas, f1 * 2.1, 0.9), Bas, f1 * 3., 0.7), 1.);
    let l = lent(d, 24., h);
    let (ko, kr) = ((-2.303 / (t * 0.5 * SR)).exp(), (-2.303 / (t * SR)).exp());
    let (mut p, mut go, mut gr) = (0f64, 1f64, 1f64);
    let x = (0..n(d))
        .map(|i| {
            let s = i as f64 / SR;
            p += TAU * (f1 * (1. + 0.22 * l[i] as f64) + (f0 - f1) * (-s / glisse).exp()) / SR;
            let v = (p.sin() * go + r[i] as f64 * 1.25 * gr * (s / 0.02).min(1.)) * (s / 0.0012).min(1.);
            go *= ko;
            gr *= kr;
            v as f32
        })
        .collect();
    sature(x, dure)
}
/// [fréquence, durée, force]
pub type Mode = [f64; 3];
/// Fait sonner des modes avec une excitation quelconque : choc, frottement, à-coups.
pub fn modes(e: &[f32], l: &[Mode]) -> S {
    let mut y = vec![0f32; e.len()];
    for &[f, t, g] in l {
        let r = (-2.303 / (t * SR)).exp();
        let (c, m) = (2. * r * (TAU * f / SR).cos(), g * (TAU * f / SR).sin() * (1. / t).sqrt() * 0.02);
        let (mut a, mut b) = (0f64, 0f64);
        for (y, &e) in y.iter_mut().zip(e) {
            let v = e as f64 + c * a - r * r * b;
            b = a;
            a = v;
            *y += (v * m) as f32
        }
    }
    y
}
/// Corps qui résonne après un choc de quelques millisecondes.
pub fn resonne(d: f64, choc: f64, l: &[Mode], h: &mut Hasard) -> S {
    let e = chute(bruit(d, h), 0.0003, choc);
    let l: Vec<_> = l.iter().map(|&[f, t, g]| [f * (1. + (h.f() - 0.5) * 0.05), t, g]).collect();
    modes(&e, &l)
}
pub fn accorde(l: &[Mode], f: f64, t: f64) -> Vec<Mode> {
    l.iter().map(|m| [m[0] * f, m[1] * t, m[2]]).collect()
}
/// Nuée de petits chocs : os, graviers, éclats, braises. `densite` en grains par seconde.
pub fn grains(d: f64, densite: impl Fn(f64) -> f64, f: [f64; 2], tenue: [f64; 2], h: &mut Hasard) -> S {
    let mut x = vide(d);
    let mut t = 0.;
    loop {
        t += -(1. - h.f() * 0.9999).ln() / densite(t).max(20.);
        if t >= d {
            return x;
        }
        if densite(t) <= 20. && h.f() > densite(t).max(0.) / 20. {
            continue;
        }
        let (f, dt) = (h.ton(f[0], f[1]), h.ton(tenue[0], tenue[1]));
        let g = (0.15 + 0.85 * h.f().powi(3)) * if h.f() < 0.5 { -1. } else { 1. };
        note_pure(&mut x, t, f, 0., dt, g)
    }
}
/// Une goutte de son : sinus amorti, dont la hauteur peut monter (bulle).
pub fn note_pure(x: &mut [f32], t: f64, f: f64, monte: f64, tenue: f64, g: f64) {
    let i0 = (t * SR) as usize;
    if i0 >= x.len() {
        return;
    }
    let m = ((tenue * 3. * SR) as usize).min(x.len() - i0);
    let k = (-2.303 / (tenue * SR)).exp();
    let (mut e, mut p) = (g, 0f64);
    for v in &mut x[i0..i0 + m] {
        *v += (p.sin() * e) as f32;
        e *= k;
        p += TAU * f * (1. + monte * (1. - e / g)) / SR
    }
}
/// Eau : des bulles, dont la hauteur monte en crevant. C'est ce que l'oreille reconnaît comme de l'eau.
pub fn eau(d: f64, densite: impl Fn(f64) -> f64, f: [f64; 2], h: &mut Hasard) -> S {
    let mut x = vide(d);
    let mut t = 0.;
    loop {
        let r = densite(t);
        t += -(1. - h.f() * 0.9999).ln() / r.max(8.);
        if t >= d {
            return x;
        }
        if r < 8. && h.f() > r.max(0.) / 8. {
            continue;
        }
        let f = h.ton(f[0], f[1]);
        // Petite bulle : aiguë, brève et faible.
        let g = (600. / f).powf(0.55) * (0.08 + 0.92 * h.f().powi(4));
        note_pure(&mut x, t, f, h.entre(0.05, 0.5), 14. / f * h.entre(0.7, 1.8), g)
    }
}
/// Air fendu : deux bandes de bruit qui montent avec la vitesse puis retombent, avec le battement du tissu. m : instant du passage.
pub fn fendu(d: f64, m: f64, f0: f64, f1: f64, q: f64, tissu: f64, h: &mut Hasard) -> S {
    let v = move |t: f64| if t < m { (t / m).powf(2.2) } else { (-(((t - m) / ((d - m) * 0.36)).powf(1.3))).exp() };
    let f = move |t: f64| f0 + (f1 - f0) * v(t);
    let w = bruit(d, h);
    let (a, b, l) = (filtre(&w, Bande, f, q), filtre(&w, Bande, move |t| f(t) * 2.17, q * 1.4), lent(d, 55., h));
    let y = (0..a.len()).map(|i| (a[i] + b[i] * 0.55) * (1. - tissu as f32 + tissu as f32 * l[i] * 1.6)).collect();
    forme(y, move |t| v(t).powf(1.35))
}
/// Membre lancé dans l'air : un ton étroit dont la hauteur suit la vitesse, un voile de souffle au-dessus. C'est ce que mesurent
/// de vrais coups : tout tient dans une octave, de 250 à 900 Hz, le reste 20 dB plus bas. m : instant du passage, tombe : durée de la chute.
pub fn siffle(m: f64, tombe: f64, f0: f64, q: f64, voile: f64, h: &mut Hasard) -> S {
    let d = m + tombe * 2.5;
    let v = move |t: f64| if t < m { (t / m).powi(2) } else { (-((t - m) / tombe).powf(1.4)).exp() };
    let f = move |t: f64| f0 * (0.45 + 0.55 * v(t));
    let w = bruit(d, h);
    let ton = filtre(&filtre(&w, Bande, f, q), Bande, f, q);
    let air = fixe(&filtre(&w, Bande, move |t| f(t) * 3.2, 0.7), Bas, 6500., 0.6);
    let y = pic(ton, 1.).iter().zip(pic(air, voile)).map(|(a, b)| a + b).collect();
    forme(y, move |t| v(t).powf(1.5))
}
/// Bois ou fer qui frotte et accroche : des à-coups dont la cadence bouge, dans un corps qui résonne.
pub fn grince(d: f64, cadence: impl Fn(f64) -> f64, l: &[Mode], h: &mut Hasard) -> S {
    let mut e = vide(d);
    let mut t = 0.004;
    while t < d {
        let i = (t * SR) as usize;
        let g = h.entre(0.5, 1.);
        for j in 0..40.min(e.len() - i) {
            e[i + j] += (h.pm() * g * (1. - j as f64 / 40.)) as f32
        }
        t += h.entre(0.82, 1.2) / cadence(t).max(4.)
    }
    modes(&e, l)
}
/// Une gorge : cordes vocales irrégulières, souffle, et la forme de la bouche. Bêtes, public et voix d'hommes en sortent.
pub struct Gorge<'a> {
    pub d: f64,
    pub ton: &'a dyn Fn(f64) -> f64,
    pub force: &'a dyn Fn(f64) -> f64,
    /// Fréquences des résonances de la bouche, à chaque instant.
    pub bouche: &'a dyn Fn(f64) -> [f64; 4],
    /// Irrégularité des cordes : 0 voix claire, 1 grondement.
    pub rauque: f64,
    pub souffle: f64,
}
impl Gorge<'_> {
    pub fn chanter(&self, h: &mut Hasard) -> S {
        let m = n(self.d);
        let mut x = Vec::with_capacity(m);
        let (mut p, mut g, mut df, mut ouv, mut pair) = (h.f(), 1., 1., 0.6, false);
        let l = lent(self.d, 7., h);
        for i in 0..m {
            let t = i as f64 / SR;
            p += (self.ton)(t) * df * (1. + 0.02 * l[i] as f64) / SR;
            if p >= 1. {
                p -= 1.;
                pair = !pair;
                // Un cycle sur deux plus faible : le sous-harmonique des gros animaux.
                g = (1. - self.rauque * if pair { 0.55 } else { 0. }) * (1. + self.rauque * 0.35 * h.pm());
                df = 1. + (0.006 + 0.13 * self.rauque) * h.pm();
                ouv = 0.55 + 0.1 * h.pm() * self.rauque
            }
            // Débit d'air dérivé : montée douce, fermeture sèche.
            let v = if p < ouv {
                let u = p / ouv;
                g * (2. * u - 3.2 * u * u)
            } else {
                g * -1.2 * (-(p - ouv) * 28.).exp()
            };
            let s = h.pm() * self.souffle * (0.35 + if p < ouv { 0.9 } else { 0. });
            x.push((v + s) as f32)
        }
        let x = fixe(&x, Haut, 60., 0.7);
        let mut y = vide(self.d);
        for (k, (q, a)) in [(5., 1.), (7., 0.8), (9., 0.45), (9., 0.3)].into_iter().enumerate() {
            y = plus(y, &filtre(&x, Bande, |t| (self.bouche)(t)[k], q), a)
        }
        y = plus(y, &fixe(&x, Bas, 220., 0.7), 0.25);
        forme(y, |t| (self.force)(t))
    }
}
/// Corde pincée (Karplus-Strong accordé). `clair` : 0 doigt mou, 1 onglet. `tient` : durée en secondes.
pub fn corde(d: f64, f: f64, clair: f64, tient: f64, ou: f64, h: &mut Hasard) -> S {
    let a = 0.18 + 0.5 * (1. - clair);
    // Le filtre de la boucle retarde aussi : on le retire, sinon la corde sonne trop bas.
    let l = SR / f - a / (1. - a);
    let m = l as usize;
    let mut e = fixe(&bruit(m as f64 / SR, h), Bas, 500. + 7000. * clair * clair, 0.7);
    // Pincée près du chevalet ou au milieu : certains harmoniques manquent.
    let k = ((m as f64 * ou) as usize).max(1);
    let c = e.clone();
    for i in 0..e.len() {
        e[i] -= c[(i + c.len() - k) % c.len()] * 0.9
    }
    let e = pic(e, 1.);
    let mut b = vec![0f64; m + 2];
    let mut y = vide(d);
    let perte = (-6.9 / (f * tient)).exp();
    let frac = l - m as f64;
    let (mut lp, mut i) = (0f64, 0);
    for (j, y) in y.iter_mut().enumerate() {
        let q = b.len();
        let (u, v) = (b[(i + q - m) % q], b[(i + q - m - 1) % q]);
        let r = u + (v - u) * frac;
        lp += (1. - a) * (r - lp);
        let s = lp * perte + *e.get(j).unwrap_or(&0.) as f64;
        b[i] = s;
        i = (i + 1) % q;
        *y = s as f32
    }
    y
}

/// Deux oreilles : on y pose des couches, décalées et placées.
#[derive(Clone)]
pub struct Pile {
    pub g: S,
    pub d: S,
}
impl Pile {
    pub fn neuve(d: f64) -> Self {
        Pile { g: vide(d), d: vide(d) }
    }
    /// cote : -1 à gauche, 1 à droite. Une couche ne s'arrête jamais net : une coupure s'entend comme un clic.
    pub fn pose(&mut self, x: S, niveau: f64, retard: f64, cote: f64) -> &mut Self {
        let z = (x.len() / 4).min((0.09 * SR) as usize).max(1);
        let o = (retard * SR).round() as usize;
        let a = (cote + 1.) * std::f64::consts::FRAC_PI_4;
        let (g, d) = ((niveau * a.cos() * 1.414) as f32, (niveau * a.sin() * 1.414) as f32);
        for (i, v) in x.iter().enumerate().take(self.g.len().saturating_sub(o)) {
            let r = x.len() - 1 - i;
            let v = if r < z { v * (r as f32 / z as f32).powf(1.5) } else { *v };
            self.g[o + i] += v * g;
            self.d[o + i] += v * d
        }
        self
    }
    pub fn mono(&mut self, x: S, niveau: f64) -> &mut Self {
        self.pose(x, niveau, 0., 0.)
    }
    /// Couche large : deux tirages différents, un par oreille.
    pub fn large(&mut self, h: &mut Hasard, niveau: f64, retard: f64, f: impl Fn(&mut Hasard) -> S) -> &mut Self {
        let (a, b) = (f(h), f(h));
        self.pose(a, niveau * 0.72, retard, -0.85).pose(b, niveau * 0.72, retard, 0.85)
    }
    /// Pose comme `pose`, mais ce qui dépasse la fin revient au début : la boucle n'a pas de couture.
    pub fn boucle(&mut self, x: &[f32], niveau: f64, retard: f64, cote: f64) -> &mut Self {
        let l = self.g.len();
        let o = (retard.rem_euclid(l as f64 / SR) * SR) as usize;
        let a = (cote + 1.) * std::f64::consts::FRAC_PI_4;
        let (g, d) = ((niveau * a.cos() * 1.414) as f32, (niveau * a.sin() * 1.414) as f32);
        for (i, v) in x.iter().enumerate() {
            self.g[(o + i) % l] += v * g;
            self.d[(o + i) % l] += v * d
        }
        self
    }
    pub fn ajoute(&mut self, o: &Pile, niveau: f64) -> &mut Self {
        self.g = plus(std::mem::take(&mut self.g), &o.g, niveau);
        self.d = plus(std::mem::take(&mut self.d), &o.d, niveau);
        self
    }
    /// Quelques retours francs, puis une traîne diffuse. `tour` : le signal est une boucle, la traîne aussi.
    pub fn salle(&mut self, niveau: f64, traine: f64, sombre: f64, tour: bool, h: &mut Hasard) -> &mut Self {
        let m = self.g.len();
        let s: S = (0..m).map(|i| (self.g[i] + self.d[i]) * 0.5).collect();
        let e = fixe(&fixe(&s, Haut, 160., 0.7), Bas, sombre, 0.6);
        for c in [&mut self.g, &mut self.d] {
            for k in 0..5 {
                let r = ((0.007 + 0.010 * k as f64 + 0.006 * h.f()) * SR) as usize;
                let v = (niveau * 0.5 * 0.78f64.powi(k) * if h.f() < 0.5 { -1. } else { 1. }) as f32;
                for i in 0..m {
                    if i >= r {
                        c[i] += e[i - r] * v
                    } else if tour {
                        c[i] += e[i + m - r] * v
                    }
                }
            }
        }
        const N: usize = 8;
        let l: Vec<usize> = [1187, 1493, 1871, 2309, 2713, 3181, 3623, 4111].iter().map(|&l| (l as f64 * h.entre(0.95, 1.05)) as usize).collect();
        let mut b: Vec<S> = l.iter().map(|&l| vec![0.; l]).collect();
        let k: Vec<f32> = l.iter().map(|&l| 10f64.powf(-3. * l as f64 / (traine * SR)) as f32).collect();
        let (mut p, mut lp) = ([0usize; N], [0f32; N]);
        let v = niveau as f32 * 0.5;
        // En boucle, un premier passage à vide remplit la salle.
        for passe in if tour { 0..2 } else { 1..2 } {
            for i in 0..m {
                let mut o = [0f32; N];
                for j in 0..N {
                    lp[j] += 0.45 * (b[j][p[j]] * k[j] - lp[j]);
                    o[j] = lp[j]
                }
                let moy = o.iter().sum::<f32>() * 2. / N as f32;
                for j in 0..N {
                    b[j][p[j]] = e[i] + o[j] - moy;
                    p[j] = (p[j] + 1) % l[j]
                }
                if passe == 1 {
                    self.g[i] += (o[0] - o[2] + o[4] - o[6]) * v;
                    self.d[i] += (o[1] - o[3] + o[5] - o[7]) * v
                }
            }
        }
        self
    }
    /// Gains par octave (57 Hz à 14 kHz) qui rapprochent le spectre d'un profil visé, en dB.
    pub fn ecart(&self, profil: &[f64; 9]) -> [f64; 9] {
        let e: Vec<f64> = (0..9)
            .map(|i| {
                let f = 56.5 * 2f64.powi(i);
                [&self.g, &self.d].iter().map(|c| fixe(c, Bande, f, 1.41).iter().map(|&v| (v * v) as f64).sum::<f64>()).sum()
            })
            .collect();
        let v = profil.map(|x| 10f64.powf(x / 10.));
        let (te, tv) = (e.iter().sum::<f64>() + 1e-12, v.iter().sum::<f64>());
        std::array::from_fn(|i| (v[i] / tv / (e[i] / te + 1e-9)).sqrt())
    }
    pub fn egalise(&mut self, k: &[f64; 9]) -> &mut Self {
        for c in [&mut self.g, &mut self.d] {
            let mut y = vec![0.; c.len()];
            for (i, &k) in k.iter().enumerate() {
                y = plus(y, &fixe(c, Bande, 56.5 * 2f64.powi(i as i32), 1.41), k)
            }
            *c = y
        }
        self
    }
    pub fn spectre(&mut self, profil: [f64; 9]) -> &mut Self {
        let k = self.ecart(&profil).map(|k| k.clamp(0.18, 5.6));
        self.egalise(&k)
    }
    /// Force moyenne la plus haute sur 40 ms, sans l'extrême grave, en dB.
    pub fn volume(&self) -> f64 {
        let (a, b, w) = (fixe(&self.g, Haut, 150., 0.7), fixe(&self.d, Haut, 150., 0.7), (0.04 * SR) as usize);
        let c = |i: usize| (a[i] * a[i] + b[i] * b[i]) as f64;
        let (mut e, mut m) = (0f64, 0f64);
        for i in 0..a.len() {
            e += c(i);
            if i >= w {
                e -= c(i - w)
            }
            m = m.max(e)
        }
        10. * (m / w as f64 / 2. + 1e-12).log10()
    }
    /// Met au volume voulu, écrase les crêtes et finit en silence.
    pub fn fin(&mut self, volume: f64, serre: f64) -> Stereo {
        self.g = fixe(&self.g, Haut, 28., 0.7);
        self.d = fixe(&self.d, Haut, 28., 0.7);
        if serre > 1. {
            let m = self.g.iter().chain(&self.d).fold(1e-9f32, |m, v| m.max(v.abs()));
            for c in [&mut self.g, &mut self.d] {
                c.iter_mut().for_each(|v| *v = (*v / m * serre as f32).tanh())
            }
        }
        let k = 10f64.powf((volume - self.volume()) / 20.) as f32;
        let m = self.g.len();
        let mut bout = 0;
        for i in 0..m {
            self.g[i] = doux(self.g[i] * k);
            self.d[i] = doux(self.d[i] * k);
            if self.g[i].abs() + self.d[i].abs() > 0.0012 {
                bout = i
            }
        }
        let l = m.min(bout + 480);
        [&self.g, &self.d].map(|c| {
            let mut c = c[..l].to_vec();
            let f = l.min((0.03 * SR) as usize);
            for i in 0..f {
                c[l - 1 - i] *= i as f32 / f as f32
            }
            c
        })
    }
}
pub fn doux(x: f32) -> f32 {
    let y = x.abs();
    if y < 0.7 { x } else { x.signum() * (0.7 + 0.27 * ((y - 0.7) / 0.27).tanh()) }
}
impl Pile {
    /// Fin d'une boucle : niveau moyen voulu (au-dessus de 150 Hz, en dB), sans fondu ni coupe.
    pub fn tour(&self, volume: f64) -> Stereo {
        let e: f64 = [&self.g, &self.d].iter().map(|c| fixe(c, Haut, 150., 0.7).iter().map(|&v| (v * v) as f64).sum::<f64>()).sum();
        let k = (10f64.powf(volume / 20.) / (e / 2. / self.g.len() as f64 + 1e-15).sqrt()) as f32;
        [&self.g, &self.d].map(|c| c.iter().map(|v| doux(v * k)).collect())
    }
}
