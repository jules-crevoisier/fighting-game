//! Interface et moments du match. Le ton : sec, lourd, mordant. De l'os, du bois dur et du métal ; jamais un bip.

use crate::coups::{FER, claque, frotte};
use crate::outils::*;

/// Un grand coup d'écran : le grave porte, mais tout s'entend encore sur un petit haut-parleur.
const GRAND: [f64; 9] = [-8., -7., -9., -9., -10., -10.5, -12., -15., -21.];

const OS: [Mode; 5] = [[860., 0.020, 1.], [1490., 0.017, 0.9], [2540., 0.012, 0.7], [4100., 0.008, 0.5], [6700., 0.005, 0.3]];
const BOIS: [Mode; 5] = [[240., 0.050, 1.], [455., 0.042, 0.9], [810., 0.030, 0.7], [1380., 0.020, 0.45], [2600., 0.010, 0.3]];

/// Un choc d'os sur du bois : la brique de toute l'interface.
fn toc(k: f64, os: f64, bois: f64, fer: f64, h: &mut Hasard) -> Pile {
    let mut p = Pile::neuve(0.9);
    if os > 0. {
        p.mono(pic(resonne(0.12, 0.0012, &accorde(&OS, k, 1.), h), os), 1.);
    }
    if bois > 0. {
        p.mono(pic(resonne(0.3, 0.003, &accorde(&BOIS, k, 1.), h), bois), 1.);
    }
    if fer > 0. {
        p.pose(pic(resonne(0.8, 0.002, &accorde(&FER, k * 1.4, 0.9), h), fer), 1., 0.001, 0.);
    }
    p
}
/// Rangée de crocs qui s'emboîtent, de plus en plus vite.
fn crocs(p: &mut Pile, d: f64, nb: usize, ferme: bool, h: &mut Hasard) {
    for i in 0..nb {
        let u = i as f64 / nb as f64;
        let t = d * if ferme { u.powf(0.6) } else { u.powf(1.5) };
        let c = if i % 2 == 0 { -1. } else { 1. } * (1. - u) * 0.9;
        p.pose(pic(resonne(0.08, 0.001, &accorde(&OS, h.entre(0.8, 1.3), 0.9), h), 0.25 + 0.35 * if ferme { u } else { 1. - u }), 1., t, c);
    }
}
pub fn son(nom: &str, h: &mut Hasard) -> Stereo {
    match nom {
        "bouge" => toc(h.entre(1.15, 1.3), 0.6, 0.35, 0., h).fin(-27., 1.),
        "onglet" => {
            let mut p = toc(1.1, 0.7, 0.5, 0., h);
            p.large(h, 0.4, 0., |h| pic(fendu(0.18, 0.05, 300., 1900., 0.9, 0.3, h), 1.));
            p.fin(-23., 1.)
        }
        "reglette" => toc(h.entre(1.6, 1.75), 0.8, 0., 0., h).fin(-30., 1.),
        "compteur" => toc(h.entre(1.3, 1.45), 0.7, 0.2, 0., h).fin(-29., 1.),
        "valide" => {
            let mut p = toc(0.9, 0.9, 0.9, 0.12, h);
            p.mono(pic(masse(0.25, 230., 82., 0.014, 0.09, 1.6, h), 0.9), 1.).mono(pic(claque(0, 0., h), 0.5), 1.);
            p.spectre(GRAND).fin(-17.5, 1.4)
        }
        "retour" => {
            let mut p = toc(0.72, 0.3, 0.8, 0., h);
            p.large(h, 0.5, 0., |h| pic(chute(filtre(&bruit(0.24, h), Bande, |t| 2300. * (-t / 0.07).exp() + 280., 1.), 0.006, 0.09), 1.));
            p.fin(-22., 1.)
        }
        "refuse" => {
            let mut p = Pile::neuve(0.4);
            for t in [0., 0.075] {
                p.pose(pic(resonne(0.2, 0.006, &accorde(&BOIS, 0.55, 0.6), h), 1.), 1., t, 0.);
            }
            p.fin(-20.5, 1.3)
        }
        "ouvre" => {
            let mut p = toc(1., 0.5, 0.6, 0., h);
            p.large(h, 0.6, 0., |h| pic(fendu(0.3, 0.09, 200., 1500., 0.9, 0.4, h), 1.));
            p.fin(-21.5, 1.)
        }
        "ferme" => {
            let mut p = Pile::neuve(0.4);
            p.large(h, 0.6, 0., |h| pic(fendu(0.2, 0.10, 200., 1200., 0.9, 0.4, h), 1.)).pose(pic(resonne(0.2, 0.003, &accorde(&BOIS, 0.85, 0.8), h), 0.9), 1., 0.10, 0.);
            p.fin(-21.5, 1.)
        }
        // Le choc tombe à 0,20 s, comme l'image.
        "croc-ferme" => {
            let mut p = Pile::neuve(1.);
            crocs(&mut p, 0.19, 12, true, h);
            p.large(h, 0.5, 0., |h| pic(fendu(0.3, 0.19, 120., 1300., 0.8, 0.3, h), 1.));
            for k in 0..4 {
                p.pose(pic(resonne(0.2, 0.002, &accorde(&OS, h.entre(0.42, 0.6), 1.5), h), 0.7), 1., 0.198 + 0.003 * k as f64, h.pm() * 0.6);
            }
            p.pose(pic(claque(0, 1., h), 0.8), 1., 0.2, 0.).pose(pic(masse(0.7, 170., 44., 0.025, 0.24, 2.4, h), 1.2), 1., 0.2, 0.);
            p.pose(pic(resonne(0.4, 0.006, &accorde(&BOIS, 0.5, 1.4), h), 0.8), 1., 0.2, 0.);
            p.spectre(GRAND).fin(-12.5, 1.8)
        }
        "croc-ouvre" => {
            let mut p = Pile::neuve(0.7);
            crocs(&mut p, 0.24, 12, false, h);
            p.large(h, 0.8, 0., |h| pic(fendu(0.42, 0.10, 160., 1700., 0.8, 0.4, h), 1.)).mono(pic(grince(0.2, |t| 70. + 300. * t, &BOIS, h), 0.35), 1.);
            p.fin(-18., 1.3)
        }
        // Combattant verrouillé : une mâchoire de fer, puis un poids qui tombe.
        "choisi" => {
            let mut p = toc(1.1, 0.8, 0., 0.4, h);
            p.pose(pic(claque(4, 1., h), 0.9), 1., 0.055, 0.).pose(pic(masse(0.7, 170., 46., 0.028, 0.26, 2.2, h), 1.1), 1., 0.055, 0.);
            p.pose(pic(resonne(0.7, 0.006, &accorde(&FER, 0.8, 1.6), h), 0.3), 1., 0.055, 0.).pose(pic(resonne(0.3, 0.004, &accorde(&BOIS, 0.6, 1.3), h), 0.8), 1., 0.055, 0.);
            p.salle(0.16, 0.6, 4500., false, h).spectre(GRAND).fin(-13., 1.8)
        }
        // Face à face, 2,8 s : deux corps qui arrivent, un de chaque côté, le choc à 0,42 s, puis la porte qui vibre.
        "versus" => {
            let mut p = Pile::neuve(2.9);
            p.pose(pic(fendu(0.62, 0.4, 120., 1900., 0.9, 0.2, h), 0.6), 1., 0., -0.9).pose(pic(fendu(0.62, 0.4, 140., 2200., 0.9, 0.2, h), 0.6), 1., 0.015, 0.9);
            p.pose(pic(claque(4, 1., h), 1.), 1., 0.42, 0.).pose(pic(masse(1.9, 160., 33., 0.06, 0.8, 2.9, h), 1.2), 1., 0.42, 0.);
            p.pose(pic(resonne(1.6, 0.008, &accorde(&FER, 0.55, 3.), h), 0.35), 1., 0.42, 0.);
            p.large(h, 0.75, 0.42, |h| pic(chute(filtre(&bruit(1.8, h), Bas, |t| 140. + 5200. * (-t / 0.13).exp(), 0.6), 0.002, 0.6), 1.));
            p.salle(0.2, 1.2, 4500., false, h).spectre(GRAND).fin(-10.5, 2.)
        }
        "titre" => {
            let mut p = Pile::neuve(2.4);
            p.mono(pic(tambour(0.7, h), 1.1), 1.).mono(pic(claque(0, 1., h), 0.8), 1.).mono(pic(masse(1.6, 150., 34., 0.05, 0.7, 2.6, h), 1.), 1.);
            for k in 0..5 {
                p.pose(pic(resonne(0.25, 0.002, &accorde(&OS, h.entre(0.4, 0.6), 1.6), h), 0.6), 1., 0.004 * k as f64, h.pm() * 0.7);
            }
            p.large(h, 0.6, 0., |h| pic(chute(filtre(&bruit(1.8, h), Bas, |t| 180. + 6000. * (-t / 0.2).exp(), 0.6), 0.002, 0.6), 1.));
            p.salle(0.24, 1.3, 4500., false, h).spectre(GRAND).fin(-10.5, 2.)
        }
        "rang" => {
            let mut p = toc(0.6, 1., 1., 0.35, h);
            p.mono(pic(masse(0.9, 150., 40., 0.03, 0.35, 2.4, h), 1.2), 1.).mono(pic(claque(4, 1., h), 0.9), 1.);
            p.salle(0.2, 0.9, 4500., false, h).spectre(GRAND).fin(-12., 1.8)
        }
        "jauge" | "jauge-pleine" => {
            let mut p = Pile::neuve(0.9);
            p.large(h, 0.5, 0., |h| pic(fendu(0.5, 0.2, 200., 1900., 1., 0.2, h), 1.)).mono(pic(grince(0.2, |t| 40. + 900. * t * t * 10., &accorde(&OS, 0.7, 1.), h), 0.3), 1.);
            for k in 0..3 {
                p.pose(pic(resonne(0.3, 0.0015, &accorde(&OS, [0.75, 0.62, 0.5][k], 1.5), h), 0.7), 1., 0.2 + 0.007 * k as f64, h.pm() * 0.5);
            }
            p.pose(pic(masse(0.4, 150., 60., 0.03, 0.14, 1.8, h), 0.9), 1., 0.2, 0.);
            p.salle(0.14, 0.5, 5000., false, h).fin(-18., 1.3)
        }
        // Passage sous 25 % : un coeur qui cogne, une seule fois.
        "vie-basse" => {
            let mut p = Pile::neuve(1.2);
            for (t, v) in [(0., 1.), (0.21, 0.7)] {
                p.pose(pic(masse(0.4, 88., 46., 0.03, 0.14, 2., h), v), 1., t, 0.).pose(pic(resonne(0.3, 0.012, &[[96., 0.08, 1.], [171., 0.05, 0.6], [330., 0.03, 0.3]], h), v * 0.8), 1., t, 0.);
            }
            p.fin(-17., 1.6)
        }
        "annonce" | "manche" => {
            let mut p = toc(0.55, 0.8, 1., 0., h);
            p.mono(pic(tambour(0.9, h), 1.), 1.).large(h, 0.25, 0., |h| pic(chute(fixe(&bruit(0.6, h), Haut, 2600., 0.7), 0.002, 0.12), 1.));
            p.salle(0.2, 0.9, 4500., false, h).spectre(GRAND).fin(-13.5, 1.6)
        }
        // « COMBAT ! » : trois coups, le dernier avec un fer frappé.
        "combat" => {
            let mut p = Pile::neuve(1.7);
            p.pose(pic(tambour(1.12, h), 0.55), 1., 0., -0.3).pose(pic(tambour(1.12, h), 0.65), 1., 0.085, 0.3).pose(pic(tambour(0.82, h), 1.1), 1., 0.17, 0.);
            p.pose(pic(resonne(1.2, 0.006, &accorde(&FER, 0.9, 1.9), h), 0.25), 1., 0.17, 0.).pose(pic(resonne(0.3, 0.003, &accorde(&BOIS, 0.6, 1.2), h), 0.8), 1., 0.17, 0.);
            p.salle(0.2, 0.9, 4500., false, h).spectre(GRAND).fin(-11.5, 1.8)
        }
        "ko" => {
            let mut p = Pile::neuve(3.);
            p.mono(pic(claque(0, 1., h), 1.), 1.).mono(pic(masse(2.4, 170., 29., 0.16, 1.1, 3., h), 1.15), 1.).mono(pic(resonne(0.4, 0.02, &accorde(&BOIS, 0.45, 1.5), h), 1.), 1.);
            p.large(h, 0.85, 0., |h| pic(chute(filtre(&bruit(2.6, h), Bas, |t| 110. + 6500. * (-t / 0.2).exp(), 0.6), 0.002, 0.8), 1.));
            for k in 0..6 {
                p.pose(pic(resonne(0.3, 0.002, &accorde(&OS, h.entre(0.35, 0.6), 1.7), h), 0.7), 1., 0.005 * k as f64, h.pm() * 0.8);
            }
            for (t, v, c) in [(0.24, 0.34, 0.5), (0.48, 0.20, -0.5), (0.72, 0.11, 0.5)] {
                p.pose(pic(resonne(0.4, 0.02, &accorde(&BOIS, 0.4, 1.5), h), v), 1., t, c).pose(pic(masse(0.4, 140., 42., 0.03, 0.16, 2., h), v), 1., t, 0.);
            }
            p.salle(0.25, 1.5, 4500., false, h).spectre([-8., -8., -9., -9., -9., -10., -11., -13., -18.]).fin(-8.6, 2.)
        }
        // La cloche du quai, frappée trois fois.
        "temps" => {
            let mut p = Pile::neuve(2.6);
            let m = [[512., 0.9, 0.5], [1021., 1.1, 1.], [1034., 1.1, 0.8], [1538., 0.7, 0.6], [2387., 0.5, 0.55], [3391., 0.3, 0.4], [4960., 0.18, 0.3]];
            for t in [0., 0.23, 0.46] {
                p.pose(pic(resonne(1.9, 0.0025, &m, h), 1.), 1., t, 0.).pose(pic(chute(fixe(&bruit(0.03, h), Haut, 3500., 0.7), 0.0002, 0.006), 0.4), 1., t, 0.);
            }
            p.salle(0.2, 0.9, 5000., false, h).fin(-15., 1.)
        }
        "gagne" => {
            let mut p = Pile::neuve(2.8);
            for (t, k, v) in [(0., 1., 0.7), (0.14, 1., 0.6), (0.28, 1.33, 0.75), (0.5, 0.8, 1.1)] {
                p.pose(pic(tambour(k, h), v), 1., t, 0.);
            }
            p.pose(pic(masse(1.8, 120., 36., 0.05, 0.8, 2.2, h), 0.9), 1., 0.5, 0.).pose(pic(resonne(1.8, 0.006, &accorde(&FER, 0.7, 4.), h), 0.24), 1., 0.5, 0.);
            p.large(h, 0.28, 0.5, |h| pic(chute(fixe(&bruit(1.6, h), Haut, 2600., 0.7), 0.003, 0.6), 1.));
            p.salle(0.25, 1.3, 4500., false, h).spectre(GRAND).fin(-11.5, 1.7)
        }
        "perdu" => {
            let mut p = Pile::neuve(2.8);
            for (t, k, v) in [(0., 0.8, 1.), (0.42, 0.66, 0.8)] {
                p.pose(pic(tambour(k, h), v), 1., t, 0.);
            }
            p.pose(pic(forme(grince(1.8, |t| 26. - 11. * t, &accorde(&BOIS, 0.5, 2.), h), |t| (-t / 0.8).exp()), 0.4), 1., 0.42, 0.);
            p.large(h, 0.6, 0.42, |h| pic(chute(filtre(&bruit(2., h), Bas, |t| 1500. * (-t / 0.5).exp() + 90., 0.8), 0.05, 1.), 1.));
            p.salle(0.25, 1.3, 4000., false, h).spectre(GRAND).fin(-14., 1.6)
        }
        // Paliers d'enchaînement : les crocs s'ajoutent.
        "combo-10" | "combo-20" => {
            let gros = nom.ends_with("20");
            let mut p = Pile::neuve(if gros { 1.4 } else { 0.9 });
            crocs(&mut p, 0.12, if gros { 12 } else { 7 }, true, h);
            p.pose(pic(claque(0, 0.7, h), 0.8), 1., 0.12, 0.).pose(pic(masse(0.6, 180., if gros { 42. } else { 60. }, 0.03, 0.2, 2.2, h), 1.), 1., 0.12, 0.);
            if gros {
                p.pose(pic(resonne(1., 0.004, &accorde(&FER, 0.75, 2.), h), 0.4), 1., 0.12, 0.).large(h, 0.3, 0.12, |h| pic(frotte(0.5, 0.2, h), 1.));
            }
            p.salle(0.15, 0.6, 5000., false, h).fin(if gros { -13. } else { -16. }, 1.7)
        }
        _ => unreachable!("son d'interface inconnu : {nom}"),
    }
}
pub const NOMS: [&str; 27] = [
    "bouge", "onglet", "reglette", "compteur", "valide", "retour", "refuse", "ouvre", "ferme", "croc-ferme", "croc-ouvre", "choisi", "versus", "titre", "rang", "jauge", "jauge-pleine", "vie-basse",
    "annonce", "manche", "combat", "ko", "temps", "gagne", "perdu", "combo-10", "combo-20",
];
pub fn tambour(k: f64, h: &mut Hasard) -> S {
    let mut x = pic(masse(0.9, 135. * k, 62. * k, 0.03, 0.34, 1.8, h), 0.8);
    x = plus(x, &pic(resonne(0.9, 0.004, &[[98. * k, 0.24, 1.], [156. * k, 0.18, 0.8], [208. * k, 0.14, 0.6], [262. * k, 0.11, 0.5], [371. * k, 0.07, 0.3]], h), 0.6), 1.);
    plus(x, &pic(fixe(&chute(bruit(0.7, h), 0.0005, 0.03), Bande, 1500., 0.6), 0.35), 1.)
}
