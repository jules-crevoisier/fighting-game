//! L'entrée du jeu : les deux combattants et leurs bêtes de lumière dans l'écluse, et le nom.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

pub fn dessiner(ui: &mut Ui, c: [Vec4; 2], t: f32, manette: bool, charge: f32) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let v = vient(t, 0.1, 0.9);
        // Le lieu et les corps n'avancent pas du même pas : on entre dans l'image.
        decor(ui, true, v, Vec4::ZERO, vec2(14. * (t * 0.13).sin(), 0.), 1.14 - 0.08 * v, 0.0022);
        nuit(ui, 2, 260., 0.55);
        poussieres(ui, teinte(LANTERNE), t);
        let k = 1.12 - 0.12 * v + 0.006 * (t * 0.5).sin();
        let approche = Affine2::from_translation(vec2(960., 500.)) * Affine2::from_scale(Vec2::splat(k)) * Affine2::from_translation(vec2(-960., -500.));
        ui.sous(approche, |ui| corps_poses(ui, vient(t, 0.1, 0.5)));
        // Le bas s'éteint : le nom y brûle, chaque moitié dans la couleur de son camp.
        nuit(ui, 3, 700., 1.);
        nuit(ui, 3, 560., 0.9);
        let y = 800. + d.y * 0.5;
        if t > 0.45 {
            let frappe = vient(t, 0.45, 0.16);
            let bat = 0.9 + 0.1 * (t * 1.7).sin();
            for (i, c) in c.iter().enumerate() {
                let x = 960. + [-1., 1.][i] * 330.;
                ui.sous(Affine2::from_translation(vec2(x, y)) * Affine2::from_scale(vec2(2.1, 1.)), |ui| lueur(ui, Vec2::ZERO, 260., voile(*c, 0.42 * frappe * bat)))
            }
            let e = 5. + 40. * (1. - vient(t, 0.6, 0.35));
            let pose = Affine2::from_translation(vec2(960., y)) * Affine2::from_scale(Vec2::splat(1.4 - 0.4 * frappe));
            ui.sous(pose, |ui| {
                let s = Style { cale: 0.5, alpha: frappe, ..logo(300., OS) };
                let s = Style { taille: s.taille * 1000. / ui.largeur("FANGSHIFT", &s), ..s };
                fendu(ui, "FANGSHIFT", 0., -s.taille * 0.42, &s, e, -0.11)
            });
            let eclat = 1. - vient(t, 0.45, 0.3);
            let r = toute(ui);
            ui.forme(&rect(r[0], r[1], r[2], r[3]), &Matiere::uni(voile(teinte(OS), 0.5 * eclat)))
        }
        let y = 1000. + d.y;
        if charge < 1. {
            ui.forme(&rect(760., y + 14., 400., 4.), &Matiere::uni(voile(teinte(OS), 0.22)));
            ui.forme(&rect(760., y + 14., 400. * charge, 4.), &Matiere::uni(teinte(OS)))
        } else if t > 1.1 {
            let mots = if manette { "APPUIE SUR UN BOUTON" } else { "APPUIE SUR UNE TOUCHE" };
            let bat = 0.68 + 0.32 * ((t - 1.1) * 3.2).cos();
            ui.texte(mots, 960., y, &Style { cale: 0.5, ecart: 0.06, alpha: vient(t, 1.1, 0.3) * bat, ..titre(48., PALE) })
        }
    })
}
