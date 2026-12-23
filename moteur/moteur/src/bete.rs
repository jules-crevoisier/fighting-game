//! La bête d'un combattant : la silhouette vivante qui lui sert d'ombre. Un petit squelette libre et ses gestes ;
//! on n'en voit jamais que le contour, dans l'encre du mur.

use glam::{Affine3A, Mat4, Quat, Vec3};
use std::collections::HashMap;
use std::path::Path;

#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
pub struct SommetBete {
    pub p: [f32; 3],
    pub os: [u8; 4],
    pub poids: [f32; 4],
}
/// Un geste, image par image : rotation et place de chaque os dans le repère de son père.
pub struct GesteBete {
    pub images: usize,
    pub boucle: bool,
    l: Vec<(Quat, Vec3)>,
}
pub struct Bete {
    parent: Vec<usize>,
    repos: Vec<(Quat, Vec3)>,
    inverse: Vec<Affine3A>,
    pub gestes: HashMap<String, GesteBete>,
    pub sommets: Vec<SommetBete>,
    pub index: Vec<u32>,
    /// Os et place de l'oeil allumé.
    oeil: (usize, Vec3),
}
/// Os au plus : la bête tient dans le même tampon que les corps.
pub const OS_BETE: usize = 128;

fn lire(f: &Path) -> Result<(gltf::Gltf, Vec<u8>), String> {
    let o = std::fs::read(f).map_err(|e| format!("{} : {e}", f.display()))?;
    let mut g = gltf::Gltf::from_slice(&o).map_err(|e| format!("{} : {e}", f.display()))?;
    let b = g.blob.take().ok_or_else(|| format!("{} : il faut un .glb d'un seul bloc", f.display()))?;
    Ok((g, b))
}

impl Bete {
    pub fn charger(dossier: &Path) -> Result<Self, String> {
        let chemin = dossier.join("modele.glb");
        let err = |e: &str| format!("{} : {e}", chemin.display());
        let (g, blob) = lire(&chemin)?;
        let peau = g.skins().next().ok_or_else(|| err("pas de squelette"))?;
        // Les os, du père vers les enfants.
        let (mut noms, mut parent, mut repos, mut place) = (vec![], vec![], vec![], HashMap::new());
        let scene = g.scenes().next().ok_or_else(|| err("scène vide"))?;
        let mut pile: Vec<(gltf::Node, usize)> = scene.nodes().filter(|n| n.mesh().is_none()).map(|n| (n, usize::MAX)).collect();
        while let Some((n, p)) = pile.pop() {
            let i = noms.len();
            let (t, r, _) = n.transform().decomposed();
            place.insert(n.index(), i);
            noms.push(n.name().unwrap_or("").to_string());
            parent.push(p);
            repos.push((Quat::from_array(r).normalize(), Vec3::from(t)));
            pile.extend(n.children().filter(|f| f.mesh().is_none()).map(|f| (f, i)))
        }
        if noms.len() > OS_BETE {
            return Err(err(&format!("trop d'os : {OS_BETE} au plus")));
        }
        let joints: Vec<usize> = peau.joints().map(|j| place[&j.index()]).collect();
        let mut inverse = vec![Affine3A::IDENTITY; noms.len()];
        for (&i, m) in joints.iter().zip(peau.reader(|_| Some(&blob)).read_inverse_bind_matrices().ok_or_else(|| err("matrices du squelette absentes"))?) {
            inverse[i] = Affine3A::from_mat4(Mat4::from_cols_array_2d(&m))
        }
        let (mut sommets, mut index, mut oeil) = (vec![], vec![], (0, Vec3::ZERO));
        let maille = g.nodes().filter(|n| n.skin().is_some()).find_map(|n| n.mesh()).ok_or_else(|| err("pas de peau"))?;
        for prim in maille.primitives() {
            let l = prim.reader(|_| Some(&blob));
            let base = sommets.len() as u32;
            let pos = l.read_positions().ok_or_else(|| err("pas de positions"))?;
            let os = l.read_joints(0).ok_or_else(|| err("pas d'os sur la peau"))?.into_u16();
            let poids = l.read_weights(0).ok_or_else(|| err("pas de poids sur la peau"))?.into_f32();
            let s: Vec<_> = pos.zip(os).zip(poids).map(|((p, j), poids)| SommetBete { p, os: j.map(|j| joints[j as usize] as u8), poids }).collect();
            if prim.material().name().is_some_and(|n| n.starts_with("oeil")) {
                let c = s.iter().map(|s| Vec3::from(s.p)).sum::<Vec3>() / s.len().max(1) as f32;
                let i = s[0].os[0] as usize;
                oeil = (i, inverse[i].transform_point3(c));
                continue;
            }
            index.extend(l.read_indices().ok_or_else(|| err("pas de triangles"))?.into_u32().map(|i| i + base));
            sommets.extend(s)
        }
        let par_nom: HashMap<&str, usize> = noms.iter().enumerate().map(|(i, n)| (n.as_str(), i)).collect();
        let mut gestes = HashMap::new();
        for f in std::fs::read_dir(dossier.join("gestes")).map_err(|e| err(&e.to_string()))?.flatten().map(|f| f.path()) {
            if f.extension().is_some_and(|e| e == "glb") {
                gestes.insert(f.file_stem().unwrap_or_default().to_string_lossy().into_owned(), geste(&f, &repos, &par_nom)?);
            }
        }
        if !gestes.contains_key("calme") {
            return Err(err("il manque le geste calme"));
        }
        Ok(Bete { parent, repos, inverse, gestes, sommets, index, oeil })
    }
    pub fn repos(&self) -> Vec<(Quat, Vec3)> {
        self.repos.clone()
    }
    /// Pose à une image donnée ; `k` : part de la nouvelle pose, le reste garde l'ancienne.
    pub fn poser(&self, nom: &str, image: f32, k: f32, pose: &mut [(Quat, Vec3)]) {
        let g = self.gestes.get(nom).unwrap_or_else(|| &self.gestes["calme"]);
        let fin = (g.images - 1).max(1) as f32;
        let f = if g.boucle { image.rem_euclid(fin) } else { image.clamp(0., fin) };
        let (a, r) = (f as usize, f.fract());
        let b = (a + 1).min(g.images - 1);
        let n = self.repos.len();
        for (i, p) in pose.iter_mut().enumerate() {
            let (x, y) = (g.l[a * n + i], g.l[b * n + i]);
            *p = (p.0.slerp(x.0.slerp(y.0, r), k), p.1.lerp(x.1.lerp(y.1, r), k))
        }
    }
    /// Avancée de la tête à cette image d'un geste, en mètres depuis la racine.
    pub fn gueule(&self, nom: &str, image: f32) -> f32 {
        let mut pose = self.repos();
        self.poser(nom, image, 1., &mut pose);
        self.palette(&pose, &pose, 0., &mut vec![]).x
    }
    /// Matrices de déformation, et place de l'oeil, dans le repère de la bête.
    pub fn palette(&self, a: &[(Quat, Vec3)], b: &[(Quat, Vec3)], k: f32, l: &mut Vec<Affine3A>) -> Vec3 {
        let mut g: Vec<Affine3A> = Vec::with_capacity(a.len());
        for i in 0..a.len() {
            let m = Affine3A::from_rotation_translation(a[i].0.slerp(b[i].0, k), a[i].1.lerp(b[i].1, k));
            g.push(if self.parent[i] == usize::MAX { m } else { g[self.parent[i]] * m })
        }
        l.clear();
        l.extend(g.iter().zip(&self.inverse).map(|(g, i)| *g * *i));
        g[self.oeil.0].transform_point3(self.oeil.1)
    }
}
fn geste(f: &Path, repos: &[(Quat, Vec3)], os: &HashMap<&str, usize>) -> Result<GesteBete, String> {
    let (g, blob) = lire(f)?;
    let a = g.animations().next().ok_or_else(|| format!("{} : aucune animation", f.display()))?;
    let temps = |c: &gltf::animation::Channel| -> Vec<f32> { c.reader(|_| Some(&blob)).read_inputs().map(|i| i.collect()).unwrap_or_default() };
    let duree = a.channels().map(|c| temps(&c).last().copied().unwrap_or(0.)).fold(0., f32::max);
    let images = (duree * 60.).round() as usize + 1;
    let n = repos.len();
    let mut l: Vec<_> = (0..images).flat_map(|_| repos.iter().copied()).collect();
    for c in a.channels() {
        let Some(&i) = c.target().node().name().and_then(|n| os.get(n)) else { continue };
        let t = temps(&c);
        let ou = |im: usize| {
            let s = im as f32 / 60.;
            let b = t.partition_point(|x| *x <= s + 1e-4).clamp(1, t.len().max(2) - 1).min(t.len() - 1);
            let a = b.saturating_sub(1);
            (a, b, if b > a { ((s - t[a]) / (t[b] - t[a])).clamp(0., 1.) } else { 0. })
        };
        use gltf::animation::util::ReadOutputs::*;
        match c.reader(|_| Some(&blob)).read_outputs() {
            Some(Rotations(r)) => {
                let r: Vec<Quat> = r.into_f32().map(|v| Quat::from_array(v).normalize()).collect();
                for im in 0..images {
                    let (a, b, k) = ou(im);
                    l[im * n + i].0 = r[a].slerp(r[b], k)
                }
            }
            Some(Translations(r)) => {
                let r: Vec<Vec3> = r.map(Vec3::from).collect();
                for im in 0..images {
                    let (a, b, k) = ou(im);
                    l[im * n + i].1 = r[a].lerp(r[b], k)
                }
            }
            _ => {}
        }
    }
    let x: serde_json::Value = a.extras().as_ref().and_then(|x| serde_json::from_str(x.get()).ok()).unwrap_or_default();
    Ok(GesteBete { images, boucle: x["loop"].as_bool().unwrap_or(false), l })
}
