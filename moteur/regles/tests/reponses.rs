//! Chaque attaque a au moins deux réponses, partout sur le terrain. Les mêmes essais servent à l'exemple « preuves ».
#![allow(dead_code)]
#[path = "commun.rs"]
pub mod commun;
use Bouton::*;
use regles::*;

/// Une option : des touches (vers l'autre = Droite, écrites pour celui de gauche), et leur durée.
pub type Option_ = (&'static str, &'static [(&'static [Bouton], i32)]);
pub const ATTAQUES: [Option_; 15] = [
    ("esquive et contre", &[(&[Bas, Dash], 2), (&[], 9), (&[Lourd], 3)]),
    ("jab, série", &[(&[Leger], 40)]),
    ("jab puis prise", &[(&[Leger], 2), (&[], 17), (&[Leger, Lourd, Droite], 3)]),
    ("petit coup bas", &[(&[Bas, Leger], 2), (&[], 6), (&[Bas, Leger], 3), (&[], 8), (&[Lourd], 3)]),
    ("plongeant", &[(&[Droite, Lourd], 2), (&[], 24), (&[Leger], 30)]),
    ("prise", &[(&[Leger, Lourd, Droite], 3)]),
    ("coup de pied", &[(&[Lourd], 2)]),
    ("uppercut", &[(&[Bas, Lourd], 2)]),
    ("assaut", &[(&[Lourd, Special], 3)]),
    ("morsure puis bas", &[(&[Special], 3), (&[Droite], 6), (&[Bas, Leger], 2), (&[], 12), (&[Lourd], 2)]),
    ("morsure puis plongeant", &[(&[Special], 3), (&[], 1), (&[Droite, Lourd], 2), (&[], 24), (&[Leger], 20)]),
    ("morsure puis prise", &[(&[Special], 3), (&[], 3), (&[Leger, Lourd, Droite], 3)]),
    ("ordre propre", &[(&[Droite, Special], 3), (&[Droite], 10), (&[Lourd], 2)]),
    ("saut et pied", &[(&[Haut, Droite], 3), (&[], 16), (&[Lourd], 2), (&[], 14), (&[Leger], 30)]),
    ("attendre et punir", &[(&[Gauche], 26), (&[Leger], 30)]),
];
/// Garde, puis frappe dès que l'autre a fini sans avoir rien enchaîné : la seule défense qui regarde ce qui se passe.
pub const PUNIR: &str = "garde puis punit";
/// Une réponse est bonne si l'attaque ne rapporte presque rien : moins de 3 % de la vie.
pub const SEUIL: f64 = 30.;
pub const DEFENSES: [Option_; 14] = [
    (PUNIR, &[]),
    ("garde haute", &[(&[Gauche], 90)]),
    ("garde basse", &[(&[Gauche, Bas], 90)]),
    ("garde basse puis haute", &[(&[Gauche, Bas], 17), (&[Gauche], 70)]),
    ("jab", &[(&[Leger], 40)]),
    ("esquive et contre", &[(&[Bas, Dash], 2), (&[], 9), (&[Lourd], 3)]),
    ("esquive tardive", &[(&[Gauche], 13), (&[Bas, Dash], 2), (&[], 9), (&[Lourd], 3)]),
    ("saut arrière", &[(&[Haut, Gauche], 3), (&[], 30)]),
    ("saut avant et pied", &[(&[Haut, Droite], 3), (&[], 12), (&[Lourd], 2), (&[], 14), (&[Leger], 20)]),
    ("recul", &[(&[Gauche, Dash], 2), (&[], 14), (&[Lourd], 2)]),
    ("prise ou échappée", &[(&[Gauche], 4), (&[Leger, Lourd], 3), (&[Gauche], 60)]),
    ("échappée retardée", &[(&[Gauche], 24), (&[Leger, Lourd], 3), (&[Gauche], 60)]),
    ("assaut", &[(&[Lourd, Special], 3)]),
    ("uppercut", &[(&[Bas, Lourd], 2)]),
];
fn lire(o: &Option_, t: i32, miroir: bool) -> Commande {
    let mut c = Commande::default();
    let mut q = t;
    for (l, n) in o.1 {
        if q < *n {
            for b in *l {
                c.mettre(
                    match b {
                        Droite if miroir => Gauche,
                        Gauche if miroir => Droite,
                        b => *b,
                    },
                    true,
                )
            }
            break;
        }
        q -= n
    }
    c
}
/// Ce que gagne l'attaquant : dégâts donnés moins reçus, un croc comptant pour 40 points.
pub fn essai(d: &Duel, a: &Option_, b: &Option_) -> f64 {
    let mut d = d.clone();
    let vie = [d.c[0].vie, d.c[1].vie];
    let crocs = d.crocs[0];
    let (mut t, mut fin) = (0, 0);
    while fin < 100 {
        let c = lire(a, t, d.c[0].face < 0.);
        let mut v = lire(b, t, d.c[1].face < 0.);
        if b.0 == PUNIR {
            let (m, a) = (&d.c[0], &d.c[1]);
            let fini = m.coup.is_some_and(|n| m.touche && m.t >= d.camps[0].coups[n].debut + d.camps[0].coups[n].actif + 3);
            if fini && a.etat != Etat::Bloque || a.etat == Etat::Coup {
                v.leger = t % 4 < 2
            } else {
                v = Commande::default().avec(if a.face > 0. { Gauche } else { Droite }).avec(Bas)
            }
        }
        d.pas([c, v]);
        // Les scripts suivent le temps du combat, pas celui de l'arrêt sur image.
        if d.gel == 0 {
            t += 1;
            fin += 1
        }
    }
    let voyage: f64 = d.voyages.iter().map(|v| if v.vers == 0 { v.combien } else { 0. }).sum();
    (vie[1] - d.c[1].vie) - (vie[0] - d.c[0].vie) + 40. * (d.crocs[0] + voyage - crocs)
}
/// Où se joue l'échange : son nom, l'écart entre les corps, l'autre se relève, l'autre est contre le bord.
pub const SITUATIONS: [(&str, f64, bool, bool); 4] = [("de près", 0.95, false, false), ("à deux mètres", 1.9, false, false), ("au relevé", 0.95, true, false), ("au relevé, contre le bord", 0.9, true, true)];
pub fn situation(r: &Regles, ids: [&str; 2], ecart: f64, releve: bool, bord: bool) -> Duel {
    let mut d = commun::duel(r, ids[0], ids[1]);
    d.phase = Phase::Combat;
    d.c[1].x = if bord { d.physique.mur } else { 0.5 };
    d.c[0].x = d.c[1].x - ecart;
    if releve {
        // L'attaquant agit pendant que l'autre finit de se relever.
        d.c[1].etat = Etat::Releve;
        d.c[1].t = d.physique.releve - 5
    }
    d
}
#[test]
fn chaque_attaque_a_deux_reponses() {
    let r = commun::regles();
    for ids in [["bagarreuse", "boxeur"], ["boxeur", "bagarreuse"]] {
        for (titre, ecart, releve, bord) in SITUATIONS {
            let d = situation(&r, ids, ecart, releve, bord);
            for a in &ATTAQUES {
                let bonnes: Vec<_> = DEFENSES.iter().filter(|b| essai(&d, a, b) <= SEUIL).map(|b| b.0).collect();
                assert!(bonnes.len() >= 2, "{} attaque {titre} avec « {} » : réponses {bonnes:?}", ids[0], a.0)
            }
        }
    }
}
