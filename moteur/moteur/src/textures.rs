//! Prépare les images pour la carte graphique : toutes les tailles réduites, puis une compression que la carte lit
//! directement (quatre fois moins de mémoire à parcourir). Le résultat est gardé dans le dossier `cache`.

use image::RgbaImage;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Forme {
    /// Couleurs (BC7).
    Couleur,
    /// Relief : deux nombres par point (BC5), le troisième se recalcule.
    Relief,
    /// Nombres rangés dans une image : occlusion, rugosité, métal (BC7).
    Mesures,
}
pub struct Texture {
    pub cote: [u32; 2],
    pub etages: Vec<Vec<u8>>,
}

/// Partage un travail entre tous les coeurs, par tranches.
fn partager<T: Send>(l: &mut [T], f: impl Fn(usize, &mut T) + Sync) {
    let n = std::thread::available_parallelism().map_or(4, |n| n.get());
    let suivant = AtomicUsize::new(0);
    let cases: Vec<_> = l.iter_mut().map(|x| std::sync::Mutex::new(Some(x))).collect();
    std::thread::scope(|s| {
        for _ in 0..n.min(cases.len()) {
            s.spawn(|| {
                while let Some(c) = cases.get(suivant.fetch_add(1, Ordering::Relaxed)) {
                    let i = suivant_de(&cases, c);
                    if let Some(x) = c.lock().unwrap().take() {
                        f(i, x)
                    }
                }
            });
        }
    })
}
fn suivant_de<T>(l: &[T], x: &T) -> usize {
    (x as *const T as usize - l.as_ptr() as usize) / std::mem::size_of::<T>()
}

/// Réductions successives de moitié. Les couleurs se mélangent en lumière linéaire.
pub fn reductions(im: &RgbaImage, srgb: bool) -> Vec<RgbaImage> {
    let vers: Vec<f32> = (0..256).map(|v| if srgb { crate::donnees::lineaire(v as f32 / 255.) } else { v as f32 / 255. }).collect();
    let retour: Vec<u8> = (0..4096)
        .map(|i| {
            let v = i as f32 / 4095.;
            let v = if !srgb {
                v
            } else if v <= 0.0031308 {
                v * 12.92
            } else {
                1.055 * v.powf(1. / 2.4) - 0.055
            };
            (v * 255.).round() as u8
        })
        .collect();
    let mut l = vec![im.clone()];
    while l.last().unwrap().dimensions() != (1, 1) {
        let a = l.last().unwrap();
        let (w, h) = a.dimensions();
        let (x, y) = ((w / 2).max(1), (h / 2).max(1));
        let mut b = RgbaImage::new(x, y);
        let brut = a.as_raw();
        let mut lignes: Vec<&mut [u8]> = b.chunks_exact_mut(x as usize * 4).collect();
        partager(&mut lignes, |j, ligne| {
            for (i, p) in ligne.chunks_exact_mut(4).enumerate() {
                let q = [(0, 0), (1, 0), (0, 1), (1, 1)].map(|(u, v)| {
                    let (x, y) = ((i as u32 * 2 + u).min(w - 1), (j as u32 * 2 + v).min(h - 1));
                    ((y * w + x) * 4) as usize
                });
                for c in 0..3 {
                    let s: f32 = q.iter().map(|&k| vers[brut[k + c] as usize]).sum();
                    p[c] = retour[(s * 0.25 * 4095.) as usize]
                }
                p[3] = (q.iter().map(|&k| brut[k + 3] as u32).sum::<u32>() / 4) as u8
            }
        });
        drop(lignes);
        l.push(b)
    }
    l
}

fn bloc(im: &RgbaImage, x: u32, y: u32) -> [[u8; 4]; 16] {
    let (w, h) = im.dimensions();
    std::array::from_fn(|i| im.get_pixel((x * 4 + i as u32 % 4).min(w - 1), (y * 4 + i as u32 / 4).min(h - 1)).0)
}
fn compresser(im: &RgbaImage, f: Forme) -> Vec<u8> {
    let (bx, by) = (im.width().div_ceil(4), im.height().div_ceil(4));
    let mut l = vec![0u8; (bx * by * 16) as usize];
    let mut lignes: Vec<&mut [u8]> = l.chunks_exact_mut(bx as usize * 16).collect();
    partager(&mut lignes, |y, ligne| {
        for (x, o) in ligne.chunks_exact_mut(16).enumerate() {
            let b = bloc(im, x as u32, y as u32);
            let v = match f {
                Forme::Couleur | Forme::Mesures => bc7(&b),
                Forme::Relief => {
                    let c = |k: usize| bc4(&b.map(|p| p[k]));
                    c(0) as u128 | (c(1) as u128) << 64
                }
            };
            o.copy_from_slice(&v.to_le_bytes())
        }
    });
    drop(lignes);
    l
}

const POIDS: [i32; 16] = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
/// BC7, mode 6 : deux couleurs sur 8 bits et seize mélanges entre elles.
fn bc7(b: &[[u8; 4]; 16]) -> u128 {
    let p = b.map(|p| p.map(|v| v as f32));
    let moy: [f32; 4] = std::array::from_fn(|c| p.iter().map(|p| p[c]).sum::<f32>() / 16.);
    // Direction dans laquelle les couleurs du bloc s'étalent.
    let mut cov = [[0f32; 4]; 4];
    for q in &p {
        for i in 0..4 {
            for j in 0..4 {
                cov[i][j] += (q[i] - moy[i]) * (q[j] - moy[j])
            }
        }
    }
    let mut axe = [cov[0][0] + 1e-3, cov[1][1] + 2e-3, cov[2][2] + 1e-3, cov[3][3]];
    let k = (0..4).max_by(|&a, &b| cov[a][a].total_cmp(&cov[b][b])).unwrap();
    if cov[k][k] > 0. {
        axe = cov[k]
    }
    for _ in 0..4 {
        let v: [f32; 4] = std::array::from_fn(|i| (0..4).map(|j| cov[i][j] * axe[j]).sum());
        let n = v.iter().fold(0f32, |a, b| a.max(b.abs()));
        if n < 1e-6 {
            break;
        }
        axe = v.map(|x| x / n)
    }
    let n2: f32 = axe.iter().map(|v| v * v).sum::<f32>().max(1e-9);
    let (mut a, mut z) = (f32::MAX, f32::MIN);
    for q in &p {
        let t = (0..4).map(|c| (q[c] - moy[c]) * axe[c]).sum::<f32>() / n2;
        a = a.min(t);
        z = z.max(t)
    }
    let mut bouts = [a, z].map(|t| std::array::from_fn::<f32, 4, _>(|c| moy[c] + axe[c] * t));
    let mut mieux = (i32::MAX, [[0i32; 4]; 2], [0i32; 2], [0usize; 16]);
    for passe in 0..2 {
        // Sept bits par nombre, et un dernier bit commun à toute la couleur.
        let mut q = [[0i32; 4]; 2];
        let mut pb = [0i32; 2];
        for e in 0..2 {
            let essai = |bit: i32| {
                let v = bouts[e].map(|v| (((v.clamp(0., 255.) - bit as f32) / 2.).round() as i32).clamp(0, 127));
                let err: f32 = (0..4).map(|c| ((v[c] * 2 + bit) as f32 - bouts[e][c]).powi(2)).sum();
                (err, v, bit)
            };
            let (x, y) = (essai(0), essai(1));
            // Un bloc opaque doit le rester.
            let r = if bouts[e][3] >= 254.5 || y.0 < x.0 { y } else { x };
            q[e] = r.1;
            pb[e] = r.2
        }
        let c = |e: usize| q[e].map(|v| v * 2 + pb[e]);
        let (c0, c1) = (c(0), c(1));
        let d: [i32; 4] = std::array::from_fn(|c| c1[c] - c0[c]);
        let dd: i32 = d.iter().map(|v| v * v).sum::<i32>().max(1);
        let mut ix = [0usize; 16];
        let mut err = 0;
        for (i, px) in b.iter().enumerate() {
            let t: i32 = (0..4).map(|c| (px[c] as i32 - c0[c]) * d[c]).sum();
            let g = ((t as f32 / dd as f32 * 15.).round() as i32).clamp(0, 15);
            let e = |k: usize| -> i32 { (0..4).map(|c| (((64 - POIDS[k]) * c0[c] + POIDS[k] * c1[c] + 32 >> 6) - px[c] as i32).pow(2)).sum() };
            let (e, k) = ((g - 1).max(0)..=(g + 1).min(15)).map(|k| (e(k as usize), k as usize)).min().unwrap();
            ix[i] = k;
            err += e
        }
        if err < mieux.0 {
            mieux = (err, q, pb, ix)
        }
        if passe == 1 || err == 0 {
            break;
        }
        // Meilleures extrémités pour ces mélanges (moindres carrés).
        let (mut aa, mut ab, mut bb, mut x, mut y) = (0f32, 0f32, 0f32, [0f32; 4], [0f32; 4]);
        for (i, px) in p.iter().enumerate() {
            let w = POIDS[ix[i]] as f32 / 64.;
            let v = 1. - w;
            aa += v * v;
            ab += v * w;
            bb += w * w;
            for c in 0..4 {
                x[c] += v * px[c];
                y[c] += w * px[c]
            }
        }
        let det = aa * bb - ab * ab;
        if det.abs() < 1e-3 {
            break;
        }
        bouts = [std::array::from_fn(|c| (x[c] * bb - y[c] * ab) / det), std::array::from_fn(|c| (y[c] * aa - x[c] * ab) / det)]
    }
    let (_, mut q, mut pb, mut ix) = mieux;
    // Le premier mélange n'a que trois bits : il doit rester sous 8.
    if ix[0] >= 8 {
        q.swap(0, 1);
        pb.swap(0, 1);
        ix = ix.map(|i| 15 - i)
    }
    let mut o = 1u128 << 6;
    let mut pos = 7;
    let mut mettre = |v: u128, n: u32| {
        o |= v << pos;
        pos += n
    };
    for c in 0..4 {
        mettre(q[0][c] as u128, 7);
        mettre(q[1][c] as u128, 7)
    }
    mettre(pb[0] as u128, 1);
    mettre(pb[1] as u128, 1);
    for (i, k) in ix.iter().enumerate() {
        mettre(*k as u128, if i == 0 { 3 } else { 4 })
    }
    o
}
/// Un nombre par point : deux extrêmes et huit paliers.
fn bc4(v: &[u8; 16]) -> u64 {
    let (a, b) = (*v.iter().max().unwrap() as i32, *v.iter().min().unwrap() as i32);
    let mut o = a as u64 | (b as u64) << 8;
    if a == b {
        return o;
    }
    for (i, x) in v.iter().enumerate() {
        // Palier 0 : le plus haut, 1 : le plus bas, 2 à 7 : entre les deux.
        let k = (((a - *x as i32) * 7) as f32 / (a - b) as f32).round() as u64;
        let c = match k {
            0 => 0,
            7 => 1,
            k => k + 1,
        };
        o |= c << (16 + 3 * i)
    }
    o
}

const VERSION: u64 = 1;
fn empreinte(o: &[u8], f: Forme, max: u32) -> u64 {
    // FNV sur des mots de 8 octets : assez rapide pour relire les fichiers à chaque départ.
    let mut h = 0xcbf29ce484222325u64 ^ VERSION ^ (f as u64) << 8 ^ (max as u64) << 16 ^ (o.len() as u64) << 32;
    for m in o.chunks(8) {
        let mut b = [0; 8];
        b[..m.len()].copy_from_slice(m);
        h = (h ^ u64::from_le_bytes(b)).wrapping_mul(0x100000001b3).rotate_left(23)
    }
    h
}
/// Range le masque d'ombre peint dans la quatrième voie des mesures : 128 est neutre, 0 force l'ombre, 255 force le jour.
pub fn masquer(im: &mut RgbaImage, masque: &[u8]) -> Result<(), String> {
    if masque.is_empty() {
        im.pixels_mut().for_each(|p| p.0[3] = 128);
        return Ok(());
    }
    let mut m = image::load_from_memory(masque).map_err(|e| e.to_string())?.into_luma8();
    if m.dimensions() != im.dimensions() {
        m = image::imageops::resize(&m, im.width(), im.height(), image::imageops::FilterType::Triangle)
    }
    im.pixels_mut().zip(m.pixels()).for_each(|(p, m)| p.0[3] = m.0[0]);
    Ok(())
}
/// Lit une image compressée (webp, png, jpeg) et la rend prête, depuis le cache si elle n'a pas changé.
/// `masque` : l'ombre peinte qui accompagne des mesures, vide s'il n'y en a pas.
pub fn preparer(octets: &[u8], masque: &[u8], f: Forme, max: u32, cache: &Path) -> Result<Texture, String> {
    let mut cle = empreinte(octets, f, max);
    if f == Forme::Mesures {
        cle ^= empreinte(masque, f, 1).rotate_left(17)
    }
    let nom: PathBuf = cache.join(format!("{cle:016x}.tex"));
    if let Some(t) = std::fs::read(&nom).ok().and_then(|b| relire(&b)) {
        return Ok(t);
    }
    let mut im = image::load_from_memory(octets).map_err(|e| e.to_string())?.into_rgba8();
    while im.width().max(im.height()) > max {
        im = reductions(&im, f == Forme::Couleur).swap_remove(1)
    }
    if f == Forme::Mesures {
        masquer(&mut im, masque)?
    }
    if im.width() % 4 != 0 || im.height() % 4 != 0 {
        // Les blocs compressés font 4 points de côté.
        let (w, h) = (im.width().next_multiple_of(4), im.height().next_multiple_of(4));
        im = image::imageops::resize(&im, w, h, image::imageops::FilterType::Triangle)
    }
    let t = Texture { cote: [im.width(), im.height()], etages: reductions(&im, f == Forme::Couleur).iter().map(|i| compresser(i, f)).collect() };
    // Le cache est un confort : s'il ne s'écrit pas, le jeu démarre seulement moins vite.
    let mut b: Vec<u8> = t.cote.iter().flat_map(|v| v.to_le_bytes()).collect();
    t.etages.iter().for_each(|e| b.extend(e));
    let _ = std::fs::create_dir_all(cache);
    let provisoire = nom.with_extension(format!("{:?}", std::thread::current().id()).replace(|c: char| !c.is_alphanumeric(), ""));
    if std::fs::write(&provisoire, &b).is_ok() {
        let _ = std::fs::rename(&provisoire, &nom);
    }
    Ok(t)
}
fn relire(b: &[u8]) -> Option<Texture> {
    let n = |i: usize| Some(u32::from_le_bytes(b.get(i * 4..i * 4 + 4)?.try_into().ok()?));
    let cote = [n(0)?, n(1)?];
    let (mut w, mut h, mut o, mut etages) = (cote[0], cote[1], 8, vec![]);
    loop {
        let t = (w.div_ceil(4) * h.div_ceil(4) * 16) as usize;
        etages.push(b.get(o..o + t)?.to_vec());
        o += t;
        if (w, h) == (1, 1) {
            break;
        }
        (w, h) = ((w / 2).max(1), (h / 2).max(1))
    }
    (o == b.len()).then_some(Texture { cote, etages })
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Relit un bloc BC7 mode 6 comme la carte le ferait.
    fn relu(o: u128) -> [[u8; 4]; 16] {
        assert_eq!(o & 127, 64);
        let l = |p: u32, n: u32| (o >> p & ((1 << n) - 1)) as i32;
        let e: [[i32; 4]; 2] = std::array::from_fn(|e| std::array::from_fn(|c| l(7 + (c as u32 * 2 + e as u32) * 7, 7) * 2 + l(63 + e as u32, 1)));
        std::array::from_fn(|i| {
            let k = if i == 0 { l(65, 3) } else { l(68 + (i as u32 - 1) * 4, 4) } as usize;
            std::array::from_fn(|c| (((64 - POIDS[k]) * e[0][c] + POIDS[k] * e[1][c] + 32) >> 6) as u8)
        })
    }
    #[test]
    fn couleurs_fideles() {
        // Dégradé oblique et opaque : deux niveaux d'écart au plus.
        for d in 0..60u8 {
            let b: [[u8; 4]; 16] = std::array::from_fn(|i| [40 + d + i as u8 * 6, 200 - i as u8 * 9, 90 + i as u8 * 2, 255]);
            for (a, r) in b.iter().zip(relu(bc7(&b))) {
                for c in 0..4 {
                    assert!((a[c] as i32 - r[c] as i32).abs() <= 3, "{a:?} {r:?}")
                }
                assert_eq!(r[3], 255)
            }
        }
    }
}
