//! Le face à face : deux visages, l'un au-dessus de l'autre, chacun dans sa lumière, et la coupure entre eux.

use super::charte::*;
use glam::{Affine2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

/// Durée, en secondes.
pub const DUREE: f32 = 2.8;

pub fn dessiner(ui: &mut Ui, f: [&Fiche; 2], t: f32) {
    let p = page(ui);
    ui.sous(p, |ui| {
        let [g, y0, l, h] = toute(ui);
        // Les deux moitiés arrivent de côté, puis se cognent.
        let v = vient(t, 0., 0.42);
        let choc = (1. - (t - 0.42).max(0.) / 0.3).clamp(0., 1.) * (t > 0.42) as i32 as f32;
        let lent = (t - 0.42).max(0.);
        let couture = |x: f32| 540. - (x - 960.) * 0.10;
        let avant = ui.coupe;
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let n = vec2(0.0995, 0.995) * s;
            let o = ui.pose.transform_point2(vec2(960., couture(960.)) + n * (5. + 20. * choc));
            ui.coupe = Some([o, n]);
            let c = f[i].couleur;
            decor(ui, true, if i == 0 { 1.45 } else { 0.95 }, Vec4::ZERO, vec2(-s * (930. - 30. * lent), s * 230.), 2., 0.006);
            lueur(ui, vec2(960. - s * 330., 540. + s * 270.), 760., voile(c, 0.10));
            nuit(ui, if i == 0 { 0 } else { 1 }, 1250., 0.80);
            ui.sous(Affine2::from_translation(vec2(s * 1500. * (1. - v) - s * 34. * lent, 0.)), |ui| {
                // L'image des corps est rangée en deux étages de 1920 x 680, un par combattant.
                let y = [-70., 512.][i];
                let r = rect(0., y, 1920., 680.);
                let corps = Matiere::vue([0., y - 680. * i as f32, 1920., 1360.]);
                ui.forme(&r, &if choc > 0.75 { corps.silhouette(teinte(OS)) } else { corps })
            });
            poussieres(ui, c, t + 9. * i as f32)
        }
        ui.coupe = avant;
        // La coupure : un trait net, blanc au moment du choc.
        if v > 0.9 {
            let e = 4. + 26. * choc;
            ui.forme(&[vec2(g, couture(g) - e), vec2(g + l, couture(g + l) - e), vec2(g + l, couture(g + l) + e), vec2(g, couture(g) + e)], &Matiere::uni(teinte(OS)))
        }
        // Les noms, chacun de son côté, dans la nuit.
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let a = vient(t, 0.42 + 0.06 * i as f32, 0.18);
            if a <= 0. {
                continue;
            }
            let cale = if i == 0 { 0. } else { 1. };
            let st = tenir(ui, &f[i].nom, Style { cale, alpha: a, ..titre(330., OS) }, 900.);
            let x = 960. + s * (860. + 200. * (1. - a)) - s * 10. * lent;
            let y = if i == 0 { 150. + (330. - st.taille) * 0.5 } else { 700. };
            ui.texte(&f[i].nom, x, y, &st);
            ui.texte(&f[i].surnom, x, if i == 0 { y - 74. } else { y + st.taille * 0.7 + 34. }, &Style { taille: 62., couleur: f[i].couleur, ecart: 0.04, ..st })
        }
        ui.forme(&rect(g, y0, l, h), &Matiere::uni(voile(teinte(OS), 0.6 * choc * choc)))
    })
}
