//! L'entrée du jeu : le nom en pleine largeur, et le combattant debout dans la gueule de sa bête.

use super::charte::*;
use crate::barres::{Oeil, regard};
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Style, Ui, croc, dechire, rect, teinte};

pub fn dessiner(ui: &mut Ui, t: f32, c: Vec4, manette: bool, charge: f32) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let [x, y, w, h] = toute(ui);
        ui.forme(&rect(x, y, w, h), &papier(c));
        // La gueule, vue de l'intérieur.
        let ouvre = vient(t, 0.05, 0.7);
        let souffle = (t * 1.1).sin() * 7.;
        for (bas, n) in [(false, 9), (true, 9)] {
            let s = if bas { -1. } else { 1. };
            let bord = if bas { 1080. + d.y } else { -d.y };
            let g = bord + s * (150. + 330. * (1. - ouvre) + souffle);
            let pas = (w + 60.) / n as f32;
            for i in 0..n {
                let u = (i as f32 + 0.5) / n as f32 * 2. - 1.;
                // Les canines encadrent le combattant.
                let long = 150. + 250. * (-((u.abs() - 0.52) / 0.2).powi(2)).exp() + 40. * (i as f32 * 1.7).sin();
                let a = vec2(x + pas * (i as f32 + 0.35), g - s * 40.);
                ui.forme(&croc(a, a + vec2(-u * 70., s * (long + 40.)), pas * 0.98, -0.06 * u * s), &encre())
            }
            let l = [vec2(x, bord - s * 60.), vec2(x + w, bord - s * 60.), vec2(x + w, g + s * 44.), vec2(960., g - s * 14.), vec2(x, g + s * 44.)];
            ui.forme(&dechire(&l, 5., 26., 12 + bas as u32), &encre())
        }
        for s in [-1., 1.] {
            // Deux yeux d'une tête penchée, qui suivent le combattant.
            let (x, y, k, a) = if s < 0. { (-655., 116., 2.9, 0.20) } else { (615., 78., 2.35, -0.05) };
            let vers = vec2(-0.95 + 0.12 * (t * 0.9).sin(), 0.9);
            ui.sous(Affine2::from_translation(vec2(960. + x, y)) * Affine2::from_angle(a) * Affine2::from_scale(vec2(s * k, k)), |ui| {
                regard(ui, Vec2::ZERO, c, if t > 0.9 { Oeil::Ouvert } else { Oeil::Ferme }, t * 60. + 30., vers)
            })
        }
        let nom = Style { cale: 0.5, ..titre(590., OS) };
        let frappe = vient(t, 0.35, 0.16);
        let y = 356.;
        let taille = 1. + 0.5 * (1. - frappe);
        let pose = Affine2::from_translation(vec2(960., y + 210.)) * Affine2::from_scale(Vec2::splat(taille));
        // Le nom est fendu par le choc, et le combattant passe dans la fente : devant le haut, derrière le bas.
        let nom_ = |ui: &mut Ui, sens: f32| {
            if t > 0.35 {
                let e = 14. + 40. * (1. - vient(t, 0.5, 0.35));
                ui.sous(pose, |ui| {
                    let s = Style { taille: nom.taille * 1800. / ui.largeur("FANGSHIFT", &nom), ..nom };
                    moitie(ui, "FANGSHIFT", 14., -194., &Style { couleur: teinte(ENCRE), contour: teinte(ENCRE), epais: 0.03, ..s }, e, -0.11, sens);
                    moitie(ui, "FANGSHIFT", 0., -210., &s, e, -0.11, sens)
                })
            }
        };
        nom_(ui, -1.);
        let v = vient(t, 0.2, 0.4);
        let tout = rect(x, y - 400., w, h);
        ui.sous(Affine2::from_translation(vec2(24., 16. + 60. * (1. - v))), |ui| ui.forme(&tout, &corps().silhouette(teinte(ENCRE)).alpha(v)));
        ui.sous(Affine2::from_translation(vec2(0., 60. * (1. - v))), |ui| ui.forme(&tout, &corps().alpha(v)));
        nom_(ui, 1.);
        if charge < 1. {
            // Les combattants arrivent : un os qui se remplit.
            let q = [vec2(700., 958.), vec2(1220., 954.), vec2(1214., 990.), vec2(706., 992.)];
            ui.forme(&dechire(&q, 2., 16., 9), &papier(teinte(0x343a3e)));
            let w = 508. * charge;
            if w > 8. {
                ui.forme(&dechire(&[vec2(706., 962.), vec2(706. + w, 960.), vec2(700. + w, 985.), vec2(709., 987.)], 1.5, 14., 3), &os())
            }
        } else if t > 1.1 {
            let a = vient(t, 1.1, 0.25);
            let s = Style { cale: 0.5, ..titre(50., ENCRE) };
            let mots = if manette { "APPUIE SUR UN BOUTON" } else { "APPUIE SUR UNE TOUCHE" };
            let l = ui.largeur(mots, &s) / 2. + 46.;
            let bat = ((t - 1.1) * 3.2).sin() * 3.;
            let q = [vec2(960. - l * a, 938.), vec2(960. + l * a, 930.), vec2(960. + (l - 14.) * a, 1010.), vec2(960., 1022.), vec2(960. - (l - 8.) * a, 1008.)];
            ui.sous(Affine2::from_translation(vec2(0., bat)), |ui| {
                feuille(ui, &q, &os(), Some(teinte(ENCRE)), 77);
                if a > 0.6 {
                    ui.texte(mots, 960., 952., &s)
                }
            })
        }
    })
}
