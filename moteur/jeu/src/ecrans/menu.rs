//! Le menu : une page d'encre mord le mur où se tiennent le combattant et sa bête.

use super::betes::Vie;
use super::charte::*;
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Style, Ui, dechire, teinte};

pub const MOTS: [&str; 5] = ["COMBATTRE", "S’ENTRAÎNER", "COMMANDES", "OPTIONS", "QUITTER"];
const AIDES: [&str; 5] = [
    "Bats-toi contre l’ordinateur.",
    "Douze leçons, une à la fois.",
    "Les touches du clavier et de la manette.",
    "L’image, le son et le jeu.",
    "Fermer Fangshift.",
];

pub fn dessiner(ui: &mut Ui, f: [&Fiche; 2], ici: usize, t: f32, bouge: f32, vie: Vie, manette: bool) {
    let (p, d) = (page(ui), debord(ui));
    ui.sous(p, |ui| {
        let c = f[0].couleur;
        let [g, h, l, b] = toute(ui);
        // Le décor glisse un peu quand on change de ligne, moins que les corps.
        let pousse = 70. * (1. - vient(bouge, 0., 0.35));
        match ici {
            0 => {
                fond(ui, c, vie.t);
                bete(ui, f[0], 500. - pousse, 60., 0.98, 1., vie);
                // L'adversaire arrache sa moitié de l'image.
                let x = 1330. + 900. * (1. - vient(bouge.min(t), 0., 0.22));
                let droite = [vec2(x + 90., h), vec2(g + l, h), vec2(g + l, h + b), vec2(x - 130., h + b)];
                ui.forme(&dechire(&droite.map(|p| p + vec2(-16., 0.)), 16., 60., 5), &encre());
                ui.forme(&dechire(&droite, 16., 60., 5), &papier(f[1].couleur));
                bete(ui, f[1], 2190. + pousse + x - 1330., -30., 1., -1., vie)
            }
            2 => {
                fond(ui, teinte(OS), vie.t);
                bete(ui, f[0], 420. - pousse, -140., 1.5, 1., vie)
            }
            3 | 4 => {
                fond(ui, ton(c, -0.93), vie.t);
                bete(ui, f[0], if ici == 3 { 300. } else { 640. } - pousse, if ici == 3 { -260. } else { 60. }, if ici == 3 { 1.8 } else { 1.1 }, 1., vie)
            }
            _ => mur(ui, f[0], 640. - pousse + d.x * 0.5, 80., 1.12, 1., vie),
        }
        let v = vient(t, 0.05, 0.3);
        ui.sous(Affine2::from_translation(vec2(120. * (1. - v), 0.)), |ui| corps_ombres(ui, v, vec2(-26., 14.)));
        lambeaux(ui, c, vie.t);
        morsure(ui, 640., vient(t, 0., 0.26), None);
        marque(ui, 84. - d.x, 74. - d.y, 116., OS);
        colonne(ui, &Colonne { mots: &MOTS, ici, t, bouge, x: 92. - d.x, y: 300., taille: 122., c });
        let a = vient(bouge, 0.04, 0.2);
        let st = tenir(ui, AIDES[ici], mot(35., OS), 530.);
        ui.texte(AIDES[ici], 92. - d.x, 948., &Style { alpha: a, ..st });
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(92. - d.x, 1016. + d.y)), |ui| {
            touches(ui, 0., 0., 0., &[("↑ ↓", "↑ ↓", "Choisir"), ("Entrée", "A", "Valider")], manette, 0xb9b3a4, ENCRE);
        })
    })
}
