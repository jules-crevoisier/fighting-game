//! La charte de Fangshift : encre, os, une couleur par combattant, et les quelques formes dont tout est fait.
//! Les mesures sont en points de maquette, sur 1920 x 1080 ; la pose de l'affichage les met à l'échelle de l'écran.

use glam::{Affine2, Vec2, Vec4, vec2};
use moteur::ui::{Matiere, Police, Style, Ui, croc, dechire, hasard, teinte, voile};

pub const ENCRE: u32 = 0x0b1016;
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

/// Un trait d'encre qui balaie l'écran : `f` va de 0 à 1 pour le couvrir, puis de 1 à 2 pour le découvrir.
pub fn balai(ui: &mut Ui, f: f32) {
    let (page, d) = (page(ui), debord(ui));
    let (g, l, h) = (-d.x, 1920. + 2. * d.x, 1080. + 2. * d.y);
    ui.sous(page, |ui| {
        let n = 5;
        let pas = h / n as f32;
        for i in 0..n {
            // Les bandes ne partent pas ensemble : la main passe en biais.
            let r = 0.22 * hasard(i * 3 + 5);
            let va = |f: f32| ((f * 1.22 - r).clamp(0., 1.)).powf(1.4);
            let (de, a) = (va(f - 1.), va(f));
            if a <= 0. || de >= 1. {
                continue;
            }
            let y = -d.y + pas * (i as f32 + 0.5);
            let long = l + 900.;
            ui.pinceau(vec2(g - 260. + long * de, y + 24.), vec2(g - 260. + long * a.max(de + 0.02), y - 34.), pas * 1.62, teinte(ENCRE), 30. + i as f32)
        }
        if (f - 1.).abs() < 0.02 {
            ui.forme(&moteur::ui::rect(g - 2., -d.y - 2., l + 4., h + 4.), &Matiere::uni(teinte(ENCRE)))
        }
    })
}
/// Deux rangées de crocs qui se referment sur l'écran ; `f` : 0 ouvert, 1 fermé. Une couleur pour le haut, une pour le bas.
pub fn machoire(ui: &mut Ui, f: f32, c: [Vec4; 2]) {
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
                    // Une vraie denture : des canines, des petites, aucune pareille.
                    let r = |k: u32| hasard((i + 2) as u32 * 13 + bas as u32 * 5 + k);
                    let canine = r(3) > 0.62;
                    let long = 150. + 90. * r(3) + if canine { 95. } else { 0. };
                    let large = w * (0.84 + 0.3 * r(8) + if canine { 0.16 } else { 0. });
                    let a = vec2(x + 34. * (r(5) - 0.5), gencive - s * (recul + 30.));
                    ui.forme(&croc(a, a + vec2(60. * (r(9) - 0.5), s * (long + 30.)), large, 0.12 * (r(6) - 0.5)), m)
                }
                let (y0, y1) = (bord - s * 400., gencive - s * recul);
                ui.forme(&[vec2(g - 40., y0), vec2(g + l + 40., y0), vec2(g + l + 40., y1), vec2(g - 40., y1)], m)
            };
            dents(ui, -26., &papier(c[bas as usize]));
            dents(ui, 0., &encre())
        }
    })
}

/// Un titre fendu : une ligne le traverse et ses deux moitiés glissent de `e` points.
pub fn fendu(ui: &mut Ui, t: &str, x: f32, y: f32, s: &Style, e: f32, pente: f32) {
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

/// Une dent qui porte un portrait, accrochée en haut. Allumée : elle s'allonge et prend ses couleurs.
pub fn dent_portrait(ui: &mut Ui, f: &Fiche, x: f32, w: f32, long: f32, allume: f32, graine: u32) {
    let y0 = -40.;
    let r = w / 2.;
    let l = [
        vec2(x - r, y0),
        vec2(x + r, y0),
        vec2(x + r * 1.02, long * 0.42),
        vec2(x + r * 0.9, long * 0.66),
        vec2(x + r * 0.52, long * 0.86),
        vec2(x + r * 0.08, long),
        vec2(x - r * 0.45, long * 0.88),
        vec2(x - r * 0.88, long * 0.67),
        vec2(x - r * 1.02, long * 0.42),
    ];
    let l = dechire(&l, 1.8, 24., graine);
    ui.forme_large(&l, 9., &encre());
    let c = ton(f.couleur, -0.3).lerp(teinte(0x1f2b2c), 1. - allume);
    ui.forme(&l, &papier(c));
    let s = w * (1.16 + 0.12 * allume);
    let im = Matiere::image(f.portrait, [x - s / 2., long - s * 0.98 - w * 0.13, s, s]);
    ui.forme(&l, &if allume > 0.5 { im } else { im.gravure(teinte(ENCRE), teinte(0x57605c)) })
}

/// Une note de 1 à 5, en coups de griffe.
pub fn griffes(ui: &mut Ui, x: f32, y: f32, n: i32, c: Vec4, vide: Vec4, t: f32) {
    for k in 0..5 {
        let a = vient(t, 0.04 * k as f32, 0.18);
        let q = vec2(x + 24. * k as f32, y);
        let l = [q + vec2(9., -2.), q + vec2(17., 0.), q + vec2(17. - 16. * a, 26. * a), q + vec2(9. - 14. * a, 31. * a)];
        ui.forme(&l, &papier(if k < n { c } else { vide }))
    }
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
    for (i, (k, m, s)) in l.iter().enumerate() {
        let k = if manette { m } else { k };
        let w = large(ui, k);
        let q = [vec2(x, y - 9.), vec2(x + w, y - 11.), vec2(x + w - 2., y + 30.), vec2(x + 2., y + 31.)];
        ui.forme(&dechire(&q, 1.2, 12., i as u32 + 60), &papier(teinte(c)));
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

/// La couleur d'un combattant dans l'ombre : plus profonde, jamais grise.
pub fn ombre(c: Vec4, k: f32) -> Vec4 {
    let r = c.truncate().powf(1. + k) * (1. - 0.42 * k);
    r.max(teinte(ENCRE).truncate() * 0.9).extend(c.w)
}

/// Une page d'encre qui mord l'image depuis la gauche ; `x` : où tombe sa gencive.
pub fn morsure(ui: &mut Ui, x: f32, f: f32, bord: Option<Vec4>) {
    let [g, y, _, h] = toute(ui);
    let x = g - 330. + (x - g + 330.) * f;
    let n = (h / 150.).round() as i32;
    let pas = h / n as f32;
    let couche = |ui: &mut Ui, e: f32, m: &Matiere| {
        for i in 0..n {
            let long = 96. + 120. * hasard(i as u32 * 7 + 2);
            let a = vec2(x - 26., y + pas * (i as f32 + 0.5));
            ui.forme_large(&croc(a, a + vec2(long + 26., 22. - 44. * hasard(i as u32 + 40)), pas * 1.02, 0.07), e, m)
        }
        ui.forme_large(&[vec2(g - 20., y - 20.), vec2(x, y - 20.), vec2(x + 7., y + h * 0.5), vec2(x, y + h + 20.), vec2(g - 20., y + h + 20.)], e, m)
    };
    if let Some(c) = bord {
        couche(ui, 15., &papier(c))
    }
    couche(ui, 0., &encre())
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
    let pas = l.taille * 1.0;
    for (i, m) in l.mots.iter().enumerate() {
        let v = vient(l.t, 0.08 + 0.035 * i as f32, 0.25);
        let a = if i == l.ici { claque(l.bouge, 0., 0.14) } else { 0. };
        let st = Style { couleur: if i == l.ici { teinte(ENCRE) } else { teinte(0x8f8c82) }, alpha: v, ..titre(l.taille * (0.78 + 0.22 * a), 0) };
        let (x, y) = (l.x - 120. * (1. - v) + 34. * a, l.y + pas * i as f32);
        if i == l.ici {
            let large = ui.largeur(m, &st);
            let fin = x + (large + 300.) * vient(l.bouge, 0., 0.16);
            let h = l.taille * 1.02;
            ui.pinceau(vec2(x - 70., y + h * 0.40), vec2(fin, y + h * 0.33), h * 1.12, l.c, 2. + i as f32 * 3.);
            fendu(ui, m, x, y, &st, 3. + 26. * (1. - vient(l.bouge, 0., 0.16)), -0.12)
        } else {
            ui.texte(m, x, y + l.taille * 0.08, &st)
        }
    }
}
/// Une petite gravure du nom du jeu.
pub fn marque(ui: &mut Ui, x: f32, y: f32, taille: f32, c: u32) {
    fendu(ui, "FANGSHIFT", x, y, &titre(taille, c), taille * 0.03, -0.11)
}
/// Un fond passé à la main : larges coups de brosse, trame et éclaboussures, d'un ton à peine plus clair ou plus sombre.
pub fn fond(ui: &mut Ui, c: Vec4, t: f32) {
    let r = toute(ui);
    ui.forme(&moteur::ui::rect(r[0], r[1], r[2], r[3]), &papier(c));
    let (sombre, clair) = (ombre(c, 0.34), ton(c, 0.30));
    for k in 0..7 {
        let y = r[1] + r[3] * (k as f32 + 0.35 * hasard(k + 60)) / 6.;
        let glisse = 30. * (t * 0.22 + k as f32 * 1.9).sin();
        let a = vec2(r[0] - 260. + 500. * hasard(k + 71) + glisse, y + 170.);
        let b = vec2(r[0] + r[2] * (0.72 + 0.4 * hasard(k + 82)) + glisse, y - 210.);
        let c = if k % 3 == 1 { clair } else { sombre };
        ui.pinceau(a, b, 90. + 150. * hasard(k + 93), voile(c, 0.42), 30. + k as f32 * 2.7)
    }
    // La trame mange le bas, comme une impression.
    ui.forme(&dechire(&[vec2(r[0], r[1] + r[3] * 0.80), vec2(r[0] + r[2], r[1] + r[3] * 0.58), vec2(r[0] + r[2], r[1] + r[3]), vec2(r[0], r[1] + r[3])], 5., 40., 33), &Matiere::hachures(voile(sombre, 0.75), 15., 0.42));
    for k in 0..34 {
        let h = |n: u32| hasard(k * 5 + n);
        let p = vec2(r[0] + r[2] * h(1), r[1] + r[3] * h(2));
        let g = 3. + 17. * h(3).powi(4);
        let l: Vec<Vec2> = (0..9).map(|i| p + Vec2::from_angle(i as f32 * 0.698) * g * (0.75 + 0.5 * hasard(k * 9 + i))).collect();
        ui.forme(&l, &Matiere::uni(voile(if k % 4 == 0 { clair } else { sombre }, 0.8)))
    }
}
/// Le mur derrière un combattant : sa couleur et sa bête.
pub fn mur(ui: &mut Ui, f: &Fiche, x: f32, y: f32, k: f32, sens: f32, vie: super::betes::Vie) {
    fond(ui, f.couleur, vie.t);
    bete(ui, f, x, y, k, sens, vie)
}
/// La bête en relief : son ombre portée au loin, un liseré de lumière, puis sa masse.
pub fn bete(ui: &mut Ui, f: &Fiche, x: f32, y: f32, k: f32, sens: f32, vie: super::betes::Vie) {
    bete_en(ui, f, Affine2::from_translation(vec2(x, y)) * Affine2::from_scale(vec2(sens * k, k)), vie)
}
/// La même, dans une pose quelconque.
pub fn bete_en(ui: &mut Ui, f: &Fiche, pose: Affine2, vie: super::betes::Vie) {
    let dents = ton(f.couleur, 0.62);
    for (d, c) in [(vec2(-46., 40.), ombre(f.couleur, 0.5)), (vec2(9., -10.), ton(f.couleur, 0.34)), (Vec2::ZERO, ombre(f.couleur, 1.25))] {
        super::betes::dessiner(ui, f.bete, Affine2::from_translation(d) * pose, &papier(c), dents, vie)
    }
}
/// Des lambeaux de papier qui passent devant tout, plus vite que le reste.
pub fn lambeaux(ui: &mut Ui, c: Vec4, t: f32) {
    let r = toute(ui);
    for k in 0..9 {
        let h = |n: u32| hasard(k * 7 + n + 500);
        let v = 40. + 90. * h(1);
        let x = r[0] + (h(2) * r[2] + t * v).rem_euclid(r[2] + 200.) - 100.;
        let y = r[1] + r[3] * h(3) + 50. * (t * (0.5 + h(4)) + 6. * h(5)).sin();
        let g = 7. + 20. * h(6) * h(6);
        let a = t * (0.6 + h(4)) + 6. * h(5);
        let plie = (a * 1.7).sin();
        let l = [vec2(-g, -g * 0.6), vec2(g * 0.8, -g * 0.8), vec2(g, g * 0.5), vec2(-g * 0.7, g * 0.7)].map(|p| vec2(x, y) + Vec2::from_angle(a).rotate(p * vec2(1., plie)));
        ui.forme(&l, &papier(if k % 3 == 0 { teinte(OS) } else { c }))
    }
}
/// Les corps et leur ombre d'encre, décalés de `d`.
pub fn corps_ombres(ui: &mut Ui, v: f32, d: Vec2) {
    let r = toute(ui);
    let r = moteur::ui::rect(r[0], r[1], r[2], r[3]);
    ui.sous(Affine2::from_translation(d), |ui| ui.forme(&r, &corps().silhouette(teinte(ENCRE)).alpha(v)));
    ui.forme(&r, &corps().alpha(v))
}
