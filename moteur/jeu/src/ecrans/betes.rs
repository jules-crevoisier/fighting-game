//! Les bêtes, dessinées d'un trait d'encre pour les écrans. Elles regardent vers la droite, dans un carré de 1000 points.

use super::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Ui, croc, dechire, souple};

#[derive(Clone, Copy, PartialEq, Default, Debug)]
pub enum Bete {
    #[default]
    Murene,
    Dogue,
}

fn points(l: &[(f32, f32)]) -> Vec<Vec2> {
    l.iter().map(|&(x, y)| vec2(x, y)).collect()
}
/// Des crocs plantés de `a` à `b`, tous dirigés vers `d`.
fn rangee(ui: &mut Ui, a: Vec2, b: Vec2, d: Vec2, n: i32, w: f32, m: &Matiere) {
    for i in 0..n {
        let t = i as f32 / (n - 1).max(1) as f32;
        let k = [1.25, 0.7, 0.95, 0.6, 0.85, 0.5][i as usize % 6];
        let p = a.lerp(b, t);
        ui.forme(&croc(p, p + d * k, w, 0.1), m)
    }
}

/// Ce que fait la bête à cet instant.
#[derive(Clone, Copy, Default)]
pub struct Vie {
    /// Temps, pour qu'elle respire, ondule et cligne.
    pub t: f32,
    /// De 0 fermée à 1 grande ouverte.
    pub gueule: f32,
    /// Où elle regarde, de -1 à 1 : la tête suit l'oeil.
    pub vers: Vec2,
}
pub fn dessiner(ui: &mut Ui, b: Bete, pose: Affine2, corps: &Matiere, dents: Vec4, v: Vie) {
    let ivoire = papier(dents);
    let Vie { t, gueule, vers } = v;
    // La tête flotte au bout du cou ; le corps suit en retard.
    let tete = vec2(20. * (t * 0.9).sin(), 15. * (t * 1.25 + 0.8).sin()) + vers * vec2(20., 46.);
    let penche = 0.03 * (t * 0.7).sin() + 0.10 * vers.y;
    ui.sous(pose, |ui| match b {
        Bete::Murene => {
            // Le corps : un ruban qui ondule, avec sa nageoire en dents de scie sur le dos.
            let dos = [(-40., 1120., 150.), (-70., 900., 165.), (30., 690., 172.), (230., 590., 168.), (330., 440., 160.), (330., 300., 158.), (430., 205., 150.), (560., 185., 128.)];
            let dos: Vec<(Vec2, f32)> = dos.iter().enumerate().map(|(i, &(x, y, w))| (vec2(x + 26. * (t * 1.3 + i as f32 * 0.9).sin() * (1. - (i as f32 - 4.) / 4.).min(1.), y) + tete * (i as f32 / 7.).powi(2), w * (1. + 0.025 * (t * 1.6 + i as f32 * 0.5).sin()))).collect();
            let n = dos.len();
            let cote = |i: usize| (dos[(i + 1).min(n - 1)].0 - dos[i.saturating_sub(1)].0).perp().normalize_or_zero();
            let mut l: Vec<Vec2> = (0..n).map(|i| dos[i].0 + cote(i) * dos[i].1).collect();
            l.extend((0..n).rev().map(|i| dos[i].0 - cote(i) * dos[i].1));
            let l = souple(&l);
            let arete: Vec<Vec2> = (0..n).map(|i| dos[i].0 - cote(i) * (dos[i].1 + 34.)).collect();
            let mut nageoire = dechire(&arete, 0., 1e4, 0);
            nageoire = (0..n - 1).flat_map(|i| (0..5).map(move |k| (i, k as f32 / 5.))).map(|(i, k)| nageoire[i].lerp(nageoire[i + 1], k) + cote(i) * if (k * 5.) as i32 % 2 == 0 { 26. } else { -14. }).collect();
            nageoire.extend((0..n).rev().map(|i| dos[i].0));
            ui.forme(&nageoire, corps);
            ui.forme(&l, corps);
            let cou = Affine2::from_translation(vec2(560., 210.) + tete) * Affine2::from_angle(penche) * Affine2::from_translation(vec2(-560., -210.));
            let ouvre = 0.36 * gueule + 0.02 * (t * 1.7).sin();
            let bas = Affine2::from_translation(vec2(560., 210.)) * Affine2::from_angle(ouvre * 0.75) * Affine2::from_translation(vec2(-560., -210.));
            let haut = Affine2::from_translation(vec2(560., 210.)) * Affine2::from_angle(-ouvre * 0.6) * Affine2::from_translation(vec2(-560., -210.));
            ui.sous(cou * bas, |ui| {
                rangee(ui, vec2(930., 262.), vec2(690., 262.), vec2(-22., -74.), 6, 30., &ivoire);
                ui.forme(&souple(&points(&[(440., 200.), (600., 236.), (760., 262.), (900., 252.), (968., 246.), (968., 246.), (950., 310.), (840., 352.), (680., 366.), (520., 350.), (400., 300.)])), corps)
            });
            ui.sous(cou * haut, |ui| {
                rangee(ui, vec2(985., 196.), vec2(700., 206.), vec2(-30., 92.), 6, 36., &ivoire);
                ui.forme(&souple(&points(&[(400., 250.), (420., 110.), (540., 30.), (680., 18.), (830., 62.), (950., 118.), (1010., 160.), (1000., 206.), (1000., 206.), (880., 214.), (740., 222.), (600., 246.)])), corps);
                crate::barres::regard(ui, vec2(748., 112.), dents, crate::barres::Oeil::Ouvert, t * 60. + 40., vers)
            })
        }
        Bete::Dogue => {
            let souffle = 15. * (t * 1.6).sin();
            let ouvre = 0.30 * gueule + 0.015 * (t * 1.9).sin();
            let autour = |a: f32| Affine2::from_translation(vec2(560., 400.) + tete * 0.8) * Affine2::from_angle(penche) * Affine2::from_angle(a) * Affine2::from_translation(vec2(-560., -400.));
            // Encolure, poitrail et dos : une masse.
            let l = [(300., 170.), (190., 250. - souffle), (60., 400. - souffle), (-120., 620. - souffle), (-220., 860.), (-260., 1130.), (-260., 1130.), (760., 1130.), (760., 1130.), (770., 900.), (700., 720.), (620., 600.), (600., 440.), (480., 200.)];
            ui.forme(&souple(&points(&l)), corps);
            ui.sous(autour(ouvre), |ui| {
                rangee(ui, vec2(880., 492.), vec2(700., 508.), vec2(6., -84.), 4, 44., &ivoire);
                ui.forme(&souple(&points(&[(480., 420.), (640., 470.), (780., 486.), (900., 470.), (935., 500.), (920., 580.), (800., 640.), (640., 650.), (440., 640.)])), corps)
            });
            ui.sous(autour(-ouvre * 0.55), |ui| {
                rangee(ui, vec2(905., 418.), vec2(720., 440.), vec2(-4., 96.), 4, 50., &ivoire);
                // Crâne carré, front plissé, museau court, babine qui pend.
                let crane = [(260., 420.), (270., 230.), (318., 140.), (330., 40.), (330., 40.), (430., 92.), (520., 118.), (640., 122.), (716., 176.), (736., 232.), (736., 232.), (830., 226.), (930., 246.), (972., 300.), (962., 372.), (940., 430.), (940., 430.), (860., 452.), (790., 520.), (700., 540.), (620., 480.), (480., 540.)];
                ui.forme(&souple(&points(&crane)), corps);
                crate::barres::regard(ui, vec2(652., 226.), dents, crate::barres::Oeil::Ouvert, t * 60. + 90., vers)
            })
        }
    })
}
