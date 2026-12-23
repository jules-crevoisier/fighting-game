//! L'école, dans l'entraînement : une leçon à la fois, sur une bande d'encre sous les crocs. Chaque réussite plante un croc.

use super::charte::*;
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Matiere, Style, Ui, croc, teinte, voile};
use regles::{Bouton, Commande, Duel, Ecole, LECONS, Phase, Progres};

/// Une leçon apprise reste affichée ce temps-là, en images, avant la suivante.
const APPRISE: i32 = 80;

pub struct Cours {
    /// Rien : entraînement libre.
    ecole: Option<Ecole>,
    /// Le jeu joue la leçon à la place du joueur.
    regarde: bool,
    /// Images depuis que la leçon est affichée, et depuis la dernière réussite.
    t: i32,
    bien: i32,
    /// La leçon qui vient d'être apprise.
    apprise: Option<usize>,
}
impl Cours {
    /// `rang` : une leçon, ou l'entraînement libre quand il n'y en a plus.
    pub fn nouveau(rang: usize) -> Self {
        Cours { ecole: (rang < LECONS.len()).then(|| Ecole::commencer(rang)), regarde: false, t: 0, bien: 999, apprise: None }
    }
    pub fn rang(&self) -> usize {
        self.ecole.as_ref().map_or(LECONS.len(), |e| e.rang)
    }
    /// La leçon suivante ou celle d'avant. L'entraînement libre est entre la dernière et la première.
    pub fn tourner(&mut self, de: i32) {
        *self = Self::nouveau((self.rang() as i32 + de).rem_euclid(LECONS.len() as i32 + 1) as usize)
    }
    /// Montre la leçon, ou rend la main.
    pub fn montrer(&mut self) {
        if let Some(e) = &mut self.ecole {
            let fois = e.fois;
            *e = Ecole::commencer(e.rang);
            e.fois = fois;
            self.regarde ^= true;
            self.t = 0;
            self.apprise = None
        }
    }
    /// Une image de plus, sans combat.
    pub fn vieillir(&mut self) {
        self.t += 1;
        self.bien += 1
    }
    pub fn commandes(&self, d: &Duel, joueur: Commande) -> [Commande; 2] {
        match &self.ecole {
            Some(_) if self.apprise.is_some() => [joueur, Commande::default()],
            Some(e) => [if self.regarde { e.montrer(d) } else { joueur }, e.partenaire(d)],
            None => [joueur, Commande::default()],
        }
    }
    /// À chaque image, juste après le combat. Rend le son à jouer.
    pub fn avancer(&mut self, d: &Duel) -> Option<&'static str> {
        self.vieillir();
        // La leçon attend que l'arbitre ait fini de crier.
        if d.phase != Phase::Combat {
            self.t = -30
        }
        if self.apprise.is_some() {
            if self.bien > APPRISE {
                self.apprise = None;
                self.t = 0
            }
            return None;
        }
        let e = self.ecole.as_mut()?;
        let (rang, fois) = (e.rang, e.fois);
        let p = e.avancer(d);
        if p == Progres::Rien {
            return None;
        }
        if self.regarde {
            // La démonstration ne compte pas : au joueur, maintenant.
            *e = Ecole::commencer(rang);
            e.fois = fois;
            self.regarde = false;
            self.t = 0;
            return Some("choisi");
        }
        self.bien = 0;
        if p == Progres::Bien {
            return Some("choisi");
        }
        self.apprise = Some(rang);
        if p == Progres::Finie {
            self.ecole = None
        }
        Some("jauge-pleine")
    }

    pub fn dessiner(&self, ui: &mut Ui, d: &Duel, f: &Fiche, manette: bool) {
        if d.phase == Phase::Combat && d.plan <= 0 {
            self.bande(ui, if d.c[1].x >= d.c[0].x { 1 } else { -1 }, f, manette)
        }
    }
    /// `sens` : 1 quand l'adversaire est à droite.
    pub fn bande(&self, ui: &mut Ui, sens: i32, f: &Fiche, manette: bool) {
        let Some(l) = self.apprise.or(self.ecole.as_ref().map(|e| e.rang)).map(|r| &LECONS[r]) else { return };
        let (t, bien) = (self.t as f32 / 60., self.bien as f32 / 60.);
        let su = self.apprise.is_some();
        // La bande entre par la gauche, et repart à droite une fois la leçon apprise.
        let entre = vient(t, 0., 0.22);
        let sort = if su { part(bien, APPRISE as f32 / 60. - 0.2, 0.2) } else { 0. };
        let fait = if su { l.fois } else { self.ecole.as_ref().map_or(0, |e| e.fois) };
        let p = haut(ui);
        ui.sous(p * Affine2::from_translation(vec2(-1500. * (1. - entre) + 1900. * sort, 172.)), |ui| {
            const L: f32 = 560.;
            let bord = [vec2(-L, 6.), vec2(L, 6.), vec2(L - 18., 92.), vec2(-L, 92.)];
            ui.forme(&bord, &Matiere::uni(voile(teinte(NOIR), 0.92)));
            ui.forme(&[vec2(-L, 6.), vec2(-L + 8., 6.), vec2(-L + 8., 92.), vec2(-L, 92.)], &Matiere::uni(f.couleur));
            let nom = l.nom.replace('\'', "’");
            let consigne = l.consigne.replace('\'', "’");
            let st = titre(44., OS);
            ui.texte(&nom, -L + 40., 12., &Style { couleur: f.couleur, ..st });
            // Le rang de la leçon, discret, après son nom.
            let x = -L + 58. + ui.largeur(&nom, &st);
            ui.texte(&format!("{} / {}", self.apprise.unwrap_or(self.rang()) + 1, LECONS.len()), x, 19., &Style { alpha: 0.6, ..mot(26., OS) });
            let large = 2. * L - 80.;
            let petit = tenir(ui, &consigne, mot(32., OS), large);
            ui.texte(&consigne, -L + 40., 53., &petit);
            // Les crocs à planter, puis les touches à leur gauche.
            for i in 0..l.fois {
                let a = vec2(L - 58. - 48. * i as f32, 4.);
                let b = a + vec2(-3., 40.);
                let i = l.fois - 1 - i;
                ui.forme(&croc(a - vec2(0., 5.), b + vec2(0., 8.), 40., 0.12), &Matiere::uni(voile(teinte(OS), 0.35)));
                ui.forme(&croc(a, b, 31., 0.12), &encre());
                if i < fait {
                    let v = if i + 1 == fait { vient(bien, 0., 0.16) } else { 1. };
                    let gros = 1. + 1.4 * (1. - v);
                    ui.forme(&croc(a - vec2(0., 60. * (1. - v)), b, 31. * gros, 0.12), &papier(f.couleur))
                }
            }
            let x = L - 100. - 48. * l.fois as f32;
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(1.1), 0., vec2(x, 14.)), |ui| combinaison(ui, 0., 0., &noms(l.touches, l.vers * sens, manette)));
            // Sous la bande : ce que fait la touche de démonstration, ou que c'est le jeu qui joue.
            let quoi = if self.regarde { "Je joue" } else { "Regarder" };
            let bas = [vec2(-L, 92.), vec2(-L + 250., 92.), vec2(-L + 240., 134.), vec2(-L, 134.)];
            ui.forme(&bas, &Matiere::uni(voile(teinte(NOIR), 0.92)));
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.8), 0., vec2(-L + 42., 99.)), |ui| {
                touches(ui, 0., 0., 0., &[("Tab", "Select", quoi)], manette, OS, ENCRE);
            })
        })
    }
}

/// Les touches d'une leçon, dans l'ordre où on les pense : la direction, puis les boutons.
fn noms(l: &[Bouton], vers: i32, manette: bool) -> Vec<&'static str> {
    let mut r = vec![];
    match vers {
        1 => r.push("→"),
        -1 => r.push("←"),
        _ => {}
    }
    r.extend(l.iter().map(|b| match (b, manette) {
        (Bouton::Haut, _) => "↑",
        (Bouton::Bas, _) => "↓",
        (Bouton::Gauche, _) => "←",
        (Bouton::Droite, _) => "→",
        (Bouton::Leger, false) => "J",
        (Bouton::Leger, true) => "X",
        (Bouton::Lourd, false) => "K",
        (Bouton::Lourd, true) => "Y",
        (Bouton::Special, false) => "L",
        (Bouton::Special, true) => "RB",
        (Bouton::Dash, false) => "Espace",
        (Bouton::Dash, true) => "LB",
    }));
    r
}
/// Des touches à tenir ensemble, rangées contre le bord droit `x`.
fn combinaison(ui: &mut Ui, mut x: f32, y: f32, l: &[&str]) {
    let st = mot(28., OS);
    let plus = ui.largeur("+", &st) + 20.;
    for (i, m) in l.iter().enumerate().rev() {
        x -= touches(ui, x, y, 1., &[(m, m, "")], false, OS, ENCRE);
        if i > 0 {
            ui.texte("+", x - plus + 10., y, &st);
            x -= plus
        }
    }
}
