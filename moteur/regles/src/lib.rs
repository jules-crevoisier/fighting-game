//! Les règles du combat, sans image ni son : un pas de calcul vaut une image (60 par seconde).
//! Mêmes réglages, même départ et mêmes commandes donnent toujours le même combat. Longueurs en mètres.
//! Rien n'est alloué pendant le combat, et rien n'est réglé ici : les nombres viennent de `donnees/regles.toml`.

mod duel;
mod lecons;
mod ombre;
mod ordinateur;
mod reglages;

pub use duel::{Appuis, Charge, Combattant, Duel, Etat, Fait, Phase};
pub use lecons::{Ecole, LECONS, Lecon, Partenaire, Progres};
pub use ombre::{DEMI_TOUR, Echo, EtatOmbre, NomOrdre, Ombre, Voyage};
pub use ordinateur::Ordinateur;
pub use reglages::*;

/// Les huit boutons tenus à une image donnée.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Commande {
    pub gauche: bool,
    pub droite: bool,
    pub haut: bool,
    pub bas: bool,
    pub leger: bool,
    pub lourd: bool,
    pub special: bool,
    pub dash: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(usize)]
pub enum Bouton {
    Gauche,
    Droite,
    Haut,
    Bas,
    Leger,
    Lourd,
    Special,
    Dash,
}

pub const BOUTONS: [Bouton; 8] = [
    Bouton::Gauche,
    Bouton::Droite,
    Bouton::Haut,
    Bouton::Bas,
    Bouton::Leger,
    Bouton::Lourd,
    Bouton::Special,
    Bouton::Dash,
];

impl Commande {
    pub fn tient(&self, b: Bouton) -> bool {
        match b {
            Bouton::Gauche => self.gauche,
            Bouton::Droite => self.droite,
            Bouton::Haut => self.haut,
            Bouton::Bas => self.bas,
            Bouton::Leger => self.leger,
            Bouton::Lourd => self.lourd,
            Bouton::Special => self.special,
            Bouton::Dash => self.dash,
        }
    }
    pub fn mettre(&mut self, b: Bouton, v: bool) {
        *match b {
            Bouton::Gauche => &mut self.gauche,
            Bouton::Droite => &mut self.droite,
            Bouton::Haut => &mut self.haut,
            Bouton::Bas => &mut self.bas,
            Bouton::Leger => &mut self.leger,
            Bouton::Lourd => &mut self.lourd,
            Bouton::Special => &mut self.special,
            Bouton::Dash => &mut self.dash,
        } = v;
    }
    pub fn avec(mut self, b: Bouton) -> Self {
        self.mettre(b, true);
        self
    }
    /// Réunit deux sources de commandes (clavier et manette).
    pub fn ou(mut self, autre: Commande) -> Self {
        for b in BOUTONS {
            if autre.tient(b) {
                self.mettre(b, true);
            }
        }
        self
    }
}

/// Transition douce de 0 à 1 entre a et b.
#[inline]
pub fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
