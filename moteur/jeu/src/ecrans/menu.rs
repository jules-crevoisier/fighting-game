//! Le menu : une page d'encre mord le mur où se tiennent le combattant et sa bête.

use super::charte::*;
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Style, Ui};

pub const MOTS: [&str; 5] = ["COMBATTRE", "S’ENTRAÎNER", "COMMANDES", "OPTIONS", "QUITTER"];
const AIDES: [&str; 5] = [
    "Un duel contre l’ordinateur, au niveau que tu veux.",
    "Un adversaire immobile, sans limite de temps.",
    "Les touches du clavier et de la manette.",
    "L’image, le son et le jeu.",
    "Fermer Fangshift.",
];

pub fn dessiner(ui: &mut Ui, f: &Fiche, ici: usize, t: f32, bouge: f32, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        mur(ui, f, t, 640. + d.x * 0.5, 80., 1.12, 1., 0.55 + 0.1 * (t * 0.7).sin());
        let v = vient(t, 0.05, 0.3);
        ui.sous(Affine2::from_translation(vec2(120. * (1. - v), 0.)), |ui| corps_ombres(ui, v, vec2(-26., 14.)));
        morsure(ui, 640., vient(t, 0., 0.26), None);
        marque(ui, 84. - d.x, 74. - d.y, 116., OS);
        colonne(ui, &Colonne { mots: &MOTS, ici, t, bouge, x: 92. - d.x, y: 300., taille: 122., c: ombre(f.couleur, 0.35) });
        let a = vient(bouge, 0.04, 0.2);
        ui.texte(AIDES[ici], 92. - d.x, 948., &Style { alpha: a, ..mot(34., OS) });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(92. - d.x, 1016. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("↑ ↓", "↑ ↓", "Choisir"), ("Entrée", "A", "Valider")], manette, 0xb9b3a4, ENCRE)
        })
    })
}
