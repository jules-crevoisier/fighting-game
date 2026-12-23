//! Fait s'affronter l'ordinateur contre lui-même et mesure ce que valent les règles.
//! `cargo run --release -p regles --example duels -- [matchs par affiche] [niveau 1] [niveau 2]`
#[path = "../tests/commun.rs"]
mod commun;
use regles::*;
use std::collections::BTreeMap;

#[derive(Default, Clone)]
struct Bilan {
    matchs: u32,
    gagnes: [u32; 2],
    durees: Vec<f64>,
    manches: Vec<f64>,
    temps: u32,
    bascules: u32,
    remontees: u32,
    actions: [BTreeMap<String, u32>; 2],
    series: Vec<f64>,
    max: f64,
    max_shift: f64,
    prison: Vec<i32>,
    appuis: Appuis,
    crocs: [f64; 2],
    images: f64,
    /// Après une dépense d'au moins deux crocs : qui prend le plus de vie dans les six secondes, et qui gagne la manche.
    depense: [u32; 3],
    avance: [u32; 2],
    zero: f64,
    six: f64,
}
fn jouer(r: &Regles, ids: [&str; 2], niv: [f64; 2], graine: u64, b: &mut Bilan) {
    // Un match sur deux, les côtés s'échangent : le premier de la liste reste compté en premier.
    let inverse = graine % 2 == 1;
    let k = |i: usize| if inverse { 1 - i } else { i };
    let mut d = commun::duel(r, ids[k(0)], ids[k(1)]);
    let mut o = [0, 1].map(|i| Ordinateur::avec_graine(i, niv[k(i)], graine * 977 + i as u64 * 31 + 5));
    let (mut meneur, mut bascule, mut debut, mut n) = (0i32, false, 0, 0);
    let mut prison = [0; 2];
    let mut avec_shift = [false; 2];
    let mut suivis: Vec<(usize, i32, [f64; 2])> = vec![];
    let mut pire = [0.0f64; 2];
    while d.phase != Phase::Fini && n < 60 * 400 {
        n += 1;
        let c = [o[0].jouer(&d), o[1].jouer(&d)];
        let avant = [d.c[0].degats_combo, d.c[1].degats_combo];
        let phase = d.phase;
        d.pas(c);
        if d.phase == Phase::Combat {
            b.images += 1.;
            let e = d.c[0].vie - d.c[1].vie;
            if e.abs() > 60. {
                let s = e.signum() as i32;
                if meneur != 0 && s != meneur {
                    bascule = true
                }
                meneur = s
            }
            for i in 0..2 {
                b.crocs[k(i)] += d.crocs[i];
                b.zero += (d.crocs[i] < 1.) as i32 as f64;
                b.six += (d.crocs[i] > 5.5) as i32 as f64;
                pire[i] = pire[i].max(d.c[1 - i].vie - d.c[i].vie);
                if d.c[i].shift > 0 {
                    avec_shift[i] = true
                }
                // Temps d'affilée sans pouvoir rien décider.
                if matches!(d.c[i].etat, Etat::Touche | Etat::Envol | Etat::Couche | Etat::Releve | Etat::Tenu) {
                    prison[i] += 1
                } else if prison[i] > 0 {
                    b.prison.push(prison[i]);
                    prison[i] = 0
                }
                if d.c[i].degats_combo == 0. && avant[i] > 0. {
                    fin_serie(b, avant[i], &mut avec_shift[i], d.c[i].shift > 0)
                }
            }
            suivis.retain(|(q, quand, vies)| {
                if n - quand < 360 {
                    return true;
                }
                let (moi, lui) = (vies[*q] - d.c[*q].vie, vies[1 - q] - d.c[1 - q].vie);
                b.depense[if (moi - lui).abs() < 30. { 2 } else { (moi > lui) as usize }] += 1;
                false
            });
        }
        for f in &d.faits {
            let mut dire = |i: usize, s: String| *b.actions[k(i)].entry(s).or_default() += 1;
            match *f {
                Fait::Elan { par, coup } => dire(par, coup.nom().into()),
                Fait::Ordre { par, ordre, .. } => dire(par, format!("ombre {ordre:?}").to_lowercase()),
                Fait::Saisie(i) => dire(i, "prise tenue".into()),
                Fait::Echappee => dire(0, "échappée".into()),
                Fait::Esquive(i) => dire(i, "esquive réussie".into()),
                Fait::GardeJuste(i) => dire(i, "garde juste".into()),
                Fait::Rupture(i) => dire(i, "rupture".into()),
                Fait::Volte(i) => dire(i, "volte".into()),
                Fait::Permutation { par, .. } => dire(par, "permutation".into()),
                Fait::Shift(i) => dire(i, "shift".into()),
                Fait::Blessure { par, .. } => dire(par, "bête blessée".into()),
                Fait::Contre(i) => dire(1 - i, "contre".into()),
                Fait::Punition(i) => dire(1 - i, "punition".into()),
                Fait::Blindage(i) => dire(i, "blindage".into()),
                Fait::FrappeJuste(i) => dire(i, "frappe juste".into()),
                Fait::Saut(i) | Fait::SuperSaut(i) => dire(i, "saut".into()),
                Fait::DoubleSaut(i) => dire(i, "double saut".into()),
                Fait::Dash(i) => dire(i, "dash".into()),
                _ => {}
            }
            if let Fait::Croc { vers, combien, .. } = *f
                && combien >= 1.9
            {
                suivis.push((1 - vers, n, [d.c[0].vie, d.c[1].vie]))
            }
            if *f == Fait::Temps {
                b.temps += 1
            }
            if *f == Fait::Combat {
                debut = n;
                meneur = 0;
                suivis.clear();
                pire = [0.; 2]
            }
        }
        if d.phase == Phase::Ko && phase == Phase::Combat {
            b.manches.push((n - debut) as f64 / 60.);
            if let Some(g) = d.gagnant {
                b.remontees += (pire[g] > 300.) as u32;
                let e = d.crocs[g] - d.crocs[1 - g];
                b.avance[(e > 0.) as usize] += 1;
                fin_serie(b, d.c[g].degats_combo, &mut avec_shift[g], false)
            }
            prison = [0; 2]
        }
    }
    b.matchs += 1;
    b.bascules += bascule as u32;
    let g = if d.c[0].manches > d.c[1].manches { 0 } else { 1 };
    b.gagnes[k(g)] += 1;
    b.durees.push(b.manches[b.manches.len() - (d.manche as usize).min(b.manches.len())..].iter().sum());
    for a in d.appuis {
        b.appuis.presses += a.presses;
        b.appuis.perdus += a.perdus;
        b.appuis.servis += a.servis;
        b.appuis.attente += a.attente;
        b.appuis.attente_max = b.appuis.attente_max.max(a.attente_max)
    }
}
fn fin_serie(b: &mut Bilan, degats: f64, shift: &mut bool, encore: bool) {
    b.series.push(degats);
    if *shift { b.max_shift = b.max_shift.max(degats) } else { b.max = b.max.max(degats) }
    *shift = encore
}
fn part<T: PartialOrd + Copy>(v: &mut [T], p: f64) -> T {
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    v[((v.len() - 1) as f64 * p) as usize]
}
fn joindre(mut a: Bilan, b: Bilan) -> Bilan {
    a.matchs += b.matchs;
    for i in 0..2 {
        a.gagnes[i] += b.gagnes[i];
        a.crocs[i] += b.crocs[i];
        a.avance[i] += b.avance[i];
        for (k, v) in &b.actions[i] {
            *a.actions[i].entry(k.clone()).or_default() += v
        }
    }
    a.durees.extend(b.durees);
    a.manches.extend(b.manches);
    a.series.extend(b.series);
    a.prison.extend(b.prison);
    a.temps += b.temps;
    a.bascules += b.bascules;
    a.remontees += b.remontees;
    a.max = a.max.max(b.max);
    a.max_shift = a.max_shift.max(b.max_shift);
    a.images += b.images;
    a.zero += b.zero;
    a.six += b.six;
    for i in 0..3 {
        a.depense[i] += b.depense[i]
    }
    a.appuis.presses += b.appuis.presses;
    a.appuis.perdus += b.appuis.perdus;
    a.appuis.servis += b.appuis.servis;
    a.appuis.attente += b.appuis.attente;
    a.appuis.attente_max = a.appuis.attente_max.max(b.appuis.attente_max);
    a
}
fn affiche(r: &Regles, ids: [&str; 2], niv: [f64; 2], nb: u64) -> Bilan {
    std::thread::scope(|s| {
        let l: Vec<_> = (0..4)
            .map(|q| {
                s.spawn(move || {
                    let mut b = Bilan::default();
                    for g in (q..nb).step_by(4) {
                        jouer(r, ids, niv, g, &mut b)
                    }
                    b
                })
            })
            .collect();
        l.into_iter().map(|h| h.join().unwrap()).reduce(joindre).unwrap()
    })
}
fn main() {
    let a: Vec<f64> = std::env::args().skip(1).map(|v| v.parse().unwrap()).collect();
    let nb = a.first().map_or(1000, |v| *v as u64);
    let r = commun::regles();
    let (x, y) = ("bagarreuse", "boxeur");
    let niveaux = if a.len() > 2 { vec![[a[1], a[2]]] } else { vec![[0.5, 0.5], [0.9, 0.9]] };
    for niv in niveaux {
        for ids in [[x, y], [x, x], [y, y]] {
            let mut b = affiche(&r, ids, niv, nb);
            let n = b.matchs as f64;
            let m = b.manches.len() as f64;
            println!("\n== {} contre {}, niveaux {:?} : {} matchs", ids[0], ids[1], niv, b.matchs);
            println!("victoires du premier : {:.1} %", 100. * b.gagnes[0] as f64 / n);
            println!("match (combat seul) : médiane {:.0} s, de {:.0} à {:.0} s (80 %) ; manche {:.1} s ; au temps {:.1} %",
                part(&mut b.durees, 0.5), part(&mut b.durees, 0.1), part(&mut b.durees, 0.9), part(&mut b.manches, 0.5), 100. * b.temps as f64 / m);
            println!("matchs où l'avantage change de camp : {:.0} % ; manches gagnées après 300 points de retard : {:.0} %", 100. * b.bascules as f64 / n, 100. * b.remontees as f64 / m);
            println!("série : médiane {:.0}, 90 % {:.0}, max {:.0}, max avec SHIFT {:.0} ; {:.1} ouvertures par manche", part(&mut b.series, 0.5), part(&mut b.series, 0.9), b.max, b.max_shift, b.series.len() as f64 / m);
            println!("sans contrôle d'affilée : médiane {}, 99 % {}, max {} images", part(&mut b.prison, 0.5), part(&mut b.prison, 0.99), part(&mut b.prison, 1.));
            let p = b.appuis;
            println!("boutons : {} pressés, {:.2} % perdus, attente moyenne {:.1} images, max {}", p.presses, 100. * p.perdus as f64 / p.presses as f64, p.attente as f64 / p.servis as f64, p.attente_max);
            println!("crocs : moyenne {:.2} / {:.2} ; moins d'un {:.0} % du temps, pleine mâchoire {:.0} % ; après une dépense de 2 ou plus : elle paie {}, elle coûte {}, nul {} ; le vainqueur a plus de crocs à la fin {:.0} %",
                b.crocs[0] / b.images, b.crocs[1] / b.images, 50. * b.zero / b.images, 50. * b.six / b.images, b.depense[0], b.depense[1], b.depense[2], 100. * b.avance[1] as f64 / (b.avance[0] + b.avance[1]) as f64);
            for i in 0..if ids[0] == ids[1] { 1 } else { 2 } {
                let mut l: Vec<_> = b.actions[i].iter().map(|(k, v)| (*v as f64 / m, k.clone())).collect();
                l.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap());
                println!("{} par manche : {}", ids[i], l.iter().map(|(v, k)| format!("{k} {v:.2}")).collect::<Vec<_>>().join(", "))
            }
        }
    }
}
