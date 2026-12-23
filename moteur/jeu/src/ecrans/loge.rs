//! Les combattants en volume derrière les écrans : ils respirent, sautillent ou fêtent leur victoire, chacun cadré pour l'écran ouvert.

use super::suite::Lieu;
use glam::{Quat, Vec2, Vec3};
use moteur::donnees::Donnees;
use moteur::rendu::{Cadre, Rendu};
use moteur::scene::{Image, Personnage, Scene};
use regles::{Commande, Etat, Phase};
use std::sync::Arc;

pub struct Loge {
    scene: Scene,
    image: Image,
    qui: [usize; 2],
    /// Le vainqueur, sur l'écran des résultats.
    fete: Option<usize>,
    tau: f64,
    /// Où en est chaque appareil : il file d'un cadrage au suivant.
    ici: [Option<(f32, Cadre)>; 2],
    lieu: Option<Lieu>,
    /// Le coin de l'arène déjà rendu derrière les corps.
    toile: Option<(Lieu, usize)>,
}
impl Loge {
    pub fn nouvelle(d: &Donnees, qui: [usize; 2], p: [Arc<Personnage>; 2], fete: Option<usize>) -> Self {
        let mut scene = Scene::nouvelle(d, p, true);
        if let Some(g) = fete {
            scene.duel.phase = Phase::Victoire;
            scene.duel.gagnant = Some(g);
            scene.duel.c[g].etat = Etat::Victoire
        }
        // Le premier pas pose les corps ; quelques autres laissent retomber cheveux et tissus.
        for _ in 0..12 {
            scene.tic([Commande::default(); 2])
        }
        scene.bruits.clear();
        Loge { image: scene.image(), scene, qui, fete, tau: 12., ici: [None; 2], lieu: None, toile: None }
    }
    /// Vrai si cette loge montre déjà les bonnes personnes.
    pub fn sert(&self, qui: [usize; 2], fete: Option<usize>) -> bool {
        self.qui == qui && self.fete == fete
    }
    pub fn montre(l: Lieu) -> bool {
        matches!(l, Lieu::Titre | Lieu::Menu | Lieu::Options | Lieu::Commandes | Lieu::Choix | Lieu::Duel | Lieu::Bilan)
    }
    /// Avance de `dt` secondes et dessine les corps de l'écran `lieu` dans la vue de l'interface. `choix` : la ligne du menu. `h` : hauteur de l'écran.
    pub fn dessiner(&mut self, r: &mut Rendu, d: &Donnees, lieu: Lieu, choix: usize, dt: f32, h: u32) {
        self.tau += (dt as f64 * 60.).min(4.);
        while (self.scene.n() as f64) < self.tau {
            self.scene.tic([Commande::default(); 2]);
            self.scene.bruits.clear()
        }
        let k = (self.tau - self.scene.n() as f64 + 1.).clamp(1e-3, 1.) as f32;
        self.scene.composer(k, &mut self.image);
        let p = [0, 1].map(|i| self.scene.personnage(i).clone());
        let toile = (lieu, d.fiches.len());
        if self.toile != Some(toile) {
            self.toile = Some(toile);
            let (oeil, vers, ouverture, places) = coin(lieu, self.fete);
            // La bête entière, quoi que dise la jauge.
            self.scene.crocs = Some([3.; 2]);
            for _ in 0..90 {
                self.scene.tic([Commande::default(); 2])
            }
            self.scene.bruits.clear();
            self.tau += 90.;
            let mut im = self.scene.image();
            self.scene.composer(1., &mut im);
            for (b, place) in im.betes.iter_mut().zip(places) {
                match place {
                    Some((x, y, k)) => b.placer(Vec2::new(x, y), k),
                    None => {
                        b.tri.clear();
                        b.part = 0.;
                        b.oeil = Default::default()
                    }
                }
            }
            // Derrière un texte, le lieu est flou : la moitié des points suffit.
            let t = if matches!(lieu, Lieu::Options | Lieu::Commandes) { [960, 540] } else { [1920, 1080] };
            r.toile(&mut im, &d.scene.lumiere, [&p[0].corps, &p[1].corps], Vec3::from(oeil), Vec3::from(vers), ouverture, t)
        }
        // Le face à face range deux bandeaux l'un sur l'autre ; ailleurs, l'image couvre la page.
        let taille = if lieu == Lieu::Duel { [h * 16 / 9, h * 34 / 27] } else { [h * 16 / 9, h] };
        let mut cadres = [None; 2];
        if self.lieu != Some(lieu) {
            self.lieu = Some(lieu);
            self.ici = [None; 2]
        }
        let file = 1. - (-15. * dt).exp();
        for i in 0..2 {
            let pose = &mut self.image.poses[i];
            let face = if pose.racine.miroir { -1. } else { 1. };
            let Some((tour, c)) = cadrer(lieu, choix, i, self.fete, face) else {
                self.ici[i] = None;
                continue;
            };
            let (tour, c) = match self.ici[i] {
                Some((t, a)) => (t + (tour - t) * file, entre(a, c, file)),
                // Celui qui entre arrive par son côté.
                None if lieu == Lieu::Menu && self.ici[1 - i].is_some() => (tour, Cadre { place: [c.place[0] + 0.5 * i as f32, c.place[1]], ..c }),
                None => (tour, c),
            };
            self.ici[i] = Some((tour, c));
            pose.racine.p = Vec3::new(0., pose.racine.p.y, 0.);
            // Le corps se tourne vers nous.
            pose.racine.q = Quat::from_rotation_y(-face * f32::to_radians(tour)) * pose.racine.q;
            let tete = pose.lieu(p[i].corps.r.tete);
            // Une garde haute cache la bouche : les poings descendent sous le menton.
            if self.fete.is_none() {
                for [ep, bras, _, main, bout] in p[i].corps.r.bras {
                    let poing = (pose.lieu(main) + pose.lieu(bout)) * 0.5;
                    let trop = poing.y - (tete.y - 0.10);
                    let bras_poing = poing - pose.lieu(bras);
                    if trop > 0. && poing.distance(tete) < 0.4 {
                        let axe = bras_poing.cross(Vec3::NEG_Y).normalize_or_zero();
                        let tourne = Quat::from_scaled_axis(axe * (trop / Vec3::new(bras_poing.x, 0., bras_poing.z).length().max(0.1)).min(0.7));
                        let porte = pose.orientation(ep);
                        pose.q[bras] = porte.inverse() * tourne * porte * pose.q[bras];
                        pose.suivre(&p[i].corps, bras)
                    }
                }
            }
            // Les hauteurs de cadrage sont comptées depuis la tête : grand ou petit, chacun a le regard au même endroit.
            let vise = if c.metres < 1.4 { Vec3::new(tete.x, 0., tete.z) } else { Vec3::ZERO };
            // Au face à face, seul le visage compte : la carrure peut déborder.
            let recul = if lieu == Lieu::Duel { 1. } else { d.fiches[self.qui[i]].1.affiche.recul };
            cadres[i] = Some(Cadre { vise: vise + Vec3::Y * (tete.y + c.vise.y * recul), metres: c.metres * recul, ..c })
        }
        r.vitrine(&mut self.image, &d.scene.lumiere, [&p[0].corps, &p[1].corps], cadres, taille)
    }
}

/// Où se tient une bête sur la porte : la place de son oeil en mètres, et sa taille.
type Place = Option<(f32, f32, f32)>;
/// L'arène derrière chaque écran : l'oeil, le point visé, l'ouverture, et les deux bêtes.
fn coin(l: Lieu, fete: Option<usize>) -> ([f32; 3], [f32; 3], f32, [Place; 2]) {
    let face = ([0., 0.7, 3.5], [0., 1.35, -5.], 27.);
    let (oeil, vers, ouverture) = match l {
        Lieu::Options | Lieu::Commandes => ([3., 0.7, 2.], [-4., 2.5, -4.], 50.),
        _ => face,
    };
    let betes = match l {
        // Les deux gueules se font face au-dessus des têtes.
        Lieu::Titre => [Some((-1.15, 2.75, 1.0)), Some((1.15, 2.75, 1.0))],
        // Chacune dans sa moitié : aucune couleur ne déborde chez l'autre.
        Lieu::Duel => [Some((-2.35, 1.95, 0.9)), Some((1.15, 1.7, 0.85))],
        Lieu::Choix => [Some((-0.95, 2.8, 1.0)), Some((1.25, 2.85, 1.0))],
        Lieu::Bilan => [0, 1].map(|i| (fete == Some(i)).then_some(([-0.3, -1.9][i], 2.6, 1.25))),
        _ => [Some((-0.4, 2.6, 1.0)), Some((2.6, 2.6, 1.0))],
    };
    (oeil, vers, ouverture, betes)
}
/// De combien le corps `i` se tourne vers nous, en degrés, et son cadrage. `vise.y` est compté depuis la tête.
fn cadrer(l: Lieu, choix: usize, i: usize, fete: Option<usize>, face: f32) -> Option<(f32, Cadre)> {
    let c = |y: f32, place: [f32; 2], metres: f32| Cadre { vise: Vec3::Y * y, place, metres, lampe: -face, jour: [1.35, 0.5], ..Default::default() };
    match l {
        // Tous les deux en garde, chacun sous sa bête.
        Lieu::Titre => Some(([24., 20.][i], Cadre { plongee: -0.35, jour: [1.35, 0.6], ..c(-0.55, [[0.27, 0.62], [0.72, 0.58]][i], 2.35) })),
        // Chaque choix a son image : le duel, la garde, les poings, l'oeil, le dos.
        Lieu::Menu => match (choix, i) {
            (0, 0) => Some((26., Cadre { plongee: -0.25, ..c(-0.32, [0.55, 0.47], 1.5) })),
            (0, _) => Some((30., Cadre { plongee: -0.25, ..c(-0.32, [0.85, 0.44], 1.5) })),
            (1, 0) => Some((40., Cadre { plongee: -0.25, ..c(-0.62, [0.70, 0.55], 1.95) })),
            (2, 0) => Some((62., Cadre { plongee: -0.12, ouverture: 40., ..c(-0.24, [0.60, 0.50], 0.92) })),
            (3, 0) => Some((30., Cadre { plongee: 0.02, ouverture: 20., ..c(0.03, [0.70, 0.46], 0.40) })),
            (_, 0) => Some((-140., Cadre { plongee: 0.1, ..c(-0.48, [0.70, 0.56], 1.9) })),
            _ => None,
        },
        Lieu::Options | Lieu::Commandes if i == 0 => Some((40., Cadre { plongee: -0.25, ..c(-0.38, [0.70, 0.55], 1.62) })),
        Lieu::Choix => {
            let x = [0.30, 0.755][i];
            Some((38., Cadre { plongee: -0.2, coupe: [[0., 0., super::choix::PARTAGE, 1.], [super::choix::PARTAGE, 0., 1., 1.]][i], ..c(-0.30, [x, 0.46], 1.62) }))
        }
        Lieu::Duel => {
            let place = [[0.66, 0.27], [0.34, 0.815]][i];
            Some(([30., 46.][i], Cadre { ouverture: 18., coupe: [0., i as f32 * 0.5, 1., 0.5 + i as f32 * 0.5], ..c(-0.02, place, 1.2) }))
        }
        Lieu::Bilan if fete == Some(i) => Some(([-6., 50.][i], Cadre { plongee: -0.35, jour: [1.35, 0.8], ..c(-0.42, [0.33, 0.50], 1.6) })),
        _ => None,
    }
}
/// Entre deux cadrages : la part `k` du chemin vers `b`.
fn entre(a: Cadre, b: Cadre, k: f32) -> Cadre {
    let m = |x: f32, y: f32| x + (y - x) * k;
    Cadre {
        vise: a.vise.lerp(b.vise, k),
        place: [0, 1].map(|j| m(a.place[j], b.place[j])),
        metres: m(a.metres, b.metres),
        ouverture: m(a.ouverture, b.ouverture),
        plongee: m(a.plongee, b.plongee),
        ..b
    }
}
