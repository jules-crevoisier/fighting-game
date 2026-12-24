//! Les sons, vus du jeu : qui joue quoi, à quelle place, et comment la musique et le public suivent le match.
//! Le mélange lui-même se fait dans `melange.rs`, sur le fil de la carte son.

use crate::melange::{BUS, Bus, Echantillon, GROUPES, Melange, Mixage, Note, Ordre, PLACES, SR, Salle};
use crate::scene::{Bruit, chute_de_prise};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use regles::{Duel, Etat, Fait, NomCoup, NomOrdre, Phase};
use rtrb::{Producer, RingBuffer};
use serde::Deserialize;
use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{Receiver, channel};
use std::sync::{Arc, Mutex};

// ── Réglages : donnees/son.toml ────────────────────────────────────────────
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct ParBus {
    impact: f32,
    mouvement: f32,
    bete: f32,
    ambiance: f32,
    musique: f32,
    interface: f32,
}
impl ParBus {
    fn t(self) -> [f32; BUS] {
        [self.impact, self.mouvement, self.bete, self.ambiance, self.musique, self.interface]
    }
    const fn tout(v: f32) -> Self {
        ParBus { impact: v, mouvement: v, bete: v, ambiance: v, musique: v, interface: v }
    }
}
impl Default for ParBus {
    fn default() -> Self {
        Self::tout(0.)
    }
}
#[derive(Clone, Debug, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Match {
    danger: f64,
    public: f32,
    /// Volume des cris des combattants : ils portent sans couvrir les coups.
    cris: f32,
    silence: f32,
    calme: f32,
    /// Musique et lieu au début d'un échange, avant que les coups n'aient chauffé la salle.
    froid: f32,
    creux: f32,
}
impl Default for Match {
    fn default() -> Self {
        Match { danger: 0.28, public: 1., cris: 0.55, silence: 0.2, calme: 0.5, froid: 0.7, creux: 0.075 }
    }
}
/// Ce qu'on entend d'un décor quand personne ne se bat : `[lieu]`, ou le `son.toml` du décor.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Lieu {
    eau: Vec<usize>,
    corne: Option<[f32; 2]>,
    fonds: HashMap<String, f32>,
}
#[derive(Clone, Debug, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Reglages {
    pousse: f32,
    volumes: ParBus,
    echo: ParBus,
    baisse: ParBus,
    compagnons: HashMap<String, Vec<(String, f32, f32)>>,
    /// Volume des coups, gardes et souffles selon leur force : les petits font la place des grands.
    forces: HashMap<String, f32>,
    #[serde(rename = "match")]
    partie: Match,
    lieu: Lieu,
    voix: HashMap<String, Gorges>,
}
/// La voix d'un combattant et celle de sa bête : noms pris dans les sons `voix-…` et `bete-…`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Gorges {
    voix: String,
    bete: String,
}
impl Default for Reglages {
    fn default() -> Self {
        Reglages { pousse: 4., volumes: ParBus::tout(0.8), echo: ParBus::tout(0.), baisse: ParBus::tout(0.), compagnons: HashMap::new(), forces: HashMap::new(), partie: Match::default(), lieu: Lieu::default(), voix: HashMap::new() }
    }
}
/// Un fichier abîmé ne coupe pas le son : le journal dit pourquoi, et le reste joue.
fn lire<T: serde::de::DeserializeOwned>(f: &Path) -> Option<T> {
    let t = std::fs::read_to_string(f).ok()?;
    toml::from_str(&t).map_err(|e| log::warn!("{} : {e}", f.display())).ok()
}
/// Volumes choisis par le joueur, de 0 à 1.
#[derive(Clone, Copy, Debug)]
pub struct Volumes {
    pub general: f32,
    pub musique: f32,
    pub effets: f32,
    pub ambiance: f32,
}

// ── Familles et boucles ────────────────────────────────────────────────────
/// Où va un son, et son rang quand il n'y a plus de place.
fn famille(nom: &str) -> (Bus, u8) {
    const TETES: [(&str, Bus, u8); 27] = [
        ("voix-", Bus::Bete, 6),
        ("coup-", Bus::Impact, 6),
        ("explosion-", Bus::Impact, 7),
        ("garde-", Bus::Impact, 5),
        ("parade", Bus::Impact, 8),
        ("ombre-", Bus::Impact, 7),
        ("shift-", Bus::Impact, 9),
        ("marteau", Bus::Impact, 7),
        ("mur", Bus::Impact, 7),
        ("rupture", Bus::Impact, 9),
        ("chute", Bus::Impact, 4),
        ("os", Bus::Impact, 4),
        ("mouille", Bus::Impact, 3),
        ("poumons", Bus::Impact, 3),
        ("bete-", Bus::Bete, 7),
        ("foule-", Bus::Ambiance, 5),
        ("porte", Bus::Ambiance, 5),
        ("corne", Bus::Ambiance, 4),
        ("trombe", Bus::Ambiance, 9),
        ("phare", Bus::Ambiance, 4),
        ("fete", Bus::Ambiance, 4),
        ("victoire", Bus::Musique, 9),
        ("defaite", Bus::Musique, 9),
        ("pas-", Bus::Mouvement, 1),
        ("course-", Bus::Mouvement, 1),
        ("eclabousse-", Bus::Mouvement, 1),
        ("plouf-", Bus::Mouvement, 2),
    ];
    const GESTES: [&str; 14] = ["dash", "bond", "dash-air", "saut", "super-saut", "double-saut", "reprise", "reception", "releve", "objet", "saisie", "souffle", "allume", "charge"];
    if let Some(&(_, b, r)) = TETES.iter().find(|(t, ..)| nom.starts_with(t)) {
        (b, r)
    } else if GESTES.iter().any(|g| nom == *g || nom.strip_prefix(g).is_some_and(|r| r.starts_with('-'))) {
        (Bus::Mouvement, 2)
    } else {
        (Bus::Interface, 8)
    }
}
/// Boucles : leur place, leur groupe (les couches d'une musique avancent ensemble), leur bus.
const BOUCLES: [(&str, usize, Bus); 13] = [
    ("combat-percussions", 0, Bus::Musique),
    ("combat-basse", 0, Bus::Musique),
    ("combat-fer", 0, Bus::Musique),
    ("combat-bandoneon", 0, Bus::Musique),
    ("combat-cordes", 0, Bus::Musique),
    ("combat-chant", 0, Bus::Musique),
    ("menu-theme", 1, Bus::Musique),
    ("menu-rythme", 1, Bus::Musique),
    ("nuit", 2, Bus::Ambiance),
    ("murmure", 3, Bus::Ambiance),
    ("chaude", 4, Bus::Ambiance),
    ("filets", 5, Bus::Ambiance),
    ("cataracte", 6, Bus::Ambiance),
];
const _: () = assert!(BOUCLES.len() <= PLACES && GROUPES >= 7);
/// Voies 0 et 1 : les coups de chacun. Les suivantes : sa bouche.
const BOUCHES: usize = 2;
/// Puis celle de sa bête.
const GUEULES: usize = 4;
const COMBAT: usize = 0;
const MENU: usize = 6;
/// Longueur d'une mesure, en images de son.
const MESURE: [u32; 2] = [(48000. * 240. / 138.) as u32, (48000. * 240. / 88.) as u32];

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Moment {
    Menu,
    Selection,
    Versus,
    Combat,
    Pause,
    Resultat,
}

// ── Lecture ────────────────────────────────────────────────────────────────
enum Lu {
    Son(String, usize, Echantillon),
    Echo(Box<Salle>),
}
fn wav(o: &[u8]) -> Option<Echantillon> {
    if o.get(..4)? != b"RIFF" {
        return None;
    }
    let (mut i, mut canaux) = (12, 2);
    while let Some(t) = o.get(i..i + 8) {
        let n = u32::from_le_bytes(t[4..8].try_into().ok()?) as usize;
        let corps = o.get(i + 8..(i + 8 + n).min(o.len()))?;
        match &t[..4] {
            b"fmt " => {
                canaux = u16::from_le_bytes(corps.get(2..4)?.try_into().ok()?) as usize;
                let (sr, bits) = (u32::from_le_bytes(corps.get(4..8)?.try_into().ok()?), u16::from_le_bytes(corps.get(14..16)?.try_into().ok()?));
                if sr != 48000 || bits != 16 || !(1..=2).contains(&canaux) {
                    return None;
                }
            }
            b"data" => {
                let v = |b: &[u8]| i16::from_le_bytes([b[0], b[1]]);
                return Some(corps.chunks_exact(canaux * 2).map(|b| [v(b), v(&b[canaux * 2 - 2..])]).collect());
            }
            _ => {}
        }
        i += 8 + n + n % 2
    }
    None
}
fn ogg(o: Vec<u8>) -> Option<Echantillon> {
    let mut l = lewton::inside_ogg::OggStreamReader::new(std::io::Cursor::new(o)).ok()?;
    if l.ident_hdr.audio_sample_rate != 48000 {
        return None;
    }
    let mut s: Vec<[i16; 2]> = vec![];
    while let Some(p) = l.read_dec_packet().ok()? {
        match &p[..] {
            [m] => s.extend(m.iter().map(|&v| [v; 2])),
            [g, d, ..] => s.extend(g.iter().zip(d).map(|(&g, &d)| [g, d])),
            [] => {}
        }
    }
    // Le dernier paquet est rempli de vide : la vraie fin est écrite dans le fichier, une boucle en dépend.
    if let Some(n) = l.get_last_absgp() {
        s.truncate(n as usize)
    }
    Some(s.into())
}
fn nom_et_rang(f: &Path) -> (String, usize) {
    let n = f.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    match n.rsplit_once('-').and_then(|(a, k)| Some((a, k.parse::<usize>().ok()?))) {
        Some((a, k)) => (a.into(), k),
        None => (n, 0),
    }
}
/// Lit le dossier sur des fils à part. L'interface d'abord, puis la musique du menu, puis le combat.
fn charger(dossier: &Path) -> Receiver<Lu> {
    let mut l: Vec<PathBuf> = std::fs::read_dir(dossier).into_iter().flatten().flatten().map(|f| f.path()).collect();
    l.retain(|f| f.extension().is_some_and(|e| e == "wav" || e == "ogg"));
    l.sort_by_cached_key(|f| {
        let n = nom_et_rang(f).0;
        let r = if n.starts_with("menu-") || n == "nuit" { 1 } else if BOUCLES.iter().any(|b| b.0 == n) { 2 } else if famille(&n).0 == Bus::Interface { 0 } else { 3 };
        (r, n)
    });
    let (tx, rx) = channel();
    let file = Arc::new(Mutex::new(VecDeque::from(l)));
    for _ in 0..std::thread::available_parallelism().map_or(2, |n| n.get().saturating_sub(1)).clamp(1, 4) {
        let (file, tx) = (file.clone(), tx.clone());
        std::thread::spawn(move || {
            loop {
                let Some(f) = file.lock().ok().and_then(|mut f| f.pop_front()) else { return };
                let (nom, k) = nom_et_rang(&f);
                let s = std::fs::read(&f).ok().and_then(|o| if f.extension().is_some_and(|e| e == "wav") { wav(&o) } else { ogg(o) });
                let r = match s {
                    Some(s) if nom == "echo" => tx.send(Lu::Echo(Box::new(Salle::nouvelle(&s, 1.)))),
                    Some(s) if !s.is_empty() => tx.send(Lu::Son(nom, k, s)),
                    _ => {
                        log::warn!("{} : il faut un .ogg, ou un .wav sur 16 bits, à 48 000 Hz", f.display());
                        Ok(())
                    }
                };
                if r.is_err() {
                    return;
                }
            }
        });
    }
    rx
}

// ── Le son du jeu ──────────────────────────────────────────────────────────
pub struct Son {
    /// Fermé en premier : le mélange s'arrête avant que les sons disparaissent.
    _flux: Option<cpal::Stream>,
    /// Ne se vide jamais : c'est toujours ici, jamais sur le fil de la carte son, qu'un son est libéré.
    sons: HashMap<String, Vec<(usize, Echantillon)>>,
    lus: Receiver<Lu>,
    tx: Producer<Ordre>,
    dossier: PathBuf,
    r: Reglages,
    lieu: Lieu,
    volumes: Volumes,
    dernier: HashMap<String, usize>,
    hasard: u32,
    moment: Moment,
    /// Gain voulu de chaque boucle : on n'envoie que ce qui change.
    gains: [f32; PLACES],
    voile: f32,
    fond: f32,
    // Le match.
    temps: f32,
    n: i32,
    manche: i32,
    /// Ardeur du public, de 0 à 1 : les coups la font monter, le calme la fait retomber.
    chaleur: f32,
    cri: f32,
    /// Le nom de voix de chaque combattant, et l'heure de son prochain cri possible.
    qui: [String; 2],
    gorge: [f32; 2],
    betes: [String; 2],
    /// Heure où chaque bête peut reprendre la parole.
    gueule: [f32; 2],
    /// Dernier échange de coups.
    echange: f32,
    /// Image du geste de prise déjà entendue, par camp, et instant où le corps jeté a touché le sol.
    empoigne: [i32; 2],
    tombe: f32,
    corne: f32,
}
impl Son {
    /// `donnees` : le dossier du jeu. Les sons arrivent en tâche de fond ; un son pas encore lu reste muet.
    /// Sans carte son, le jeu continue en silence.
    pub fn nouveau(donnees: &Path, decor: &str, volumes: Volumes) -> Self {
        let (mut s, rx) = Self::monter(donnees, decor, volumes);
        s._flux = Self::ouvrir(rx, s.mixage()).map_err(|e| log::warn!("pas de son : {e}")).ok();
        s
    }
    /// Sans carte son : le mélange sort où l'on veut. Pour filmer un combat avec son vrai son.
    pub fn hors_ligne(donnees: &Path, decor: &str, volumes: Volumes) -> (Self, Melange) {
        let (mut s, rx) = Self::monter(donnees, decor, volumes);
        let m = Melange::nouveau(rx, SR, s.mixage());
        while let Ok(l) = s.lus.recv() {
            s.ranger(l)
        }
        (s, m)
    }
    fn monter(donnees: &Path, decor: &str, volumes: Volumes) -> (Self, rtrb::Consumer<Ordre>) {
        let (tx, rx) = RingBuffer::new(1024);
        let mut s = Son {
            _flux: None,
            sons: HashMap::new(),
            lus: charger(&donnees.join("sons")),
            tx,
            dossier: donnees.into(),
            r: Reglages::default(),
            lieu: Lieu::default(),
            volumes,
            dernier: HashMap::new(),
            hasard: 1,
            moment: Moment::Menu,
            gains: [0.; PLACES],
            voile: 1.,
            fond: 1.,
            temps: 0.,
            n: 0,
            manche: 0,
            chaleur: 0.,
            cri: 0.,
            qui: Default::default(),
            gorge: [0.; 2],
            betes: Default::default(),
            gueule: [0.; 2],
            echange: -9.,
            empoigne: [-1; 2],
            tombe: -9.,
            corne: 20.,
        };
        s.relire(decor);
        (s, rx)
    }
    fn ouvrir(rx: rtrb::Consumer<Ordre>, mix: Mixage) -> Result<cpal::Stream, String> {
        let e = |e: cpal::Error| e.to_string();
        let sortie = cpal::default_host().default_output_device().ok_or("aucune sortie")?;
        let c = sortie.default_output_config().map_err(e)?;
        let config = c.config();
        let canaux = config.channels as usize;
        let mut m = Melange::nouveau(rx, config.sample_rate as f64, mix);
        let rate = |e| log::warn!("son : {e}");
        let flux = match c.sample_format() {
            cpal::SampleFormat::F32 => sortie.build_output_stream(config, move |d: &mut [f32], _: &_| m.remplir(d, canaux, |v| v), rate, None),
            cpal::SampleFormat::I16 => sortie.build_output_stream(config, move |d: &mut [i16], _: &_| m.remplir(d, canaux, |v| (v * 32767.) as i16), rate, None),
            cpal::SampleFormat::I32 => sortie.build_output_stream(config, move |d: &mut [i32], _: &_| m.remplir(d, canaux, |v| (v as f64 * 2147483647.) as i32), rate, None),
            f => return Err(format!("format {f} non géré")),
        }
        .map_err(e)?;
        flux.play().map_err(e)?;
        Ok(flux)
    }
    /// Relit `son.toml` et celui du décor : à l'enregistrement d'un fichier, ou au changement de décor.
    pub fn relire(&mut self, decor: &str) {
        self.r = lire(&self.dossier.join("son.toml")).unwrap_or_else(|| self.r.clone());
        self.lieu = lire(&self.dossier.join("decors").join(decor).join("son.toml")).unwrap_or_else(|| self.r.lieu.clone());
        let m = self.mixage();
        self.envoyer(Ordre::Reglages(m));
        self.fonds(1.)
    }
    pub fn volumes(&mut self, v: Volumes) {
        self.volumes = v;
        let m = self.mixage();
        self.envoyer(Ordre::Reglages(m))
    }
    fn mixage(&self) -> Mixage {
        let (r, v) = (&self.r, self.volumes);
        let mut bus = r.volumes.t();
        for (b, g) in bus.iter_mut().zip([v.effets, v.effets, v.effets, v.ambiance, v.musique, v.effets]) {
            *b *= g
        }
        Mixage { volume: v.general, bus, echo: r.echo.t(), baisse: r.baisse.t(), pousse: r.pousse }
    }
    fn envoyer(&mut self, o: Ordre) {
        // File pleine : la carte son ne suit plus, un son perdu vaut mieux qu'un jeu qui attend.
        let _ = self.tx.push(o);
    }
    fn ranger(&mut self, l: Lu) {
        match l {
            Lu::Echo(s) => self.envoyer(Ordre::Echo(s)),
            Lu::Son(nom, k, son) => {
                if let Some(place) = BOUCLES.iter().position(|b| b.0 == nom) {
                    let (_, groupe, bus) = BOUCLES[place];
                    self.envoyer(Ordre::Boucle { place, groupe, bus, son: son.clone() })
                }
                self.sons.entry(nom).or_default().push((k, son))
            }
        }
    }
    fn relever(&mut self) {
        while let Ok(l) = self.lus.try_recv() {
            self.ranger(l)
        }
    }
    fn alea(&mut self) -> f32 {
        self.hasard = self.hasard.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.hasard >> 8) as f32 / (1 << 24) as f32
    }
    fn note(&mut self, nom: &str, vol: f32, cote: f32, ton: f32, retard: f32, voie: Option<usize>) {
        let Some(n) = self.sons.get(nom).map(Vec::len) else { return };
        // Jamais la même variante deux fois de suite, à peine plus haute ou plus basse.
        let mut i = (self.alea() * n as f32) as usize % n;
        if self.dernier.get(nom) == Some(&i) {
            i = (i + 1) % n
        }
        let (bus, rang) = famille(nom);
        let ton = if bus == Bus::Musique { 1. } else { ton * (0.975 + self.alea() * 0.05) };
        let son = self.sons[nom][i].1.clone();
        self.dernier.insert(nom.into(), i);
        let c = cote.clamp(-0.7, 0.7);
        let (s, k) = (((if c <= 0. { c + 1. } else { c }) * std::f32::consts::FRAC_PI_2).sin_cos(), c <= 0.);
        let gain = if k { [1., s.1, 0., s.0] } else { [s.1, 0., s.0, 1.] }.map(|g| g * vol);
        self.envoyer(Ordre::Jouer(Note { son, gain, pas: ton as f64, retard: retard as f64, voie, bus, rang, dehors: nom == "shift-coupe" }))
    }
    pub fn faire(&mut self, b: Bruit) {
        self.relever();
        match b {
            Bruit::Taire(i) => self.envoyer(Ordre::Taire(i)),
            Bruit::Jouer { nom, .. } if nom == "shift" => self.shift(),
            // Jeté par une prise, il est déjà tombé.
            Bruit::Jouer { nom, .. } if nom == "chute" && self.temps - self.tombe < 0.2 => {}
            Bruit::Jouer { nom, vol, cote, ton, retard, voie } => {
                let f = if ["coup-", "garde-", "souffle-"].iter().any(|t| nom.starts_with(t)) { nom.rsplit_once('-').map(|(_, f)| f) } else { None };
                let k = f.and_then(|f| self.r.forces.get(f)).copied().unwrap_or(1.);
                self.note(&nom, vol * k, cote, ton, retard, voie);
                self.autour(&nom, cote, retard)
            }
        }
    }
    /// Ce qu'un son entraîne : l'os sous le poing, l'eau sous le pied, la porte qui gémit, le public qui crie.
    fn autour(&mut self, nom: &str, cote: f32, retard: f32) {
        let eau = self.eau();
        if nom.starts_with("coup-") || nom.starts_with("garde-") || nom == "parade" {
            self.echange = self.temps
        }
        // Le vide finit à l'instant de l'impact, là où l'air du coup passe.
        let passe = if nom.starts_with("charge-") { 0.70 } else if nom.starts_with("souffle-") && nom.ends_with("-special") { 0.222 } else if nom.starts_with("souffle-") && nom.ends_with("-lourd") { 0.162 } else { 0. };
        let c = self.r.partie.creux;
        if passe > 0. && c > 0. {
            self.envoyer(Ordre::Creux((retard + passe - c).max(0.), c, 0.16))
        }
        let force = nom.strip_prefix("coup-").and_then(|n| n.rsplit_once('-')).map(|(_, f)| f);
        if let Some(f) = force {
            for (s, v, chance) in self.r.compagnons.get(f).cloned().unwrap_or_default() {
                if self.alea() < chance {
                    let r = retard + self.alea() * 0.006;
                    self.note(&s, v, cote, 1., r, None)
                }
            }
            let (chaud, cri, chance) = match f {
                "leger" => (0.025, "", 0.),
                "moyen" => (0.05, "foule-oh", 0.08),
                "lourd" => (0.12, "foule-oh", 0.55),
                "special" => (0.22, "foule-ouh", 1.),
                _ => (0.6, "foule-acclame", 1.),
            };
            self.chaleur = (self.chaleur + chaud).min(1.);
            self.crier(cri, chance, retard + 0.16);
            if f == "super" {
                self.note("porte-lourde", 0.9, 0., 1., retard + 0.10, None)
            } else if f == "special" || f == "lourd" && self.alea() < 0.4 {
                self.note("porte", 0.7, 0., 1., retard + 0.12, None)
            }
            return;
        }
        if nom.starts_with("pas-") || nom.starts_with("course-") {
            let v = if nom.starts_with("pas-") { 0.6 } else { 1. };
            return self.note(&format!("eclabousse-{eau}"), v, cote, 1., retard, None);
        }
        match nom {
            "dash" | "bond" | "saut" => self.note(&format!("eclabousse-{eau}"), 0.8, cote, 1., retard, None),
            "reception" | "super-saut" => self.note(&format!("eclabousse-{eau}"), 1.2, cote, 1., retard, None),
            "chute" | "marteau" => {
                self.note(&format!("plouf-{eau}"), 1., cote, 1., retard, None);
                if nom == "marteau" {
                    self.note("porte-lourde", 0.7, 0., 1., retard + 0.12, None)
                }
                self.chaleur = (self.chaleur + 0.08).min(1.);
                self.crier("foule-ouh", 0.4, retard + 0.2)
            }
            "mur" => self.note("porte", 1., cote, 1., retard + 0.08, None),
            "parade" => {
                self.chaleur = (self.chaleur + 0.25).min(1.);
                self.crier("foule-oh", 1., retard + 0.12)
            }
            "saisie" => self.crier("foule-ouh", 0.5, retard + 0.3),
            "temps" => self.crier("foule-rale", 1., 0.4),
            "ko" => {
                self.chaleur = 1.;
                self.cri = self.temps + 3.;
                // Au bout de la troisième manche, c'est la porte qu'on doit entendre céder : le public n'éclate qu'après.
                let cede = self.eau() == 3;
                if !cede {
                    self.note("porte-lourde", 1., 0., 1., 0.10, None)
                }
                self.note("foule-ko", self.r.partie.public, 0., 1., if cede { 1.75 } else { 0.22 }, None);
                self.note("fete", 0.9, 0., 1., 0.7, None)
            }
            // La porte s'arrache au dernier K.O. : le gond saute à 26 images, l'eau suit.
            "rupture" => {
                // Le public se tait quand la tôle bascule : elle s'abat à l'image 71.
                self.envoyer(Ordre::Creux(retard + 71. / 60. - 0.15, 0.15, 0.40));
                self.note("trombe", 1., cote * 0.6, 1., retard + 0.45, None)
            }
            // La phrase de fin répond au coup de gong.
            "gagne" => self.note("victoire", 1., 0., 1., 0.55, None),
            "perdu" => self.note("defaite", 1., 0., 1., 0.9, None),
            _ => {}
        }
    }
    /// Le public réagit, mais jamais deux fois de suite dans le même souffle.
    fn crier(&mut self, nom: &str, chance: f32, retard: f32) {
        let p = self.r.partie.public;
        if nom.is_empty() || p <= 0. || self.temps < self.cri || self.alea() > chance * p {
            return;
        }
        self.cri = self.temps + 1.4 + self.alea();
        let c = (self.alea() - 0.5) * 0.8;
        self.note(nom, (0.7 + 0.3 * self.chaleur) * p.min(1.5), c, 1., retard, None)
    }
    fn eau(&self) -> usize {
        self.lieu.eau.get((self.manche.max(1) - 1) as usize).or(self.lieu.eau.last()).copied().unwrap_or(1).clamp(1, 3)
    }

    // ── Musique et lieu ───────────────────────────────────────────────────
    fn boucle(&mut self, place: usize, gain: f32, temps: f32, mesure: u32) {
        if (self.gains[place] - gain).abs() > 0.004 {
            self.gains[place] = gain;
            self.envoyer(Ordre::Gain { place, gain, temps, mesure })
        }
    }
    fn musique(&mut self, combat: [f32; 6], menu: [f32; 2], temps: f32, en_mesure: bool) {
        for (i, g) in combat.into_iter().enumerate() {
            self.boucle(COMBAT + i, g, temps, if en_mesure { MESURE[0] } else { 0 })
        }
        for (i, g) in menu.into_iter().enumerate() {
            self.boucle(MENU + i, g, temps, if en_mesure { MESURE[1] } else { 0 })
        }
    }
    fn ouvrir_musique(&mut self, v: f32) {
        if self.voile != v {
            self.voile = v;
            self.envoyer(Ordre::Voile(v))
        }
    }
    fn presence(&mut self, v: f32) {
        if self.fond != v {
            self.fond = v;
            self.envoyer(Ordre::Fond(v))
        }
    }
    /// Règle les fonds du lieu selon le moment, l'eau et l'ardeur du public.
    fn fonds(&mut self, temps: f32) {
        let part = match self.moment {
            Moment::Menu | Moment::Selection => 0.7,
            Moment::Pause => 0.35,
            _ => 1.,
        };
        let en_jeu = matches!(self.moment, Moment::Combat | Moment::Pause | Moment::Versus | Moment::Resultat);
        let (eau, c) = (if en_jeu { self.eau() } else { 1 }, self.chaleur);
        for (i, (nom, ..)) in BOUCLES.iter().enumerate().skip(MENU + 2) {
            let base = self.lieu.fonds.get(*nom).copied();
            let murmure = self.lieu.fonds.get("murmure").copied().unwrap_or(0.) * self.r.partie.public.min(1.5);
            let g = match *nom {
                "murmure" if en_jeu => murmure * (1. - 0.6 * c),
                "murmure" => 0.25 * murmure,
                "chaude" if en_jeu => murmure * (c * 1.3 - 0.25).clamp(0., 1.),
                "filets" => [0., 0.8, 0.6][eau - 1],
                "cataracte" => [0., 0., 0.8][eau - 1],
                _ => base.unwrap_or(0.),
            };
            // Par vingtièmes : le public bouge sans cesse, inutile d'en informer la carte son à chaque image.
            self.boucle(i, (g * part * 20.).round() / 20., temps, 0)
        }
    }
    /// L'écran a changé. À appeler autant de fois qu'on veut : rien ne se passe si on y est déjà.
    pub fn moment(&mut self, m: Moment) {
        self.relever();
        let avant = self.moment;
        if m == avant && self.gains.iter().any(|g| *g > 0.) {
            return;
        }
        self.moment = m;
        self.presence(1.);
        match m {
            Moment::Menu | Moment::Selection => {
                if self.gains[MENU] == 0. {
                    self.envoyer(Ordre::Rembobiner(1))
                }
                self.ouvrir_musique(1.);
                let r = if m == Moment::Selection { 1. } else { 0. };
                self.musique([0.; 6], [1., 0.], 0.8, false);
                self.boucle(MENU + 1, r, 0.05, MESURE[1])
            }
            Moment::Versus => self.musique([0.; 6], [0.; 2], 0.25, false),
            Moment::Combat if avant == Moment::Pause => self.ouvrir_musique(1.),
            Moment::Combat => {
                self.musique([0.; 6], [0.; 2], 0.3, false);
                self.ouvrir_musique(1.);
                (self.manche, self.chaleur, self.n) = (0, 0.1, i32::MAX)
            }
            Moment::Pause => self.ouvrir_musique(0.1),
            Moment::Resultat => self.musique([0.; 6], [0.; 2], 1.2, false),
        }
        self.fonds(0.6)
    }
    /// Qui se bat : `[voix]` de son.toml dit quelle gorge et quelle bête vont à qui. Un nom absent reste muet.
    pub fn voix(&mut self, qui: [&str; 2]) {
        let g = qui.map(|q| self.r.voix.get(q).cloned().unwrap_or_default());
        self.betes = g.each_ref().map(|g| g.bete.clone());
        self.qui = g.map(|g| g.voix)
    }
    /// Une bête parle peu : son cri doit rester un événement.
    fn grogner(&mut self, i: usize, geste: &str, vol: f32, pause: f32, retard: f32, cote: f32) {
        if self.betes[i].is_empty() || self.temps < self.gueule[i] {
            return;
        }
        self.gueule[i] = self.temps + pause;
        self.note(&format!("bete-{}-{geste}", self.betes[i]), vol, cote, 1., retard, Some(GUEULES + i))
    }
    /// Un combattant n'a qu'une bouche : `fort` coupe ce qu'il disait, sinon il faut qu'elle soit libre.
    fn dire(&mut self, i: usize, geste: &str, fort: bool, chance: f32, pause: f32, retard: f32, cote: f32) {
        if self.qui[i].is_empty() || !fort && self.temps < self.gorge[i] || self.alea() > chance {
            return;
        }
        let voie = Some(BOUCHES + i);
        if fort {
            self.envoyer(Ordre::Taire(BOUCHES + i))
        }
        self.gorge[i] = self.temps + pause + retard;
        self.note(&format!("voix-{}-{geste}", self.qui[i]), self.r.partie.cris, cote, 1., retard, voie)
    }
    /// Un son né d'un fait des règles, avec tout ce qu'il entraîne autour.
    fn entendre(&mut self, nom: &str, cote: f32) {
        self.note(nom, 1., cote, 1., 0., None);
        self.autour(nom, cote, 0.)
    }
    /// La bête coupe ce qu'elle disait : elle agit.
    fn rugir(&mut self, i: usize, geste: &str, vol: f32, cote: f32) {
        self.envoyer(Ordre::Taire(GUEULES + i));
        self.gueule[i] = 0.;
        self.grogner(i, geste, vol, 0.5, 0., cote)
    }
    /// L'ombre quitte le mur et touchera dans `avant` secondes : l'encre monte jusqu'à l'impact, plus vite s'il est proche.
    fn sortir(&mut self, i: usize, avant: f32, cote: f32) {
        let (encre, cri) = (0.40, 0.33);
        self.note("ombre-encre", 1., cote, (encre / avant.max(0.1)).clamp(1., 2.4), (avant - encre).max(0.), None);
        self.envoyer(Ordre::Taire(GUEULES + i));
        self.gueule[i] = 0.;
        self.grogner(i, "sortie", 0.7, 0.2, (avant - cri).max(0.), cote)
    }
    /// Ce coup-là peut tuer : musique et public se retirent jusqu'à l'impact, et s'effacent presque avant le tout dernier.
    /// Un coup léger part en 4 images : le vide dure ce que son élan permet.
    fn retenir(&mut self, d: &Duel, par: usize, degats: f64, avant: f32) {
        let (p, a, b) = (&d.physique, &d.c[par], &d.c[1 - par]);
        let serie = p.degats_mini.max(1. - p.degressif * a.combo as f64);
        if avant <= 0. || d.phase != Phase::Combat || (a.x - b.x).abs() > 2.5 || degats * serie < b.vie {
            return;
        }
        let dernier = a.manches + 1 >= p.manches;
        let (dure, fond) = if dernier { (0.30, 0.04) } else { (0.15, 0.40) };
        self.envoyer(Ordre::Creux((avant - dure).max(0.), dure.min(avant), fond))
    }
    fn souffrir(&mut self, d: &Duel, i: usize, fort: bool, ko: bool, cote: f32) {
        if ko {
            return self.dire(i, "ko", true, 1., 9., 0.05, cote);
        }
        // Dans un long enchaînement, le corps n'a plus d'air : il crie de moins en moins.
        let c = 1. / (1. + d.c[i].combo as f32 * 0.15);
        // Un coup léger sur trois seulement arrache un cri.
        self.dire(i, if fort { "grosse-douleur" } else { "douleur" }, fort, if fort { c } else { c / 3. }, 0.35, 0.03, cote)
    }
    /// La prise n'a pas d'élan ni d'impact dans les règles : ses sons suivent les images de ses gestes (prise, prise_tient, prise_dos et leurs subis).
    fn empoigner(&mut self, d: &Duel, i: usize, cote: [f32; 2]) {
        let (c, j) = (&d.c[i], 1 - i);
        let vu = std::mem::replace(&mut self.empoigne[i], if matches!(c.etat, Etat::Prise | Etat::Tient) { c.t } else { -1 });
        if vu == c.t {
            return;
        }
        if c.etat == Etat::Prise && c.t == 1 {
            // Les bras s'ouvrent et se referment : seule trace d'une prise ratée.
            self.note("souffle-toile-moyen", 0.6, cote[i], 1., (d.physique.prise - 1) as f32 / 60. - 0.10, Some(i))
        }
        if c.etat != Etat::Tient {
            return;
        }
        let ([jete, genou], sol) = (if c.dos { [21, 26] } else { [14, 21] }, chute_de_prise(c.dos));
        let eau = self.eau();
        if c.t == jete - 3 {
            self.retenir(d, i, d.physique.prise_degats, (d.physique.prise_duree - c.t) as f32 / 60.);
            self.dire(i, "gros-effort", true, 1., 0.3, 0., cote[i]);
            self.note("souffle-toile-lourd", 0.8, cote[i], 1., 3. / 60. - 0.15, None)
        } else if c.t == genou {
            self.note("reception", 0.8, cote[j], 0.95, 0., None);
            self.note(&format!("eclabousse-{eau}"), 1., cote[j], 1., 0., None)
        } else if c.t == sol {
            // Le corps est au sol ici ; les règles ne l'y comptent qu'à la fin de la prise.
            self.entendre("chute", cote[j]);
            self.tombe = self.temps
        }
    }
    fn gorges(&mut self, d: &Duel) {
        let cote = d.c.each_ref().map(|c| (c.x / 6.) as f32);
        for i in 0..2 {
            self.empoigner(d, i, cote)
        }
        for f in &d.faits {
            match *f {
                // L'effort sort juste avant l'impact, comme l'air du corps.
                Fait::Elan { par, coup } => {
                    let k = &d.camps[par].coups[coup];
                    self.retenir(d, par, k.degats, (k.debut - d.c[par].t) as f32 / 60.);
                    let avant = ((k.debut - d.c[par].t) as f32 / 60. - 0.06).max(0.);
                    if coup == NomCoup::Sweep {
                        // La jambe rase le sol : elle ouvre l'eau juste avant de faucher.
                        self.note(&format!("eclabousse-{}", self.eau()), 1.2, cote[par], 0.92, avant, None)
                    }
                    let (g, fort, chance) = if coup == NomCoup::Super {
                        ("grand-coup", true, 1.)
                    } else if k.fort >= 0.7 || coup == NomCoup::Percee {
                        ("gros-effort", true, 0.85)
                    } else {
                        ("effort", false, 0.45)
                    };
                    self.dire(par, g, fort, chance, 0.22, avant, cote[par]);
                    if coup == NomCoup::Super {
                        // Mise à mort : l'ombre se décolle du mur avec le corps.
                        self.sortir(par, avant + 0.06, cote[par])
                    }
                }
                Fait::Impact { par, coup, bloque: false, ko } => {
                    let (i, fort) = (1 - par, d.camps[par].coups[coup].fort >= 0.7);
                    if coup == NomCoup::Super {
                        self.rugir(par, "prise", 1., cote[par]);
                        self.note("ombre-touche", 1., cote[i], 1., 0.02, None)
                    }
                    self.souffrir(d, i, fort, ko, cote[i])
                }
                Fait::Ordre { par, avant, .. } => {
                    self.retenir(d, par, 80., avant as f32 / 60.);
                    self.sortir(par, avant as f32 / 60., cote[par]);
                    self.echange = self.temps
                }
                Fait::Guet(i) => self.rugir(i, "menace", 0.7, cote[i]),
                Fait::Morsure { par, ordre, x, bloque, ko, .. } => {
                    let (i, c) = (1 - par, (x / 6.) as f32);
                    self.rugir(par, if ordre == NomOrdre::Propre && !bloque { "prise" } else { "morsure" }, if bloque { 0.7 } else { 1. }, c);
                    self.echange = self.temps;
                    if !bloque {
                        self.note("ombre-touche", 0.9, c, 1., 0., None);
                        self.chaleur = (self.chaleur + 0.10).min(1.);
                        self.crier("foule-oh", 0.35, 0.16);
                        self.souffrir(d, i, ordre == NomOrdre::Propre, ko, cote[i])
                    }
                }
                // Les mâchoires se referment dans le vide.
                Fait::Manquee { par, x, .. } => self.rugir(par, "morsure", 0.45, (x / 6.) as f32),
                Fait::Blessure { par, x } => {
                    let c = (x / 6.) as f32;
                    self.rugir(1 - par, "blessure", 1., c);
                    self.note("ombre-touche", 0.8, c, 1.12, 0., None);
                    self.crier("foule-ouh", 1., 0.2)
                }
                Fait::Rentree(i) => self.grogner(i, "retrait", 0.45, 1., 0., cote[i]),
                // Un croc arraché claque tout de suite ; un croc payé claque en arrivant chez l'autre, 40 images plus tard.
                Fait::Croc { vers, combien, paye } if combien >= 0.99 => self.note("croc-ferme", 0.7, cote[vers], 1., if paye { 40. / 60. } else { 0.04 }, None),
                Fait::GardeJuste(i) => self.entendre("parade", cote[i]),
                Fait::Saisie(i) => self.entendre("saisie", cote[i]),
                // Les mains sont arrachées, puis les deux reculent.
                Fait::Echappee => {
                    let c = (cote[0] + cote[1]) / 2.;
                    self.note("garde-toile-lourde", 0.7, c, 1., 0., None);
                    self.note("reprise", 1., c, 1., 0.05, None)
                }
                Fait::GardeBrisee(i) => {
                    self.note("garde-metal-lourde", 1., cote[i], 0.8, 0., None);
                    self.crier("foule-ouh", 0.8, 0.2)
                }
                // Cueilli dans son élan ou à son retour : l'os prend tout, et le public l'a vu.
                Fait::Contre(i) | Fait::Punition(i) => {
                    self.note("os", 1., cote[i], 0.85, 0.01, None);
                    self.crier("foule-ouh", if matches!(f, Fait::Contre(_)) { 0.7 } else { 0.35 }, 0.18)
                }
                // Pas assez de crocs : l'ombre ne part pas, et ça s'entend.
                Fait::Refus(i) => self.note("refuse", 0.7, cote[i], 1., 0., None),
                Fait::Blindage(i) => self.note("garde-metal-lourde", 0.7, cote[i], 0.85, 0., None),
                Fait::Riposte(i) | Fait::Rupture(i) => {
                    self.rugir(i, "prise", 1., cote[i]);
                    self.note("ombre-touche", 1., cote[i], 0.85, 0., None);
                    self.dire(i, "gros-effort", true, 1., 0.3, 0., cote[i]);
                    self.crier("foule-oh", 1., 0.2)
                }
                // Le corps et l'ombre échangent leur place : l'encre coule deux fois plus vite.
                Fait::Permutation { de, vers, .. } => {
                    self.note("ombre-encre", 0.8, (de / 6.) as f32, 2., 0., None);
                    self.note("ombre-encre", 0.8, (vers / 6.) as f32, 2.4, 0.05, None)
                }
                Fait::Echo { par, bloque: false, ko } => {
                    let i = 1 - par;
                    self.rugir(par, "morsure", 0.8, cote[i]);
                    self.note("ombre-touche", 0.7, cote[i], 1., 0., None);
                    if ko {
                        self.souffrir(d, i, true, true, cote[i])
                    }
                }
                // Le monde se tait ; la première chose qui revient, c'est la bête.
                Fait::Shift(i) => self.rugir(i, "victoire", 1., cote[i]),
                Fait::FinShift(i) => self.rugir(i, "retrait", 1., cote[i]),
                Fait::Saut(i) | Fait::SuperSaut(i) => self.dire(i, "effort", false, 0.25, 0.3, 0., cote[i]),
                Fait::Fin(par) => {
                    // Il a gagné, il reprend son air : ni l'un ni l'autre ne fanfaronne.
                    self.dire(par, "souffle", true, 1., 1.6, 1.1, cote[par]);
                    self.gueule[par] = 0.;
                    self.grogner(par, "victoire", 0.8, 9., 1.6, cote[par])
                }
                _ => {}
            }
        }
        // Au calme, on entend celui qui n'en peut plus.
        for i in 0..2 {
            if d.phase == Phase::Combat && d.c[i].vie < d.physique.vie * 0.45 && self.temps - self.echange > 0.5 {
                self.dire(i, "souffle", false, 1., 2.4, 0., cote[i])
            }
            if d.phase == Phase::Combat && self.temps - self.echange > 0.7 {
                // Personne ne frappe : on entend les deux ombres respirer sur le mur.
                let p = 4. + 3. * self.alea();
                self.grogner(i, "attente", 1., p, 0., cote[i])
            }
        }
    }
    /// Suit le match : à appeler une fois par image pendant le combat.
    pub fn suivre(&mut self, d: &Duel) {
        self.relever();
        if self.moment != Moment::Combat {
            return;
        }
        let dt = (d.n.saturating_sub(self.n)).clamp(0, 10) as f32 / 60.;
        self.n = d.n;
        self.temps += dt;
        self.chaleur *= (-dt / 7.).exp();
        self.gorges(d);
        if d.manche != self.manche {
            // Nouvelle manche : l'eau a monté, la musique repart du début.
            self.manche = d.manche;
            self.envoyer(Ordre::Rembobiner(0));
            self.musique([1., 0.9, 0., 0., 0., 0.], [0.; 2], 0.05, false)
        }
        let vie = d.c.iter().map(|c| c.vie / d.physique.vie.max(1.)).fold(1., f64::min);
        let decisive = d.c.iter().all(|c| c.manches + 1 >= d.physique.manches);
        let vif = |b: bool| if b { 1. } else { 0. };
        match d.phase {
            Phase::Annonce => {}
            Phase::Combat => {
                let danger = vie < self.r.partie.danger;
                let couches = [1., 1., vif(d.manche >= 2 || self.chaleur > 0.55), 1. - 0.25 * vif(danger), vif(danger), vif(decisive || danger && d.manche >= 2)];
                self.musique(couches, [0.; 2], 0.03, true);
                // Gros plan : le monde passe derrière un mur, le coup le rouvre.
                self.ouvrir_musique(if d.plan > 0 { 0.12 } else { 1. })
            }
            // Le coup de grâce coupe l'orchestre.
            Phase::Ko | Phase::Victoire | Phase::Fini => self.musique([0.; 6], [0.; 2], 0.12, false),
        }
        // On se tourne autour : la musique et le port reculent. Un coup part : tout revient.
        let calme = d.phase == Phase::Combat && self.temps - self.echange > 0.45;
        let (froid, c) = (self.r.partie.froid, (self.chaleur * 1.3).min(1.));
        // Par vingtièmes : inutile d'en parler à la carte son à chaque image.
        let chaud = ((froid + (1. - froid) * c) * 20.).round() / 20.;
        self.presence(if calme { self.r.partie.calme * chaud } else { chaud });
        if let Some([a, b]) = self.lieu.corne
            && self.temps > self.corne
            && d.phase == Phase::Combat
        {
            self.corne = self.temps + a + (b - a) * self.alea();
            self.note("corne", 0.9, 0., 1., 0., None)
        }
        self.fonds(0.5)
    }
    /// Le SHIFT : une inspiration, le silence, puis tout revient d'un coup.
    pub fn shift(&mut self) {
        self.relever();
        let d = self.r.partie.silence;
        self.note("shift-coupe", 1., 0., 1., 0., None);
        self.envoyer(Ordre::Couper(d));
        // Le mélange est figé pendant la coupure : un son lancé maintenant attend la fin.
        self.note("shift-retour", 1., 0., 1., 0.012, None);
        self.chaleur = 1.;
        self.crier("foule-acclame", 1., 0.5)
    }
    pub fn menu(&mut self, nom: &str) {
        self.faire(Bruit::Jouer { nom: nom.into(), vol: 1., cote: 0., ton: 1., retard: 0., voie: None })
    }
    /// Coupe les bruits en cours ; la musique et le lieu continuent.
    pub fn silence(&mut self) {
        self.envoyer(Ordre::ToutTaire)
    }
}
