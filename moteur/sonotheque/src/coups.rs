//! Les coups. Repères mesurés sur de vrais jeux de combat : le grave domine et gronde 150 à 250 ms, le milieu claque
//! et disparaît en 30 à 60 ms, l'aigu laisse une traîne granuleuse de 200 à 300 ms. Un coup n'est jamais une note.
//! Le jeu joue plusieurs piles à la fois (coup, os, eau, chair), chacune avec ses variantes : deux coups ne sont jamais pareils.

use crate::outils::*;

/// Ce qui frappe : poing nu, gant de boxe, toile mouillée des gants de docker, glace, fer.
pub const MATIERES: [&str; 5] = ["poing", "gant", "toile", "glace", "metal"];
pub const FORCES: [&str; 5] = ["leger", "moyen", "lourd", "special", "super"];

struct Dose {
    d: f64,
    m: [f64; 3],
    corps: f64,
    os: f64,
    air: f64,
    t_air: f64,
    sous: f64,
    vol: f64,
    serre: f64,
}
#[allow(clippy::too_many_arguments)]
const fn dose(d: f64, m: [f64; 3], corps: f64, os: f64, air: f64, t_air: f64, sous: f64, vol: f64, serre: f64) -> Dose {
    Dose { d, m, corps, os, air, t_air, sous, vol, serre }
}
const DOSES: [Dose; 5] = [
    dose(0.34, [215., 68., 0.10], 0.75, 0.22, 0.13, 0.11, 0., -14., 1.4),
    dose(0.48, [200., 58., 0.15], 0.85, 0.36, 0.17, 0.17, 0.25, -12.2, 1.7),
    dose(0.72, [185., 50., 0.21], 0.95, 0.50, 0.22, 0.25, 0.5, -10.5, 2.1),
    dose(1.0, [175., 45., 0.28], 1., 0.55, 0.28, 0.36, 0.7, -9.6, 2.4),
    dose(1.3, [190., 40., 0.36], 1., 0.65, 0.30, 0.42, 0.9, -8.6, 2.8),
];
const CORPS: [[Mode; 5]; 5] = [
    [[185., 0.050, 1.], [310., 0.040, 0.9], [505., 0.030, 0.75], [820., 0.022, 0.55], [1340., 0.016, 0.4]],
    [[118., 0.065, 1.], [205., 0.055, 1.], [335., 0.040, 0.8], [560., 0.024, 0.45], [930., 0.014, 0.25]],
    [[150., 0.055, 1.], [262., 0.045, 1.], [430., 0.034, 0.85], [700., 0.024, 0.6], [1650., 0.012, 0.45]],
    [[230., 0.040, 0.9], [420., 0.032, 0.8], [760., 0.024, 0.6], [1450., 0.018, 0.5], [2300., 0.014, 0.4]],
    [[104., 0.080, 1.], [176., 0.070, 0.9], [295., 0.055, 0.8], [480., 0.040, 0.6], [840., 0.026, 0.4]],
];
const CLAQUE: [[f64; 4]; 5] = [[2300., 0.9, 4600., 0.45], [1350., 0.8, 3800., 0.22], [1800., 0.7, 3600., 0.55], [3300., 0.9, 4600., 0.7], [1750., 0.8, 4600., 0.45]];
/// Fer : modes sans rapport simple entre eux, courts. Une pièce lourde, pas une cloche.
pub const FER: [Mode; 7] =
    [[311., 0.16, 0.8], [523., 0.20, 1.], [887., 0.17, 0.9], [1373., 0.14, 0.8], [2141., 0.11, 0.6], [3307., 0.08, 0.45], [4919., 0.05, 0.3]];

/// Spectres visés par octave, relevés sur des coups réels puis penchés selon la matière.
const LEGER: [f64; 9] = [-12., -10., -9., -8., -9., -9., -9., -10., -14.];
const LOURD: [f64; 9] = [-9.5, -9., -10., -9.5, -9., -9., -9.5, -10., -15.];
const PENTE: [[f64; 9]; 5] = [
    [0.; 9],
    [0., 1., 2., 2., 1., -1., -3., -5., -7.],
    [0., 0., 1., 1.5, 1., 0., 0., -1., -2.],
    [-2., -2., -1., 0., 0., 1., 3., 4., 5.],
    [2., 2., 1., 2., 2., 0., -1., -2., -3.],
];
fn profil(m: usize, r: usize) -> [f64; 9] {
    std::array::from_fn(|i| LEGER[i] + (LOURD[i] - LEGER[i]) * (r as f64 / 2.).min(1.) + PENTE[m][i])
}

/// La claque : quatre contacts en quelques millisecondes, comme la peau qui s'écrase. Un seul bruit sonnerait électronique.
pub fn claque(m: usize, lourd: f64, h: &mut Hasard) -> S {
    let mut x = vide(0.12);
    let [f, q, f2, haut] = CLAQUE[m];
    let mut t = 0.;
    for (k, g) in [0.75, 0.55, 0.8, 1.].into_iter().enumerate() {
        let b = chute(bruit(0.05, h), 0.0002, if k == 3 { 0.020 + 0.012 * lourd } else { 0.0035 });
        let o = (t * SR) as usize;
        x[o..].iter_mut().zip(b).for_each(|(x, b)| *x += b * g);
        t += (0.0016 + 0.0026 * h.f()) * (1. + lourd * 0.4)
    }
    let a = fixe(&x, Bande, f * h.entre(0.92, 1.08), q);
    plus(a.into_iter().map(|v| v * 1.5).collect(), &fixe(&x, Haut, f2, 0.7), haut)
}
/// Os et tendons : une rafale de petites ruptures sèches.
fn craque(d: f64, t: f64, f: [f64; 2], h: &mut Hasard) -> S {
    fixe(&grains(d, |s| 2600. * (-s / t).exp(), f, [0.0012, 0.007], h), Bande, (f[0] * f[1]).sqrt(), 0.5)
}
pub fn eclats(d: f64, n: f64, t: f64, h: &mut Hasard) -> S {
    forme(grains(d, |x| 1.5 * n * (-x / t / 1.5).exp(), [2600., 9800.], [0.010, 0.060], h), |x| (-x / t / 2.).exp())
}
/// Souffle épais qui roule, brassé irrégulièrement.
pub fn roule(d: f64, h: &mut Hasard) -> S {
    let (a, b) = (fixe(&bruit(d, h), Bas, 620., 0.6), fixe(&bruit(d, h), Bande, 1500., 0.6));
    let (l, r) = (lent(d, 14., h), lent(d, 38., h));
    pic((0..a.len()).map(|i| (a[i] * 1.5 + b[i] * 0.7) * (0.55 + 0.55 * l[i] + 0.35 * r[i])).collect(), 1.)
}
/// Traîne d'air granuleuse.
fn traine(d: f64, haut: f64, t: f64, h: &mut Hasard) -> S {
    let l = lent(d, 90., h);
    let mut x = chute(fixe(&bruit(d, h), Haut, haut, 0.7), 0.004, t);
    x.iter_mut().zip(l).for_each(|(x, l)| *x *= 0.55 + 0.9 * l.abs());
    x
}

pub fn coup(m: usize, r: usize, h: &mut Hasard) -> Stereo {
    let d = &DOSES[r];
    let rf = r as f64;
    let mut p = Pile::neuve(d.d);
    let bas = [1., 0.92, 0.96, 1.12, 0.82][m];
    p.mono(pic(claque(m, rf / 4., h), if m == 1 { 0.8 } else { 1. }), 1.);
    p.mono(pic(resonne(0.3, 0.006 + 0.002 * rf, &CORPS[m], h), d.corps), 1.);
    p.pose(pic(masse(d.d.min(d.m[2] * 2.4), d.m[0] * bas, d.m[1] * bas, 0.016 + 0.004 * rf, d.m[2], 1.6 + rf * 0.3, h), 0.95 + 0.06 * rf), 1., 0.0015, 0.);
    p.large(h, d.os, 0.004, |h| pic(craque(0.2, 0.022 + 0.008 * rf, [650., 3800.], h), 1.));
    p.large(h, d.air, 0.006, |h| pic(traine(d.d, 2400., d.t_air, h), 1.));
    // Matière du choc : le médium reste épais un instant, au lieu de laisser le grave tout seul.
    p.large(h, 0.30 + 0.05 * rf, 0.003, |h| {
        let l = lent(d.d, 60., h);
        let mut x = chute(filtre(&bruit(d.d, h), Bande, |t| 380. + 900. * (-t / 0.05).exp(), 0.45), 0.002, d.t_air * 0.8);
        x.iter_mut().zip(l).for_each(|(x, l)| *x *= 0.6 + 0.8 * l.abs());
        pic(x, 1.)
    });
    if d.sous > 0. {
        p.pose(pic(chute(filtre(&bruit(d.d, h), Bas, |t| 75. + 170. * (-t / 0.05).exp(), 0.9), 0.003, d.m[2] * 1.1), d.sous), 1., 0.004, 0.);
        // Deuxième choc très serré : le corps derrière le poing.
        p.pose(pic(claque(m, 1., h), 0.34 + 0.1 * rf), 1., 0.017 + 0.004 * rf, 0.);
        p.pose(pic(resonne(0.25, 0.012, &accorde(&CORPS[m], 0.72, 1.4), h), 0.3 + 0.1 * rf), 1., 0.015 + 0.004 * rf, 0.);
    }
    if m == 4 {
        p.pose(pic(resonne(d.d.min(0.6), 0.004, &FER, h), 0.16 + 0.045 * rf), 1., 0.001, 0.15);
    }
    if m == 3 {
        p.large(h, 0.22 + 0.06 * rf, 0.008, |h| pic(eclats(d.d.min(0.7), 420. + 260. * rf, 0.04 + 0.03 * rf, h), 1.));
    }
    if m == 2 {
        // Toile gorgée d'eau : un claquement collant, puis des gouttes.
        p.large(h, 0.30 + 0.05 * rf, 0.003, |h| pic(gicle(d.d.min(0.5), 0.05 + 0.02 * rf, h), 1.));
    }
    if r >= 3 {
        p.large(h, 0.3, 0.012, |h| pic(chute(roule(d.d, h), 0.02, 0.32), 1.));
    }
    if r == 4 {
        p.pose(pic(masse(1.1, 120., 30., 0.10, 0.55, 2.4, h), 1.), 1., 0.01, 0.);
        p.large(h, 0.4, 0.004, |h| pic(chute(filtre(&bruit(1., h), Bande, |t| 500. + 2600. * (-t / 0.12).exp(), 0.6), 0.002, 0.34), 1.));
    }
    // Presque sec : l'écho vient du lieu, pas du coup.
    p.salle(0.07 + 0.02 * rf, 0.25 + 0.08 * rf, 5200., false, h).spectre(profil(m, r)).fin(d.vol, d.serre)
}
/// Eau projetée par un choc.
pub fn gicle(d: f64, t: f64, h: &mut Hasard) -> S {
    let a = pic(chute(filtre(&bruit(d, h), Bande, |s| 1500. + 3800. * (-s / 0.03).exp(), 0.6), 0.0015, t), 0.8);
    plus(a, &pic(eau(d, |s| 700. * (-s / (t * 2.2)).exp(), [500., 4200.], h), 0.9), 1.)
}

// ── Couches ajoutées par le jeu ────────────────────────────────────────────
/// Contre, coup décisif : on entend que ça a cassé quelque chose.
pub fn os(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.4);
    for (t, v) in [(0., 1.), (h.entre(0.022, 0.034), 0.7), (h.entre(0.055, 0.075), 0.4)] {
        let l = accorde(&[[740., 0.012, 1.], [1270., 0.010, 0.9], [2150., 0.008, 0.7], [3600., 0.005, 0.5]], h.entre(0.85, 1.2), 1.);
        p.pose(pic(resonne(0.08, 0.002, &l, h), v), 1., t, h.pm() * 0.2);
        p.pose(pic(craque(0.12, 0.012, [900., 5200.], h), v * 0.8), 1., t, h.pm() * 0.3);
    }
    p.salle(0.08, 0.3, 6000., false, h).fin(-14., 1.6)
}
/// Sueur, pluie et eau qui giclent du corps touché.
pub fn mouille(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.6);
    p.large(h, 1., 0., |h| pic(gicle(0.55, h.entre(0.05, 0.09), h), 1.));
    p.fin(-21., 1.)
}
/// Le souffle coupé du corps touché : de l'air chassé, sans voix.
pub fn poumons(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.35);
    let f = h.entre(0.9, 1.15);
    let x = bruit(0.3, h);
    let y = plus(filtre(&x, Bande, |t| f * (720. - 500. * t), 3.), &filtre(&x, Bande, |t| f * (1500. - 900. * t), 4.), 0.6);
    p.mono(pic(chute(y, 0.02, 0.10), 1.), 1.).mono(pic(chute(fixe(&bruit(0.3, h), Bas, 260., 0.8), 0.01, 0.07), 0.6), 1.);
    p.fin(-22., 1.)
}
/// Le corps part après l'arrêt du grand spécial.
pub fn explosion(m: usize, h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(2.1);
    p.mono(pic(masse(1.6, 150., 33., 0.07, 0.75, 3., h), 1.), 1.).mono(pic(chute(fixe(&bruit(0.5, h), Bande, 900., 0.5), 0.0005, 0.07), 0.9), 1.);
    p.large(h, 0.9, 0., |h| pic(chute(filtre(&bruit(2., h), Bas, |t| 160. + 5200. * (-t / 0.16).exp(), 0.6), 0.002, 0.62), 1.));
    p.large(h, 0.5, 0.03, |h| pic(chute(roule(2., h), 0.03, 0.8), 1.));
    p.large(h, 0.42, 0.05, |h| pic(grains(1.7, |t| 620. * (-t / 0.35).exp(), [180., 2400.], [0.003, 0.02], h), 1.));
    match m {
        2 => drop(p.large(h, 0.45, 0.02, |h| pic(eau(1.9, |t| 900. * (-t / 0.4).exp(), [260., 3600.], h), 1.))),
        3 => drop(p.large(h, 0.5, 0.02, |h| pic(eclats(1.9, 900., 0.42, h), 1.))),
        4 => drop(p.mono(pic(resonne(1.2, 0.01, &accorde(&FER, 0.62, 3.), h), 0.32), 1.)),
        _ => {}
    }
    let l = [-8., -8., -9., -9., -9., -9., -10., -11., -16.];
    p.salle(0.2, 0.8, 5200., false, h).spectre(std::array::from_fn(|i| l[i] + PENTE[m][i] * 0.6)).fin(-9., 2.)
}
/// Blocage : court, mat, sans craquement, avec un éclat dur au-dessus. On doit savoir sans regarder que ça n'a pas touché.
pub fn garde(lourd: bool, m: usize, h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(if lourd { 0.55 } else { 0.32 });
    p.mono(pic(resonne(0.2, 0.004, &[[340., 0.028, 0.8], [560., 0.026, 1.], [910., 0.020, 0.8], [1480., 0.014, 0.5]], h), 1.), 1.);
    p.mono(pic(fixe(&chute(bruit(0.08, h), 0.0003, 0.014), Bande, 1150., 0.8), 0.7), 1.);
    p.mono(pic(masse(0.2, 240., if lourd { 88. } else { 120. }, 0.012, if lourd { 0.10 } else { 0.055 }, 1.4, h), if lourd { 0.85 } else { 0.55 }), 1.);
    p.pose(pic(resonne(0.3, 0.002, &[[2090., 0.040, 0.8], [3170., 0.045, 1.], [4730., 0.035, 0.7], [7100., 0.02, 0.4]], h), if lourd { 0.26 } else { 0.2 }), 1., 0.001, 0.);
    if m == 4 {
        p.mono(pic(resonne(0.3, 0.003, &FER, h), 0.28), 1.);
    }
    if m == 2 {
        p.large(h, 0.3, 0., |h| pic(gicle(0.3, 0.04, h), 1.));
    }
    if m == 3 {
        p.large(h, 0.2, 0., |h| pic(eclats(0.25, 500., 0.04, h), 1.));
    }
    if lourd {
        p.large(h, 0.24, 0.03, |h| pic(frotte(0.4, 0.16, h), 1.));
    }
    p.salle(0.08, 0.2, 5200., false, h).fin(if lourd { -13. } else { -15.5 }, 1.5)
}
/// Parade parfaite : le coup s'arrête net, l'acier chante une fraction de seconde.
pub fn parade(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.9);
    p.mono(pic(claque(4, 0.3, h), 1.), 1.).mono(pic(masse(0.35, 320., 90., 0.012, 0.12, 2., h), 0.9), 1.);
    p.large(h, 0.5, 0.001, |h| pic(resonne(0.7, 0.002, &accorde(&FER, h.entre(2.0, 2.06), 1.4), h), 1.));
    p.large(h, 0.3, 0.02, |h| pic(forme(fixe(&bruit(0.6, h), Bande, 5200., 0.8), |t| (t / 0.1).min(1.) * (-t / 0.12).exp()), 1.));
    p.salle(0.16, 0.6, 7000., false, h).fin(-13., 1.6)
}
/// Semelle qui glisse sur la dalle.
pub fn frotte(d: f64, t: f64, h: &mut Hasard) -> S {
    let a = pic(chute(fixe(&bruit(d, h), Bande, 2700., 0.6), 0.012, t), 0.7);
    plus(a, &pic(forme(grains(d, |_| 1100., [1500., 7000.], [0.0006, 0.003], h), |x| (-x / t).exp()), 0.8), 1.)
}
/// Instant du passage dans chaque souffle : le jeu le cale juste avant l'impact.
pub const PASSAGE: [f64; 4] = [0.065, 0.10, 0.15, 0.21];
pub fn souffle(m: usize, r: usize, h: &mut Hasard) -> Stereo {
    let (a, k, rf) = (PASSAGE[r], [1., 0.85, 0.9, 1.25, 0.7][m], r as f64);
    let (tombe, haut) = ([0.035, 0.045, 0.06, 0.085][r], [860., 680., 520., 400.][r] * k * h.entre(0.88, 1.13));
    let mut p = Pile::neuve(a + tombe * 2.5 + 0.12);
    p.mono(pic(siffle(a, tombe, haut, 2.6, 0.30, h), 1.), 1.);
    p.large(h, 0.35, 0., |h| pic(siffle(a * 0.97, tombe * 1.2, haut * 1.9, 1.8, 0.5, h), 1.));
    if r > 0 {
        // La masse d'air que pousse le corps, et la manche qui claque derrière.
        p.mono(pic(siffle(a * 1.04, tombe * 1.4, haut * 0.42, 1.4, 0.05, h), 0.25 + 0.15 * rf), 1.);
        p.pose(pic(etoffe(0.12, 0.03 + 0.012 * rf, h), 0.10 + 0.04 * rf), 1., a + 0.008, 0.);
    }
    if m == 3 {
        p.mono(pic(siffle(a, tombe, 3100., 5., 0.1, h), 0.16), 1.);
    }
    p.fin([-25., -22.5, -19.5, -17.5][r], 1.)
}
/// Saisie : deux mains qui agrippent le tissu, et un poids qui bascule.
pub fn saisie(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.6);
    for t in [0., h.entre(0.04, 0.06)] {
        p.pose(pic(claque(1, 0.2, h), 0.8), 1., t, h.pm() * 0.3).pose(pic(resonne(0.15, 0.006, &CORPS[1], h), 0.7), 1., t, 0.);
    }
    p.large(h, 0.7, 0.03, |h| pic(etoffe(0.5, 0.22, h), 1.)).mono(pic(grince(0.4, |t| 90. - 120. * t, &[[260., 0.03, 1.], [610., 0.02, 0.8], [1500., 0.012, 0.6]], h), 0.18), 1.);
    p.fin(-17., 1.3)
}
pub fn etoffe(d: f64, t: f64, h: &mut Hasard) -> S {
    let l = lent(d, 26., h);
    chute(fixe(&bruit(d, h), Bande, 1900., 0.5).into_iter().zip(l).map(|(a, l)| a * l.abs().powf(1.4)).collect(), 0.01, t)
}
/// Départ d'un coup spécial : le corps se charge d'un coup sec.
pub fn allume(m: usize, h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.5);
    p.mono(pic(masse(0.25, 260., 75., 0.025, 0.09, 1.6, h), 0.7), 1.);
    p.large(h, 0.9, 0., |h| pic(chute(if m == 3 { eclats(0.4, 900., 0.09, h) } else { roule(0.4, h) }, 0.012, 0.18), 1.));
    p.large(h, 0.7, 0., |h| pic(fendu(0.4, 0.1, 300., if m == 3 { 4200. } else { 1700. }, 0.8, 0.3, h), 1.));
    p.fin(-19., 1.)
}
/// Montée du grand spécial : 0,7 s jusqu'à l'impact, puis le silence juste avant le coup.
pub fn charge(m: usize, h: &mut Hasard) -> Stereo {
    let d = 0.98;
    let monte = |t: f64| if t < 0.62 { 0.25 + 0.75 * (t / 0.62).powf(1.6) } else { (1. - (t - 0.62) / 0.09).max(0.) };
    let mut p = Pile::neuve(d);
    p.mono(pic(masse(0.4, if m == 3 { 230. } else { 170. }, 48., 0.03, 0.16, 2., h), 0.95), 1.);
    p.mono(pic(chute(fixe(&bruit(0.2, h), Bande, if m == 3 { 4200. } else { 1100. }, 0.6), 0.001, 0.05), 0.6), 1.);
    p.large(h, 0.8, 0., |h| pic(forme(roule(d, h), monte), 1.));
    p.large(h, 0.45, 0., |h| pic(forme(filtre(&bruit(d, h), Bande, |t| 350. + 2600. * (t / 0.62).powi(2), 1.6), monte), 1.));
    match m {
        2 => drop(p.large(h, 0.5, 0., |h| pic(forme(eau(d, |t| 60. + 900. * (t / 0.62).powi(2), [240., 2600.], h), monte), 1.))),
        3 => drop(p.large(h, 0.7, 0., |h| pic(forme(grains(d, |t| 120. + 2100. * (t / 0.62).powi(2), [1900., 8800.], [0.006, 0.05], h), monte), 1.))),
        4 => drop(p.mono(pic(forme(grince(d, |t| 20. + 60. * t, &accorde(&FER, 0.5, 2.), h), monte), 0.4), 1.)),
        _ => {}
    }
    p.mono(pic(forme(fixe(&bruit(d, h), Bas, 95., 1.2), monte), 0.6), 1.);
    p.salle(0.1, 0.35, 5200., false, h).fin(-13.5, 1.5)
}
