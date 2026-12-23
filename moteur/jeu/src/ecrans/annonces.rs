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
    ui.sous(p, |ui| {
        let frappe = vient(t, 0., 0.11);
        let taille = if ko { 330. } else if combat { 240. } else { 230. };
        let mut st = Style { cale: 0.5, epais: 0.03, ..titre(taille, OS) };
        st.taille *= (1500. / ui.largeur(texte, &st)).min(1.);
        let secousse = (1. - t / 0.25).max(0.) * 12. * if ko { 2. } else { 1. };
        let pose = Affine2::from_translation(vec2(960. + (t * 90.).sin() * secousse, 250. + (t * 77.).cos() * secousse)) * Affine2::from_scale_angle_translation(Vec2::splat(1.9 - 0.9 * frappe), -0.055, Vec2::ZERO);
        ui.sous(pose, |ui| {
            // Une bande de nuit derrière le mot ; au K.O., elle prend la couleur du vainqueur.
            let passe = vient(t, 0.02, 0.2);
            let h = st.taille * 1.05;
            let c = if ko { c.unwrap_or(teinte(VERMILLON)) } else { teinte(NOIR) };
            lame(ui, [-1500. - h * 0.1, -h * 0.5, 3000. * passe, h], voile(c, 0.82 * (1. - k)));
            ui.texte(texte, 0., -st.taille * 0.36, &Style { alpha: 1. - k, ..st })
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
        let w = l * vient(t, 0., 0.12);
        lame(ui, [if s < 0. { -40. } else { 40. - w }, -12., w, 64.], voile(c, a));
        ui.texte(texte, 0., 0., &Style { couleur: teinte(NOIR), epais: 0., ..st })
    })
}
