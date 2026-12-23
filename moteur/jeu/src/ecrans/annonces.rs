//! Ce que le combat crie : ROUND, COMBAT, K.O., VICTOIRE.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Style, Ui, teinte, voile};

/// `t` : secondes depuis l'annonce. `c` : couleur de celui qu'elle fête, s'il y en a un.
pub fn dessiner(ui: &mut Ui, texte: &str, t: f32, duree: f32, c: Option<Vec4>) {
    let p = page(ui);
    let ko = texte.starts_with("K.O") || texte == "MISE À MORT";
    let combat = texte.starts_with("COMBAT");
    // Une demi-seconde d'image nue : on voit le coup qui finit avant de lire le mot.
    let (t, duree) = if ko { (t - 0.5, duree - 0.5) } else { (t, duree) };
    if t < 0. {
        return;
    }
    let k = part(t, duree - 0.16, 0.16);
    if k >= 1. {
        return;
    }
    if ko {
        // Deux rangées de crocs entrent dans l'image, sans la fermer.
        machoire(ui, 0.40 * vient(t, 0., 0.12) * (1. - part(t, duree - 0.25, 0.25)), [c.unwrap_or(teinte(VERMILLON)); 2])
    }
    ui.sous(p, |ui| {
        let frappe = vient(t, 0., 0.11);
        let taille = if ko { 330. } else if combat { 280. } else { 230. };
        let mut st = Style { cale: 0.5, epais: 0.03, ..titre(taille, OS) };
        st.taille *= (1500. / ui.largeur(texte, &st)).min(1.);
        let y = 400. - st.taille * 0.36;
        let secousse = (1. - t / 0.25).max(0.) * 12. * if ko { 2. } else { 1. };
        let pose = Affine2::from_translation(vec2(960. + (t * 90.).sin() * secousse, 250. + (t * 77.).cos() * secousse)) * Affine2::from_scale_angle_translation(Vec2::splat(1.9 - 0.9 * frappe), -0.055, Vec2::ZERO);
        // À la sortie, la fente s'ouvre et les deux moitiés s'en vont.
        let e = st.taille * 0.03 + 34. * (1. - vient(t, 0.08, 0.3)) + 1500. * k;
        ui.sous(pose, |ui| {
            let l = ui.largeur(texte, &st) / 2. + 260.;
            let passe = vient(t, 0.02, 0.2);
            // Encre pour les mots de l'arbitre : une couleur de combattant dirait que c'est son tour.
            let bande = teinte(if ko { VERMILLON } else { ENCRE });
            ui.pinceau(vec2(-l, 22.), vec2(-l + 2. * l * passe, -12.), st.taille * 0.98, voile(bande, 1. - k), 21.);
            let noir = Style { couleur: teinte(ENCRE), contour: teinte(ENCRE), epais: 0.045, ..st };
            fendu(ui, texte, 9., y - 400. + 13., &noir, e, -0.12);
            fendu(ui, texte, 0., y - 400., &st, e, -0.12)
        })
    })
}

/// Un mot bref sous la barre de celui qui l'a mérité : CONTRE, PUNITION… `x`, `y` : son bord extérieur ; `s` : -1 à gauche, 1 à droite.
pub fn bref(ui: &mut Ui, texte: &str, x: f32, y: f32, s: f32, t: f32, c: Vec4) {
    let a = 1. - part(t, 0.75, 0.2);
    if a <= 0. {
        return;
    }
    let coup = 1.5 - 0.5 * vient(t, 0., 0.08);
    let pose = Affine2::from_translation(vec2(x + s * 120. * (1. - a), y)) * Affine2::from_scale_angle_translation(Vec2::splat(coup), -0.04 * s, Vec2::ZERO);
    ui.sous(pose, |ui| {
        let st = Style { cale: s * 0.5 + 0.5, epais: 0.07, alpha: a, ..titre(56., OS) };
        let l = ui.largeur(texte, &st) + 90.;
        ui.pinceau(vec2(s * 34., 23.), vec2(s * 34. - s * l * vient(t, 0., 0.12), 15.), 58., voile(c, a), 5.);
        ui.texte(texte, 0., 0., &st)
    })
}
