//! Le résultat : l'affiche du gagnant, les chiffres du duel et une note gravée dans un croc.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

#[derive(Clone, Default)]
pub struct Bilan {
    pub fiche: Fiche,
    pub gagne: bool,
    pub vainqueur: Vec4,
    /// Nom et valeur ; les chiffres défilent.
    pub chiffres: Vec<(String, i32)>,
    pub note: String,
}
pub const MOTS: [&str; 3] = ["REVANCHE", "COMBATTANTS", "MENU"];

pub fn dessiner(ui: &mut Ui, b: &Bilan, ici: usize, t: f32, bouge: f32, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    let c = b.fiche.couleur;
    ui.sous(p, |ui| {
        decor(ui, true, 0.9, Vec4::ZERO, vec2(14. * (t * 0.2).sin(), 0.), 1.06, 0.005);
        
        nuit(ui, 3, 640., 0.92);
        poussieres(ui, c, t);
        let v = vient(t, 0., 0.3);
        ui.sous(Affine2::from_translation(vec2(-90. * (1. - v), 0.)), |ui| corps_poses(ui, v));
        nuit(ui, 1, 1150. + d.x, 0.98);
        nuit(ui, 3, 460., 0.85);
        let x = 1290. + d.x;
        let mots = if b.gagne { "VICTOIRE" } else { "DÉFAITE" };
        let f = vient(t, 0.15, 0.14);
        if f > 0. {
            let st = Style { cale: 0.5, alpha: f, ..titre(300., if b.gagne { OS } else { PALE }) };
            let pose = Affine2::from_translation(vec2(640., 800. + d.y)) * Affine2::from_scale(Vec2::splat(1.5 - 0.5 * f));
            ui.sous(pose, |ui| ui.texte(mots, 0., 0., &st))
        }
        let st = tenir(ui, &b.fiche.nom, Style { couleur: c, ..titre(130., OS) }, 330.);
        ui.texte(&b.fiche.nom, x, 96., &st);
        for (i, (nom, n)) in b.chiffres.iter().enumerate() {
            let y = 268. + 74. * i as f32;
            let a = vient(t, 0.3 + 0.05 * i as f32, 0.2);
            let vu = (*n as f32 * vient(t, 0.5 + 0.08 * i as f32, 0.7)).round() as i32;
            ui.texte(nom, x, y + 10., &Style { alpha: a, ..mot(38., PALE) });
            ui.texte(&vu.to_string(), 1810. + d.x, y, &Style { cale: 1., alpha: a, ..titre(62., OS) });
            ui.forme(&rect(x, y + 58., 520. * a, 2.), &Matiere::uni(voile(teinte(OS), 0.22)))
        }
        // La note : elle s'abat, puis la lumière retombe.
        let n = vient(t, 1.38, 0.12);
        if n > 0. {
            let coup = (1. - (t - 1.5).max(0.) / 0.4).clamp(0., 1.) * (t > 1.5) as i32 as f32;
            lueur(ui, vec2(1735. + d.x, 150.), 260. + 160. * coup, voile(c, 0.25 + 0.5 * coup));
            let pose = Affine2::from_translation(vec2(1735. + d.x, 150.)) * Affine2::from_scale(Vec2::splat(2.2 - 1.2 * n));
            ui.sous(pose, |ui| ui.texte(&b.note, 0., -78., &Style { cale: 0.5, alpha: n, ..titre(230., OS) }))
        }
        colonne(ui, &Colonne { mots: &MOTS, ici, t: t - 0.5, bouge, x, y: 690., taille: 92., c });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(x, 1004. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("Entrée", "A", "Valider")], manette, PALE, NOIR);
        })
    })
}
