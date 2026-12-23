//! Un combattant : squelette, peau, gestes et tissus. Tout ce qui est long est préparé au chargement ;
//! pendant le combat, poser un corps ne fait que lire des tableaux et n'alloue rien.

use glam::{IVec3, Affine3A, Mat4, Quat, Vec2, Vec3, Vec3A};
use std::collections::HashMap;
use std::path::Path;

pub fn lissage(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
pub fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

/// Os rangés du parent vers les enfants : la branche de l'os `i` occupe les places `i..fin[i]`.
pub struct Squelette {
    pub noms: Vec<String>,
    pub parent: Vec<usize>,
    pub fin: Vec<usize>,
    pub q0: Vec<Quat>,
    pub t0: Vec<Vec3>,
    pub inverse: Vec<Affine3A>,
    os: HashMap<String, usize>,
}
impl Squelette {
    pub fn os(&self, n: &str) -> Option<usize> {
        self.os.get(n).copied()
    }
    pub fn len(&self) -> usize {
        self.noms.len()
    }
    pub fn is_empty(&self) -> bool {
        self.noms.is_empty()
    }
}

/// Les os que le jeu dirige lui-même.
#[derive(Clone, Copy, Debug)]
pub struct Reperes {
    pub hanches: usize,
    pub dos: [usize; 3],
    pub cou: usize,
    pub tete: usize,
    /// Gauche, droite : épaule, bras, avant-bras, main, bout de la main.
    pub bras: [[usize; 5]; 2],
    /// Gauche, droite : cuisse, tibia, pied, pointe.
    pub jambe: [[usize; 4]; 2],
    /// Les deux yeux, si le modèle en a qui tournent.
    pub yeux: [Option<usize>; 2],
}
impl Reperes {
    fn lire(s: &Squelette) -> Result<Self, String> {
        let o = |n: &str| s.os(n).ok_or_else(|| format!("l'os {n} manque au squelette"));
        let bras = |c: &str| -> Result<[usize; 5], String> {
            Ok([o(&format!("{c}Shoulder"))?, o(&format!("{c}Arm"))?, o(&format!("{c}ForeArm"))?, o(&format!("{c}Hand"))?, o(&format!("{c}HandMiddle1"))?])
        };
        let jambe =
            |c: &str| -> Result<[usize; 4], String> { Ok([o(&format!("{c}UpLeg"))?, o(&format!("{c}Leg"))?, o(&format!("{c}Foot"))?, o(&format!("{c}ToeBase"))?]) };
        Ok(Reperes {
            hanches: o("Hips")?,
            dos: [o("Spine")?, o("Spine1")?, o("Spine2")?],
            cou: o("Neck")?,
            tete: o("Head")?,
            bras: [bras("Left")?, bras("Right")?],
            jambe: [jambe("Left")?, jambe("Right")?],
            yeux: ["Oeil_G", "Oeil_D"].map(|n| s.os(n)),
        })
    }
    pub fn membre(&self, droite: bool, jambe: bool) -> Membre {
        let c = droite as usize;
        if jambe {
            let [haut, milieu, fin, bout] = self.jambe[c];
            Membre { epaule: None, haut, milieu, fin, bout, droite }
        } else {
            let [ep, haut, milieu, fin, bout] = self.bras[c];
            Membre { epaule: Some(ep), haut, milieu, fin, bout, droite }
        }
    }
}
/// Un bras ou une jambe.
#[derive(Clone, Copy, Debug)]
pub struct Membre {
    pub epaule: Option<usize>,
    pub haut: usize,
    pub milieu: usize,
    pub fin: usize,
    /// Ce qui touche : doigts ou pointe du pied.
    pub bout: usize,
    pub droite: bool,
}

/// Un geste, lu image par image.
pub struct Geste {
    pub images: usize,
    n: usize,
    q: Vec<Quat>,
    hanches: Vec<Vec3>,
    /// Hauteur du point le plus bas, pour chaque demi-image.
    sol: Vec<f32>,
    pub boucle: bool,
    pub contact: Option<f32>,
    /// Membre qui frappe : (droite, jambe).
    pub membre: Option<(bool, bool)>,
    pub cles: Vec<(f32, String)>,
}
impl Geste {
    /// Durée en images : la dernière image est la fin du geste.
    pub fn duree(&self) -> f32 {
        (self.images - 1) as f32
    }
    pub fn cle(&self, f: impl Fn(&str) -> bool) -> Option<f32> {
        self.cles.iter().find(|(_, l)| f(l)).map(|c| c.0)
    }
}
/// Repères d'un coup dans son geste : impact, élan, pas, traversée, fin.
#[derive(Clone, Copy, Debug)]
pub struct Repere {
    pub c: f32,
    pub e: f32,
    pub p: Option<f32>,
    pub v: Option<f32>,
    pub fin: f32,
}
impl Geste {
    pub fn repere(&self, nom: &str) -> Repere {
        let c = self.contact.unwrap_or((self.duree() * 0.4).round());
        let e = if nom == "kick" { self.cle(|l| l == "armé") } else { None }
            .or_else(|| self.cle(|l| ["lan", "arm", "charge"].iter().any(|m| l.contains(m))))
            .or_else(|| self.cle(|l| l.contains("descente")))
            .unwrap_or((c * 0.5).round());
        Repere { c, e: e.min(c - 1.), p: self.cle(|l| l == "pas"), v: self.cle(|l| l.contains("travers")), fin: self.duree() }
    }
}

/// Un sommet suivi par le processeur.
#[derive(Clone, Copy)]
struct Temoin {
    p: Vec3A,
    j: [u8; 4],
    w: [f32; 4],
}
/// Ce qui pend : couette, pan de ceinture.
struct Ressort {
    os: usize,
    axe: Vec3,
    raideur: f32,
    frein: f32,
    max: f32,
    pan: Option<f32>,
    /// Pan de vêtement qui tombe autour des jambes : l'écart à garder avec chaque cuisse et chaque mollet.
    jambes: Option<[f32; 4]>,
    /// Pan de dos : de combien son bout peut passer devant son attache, le long du regard.
    arriere: Option<f32>,
    /// Bout du pan voisin et distance au repos : l'étoffe entre les deux reste souple.
    voisin: Option<(usize, f32)>,
}

/// Sommet envoyé à la carte graphique, avant déformation. 44 octets.
#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
pub struct Sommet {
    pub p: [f32; 3],
    pub normale: u32,
    pub lisse: u32,
    pub rond: u32,
    pub os: [u8; 4],
    pub poids: [u16; 4],
    pub visage: f32,
    /// Rang dans les déformations du visage, ou `u32::MAX`.
    pub morph: u32,
}
/// Les expressions qu'un modèle peut porter, au plus.
pub const MORPHS: usize = 32;
/// De quoi une surface est faite : chaque matière a son reflet et son ombre.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[repr(u32)]
pub enum Genre {
    Peau = 0,
    Yeux = 1,
    Cheveux = 2,
    Cuir = 3,
    Satin = 4,
    Tissu = 5,
    Caoutchouc = 6,
    Metal = 7,
    /// Modèle d'une seule matière : le shader devine la peau à sa couleur.
    Ancien = 8,
}
impl Genre {
    pub fn lire(nom: &str) -> Genre {
        match nom.split(['_', '-', '.']).next().unwrap_or("") {
            "peau" => Genre::Peau,
            "yeux" | "oeil" => Genre::Yeux,
            "cheveux" | "barbe" | "sourcils" => Genre::Cheveux,
            "cuir" => Genre::Cuir,
            "satin" => Genre::Satin,
            "tissu" => Genre::Tissu,
            "caoutchouc" => Genre::Caoutchouc,
            "metal" => Genre::Metal,
            _ => Genre::Ancien,
        }
    }
}
/// Une matière du modèle et les images rangées avec elle : couleur, relief, mesures.
#[derive(Clone, Debug)]
pub struct MatiereCorps {
    pub nom: String,
    pub genre: Genre,
    pub images: [Vec<u8>; 3],
}
pub struct Maillage {
    pub sommets: Vec<Sommet>,
    pub uv: Vec<[f32; 2]>,
    /// Trois finesses à la suite dans le même index : pleine, moyenne, basse.
    pub index: Vec<u32>,
    pub etages: [std::ops::Range<u32>; 3],
    /// Dans chaque finesse, les triangles de chaque matière.
    pub parts: [Vec<std::ops::Range<u32>>; 3],
    /// Déplacements des expressions : `MORPHS` de suite n'est pas imposé, `morphs` par sommet qui bouge.
    pub deltas: Vec<[f32; 4]>,
    pub morphs: usize,
}

pub struct Corps {
    pub s: Squelette,
    pub r: Reperes,
    pub gestes: HashMap<String, Geste>,
    pub taille: f32,
    /// Expressions du visage, dans l'ordre du modèle.
    pub morphs: Vec<String>,
    ressorts: Vec<Ressort>,
    devant: Vec3,
    pantalon: Vec<Temoin>,
    plante: Vec<Temoin>,
    tronc: Vec<Temoin>,
}

/// Place du corps dans la rue : position, orientation, et reflet quand le combattant regarde à gauche.
#[derive(Clone, Copy, Debug)]
pub struct Racine {
    pub p: Vec3,
    pub q: Quat,
    pub miroir: bool,
}
impl Default for Racine {
    fn default() -> Self {
        Racine { p: Vec3::ZERO, q: Quat::IDENTITY, miroir: false }
    }
}
fn reflet(v: Vec3, m: bool) -> Vec3 {
    if m { Vec3::new(-v.x, v.y, v.z) } else { v }
}
impl Racine {
    pub fn point(&self, v: Vec3) -> Vec3 {
        self.q * reflet(v, self.miroir) + self.p
    }
    pub fn sens(&self, v: Vec3) -> Vec3 {
        self.q * reflet(v, self.miroir)
    }
    fn retour(&self, v: Vec3) -> Vec3 {
        reflet(self.q.conjugate() * (v - self.p), self.miroir)
    }
    fn quat(&self, q: Quat) -> Quat {
        self.q * if self.miroir { Quat::from_xyzw(q.x, -q.y, -q.z, q.w) } else { q }
    }
    pub fn matrice(&self) -> Affine3A {
        Affine3A::from_rotation_translation(self.q, self.p) * Affine3A::from_scale(Vec3::new(if self.miroir { -1. } else { 1. }, 1., 1.))
    }
}

/// Pose d'un corps : une rotation par os, la hauteur des hanches et la place dans la rue.
#[derive(Clone)]
pub struct Pose {
    pub q: Vec<Quat>,
    pub hanches: Vec3,
    pub racine: Racine,
    /// Rotation et position de chaque os dans le repère du corps.
    g: Vec<(Quat, Vec3)>,
}
impl Pose {
    pub fn nouvelle(c: &Corps) -> Self {
        let mut p =
            Pose { q: c.s.q0.clone(), hanches: c.s.t0[c.r.hanches], racine: Racine::default(), g: vec![(Quat::IDENTITY, Vec3::ZERO); c.s.len()] };
        p.suivre(c, 0);
        p
    }
    /// Recalcule la branche de l'os `i`.
    pub fn suivre(&mut self, c: &Corps, i: usize) {
        for k in i..c.s.fin[i] {
            let t = if k == c.r.hanches { self.hanches } else { c.s.t0[k] };
            self.g[k] = if k == 0 {
                (self.q[0], t)
            } else {
                let (q, p) = self.g[c.s.parent[k]];
                (q * self.q[k], q * t + p)
            };
        }
    }
    /// Place d'un os dans la rue.
    pub fn lieu(&self, i: usize) -> Vec3 {
        self.racine.point(self.g[i].1)
    }
    pub fn orientation(&self, i: usize) -> Quat {
        self.racine.quat(self.g[i].0)
    }
    pub fn matrice(&self, i: usize) -> Affine3A {
        self.racine.matrice() * Affine3A::from_rotation_translation(self.g[i].0, self.g[i].1)
    }
    /// Matrices de déformation de la peau, dans la rue.
    pub fn palette(&self, c: &Corps, l: &mut [Affine3A]) {
        let m = self.racine.matrice();
        for (i, l) in l.iter_mut().enumerate().take(c.s.len()) {
            *l = m * Affine3A::from_rotation_translation(self.g[i].0, self.g[i].1) * c.s.inverse[i]
        }
    }
    /// Pose un geste à une image donnée. `sol` : les pieds par terre ; sinon la hauteur du geste est gardée.
    pub fn poser(&mut self, c: &Corps, g: &Geste, image: f32, sol: bool) {
        let f = image.min(g.duree() - 0.06).max(0.);
        let (a, k) = (f as usize, f.fract());
        let b = (a + 1).min(g.images - 1);
        let (qa, qb) = (&g.q[a * g.n..][..g.n], &g.q[b * g.n..][..g.n]);
        for (q, (x, y)) in self.q.iter_mut().zip(qa.iter().zip(qb)) {
            *q = if k == 0. { *x } else { x.slerp(*y, k) }
        }
        self.hanches = g.hanches[a].lerp(g.hanches[b], k);
        self.racine = Racine::default();
        if sol {
            let i = ((image * 2.).round().max(0.) as usize).min(g.sol.len() - 1);
            self.racine.p.y = -g.sol[i]
        }
        self.suivre(c, 0)
    }
    /// Fait tourner un os autour d'un axe donné dans la rue.
    pub fn tourner(&mut self, c: &Corps, i: usize, q: Quat) {
        let p = self.racine.quat(self.g[c.s.parent[i]].0);
        self.q[i] = p.conjugate() * q * p * self.q[i];
        self.suivre(c, i)
    }
    pub fn plier(&mut self, c: &Corps, i: usize, axe: Vec3, a: f32) {
        self.tourner(c, i, Quat::from_axis_angle(axe, a))
    }
    /// Tourne les yeux vers un point de la rue, sans jamais faire sortir l'iris des paupières.
    pub fn regarder(&mut self, c: &Corps, but: Vec3) {
        const LOIN: f32 = 0.42;
        for i in c.r.yeux.into_iter().flatten() {
            let devant = self.racine.sens(self.g[i].0 * (Quat::from_mat3a(&c.s.inverse[i].matrix3) * Vec3::Z));
            let (axe, angle) = Quat::from_rotation_arc(devant.normalize(), (but - self.lieu(i)).normalize_or(devant)).to_axis_angle();
            self.tourner(c, i, Quat::from_axis_angle(axe, angle.min(LOIN)))
        }
    }
    /// Direction épaule vers main, ou hanche vers pied.
    pub fn visee(&self, m: &Membre) -> Vec3 {
        (self.lieu(m.fin) - self.lieu(m.haut)).normalize()
    }
    /// Tend un membre qui frappe : le coude ou le genou s'ouvre jusqu'à `angle` degrés, dans la direction `dir`,
    /// et le buste pousse l'épaule derrière le coup. `k` : part du mouvement. À appeler juste après `poser`.
    pub fn tendre(&mut self, c: &Corps, m: &Membre, dir: Vec3, angle: f32, k: f32, buste: f32, penche: f32) {
        if k <= 0. {
            return;
        }
        let r = |axe: Vec3, d: f32| Quat::from_axis_angle(axe, d.to_radians() * k * buste);
        if let (Some(ep), true) = (m.epaule, buste != 0.) {
            // L'épaule qui frappe part vers l'avant ; la tête, elle, continue de regarder la cible.
            let s = if m.droite { 1. } else { -1. };
            for n in c.r.dos {
                self.tourner(c, n, r(Vec3::Y, s * 7.));
                self.tourner(c, n, r(Vec3::X, 3. + penche / 3.))
            }
            self.tourner(c, ep, r(Vec3::Y, s * 16.));
            self.tourner(c, c.r.cou, r(Vec3::Y, -s * 10.));
            self.tourner(c, c.r.tete, r(Vec3::Y, -s * 9.));
        }
        let (a, b, f) = (self.lieu(m.haut), self.lieu(m.milieu), self.lieu(m.fin));
        let (u, w) = ((b - a).normalize(), (f - b).normalize());
        let plie = u.angle_between(w);
        let but = plie.min((180. - angle).to_radians());
        let axe = u.cross(w);
        let vers = (f - a).normalize().lerp(dir, k).normalize();
        if axe.length_squared() > 1e-6 && plie > but {
            self.tourner(c, m.milieu, Quat::from_axis_angle(axe.normalize(), (but - plie) * k))
        }
        let ici = self.visee(m);
        self.tourner(c, m.haut, Quat::from_rotation_arc(ici, vers))
    }
    /// Pied gauche devant : tourné vers la droite, le combattant montre sa poitrine ; vers la gauche, il est vu en miroir.
    pub fn caler(&mut self, x: f32, y: f32, face: f32, angle: f32) {
        self.racine = Racine { p: Vec3::new(x, self.racine.p.y + y, 0.), q: Quat::from_rotation_y((face * angle).to_radians()), miroir: face < 0. }
    }
    /// Fait tourner tout le corps autour du bassin, vers l'avant si l'angle est positif.
    pub fn basculer(&mut self, c: &Corps, a: f32, face: f32) {
        if a != 0. {
            let o = self.lieu(c.r.hanches);
            let q = Quat::from_rotation_z(-a * face);
            self.racine.p = q * (self.racine.p - o) + o;
            self.racine.q = q * self.racine.q
        }
    }
    /// Part de l'ancienne pose encore visible pendant un changement de geste.
    pub fn fondre(&mut self, c: &Corps, de: &[Quat], k: f32) {
        for (q, d) in self.q.iter_mut().zip(de) {
            *q = d.slerp(*q, k)
        }
        self.suivre(c, 0)
    }
    /// Entre deux images du combat. Les rotations voisines se suivent : une moyenne ramenée à l'unité suffit.
    pub fn entre(&mut self, c: &Corps, a: &Pose, b: &Pose, k: f32) {
        for (q, (x, y)) in self.q.iter_mut().zip(a.q.iter().zip(&b.q)) {
            *q = x.lerp(*y, k)
        }
        self.hanches = a.hanches.lerp(b.hanches, k);
        self.racine = if a.racine.miroir == b.racine.miroir {
            Racine { p: a.racine.p.lerp(b.racine.p, k), q: a.racine.q.lerp(b.racine.q, k), miroir: b.racine.miroir }
        } else {
            b.racine
        };
        self.suivre(c, 0)
    }
    pub fn copier(&mut self, o: &Pose) {
        self.q.copy_from_slice(&o.q);
        self.g.copy_from_slice(&o.g);
        self.hanches = o.hanches;
        self.racine = o.racine
    }
    fn peau(&self, c: &Corps, t: &Temoin) -> Vec3 {
        let mut v = Vec3A::ZERO;
        for (j, w) in t.j.iter().zip(t.w) {
            if w > 0. {
                let (q, p) = self.g[*j as usize];
                v += (Vec3A::from(q * Vec3::from(c.s.inverse[*j as usize].transform_point3a(t.p))) + Vec3A::from(p)) * w
            }
        }
        v.into()
    }
    /// Abscisse de la surface du tronc (ou de la tête) tournée vers -x, à la hauteur `y`.
    pub fn surface(&self, c: &Corps, y: f32) -> Option<f32> {
        let x = c.tronc.iter().map(|t| self.racine.point(self.peau(c, t))).filter(|p| (p.y - y).abs() < 0.07).map(|p| p.x).fold(f32::INFINITY, f32::min);
        x.is_finite().then_some(x)
    }
}

/// Mouvement des tissus et des couettes d'un combattant, d'une image à l'autre.
pub struct Tissus {
    etat: Vec<(Vec3, Vec3)>,
    pantalon: Vec<Vec3>,
    libre: bool,
}
impl Corps {
    /// Les cuisses puis les mollets, d'une articulation à l'autre.
    fn jambes(&self) -> [(usize, usize); 4] {
        let o = |n: &str| self.s.os(n).unwrap_or(self.r.hanches);
        [("LeftUpLeg", "LeftLeg"), ("RightUpLeg", "RightLeg"), ("LeftLeg", "LeftFoot"), ("RightLeg", "RightFoot")].map(|(a, b)| (o(a), o(b)))
    }
}
impl Tissus {
    pub fn nouveaux(c: &Corps) -> Self {
        Tissus { etat: vec![(Vec3::ZERO, Vec3::ZERO); c.ressorts.len()], pantalon: vec![Vec3::ZERO; c.pantalon.len()], libre: false }
    }
    pub fn figer(&mut self) {
        self.libre = false
    }
    pub fn secouer(&mut self, c: &Corps, pose: &mut Pose, dt: f32) {
        let (mut f, mut cote, mut pente) = (Vec3::ZERO, Vec3::ZERO, Vec3::ZERO);
        if !c.pantalon.is_empty() {
            for (p, t) in self.pantalon.iter_mut().zip(&c.pantalon) {
                *p = pose.racine.point(pose.peau(c, t))
            }
            f = pose.racine.sens(pose.g[c.r.hanches].0 * c.devant).normalize();
            f.y += 0.45;
            f = f.normalize();
            cote = Vec3::Y.cross(f).normalize();
            pente = f.cross(cote)
        }
        // Pose un point de tissu sur le pantalon s'il est dedans : le pantalon est lu comme un relief, vu de face et d'un peu au-dessus.
        let pantalon = &self.pantalon;
        let glisser = |p: &mut Vec3, ecart: f32| {
            let mut d = 0.;
            for t in pantalon {
                let v = *t - *p;
                let e = v.dot(f);
                if e <= d - 0.014 || e > 0.24 {
                    continue;
                }
                if (v.dot(cote) - ecart).abs() < 0.07 && v.dot(pente).abs() < 0.05 {
                    d = e + 0.014
                }
            }
            if d > 0. {
                *p += f * d
            }
            d
        };
        let mut regard = pose.racine.sens(pose.g[c.r.hanches].0 * c.devant);
        // Couché, le corps n'a plus de devant ni de derrière : le pan tombe simplement au sol.
        let debout = regard.y.abs() < 0.7 && pose.racine.sens(pose.g[c.r.hanches].0 * Vec3::Y).y > 0.4;
        regard.y = 0.;
        let regard = regard.normalize_or(Vec3::X);
        for (i, s) in c.ressorts.iter().enumerate() {
            let (faits, reste) = self.etat.split_at_mut(i);
            let (p, v) = &mut reste[0];
            pose.q[s.os] = c.s.q0[s.os];
            pose.suivre(c, s.os);
            let o = pose.lieu(s.os);
            let mut but = pose.racine.point(pose.g[s.os].0 * s.axe + pose.g[s.os].1);
            let long = but.distance(o);
            // Un pan pend vers le sol, à peine retenu par la ceinture.
            if s.pan.is_some() {
                but = (but - o) / long * 0.3;
                but.y -= 0.7;
                but = but.normalize() * long + o
            } else if s.jambes.is_some() {
                but = (but - o) / long * 0.2;
                but.y -= 0.75;
                but = but.normalize() * long + o
            }
            if !self.libre {
                *p = but;
                *v = Vec3::ZERO;
                if s.pan.is_none() && s.jambes.is_none() {
                    continue;
                }
            } else {
                let pas = (dt * 240.).ceil().max(1.);
                let h = dt / pas;
                for _ in 0..pas as usize {
                    *v = (*v + (but - *p) * (s.raideur * h)) * (-s.frein * h).exp();
                    *p += *v * h
                }
            }
            // Un pan de devant ne s'ouvre pas de lui-même devant les jambes : seule une cuisse peut le soulever plus haut.
            if s.jambes.is_some() && s.arriere.is_none() && debout && !c.s.noms[s.os].starts_with("Manche_") {
                let d = (*p - o).normalize_or(Vec3::NEG_Y);
                let a = d.dot(Vec3::NEG_Y).clamp(-1., 1.).acos();
                if a > OUVERTURE {
                    *p = o + Vec3::NEG_Y.slerp(d, OUVERTURE / a) * long;
                    *v *= 0.8
                }
            }
            if let Some(ecart) = s.pan {
                for _ in 0..5 {
                    *p = (*p - o).normalize() * long + o;
                    let mut d = glisser(p, ecart);
                    let mut mi = o.lerp(*p, 0.55);
                    let e = glisser(&mut mi, ecart);
                    if e > 0. {
                        *p += f * (e * 1.5);
                        d += e
                    }
                    if d > 0. { *v *= 0.6 } else { break }
                }
            }
            if let Some(ecarts) = s.jambes {
                for _ in 0..4 {
                    *p = (*p - o).normalize() * long + o;
                    let mut touche = false;
                    // Un pan de dos traîne derrière : il ne passe pas entre les jambes.
                    if let Some(marge) = s.arriere.filter(|_| debout) {
                        let trop = (*p - o).dot(regard) - marge;
                        if trop > 0. {
                            *p -= regard * trop;
                            touche = true
                        }
                    }
                    if let Some((j, repos)) = s.voisin {
                        let ecart = *p - faits[j].0;
                        let trop = ecart.length() - repos * 0.85;
                        if trop > 0. {
                            *p -= ecart.normalize() * trop;
                            touche = true
                        }
                    }
                    // Le milieu du pan compte autant que son bout : une cuisse levée le soulève au lieu de le traverser.
                    for ((a, b), ecart) in c.jambes().into_iter().zip(ecarts) {
                        for part in [0.5, 1.] {
                            let m = o.lerp(*p, part);
                            let d = m - plus_proche(m, pose.lieu(a), pose.lieu(b));
                            let trop = ecart - d.length();
                            if trop > 0. {
                                *p += d.normalize_or(Vec3::Y) * (trop / part);
                                touche = true
                            }
                        }
                    }
                    if p.y < 0.03 {
                        p.y = 0.03;
                        touche = true
                    }
                    if touche { *v *= 0.7 } else { break }
                }
            }
            let l = (pose.g[s.os].0.conjugate() * (pose.racine.retour(*p) - pose.g[s.os].1)).normalize();
            let mut q = Quat::from_rotation_arc(s.axe.normalize(), l);
            let a = 2. * q.w.abs().min(1.).acos();
            if a > s.max {
                q = q.slerp(Quat::IDENTITY, 1. - s.max / a)
            }
            pose.q[s.os] *= q;
            pose.suivre(c, s.os);
            if a > s.max {
                *p = pose.racine.point(pose.g[s.os].0 * s.axe + pose.g[s.os].1)
            }
        }
        self.libre = true
    }
}

/// Un combattant tel qu'il est lu sur le disque, prêt pour la carte graphique.
pub struct Modele {
    pub corps: Corps,
    pub maillage: Maillage,
    pub matieres: Vec<MatiereCorps>,
}

fn octets(f: &Path) -> Result<Vec<u8>, String> {
    std::fs::read(f).map_err(|e| format!("{} : {e}", f.display()))
}
fn nom_os(n: &gltf::Node) -> String {
    let n = n.name().unwrap_or("");
    n.strip_prefix("mixamorig").map(|s| s.trim_start_matches(':')).unwrap_or(n).to_string()
}

/// Lit `modele.glb` et le dossier `gestes`.
pub fn charger(dossier: &Path) -> Result<Modele, String> {
    let chemin = dossier.join("modele.glb");
    let err = |e: &str| format!("{} : {e}", chemin.display());
    let g = gltf::Gltf::from_slice(&octets(&chemin)?).map_err(|e| err(&e.to_string()))?;
    let blob = g.blob.as_deref().ok_or_else(|| err("il faut un .glb d'un seul bloc"))?;
    let peau = g.skins().next().ok_or_else(|| err("pas de squelette"))?;

    // ── Squelette ──
    let mut noeuds: Vec<gltf::Node> = Vec::new();
    let mut s = Squelette { noms: vec![], parent: vec![], fin: vec![], q0: vec![], t0: vec![], inverse: vec![], os: HashMap::new() };
    fn descendre<'a>(n: gltf::Node<'a>, parent: usize, s: &mut Squelette, l: &mut Vec<gltf::Node<'a>>) {
        let i = l.len();
        let (t, r, _) = n.transform().decomposed();
        s.noms.push(nom_os(&n));
        s.parent.push(parent);
        s.fin.push(0);
        s.q0.push(Quat::from_array(r).normalize());
        s.t0.push(t.into());
        s.inverse.push(Affine3A::IDENTITY);
        l.push(n.clone());
        for f in n.children() {
            if f.mesh().is_none() {
                descendre(f, i, s, l)
            }
        }
        s.fin[i] = l.len()
    }
    let scene = g.default_scene().or_else(|| g.scenes().next()).ok_or_else(|| err("scène vide"))?;
    let racines: Vec<_> = scene.nodes().filter(|n| n.mesh().is_none()).collect();
    let [racine] = racines.as_slice() else { return Err(err("il faut une seule racine de squelette")) };
    descendre(racine.clone(), 0, &mut s, &mut noeuds);
    if s.len() > 256 {
        return Err(err("trop d'os : 256 au plus"));
    }
    let place: HashMap<usize, usize> = noeuds.iter().enumerate().map(|(i, n)| (n.index(), i)).collect();
    let joints: Vec<usize> = peau.joints().map(|j| place[&j.index()]).collect();
    for (&i, m) in joints.iter().zip(peau.reader(|_| Some(blob)).read_inverse_bind_matrices().ok_or_else(|| err("matrices du squelette absentes"))?) {
        s.inverse[i] = Affine3A::from_mat4(Mat4::from_cols_array_2d(&m));
        s.os.insert(s.noms[i].clone(), i);
    }
    let r = Reperes::lire(&s).map_err(|e| err(&e))?;

    // ── Peau ──
    let maille = g.nodes().find(|n| n.skin().is_some() && n.mesh().is_some()).and_then(|n| n.mesh()).ok_or_else(|| err("pas de peau"))?;
    let _ = maille;
    let (mut pos, mut normales, mut uv): (Vec<Vec3>, Vec<Vec3>, Vec<Vec2>) = Default::default();
    let (mut os, mut poids): (Vec<[u8; 4]>, Vec<[f32; 4]>) = Default::default();
    // Une liste de triangles par matière, dans l'ordre de `matieres`.
    let mut matieres: Vec<MatiereCorps> = vec![];
    let mut listes: Vec<Vec<u32>> = vec![];
    let mut morphs: Vec<String> = vec![];
    let mut bouges: HashMap<u32, Vec<(usize, Vec3, Vec3)>> = HashMap::new();
    let octets_de = |t: Option<gltf::Texture>| match t.map(|t| t.source().source()) {
        Some(gltf::image::Source::View { view, .. }) => blob[view.offset()..][..view.length()].to_vec(),
        _ => vec![],
    };
    for n in g.nodes().filter(|n| n.skin().is_some()) {
        let Some(maille) = n.mesh() else { continue };
        let x: serde_json::Value = maille.extras().as_ref().and_then(|x| serde_json::from_str(x.get()).ok()).unwrap_or_default();
        let noms: Vec<String> = x["targetNames"].as_array().into_iter().flatten().filter_map(|v| v.as_str().map(String::from)).collect();
        for prim in maille.primitives() {
            let l = prim.reader(|_| Some(blob));
            let base = pos.len() as u32;
            pos.extend(l.read_positions().ok_or_else(|| err("pas de positions"))?.map(Vec3::from));
            normales.extend(l.read_normals().ok_or_else(|| err("pas de normales"))?.map(Vec3::from));
            uv.extend(l.read_tex_coords(0).ok_or_else(|| err("pas de coordonnées de texture"))?.into_f32().map(Vec2::from));
            os.extend(l.read_joints(0).ok_or_else(|| err("pas d'os sur la peau"))?.into_u16().map(|j| j.map(|j| joints[j as usize] as u8)));
            poids.extend(l.read_weights(0).ok_or_else(|| err("pas de poids sur la peau"))?.into_f32());
            let m = prim.material();
            let nom = m.name().unwrap_or("corps").to_string();
            let k = matieres.iter().position(|x| x.nom == nom).unwrap_or_else(|| {
                let p = m.pbr_metallic_roughness();
                let images = [p.base_color_texture().map(|t| t.texture()), m.normal_texture().map(|t| t.texture()), p.metallic_roughness_texture().map(|t| t.texture())];
                matieres.push(MatiereCorps { genre: Genre::lire(&nom), nom, images: images.map(octets_de) });
                listes.push(vec![]);
                matieres.len() - 1
            });
            listes[k].extend(l.read_indices().ok_or_else(|| err("pas de triangles"))?.into_u32().map(|i| i + base));
            for (j, (dp, dn, _)) in l.read_morph_targets().enumerate() {
                let nom = noms.get(j).cloned().unwrap_or_else(|| format!("morph{j}"));
                let r = morphs.iter().position(|m| *m == nom).unwrap_or_else(|| {
                    morphs.push(nom);
                    morphs.len() - 1
                });
                let dp: Vec<Vec3> = dp.map(|v| v.map(Vec3::from).collect()).unwrap_or_default();
                let dn: Vec<Vec3> = dn.map(|v| v.map(Vec3::from).collect()).unwrap_or_default();
                for (i, p) in dp.iter().enumerate().filter(|(_, p)| p.length_squared() > 1e-10) {
                    bouges.entry(base + i as u32).or_default().push((r, *p, dn.get(i).copied().unwrap_or(Vec3::ZERO)))
                }
            }
        }
    }
    if morphs.len() > MORPHS {
        return Err(err(&format!("trop d'expressions : {MORPHS} au plus")));
    }
    if matieres.len() > 12 {
        return Err(err("trop de matières : 12 au plus"));
    }
    let (bas, haut) = pos.iter().fold((f32::MAX, f32::MIN), |(a, b), p| (a.min(p.y), b.max(p.y)));
    let (taille, e) = (haut - bas, (haut - bas) / 1.74);
    let mut repos = Pose {
        q: s.q0.clone(),
        hanches: s.t0[r.hanches],
        racine: Racine::default(),
        g: vec![(Quat::IDENTITY, Vec3::ZERO); s.len()],
    };
    let mut corps =
        Corps { s, r, gestes: HashMap::new(), taille, morphs, ressorts: vec![], devant: Vec3::Z, pantalon: vec![], plante: vec![], tronc: vec![] };
    repos.suivre(&corps, 0);
    machoire(&pos, &os, &mut poids, repos.lieu(r.tete), e, r.tete as u8, r.cou as u8);
    // Part de chaque sommet portée par un pan : le shader le dessine devant ce qu'il recouvre.
    let est_pan: Vec<bool> = corps.s.noms.iter().map(|n| ["Pan_", "Dos"].iter().any(|d| n.starts_with(d))).collect();
    let larges = grandes_normales(&pos, &normales, &listes, &matieres, e);
    let mut rond = visage(&pos, &os, &poids, repos.lieu(r.tete), e, r.tete as u8, &larges);
    for (i, r) in rond.iter_mut().enumerate() {
        r.1 -= (0..4).filter(|&k| est_pan[os[i][k] as usize]).map(|k| poids[i][k]).sum::<f32>()
    }

    let temoin = |i: usize| Temoin { p: pos[i].into(), j: os[i], w: poids[i] };
    let somme = |i: usize, f: &dyn Fn(usize) -> bool| (0..4).filter(|&k| f(os[i][k] as usize)).map(|k| poids[i][k]).sum::<f32>();
    corps.plante = (0..pos.len()).step_by(15).map(temoin).collect();
    let axe_du_corps = |j: usize| j == r.tete || j == r.cou || j == r.hanches || r.dos.contains(&j);
    corps.tronc = (0..pos.len()).step_by(2).filter(|&i| somme(i, &axe_du_corps) > 0.6).map(temoin).collect();
    corps.ressorts = ressorts(&corps, &repos, &noeuds);
    if corps.ressorts.iter().any(|x| x.pan.is_some()) {
        corps.devant = repos.orientation(r.hanches).conjugate() * Vec3::Z;
        // Points témoins : le devant du pantalon, un tous les quatre centimètres.
        let sommet = repos.lieu(corps.s.os("Pan1").ok_or_else(|| err("la ceinture doit commencer par l'os Pan1"))?).y - 0.05;
        let jambes = |j: usize| j == r.hanches || ["LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg"].iter().any(|n| corps.s.noms[j].starts_with(n));
        let mut cases = std::collections::HashSet::new();
        for (i, v) in pos.iter().enumerate() {
            if normales[i].z < 0.2 || v.z < 0. || v.y > sommet || v.y < sommet - 0.65 || somme(i, &jambes) < 0.98 {
                continue;
            }
            if cases.insert(((v.x / 0.04).round() as i32, (v.y / 0.04).round() as i32)) {
                corps.pantalon.push(temoin(i))
            }
        }
    }

    // ── Gestes ──
    let mut fichiers: Vec<_> = std::fs::read_dir(dossier.join("gestes"))
        .map_err(|e| format!("{} : {e}", dossier.join("gestes").display()))?
        .flatten()
        .map(|f| f.path())
        .filter(|f| f.extension().is_some_and(|e| e == "glb"))
        .collect();
    fichiers.sort();
    let suivant = std::sync::atomic::AtomicUsize::new(0);
    let lus: Result<Vec<_>, String> = std::thread::scope(|t| {
        let fils: Vec<_> = (0..std::thread::available_parallelism().map_or(4, |n| n.get()).min(12))
            .map(|_| {
                t.spawn(|| {
                    let mut l = vec![];
                    while let Some(f) = fichiers.get(suivant.fetch_add(1, std::sync::atomic::Ordering::Relaxed)) {
                        l.push(lire_geste(&corps, f)?)
                    }
                    Ok::<_, String>(l)
                })
            })
            .collect();
        fils.into_iter().map(|f| f.join().map_err(|_| "lecture des gestes interrompue".to_string())?).collect::<Result<Vec<_>, _>>()
    })
    .map(|l| l.into_iter().flatten().collect());
    corps.gestes = lus?.into_iter().collect();

    let maillage = mailler(&pos, &normales, &uv, &os, &poids, &rond, &listes, &bouges, corps.morphs.len());
    Ok(Modele { corps, maillage, matieres })
}

/// Relit un seul geste, quand son fichier vient de changer.
pub fn lire_geste(c: &Corps, f: &Path) -> Result<(String, Geste), String> {
    let err = |e: &str| format!("{} : {e}", f.display());
    let g = gltf::Gltf::from_slice(&octets(f)?).map_err(|e| err(&e.to_string()))?;
    let blob = g.blob.as_deref().ok_or_else(|| err("geste vide"))?;
    let a = g.animations().next().ok_or_else(|| err("aucune animation"))?;
    let n = c.s.len();
    let temps = |ch: &gltf::animation::Channel| -> Vec<f32> { ch.reader(|_| Some(blob)).read_inputs().map(|i| i.collect()).unwrap_or_default() };
    let duree = a.channels().map(|ch| temps(&ch).last().copied().unwrap_or(0.)).fold(0., f32::max);
    let images = (duree * 60.).round() as usize + 1;
    let mut q: Vec<Quat> = (0..images).flat_map(|_| c.s.q0.iter().copied()).collect();
    let mut hanches = vec![c.s.t0[c.r.hanches]; images];
    for ch in a.channels() {
        let Some(i) = c.s.os(&nom_os(&ch.target().node())) else { continue };
        let t = temps(&ch);
        // Remet le geste à 60 images par seconde, quel que soit son rythme d'origine.
        let ou = |im: usize| {
            let s = im as f32 / 60.;
            let b = t.partition_point(|x| *x <= s + 1e-4).clamp(1, t.len().max(2) - 1).min(t.len() - 1);
            let a = b.saturating_sub(1);
            (a, b, if b > a { ((s - t[a]) / (t[b] - t[a])).clamp(0., 1.) } else { 0. })
        };
        match ch.reader(|_| Some(blob)).read_outputs() {
            Some(gltf::animation::util::ReadOutputs::Rotations(r)) => {
                let r: Vec<Quat> = r.into_f32().map(|v| Quat::from_array(v).normalize()).collect();
                for im in 0..images {
                    let (a, b, k) = ou(im);
                    q[im * n + i] = r[a].slerp(r[b], k)
                }
            }
            Some(gltf::animation::util::ReadOutputs::Translations(r)) if i == c.r.hanches => {
                let r: Vec<Vec3> = r.map(Vec3::from).collect();
                for (im, h) in hanches.iter_mut().enumerate() {
                    let (a, b, k) = ou(im);
                    *h = r[a].lerp(r[b], k)
                }
            }
            _ => {}
        }
    }
    let x: serde_json::Value = a.extras().as_ref().and_then(|x| serde_json::from_str(x.get()).ok()).unwrap_or_default();
    let cles = x["keys"].as_array().into_iter().flatten().filter_map(|k| Some((k["f"].as_f64()? as f32, k["label"].as_str()?.to_string()))).collect();
    let membre = match x["limb"].as_str() {
        Some("armL") => Some((false, false)),
        Some("armR") => Some((true, false)),
        Some("legL") => Some((false, true)),
        Some("legR") => Some((true, true)),
        _ => None,
    };
    let mut g = Geste {
        images,
        n,
        q,
        hanches,
        sol: vec![],
        boucle: x["loop"].as_bool().unwrap_or(false),
        contact: x["contact"].as_f64().map(|v| v as f32),
        membre,
        cles,
    };
    let mut p = Pose { q: c.s.q0.clone(), hanches: Vec3::ZERO, racine: Racine::default(), g: vec![(Quat::IDENTITY, Vec3::ZERO); n] };
    let mut m = vec![Affine3A::IDENTITY; n];
    g.sol = (0..images * 2 - 1)
        .map(|i| {
            p.poser(c, &g, i as f32 / 2., false);
            p.palette(c, &mut m);
            c.plante.iter().map(|t| (0..4).map(|k| m[t.j[k] as usize].transform_point3a(t.p).y * t.w[k]).sum::<f32>()).fold(f32::MAX, f32::min)
        })
        .collect();
    Ok((f.file_stem().unwrap_or_default().to_string_lossy().into_owned(), g))
}

/// La mâchoire doit suivre la tête d'un bloc : si le menton suit un peu le cou, il se décale dès que la tête tourne.
fn machoire(pos: &[Vec3], os: &[[u8; 4]], poids: &mut [[f32; 4]], c: Vec3, e: f32, tete: u8, cou: u8) {
    for (i, v) in pos.iter().enumerate() {
        let trouve = |n: u8| (0..4).rev().find(|&k| poids[i][k] != 0. && os[i][k] == n);
        let (Some(a), Some(b)) = (trouve(tete), trouve(cou)) else { continue };
        // Distance au-dessus de la ligne qui va du dessous du menton à l'angle de la mâchoire.
        let (y, z) = ((v.y - c.y) / e, (v.z - c.z) / e);
        let d = y + 0.042 + (z - 0.075) * 0.62;
        let w = poids[i][b] * lissage(-0.014, -0.002, d) * lissage(0., 0.025, z);
        poids[i][a] += w;
        poids[i][b] -= w
    }
}
/// Normales adoucies par grande zone : les masses d'ombre se lisent d'un bloc, le relief fin ne les casse plus.
/// Chaque matière est lissée à part, et une surface ne se mélange pas à celle qui lui tourne le dos.
fn grandes_normales(pos: &[Vec3], normales: &[Vec3], listes: &[Vec<u32>], matieres: &[MatiereCorps], e: f32) -> Vec<Vec3> {
    let mut larges = normales.to_vec();
    for (liste, m) in listes.iter().zip(matieres) {
        let rayon = e * match m.genre {
            Genre::Peau => 0.022,
            Genre::Yeux => continue,
            Genre::Cheveux => 0.04,
            Genre::Cuir => 0.035,
            _ => 0.075,
        };
        let pas = rayon * 0.6;
        // Six côtés par case, pour séparer l'endroit de l'envers.
        let cote = |n: Vec3| {
            let i = n.abs().max_position();
            i as i32 * 2 + (n[i] < 0.) as i32
        };
        let mut cases: HashMap<(IVec3, i32), (Vec3, Vec3, f32)> = HashMap::new();
        for t in liste.chunks_exact(3) {
            let [a, b, c] = [t[0], t[1], t[2]].map(|i| i as usize);
            let aire = (pos[b] - pos[a]).cross(pos[c] - pos[a]).length();
            let (p, n) = ((pos[a] + pos[b] + pos[c]) / 3., (normales[a] + normales[b] + normales[c]).normalize_or_zero());
            let v = cases.entry(((p / pas).floor().as_ivec3(), cote(n))).or_default();
            *v = (v.0 + p * aire, v.1 + n * aire, v.2 + aire)
        }
        let mut faits = std::collections::HashSet::new();
        for i in liste.iter().map(|i| *i as usize).filter(|i| faits.insert(*i)) {
            let (q, mut somme) = ((pos[i] / pas).floor().as_ivec3(), Vec3::ZERO);
            for d in 0..125 {
                let q = q + IVec3::new(d % 5 - 2, d / 5 % 5 - 2, d / 25 - 2);
                for c in 0..6 {
                    let Some((p, n, aire)) = cases.get(&(q, c)).filter(|v| v.2 > 0.) else { continue };
                    if n.dot(normales[i]) > -0.15 * aire {
                        somme += *n * (-(*p / *aire).distance_squared(pos[i]) / (rayon * rayon) * 1.5).exp()
                    }
                }
            }
            larges[i] = somme.normalize_or(normales[i])
        }
    }
    larges
}
/// Repère le visage dans la pose de repos (poids dans w), à côté des normales de grande zone.
fn visage(pos: &[Vec3], os: &[[u8; 4]], poids: &[[f32; 4]], tete: Vec3, e: f32, os_tete: u8, larges: &[Vec3]) -> Vec<(Vec3, f32)> {
    let c = tete + Vec3::new(0., 0.055, 0.012) * e;
    let s = lissage;
    (0..pos.len())
        .map(|i| {
            if (0..4).filter(|&k| os[i][k] == os_tete).map(|k| poids[i][k]).sum::<f32>() <= 0.6 {
                return (larges[i], 0.);
            }
            let p = (pos[i] - c) / e;
            let w = s(0., 0.035, p.z) * (1. - s(0.070, 0.085, p.x.abs())) * (1. - s(0.075, 0.10, p.y)) * s(-0.105, -0.085, p.y);
            (larges[i], w)
        })
        .collect()
}
/// Angle au-delà duquel un pan de devant cacherait les jambes : 35 degrés.
const OUVERTURE: f32 = 0.61;
/// Tout ce qui pend de la tête sans être un os du corps, et les pans de ceinture (os Pan…).
fn ressorts(c: &Corps, repos: &Pose, noeuds: &[gltf::Node]) -> Vec<Ressort> {
    let enfants = |i: usize| (i + 1..c.s.fin[i]).filter(move |&k| c.s.parent[k] == i && c.s.os.contains_key(&c.s.noms[k]));
    fn tete(c: &Corps, noeuds: &[gltf::Node], i: usize, n: f32, l: &mut Vec<Ressort>, enfants: &dyn Fn(usize) -> Vec<usize>) {
        for f in enfants(i) {
            if ["Queue", "Meche"].iter().any(|d| c.s.noms[f].starts_with(d)) || !noeuds[f].name().unwrap_or("").starts_with("mixamorig") {
                let axe = enfants(f).first().map_or(Vec3::new(0., 0.12, 0.), |&s| c.s.t0[s]);
                l.push(Ressort { os: f, axe, raideur: (190. / (1. + n * 0.7)).max(45.), frein: (10. - n * 1.3).max(5.), max: 0.45 + 0.12 * n, pan: None, jambes: None, arriere: None, voisin: None });
                tete(c, noeuds, f, n + 1., l, enfants)
            }
        }
    }
    fn ceinture(c: &Corps, i: usize, l: &mut Vec<Ressort>, enfants: &dyn Fn(usize) -> Vec<usize>) {
        for f in enfants(i) {
            if c.s.noms[f].starts_with("Pan")
                && !c.s.noms[f].starts_with("Pan_")
                && let Some(&s) = enfants(f).first()
            {
                let ecart = if c.s.noms[f].starts_with("PanB") { 0.05 } else { -0.055 };
                l.push(Ressort { os: f, axe: c.s.t0[s], raideur: 150., frein: 11., max: 2.4, pan: Some(ecart), jambes: None, arriere: None, voisin: None });
                ceinture(c, f, l, enfants)
            }
        }
    }
    fn tissu(c: &Corps, repos: &Pose, i: usize, n: f32, l: &mut Vec<Ressort>, enfants: &dyn Fn(usize) -> Vec<usize>) {
        for f in enfants(i) {
            if ["Pan_", "Manche_", "Dos"].iter().any(|d| c.s.noms[f].starts_with(d))
                && let Some(&s) = enfants(f).first()
            {
                let bout = repos.lieu(s);
                let jambes = c.jambes().map(|(a, b)| (bout.distance(plus_proche(bout, repos.lieu(a), repos.lieu(b))) * 0.92).min(0.17));
                let bassin = repos.lieu(c.r.hanches);
                let arriere = (!c.s.noms[f].starts_with("Manche_") && repos.lieu(f).z < bassin.z + 0.05).then_some(0.03 + 0.02 * n);
                // Le voisin est le bout le plus proche, à la même hauteur, d'un pan déjà rangé.
                let voisin = l
                    .iter()
                    .enumerate()
                    .filter(|(_, r)| r.arriere.is_some() && arriere.is_some())
                    .map(|(i, r)| (i, repos.lieu(enfants(r.os)[0])))
                    .filter(|(_, q)| (q.y - bout.y).abs() < 0.08)
                    .map(|(i, q)| (i, q.distance(bout)))
                    .min_by(|a, b| a.1.total_cmp(&b.1));
                l.push(Ressort { os: f, axe: c.s.t0[s], raideur: 120. / (1. + n * 0.45), frein: 6.5, max: 2.3, pan: None, jambes: Some(jambes), arriere, voisin });
                tissu(c, repos, f, n + 1., l, enfants)
            }
        }
    }
    let liste = |i: usize| enfants(i).collect::<Vec<_>>();
    let mut l = vec![];
    tete(c, noeuds, c.r.tete, 0., &mut l, &liste);
    ceinture(c, c.r.hanches, &mut l, &liste);
    tissu(c, repos, c.r.hanches, 0., &mut l, &liste);
    l
}
/// Point du segment `a`-`b` le plus proche de `p`.
fn plus_proche(p: Vec3, a: Vec3, b: Vec3) -> Vec3 {
    let d = b - a;
    a + d * ((p - a).dot(d) / d.length_squared().max(1e-6)).clamp(0., 1.)
}

/// Direction rangée sur deux nombres de 16 bits (projection sur un octaèdre).
pub fn octaedre(v: Vec3) -> u32 {
    let v = v / (v.x.abs() + v.y.abs() + v.z.abs()).max(1e-9);
    let mut o = Vec2::new(v.x, v.y);
    if v.z < 0. {
        o = (Vec2::ONE - Vec2::new(v.y, v.x).abs()) * Vec2::new(1f32.copysign(v.x), 1f32.copysign(v.y))
    }
    let n = |x: f32| (x.clamp(-1., 1.) * 32767.).round() as i16 as u16 as u32;
    n(o.x) | n(o.y) << 16
}

/// Normales lissées à travers les coutures, trois finesses de triangles, et un ordre qui ménage la carte graphique.
#[allow(clippy::too_many_arguments)]
fn mailler(
    pos: &[Vec3],
    normales: &[Vec3],
    uv: &[Vec2],
    os: &[[u8; 4]],
    poids: &[[f32; 4]],
    rond: &[(Vec3, f32)],
    listes: &[Vec<u32>],
    bouges: &HashMap<u32, Vec<(usize, Vec3, Vec3)>>,
    morphs: usize,
) -> Maillage {
    let cle = |p: Vec3| (p * 2e4).round().as_ivec3();
    let mut som: HashMap<glam::IVec3, Vec3> = HashMap::new();
    for (p, n) in pos.iter().zip(normales) {
        *som.entry(cle(*p)).or_default() += *n
    }
    let lisse: Vec<Vec3> = pos.iter().map(|p| som[&cle(*p)].normalize_or_zero()).collect();
    let attributs: Vec<f32> = uv.iter().zip(&lisse).flat_map(|(u, l)| [u.x, u.y, l.x, l.y, l.z]).collect();
    let vda = meshopt::VertexDataAdapter::new(bytemuck::cast_slice(pos), 12, 0).expect("positions");
    let opt = meshopt::SimplifyOptions::LockBorder;
    let seule = if listes.len() == 1 { meshopt::SimplifyOptions::empty() } else { opt };
    let mut tout = vec![];
    let mut etages = [0..0, 0..0, 0..0];
    let mut parts: [Vec<std::ops::Range<u32>>; 3] = Default::default();
    for e in 0..3 {
        let debut = tout.len() as u32;
        for index in listes {
            let but = |k: f32| (index.len() as f32 * k / 3.) as usize * 3;
            let l = match e {
                0 => index.clone(),
                1 => meshopt::simplify_with_attributes_and_locks(
                    index,
                    &vda,
                    &attributs,
                    &[1.5, 1.5, 0.25, 0.25, 0.25],
                    20,
                    &vec![false; pos.len()],
                    but(0.45),
                    0.0025,
                    seule,
                    None,
                ),
                _ => meshopt::simplify(index, &vda, but(0.2), 0.005, seule, None),
            };
            let mut l = meshopt::optimize_vertex_cache(&l, pos.len());
            meshopt::optimize_overdraw_in_place(&mut l, &vda, 1.05);
            parts[e].push(tout.len() as u32..(tout.len() + l.len()) as u32);
            tout.extend(l)
        }
        etages[e] = debut..tout.len() as u32
    }
    // Sommets rangés dans l'ordre où la carte les lira : d'abord ceux de la finesse basse, utiles à toutes les passes.
    let mut place = vec![u32::MAX; pos.len()];
    let mut ordre = vec![];
    for e in etages.iter().rev() {
        for &i in &tout[e.start as usize..e.end as usize] {
            if place[i as usize] == u32::MAX {
                place[i as usize] = ordre.len() as u32;
                ordre.push(i as usize)
            }
        }
    }
    for i in &mut tout {
        *i = place[*i as usize]
    }
    let mut deltas: Vec<[f32; 4]> = vec![];
    let mut rangs = vec![u32::MAX; pos.len()];
    if morphs > 0 {
        for &i in &ordre {
            if let Some(l) = bouges.get(&(i as u32)) {
                rangs[i] = (deltas.len() / morphs) as u32;
                let debut = deltas.len();
                deltas.resize(debut + morphs, [0.; 4]);
                for (r, p, n) in l {
                    let n = n.to_array().map(|v| (v.clamp(-2., 2.) * 63.5).round() as i8 as u8);
                    deltas[debut + r] = [p.x, p.y, p.z, f32::from_bits(u32::from_le_bytes([n[0], n[1], n[2], 0]))]
                }
            }
        }
    }
    let sommets = ordre
        .iter()
        .map(|&i| {
            let t: f32 = poids[i].iter().sum::<f32>().max(1e-6);
            Sommet {
                p: pos[i].into(),
                normale: octaedre(normales[i]),
                lisse: octaedre(lisse[i]),
                rond: octaedre(rond[i].0),
                os: os[i],
                poids: poids[i].map(|w| (w.max(0.) / t * 65535.).round() as u16),
                visage: rond[i].1,
                morph: rangs[i],
            }
        })
        .collect();
    Maillage { sommets, uv: ordre.iter().map(|&i| uv[i].into()).collect(), index: tout, etages, parts, deltas, morphs }
}
