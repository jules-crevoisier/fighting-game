//! Les ombres vivantes. Chaque bête a sa gorge, sa peau et ses mâchoires ; on doit la reconnaître les yeux fermés.
//! gestes : attente (elle respire), menace (elle va frapper), sortie, morsure, blessure, retrait, prise (le SHIFT), victoire.

use crate::coups::{claque, eclats, frotte};
use crate::outils::*;

pub const BETES: [&str; 2] = ["murene", "dogue"];
pub const GESTES: [&str; 8] = ["attente", "menace", "sortie", "morsure", "blessure", "retrait", "prise", "victoire"];

#[allow(clippy::too_many_arguments)]
fn gorge(d: f64, ton: &dyn Fn(f64) -> f64, force: &dyn Fn(f64) -> f64, bouche: &dyn Fn(f64) -> [f64; 4], rauque: f64, souffle: f64, dure: f64, h: &mut Hasard) -> S {
    pic(sature(pic(Gorge { d, ton, force, bouche, rauque, souffle }.chanter(h), 1.), dure), 1.)
}
fn bosse(t: f64, d: f64, monte: f64) -> f64 {
    (t / monte).clamp(0., 1.).powf(0.7) * (1. - ((t - monte) / (d - monte)).clamp(0., 1.)).powf(1.2)
}
/// Mâchoires : deux rangées de crocs qui se ferment, puis la chair.
fn machoire(gros: f64, h: &mut Hasard) -> Pile {
    let mut p = Pile::neuve(0.5);
    let l = [[640. / gros, 0.020, 1.], [1130. / gros, 0.017, 0.9], [1980. / gros, 0.012, 0.8], [3400. / gros, 0.008, 0.6], [5600. / gros, 0.005, 0.4]];
    for k in 0..5 {
        let t = if k == 0 { 0. } else { h.entre(0.002, 0.016) };
        p.pose(pic(resonne(0.14, 0.0015, &accorde(&l, h.entre(0.85, 1.25), 1.), h), if k == 0 { 1. } else { 0.5 }), 1., t, h.pm() * 0.5);
    }
    p.pose(pic(claque(2, 0.8, h), 0.9), 1., 0.006, 0.).pose(pic(masse(0.4, 210. / gros, 62. / gros, 0.02, 0.14, 2.2, h), 1.1), 1., 0.006, 0.);
    p.large(h, 0.6, 0.02, |h| pic(fixe(&grains(0.3, |t| 1900. * (-t / 0.05).exp(), [500. / gros, 3200. / gros], [0.0015, 0.009], h), Bande, 1200. / gros, 0.5), 1.));
    p
}

// ── La murène : souffle humide, gargouillis, long corps qui glisse ─────────
fn glisse(d: f64, h: &mut Hasard) -> S {
    let l = lent(d, 9., h);
    let x = bruit(d, h);
    let y = filtre(&x, Bande, |t| 900. + 420. * (t * 11.).sin(), 1.4);
    let e = eau(d, |_| 160., [300., 2200.], h);
    let y = pic(y.iter().zip(&l).map(|(y, l)| y * (0.35 + l.abs())).collect(), 0.8);
    plus(y, &pic(e, 0.6), 1.)
}
fn siffle(d: f64, f: impl Fn(f64) -> f64 + Copy, h: &mut Hasard) -> S {
    let (x, l) = (bruit(d, h), lent(d, 34., h));
    let y = plus(filtre(&x, Bande, f, 2.2), &filtre(&x, Bande, move |t| f(t) * 1.83, 3.), 0.7);
    pic(y.iter().zip(l).map(|(y, l)| y * (0.6 + 0.6 * l)).collect(), 1.)
}
fn murene(g: usize, h: &mut Hasard) -> Stereo {
    let v = h.entre(0.93, 1.08);
    let bouche = move |t: f64| [230. * v + 60. * (t * 9.).sin(), 610. * v + 130. * (t * 7.).sin(), 1450. * v, 2900. * v];
    let (d, vol): (f64, f64) = [(2.6, -30.), (0.62, -17.5), (0.7, -15.), (0.75, -11.5), (0.9, -14.), (0.8, -22.), (1.7, -10.), (2.4, -13.)][g];
    let mut p = Pile::neuve(d + 0.3);
    match g {
        0 => {
            // Respire : l'eau entre, puis ressort.
            let f = |t: f64| (std::f64::consts::PI * (t / 1.1).min(1.)).sin().max(0.) + 0.8 * (std::f64::consts::PI * ((t - 1.3) / 1.3).clamp(0., 1.)).sin();
            p.large(h, 0.7, 0., |h| pic(forme(siffle(d, |t| 700. + 260. * t, h), f), 1.));
            p.mono(forme(gorge(d, &|t| 34. + 5. * (t * 5.).sin(), &f, &bouche, 0.9, 0.5, 1.4, h), |_| 1.), 0.7);
            p.large(h, 0.5, 0., |h| pic(forme(eau(d, |_| 45., [180., 900.], h), f), 1.));
        }
        1 => {
            // Menace : un sifflement qui s'ouvre et un claquement de gorge. Il dit : elle va partir.
            p.large(h, 0.9, 0., |h| pic(forme(siffle(d, |t| 1300. + 3400. * t, h), |t| (t / 0.45).powf(1.5).min(1.) * (1. - ((t - 0.5) / 0.12).clamp(0., 1.))), 1.));
            p.mono(gorge(d, &|t| 48. + 60. * t, &|t| bosse(t, d, 0.45), &bouche, 0.9, 0.4, 2., h), 0.8);
        }
        2 => {
            p.large(h, 1., 0., |h| pic(fendu(d, 0.16, 180., 1500., 0.9, 0.5, h), 1.)).large(h, 0.8, 0., |h| pic(chute(glisse(d, h), 0.05, 0.4), 1.));
            p.mono(gorge(d, &|t| 95. - 60. * t, &|t| bosse(t, d, 0.08), &|t| [330. + 200. * (-t / 0.1).exp(), 900. - 300. * t, 1700., 3100.], 0.8, 0.6, 2.4, h), 0.9);
        }
        3 => {
            p.ajoute(&machoire(1.0, h), 1.);
            p.pose(gorge(0.6, &|t| 120. - 110. * t, &|t| bosse(t, 0.6, 0.03), &|t| [420. - 300. * t, 1050. - 500. * t, 2100., 3500.], 0.85, 0.7, 2.8, h), 0.75, 0.015, 0.);
            p.large(h, 0.6, 0.02, |h| pic(crate::coups::gicle(0.6, 0.12, h), 1.));
        }
        4 => {
            // Blessée : un cri qui se tord et se noie.
            let c = h.entre(0.85, 1.2);
            p.mono(gorge(d, &|t| c * (430. * (-t / 0.35).exp() + 90. + 35. * (t * 55.).sin()), &|t| bosse(t, d, 0.03), &|t| [620. - 300. * t, 1500. - 700. * t, 2600., 3800.], 0.6, 0.35, 2.6, h), 1.);
            p.large(h, 0.5, 0.15, |h| pic(chute(eau(0.8, |_| 260., [200., 1500.], h), 0.05, 0.4), 1.));
        }
        5 => {
            p.large(h, 1., 0., |h| pic(forme(glisse(d, h), |t| bosse(t, d, 0.1)), 1.)).large(h, 0.7, 0., |h| pic(forme(siffle(d, |t| 2600. - 2200. * t, h), |t| bosse(t, d, 0.05)), 1.));
        }
        6 => {
            // Elle sort du mur et prend le corps.
            p.mono(pic(masse(1.4, 120., 32., 0.12, 0.7, 3., h), 1.), 1.);
            for (r, k) in [(0., 1.), (0.03, 0.74), (0.06, 1.37)] {
                p.pose(gorge(d, &|t| k * (70. + 190. * bosse(t, d, 0.25)), &|t| bosse(t, d, 0.12), &|t| [300. + 420. * bosse(t, d, 0.3), 800. + 700. * bosse(t, d, 0.3), 2000., 3400.], 0.8, 0.5, 3., h), 0.7, r, h.pm() * 0.7);
            }
            p.large(h, 0.7, 0.02, |h| pic(chute(glisse(d, h), 0.05, 1.), 1.)).large(h, 0.6, 0., |h| pic(forme(siffle(d, |t| 1100. + 3800. * bosse(t, d, 0.3), h), |t| bosse(t, d, 0.2)), 1.));
        }
        _ => {
            p.mono(gorge(d, &|t| 60. + 45. * bosse(t, d, 0.9) + 8. * (t * 21.).sin(), &|t| bosse(t, d, 0.7), &|t| [260. + 260. * bosse(t, d, 0.8), 720. + 500. * bosse(t, d, 0.8), 1800., 3200.], 0.85, 0.5, 2.2, h), 1.);
            p.large(h, 0.8, 0., |h| pic(forme(siffle(d, |t| 900. + 2300. * bosse(t, d, 0.9), h), |t| bosse(t, d, 0.8)), 1.)).large(h, 0.5, 0.2, |h| pic(chute(glisse(1.9, h), 0.2, 1.3), 1.));
        }
    }
    p.salle(0.12, 0.5, 4200., false, h).fin(vol, 1.4)
}

// ── Le dogue : poitrine énorme, grondement, aboiement qui part du ventre ───
fn aboie(d: f64, f: f64, h: &mut Hasard) -> S {
    let ton = move |t: f64| f * (0.75 + 0.9 * (std::f64::consts::PI * (t / d).min(1.).powf(0.6)).sin());
    gorge(d, &ton, &|t| bosse(t, d, 0.025), &|t| {
        let o = bosse(t, d, 0.06);
        [260. + 420. * o, 700. + 520. * o, 1900. + 300. * o, 2900.]
    }, 0.5, 0.45, 3.2, h)
}
fn dogue(g: usize, h: &mut Hasard) -> Stereo {
    let v = h.entre(0.94, 1.07);
    let gueule = move |t: f64| [290. * v + 40. * (t * 6.).sin(), 780. * v + 60. * (t * 8.).sin(), 1700. * v, 2500. * v];
    let (d, vol): (f64, f64) = [(2.6, -29.), (0.7, -16.5), (0.6, -14.), (0.7, -11.), (0.8, -14.), (0.8, -22.), (1.9, -9.5), (2.4, -12.5)][g];
    let mut p = Pile::neuve(d + 0.3);
    match g {
        0 => {
            // Il halète par le nez, avec un fond de gorge qui roule.
            let f = |t: f64| (std::f64::consts::PI * (t / 0.9).min(1.)).sin().max(0.) * 0.7 + (std::f64::consts::PI * ((t - 1.1) / 1.4).clamp(0., 1.)).sin();
            p.large(h, 0.6, 0., |h| {
                let x = bruit(d, h);
                pic(forme(plus(fixe(&x, Bande, 520. * v, 2.5), &fixe(&x, Bande, 1250. * v, 3.), 0.7), f), 1.)
            });
            p.mono(gorge(d, &|t| 41. + 4. * (t * 4.).sin(), &f, &gueule, 0.95, 0.3, 1.5, h), 0.9);
        }
        1 => {
            // Grondement qui monte, lèvres retroussées.
            p.mono(gorge(d, &|t| 52. + 34. * t, &|t| bosse(t, d, 0.5), &|t| [330. + 240. * t, 900. + 420. * t, 2100., 3000.], 1., 0.35, 2.8, h), 1.);
            p.mono(pic(forme(fixe(&bruit(d, h), Bas, 90., 1.2), |t| bosse(t, d, 0.5)), 0.6), 1.);
        }
        2 => {
            p.mono(aboie(0.34, 118. * v, h), 1.).large(h, 0.8, 0., |h| pic(fendu(d, 0.1, 120., 900., 0.8, 0.4, h), 1.));
            // Ses griffes prennent la dalle.
            for k in 0..4 {
                p.pose(pic(resonne(0.05, 0.001, &[[1700., 0.006, 1.], [3300., 0.004, 0.7]], h), 0.35), 1., 0.03 + 0.035 * k as f64 + 0.012 * h.f(), h.pm() * 0.6);
            }
            p.large(h, 0.4, 0.03, |h| pic(frotte(0.4, 0.12, h), 1.));
        }
        3 => {
            p.ajoute(&machoire(1.45, h), 1.);
            p.pose(gorge(0.6, &|t| 92. - 40. * t + 14. * (t * 70.).sin(), &|t| bosse(t, 0.6, 0.03), &|t| [520. - 260. * t, 1100. - 300. * t, 2000., 2900.], 1., 0.4, 3.4, h), 0.85, 0.012, 0.);
        }
        4 => {
            // Blessé : un jappement rentré, puis il gronde quand même.
            p.mono(gorge(0.26, &|t| v * (470. - 900. * t), &|t| bosse(t, 0.26, 0.02), &|t| [700. - 800. * t, 1500. - 1300. * t, 2600., 3500.], 0.35, 0.3, 2., h), 1.);
            p.pose(gorge(0.6, &|t| 58. - 12. * t, &|t| bosse(t, 0.6, 0.1), &gueule, 1., 0.35, 2.4, h), 0.7, 0.2, 0.);
        }
        5 => {
            p.mono(gorge(d, &|t| 50. - 14. * t, &|t| bosse(t, d, 0.08), &gueule, 1., 0.6, 1.8, h), 1.).large(h, 0.4, 0., |h| pic(chute(frotte(d, 0.3, h), 0.02, 0.3), 1.));
        }
        6 => {
            p.mono(pic(masse(1.6, 105., 29., 0.14, 0.8, 3.2, h), 1.1), 1.);
            for (r, k) in [(0., 1.), (0.02, 0.76), (0.05, 1.26)] {
                p.pose(gorge(d, &|t| k * (58. + 92. * bosse(t, d, 0.3)), &|t| bosse(t, d, 0.1), &|t| [320. + 380. * bosse(t, d, 0.35), 800. + 450. * bosse(t, d, 0.35), 1900., 2800.], 0.9, 0.45, 3.6, h), 0.75, r, h.pm() * 0.6);
            }
            p.large(h, 0.5, 0., |h| pic(chute(crate::coups::roule(d, h), 0.03, 1.), 1.));
        }
        _ => {
            for (k, t) in [0., 0.42, 0.95].into_iter().enumerate() {
                p.pose(aboie(if k == 2 { 0.6 } else { 0.34 }, [112., 118., 96.][k] * v, h), [0.8, 0.85, 1.][k], t, 0.);
            }
            p.pose(gorge(0.9, &|t| 50. - 8. * t, &|t| bosse(t, 0.9, 0.2), &gueule, 1., 0.35, 2.4, h), 0.5, 1.45, 0.);
        }
    }
    p.salle(0.12, 0.5, 3600., false, h).fin(vol, 1.5)
}
pub fn bete(b: usize, g: usize, h: &mut Hasard) -> Stereo {
    if b == 0 { murene(g, h) } else { dogue(g, h) }
}

// ── L'ombre et le SHIFT ────────────────────────────────────────────────────
/// L'encre se décolle du mur : on l'entend avant qu'elle frappe.
pub fn encre(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.5);
    p.large(h, 1., 0., |h| {
        // Un souffle à l'envers : il gonfle puis s'arrête net.
        pic(forme(filtre(&bruit(0.36, h), Bas, |t| 160. + 1700. * (t / 0.34).powi(2), 1.3), |t| if t < 0.34 { (t / 0.34).powi(3) } else { 0. }), 1.)
    });
    p.large(h, 0.4, 0., |h| pic(forme(eau(0.36, |t| 40. + 700. * t, [160., 1100.], h), |t| (t / 0.34).powi(2) * (1. - ((t - 0.33) / 0.03).clamp(0., 1.))), 1.));
    p.fin(-20., 1.3)
}
/// L'ombre touche : un coup sans claque, énorme et mat, comme une porte qu'on ferme sous l'eau.
pub fn ombre_touche(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.9);
    p.mono(pic(masse(0.8, 140., 38., 0.03, 0.30, 2.6, h), 1.1), 1.);
    p.large(h, 0.9, 0.003, |h| pic(chute(filtre(&bruit(0.8, h), Bas, |t| 220. + 2300. * (-t / 0.05).exp(), 0.9), 0.002, 0.22), 1.));
    p.large(h, 0.45, 0.01, |h| pic(crate::coups::gicle(0.6, 0.10, h), 1.)).mono(pic(claque(2, 0.6, h), 0.6), 1.);
    p.spectre([-7., -7., -8., -9., -10., -11., -13., -16., -22.]).fin(-11.5, 2.)
}
/// Le monde s'arrête : une inspiration de 90 ms, puis plus rien. Le mélangeur fait le silence.
pub fn shift_coupe(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.16);
    p.large(h, 1., 0., |h| pic(forme(filtre(&bruit(0.1, h), Bande, |t| 500. + 60000. * t * t, 0.8), |t| if t < 0.085 { (t / 0.085).powi(2) } else { 0. }), 1.));
    p.pose(pic(resonne(0.05, 0.001, &[[1900., 0.006, 1.], [3700., 0.004, 0.8]], h), 0.8), 1., 0.085, 0.);
    p.fin(-14., 1.4)
}
/// Tout revient.
pub fn shift_retour(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(2.6);
    p.mono(pic(masse(2.2, 165., 30., 0.09, 1., 3.4, h), 1.2), 1.).mono(pic(claque(0, 1., h), 0.9), 1.);
    p.large(h, 0.9, 0., |h| pic(chute(filtre(&bruit(2., h), Bas, |t| 140. + 7500. * (-t / 0.18).exp(), 0.7), 0.001, 0.7), 1.));
    p.large(h, 0.3, 0.05, |h| pic(eclats(1.4, 300., 0.3, h), 1.)).large(h, 0.5, 0.03, |h| pic(eau(2., |t| 700. * (-t / 0.45).exp(), [180., 2600.], h), 1.));
    p.salle(0.25, 1.4, 5200., false, h).spectre([-7., -7., -9., -9., -9.5, -10., -11., -13., -18.]).fin(-8.5, 2.2)
}
