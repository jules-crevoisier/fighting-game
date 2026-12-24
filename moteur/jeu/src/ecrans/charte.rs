//! La charte de Fangshift : encre, os, une couleur par combattant, et les quelques formes dont tout est fait.
//! Les mesures sont en points de maquette, sur 1920 x 1080 ; la pose de l'affichage les met à l'échelle de l'écran.

use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Police, Style, Ui, croc, hasard, teinte, voile};

pub const ENCRE: u32 = 0x0b1016;
pub const OS: u32 = 0xf8f4ec;
/// Le texte qui passe après, et ce qu'on n'a pas choisi.
pub const PALE: u32 = 0xc8d6f0;
pub const VERMILLON: u32 = 0xe5341f;
/// La nuit profonde : fonds et panneaux.
pub const NOIR: u32 = 0x060c1e;
/// La lumière des lanternes, dans les poussières.
pub const LANTERNE: u32 = 0xffb870;

pub fn encre() -> Matiere {
    Matiere::papier(teinte(ENCRE), 0.035)
}
pub fn os() -> Matiere {
    Matiere::papier(teinte(OS), 0.10)
}
pub fn papier(c: Vec4) -> Matiere {
    Matiere::papier(c, 0.10)
}
/// Le même style, réduit s'il le faut pour que la ligne tienne dans `large`.
pub fn tenir(ui: &Ui, t: &str, s: Style, large: f32) -> Style {
    let l = ui.largeur(t, &s);
    Style { taille: s.taille * (large / l.max(1.)).min(1.), ..s }
}
/// La même couleur, plus claire ou plus sombre.
pub fn ton(c: Vec4, k: f32) -> Vec4 {
    let vers = if k > 0. { teinte(OS) } else { teinte(ENCRE) };
    let mut r = c.lerp(vers, k.abs());
    r.w = c.w;
    r
}
pub fn titre(taille: f32, c: u32) -> Style {
    Style { epais: 0., ..Style::nouveau(Police::Gras, taille, c) }
}
/// La police à crocs : le nom du jeu, et rien d'autre.
pub fn logo(taille: f32, c: u32) -> Style {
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

/// Un croc d'ivoire, de la racine `a` à la pointe `b`. `plein` : jusqu'où sa couleur a coulé.
#[derive(Clone, Copy)]
pub struct Dent {
    pub a: Vec2,
    pub b: Vec2,
    pub w: f32,
    pub courbe: f32,
    pub c: Vec4,
    pub plein: f32,
    pub ivoire: Vec4,
    pub contour: f32,
    pub bord: Vec4,
    pub graine: f32,
}
impl Dent {
    pub fn nouvelle(a: Vec2, b: Vec2, w: f32, c: Vec4) -> Self {
        Dent { a, b, w, courbe: 0.08, c, plein: 1., ivoire: teinte(OS), contour: 5., bord: teinte(ENCRE), graine: 1. }
    }
    pub fn dessiner(&self, ui: &mut Ui) {
        let d = self.b - self.a;
        let long = d.length();
        // Dans son repère, le croc descend toujours : la matière suit sa longueur.
        let pose = Affine2::from_angle_translation(d.to_angle() - std::f32::consts::FRAC_PI_2, self.a);
        ui.sous(pose, |ui| {
            let l = croc(Vec2::ZERO, vec2(0., long), self.w, self.courbe);
            if self.contour > 0. {
                ui.forme_large(&l, self.contour, &papier(self.bord))
            }
            ui.forme(&l, &Matiere::ivoire(self.ivoire, self.c, self.plein, self.graine, [-self.w * 0.56, 0., self.w * 1.12, long]))
        })
    }
}

/// Un pan de nuit qui traverse l'écran : `f` va de 0 à 1 pour le couvrir, puis de 1 à 2 pour le découvrir.
pub fn balai(ui: &mut Ui, f: f32) {
    let page = page(ui);
    ui.sous(page, |ui| {
        let [g, y, l, h] = toute(ui);
        // Ses bords penchent comme les lettres.
        let p = h * 0.21;
        let x = |f: f32| g - p + (l + p) * f.clamp(0., 1.);
        let (de, a) = (x(f - 1.), x(f));
        let bas = |f: f32| if f >= 1. { 0. } else { p };
        if a > de {
            let fin = if f >= 1. { g + l + p } else { a + p };
            ui.forme(&[vec2(if f <= 1. { g } else { de + p }, y), vec2(fin, y), vec2(fin - bas(f), y + h), vec2(if f <= 1. { g } else { de }, y + h)], &Matiere::uni(teinte(NOIR)))
        }
    })
}
/// Deux battants de nuit qui se ferment sur l'écran, le bord de chacun brûlant de sa couleur ; `f` : 0 ouvert, 1 fermé.
pub fn portes(ui: &mut Ui, f: f32, c: [Vec4; 2]) {
    if f <= 0. {
        return;
    }
    let page = page(ui);
    ui.sous(page, |ui| {
        let [_, y, l, h] = toute(ui);
        let p = h * 0.21;
        for i in 0..2 {
            let s = [-1., 1.][i];
            let bord = 960. + s * (l / 2. + p) * (1. - f);
            let loin = 960. + s * (l / 2. + p + 4.);
            let (haut, bas) = (vec2(bord + p / 2., y), vec2(bord - p / 2., y + h));
            ui.forme(&[haut, bas, vec2(loin, y + h), vec2(loin, y)], &Matiere::uni(teinte(NOIR)));
            // La lueur s'éteint vers le dehors.
            for k in 0..14 {
                let (a, b) = (s * 16. * k as f32, s * 16. * (k + 1) as f32);
                let force = 0.5 * (1. - k as f32 / 14.).powi(3);
                ui.forme(&[haut + vec2(a, 0.), haut + vec2(b, 0.), bas + vec2(b, 0.), bas + vec2(a, 0.)], &Matiere::uni(voile(c[i], force)))
            }
            ui.forme(&[haut, haut + vec2(s * 7., 0.), bas + vec2(s * 7., 0.), bas], &Matiere::uni(c[i]));
        }
    })
}

/// Un titre fendu : une ligne le traverse et ses deux moitiés glissent de `e` points.
pub fn fendu(ui: &mut Ui, t: &str, x: f32, y: f32, s: &Style, e: f32, pente: f32) {
    // Seul le nom du jeu se fend : le reste doit se lire d'un coup d'oeil.
    if s.police != Police::Titre {
        return ui.texte(t, x, y, s);
    }
    for sens in [1., -1.] {
        moitie(ui, t, x, y, s, e, pente, sens)
    }
}
/// Une seule moitié d'un titre fendu : `sens` 1 pour le bas, -1 pour le haut.
pub fn moitie(ui: &mut Ui, t: &str, x: f32, y: f32, s: &Style, e: f32, pente: f32, sens: f32) {
    let l = ui.largeur(t, s);
    let dir = Vec2::from_angle(s.angle + pente);
    let milieu = vec2(x, y) + Vec2::from_angle(s.angle).rotate(vec2(l * (0.5 - s.cale), s.taille * 0.36));
    let avant = ui.coupe;
    let n = dir.perp() * sens;
    let pose = ui.pose;
    let (o, d) = (pose.transform_point2(milieu + n * s.taille * 0.012 * e.abs().min(1.)), pose.transform_vector2(n).normalize_or_zero());
    ui.coupe = Some([o, d]);
    ui.sous(Affine2::from_translation(dir * e * sens), |ui| ui.texte(t, x, y, s));
    ui.coupe = avant
}

/// Ce que les écrans disent d'un combattant.
#[derive(Clone, Default)]
pub struct Fiche {
    pub nom: String,
    /// Le nom de sa bête, ou de son style.
    pub surnom: String,
    pub mot: String,
    pub couleur: Vec4,
    pub portrait: usize,
    pub bete: super::betes::Bete,
    /// Force, vitesse, allonge, de 1 à 5.
    pub notes: [i32; 3],
    /// Crocs dépensés : assaut, riposte, volte, échange de place, rupture, SHIFT.
    pub couts: [usize; 6],
}

/// Les touches utiles, en bas de l'écran. Clavier ou manette : on montre ce que la main tient. Rend la largeur sans phrase.
pub fn touches(ui: &mut Ui, x: f32, y: f32, cale: f32, l: &[(&str, &str, &str)], manette: bool, c: u32, fond: u32) -> f32 {
    let (st, tc) = (mot(30., c), mot(27., fond));
    // Les flèches sont dessinées, pas écrites : aucune police n'en a d'assez franches.
    let fleche = |k: &str| k.chars().next().is_some_and(|c| "←→↑↓".contains(c));
    let large = |ui: &Ui, k: &str| if fleche(k) { 14. + 26. * k.chars().filter(|c| *c != ' ').count() as f32 } else { (ui.largeur(k, &tc) + 22.).max(40.) };
    let suite = |ui: &Ui, s: &str| if s.is_empty() { 0. } else { 12. + ui.largeur(s, &st) + 36. };
    let total: f32 = l.iter().map(|(k, m, s)| large(ui, if manette { m } else { k }) + suite(ui, s)).sum::<f32>() - if l.last().is_some_and(|(_, _, s)| s.is_empty()) { 0. } else { 36. };
    let mut x = x - total * cale;
    let debut = x;
    for (k, m, s) in l {
        let k = if manette { m } else { k };
        let w = large(ui, k);
        ui.forme(&moteur::ui::rect(x, y - 10., w, 41.), &Matiere::uni(teinte(c)));
        if fleche(k) {
            for (j, c) in k.chars().filter(|c| *c != ' ').enumerate() {
                let a = match c {
                    '→' => 0.,
                    '↓' => 1.,
                    '←' => 2.,
                    _ => 3.,
                } * std::f32::consts::FRAC_PI_2;
                let o = vec2(x + 20. + 26. * j as f32, y + 10.);
                let l = [vec2(9.5, 0.), vec2(-6., 9.5), vec2(-3., 0.), vec2(-6., -9.5)].map(|p| o + Vec2::from_angle(a).rotate(p));
                ui.forme(&l, &Matiere::uni(tc.couleur))
            }
        } else {
            ui.texte(k, x + w / 2., y, &Style { cale: 0.5, ..tc })
        }
        ui.texte(s, x + w + 12., y, &st);
        x += w + suite(ui, s)
    }
    x - debut
}

/// Toute la page, jusqu'aux bords d'un écran d'une autre forme.
pub fn toute(ui: &Ui) -> [f32; 4] {
    let d = debord(ui);
    [-d.x - 2., -d.y - 2., 1920. + 2. * d.x + 4., 1080. + 2. * d.y + 4.]
}
/// L'image des corps, posée sur la maquette.
pub fn corps() -> Matiere {
    Matiere::vue([0., 0., 1920., 1080.])
}

/// Un choix dans une colonne : gros, et le pinceau passe dessous quand il est pris.
pub struct Colonne<'a> {
    pub mots: &'a [&'a str],
    pub ici: usize,
    /// Secondes depuis l'entrée et depuis le dernier mouvement.
    pub t: f32,
    pub bouge: f32,
    pub x: f32,
    pub y: f32,
    pub taille: f32,
    pub c: Vec4,
}
pub fn colonne(ui: &mut Ui, l: &Colonne) {
    for (i, m) in l.mots.iter().enumerate() {
        let v = vient(l.t, 0.08 + 0.035 * i as f32, 0.25);
        let a = if i == l.ici { vient(l.bouge, 0., 0.14) } else { 0. };
        let st = Style { couleur: teinte(PALE).lerp(teinte(NOIR), a), alpha: v * (0.72 + 0.28 * a), ..titre(l.taille * (0.80 + 0.20 * a), 0) };
        let (x, y) = (l.x - 120. * (1. - v), l.y + l.taille * i as f32);
        if i == l.ici {
            let fin = x + ui.largeur(m, &st) + 46.;
            // À gauche de l'écran, la barre vient du bord ; à droite, elle part du mot.
            let de = if l.x < 960. { 700. } else { 30. };
            lame(ui, [x - de, y - l.taille * 0.15, (fin - x) * a + de, l.taille * 0.98], l.c)
        }
        ui.texte(m, x, y + l.taille * 0.34 - st.taille * 0.34, &st)
    }
}
/// La barre du choix : pleine, sa fin penchée comme les lettres.
pub fn lame(ui: &mut Ui, [x, y, w, h]: [f32; 4], c: Vec4) {
    ui.forme(&[vec2(x, y), vec2(x + w + h * 0.21, y), vec2(x + w, y + h), vec2(x, y + h)], &Matiere::uni(c))
}
/// Une petite gravure du nom du jeu.
pub fn marque(ui: &mut Ui, x: f32, y: f32, taille: f32, c: u32) {
    fendu(ui, "FANGSHIFT", x, y, &logo(taille, c), taille * 0.03, -0.11)
}
/// Le lieu du combat, de nuit et hors du point. `lave` : une couleur jetée dessus ; `glisse` : décalage de l'image ; `gros` : agrandissement.
pub fn decor(ui: &mut Ui, net: bool, jour: f32, lave: Vec4, glisse: Vec2, gros: f32, flou: f32) {
    let r = toute(ui);
    // L'image couvre l'écran quelle que soit sa forme, avec assez de marge pour glisser.
    let k = (r[2] / 1920.).max(r[3] / 1080.) * gros.max(1.04);
    let (w, h) = (1920. * k, 1080. * k);
    let libre = vec2(w - r[2], h - r[3]) / 2.;
    let o = vec2(960., 540.) - vec2(w, h) / 2. + glisse.clamp(-libre, libre);
    ui.forme(&moteur::ui::rect(r[0], r[1], r[2], r[3]), &Matiere::lieu([o.x, o.y, w, h], net, flou, jour, lave))
}
/// De l'ombre depuis un bord, sur `n` points : 0 gauche, 1 droite, 2 haut, 3 bas.
pub fn nuit(ui: &mut Ui, cote: u32, n: f32, a: f32) {
    let r = toute(ui);
    let c = voile(teinte(NOIR), a);
    let m = match cote {
        0 => Matiere::fondu(c, [r[0], r[1], n, r[3]]),
        1 => Matiere::fondu(c, [r[0] + r[2], r[1], -n, r[3]]),
        2 => Matiere::fondu_bas(c, [r[0], r[1], r[2], n]),
        _ => Matiere::fondu_bas(c, [r[0], r[1] + r[3], r[2], -n]),
    };
    ui.forme(&moteur::ui::rect(r[0], r[1], r[2], r[3]), &m)
}
/// Une lueur ronde.
pub fn lueur(ui: &mut Ui, p: Vec2, r: f32, c: Vec4) {
    ui.forme(&moteur::ui::rect(p.x - r, p.y - r, 2. * r, 2. * r), &Matiere::halo(c, [p.x - r, p.y - r, 2. * r, 2. * r]))
}
/// Des poussières dans la lumière ; les plus proches sont grosses, floues et rapides.
pub fn poussieres(ui: &mut Ui, c: Vec4, t: f32) {
    let r = toute(ui);
    for k in 0..26 {
        let h = |n: u32| hasard(k * 7 + n + 500);
        let pres = h(1).powi(4);
        let v = 8. + 60. * pres;
        let x = r[0] + (h(2) * r[2] + t * v).rem_euclid(r[2] + 120.) - 60.;
        let y = r[1] + (h(3) * r[3] - t * v * 0.55).rem_euclid(r[3] + 120.) - 60. + 14. * (t * 0.7 + 6. * h(4)).sin();
        lueur(ui, vec2(x, y), 4. + 34. * pres, voile(c, (0.75 - 0.6 * pres) * (0.6 + 0.4 * (t * 1.3 + 9. * h(5)).sin())))
    }
}
/// Les corps, sur toute la page.
pub fn corps_poses(ui: &mut Ui, v: f32) {
    let r = toute(ui);
    ui.forme(&moteur::ui::rect(r[0], r[1], r[2], r[3]), &corps().alpha(v))
}
