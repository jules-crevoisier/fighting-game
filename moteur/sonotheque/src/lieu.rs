//! L'Écluse : son écho, son eau, ses quais, son public. Et les corps qui bougent dessus.

use crate::coups::{FER, claque, etoffe, frotte, gicle};
use crate::outils::*;
use std::f64::consts::PI;

// ── L'écho : une fosse de pierre, ouverte en haut, fermée par une porte de fer ──
/// Réponse du lieu à un claquement. Le jeu la mêle à tous ses sons.
pub fn echo(h: &mut Hasard) -> Stereo {
    let d = 2.3;
    let mut o = [vide(d), vide(d)];
    for (k, c) in o.iter_mut().enumerate() {
        // Retours francs : la porte (8 m derrière), les deux quais (6 à 9 m), la dalle, puis les allers-retours entre les murs.
        for (t, g) in [(0.0125, 0.55), (0.021, 0.42), (0.029, 0.36), (0.047, 0.40), (0.058, 0.26), (0.094, 0.22), (0.105, 0.16), (0.141, 0.13), (0.188, 0.09), (0.235, 0.06)] {
            let i = ((t * h.entre(0.94, 1.07) + k as f64 * 0.0011) * SR) as usize;
            // Un mur de pierre éparpille le son : chaque retour est une petite grappe.
            for j in 0..90 {
                c[i + j] += (g * h.pm() * (-(j as f64) / 26.).exp()) as f32
            }
        }
        // La traîne : l'aigu meurt vite, le grave reste entre les murs.
        for (f, q, t, g) in [(140., 0.5, 2.1, 0.20), (420., 0.5, 1.7, 0.16), (1300., 0.5, 1.2, 0.12), (3800., 0.5, 0.65, 0.09), (8500., 0.6, 0.32, 0.05)] {
            let x = fixe(&bruit(d, h), Bande, f, q);
            let y = forme(x, |s| (s / 0.05).min(1.) * 10f64.powf(-s * 3. / t * 1.));
            *c = plus(std::mem::take(c), &y, g);
        }
        // La porte de fer vibre un peu.
        let e = pic(modes(&c.iter().take(n(d)).copied().collect::<S>(), &[[63., 0.9, 1.], [97., 0.7, 0.8], [151., 0.4, 0.4]]), 0.007);
        *c = plus(std::mem::take(c), &e, 1.);
        *c = fixe(c, Haut, 130., 0.6);
    }
    // Pleine échelle : le jeu ramène la réponse à une énergie de 1, son niveau se règle là-bas.
    let e = o.iter().flatten().fold(1e-9f32, |m, v| m.max(v.abs())) / 0.9;
    o.map(|c| c.into_iter().map(|v| v / e).collect())
}

// ── Voix d'hommes et de femmes, pour le public ─────────────────────────────

// ── Boucles : elles se referment sans couture ──────────────────────────────
fn plate(d: f64, h: &mut Hasard, f: impl Fn(&[f32]) -> S) -> S {
    // Bruit qui boucle : la fin est fondue dans le début.
    let e = 0.5;
    let x = f(&bruit(d + e, h));
    let (m, k) = (n(d), n(e));
    let mut y = x[..m].to_vec();
    for i in 0..k {
        let t = i as f32 / k as f32;
        y[i] = x[i] * t.sqrt() + x[m + i] * (1. - t).sqrt()
    }
    y
}
/// Le lieu au repos : la mer derrière la porte, l'air de la nuit, des gouttes, les chaînes, une bouée au loin.
pub fn nuit(h: &mut Hasard) -> Pile {
    let d = 48.;
    let mut p = Pile::neuve(d);
    for c in [-0.8, 0.8] {
        // La houle : elle respire en huit secondes, jamais tout à fait pareil.
        let x = plate(d, h, |x| fixe(x, Bas, 340., 0.6));
        let f = h.entre(0., 6.);
        p.boucle(&pic(forme(x, |t| 0.45 + 0.3 * (t * 2. * PI / 8. + f).sin() + 0.2 * (t * 2. * PI / 12. + f * 2.).sin()), 0.5), 1., 0., c);
        let x = plate(d, h, |x| fixe(&fixe(x, Haut, 700., 0.6), Bas, 4200., 0.6));
        p.boucle(&pic(forme(x, |t| 0.35 + 0.25 * (t * 2. * PI / 16. + f).sin()), 0.10), 1., 0., c);
    }
    // Gouttes de la porte : chacune a sa flaque, donc sa note, et sa cadence.
    for _ in 0..7 {
        let (f, r, c, g) = (h.ton(700., 2600.), h.entre(1.1, 4.7), h.pm() * 0.9, h.entre(0.25, 0.8));
        let nb = (d / r).round();
        for k in 0..nb as usize {
            let mut x = vide(0.12);
            note_pure(&mut x, 0.004, f * h.entre(0.93, 1.07), 0.35, 0.028, 0.8);
            note_pure(&mut x, 0.0, f * 2.7, 0., 0.004, 0.5);
            p.boucle(&x, g * h.entre(0.5, 1.), k as f64 * d / nb + h.pm() * 0.12, c);
        }
    }
    // Filet d'eau au pied de la porte.
    p.boucle(&pic(eau(d, |_| 90., [500., 3600.], h), 0.16), 1., 0., 0.35);
    // Barques qui tirent sur leurs amarres.
    for k in 0..6 {
        let (c, f) = (h.entre(14., 34.), h.entre(0.8, 1.3));
        let x = forme(grince(1.5, |t| c + 26. * (t * 3.1).sin(), &accorde(&[[210., 0.05, 1.], [395., 0.045, 0.9], [830., 0.03, 0.6], [1420., 0.02, 0.4]], f, 1.), h), |t| (PI * (t / 1.5).min(1.)).sin());
        p.boucle(&pic(x, 0.13), 1., k as f64 * 8. + h.entre(0., 5.), h.pm() * 0.9);
    }
    for k in 0..4 {
        p.boucle(&pic(chaine(0.9, 0.25, h), 0.10), 1., k as f64 * 12. + h.entre(0., 9.), h.pm() * 0.8);
    }
    // La bouée à cloche, là-bas, balancée par la houle.
    for t in [3.1, 4.0, 11.4, 19.2, 20.3, 27.7, 35.5, 36.2, 43.8] {
        let x = resonne(3., 0.002, &[[587., 1.2, 1.], [1174., 0.9, 0.5], [1398., 0.8, 0.55], [1761., 0.6, 0.4], [2470., 0.35, 0.25]], h);
        p.boucle(&pic(fixe(&x, Bas, 1900., 0.7), 0.075 * h.entre(0.6, 1.)), 1., t + h.pm() * 0.2, -0.6);
    }
    p.salle(0.35, 1.8, 3600., true, h).spectre([-6., -6., -8., -10., -12., -13., -15., -17., -23.]);
    p
}
/// L'eau qui entre : filets de la manche 2, puis cataracte de la manche 3.
pub fn entree_eau(fort: bool, h: &mut Hasard) -> Pile {
    let d = 24.;
    let mut p = Pile::neuve(d);
    for c in [-0.7, 0.7] {
        let x = eau(d, |_| if fort { 1500. } else { 420. }, if fort { [180., 2800.] } else { [420., 3800.] }, h);
        p.boucle(&pic(x, 0.7), 1., 0., c);
        let l = plate(d, h, |x| fixe(x, Bas, 5., 0.7));
        let x = plate(d, h, |x| fixe(&fixe(x, Haut, if fort { 90. } else { 500. }, 0.6), Bas, if fort { 2600. } else { 5200. }, 0.6));
        let l = pic(l, 1.);
        p.boucle(&pic(x.iter().zip(&l).map(|(x, l)| x * (0.75 + 0.25 * l)).collect(), if fort { 1. } else { 0.35 }), 1., 0., c);
    }
    p.salle(0.3, 1.5, 4500., true, h);
    p.spectre(if fort { [-9., -8., -8., -8., -9., -10., -12., -14., -19.] } else { [-26., -20., -14., -10., -8., -7., -8., -11., -16.] });
    p
}

// ── Le lieu réagit ─────────────────────────────────────────────────────────
pub fn chaine(d: f64, t: f64, h: &mut Hasard) -> S {
    let mut x = vide(d);
    let mut s = 0.;
    while s < d - 0.1 {
        let y = resonne(0.12, 0.001, &accorde(&[[1330., 0.022, 1.], [2270., 0.018, 0.9], [3710., 0.013, 0.7], [5900., 0.008, 0.5]], h.entre(0.75, 1.35), 1.), h);
        let (o, g) = ((s * SR) as usize, (h.entre(0.3, 1.) * (-s / t / 1.5).exp()) as f32);
        let k = pic(y, 1.);
        x[o..].iter_mut().zip(k).for_each(|(x, k)| *x += k * g);
        s += h.entre(0.012, 0.07) * (1. + s / t * 0.5)
    }
    x
}
/// La porte de l'écluse : des tonnes de fer et de chêne qui travaillent.
pub fn porte(gros: bool, h: &mut Hasard) -> Stereo {
    let d = if gros { 3.6 } else { 1.7 };
    let mut p = Pile::neuve(d + 0.4);
    let l = [[58., 0.35, 1.], [97., 0.30, 1.], [163., 0.22, 0.8], [271., 0.16, 0.7], [452., 0.10, 0.5], [760., 0.06, 0.35]];
    let (a, b) = (h.entre(9., 14.), h.entre(1.8, 2.8));
    for c in [-0.5, 0.5] {
        let x = grince(d, |t| a + 24. * (t * b).sin().powi(2), &accorde(&l, h.entre(0.95, 1.06), 1.), h);
        p.pose(pic(forme(x, |t| (PI * (t / d).min(1.)).sin().powf(0.7)), 0.8), 1., 0., c);
    }
    p.mono(pic(masse(d.min(1.4), 74., 34., 0.05, 0.5, 2.2, h), if gros { 1. } else { 0.5 }), 1.);
    p.large(h, 0.45, 0.08, |h| pic(eau(d, |t| if gros { 900. } else { 260. } * (-t / d * 1.6).exp(), [240., 3000.], h), 1.));
    if gros {
        // Elle lâche : rivets, puis l'eau.
        for k in 0..5 {
            p.pose(pic(resonne(0.6, 0.003, &accorde(&FER, h.entre(0.6, 1.1), 1.2), h), h.entre(0.4, 0.9)), 1., 0.9 + 0.13 * k as f64 + 0.05 * h.f(), h.pm() * 0.7);
        }
        p.large(h, 0.9, 1.4, |h| pic(forme(fixe(&bruit(2.4, h), Bas, 1700., 0.6), |t| (t / 0.35).min(1.) * (-(t - 0.35).max(0.) / 0.6).exp()), 1.));
    }
    p.salle(0.3, 1.8, 3400., false, h).fin(if gros { -11. } else { -17.5 }, 1.8)
}
/// Dernier K.O. : la porte s'arrache. Calé sur l'image, à 60 par seconde : le fer se déchire, le gond saute à 26, la tôle du milieu s'abat
/// à plat dans l'eau à 71 et retombe à 98, celle du bord pend par un coin et se balance, la vague touche le vainqueur vers 140.
pub fn rupture(h: &mut Hasard) -> Stereo {
    const GOND: f64 = 26. / 60.;
    const PLAT: f64 = 71. / 60.;
    const RETOMBE: f64 = 98. / 60.;
    const VAGUE: f64 = 140. / 60.;
    const BALANCE: f64 = 68. / 60.;
    let mut p = Pile::neuve(4.6);
    // Elle plie : le fer se déchire de plus en plus vite, les rivets lâchent.
    let monte = |t: f64| 0.2 + 0.8 * (t / GOND).min(1.).powi(2);
    p.large(h, 0.8, 0., |h| pic(forme(sature(fixe(&tole(GOND, 1.4, 0.05, |t| 45. + 260. * (t / GOND).powi(2), h), Haut, 260., 0.6), 3.), monte), 0.8));
    p.large(h, 0.6, 0., |h| pic(forme(grains(GOND, |t| 160. + 900. * (t / GOND).powi(2), [900., 6000.], [0.0006, 0.004], h), monte), 0.7));
    // Le gond : une détonation sèche.
    p.pose(pic(chute(bruit(0.12, h), 0.0003, 0.035), 1.), 1., GOND, 0.);
    p.pose(pic(masse(0.4, 190., 62., 0.02, 0.10, 2.4, h), 0.9), 1., GOND, 0.);
    p.pose(pic(tole(0.5, 1.2, 0.12, |t| if t < 0.006 { 4000. } else { 60. * (-t / 0.1).exp() }, h), 0.7), 1., GOND, 0.);
    // Elle bascule : l'air qu'elle pousse enfle jusqu'au choc.
    p.large(h, 0.30, GOND, |h| pic(siffle(PLAT - GOND, 0.03, 260., 1.2, 0.35, h), 1.));
    // Des tonnes à plat dans l'eau : la claque, le fer qui bat dessous, la gerbe qui monte puis retombe en pluie.
    for (t, g, f) in [(PLAT, 1., 0.75), (RETOMBE, 0.35, 1.05)] {
        p.pose(pic(masse(1., 98., 33., 0.05, 0.34, 2.6, h), 1.2 * g), 1., t, 0.);
        p.large(h, 1.1 * g, t, |h| pic(chute(fixe(&bruit(0.6, h), Bas, 3400., 0.6), 0.001, 0.13), 1.));
        p.large(h, 0.6 * g, t, |h| pic(tole(1.1, f, 0.20, |t| if t < 0.012 { 4000. } else { 160. * (-t / 0.2).exp() }, h), 0.9));
        p.large(h, 0.6 * g, t + 0.03, |h| pic(forme(fixe(&fixe(&bruit(1.5, h), Haut, 350., 0.6), Bas, 5200., 0.6), |t| (t / 0.12).min(1.) * (-(t - 0.12).max(0.) / 0.32).exp()), 1.));
        p.large(h, 0.5 * g, t + 0.25, |h| pic(eau(1.4, |t| 1500. * (-t / 0.5).exp(), [500., 4200.], h), 1.));
    }
    // L'autre tôle grince à chaque passage, surtout quand elle va vite : deux fois par balancement, amorti en deux secondes.
    let v = |t: f64| (2. * PI * t / BALANCE).sin().abs() * (-t / 0.9).exp() * (t / 0.1).min(1.);
    let fer = accorde(&[[214., 0.10, 0.7], [347., 0.09, 1.], [611., 0.07, 0.9], [1033., 0.05, 0.7], [1790., 0.03, 0.4]], h.entre(0.95, 1.05), 1.);
    p.pose(pic(forme(grince(2.9, |t| 14. + 70. * v(t), &fer, h), v), 0.55), 1., GOND + 0.12, 0.35);
    // La vague arrive aux bottes.
    p.large(h, 0.42, VAGUE - 0.55, |h| {
        let l = lent(2., 14., h);
        pic(forme(fixe(&bruit(2., h), Bande, 620., 0.45).into_iter().zip(l).map(|(a, l)| a * (0.55 + 0.45 * l)).collect(), |t| (t / 0.55).min(1.).powi(2) * (-(t - 0.55).max(0.) / 0.4).exp()), 1.)
    });
    p.salle(0.3, 1.7, 3800., false, h).spectre([-10., -8., -8., -8., -9., -9., -10., -12., -16.]).fin(-9.5, 2.)
}
/// Une grande tôle : des dizaines de résonances sans rapport entre elles, vite éteintes, que des chocs au hasard font battre. `chocs` : par seconde.
fn tole(d: f64, f: f64, tient: f64, chocs: impl Fn(f64) -> f64, h: &mut Hasard) -> S {
    let l: Vec<Mode> = (0..48).map(|k| {
        let u = (k as f64 + h.f()) / 48.;
        [70. * f * 90f64.powf(u), tient * (1. - 0.7 * u) * h.entre(0.6, 1.2), h.entre(0.5, 1.) * (1. - 0.5 * u)]
    }).collect();
    let e: S = (0..n(d)).map(|i| if h.f() < chocs(i as f64 / SR) / SR { h.pm() as f32 } else { 0. }).collect();
    modes(&e, &l)
}
/// L'eau que la porte retenait : elle jaillit, tombe en masse, et ne s'arrête plus avant la fin.
pub fn trombe(h: &mut Hasard) -> Stereo {
    let d = 9.;
    let mut p = Pile::neuve(d);
    let v = move |t: f64| (t / 0.35).min(1.).powf(1.5) * (1. - 0.45 * ((t - 0.6) / 2.5).clamp(0., 1.)) * ((d - 0.3 - t) / 2.5).clamp(0., 1.);
    p.large(h, 1., 0., |h| pic(forme(fixe(&fixe(&bruit(d - 0.2, h), Haut, 70., 0.6), Bas, 1500., 0.5), v), 1.));
    p.large(h, 0.7, 0., |h| {
        let l = lent(d - 0.2, 9., h);
        pic(forme(fixe(&bruit(d - 0.2, h), Bande, 900., 0.4).into_iter().zip(l).map(|(a, l)| a * (0.6 + 0.4 * l)).collect(), v), 1.)
    });
    p.large(h, 0.6, 0.1, |h| pic(forme(eau(d - 0.3, |_| 1600., [200., 3200.], h), v), 1.));
    p.salle(0.3, 1.6, 4200., false, h).spectre([-10., -8., -7., -8., -9., -10., -12., -15., -20.]).fin(-20., 1.4)
}
/// Corne de brume : une membrane énorme, très loin, et sa réponse sur l'autre rive.
pub fn corne(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(6.5);
    for (t, f, v, c) in [(0., 73.4, 1., -0.4), (2.5, 65.4, 0.5, 0.7)] {
        let x = Gorge {
            d: 2.4,
            ton: &|s| f * (1. - 0.05 * (-s / 0.12).exp() - 0.10 * ((s - 2.) / 0.4).clamp(0., 1.)),
            force: &|s| (s / 0.18).min(1.) * (1. - ((s - 1.9) / 0.5).clamp(0., 1.)),
            bouche: &|_| [220., 440., 740., 1150.],
            rauque: 0.06,
            souffle: 0.12,
        }
        .chanter(h);
        p.pose(pic(fixe(&x, Bas, 1300., 0.7), v), 1., t, c);
    }
    // La membrane est grave, mais c'est son pavillon, de 200 à 800 Hz, qu'on entend de loin.
    p.salle(0.9, 3.4, 1700., false, h).spectre([-20., -9., -5., -4., -8., -16., -28., -40., -50.]).fin(-24., 1.2)
}
/// Le faisceau du phare descend : trois secondes d'annonce, le mécanisme tourne, puis il passe.
pub fn phare(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(5.);
    let monte = |t: f64| if t < 3. { (t / 3.).powi(2) } else { (-(t - 3.) / 0.6).exp() };
    for k in 0..26 {
        let t = 3. * (1. - (1. - k as f64 / 26.).powf(1.4));
        p.pose(pic(resonne(0.1, 0.002, &[[620., 0.016, 1.], [1370., 0.011, 0.7], [2900., 0.006, 0.4]], h), 0.14 + 0.2 * k as f64 / 26.), 1., t, -0.8 + 1.6 * k as f64 / 26.);
    }
    p.large(h, 0.6, 0., |h| pic(forme(filtre(&bruit(4.8, h), Bande, |t| 130. + 420. * monte(t), 1.8), monte), 1.));
    p.pose(pic(fendu(1.6, 0.9, 110., 620., 0.7, 0.1, h), 0.9), 1., 2.2, 0.);
    p.salle(0.3, 1.6, 3000., false, h).fin(-21., 1.2)
}
/// La guirlande grésille en haut, très bas : des contacts qui crachent puis se calment.
pub fn fete(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(2.6);
    p.large(h, 0.6, 0., |h| pic(grains(2.2, |t| 110. * (-t / 0.8).exp(), [2500., 7500.], [0.0006, 0.003], h), 1.));
    p.salle(0.3, 1.2, 4200., false, h).fin(-34., 1.)
}

// ── Corps et sol ───────────────────────────────────────────────────────────
pub fn pas(poids: usize, course: bool, h: &mut Hasard) -> Stereo {
    let lourd = poids == 2;
    let k = [1.25, 1., 0.62][poids];
    let mut p = Pile::neuve(0.24);
    // Talon, puis pointe : deux contacts, sinon on entend un clic.
    p.mono(pic(resonne(0.1, 0.003, &[[170. * k, 0.022, 1.], [330. * k, 0.016, 0.8], [720. * k, 0.010, 0.5], [1500. * k, 0.006, 0.25]], h), 0.9), 1.);
    p.pose(pic(resonne(0.08, 0.003, &[[260. * k, 0.014, 0.8], [610. * k, 0.010, 0.7], [1900. * k, 0.006, 0.4]], h), if course { 0.6 } else { 0.4 }), 1., if course { 0.018 } else { 0.034 } + 0.008 * h.f(), 0.);
    p.mono(pic(masse(0.14, if lourd { 120. } else { 150. }, if lourd { 52. } else { 78. }, 0.01, if lourd { 0.09 } else { 0.045 }, 1.3, h), if lourd { 1. } else { 0.55 }), 1.);
    p.large(h, if lourd { 0.22 } else { 0.3 }, 0.008, |h| pic(frotte(0.14, if course { 0.045 } else { 0.03 }, h), 1.));
    p.fin(if course { -24. } else { -28. } + [-2., 0., 4.][poids], 1.)
}
/// L'eau sous le pied : dalle humide, flaque, eau aux chevilles.
pub fn eclabousse(eau_haute: usize, h: &mut Hasard) -> Stereo {
    let (d, t) = ([0.18, 0.3, 0.5][eau_haute], [0.022, 0.05, 0.10][eau_haute]);
    let mut p = Pile::neuve(d);
    p.large(h, 1., 0.004, |h| pic(gicle(d, t, h), 1.));
    if eau_haute == 2 {
        // La jambe repousse l'eau, puis l'eau retombe.
        p.large(h, 0.8, 0., |h| pic(forme(fixe(&bruit(0.4, h), Bande, 620., 0.7), |t| (t / 0.06).min(1.) * (-t / 0.09).exp()), 1.));
        p.large(h, 0.5, 0.12, |h| pic(eau(0.35, |t| 420. * (-t / 0.12).exp(), [350., 2600.], h), 1.));
    }
    p.fin([-30., -25., -21.][eau_haute], 1.)
}
/// Un corps entier dans l'eau.
pub fn plouf(eau_haute: usize, h: &mut Hasard) -> Stereo {
    let k = eau_haute as f64;
    let mut p = Pile::neuve(0.6 + 0.7 * k);
    p.large(h, 1., 0., |h| pic(gicle(0.5 + 0.4 * k, 0.08 + 0.09 * k, h), 1.));
    if eau_haute > 0 {
        p.mono(pic(chute(filtre(&bruit(0.5, h), Bas, |t| 1300. * (-t / 0.1).exp() + 160., 0.9), 0.004, 0.14), 0.9), 1.);
        p.large(h, 0.6, 0.18, |h| pic(eau(0.4 + 0.6 * k, |t| 700. * (-t / 0.3).exp(), [280., 2800.], h), 1.));
    }
    p.fin(-19. + 3. * k, 1.2)
}
pub fn dash(arriere: bool, h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.42);
    p.large(h, 0.9, 0.01, |h| pic(fendu(0.36, if arriere { 0.09 } else { 0.075 }, 260., if arriere { 1250. } else { 1800. }, 0.9, 0.45, h), 1.));
    p.mono(pic(masse(0.12, 150., 70., 0.012, 0.05, 1.5, h), 0.7), 1.).large(h, 0.5, 0., |h| pic(frotte(0.2, if arriere { 0.10 } else { 0.06 }, h), 1.));
    p.fin(-20.5, 1.)
}
pub fn dash_air(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.42);
    p.large(h, 1., 0., |h| pic(fendu(0.36, 0.05, 500., 3100., 1.1, 0.25, h), 1.)).mono(pic(chute(fixe(&bruit(0.12, h), Bas, 480., 0.8), 0.002, 0.05), 0.8), 1.);
    p.fin(-19.5, 1.)
}
pub fn saut(fort: f64, h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.4 + 0.35 * fort);
    p.mono(pic(masse(0.18, 150., 62., 0.014, 0.06 + 0.07 * fort, 1.5, h), 0.8), 1.);
    p.large(h, 0.8, 0.012, |h| pic(fendu(0.3 + 0.25 * fort, 0.07 + 0.03 * fort, 220., 1200. + 900. * fort, 0.8, 0.6, h), 1.)).large(h, 0.4, 0., |h| pic(frotte(0.12, 0.04, h), 1.));
    if fort > 0.5 {
        p.large(h, 0.9, 0., |h| pic(chute(filtre(&bruit(0.5, h), Bas, |t| 200. + 2600. * (-t / 0.06).exp(), 0.7), 0.002, 0.18), 1.));
        p.large(h, 0.25, 0.03, |h| pic(grains(0.5, |t| 420. * (-t / 0.1).exp(), [500., 3500.], [0.002, 0.01], h), 1.));
    }
    p.fin(-22. + 6. * fort, 1.)
}
pub fn saut_air(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.36);
    p.mono(pic(masse(0.16, 320., 120., 0.02, 0.05, 1.2, h), 0.6), 1.);
    p.large(h, 1., 0., |h| pic(chute(filtre(&bruit(0.3, h), Bande, |t| 700. + 2400. * (t / 0.07).min(1.), 0.9), 0.004, 0.09), 1.));
    p.fin(-20.5, 1.)
}
pub fn reprise(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.42);
    p.large(h, 0.8, 0., |h| pic(fendu(0.3, 0.09, 420., 2700., 1., 0.7, h), 1.));
    p.pose(pic(chute(fixe(&bruit(0.1, h), Bande, 1500., 0.8), 0.0006, 0.022), 0.7), 1., 0.09, 0.).pose(pic(masse(0.14, 300., 130., 0.015, 0.045, 1.2, h), 0.5), 1., 0.09, 0.);
    p.fin(-19., 1.)
}
pub fn reception(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.34);
    for (t, v, c) in [(0., 1., -0.25), (0.021 + 0.01 * h.f(), 0.75, 0.25)] {
        p.pose(pic(resonne(0.12, 0.004, &[[125., 0.035, 1.], [240., 0.026, 0.8], [520., 0.016, 0.5]], h), v), 1., t, c);
    }
    p.mono(pic(masse(0.2, 130., 55., 0.014, 0.08, 1.5, h), 0.9), 1.).large(h, 0.35, 0.01, |h| pic(frotte(0.18, 0.05, h), 1.)).mono(pic(etoffe(0.25, 0.10, h), 0.22), 1.);
    p.fin(-20., 1.)
}
/// Corps qui tombe : épaule, bassin, puis jambes.
pub fn tombe(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.95);
    for (t, v, k, c) in [(0., 1., 1., -0.2), (0.058, 0.8, 0.85, 0.15), (0.135, 0.42, 1.4, 0.35), (0.19, 0.25, 1.7, -0.3)] {
        let r = t + if t > 0. { h.f() * 0.012 } else { 0. };
        p.pose(pic(resonne(0.22, 0.009, &[[92. * k, 0.06, 1.], [160. * k, 0.05, 0.9], [285. * k, 0.034, 0.6], [540. * k, 0.02, 0.35]], h), v), 1., r, c);
        p.pose(pic(fixe(&chute(bruit(0.08, h), 0.0005, 0.018), Bande, 1300., 0.7), v * 0.4), 1., r, c);
    }
    p.mono(pic(masse(0.45, 118., 42., 0.022, 0.19, 2., h), 1.1), 1.);
    p.large(h, 0.32, 0.03, |h| pic(frotte(0.6, 0.22, h), 1.)).large(h, 0.24, 0.01, |h| pic(etoffe(0.5, 0.22, h), 1.));
    p.salle(0.1, 0.3, 5200., false, h).spectre([-8., -7., -8., -9., -11., -12., -14., -17., -23.]).fin(-13.5, 1.5)
}
pub fn marteau(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(1.9);
    p.mono(pic(masse(1.3, 135., 34., 0.045, 0.5, 2.8, h), 1.1), 1.).mono(pic(chute(fixe(&bruit(0.3, h), Bande, 650., 0.5), 0.0004, 0.05), 1.), 1.);
    p.mono(pic(resonne(0.5, 0.02, &[[84., 0.14, 1.], [147., 0.12, 1.], [263., 0.08, 0.7], [431., 0.05, 0.5]], h), 0.9), 1.);
    p.large(h, 0.8, 0., |h| pic(chute(filtre(&bruit(1.5, h), Bas, |t| 130. + 3000. * (-t / 0.09).exp(), 0.6), 0.002, 0.42), 1.));
    p.large(h, 0.6, 0.03, |h| pic(grains(1.7, |t| 760. * (-t / 0.33).exp(), [160., 3200.], [0.002, 0.016], h), 1.));
    p.large(h, 0.3, 0.12, |h| pic(grains(1.7, |t| 90. * (-t / 0.6).exp(), [420., 1500.], [0.008, 0.03], h), 1.));
    p.salle(0.12, 0.5, 5200., false, h).spectre([-7.5, -7., -8., -9., -9., -10., -11., -14., -19.]).fin(-9.8, 2.)
}
/// Dos contre la porte de fer et de chêne.
pub fn mur(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(1.6);
    p.mono(pic(resonne(0.3, 0.008, &[[108., 0.07, 1.], [187., 0.055, 0.9], [322., 0.04, 0.6], [610., 0.022, 0.4]], h), 1.), 1.);
    p.mono(pic(fixe(&chute(bruit(0.1, h), 0.0004, 0.022), Bande, 1500., 0.7), 0.7), 1.).mono(pic(masse(0.6, 135., 44., 0.02, 0.2, 2., h), 1.), 1.);
    p.large(h, 0.55, 0.004, |h| pic(resonne(1.3, 0.012, &[[71., 0.5, 1.], [118., 0.4, 0.9], [203., 0.28, 0.7], [347., 0.16, 0.5], [590., 0.09, 0.3]], h), 1.));
    p.large(h, 0.3, 0.05, |h| pic(chaine(0.7, 0.16, h), 1.)).large(h, 0.3, 0.06, |h| pic(gicle(0.8, 0.14, h), 1.));
    p.salle(0.14, 0.6, 4500., false, h).fin(-12., 1.7)
}
pub fn releve(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(0.42);
    p.large(h, 1., 0., |h| pic(etoffe(0.36, 0.2, h), 1.)).large(h, 0.5, 0.09, |h| pic(frotte(0.2, 0.05, h), 1.));
    p.fin(-28., 1.)
}
/// Caisse, bouée, filet : un objet du décor bousculé.
pub fn objet(h: &mut Hasard) -> Stereo {
    let mut p = Pile::neuve(1.);
    for k in 0..4 {
        let l = accorde(&[[165., 0.05, 1.], [318., 0.045, 0.9], [540., 0.035, 0.8], [1120., 0.02, 0.5]], h.entre(0.85, 1.3), 1.);
        p.pose(pic(resonne(0.2, 0.004, &l, h), 0.9 * 0.7f64.powi(k)), 1., 0.13 * k as f64 * h.entre(0.8, 1.2), h.pm() * 0.4);
    }
    p.large(h, 0.3, 0.05, |h| pic(chaine(0.6, 0.2, h), 1.)).mono(pic(claque(0, 0.3, h), 0.3), 1.);
    p.fin(-20., 1.2)
}
