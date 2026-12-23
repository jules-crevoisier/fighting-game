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

// ── La murène : aucune voix. De l'eau aspirée, des dents sèches, un chuintement ─
const MURENE: [f64; 9] = [-36., -30., -22., -15., -11., -8., -6., -6.5, -10.];
/// Bruit d'eau serrée entre des mâchoires étroites, brassé vite.
fn siffle(d: f64, f: impl Fn(f64) -> f64 + Copy, h: &mut Hasard) -> S {
    let (x, l) = (bruit(d, h), lent(d, 34., h));
    let y = plus(filtre(&x, Bande, f, 2.2), &filtre(&x, Bande, move |t| f(t) * 1.83, 3.), 0.7);
    pic(y.iter().zip(l).map(|(y, l)| y * (0.6 + 0.6 * l)).collect(), 1.)
}
/// L'eau est avalée : les bulles montent et se serrent jusqu'à l'arrêt.
fn aspire(d: f64, h: &mut Hasard) -> S {
    // Arrêt net à d ; la fin reste vide, pour que le fondu des couches n'y touche pas.
    let m = move |t: f64| if t < d { (t / d).powf(1.7) } else { 0. };
    let l = d + 0.12;
    let b = pic(forme(eau(l, |t| 120. + 1500. * m(t), [500., 3200.], h), m), 1.);
    plus(b, &pic(forme(filtre(&bruit(l, h), Bande, |t| 600. + 3000. * m(t), 1.8), m), 0.7), 1.)
}
/// Dents fines qui se ferment : des aiguilles, pas une masse.
fn aiguilles(nb: usize, etale: f64, h: &mut Hasard) -> Pile {
    let mut p = Pile::neuve(0.3);
    for k in 0..nb {
        let l = accorde(&[[2350., 0.007, 1.], [3900., 0.005, 0.9], [6100., 0.004, 0.8], [9200., 0.003, 0.5]], h.entre(0.8, 1.3), 1.);
        p.pose(pic(resonne(0.06, 0.0005, &l, h), if k == 0 { 1. } else { h.entre(0.4, 0.8) }), 1., if k == 0 { 0. } else { h.f() * etale }, h.pm() * 0.6);
    }
    p
}
/// Le long corps fouette l'eau.
fn fouette(d: f64, m: f64, h: &mut Hasard) -> S {
    plus(pic(fendu(d, m, 700., 4200., 1.1, 0.6, h), 1.), &pic(forme(eau(d, |_| 500., [500., 2800.], h), |t| bosse(t, d, m)), 0.6), 1.)
}
fn murene(g: usize, h: &mut Hasard) -> Stereo {
    let (d, vol): (f64, f64) = [(2.6, -30.), (0.62, -18.), (0.5, -15.5), (0.42, -11.5), (0.8, -14.5), (0.7, -22.), (1.7, -10.5), (2.2, -14.)][g];
    let mut p = Pile::neuve(d + 0.3);
    match g {
        0 => {
            // Au repos : l'eau passe entre les dents, dans un sens puis dans l'autre.
            let f = |t: f64| (std::f64::consts::PI * (t / 1.1).min(1.)).sin().max(0.) + 0.7 * (std::f64::consts::PI * ((t - 1.3) / 1.3).clamp(0., 1.)).sin();
            p.large(h, 0.8, 0., |h| pic(forme(siffle(d, |t| 2400. + 500. * (t * 2.4).sin(), h), f), 1.));
            p.large(h, 0.6, 0., |h| pic(forme(eau(d, |_| 60., [600., 2400.], h), f), 1.));
            for t in [1.12, 1.19] {
                p.pose(pic(aiguilles(2, 0.01, h).g, 0.35), 1., t, 0.2);
            }
        }
        1 => {
            // Menace : elle avale l'eau, les dents tintent, puis plus rien.
            p.large(h, 1., 0., |h| pic(aspire(0.5, h), 1.));
            for k in 0..6 {
                p.pose(pic(aiguilles(2, 0.006, h).g, 0.3 + 0.08 * k as f64), 1., 0.5 * (1. - 0.7f64.powi(k + 1)), h.pm() * 0.7);
            }
        }
        2 => {
            p.large(h, 1., 0., |h| pic(fouette(d, 0.12, h), 1.)).large(h, 0.5, 0., |h| pic(chute(siffle(d, |t| 5200. - 5000. * t, h), 0.02, 0.16), 1.));
        }
        3 => {
            // Morsure : un claquement sec, puis elle serre une seconde fois. Fini en un tiers de seconde.
            p.ajoute(&aiguilles(9, 0.012, h), 1.);
            for (t, v) in [(0.003, 1.), (0.095, 0.55)] {
                p.pose(pic(fixe(&chute(bruit(0.06, h), 0.0003, 0.009), Bande, 2900., 0.7), v), 1., t, 0.);
            }
            p.pose(pic(aiguilles(6, 0.010, h).g, 0.55), 1., 0.095, 0.);
            p.pose(pic(masse(0.12, 420., 190., 0.012, 0.03, 1.6, h), 0.5), 1., 0.002, 0.);
            p.large(h, 0.55, 0.01, |h| pic(chute(siffle(0.38, |t| 6200. - 6000. * t, h), 0.003, 0.09), 1.)).large(h, 0.45, 0.02, |h| pic(crate::coups::gicle(0.35, 0.07, h), 1.));
        }
        4 => {
            // Blessée : un jet de vapeur qui se tord, puis des bulles.
            let c = h.entre(0.9, 1.1);
            p.large(h, 1., 0., |h| pic(forme(siffle(d, |t| c * (2600. + 3200. * (-t / 0.16).exp() + 900. * (t * 48.).sin()), h), |t| bosse(t, d, 0.02)), 1.));
            p.large(h, 0.7, 0.18, |h| pic(chute(eau(0.6, |t| 700. * (-t / 0.3).exp(), [450., 2600.], h), 0.04, 0.3), 1.)).ajoute(&aiguilles(4, 0.05, h), 0.4);
        }
        5 => {
            p.large(h, 0.9, 0., |h| pic(forme(fouette(d, 0.1, h), |t| bosse(t, d, 0.1)), 1.)).large(h, 0.5, 0., |h| pic(forme(siffle(d, |t| 4200. - 3400. * t, h), |t| bosse(t, d, 0.05)), 1.));
        }
        6 => {
            // Elle sort du mur et prend le corps : toute l'eau de l'écluse se dresse.
            p.large(h, 1., 0., |h| pic(aspire(0.42, h), 0.8)).large(h, 0.9, 0.42, |h| pic(chute(fouette(1.2, 0.06, h), 0.003, 0.5), 1.));
            p.large(h, 0.7, 0.42, |h| pic(chute(siffle(1.2, |t| 6800. - 3600. * t, h), 0.003, 0.45), 1.));
            for (t, v) in [(0.42, 1.), (0.55, 0.6), (0.66, 0.4)] {
                p.pose(pic(aiguilles(10, 0.02, h).g, v), 1., t, h.pm() * 0.5);
            }
            p.pose(pic(masse(1., 230., 60., 0.05, 0.35, 2.6, h), 0.9), 1., 0.42, 0.);
        }
        _ => {
            // Victoire : elle ouvre grand et laisse passer l'eau, longtemps, puis claque une fois.
            p.large(h, 1., 0., |h| pic(forme(siffle(d, |t| 1900. + 2900. * bosse(t, 1.8, 0.7), h), |t| bosse(t, 1.8, 0.8)), 1.)).large(h, 0.6, 0., |h| pic(aspire(1.5, h), 1.));
            p.pose(pic(aiguilles(9, 0.012, h).g, 1.), 1., 1.75, -0.2).pose(pic(aiguilles(9, 0.012, h).d, 1.), 1., 1.752, 0.2);
        }
    }
    let mut c = MURENE;
    if g == 6 {
        // La prise doit aussi peser.
        for (i, v) in [-13., -11., -11., -11.].into_iter().enumerate() {
            c[i] = v
        }
    }
    p.salle(0.12, 0.5, 6500., false, h).spectre(c).fin(vol, 1.4)
}

// ── Le dogue : poitrine énorme, grondement, aboiement qui part du ventre ───
/// Tout tient entre 80 et 400 Hz ; un peu de souffle au-dessus pour les petits haut-parleurs.
const DOGUE: [f64; 9] = [-13., -6., -4., -5., -9., -13., -19., -26., -36.];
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
    let (d, vol): (f64, f64) = [(2.6, -29.), (0.7, -16.5), (0.6, -14.), (1.15, -11.), (0.9, -14.), (0.8, -22.), (1.9, -9.5), (2.4, -12.5)][g];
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
            // Morsure : sourde, lente ; il tient et secoue trois fois.
            p.ajoute(&machoire(2.1, h), 0.9).mono(pic(masse(0.6, 150., 52., 0.03, 0.24, 2.4, h), 1.), 1.);
            let secoue = |t: f64| bosse(t, 1.1, 0.05) * (0.45 + 0.55 * (t * 2. * std::f64::consts::PI / 0.27).cos().abs());
            p.pose(gorge(1.1, &|t| 68. + 14. * secoue(t), &secoue, &|t| [330. - 60. * t, 720. - 160. * t, 1500., 2500.], 1., 0.35, 3., h), 1., 0.02, 0.);
            p.large(h, 0.35, 0.10, |h| pic(forme(crate::coups::etoffe(0.9, 0.5, h), secoue), 1.));
        }
        4 => {
            // Blessé : un jappement rentré, puis il gronde quand même.
            p.mono(gorge(0.26, &|t| v * (300. - 520. * t), &|t| bosse(t, 0.26, 0.02), &|t| [480. - 500. * t, 1050. - 900. * t, 2200., 3000.], 0.35, 0.3, 2., h), 1.);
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
    p.salle(0.12, 0.5, 2600., false, h).spectre(DOGUE).fin(vol, 1.5)
}
pub fn bete(b: usize, g: usize, h: &mut Hasard) -> Stereo {
    if b == 0 { murene(g, h) } else { dogue(g, h) }
}

// ── L'ombre et le SHIFT ────────────────────────────────────────────────────
/// L'encre se décolle du mur : on l'entend 0,40 s avant qu'elle frappe, soit 24 images.
const ENCRE: f64 = 0.40;
pub fn encre(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.55);
    p.large(h, 1., 0., |h| {
        // Un souffle à l'envers : il gonfle puis s'arrête net.
        pic(forme(filtre(&bruit(ENCRE + 0.14, h), Bas, |t| 160. + 1700. * (t / ENCRE).powi(2), 1.3), |t| if t < ENCRE { (t / ENCRE).powi(3) } else { 0. }), 1.)
    });
    p.large(h, 0.4, 0., |h| pic(forme(eau(ENCRE + 0.14, |t| 40. + 700. * t, [160., 1100.], h), |t| (t / ENCRE).powi(2) * (1. - ((t - ENCRE + 0.01) / 0.03).clamp(0., 1.))), 1.));
    p.fin(-20., 1.3)
}
/// L'ombre touche : un coup sans claque, énorme et mat, comme une porte qu'on ferme sous l'eau.
pub fn ombre_touche(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.9);
    p.mono(pic(masse(0.8, 140., 38., 0.03, 0.30, 2.6, h), 1.1), 1.);
    p.large(h, 0.9, 0.003, |h| pic(chute(filtre(&bruit(0.8, h), Bas, |t| 220. + 2300. * (-t / 0.05).exp(), 0.9), 0.002, 0.22), 1.));
    p.large(h, 0.45, 0.01, |h| pic(crate::coups::gicle(0.6, 0.10, h), 1.)).mono(pic(claque(2, 0.6, h), 0.6), 1.);
    // Le corps du son est entre 200 et 800 Hz : il doit passer sur un téléphone.
    p.mono(pic(resonne(0.35, 0.006, &[[215., 0.09, 1.], [338., 0.075, 1.], [521., 0.05, 0.9], [790., 0.03, 0.6]], h), 0.9), 1.);
    p.spectre([-13., -10., -6., -5., -6., -10., -13., -16., -22.]).fin(-11.5, 2.)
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
