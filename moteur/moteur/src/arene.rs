//! Une arène en volume : `arene.glb`, sa lumière cuite et ses cartes. Tout est lu et compressé avant le combat ;
//! pendant le combat, la dessiner ne coûte que quelques appels par matière.

use crate::textures::{self, Forme, Texture};
use glam::{Affine3A, Mat3A, Mat4, Quat, Vec3};
use std::collections::HashMap;
use std::path::Path;

/// 32 octets par sommet.
#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
pub struct SommetArene {
    pub p: [f32; 3],
    pub normale: u32,
    pub uv: [f32; 2],
    /// Place dans la carte de lumière, sur deux nombres de 16 bits.
    pub uv1: u32,
    /// Balancement, puis réserve.
    pub plus: [u8; 4],
}
/// Ce que dessine une matière.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[repr(u32)]
pub enum Role {
    Fond = 0,
    Mur = 1,
    Sol = 2,
    Eau = 3,
}
#[derive(Clone)]
pub struct Matiere {
    pub couleur: [f32; 4],
    pub emission: [f32; 3],
    pub rugosite: f32,
    pub metal: f32,
    pub relief: f32,
    /// Découpe en dessous de cette opacité ; 0 : plein.
    pub coupe: f32,
    pub melange: bool,
    /// Rang des images dans `Arene::images` : couleur, relief, mesures, émission.
    pub images: [Option<usize>; 4],
    pub role: Role,
    /// Rang de la carte de lumière.
    pub lumiere: Option<usize>,
}
/// Des triangles d'une même matière, dessinés une fois par place.
pub struct Lot {
    pub matiere: usize,
    pub index: std::ops::Range<u32>,
    pub base: i32,
    pub places: std::ops::Range<u32>,
}
/// Un noeud qui bouge tout seul.
pub struct Mobile {
    pub nom: String,
    pub places: Vec<(u32, Affine3A)>,
    pub repos: (Vec3, Quat, Vec3),
    /// Temps, place, rotation ; vide : balancé par le vent.
    pub cles: Vec<(f32, Vec3, Quat)>,
}
pub struct Image {
    pub t: Texture,
    pub forme: Forme,
}
/// Une image de lumière, en nombres à virgule partagée.
pub struct Lumineuse {
    pub cote: [u32; 2],
    pub points: Vec<u32>,
}
pub struct Arene {
    pub sommets: Vec<SommetArene>,
    /// Lumière cuite par sommet, une liste par manche.
    pub lum: [Vec<u32>; 3],
    pub index: Vec<u32>,
    pub matieres: Vec<Matiere>,
    pub lots: Vec<Lot>,
    pub places: Vec<Affine3A>,
    pub mobiles: Vec<Mobile>,
    pub images: Vec<Image>,
    /// Cartes de lumière, une par groupe et par manche.
    pub cartes: Vec<[Option<Lumineuse>; 3]>,
    /// Panoramas de reflet.
    pub sondes: [Option<Lumineuse>; 3],
    pub eau: Option<Image>,
    pub triangles: usize,
    /// D'où elle vient et de quand : on ne la relit que si elle a changé.
    pub origine: std::path::PathBuf,
    pub date: Option<std::time::SystemTime>,
}

/// Trois nombres positifs sur 32 bits (RGB9E5).
pub fn partager(c: [f32; 3]) -> u32 {
    let c = c.map(|v| if v.is_finite() { v.clamp(0., 65408.) } else { 0. });
    let m = c[0].max(c[1]).max(c[2]);
    if m < 1e-8 {
        return 0;
    }
    let mut e = (m.log2().floor() as i32).max(-16) + 16;
    let mut d = 2f32.powi(e - 24);
    if (m / d).round() >= 512. {
        e += 1;
        d *= 2.
    }
    let v = c.map(|v| (v / d).round() as u32);
    v[0] | v[1] << 9 | v[2] << 18 | (e as u32) << 27
}
fn lumineuse(f: &Path) -> Result<Option<Lumineuse>, String> {
    if !f.is_file() {
        return Ok(None);
    }
    let mut l = image::ImageReader::open(f).and_then(|r| r.with_guessed_format()).map_err(|e| format!("{} : {e}", f.display()))?;
    l.no_limits();
    let im = l.decode().map_err(|e| format!("{} : {e}", f.display()))?.into_rgb32f();
    Ok(Some(Lumineuse { cote: [im.width(), im.height()], points: im.pixels().map(|p| partager(p.0)).collect() }))
}

impl Arene {
    /// `prefixe` des fichiers voisins : le dossier du décor.
    pub fn charger(dossier: &Path, cache: &Path) -> Result<Self, String> {
        let chemin = dossier.join("arene.glb");
        let err = |e: String| format!("{} : {e}", chemin.display());
        let o = std::fs::read(&chemin).map_err(|e| err(e.to_string()))?;
        // Les matières d'extensions inconnues ne doivent pas empêcher d'ouvrir le fichier.
        let g = gltf::Gltf::from_slice_without_validation(&o).map_err(|e| err(e.to_string()))?;
        let blob = g.blob.as_deref().ok_or_else(|| err("il faut un .glb d'un seul bloc".into()))?;
        let mut a = Arene {
            sommets: vec![],
            lum: Default::default(),
            index: vec![],
            matieres: vec![],
            lots: vec![],
            places: vec![],
            mobiles: vec![],
            images: vec![],
            cartes: vec![],
            sondes: [const { None }; 3],
            eau: None,
            triangles: 0,
            origine: dossier.into(),
            date: std::fs::metadata(&chemin).and_then(|m| m.modified()).ok(),
        };
        // ── Animations simples, par noeud ──
        let mut cles: HashMap<usize, (Vec<(f32, Vec3)>, Vec<(f32, Quat)>)> = HashMap::new();
        for an in g.animations() {
            for c in an.channels() {
                let r = c.reader(|_| Some(blob));
                let (Some(t), Some(s)) = (r.read_inputs(), r.read_outputs()) else { continue };
                let e = cles.entry(c.target().node().index()).or_default();
                match s {
                    gltf::animation::util::ReadOutputs::Translations(v) => e.0 = t.zip(v.map(Vec3::from)).collect(),
                    gltf::animation::util::ReadOutputs::Rotations(v) => e.1 = t.zip(v.into_f32().map(Quat::from_array)).collect(),
                    _ => {}
                }
            }
        }
        // ── Images demandées, préparées ensemble à la fin ──
        let mut demandes: Vec<(usize, Forme)> = vec![];
        let mut rang = |t: gltf::Texture, f: Forme| {
            let k = (t.source().index(), f);
            Some(demandes.iter().position(|d| *d == k).unwrap_or_else(|| {
                demandes.push(k);
                demandes.len() - 1
            }))
        };
        // ── Noeuds : chaque maillage une fois, dessiné à toutes ses places ──
        struct Morceau {
            matiere: usize,
            index: std::ops::Range<u32>,
            base: i32,
            places: Vec<Affine3A>,
            mobiles: Vec<(usize, usize, Affine3A)>,
        }
        let mut morceaux: Vec<Morceau> = vec![];
        let mut connus: HashMap<(usize, usize, Role, Option<usize>), usize> = HashMap::new();
        let mut matieres: HashMap<(Option<usize>, Role, Option<usize>), usize> = HashMap::new();
        let mut groupes: Vec<String> = vec![];
        let mut pile: Vec<(gltf::Node, Affine3A, Option<(usize, Affine3A)>, Role, Option<usize>)> =
            g.scenes().next().ok_or_else(|| err("scène vide".into()))?.nodes().map(|n| (n, Affine3A::IDENTITY, None, Role::Fond, None)).collect();
        while let Some((n, m, mobile, role, groupe)) = pile.pop() {
            let nom = n.name().unwrap_or("").to_string();
            let local = Affine3A::from_mat4(Mat4::from_cols_array_2d(&n.transform().matrix()));
            let m = m * local;
            let role = match nom.split('_').next().unwrap_or("") {
                "mur" => Role::Mur,
                "sol" => Role::Sol,
                "eau" => Role::Eau,
                _ => role,
            };
            let x: serde_json::Value = n.extras().as_ref().and_then(|x| serde_json::from_str(x.get()).ok()).unwrap_or_default();
            let groupe = match x["lumiere"].as_str() {
                Some(s) => Some(groupes.iter().position(|g| g == s).unwrap_or_else(|| {
                    groupes.push(s.into());
                    groupes.len() - 1
                })),
                None => groupe,
            };
            let mobile = if cles.contains_key(&n.index()) || ["vent_", "reac_"].iter().any(|p| nom.starts_with(p)) && mobile.is_none() {
                let (t, r, s) = n.transform().decomposed();
                let mut c = vec![];
                if let Some((ts, rs)) = cles.get(&n.index()) {
                    let fin = ts.iter().map(|k| k.0).chain(rs.iter().map(|k| k.0)).fold(0., f32::max);
                    let lire = |l: &[(f32, Vec3)], s: f32| {
                        let i = l.partition_point(|k| k.0 <= s).clamp(1, l.len().max(2) - 1);
                        let (a, b) = (l[i - 1], l[i.min(l.len() - 1)]);
                        a.1.lerp(b.1, if b.0 > a.0 { ((s - a.0) / (b.0 - a.0)).clamp(0., 1.) } else { 0. })
                    };
                    let tourne = |l: &[(f32, Quat)], s: f32| {
                        let i = l.partition_point(|k| k.0 <= s).clamp(1, l.len().max(2) - 1);
                        let (a, b) = (l[i - 1], l[i.min(l.len() - 1)]);
                        a.1.slerp(b.1, if b.0 > a.0 { ((s - a.0) / (b.0 - a.0)).clamp(0., 1.) } else { 0. })
                    };
                    let n = (fin * 30.).ceil() as usize;
                    c = (0..=n)
                        .map(|i| {
                            let s = i as f32 / 30.;
                            (s, if ts.is_empty() { t.into() } else { lire(ts, s) }, if rs.is_empty() { Quat::from_array(r) } else { tourne(rs, s) })
                        })
                        .collect()
                }
                a.mobiles.push(Mobile { nom: nom.clone(), places: vec![], repos: (t.into(), Quat::from_array(r), s.into()), cles: c });
                // Place du père, pour refaire celle du noeud à chaque image.
                Some((a.mobiles.len() - 1, m * local.inverse()))
            } else {
                mobile
            };
            if let Some(maille) = n.mesh() {
                for prim in maille.primitives() {
                    let cle = (maille.index(), prim.index(), role, groupe);
                    let i = match connus.get(&cle) {
                        Some(&i) => i,
                        None => {
                            let mt = prim.material();
                            let k = *matieres.entry((mt.index(), role, groupe)).or_insert_with(|| {
                                let p = mt.pbr_metallic_roughness();
                                a.matieres.push(Matiere {
                                    couleur: p.base_color_factor(),
                                    emission: mt.emissive_factor().map(|v| v * mt.emissive_strength().unwrap_or(1.)),
                                    rugosite: p.roughness_factor(),
                                    metal: p.metallic_factor(),
                                    relief: mt.normal_texture().map_or(1., |t| t.scale()),
                                    coupe: match mt.alpha_mode() {
                                        gltf::material::AlphaMode::Mask => mt.alpha_cutoff().unwrap_or(0.5),
                                        _ => 0.,
                                    },
                                    melange: mt.alpha_mode() == gltf::material::AlphaMode::Blend,
                                    images: [
                                        p.base_color_texture().and_then(|t| rang(t.texture(), Forme::Couleur)),
                                        mt.normal_texture().and_then(|t| rang(t.texture(), Forme::Relief)),
                                        p.metallic_roughness_texture().and_then(|t| rang(t.texture(), Forme::Mesures)),
                                        mt.emissive_texture().and_then(|t| rang(t.texture(), Forme::Couleur)),
                                    ],
                                    role,
                                    lumiere: groupe,
                                });
                                a.matieres.len() - 1
                            });
                            let (base, debut) = (a.sommets.len(), a.index.len() as u32);
                            a.lire_prim(&prim, blob).map_err(|e| err(format!("{nom} : {e}")))?;
                            morceaux.push(Morceau { matiere: k, index: debut..a.index.len() as u32, base: base as i32, places: vec![], mobiles: vec![] });
                            connus.insert(cle, morceaux.len() - 1);
                            morceaux.len() - 1
                        }
                    };
                    match mobile {
                        Some((q, pere)) => {
                            // Place du maillage vue du noeud mobile.
                            let repos = &a.mobiles[q].repos;
                            let ici = pere * Affine3A::from_scale_rotation_translation(repos.2, repos.1, repos.0);
                            let k = morceaux[i].places.len();
                            morceaux[i].mobiles.push((k, q, ici.inverse() * m));
                            morceaux[i].places.push(m)
                        }
                        None => morceaux[i].places.push(m),
                    }
                }
            }
            pile.extend(n.children().map(|f| (f, m, mobile, role, groupe)))
        }
        // Les pleins d'abord, puis les découpés, puis les transparents.
        morceaux.sort_by_key(|m| {
            let x = &a.matieres[m.matiere];
            (x.melange, x.coupe > 0., x.role != Role::Fond, m.matiere)
        });
        for m in &morceaux {
            let debut = a.places.len() as u32;
            a.places.extend(&m.places);
            a.triangles += m.index.len() / 3 * m.places.len();
            for (i, q, local) in &m.mobiles {
                a.mobiles[*q].places.push((debut + *i as u32, *local))
            }
            a.lots.push(Lot { matiere: m.matiere, index: m.index.clone(), base: m.base, places: debut..a.places.len() as u32 })
        }
        // ── Images ──
        let sources: Vec<&[u8]> = g
            .images()
            .map(|i| match i.source() {
                gltf::image::Source::View { view, .. } => &blob[view.offset()..][..view.length()],
                _ => &[][..],
            })
            .collect();
        for (i, f) in demandes {
            let t = textures::preparer(sources[i], f, 4096, cache).map_err(|e| err(format!("image {i} : {e}")))?;
            a.images.push(Image { t, forme: f })
        }
        for gr in &groupes {
            let mut l = [const { None }; 3];
            for (r, c) in l.iter_mut().enumerate() {
                *c = lumineuse(&dossier.join(format!("lumiere-{gr}-{}.exr", r + 1)))?
            }
            a.cartes.push(l)
        }
        for (r, s) in a.sondes.iter_mut().enumerate() {
            *s = lumineuse(&dossier.join(format!("sonde-{}.hdr", r + 1)))?
        }
        if let Ok(o) = std::fs::read(dossier.join("eau.png")) {
            a.eau = Some(Image { t: textures::preparer(&o, Forme::Mesures, 4096, cache)?, forme: Forme::Mesures })
        }
        Ok(a)
    }
    fn lire_prim(&mut self, prim: &gltf::Primitive, blob: &[u8]) -> Result<(), String> {
        let l = prim.reader(|_| Some(blob));
        let pos: Vec<[f32; 3]> = l.read_positions().ok_or("pas de positions")?.collect();
        let n = pos.len();
        let normales: Vec<Vec3> = l.read_normals().map(|v| v.map(Vec3::from).collect()).unwrap_or_else(|| vec![Vec3::Y; n]);
        let uv: Vec<[f32; 2]> = l.read_tex_coords(0).map(|v| v.into_f32().collect()).unwrap_or_else(|| vec![[0.; 2]; n]);
        let uv1: Vec<[f32; 2]> = l.read_tex_coords(1).map(|v| v.into_f32().collect()).unwrap_or_else(|| vec![[0.; 2]; n]);
        // Attributs à nous : nombres à virgule, rangés sans trou ou non.
        let propre = |nom: &str| -> Option<(Vec<f32>, usize)> {
            let a = prim.attributes().find(|(s, _)| matches!(s, gltf::Semantic::Extras(x) if x == nom || x.strip_prefix('_') == nom.strip_prefix('_')))?.1;
            if a.data_type() != gltf::accessor::DataType::F32 {
                return None;
            }
            let (v, k) = (a.view()?, a.dimensions().multiplicity());
            let pas = v.stride().unwrap_or(k * 4);
            let o = v.offset() + a.offset();
            Some(((0..a.count()).flat_map(|i| (0..k).map(move |j| o + i * pas + j * 4)).map(|p| f32::from_le_bytes(blob[p..p + 4].try_into().unwrap())).collect(), k))
        };
        let vent = propre("_VENT");
        let q = |v: f32| (v.clamp(0., 1.) * 65535.).round() as u32;
        for i in 0..n {
            let v = vent.as_ref().map_or(0., |(v, k)| v[i * k]);
            self.sommets.push(SommetArene {
                p: pos[i],
                normale: crate::corps::octaedre(normales[i]),
                uv: uv[i],
                uv1: q(uv1[i][0]) | q(uv1[i][1]) << 16,
                plus: [(v.clamp(0., 1.) * 255.) as u8, 0, 0, 0],
            })
        }
        let mut avant: Option<Vec<u32>> = None;
        for (r, lum) in self.lum.iter_mut().enumerate() {
            let ici = propre(&format!("_LUM{}", r + 1)).filter(|(_, k)| *k >= 3).map(|(v, k)| v.chunks(k).map(|c| partager([c[0], c[1], c[2]])).collect::<Vec<_>>());
            let v = ici.or(avant.take()).unwrap_or_else(|| vec![0; n]);
            lum.extend(&v);
            avant = Some(v)
        }
        match l.read_indices() {
            Some(i) => self.index.extend(i.into_u32()),
            None => self.index.extend(0..n as u32),
        }
        Ok(())
    }
    /// Place des noeuds qui bougent, à l'instant `t` en secondes.
    pub fn bouger(&self, t: f32, l: &mut Vec<(u32, Affine3A)>) {
        l.clear();
        for (i, m) in self.mobiles.iter().enumerate() {
            let (p, q) = match m.cles.last() {
                Some(fin) if fin.0 > 0. && !m.nom.starts_with("reac_") => {
                    let f = t.rem_euclid(fin.0) * 30.;
                    let k = (f as usize).min(m.cles.len() - 1);
                    let (a, b) = (&m.cles[k], &m.cles[(k + 1).min(m.cles.len() - 1)]);
                    (a.1.lerp(b.1, f.fract()), a.2.slerp(b.2, f.fract()))
                }
                None if m.nom.starts_with("vent_") => {
                    let g = i as f32 * 1.7;
                    let a = 0.055 * (t * 1.1 + g).sin() + 0.03 * (t * 2.3 + g * 2.1).sin();
                    let b = 0.04 * (t * 0.9 + g * 1.3).sin();
                    (m.repos.0, m.repos.1 * Quat::from_rotation_z(a) * Quat::from_rotation_x(b))
                }
                _ => continue,
            };
            let ici = Affine3A::from_scale_rotation_translation(m.repos.2, q, p);
            // Le père ne bouge pas : sa place se retrouve depuis celle de repos.
            let repos = Affine3A::from_scale_rotation_translation(m.repos.2, m.repos.1, m.repos.0);
            for (n, local) in &m.places {
                let pere = self.places[*n as usize] * local.inverse() * repos.inverse();
                l.push((*n, pere * ici * *local))
            }
        }
    }
}
/// Trois lignes par place : la carte graphique les lit telles quelles.
pub fn lignes(m: &Affine3A) -> [[f32; 4]; 3] {
    let (r, t): (Mat3A, _) = (m.matrix3, m.translation);
    [0, 1, 2].map(|i| [r.x_axis[i], r.y_axis[i], r.z_axis[i], t[i]])
}

#[cfg(test)]
mod essais {
    use super::partager;
    #[test]
    fn lumiere_fidele() {
        for c in [[1., 0.5, 0.25], [0.001, 0.002, 0.0005], [40., 3., 0.1], [0.; 3]] {
            let v = partager(c);
            let d = 2f32.powi((v >> 27) as i32 - 24);
            let r = [v & 511, v >> 9 & 511, v >> 18 & 511].map(|x| x as f32 * d);
            let m = c.iter().cloned().fold(0f32, f32::max);
            assert!(c.iter().zip(r).all(|(a, b)| (a - b).abs() <= m / 256.), "{c:?} {r:?}")
        }
    }
}
