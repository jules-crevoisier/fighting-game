//! Choix du combattant : la page est déchirée en deux couleurs, et les combattants sont les dents d'une mâchoire.

use super::betes;
use super::charte::*;
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Matiere, Style, Ui, dechire, hasard, rect, teinte, voile};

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
        let entree = vient(c.t, 0., 0.32);
        // La déchirure penche ; ses dents s'emboîtent.
        let couture = |y: f32| 960. + (540. - y) * 0.13;
        let mut bord = vec![];
        let (y0, y1) = (-d.y - 10., 1090. + d.y);
        let n = 11;
        for k in 0..=n * 2 {
            let y = y0 + (y1 - y0) * k as f32 / (n * 2) as f32;
            let creux = if k % 2 == 0 { -20. - 44. * hasard(k * 3 + 1) } else { 26. + 50. * hasard(k * 3 + 1) };
            bord.push(vec2(couture(y) + creux, y + 26. * (hasard(k + 90) - 0.5)))
        }
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let loin = 960. + s * (980. + d.x);
            let glisse = Affine2::from_translation(vec2(s * 1050. * (1. - entree), 0.));
            ui.sous(glisse, |ui| {
                let coul = f[i].couleur;
                let mut l = bord.iter().map(|p| *p + vec2(s * 11., 0.)).collect::<Vec<_>>();
                l.extend([vec2(loin, y1), vec2(loin, y0)]);
                ui.forme(&l, &papier(coul));
                // Des coups de brosse venus du bord, secs avant la déchirure.
                for k in 0..5 {
                    let h = |n: u32| hasard(k * 11 + n + 40 * i as u32);
                    let y = 60. + 190. * k as f32 + 90. * h(1);
                    let ton_ = if k % 2 == 0 { ombre(coul, 0.34) } else { ton(coul, 0.30) };
                    ui.pinceau(vec2(loin + s * 120., y + 90.), vec2(960. + s * (170. + 260. * h(2)), y - 60.), 80. + 110. * h(3), voile(ton_, 0.42), 20. + k as f32 * 3.1)
                }
                // Sa bête, immense sur le mur derrière lui, tournée vers l'autre.
                let v = vient(c.bouge[i], 0.02, 0.3);
                let gueule = 0.45 + 0.55 * vient(c.choisi[i], 0., 0.12) * (c.choisi[i] < 50.) as i32 as f32;
                let pose = Affine2::from_translation(vec2(960. + s * (1010. - 60. * v), 150. + 90. * (1. - v))) * Affine2::from_scale(vec2(-s, 1.));
                bete_en(ui, f[i], pose, betes::Vie { t: c.t + 3. * i as f32, gueule, vers: vec2(0.6, -0.5 + 0.4 * (c.t * 0.5 + i as f32).sin()) });
                let trait_ = Matiere::hachures(voile(teinte(ENCRE), 0.16), 13., 0.3);
                let q = [vec2(loin, y1), vec2(loin, 330.), vec2(960. + s * 420., y1)];
                ui.forme(&q, &trait_)
            })
        }
        // Les corps, avec leur ombre d'encre décalée.
        for i in 0..2 {
            let s = if i == 0 { -1. } else { 1. };
            let v = vient(c.bouge[i], 0., 0.22);
            let moitie = if i == 0 { rect(-d.x, 0., 960. + d.x, 1080.) } else { rect(960., 0., 960. + d.x, 1080.) };
            ui.sous(Affine2::from_translation(vec2(s * 150. * (1. - v) - s * 26., 14.)), |ui| ui.forme(&moitie, &corps().silhouette(teinte(ENCRE)).alpha(0.9 * v)));
            let flash = c.choisi[i] < 0.07;
            ui.sous(Affine2::from_translation(vec2(s * 90. * (1. - v), 0.)), |ui| {
                ui.forme(&moitie, &if flash { corps().silhouette(teinte(OS)) } else { corps().alpha(v) })
            })
        }

        // Le bas : une page d'encre arrachée, un nom de chaque côté.
        let monte = 330. * (1. - vient(c.t, 0.12, 0.3));
        ui.sous(Affine2::from_translation(vec2(0., monte)), |ui| {
            let l = [vec2(-d.x - 20., 822.), vec2(500., 850.), vec2(890., 862.), vec2(960., 900.), vec2(1030., 862.), vec2(1420., 848.), vec2(1940. + d.x, 818.), vec2(1940. + d.x, 1110. + d.y), vec2(-d.x - 20., 1110. + d.y)];
            feuille(ui, &l, &encre(), None, 5);
            for i in 0..2 {
                let (s, cale) = if i == 0 { (-1., 0.) } else { (1., 1.) };
                let f = f[i];
                let x = 960. + s * 890.;
                let v = vient(c.bouge[i], 0.03, 0.22);
                // Le nom dépasse de la page ; trop long, il rétrécit.
                let mut st = Style { cale, alpha: v, couleur: f.couleur, ..titre(225., 0) };
                st.taille *= (430. / ui.largeur(&f.nom, &st)).min(1.);
                let y = 1000. - st.taille * 0.7;
                fendu(ui, &f.nom, x + s * -5., y + 7., &Style { couleur: teinte(ENCRE), epais: 0.03, ..st }, 7. + 60. * (1. - v), -0.12);
                fendu(ui, &f.nom, x, y, &st, 7. + 60. * (1. - v), -0.12);
                let bord = x - s * (ui.largeur(&f.nom, &st) + 40.);
                ui.texte(&f.surnom, bord, 890., &Style { cale, ..titre(50., OS) });
                let phrase = ui.dire(&f.mot).into_owned();
                let lignes = coupe(&phrase);
                let st = lignes.iter().fold(mot(33., OS), |st, m| tenir(ui, m, st, 225.));
                for (k, m) in lignes.iter().enumerate() {
                    ui.texte(m, bord, 942. + 36. * k as f32, &Style { cale, ..st })
                }
                const NOTES: [&str; 3] = ["Force", "Vitesse", "Allonge"];
                let st = NOTES.iter().fold(mot(30., OS), |st, n| tenir(ui, n, st, 80.));
                for (k, n) in NOTES.iter().enumerate() {
                    let xb = if i == 0 { 74. + 224. * k as f32 } else { 1190. + 224. * k as f32 };
                    ui.texte(n, xb, 1032., &st);
                    griffes(ui, xb + 90., 1027., f.notes[k], f.couleur, teinte(0x343a3e), c.bouge[i] - 0.05 * k as f32)
                }
            }
            let (haut, bas) = match c.etape {
                0 => ("À TOI", "Choisis ton combattant"),
                1 => ("EN FACE", "Choisis ton adversaire"),
                _ => ("NIVEAU", c.niveau.as_str()),
            };
            ui.texte(haut, 960., 916., &Style { cale: 0.5, ..titre(52., OS) });
            let st = if c.etape < 2 { mot(33., OS) } else { titre(44., VERMILLON) };
            let st = tenir(ui, bas, st, 290.);
            ui.texte(bas, 960., 972., &Style { cale: 0.5, ..st });
        });

        // La mâchoire des combattants.
        let n = c.fiches.len().max(1) as f32;
        let w = (980. / n).min(150.);
        let demi = w * n / 2. + 34.;
        let tombe = -330. * (1. - claque(c.t, 0.16, 0.34));
        ui.sous(Affine2::from_translation(vec2(0., tombe - d.y)), |ui| {
            for (i, f) in c.fiches.iter().enumerate() {
                let x = 960. + (i as f32 - (n - 1.) / 2.) * w;
                let pris = [c.qui[0] == i, c.qui[1] == i && c.etape > 0];
                let ici = pris[c.etape.min(1)];
                let a = if ici { claque(c.bouge[c.etape.min(1)], 0., 0.16) } else { 0. };
                let long = 208. + 26. * (i as f32 * 2.1).sin() + 56. * a;
                dent_portrait(ui, f, x, w * 0.95, long, if pris[0] || pris[1] { 1. } else { 0. }, 300 + i as u32);
                for (k, _) in pris.iter().enumerate().filter(|(_, p)| **p) {
                    // Le jeton du joueur, planté au bout de la dent.
                    let double = pris[0] && pris[1];
                    let q = vec2(x + if double { [-32., 32.][k] } else { 0. }, long + 12.);
                    let t = [vec2(-29., -25.), vec2(27., -28.), vec2(24., 16.), vec2(2., 38.), vec2(-22., 19.)].map(|p| p + q);
                    ui.forme_large(&t, 6., &encre());
                    ui.forme(&t, &os());
                    ui.texte(["1", "2"][k], q.x - 1., q.y - 18., &Style { cale: 0.5, ..titre(42., ENCRE) })
                }
            }
            let l = [vec2(960. - demi - 30., -40.), vec2(960. + demi + 30., -40.), vec2(960. + demi, 26.), vec2(960. + demi * 0.4, 38.), vec2(960. - demi * 0.4, 36.), vec2(960. - demi, 28.)];
            ui.forme(&dechire(&l, 3., 17., 8), &encre())
        });
        let pied = [("Entrée", "A", "Choisir"), ("Échap", "B", "Retour")];
        ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.82), 0., vec2(960., 1026. + monte)), |ui| {
            touches(ui, 0., 0., 0.5, &pied, c.manette, 0xb9b3a4, ENCRE);
        })
    })
}

/// Une phrase en deux lignes à peu près égales.
fn coupe(t: &str) -> Vec<&str> {
    let milieu = t.len() / 2;
    match t.match_indices(' ').min_by_key(|(i, _)| i.abs_diff(milieu)) {
        Some((i, _)) if t.len() > 26 => vec![&t[..i], &t[i + 1..]],
        _ => vec![t],
    }
}
