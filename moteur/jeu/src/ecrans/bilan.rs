//! Le résultat : l'affiche du gagnant, les chiffres du duel et une note gravée dans un croc.

use super::betes::Vie;
use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Style, Ui, dechire, teinte};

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
        let vie = Vie { t, gueule: 0.75 + 0.25 * (t * 1.1).sin(), vers: vec2(0.7, 0.55 * (ici as f32 - 0.2)) };
        mur(ui, &b.fiche, 40. - d.x, 60., 1.25, 1., vie);
        let v = vient(t, 0., 0.3);
        ui.sous(Affine2::from_translation(vec2(-90. * (1. - v), 0.)), |ui| corps_ombres(ui, v, vec2(-30., 16.)));
        // La page d'encre mord depuis la droite.
        ui.sous(Affine2::from_translation(vec2(1920., 0.)) * miroir(), |ui| morsure(ui, 610., vient(t, 0.08, 0.26), None));
        let x = 1345. + d.x;
        let mots = if b.gagne { "VICTOIRE" } else { "DÉFAITE" };
        let f = vient(t, 0.15, 0.14);
        if f > 0. {
            let st = Style { cale: 0.5, angle: -0.05, ..titre(330., if b.gagne { OS } else { VERMILLON }) };
            let pose = Affine2::from_translation(vec2(690., 800.)) * Affine2::from_scale(Vec2::splat(1.7 - 0.7 * f));
            ui.sous(pose, |ui| {
                fendu(ui, mots, 11., 15., &Style { couleur: teinte(ENCRE), contour: teinte(ENCRE), epais: 0.045, ..st }, 9., -0.10);
                fendu(ui, mots, 0., 0., &st, 9., -0.10)
            });
        }
        let mut st = Style { couleur: c, ..titre(120., OS) };
        st.taille *= (495. / ui.largeur(&b.fiche.nom, &st)).min(1.);
        fendu(ui, &b.fiche.nom, x, 62., &st, 4., -0.12);
        for (i, (nom, n)) in b.chiffres.iter().enumerate() {
            let y = 196. + 66. * i as f32;
            let a = vient(t, 0.3 + 0.05 * i as f32, 0.2);
            let vu = (*n as f32 * vient(t, 0.5 + 0.08 * i as f32, 0.7)).round() as i32;
            ui.texte(nom, x, y + 8., &Style { alpha: a, ..mot(38., OS) });
            ui.texte(&vu.to_string(), 1840. + d.x, y, &Style { cale: 1., alpha: a, ..titre(56., OS) });
            ui.pinceau(vec2(x, y + 54.), vec2(x + 495. * a, y + 52.), 4., teinte(0x4a4f52), i as f32 + 2.)
        }
        // La note : un croc tombe et s'enfonce.
        let n = vient(t, 1.38, 0.12);
        if n > 0. {
            let o = vec2(1735. + d.x, 462. - 260. * (1. - n));
            let coup = (1. - (t - 1.5).max(0.) / 0.2).clamp(0., 1.) * (t > 1.5) as i32 as f32;
            ui.sous(Affine2::from_translation(o + vec2((t * 90.).sin(), 0.) * 6. * coup), |ui| {
                // Un croc de papier découpé : une face claire, une face d'ombre, la racine arrachée.
                let croc = |x: f32, w: f32| dechire(&[vec2(x, 0.), vec2(x + w, 8.), vec2(-14., 285.)], 3.5, 16., 21);
                ui.forme(&croc(-108., 216.), &papier(c));
                ui.forme(&croc(-108., 58.), &papier(ombre(c, 0.45)));
                ui.texte(&b.note, 6., 34., &Style { cale: 0.5, ..titre(160., ENCRE) })
            });
            ui.texte("NOTE", x, 540., &titre(56., OS))
        }
        colonne(ui, &Colonne { mots: &MOTS, ici, t: t - 0.5, bouge, x, y: 756., taille: 84., c });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(x, 1016. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("Entrée", "A", "Valider")], manette, 0xb9b3a4, ENCRE);
        })
    })
}
