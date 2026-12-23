//! La musique : un tango de port, en ré, joué par des instruments qui n'existent que dans ce fichier.
//! Le combat est en couches de même longueur ; le jeu les ouvre et les ferme selon le match.

use crate::coups::FER;
use crate::outils::*;
use std::f64::consts::PI;

pub const COMBAT: [&str; 6] = ["percussions", "basse", "fer", "bandoneon", "cordes", "chant"];
const TEMPO: f64 = 138.;
const MESURES: usize = 48;

/// Où tombe un pas (une double croche) : le balancement retarde à peine les contretemps, la main n'est jamais une horloge.
struct Temps {
    pas: f64,
    d: f64,
}
impl Temps {
    fn neuf(tempo: f64, mesures: usize) -> Self {
        let pas = 60. / tempo / 4.;
        Temps { pas, d: pas * 16. * mesures as f64 }
    }
    fn a(&self, mesure: usize, pas: f64, h: &mut Hasard) -> f64 {
        let contre = if pas as usize % 2 == 1 { 0.10 * self.pas } else { 0. };
        (mesure as f64 * 16. + pas) * self.pas + contre + h.pm() * 0.003
    }
}
/// « D5:3 -:2 F#4:4 » : hauteur et durée en doubles croches ; - est un silence.
fn lire(s: &str) -> Vec<(f64, f64, f64)> {
    let (mut t, mut l) = (0., vec![]);
    for m in s.split_whitespace() {
        let (nom, d) = m.split_once(':').expect("note:durée");
        let d: f64 = d.parse().expect("durée");
        if nom != "-" {
            l.push((t, d, hz(midi(nom))))
        }
        t += d
    }
    l
}
fn midi(nom: &str) -> f64 {
    let b = nom.as_bytes();
    let base = [9, 11, 0, 2, 4, 5, 7][(b[0] - b'A') as usize] as f64;
    let alt = match b[1] {
        b'#' => 1.,
        b'b' => -1.,
        _ => 0.,
    };
    base + alt + 12. * (nom[nom.len() - 1..].parse::<f64>().expect("octave") + 1.)
}
fn hz(m: f64) -> f64 {
    440. * 2f64.powf((m - 69.) / 12.)
}

// ── Instruments ────────────────────────────────────────────────────────────
/// Bandonéon : deux anches libres par note, à l'octave, et le soufflet qui pousse.
fn anche(f: f64, d: f64, force: f64, h: &mut Hasard) -> S {
    let l = d + 0.09;
    let mut y = vide(l);
    // Le soufflet : attaque franche, léger creux, regain, puis la note est coupée net par la soupape.
    let env = |t: f64| {
        let a = 1. - (-t / 0.012).exp();
        let c = 1. - 0.28 * (1. - (-t / 0.09).exp()) + 0.22 * (PI * (t / d).min(1.)).sin();
        a * c * if t > d { (-(t - d) / 0.018).exp() } else { 1. }
    };
    for (oct, g) in [(1., 1.), (2., 0.55)] {
        let f = f * oct * 2f64.powf(h.pm() * 2.5 / 1200.);
        let nb = ((9500. / f) as usize).clamp(3, 30);
        let vib = h.entre(4.6, 5.6);
        for k in 1..=nb {
            let kf = k as f64;
            // Une anche hache l'air : beaucoup d'harmoniques, avec la caisse qui creuse à 700 Hz et porte à 1,6 kHz.
            let fk = f * kf;
            let caisse = 0.45 + 1.1 * (-((fk / 1650.).ln() / 0.55).powi(2)).exp() + 0.6 * (-((fk / 380.).ln() / 0.5).powi(2)).exp();
            let a = g * caisse / kf.powf(0.62) * (1. / (1. + (fk / 4200.).powi(4))).sqrt() * if k % 2 == 0 { 0.8 } else { 1. };
            let (mut p, dur) = (h.f(), (kf - 1.) / nb as f64);
            for (i, y) in y.iter_mut().enumerate() {
                let t = i as f64 / SR;
                p += fk * (1. + 0.0022 * (vib * 2. * PI * t).sin() * (t / 0.3).min(1.) - 0.010 * (-t / 0.014).exp()) / SR;
                if p > 1. {
                    p -= 1.
                }
                // Plus on pousse, plus l'aigu sort.
                let e = env(t);
                *y += (a * e * (1. - dur * (1.15 - 0.55 * force - 0.35 * e)).max(0.) * sin1(p)) as f32
            }
        }
    }
    let air = forme(fixe(&bruit(l, h), Bande, 2600., 0.8), |t| env(t) * (0.03 + 0.10 * (-t / 0.03).exp()));
    let bouton = resonne(0.05, 0.001, &[[1250., 0.006, 1.], [2900., 0.004, 0.6]], h);
    plus(plus(pic(y, 0.9), &air, 1.), &pic(bouton, 0.12), 1.)
}
/// Sinus d'une phase entre 0 et 1, par polynôme : on en calcule des centaines de millions.
fn sin1(p: f64) -> f64 {
    let x = p - 0.5;
    let y = x * (8. - 16. * x.abs());
    -y * (0.775 + 0.225 * y.abs())
}
/// Pupitre de cordes graves : six archets, jamais tout à fait d'accord.
fn archets(f: f64, d: f64, force: f64, pique: bool, h: &mut Hasard) -> [S; 2] {
    let l = d + if pique { 0.16 } else { 0.35 };
    let mut o = [vide(l), vide(l)];
    let env = |t: f64, r: f64| {
        if pique { ((t - r) / 0.012).clamp(0., 1.) * (-(t - r).max(0.) / (0.05 + d * 0.5)).exp() } else { ((t - r) / 0.10).clamp(0., 1.) * if t > d { (-(t - d) / 0.09).exp() } else { 1. } }
    };
    for v in 0..6 {
        let (f, r, vib, ph) = (f * 2f64.powf(h.pm() * 9. / 1200.), h.f() * 0.014, h.entre(4.8, 6.2), h.f() * 6.);
        let (mut p, c) = (h.f(), v % 2);
        let g = if v < 4 { 1. } else { 0.55 };
        for (i, y) in o[c].iter_mut().enumerate() {
            let t = i as f64 / SR;
            let dt = f * (1. + if pique { 0. } else { 0.005 * (vib * 2. * PI * t + ph).sin() }) / SR;
            p += dt;
            if p >= 1. {
                p -= 1.
            }
            // Dent de scie sans repliement.
            let mut s = 2. * p - 1.;
            if p < dt {
                let u = p / dt;
                s -= 2. * u - u * u - 1.
            } else if p > 1. - dt {
                let u = (p - 1.) / dt;
                s -= u * u + 2. * u + 1.
            }
            *y += (s * g * env(t, r)) as f32
        }
    }
    let clair = 1100. + 3400. * force;
    o.map(|x| {
        let x = plus(x, &forme(fixe(&bruit(l, h), Bande, 1900., 0.6), |t| env(t, 0.) * (0.5 + 2.5 * (-t / 0.02).exp())), 0.5);
        let b = fixe(&fixe(&x, Bas, clair, 0.6), Haut, 60., 0.7);
        // La caisse.
        let mut y = b.iter().map(|v| v * 0.5).collect::<S>();
        for (f, q, g) in [(210., 3., 0.7), (430., 4., 0.6), (720., 4., 0.45), (2300., 1.6, 0.4)] {
            y = plus(y, &fixe(&b, Bande, f, q), g)
        }
        y
    })
}
/// Contrebasse pincée, avec la main qui traîne sur la corde avant le temps.
fn pince(f: f64, d: f64, force: f64, h: &mut Hasard) -> S {
    let l = d.max(0.2) + 0.12;
    let a = corde(l, f, 0.35 + 0.3 * force, 1.3, 0.21, h);
    let b = corde(l, f * 2.003, 0.5 + 0.3 * force, 0.7, 0.13, h);
    let c = plus(pic(a, 1.), &pic(b, 0.35), 1.);
    let bois = modes(&c, &[[104., 0.03, 1.], [215., 0.02, 0.8], [410., 0.012, 0.5]]);
    let claq = resonne(0.06, 0.001, &[[820., 0.010, 1.], [1900., 0.006, 0.7], [3400., 0.004, 0.4]], h);
    let x = plus(plus(c, &pic(bois, 0.5), 1.), &pic(claq, 0.10 + 0.25 * force), 1.);
    sature(forme(x, |t| if t > d { (-(t - d) / 0.03).exp() } else { 1. }), 1.6)
}
/// Grand tambour de quai : une peau de voile tendue sur un fût.
fn peau(k: f64, force: f64, h: &mut Hasard) -> S {
    let mut x = pic(masse(0.9, 128. * k, 58. * k, 0.028, 0.26, 1.7, h), 0.9);
    x = plus(x, &pic(resonne(0.9, 0.004, &[[92. * k, 0.20, 1.], [147. * k, 0.15, 0.8], [196. * k, 0.11, 0.6], [250. * k, 0.08, 0.5], [352. * k, 0.05, 0.35]], h), 0.6), 1.);
    // La batte : bois contre toile.
    x = plus(x, &pic(fixe(&chute(bruit(0.2, h), 0.0004, 0.012 + 0.012 * force), Bande, 1100. + 1500. * force, 0.6), 0.25 + 0.4 * force), 1.);
    plus(x, &pic(resonne(0.1, 0.001, &[[740., 0.012, 1.], [1310., 0.009, 0.8], [2420., 0.006, 0.5]], h), 0.15 + 0.2 * force), 1.)
}
fn planche(k: f64, h: &mut Hasard) -> S {
    let a = pic(resonne(0.2, 0.0012, &accorde(&[[410., 0.030, 1.], [760., 0.024, 0.9], [1290., 0.016, 0.8], [2250., 0.010, 0.6], [3900., 0.006, 0.4]], k, 1.), h), 0.8);
    plus(a, &pic(fixe(&chute(bruit(0.12, h), 0.0003, 0.02), Bande, 2100., 0.5), 0.45), 1.)
}
fn maillons(d: f64, h: &mut Hasard) -> S {
    pic(fixe(&grains(d, |t| 1500. * (-t / (d * 0.4)).exp(), [2300., 8200.], [0.003, 0.016], h), Haut, 1500., 0.6), 1.)
}
/// Coque de cargo frappée à la masse.
fn coque(k: f64, h: &mut Hasard) -> S {
    let l = [[68., 0.8, 1.], [109., 0.7, 0.9], [171., 0.5, 0.7], [283., 0.35, 0.6], [467., 0.22, 0.45], [811., 0.12, 0.35], [1390., 0.07, 0.25]];
    plus(pic(resonne(1.8, 0.005, &accorde(&l, k, 1.), h), 0.9), &pic(fixe(&chute(bruit(0.1, h), 0.0004, 0.014), Bande, 1500., 0.6), 0.4), 1.)
}
fn enclume(k: f64, h: &mut Hasard) -> S {
    pic(resonne(0.6, 0.0012, &accorde(&FER, k, 0.9), h), 1.)
}
/// Corne de brume qui enfle : la menace.
fn brume(f: f64, d: f64, h: &mut Hasard) -> S {
    let mut y = vide(d + 0.4);
    let env = |t: f64| (t / (d * 0.6)).min(1.).powf(1.6) * if t > d { (-(t - d) / 0.12).exp() } else { 1. };
    for v in 0..3 {
        let f = f * 2f64.powf([-6., 0., 7.][v] / 1200.);
        for k in 1..=18 {
            let (mut p, kf) = (h.f(), k as f64);
            for (i, y) in y.iter_mut().enumerate() {
                let e = env(i as f64 / SR);
                p += f * kf / SR;
                if p > 1. {
                    p -= 1.
                }
                // Les cuivres s'éclairent en montant.
                *y += (e * (1. + 0.35 * kf * e) / (1. + (kf / (1.5 + 9. * e)).powi(3)) * sin1(p)) as f32
            }
        }
    }
    pic(y, 1.)
}
/// Des dockers crient ensemble.
fn dockers(p: &mut Pile, t: f64, f: f64, d: f64, voy: [f64; 4], niveau: f64, h: &mut Hasard) {
    for _ in 0..9 {
        let (k, f) = (h.entre(0.90, 1.06), f * 2f64.powf(h.pm() * 40. / 1200.) * if h.f() < 0.3 { 0.5 } else { 1. });
        let x = Gorge {
            d,
            ton: &|t| f * (1.08 - 0.10 * (t / 0.05).min(1.) - 0.10 * (t / d).powi(2)),
            force: &|t| (t / 0.018).min(1.) * (1. - ((t - d * 0.45) / (d * 0.55)).clamp(0., 1.)).powf(1.4),
            bouche: &|_| voy.map(|f| f * k),
            rauque: h.entre(0.15, 0.4),
            souffle: 0.3,
        }
        .chanter(h);
        p.boucle(&pic(x, 1.), niveau * h.entre(0.6, 1.), t + h.f() * 0.022, h.pm() * 0.9);
    }
}

// ── Le morceau ─────────────────────────────────────────────────────────────
//  1 à 8   la marche s'installe     9 à 16  le thème
// 17 à 24  le thème monte          25 à 32  le trou : coque, voix, tout se tend
// 33 à 40  le thème, à l'octave    41 à 48  la course, puis on retombe au début
/// (basse, accord) de chaque mesure.
const A: [(&str, &str); 8] = [("D2", "D4 F4 A4"), ("D2", "D4 F4 A4"), ("Bb1", "D4 F4 Bb4"), ("A1", "C#4 G4 A4"), ("D2", "D4 F4 A4"), ("Eb2", "Eb4 G4 Bb4"), ("A1", "C#4 E4 G4"), ("D2", "D4 F4 A4")];
const B: [(&str, &str); 8] = [("G2", "D4 G4 Bb4"), ("C2", "E4 G4 Bb4"), ("F2", "C4 F4 A4"), ("Bb1", "D4 F4 Bb4"), ("E2", "D4 G4 Bb4"), ("A1", "C#4 E4 G4"), ("D2", "D4 F4 A4"), ("A1", "C#4 E4 G4")];
const C: [(&str, &str); 8] = [("D2", "D4 A4"), ("D2", "Eb4 A4"), ("D2", "D4 A4"), ("D2", "Eb4 G4"), ("D2", "D4 Ab4"), ("Eb2", "Eb4 Bb4"), ("E2", "E4 Bb4"), ("A1", "C#4 G4")];
const D: [(&str, &str); 8] = [("Bb1", "D4 F4 Bb4"), ("C2", "E4 G4 C5"), ("D2", "D4 F4 A4"), ("D2", "D4 F4 A4"), ("Eb2", "Eb4 G4 Bb4"), ("Eb2", "Eb4 G4 C5"), ("A1", "C#4 E4 G4"), ("A1", "C#4 G4 Bb4")];
const THEME: [&str; 8] = [
    "A4:6 D5:6 E5:4",
    "F5:6 E5:3 D5:3 C#5:4",
    "D5:6 Bb4:6 A4:4",
    "A4:3 Bb4:3 G4:3 F4:3 E4:4",
    "A4:6 D5:6 F5:4",
    "G5:6 F5:3 Eb5:3 D5:4",
    "C#5:6 E5:6 G5:4",
    "F5:3 E5:3 C#5:3 -:1 D5:6",
];
const MONTE: [&str; 8] = [
    "Bb4:3 D5:3 G5:6 F5:4",
    "E5:6 G5:3 Bb5:3 A5:4",
    "A5:6 F5:6 C5:4",
    "D5:3 F5:3 Bb5:6 A5:4",
    "G5:3 F5:3 E5:3 D5:3 Bb4:4",
    "A4:3 C#5:3 E5:3 G5:3 F5:4",
    "F5:2 E5:2 D5:4 A4:4 D5:4",
    "C#5:6 -:2 A4:2 B4:2 C#5:2 E5:2",
];
const COURSE: [&str; 8] = [
    "F5:2 D5:2 Bb4:2 D5:2 F5:2 D5:2 Bb5:4",
    "G5:2 E5:2 C5:2 E5:2 G5:2 E5:2 C6:4",
    "A5:3 G5:3 F5:3 E5:3 D5:4",
    "D5:2 E5:2 F5:2 G5:2 A5:2 F5:2 D5:4",
    "Bb5:3 G5:3 Eb5:3 G5:3 Bb5:4",
    "C6:3 Bb5:3 G5:3 Eb5:3 G5:4",
    "A5:2 G5:2 E5:2 C#5:2 E5:2 G5:2 A5:4",
    "Bb5:3 A5:3 G5:3 E5:3 C#5:4",
];
fn grille(m: usize) -> (&'static str, &'static str) {
    [A, A, B, C, A, D][m / 8][m % 8]
}
pub fn combat(couche: usize, h: &mut Hasard) -> Stereo {
    let t = Temps::neuf(TEMPO, MESURES);
    let mut p = Pile::neuve(t.d);
    // Quelques prises de chaque frappe, tirées au sort : jamais deux coups identiques, et la fabrication reste courte.
    match couche {
        0 => {
            let g: Vec<S> = (0..5).map(|_| pic(peau(h.entre(0.95, 1.03), 0.9, h), 1.)).collect();
            let m: Vec<S> = (0..6).map(|_| pic(peau(h.entre(1.55, 1.7), 0.5, h), 1.)).collect();
            let a: Vec<S> = (0..6).map(|_| pic(peau(h.entre(2.3, 2.5), 0.4, h), 1.)).collect();
            let b: Vec<S> = (0..6).map(|_| pic(planche(h.entre(0.94, 1.06), h), 1.)).collect();
            let un = |l: &Vec<S>, h: &mut Hasard| (h.f() * l.len() as f64) as usize % l.len();
            for k in 0..MESURES {
                let (s, dans) = (k / 8, k % 8);
                let creux = s == 3;
                let plein = [0.75, 0.9, 1., 0.7, 1., 1.1][s];
                for (q, v) in if creux { [(0., 1.), (10., 0.5), (99., 0.)] } else { [(0., 1.), (6., 0.8), (12., 0.85)] } {
                    if q < 16. {
                        p.boucle(&g[un(&g, h)], plein * v * h.entre(0.9, 1.), t.a(k, q, h), h.pm() * 0.15);
                    }
                }
                if !creux {
                    for q in [2., 3., 5., 8., 9., 11., 14., 15.] {
                        let v = if q == 3. || q == 9. || q == 14. { 0.42 } else { 0.2 };
                        if s > 0 || q == 3. || q == 14. {
                            p.boucle(&m[un(&m, h)], plein * v * h.entre(0.7, 1.), t.a(k, q, h), 0.45);
                        }
                    }
                }
                // Les planches claquent sur les temps faibles.
                for q in if creux { vec![12.] } else { vec![4., 12.] } {
                    p.boucle(&b[un(&b, h)], plein * 0.5 * h.entre(0.85, 1.), t.a(k, q, h), -0.35);
                }
                if s >= 4 {
                    for q in (0..16).step_by(2) {
                        p.boucle(&a[un(&a, h)], 0.16 * if q % 8 == 6 { 1.8 } else { 1. } * h.entre(0.7, 1.), t.a(k, q as f64, h), -0.6);
                    }
                }
                // Relance toutes les huit mesures ; la dernière du trou monte plus longtemps.
                if dans == 7 {
                    let debut = if creux { 0 } else { 8 };
                    for q in debut..16 {
                        let u = (q - debut) as f64 / (16 - debut) as f64;
                        let l = if q % 4 < 2 { &a } else { &m };
                        p.boucle(&l[un(l, h)], (0.25 + 0.65 * u) * plein, t.a(k, q as f64, h), 0.8 - 1.6 * u);
                    }
                }
            }
            // Le grave reste mince : cette place est aux coups.
            p.salle(0.22, 1.1, 5000., true, h).spectre([-11., -9., -8., -8.5, -9., -10., -12., -15., -21.]).tour(-24.)
        }
        1 => {
            for k in 0..MESURES {
                let s = k / 8;
                let f = hz(midi(grille(k).0));
                let q5 = hz(midi(grille(k).0) + 7.);
                if s == 3 {
                    // Le trou : une corde qui gronde, seule.
                    p.boucle(&pince(f, t.pas * 9., 0.9, h), 1., t.a(k, 0., h), 0.);
                    p.boucle(&pince(f, t.pas * 3., 0.5, h), 0.7, t.a(k, 10., h), 0.);
                    p.boucle(&pince(f, t.pas * 2.5, 0.6, h), 0.75, t.a(k, 13., h), 0.);
                    continue;
                }
                let l: &[(f64, f64, f64, f64)] = if s == 5 {
                    &[(0., 1.7, 0., 1.), (2., 1.7, 0., 0.6), (4., 1.7, 1., 0.7), (6., 1.7, 0., 0.9), (8., 1.7, 0., 0.6), (10., 1.7, 1., 0.7), (12., 1.7, 0., 0.9), (14., 1.7, 1., 0.7)]
                } else {
                    &[(0., 5., 0., 1.), (6., 5., 1., 0.8), (12., 2.6, 0., 0.9), (15., 0.9, 0., 0.6)]
                };
                for &(q, d, quinte, v) in l {
                    p.boucle(&pince(if quinte > 0. { q5 } else { f }, t.pas * d, v, h), 0.5 + 0.5 * v, t.a(k, q, h), 0.);
                }
                // L'arrastre : l'archet racle et grimpe vers le premier temps.
                if k % 2 == 1 {
                    let d = t.pas * 3.;
                    let [a, _] = archets(f * 0.75, d, 0.35, false, h);
                    let x = forme(fixe(&a, Bas, 1300., 0.7), |s| (s / d).min(1.).powi(3) * if s > d { 0. } else { 1. });
                    p.boucle(&pic(x, 0.55), 1., t.a(k + 1, 0., h) - d, 0.);
                }
            }
            p.spectre([-7., -4., -5., -8., -11., -15., -19., -24., -32.]).tour(-25.)
        }
        2 => {
            let c: Vec<S> = (0..4).map(|_| maillons(0.09, h)).collect();
            let g: Vec<S> = (0..3).map(|_| maillons(0.45, h)).collect();
            let e: Vec<S> = (0..4).map(|i| enclume([1., 1.12, 0.84, 1.33][i], h)).collect();
            let q: Vec<S> = (0..3).map(|i| pic(coque([1., 0.89, 1.06][i], h), 1.)).collect();
            for k in 0..MESURES {
                let s = k / 8;
                for i in 0..16 {
                    let v = [1., 0.25, 0.45, 0.7][i % 4] * if s == 3 { 0.35 } else { 0.8 };
                    p.boucle(&c[(h.f() * 4.) as usize], 0.4 * v * h.entre(0.6, 1.), t.a(k, i as f64, h), 0.65);
                }
                p.boucle(&g[k % 3], 0.5, t.a(k, 12., h), -0.7);
                if s != 3 {
                    for (i, v) in [(3., 0.35), (10., 0.5)] {
                        p.boucle(&e[(k + i as usize) % 4], v * 0.55, t.a(k, i, h), -0.45);
                    }
                }
                if k % if s == 3 { 1 } else { 4 } == 0 {
                    p.boucle(&q[k % 3], 0.9, t.a(k, 0., h), 0.1);
                }
            }
            p.salle(0.35, 1.5, 5000., true, h).spectre([-13., -10., -10., -10., -10., -9., -8., -9., -13.]).tour(-28.5)
        }
        3 => {
            let note = |p: &mut Pile, k: usize, (q, d, f): (f64, f64, f64), v: f64, c: f64, h: &mut Hasard| {
                p.boucle(&anche(f, (d * t.pas - 0.018).max(0.05), v, h), v * 0.5, t.a(k, q, h), c);
            };
            for k in 0..MESURES {
                let (s, dans) = (k / 8, k % 8);
                let accord: Vec<f64> = grille(k).1.split(' ').map(|n| hz(midi(n))).collect();
                // Main gauche : l'accord claque en 3-3-2.
                let l: &[(f64, f64, f64)] = match s {
                    0 => &[(0., 1.6, 0.9), (6., 1.4, 0.7), (12., 1.4, 0.8)],
                    3 => &[(0., 13., 0.35)],
                    5 => &[(0., 1.2, 0.8), (3., 1., 0.55), (6., 1.2, 0.8), (9., 1., 0.55), (12., 1.4, 0.9)],
                    _ => &[(2., 1.2, 0.5), (6., 1.5, 0.8), (10., 1.2, 0.5), (12., 1.5, 0.75)],
                };
                for &(q, d, v) in l {
                    for (i, &f) in accord.iter().enumerate() {
                        note(&mut p, k, (q, d, f), v * 0.62, -0.45 + 0.12 * i as f64, h)
                    }
                }
                let voix = match s {
                    1 | 4 => THEME[dans],
                    2 => MONTE[dans],
                    5 => COURSE[dans],
                    // La fin de l'entrée appelle le thème.
                    0 if dans == 7 => "-:8 A4:2 B4:2 C#5:2 E5:2",
                    3 if dans == 7 => "A4:2 Bb4:2 C#5:2 D5:2 E5:2 F5:2 G5:2 A5:2",
                    3 if dans % 2 == 1 => "-:8 Eb5:3 D5:3 A4:2",
                    _ => "",
                };
                for (q, d, f) in lire(voix) {
                    let accent = if q == 0. || q == 6. || q == 12. { 1. } else { 0.82 };
                    note(&mut p, k, (q, d, f), accent, 0.22, h);
                    // Appoggiature d'un demi-ton : la note arrive en glissant du doigt.
                    if d >= 6. && h.f() < 0.6 {
                        note(&mut p, k, (q - 0.7, 0.8, f / 1.0595), 0.5, 0.22, h)
                    }
                    if s == 4 {
                        note(&mut p, k, (q, d, f / 2.), accent * 0.7, 0.05, h)
                    }
                }
            }
            p.salle(0.28, 1.3, 4500., true, h).spectre([-40., -26., -13., -7., -6., -7., -10., -15., -23.]).tour(-24.5)
        }
        4 => {
            for k in 0..MESURES {
                let s = k / 8;
                let b = midi(grille(k).0) + 12.;
                // Croches piquées, avec le demi-ton qui gratte.
                for i in 0..8 {
                    let n = b + [0., 0., 1., 0., 0., 1., 0., -1.][i];
                    let v = if i == 0 || i == 3 || i == 6 { 0.95 } else { 0.55 };
                    for (o, g) in [(0., 1.), (12., 0.6)] {
                        let [x, y] = archets(hz(n + o), t.pas * 1.4, v, true, h);
                        let q = t.a(k, i as f64 * 2., h);
                        p.boucle(&x, g * v * 0.3, q, -0.6).boucle(&y, g * v * 0.3, q, 0.4);
                    }
                }
                // Une note haute, tenue sur deux mesures, qui ne se résout pas.
                if k % 2 == 0 {
                    let n = [81., 82., 81., 80., 82., 85.][s] + if k % 8 >= 4 { 1. } else { 0. };
                    let [x, y] = archets(hz(n), t.pas * 30., 0.7, false, h);
                    let e = |x: S| forme(x, |s| (s / (t.pas * 30.)).min(1.).powf(1.4));
                    p.boucle(&e(x), 0.16, t.a(k, 0., h), -0.7).boucle(&e(y), 0.16, t.a(k, 0., h), 0.7);
                }
                if k % 4 == 2 {
                    p.boucle(&brume(hz(b - 12.), t.pas * 26., h), 0.75, t.a(k, 0., h), 0.);
                }
            }
            p.salle(0.3, 1.5, 4500., true, h).spectre([-12., -7., -6., -7., -8., -10., -12., -16., -24.]).tour(-25.5)
        }
        _ => {
            const HE: [f64; 4] = [560., 1720., 2450., 3400.];
            const HO: [f64; 4] = [480., 850., 2350., 3300.];
            const HA: [f64; 4] = [760., 1180., 2500., 3400.];
            for k in 0..MESURES {
                let (s, dans) = (k / 8, k % 8);
                let mut l: Vec<(f64, [f64; 4], f64, f64)> = vec![];
                match s {
                    3 => l.extend([(0., HO, 0.42, 1.), (6., HO, 0.2, 0.7), (12., HE, 0.24, 1.)]),
                    _ if k % 2 == 1 => l.push((12., HE, 0.24, 0.9)),
                    5 => l.push((0., HA, 0.2, 0.8)),
                    _ => {}
                }
                if dans == 7 {
                    l.extend([(8., HA, 0.16, 0.8), (10., HA, 0.16, 0.9), (14., HA, 0.2, 1.)])
                }
                for (q, v, d, g) in l {
                    dockers(&mut p, t.a(k, q, h), 147., d, v, g, h)
                }
            }
            p.salle(0.5, 1.6, 4500., true, h).spectre([-40., -22., -11., -6., -5., -8., -11., -16., -24.]).tour(-29.)
        }
    }
}

/// Le menu : le même thème, la nuit, après la fermeture. 88 à la noire, 24 mesures.
pub fn menu(rythme: bool, h: &mut Hasard) -> Stereo {
    let t = Temps::neuf(88., 24);
    let mut p = Pile::neuve(t.d);
    let grille = |k: usize| [A, B, A][k / 8][k % 8];
    if rythme {
        for k in 0..24 {
            for (q, v) in [(0., 0.9), (6., 0.5), (12., 0.6)] {
                p.boucle(&pic(peau(1., 0.4, h), 1.), v, t.a(k, q, h), 0.);
            }
            for q in [3., 9., 14., 15.] {
                p.boucle(&pic(peau(1.65, 0.3, h), 1.), 0.25 * h.entre(0.7, 1.), t.a(k, q, h), 0.5);
            }
            p.boucle(&pic(planche(0.9, h), 1.), 0.35, t.a(k, 4., h), -0.4).boucle(&pic(planche(1., h), 1.), 0.4, t.a(k, 12., h), -0.4);
            for i in 0..8 {
                p.boucle(&maillons(0.1, h), 0.12 * if i % 2 == 0 { 1. } else { 0.5 }, t.a(k, i as f64 * 2., h), 0.7);
            }
            if k % 4 == 0 {
                p.boucle(&pic(coque(1., h), 1.), 0.6, t.a(k, 0., h), 0.);
            }
        }
        return p.salle(0.3, 1.4, 4500., true, h).spectre([-6., -5., -8., -10., -10., -11., -13., -16., -22.]).tour(-27.);
    }
    for k in 0..24 {
        let (s, dans) = (k / 8, k % 8);
        let (b, a) = grille(k);
        let f = hz(midi(b));
        p.boucle(&pince(f, t.pas * 7., 0.35, h), 0.62, t.a(k, 0., h), 0.).boucle(&pince(f * 1.4983, t.pas * 5., 0.25, h), 0.42, t.a(k, 8., h), 0.);
        for (i, n) in a.split(' ').enumerate() {
            // Cordes pincées de guitare, arpégées, puis une nappe d'archets très douce.
            for q in [2. + i as f64 * 2., 10. + i as f64 * 2.] {
                p.boucle(&pic(corde(1.4, hz(midi(n)), 0.45, 1.6, 0.18, h), 1.), 0.20 * h.entre(0.8, 1.), t.a(k, q, h), 0.5 - 0.3 * i as f64);
            }
            let [x, y] = archets(hz(midi(n) - 12.), t.pas * 15.5, 0.1, false, h);
            p.boucle(&x, 0.035, t.a(k, 0., h), -0.8).boucle(&y, 0.035, t.a(k, 0., h), 0.8);
        }
        for (q, d, f) in lire(if s == 1 { MONTE[dans] } else { THEME[dans] }) {
            // Joué derrière le temps, comme quelqu'un qui n'est pas pressé.
            let r = t.a(k, q, h) + h.entre(0.01, 0.07);
            let v = if q == 0. { 0.75 } else { 0.6 };
            p.boucle(&anche(f, d * t.pas * 0.96, v, h), v * 0.5, r, 0.12);
            if s == 2 {
                p.boucle(&anche(f / 2., d * t.pas * 0.96, v * 0.8, h), v * 0.3, r + 0.02, -0.2);
            }
        }
        if k % 4 == 3 {
            // La bouée du chenal, dans le ton.
            let x = resonne(3.5, 0.002, &[[587.3, 1.4, 1.], [1174.6, 1., 0.5], [1401., 0.8, 0.4], [1760., 0.6, 0.35], [2489., 0.3, 0.2]], h);
            p.boucle(&pic(x, 0.16), 1., t.a(k, 14., h), -0.7);
        }
    }
    p.salle(0.4, 2., 4200., true, h).spectre([-14., -8., -7., -7., -8., -10., -13., -18., -26.]).tour(-24.)
}
/// Phrase de fin : le thème s'ouvre sur ré majeur, ou se couche sur le demi-ton.
pub fn fin_de_match(gagne: bool, h: &mut Hasard) -> Stereo {
    let t = Temps::neuf(if gagne { 138. } else { 96. }, 4);
    let mut p = Pile::neuve(if gagne { 7.5 } else { 9. });
    let l: [(&str, &str, &str); 3] = if gagne {
        [("A4:3 D5:3 E5:2 F5:3 G5:3 A5:2", "Bb1", "D4 F4 Bb4"), ("Bb5:3 A5:3 G5:2 A5:3 C#5:3 E5:2", "A1", "C#4 E4 G4"), ("D5:12", "D2", "D4 F#4 A4 D5")]
    } else {
        [("A4:6 D5:6 E5:4", "D2", "D4 F4 A4"), ("F5:6 Eb5:6 C#5:4", "Eb2", "Eb4 G4 Bb4"), ("D5:14", "D2", "D4 F4 A4")]
    };
    for (k, (voix, basse, accord)) in l.into_iter().enumerate() {
        let long = k == 2;
        for (q, d, f) in lire(voix) {
            let d = if long { 2.4 } else { d * t.pas * 0.94 };
            for (o, g, c) in [(1., 0.5, 0.2), (0.5, 0.3, -0.2)] {
                p.pose(anche(f * o, d, if gagne { 0.95 } else { 0.5 }, h), g, t.a(k, q, h).max(0.), c);
            }
        }
        for n in accord.split(' ') {
            let f = hz(midi(n));
            for &(q, d) in if long { &[(0., 16.)][..] } else if gagne { &[(0., 1.5), (6., 1.5), (12., 1.5)][..] } else { &[(0., 14.)][..] } {
                let v = if gagne { 0.6 } else { 0.25 };
                p.pose(anche(f, (d * t.pas).min(2.4), v, h), v * 0.5, t.a(k, q, h).max(0.), -0.4);
            }
            let [x, y] = archets(f / 2., if long { 2.4 } else { t.pas * 15. }, 0.5, false, h);
            p.pose(x, 0.07, t.a(k, 0., h).max(0.), -0.7).pose(y, 0.07, t.a(k, 0., h).max(0.), 0.7);
        }
        for &(q, d) in if long || !gagne { &[(0., 14.)][..] } else { &[(0., 5.), (6., 5.), (12., 3.)][..] } {
            p.pose(pince(hz(midi(basse)), d * t.pas, 0.9, h), 0.8, t.a(k, q, h).max(0.), 0.);
            if gagne || long {
                p.pose(pic(peau(1., 0.8, h), 0.9), 1., t.a(k, q, h).max(0.), 0.);
            }
        }
    }
    if gagne {
        p.pose(pic(enclume(1., h), 0.35), 1., t.a(2, 0., h), 0.3);
        dockers(&mut p, t.a(2, 0., h), 147., 0.5, [760., 1180., 2500., 3400.], 0.16, h)
    }
    p.pose(pic(coque(1., h), 0.8), 1., t.a(2, 0., h), 0.);
    p.salle(0.35, 1.8, 4500., false, h).spectre([-9., -6., -7., -7., -8., -9., -12., -17., -25.]).fin(-17., 1.2)
}
