//! Les combattants en volume derrière les écrans : ils respirent, sautillent ou fêtent leur victoire, chacun cadré pour l'écran ouvert.

use super::suite::Lieu;
use glam::{Quat, Vec3};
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
        Loge { image: scene.image(), scene, qui, fete, tau: 12. }
    }
    /// Vrai si cette loge montre déjà les bonnes personnes.
    pub fn sert(&self, qui: [usize; 2], fete: Option<usize>) -> bool {
        self.qui == qui && self.fete == fete
    }
    pub fn montre(l: Lieu) -> bool {
        matches!(l, Lieu::Titre | Lieu::Menu | Lieu::Options | Lieu::Commandes | Lieu::Choix | Lieu::Duel | Lieu::Bilan)
    }
    /// Avance de `dt` secondes et dessine les corps de l'écran `lieu` dans la vue de l'interface. `h` : hauteur de l'écran.
    pub fn dessiner(&mut self, r: &mut Rendu, d: &Donnees, lieu: Lieu, dt: f32, h: u32) {
        self.tau += (dt as f64 * 60.).min(4.);
        while (self.scene.n() as f64) < self.tau {
            self.scene.tic([Commande::default(); 2]);
            self.scene.bruits.clear()
        }
        let k = (self.tau - self.scene.n() as f64 + 1.).clamp(1e-3, 1.) as f32;
        self.scene.composer(k, &mut self.image);
        let p = [0, 1].map(|i| self.scene.personnage(i).clone());
        // Le face à face range deux bandeaux l'un sur l'autre ; ailleurs, l'image couvre la page.
        let taille = if lieu == Lieu::Duel { [h * 16 / 9, h * 34 / 27] } else { [h * 16 / 9, h] };
        let mut cadres = [None; 2];
        for i in 0..2 {
            let pose = &mut self.image.poses[i];
            let face = if pose.racine.miroir { -1. } else { 1. };
            let Some((tour, c)) = cadrer(lieu, i, self.fete, face) else { continue };
            pose.racine.p = Vec3::new(0., pose.racine.p.y, 0.);
            // Le corps se tourne vers nous.
            pose.racine.q = Quat::from_rotation_y(-face * f32::to_radians(tour)) * pose.racine.q;
            let tete = pose.lieu(p[i].corps.r.tete);
            // Les hauteurs de cadrage sont comptées depuis la tête : grand ou petit, chacun a le regard au même endroit.
            let vise = if c.metres < 1.4 { Vec3::new(tete.x, 0., tete.z) } else { Vec3::ZERO };
            // Au face à face, seul le visage compte : la carrure peut déborder.
            let recul = if lieu == Lieu::Duel { 1. } else { d.fiches[self.qui[i]].1.affiche.recul };
            cadres[i] = Some(Cadre { vise: vise + Vec3::Y * (tete.y + c.vise.y * recul), metres: c.metres * recul, ..c })
        }
        r.vitrine(&mut self.image, &d.scene.lumiere, [&p[0].corps, &p[1].corps], cadres, taille)
    }
}

/// De combien le corps `i` se tourne vers nous, en degrés, et son cadrage. `vise.y` est compté depuis la tête.
fn cadrer(l: Lieu, i: usize, fete: Option<usize>, face: f32) -> Option<(f32, Cadre)> {
    let c = |y: f32, place: [f32; 2], metres: f32| Cadre { vise: Vec3::Y * y, place, metres, lampe: -face, ..Default::default() };
    match l {
        Lieu::Titre if i == 0 => Some((52., Cadre { plongee: -0.5, ouverture: 32., ..c(-0.62, [0.5, 0.55], 2.0) })),
        Lieu::Menu | Lieu::Options | Lieu::Commandes if i == 0 => Some((40., Cadre { plongee: -0.25, ..c(-0.38, [0.70, 0.55], 1.62) })),
        Lieu::Choix => {
            let x = [0.25, 0.75][i];
            Some((38., Cadre { plongee: -0.2, coupe: [i as f32 * 0.5, 0., 0.5 + i as f32 * 0.5, 1.], ..c(-0.30, [x, 0.46], 1.62) }))
        }
        Lieu::Duel => {
            let place = [[0.66, 0.27], [0.34, 0.815]][i];
            Some(([30., 46.][i], Cadre { ouverture: 18., coupe: [0., i as f32 * 0.5, 1., 0.5 + i as f32 * 0.5], ..c(-0.02, place, 1.2) }))
        }
        Lieu::Bilan if fete == Some(i) => Some(([-40., 50.][i], Cadre { plongee: -0.35, ..c(-0.42, [0.33, 0.50], 1.6) })),
        _ => None,
    }
}
