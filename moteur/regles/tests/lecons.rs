//! Chaque leçon de l'école se réussit, avec les deux combattants, quand le jeu la montre lui-même.
mod commun;
use regles::*;

#[test]
fn chaque_lecon_se_reussit() {
    let r = commun::regles();
    for ids in [
        ["ilse", "bastien"],
        ["bastien", "ilse"],
        ["ilse", "ilse"],
        ["bastien", "bastien"],
    ] {
        for (i, l) in LECONS.iter().enumerate() {
            let mut d = Duel::nouveau(
                &r,
                [
                    commun::camp(&r, ids[0], ids[1]),
                    commun::camp(&r, ids[1], ids[0]),
                ],
                true,
            );
            while d.phase != Phase::Combat {
                d.pas(Default::default())
            }
            let mut e = Ecole::commencer(i);
            let reussie = (0..1800).any(|_| {
                let c = [e.montrer(&d), e.partenaire(&d)];
                d.pas(c);
                matches!(e.avancer(&d), Progres::Apprise | Progres::Finie)
            });
            assert!(
                reussie,
                "{ids:?}, {} : réussie {} fois sur {}",
                l.nom, e.fois, l.fois
            )
        }
    }
}
