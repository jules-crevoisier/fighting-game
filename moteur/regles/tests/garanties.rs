//! Ce que les règles promettent au joueur, vérifié sur des combats simulés.
mod commun;
use regles::*;

const PAIRES: [[&str; 2]; 3] = [["ilse", "bastien"], ["ilse", "ilse"], ["bastien", "bastien"]];
/// Joue un match entier entre deux ordinateurs, en regardant chaque image.
fn match_entier(r: &Regles, ids: [&str; 2], graine: u64, mut voir: impl FnMut(&Duel)) -> Duel {
    let mut d = commun::duel(r, ids[0], ids[1]);
    let mut o = [0, 1].map(|i| Ordinateur::avec_graine(i, 0.7, graine * 613 + i as u64 * 17 + 3));
    while d.phase != Phase::Fini {
        let c = [o[0].jouer(&d), o[1].jouer(&d)];
        d.pas(c);
        voir(&d);
        assert!(d.n < 60 * 60 * 6, "le match ne finit pas")
    }
    d
}
fn face_a_face(r: &Regles, id: &str) -> Duel {
    let mut d = commun::duel(r, id, "bastien");
    d.phase = Phase::Combat;
    d
}

#[test]
fn il_y_a_toujours_six_crocs() {
    let r = commun::regles();
    for ids in PAIRES {
        for g in 0..8 {
            match_entier(&r, ids, g, |d| {
                let n = d.crocs[0] + d.crocs[1] + d.voyages.iter().map(|v| v.combien).sum::<f64>();
                assert!((n - r.crocs.total).abs() < 1e-6 && d.crocs.iter().all(|c| *c > -1e-6), "{n} crocs : {:?}", d.crocs)
            });
        }
    }
}
#[test]
fn aucune_serie_ne_prend_la_moitie_de_la_vie() {
    let r = commun::regles();
    for ids in PAIRES {
        for g in 0..8 {
            let mut sans = [0; 2];
            match_entier(&r, ids, g, |d| {
                for i in 0..2 {
                    assert!(d.c[i].degats_combo <= 0.45 * r.physique.vie, "série de {}", d.c[i].degats_combo);
                    let pris = matches!(d.c[i].etat, Etat::Touche | Etat::Envol | Etat::Bloque | Etat::Tenu) && d.phase == Phase::Combat;
                    sans[i] = if pris { sans[i] + 1 } else { 0 };
                    assert!(sans[i] < 600, "dix secondes sans pouvoir agir")
                }
            });
        }
    }
}
#[test]
fn deux_matchs_identiques_donnent_le_meme_resultat() {
    let r = commun::regles();
    let suite = || {
        let mut v = vec![];
        match_entier(&r, PAIRES[0], 5, |d| v.push([d.c[0].x, d.c[1].x, d.c[0].vie, d.c[1].vie, d.crocs[0]].map(f64::to_bits)));
        v
    };
    assert!(suite() == suite())
}
#[test]
fn chaque_touche_repond_en_trois_images() {
    let r = commun::regles();
    use Bouton::*;
    for id in ["ilse", "bastien"] {
        for touches in [&[Leger][..], &[Lourd], &[Special], &[Dash], &[Haut], &[Bas, Leger], &[Bas, Lourd], &[Bas, Dash], &[Droite, Lourd], &[Leger, Lourd], &[Lourd, Special], &[Leger, Special]] {
            let mut d = face_a_face(&r, id);
            let c = touches.iter().fold(Commande::default(), |c, b| c.avec(*b));
            let repond = (1..=3).find(|_| {
                d.pas([c, Commande::default()]);
                d.c[0].etat != Etat::Libre && d.c[0].etat != Etat::Accroupi || d.ombres[0].etat != EtatOmbre::Repos || d.c[0].shift > 0
            });
            assert!(repond.is_some(), "{id} ne répond pas à {touches:?}")
        }
    }
}
#[test]
fn presque_aucun_appui_ne_se_perd() {
    let r = commun::regles();
    let (mut presses, mut perdus) = (0, 0);
    for ids in PAIRES {
        for g in 0..8 {
            for a in match_entier(&r, ids, g, |_| {}).appuis {
                presses += a.presses;
                perdus += a.perdus
            }
        }
    }
    assert!((perdus as f64) < 0.015 * presses as f64, "{perdus} appuis perdus sur {presses}")
}
/// Un débutant qui ne touche jamais au bouton d'ombre voit quand même sa bête mordre.
#[test]
fn la_bete_mord_au_bout_de_la_serie_simple() {
    let r = commun::regles();
    for id in ["ilse", "bastien"] {
        let mut d = face_a_face(&r, id);
        d.c[0].x = -0.3;
        d.c[1].x = 0.6;
        let mordu = (0..240).any(|_| {
            d.pas([Commande::default().avec(Bouton::Leger), Commande::default()]);
            d.faits.iter().any(|f| matches!(f, Fait::Morsure { par: 0, .. }))
        });
        assert!(mordu, "{id}")
    }
}
#[test]
fn deux_gardes_serrees_se_redonnent_de_l_air_et_tout_porte_a_cette_distance() {
    let r = commun::regles();
    use Bouton::*;
    let mut rates = vec![];
    for a in ["ilse", "bastien"] {
        for b in ["ilse", "bastien"] {
            for touches in [&[Leger][..], &[Lourd], &[Bas, Leger], &[Bas, Lourd], &[Droite, Lourd], &[Leger, Lourd]] {
                let mut d = commun::duel(&r, a, b);
                d.phase = Phase::Combat;
                (d.c[0].x, d.c[1].x) = (-r.physique.largeur / 2., r.physique.largeur / 2.);
                for _ in 0..30 {
                    d.pas([Commande::default(); 2])
                }
                let ecart = d.c[1].x - d.c[0].x;
                assert!((ecart - r.physique.aise).abs() < 0.01, "écart de {ecart}");
                for _ in 0..20 {
                    d.pas([Commande::default().avec(Droite), Commande::default()])
                }
                let ecart = d.c[1].x - d.c[0].x;
                assert!((ecart - r.physique.aise).abs() < 0.01, "en marchant sur lui, écart de {ecart}");
                d.pas([Commande::default(); 2]);
                let c = touches.iter().fold(Commande::default(), |c, b| c.avec(*b));
                let porte = (0..40).any(|n| {
                    d.pas([if n < 3 { c } else { Commande::default() }, Commande::default()]);
                    d.faits.iter().any(|f| matches!(f, Fait::Impact { par: 0, .. } | Fait::Saisie(0)))
                });
                if !porte {
                    rates.push(format!("{a} contre {b} : {touches:?}"))
                }
            }
        }
    }
    assert!(rates.is_empty(), "ne portent pas : {rates:#?}")
}
