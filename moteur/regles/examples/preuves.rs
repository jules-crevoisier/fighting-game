//! Trois preuves : chaque attaque a plusieurs réponses, un croc de plus vaut vraiment quelque chose, les niveaux se suivent.
//! `cargo run --release -p regles --example preuves`
#[path = "../tests/reponses.rs"]
mod reponses;
use Bouton::*;
use regles::*;
use reponses::*;

/// Équilibre du jeu en matrice, par essais répétés : la part de chaque choix quand personne ne peut mieux faire.
fn equilibre(m: &[Vec<f64>]) -> (Vec<f64>, Vec<f64>, f64) {
    let (n, k) = (m.len(), m[0].len());
    let (mut x, mut y) = (vec![0.; n], vec![0.; k]);
    let (mut sx, mut sy) = (vec![0.; n], vec![0.; k]);
    let tours = 60000;
    let (mut i, mut j) = (0, 0);
    for _ in 0..tours {
        x[i] += 1.;
        y[j] += 1.;
        for q in 0..n {
            sx[q] += m[q][j]
        }
        for q in 0..k {
            sy[q] += m[i][q]
        }
        i = (0..n).max_by(|a, b| sx[*a].total_cmp(&sx[*b])).unwrap();
        j = (0..k).min_by(|a, b| sy[*a].total_cmp(&sy[*b])).unwrap()
    }
    x.iter_mut().chain(&mut y).for_each(|v| *v /= tours as f64);
    let v = (0..n).map(|q| x[q] * (0..k).map(|r| m[q][r] * y[r]).sum::<f64>()).sum();
    (x, y, v)
}
fn matrices(r: &Regles, detail: bool) {
    for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
        for (titre, ecart, releve, bord) in SITUATIONS {
            let d = situation(r, ids, ecart, releve, bord);
            let m: Vec<Vec<f64>> = ATTAQUES.iter().map(|a| DEFENSES.iter().map(|b| essai(&d, a, b)).collect()).collect();
            println!("\n{} attaque {} {titre}", ids[0], ids[1]);
            for (a, l) in ATTAQUES.iter().zip(&m) {
                let bonnes: Vec<_> = DEFENSES.iter().zip(l).filter(|(_, v)| **v <= SEUIL).map(|(b, _)| b.0).collect();
                let alerte = if bonnes.len() < 2 { "  <<< MOINS DE DEUX RÉPONSES" } else { "" };
                if detail {
                    println!("  {:24} {}  | {} réponses{alerte}", a.0, l.iter().map(|v| format!("{v:5.0}")).collect::<String>(), bonnes.len())
                } else if !alerte.is_empty() {
                    println!("  {}{alerte} : {bonnes:?}", a.0)
                }
            }
            for (j, b) in DEFENSES.iter().enumerate() {
                if m.iter().filter(|l| l[j] > 0.).count() < 2 {
                    println!("  défense « {} » battue par moins de deux attaques <<<", b.0)
                }
            }
            let (x, y, v) = equilibre(&m);
            let dire = |l: &[Option_], x: &[f64]| {
                let mut q: Vec<_> = l.iter().zip(x).filter(|(_, p)| **p > 0.03).collect();
                q.sort_by(|a, b| b.1.total_cmp(a.1));
                q.iter().map(|(o, p)| format!("{} {:.0} %", o.0, 100. * *p)).collect::<Vec<_>>().join(", ")
            };
            println!("  équilibre : {v:+.0} pour l'attaquant. Attaque : {}. Défense : {}", dire(&ATTAQUES, &x), dire(&DEFENSES, &y))
        }
    }
}
/// Fait finir une manche depuis cette situation, et rend la part gagnée par le premier.
fn finir(r: &Regles, ids: [&str; 2], niv: [f64; 2], nb: u64, preparer: impl Fn(&mut Duel) + Sync) -> f64 {
    let p = &preparer;
    let n: f64 = std::thread::scope(|s| {
        let l: Vec<_> = (0..4)
            .map(|q| {
                s.spawn(move || {
                    let mut g = 0.;
                    for k in (q..nb).step_by(4) {
                        let mut d = commun::duel(r, ids[0], ids[1]);
                        let mut o = [0, 1].map(|i| Ordinateur::avec_graine(i, niv[i], k * 613 + i as u64 * 17 + 3));
                        while d.phase != Phase::Combat {
                            d.pas(Default::default())
                        }
                        p(&mut d);
                        while d.phase == Phase::Combat {
                            let c = [o[0].jouer(&d), o[1].jouer(&d)];
                            d.pas(c)
                        }
                        g += match d.gagnant {
                            Some(0) => 1.,
                            None => 0.5,
                            _ => 0.,
                        }
                    }
                    g
                })
            })
            .collect();
        l.into_iter().map(|h| h.join().unwrap()).sum()
    });
    100. * n / nb as f64
}
/// Écart de dégâts après dix secondes, en moyenne, depuis un début de manche avec ce partage de crocs.
fn avance(r: &Regles, ids: [&str; 2], crocs: f64) -> f64 {
    let nb = 3000;
    let mut s = 0.;
    for k in 0..nb {
        let mut d = commun::duel(r, ids[0], ids[1]);
        let mut o = [0, 1].map(|i| Ordinateur::avec_graine(i, 0.7, k * 613 + i as u64 * 17 + 3));
        while d.phase != Phase::Combat {
            d.pas(Default::default())
        }
        d.crocs = [crocs, 6. - crocs];
        for _ in 0..600 {
            let c = [o[0].jouer(&d), o[1].jouer(&d)];
            d.pas(c)
        }
        s += d.c[0].vie - d.c[1].vie
    }
    s / nb as f64
}
fn main() {
    let r = commun::regles();
    let a: Vec<String> = std::env::args().skip(1).collect();
    let veut = |s: &str| a.is_empty() || a.iter().any(|x| x == s);
    if veut("reponses") {
        matrices(&r, a.iter().any(|x| x == "detail"))
    }
    if veut("crocs") {
        println!("\nCe que vaut un croc : manches gagnées par le premier selon ses crocs au départ (vies égales, niveau 0,7)");
        for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
            let l: Vec<_> = (0..=6).map(|k| format!("{k} crocs {:.0} %", finir(&r, ids, [0.7; 2], 2000, |d| d.crocs = [k as f64, 6. - k as f64]))).collect();
            println!("  {} : {}", ids[0], l.join(", "))
        }
        println!("Dégâts d'avance pris en dix secondes, selon les crocs au départ :");
        for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
            let l: Vec<_> = (0..=6).map(|k| format!("{k} crocs {:+.0}", avance(&r, ids, k as f64))).collect();
            println!("  {} : {}", ids[0], l.join(", "))
        }
        println!("Mené de 400 points de vie, avec 1, 3 ou 5 crocs :");
        for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
            let l: Vec<_> = [1, 3, 5].map(|k| {
                format!("{k} crocs {:.0} %", finir(&r, ids, [0.7; 2], 2000, |d| {
                    d.crocs = [k as f64, 6. - k as f64];
                    d.c[0].vie = 600.
                }))
            }).into();
            println!("  {} : {}", ids[0], l.join(", "))
        }
    }
    if veut("shift") {
        println!("\nDéclencher le SHIFT tout de suite, à vies et crocs égaux :");
        for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
            let l = [false, true].map(|oui| {
                finir(&r, ids, [0.7; 2], 2000, |d| {
                    for _ in 0..if oui { 3 } else { 0 } {
                        d.pas([Commande::default().avec(Leger).avec(Special), Commande::default()])
                    }
                })
            });
            println!("  {} : sans {:.0} %, avec {:.0} %", ids[0], l[0], l[1])
        }
    }
    if veut("niveaux") {
        println!("\nManches gagnées par le niveau de gauche contre celui du haut");
        let l = [0.1, 0.3, 0.5, 0.7, 0.9];
        println!("       {}", l.map(|v| format!("{v:6.1}")).join(""));
        for a in l {
            println!("  {a:.1}  {}", l.map(|b| format!("{:5.0}%", (finir(&r, ["bagarreuse", "boxeur"], [a, b], 600, |_| {}) + finir(&r, ["boxeur", "bagarreuse"], [a, b], 600, |_| {})) / 2.)).join(""))
        }
    }
}
