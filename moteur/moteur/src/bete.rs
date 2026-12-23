//! La bête d'un combattant : la silhouette vivante qui lui sert d'ombre. Des chaînes de points à plat, animées image
//! par image ; le moteur les habille d'une peau, d'une membrane, de crins et de dents, et n'en montre que le contour.

use glam::{Vec2, vec2};
use serde::Deserialize;
use std::collections::HashMap;
use std::path::Path;

/// Un point de chaîne : place et rayon, en mètres.
pub type Point = [f32; 3];

#[derive(Deserialize)]
struct Fichier {
    #[serde(rename = "loop")]
    boucle: bool,
    chains: Vec<Chaine>,
    radius: Vec<Vec<f32>>,
    /// x, y de chaque point, à la suite.
    pos: Vec<Vec<f32>>,
    eye: Vec<[f32; 2]>,
    startup: Option<f32>,
    active: Option<f32>,
}
#[derive(Clone, Deserialize, PartialEq)]
struct Chaine {
    name: String,
    n: usize,
}
pub struct GesteBete {
    pub images: usize,
    pub boucle: bool,
    /// Images d'élan et de morsure du dessin d'origine, pour les caler sur les règles.
    pub elan: Option<(f32, f32)>,
    l: Vec<Point>,
}
pub struct Bete {
    chaines: Vec<Chaine>,
    pub gestes: HashMap<String, GesteBete>,
    /// Place moyenne de l'oeil au guet : la taille sur le mur se règle dessus.
    pub oeil: Vec2,
    n: usize,
}
/// Points au plus, oeil compris.
const MAX: usize = 400;

impl Bete {
    /// Un fichier par geste : `guet.json` est obligatoire, les autres se remplacent par lui.
    pub fn charger(dossier: &Path) -> Result<Self, String> {
        let mut b = Bete { chaines: vec![], gestes: HashMap::new(), oeil: Vec2::ONE, n: 0 };
        for f in std::fs::read_dir(dossier).map_err(|e| format!("{} : {e}", dossier.display()))?.flatten().map(|f| f.path()) {
            if f.extension().is_none_or(|e| e != "json") {
                continue;
            }
            let err = |e: &str| format!("{} : {e}", f.display());
            let x: Fichier = serde_json::from_slice(&std::fs::read(&f).map_err(|e| err(&e.to_string()))?).map_err(|e| err(&e.to_string()))?;
            if b.chaines.is_empty() {
                b.n = x.chains.iter().map(|c| c.n).sum::<usize>() + 1;
                b.chaines = x.chains.clone()
            }
            if x.chains != b.chaines || b.n > MAX {
                return Err(err("les chaînes doivent être les mêmes dans tous les gestes, 399 points au plus"));
            }
            if x.pos.is_empty() || x.eye.len() != x.pos.len() || x.radius.len() != x.pos.len() || x.pos.iter().any(|p| p.len() != 2 * b.n - 2) || x.radius.iter().any(|r| r.len() != b.n - 1) {
                return Err(err("il manque des points à une image"));
            }
            let mut l = Vec::with_capacity(x.pos.len() * b.n);
            for ((p, r), o) in x.pos.iter().zip(&x.radius).zip(&x.eye) {
                l.extend(p.chunks(2).zip(r).map(|(p, r)| [p[0], p[1], *r]));
                l.push([o[0], o[1], 0.])
            }
            let nom = f.file_stem().unwrap_or_default().to_string_lossy().replace("blessee", "blesse");
            if nom == "guet" {
                b.oeil = x.eye.iter().map(|o| Vec2::from(*o)).sum::<Vec2>() / x.eye.len() as f32
            }
            b.gestes.insert(nom, GesteBete { images: x.pos.len(), boucle: x.boucle, elan: x.startup.zip(x.active), l });
        }
        if !b.gestes.contains_key("guet") {
            return Err(format!("{} : il manque guet.json", dossier.display()));
        }
        Ok(b)
    }
    pub fn repos(&self) -> Vec<Point> {
        self.gestes["guet"].l[..self.n].to_vec()
    }
    pub fn geste(&self, nom: &str) -> &GesteBete {
        self.gestes.get(nom).unwrap_or_else(|| &self.gestes["guet"])
    }
    /// Avancée de l'oeil à cette image d'un geste, dans le dessin.
    pub fn oeil_a(&self, nom: &str, image: f32) -> f32 {
        let g = self.geste(nom);
        g.l[(image as usize).min(g.images - 1) * self.n + self.n - 1][0]
    }
    /// Pose à une image donnée ; `k` : part de la nouvelle pose, le reste garde l'ancienne.
    pub fn poser(&self, nom: &str, image: f32, k: f32, pose: &mut [Point]) {
        let g = self.geste(nom);
        let f = if g.boucle { image.rem_euclid(g.images as f32) } else { image.clamp(0., (g.images - 1) as f32) };
        let (a, r) = (f as usize % g.images, f.fract());
        let b = if g.boucle { (a + 1) % g.images } else { (a + 1).min(g.images - 1) };
        for (i, p) in pose.iter_mut().enumerate() {
            let (x, y) = (g.l[a * self.n + i], g.l[b * self.n + i]);
            for j in 0..3 {
                let v = x[j] + (y[j] - x[j]) * r;
                p[j] += (v - p[j]) * k
            }
        }
    }
    /// La silhouette en triangles sur le mur : `vers` passe du dessin au mur. Rend la place de l'oeil et celle de la gueule.
    pub fn habiller(&self, a: &[Point], b: &[Point], k: f32, vers: impl Fn(Vec2) -> Vec2, echelle: f32, tri: &mut Vec<[f32; 2]>) -> [Vec2; 2] {
        let p: Vec<(Vec2, f32)> = a.iter().zip(b).map(|(a, b)| (vec2(a[0], a[1]).lerp(vec2(b[0], b[1]), k), a[2] + (b[2] - a[2]) * k)).collect();
        tri.clear();
        let mut f = Trace { tri, vers: &vers, echelle };
        let mut debut = 0;
        let mut par_nom: HashMap<&str, &[(Vec2, f32)]> = HashMap::new();
        for c in &self.chaines {
            let l = &p[debut..debut + c.n];
            par_nom.insert(&c.name, l);
            f.boyau(l);
            debut += c.n
        }
        if let (Some(dos), Some(crete)) = (par_nom.get("corps"), par_nom.get("nageoire")) {
            // La membrane entre la crête et le dos, déchirée entre ses arêtes.
            let pied = |q: Vec2| dos.iter().min_by(|a, b| a.0.distance_squared(q).total_cmp(&b.0.distance_squared(q))).unwrap().0;
            for (i, s) in crete.windows(2).enumerate() {
                let (u, v) = (s[0].0, s[1].0);
                let (x, y) = (pied(u), pied(v));
                f.face([x, y, u]);
                f.face([y, v, u]);
                let bout = (u + v) / 2. + ((u + v) / 2. - (x + y) / 2.).normalize_or_zero() * (0.07 + 0.09 * (i % 3) as f32);
                f.face([u, v, bout])
            }
        } else if let Some(dos) = par_nom.get("tronc").or(par_nom.get("corps")) {
            // Le poil hérissé le long de l'échine.
            for (i, s) in dos.windows(2).enumerate() {
                let sens = (s[1].0 - s[0].0).normalize_or_zero();
                let haut = if sens.perp().y >= 0. { sens.perp() } else { -sens.perp() };
                for j in 0..3 {
                    let u = (j as f32 + 0.5) / 3.;
                    let (q, r) = (s[0].0.lerp(s[1].0, u), s[0].1 + (s[1].1 - s[0].1) * u);
                    let h = r * (1.10 + 0.13 * ((i * 3 + j) % 4) as f32);
                    let arriere = if sens.x >= 0. { -sens } else { sens };
                    f.face([q + haut * r * 0.8 - sens * 0.12, q + haut * r * 0.8 + sens * 0.12, q + haut * h + arriere * 0.16])
                }
            }
        }
        // Les dents : longues devant, inégales, tournées vers l'intérieur de la gueule.
        if let (Some(h), Some(b)) = (par_nom.get("machoire_haut"), par_nom.get("machoire_bas")) {
            let (bout_h, bout_b) = (h[h.len() - 1].0, b[b.len() - 1].0);
            for (m, autre) in [(h, bout_b), (b, bout_h)] {
                let long = m.windows(2).map(|s| s[0].0.distance(s[1].0)).sum::<f32>();
                let ouvert = (bout_h.distance(bout_b) / long.max(0.01)).min(1.);
                for i in 0..7 {
                    let u = 0.30 + 0.68 * i as f32 / 6.;
                    let x = u * (m.len() - 1) as f32;
                    let j = (x as usize).min(m.len() - 2);
                    let (q, r) = (m[j].0.lerp(m[j + 1].0, x - j as f32), m[j].1 + (m[j + 1].1 - m[j].1) * (x - j as f32));
                    let sens = (m[j + 1].0 - m[j].0).normalize_or_zero();
                    let dedans = if sens.perp().dot(autre - q) > 0. { sens.perp() } else { -sens.perp() };
                    let l = long * (0.16 + 0.10 * [1., 0.2, 0.7, 0.1, 0.9, 0.4, 1.3][i]) * (0.35 + 0.65 * ouvert);
                    let base = q + dedans * r * 0.6;
                    f.face([base - sens * long * 0.045, base + sens * long * 0.045, base + dedans * (r * 0.4 + l) - sens * l * 0.25])
                }
            }
        }
        let oeil = p[self.n - 1].0;
        let gueule = par_nom.get("machoire_bas").map_or(oeil, |m| m[m.len() / 2].0);
        [vers(oeil), vers(gueule)]
    }
}
struct Trace<'a, F: Fn(Vec2) -> Vec2> {
    tri: &'a mut Vec<[f32; 2]>,
    vers: &'a F,
    echelle: f32,
}
impl<F: Fn(Vec2) -> Vec2> Trace<'_, F> {
    fn face(&mut self, l: [Vec2; 3]) {
        self.tri.extend(l.map(|p| (self.vers)(p).to_array()))
    }
    /// Une suite de disques reliés, adoucie entre les points.
    fn boyau(&mut self, l: &[(Vec2, f32)]) {
        let n = l.len();
        let en = |i: isize| l[i.clamp(0, n as isize - 1) as usize];
        let mut avant: Option<(Vec2, f32)> = None;
        let fin = if n > 1 { (n - 1) * 3 } else { 0 };
        for s in 0..=fin {
            let (i, u) = ((s / 3) as isize, (s % 3) as f32 / 3.);
            let [a, b, c, d] = [en(i - 1).0, en(i).0, en(i + 1).0, en(i + 2).0];
            let q = 0.5 * (2. * b + (c - a) * u + (2. * a - 5. * b + 4. * c - d) * u * u + (3. * b - a - 3. * c + d) * u * u * u);
            let r = (en(i).1 + (en(i + 1).1 - en(i).1) * u).max(0.012 / self.echelle);
            for k in 0..12 {
                let t = |k: i32| Vec2::from_angle(k as f32 * std::f32::consts::TAU / 12.) * r;
                self.face([q, q + t(k), q + t(k + 1)])
            }
            if let Some((v, rv)) = avant {
                let c = (q - v).normalize_or_zero().perp();
                self.face([v + c * rv, v - c * rv, q + c * r]);
                self.face([q + c * r, v - c * rv, q - c * r])
            }
            avant = Some((q, r))
        }
    }
}
