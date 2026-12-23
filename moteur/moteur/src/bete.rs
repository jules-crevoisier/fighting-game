//! La bête d'un combattant : la silhouette vivante qui lui sert d'ombre. Des chaînes de points à plat, animées image
//! par image ; le moteur les habille d'une peau, d'une membrane, de crins et de dents, et n'en montre que le contour.

use glam::{Vec2, Vec4, vec2};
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
/// La tête dessinée d'une bête (donnees/betes) : deux contours pleins, dents comprises, de part et d'autre de la charnière.
#[derive(Deserialize)]
struct DessinTete {
    haut: Vec<Vec2Lu>,
    bas: Vec<Vec2Lu>,
    reperes: Reperes,
    /// Fentes sombres du front, des babines et de la narine.
    #[serde(default)]
    plis: Vec<Vec<Vec2Lu>>,
}
type Vec2Lu = [f32; 2];
#[derive(Deserialize)]
struct Reperes {
    charniere: Vec2Lu,
    oeil: Vec2Lu,
    bout_haut: Vec2Lu,
    bout_bas: Vec2Lu,
}
/// Une moitié de tête : ses triangles autour de la charnière, la gueule sur l'axe des x, longue de 1.
struct Moitie(Vec<Vec2>);
struct Tete {
    haut: Moitie,
    bas: Moitie,
    oeil: Vec2,
    plis: Vec<Pli>,
}
/// Un pli : trois points au milieu de la fente, et sa demi-largeur au plus large. Ceux du bas suivent la mâchoire.
struct Pli {
    l: [Vec2; 3],
    large: f32,
    bas: bool,
}
/// Plis dessinés par tête, au plus.
pub const PLIS: usize = 10;
impl Tete {
    fn lire(f: &Path) -> Result<Self, String> {
        let err = |e: String| format!("{} : {e}", f.display());
        let d: DessinTete = serde_json::from_slice(&std::fs::read(f).map_err(|e| err(e.to_string()))?).map_err(|e| err(e.to_string()))?;
        let o = Vec2::from(d.reperes.charniere);
        // Le dessin a son y vers le bas.
        let vers = |bout: Vec2Lu, p: Vec2Lu| {
            let (a, v) = (Vec2::from(bout) - o, Vec2::from(p) - o);
            let long = (Vec2::from(d.reperes.bout_haut) - o).length();
            vec2(v.dot(a), a.perp_dot(v) * -1.) / a.length() / long
        };
        let moitie = |l: &[Vec2Lu], bout| Moitie(trianguler(&l.iter().map(|p| vers(bout, *p)).collect::<Vec<_>>()));
        let plis = d.plis.iter().filter(|p| p.len() >= 8).take(PLIS).map(|p| {
            // Le contour descend un bord et remonte l'autre : le milieu est entre les deux.
            let n = p.len();
            let bas = p.iter().map(|q| q[1]).sum::<f32>() / n as f32 > 550.;
            let bout = if bas { d.reperes.bout_bas } else { d.reperes.bout_haut };
            let bord = |i: usize| (vers(bout, p[i]), vers(bout, p[n - 1 - i]));
            let milieu = |i: usize| (bord(i).0 + bord(i).1) / 2.;
            Pli { l: [milieu(0), milieu(n / 4), milieu(n / 2 - 1)], large: bord(n / 4).0.distance(bord(n / 4).1) / 2., bas }
        });
        let plis = plis.collect();
        Ok(Tete { plis, haut: moitie(&d.haut, d.reperes.bout_haut), bas: moitie(&d.bas, d.reperes.bout_bas), oeil: vers(d.reperes.bout_haut, d.reperes.oeil) })
    }
}
/// Découpe un contour, même creux, en triangles : on retire une oreille après l'autre.
fn trianguler(l: &[Vec2]) -> Vec<Vec2> {
    let mut l = l.to_vec();
    l.dedup();
    if l.windows(2).map(|s| s[0].perp_dot(s[1])).sum::<f32>() + l[l.len() - 1].perp_dot(l[0]) < 0. {
        l.reverse()
    }
    let mut tri = vec![];
    while l.len() > 3 {
        let n = l.len();
        let coin = |i: usize| (l[(i + n - 1) % n], l[i], l[(i + 1) % n]);
        let aire = |a: Vec2, b: Vec2, c: Vec2| (b - a).perp_dot(c - a);
        let oreille = (0..n).find(|&i| {
            let (a, b, c) = coin(i);
            aire(a, b, c) > 0. && !l.iter().any(|&p| p != a && p != b && p != c && aire(a, b, p) >= 0. && aire(b, c, p) >= 0. && aire(c, a, p) >= 0.)
        });
        // Un contour qui se recoupe n'a plus d'oreille franche : on prend le premier coin et on continue.
        let i = oreille.unwrap_or(0);
        let (a, b, c) = coin(i);
        if oreille.is_some() {
            tri.extend([a, b, c])
        }
        l.remove(i);
    }
    tri.extend(l);
    tri
}
pub struct Bete {
    chaines: Vec<Chaine>,
    tete: Option<Tete>,
    ecart: Vec2,
    /// Hauteur de tête ajoutée au guet : un dogue trapu la porte plus haut pour passer l'épaule de son combattant.
    pub port: f32,
    pub gestes: HashMap<String, GesteBete>,
    /// Place moyenne de l'oeil au guet : la taille sur le mur se règle dessus.
    pub oeil: Vec2,
    n: usize,
}
/// Points au plus, oeil compris.
const MAX: usize = 400;

impl Bete {
    /// Un fichier par geste : `guet.json` est obligatoire, les autres se remplacent par lui.
    /// `tete` : le dessin de sa tête, s'il existe ; sinon elle se déduit des chaînes.
    pub fn charger(dossier: &Path, tete: &Path) -> Result<Self, String> {
        let tete = tete.exists().then(|| Tete::lire(tete)).transpose()?;
        let mut b = Bete { tete, ecart: Vec2::ZERO, port: 0., chaines: vec![], gestes: HashMap::new(), oeil: Vec2::ONE, n: 0 };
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
        // L'oeil dessiné n'est pas tout à fait où les chaînes le mettaient.
        let pose = b.repos();
        let [oeil, _] = b.habiller(&pose, &pose, 0., |q| q, 1., &mut vec![], &mut vec![]);
        b.ecart = oeil - vec2(pose[b.n - 1][0], pose[b.n - 1][1]);
        b.oeil += b.ecart;
        b.port = if b.chaines.iter().any(|c| c.name == "tronc") { 0.3 } else { 0. };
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
        g.l[(image as usize).min(g.images - 1) * self.n + self.n - 1][0] + self.ecart.x
    }
    /// Place de l'oeil entre deux poses, dans le dessin.
    pub fn oeil_de(&self, a: &[Point], b: &[Point], k: f32) -> Vec2 {
        let (a, b) = (a[self.n - 1], b[self.n - 1]);
        vec2(a[0], a[1]).lerp(vec2(b[0], b[1]), k) + self.ecart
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
    pub fn habiller(&self, a: &[Point], b: &[Point], k: f32, vers: impl Fn(Vec2) -> Vec2, echelle: f32, tri: &mut Vec<[f32; 2]>, plis: &mut Vec<Vec4>) -> [Vec2; 2] {
        let p: Vec<(Vec2, f32)> = a.iter().zip(b).map(|(a, b)| (vec2(a[0], a[1]).lerp(vec2(b[0], b[1]), k), a[2] + (b[2] - a[2]) * k)).collect();
        tri.clear();
        plis.clear();
        let mut f = Trace { tri, vers: &vers, echelle };
        let mut debut = 0;
        let chien = self.chaines.iter().any(|c| c.name == "tronc");
        let mut par_nom: HashMap<&str, &[(Vec2, f32)]> = HashMap::new();
        for c in &self.chaines {
            let l = &p[debut..debut + c.n];
            par_nom.insert(&c.name, l);
            // La tête n'est pas un tuyau : elle est dessinée plus bas.
            let crane = c.name.starts_with("machoire") || self.tete.is_some() && ["crane", "oreille"].contains(&c.name.as_str());
            if !(crane && (chien || self.tete.is_some())) {
                f.boyau(l)
            }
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
        if let (Some(t), Some(h), Some(b)) = (&self.tete, par_nom.get("machoire_haut"), par_nom.get("machoire_bas")) {
            // La tête prend la largeur du cou, et sa charnière passe devant lui pour laisser voir le coin de la gueule.
            let bout = |m: &[(Vec2, f32)]| m[m.len() - 1].0 - m[0].0;
            let r = h[0].1;
            // Le dogue relève la truffe : le museau se lit de profil au lieu de tomber droit.
            // Il ne la dresse jamais à la verticale : de profil, on ne verrait plus qu'une mâchoire qui passe pour une patte.
            let d = bout(h).normalize_or(Vec2::X);
            // La tête est dessinée pour 38 degrés d'ouverture : au-delà, c'est elle qui bascule vers la proie, pas la mâchoire qui se décroche.
            let demande = -d.angle_to(bout(b).normalize_or(Vec2::X));
            let trop = (demande - 0.66).clamp(0., 1.);
            let d = if chien { Vec2::from_angle((d.y.atan2(d.x) + 0.16 - trop * 0.6).clamp(-1.2, 0.62)) } else { d };
            let long = bout(h).length() * if chien { 1.25 } else { 1.22 };
            let o = h[0].0 + d * r * 0.55 - d.perp() * r * 0.15;
            // La gueule ne se ferme jamais tout à fait : on doit voir le jour entre les crocs.
            let ouvre = if chien { demande.clamp(0.30, 0.66) } else { demande.max(0.30) };
            let e = Vec2::from_angle(-ouvre).rotate(d);
            for (m, x) in [(&t.haut, d), (&t.bas, e)] {
                for c in m.0.chunks_exact(3) {
                    f.face([c[0], c[1], c[2]].map(|q| o + x * q.x * long + x.perp() * q.y * long))
                }
            }
            for p in &t.plis {
                let x = if p.bas { e } else { d };
                let [a, b, c] = p.l.map(|q| vers(o + x * q.x * long + x.perp() * q.y * long));
                let large = vers(o + Vec2::Y * p.large * long).distance(vers(o));
                plis.extend([Vec4::new(a.x, a.y, c.x, c.y), Vec4::new(b.x, b.y, large, 0.)])
            }
            let oeil = o + d * t.oeil.x * long + d.perp() * t.oeil.y * long;
            return [vers(oeil), vers(o + (d + e) * long * 0.4)];
        }
        if let (true, Some(h), Some(b)) = (chien, par_nom.get("machoire_haut"), par_nom.get("machoire_bas")) {
            f.dogue(h, b, par_nom.get("oreille").copied())
        }
        // Les dents : longues devant, inégales, tournées vers l'intérieur de la gueule.
        if let (false, Some(h), Some(b)) = (chien, par_nom.get("machoire_haut"), par_nom.get("machoire_bas")) {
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
    /// Une suite de points autour d'un premier : forme pleine.
    fn eventail(&mut self, l: &[Vec2]) {
        for s in l[1..].windows(2) {
            self.face([l[0], s[0], s[1]])
        }
    }
    /// Tête de dogue : front marqué, museau court et carré, babine lourde, crocs dépareillés, oreilles coupées.
    fn dogue(&mut self, h: &[(Vec2, f32)], b: &[(Vec2, f32)], oreille: Option<&[(Vec2, f32)]>) {
        let bout = |m: &[(Vec2, f32)]| m[m.len() - 1].0 - m[0].0;
        let o = h[0].0;
        let long = bout(h).length() * 0.74;
        let d = bout(h).normalize_or(Vec2::X);
        let u = d.perp();
        let p = |x: f32, y: f32| o + d * long * x + u * y;
        // Museau : le front tombe net, le nez est relevé, la babine déborde devant.
        self.eventail(&[
            p(0.1, 0.1), p(-0.45, 0.78), p(0.02, 0.92), p(0.24, 0.84), p(0.36, 0.58), p(0.44, 0.44), p(0.82, 0.42), p(0.95, 0.50), p(1.07, 0.42), p(1.08, 0.22), p(1.0, 0.10),
            p(1.02, -0.20), p(0.92, -0.38), p(0.78, -0.40), p(0.66, -0.26), p(0.45, -0.30), p(0.2, -0.42), p(-0.3, -0.4), p(-0.45, 0.78),
        ]);
        // La gueule ne se ferme jamais tout à fait : on doit voir le jour entre les crocs.
        let ouvre = (0.42 - d.angle_to(bout(b).normalize_or(Vec2::X)).abs()).max(0.);
        let e = Vec2::from_angle(-ouvre).rotate(bout(b).normalize_or(Vec2::X));
        let v = e.perp();
        let l2 = long * 0.93;
        let q = |x: f32, y: f32| b[0].0 + e * l2 * x + v * y;
        self.eventail(&[q(0.3, -0.1), q(-0.2, 0.25), q(0.35, 0.10), q(0.85, 0.12), q(1., 0.20), q(1.06, 0.02), q(0.98, -0.26), q(0.6, -0.34), q(0.2, -0.46), q(-0.35, -0.55), q(-0.2, 0.25)]);
        // Crocs : deux longs devant, le reste court et inégal.
        for (x, l, g) in [(0.88, 0.36, 0.085), (0.66, 0.15, 0.06), (0.50, 0.21, 0.065), (0.34, 0.13, 0.06)] {
            self.face([p(x - g, -0.28), p(x + g, -0.28), p(x - 0.03, -0.34 - l)])
        }
        for (x, l, g) in [(0.99, 0.34, 0.08), (0.76, 0.24, 0.07), (0.58, 0.11, 0.055), (0.42, 0.16, 0.06)] {
            self.face([q(x - g, 0.05), q(x + g, 0.05), q(x - 0.05, 0.12 + l)])
        }
        // Oreilles droites, et le creux de la nuque derrière elles.
        if let Some(r) = oreille {
            let a = r[0].0;
            let t = (bout(r).normalize_or(Vec2::Y) + Vec2::Y * 1.1).normalize();
            let c = t.perp();
            for (dx, k) in [(0., 1.), (0.42, 0.82)] {
                let a = a + Vec2::X * dx - Vec2::Y * 0.12;
                self.eventail(&[a, a + c * 0.26, a + c * 0.10 + t * 0.62 * k, a + t * 0.92 * k - c * 0.06, a - c * 0.24 + t * 0.30 * k, a - c * 0.26])
            }
        }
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
