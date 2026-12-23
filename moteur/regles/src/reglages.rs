//! Ce qui se règle : les coups, la physique, et ce que chaque combattant y change.

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[repr(usize)]
pub enum NomCoup {
    Jab,
    Cross,
    Hook,
    Kick,
    Uppercut,
    Sweep,
    Percee,
    Super,
    AirPunch,
    AirKick,
    AirUppercut,
    AirSmash,
}
pub const NB_COUPS: usize = 12;
pub const COUPS: [NomCoup; NB_COUPS] = [
    NomCoup::Jab,
    NomCoup::Cross,
    NomCoup::Hook,
    NomCoup::Kick,
    NomCoup::Uppercut,
    NomCoup::Sweep,
    NomCoup::Percee,
    NomCoup::Super,
    NomCoup::AirPunch,
    NomCoup::AirKick,
    NomCoup::AirUppercut,
    NomCoup::AirSmash,
];
impl NomCoup {
    /// Nom dans les fichiers de réglages.
    pub fn nom(self) -> &'static str {
        [
            "jab", "cross", "hook", "kick", "uppercut", "sweep", "percee", "super", "air_punch", "air_kick",
            "air_uppercut", "air_smash",
        ][self as usize]
    }
    pub fn lire(s: &str) -> Option<Self> {
        COUPS.into_iter().find(|c| c.nom() == s)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Reaction {
    /// Tête en arrière.
    Haut,
    /// Plié en deux.
    Ventre,
    /// Projeté en l'air.
    Envol,
    /// Jambes fauchées.
    Fauche,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Hauteur {
    /// Se bloque debout ou accroupi.
    Milieu,
    /// Se bloque debout seulement.
    Haut,
    /// Se bloque accroupi seulement.
    Bas,
}

/// Ce qui peut couper un coup une fois qu'il a touché : des coups, « dash », « saut ».
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Suite(u16);
impl Suite {
    const DASH: u16 = 1 << 12;
    const SAUT: u16 = 1 << 13;
    pub fn coup(self, n: NomCoup) -> bool {
        self.0 >> n as usize & 1 == 1
    }
    pub fn dash(self) -> bool {
        self.0 & Self::DASH != 0
    }
    pub fn saut(self) -> bool {
        self.0 & Self::SAUT != 0
    }
    pub fn mettre(&mut self, nom: &str, oui: bool) -> bool {
        let bit = match nom {
            "dash" => Self::DASH,
            "saut" => Self::SAUT,
            n => match NomCoup::lire(n) {
                Some(c) => 1 << c as usize,
                None => return false,
            },
        };
        if oui { self.0 |= bit } else { self.0 &= !bit }
        true
    }
    pub fn noms(self) -> Vec<&'static str> {
        let mut l: Vec<_> = COUPS.into_iter().filter(|&c| self.coup(c)).map(NomCoup::nom).collect();
        if self.dash() {
            l.push("dash")
        }
        if self.saut() {
            l.push("saut")
        }
        l
    }
}
impl<'de> Deserialize<'de> for Suite {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let mut s = Suite::default();
        for n in Vec::<String>::deserialize(d)? {
            if !s.mettre(&n, true) {
                return Err(serde::de::Error::custom(format!("suite inconnue : « {n} »")));
            }
        }
        Ok(s)
    }
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Coup {
    /// Images avant l'impact, images où il peut toucher, images pour revenir en garde.
    pub debut: i32,
    pub actif: i32,
    pub retour: i32,
    pub degats: f64,
    /// Arrêt sur l'impact, commun aux deux combattants.
    pub gel: i32,
    /// Images pendant lesquelles l'adversaire ne peut rien faire : touché, ou en garde.
    pub etourdi: i32,
    pub bloque: i32,
    pub recul: f64,
    /// Distance que le coup peut rattraper, et nombre d'images du pas.
    pub avance: f64,
    pub pas: i32,
    pub reaction: Reaction,
    pub hauteur: Hauteur,
    pub suite: Suite,
    /// Poids du coup à l'image et à l'oreille, de 0 à 2.
    pub fort: f64,
    /// Vitesse donnée au corps projeté, en mètres par image : vers l'avant, vers le haut.
    #[serde(default)]
    pub lance: Option<[f64; 2]>,
    /// Le coup touche un adversaire jusqu'à cette hauteur au-dessus de soi.
    pub plafond: f64,
    #[serde(default)]
    pub air: bool,
    /// Écrase au sol au lieu de projeter : la victime rebondit.
    #[serde(default)]
    pub marteau: bool,
}

/// Le même bouton répété déroule une série : `serie.leger.jab = "cross"`.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Serie(pub [Option<NomCoup>; NB_COUPS]);
impl<'de> Deserialize<'de> for Serie {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let mut s = Serie::default();
        for (a, b) in std::collections::BTreeMap::<String, NomCoup>::deserialize(d)? {
            let a = NomCoup::lire(&a).ok_or_else(|| serde::de::Error::custom(format!("coup inconnu : « {a} »")))?;
            s.0[a as usize] = Some(b);
        }
        Ok(s)
    }
}
impl Serie {
    #[inline]
    pub fn apres(&self, n: Option<NomCoup>) -> Option<NomCoup> {
        n.and_then(|n| self.0[n as usize])
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Series {
    pub leger: Serie,
    pub lourd: Serie,
    pub air: Serie,
}

macro_rules! physique {
    ($($(#[$doc:meta])* $nom:ident : $t:ty),* $(,)?) => {
        /// Tout ce qui n'appartient pas à un coup. Vitesses en mètres par seconde, durées en images.
        #[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
        #[serde(deny_unknown_fields)]
        pub struct Physique { $($(#[$doc])* pub $nom: $t),* }
        impl Physique {
            /// Chaque réglage par son nom, pour l'éditeur.
            pub fn champs(&self) -> Vec<(&'static str, f64)> { vec![$((stringify!($nom), self.$nom as f64)),*] }
        }
    };
}
physique! {
    vie: f64,
    jauge: f64,
    jauge_depart: f64,
    /// Demi-longueur de la rue.
    mur: f64,
    /// Écart minimal entre deux corps debout.
    largeur: f64,
    depart: f64,
    manches: i32,
    /// Durée d'une manche, en secondes.
    duree: i32,
    /// Images du gros plan du grand spécial, et image du coup où il commence.
    gros_plan: i32,
    charge: i32,
    marche: f64,
    recule: f64,
    course: f64,
    saut: f64,
    super_saut: f64,
    double_saut: f64,
    saut_lateral: f64,
    poursuite: f64,
    /// En mètres par seconde au carré.
    pesanteur: f64,
    /// Images d'appel avant de quitter le sol.
    appel: i32,
    sauts_en_air: i32,
    dashs_en_air: i32,
    dash_air: i32,
    dash_air_longueur: f64,
    dash_air_coupe: i32,
    dash: i32,
    dash_longueur: f64,
    dash_coupe: i32,
    bond: i32,
    bond_longueur: f64,
    bond_coupe: i32,
    /// Part du retour d'un coup après laquelle toute action le coupe.
    coupe_retour: f64,
    couche: i32,
    releve: i32,
    /// Nombre de fois qu'un corps en l'air peut être retouché.
    envols: i32,
    /// Images pendant lesquelles une touche enfoncée trop tôt compte encore.
    tampon: i32,
    /// Perte de dégâts à chaque coup d'une même série, et part minimale.
    degressif: f64,
    degats_mini: f64,
}

/// Gestes du spécial à charges.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GesteCharge {
    Lancer,
    LancerAir,
    Declencher,
}
/// La charge explosive, pour les combattants dont la fiche dit `charges = true`.
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Charges {
    /// Images au sol avant qu'elle explose seule.
    pub meche: i32,
    /// Portée de l'explosion, jusqu'au milieu du corps touché.
    pub rayon: f64,
    /// Chute, en mètres par image au carré.
    pub poids: f64,
    /// Durée du vol, lancée du sol ou en l'air.
    pub vol: i32,
    pub vol_air: i32,
    /// Distance du lancer : en arrière, sans direction, en avant.
    pub portees: [f64; 3],
    /// L'explosion.
    pub degats: f64,
    pub gel: i32,
    pub bloque: i32,
    /// Vitesse donnée au corps soufflé : de côté, vers le haut.
    pub souffle: [f64; 2],
    /// Le choc de la charge reçue en plein vol.
    pub degats_vol: f64,
    pub gel_vol: i32,
    pub etourdi_vol: i32,
    pub bloque_vol: i32,
    /// Pour chaque geste : image où il agit, et durée.
    pub lancer: [i32; 2],
    pub lancer_air: [i32; 2],
    pub declencher: [i32; 2],
}
impl Charges {
    pub fn geste(&self, g: GesteCharge) -> [i32; 2] {
        match g {
            GesteCharge::Lancer => self.lancer,
            GesteCharge::LancerAir => self.lancer_air,
            GesteCharge::Declencher => self.declencher,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
struct Brut {
    physique: Physique,
    serie: Series,
    charges: Charges,
    coups: toml::Table,
}

/// Le fichier `regles.toml`, commun à tous.
#[derive(Clone, Debug, PartialEq)]
pub struct Regles {
    pub physique: Physique,
    pub serie: Series,
    pub charges: Charges,
    coups: toml::Table,
}
impl Regles {
    pub fn lire(texte: &str) -> Result<Self, String> {
        let b: Brut = toml::from_str(texte).map_err(|e| e.to_string())?;
        let c = b.charges;
        if c.vol < 1 || c.vol_air < 1 || [c.lancer, c.lancer_air, c.declencher].iter().any(|[a, f]| *a < 1 || f <= a) {
            return Err("[charges] un vol dure au moins 1 image, et chaque geste agit avant sa fin".into());
        }
        let r = Regles { physique: b.physique, serie: b.serie, charges: c, coups: b.coups };
        r.table(None)?;
        Ok(r)
    }
    /// Les coups d'un combattant : ceux de tout le monde, plus ce que sa fiche change (`[coups.jab]`).
    pub fn table(&self, propre: Option<&toml::Table>) -> Result<Table, String> {
        if let Some(n) = propre.and_then(|t| t.keys().find(|k| NomCoup::lire(k).is_none())) {
            return Err(format!("coup inconnu : « {n} »"));
        }
        let mut l = Vec::with_capacity(NB_COUPS);
        for c in COUPS {
            let mut t = self.coups.get(c.nom()).and_then(|v| v.as_table()).cloned().ok_or(format!("il manque [coups.{}]", c.nom()))?;
            if let Some(p) = propre.and_then(|p| p.get(c.nom())).and_then(|v| v.as_table()) {
                t.extend(p.clone());
            }
            let k = Coup::deserialize(t).map_err(|e| format!("[coups.{}] {}", c.nom(), e.message()))?;
            if k.debut < 1 || k.actif < 1 || k.retour < 1 || k.pas < 1 {
                return Err(format!("[coups.{}] debut, actif, retour et pas valent au moins 1", c.nom()));
            }
            l.push(k);
        }
        Ok(Table(l.try_into().unwrap()))
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Table([Coup; NB_COUPS]);
impl std::ops::Index<NomCoup> for Table {
    type Output = Coup;
    #[inline]
    fn index(&self, n: NomCoup) -> &Coup {
        &self.0[n as usize]
    }
}
impl std::ops::IndexMut<NomCoup> for Table {
    fn index_mut(&mut self, n: NomCoup) -> &mut Coup {
        &mut self.0[n as usize]
    }
}
/// Distance entre les deux corps à laquelle chaque coup touche juste, mesurée sur les gestes.
pub type Portees = [f64; NB_COUPS];

/// Tout ce qui change d'un combattant à l'autre dans les règles.
#[derive(Clone, Debug)]
pub struct Camp {
    pub coups: Table,
    pub portees: Portees,
    /// Coups aériens : de combien celui qui frappe vole plus bas que l'autre pour toucher juste. Mesuré sur les gestes.
    pub ecarts: Portees,
    /// Vitesse de déplacement, 1 pour la normale.
    pub allure: f64,
    /// Son spécial lance des charges ; le grand spécial passe sur bas + spécial.
    pub charges: bool,
}
