//! Cherche les pires séries et les pires pressions que les règles permettent : des millions d'essais, en gardant les meilleurs.
//! L'adversaire ne fait rien (série) ou garde sans bouger (pression). `cargo run --release -p regles --example recherche`
#[path = "../tests/commun.rs"]
mod commun;
use regles::*;

#[derive(Clone)]
struct Piste {
    d: Duel,
    notes: Vec<(i32, &'static str)>,
    valeur: f64,
    fini: bool,
    n: i32,
}
const GESTES: [(&str, &[Bouton], bool); 17] = [
    ("J", &[Bouton::Leger], false),
    ("K", &[Bouton::Lourd], false),
    ("L", &[Bouton::Special], false),
    ("bas+J", &[Bouton::Bas, Bouton::Leger], false),
    ("bas+K", &[Bouton::Bas, Bouton::Lourd], false),
    ("bas+L", &[Bouton::Bas, Bouton::Special], false),
    ("av+K", &[Bouton::Lourd], true),
    ("av+L", &[Bouton::Special], true),
    ("av+dash", &[Bouton::Dash], true),
    ("haut", &[Bouton::Haut], false),
    ("haut+av", &[Bouton::Haut], true),
    ("K+L", &[Bouton::Lourd, Bouton::Special], false),
    ("J+L", &[Bouton::Leger, Bouton::Special], false),
    ("J+K", &[Bouton::Leger, Bouton::Lourd], false),
    ("attendre", &[], false),
    ("avancer", &[], true),
    ("bas+dash", &[Bouton::Bas, Bouton::Dash], false),
];
fn suivre(p: &Piste, g: usize, attente: i32, garde: bool, shift: bool) -> Option<Piste> {
    let (nom, boutons, avant) = GESTES[g];
    if !shift && nom == "J+L" {
        return None;
    }
    let mut q = p.clone();
    q.notes.push((attente, nom));
    for k in 0..attente + 3 {
        if q.fini {
            break;
        }
        let mut c = Commande::default();
        if k >= attente {
            for b in boutons {
                c.mettre(*b, true)
            }
            if avant {
                c.mettre(if q.d.c[0].face > 0. { Bouton::Droite } else { Bouton::Gauche }, true)
            }
        }
        avancer(&mut q, c, garde)
    }
    Some(q)
}
fn avancer(q: &mut Piste, c: Commande, garde: bool) {
    let mut v = Commande::default();
    if garde {
        v.mettre(if q.d.c[1].face > 0. { Bouton::Gauche } else { Bouton::Droite }, true)
    }
    let combo = q.d.c[0].degats_combo;
    q.d.pas([c, v]);
    q.n += 1;
    let a = &q.d.c[1];
    if garde {
        q.valeur = q.n as f64;
        q.fini = a.etat != Etat::Bloque || q.n > 900
    } else {
        q.valeur = q.valeur.max(q.d.c[0].degats_combo);
        q.fini = q.d.c[0].degats_combo < combo || !matches!(a.etat, Etat::Touche | Etat::Envol | Etat::Tenu) || q.n > 1200
    }
}
fn chercher(r: &Regles, ids: [&str; 2], garde: bool, shift: bool, crocs: f64, bord: bool, plein: bool) -> Piste {
    let largeur = 260;
    let mut meilleur: Option<Piste> = None;
    let mut l = vec![];
    // Chaque série part d'un premier coup au contact.
    for g in [0, 1, 3, 4, 6, 7, 11] {
        let mut d = commun::duel(r, ids[0], ids[1]);
        d.phase = Phase::Combat;
        d.physique.vie = 100000.;
        d.c[1].vie = 100000.;
        d.crocs = [crocs, 6. - crocs];
        if shift {
            d.c[0].shift = d.reglage_shift.duree_pleine
        }
        if plein {
            d.c[0].crans = d.camps[0].bete.crans
        }
        let x = if bord { d.physique.mur - 0.1 } else { 0.5 };
        d.c[1].x = x;
        d.c[0].x = x - 0.95;
        let mut p = Piste { d, notes: vec![], valeur: 0., fini: false, n: 0 };
        let (nom, boutons, avant) = GESTES[g];
        p.notes.push((0, nom));
        for k in 0..60 {
            let mut c = Commande::default();
            if k < 3 {
                for b in boutons {
                    c.mettre(*b, true)
                }
                c.droite |= avant
            }
            let mut v = Commande::default();
            v.droite = garde;
            p.d.pas([c, v]);
            if matches!(p.d.c[1].etat, Etat::Touche | Etat::Envol | Etat::Bloque) {
                p.valeur = p.d.c[0].degats_combo;
                l.push(p);
                break;
            }
        }
    }
    for _ in 0..40 {
        let suivants: Vec<Piste> = std::thread::scope(|s| {
            let t: Vec<_> = l
                .chunks(l.len().div_ceil(4).max(1))
                .map(|c| {
                    s.spawn(move || {
                        let mut v = vec![];
                        for p in c {
                            for g in 0..GESTES.len() {
                                for a in [0, 3, 7, 12, 20] {
                                    v.extend(suivre(p, g, a, garde, shift))
                                }
                            }
                        }
                        v
                    })
                })
                .collect();
            t.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        for p in &suivants {
            if meilleur.as_ref().is_none_or(|m| p.valeur > m.valeur) {
                meilleur = Some(p.clone())
            }
        }
        // Diversité : au plus quelques pistes par situation proche.
        let mut v: Vec<Piste> = suivants.into_iter().filter(|p| !p.fini).collect();
        v.sort_by(|a, b| (b.valeur + b.d.c[1].reste as f64 * 0.5).total_cmp(&(a.valeur + a.d.c[1].reste as f64 * 0.5)));
        let mut vus = std::collections::HashMap::new();
        v.retain(|p| {
            let k = (p.d.c[0].etat as u8, p.d.c[0].coup, p.d.c[1].etat as u8, p.d.c[0].combo, p.d.ombres[0].etat as u8, (p.d.c[1].y * 2.) as i32);
            let n = vus.entry(k).or_insert(0);
            *n += 1;
            *n <= 6
        });
        v.truncate(largeur);
        if v.is_empty() {
            break;
        }
        l = v
    }
    meilleur.unwrap()
}
fn main() {
    let r = commun::regles();
    for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
        for (titre, garde, shift, crocs, bord, plein) in [
            ("série, trois crocs, au centre", false, false, 3., false, false),
            ("série, six crocs, crans pleins, au bord", false, false, 6., true, true),
            ("série avec SHIFT, six crocs, au bord", false, true, 6., true, true),
            ("pression en garde, six crocs, au bord", true, true, 6., true, false),
        ] {
            let p = chercher(&r, ids, garde, shift, crocs, bord, plein);
            let l: Vec<String> = p.notes.iter().map(|(a, n)| if *a > 0 { format!("({a}) {n}") } else { n.to_string() }).collect();
            println!("{} · {titre} : {:.0} {}, {} coups, {:.1} s{} : {}", ids[0], p.valeur, if garde { "images" } else { "dégâts" }, p.d.c[0].combo.max(p.d.c[1].recu.is_some() as i32),
                p.n as f64 / 60., if p.fini { "" } else { " (PAS FINIE)" }, l.join(" "))
        }
    }
}
