//! Le face à face : deux visages, l'un au-dessus de l'autre, et la mâchoire qui se referme entre eux.

use super::charte::*;
use super::betes;
use glam::{Affine2, vec2};
use moteur::ui::{Matiere, Style, Ui, hasard, rect, teinte};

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
            let o = ui.pose.transform_point2(vec2(960., couture(960.)) - n * (choc * 26. - 3.));
            ui.coupe = Some([o, n]);
            let c = f[i].couleur;
            ui.forme(&rect(g, y0, l, h), &papier(c));
            let bete = Affine2::from_translation(vec2(960. - s * 1000. - s * 26. * lent, if i == 0 { -170. } else { 400. })) * Affine2::from_scale(vec2(s * -1.25, 1.25) * vec2(-1., 1.));
            betes::dessiner(ui, f[i].bete, bete, &papier(ombre(c, 0.9)), ton(c, 0.35), betes::Vie { t, gueule: 0.45 + 0.55 * (t / 2.2).min(1.), vers: vec2(0.8, 0.) });
            ui.sous(Affine2::from_translation(vec2(s * 1500. * (1. - v) - s * 34. * lent, 0.)), |ui| {
                // L'image des corps est rangée en deux étages de 1920 x 680, un par combattant.
                let y = [-70., 512.][i];
                let r = rect(0., y, 1920., 680.);
                let corps = || Matiere::vue([0., y - 680. * i as f32, 1920., 1360.]);
                ui.sous(Affine2::from_translation(vec2(-s * 24., 16.)), |ui| ui.forme(&r, &corps().silhouette(teinte(ENCRE))));
                ui.forme(&r, &if choc > 0.75 { corps().silhouette(teinte(OS)) } else { corps() })
            })
        }
        ui.coupe = avant;
        // La mâchoire : les crocs du haut et du bas s'emboîtent.
        let ferme = vient(t, 0.30, 0.12);
        let n = (l / 118.).round() as i32;
        let pas = l / n as f32;
        for bas in [true, false] {
            let s = if bas { -1. } else { 1. };
            let c = f[bas as usize].couleur;
            for i in -1..=n {
                let x = g + pas * (i as f32 + if bas { 0.5 } else { 0. });
                let long = 62. + 46. * hasard(i as u32 * 3 + bas as u32 + 11);
                let y = couture(x) - s * (46. + 420. * (1. - ferme) + 22. * choc);
                Dent { ivoire: teinte(OS), plein: 0.28, contour: 7., graine: i as f32, courbe: 0.05 * s, ..Dent::nouvelle(vec2(x, y), vec2(x + 9. * s, y + s * (long + 30.)), pas * 0.98, ombre(c, 0.5)) }.dessiner(ui)
            }
            let e = 46. + 420. * (1. - ferme) + 22. * choc;
            let l1 = [vec2(g, couture(g) - s * (e + 26.)), vec2(g + l, couture(g + l) - s * (e + 26.)), vec2(g + l, couture(g + l) - s * (e - 9.)), vec2(g, couture(g) - s * (e - 9.))];
            ui.forme(&moteur::ui::dechire(&l1, 3., 17., 70 + bas as u32), &encre())
        }
        // Les noms, en travers, chacun de son côté.
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let a = vient(t, 0.42 + 0.06 * i as f32, 0.18);
            if a <= 0. {
                continue;
            }
            let cale = if i == 0 { 0. } else { 1. };
            let mut st = Style { cale, angle: -0.0995, ..titre(300., OS) };
            st.taille *= (900. / ui.largeur(&f[i].nom, &st)).min(1.);
            let x = 960. + s * (870. + 330. * (1. - a)) - s * 10. * lent;
            let y = if i == 0 { 176. + (300. - st.taille) * 0.5 } else { 742. };
            let noir = Style { couleur: teinte(ENCRE), contour: teinte(ENCRE), epais: 0.05, ..st };
            fendu(ui, &f[i].nom, x + 9., y + 13., &noir, 8. + 50. * (1. - a), -0.05);
            fendu(ui, &f[i].nom, x, y, &st, 8. + 50. * (1. - a), -0.05);
            let sous = Style { taille: 62., couleur: f[i].couleur, epais: 0.09, ..st };
            ui.texte(&f[i].surnom, x + if i == 0 { 8. } else { -8. }, if i == 0 { y - 88. } else { y + st.taille * 0.7 + 40. }, &sous)
        }
    })
}
