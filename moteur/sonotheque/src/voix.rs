//! Les combattants : efforts, douleurs, souffle. Aucun mot. Ilse, sèche et grave ; Bastien, las, qui parle du ventre.
//! Un effort vrai est d'abord de l'air qui force sur une gorge fermée ; la note n'y dure que quelques dixièmes.

use crate::outils::*;

pub const QUI: [&str; 2] = ["ilse", "bastien"];
pub const GESTES: [(&str, usize); 8] = [("effort", 6), ("gros-effort", 5), ("grand-coup", 3), ("douleur", 6), ("grosse-douleur", 4), ("ko", 3), ("souffle", 4), ("victoire", 2)];

struct Cri {
    d: f64,
    /// Hauteur au départ, au sommet et à la fin, en part de la voix.
    ton: [f64; 3],
    /// Ouverture de la bouche au départ et à la fin : 0 fermée, 1 grande ouverte.
    bouche: [f64; 2],
    monte: f64,
    voise: f64,
    air: f64,
    rauque: f64,
    vol: f64,
}
const FERMEE: [f64; 4] = [430., 1180., 2350., 3300.];
const OUVERTE: [f64; 4] = [780., 1320., 2600., 3500.];

fn crier(q: usize, c: &Cri, h: &mut Hasard) -> S {
    let (f, taille) = [(182., 1.13), (92., 0.93)][q];
    let (f, taille) = (f * h.entre(0.93, 1.07), taille * h.entre(0.98, 1.02));
    let (d, tremble) = (c.d * h.entre(0.88, 1.12), h.entre(17., 26.));
    let env = |t: f64| (t / c.monte).min(1.).powf(0.7) * (1. - ((t - c.monte) / (d - c.monte)).clamp(0., 1.)).powf(1.5);
    let ton = |t: f64| {
        let u = (t / d).min(1.);
        let k = if u < 0.22 { c.ton[0] + (c.ton[1] - c.ton[0]) * u / 0.22 } else { c.ton[1] + (c.ton[2] - c.ton[1]) * ((u - 0.22) / 0.78).powf(0.8) };
        // Une gorge qui force n'est jamais droite.
        f * k * (1. + 0.025 * (t * tremble * std::f64::consts::TAU).sin())
    };
    let bouche = |t: f64| {
        let o = c.bouche[0] + (c.bouche[1] - c.bouche[0]) * (t / d * 1.6).min(1.);
        std::array::from_fn(|i| (FERMEE[i] + (OUVERTE[i] - FERMEE[i]) * o) * taille)
    };
    // La poitrine se devine ; elle ne couvre pas la bouche.
    let voix = pic(sature(pic(Gorge { d, ton: &ton, force: &env, bouche: &bouche, rauque: c.rauque, souffle: 0.35 }.chanter(h), 1.), 1.5), 1.);
    let voix = pic(fixe(&fixe(&voix, Haut, 140., 0.6), Haut, 90., 0.7), 1.);
    // L'air part avant la note et finit après elle.
    let l = d + 0.10;
    let l2 = lent(l, 30., h);
    let x = bruit(l, h);
    let mut air = vide(l);
    for (k, g) in [(0, 0.7), (1, 1.), (2, 0.8), (3, 0.5)] {
        air = plus(air, &filtre(&x, Bande, |t| bouche(t)[k], 3.5), g)
    }
    air = plus(air, &fixe(&x, Bande, 5200., 0.7), 0.22);
    let air = forme(air, |t| (t / 0.012).min(1.) * (1. - ((t - 0.02) / (l - 0.02)).clamp(0., 1.)).powf(1.3));
    let air = pic(air.iter().zip(l2).map(|(a, l)| a * (0.75 + 0.3 * l)).collect(), 1.);
    let mut y = plus(vide(l + 0.05), &air, c.air);
    let o = n(0.022);
    y[o..].iter_mut().zip(&voix).for_each(|(y, v)| *y += v * c.voise as f32);
    y
}
/// Une respiration : l'air entre par la bouche, puis ressort plus grave.
fn respire(q: usize, d: f64, h: &mut Hasard) -> S {
    let k = [1.13, 0.86][q];
    let l = lent(d, 12., h);
    let x = bruit(d, h);
    let mut y = vide(d);
    let sort = |t: f64| t > d * 0.45;
    for (a, b, g) in [(900., 520., 0.8), (1900., 1150., 1.), (3300., 2300., 0.6)] {
        y = plus(y, &filtre(&x, Bande, |t| if sort(t) { b * k } else { a * k }, 2.6), g)
    }
    let e = |t: f64| {
        let u = t / d;
        if u < 0.4 { 0.7 * (u / 0.4 * std::f64::consts::PI).sin() } else if u < 0.47 { 0. } else { ((u - 0.47) / 0.53 * std::f64::consts::PI).sin().powf(0.7) * (1.35 - u * 0.6) }
    };
    pic(y.iter().zip(l).enumerate().map(|(i, (y, l))| y * (0.8 + 0.25 * l) * e(i as f64 / SR).max(0.) as f32).collect(), 1.)
}
pub fn voix(q: usize, g: usize, h: &mut Hasard) -> Stereo {
    let b = q == 1;
    let v = |ilse: f64, bastien: f64| if b { bastien } else { ilse };
    let mut p = Pile::neuve(2.4);
    let c = match g {
        // Un coup court : de l'air entre les dents, à peine de voix.
        0 => Cri { d: v(0.11, 0.17), ton: [1., 1.12, 0.8], bouche: [0.1, v(0.35, 0.25)], monte: 0.014, voise: v(0.45, 0.55), air: 1., rauque: v(0.2, 0.3), vol: -22. },
        1 => Cri { d: v(0.22, 0.32), ton: [1.05, v(1.4, 1.3), 0.8], bouche: [0.2, 0.75], monte: 0.022, voise: 1., air: 0.75, rauque: v(0.25, 0.35), vol: -18. },
        2 => Cri { d: v(0.62, 0.80), ton: [1.1, v(1.75, 1.6), 0.95], bouche: [0.35, 1.], monte: 0.06, voise: 1., air: 0.55, rauque: v(0.38, 0.45), vol: -14.5 },
        3 => Cri { d: v(0.15, 0.22), ton: [v(1.35, 1.25), 1.15, 0.72], bouche: [0.55, 0.1], monte: 0.008, voise: 0.8, air: 0.9, rauque: 0.3, vol: -20. },
        4 => Cri { d: v(0.36, 0.50), ton: [v(1.6, 1.5), 1.35, 0.7], bouche: [0.9, 0.25], monte: 0.010, voise: 1., air: 0.75, rauque: 0.42, vol: -16.5 },
        5 => Cri { d: v(0.85, 1.1), ton: [v(1.6, 1.45), 1.4, 0.55], bouche: [1., 0.15], monte: 0.02, voise: 1., air: 0.7, rauque: 0.45, vol: -15.5 },
        6 => {
            p.mono(respire(q, v(1.05, 1.5), h), 1.);
            return p.fin(-31., 1.);
        }
        // Victoire : elle lâche un souffle sec par le nez ; lui, un long râle de soulagement.
        _ => Cri { d: v(0.28, 1.0), ton: [v(1., 0.95), v(1.05, 1.05), v(0.75, 0.7)], bouche: [v(0.2, 0.5), v(0.4, 0.1)], monte: 0.05, voise: v(0.5, 0.7), air: 1., rauque: v(0.2, 0.35), vol: -20. },
    };
    p.mono(crier(q, &c, h), 1.);
    if g == 5 {
        p.pose(respire(q, 1., h), 0.35, c.d + 0.15, 0.);
    }
    p.salle(0.05, 0.25, 5000., false, h).fin(c.vol, 1.2)
}
