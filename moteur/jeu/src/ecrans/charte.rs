//! La charte de Fangshift : encre, os, une couleur par combattant, et les quelques formes dont tout est fait.
//! Les mesures sont en points de maquette, sur 1920 x 1080 ; la pose de l'affichage les met à l'échelle de l'écran.

use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Police, Style, Ui, croc, dechire, hasard, teinte};

pub const ENCRE: u32 = 0x0b1016;
pub const NUIT: u32 = 0x12302f;
pub const OS: u32 = 0xf2e8d5;
pub const VERMILLON: u32 = 0xe5341f;

pub fn encre() -> Matiere {
    Matiere::papier(teinte(ENCRE), 0.035)
}
pub fn os() -> Matiere {
    Matiere::papier(teinte(OS), 0.10)
}
pub fn papier(c: Vec4) -> Matiere {
    Matiere::papier(c, 0.10)
}
/// La même couleur, plus claire ou plus sombre.
pub fn ton(c: Vec4, k: f32) -> Vec4 {
    let vers = if k > 0. { teinte(OS) } else { teinte(ENCRE) };
    let mut r = c.lerp(vers, k.abs());
    r.w = c.w;
    r
}
pub fn titre(taille: f32, c: u32) -> Style {
    Style { epais: 0., ..Style::nouveau(Police::Titre, taille, c) }
}
pub fn mot(taille: f32, c: u32) -> Style {
    Style { epais: 0., ecart: 0.012, ..Style::nouveau(Police::Texte, taille, c) }
}

// Le temps des mouvements, en secondes.
/// De 0 à 1 entre `a` et `a + d`, vite puis doucement.
pub fn vient(t: f32, a: f32, d: f32) -> f32 {
    1. - (1. - ((t - a) / d).clamp(0., 1.)).powi(4)
}
/// Pareil, en dépassant un peu l'arrivée avant de s'y poser.
pub fn claque(t: f32, a: f32, d: f32) -> f32 {
    let x = ((t - a) / d).clamp(0., 1.) - 1.;
    1. + 2.6 * x * x * x + 1.6 * x * x
}
pub fn part(t: f32, a: f32, d: f32) -> f32 {
    ((t - a) / d).clamp(0., 1.).powi(3)
}

/// Pose centrée en haut de l'écran : x compté depuis le milieu.
pub fn haut(ui: &Ui) -> Affine2 {
    let k = ui.k();
    Affine2::from_scale_angle_translation(Vec2::splat(k), 0., vec2(ui.ecran[0] / 2., 0.))
}
/// Pose de la maquette entière, centrée dans l'écran.
pub fn page(ui: &Ui) -> Affine2 {
    let k = ui.k();
    Affine2::from_scale_angle_translation(Vec2::splat(k), 0., vec2(ui.ecran[0] - 1920. * k, ui.ecran[1] - 1080. * k) / 2.)
}
/// Ce qui dépasse de la maquette à gauche et à droite, en haut et en bas, sur un écran d'une autre forme.
pub fn debord(ui: &Ui) -> Vec2 {
    let k = ui.k();
    vec2(ui.ecran[0] / k - 1920., ui.ecran[1] / k - 1080.) / 2.
}
pub fn miroir() -> Affine2 {
    Affine2::from_scale(vec2(-1., 1.))
}

/// Un morceau de papier déchiré, avec sa tranche plus claire ou plus sombre dessous.
pub fn feuille(ui: &mut Ui, l: &[Vec2], m: &Matiere, tranche: Option<Vec4>, graine: u32) {
    if let Some(c) = tranche {
        ui.forme(&dechire(l, 5., 17., graine + 7).iter().map(|p| *p + vec2(3., 5.)).collect::<Vec<_>>(), &papier(c))
    }
    ui.forme(&dechire(l, 3.2, 14., graine), m)
}

/// Un croc plein : trait d'encre, couleur, et le côté qui prend la lumière.
pub fn dent(ui: &mut Ui, a: Vec2, b: Vec2, w: f32, courbe: f32, c: Vec4, contour: f32) {
    let l = croc(a, b, w, courbe);
    if contour > 0. {
        ui.forme_large(&l, contour, &encre())
    }
    ui.forme(&l, &papier(ton(c, -0.34)));
    // La face éclairée : le même croc, plus mince, collé à un bord.
    let cote = (b - a).perp().normalize_or_zero();
    ui.forme(&croc(a + cote * w * 0.13, b, w * 0.72, courbe * 1.02), &papier(c));
    ui.forme(&croc(a.lerp(b, 0.1) + cote * w * 0.27, a.lerp(b, 0.72) + cote * w * 0.05, w * 0.13, courbe), &papier(ton(c, 0.62)))
}

/// Deux rangées de crocs qui se referment sur l'écran ; `f` : 0 ouvert, 1 fermé.
pub fn machoire(ui: &mut Ui, f: f32, c: Vec4) {
    if f <= 0. {
        return;
    }
    let (page, d) = (page(ui), debord(ui));
    let (g, l, h) = (-d.x, 1920. + 2. * d.x, 1080. + 2. * d.y);
    ui.sous(page, |ui| {
        let n = (l / 175.).round() as i32;
        let w = l / n as f32;
        for bas in [false, true] {
            let s = if bas { -1. } else { 1. };
            let bord = if bas { 1080. + d.y } else { -d.y };
            // Les pointes se croisent au milieu quand tout est fermé.
            let gencive = bord + s * (f * (h / 2. + 20.) - 250.);
            let dents = |ui: &mut Ui, recul: f32, m: &Matiere| {
                for i in -1..=n {
                    let x = g + w * (i as f32 + if bas { 1. } else { 0.5 });
                    let long = 235. + 70. * hasard(i as u32 * 13 + bas as u32 * 5 + 3);
                    let a = vec2(x, gencive - s * (recul + 30.));
                    ui.forme(&croc(a, a + vec2(18. * s, s * long), w * 1.16, 0.05), m)
                }
                let (y0, y1) = (bord - s * 400., gencive - s * recul);
                ui.forme(&[vec2(g - 40., y0), vec2(g + l + 40., y0), vec2(g + l + 40., y1), vec2(g - 40., y1)], m)
            };
            dents(ui, -26., &papier(c));
            dents(ui, 0., &encre())
        }
    })
}
