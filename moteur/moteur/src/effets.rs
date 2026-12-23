//! Les effets de combat : éclats, ondes, traces, étincelles, poussière. Chacun ne dépend que de son âge en images,
//! il se dessine donc à n'importe quel instant entre deux images du combat.

use crate::corps::mix;
use crate::donnees::Charges;
use glam::{Mat3, Mat4, Quat, Vec3, Vec4};

#[derive(Clone, Copy, Debug)]
pub struct Camera {
    pub p: Vec3,
    pub q: Quat,
    pub aspect: f32,
    pub ouverture: f32,
}
pub const PRES: f32 = 0.1;
pub const LOIN: f32 = 60.;
impl Camera {
    /// `h` : hauteur visible, en mètres, au plan des combattants ; `oeil` : hauteur de l'oeil.
    pub fn viser(aspect: f32, ouverture: f32, [x, y, h, oeil]: [f32; 4], roulis: f32) -> Self {
        let d = h / 2. / (ouverture.to_radians() / 2.).tan();
        let p = Vec3::new(x, oeil, d);
        let z = (p - Vec3::new(x, y, 0.)).normalize();
        let cote = Vec3::Y.cross(z).normalize();
        let q = Quat::from_mat3(&Mat3::from_cols(cote, z.cross(cote), z)) * Quat::from_rotation_z(roulis);
        Camera { p, q, aspect, ouverture }
    }
    pub fn vue(&self) -> Mat4 {
        Mat4::from_rotation_translation(self.q, self.p).inverse()
    }
    pub fn projection(&self) -> Mat4 {
        let f = 1. / (self.ouverture.to_radians() / 2.).tan();
        let k = LOIN / (PRES - LOIN);
        Mat4::from_cols(Vec4::X * (f / self.aspect), Vec4::Y * f, Vec4::new(0., 0., k, -1.), Vec4::new(0., 0., k * PRES, 0.))
    }
}

/// Un carré de l'espace et les nombres de son dessin.
#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable, Default)]
pub struct Carre {
    /// Centre, puis âge de 0 à 1.
    pub c: Vec4,
    /// Demi-côtés, puis graine et nombre libre.
    pub x: Vec4,
    pub y: Vec4,
    pub encres: [Vec4; 4],
    pub lames: [Vec4; 8],
}
#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
pub struct Trait {
    pub c: Vec4,
    pub x: Vec4,
    pub y: Vec4,
    pub couleur: Vec4,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(usize)]
pub enum Dessin {
    Cercle,
    Biseau,
    Bouffee,
    Grenade,
    Croissant,
    Onde,
    Boule,
    Fourche,
    Jet,
    Machoire,
    Gerbe,
}
/// Dans l'ordre où ils se peignent.
pub const DESSINS: [Dessin; 11] = [
    Dessin::Cercle,
    Dessin::Biseau,
    Dessin::Bouffee,
    Dessin::Grenade,
    Dessin::Croissant,
    Dessin::Onde,
    Dessin::Boule,
    Dessin::Fourche,
    Dessin::Jet,
    Dessin::Machoire,
    Dessin::Gerbe,
];
/// Ce que la carte graphique reçoit pour une image : tampons réutilisés, jamais réalloués en régime établi.
#[derive(Default)]
pub struct Tampons {
    pub carres: [Vec<Carre>; DESSINS.len() - 1],
    pub traits: Vec<Trait>,
    /// Bords des traces : (point, avancée) deux par deux.
    pub rubans: Vec<Vec4>,
}
impl Tampons {
    pub fn vider(&mut self) {
        self.carres.iter_mut().for_each(Vec::clear);
        self.traits.clear();
        self.rubans.clear()
    }
}

/// Hasard des effets : la même graine redonne le même dessin.
struct Hasard(u64);
impl Hasard {
    fn suivant(&mut self) -> f32 {
        self.0 = (self.0 * 1664525 + 1013904223) & 0xffff_ffff;
        (self.0 as f64 / 4294967296.) as f32
    }
}

pub struct Grain {
    v: Vec3,
    vie: f32,
    l: f32,
    w: f32,
    couleur: Vec4,
}
pub struct Bulle {
    p: Vec3,
    v: Vec3,
    r: f32,
    d: f32,
    g: f32,
}
pub enum Genre {
    Fourche { p: Vec3, taille: f32, angle: f32, lames: [Vec4; 8], vie: f32, bord: Vec4, milieu: Vec4 },
    /// L'encre tirée du mur vers la victime, un instant avant que la gueule se ferme.
    Jet { de: Vec3, vers: Vec3, large: f32, graine: f32, vie: f32, encre: Vec4 },
    /// La gueule d'une bête se referme sur la victime, puis ne laisse que la trace de ses crocs.
    Machoire { p: Vec3, taille: f32, sens: f32, angle: f32, graine: f32, vie: f32, encres: [Vec4; 2] },
    Croissant { points: Vec<Vec4>, tenue: f32, fin: f32, graine: f32, encres: [Vec4; 3] },
    Biseau { p: Vec3, sens: f32, long: f32, graine: f32, vie: f32 },
    Onde { p: Vec3, encres: [Vec4; 4], r0: f32, r1: f32, vie: f32, q: Quat, graine: f32, epais: f32 },
    Gerbe { p: Vec3, grains: Vec<Grain> },
    Bouffee { bulles: Vec<Bulle>, vie: f32, encres: [Vec4; 3] },
    Boule { p: Vec3, taille: f32, vie: f32, graine: f32, encres: [Vec4; 4], fumee: Vec4 },
}
pub struct Effet {
    /// Image du combat où il naît.
    pub n: i32,
    pub vie: i32,
    pub genre: Genre,
}

pub(crate) fn srgb(h: u32) -> Vec4 {
    let c = |d: u32| crate::donnees::lineaire((h >> d & 255) as f32 / 255.);
    Vec4::new(c(16), c(8), c(0), 1.)
}
/// Encres des petits chocs, les mêmes pour tous.
pub fn leger() -> [Vec4; 4] {
    [srgb(0xffffff), srgb(0xffe9a0), srgb(0xff9a3c), srgb(0x5a1a1c)]
}
pub fn gardee() -> [Vec4; 2] {
    [srgb(0x4a8cff), srgb(0xd8f2ff)]
}

impl Genre {
    pub fn fourche(p: Vec3, taille: f32, angle: f32, lames: &[[f32; 3]], vie: f32, [bord, milieu]: [Vec4; 2]) -> Self {
        let mut l = [Vec4::ZERO; 8];
        for (l, v) in l.iter_mut().zip(lames) {
            *l = Vec3::from(*v).extend(0.)
        }
        Genre::Fourche { p, taille, angle, lames: l, vie, bord, milieu }
    }
    pub fn onde(p: Vec3, encres: [Vec4; 4], r0: f32, r1: f32, vie: f32, sens: Vec3, graine: f32, epais: f32) -> Self {
        Genre::Onde { p, encres, r0, r1, vie, q: Quat::from_rotation_arc(Vec3::Z, sens.normalize()), graine, epais }
    }
    pub fn gerbe(p: Vec3, e: [Vec4; 4], n: usize, sens: Vec3, force: f32, graine: u32, ouvre: f32) -> Self {
        let mut h = Hasard(graine as u64 * 9301 + 7);
        let k = [e[0] * 2.4, e[1] * 1.6, e[1] * 1.6, e[2] * 1.6];
        let grains = (0..n)
            .map(|_| {
                let mut h = || h.suivant();
                let d = Vec3::new(h() - 0.5, h() - 0.5, (h() - 0.5) * 0.8).normalize_or_zero() * (ouvre * (0.35 + h() * 0.65));
                let v = (d + sens * (0.35 + h() * 0.9)) * (force * (0.35 + h() * h() * 1.3));
                Grain { v, vie: 9. + h() * 20., l: 0.05 + h() * 0.10, w: 0.006 + h() * 0.013, couleur: k[(h() * 4.) as usize & 3] }
            })
            .collect();
        Genre::Gerbe { p, grains }
    }
    pub fn bouffee(p: Vec3, n: usize, taille: f32, graine: u32, vie: f32, etale: f32) -> Self {
        let mut h = Hasard(graine as u64 * 7919 + 3);
        let bulles = (0..n)
            .map(|_| {
                let mut h = || h.suivant();
                let g = h() * 50.;
                let x = (h() - 0.5) * 2.;
                Bulle {
                    g,
                    p: p + Vec3::new(x * 0.05, 0., h() * 0.1),
                    v: Vec3::new(x * 0.75 * etale, h() * 0.22 + 0.05, (h() - 0.3) * 0.25),
                    r: taille * (0.5 + h() * 0.6),
                    d: h() * 3.,
                }
            })
            .collect();
        Genre::Bouffee { bulles, vie, encres: [srgb(0x7d6a54), srgb(0x4a4038), srgb(0x1d1b1c)] }
    }
    /// `chemin` : du plus ancien au contact. `pivot` : l'épaule ou la hanche. `large` : part du rayon couverte.
    pub fn croissant(chemin: &[Vec3], pivot: Vec3, large: f32, tenue: f32, fin: f32, graine: f32, encres: [Vec4; 3]) -> Self {
        use std::f32::consts::PI;
        let mut points = Vec::with_capacity(RUBAN * 2);
        for i in 0..RUBAN {
            let s = i as f32 / (RUBAN - 1) as f32;
            let l = large * (PI * s.powf(1.5)).sin().max(0.).powf(0.8);
            let x = courbe(chemin, s);
            points.push(x.lerp(pivot, -0.05 * (PI * s).sin()).extend(s));
            points.push(x.lerp(pivot, l).extend(s))
        }
        Genre::Croissant { points, tenue, fin, graine, encres }
    }
    /// Ajoute l'effet à l'image, à l'âge donné.
    pub fn emettre(&self, age: f32, cam: &Camera, t: &mut Tampons) {
        if age < 0. {
            return;
        }
        let (dx, dy) = (cam.q * Vec3::X, cam.q * Vec3::Y);
        match self {
            Genre::Fourche { p, taille, angle, lames, vie, bord, milieu } if age < *vie => {
                // Pleine pendant deux images, puis elle s'amincit et file vers la pointe.
                let e = taille * if age < 1. { mix(0.86, 1.03, age) } else { 1. + 0.03 * age };
                let (s, c) = angle.sin_cos();
                t.carres[Dessin::Fourche as usize].push(Carre {
                    c: p.extend((age - 1.).max(0.) / (vie - 1.)),
                    x: ((dx * c + dy * s) * e).extend(0.),
                    y: ((dy * c - dx * s) * e).extend(0.),
                    encres: [*bord, *milieu, Vec4::ZERO, Vec4::ZERO],
                    lames: *lames,
                })
            }
            Genre::Jet { de, vers, large, graine, vie, encre } if age < *vie => {
                let (m, v) = ((*de + *vers) / 2., (*vers - *de) / 2.);
                let y = (cam.p - m).cross(v).normalize_or_zero() * *large;
                t.carres[Dessin::Jet as usize].push(Carre {
                    c: m.extend(age / vie),
                    x: v.extend(*graine),
                    y: y.extend(0.),
                    encres: [*encre, Vec4::ZERO, Vec4::ZERO, Vec4::ZERO],
                    ..Default::default()
                })
            }
            Genre::Machoire { p, taille, sens, angle, graine, vie, encres } if age < *vie => {
                let (s, c) = angle.sin_cos();
                // L'arrière reste au fond, derrière celui qui attaque ; le bout passe devant la victime. Le dessin déborde
                // d'un quart vers l'arrière, pour l'encre qui s'étire.
                let x = (dx * c + dy * s) * taille * sens + Vec3::Z * 0.8 * *taille;
                t.carres[Dessin::Machoire as usize].push(Carre {
                    c: (*p - x * 0.225).extend(age / vie),
                    x: (x * 1.225).extend(*graine),
                    // Elle claque en trois images, quelle que soit sa durée.
                    y: ((dy * c - dx * s) * taille * 1.225).extend((age / 3.).min(1.)),
                    encres: [encres[0], encres[1], Vec4::ZERO, Vec4::ZERO],
                    ..Default::default()
                })
            }
            Genre::Croissant { points, tenue, fin, graine, encres } if age < tenue + fin => {
                let base = t.rubans.len() as f32;
                t.rubans.extend_from_slice(points);
                t.carres[Dessin::Croissant as usize].push(Carre {
                    c: Vec3::ZERO.extend((age - tenue).max(0.) / fin),
                    x: Vec3::ZERO.extend(*graine),
                    y: Vec3::ZERO.extend(base),
                    encres: [encres[0], encres[1], encres[2], Vec4::ZERO],
                    ..Default::default()
                })
            }
            Genre::Biseau { p, sens, long, graine, vie } if age < *vie => {
                let h = long * 0.10;
                t.carres[Dessin::Biseau as usize].push(Carre {
                    c: (*p + Vec3::new(sens * long / 2., h, 0.)).extend(age / vie),
                    x: Vec3::new(long / 2. * sens, 0., 0.).extend(*graine),
                    y: Vec3::new(0., h, 0.).extend(0.),
                    encres: [srgb(0x8f988c), srgb(0x3d4843), Vec4::ZERO, Vec4::ZERO],
                    ..Default::default()
                })
            }
            Genre::Onde { p, encres, r0, r1, vie, q, graine, epais } if age < *vie => {
                let k = age / vie;
                let r = r0 + (r1 - r0) * (1. - (1. - k).powi(3));
                t.carres[Dessin::Onde as usize].push(Carre {
                    c: p.extend(k),
                    x: (*q * Vec3::X * r).extend(*graine),
                    y: (*q * Vec3::Y * r).extend(*epais),
                    encres: *encres,
                    ..Default::default()
                })
            }
            Genre::Gerbe { p, grains } if age < 32. => {
                let s = age / 60.;
                let (q, fr) = ((1. - (-7. * s).exp()) / 7., (-7. * s).exp());
                for g in grains {
                    let a = 1. - age / g.vie;
                    if a <= 0. {
                        continue;
                    }
                    let mut x = g.v * q + *p;
                    x.y -= 2.2 * s * s;
                    let mut v = g.v * fr;
                    v.y -= 4.4 * s;
                    let n = v.length();
                    let v = v / n.max(1e-6);
                    let y = (cam.p - x).normalize().cross(v).normalize_or_zero();
                    t.traits.push(Trait {
                        c: x.extend(1.),
                        x: (v * (g.l * (0.5 + n * 0.35))).extend(0.),
                        y: (y * (g.w * a.sqrt() * 2.)).extend(0.),
                        couleur: g.couleur,
                    })
                }
            }
            Genre::Bouffee { bulles, vie, encres } if age < vie + 4. => {
                for b in bulles {
                    let k = (age - b.d).max(0.) / vie;
                    if k <= 0. || k >= 1. {
                        continue;
                    }
                    let e = 1. - (1. - k).powi(3);
                    let r = b.r * (0.35 + 0.65 * e);
                    let mut p = b.p + b.v * e;
                    p.y = p.y.max(r * 0.45);
                    t.carres[Dessin::Bouffee as usize].push(Carre {
                        c: p.extend(k),
                        x: (dx * r).extend(b.g),
                        y: (dy * r).extend(0.),
                        encres: [encres[0], encres[1], encres[2], Vec4::ZERO],
                        ..Default::default()
                    })
                }
            }
            Genre::Boule { p, taille, vie, graine, encres, fumee } if age < *vie => {
                let k = age / vie;
                let r = taille * (1. + 0.18 * k);
                let mut lames = [Vec4::ZERO; 8];
                lames[0] = *fumee;
                t.carres[Dessin::Boule as usize].push(Carre {
                    c: (*p + Vec3::Y * 0.35 * k).extend(k),
                    x: (dx * r).extend(*graine),
                    y: (dy * r).extend(0.),
                    encres: *encres,
                    lames,
                })
            }
            _ => {}
        }
    }
}
/// Une charge explosive à un instant donné.
#[derive(Clone, Copy, Debug)]
pub struct Grenade {
    pub p: Vec3,
    pub tour: f32,
    /// Images avant l'explosion quand elle est posée.
    pub reste: Option<i32>,
    pub taille: f32,
}
impl Grenade {
    /// Le corps, sa mèche qui grésille, et au sol un cercle qui dit jusqu'où elle souffle.
    pub fn emettre(&self, c: &Charges, rayon: f32, temps: f32, cam: &Camera, t: &mut Tampons) {
        let urgent = self.reste.is_some_and(|r| r < 24);
        let eclair = self.reste.map_or(0., |r| (r / if urgent { 3 } else { 7 } % 2) as f32);
        // Le dessin dépasse la boule : il contient aussi le goulot et la mèche.
        let r = self.taille * 1.9 * if urgent { 1. + 0.14 * eclair } else { 1. };
        t.carres[Dessin::Grenade as usize].push(Carre {
            c: self.p.extend(eclair * if urgent { 0.9 } else { 0.28 }),
            x: (cam.q * Vec3::X * r).extend(self.tour),
            y: (cam.q * Vec3::Y * r).extend((temps / 2.).floor()),
            encres: [c.coque.v(), c.ombre.v(), c.fer.v(), c.alerte.v()],
            ..Default::default()
        });
        if self.reste.is_some() {
            t.carres[Dessin::Cercle as usize].push(Carre {
                c: Vec3::new(self.p.x, 0.03, 0.).extend(urgent as u8 as f32),
                x: (Vec3::X * rayon).extend(temps),
                y: (Vec3::NEG_Z * rayon).extend(0.),
                encres: [c.coque.v(), c.alerte.v(), Vec4::ZERO, Vec4::ZERO],
                ..Default::default()
            })
        }
    }
}
/// Nombre de tranches d'une trace.
pub const RUBAN: usize = 64;

/// Courbe de Catmull-Rom centripète qui passe par tous les points, `s` de 0 à 1.
fn courbe(p: &[Vec3], s: f32) -> Vec3 {
    let n = p.len();
    let f = (n - 1) as f32 * s;
    let (mut i, mut w) = (f as usize, f.fract());
    if i >= n - 1 {
        i = n - 2;
        w = 1.
    }
    let (p1, p2) = (p[i], p[i + 1]);
    let p0 = if i > 0 { p[i - 1] } else { p[0] * 2. - p[1] };
    let p3 = if i + 2 < n { p[i + 2] } else { p[n - 1] * 2. - p[n - 2] };
    let d = |a: Vec3, b: Vec3| a.distance_squared(b).powf(0.25);
    let mut d1 = d(p1, p2);
    if d1 < 1e-4 {
        d1 = 1.
    }
    let ou = |v: f32| if v < 1e-4 { d1 } else { v };
    let (d0, d2) = (ou(d(p0, p1)), ou(d(p2, p3)));
    let t1 = ((p1 - p0) / d0 - (p2 - p0) / (d0 + d1) + (p2 - p1) / d1) * d1;
    let t2 = ((p2 - p1) / d1 - (p3 - p1) / (d1 + d2) + (p3 - p2) / d2) * d1;
    let (c2, c3) = (p1 * -3. + p2 * 3. - t1 * 2. - t2, p1 * 2. - p2 * 2. + t1 + t2);
    p1 + t1 * w + c2 * w * w + c3 * w * w * w
}
