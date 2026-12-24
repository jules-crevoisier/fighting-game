//! La pause : la nuit tombe sur la gauche du combat, qui reste visible à droite.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

pub const MOTS: [&str; 6] = ["REPRENDRE", "RECOMMENCER", "COMMANDES", "OPTIONS", "COMBATTANTS", "MENU"];
/// À l'entraînement, la pause mène aux leçons.
pub const ECOLE: [&str; 7] = ["REPRENDRE", "REGARDER", "LEÇON SUIVANTE", "LEÇON D’AVANT", "COMMANDES", "OPTIONS", "MENU"];

pub fn dessiner(ui: &mut Ui, mots: &[&str], ici: usize, t: f32, bouge: f32, c: Vec4, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let r = toute(ui);
        let v = vient(t, 0., 0.2);
        ui.forme(&rect(r[0], r[1], r[2], r[3]), &Matiere::uni(voile(teinte(NOIR), 0.35 * v)));
        nuit(ui, 0, 1350., 0.96 * v);
        nuit(ui, 0, 1350., 0.6 * v);
        let x = 110. - d.x;
        ui.texte("PAUSE", x - 120. * (1. - v), 84. - d.y, &Style { alpha: v, ..titre(170., OS) });
        colonne(ui, &Colonne { mots, ici, t, bouge, x, y: 318., taille: (640. / mots.len() as f32).min(98.), c });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(x, 1016. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("Entrée", "A", "Valider"), ("Échap", "B", "Reprendre")], manette, PALE, NOIR);
        })
    })
}
