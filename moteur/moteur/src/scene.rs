//! La mise en scène d'un duel : à chaque image des règles, quelle pose, quels éclats, quelle caméra, quels sons.
//! L'image affichée se place ensuite n'importe où entre les deux dernières : le mouvement suit la cadence de l'écran.

use crate::bete::{Bete, Point};
use crate::ombre::VueBete;
use crate::corps::{MORPHS, Corps, Geste, Membre, Pose, Repere, Tissus, mix};
use crate::donnees::{Couleurs, Donnees, Fiche, Matiere, MiseEnScene, Poids, Secousse};
use crate::effets::{Camera, Effet, Genre, Grenade, Tampons, gardee, leger, srgb};
use glam::{Quat, Vec3, Vec4, vec2};
use regles::{COUPS, DEMI_TOUR, Camp, Combattant, Commande, Duel, Etat, EtatOmbre, Fait, GesteCharge, Hauteur, NB_COUPS, NomCoup, NomOrdre, Phase, Portees, Reaction, Table};
use std::sync::Arc;

fn lisse(a: f32, b: f32, x: f32) -> f32 {
    crate::corps::lissage(a, b, x)
}
fn signe(x: f32) -> f32 {
    if x > 0. {
        1.
    } else if x < 0. {
        -1.
    } else {
        0.
    }
}

/// Images entre le K.O. et le moment où la porte lâche.
pub const RUPTURE: f32 = 26.;
/// Images entre le moment où la porte lâche et celui où la tôle s'abat dans l'eau.
pub const FRACAS: f32 = 45.;
/// La vague qui part de là : ses mètres par seconde.
pub const VAGUE: f32 = 3.4;
/// Membre tendu pendant un coup : direction prise à l'impact, ouverture du coude ou du genou en degrés.
#[derive(Clone, Copy, Debug)]
struct Allonge {
    m: Membre,
    dir: Vec3,
    angle: f32,
    buste: f32,
    /// Degrés de buste en plus, pour frapper plus bas que soi.
    penche: f32,
}
/// Un coup vu par la mise en scène : son geste, ses repères, son éclat.
#[derive(Clone, Debug)]
struct VueCoup {
    geste: String,
    r: Repere,
    m: Membre,
    allonges: Vec<Allonge>,
    bascule: f32,
    jambe: Option<[f32; 2]>,
    angle: f32,
    taille: f32,
    lames: Vec<[f32; 3]>,
    attente: i32,
    trace: Option<(f32, Vec3, f32)>,
}
/// Un combattant prêt à entrer en scène : partagé entre les deux camps s'ils prennent le même.
pub struct Personnage {
    pub id: String,
    pub fiche: Fiche,
    pub corps: Arc<Corps>,
    /// La bête qui lui sert d'ombre, s'il en a une.
    pub bete: Option<Arc<Bete>>,
    pub table: Table,
    /// Ce que cette bête sait faire, lu dans les règles.
    pub ordres: regles::Bete,
    coups: Vec<VueCoup>,
    fin_course: f32,
    fin_garde: f32,
    fin_ko: f32,
    fin_entree: f32,
}
/// Images d'attente coupées au début d'une entrée.
const ATTENTE: i32 = 26;
const OBLIGES: [&str; 36] = [
    "garde", "walk", "run", "back", "crouch_in", "crouch", "crouch_out", "guard", "low_guard", "block", "block_low", "hit_low", "dash", "backdash",
    "jump", "air_dash", "air_hit", "double_jump", "launch", "rise", "ko", "win", "hit_haut", "hit_ventre", "esquive", "intro",
    "prise", "prise_tient", "prise_subi", "prise_dos", "prise_dos_subi", "echappee",
    "rupture", "volte", "shift", "ordre",
];
/// Le spécial à charges : lancer, lancer en l'air, déclencher.
fn geste_charge(g: GesteCharge) -> &'static str {
    match g {
        GesteCharge::Lancer => "lancer",
        GesteCharge::LancerAir => "lancerAir",
        GesteCharge::Declencher => "declencher",
    }
}
fn normale(e: &[crate::donnees::Couleur; 4]) -> [Vec4; 4] {
    e.map(|c| c.v())
}
impl Personnage {
    pub fn nouveau(id: &str, d: &Donnees, corps: Arc<Corps>) -> Result<Self, String> {
        let fiche = d.fiche(id).ok_or_else(|| format!("combattant inconnu : {id}"))?.clone();
        let ordres = d.regles.bete(&fiche.bete).map_err(|e| format!("{id} : {e}"))?;
        let table = d.regles.table(Some(&fiche.coups)).map_err(|e| format!("{id} : {e}"))?;
        let eclats = d.scene.eclats(&fiche.eclats).map_err(|e| format!("{id} : {e}"))?;
        let geste = |n: &str| corps.gestes.get(n).ok_or_else(|| format!("{id} : il manque le geste {n}.glb"));
        for n in OBLIGES {
            geste(n)?;
        }
        if fiche.charges {
            for g in [GesteCharge::Lancer, GesteCharge::LancerAir, GesteCharge::Declencher] {
                geste(geste_charge(g))?;
            }
        }
        let mut pose = Pose::nouvelle(&corps);
        let mut coups = Vec::with_capacity(NB_COUPS);
        for (n, e) in COUPS.iter().zip(&eclats) {
            let g = geste(&e.geste)?;
            let r = g.repere(n.nom());
            let (droite, jambe) = g.membre.unwrap_or((matches!(n, NomCoup::Cross | NomCoup::Uppercut | NomCoup::Super | NomCoup::AirUppercut | NomCoup::AirSmash), e.jambe.is_some()));
            let m = corps.r.membre(droite, jambe);
            pose.poser(&corps, g, r.c, false);
            let mut l = vec![Allonge { m, dir: pose.visee(&m), angle: e.ouverture, buste: 1., penche: 0. }];
            // Double paume : l'autre main accompagne si elle est au même endroit à l'impact.
            let a = corps.r.membre(!droite, jambe);
            if !jambe && pose.lieu(a.fin).distance(pose.lieu(m.fin)) < 0.35 {
                l[0].buste = 0.3;
                l.push(Allonge { m: a, dir: pose.visee(&a), angle: e.ouverture, buste: 0., penche: 0. })
            }
            if let Some([z, y]) = e.jambe {
                l[0].dir = Vec3::new(l[0].dir.x * 0.3, y, z).normalize()
            }
            let mut trace = e.trace.map(|t| (t.ouverture, Vec3::from(t.axe), t.part));
            // Coup de pied de face : la jambe se détend tout droit, sa trace est courte.
            if let (NomCoup::Kick, true, Some(t)) = (n, droite, &mut trace) {
                t.0 = 80.
            }
            coups.push(VueCoup {
                geste: e.geste.clone(),
                r,
                m,
                allonges: l,
                bascule: e.bascule,
                jambe: e.jambe,
                angle: e.angle,
                taille: e.taille,
                lames: d.scene.lames[&e.lames].clone(),
                attente: e.attente,
                trace,
            })
        }
        let duree = |n: &str| geste(n).map(Geste::duree);
        let (fin_course, fin_garde, fin_ko, fin_entree) = (duree("run")?, duree("garde")?, duree("ko")?, duree("intro")?);
        let dossier = d.combattant(id).join("bete");
        let bete = if dossier.join("guet.json").is_file() { Some(Arc::new(Bete::charger(&dossier, &d.dossier.join(format!("betes/{}.json", fiche.affiche.bete)))?)) } else { None };
        Ok(Personnage { id: id.into(), bete, fiche, table, ordres, coups, fin_course, fin_garde, fin_ko, fin_entree, corps })
    }
    fn geste(&self, n: &str) -> &Geste {
        &self.corps.gestes[n]
    }
    fn poser_coup(&self, p: &mut Pose, allonges: &[Vec<Allonge>], n: NomCoup, image: f32, sol: bool, k: f32) {
        p.poser(&self.corps, self.geste(&self.coups[n as usize].geste), image, sol);
        for a in &allonges[n as usize] {
            p.tendre(&self.corps, &a.m, a.dir, a.angle, k, a.buste, a.penche)
        }
    }
}

/// Un combattant en scène.
struct Acteur {
    p: Arc<Personnage>,
    allonges: Vec<Vec<Allonge>>,
    pose: Pose,
    avant: Pose,
    brouillon: Pose,
    tissus: Tissus,
    /// Pose quittée, encore un peu visible pendant le changement de geste.
    de: Vec<Quat>,
    cle: (usize, i32),
    depuis: i32,
    fond: i32,
    /// Changement net : on montre tout de suite la nouvelle pose, sans rien entre les deux.
    net: bool,
}
impl Acteur {
    fn nouveau(p: Arc<Personnage>) -> Self {
        let pose = Pose::nouvelle(&p.corps);
        Acteur {
            allonges: p.coups.iter().map(|c| c.allonges.clone()).collect(),
            avant: pose.clone(),
            brouillon: pose.clone(),
            tissus: Tissus::nouveaux(&p.corps),
            de: pose.q.clone(),
            pose,
            cle: (0, 0),
            depuis: 0,
            fond: 0,
            net: true,
            p,
        }
    }
    /// Un grand face à un petit vise plus bas : le poing arrive au visage, pas au-dessus de la tête.
    fn viser(&mut self, autre: &Personnage) {
        let mut b = Pose::nouvelle(&autre.corps);
        b.poser(&autre.corps, autre.geste("garde"), 0., true);
        let cible = b.lieu(autre.corps.r.tete).y - 0.01;
        for n in [NomCoup::Jab, NomCoup::Cross, NomCoup::Hook] {
            let v = &self.p.coups[n as usize];
            self.allonges[n as usize] = v.allonges.clone();
            for i in 0..4 {
                self.p.poser_coup(&mut self.pose, &self.allonges, n, v.r.c, true, 1.);
                let e = self.pose.lieu(v.m.bout).y - cible;
                if e < 0.015 && i == 0 {
                    break;
                }
                let a = &mut self.allonges[n as usize][0];
                if i == 0 {
                    a.penche = (e * 30.).min(9.)
                } else {
                    a.dir.y -= e / self.pose.lieu(a.m.fin).distance(self.pose.lieu(a.m.haut));
                    a.dir = a.dir.normalize()
                }
            }
        }
    }
    /// Les règles de ce camp face à `b` : ses coups, et ce que ses gestes atteignent sur ce corps.
    fn camp(&mut self, b: &Personnage) -> Camp {
        let (portees, ecarts) = (self.portees(b), self.ecarts(b));
        Camp { coups: self.p.table.clone(), portees, ecarts, allure: self.p.fiche.allure, saisie: self.p.fiche.saisie, charges: self.p.fiche.charges, bete: self.p.ordres }
    }
    /// De combien il vole plus bas que l'autre pour que chaque coup aérien touche juste.
    fn ecarts(&mut self, b: &Personnage) -> Portees {
        let mut q = Pose::nouvelle(&b.corps);
        COUPS.map(|n| {
            let Some((g, os, plus)) = cible(n, &b.corps) else { return 0.1 };
            let v = &self.p.coups[n as usize];
            self.p.poser_coup(&mut self.pose, &self.allonges, n, v.r.c, false, 1.);
            self.pose.caler(0., 0., 1., 82.);
            self.pose.basculer(&self.p.corps, v.bascule, 1.);
            q.poser(&b.corps, b.geste(g), 5., false);
            q.caler(0., 0., -1., 80.);
            (self.pose.lieu(v.m.bout).y - q.lieu(os).y - plus) as f64
        })
    }
    /// Distance à laquelle chaque coup entre un peu dans le corps touché.
    fn portees(&mut self, b: &Personnage) -> Portees {
        let mut q = Pose::nouvelle(&b.corps);
        COUPS.map(|n| {
            let (c, v) = (&self.p.table[n], &self.p.coups[n as usize]);
            let corps = &self.p.corps;
            self.p.poser_coup(&mut self.pose, &self.allonges, n, v.r.c, !c.air, 1.);
            self.pose.caler(0., 0., 1., 82.);
            self.pose.basculer(corps, v.bascule, 1.);
            let p = self.pose.lieu(v.m.bout);
            if matches!(n, NomCoup::Uppercut | NomCoup::AirUppercut | NomCoup::AirSmash) {
                q.poser(&b.corps, b.geste("launch"), 5., false)
            } else {
                q.poser(&b.corps, b.geste(if c.reaction == Reaction::Ventre { "hit_ventre" } else { "hit_haut" }), 5., true)
            }
            q.caler(0., 0., -1., 80.);
            let mut f = -0.08;
            if matches!(n, NomCoup::Super | NomCoup::Percee) {
                f = q.surface(&b.corps, 1.0).unwrap_or(f)
            } else if !c.air && c.reaction != Reaction::Fauche {
                f = q.surface(&b.corps, p.y).unwrap_or(f)
            }
            (self.p.fiche.corps + b.fiche.corps).max((p.x - f) as f64 - 0.08 * c.fort.min(1.))
        })
    }
}

/// Où arrive chaque coup aérien sur un corps en vol : le geste reçu, l'os visé, et combien au-dessus.
fn cible(n: NomCoup, b: &Corps) -> Option<(&'static str, usize, f32)> {
    Some(match n {
        NomCoup::AirPunch => ("air_hit", b.r.dos[2], 0.),
        NomCoup::AirKick => ("air_hit", b.r.dos[0], 0.04),
        NomCoup::AirUppercut => ("launch", b.r.hanches, 0.12),
        NomCoup::AirSmash => ("air_hit", b.r.cou, 0.),
        _ => return None,
    })
}

/// Un son à jouer. `voie` : place réservée, pour pouvoir le couper.
#[derive(Clone, Debug, PartialEq)]
pub enum Bruit {
    Jouer { nom: String, vol: f32, cote: f32, ton: f32, retard: f32, voie: Option<usize> },
    Taire(usize),
}
/// Un mot en grand au milieu de l'écran, pour une durée en images.
#[derive(Clone, Debug, PartialEq)]
pub struct Annonce {
    pub texte: String,
    pub n: i32,
    pub duree: i32,
}

struct Choc {
    n: i32,
    p: Vec3,
    fort: f32,
    par: usize,
    bloque: bool,
    attente: i32,
}

/// Ce que l'image montre, hors des corps. Chaque nombre se place entre deux images du combat.
#[derive(Clone, Copy, Debug, Default)]
pub struct Reglage {
    /// Caméra : visée x et y, hauteur vue, hauteur de l'oeil ; roulis.
    pub cam: [f32; 4],
    pub roulis: f32,
    pub lumiere_x: f32,
    pub lieu: Vec3,
    pub teinte: Vec4,
    pub force: f32,
    pub voile: f32,
    pub plein: f32,
    pub voile_c: [Vec4; 2],
    pub voile_g: f32,
    pub encre: Vec4,
    pub lignes: f32,
    pub flou: f32,
    pub blanc: f32,
    /// Couleur du combattant qui bascule ; w : part de l'image en trois couleurs.
    pub shift: Vec4,
    pub graine: f32,
    pub centre: Vec3,
    pub corps: [Apparence; 2],
    pub barres: f32,
    /// Lumière et eau du lieu : 0 pour la première manche.
    pub manche: usize,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Apparence {
    pub visible: bool,
    pub pleine: bool,
    pub electro: f32,
    /// Part du corps couverte par l'encre de sa bête.
    pub possede: f32,
    pub blanc: f32,
    pub encres: [Vec4; 4],
    pub flammes: f32,
    pub gros: f32,
    pub aura: [Vec4; 2],
    /// Liseré : la couleur du combattant.
    pub bord: Vec4,
}
impl Reglage {
    fn entre(&self, b: &Reglage, k: f32) -> Reglage {
        let m = |x: f32, y: f32| mix(x, y, k);
        let mut r = *b;
        for (r, a) in r.cam.iter_mut().zip(self.cam) {
            *r = m(a, *r)
        }
        r.roulis = m(self.roulis, b.roulis);
        r.lumiere_x = m(self.lumiere_x, b.lumiere_x);
        r.lignes = m(self.lignes, b.lignes);
        // Ce qui s'allume d'un coup s'allume tout de suite ; ce qui s'éteint s'éteint en douceur.
        let chute = |x: f32, y: f32| if y > x { y } else { m(x, y) };
        r.force = chute(self.force, b.force);
        r.voile = chute(self.voile, b.voile);
        r.flou = chute(self.flou, b.flou);
        r.blanc = chute(self.blanc, b.blanc);
        for i in 0..2 {
            r.corps[i].flammes = m(self.corps[i].flammes, b.corps[i].flammes);
            r.corps[i].possede = m(self.corps[i].possede, b.corps[i].possede)
        }
        r
    }
}
/// Une image prête à dessiner.
pub struct Image {
    pub r: Reglage,
    pub camera: Camera,
    pub poses: [Pose; 2],
    pub pieds: [Vec3; 8],
    pub effets: Tampons,
    pub betes: [VueBete; 2],
    /// Force de chaque expression des deux visages.
    pub visages: [[f32; MORPHS]; 2],
    /// Point éclairé par le phare ; w : part de sa force.
    pub phare: Vec4,
    /// Horloge des dessins animés, en images.
    pub temps: f32,
    /// Images de la dernière chute, du dernier gros coup et du dernier K.O. : le lieu y réagit.
    pub secousses: [f32; 5],
    /// Celui dont l'ombre se déchire quand la porte lâche.
    pub perdant: usize,
}

/// Image des gestes de prise (prise_subi, prise_dos_subi) où le corps touche le sol.
pub fn chute_de_prise(dos: bool) -> i32 {
    if dos { 31 } else { 28 }
}

pub struct Scene {
    pub duel: Duel,
    /// Images de la dernière chute, du dernier gros coup et du dernier K.O.
    chocs: [f32; 5],
    /// Image où un corps jeté par une prise a touché le sol.
    jete: [i32; 2],
    perdant: usize,
    /// Vrai dans un lieu dont la porte peut lâcher.
    fragile: bool,
    pub aspect: f32,
    pub bruits: Vec<Bruit>,
    pub annonce: Option<Annonce>,
    /// Porte son autre tenue, et l'autre nom.
    pub doubles: [bool; 2],
    regles: MiseEnScene,
    a: [Acteur; 2],
    n: i32,
    fx: Vec<Effet>,
    choc: Option<Choc>,
    trauma: f32,
    /// Force des secousses de caméra, choisie par le joueur.
    pub secousses: f32,
    graine: u32,
    cam: [f32; 4],
    coupe: bool,
    r: Reglage,
    avant: Reglage,
    calme: [i32; 2],
    debuts: [i32; 2],
    poses: [i32; 2],
    basse: [i32; 2],
    /// Il garde un coup armé, bouton enfoncé : ses images de charge avancent, pas son coup.
    tient: [bool; 2],
    charge: [i32; 2],
    descente: [i32; 2],
    dernier: [Etat; 2],
    foulee: [i32; 2],
    pleine: [bool; 2],
    /// Charges montrées à l'avant-dernière image et à la dernière : dans la main, en vol ou au sol.
    grenades: [[Option<Grenade>; 2]; 2],
    ombres: [Ombre; 2],
    visages: [Visage; 2],
    /// Lampe et mur de l'arène en volume.
    lampe: (Vec3, f32, f32),
    /// Jusqu'où les têtes des bêtes s'écartent du centre du mur.
    tetes: f32,
    /// Taille des bêtes imposée, pour les essais.
    pub crocs: Option<[f32; 2]>,
    /// La bête a pris le corps de ce camp, depuis cette image.
    pub bascule: Option<(usize, i32)>,
    /// Qui vient de quitter son SHIFT, et depuis quelle image.
    reflux: Option<(usize, i32)>,
    /// Mise à mort : sa bête est ressortie du corps, depuis cette image, et avale la porte.
    engloutit: Option<(usize, i32)>,
    /// Vaut zéro dans un lieu sans phare.
    phare: f32,
    /// Les deux entrées, avant la première manche : images écoulées.
    entree: Option<i32>,
}

/// Le visage d'un combattant : chaque expression avance vers sa cible, d'un coup sous un choc, doucement sinon.
#[derive(Default)]
struct Visage {
    avant: [f32; MORPHS],
    ici: [f32; MORPHS],
}
/// L'ombre vivante d'un camp : une bête qui suit son combattant avec un temps de retard, et qui a ses propres gestes.
struct Ombre {
    pose: Vec<Point>,
    avant: Vec<Point>,
    geste: &'static str,
    t: f32,
    /// Images depuis le changement de geste.
    depuis: i32,
    x: [f32; 2],
    v: f32,
    y: [f32; 2],
    crocs: [f32; 2],
    agite: [f32; 2],
    attaque: bool,
    /// Part de la bête déjà partie vers l'endroit qu'elle mord, cet endroit, et l'avancée de sa tête à l'impact.
    bond: [f32; 2],
    proie: f32,
    avance: f32,
    /// De la bête ordinaire à celle qui remplit la porte.
    geant: [f32; 2],
    /// Où la géante tient sa gueule : au-dessus du perdant, puis sur lui.
    cible: [[f32; 2]; 2],
}
/// Ce que fait une bête à une image : le geste, son image, et si elle mord.
struct Fait_ {
    geste: &'static str,
    image: Option<f32>,
    attaque: bool,
    /// Part du bond, et endroit mordu.
    bond: f32,
    proie: f32,
}
impl Ombre {
    fn nouvelle(p: &Personnage, x: f32) -> Self {
        let pose = p.bete.as_ref().map_or(vec![], |b| b.repos());
        Ombre { avant: pose.clone(), pose, geste: "guet", t: 0., depuis: 99, x: [x; 2], v: 0., y: [0.; 2], crocs: [0.; 2], agite: [0.; 2], attaque: false, bond: [0.; 2], proie: x, avance: 0., geant: [0.; 2], cible: [[x, 3.5]; 2] }
    }
    fn tic(&mut self, p: &Personnage, f: Fait_, x: f32, y: f32, crocs: f32) {
        self.x[0] = self.x[1];
        self.y[0] = self.y[1];
        self.crocs[0] = self.crocs[1];
        self.agite[0] = self.agite[1];
        self.bond = [self.bond[1], f.bond];
        if f.bond > 0. {
            self.proie = f.proie
        }
        // Ressort sans rebond : elle arrive une demi-douzaine d'images après lui.
        let (k, a) = (0.055, x - self.x[1]);
        self.v += a * k - self.v * 2. * f32::sqrt(k);
        self.x[1] += self.v;
        self.y[1] += (y - self.y[1]) * 0.18;
        self.crocs[1] += (crocs - self.crocs[1]) * 0.09;
        let vif = if f.geste == "guet" { 0.15 } else { 1. };
        self.agite[1] += (vif + (crocs - self.crocs[1]).abs() - self.agite[1]) * if vif > self.agite[1] { 0.4 } else { 0.06 };
        self.attaque = f.attaque;
        let Some(b) = &p.bete else { return };
        if f.attaque {
            let elan = b.geste(f.geste).elan.map_or(0., |e| e.0);
            self.avance = b.oeil_a(f.geste, elan)
        }
        self.avant.copy_from_slice(&self.pose);
        if f.geste != self.geste {
            self.geste = f.geste;
            self.t = 0.;
            self.depuis = 0
        }
        self.t += 1.;
        self.depuis += 1;
        let fondu = if f.geste == "guet" { 14. } else { 4. };
        b.poser(self.geste, f.image.unwrap_or(self.t), (self.depuis as f32 / fondu).min(1.), &mut self.pose)
    }
    /// Où son oeil se tient sur le mur quand elle guette : devant l'épaule du combattant vu par la caméra, jamais derrière lui.
    fn guet(&self, k: f32, face: f32, cam: f32) -> f32 {
        let x = mix(self.x[0], self.x[1], k);
        x + (x - cam) * 0.9 + face * 0.8
    }
    /// `x` : place de l'oeil au guet ; `cam` : place de la caméra, pour que la gueule tombe derrière la proie vue d'elle ; `haut`, `tetes` : jusqu'où le mur peut montrer sa tête, en hauteur et de côté.
    fn voir(&self, p: &Personnage, k: f32, face: f32, x: f32, cam: f32, [haut, tetes]: [f32; 2], v: &mut VueBete) {
        let crocs = mix(self.crocs[0], self.crocs[1], k);
        // Zéro croc : l'ombre humaine. Trois : la bête, sa tête au-dessus de celle du combattant. Six : elle remplit la porte.
        let geant = mix(self.geant[0], self.geant[1], k);
        v.part = lisse(0.15, 1.6, crocs).max(geant.min(1.));
        v.agite = mix(self.agite[0], self.agite[1], k);
        v.sens = face;
        v.devant = self.attaque;
        v.oeil = Vec4::ZERO;
        v.tri.clear();
        if let Some(b) = &p.bete {
            let tete = (mix(1.7, 2.62, lisse(0., 3., crocs)) + 0.12 * lisse(3., 6., crocs) + b.port * lisse(0., 3., crocs)).min(haut);
            let e = tete / b.oeil.y * (1. + 0.8 * geant);
            let large = e * (1. + 0.4 * lisse(3., 6., crocs));
            let proie = self.proie + (self.proie - cam) * 0.9;
            let ox = mix(x - face * b.oeil.x * large, proie - face * self.avance * large, mix(self.bond[0], self.bond[1], k));
            let oy = mix(self.y[0], self.y[1], k) * 0.8;
            let (ox, oy) = if geant > 0. {
                let [cx, cy] = [0, 1].map(|j| mix(self.cible[0][j], self.cible[1][j], k));
                let o = b.oeil_de(&self.avant, &self.pose, k);
                let g = geant.min(1.);
                let x = (cx + (cx - cam) * 0.9 - face * 0.45 * e).clamp(-tetes, tetes);
                (mix(ox, x - face * o.x * large, g), mix(oy, cy - o.y * e, g))
            } else {
                (ox, oy)
            };
            // Une tête qui se dresse ne passe jamais derrière le public : la bête se tasse pour rester entière sur la porte.
            let mut dresser = |r: f32| (b.habiller(&self.avant, &self.pose, k, |q| vec2(ox + q.x * large * r * face, oy + q.y * e * r), e * r, &mut v.tri, &mut v.plis), v.tri.iter().fold(0., |m: f32, q| m.max(q[1])));
            let (mut tete, sommet) = dresser(1.);
            let plafond = haut + 0.55;
            if geant <= 0. && sommet > plafond {
                tete = dresser(((plafond - oy) / (sommet - oy)).max(0.5)).0
            }
            let [oeil, gueule] = tete;
            v.gueule = gueule;
            v.oeil = Vec4::new(oeil.x, oeil.y, 0.10 + 0.05 * e, lisse(0.75, 1., v.part))
        }
    }
}

/// Pose demandée : geste, image, pieds au sol, hauteur, images de fondu, clé qui dit si c'est toujours le même mouvement.
struct Demande<'a> {
    g: &'a Geste,
    im: f32,
    sol: bool,
    y: f32,
    fond: i32,
    cle: (usize, i32),
    envol: bool,
}

impl Scene {
    pub fn nouvelle(d: &Donnees, p: [Arc<Personnage>; 2], entrainement: bool) -> Self {
        let mut a = p.map(Acteur::nouveau);
        let (x, y) = (a[0].p.clone(), a[1].p.clone());
        a[0].viser(&y);
        a[1].viser(&x);
        let camps = [a[0].camp(&y), a[1].camp(&x)];
        let mut s = Scene {
            duel: Duel::nouveau(&d.regles, camps, entrainement),
            aspect: 16. / 9.,
            bruits: vec![],
            annonce: None,
            doubles: [false; 2],
            regles: Self::mise_en_scene(d),
            a,
            n: 0,
            chocs: [-1e6; 5],
            jete: [-99; 2],
            perdant: 0,
            fragile: Self::fragile(d),
            fx: Vec::with_capacity(64),
            choc: None,
            trauma: 0.,
            secousses: 1.,
            graine: 0,
            cam: [0., 1.12, Self::mise_en_scene(d).camera.hauteur, d.scene.camera.oeil],
            coupe: true,
            r: Reglage::default(),
            avant: Reglage::default(),
            calme: [0, -17],
            debuts: [0; 2],
            poses: [-99; 2],
            basse: [-99; 2],
            tient: [false; 2],
            charge: [0; 2],
            descente: [-99; 2],
            dernier: [Etat::Libre; 2],
            foulee: [0; 2],
            pleine: [false; 2],
            grenades: [[None; 2]; 2],
            ombres: [Ombre::nouvelle(&x, -1.), Ombre::nouvelle(&y, 1.)],
            lampe: Self::lampe(d),
            tetes: d.decor.lieux.first().map_or(99., |l| l.mur.tetes),
            bascule: None,
            reflux: None,
            engloutit: None,
            phare: Self::phare(d),
            visages: Default::default(),
            crocs: None,
            entree: None,
        };
        s.annoncer(if entrainement { "ENTRAÎNEMENT" } else { "MANCHE 1" }, 54);
        s.bruit("manche", 0., None);
        s.peindre();
        s.avant = s.r;
        s
    }
    fn mise_en_scene(d: &Donnees) -> MiseEnScene {
        let mut m = d.scene.clone();
        if let Some(h) = d.decor.lieux.first().and_then(|l| l.cadre) {
            m.camera.hauteur = h
        }
        m
    }
    fn phare(d: &Donnees) -> f32 {
        d.decor.lieux.first().map_or(0., |l| l.phare.periode)
    }
    fn fragile(d: &Donnees) -> bool {
        d.decor.lieux.last().is_some_and(|l| l.reactions.iter().any(|r| matches!(r.quand, Secousse::PorteGauche | Secousse::PorteDroite)))
    }
    /// Le dernier K.O. de la troisième manche emporte la porte, du côté du perdant : elle craque, puis lâche et retombe.
    fn rompre(&mut self) {
        let n = self.n as f32;
        if self.fragile && self.duel.manche >= 3 && self.chocs[2] == n {
            self.perdant = (self.duel.c[1].vie <= self.duel.c[0].vie) as usize;
            let (x, y) = (self.duel.c[self.perdant].x, self.duel.c[1 - self.perdant].x);
            // Contre un bord, elle lâche de l'autre côté : la bête du gagnant doit rester entière.
            let droite = if y.abs() > 1.5 { y < 0. } else { x > y };
            self.chocs[3 + droite as usize] = n;
            self.jouer("rupture".into(), 1., if droite { 0.5 } else { -0.5 }, 1., 0., None)
        }
        match n - self.chocs[3].max(self.chocs[4]) {
            a if a == RUPTURE => self.trauma = self.trauma.max(0.16),
            a if a == RUPTURE + FRACAS => {
                self.trauma = self.trauma.max(0.24);
                let p = self.fracas();
                for k in 0..5 {
                    let x = Vec3::X * (k as f32 - 2.) * 0.45;
                    self.gerbe_d_eau(p + x + Vec3::Z * (0.6 - 0.25 * (k as f32 - 2.).abs()), 40, 7.5, 0.55, k)
                }
            }
            _ => {}
        }
        // La vague arrive aux jambes de celui qui est debout.
        let i = 1 - self.perdant;
        let p = Vec3::new(self.duel.c[i].x as f32, 0.15, 0.);
        if (0. ..1. / 60.).contains(&self.vague(p)) {
            for k in 0..2 {
                self.gerbe_d_eau(p + Vec3::X * (k as f32 - 0.5) * 0.7, 16, 3.2, 0.2, 9 + k)
            }
        }
    }
    /// Où la tôle s'abat.
    fn fracas(&self) -> Vec3 {
        Vec3::new(if self.chocs[4] > self.chocs[3] { 2.1 } else { -2.1 }, 0.1, -3.6)
    }
    /// Secondes depuis que la vague est passée en `p` ; négatif tant qu'elle n'y est pas.
    fn vague(&self, p: Vec3) -> f32 {
        let cede = self.chocs[3].max(self.chocs[4]);
        if cede < 0. { -1. } else { (self.n as f32 - cede - RUPTURE - FRACAS) / 60. - p.with_y(0.).distance(self.fracas().with_y(0.)) / VAGUE }
    }
    fn gerbe_d_eau(&mut self, p: Vec3, n: usize, force: f32, taille: f32, graine: u32) {
        let e = [0xeef0e2, 0xb9c4b4, 0x7d9088, 0x2c3c3a].map(|c| crate::effets::srgb(c));
        self.effet(Genre::gerbe(p, e.map(|c| c * 0.5), n, Vec3::Y, force, graine * 31 + 3, 0.7), 0, 90);
        let mut b = Genre::bouffee(p, 6, taille, graine * 17 + 5, 44., 1.8);
        if let Genre::Bouffee { encres, .. } = &mut b {
            *encres = [e[0] * 0.7, e[1] * 0.6, e[2] * 0.5]
        }
        self.effet(b, 0, 90)
    }
    /// Le phare s'annonce avant de balayer la porte ; le SHIFT coupe tout au moment où l'image bascule.
    fn lieu_entendu(&mut self) {
        let p = self.duel.reglage_phare;
        // Le son culmine à trois secondes, quand le faisceau passe au centre de la porte.
        if self.phare > 0. && p.periode > 0 && self.duel.phare % p.periode == p.periode - p.duree / 2 - 180 {
            self.jouer("phare".into(), 1., 0., 1., 0., None)
        }
        if self.bascule.is_some_and(|(_, debut)| debut == self.n) {
            self.jouer("shift".into(), 1., 0., 1., 0., None)
        }
    }
    /// Où tombe le faisceau à cette image de la manche, et sa force : annoncé sur le public, puis il descend et balaie la porte.
    /// Les règles donnent les moments : pendant qu'il balaie, les ombres portent plus loin.
    fn balayer(&self, n: f32) -> Vec4 {
        let p = self.duel.reglage_phare;
        let a = n.rem_euclid(p.periode as f32) - (p.periode - p.duree - p.annonce) as f32;
        if self.phare <= 0. || a < 0. {
            return Vec4::ZERO;
        }
        let cloche = |u: f32| lisse(0., 0.18, u) * lisse(1., 0.82, u);
        let annonce = p.annonce as f32;
        if a < annonce {
            let u = a / annonce;
            Vec4::new(mix(-10., 10., u), 4.3, -7.8, 0.45 * cloche(u))
        } else {
            let u = (a - annonce) / p.duree as f32;
            // Huit mètres par seconde : la porte est traversée en une seconde, au milieu du temps que donnent les règles.
            Vec4::new(mix(21., -21., u), 1.5, -7., cloche(u))
        }
    }
    fn lampe(d: &Donnees) -> (Vec3, f32, f32) {
        d.decor.lieux.first().map_or((Vec3::new(0., 1., 4.6), 0.8, -6.), |l| (l.lampe.position.into(), l.lampe.suit, l.mur.z))
    }
    /// L'expression suit l'état du corps ; les yeux clignent et cherchent l'adversaire.
    fn grimacer(&mut self) {
        for i in 0..2 {
            let (c, b) = (self.duel.c[i], self.duel.c[1 - i]);
            let noms = &self.a[i].p.corps.morphs;
            if noms.is_empty() {
                continue;
            }
            let (mut effort, mut cri, mut douleur, mut victoire) = (0., 0., 0., 0f32);
            match c.etat {
                Etat::Coup => {
                    let k = &self.duel.camps[i].coups[c.coup.unwrap_or(NomCoup::Jab)];
                    let part = lisse(0., k.debut as f32, c.t as f32);
                    if k.fort >= 0.5 { cri = part } else { effort = 0.4 + 0.6 * part }
                }
                Etat::Touche | Etat::Envol | Etat::Couche | Etat::Ko => douleur = 1.,
                Etat::Bloque => effort = 0.8,
                // Un demi-sourire : le geste entier découvre toutes les dents.
                Etat::Victoire => victoire = 0.5,
                Etat::Course | Etat::Dash => effort = 0.5,
                _ => {}
            }
            // Un clignement toutes les deux à quatre secondes, jamais les deux ensemble.
            let cycle = (self.n + i as i32 * 71) % (150 + 60 * ((self.n / 210 + i as i32) % 3));
            let cligne = if cycle < 8 && douleur + cri < 0.1 { 1. - (cycle as f32 - 3.).abs() / 4. } else { 0. };
            let vise = ((b.y - c.y) as f32 / ((b.x - c.x).abs() as f32 + 0.6)).clamp(-1., 1.);
            let respire = 0.5 + 0.5 * (self.n as f32 * 0.07 + i as f32 * 2.).sin();
            let libre = 1. - effort.max(cri).max(douleur).max(victoire);
            // La garde se crispe à mesure que la vie baisse : la rage commence sous 45 %, elle est entière à 20 %.
            let rage = 1. - lisse(0.20, 0.45, (c.vie / self.duel.physique.vie) as f32);
            // Des dents serrées ne s'ouvrent pas pour respirer.
            let souffle = if libre > 0.5 && noms.iter().any(|n| n == "garde") { 0. } else { 0.05 * respire };
            let v = &mut self.visages[i];
            v.avant = v.ici;
            for (k, nom) in noms.iter().enumerate().take(MORPHS) {
                let but: f32 = match nom.as_str() {
                    "calme" => libre,
                    "garde" => libre * (1. - rage),
                    "rage" => libre * rage * (0.9 + 0.1 * respire),
                    "effort" => effort,
                    "cri" => cri,
                    "douleur" => douleur,
                    "victoire" => victoire,
                    "cligne" => cligne,
                    "haut" | "regard_haut" => vise.max(0.),
                    "bas" | "regard_bas" => (-vise).max(0.),
                    "machoire" => souffle + 0.25 * effort,
                    _ => 0.,
                };
                let vite = if nom.starts_with("cligne") || douleur > 0. { 0.8 } else { 0.28 };
                v.ici[k] += (but - v.ici[k]) * vite
            }
        }
    }
    /// Ce que fait chaque bête, d'après les règles : elle suit son combattant, puis bondit à l'endroit qu'elle mord.
    /// Ses gestes ont les mêmes durées que ses ordres ; l'atelier peut changer les règles, l'image se cale alors dessus.
    fn betes(&mut self) {
        let gele = self.duel.gel > 0;
        for i in 0..2 {
            let (c, o) = (self.duel.c[i], self.duel.ombres[i]);
            let bete = self.a[i].p.bete.clone();
            let mut f = Fait_ { geste: "guet", image: None, attaque: false, bond: 0., proie: o.x as f32 };
            let caler = |geste: &str, t: i32, debut: i32| {
                let (t, d) = (t as f32, debut as f32);
                bete.as_ref().and_then(|b| b.geste(geste).elan).map(|(elan, _)| if t < d { t / d * elan } else { elan + t - d })
            };
            match o.etat {
                EtatOmbre::Ordre => {
                    let k = self.duel.ordre_en_cours(i);
                    f.geste = match o.ordre {
                        NomOrdre::Morsure => "morsure",
                        NomOrdre::Propre => "ordre",
                        NomOrdre::Embuscade => "sortie",
                    };
                    f.image = caler(f.geste, o.t, k.debut);
                    f.attaque = true;
                    let (t, d) = (o.t as f32, k.debut as f32);
                    let depart = if o.ordre == NomOrdre::Embuscade { 1. } else { lisse(d - 10., d - 1., t) };
                    f.bond = depart * (1. - lisse(d + 14., d + 28., t));
                    if o.t == k.debut - 2 && !gele {
                        self.arracher_encre(i, f.proie)
                    }
                    // Celle qui traverse le terrain touche du museau, devant elle.
                    if k.court {
                        f.proie += (o.sens * k.largeur) as f32
                    }
                }
                EtatOmbre::Guet => (f.geste, f.bond) = (if o.t < 24 { "coucher" } else { "embuscade" }, lisse(4., 22., o.t as f32)),
                EtatOmbre::Rentre => f.geste = if o.t < 20 { "rentrer" } else { "guet" },
                EtatOmbre::Blessee => f.geste = if o.t < 30 { "blesse" } else { "embuscade" },
                EtatOmbre::Repos if c.etat == Etat::Ko => f.geste = "coucher",
                EtatOmbre::Repos if matches!(c.etat, Etat::Touche | Etat::Envol | Etat::Couche) => f.geste = "blesse",
                // Pendant le SHIFT, elle répète chaque coup de son combattant.
                EtatOmbre::Repos if c.shift > 0 && c.etat == Etat::Coup => {
                    f.geste = "morsure";
                    f.attaque = true;
                    f.image = caler("morsure", c.t, self.duel.camps[i].coups[c.coup.unwrap_or(NomCoup::Jab)].debut + self.duel.reglage_shift.retard)
                }
                _ => {}
            }
            let mut geant = 0.;
            if let Some((_, debut)) = self.engloutit.filter(|e| e.0 == i) {
                // Elle se dresse gueule ouverte derrière le perdant pendant l'arrêt sur image, puis grandit jusqu'à couvrir la porte.
                let a = (self.n - debut) as f32;
                let elan = bete.as_ref().and_then(|b| b.geste("morsure").elan).map_or(10., |e| e.0);
                f = Fait_ { geste: "morsure", image: Some(elan * (0.6 + 0.04 * (a * 0.06).sin())), attaque: true, bond: 0., proie: 0. };
                geant = lisse(0., 16., a) + 1.3 * lisse(26., 90., a);
                let o = &mut self.ombres[i];
                o.cible = [o.cible[1], [self.duel.c[1 - i].x as f32, mix(3.3, 2.75, lisse(26., 90., a)) + 0.06 * (a * 0.05).sin()]]
            }
            self.ombres[i].geant = [self.ombres[i].geant[1], geant];
            // Le perdant d'une mise à mort n'a plus de bête : elle est avalée.
            let avalee = self.engloutit.is_some_and(|e| e.0 != i);
            let crocs = if avalee { 0. } else { self.crocs.map_or(self.duel.crocs[i] as f32, |l| l[i]) };
            let p = self.a[i].p.clone();
            self.ombres[i].tic(&p, f, c.x as f32, c.y as f32, crocs)
        }
    }
    pub fn personnage(&self, i: usize) -> &Arc<Personnage> {
        &self.a[i].p
    }
    pub fn double(&self, i: usize) -> bool {
        self.doubles[i]
    }
    /// Reprend le combat en cours avec de nouveaux réglages : les deux corps restent où ils sont.
    pub fn reprendre(&mut self, d: &Donnees, p: [Arc<Personnage>; 2]) {
        self.a = p.map(Acteur::nouveau);
        let (x, y) = (self.a[0].p.clone(), self.a[1].p.clone());
        self.a[0].viser(&y);
        self.a[1].viser(&x);
        self.duel.physique = d.regles.physique;
        self.duel.serie = d.regles.serie;
        self.duel.reglage_charges = d.regles.charges;
        self.duel.reglage_crocs = d.regles.crocs;
        self.duel.reglage_shift = d.regles.shift;
        self.duel.reglage_rupture = d.regles.rupture;
        self.duel.reglage_phare = d.regles.phare;
        self.duel.camps = [self.a[0].camp(&y), self.a[1].camp(&x)];
        self.regles = Self::mise_en_scene(d);
        self.lampe = Self::lampe(d);
        self.tetes = d.decor.lieux.first().map_or(99., |l| l.mur.tetes);
        self.phare = Self::phare(d);
        self.fragile = Self::fragile(d);
        self.ombres = [Ombre::nouvelle(&x, self.duel.c[0].x as f32), Ombre::nouvelle(&y, self.duel.c[1].x as f32)];
        self.peindre()
    }
    pub fn n(&self) -> i32 {
        self.n
    }
    pub fn pose(&self, i: usize) -> &Pose {
        &self.a[i].pose
    }
    fn annoncer(&mut self, t: &str, duree: i32) {
        self.annonce = Some(Annonce { texte: t.into(), n: self.n, duree })
    }
    fn jouer(&mut self, nom: String, vol: f32, cote: f32, ton: f32, retard: f32, voie: Option<usize>) {
        self.bruits.push(Bruit::Jouer { nom, vol, cote, ton, retard, voie })
    }
    /// Un son simple ; le poids du combattant le rend plus grave ou plus aigu.
    fn bruit(&mut self, nom: &str, cote: f32, qui: Option<usize>) {
        let ton = match qui.map(|i| self.a[i].p.fiche.poids) {
            Some(Poids::Lourd) => 0.86,
            Some(Poids::Vif) => 1.08,
            _ => 1.,
        };
        self.jouer(nom.into(), 1., cote, ton, 0., None)
    }
    /// Le corps touché recule ou se plie dès l'image suivante : l'éclat, encore invisible, revient sur sa peau, là où le coup le touche.
    fn coller_eclat(&mut self) {
        let Some(c) = self.choc.as_mut().filter(|c| c.n + 1 == self.n) else { return };
        let (sens, a) = (self.duel.c[c.par].face as f32, &self.a[1 - c.par]);
        let (pose, r) = (&a.pose, &a.p.corps.r);
        let grand = a.p.corps.taille / 1.75;
        let zones = [(r.tete, 0.08, 0.10), (r.cou, 0., 0.09), (r.dos[2], 0.05, 0.17), (r.dos[0], 0., 0.16), (r.hanches, 0., 0.17)];
        let peau = zones.map(|(os, monte, rayon)| {
            let q = pose.lieu(os);
            ((q.y + monte * grand - c.p.y).abs(), q.x - sens * rayon * grand)
        });
        // Plié en deux, il présente la tête avant la poitrine : la zone la plus proche du coup, parmi celles à sa hauteur.
        let proche = |max: f32| peau.into_iter().filter(|q| q.0 < max).map(|q| q.1).min_by(|a, b| (a * sens).total_cmp(&(b * sens)));
        let Some(x) = proche(0.24) else { return };
        // Il recule seulement : un coup qui effleure garde son éclat au bout du poing.
        let trop = ((c.p.x - x) * sens).clamp(0., 0.45);
        let (d, avant) = (Vec3::X * -trop * sens, c.p);
        c.p += d;
        for e in self.fx.iter_mut().filter(|e| e.n >= self.n) {
            if let Genre::Fourche { p, .. } | Genre::Gerbe { p, .. } = &mut e.genre
                && p.distance(avant) < 0.02
            {
                *p += d
            }
        }
    }
    fn effet(&mut self, genre: Genre, attente: i32, vie: i32) {
        self.fx.push(Effet { n: self.n + attente, vie, genre })
    }

    /// Les entrées se jouent d'abord, l'une puis l'autre ; n'importe quel bouton les passe.
    pub fn entrer(&mut self) {
        self.entree = Some(0);
        self.annonce = None;
        self.bruits.clear();
        self.crocs = Some([0.; 2]);
        self.coupe = true;
        self.peindre();
        self.avant = self.r
    }
    /// Celui qui fait son entrée, et l'image de la sienne.
    pub fn entrant(&self) -> Option<(usize, i32)> {
        let t = self.entree?;
        let premiere = self.duree_entree(0);
        Some(if t < premiere { (0, t) } else { (1, t - premiere) })
    }
    /// Le geste commence quand il bouge : l'attente du début est coupée.
    fn duree_entree(&self, i: usize) -> i32 {
        self.a[i].p.fin_entree as i32 - ATTENTE
    }
    fn avancer_entree(&mut self, cmd: [Commande; 2]) {
        let t = self.entree.unwrap() + 1;
        let passe = t > 12 && cmd.iter().any(|c| c.leger || c.lourd || c.special || c.dash);
        self.calme = [self.n; 2];
        if passe || t >= self.duree_entree(0) + self.duree_entree(1) {
            self.entree = None;
            self.crocs = None;
            self.coupe = true;
            self.fx.clear();
            self.annoncer("MANCHE 1", 54);
            return self.bruit("manche", 0., None);
        }
        self.entree = Some(t);
        let (i, u) = self.entrant().unwrap();
        self.coupe |= u == 0;
        // Son ombre d'homme devient bête pendant qu'il se met en garde.
        self.crocs = Some([0, 1].map(|j| if j == i { 3. * lisse(18., 52., u as f32) } else { 0. }));
        if u == 18 {
            let nom = format!("bete-{}-menace", self.a[i].p.fiche.affiche.bete);
            self.bruit(&nom, 0., None)
        }
        if self.a[i].p.fiche.entree.gants == Some((u + ATTENTE) as f32) {
            let p = {
                let a = &self.a[i];
                let main = |n: &str| a.pose.lieu(a.p.corps.s.os(n).unwrap_or(a.p.corps.r.tete));
                (main("LeftHand") + main("RightHand")) / 2. + Vec3::Z * 0.12
            };
            let e = self.a[i].p.fiche.couleurs.gerbe.map(|c| c.v());
            self.effet(Genre::gerbe(p, e, 34, Vec3::Y, 3.6, 41, 0.8), 0, 50);
            self.trauma = 0.05;
            self.bruit("coup-gant-lourd", 0., Some(i))
        }
    }

    /// Une image des règles : 1/60 de seconde.
    pub fn tic(&mut self, cmd: [Commande; 2]) {
        self.n += 1;
        self.avant = self.r;
        for a in &mut self.a {
            a.avant.copier(&a.pose)
        }
        if self.entree.is_some() {
            self.avancer_entree(cmd)
        } else {
            self.duel.pas(cmd);
            self.reagir()
        }
        self.rompre();
        self.pas_entendus();
        self.lieu_entendu();
        self.betes();
        self.grimacer();
        self.peindre();
        self.coller_eclat();
        if self.annonce.as_ref().is_some_and(|a| self.n - a.n >= a.duree) {
            self.annonce = None
        }
    }

    /// Lance un coup seul contre un adversaire immobile, sans annonce ni attente.
    pub fn essayer(&mut self, i: usize, n: NomCoup) {
        self.annonce = None;
        self.coupe = true;
        self.duel.essayer(i, n);
        self.peindre()
    }

    /// Image du geste montrée par un coup : élan tenu, impact en une image, geste qui traverse, retour.
    fn image_coup(&self, i: usize, c: &Combattant, n: NomCoup) -> f32 {
        let (k, r) = (&self.duel.camps[i].coups[n], self.a[i].p.coups[n as usize].r);
        let v = r.v.unwrap_or(r.fin.min(r.c + 3.));
        let (t, s, gel) = (c.t as f32, k.debut as f32, self.duel.gel);
        let p = if r.p.is_some() { k.pas as f32 } else { 1. };
        if t < s {
            let a = s - p;
            let m = (a * if n == NomCoup::Super { 0.45 } else { 0.5 }).round().max(2.);
            return if t < m {
                r.e * (1. - (1. - t / m).powi(2))
            } else if t < a {
                r.e
            } else if let Some(pas) = r.p {
                mix(r.e, pas, (t - a + 1.) / p)
            } else {
                mix(r.e, r.c, 0.12)
            };
        }
        if c.touche && gel > 0 {
            return r.c + (v - r.c) * 0.4 * lisse(3., self.duel.gel_total as f32, (self.duel.gel_total - gel) as f32);
        }
        let u = t - s;
        let d = if c.touche { (v - r.c) * 0.4 } else { 0. };
        let b = (k.actif + k.retour) as f32;
        let w = (b * 0.4).min((v - r.c - d).max(2.));
        if k.air {
            return r.fin.min(r.c + u * 0.7);
        }
        if u < w { r.c + d + (v - r.c - d) * (u / w) } else { r.fin.min(mix(v, r.fin, ((u - w) / (b - w)).min(1.))) }
    }
    /// Le membre se tend d'un coup à l'impact, reste tendu pendant l'arrêt et la traversée, puis se replie.
    fn tension(&self, i: usize, c: &Combattant, n: NomCoup) -> f32 {
        let k = &self.duel.camps[i].coups[n];
        let u = (c.t - k.debut) as f32;
        if u < 0. {
            return if self.a[i].p.coups[n as usize].jambe.is_some() { lisse(-4., 0., u) } else { 0. };
        }
        let tenu = if n == NomCoup::Super {
            14.
        } else if k.fort > 0.5 {
            8.
        } else {
            4.
        };
        1. - lisse(tenu, tenu + ((k.actif + k.retour) as f32 - tenu - 2.).min(12.), u)
    }

    fn demander<'a>(&mut self, i: usize, p: &'a Personnage) -> Demande<'a> {
        let (c, n, gel) = (self.duel.c[i], self.n, self.duel.gel);
        let (t, y, fige) = (c.t as f32, c.y as f32, gel > 0 && c.t == 0);
        if c.etat != Etat::Libre || c.garde || c.marche != 0. {
            self.calme[i] = n
        }
        let b = |nom: &str, im: f32, fond: i32| {
            let g = p.geste(nom);
            Demande { g, im, sol: true, y, fond, cle: (g as *const Geste as usize, 0), envol: nom == "launch" }
        };
        if gel == 0 {
            self.tient[i] = c.etat == Etat::Coup && c.tenue > 0 && c.tenue != self.charge[i];
            self.charge[i] = c.tenue
        }
        let decalage = |k: i32| ((n + i as i32 * k) % 30) as f32;
        let debut = self.debuts[i];
        let casse = matches!(c.recu, Some(NomCoup::AirPunch | NomCoup::AirKick));
        if let Some((qui, u)) = self.entrant() {
            return b("intro", if qui == i { (u + ATTENTE) as f32 } else if qui > i { p.fin_entree } else { ATTENTE as f32 }, 0);
        }
        // SHIFT : tout s'arrête, et on lui arrache son ombre.
        if let Some((qui, debut)) = self.bascule
            && qui == i
            && y <= 0.
            && (0..31).contains(&(n - debut))
            && !matches!(c.etat, Etat::Touche | Etat::Tenu | Etat::Ko)
        {
            return b("shift", (n - debut) as f32, 2);
        }
        match c.etat {
            // Un cycle de marche fait 16 images et 48 cm : la foulée suit la distance, les pieds ne glissent pas.
            Etat::Libre if c.garde => b("guard", decalage(13), 4),
            Etat::Libre if c.marche != 0. => b(if c.marche > 0. { "walk" } else { "back" }, (c.pas / 0.48 * 16.).rem_euclid(16.) as f32, 5),
            // Il montre la proie à sa bête.
            Etat::Libre if self.duel.ombres[i].etat == EtatOmbre::Ordre && self.duel.ombres[i].t < 13 => b("ordre", self.duel.ombres[i].t as f32, 2),
            Etat::Libre if n - self.poses[i] < 6 => b("jump", 30. + (n - self.poses[i]) as f32, 2),
            Etat::Libre if n - self.basse[i] < 8 => b("crouch_out", (n - self.basse[i]) as f32, 2),
            Etat::Libre => b("garde", ((n - self.calme[i]) as f32).rem_euclid(p.fin_garde), 6),
            Etat::Accroupi => {
                // Il ne redescend pas s'il sort d'un balayage : il est déjà en bas.
                if n - self.basse[i] > 2 {
                    self.descente[i] = n
                }
                self.basse[i] = n;
                let d = n - self.descente[i];
                if c.garde {
                    b("low_guard", decalage(9), 4)
                } else if d < 7 {
                    b("crouch_in", d as f32, 2)
                } else {
                    b("crouch", ((d - 7) % 32) as f32, 2)
                }
            }
            Etat::Appel => b("jump", t * 1.2, 3),
            Etat::Saut if c.garde => Demande { sol: false, ..b("guard", decalage(13), 4) },
            Etat::Saut if c.vrille < 22 => Demande { sol: false, ..b("double_jump", c.vrille as f32 * 19. / 21., 2) },
            Etat::Saut => {
                let s = self.duel.physique.saut / 60.;
                Demande { sol: false, ..b("jump", mix(5., 29., (((s - c.vy) / (2. * s)) as f32).clamp(0., 1.)), 3) }
            }
            Etat::DashAir => Demande { sol: false, ..b("air_dash", (1. + t * 0.86).min(13.), 2) },
            Etat::Dash => b("dash", (t * 1.7 + 1.).min(16.), 2),
            // Les clips de course avancent de 5 m par seconde, quelle que soit la longueur du cycle.
            Etat::Course => b("run", ((c.pas * self.regles.course.foulee) as f32).rem_euclid(p.fin_course), 3),
            Etat::Bond => Demande { sol: false, ..b("backdash", t.min(16.), 2) },
            Etat::Coup => {
                let q = c.coup.unwrap();
                if q == NomCoup::Sweep {
                    self.basse[i] = n
                }
                let k = &self.duel.camps[i].coups[q];
                // Coup lourd tenu : il gronde sur place au lieu de se figer.
                if self.tient[i] && p.corps.gestes.contains_key("kick_tenue") {
                    return b("kick_tenue", (c.tenue % 16) as f32, 2);
                }
                Demande {
                    sol: !k.air,
                    cle: (1 + q as usize, debut),
                    ..b(&p.coups[q as usize].geste, self.image_coup(i, &c, q), if c.t < k.debut { 3 } else { 0 })
                }
            }
            Etat::Geste => {
                let nom = geste_charge(c.geste);
                let [agit, fin] = self.duel.reglage_charges.geste(c.geste).map(|v| v as f32);
                let (g, d) = (p.geste(nom), p.geste(nom).duree());
                let l = g.cle(|l| l == "lâcher" || l == "déclenche").unwrap_or(d * 0.4);
                let im = if t < agit { l * t / agit } else { d.min(l + (t - agit) * (d - l) / (fin - agit)) };
                Demande { sol: c.geste != GesteCharge::LancerAir, ..b(nom, im, 3) }
            }
            Etat::Touche => {
                let k = &self.duel.camps[1 - i].coups[c.recu.unwrap()];
                let bas = n - self.basse[i] < 5;
                if bas {
                    self.basse[i] = n
                }
                let nom = if bas {
                    "hit_low"
                } else if k.reaction == Reaction::Ventre {
                    "hit_ventre"
                } else {
                    "hit_haut"
                };
                Demande { cle: (20, debut), ..b(nom, if fige { 5. } else { (5. + t * (20. / k.etourdi.max(16) as f32)).min(28.) }, 0) }
            }
            Etat::Bloque => {
                // Accroupi, il bloque sans se relever.
                let bas = self.duel.camps[1 - i].coups[c.recu.unwrap()].hauteur == Hauteur::Bas || n - self.basse[i] < 5;
                if bas {
                    self.basse[i] = n
                }
                Demande { cle: (21, debut), ..b(if bas { "block_low" } else { "block" }, if fige { 3. } else { (3. + t * 0.8).min(13.) }, 0) }
            }
            // Touché en l'air par un poing ou un pied : le corps se casse sur le coup avant de repartir sur le dos.
            Etat::Envol if casse && c.ecrase != 2 && y > 0.3 && t < 18. => {
                let im = if fige { 2. + 3. * lisse(0., 4., (self.duel.gel_total - gel) as f32) } else { (5. + t * 0.8).min(19.) };
                Demande { sol: false, cle: (23, debut), envol: true, ..b("air_hit", im, if c.t > 0 { 0 } else { 2 }) }
            }
            Etat::Envol => {
                let v = c.vy as f32;
                let arret = lisse(0., 6., (self.duel.gel_total - gel) as f32);
                let im = if c.ecrase == 2 {
                    // Rebond après le marteau : il reste sur le dos et décolle à peine.
                    27. - 6. * (std::f32::consts::PI * ((0.087 - v) / 0.174).clamp(0., 1.)).sin()
                } else if fige {
                    if c.envols > 1 { 9. } else { 4. + 2. * lisse(0., 4., (self.duel.gel_total - gel) as f32) }
                } else if v > 0.05 {
                    mix(12., 5., ((v - 0.05) / 0.08).min(1.))
                } else if v > -0.06 {
                    mix(17., 12., (v + 0.06) / 0.11)
                } else {
                    mix(17., 26., ((-v - 0.06) / 0.08).min(1.))
                };
                let leve = if fige && c.recu == Some(NomCoup::Uppercut) && c.ecrase != 2 { 0.16 * arret } else { 0. };
                Demande { sol: false, y: y + leve, cle: (22, 0), ..b("launch", im, if casse && c.ecrase != 2 && self.dernier[i] == Etat::Envol { 6 } else { 2 }) }
            }
            Etat::Couche => Demande { sol: false, y: 0., ..b("launch", (27. + t * 1.25).min(52.), 0) },
            // Il se relève en roulant quand il tient l'arrière.
            Etat::Releve => b(if c.roule * c.face < 0. && p.corps.gestes.contains_key("roulade_arriere") { "roulade_arriere" } else { "rise" }, (t * 26. / self.duel.physique.releve as f32).min(26.), 2),
            Etat::Ko if fige && !matches!(self.dernier[i], Etat::Envol | Etat::Tenu) => {
                let ventre = c.recu.is_some_and(|r| self.duel.camps[1 - i].coups[r].reaction == Reaction::Ventre);
                b(if ventre { "hit_ventre" } else { "hit_haut" }, 5., 0)
            }
            Etat::Ko if matches!(self.duel.phase, Phase::Ko | Phase::Victoire | Phase::Fini) => {
                if matches!(self.dernier[i], Etat::Envol | Etat::Couche | Etat::Tenu) {
                    Demande { sol: false, y: 0., ..b("launch", (27. + t).min(52.), 0) }
                } else {
                    b("ko", t.min(p.fin_ko), 2)
                }
            }
            Etat::Ko => b("ko", p.fin_ko, 2),
            Etat::Esquive => b("esquive", t.min(24.), 2),
            Etat::Prise => b("prise", t.min(32.), 2),
            Etat::Tient => b(if c.dos { "prise_dos" } else { "prise_tient" }, t.min(34.), 2),
            Etat::Tenu => b(if self.duel.c[1 - i].dos { "prise_dos_subi" } else { "prise_subi" }, t.min(34.), 2),
            Etat::Echappe => b("echappee", t.min(18.), 2),
            Etat::Rupture => b("rupture", (t - 1.).clamp(0., 24.), 2),
            Etat::Permute => Demande { sol: y <= 0., ..b("volte", t.min(12.), 0) },
            Etat::Victoire => b("win", if c.t < 110 { t } else { (40 + (c.t - 40) % 70) as f32 }, 12),
        }
    }

    fn cote(&self, x: f64) -> f32 {
        (x as f32 - self.cam[0]) / 4.
    }
    /// Traduit ce qui vient d'arriver en éclats, traces, poussière et sons.
    fn reagir(&mut self) {
        let faits = std::mem::take(&mut self.duel.faits);
        // Le geste d'une prise pose le corps au sol un peu avant que les règles ne l'y comptent.
        let sol = |i: usize| {
            let c = self.duel.c[1 - i];
            c.etat == Etat::Tient && c.t == chute_de_prise(c.dos) && self.n - self.jete[i] > 12
        };
        let tombe = [0, 1].into_iter().find(|&i| sol(i));
        if let Some(i) = tombe {
            self.jete[i] = self.n
        }
        for f in faits.iter().chain(tombe.map(Fait::Chute).iter()) {
            self.graine += 1;
            let g = self.graine;
            let gf = g as f32;
            let n = self.n;
            // Encres de celui qui est nommé, et de son adversaire.
            let encres = |s: &Self, i: usize| normale(&s.a[i].p.fiche.couleurs.gerbe);
            let sol = Vec3::new(0., 1., 0.0001);
            match *f {
                Fait::Elan { par, coup } => {
                    self.debuts[par] = n;
                    let k = self.duel.camps[par].coups[coup].clone();
                    let c = self.cote(self.duel.c[par].x);
                    self.son_elan(par, coup, k.fort, k.debut - self.duel.c[par].t, c)
                }
                Fait::Impact { par, coup, bloque, ko } => self.impact(par, coup, bloque, ko, g),
                Fait::Combat => {
                    self.annoncer("COMBAT !", 24);
                    self.bruit("combat", 0., None)
                }
                Fait::Manche => {
                    self.chocs = [-1e6; 5];
                    self.annoncer(&format!("MANCHE {}", self.duel.manche), 44);
                    self.bruit("manche", 0., None);
                    self.coupe = true;
                    self.choc = None;
                    self.bascule = None;
                    self.reflux = None;
                    self.engloutit = None
                }
                Fait::Temps => {
                    self.annoncer("TEMPS ÉCOULÉ", 110);
                    self.bruit("temps", 0., None)
                }
                Fait::Lancer { par, x, y } => {
                    let p = Vec3::new(x as f32, y as f32, 0.15);
                    let sens = Vec3::new(self.duel.c[par].face as f32 * 0.6, 0.5, 0.);
                    self.effet(Genre::gerbe(p, self.regles.charges.feu.map(|c| c.v()), 8, sens, 2., g, 0.5), 0, 70);
                    let cote = self.cote(self.duel.c[par].x);
                    for s in ["allume-poing", "souffle-poing-moyen"] {
                        self.bruit(s, cote, None)
                    }
                }
                Fait::Pose { x, .. } => {
                    self.effet(Genre::bouffee(Vec3::new(x as f32, 0., 0.1), 4, 0.14, g, 20., 1.), 0, 70);
                    self.bruit("reception", self.cote(x), None)
                }
                Fait::Eteinte { x, y } => self.effet(Genre::bouffee(Vec3::new(x as f32, y as f32, 0.15), 5, 0.16, g, 24., 1.), 0, 70),
                Fait::Renvoi { par, x, y } => {
                    let lame = self.a[par].p.fiche.couleurs.lame.map(|c| c.v());
                    let p = Vec3::new(x as f32, y as f32, 0.2);
                    self.effet(Genre::fourche(p, 1.1, std::f32::consts::FRAC_PI_2, &self.regles.lames["franche"], 9., lame), 0, 20);
                    self.bruit("coup-poing-moyen", self.cote(x), None)
                }
                Fait::Souffle { par, x, y, boum, touche, bloque, ko } => self.souffler(par, [x as f32, y as f32], [boum, touche, bloque, ko], g),
                Fait::Morsure { par, x, y, bloque, ko, .. } => {
                    self.debuts[1 - par] = n;
                    let p = Vec3::new(self.duel.c[1 - par].x as f32, y as f32 + 1.05, 0.35);
                    let (cote, crocs) = (self.cote(x), self.duel.crocs[par] as f32);
                    self.mordre(par, p, if bloque { 0.42 } else { 0.62 + 0.07 * crocs }, bloque, g);
                    self.choc = Some(Choc { n, p, fort: if bloque { 0.2 } else { 0.7 }, par, bloque, attente: 0 });
                    if bloque {
                        self.bruits.push(Bruit::Taire(par));
                        self.jouer(format!("garde-{}-lourde", self.matiere(par)), 1., cote, 1., 0., None)
                    }
                    if ko {
                        self.chocs[2] = n as f32;
                        self.annoncer("K.O.", 110);
                        self.bruit("ko", 0., None)
                    }
                }
                Fait::Echo { par, bloque, ko } => {
                    let (x, y) = (self.duel.c[1 - par].x as f32, self.duel.c[1 - par].y as f32);
                    self.souffler(par, [x, y + 1.1], [false, true, bloque, ko], g)
                }
                Fait::Projection(par) => {
                    self.debuts[1 - par] = n;
                    if self.duel.c[1 - par].etat == Etat::Ko {
                        self.annoncer("K.O.", 110);
                        self.bruit("ko", 0., None)
                    }
                }
                Fait::Shift(i) => self.bascule = Some((i, n)),
                Fait::FinShift(i) => {
                    if self.bascule.is_some_and(|b| b.0 == i) {
                        self.bascule = None;
                        self.reflux = Some((i, n))
                    }
                }
                Fait::Rupture(i) | Fait::Permutation { par: i, .. } | Fait::Volte(i) | Fait::Blindage(i) | Fait::Blessure { par: i, .. } => {
                    let c = self.duel.c[i];
                    let p = Vec3::new(c.x as f32, c.y as f32 + 1., 0.);
                    let e = encres(self, i);
                    self.effet(Genre::onde(p, e, 0.15, 0.95, 18., Vec3::new(0., 0.2, 1.), 8., 0.12), 0, 30);
                    self.effet(Genre::gerbe(p, e, 14, Vec3::Y, 2.4, g, 1.), 0, 60);
                    self.bruit("double-saut", self.cote(c.x), None)
                }
                Fait::Choc => self.bruit("garde-metal-lourde", 0., None),
                Fait::Croc { .. }
                | Fait::Refus(_)
                | Fait::Contre(_)
                | Fait::Punition(_)
                | Fait::FrappeJuste(_)
                | Fait::GardeJuste(_)
                | Fait::GardeBrisee(_)
                | Fait::Esquive(_)
                | Fait::Saisie(_)
                | Fait::Echappee
                | Fait::Riposte(_)
                | Fait::Guet(_)
                | Fait::Ordre { .. }
                | Fait::Manquee { .. }
                | Fait::FinPhare
                | Fait::Rentree(_)
                | Fait::PhareAnnonce
                | Fait::Phare => {}
                Fait::Fin(par) => self.bruit(if par == 0 { "gagne" } else { "perdu" }, 0., None),
                Fait::GrosPlan(i)
                | Fait::Dash(i)
                | Fait::Bond(i)
                | Fait::Saut(i)
                | Fait::SuperSaut(i)
                | Fait::DoubleSaut(i)
                | Fait::DashAir(i)
                | Fait::Reception(i)
                | Fait::Chute(i)
                | Fait::Releve(i)
                | Fait::Marteau(i)
                | Fait::Mur(i)
                | Fait::Reprise(i) => {
                    let m = self.duel.c[i];
                    let (x, y, face, cote) = (m.x as f32, m.y as f32, m.face as f32, self.cote(m.x));
                    let v = Vec3::new;
                    let mut nom = "";
                    match *f {
                        Fait::Saut(_) => nom = "saut",
                        Fait::Releve(_) => nom = "releve",
                        Fait::Dash(_) | Fait::Bond(_) => {
                            let s = if matches!(f, Fait::Dash(_)) { 1. } else { -1. };
                            nom = if s > 0. { "dash" } else { "bond" };
                            self.effet(Genre::Biseau { p: v(x - 0.5 * s * face, 0., 0.2), sens: face * s, long: 1.5, graine: gf, vie: 18. }, 2, 70)
                        }
                        Fait::Reception(_) => {
                            nom = "reception";
                            self.poses[i] = n;
                            self.effet(Genre::bouffee(v(x, 0., 0.15), 4, 0.18, g, 22., 1.), 0, 70)
                        }
                        Fait::SuperSaut(_) => {
                            nom = "super-saut";
                            self.effet(Genre::bouffee(v(x, 0., 0.15), 9, 0.3, g, 30., 1.9), 0, 70);
                            self.effet(Genre::onde(v(x, 0.04, 0.), leger(), 0.2, 1.5, 18., sol, 8., 0.10), 0, 24)
                        }
                        Fait::DoubleSaut(_) | Fait::Reprise(_) => {
                            nom = if matches!(f, Fait::DoubleSaut(_)) { "double-saut" } else { "reprise" };
                            let sens = v(-0.25 * signe(m.vx as f32), 1., 0.35);
                            self.effet(Genre::onde(v(x, y + 0.1, 0.1), leger(), 0.12, 0.95, 16., sens, 8., 0.10), 0, 22)
                        }
                        Fait::DashAir(_) => {
                            nom = "dash-air";
                            let p = v(x - 0.25 * m.sens_air as f32, y + 0.95, 0.05);
                            self.effet(Genre::onde(p, leger(), 0.15, 1.05, 15., v(1., 0.05, 0.35), 8., 0.11), 0, 22)
                        }
                        Fait::Mur(_) => {
                            nom = "mur";
                            let (s, e) = (signe(x), encres(self, 1 - i));
                            self.effet(Genre::onde(v(x + 0.2 * s, y + 0.9, 0.), e, 0.2, 1.8, 22., v(1., 0., 0.3), 9., 0.12), 0, 30);
                            self.effet(Genre::gerbe(v(x + 0.2 * s, y + 0.9, 0.1), e, 30, v(-s, 0.4, 0.), 4., g, 1.), 0, 70);
                            self.trauma = self.trauma.max(0.05)
                        }
                        // Jeté : le son suit déjà le geste (son.rs), et la poussière ne monte qu'une fois.
                        Fait::Chute(_) if self.n - self.jete[i] <= 12 && tombe != Some(i) => nom = "chute",
                        Fait::Chute(_) => {
                            nom = if tombe == Some(i) { "" } else { "chute" };
                            self.chocs[0] = self.n as f32;
                            self.effet(Genre::bouffee(v(x, 0., 0.2), 9, 0.34, g, 34., 1.5), 0, 70);
                            self.effet(Genre::Biseau { p: v(x - 0.5 * face, 0., 0.25), sens: 1., long: 1.7, graine: gf, vie: 22. }, 0, 70);
                            self.trauma = self.trauma.max(0.03)
                        }
                        Fait::Marteau(_) => {
                            let e = encres(self, 1 - i);
                            self.effet(Genre::onde(v(x, 0.04, 0.), e, 0.3, 2.6, 26., sol, 9., 0.12), 0, 34);
                            self.effet(Genre::bouffee(v(x, 0., 0.25), 14, 0.5, g, 44., 2.4), 0, 70);
                            self.effet(Genre::gerbe(v(x, 0.1, 0.1), e, 60, v(-0.2 * face, 1., 0.), 5., g, 1.), 0, 70);
                            self.effet(Genre::Biseau { p: v(x + 0.8 * face, 0., 0.25), sens: -face, long: 2.4, graine: gf, vie: 24. }, 0, 70);
                            self.trauma = self.trauma.max(0.07);
                            self.bruit("marteau", cote, None)
                        }
                        Fait::GrosPlan(_) => {
                            self.effet(Genre::onde(v(x, 0.04, 0.), encres(self, i), 0.3, 1.9, 24., sol, 8., 0.12), 0, 30);
                            self.effet(Genre::bouffee(v(x, 0., 0.1), 9, 0.3, g, 34., 1.6), 0, 70);
                            self.jouer(format!("charge-{}", self.matiere(i)), 1., cote * 0.5, 1., 0., Some(i))
                        }
                        _ => {}
                    }
                    if !nom.is_empty() {
                        self.bruit(nom, cote, Some(i))
                    }
                }
            }
        }
        self.duel.faits = faits;
        for i in 0..2 {
            if self.duel.c[i].etat != Etat::Ko {
                self.dernier[i] = self.duel.c[i].etat
            }
        }
    }
    fn matiere(&self, i: usize) -> &'static str {
        match self.a[i].p.fiche.matiere {
            Matiere::Poing => "poing",
            Matiere::Gant => "gant",
            Matiere::Toile => "toile",
            Matiere::Glace => "glace",
            Matiere::Metal => "metal",
        }
    }
    /// L'air siffle juste avant l'instant de l'impact ; un élan plus court que le sifflement le prend en route.
    fn son_elan(&mut self, i: usize, n: NomCoup, fort: f64, debut: i32, cote: f32) {
        self.bruits.push(Bruit::Taire(i));
        let m = self.matiere(i);
        if n == NomCoup::Percee {
            self.jouer(format!("allume-{m}"), 1., cote, 1., 0., None)
        }
        // Le grand spécial passe par sa montée.
        if n != NomCoup::Super {
            let (e, passage) = if n == NomCoup::Percee { ("special", 0.21) } else { force(fort, [("leger", 0.065), ("moyen", 0.10), ("lourd", 0.15)]) };
            self.jouer(format!("souffle-{m}-{e}"), 1., cote, 1., debut as f32 / 60. - passage - 0.012, Some(i))
        }
    }
    fn impact(&mut self, par: usize, coup: NomCoup, bloque: bool, ko: bool, g: u32) {
        let n = self.n;
        let k = self.duel.camps[par].coups[coup].clone();
        let (m, a) = (self.duel.c[par], self.duel.c[1 - par]);
        let (x, face, fort) = (m.x as f32, m.face as f32, k.fort as f32);
        self.debuts[1 - par] = n;
        // Un contre lourd repousse aussi la bête de celui qui le prend ; son ressort la ramène.
        if coup == NomCoup::ContreLourd && !bloque {
            self.ombres[1 - par].v += face * 0.38
        }
        let tete = self.a[1 - par].pose.lieu(self.a[1 - par].p.corps.r.tete).y;
        // Pose exacte de l'impact : c'est elle qui donne le point touché et la trace.
        let acteur = &mut self.a[par];
        let qui = acteur.p.clone();
        let u = &qui.coups[coup as usize];
        qui.poser_coup(&mut acteur.brouillon, &acteur.allonges, coup, u.r.c, !k.air, 1.);
        acteur.brouillon.caler(x, m.y as f32, face, 82.);
        acteur.brouillon.basculer(&qui.corps, u.bascule, face);
        let (bout, o) = (acteur.brouillon.lieu(u.m.bout), acteur.brouillon.lieu(u.m.haut));
        let mut p = bout;
        let ang = if face > 0. { u.angle } else { std::f32::consts::PI - u.angle };
        let sens = Vec3::new(ang.cos(), ang.sin(), 0.);
        if matches!(coup, NomCoup::Super | NomCoup::Percee) {
            p.y = p.y.max(1.)
        } else if coup != NomCoup::Uppercut && a.y <= 0. && !k.air {
            // Un grand face à un petit : l'éclat reste à hauteur du corps touché.
            p.y = p.y.min(tete + 0.04)
        }
        p += sens * 0.10;
        p.z += 0.15;
        let c: &Couleurs = &qui.fiche.couleurs;
        let (gerbe, lame, arc) = (normale(&c.gerbe), c.lame.map(|c| c.v()), c.arc.map(|c| c.v()));
        let attente = if bloque { 1 } else { u.attente };
        let (gf, cote, matiere) = (g as f32, self.cote(a.x), self.matiere(par));
        let v = Vec3::new;
        if bloque {
            let lames = &self.regles.lames["legere"];
            let e = Genre::fourche(p, 0.55 + fort * 0.35, ang, lames, 8., gardee());
            self.effet(e, attente, 20);
            self.effet(Genre::gerbe(p, leger(), 5, sens, 2., g, 0.35), attente, 40);
            self.bruits.push(Bruit::Taire(par));
            self.jouer(format!("garde-{matiere}-{}", if fort >= 0.7 { "lourde" } else { "legere" }), 1., cote, 1., 0., None)
        } else {
            let vie = if fort >= 1. {
                14.
            } else if fort > 0.5 {
                11.
            } else {
                9.
            };
            // Un seul éclat, devant le corps : sa taille (mise_en_scene.toml) dit le poids du coup.
            self.effet(Genre::fourche(p, u.taille, ang, &u.lames, vie, lame), attente, 24);
            self.effet(Genre::gerbe(p, gerbe, (4. + fort * 12.).round() as usize, sens, 1.4 + fort * 1.8, g * 17 + 5, 0.35), attente, 60);
            if fort > 0.5 {
                self.effet(Genre::Biseau { p: v(x - 0.75 * face, 0., 0.25), sens: face, long: 1.7, graine: gf, vie: 20. }, 0, 70)
            }
            if fort >= 1. {
                self.effet(Genre::bouffee(v(a.x as f32, 0., 0.15), 6, 0.26, g, 30., 1.), attente, 70)
            }
            self.bruits.extend([Bruit::Taire(0), Bruit::Taire(1)]);
            let f = match coup {
                NomCoup::Super => "super",
                NomCoup::Percee => "special",
                _ => force(k.fort, [("leger", 0.), ("moyen", 0.), ("lourd", 0.)]).0,
            };
            // Une série monte à peine : on entend qu'elle continue.
            let ton = if f == "super" { 1. } else { 1. + (0.012 * (m.combo - 1) as f32).min(0.10) };
            self.jouer(format!("coup-{matiere}-{f}"), 1., cote, ton, 0., None);
            if f == "super" {
                self.jouer(format!("explosion-{matiere}"), 0.9, 0., 1., k.gel as f32 / 60., None)
            }
        }
        if let Some((ouverture, axe, part)) = u.trace {
            let mut axe = axe.normalize();
            if face < 0. {
                axe = v(axe.x, -axe.y, -axe.z)
            }
            let b = bout - o;
            let chemin: [Vec3; 15] =
                std::array::from_fn(|i| Quat::from_axis_angle(axe, -ouverture.to_radians() * (1. - i as f32 / 14.)) * b + o);
            self.effet(Genre::croissant(&chemin, o, part, (k.gel - 2) as f32, 8., gf, arc), 0, k.gel + 14)
        }
        if coup == NomCoup::Super && !bloque {
            let a0 = if k.marteau { -1.1 } else { 0.05 };
            let grande = &self.regles.lames["grande"];
            let e = Genre::fourche(v(p.x, 1.1, 0.05), 2.8, if face > 0. { a0 } else { std::f32::consts::PI - a0 }, grande, 12., lame);
            // Au K.O., la bête prend toute la place : pas de second éclat devant elle.
            if !ko {
                self.effet(e, k.gel, 24)
            }
            let sens = if k.marteau { v(0.3 * face, 1., 0.) } else { v(face, 0.1, 0.) };
            self.effet(Genre::gerbe(v(p.x, 1.1, p.z), gerbe, 110, sens, 7., g, 1.), k.gel, 70);
            if !k.marteau {
                self.effet(Genre::bouffee(v(p.x + 0.5 * face, 0., 0.2), 12, 0.42, g, 46., 2.6), k.gel + 1, 70);
                self.effet(Genre::bouffee(v(p.x + 1.9 * face, 0., 0.1), 10, 0.46, g + 1, 46., 2.2), k.gel + 4, 70)
            }
        }
        if coup == NomCoup::Super && ko {
            self.engloutit = Some((par, n));
            if self.bascule.take().is_some_and(|b| b.0 == par) {
                self.reflux = Some((par, n))
            }
        }
        self.choc = Some(Choc { n, p, fort: if bloque { fort * 0.3 } else { fort }, par, bloque, attente });
        if fort >= 0.6 && !bloque {
            self.chocs[1] = n as f32
        }
        if ko {
            self.chocs[2] = n as f32;
            self.annoncer("K.O.", 110);
            self.bruit("ko", 0., None)
        }
    }
    /// Deux images avant la morsure, la gueule se décolle du mur, à la place de la tête de la bête, et file vers la victime en tirant l'encre derrière elle.
    fn arracher_encre(&mut self, i: usize, proie: f32) {
        let sens = signe(proie - self.duel.c[i].x as f32);
        let vers = Vec3::new(proie, self.duel.c[1 - i].y as f32 + 1.05, 0.25);
        // Sa tête est peinte sur le mur : on la prend au même endroit de l'image, juste derrière les corps.
        let cam = Camera::viser(self.aspect, self.regles.camera.ouverture, self.r.cam, 0.).p;
        let mur = Vec3::new(proie + (proie - cam.x) * 0.9 - 2.4 * sens, 2.9, self.lampe.2);
        let de = cam + (mur - cam) * ((cam.z + 0.8) / (cam.z - mur.z));
        let encres = self.a[i].p.fiche.couleurs.lame.map(|c| c.v());
        let graine = (self.n % 97) as f32;
        let taille = 0.62 + 0.07 * self.duel.crocs[i] as f32;
        // La traînée tient à la gueule : une forme par image, de plus en plus mince, sans rien laisser derrière elle.
        for (q, k) in [0.25, 0.7, 1.].into_iter().enumerate() {
            let p = de.lerp(vers, k);
            let gueule = taille * (0.5 + 0.4 * k);
            let nuque = p - Vec3::new(gueule * 1.1 * sens, 0., 0.8 * gueule);
            self.effet(Genre::Jet { de: de.lerp(nuque, 0.3 * q as f32), vers: nuque, large: 0.42 - 0.15 * q as f32, graine, vie: 30., encre: encres[0] }, q as i32, 0);
            if q < 2 {
                self.effet(Genre::Machoire { p, taille: gueule, sens, angle: -0.3 * sens, graine, vie: 26., encres }, q as i32, 0)
            }
        }
    }
    /// La gueule de la bête claque sur la victime : de l'encre et des traces de crocs, jamais l'étoile d'un coup.
    fn mordre(&mut self, par: usize, p: Vec3, taille: f32, bloque: bool, g: u32) {
        let c = &self.a[par].p.fiche.couleurs;
        let encres = if bloque { gardee() } else { c.lame.map(|c| c.v()) };
        // Elle mord du côté de son combattant, un peu de haut.
        let sens = signe((self.duel.c[1 - par].x - self.duel.c[par].x) as f32);
        self.effet(Genre::Machoire { p, taille, sens, angle: -0.2 * sens, graine: (g % 97) as f32, vie: 26., encres }, 0, 28)
    }
    /// Une charge touche au passage ou explose. Renvoyée, elle garde ses couleurs : ce n'est pas le feu de celui qui la renvoie.
    fn souffler(&mut self, par: usize, [x, y]: [f32; 2], [boum, touche, bloque, ko]: [bool; 4], g: u32) {
        let v = Vec3::new;
        let r = self.regles.charges;
        let (feu, lame) = (r.feu.map(|c| c.v()), r.lame.map(|c| c.v()));
        let p = v(x, y.max(0.25), 0.2);
        let cote = self.cote(x as f64);
        if touche {
            self.debuts[1 - par] = self.n
        }
        if boum {
            self.effet(Genre::Boule { p: p + Vec3::Y * 0.35, taille: 1.2, vie: 26., graine: g as f32, encres: feu, fumee: r.fumee.v() }, 0, 28);
            self.effet(Genre::fourche(p + Vec3::Y * 0.4, 2.3, std::f32::consts::FRAC_PI_2, &self.regles.lames["grande"], 10., lame), 0, 18);
            self.effet(Genre::gerbe(p + Vec3::Y * 0.2, feu, 46, Vec3::Y, 5.5, g, 1.2), 0, 60);
            if y < 0.6 {
                self.effet(Genre::onde(v(x, 0.04, 0.), feu, 0.3, 2.3, 24., v(0., 1., 0.0001), 9., 0.12), 0, 30);
                let mut b = Genre::bouffee(v(x, 0., 0.25), 11, 0.42, g, 44., 2.2);
                if let Genre::Bouffee { encres, .. } = &mut b {
                    *encres = r.poussiere.map(|c| c.v())
                }
                self.effet(b, 2, 70)
            }
            self.trauma = self.trauma.max(0.07);
            self.jouer("explosion-poing".into(), 0.8, cote, 1., 0., None)
        } else if touche {
            let sens = v(-signe(self.duel.c[1 - par].x as f32 - x) * 0.3, 0.6, 0.);
            let angle = if par == 0 { 0.1 } else { std::f32::consts::PI - 0.1 };
            self.effet(Genre::fourche(p, 0.8, angle, &self.regles.lames["legere"], 9., lame), 1, 20);
            self.effet(Genre::gerbe(p, feu, 12, sens, 2.4, g, 0.7), 0, 70);
            self.bruit("coup-poing-leger", cote, None)
        }
        if bloque {
            self.bruits.push(Bruit::Taire(par));
            self.jouer(format!("garde-{}-{}", self.matiere(par), if boum { "lourde" } else { "legere" }), 1., cote, 1., 0., None)
        }
        if touche {
            let fort = if boum { 0.95 } else { 0.3 } * if bloque { 0.4 } else { 1. };
            self.choc = Some(Choc { n: self.n, p, fort, par, bloque, attente: 1 });
            if boum && !bloque {
                self.chocs[1] = self.n as f32
            }
        }
        if ko {
            self.chocs[2] = self.n as f32;
            self.annoncer("K.O.", 110);
            self.bruit("ko", 0., None)
        }
    }
    /// Où se voit la charge d'un combattant : dans sa main avant le lancer, puis en vol ou au sol.
    fn grenade(&self, i: usize) -> Option<Grenade> {
        let (r, c) = (&self.duel.reglage_charges, &self.duel.c[i]);
        let taille = self.regles.charges.taille;
        if let Some(k) = self.duel.charges.iter().find(|k| k.par == i) {
            let p = Vec3::new(k.x as f32, k.y as f32 + 0.03, 0.12);
            let tour = if k.sol { 0.35 } else { -k.t as f32 * 0.32 * if k.vx < 0. { -1. } else { 1. } };
            let reste = k.sol.then_some(if k.feu > 0 { k.feu } else { r.meche - k.t });
            return Some(Grenade { p, tour, reste, taille });
        }
        if c.etat != Etat::Geste || c.geste == GesteCharge::Declencher || c.t >= r.geste(c.geste)[0] {
            return None;
        }
        let a = &self.a[i];
        let p = a.pose.lieu(a.p.corps.s.os("RightHandMiddle1")?) + Vec3::new(0., 0.05, 0.06);
        Some(Grenade { p, tour: -0.4 * c.face as f32, reste: None, taille: taille * 0.92 })
    }
    /// Les pas suivent la distance parcourue, comme les pieds.
    fn pas_entendus(&mut self) {
        for i in 0..2 {
            let c = self.duel.c[i];
            let cours = c.etat == Etat::Course;
            let marche = c.etat == Etat::Libre && c.marche != 0.;
            let k = if cours {
                (c.pas / (self.a[i].p.fin_course as f64 / (2. * self.regles.course.foulee))).floor() as i32
            } else if marche {
                (c.pas / 0.24 + 0.5).floor() as i32
            } else {
                0
            };
            if (cours || marche) && k > self.foulee[i] {
                let poids = match self.a[i].p.fiche.poids {
                    Poids::Vif => "vif",
                    Poids::Normal => "normal",
                    Poids::Lourd => "lourd",
                };
                self.jouer(format!("{}-{poids}", if cours { "course" } else { "pas" }), 1., self.cote(c.x), 1., 0., None)
            }
            if cours && k != self.foulee[i] && self.duel.gel == 0 {
                let p = Vec3::new((c.x - 0.12 * c.face) as f32, 0., 0.12);
                self.effet(Genre::bouffee(p, 3, 0.13, (k * 7 + i as i32) as u32, 20., 1.), 0, 24)
            }
            self.foulee[i] = k;
            let plein = self.duel.a_crocs(i, self.duel.reglage_crocs.shift);
            if plein && !self.pleine[i] && self.duel.phase == Phase::Combat && !self.duel.entrainement {
                self.jouer("jauge".into(), if i == 1 { 0.45 } else { 1. }, 0., 1., 0., None)
            }
            self.pleine[i] = plein
        }
    }

    fn peindre(&mut self) {
        let n = self.n;
        let (gel, gel_total) = (self.duel.gel, self.duel.gel_total);
        let (plan, q) = (self.duel.plan > 0, self.duel.auteur);
        let gros_plan = self.duel.physique.gros_plan as f32;
        let ap0 = gros_plan - self.duel.plan as f32;
        let mut r = Reglage { barres: if plan { 0. } else { 1. }, ..Default::default() };
        let vague = (self.fracas(), self.vague(Vec3::X * self.duel.c[self.perdant].x as f32));
        for i in 0..2 {
            let c = self.duel.c[i];
            let p = self.a[i].p.clone();
            if self.coupe {
                self.a[i].cle = (0, 0)
            }
            let d = self.demander(i, &p);
            let tension = c.coup.filter(|_| c.etat == Etat::Coup).map(|q| (q, self.tension(i, &c, q)));
            let a = &mut self.a[i];
            a.net = false;
            if d.cle != a.cle {
                a.de.copy_from_slice(&a.pose.q);
                a.fond = d.fond;
                if a.cle == (0, 0) {
                    a.tissus.figer();
                    a.fond = 0
                }
                a.net = a.fond == 0;
                a.cle = d.cle;
                a.depuis = n
            }
            match tension {
                Some((q, k)) => p.poser_coup(&mut a.pose, &a.allonges, q, d.im, d.sol, k),
                None => a.pose.poser(&p.corps, d.g, d.im, d.sol),
            }
            let age = n - a.depuis + 1;
            if age < a.fond {
                a.pose.fondre(&p.corps, &a.de, age as f32 / a.fond as f32)
            }
            let face = c.face as f32;
            let angle = if plan && i == q {
                mix(22., 34., lisse(0., gros_plan, ap0))
            } else if c.etat == Etat::Coup {
                82.
            } else {
                80.
            };
            // Prise vers l'arrière : ils tournent d'un demi-tour autour de leur milieu, celui qui est tenu passe devant.
            // `quart` va de 0 à 1 jusqu'au profil, où les règles les retournent, puis revient.
            let (tient, sens) = if c.etat == Etat::Tenu { (1 - i, 1.) } else { (i, -1.) };
            let tour = if matches!(c.etat, Etat::Tient | Etat::Tenu) && self.duel.c[tient].dos { lisse(0., DEMI_TOUR as f32, c.t as f32) } else { 0. };
            let quart = 1. - (1. - 2. * tour).abs();
            let angle = angle + if sens > 0. { 100. } else { -80. } * quart;
            let mut x = c.x as f32;
            // Pendant l'arrêt, le corps touché vibre et glisse un peu sous le coup.
            if let Some(h) = &self.choc
                && h.par != i
                && gel > 0
                && c.t == 0
            {
                let e = (gel_total - gel) as f32;
                let total = gel_total as f32;
                x += self.duel.c[h.par].face as f32
                    * (0.08 * (0.4 + h.fort).min(1.) * lisse(0., total, e) + if (gel_total - gel) % 2 != 0 { 0.012 } else { -0.012 } * h.fort * (1. - e / total))
            }
            let y = if d.sol || !d.envol { d.y } else { d.y.max(0.) };
            a.pose.caler(x, y, face, angle);
            a.pose.racine.p.z += sens * 0.5 * self.duel.camps[tient].saisie as f32 * (tour * std::f32::consts::PI).sin();
            // La vague de la porte rompue pousse le corps du perdant d'une main, puis le berce.
            if i == self.perdant && vague.1 > 0. {
                let (o, u) = (Vec3::new(x, 0., 0.) - vague.0, vague.1);
                a.pose.racine.p += o.with_y(0.).normalize_or_zero() * (0.17 * (1. - (-u * 2.6).exp()) + 0.035 * (u * 3.6).sin() * (-u * 0.7).exp()) + Vec3::Y * 0.04 * (u * 4.4).sin() * (-u * 0.9).exp()
            }
            let (corps, os) = (&p.corps, &p.corps.r);
            let t = c.t as f32;
            // Double saut : un tour complet, groupé. Course en l'air et coups aériens : le corps entier plonge ou se cambre.
            if c.etat == Etat::Saut && c.vrille < 22 {
                let s = signe(c.vx as f32);
                a.pose.basculer(corps, std::f32::consts::TAU * lisse(0., 21., c.vrille as f32), if s == 0. { face } else { s })
            } else if c.etat == Etat::Course {
                // Course : le buste part devant les hanches, la tête reste sur l'adversaire.
                let e = self.regles.course.penche * lisse(0., 7., t);
                for (o, k) in [(os.dos[0], -0.4), (os.dos[1], -0.35), (os.dos[2], -0.25), (os.cou, 0.3), (os.tete, 0.25)] {
                    a.pose.plier(corps, o, Vec3::Z, k * e * face)
                }
            } else if c.etat == Etat::DashAir {
                a.pose.basculer(corps, 0.38 * lisse(0., 3., t) * (1. - 0.6 * lisse(10., 14., t)), c.sens_air as f32)
            } else if let Some((q, _)) = tension
                && p.coups[q as usize].bascule != 0.
            {
                let (k, u) = (&self.duel.camps[i].coups[q], &p.coups[q as usize]);
                let (s, actif, retour) = (k.debut as f32, k.actif as f32, k.retour as f32);
                let e = lisse(s * 0.3, s, t) - lisse(s + actif + 2., s + actif + retour, t);
                a.pose.basculer(corps, u.bascule * e, face);
            }
            if c.etat == Etat::Touche {
                let recu = c.recu.unwrap();
                let k = &self.duel.camps[1 - i].coups[recu];
                let ventre = k.reaction == Reaction::Ventre;
                let f = (-(t - 1.).max(0.) / 9.).exp() * if ventre { 0.25 } else { 0.55 + k.fort as f32 * 0.6 };
                let chaine = [os.dos[0], os.dos[1], os.dos[2], os.cou, os.tete];
                let plis = if ventre { [0.42, 0.40, 0.26, 0.25, 0.22] } else { [-0.12, -0.15, -0.15, -0.20, -0.28] };
                for (o, k) in chaine.into_iter().zip(plis) {
                    a.pose.plier(corps, o, Vec3::Z, k * f * -face)
                }
                if !ventre {
                    let tour = match recu {
                        NomCoup::Cross => -0.5,
                        NomCoup::Hook => 0.75,
                        _ => 0.2,
                    };
                    a.pose.plier(corps, os.tete, Vec3::Y, tour * f * -face)
                }
            }
            if plan && i == q {
                a.pose.plier(corps, os.cou, Vec3::Y, -0.12 * face);
                a.pose.plier(corps, os.tete, Vec3::Y, -0.24 * face)
            }
            let dt = if gel > 0 {
                1. / 240.
            } else if plan {
                1. / 90.
            } else {
                1. / 60.
            };
            a.tissus.secouer(corps, &mut a.pose, dt);
            let v = &mut r.corps[i];
            v.visible = !plan || i == q;
            v.pleine = plan || self.cam[2] < 2.2;
            v.gros = if plan { 0.016 } else { 0.03 };
            v.aura = p.fiche.couleurs.aura.map(|c| c.v());
            v.bord = p.fiche.couleurs.lueur.v();
            v.flammes = match tension {
                Some((q @ NomCoup::Super, _)) if !(c.touche && c.t > self.duel.camps[i].coups[q].debut) => {
                    if plan { 1. } else { lisse(4., self.duel.physique.charge as f32, t) }
                }
                Some((q @ NomCoup::Percee, _)) if c.t <= self.duel.camps[i].coups[q].debut => 0.55 * lisse(0., 6., t),
                _ => 0.,
            }
        }

        self.grenades = [self.grenades[1], [self.grenade(0), self.grenade(1)]];

        // ── Lumière et encres d'impact ──
        let pulse = 1.1 + 0.3 * (n as f32 * 0.7).sin();
        let choc = self.choc.as_ref();
        let age = choc.map_or(999, |h| n - h.n);
        let ae = choc.map_or(-1, |h| age - h.attente);
        // Les corps entiers en encre vive, le fond qui tombe : la mise à mort seulement.
        let gros = choc.is_some_and(|h| h.fort >= 2.) && gel > 0;
        let aef = ae as f32;
        if let Some(h) = choc {
            r.force = if ae >= 0 { (-aef / 5.).exp().max(if gel > 0 { 0.6 } else { 0. }) * (0.9 + h.fort * 1.1) * if h.bloque { 0.4 } else { 1. } } else { 0. };
            r.lieu = h.p + Vec3::new(0.05, 0., 0.3)
        }
        let auteur = if plan { q } else { choc.map_or(0, |h| h.par) };
        if plan {
            r.force = r.force.max(pulse);
            let c = &self.duel.c[q];
            r.lieu = Vec3::new((c.x + 0.5 * c.face) as f32, 1.05, 0.55)
        }
        let c = &self.a[auteur].p.fiche.couleurs;
        r.teinte = if choc.is_some_and(|h| h.bloque) && !plan { gardee()[0] } else { c.lueur.v() };
        r.encre = c.impact.v();
        for (i, v) in r.corps.iter_mut().enumerate() {
            if let Some(h) = choc {
                let victime = h.par != i;
                // Une seule image de blanc, à l'instant du choc. Après, le corps garde ses couleurs et c'est l'étincelle qui l'éclaire.
                let eclair = victime && age == h.attente;
                v.electro = if gros && eclair { 1. } else { 0. };
                v.blanc = if !gros && eclair && !h.bloque && h.fort > 0.5 { 0.28 } else { 0. }
            }
            let [fond, ombre, ..] = c.corps.map(|c| c.v());
            v.encres = [fond, ombre, srgb(0xf8f4ec), srgb(0xf8f4ec)]
        }
        let fin_gel = choc.map_or(0, |h| n - h.n - gel_total);
        let retombe = |d: f32| if gel > 0 { 1. } else { (-(fin_gel.max(0) as f32) / d).exp() };
        if choc.is_some_and(|h| h.fort >= 2.) {
            r.voile = 0.62 * if gros { 1. } else { (-(fin_gel.max(0) as f32) / 6.).exp() };
            r.flou = if ae >= 0 { 0.07 * (-aef / 4.).exp() } else { 0. };
            r.lignes = 0.6 * retombe(12.)
        }
        r.plein = if plan { 1. } else { 0. };
        r.voile_c = c.voile.map(|c| c.v());
        r.voile_g = (n / 3 % 5) as f32;
        r.graine = (n / 2 % 7) as f32;
        r.blanc = if plan && ap0 < 5. { 0.8 * (1. - ap0 / 5.) } else { 0. };
        r.centre = choc.map_or(Vec3::Y, |h| h.p);
        r.shift = Vec4::ZERO;
        r.manche = (self.duel.manche.max(1) - 1) as usize;
        // Image d'impact des plus gros coups, quand l'arrêt se relâche : deux images dans les mêmes trois encres que le SHIFT.
        if choc.is_some_and(|h| h.fort >= 2.) && !plan && gel == 0 && (0..2).contains(&fin_gel) {
            r.shift = c.lueur.0.extend(1. + auteur as f32)
        }
        r.corps.iter_mut().for_each(|c| c.possede = 0.);
        // À la fin, l'encre redescend du corps et retourne au mur.
        if let Some((i, fin)) = self.reflux {
            r.corps[i].possede = lisse(26., 2., (n - fin) as f32)
        }
        if let Some((i, debut)) = self.bascule {
            let a = (n - debut) as f32;
            r.shift = self.a[i].p.fiche.couleurs.lueur.0.extend(if (0. ..30.).contains(&a) { 1. + i as f32 } else { 0. });
            r.corps[i].possede = lisse(22., 46., a)
        }
        // Le vainqueur retrouve ses couleurs pour le portrait de la fin.
        if let Some(g) = self.duel.gagnant && matches!(self.duel.phase, Phase::Victoire | Phase::Fini) {
            r.corps[g].possede *= if self.duel.phase == Phase::Fini { 0. } else { lisse(34., 6., self.duel.age as f32) }
        }

        // ── Caméra ──
        let k = self.regles.camera;
        let (a, b, vue) = (&self.duel.c[0], &self.duel.c[1], self.aspect);
        let haut = a.y.max(b.y) as f32;
        let mut but = [((a.x + b.x) / 2.) as f32, 0., k.hauteur.max(((a.x - b.x).abs() as f32 + k.marge) / vue), k.oeil];
        but[2] += 0.22 * lisse(0.15, 0.9, haut);
        but[1] = but[2] * 0.403 + 0.30 * lisse(0.15, 0.9, haut);
        // Combat en l'air : la caméra monte avec les corps, et recule assez pour garder le plus bas des deux dans l'image.
        let bas = a.y.min(b.y) as f32;
        let monte = [a, b].map(|c| (c.y + c.vy.max(0.) * if c.y > 0. { 7. } else { 0. }) as f32).into_iter().fold(0., f32::max);
        if monte > 0.6 {
            let e = lisse(0.6, 1.5, monte);
            let t = monte + 2.6;
            // Celui qui reste au sol garde sa taille : on recule peu, le haut du décor sort du cadre.
            let loin = 4.3 + 0.5 * (monte - 2.2).clamp(0., 1.5);
            let h = but[2].max(t - (bas - 0.75).max(-0.32)).min(loin.max(but[2]));
            // Au-delà, c'est le plus haut qui sort du cadre, jamais les pieds de celui qui reste au sol.
            but[1] = mix(but[1], (t - h / 2.).min(bas - 0.45 + h / 2.), e);
            but[2] = mix(but[2], h, e)
        }
        let mut vitesse = if haut > 0.3 { k.vitesse_air } else { k.vitesse };
        // K.O. : la caméra recule et monte, on voit le public se lever d'un bond.
        if self.duel.phase == Phase::Ko {
            but[1] += 0.62;
            but[2] += 1.05;
            vitesse = 0.05
        }
        match self.duel.gagnant {
            Some(g) if matches!(self.duel.phase, Phase::Victoire | Phase::Fini) => {
                let e = lisse(4., 40., if self.duel.phase == Phase::Fini { 99. } else { self.duel.age as f32 });
                let (p, w) = (&self.a[g].p, self.a[g].p.fiche.victoire);
                let t = self.a[g].pose.lieu(p.corps.r.tete);
                but = [mix(but[0], t.x, e), mix(but[1], t.y + w.decalage, e), mix(but[2], if vue < 1. { 1.5 } else { w.hauteur }, e), mix(k.oeil, 1.38, e)];
                vitesse = 0.10
            }
            _ => {
                let l = (k.bord - but[2] * vue / 2.).max(0.);
                but[0] = but[0].clamp(-l, l)
            }
        }
        // Entrée : cadre serré qui avance, le combattant d'un côté, sa bête qui se lève de l'autre.
        if let Some((i, u)) = self.entrant() {
            let e = 1. - (1. - (u as f32 / self.duree_entree(i) as f32).min(1.)).powi(2);
            let c = &self.duel.c[i];
            but = [c.x as f32 + 0.42 * c.face as f32, mix(1.36, 1.44, e), mix(2.35, 1.95, e) * if vue < 1. { 1.4 } else { 1. }, mix(0.9, 1.05, e)];
            vitesse = 1.;
            r.corps[1 - i].visible = false
        }
        if !plan {
            let e = if self.coupe { 1. } else { vitesse };
            for (c, b) in self.cam.iter_mut().zip(but) {
                *c = mix(*c, b, e)
            }
        }
        let secousse = match choc {
            Some(h) if !h.bloque && ae >= 0 && h.fort >= 0.6 => 0.016 * h.fort * (-aef / 4.).exp(),
            _ => 0.,
        };
        self.trauma *= 0.86;
        if plan {
            let e = lisse(0., gros_plan, ap0);
            let (p, s) = (&self.a[q].p, self.duel.c[q].face as f32);
            let (t, g) = (self.a[q].pose.lieu(p.corps.r.tete), p.fiche.gros_plan);
            let l = if vue < 1. { 1.5 } else { 1. } * g.recul;
            r.cam = [t.x + g.cote * s, t.y + mix(-0.15, -0.06, e) * g.descente, mix(1.28, 0.96, e) * l, mix(1., 1.12, e)];
            r.roulis = -0.07 * s
        } else {
            r.cam = self.cam;
            r.cam[0] += (aef * 2.7).sin() * secousse * self.secousses;
            r.cam[1] += ((aef * 3.4).cos() * secousse - self.trauma * (n as f32 * 2.2).cos()) * self.secousses
        }
        r.lumiere_x = self.cam[0];
        if self.coupe {
            for a in &mut self.a {
                a.net = true
            }
        }
        // Changement de cadre : rien entre les deux.
        if self.coupe || r.plein != self.r.plein {
            self.avant = r;
            for a in &mut self.a {
                a.net = true
            }
        }
        self.coupe = false;
        self.r = r;
        self.fx.retain(|f| n - f.n <= f.vie)
    }

    pub fn image(&self) -> Image {
        Image {
            r: self.r,
            camera: Camera::viser(self.aspect, self.regles.camera.ouverture, self.r.cam, 0.),
            poses: [Pose::nouvelle(&self.a[0].p.corps), Pose::nouvelle(&self.a[1].p.corps)],
            pieds: [Vec3::new(0., 9., 0.); 8],
            effets: Tampons::default(),
            betes: Default::default(),
            visages: [[0.; MORPHS]; 2],
            phare: Vec4::new(0., 0., 0., 0.),
            temps: 0.,
            secousses: [-1e6; 5],
            perdant: 0,
        }
    }
    /// Prépare l'image à l'instant `k` (0 exclu, 1 compris) entre l'avant-dernière image du combat et la dernière.
    pub fn composer(&self, k: f32, im: &mut Image) {
        im.r = self.avant.entre(&self.r, k);
        im.temps = self.n as f32 - 1. + k;
        im.secousses = self.chocs;
        im.perdant = self.perdant;
        im.phare = self.balayer(self.duel.phare as f32 - 1. + k);
        im.camera = Camera::viser(self.aspect, self.regles.camera.ouverture, im.r.cam, im.r.roulis);
        let mut l = 0;
        let tetes = [0, 1].map(|i| self.a[i].pose.lieu(self.a[i].p.corps.r.tete));
        // Ils se fixent l'un l'autre, un peu vers nous pour que l'iris se voie de profil ; seuls à l'image, ils nous regardent.
        let seul = self.entrant().is_some() || matches!(self.duel.phase, Phase::Victoire | Phase::Fini);
        for (i, (a, p)) in self.a.iter().zip(&mut im.poses).enumerate() {
            if a.net || k >= 1. { p.copier(&a.pose) } else { p.entre(&a.p.corps, &a.avant, &a.pose, k) }
            p.regarder(&a.p.corps, if seul { im.camera.p - Vec3::Y * 0.4 } else { tetes[1 - i] + Vec3::new(0., 0.08, 1.1) });
            for j in a.p.corps.r.jambe {
                for (o, h) in [(j[2], 0.13), (j[3], 0.05)] {
                    let mut v = p.lieu(o);
                    v.y = (v.y - h).max(0.);
                    im.pieds[l] = v;
                    l += 1
                }
            }
        }
        let faces = [0, 1].map(|i| self.duel.c[i].face as f32);
        let mut x = [0, 1].map(|i| self.ombres[i].guet(k, faces[i], im.r.cam[0]));
        // Au guet, les deux gueules gardent un vide entre elles.
        if faces[0] != faces[1] {
            let trop = 2.3 - (x[1] - x[0]) * faces[0];
            if trop > 0. {
                x = [x[0] - faces[0] * trop / 2., x[1] - faces[1] * trop / 2.]
            }
        }
        // La porte est leur écran : même loin de leur combattant, les têtes y restent.
        x = x.map(|x| x.clamp(-self.tetes, self.tetes));
        for i in 0..2 {
            self.ombres[i].voir(&self.a[i].p, k, faces[i], x[i], im.r.cam[0], [2.95, self.tetes], &mut im.betes[i])
        }
        for (v, l) in self.visages.iter().zip(&mut im.visages) {
            for ((o, a), b) in l.iter_mut().zip(v.avant).zip(v.ici) {
                *o = mix(a, b, k)
            }
        }
        im.effets.vider();
        if im.r.plein == 0. {
            for (a, b) in self.grenades[0].iter().zip(&self.grenades[1]) {
                let Some(mut g) = *b else { continue };
                if let Some(a) = a {
                    g.p = a.p.lerp(g.p, k);
                    if a.reste.is_some() == g.reste.is_some() {
                        g.tour = mix(a.tour, g.tour, k)
                    }
                }
                g.emettre(&self.regles.charges, self.duel.reglage_charges.rayon as f32, im.temps, &im.camera, &mut im.effets)
            }
            for f in &self.fx {
                let a = self.n - f.n;
                if a >= 0 {
                    f.genre.emettre(if a == 0 { 0. } else { a as f32 - 1. + k }, &im.camera, &mut im.effets)
                }
            }
        }
    }
    /// Entraînement ou combat : portées mesurées sur les gestes, pour l'éditeur.
    pub fn portees(&self, i: usize) -> &Portees {
        self.duel.portees(i)
    }
}
fn force<T: Copy>(fort: f64, [leger, moyen, lourd]: [T; 3]) -> T {
    if fort >= 0.7 {
        lourd
    } else if fort >= 0.35 {
        moyen
    } else {
        leger
    }
}
