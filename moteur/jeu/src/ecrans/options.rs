//! Options : une grande feuille d'os, écrite à l'encre, arrachée sur le côté du combattant.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

#[derive(Clone)]
pub enum Valeur {
    Mot(String),
    /// Une part, de 0 à 1.
    Part(f32),
}
#[derive(Clone)]
pub struct Ligne {
    pub nom: String,
    pub aide: String,
    pub valeur: Valeur,
}
pub struct Options<'a> {
    pub onglets: &'a [&'a str],
    pub onglet: usize,
    pub lignes: &'a [Ligne],
    pub ici: usize,
    pub t: f32,
    pub bouge: f32,
    /// Depuis le dernier changement d'onglet.
    pub tourne: f32,
    pub heure: f32,
    pub manette: bool,
}
pub const GRIS: u32 = 0x8fa0c4;

/// Le fond commun aux réglages et aux commandes : l'écluse et le combattant à droite, la nuit où l'on lit.
pub fn feuille_nuit(ui: &mut Ui, t: f32, heure: f32, titre_: &str) -> f32 {
    let d = debord(ui);
    decor(ui, false, 0.55, Vec4::ZERO, vec2(-260. + 10. * (heure * 0.2).sin(), 20.), 1.45, 0.016);
    let v = vient(t, 0.04, 0.25);
    ui.sous(Affine2::from_translation(vec2(330., 0.)), |ui| corps_poses(ui, v));
    nuit(ui, 0, 2300., 0.99);
    nuit(ui, 0, 1700., 0.95);
    let x = -300. * (1. - vient(t, 0., 0.28));
    ui.texte(titre_, 110. - d.x + x, 84. - d.y, &titre(150., OS));
    x
}

/// Les onglets : une barre passe sous celui qui est ouvert.
pub fn onglets(ui: &mut Ui, mut x: f32, l: &[&str], ouvert: usize, tourne: f32, c: Vec4) {
    for (i, m) in l.iter().enumerate() {
        let st = titre(56., if i == ouvert { OS } else { GRIS });
        let w = ui.largeur(m, &st);
        ui.texte(m, x, 127., &st);
        if i == ouvert {
            ui.forme(&rect(x, 182., w * vient(tourne, 0., 0.16), 7.), &Matiere::uni(c))
        }
        x += w + 62.
    }
}

pub fn dessiner(ui: &mut Ui, f: &Fiche, o: &Options) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let glisse = feuille_nuit(ui, o.t, o.heure, "OPTIONS");
        ui.sous(Affine2::from_translation(vec2(glisse - d.x, 0.)), |ui| {
            onglets(ui, 630., o.onglets, o.onglet, o.tourne, f.couleur);
            for (i, l) in o.lignes.iter().enumerate() {
                let v = vient(o.tourne, 0.03 * i as f32, 0.18);
                let y = 300. + 84. * i as f32;
                let ici = i == o.ici;
                if ici {
                    let e = vient(o.bouge, 0., 0.12);
                    lame(ui, [-600., y - 21., 600. + 1190. * e, 78.], f.couleur)
                }
                let c = if ici { NOIR } else { PALE };
                ui.texte(&l.nom, 110. - 40. * (1. - v), y, &Style { alpha: v, ecart: 0.02, ..titre(50., c) });
                match &l.valeur {
                    Valeur::Mot(m) => {
                        ui.texte(m, 965., y, &Style { cale: 0.5, alpha: v, ecart: 0.02, ..titre(50., c) });
                        if ici {
                            for s in [-1., 1.] {
                                let coup = 8. * (1. - o.bouge / 0.12).max(0.);
                                let a = vec2(965. + s * (212. + coup), y + 18.);
                                ui.forme(&[a + vec2(0., -15.), a + vec2(s * 22., 0.), a + vec2(0., 15.)], &Matiere::uni(teinte(c)))
                            }
                        }
                    }
                    Valeur::Part(v) => {
                        let (x0, w) = (760., 340.);
                        ui.forme(&rect(x0, y + 12., w, 12.), &Matiere::uni(voile(teinte(c), 0.3)));
                        ui.forme(&rect(x0, y + 12., w * v, 12.), &Matiere::uni(teinte(c)));
                        ui.forme(&rect(x0 + w * v - 5., y, 10., 36.), &Matiere::uni(teinte(c)));
                        ui.texte(&format!("{:.0}", v * 100.), 1186., y, &Style { cale: 1., ..titre(50., c) })
                    }
                }
            }
            if let Some(l) = o.lignes.get(o.ici) {
                let st = tenir(ui, &l.aide, mot(38., OS), 1130.);
                ui.texte(&l.aide, 110., 930., &Style { alpha: vient(o.bouge, 0., 0.2), ..st })
            }
            let pied = [("← →", "← →", "Régler"), ("A E", "LB RB", "Page"), ("Échap", "B", "Retour")];
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(110., 1010.)), |ui| {
                touches(ui, 0., 0., 0., &pied, o.manette, PALE, NOIR);
            })
        })
    })
}
