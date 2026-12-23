//! Choix du combattant : la page est déchirée en deux couleurs, et les combattants sont les dents d'une mâchoire.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Style, Ui, rect, teinte, voile};

/// Où l'image des deux corps se partage : Bastien et ses gants prennent plus de place.
pub const PARTAGE: f32 = 0.47;

#[derive(Clone, Default)]
pub struct Choix {
    pub fiches: Vec<Fiche>,
    pub qui: [usize; 2],
    /// Qui choisit maintenant : 0 toi, 1 l'adversaire, 2 le niveau.
    pub etape: usize,
    pub niveau: String,
    /// Secondes depuis l'entrée, depuis le dernier déplacement et depuis chaque validation (très grand : pas encore).
    pub t: f32,
    pub bouge: [f32; 2],
    pub choisi: [f32; 2],
    pub manette: bool,
}

pub fn dessiner(c: &Choix, ui: &mut Ui) {
    let (p, d) = (page(ui), debord(ui));
    let f = c.qui.map(|i| &c.fiches[i]);
    ui.sous(p, |ui| {
        let entree = vient(c.t, 0., 0.5);
        decor(ui, true, 0.85, Vec4::ZERO, vec2(12. * (c.t * 0.2).sin(), 0.), 1.06 + 0.06 * (1. - entree), 0.005);
        // Deux camps, deux lumières : la couleur de chacun éclaire son côté.
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let a = vient(c.bouge[i], 0., 0.4);
            lueur(ui, vec2(960. + s * (560. + d.x), 470.), 900., voile(f[i].couleur, 0.14 * a))
        }
        nuit(ui, 2, 340., 0.85);
        poussieres(ui, teinte(LANTERNE), c.t);
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let v = vient(c.bouge[i], 0., 0.22);
            let moitie = if i == 0 { rect(-d.x, 0., 1920. * PARTAGE + d.x, 1080. + d.y) } else { rect(1920. * PARTAGE, 0., 1920. * (1. - PARTAGE) + d.x, 1080. + d.y) };
            let flash = c.choisi[i] < 0.07;
            // Celui qu'on n'a pas encore choisi reste dans l'ombre.
            let jour = if i == 1 && c.etape == 0 { 0.8 } else { 1. };
            ui.sous(Affine2::from_translation(vec2(s * 110. * (1. - v), 0.)), |ui| {
                ui.forme(&moitie, &corps().silhouette(teinte(NOIR)).alpha(v));
                ui.forme(&moitie, &if flash { corps().silhouette(teinte(OS)) } else { corps().alpha(v * jour) })
            })
        }
        nuit(ui, 3, 620., 0.98);
        let monte = 200. * (1. - vient(c.t, 0.12, 0.3));
        ui.sous(Affine2::from_translation(vec2(0., monte + d.y)), |ui| {
            for i in 0..2 {
                let (s, cale) = if i == 0 { (-1., 0.) } else { (1., 1.) };
                let f = f[i];
                let x = 960. + s * (850. + d.x);
                let v = vient(c.bouge[i], 0.03, 0.22);
                let st = Style { cale, alpha: v, ..tenir(ui, &f.nom, titre(210., OS), 620.) };
                let glisse = s * 60. * (1. - v);
                ui.texte(&f.nom, x + glisse, 736. + (210. - st.taille) * 0.7, &st);
                ui.texte(&f.surnom, x, 684., &Style { cale, couleur: f.couleur, ecart: 0.04, ..titre(46., OS) });
                let st = tenir(ui, &f.mot, mot(36., OS), 620.);
                ui.texte(&f.mot, x, 906., &Style { cale, ..st });
                const NOTES: [&str; 3] = ["Force", "Vitesse", "Allonge"];
                for (k, n) in NOTES.iter().enumerate() {
                    let xb = if i == 0 { x + 210. * k as f32 } else { x - 210. * (3 - k) as f32 + 24. };
                    ui.texte(n, xb, 966., &tenir(ui, n, mot(28., PALE), 180.));
                    for j in 0..5 {
                        let plein = vient(c.bouge[i], 0.05 * k as f32 + 0.03 * j as f32, 0.15);
                        let q = rect(xb + 37. * j as f32, 1002., 32., 8.);
                        ui.forme(&q, &Matiere::uni(voile(teinte(OS), 0.20)));
                        if j < f.notes[k] {
                            ui.forme(&q, &Matiere::uni(voile(f.couleur, plein)))
                        }
                    }
                }
            }
        });

        // Les combattants, au milieu en bas ; ce qu'on choisit est écrit au-dessus d'eux.
        let (haut, bas) = match c.etape {
            0 => ("CHOISIS TON COMBATTANT", ""),
            1 => ("CHOISIS TON ADVERSAIRE", ""),
            _ => ("NIVEAU", c.niveau.as_str()),
        };
        let st = tenir(ui, haut, Style { cale: 0.5, ..titre(58., OS) }, 700.);
        ui.texte(haut, 960., 52. - d.y - 80. * (1. - entree), &st);
        if !bas.is_empty() {
            let st = Style { cale: 0.5, ..titre(84., OS) };
            let l = ui.largeur(bas, &st) / 2. + 60.;
            lame(ui, [960. - l, 112. - d.y, 2. * l, 92.], teinte(OS));
            ui.texte(bas, 966., 128. - d.y, &Style { couleur: teinte(NOIR), ..st })
        }
        let n = c.fiches.len().max(1);
        let w = (560. / n as f32).min(168.);
        for (i, f) in c.fiches.iter().enumerate() {
            let x = 960. + (i as f32 - n as f32 / 2.) * (w + 10.) + 5.;
            let v = vient(c.t, 0.16 + 0.04 * i as f32, 0.25);
            let pris = [c.qui[0] == i, c.qui[1] == i && c.etape > 0];
            let ici = pris[c.etape.min(1)];
            let a = if ici { vient(c.bouge[c.etape.min(1)], 0., 0.14) } else { 0. };
            let y = 770. + d.y - 16. * a + 260. * (1. - v);
            let q = rect(x, y, w, w * 1.1);
            for (k, _) in pris.iter().enumerate().filter(|(_, p)| **p) {
                // Le cadre dit qui l'a pris, dans sa couleur.
                let e = if k == 0 { 6. } else if pris[0] { 12. } else { 6. };
                ui.forme_large(&q, e, &Matiere::uni(teinte([OS, LANTERNE][k])))
            }
            ui.forme(&q, &Matiere::uni(teinte(NOIR)));
            ui.sous(Affine2::from_translation(vec2(x + w / 2., y + w * 0.5)), |ui| lueur(ui, Vec2::ZERO, w * 0.5, voile(f.couleur, 0.55)));
            let im = Matiere::image(f.portrait, [x - w * 0.05, y, w * 1.1, w * 1.1]);
            ui.forme(&q, &im.alpha(if pris[0] || pris[1] { 1. } else { 0.45 }));
            for (k, _) in pris.iter().enumerate().filter(|(_, p)| **p) {
                let q = [x, x + w - 34.][k];
                ui.forme(&rect(q, y + w * 1.1 - 34., 34., 34.), &Matiere::uni(teinte([OS, LANTERNE][k])));
                ui.texte(["1", "2"][k], q + 17., y + w * 1.1 - 28., &Style { cale: 0.5, ..titre(32., NOIR) })
            }
        }
        let pied = [("Entrée", "A", "Choisir"), ("Échap", "B", "Retour")];
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.76), 0., vec2(960., 1010. + monte + d.y)), |ui| {
            touches(ui, 0., 0., 0.5, &pied, c.manette, PALE, NOIR);
        })
    })
}
