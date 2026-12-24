//! L'affichage par-dessus l'image, en pixels, y vers le bas : papier déchiré, crocs, coups de pinceau, lettres et images.
//! Tout est découpé en triangles à bord fondu puis part en un seul appel, dans l'ordre où c'est demandé.

use bytemuck::{Pod, Zeroable};
use glam::{Affine2, Vec2, Vec4, vec2, vec4};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use wgpu::*;

#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable, Default)]
struct Sommet {
    p: Vec2,
    uv: Vec2,
    c: Vec4,
    /// Seconde couleur : contour d'une lettre, teinte d'une image.
    t: Vec4,
    /// Matière, deux réglages, distance à la coupure en pixels.
    m: Vec4,
}
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Police {
    /// La police à crocs : le nom du jeu, rien d'autre.
    Titre,
    Texte,
    /// Grasse et penchée : noms, choix, chiffres.
    Gras,
}
#[derive(Clone, Copy)]
struct Lettre {
    uv: Vec4,
    /// Coin haut gauche et taille, pour une police de 1 pixel.
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    avance: f32,
}
/// Les lettres rangées dans une image : chaque point dit à quelle distance il est du bord, la lettre reste nette à toute taille.
pub struct Lettres {
    l: HashMap<(Police, char), Lettre>,
    monte: [f32; 3],
}
/// Par police : fichier, hauteur dans l'atlas, marge autour de la lettre, finesse du tracé avant mesure.
const POLICES: [(Police, &str, f32, i32, i32); 3] = [
    (Police::Titre, "Croc.ttf", 156., 22, 4),
    (Police::Texte, "BarlowCondensed-SemiBold.ttf", 72., 12, 4),
    (Police::Gras, "BarlowCondensed-ExtraBoldItalic.ttf", 110., 16, 4),
];
const ATLAS: u32 = 2048;
/// Côté et nombre des images carrées : huit combattants, trois visages chacun.
pub const IMAGE: u32 = 512;
pub const IMAGES: u32 = 24;
/// Les visages d'un combattant, `<nom><suite>.webp` : calme, frappé, à l'attaque. Le visage `v` du combattant `i` est à la place `i + v * PAR_VISAGE`.
const VISAGES: [&str; 3] = ["", "-douleur", "-effort"];
pub const PAR_VISAGE: usize = IMAGES as usize / VISAGES.len();

/// Couleur écrite comme elle se voit (sans conversion : l'affichage se pose après l'image).
pub fn teinte(h: u32) -> Vec4 {
    let c = |d: u32| (h >> d & 255) as f32 / 255.;
    Vec4::new(c(16), c(8), c(0), 1.)
}
/// Une couleur écrite « #rrggbb ».
pub fn hexa_teinte(s: &str) -> Option<Vec4> {
    let h = s.strip_prefix('#').filter(|h| h.len() == 6)?;
    u32::from_str_radix(h, 16).ok().map(teinte)
}
pub fn voile(c: Vec4, a: f32) -> Vec4 {
    c.truncate().extend(c.w * a)
}
#[derive(Clone, Copy)]
pub struct Style {
    pub police: Police,
    pub taille: f32,
    pub couleur: Vec4,
    pub contour: Vec4,
    /// Épaisseur du contour, en part de la taille, jusqu'à 0.12.
    pub epais: f32,
    pub alpha: f32,
    /// Place du texte autour du point : 0 à gauche, 0.5 au milieu, 1 à droite.
    pub cale: f32,
    pub angle: f32,
    /// Espace ajouté entre les lettres, en part de la taille.
    pub ecart: f32,
}
impl Style {
    pub fn nouveau(police: Police, taille: f32, couleur: u32) -> Self {
        Style { police, taille, couleur: teinte(couleur), contour: teinte(0x0b1016), epais: 0.06, alpha: 1., cale: 0., angle: 0., ecart: 0. }
    }
}

/// Ce qui remplit une forme.
#[derive(Clone, Copy)]
pub struct Matiere {
    pub c: Vec4,
    t: Vec4,
    genre: f32,
    a: f32,
    b: f32,
    cadre: [f32; 4],
}
impl Matiere {
    const UN: Matiere = Matiere { c: Vec4::ONE, t: Vec4::ZERO, genre: 0., a: 0., b: 0., cadre: [0., 0., 1., 1.] };
    pub fn uni(c: Vec4) -> Self {
        Matiere { c, ..Self::UN }
    }
    /// Papier ou encre : la couleur, avec le grain et les traces du rouleau.
    pub fn papier(c: Vec4, grain: f32) -> Self {
        Matiere { c, genre: 5., a: grain, ..Self::UN }
    }
    /// Traits gravés, espacés de `pas` pixels.
    pub fn hachures(c: Vec4, pas: f32, plein: f32) -> Self {
        Matiere { c, genre: 6., a: pas, b: plein, ..Self::UN }
    }
    /// Un portrait, étalé sur `cadre` (x, y, largeur, hauteur).
    pub fn image(n: usize, cadre: [f32; 4]) -> Self {
        Matiere { genre: 2., a: n as f32, cadre, ..Self::UN }
    }
    /// La vue en volume rendue par le moteur, étalée sur `cadre`.
    pub fn vue(cadre: [f32; 4]) -> Self {
        Matiere { genre: 4., cadre, ..Self::UN }
    }
    /// Le lieu derrière les corps, étalé sur `cadre` : `flou` en part de la hauteur, `jour` de 0 (nuit) à 1, `lave` : une couleur jetée dessus.
    /// `net` : les bêtes de lumière restent nettes, seul ce qui les entoure se floute.
    pub fn lieu(cadre: [f32; 4], net: bool, flou: f32, jour: f32, lave: Vec4) -> Self {
        Matiere { c: Vec4::new(jour, jour, jour, 1.), t: lave, genre: 9., a: flou, b: net as i32 as f32, cadre, ..Self::UN }
    }
    /// Une nappe de lumière ou d'ombre, pleine au milieu de `cadre`, éteinte à son bord.
    pub fn halo(c: Vec4, cadre: [f32; 4]) -> Self {
        Matiere { c, genre: 10., cadre, ..Self::UN }
    }
    /// Une couleur pleine à gauche de `cadre`, éteinte à droite.
    pub fn fondu(c: Vec4, cadre: [f32; 4]) -> Self {
        Matiere { c, genre: 11., cadre, ..Self::UN }
    }
    /// Pareil, pleine en haut de `cadre`, éteinte en bas.
    pub fn fondu_bas(c: Vec4, cadre: [f32; 4]) -> Self {
        Matiere { b: 1., ..Self::fondu(c, cadre) }
    }
    /// Ne garde d'une image que sa silhouette, dans cette couleur.
    pub fn silhouette(self, c: Vec4) -> Self {
        Matiere { t: c, b: 1., ..self }
    }
    /// Une image en deux encres : ombres et lumières.
    pub fn gravure(self, sombre: Vec4, clair: Vec4) -> Self {
        Matiere { t: sombre, c: clair, b: 2., ..self }
    }
    /// Un croc d'ivoire vu dans son repère (racine en haut) : `encre` coule jusqu'à la part `plein` de sa longueur.
    pub fn ivoire(c: Vec4, encre: Vec4, plein: f32, graine: f32, cadre: [f32; 4]) -> Self {
        Matiere { c, t: encre, genre: 7., a: plein, b: graine, cadre }
    }
    pub fn os(c: Vec4, cadre: [f32; 4]) -> Self {
        Matiere { c, genre: 8., cadre, ..Self::UN }
    }
    pub fn alpha(mut self, a: f32) -> Self {
        self.c.w *= a;
        self
    }
}

/// Hasard fixe : la même graine donne toujours la même déchirure.
pub fn hasard(n: u32) -> f32 {
    let mut x = n.wrapping_mul(0x9e37_79b9) ^ 0x5bd1_e995;
    x = (x ^ x >> 15).wrapping_mul(0x2c1b_3c6d);
    x = (x ^ x >> 12).wrapping_mul(0x297a_2d39);
    (x ^ x >> 15) as f32 / u32::MAX as f32
}
/// Un bord de papier déchiré : des points ajoutés tous les `pas` pixels, écartés d'au plus `ampleur`.
pub fn dechire(l: &[Vec2], ampleur: f32, pas: f32, graine: u32) -> Vec<Vec2> {
    let mut r = Vec::with_capacity(l.len() * 6);
    for (i, &a) in l.iter().enumerate() {
        let b = l[(i + 1) % l.len()];
        let n = ((b - a).length() / pas).round().clamp(1., 60.) as u32;
        let (d, g) = ((b - a) / n as f32, graine.wrapping_add(i as u32 * 977));
        let cote = (b - a).perp().normalize_or_zero();
        r.push(a);
        for k in 1..n {
            // Des petites dents et, de loin en loin, un accroc.
            let h = hasard(g + k) - 0.5;
            let accroc = if hasard(g + k + 500) > 0.86 { 1.7 } else { 0.8 };
            r.push(a + d * (k as f32 + (hasard(g + k + 900) - 0.5) * 0.6) + cote * h * 2. * ampleur * accroc)
        }
    }
    r
}
/// Un croc : racine de largeur `w` centrée en `a`, pointe en `b`, courbé de `courbe` (part de sa longueur).
pub fn croc(a: Vec2, b: Vec2, w: f32, courbe: f32) -> Vec<Vec2> {
    let (d, n) = (b - a, 14);
    let cote = d.perp().normalize_or_zero();
    let axe = |t: f32| a + d * t + cote * d.length() * courbe * (t * t - t) * 1.6;
    // Ventru près de la racine, puis il file en pointe.
    let large = |t: f32| w / 2. * (1. - t).powf(0.62) * (1. + 0.18 * (t * 7.).min(1.) * (1. - t));
    let bord = |s: f32| (0..n).map(move |i| i as f32 / n as f32).map(move |t| axe(t) + cote * s * large(t));
    let mut r: Vec<Vec2> = bord(1.).collect();
    r.push(b);
    r.extend(bord(-1.).collect::<Vec<_>>().into_iter().rev());
    r
}
/// Une ligne souple qui passe par tous les points ; un point donné deux fois de suite fait un angle.
pub fn souple(l: &[Vec2]) -> Vec<Vec2> {
    let n = l.len();
    let mut r = Vec::with_capacity(n * 5);
    for i in 0..n {
        let [a, b, c, d] = [(i + n - 1) % n, i, (i + 1) % n, (i + 2) % n].map(|i| l[i]);
        let pas = ((c - b).length() / 14.).clamp(1., 7.) as i32;
        for k in 0..pas {
            let t = k as f32 / pas as f32;
            let (m0, m1) = (if a == b { c - b } else { (c - a) / 2. }, if c == d { c - b } else { (d - b) / 2. });
            let (t2, t3) = (t * t, t * t * t);
            r.push(b * (2. * t3 - 3. * t2 + 1.) + m0 * (t3 - 2. * t2 + t) + c * (3. * t2 - 2. * t3) + m1 * (t3 - t2))
        }
    }
    r
}
pub fn rect(x: f32, y: f32, w: f32, h: f32) -> Vec<Vec2> {
    vec![vec2(x, y), vec2(x + w, y), vec2(x + w, y + h), vec2(x, y + h)]
}

/// Liste de ce qu'il faut afficher, refaite à chaque image.
pub struct Ui {
    s: Vec<Sommet>,
    lettres: Arc<Lettres>,
    pub ecran: [f32; 2],
    /// Déplacement, taille et rotation de tout ce qui suit.
    pub pose: Affine2,
    /// Opacité de tout ce qui suit.
    pub alpha: f32,
    /// Coupure : seul se dessine ce qui est du côté de la flèche (point, direction), en pixels d'écran.
    pub coupe: Option<[Vec2; 2]>,
    /// Taille du petit texte, choisie par le joueur : 1 par défaut.
    pub gros: f32,
    /// Traduit une phrase entière, quand le joueur a choisi une autre langue.
    pub langue: Option<fn(&str) -> Option<String>>,
}
impl Ui {
    pub fn vider(&mut self, ecran: [u32; 2]) {
        self.s.clear();
        self.ecran = ecran.map(|v| v as f32);
        self.pose = Affine2::IDENTITY;
        self.alpha = 1.;
        self.coupe = None
    }
    /// Unité de l'affichage : un centième de la largeur, ou de la hauteur si l'écran est très large.
    pub fn u(&self) -> f32 {
        (self.ecran[0] * 0.01).min(self.ecran[1] * 0.017)
    }
    /// Pixels par point de maquette (1920 x 1080).
    pub fn k(&self) -> f32 {
        (self.ecran[0] / 1920.).min(self.ecran[1] / 1080.)
    }
    /// Dessine avec une autre pose, puis remet l'ancienne.
    pub fn sous(&mut self, pose: Affine2, f: impl FnOnce(&mut Ui)) {
        let avant = self.pose;
        self.pose = avant * pose;
        f(self);
        self.pose = avant
    }
    fn sommet(&mut self, p: Vec2, uv: Vec2, m: &Matiere, a: f32) {
        let d = self.coupe.map_or(1e4, |[o, n]| (p - o).dot(n));
        self.s.push(Sommet { p, uv, c: voile(m.c, a * self.alpha), t: m.t, m: vec4(m.genre, m.a, m.b, d) })
    }
    /// Remplit un contour simple, creux ou non.
    pub fn forme(&mut self, l: &[Vec2], m: &Matiere) {
        self.forme_large(l, 0., m)
    }
    /// Le même contour, élargi de `marge` pixels : posé dessous, il fait un trait d'encre.
    pub fn forme_large(&mut self, l: &[Vec2], marge: f32, m: &Matiere) {
        let pose = self.pose;
        let mut q: Vec<Vec2> = l.iter().map(|&p| pose.transform_point2(p)).collect();
        q.dedup_by(|a, b| a.distance_squared(*b) < 0.01);
        while q.len() > 2 && q[0].distance_squared(q[q.len() - 1]) < 0.01 {
            q.pop();
        }
        let n = q.len();
        if n < 3 {
            return;
        }
        let aire: f32 = (0..n).map(|i| q[i].perp_dot(q[(i + 1) % n])).sum();
        if aire.abs() < 0.5 {
            return;
        }
        if aire < 0. {
            q.reverse()
        }
        // Vers le dehors, en gardant des pointes vives sans les laisser filer.
        let normale = |i: usize| {
            let (a, b, c) = (q[(i + n - 1) % n], q[i], q[(i + 1) % n]);
            let (u, v) = ((b - a).normalize_or_zero(), (c - b).normalize_or_zero());
            let (nu, nv) = (vec2(u.y, -u.x), vec2(v.y, -v.x));
            let s = nu + nv;
            s / (s.length_squared() / 2.).max(0.28)
        };
        let e = marge * pose.matrix2.x_axis.length();
        let bords: Vec<[Vec2; 2]> = (0..n).map(|i| normale(i)).zip(&q).map(|(d, &p)| [p + d * (e - 0.5), p + d * (e + 0.5)]).collect();
        let inv = pose.inverse();
        let [cx, cy, cw, ch] = m.cadre;
        let uv = |p: Vec2| (inv.transform_point2(p) - vec2(cx, cy)) / vec2(cw, ch);
        for [a, b, c] in oreilles(&q) {
            for i in [a, b, c] {
                let p = bords[i][0];
                self.sommet(p, uv(p), m, 1.)
            }
        }
        for i in 0..n {
            let j = (i + 1) % n;
            for (p, a) in [(bords[i][0], 1.), (bords[j][0], 1.), (bords[i][1], 0.), (bords[i][1], 0.), (bords[j][0], 1.), (bords[j][1], 0.)] {
                self.sommet(p, uv(p), m, a)
            }
        }
    }
    /// Un coup de pinceau de `a` vers `b`, sec à la fin.
    pub fn pinceau(&mut self, a: Vec2, b: Vec2, epais: f32, c: Vec4, graine: f32) {
        let n = (b - a).perp().normalize_or_zero() * epais / 2.;
        let m = Matiere { c, genre: 3., a: graine, b: (b - a).length() / epais, ..Matiere::UN };
        for (p, uv) in [(a - n, vec2(0., 0.)), (b - n, vec2(1., 0.)), (a + n, vec2(0., 1.)), (a + n, vec2(0., 1.)), (b - n, vec2(1., 0.)), (b + n, vec2(1., 1.))] {
            let p = self.pose.transform_point2(p);
            self.sommet(p, uv, &m, 1.)
        }
    }
    /// Rectangle de coin (x, y), penché de `penche` pixels par pixel de hauteur, en deux aplats séparés à `coupe`.
    pub fn aplat(&mut self, [x, y, w, h]: [f32; 4], penche: f32, haut: Vec4, bas: Vec4, coupe: f32) {
        let coin = |t: f32| (y + h * t, penche * h * (0.5 - t));
        for (a, b, c) in [(0., coupe.min(1.), haut), (coupe.min(1.), 1., bas)] {
            if b > a {
                let ((ya, da), (yb, db)) = (coin(a), coin(b));
                self.forme(&[vec2(x + da, ya), vec2(x + w + da, ya), vec2(x + w + db, yb), vec2(x + db, yb)], &Matiere::uni(c))
            }
        }
    }
    pub fn losange(&mut self, x: f32, y: f32, r: f32, c: Vec4) {
        self.forme(&[vec2(x, y - r), vec2(x + r, y), vec2(x, y + r), vec2(x - r, y)], &Matiere::uni(c))
    }
    fn lettre(&self, p: Police, c: char) -> Option<Lettre> {
        let l = &self.lettres.l;
        l.get(&(p, c)).or_else(|| l.get(&(p, c.to_uppercase().next()?))).copied()
    }
    pub fn dire<'a>(&self, t: &'a str) -> std::borrow::Cow<'a, str> {
        self.langue.and_then(|f| f(t)).map_or(t.into(), Into::into)
    }
    fn taille(&self, s: &Style) -> Style {
        Style { taille: if s.police == Police::Texte { s.taille * self.gros } else { s.taille }, ..*s }
    }
    pub fn largeur(&self, t: &str, s: &Style) -> f32 {
        self.mesurer(&self.dire(t), &self.taille(s))
    }
    fn mesurer(&self, t: &str, s: &Style) -> f32 {
        let l: Vec<f32> = t.chars().filter_map(|c| self.lettre(s.police, c)).map(|l| l.avance + s.ecart).collect();
        (l.iter().sum::<f32>() - if l.is_empty() { 0. } else { s.ecart }) * s.taille
    }
    /// Écrit une ligne ; `y` : haut des capitales.
    pub fn texte(&mut self, t: &str, x: f32, y: f32, s: &Style) {
        let (t, s) = (&*self.dire(t), &self.taille(s));
        let (_, _, corps, marge, _) = POLICES[s.police as usize];
        let pose = self.pose * Affine2::from_angle_translation(s.angle, vec2(x, y));
        let mut plume = -self.mesurer(t, s) * s.cale;
        let haut = self.lettres.monte[s.police as usize];
        let m = Matiere { c: voile(s.couleur, 1.), t: s.contour, genre: 1., a: s.epais * corps / (2 * marge) as f32, b: s.alpha * self.alpha, ..Matiere::UN };
        for c in t.chars() {
            let Some(l) = self.lettre(s.police, c) else { continue };
            if l.w > 0. {
                let a = vec2(plume + l.x * s.taille, (l.y - haut) * s.taille);
                let d = vec2(l.w, l.h) * s.taille;
                for (i, j) in [(0., 0.), (1., 0.), (0., 1.), (0., 1.), (1., 0.), (1., 1.)] {
                    let p = pose.transform_point2(a + d * vec2(i, j));
                    let uv = vec2(l.uv.x + (l.uv.z - l.uv.x) * i, l.uv.y + (l.uv.w - l.uv.y) * j);
                    let garde = std::mem::replace(&mut self.alpha, 1.);
                    self.sommet(p, uv, &m, 1.);
                    self.alpha = garde
                }
            }
            plume += (l.avance + s.ecart) * s.taille
        }
    }
}

/// Découpe un contour (sens horaire à l'écran) en triangles, une oreille après l'autre.
fn oreilles(p: &[Vec2]) -> Vec<[usize; 3]> {
    let mut l: Vec<usize> = (0..p.len()).collect();
    let mut r = Vec::with_capacity(p.len());
    let tourne = |a: Vec2, b: Vec2, c: Vec2| (b - a).perp_dot(c - b);
    let (mut i, mut rate) = (0, 0);
    while l.len() > 3 {
        let n = l.len();
        let (a, b, c) = (l[(i + n - 1) % n], l[i % n], l[(i + 1) % n]);
        let (pa, pb, pc) = (p[a], p[b], p[c]);
        let libre = tourne(pa, pb, pc) > 0.
            && !l.iter().any(|&k| k != a && k != b && k != c && tourne(pa, pb, p[k]) >= 0. && tourne(pb, pc, p[k]) >= 0. && tourne(pc, pa, p[k]) >= 0.);
        // Un contour qui se croise n'a plus d'oreille : on coupe quand même.
        if libre || rate > n {
            r.push([a, b, c]);
            l.remove(i % n);
            rate = 0;
            // Une sur deux, pour éviter les longs éclats.
            i = (i + 1) % l.len()
        } else {
            rate += 1;
            i = (i + 1) % n
        }
    }
    r.push([l[0], l[1], l[2]]);
    r
}

pub struct Dessin {
    pipe: RenderPipeline,
    forme: BindGroupLayout,
    lien: BindGroup,
    ecran: Buffer,
    sommets: Buffer,
    n: u32,
    atlas: TextureView,
    images: Texture,
    vue: TextureView,
    lieu: TextureView,
    filtre: Sampler,
    lettres: Arc<Lettres>,
}

/// Distance au bord le plus proche, positive dedans, par le carré exact de Felzenszwalb.
fn distances(plein: &[bool], w: usize, h: usize) -> Vec<f32> {
    let passe = |dedans: bool| {
        let mut d: Vec<f32> = plein.iter().map(|p| if *p == dedans { 0. } else { 1e9 }).collect();
        let ligne = |f: &mut [f32]| {
            let n = f.len();
            let (mut v, mut z, mut k) = (vec![0usize; n], vec![0f32; n + 1], 0usize);
            z[0] = f32::MIN;
            z[1] = f32::MAX;
            let coupe = |f: &[f32], q: usize, p: usize| ((f[q] + (q * q) as f32) - (f[p] + (p * p) as f32)) / (2. * (q as f32 - p as f32));
            for q in 1..n {
                let mut s = coupe(f, q, v[k]);
                while s <= z[k] && k > 0 {
                    k -= 1;
                    s = coupe(f, q, v[k])
                }
                k += 1;
                v[k] = q;
                z[k] = s;
                z[k + 1] = f32::MAX
            }
            let source = f.to_vec();
            k = 0;
            for (q, f) in f.iter_mut().enumerate() {
                while z[k + 1] < q as f32 {
                    k += 1
                }
                *f = (q as f32 - v[k] as f32).powi(2) + source[v[k]]
            }
        };
        d.chunks_exact_mut(w).for_each(ligne);
        for x in 0..w {
            let mut c: Vec<f32> = (0..h).map(|y| d[y * w + x]).collect();
            ligne(&mut c);
            for (y, v) in c.into_iter().enumerate() {
                d[y * w + x] = v
            }
        }
        d
    };
    let (dehors, dedans) = (passe(true), passe(false));
    dehors.iter().zip(&dedans).map(|(o, i)| i.sqrt() - o.sqrt()).collect()
}

struct Trace {
    p: Police,
    c: char,
    l: Lettre,
    w: i32,
    h: i32,
    points: Vec<u8>,
}
/// Une lettre dessinée plus grande que sa place, puis mesurée : le bord est juste à une fraction de point.
fn tracer(police: &fontdue::Font, k: usize, c: char) -> Option<Trace> {
    let (p, _, corps, marge, g) = POLICES[k];
    if police.lookup_glyph_index(c) == 0 && c != ' ' {
        return None;
    }
    let e = corps * g as f32;
    let (m, im) = police.rasterize(c, e);
    let avance = m.advance_width / e;
    if m.width == 0 {
        return Some(Trace { p, c, l: Lettre { uv: Vec4::ZERO, x: 0., y: 0., w: 0., h: 0., avance }, w: 0, h: 0, points: vec![] });
    }
    let (w, h) = ((m.width as i32 + g - 1) / g + 2 * marge, (m.height as i32 + g - 1) / g + 2 * marge);
    let (gw, gh) = ((w * g) as usize, (h * g) as usize);
    let mut plein = vec![false; gw * gh];
    for j in 0..m.height {
        for i in 0..m.width {
            plein[(j + (marge * g) as usize) * gw + i + (marge * g) as usize] = im[j * m.width + i] > 127
        }
    }
    let dist = distances(&plein, gw, gh);
    let milieu = [g / 2 - 1, g / 2];
    let points = (0..h * w)
        .map(|n| {
            let (i, j) = (n % w, n / w);
            let mut s = 0.;
            for a in milieu {
                for b in milieu {
                    s += dist[(j * g + b) as usize * gw + (i * g + a) as usize] / 4.
                }
            }
            ((0.5 + s / (g * marge) as f32 / 2.).clamp(0., 1.) * 255.) as u8
        })
        .collect();
    let l = Lettre {
        uv: Vec4::ZERO,
        x: m.xmin as f32 / e - marge as f32 / corps,
        y: -(m.ymin + m.height as i32) as f32 / e - marge as f32 / corps,
        w: w as f32 / corps,
        h: h as f32 / corps,
        avance,
    };
    Some(Trace { p, c, l, w, h, points })
}

impl Dessin {
    pub fn nouveau(d: &Device, q: &Queue, sortie: TextureFormat, polices: &Path) -> Result<Self, String> {
        let signes = |p: Police| -> Vec<char> {
            (' '..='~').chain("ÀÂÇÈÉÊËÎÏÔÙÛŒàâçèéêëîïôùûœ«»’·…°×–←↑→↓".chars()).filter(|c| p != Police::Titre || !c.is_lowercase()).collect()
        };
        let mut traces = vec![];
        let mut monte = [0.; 3];
        for (k, (p, f, corps, _, _)) in POLICES.into_iter().enumerate() {
            let o = std::fs::read(polices.join(f)).map_err(|e| format!("polices/{f} : {e}"))?;
            let police = fontdue::Font::from_bytes(o, fontdue::FontSettings { scale: corps * 4., ..Default::default() }).map_err(|e| format!("polices/{f} : {e}"))?;
            // Le E est plat en haut dans les deux polices.
            let capitale = police.metrics('E', corps * 4.);
            monte[p as usize] = -(capitale.height as f32 + capitale.ymin as f32) / corps / 4.;
            let l = signes(p);
            let fils = std::thread::available_parallelism().map_or(4, |n| n.get());
            std::thread::scope(|s| {
                let l: Vec<_> = l.chunks(l.len().div_ceil(fils)).map(|l| s.spawn(|| l.iter().filter_map(|&c| tracer(&police, k, c)).collect::<Vec<_>>())).collect();
                for f in l {
                    traces.extend(f.join().unwrap())
                }
            })
        }
        // Les plus hautes d'abord : les rangs se remplissent sans trou.
        traces.sort_by_key(|t| -t.h);
        let mut atlas = vec![0u8; (ATLAS * ATLAS) as usize];
        let (mut x, mut y, mut rang) = (0i32, 0i32, 0i32);
        let mut l = HashMap::new();
        for mut t in traces {
            if x + t.w > ATLAS as i32 {
                x = 0;
                y += rang;
                rang = 0
            }
            if y + t.h > ATLAS as i32 {
                return Err("trop de lettres pour l'atlas".into());
            }
            for (j, r) in t.points.chunks_exact(t.w.max(1) as usize).enumerate() {
                let o = (y as usize + j) * ATLAS as usize + x as usize;
                atlas[o..o + r.len()].copy_from_slice(r)
            }
            t.l.uv = vec4(x as f32, y as f32, (x + t.w) as f32, (y + t.h) as f32) / ATLAS as f32;
            l.insert((t.p, t.c), t.l);
            x += t.w;
            rang = rang.max(t.h)
        }
        let image = |nom, format, cote: u32, couches, etages| {
            d.create_texture(&TextureDescriptor {
                label: Some(nom),
                size: Extent3d { width: cote, height: cote, depth_or_array_layers: couches },
                mip_level_count: etages,
                sample_count: 1,
                dimension: TextureDimension::D2,
                format,
                usage: TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_DST,
                view_formats: &[],
            })
        };
        let texture = image("lettres", TextureFormat::R8Unorm, ATLAS, 1, 1);
        q.write_texture(
            texture.as_image_copy(),
            &atlas,
            TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ATLAS), rows_per_image: None },
            texture.size(),
        );
        let images = image("images", TextureFormat::Rgba8Unorm, IMAGE, IMAGES, 6);
        let vue = image("vue vide", TextureFormat::Rgba8Unorm, 1, 1, 1).create_view(&Default::default());
        let module = d.create_shader_module(include_wgsl!("shaders/ui.wgsl"));
        let entree = |i, ty| BindGroupLayoutEntry { binding: i, visibility: ShaderStages::VERTEX_FRAGMENT, ty, count: None };
        let peinte = |view_dimension| BindingType::Texture { sample_type: TextureSampleType::Float { filterable: true }, view_dimension, multisampled: false };
        let forme = d.create_bind_group_layout(&BindGroupLayoutDescriptor {
            label: Some("affichage"),
            entries: &[
                entree(0, BindingType::Buffer { ty: BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None }),
                entree(1, peinte(TextureViewDimension::D2)),
                entree(2, peinte(TextureViewDimension::D2Array)),
                entree(3, peinte(TextureViewDimension::D2)),
                entree(4, BindingType::Sampler(SamplerBindingType::Filtering)),
                entree(5, peinte(TextureViewDimension::D2)),
            ],
        });
        let plan = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&forme)], immediate_size: 0 });
        let pipe = d.create_render_pipeline(&RenderPipelineDescriptor {
            label: Some("affichage"),
            layout: Some(&plan),
            vertex: VertexState {
                module: &module,
                entry_point: Some("sommet"),
                compilation_options: Default::default(),
                buffers: &[Some(VertexBufferLayout {
                    array_stride: size_of::<Sommet>() as u64,
                    step_mode: VertexStepMode::Vertex,
                    attributes: &vertex_attr_array![0 => Float32x2, 1 => Float32x2, 2 => Float32x4, 3 => Float32x4, 4 => Float32x4],
                })],
            },
            primitive: Default::default(),
            depth_stencil: None,
            multisample: Default::default(),
            fragment: Some(FragmentState {
                module: &module,
                entry_point: Some("peindre"),
                compilation_options: Default::default(),
                targets: &[Some(ColorTargetState { format: sortie, blend: Some(BlendState::ALPHA_BLENDING), write_mask: ColorWrites::ALL })],
            }),
            multiview_mask: None,
            cache: None,
        });
        let vide = |t, u| d.create_buffer(&BufferDescriptor { label: Some("affichage"), size: t, usage: u | BufferUsages::COPY_DST, mapped_at_creation: false });
        let (ecran, sommets) = (vide(16, BufferUsages::UNIFORM), vide(1 << 20, BufferUsages::VERTEX));
        let filtre = d.create_sampler(&SamplerDescriptor {
            mag_filter: FilterMode::Linear,
            min_filter: FilterMode::Linear,
            mipmap_filter: MipmapFilterMode::Linear,
            ..Default::default()
        });
        let atlas = texture.create_view(&Default::default());
        let lien = Self::lier(d, &forme, &ecran, &atlas, &images, [&vue, &vue], &filtre);
        Ok(Dessin { lieu: vue.clone(), pipe, forme, lien, ecran, sommets, n: 0, atlas, images, vue, filtre, lettres: Arc::new(Lettres { l, monte }) })
    }
    fn lier(d: &Device, f: &BindGroupLayout, e: &Buffer, a: &TextureView, i: &Texture, [v, l]: [&TextureView; 2], s: &Sampler) -> BindGroup {
        let i = i.create_view(&TextureViewDescriptor { dimension: Some(TextureViewDimension::D2Array), ..Default::default() });
        d.create_bind_group(&BindGroupDescriptor {
            label: None,
            layout: f,
            entries: &[
                BindGroupEntry { binding: 0, resource: e.as_entire_binding() },
                BindGroupEntry { binding: 1, resource: BindingResource::TextureView(a) },
                BindGroupEntry { binding: 2, resource: BindingResource::TextureView(&i) },
                BindGroupEntry { binding: 3, resource: BindingResource::TextureView(v) },
                BindGroupEntry { binding: 4, resource: BindingResource::Sampler(s) },
                BindGroupEntry { binding: 5, resource: BindingResource::TextureView(l) },
            ],
        })
    }
    /// Range une image carrée à la place `n`, à toutes ses tailles.
    pub fn portrait(&self, q: &Queue, n: usize, im: &image::RgbaImage) {
        for e in 0..self.images.mip_level_count() {
            let c = IMAGE >> e;
            let petite = image::imageops::resize(im, c, c, image::imageops::FilterType::Triangle);
            q.write_texture(
                TexelCopyTextureInfo { texture: &self.images, mip_level: e, origin: Origin3d { x: 0, y: 0, z: n as u32 }, aspect: TextureAspect::All },
                &petite,
                TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(c * 4), rows_per_image: None },
                Extent3d { width: c, height: c, depth_or_array_layers: 1 },
            )
        }
    }
    /// Pareil, depuis un fichier : le milieu de l'image si elle n'est pas carrée.
    pub fn portrait_lu(&self, q: &Queue, n: usize, f: &Path) -> Result<(), String> {
        let im = image::open(f).map_err(|e| format!("{} : {e}", f.display()))?;
        self.portrait(q, n, &im.resize_to_fill(IMAGE, IMAGE, image::imageops::FilterType::CatmullRom).to_rgba8());
        Ok(())
    }
    /// Tous les visages d'un combattant. Sans les deux derniers, il garde le premier.
    pub fn visages(&self, q: &Queue, i: usize, dossier: &Path, nom: &str) -> Result<(), String> {
        if i >= PAR_VISAGE {
            return Err(format!("{nom} : pas plus de {PAR_VISAGE} portraits"));
        }
        for (v, suite) in VISAGES.iter().enumerate() {
            let f = dossier.join(format!("{nom}{suite}.webp"));
            let f = if f.is_file() { f } else { dossier.join(format!("{nom}.webp")) };
            self.portrait_lu(q, i + v * PAR_VISAGE, &f)?
        }
        Ok(())
    }
    /// La vue en volume que `Matiere::vue` posera.
    pub fn poser_vue(&mut self, d: &Device, v: TextureView) {
        self.vue = v;
        self.relier(d)
    }
    /// Le lieu que `Matiere::lieu` posera.
    pub fn poser_lieu(&mut self, d: &Device, v: TextureView) {
        self.lieu = v;
        self.relier(d)
    }
    fn relier(&mut self, d: &Device) {
        self.lien = Self::lier(d, &self.forme, &self.ecran, &self.atlas, &self.images, [&self.vue, &self.lieu], &self.filtre)
    }
    pub fn liste(&self) -> Ui {
        Ui { s: Vec::with_capacity(8192), lettres: self.lettres.clone(), ecran: [1.; 2], pose: Affine2::IDENTITY, alpha: 1., coupe: None, gros: 1., langue: None }
    }
    pub fn preparer(&mut self, d: &Device, q: &Queue, ui: &Ui, [w, h]: [u32; 2]) {
        let o: &[u8] = bytemuck::cast_slice(&ui.s);
        if o.len() as u64 > self.sommets.size() {
            self.sommets = d.create_buffer(&BufferDescriptor {
                label: Some("affichage"),
                size: (o.len() as u64).next_power_of_two(),
                usage: BufferUsages::VERTEX | BufferUsages::COPY_DST,
                mapped_at_creation: false,
            })
        }
        q.write_buffer(&self.sommets, 0, o);
        q.write_buffer(&self.ecran, 0, bytemuck::cast_slice(&[w as f32, h as f32, ui.k(), 0.]));
        self.n = ui.s.len() as u32
    }
    pub fn dessiner(&self, p: &mut RenderPass) {
        if self.n > 0 {
            p.set_pipeline(&self.pipe);
            p.set_bind_group(0, &self.lien, &[]);
            p.set_vertex_buffer(0, self.sommets.slice(..));
            p.draw(0..self.n, 0..1)
        }
    }
}
