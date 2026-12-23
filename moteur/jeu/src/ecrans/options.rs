//! Options et commandes : une grande feuille d'os, écrite à l'encre, arrachée sur le côté du combattant.

use super::betes::Vie;
use super::charte::*;
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Matiere, Style, Ui, dechire, teinte};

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
    pub vie: Vie,
    pub manette: bool,
}
const GRIS: u32 = 0x6a665c;

fn feuille_os(ui: &mut Ui, f: &Fiche, t: f32, vie: Vie, titre_: &str) -> f32 {
    let d = debord(ui);
    mur(ui, f, 860. + d.x * 0.5, 90., 1.08, 1., vie);
    let v = vient(t, 0.04, 0.25);
    ui.sous(Affine2::from_translation(vec2(330., 0.)), |ui| corps_ombres(ui, v, vec2(-26., 14.)));
    let x = -1500. * (1. - vient(t, 0., 0.28));
    ui.sous(Affine2::from_translation(vec2(x, 0.)), |ui| {
        let l = [vec2(-d.x - 40., -d.y - 40.), vec2(1330., -d.y - 40.), vec2(1286., 300.), vec2(1322., 560.), vec2(1262., 830.), vec2(1300., 1120. + d.y), vec2(-d.x - 40., 1120. + d.y)];
        feuille(ui, &l, &os(), Some(teinte(ENCRE)), 31);
        fendu(ui, titre_, 92. - d.x, 78., &titre(176., ENCRE), 6., -0.12)
    });
    x
}

pub fn dessiner(ui: &mut Ui, f: &Fiche, o: &Options) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let glisse = feuille_os(ui, f, o.t, o.vie, "OPTIONS");
        ui.sous(Affine2::from_translation(vec2(glisse - d.x, 0.)), |ui| {
            // Les onglets : l'encre passe sous celui qui est ouvert.
            let mut x = 630.;
            for (i, m) in o.onglets.iter().enumerate() {
                let st = titre(62., if i == o.onglet { OS } else { GRIS });
                let l = ui.largeur(m, &st);
                if i == o.onglet {
                    ui.pinceau(vec2(x - 34., 152.), vec2(x - 34. + (l + 110.) * vient(o.tourne, 0., 0.16), 146.), 88., teinte(ENCRE), 8. + i as f32)
                }
                ui.texte(m, x, 127., &st);
                x += l + 74.
            }
            for (i, l) in o.lignes.iter().enumerate() {
                let v = vient(o.tourne, 0.03 * i as f32, 0.18);
                let y = 300. + 84. * i as f32;
                let ici = i == o.ici;
                if ici {
                    let e = vient(o.bouge, 0., 0.12);
                    let q = [vec2(50., y - 20.), vec2(50. + 1160. * e, y - 25.), vec2(50. + 1150. * e, y + 58.), vec2(56., y + 60.)];
                    ui.forme(&dechire(&q, 2.6, 18., 200), &encre())
                }
                let c = if ici { OS } else { ENCRE };
                ui.texte(&l.nom, 92. - 40. * (1. - v), y, &Style { alpha: v, ecart: 0.02, ..titre(50., c) });
                match &l.valeur {
                    Valeur::Mot(m) => {
                        ui.texte(m, 965., y, &Style { cale: 0.5, alpha: v, ecart: 0.02, ..titre(50., c) });
                        if ici {
                            for s in [-1., 1.] {
                                let coup = 8. * (1. - o.bouge / 0.12).max(0.);
                                let a = vec2(965. + s * (212. + coup), y + 18.);
                                ui.forme(&moteur::ui::croc(a, a + vec2(s * 32., 0.), 34., 0.), &papier(f.couleur))
                            }
                        }
                    }
                    Valeur::Part(v) => {
                        // La même barre que la vie, mordue au même endroit.
                        let (x0, w) = (760., 340.);
                        let q = |a: f32, b: f32, h: f32| [vec2(a, y + 18. - h), vec2(b + 7., y + 18. - h), vec2(b - 7., y + 18. - h * 0.3), vec2(b + 5., y + 18. + h * 0.2), vec2(b - 9., y + 18. + h * 0.6), vec2(b + 3., y + 18. + h), vec2(a, y + 18. + h)];
                        ui.forme(&dechire(&[vec2(x0 - 9., y - 8.), vec2(x0 + w + 14., y - 8.), vec2(x0 + w + 12., y + 44.), vec2(x0 - 9., y + 44.)], 1.6, 14., 44), &papier(teinte(if ici { 0x343a3e } else { 0xc4b9a2 })));
                        if *v > 0.01 {
                            let m = if ici { Matiere::os(teinte(0xfff4e0), [x0, y, w, 36.]) } else { encre() };
                            ui.forme(&q(x0, x0 + w * v, 17.), &m)
                        }
                        ui.texte(&format!("{:.0}", v * 100.), 1186., y, &Style { cale: 1., ..titre(50., c) })
                    }
                }
            }
            if let Some(l) = o.lignes.get(o.ici) {
                ui.texte(&l.aide, 92., 930., &Style { alpha: vient(o.bouge, 0., 0.2), ..mot(34., ENCRE) })
            }
            let pied = [("← →", "← →", "Régler"), ("A E", "LB RB", "Page"), ("Échap", "B", "Retour")];
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(92., 1010.)), |ui| touches(ui, 0., 0., 0., &pied, o.manette, ENCRE, OS))
        })
    })
}

/// Les touches : ce qu'on fait, au clavier, à la manette.
pub fn commandes(ui: &mut Ui, f: &Fiche, l: &[(&str, &str, &str)], t: f32, vie: Vie, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let glisse = feuille_os(ui, f, t, vie, "COMMANDES");
        ui.sous(Affine2::from_translation(vec2(glisse - d.x, 0.)), |ui| {
            let pas = (640. / l.len() as f32).min(74.);
            for (x, m, a) in [(640., "CLAVIER", !manette), (980., "MANETTE", manette)] {
                ui.texte(m, x, 262., &titre(40., if a { ENCRE } else { GRIS }))
            }
            for (i, (nom, k, m)) in l.iter().enumerate() {
                let v = vient(t, 0.12 + 0.025 * i as f32, 0.2);
                let y = 330. + pas * i as f32;
                ui.texte(nom, 92. - 40. * (1. - v), y, &Style { alpha: v, ecart: 0.02, ..titre(42., ENCRE) });
                for (x, m, a) in [(640., k, !manette), (980., m, manette)] {
                    touches(ui, x, y + 2., 0., &[(m, m, "")], false, if a { ENCRE } else { GRIS }, OS)
                }
                if i + 1 < l.len() {
                    ui.pinceau(vec2(92., y + pas - 16.), vec2(1220., y + pas - 18.), 4., moteur::ui::voile(teinte(ENCRE), 0.35), i as f32)
                }
            }
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(92., 1010.)), |ui| touches(ui, 0., 0., 0., &[("Échap", "B", "Retour")], manette, ENCRE, OS))
        })
    })
}
