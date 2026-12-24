//! L'école : des leçons courtes, une action de bête à la fois. Chacune dit quoi faire, commande l'adversaire,
//! reconnaît la réussite dans les faits du combat, et sait se montrer elle-même.

use crate::{Bouton, Commande, Duel, Etat, EtatOmbre, Fait, NomCoup, NomOrdre};
use Bouton::*;

/// Ce que fait l'adversaire pendant la leçon.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Partenaire {
    Immobile,
    /// Vient au contact et donne un jab toutes les secondes et demie.
    Frappe,
    /// Reste à distance et envoie sa bête toutes les deux secondes.
    Mord,
}
pub struct Lecon {
    pub nom: &'static str,
    pub consigne: &'static str,
    pub touches: &'static [Bouton],
    /// Direction à tenir avec les touches : 1 vers l'adversaire, -1 à l'opposé.
    pub vers: i32,
    pub partenaire: Partenaire,
    /// Réussites demandées.
    pub fois: u32,
    /// Une des trois leçons du premier jour ; les autres attendent.
    pub premiere: bool,
    reussie: fn(&Fait) -> bool,
}
const fn lecon(
    nom: &'static str,
    consigne: &'static str,
    touches: &'static [Bouton],
    vers: i32,
    partenaire: Partenaire,
    reussie: fn(&Fait) -> bool,
) -> Lecon {
    Lecon {
        nom,
        consigne,
        touches,
        vers,
        partenaire,
        fois: 2,
        premiere: false,
        reussie,
    }
}
const fn premiere(mut l: Lecon) -> Lecon {
    l.premiere = true;
    l
}
use Partenaire::*;
pub const LECONS: [Lecon; 12] = [
    premiere(lecon(
        "LA MORSURE",
        "Ta bête mord là où se tient l'autre. Envoie-la, puis avance.",
        &[Special],
        0,
        Immobile,
        |f| {
            matches!(
                f,
                Fait::Morsure {
                    par: 0,
                    ordre: NomOrdre::Morsure,
                    bloque: false,
                    ..
                }
            )
        },
    )),
    premiere(lecon(
        "SON COUP À ELLE",
        "Avance en l'envoyant : la murène ramène l'autre, le dogue le renverse.",
        &[Special],
        1,
        Immobile,
        |f| {
            matches!(
                f,
                Fait::Morsure {
                    par: 0,
                    ordre: NomOrdre::Propre,
                    bloque: false,
                    ..
                }
            )
        },
    )),
    premiere(lecon(
        "LE SHIFT",
        "Trois crocs : la bête prend ton corps et double tes coups.",
        &[Leger, Special],
        0,
        Immobile,
        |f| matches!(f, Fait::Shift(0)),
    )),
    lecon(
        "LA MISE À MORT",
        "Pendant le SHIFT, refais la même chose, tout près de l'autre.",
        &[Leger, Special],
        0,
        Immobile,
        |f| {
            matches!(
                f,
                Fait::Impact {
                    par: 0,
                    coup: NomCoup::Super,
                    ..
                }
            )
        },
    ),
    lecon(
        "L'ASSAUT",
        "Il encaisse un coup sans s'arrêter. Lance-le quand l'autre frappe.",
        &[Lourd, Special],
        0,
        Frappe,
        |f| matches!(f, Fait::Blindage(0)),
    ),
    lecon(
        "LA RIPOSTE",
        "Bloque un coup, puis laisse ta bête repousser l'autre.",
        &[Lourd, Special],
        -1,
        Frappe,
        |f| matches!(f, Fait::Riposte(0)),
    ),
    lecon(
        "L'EMBUSCADE",
        "Couche ta bête, attends que l'autre soit dessus, puis fais-la surgir.",
        &[Bas, Special],
        0,
        Immobile,
        |f| {
            matches!(
                f,
                Fait::Morsure {
                    par: 0,
                    ordre: NomOrdre::Embuscade,
                    ..
                }
            )
        },
    ),
    lecon(
        "FRAPPE SA BÊTE",
        "Quand elle sort, un poing dans son ombre lui arrache un croc.",
        &[Leger],
        1,
        Mord,
        |f| matches!(f, Fait::Blessure { par: 0, .. }),
    ),
    lecon(
        "LA GARDE JUSTE",
        "Recule juste avant l'impact.",
        &[],
        -1,
        Frappe,
        |f| matches!(f, Fait::GardeJuste(0)),
    ),
    lecon(
        "LA RUPTURE",
        "Pris dans une série ? Deux crocs, et ta bête te libère.",
        &[Lourd, Special],
        0,
        Frappe,
        |f| matches!(f, Fait::Rupture(0)),
    ),
    lecon(
        "LA VOLTE",
        "Ton coup touche : repars aussitôt pour un croc.",
        &[Dash],
        0,
        Immobile,
        |f| matches!(f, Fait::Volte(0)),
    ),
    lecon(
        "L'ÉCHANGE DE PLACE",
        "Ta bête est dehors : prends sa place.",
        &[Bas, Special],
        0,
        Immobile,
        |f| matches!(f, Fait::Permutation { par: 0, .. }),
    ),
];

/// Ce qui vient de changer dans l'école.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Progres {
    Rien,
    /// Réussi une fois de plus.
    Bien,
    /// Leçon apprise, la suivante commence.
    Apprise,
    /// C'était la dernière.
    Finie,
}
/// Où en est l'élève. À faire avancer une fois par image, juste après `Duel::pas`.
#[derive(Clone, Debug, Default)]
pub struct Ecole {
    pub rang: usize,
    pub fois: u32,
    t: i32,
}
impl Ecole {
    pub fn commencer(rang: usize) -> Self {
        Ecole {
            rang: rang.min(LECONS.len() - 1),
            ..Default::default()
        }
    }
    pub fn lecon(&self) -> &'static Lecon {
        &LECONS[self.rang]
    }
    pub fn avancer(&mut self, d: &Duel) -> Progres {
        self.t += 1;
        if !d.faits.iter().any(self.lecon().reussie) {
            return Progres::Rien;
        }
        self.fois += 1;
        if self.fois < self.lecon().fois {
            Progres::Bien
        } else if self.rang + 1 == LECONS.len() {
            Progres::Finie
        } else {
            *self = Self::commencer(self.rang + 1);
            Progres::Apprise
        }
    }
    /// Ce que joue l'adversaire à cette image.
    pub fn partenaire(&self, d: &Duel) -> Commande {
        let (c, a) = (&d.c[1], &d.c[0]);
        let ecart = (a.x - c.x).abs();
        let vers = if a.x > c.x { Droite } else { Gauche };
        let loin = if a.x > c.x { Gauche } else { Droite };
        let r = Commande::default();
        match self.lecon().partenaire {
            Immobile => r,
            Frappe if ecart > 0.95 => r.avec(vers),
            // Pour la rupture il faut une série, sinon un seul coup.
            Frappe => {
                let long = if self.rang == 9 { 45 } else { 3 };
                if self.t % 90 < long && self.t % 6 < 3 {
                    r.avec(Leger)
                } else {
                    r
                }
            }
            Mord if ecart < 1.5 && c.etat == Etat::Libre => r.avec(loin),
            Mord => {
                if self.t % 130 < 3 {
                    r.avec(Special)
                } else {
                    r
                }
            }
        }
    }
    /// La leçon jouée par le jeu lui-même : à regarder avant d'essayer.
    pub fn montrer(&self, d: &Duel) -> Commande {
        let (c, a) = (&d.c[0], &d.c[1]);
        let ecart = (a.x - c.x).abs();
        let (vers, loin) = if a.x > c.x {
            (Droite, Gauche)
        } else {
            (Gauche, Droite)
        };
        let r = Commande::default();
        let l = self.lecon();
        let ensemble = |mut r: Commande| {
            l.touches.iter().for_each(|b| r.mettre(*b, true));
            if l.vers > 0 { r.avec(vers) } else { r }
        };
        // Un appui net, puis le temps de regarder.
        let appui = self.t % 80 < 3;
        let frappe = a.etat == Etat::Coup;
        match l.nom {
            // Repoussé loin, l'autre ne revient pas : c'est à l'élève d'avancer.
            "LA MORSURE" | "SON COUP À ELLE" if ecart > 1.8 => r.avec(vers),
            // Contre quelqu'un à terre, la bête passerait à côté.
            "LA MORSURE" | "SON COUP À ELLE" if a.etat != Etat::Libre || d.ombres[0].etat != EtatOmbre::Repos => r,
            "LA MISE À MORT" if ecart > 1. => r.avec(vers),
            "L'EMBUSCADE" if ecart > 1.3 => r.avec(vers),
            "L'EMBUSCADE" if d.ombres[0].etat == EtatOmbre::Guet => {
                if appui {
                    r.avec(Special)
                } else {
                    r
                }
            }
            "L'ASSAUT" => {
                if frappe && a.t <= 2 {
                    ensemble(r)
                } else {
                    r
                }
            }
            "LA RIPOSTE" => match c.etat {
                Etat::Bloque => ensemble(r).avec(loin),
                _ if frappe => r.avec(loin),
                _ => r,
            },
            "LA GARDE JUSTE" => {
                if frappe && a.t >= 2 {
                    r.avec(loin)
                } else {
                    r
                }
            }
            "LA RUPTURE" => {
                if c.etat == Etat::Touche {
                    ensemble(r)
                } else {
                    r
                }
            }
            "FRAPPE SA BÊTE" if d.ombres[1].etat != EtatOmbre::Ordre => r,
            "FRAPPE SA BÊTE" => {
                if self.t % 6 < 3 {
                    r.avec(Leger)
                } else {
                    r
                }
            }
            "LA VOLTE" if ecart > d.camps[0].portees[NomCoup::Jab as usize].max(d.physique.aise) + 0.1 => r.avec(vers),
            "LA VOLTE" if c.etat == Etat::Coup && c.touche => ensemble(r),
            "LA VOLTE" => {
                if appui {
                    r.avec(Leger)
                } else {
                    r
                }
            }
            "L'ÉCHANGE DE PLACE" => match d.ombres[0].etat {
                EtatOmbre::Ordre if self.t % 6 < 3 => ensemble(r),
                EtatOmbre::Ordre => r,
                _ => {
                    if appui {
                        r.avec(Special)
                    } else {
                        r
                    }
                }
            },
            _ => {
                if appui {
                    ensemble(r)
                } else {
                    r
                }
            }
        }
    }
}
