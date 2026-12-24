//! Le dossier `donnees` : tout ce qui se change sans toucher au moteur. Lu au départ, relu dès qu'un fichier est enregistré.

use glam::{Vec3, Vec4};
use regles::{COUPS, NomCoup, Regles};
use serde::Deserialize;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// Une couleur écrite « #rrggbb », rangée en lumière linéaire.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Couleur(pub Vec3);
pub fn lineaire(v: f32) -> f32 {
    if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) }
}
pub fn hexa(s: &str) -> Option<[u8; 3]> {
    let h = s.strip_prefix('#').filter(|h| h.len() == 6 && h.is_ascii())?;
    let mut o = [0; 3];
    for (i, o) in o.iter_mut().enumerate() {
        *o = u8::from_str_radix(&h[i * 2..i * 2 + 2], 16).ok()?
    }
    Some(o)
}
impl Couleur {
    pub fn lire(s: &str) -> Option<Self> {
        Some(Couleur(Vec3::from_array(hexa(s)?.map(|v| lineaire(v as f32 / 255.)))))
    }
    pub fn v(self) -> Vec4 {
        self.0.extend(1.)
    }
}
impl<'de> Deserialize<'de> for Couleur {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Ecrite {
            Hexa(String),
            Lineaire([f32; 3]),
        }
        match Ecrite::deserialize(d)? {
            Ecrite::Lineaire(v) => Ok(Couleur(v.into())),
            Ecrite::Hexa(s) => Couleur::lire(&s).ok_or_else(|| serde::de::Error::custom(format!("couleur illisible : « {s} », il faut #rrggbb"))),
        }
    }
}

/// Les couleurs des coups appartiennent à celui qui frappe.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Couleurs {
    pub gerbe: [Couleur; 4],
    pub lame: [Couleur; 2],
    pub arc: [Couleur; 3],
    pub lueur: Couleur,
    pub corps: [Couleur; 4],
    pub impact: Couleur,
    pub aura: [Couleur; 2],
    pub voile: [Couleur; 2],
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Victoire {
    pub hauteur: f32,
    pub decalage: f32,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GrosPlan {
    pub recul: f32,
    pub cote: f32,
    pub descente: f32,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Matiere {
    Poing,
    Gant,
    /// Gros gants de docker, en toile mouillée.
    Toile,
    Glace,
    Metal,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Poids {
    Vif,
    Normal,
    Lourd,
}
fn saisie() -> f64 {
    0.95
}
fn un() -> f64 {
    1.
}
/// Ce que les écrans disent d'un combattant. Tout a une valeur par défaut.
#[derive(Clone, Debug, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Affiche {
    /// Sa couleur dans tous les écrans, « #rrggbb ».
    pub couleur: String,
    /// Sa bête : « murene » ou « dogue ».
    pub bete: String,
    /// Le nom de sa bête, ou de son style.
    pub surnom: String,
    /// Force, vitesse, allonge, de 1 à 5.
    pub notes: [i32; 3],
    /// Place qu'il prend dans les écrans : plus de 1 recule la caméra, pour les carrures larges.
    pub recul: f32,
}
impl Default for Affiche {
    fn default() -> Self {
        Affiche { couleur: "#2fd9a8".into(), bete: "murene".into(), surnom: String::new(), notes: [3; 3], recul: 1. }
    }
}
/// La fiche d'un combattant (`combattants/<nom>/fiche.toml`).
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fiche {
    #[serde(default)]
    pub rang: i32,
    pub nom: String,
    pub double: String,
    #[serde(default)]
    pub mot: String,
    #[serde(default)]
    pub affiche: Affiche,
    #[serde(default = "un")]
    pub allure: f64,
    /// À quelle distance il tient l'autre dans une prise.
    #[serde(default = "saisie")]
    pub saisie: f64,
    /// Son spécial lance des charges explosives (réglées dans `regles.toml`).
    #[serde(default)]
    pub charges: bool,
    /// Son ombre : une des bêtes de `regles.toml`.
    #[serde(default)]
    pub bete: String,
    pub corps: f64,
    pub matiere: Matiere,
    pub poids: Poids,
    pub couleurs: Couleurs,
    pub victoire: Victoire,
    #[serde(default)]
    pub entree: Entree,
    pub gros_plan: GrosPlan,
    #[serde(default)]
    pub coups: toml::Table,
    #[serde(default)]
    pub eclats: toml::Table,
}

/// Son entrée avant la première manche.
#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(deny_unknown_fields, default)]
pub struct Entree {
    /// Image du geste où ses gants se cognent : un son et une gerbe.
    pub gants: Option<f32>,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Trace {
    pub ouverture: f32,
    pub axe: [f32; 3],
    pub part: f32,
}
/// Ce que chaque coup montre.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Eclat {
    pub geste: String,
    pub ouverture: f32,
    #[serde(default)]
    pub bascule: f32,
    #[serde(default)]
    pub jambe: Option<[f32; 2]>,
    pub angle: f32,
    pub taille: f32,
    pub lames: String,
    pub attente: i32,
    #[serde(default)]
    pub trace: Option<Trace>,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Camera {
    pub hauteur: f32,
    pub marge: f32,
    pub oeil: f32,
    pub vitesse: f32,
    pub vitesse_air: f32,
    pub ouverture: f32,
    pub bord: f32,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lumiere {
    pub position: [f32; 3],
    pub ambiance: Couleur,
    pub sol: Couleur,
    pub bord: Couleur,
    pub force_bord: f32,
    pub largeur_bord: f32,
    pub contour: f32,
    pub interieur: f32,
    pub ciel: Couleur,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Course {
    pub penche: f32,
    pub foulee: f64,
}
/// La charge explosive et son explosion.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Charges {
    pub taille: f32,
    pub coque: Couleur,
    pub ombre: Couleur,
    pub fer: Couleur,
    pub alerte: Couleur,
    pub feu: [Couleur; 4],
    pub lame: [Couleur; 2],
    pub fumee: Couleur,
    pub poussiere: [Couleur; 3],
}
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MiseEnScene {
    pub camera: Camera,
    pub lumiere: Lumiere,
    pub course: Course,
    pub charges: Charges,
    pub lames: BTreeMap<String, Vec<[f32; 3]>>,
    eclats: toml::Table,
}
impl MiseEnScene {
    /// Ce que montrent les coups d'un combattant : le réglage commun, plus ce que sa fiche change.
    pub fn eclats(&self, propre: &toml::Table) -> Result<[Eclat; regles::NB_COUPS], String> {
        if let Some(n) = propre.keys().find(|k| NomCoup::lire(k).is_none()) {
            return Err(format!("[eclats.{n}] : ce coup n'existe pas"));
        }
        let mut l = Vec::new();
        for c in COUPS {
            let mut t = self.eclats.get(c.nom()).and_then(|v| v.as_table()).cloned().ok_or(format!("il manque [eclats.{}]", c.nom()))?;
            if let Some(p) = propre.get(c.nom()).and_then(|v| v.as_table()) {
                t.extend(p.clone());
                // `false` retire un réglage commun.
                t.retain(|_, v| v.as_bool() != Some(false))
            }
            let e: Eclat = t.try_into().map_err(|e: toml::de::Error| format!("[eclats.{}] {}", c.nom(), e.message()))?;
            if !self.lames.contains_key(&e.lames) {
                return Err(format!("[eclats.{}] forme de lames inconnue : « {} »", c.nom(), e.lames));
            }
            l.push(e)
        }
        Ok(l.try_into().unwrap())
    }
}
/// Un plan peint du décor : image, taille et place en mètres.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PlanDecor {
    pub image: String,
    pub largeur: f32,
    pub hauteur: f32,
    pub bas: f32,
    pub recul: f32,
}
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Decor {
    pub nom: String,
    pub plans: Vec<PlanDecor>,
    pub pave: String,
    pub flaques: String,
    pub facade: String,
    /// Arène en volume (`arene.toml` et `arene.glb`) : ses réglages, un par manche. Remplace les plans peints.
    #[serde(skip)]
    pub lieux: Vec<Lieu>,
}
/// La lampe de chantier : posée au sol devant les combattants, elle projette leurs ombres sur le mur.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Lampe {
    pub position: [f32; 3],
    /// Le point visé par le coeur du projecteur.
    pub vise: [f32; 3],
    pub couleur: Couleur,
    /// Lumière reçue = couleur x force / distance², pi déjà compris.
    pub force: f32,
    /// Ouverture totale, en degrés, et part du cône où la lumière tombe vers le bord.
    pub angle: f32,
    pub fondu: f32,
    pub rayon: f32,
    /// Part du mouvement de la caméra suivie par la lampe : 0 fixe, 1 toujours au centre de l'image.
    pub suit: f32,
}
impl Default for Lampe {
    fn default() -> Self {
        Lampe { position: [0., 0.5, 4.6], vise: [0., 1.7, -7.], couleur: Couleur::lire("#ffb066").unwrap(), force: 100., angle: 100., fondu: 0.8, rayon: 0.035, suit: 0.8 }
    }
}
/// Une lampe d'appoint, vue par les corps.
#[derive(Clone, Copy, Debug, Deserialize)]
pub struct Appoint {
    pub position: [f32; 3],
    pub couleur: Couleur,
    pub force: f32,
    pub portee: f32,
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Brume {
    pub couleur: Couleur,
    /// Part de lumière perdue par mètre.
    pub densite: f32,
    /// Hauteur où la brume a perdu les deux tiers de son épaisseur.
    pub hauteur: f32,
}
impl Default for Brume {
    fn default() -> Self {
        Brume { couleur: Couleur::lire("#1e4a47").unwrap(), densite: 0.03, hauteur: 3. }
    }
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Etalonnage {
    pub exposition: f32,
    pub contraste: f32,
    pub saturation: f32,
    /// Teintes ajoutées aux ombres et multipliées aux lumières.
    pub ombres: Couleur,
    pub lumieres: Couleur,
}
impl Default for Etalonnage {
    fn default() -> Self {
        Etalonnage { exposition: 1., contraste: 1.08, saturation: 1.05, ombres: Couleur::lire("#000000").unwrap(), lumieres: Couleur::lire("#ffffff").unwrap() }
    }
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Sol {
    /// Étendue de `eau.png` : x0, z0, x1, z1.
    pub rect: [f32; 4],
    pub reflet: f32,
}
impl Default for Sol {
    fn default() -> Self {
        Sol { rect: [-12., -6., 12., 5.], reflet: 1. }
    }
}
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Phare {
    pub position: [f32; 3],
    /// Secondes entre deux passages, quand les règles n'en décident pas.
    pub periode: f32,
    pub couleur: Couleur,
    pub force: f32,
    /// Ouverture totale du faisceau, en degrés.
    pub angle: f32,
    /// D'où à où il tourne, en radians, de part et d'autre de l'écluse.
    pub balayage: [f32; 2],
}
impl Default for Phare {
    fn default() -> Self {
        Phare { position: [-14., 15., 6.], periode: 25., couleur: Couleur::lire("#e9f1e2").unwrap(), force: 0., angle: 9., balayage: [-0.9, 0.9] }
    }
}
#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Eau {
    /// Hauteur de la surface ; sous le sol, il n'y a que des flaques.
    pub niveau: f32,
    pub couleur: Couleur,
    /// Force de l'eau qui passe la porte, de 0 à 1 : filets aux joints, nappe du bas.
    pub jets: [f32; 2],
}
/// Le mur qui reçoit les ombres vivantes.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default)]
pub struct Mur {
    pub z: f32,
    pub encre: Couleur,
    /// Jusqu'où une tête de bête s'écarte du centre au guet, en mètres : elle reste sur la partie claire du mur.
    pub tetes: f32,
    /// Demi-largeur et hauteur du panneau qui reçoit les bêtes, d'après ses coordonnées de texture.
    pub panneau: [f32; 2],
}
impl Default for Mur {
    fn default() -> Self {
        Mur { z: -7., encre: Couleur::lire("#0b1016").unwrap(), tetes: 3.1, panneau: [4.2, 3.65] }
    }
}
/// Première et dernière image de chaque boucle.
#[derive(Clone, Copy, Debug, Deserialize)]
pub struct Spectateur {
    pub calme: [f32; 2],
    /// Un gros coup : il se penche.
    #[serde(default)]
    pub choc: [f32; 2],
    /// Un K.O. : il se lève.
    pub joie: [f32; 2],
}
/// Un objet du décor que les chocs font bouger.
#[derive(Clone, Debug, Deserialize)]
pub struct Reaction {
    pub noeud: String,
    pub quand: Secousse,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Secousse {
    Chute = 0,
    Lourd = 1,
    Ko = 2,
    /// La porte lâche du côté du perdant, à la dernière manche.
    PorteGauche = 3,
    PorteDroite = 4,
}
/// `arene.toml` : tout ce qui se règle d'une arène en volume.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Lieu {
    pub nom: String,
    /// Lumière donnée à ce qui n'a pas de lumière cuite.
    pub ciel: Couleur,
    pub lampe: Lampe,
    pub lampes: Vec<Appoint>,
    pub brume: Brume,
    pub image: Etalonnage,
    pub sol: Sol,
    pub phare: Phare,
    pub eau: Eau,
    pub mur: Mur,
    /// Images de l'animation de chaque spectateur.
    pub foule: BTreeMap<String, Spectateur>,
    pub reactions: Vec<Reaction>,
    /// Hauteur de rue visible, si l'arène en demande une autre que `mise_en_scene.toml`.
    pub cadre: Option<f32>,
}
impl Lieu {
    /// Un lieu par manche : le réglage commun, plus ce que change `[round.<n>]`.
    pub fn lire(texte: &str) -> Result<Vec<Lieu>, String> {
        fn meler(a: &mut toml::Table, b: &toml::Table) {
            for (k, v) in b {
                match (a.get_mut(k), v) {
                    (Some(toml::Value::Table(x)), toml::Value::Table(y)) => meler(x, y),
                    _ => {
                        a.insert(k.clone(), v.clone());
                    }
                }
            }
        }
        let mut t: toml::Table = toml::from_str(texte).map_err(|e| e.to_string())?;
        let rounds = t.remove("round").and_then(|r| r.as_table().cloned()).unwrap_or_default();
        (1..=3)
            .map(|n| {
                if let Some(r) = rounds.get(&n.to_string()).and_then(|r| r.as_table()) {
                    meler(&mut t, r)
                }
                t.clone().try_into().map_err(|e: toml::de::Error| format!("manche {n} : {}", e.message()))
            })
            .collect()
    }
}

/// Réglages du joueur et de la machine. Un fichier absent ou abîmé ne bloque jamais le jeu.
#[derive(Clone, Debug, Deserialize)]
#[serde(default)]
pub struct Options {
    pub plein_ecran: bool,
    pub synchro: bool,
    pub lissage: u32,
    pub definition: f32,
    /// Baisse la définition du combat quand la carte graphique ne suit plus, et la remonte dès qu'elle suit.
    pub automatique: bool,
    pub ombres: u32,
    pub volume: f32,
    pub musique: f32,
    pub effets: f32,
    pub ambiance: f32,
    pub combattants: [String; 2],
    pub niveau: f64,
    pub decor: String,
    /// Force des secousses de caméra et des éclairs, taille du petit texte : 1 par défaut.
    pub secousses: f32,
    pub eclairs: f32,
    pub texte: f32,
    /// « fr » ou « en ».
    pub langue: String,
    pub mesures: bool,
}
impl Default for Options {
    fn default() -> Self {
        Options {
            plein_ecran: true,
            synchro: true,
            lissage: 4,
            definition: 1.,
            automatique: true,
            ombres: 2048,
            volume: 0.8,
            musique: 1.,
            effets: 1.,
            ambiance: 1.,
            combattants: ["ilse".into(), "bastien".into()],
            niveau: 0.5,
            decor: "ecluse".into(),
            secousses: 1.,
            eclairs: 1.,
            texte: 1.,
            langue: "fr".into(),
            mesures: false,
        }
    }
}

fn lire<T: serde::de::DeserializeOwned>(f: &Path) -> Result<T, String> {
    toml::from_str(&texte(f)?).map_err(|e| format!("{} : {e}", nom(f)))
}
fn texte(f: &Path) -> Result<String, String> {
    std::fs::read_to_string(f).map_err(|e| format!("{} : {e}", nom(f)))
}
fn nom(f: &Path) -> String {
    let mut l: Vec<_> = f.components().rev().take(2).map(|c| c.as_os_str().to_string_lossy().into_owned()).collect();
    l.reverse();
    l.join("/")
}

/// Tous les textes de réglage, vérifiés ensemble : on n'en garde jamais la moitié.
#[derive(Clone, Debug)]
pub struct Donnees {
    pub dossier: PathBuf,
    pub regles: Regles,
    pub scene: MiseEnScene,
    pub decor: Decor,
    /// Dans l'ordre de la sélection.
    pub fiches: Vec<(String, Fiche)>,
}
impl Donnees {
    /// À côté du programme, sinon dans le dossier courant.
    pub fn trouver() -> Option<PathBuf> {
        let exe = std::env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf));
        exe.into_iter().chain(std::env::current_dir()).map(|d| d.join("donnees")).find(|d| d.join("regles.toml").is_file())
    }
    pub fn options(dossier: &Path) -> Result<Options, String> {
        let f = dossier.join("options.toml");
        if f.is_file() { lire(&f) } else { Ok(Options::default()) }
    }
    pub fn charger(dossier: &Path, decor: &str) -> Result<Self, String> {
        let regles = Regles::lire(&texte(&dossier.join("regles.toml"))?).map_err(|e| format!("regles.toml : {e}"))?;
        let scene: MiseEnScene = lire(&dossier.join("mise_en_scene.toml"))?;
        let mut fiches = Vec::new();
        for d in std::fs::read_dir(dossier.join("combattants")).map_err(|e| format!("combattants : {e}"))?.flatten() {
            let f = d.path().join("fiche.toml");
            if !f.is_file() {
                continue;
            }
            let id = d.file_name().to_string_lossy().into_owned();
            let fiche: Fiche = lire(&f)?;
            regles.table(Some(&fiche.coups)).map_err(|e| format!("{id}/fiche.toml : {e}"))?;
            scene.eclats(&fiche.eclats).map_err(|e| format!("{id}/fiche.toml : {e}"))?;
            fiches.push((id, fiche))
        }
        if fiches.is_empty() {
            return Err("combattants : aucune fiche trouvée".into());
        }
        fiches.sort_by(|a, b| (a.1.rang, &a.0).cmp(&(b.1.rang, &b.0)));
        let lieu = dossier.join("decors").join(decor);
        let decor = if lieu.join("arene.toml").is_file() {
            let lieux = Lieu::lire(&texte(&lieu.join("arene.toml"))?).map_err(|e| format!("arene.toml : {e}"))?;
            let vide = String::new;
            Decor { nom: lieux[0].nom.clone(), plans: vec![], pave: vide(), flaques: vide(), facade: vide(), lieux }
        } else {
            lire(&lieu.join("decor.toml"))?
        };
        Ok(Donnees { dossier: dossier.into(), regles, scene, decor, fiches })
    }
    pub fn fiche(&self, id: &str) -> Option<&Fiche> {
        self.fiches.iter().find(|(i, _)| i == id).map(|(_, f)| f)
    }
    pub fn combattant(&self, id: &str) -> PathBuf {
        self.dossier.join("combattants").join(id)
    }
}

/// Regarde, sur un fil à part, quels fichiers viennent d'être enregistrés.
pub struct Veille(std::sync::mpsc::Receiver<Vec<PathBuf>>);
impl Veille {
    pub fn nouvelle(dossier: PathBuf) -> Self {
        let (tx, rx) = std::sync::mpsc::channel();
        std::thread::Builder::new()
            .name("veille".into())
            .spawn(move || {
                fn tour(d: &Path, l: &mut BTreeMap<PathBuf, SystemTime>) {
                    for e in std::fs::read_dir(d).into_iter().flatten().flatten() {
                        let Ok(m) = e.metadata() else { continue };
                        if m.is_dir() {
                            tour(&e.path(), l)
                        } else if let Ok(t) = m.modified() {
                            l.insert(e.path(), t);
                        }
                    }
                }
                let mut avant = BTreeMap::new();
                tour(&dossier, &mut avant);
                loop {
                    std::thread::sleep(std::time::Duration::from_millis(400));
                    let mut ici = BTreeMap::new();
                    tour(&dossier, &mut ici);
                    let l: Vec<_> = ici.iter().filter(|(f, t)| avant.get(*f) != Some(t)).map(|(f, _)| f.clone()).collect();
                    avant = ici;
                    if !l.is_empty() && tx.send(l).is_err() {
                        return;
                    }
                }
            })
            .expect("fil de veille");
        Veille(rx)
    }
    pub fn changes(&self) -> Vec<PathBuf> {
        self.0.try_iter().flatten().collect()
    }
}
