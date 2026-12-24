//! Le menu : le combattant dans l'écluse, la nuit ; l'image change avec chaque ligne.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Style, Ui, teinte, voile};

pub const MOTS: [&str; 5] = ["COMBATTRE", "S’ENTRAÎNER", "COMMANDES", "OPTIONS", "QUITTER"];
const AIDES: [&str; 5] = [
    "Bats-toi contre l’ordinateur.",
    "Douze leçons, une à la fois.",
    "Les touches du clavier et de la manette.",
    "L’image, le son et le jeu.",
    "Fermer Fangshift.",
];

/// Où l'on regarde dans l'écluse pour chaque ligne, et de combien on s'en approche.
const REGARDS: [(Vec2, f32); 5] = [(vec2(-60., 0.), 1.10), (vec2(120., 20.), 1.22), (vec2(-220., 40.), 1.45), (vec2(260., -80.), 1.70), (vec2(0., 160.), 1.32)];

pub fn dessiner(ui: &mut Ui, f: [&Fiche; 2], ici: usize, t: f32, bouge: f32, heure: f32, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let v = vient(bouge, 0., 0.45);
        let (o, k) = REGARDS[ici.min(4)];
        // Le lieu glisse un peu quand on change de ligne, moins que les corps.
        decor(ui, true, 0.80, Vec4::ZERO, o + vec2(60. * (1. - v) + 10. * (heure * 0.2).sin(), 0.), k + 0.05 * (1. - v), 0.008);
        if ici == 0 {
            // Deux camps, deux lumières.
            lueur(ui, vec2(980., 560.), 620., voile(f[0].couleur, 0.20));
            lueur(ui, vec2(1720., 560.), 620., voile(f[1].couleur, 0.20))
        }
        nuit(ui, 3, 520., 0.75);
        poussieres(ui, teinte(LANTERNE), heure);
        corps_poses(ui, vient(t, 0.05, 0.3));
        nuit(ui, 0, 1180., 0.97);
        let x = 110. - d.x;
        marque(ui, x, 84. - d.y, 104., OS);
        colonne(ui, &Colonne { mots: &MOTS, ici, t, bouge, x, y: 330., taille: 108., c: f[0].couleur });
        let st = tenir(ui, AIDES[ici], mot(38., OS), 640.);
        ui.texte(AIDES[ici], x, 922., &Style { alpha: vient(bouge, 0.05, 0.2), ..st });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(x, 1004. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("↑ ↓", "↑ ↓", "Choisir"), ("Entrée", "A", "Valider")], manette, PALE, NOIR);
        })
    })
}
