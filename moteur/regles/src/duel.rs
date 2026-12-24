//! Un duel : deux corps, leurs commandes, et ce qui leur arrive.

use crate::ombre::{Echo, NomOrdre, Ombre, Voyage};
use crate::{BOUTONS, Bouton, Camp, Charges, Commande, Coup, Crocs, GesteCharge, Hauteur, NomCoup, Phare, Physique, Portees, Reaction, Regles, Rupture, Series, Shift, Suite, Trait, lisse};
use NomCoup::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Etat {
    Libre,
    Accroupi,
    Appel,
    Saut,
    Dash,
    DashAir,
    Course,
    Bond,
    Coup,
    /// Lance une charge, ou la fait sauter.
    Geste,
    Touche,
    Bloque,
    Envol,
    Couche,
    Releve,
    Ko,
    Victoire,
    /// Le buste passe sous le coup ; un contre peut en partir.
    Esquive,
    /// Tend les bras pour saisir ; `t` avant, pendant et après la saisie.
    Prise,
    /// Tient l'autre, ou est tenu : la projection dure `prise_duree` images.
    Tient,
    Tenu,
    /// Les deux se repoussent.
    Echappe,
    /// Souffle qui repousse celui qui frappait.
    Rupture,
    /// Vient de prendre la place de son ombre.
    Permute,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    Annonce,
    Combat,
    Ko,
    Victoire,
    Fini,
}

#[derive(Clone, Copy, Debug)]
pub struct Combattant {
    pub x: f64,
    pub y: f64,
    pub vx: f64,
    pub vy: f64,
    /// 1 vers la droite, -1 vers la gauche.
    pub face: f64,
    pub etat: Etat,
    /// Images passées dans cet état.
    pub t: i32,
    pub coup: Option<NomCoup>,
    /// Le coup en cours a touché.
    pub touche: bool,
    pub geste: GesteCharge,
    /// Distance visée par le lancer.
    pub lancee: f64,
    pub vie: f64,
    /// Vie perdue mais récupérable en frappant : elle s'ajoute à `vie` sur la barre.
    pub grise: f64,
    /// Images de SHIFT restantes.
    pub shift: i32,
    /// Crans du génie propre au combattant, et images depuis le dernier.
    pub crans: i32,
    pub age_crans: i32,
    /// Le coup en cours est une frappe juste ; il porte ce bonus de dégâts ; il a été chargé tant d'images.
    pub juste: bool,
    pub bonus: f64,
    pub tenue: i32,
    /// L'élan a déjà encaissé un coup.
    pub encaisse: bool,
    /// Images pendant lesquelles il ne peut pas être saisi.
    pub sauf_prise: i32,
    /// Une volte par garde adverse : il faut la laisser respirer avant de pouvoir recommencer.
    pub volte_en_garde: bool,
    /// Prise vers l'arrière : les côtés s'échangent.
    pub dos: bool,
    /// Sens de la roulade au relevé.
    pub roule: f64,
    /// Morsures reçues dans la série en cours.
    pub mordu: i32,
    /// Dernier coup reçu, et images d'immobilité restantes.
    pub recu: Option<NomCoup>,
    pub reste: i32,
    pub recul: f64,
    pub age_recul: i32,
    /// Garde tenue pendant que l'autre attaque.
    pub garde: bool,
    /// Marche en cours : -1 recule, 1 avance.
    pub marche: f64,
    /// Distance parcourue depuis le début de la marche ou de la course.
    pub pas: f64,
    pub combo: i32,
    pub degats_combo: f64,
    pub envols: i32,
    /// Le coup en cours suit un autre coup : son pas va plus loin.
    pub suite: bool,
    /// Écrasé au sol : 1 en descente, 2 pendant le rebond.
    pub ecrase: u8,
    /// Rebonds déjà pris dans cette série : bit 0 au sol, bit 1 contre le bord.
    pub rebonds: i32,
    pub sauts: i32,
    pub dashs: i32,
    /// Images depuis le double saut : le corps fait un tour sur lui-même.
    pub vrille: i32,
    pub sens_air: f64,
    pub manches: i32,
}
impl Combattant {
    fn naitre(x: f64, face: f64, p: &Physique) -> Self {
        Combattant {
            x,
            y: 0.,
            vx: 0.,
            vy: 0.,
            face,
            etat: Etat::Libre,
            t: 0,
            coup: None,
            touche: false,
            geste: GesteCharge::Lancer,
            lancee: 0.,
            vie: p.vie,
            grise: 0.,
            shift: 0,
            crans: 0,
            age_crans: 0,
            juste: false,
            bonus: 1.,
            tenue: 0,
            encaisse: false,
            sauf_prise: 0,
            volte_en_garde: false,
            dos: false,
            roule: 0.,
            mordu: 0,
            recu: None,
            reste: 0,
            recul: 0.,
            age_recul: 99,
            garde: false,
            marche: 0.,
            pas: 0.,
            combo: 0,
            degats_combo: 0.,
            envols: 0,
            suite: false,
            ecrase: 0,
            rebonds: 0,
            sauts: p.sauts_en_air,
            dashs: p.dashs_en_air,
            vrille: 99,
            sens_air: 1.,
            manches: 0,
        }
    }
    pub(crate) fn poser(&mut self, e: Etat) {
        self.etat = e;
        self.t = 0;
        if e != Etat::Coup {
            self.coup = None
        }
        self.marche = 0.;
    }
    pub(crate) fn avant(&self, c: &Commande) -> bool {
        if self.face > 0. { c.droite } else { c.gauche }
    }
    pub(crate) fn arriere(&self, c: &Commande) -> bool {
        if self.face > 0. { c.gauche } else { c.droite }
    }
}

/// Une charge lancée : en vol puis au sol, où elle clignote avant d'exploser. Une seule en jeu par combattant.
#[derive(Clone, Copy, Debug)]
pub struct Charge {
    pub par: usize,
    /// Qui elle peut blesser : change quand elle est renvoyée.
    pub cible: usize,
    pub x: f64,
    pub y: f64,
    pub vx: f64,
    pub vy: f64,
    pub sol: bool,
    /// Images depuis le lancer, puis depuis qu'elle est au sol.
    pub t: i32,
    /// Images avant l'explosion demandée, -1 sinon.
    pub feu: i32,
    pub touche: bool,
    /// Dernière image où elle a été frappée.
    frappee: i32,
}

/// Ce qui vient d'arriver, pour l'image et le son.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fait {
    Elan { par: usize, coup: NomCoup },
    Impact { par: usize, coup: NomCoup, bloque: bool, ko: bool },
    GrosPlan(usize),
    Dash(usize),
    Bond(usize),
    Saut(usize),
    SuperSaut(usize),
    DoubleSaut(usize),
    DashAir(usize),
    Reception(usize),
    Chute(usize),
    Releve(usize),
    Marteau(usize),
    Mur(usize),
    Reprise(usize),
    Lancer { par: usize, x: f64, y: f64 },
    Pose { x: f64, y: f64 },
    Eteinte { x: f64, y: f64 },
    /// Renvoyée par celui qu'elle visait.
    Renvoi { par: usize, x: f64, y: f64 },
    /// La charge touche au passage, ou explose (`boum`).
    Souffle { par: usize, x: f64, y: f64, boum: bool, touche: bool, bloque: bool, ko: bool },
    /// Des crocs changent de camp. `paye` : dépensés par l'autre, ils arrivent après un voyage ; sinon arrachés, déjà arrivés.
    Croc { vers: usize, combien: f64, paye: bool },
    /// Coup demandé sans les crocs qu'il faut.
    Refus(usize),
    /// Coup reçu pendant l'élan, ou pendant le retour.
    Contre(usize),
    Punition(usize),
    /// Deux coups se heurtent.
    Choc,
    FrappeJuste(usize),
    GardeJuste(usize),
    GardeBrisee(usize),
    /// Un coup est passé à côté.
    Esquive(usize),
    Blindage(usize),
    Saisie(usize),
    Projection(usize),
    Echappee,
    Riposte(usize),
    Rupture(usize),
    Volte(usize),
    Permutation { par: usize, de: f64, vers: f64 },
    Shift(usize),
    FinShift(usize),
    /// Écho de la bête pendant le SHIFT.
    Echo { par: usize, bloque: bool, ko: bool },
    /// L'ombre se couche en embuscade.
    Guet(usize),
    /// L'ombre part à l'attaque : sa première image dangereuse vient dans `avant` images.
    Ordre { par: usize, ordre: NomOrdre, avant: i32 },
    /// L'attaque de l'ombre touche, ou se referme dans le vide.
    Morsure { par: usize, ordre: NomOrdre, x: f64, y: f64, bloque: bool, ko: bool },
    Manquee { par: usize, ordre: NomOrdre, x: f64 },
    /// La voilà de retour auprès de son combattant, prête à repartir.
    Rentree(usize),
    /// `par` a blessé la bête de l'autre.
    Blessure { par: usize, x: f64 },
    PhareAnnonce,
    Phare,
    FinPhare,
    Manche,
    Combat,
    Temps,
    Fin(usize),
}
/// Comptes tenus pour les essais : ce que deviennent les boutons pressés.
#[derive(Clone, Copy, Debug, Default)]
pub struct Appuis {
    pub presses: u32,
    /// Périmés sans avoir servi alors que le combattant pouvait agir.
    pub perdus: u32,
    pub servis: u32,
    pub attente: u32,
    pub attente_max: i32,
}

/// Ce qu'une position permet de couper, quand aucun coup n'est demandé.
#[derive(Clone, Copy, Default)]
struct Droits {
    course: bool,
    garde: bool,
    marche: bool,
}
#[derive(Clone, Copy, Default)]
pub(crate) struct Memoire {
    pub avant: Commande,
    /// Moment du dernier appui sur chaque bouton, s'il n'a pas encore servi.
    pub tampon: [Option<i32>; 8],
    /// Moment où chaque bouton s'est enfoncé pour de bon : le tenir ne le rajeunit pas.
    pub presse: [i32; 8],
    /// Directions tenues au moment de l'appui : bas + lourd reste un uppercut même si bas est relâché aussitôt.
    pub sens: [Option<Commande>; 8],
    /// Image du dernier appui vers l'arrière, et du précédent ; appuis pendant l'arrêt sur l'impact.
    pub recule: [i32; 2],
    pub juste: [i32; 2],
    libre: [bool; 8],
    /// Appuis faits pendant une action à soi : ils l'attendent jusqu'au bout.
    longue: [bool; 8],
    tape_sens: i32,
    tape_n: i32,
    /// Dernière image où bas était tenu, pour le grand saut.
    accroupie: i32,
    haute: bool,
    /// Saut qui poursuit un corps lancé en l'air.
    poursuite: bool,
}
impl Memoire {
    fn neuve() -> Self {
        Memoire { tape_n: -99, accroupie: -99, recule: [-99; 2], juste: [0; 2], ..Default::default() }
    }
}

pub(crate) const D: f64 = 1. / 60.;
/// Hauteur d'une charge posée.
const SOL_CHARGE: f64 = 0.1;
fn freine(t: f64) -> f64 {
    let u = 1. - t.clamp(0., 1.);
    1. - u * u * u
}
pub(crate) fn signe(x: f64) -> f64 {
    if x > 0. {
        1.
    } else if x < 0. {
        -1.
    } else {
        0.
    }
}
pub(crate) fn arrondi(x: f64) -> f64 {
    (x + 0.5).floor()
}
fn sens(c: &Commande) -> f64 {
    c.droite as i32 as f64 - c.gauche as i32 as f64
}

#[derive(Clone)]
pub struct Duel {
    pub physique: Physique,
    pub serie: Series,
    pub reglage_charges: Charges,
    pub camps: [Camp; 2],
    pub c: [Combattant; 2],
    /// Arrêt sur image en cours, et sa durée totale.
    pub gel: i32,
    pub gel_total: i32,
    /// Gros plan du grand spécial : images restantes, et qui le joue.
    pub plan: i32,
    pub auteur: usize,
    pub temps: i32,
    pub manche: i32,
    pub phase: Phase,
    pub age: i32,
    pub gagnant: Option<usize>,
    pub n: i32,
    pub entrainement: bool,
    pub faits: Vec<Fait>,
    pub charges: Vec<Charge>,
    pub reglage_crocs: Crocs,
    pub reglage_shift: Shift,
    pub reglage_rupture: Rupture,
    pub reglage_phare: Phare,
    /// Les crocs de chaque ombre. Avec ceux qui voyagent, il y en a toujours six.
    pub crocs: [f64; 2],
    pub voyages: Vec<Voyage>,
    pub ombres: [Ombre; 2],
    pub echos: Vec<Echo>,
    /// Images écoulées depuis le début de la manche, pour le phare.
    pub phare: i32,
    pub appuis: [Appuis; 2],
    /// Horloge des touches : elle s'arrête avec l'image, une touche tapée pendant l'arrêt n'est donc jamais perdue.
    pub(crate) h: i32,
    pub(crate) m: [Memoire; 2],
}

/// Mètres repris à chaque image quand deux corps en garde se serrent trop.
const DOUCEUR: f64 = 0.04;

impl Duel {
    pub fn nouveau(regles: &Regles, camps: [Camp; 2], entrainement: bool) -> Self {
        let physique = regles.physique;
        Duel {
            c: [Combattant::naitre(-physique.depart, 1., &physique), Combattant::naitre(physique.depart, -1., &physique)],
            temps: physique.duree * 60,
            physique,
            serie: regles.serie,
            reglage_charges: regles.charges,
            camps,
            gel: 0,
            gel_total: 0,
            plan: 0,
            auteur: 0,
            manche: 1,
            phase: Phase::Annonce,
            age: 0,
            gagnant: None,
            n: 0,
            entrainement,
            faits: Vec::with_capacity(16),
            charges: Vec::with_capacity(2),
            reglage_crocs: regles.crocs,
            reglage_shift: regles.shift,
            reglage_rupture: regles.rupture,
            reglage_phare: regles.phare,
            crocs: [regles.crocs.depart; 2],
            voyages: Vec::with_capacity(8),
            ombres: [Ombre::neuve(-physique.depart), Ombre::neuve(physique.depart)],
            echos: Vec::with_capacity(8),
            phare: 0,
            appuis: [Appuis::default(); 2],
            h: 0,
            m: [Memoire::neuve(); 2],
        }
    }
    pub fn portees(&self, i: usize) -> &Portees {
        &self.camps[i].portees
    }

    /// Avance d'une image.
    pub fn pas(&mut self, cmd: [Commande; 2]) {
        self.faits.clear();
        self.n += 1;
        if self.plan <= 0 && self.gel <= 0 {
            self.h += 1
        }
        for i in 0..2 {
            self.lire(i, &cmd[i])
        }
        if self.plan > 0 {
            self.plan -= 1;
            return self.retenir(cmd);
        }
        if self.gel > 0 {
            self.gel -= 1;
            return self.retenir(cmd);
        }
        self.age += 1;
        self.derouler();
        let actif = self.phase == Phase::Combat;
        if actif {
            self.crocs_vivre();
            for i in 0..2 {
                self.commander(i, &cmd[i])
            }
        }
        for i in 0..2 {
            self.c[i].volte_en_garde &= self.c[1 - i].etat == Etat::Bloque
        }
        // Aucun côté ne passe toujours le premier : l'ordre s'inverse à chaque image.
        let ordre = if self.n % 2 == 0 { [0, 1] } else { [1, 0] };
        for i in ordre {
            self.bouger(i, if actif { cmd[i] } else { Commande::default() }, cmd[1 - i], actif)
        }
        self.separer();
        if !self.choquer() {
            for i in ordre {
                self.frapper(i, cmd[1 - i])
            }
        }
        for i in ordre {
            self.saisir(i)
        }
        self.ombres_vivre(cmd, actif);
        self.mener(cmd, actif);
        self.retenir(cmd)
    }
    fn derouler(&mut self) {
        match self.phase {
            Phase::Annonce => {
                if self.age >= if self.manche == 1 { 60 } else { 50 } {
                    self.phase = Phase::Combat;
                    self.age = 0;
                    self.faits.push(Fait::Combat)
                }
            }
            Phase::Combat if !self.entrainement => {
                self.temps -= 1;
                if self.temps <= 0 {
                    let (a, b) = (self.c[0].vie, self.c[1].vie);
                    self.finir(if a == b { None } else { Some((a <= b) as usize) });
                    self.faits.push(Fait::Temps)
                }
            }
            Phase::Ko if self.age > 95 => {
                if let Some(g) = self.gagnant {
                    self.c[g].poser(Etat::Victoire);
                    self.c[g].manches += 1
                }
                self.phase = Phase::Victoire;
                self.age = 0
            }
            Phase::Victoire if self.age > if self.gagnant.is_none() { 60 } else { 110 } => {
                if self.c.iter().any(|c| c.manches >= self.physique.manches) {
                    self.phase = Phase::Fini;
                    self.age = 0;
                    self.faits.push(Fait::Fin(self.gagnant.unwrap_or(0)))
                } else {
                    self.relancer()
                }
            }
            _ => {}
        }
    }
    fn retenir(&mut self, cmd: [Commande; 2]) {
        self.m[0].avant = cmd[0];
        self.m[1].avant = cmd[1]
    }
    /// Une touche enfoncée un peu trop tôt compte quand même : elle est gardée quelques images.
    fn lire(&mut self, i: usize, c: &Commande) {
        let (h, n) = (self.h, self.n);
        let (gel, fige) = (self.gel, self.gel > 0 && self.c[i].etat == Etat::Coup && self.c[i].touche);
        let depuis = self.gel_total - gel;
        let j = self.physique;
        let maitre = self.phase == Phase::Combat && !matches!(self.c[i].etat, Etat::Touche | Etat::Bloque | Etat::Envol | Etat::Couche | Etat::Releve | Etat::Tenu | Etat::Ko | Etat::Victoire);
        let recule = self.c[i].arriere(c) && !self.c[i].arriere(&self.m[i].avant);
        let occupe = self.occupe(i);
        let compte = &mut self.appuis[i];
        let m = &mut self.m[i];
        if recule {
            m.recule = [n, m.recule[0]]
        }
        if c.bas {
            m.accroupie = h
        }
        // Frappé avant d'avoir pu agir : ce n'est pas un ordre refusé.
        if !maitre {
            m.libre = Default::default();
            m.longue = Default::default()
        }
        // Tant qu'elle reste enfoncée et n'a pas servi, elle ne se périme pas.
        for b in [Bouton::Leger, Bouton::Lourd, Bouton::Special, Bouton::Dash] {
            if c.tient(b) && m.avant.tient(b) && m.tampon[b as usize].is_some() {
                m.tampon[b as usize] = Some(h)
            }
        }
        for b in BOUTONS {
            if c.tient(b) && !m.avant.tient(b) {
                m.tampon[b as usize] = Some(h);
                m.sens[b as usize] = Some(*c);
                m.presse[b as usize] = h;
                m.libre[b as usize] = maitre;
                m.longue[b as usize] = occupe;
                if matches!(b, Bouton::Leger | Bouton::Lourd | Bouton::Special | Bouton::Dash) {
                    compte.presses += 1
                }
                if fige && matches!(b, Bouton::Leger | Bouton::Lourd) {
                    m.juste[if depuis >= j.juste_debut && depuis <= j.juste_fin { 0 } else { 1 }] += 1
                }
            }
        }
        for b in [Bouton::Leger, Bouton::Lourd, Bouton::Special, Bouton::Dash] {
            if m.tampon[b as usize].is_some_and(|t| h - t > if m.longue[b as usize] || occupe { j.tampon_long } else { j.tampon }) {
                m.tampon[b as usize] = None;
                compte.perdus += (m.libre[b as usize] && maitre) as u32
            }
        }
        // Deux appuis rapides dans la même direction font un dash.
        for (b, s) in [(Bouton::Gauche, -1), (Bouton::Droite, 1)] {
            if c.tient(b) && !m.avant.tient(b) {
                if m.tape_sens == s && n - m.tape_n < 13 {
                    m.tampon[Bouton::Dash as usize] = Some(h);
                    m.tape_sens = 0
                } else {
                    m.tape_sens = s;
                    m.tape_n = n
                }
            }
        }
    }
    /// Le corps est lancé dans une action choisie par le joueur.
    fn occupe(&self, i: usize) -> bool {
        matches!(self.c[i].etat, Etat::Coup | Etat::Geste | Etat::Prise | Etat::Esquive | Etat::Saut | Etat::DashAir | Etat::Dash | Etat::Bond | Etat::Permute | Etat::Tient | Etat::Rupture | Etat::Echappe)
    }
    pub(crate) fn demande(&self, i: usize, b: Bouton) -> bool {
        let long = self.m[i].longue[b as usize] || self.occupe(i);
        self.m[i].tampon[b as usize].is_some_and(|n| self.h - n <= if long { self.physique.tampon_long } else { self.physique.tampon })
    }
    pub(crate) fn prendre(&mut self, i: usize, b: Bouton) -> bool {
        let ok = self.demande(i, b);
        if ok {
            self.oublier(i, b)
        }
        ok
    }
    /// Le bouton a servi.
    pub(crate) fn oublier(&mut self, i: usize, b: Bouton) {
        if let Some(t) = self.m[i].tampon[b as usize].take()
            && !matches!(b, Bouton::Gauche | Bouton::Droite | Bouton::Haut | Bouton::Bas)
        {
            let (a, n) = (&mut self.appuis[i], self.h - t);
            a.servis += 1;
            a.attente += n as u32;
            a.attente_max = a.attente_max.max(n)
        }
    }
    fn relancer(&mut self) {
        self.charges.clear();
        self.voyages.clear();
        self.echos.clear();
        self.crocs = [self.reglage_crocs.depart; 2];
        self.phare = 0;
        self.manche += 1;
        self.phase = Phase::Annonce;
        self.age = 0;
        self.temps = self.physique.duree * 60;
        self.gagnant = None;
        for i in 0..2 {
            let (s, c) = ([-1., 1.][i], self.c[i]);
            self.c[i] = Combattant { manches: c.manches, ..Combattant::naitre(s * self.physique.depart, -s, &self.physique) };
            self.ombres[i] = Ombre::neuve(s * self.physique.depart)
        }
        self.faits.push(Fait::Manche)
    }
    pub(crate) fn finir(&mut self, g: Option<usize>) {
        self.phase = Phase::Ko;
        self.age = 0;
        self.gagnant = g
    }

    /// Le coup demandé par les touches, selon la position.
    fn choisir(&self, i: usize, c: &Commande, apres: Option<NomCoup>) -> Option<NomCoup> {
        let m = &self.c[i];
        let air = m.y > 0.;
        let la = |b: Bouton| self.m[i].sens[b as usize].unwrap_or(*c);
        // L'ombre a pu servir ce bouton avant ; sinon c'est le corps qui répond.
        if self.demande(i, Bouton::Special) && self.accord_passe(i, Bouton::Special) {
            return Some(if air { AirSmash } else { Percee });
        }
        let sorti = m.etat == Etat::Esquive;
        if self.demande(i, Bouton::Leger) {
            if sorti {
                return Some(ContreLeger);
            }
            let l = la(Bouton::Leger);
            return Some(match (air, l.bas) {
                (true, true) => AirUppercut,
                (true, false) => self.serie.air.apres(apres).unwrap_or(AirPunch),
                (false, true) => {
                    match apres {
                        Some(Sweep) => Uppercut,
                        Some(_) => Sweep,
                        None => PetitBas,
                    }
                }
                (false, false) => self.serie.leger.apres(apres).unwrap_or(Jab),
            });
        }
        if self.demande(i, Bouton::Lourd) {
            if sorti {
                return Some(ContreLourd);
            }
            let l = la(Bouton::Lourd);
            return Some(if air {
                if l.bas || apres == Some(AirKick) {
                    AirSmash
                } else if l.haut {
                    AirUppercut
                } else {
                    AirKick
                }
            } else if l.bas {
                Uppercut
            } else if m.etat == Etat::Course {
                Percee
            } else if m.avant(&l) && apres.is_none() {
                Plongeant
            } else {
                self.serie.lourd.apres(apres).unwrap_or(Kick)
            });
        }
        None
    }
    /// suite : enchaîné depuis un autre coup, l'élan est déjà en partie pris.
    pub(crate) fn lancer(&mut self, i: usize, n: NomCoup, suite: bool) {
        let special = self.m[i].tampon[Bouton::Special as usize].is_some();
        // Au bout de la série légère, la bête mord d'elle-même : un débutant la voit agir sans la commander.
        let auto = suite && n == Kick && self.c[i].coup == Some(Hook) && self.m[i].tampon[Bouton::Lourd as usize].is_none();
        for b in [Bouton::Leger, Bouton::Lourd, Bouton::Special] {
            self.oublier(i, b)
        }
        let justes = std::mem::take(&mut self.m[i].juste);
        if auto {
            self.ordonner(i, NomOrdre::Morsure);
        }
        if self.camps[i].charges && (n == Percee || n == AirSmash && special) {
            return self.charger(i, special);
        }
        let (k, genie) = (&self.camps[i].coups[n], self.camps[i].bete);
        let k_tenue = k.tenue;
        let m = &mut self.c[i];
        m.poser(Etat::Coup);
        m.coup = Some(n);
        m.touche = false;
        m.encaisse = false;
        m.tenue = 0;
        m.bonus = 1.;
        // Un seul appui, au bon moment de l'arrêt : marteler le bouton ne suffit pas.
        m.juste = suite && justes == [1, 0];
        if m.juste {
            m.bonus = self.physique.juste;
            self.faits.push(Fait::FrappeJuste(i));
            if genie.genie == Trait::Cadence {
                m.crans = (m.crans + 1).min(genie.crans);
                m.age_crans = 0
            }
        }
        if genie.genie == Trait::Riposteur && m.crans > 0 && matches!(n, Kick | Uppercut | Hook | Plongeant | ContreLourd | Percee) {
            m.bonus *= 1. + 0.15 * m.crans as f64;
            m.crans = 0
        }
        m.suite = suite;
        if suite {
            m.t = ((k.debut as f64 * 0.35).floor() as i32).min(k.debut - k.pas - 1).max(0)
        }
        if m.y <= 0. {
            self.regarder(i)
        }
        if n == Super {
            self.finir_shift(i)
        }
        if k_tenue > 0 {
            self.c[i].tenue = -1
        }
        self.faits.push(Fait::Elan { par: i, coup: n })
    }
    /// Prépare un coup seul, juste avant son départ, contre un adversaire immobile : c'est ce que regarde l'atelier.
    pub fn essayer(&mut self, i: usize, n: NomCoup) {
        self.phase = Phase::Combat;
        self.entrainement = true;
        let (j, k) = (1 - i, &self.camps[i].coups[n]);
        let charge = n == Percee && self.camps[i].charges;
        let d = if charge { self.reglage_charges.portees[1] } else { self.camps[i].portees[n as usize] + k.avance.max(0.) * 0.8 };
        let air = k.air;
        for (q, s) in [(i, -1.), (j, 1.)] {
            self.c[q].x = s * d / 2.;
            self.c[q].face = -s;
            self.crocs = [self.reglage_crocs.depart; 2];
        }
        if air {
            // Les deux corps en vol : l'adversaire vient d'être projeté.
            let h = 1.5;
            self.c[i].y = h - self.camps[i].ecarts[n as usize];
            self.c[i].vy = 0.03;
            self.c[j].poser(Etat::Envol);
            self.c[j].recu = Some(Uppercut);
            self.c[j].envols = 1;
            self.c[j].y = h;
            self.c[j].vy = 0.05
        }
        self.lancer(i, n, false)
    }
    /// Le spécial à charges : en lance une, ou fait exploser celle qui est déjà en jeu.
    fn charger(&mut self, i: usize, special: bool) {
        let en_jeu = self.charges.iter_mut().find(|k| k.par == i);
        let y = self.c[i].y;
        let pose = en_jeu.is_some();
        if let Some(ch) = en_jeu
            && y > 0.
        {
            if ch.feu < 0 {
                ch.feu = 5
            }
            return;
        }
        self.regarder(i);
        let s = self.m[i].sens[Bouton::Special as usize].filter(|_| special).unwrap_or_default();
        let m = &mut self.c[i];
        let sens = if m.avant(&s) {
            2
        } else if m.arriere(&s) {
            0
        } else {
            1
        };
        m.poser(Etat::Geste);
        m.geste = if pose {
            GesteCharge::Declencher
        } else if y > 0. {
            GesteCharge::LancerAir
        } else {
            GesteCharge::Lancer
        };
        m.lancee = self.reglage_charges.portees[sens]
    }
    /// Fait partir une charge qui touchera le sol à `x`, dans `n` images.
    fn jeter(&self, ch: &mut Charge, x: f64, n: f64) {
        ch.sol = false;
        ch.t = 0;
        ch.feu = -1;
        ch.touche = false;
        let mur = self.physique.mur;
        ch.vx = (x.clamp(-mur, mur) - ch.x) / n;
        ch.vy = (SOL_CHARGE - ch.y + 0.5 * self.reglage_charges.poids * n * n) / n
    }
    fn mener(&mut self, cmd: [Commande; 2], actif: bool) {
        let ordre = [0, 1].map(|k| self.charges.get(k).map(|c| c.par));
        for par in ordre.into_iter().flatten() {
            // Celle d'avant a pu l'éteindre en explosant.
            let Some(mut ch) = self.charges.iter().find(|k| k.par == par).copied() else { continue };
            let reste = self.suivre(&mut ch, cmd, actif);
            let k = self.charges.iter().position(|k| k.par == par).unwrap();
            if reste {
                self.charges[k] = ch
            } else {
                self.charges.remove(k);
            }
        }
    }
    /// Une image de la vie d'une charge. Rend faux quand elle disparaît.
    fn suivre(&mut self, ch: &mut Charge, cmd: [Commande; 2], actif: bool) -> bool {
        if !actif {
            self.faits.push(Fait::Eteinte { x: ch.x, y: ch.y });
            return false;
        }
        let (r, mur) = (self.reglage_charges, self.physique.mur);
        ch.t += 1;
        let a = self.c[ch.cible];
        let haut = if a.etat == Etat::Accroupi || a.etat == Etat::Coup && a.coup == Some(Sweep) { 1.2 } else { 1.75 };
        if ch.sol {
            ch.x += ch.vx;
            ch.vx *= 0.82
        } else {
            ch.vy -= r.poids;
            ch.x += ch.vx;
            ch.y += ch.vy;
            if ch.y <= SOL_CHARGE && ch.vy < 0. {
                ch.y = SOL_CHARGE;
                ch.sol = true;
                ch.t = 0;
                ch.vx *= 0.45;
                self.faits.push(Fait::Pose { x: ch.x, y: ch.y })
            }
        }
        if ch.x.abs() > mur {
            ch.x = signe(ch.x) * mur;
            ch.vx *= -0.5
        }
        // Frappée par celui qu'elle vise, elle repart d'où elle vient.
        if let Some(n) = a.coup
            && self.n - ch.frappee > 14
        {
            let k = &self.camps[ch.cible].coups[n];
            let d = (ch.x - a.x) * a.face;
            let portee = self.camps[ch.cible].portees[n as usize] + 0.3;
            if a.t >= k.debut && a.t < k.debut + k.actif && d > -0.1 && d < portee && (ch.y - a.y - 0.8).abs() < 1.25 {
                let par = ch.cible;
                ch.frappee = self.n;
                ch.cible = 1 - par;
                self.jeter(ch, self.c[1 - par].x, 20.);
                self.gel = self.gel.max(5);
                self.gel_total = self.gel;
                self.faits.push(Fait::Renvoi { par, x: ch.x, y: ch.y });
                return true;
            }
        }
        if !ch.sol && !ch.touche && (ch.x - a.x).abs() < 0.42 && ch.y > a.y - 0.05 && ch.y < a.y + haut && self.vulnerable(ch.cible) {
            ch.touche = true;
            self.souffler(ch, &cmd[ch.cible], false);
            ch.vx *= -0.2;
            ch.vy = 0.05
        }
        if ch.feu > 0 {
            ch.feu -= 1
        }
        if ch.feu == 0 || ch.sol && ch.t >= r.meche {
            self.souffler(ch, &cmd[ch.cible], true);
            return false;
        }
        true
    }
    pub(crate) fn vulnerable(&self, i: usize) -> bool {
        let a = &self.c[i];
        !(self.intouchable(i) || matches!(a.etat, Etat::Couche | Etat::Releve | Etat::Ko | Etat::Victoire | Etat::Tient | Etat::Tenu | Etat::Echappe | Etat::Rupture | Etat::Permute)
            || a.vie <= 0.
            || a.etat == Etat::Bond && a.t < 8
            || self.esquive(a)
            || a.etat == Etat::Envol && a.envols >= self.physique.envols)
    }
    /// La charge touche au passage, ou explose (`boum`).
    fn souffler(&mut self, ch: &Charge, cmd: &Commande, boum: bool) {
        let (r, p) = (self.reglage_charges, self.physique);
        let (i, j) = (1 - ch.cible, ch.cible);
        let (m, a) = (self.c[i], self.c[j]);
        let rang = self.faits.len();
        let dire = |s: &mut Self, touche, bloque, ko| {
            let f = Fait::Souffle { par: i, x: ch.x, y: ch.y, boum, touche, bloque, ko };
            if s.faits.len() == rang { s.faits.push(f) } else { s.faits[rang] = f }
        };
        dire(self, false, false, false);
        if boum && ((a.x - ch.x).abs() > r.rayon || a.y > ch.y + 1.6 || a.y < ch.y - 1.9 || !self.vulnerable(j)) {
            return;
        }
        let ou = |x: f64| if x == 0. { m.face } else { signe(x) };
        let (s, loin) = (ou(a.x - ch.x), ou(a.x - m.x));
        let arriere = if a.x > m.x { cmd.droite } else { cmd.gauche };
        let peut = matches!(a.etat, Etat::Libre | Etat::Accroupi | Etat::Bloque | Etat::Saut);
        self.gel = self.gel.max(if boum { r.gel } else { r.gel_vol });
        self.gel_total = self.gel;
        let a = &mut self.c[j];
        a.recu = Some(if boum { Kick } else { Cross });
        a.age_recul = 0;
        if peut && arriere {
            a.poser(Etat::Bloque);
            a.garde = true;
            a.reste = if boum { r.bloque } else { r.bloque_vol };
            a.recul = loin * if boum { 0.5 } else { 0.2 };
            a.vie = (a.vie - if boum { 10. } else { 2. }).max(1.);
            return dire(self, true, true, false);
        }
        let m = &mut self.c[i];
        m.combo += 1;
        let part = p.degats_mini.max(1. - p.degressif * (m.combo - 1) as f64);
        let dg = arrondi(if boum { r.degats } else { r.degats_vol } * part).max(1.);
        m.degats_combo += dg;
        let a = &mut self.c[j];
        a.vie = (a.vie - dg).max(0.);
        a.combo = 0;
        // Celle qui vient de le toucher vit encore, même s'il en est l'auteur.
        self.eteindre(j, Some(ch.par));
        let ko = self.c[j].vie <= 0. && self.phase == Phase::Combat;
        dire(self, true, false, ko);
        let a = &mut self.c[j];
        if boum || a.y > 0. || a.etat == Etat::Envol {
            a.envols = if a.etat == Etat::Envol { a.envols + 1 } else { 1 };
            a.poser(Etat::Envol);
            a.recul = 0.;
            a.y = a.y.max(0.02);
            a.ecrase = 0;
            a.vy = if boum { r.souffle[1] * (1. - 0.07 * a.envols as f64).max(0.55) } else { 0.05 };
            a.vx = if boum { s * r.souffle[0] } else { loin * 0.02 }
        } else {
            a.poser(Etat::Touche);
            a.reste = r.etourdi_vol;
            a.recul = loin * 0.22
        }
        if ko {
            self.gel = 18;
            self.gel_total = 18;
            let a = &mut self.c[j];
            if a.etat == Etat::Touche {
                a.poser(Etat::Ko);
                a.recul = loin * 0.3
            }
            self.finir(Some(i))
        }
    }
    /// Touché, un combattant perd sa charge, sauf celle qui le touche.
    pub(crate) fn eteindre(&mut self, i: usize, sauf: Option<usize>) {
        if sauf != Some(i)
            && let Some(k) = self.charges.iter().position(|k| k.par == i)
        {
            let c = self.charges.remove(k);
            self.faits.push(Fait::Eteinte { x: c.x, y: c.y })
        }
    }
    /// Bouton gardé enfoncé pendant que ses coups touchent : la série continue toute seule.
    fn tenir(&self, i: usize, c: &Commande, n: NomCoup) -> Option<NomCoup> {
        if c.bas {
            None
        } else if c.leger {
            if self.camps[i].coups[n].air { self.serie.air } else { self.serie.leger }.apres(Some(n))
        } else if c.lourd {
            self.serie.lourd.apres(Some(n))
        } else {
            None
        }
    }
    pub(crate) fn regarder(&mut self, i: usize) {
        let d = self.c[1 - i].x - self.c[i].x;
        if d.abs() > 0.02 {
            self.c[i].face = if d > 0. { 1. } else { -1. }
        }
    }
    /// Toute action qui peut couper ce que le combattant est en train de faire. Rend vrai si une action est partie.
    fn agir(&mut self, i: usize, c: &Commande, o: Droits) -> bool {
        if self.accorder(i, true) {
            return true;
        }
        if let Some(k) = self.choisir(i, c, None) {
            self.lancer(i, k, false);
            return true;
        }
        let (avant, arriere) = (self.c[i].avant(c), self.c[i].arriere(c));
        if self.demande(i, Bouton::Dash) && self.m[i].sens[Bouton::Dash as usize].unwrap_or(*c).bas {
            self.oublier(i, Bouton::Dash);
            self.c[i].poser(Etat::Esquive);
            return true;
        }
        if self.prendre(i, Bouton::Dash) {
            self.c[i].poser(if arriere { Etat::Bond } else { Etat::Dash });
            if arriere {
                self.fuir(i)
            }
            self.faits.push(if arriere { Fait::Bond(i) } else { Fait::Dash(i) });
            return true;
        }
        if c.haut || self.prendre(i, Bouton::Haut) {
            self.sauter(i, c, if o.course { 1.55 } else { 1. }, false);
            return true;
        }
        if o.garde && arriere || o.marche && (avant || arriere || c.bas) {
            self.c[i].poser(Etat::Libre);
            return true;
        }
        false
    }
    fn sauter(&mut self, i: usize, c: &Commande, elan: f64, poursuite: bool) {
        let h = self.h;
        let m = &mut self.m[i];
        m.tampon[Bouton::Haut as usize] = None;
        m.poursuite = poursuite;
        m.haute = !poursuite && h - m.accroupie <= 13;
        self.faits.push(if m.haute { Fait::SuperSaut(i) } else { Fait::Saut(i) });
        self.c[i].poser(Etat::Appel);
        self.c[i].vx = sens(c) * elan;
        if self.c[i].arriere(c) {
            self.fuir(i)
        }
    }
    /// Vitesse de saut calculée pour rejoindre le corps en quinze images.
    fn viser_corps(&mut self, i: usize) {
        const T: f64 = 15.;
        self.regarder(i);
        let a = self.c[1 - i];
        let m = &mut self.c[i];
        m.vy = (a.vy + (a.y - m.y - 0.1) / T).max(0.075).min(self.physique.poursuite * D);
        m.vx = a.vx + m.face * (((a.x - m.x).abs() - 0.72) / T).min(0.075).max(-0.02)
    }
    /// Ce qu'on peut faire en l'air : frapper, ressauter, filer. permis : le coup en cours a touché, et voilà ce qui le coupe.
    fn agir_en_air(&mut self, i: usize, c: &Commande, apres: Option<NomCoup>, permis: Option<Suite>) -> bool {
        let a = self.c[1 - i];
        let k = self.choisir(i, c, apres).or_else(|| permis.and(apres).and_then(|n| self.tenir(i, c, n)));
        if let Some(k) = k
            && permis.is_none_or(|p| p.coup(k))
        {
            self.lancer(i, k, false);
            if permis.is_none() && a.y <= 0. {
                self.regarder(i)
            }
            return true;
        }
        if self.c[i].sauts > 0 && permis.is_none_or(Suite::saut) && self.prendre(i, Bouton::Haut) {
            let m = &mut self.c[i];
            m.sauts -= 1;
            m.poser(Etat::Saut);
            m.vrille = 0;
            if a.etat == Etat::Envol && a.y > 0.5 && (a.x - m.x).abs() < 2.6 {
                self.viser_corps(i);
                self.c[i].vy = self.c[i].vy.max(0.09)
            } else {
                m.vy = self.physique.double_saut * D;
                m.vx = sens(c) * self.physique.saut_lateral * D
            }
            self.faits.push(Fait::DoubleSaut(i));
            return true;
        }
        if self.c[i].dashs > 0 && permis.is_none_or(Suite::dash) && self.prendre(i, Bouton::Dash) {
            self.c[i].dashs -= 1;
            if permis.is_some() {
                self.regarder(i)
            }
            let m = &mut self.c[i];
            m.sens_air = if sens(c) == 0. { m.face } else { sens(c) };
            m.poser(Etat::DashAir);
            m.vy = 0.;
            m.vx = 0.;
            self.faits.push(Fait::DashAir(i));
            return true;
        }
        false
    }

    fn bouger(&mut self, i: usize, c: Commande, a_cmd: Commande, actif: bool) {
        let p = self.physique;
        let c = &c;
        let j = 1 - i;
        {
            let m = &mut self.c[i];
            m.t += 1;
            m.age_recul += 1;
            m.vrille += 1;
            m.age_crans += 1;
            m.sauf_prise = (m.sauf_prise - 1).max(0);
            if m.age_crans > 300 {
                m.crans = 0
            }
            if m.y <= 0. && m.etat != Etat::Appel {
                m.sauts = p.sauts_en_air;
                m.dashs = p.dashs_en_air
            }
            // Le recul d'un coup reçu part vite et s'amortit en onze images.
            if m.age_recul <= 11 && m.recul != 0. {
                let d = m.recul * (freine(m.age_recul as f64 / 11.) - freine((m.age_recul - 1) as f64 / 11.));
                let x = m.x + d;
                m.x = x.clamp(-p.mur, p.mur);
                let reste = x - m.x;
                if reste != 0. && self.c[j].y <= 0. {
                    self.c[j].x -= reste
                }
            }
            self.c[i].garde = false;
        }
        let a = self.c[j];
        let allure = self.camps[i].allure * if self.c[i].shift > 0 { self.reglage_shift.allure } else { 1. };
        match self.c[i].etat {
            Etat::Libre | Etat::Accroupi => self.debout(i, c, actif),
            Etat::Appel => {
                if self.c[i].t >= p.appel {
                    self.c[i].poser(Etat::Saut);
                    if self.m[i].poursuite && a.etat == Etat::Envol {
                        self.viser_corps(i)
                    } else {
                        let m = &mut self.c[i];
                        m.vx *= p.saut_lateral * D;
                        m.vy = if self.m[i].haute { p.super_saut } else { p.saut } * D
                    }
                    self.c[i].y = 0.001
                }
            }
            Etat::DashAir => {
                let m = &mut self.c[i];
                let d = |t: i32| lisse(-3., p.dash_air as f64, t as f64);
                m.x += m.sens_air * p.dash_air_longueur * (d(m.t) - d(m.t - 1));
                if m.t >= p.dash_air_coupe && self.agir_en_air(i, c, None, None) {
                    let m = &mut self.c[i];
                    if m.etat == Etat::Coup {
                        m.vx = m.sens_air * 0.055;
                        m.vy = 0.02
                    }
                } else if self.c[i].t >= p.dash_air {
                    let m = &mut self.c[i];
                    m.poser(Etat::Saut);
                    m.vx = m.sens_air * 0.045;
                    m.vy = 0.
                }
            }
            Etat::Saut => {
                self.agir_en_air(i, c, None, None);
                self.c[i].garde = self.c[i].arriere(c) && a.etat == Etat::Coup;
                self.tomber(i)
            }
            // Bond avant : court, coupé dès la deuxième image par un coup, un saut ou un recul. Direction gardée : il devient une course.
            Etat::Dash => {
                let m = &mut self.c[i];
                let d = |t: i32| lisse(0., p.dash as f64, t as f64);
                m.x += m.face * p.dash_longueur * (d(m.t) - d(m.t - 1));
                let avant = m.avant(c);
                if self.c[i].t >= p.dash_coupe {
                    // Demandé trop loin, le coup attend que l'élan ait couvert la distance.
                    if let Some(k) = self.choisir(i, c, None) {
                        if self.c[i].t >= p.dash - 1
                            || (a.x - self.c[i].x).abs() < self.camps[i].portees[k as usize] + self.camps[i].coups[k].avance + 0.1
                        {
                            self.lancer(i, k, false)
                        }
                    } else {
                        self.agir(i, c, Droits { course: true, ..Default::default() });
                    }
                }
                if self.c[i].etat == Etat::Dash && self.c[i].t >= p.dash {
                    self.c[i].poser(if avant || c.dash { Etat::Course } else { Etat::Libre })
                }
            }
            Etat::Course => {
                self.regarder(i);
                let m = &mut self.c[i];
                let avant = m.avant(c);
                let s = p.course * D * allure;
                m.x += m.face * s;
                m.pas += s;
                let colle = (a.x - m.x).abs() < p.largeur + 0.12 && a.y <= 0.;
                if !actif
                    || !self.agir(i, c, Droits { course: true, garde: true, marche: false })
                        && (!(avant || c.dash) || c.bas || colle)
                {
                    self.c[i].poser(Etat::Libre)
                }
            }
            Etat::Bond => {
                let m = &mut self.c[i];
                m.x -= m.face * p.bond_longueur * (lisse(1., 9., m.t as f64) - lisse(1., 9., (m.t - 1) as f64));
                let t = m.t;
                if t >= p.bond_coupe && self.agir(i, c, Droits { garde: a.etat == Etat::Coup, ..Default::default() }) {
                } else if t >= p.bond {
                    self.c[i].poser(Etat::Libre)
                }
            }
            Etat::Coup => self.porter(i, c),
            Etat::Esquive => {
                let t = self.c[i].t;
                if t >= p.esquive_coupe && (self.demande(i, Bouton::Leger) || self.demande(i, Bouton::Lourd)) {
                    if let Some(n) = self.choisir(i, c, None) {
                        self.lancer(i, n, false)
                    }
                } else if t >= p.esquive_coupe + 4 && self.agir(i, c, Droits { garde: true, ..Default::default() }) {
                } else if t >= p.esquive {
                    self.c[i].poser(Etat::Libre)
                }
            }
            Etat::Prise => {
                // Le sens se choisit jusqu'à ce que les mains se referment.
                if self.c[i].t <= p.prise && self.c[i].arriere(c) {
                    self.c[i].dos = true
                }
                if self.c[i].t >= p.prise + p.prise_actif + p.prise_ratee {
                    self.c[i].poser(Etat::Libre)
                }
            }
            Etat::Tient | Etat::Tenu | Etat::Echappe => self.empoigner(i, j),
            Etat::Rupture => self.rompre(i, j, a_cmd),
            Etat::Permute => {
                if self.c[i].y > 0. {
                    self.tomber(i)
                }
                if self.c[i].etat == Etat::Permute && self.c[i].t >= 7 {
                    let air = self.c[i].y > 0.;
                    if !if air { self.agir_en_air(i, c, None, None) } else { self.agir(i, c, Droits { garde: true, ..Default::default() }) }
                        && self.c[i].t >= 12
                    {
                        self.c[i].poser(if air { Etat::Saut } else { Etat::Libre })
                    }
                }
            }
            Etat::Geste => {
                let r = self.reglage_charges;
                let [agit, fin] = r.geste(self.c[i].geste);
                let u = self.c[i].t - agit;
                if self.c[i].y > 0. {
                    if u == 0 {
                        self.c[i].vy = self.c[i].vy.max(0.03)
                    }
                    self.tomber(i);
                    if self.c[i].etat != Etat::Geste {
                        return self.apres(i);
                    }
                }
                let m = self.c[i];
                let air = m.y > 0.;
                if u == 0 && m.geste == GesteCharge::Declencher {
                    if let Some(ch) = self.charges.iter_mut().find(|k| k.par == i) {
                        ch.feu = 1
                    }
                } else if u == 0 {
                    let mut ch = Charge {
                        par: i,
                        cible: j,
                        x: m.x + 0.45 * m.face,
                        y: m.y + if air { 1.4 } else { 1.9 },
                        vx: 0.,
                        vy: 0.,
                        sol: false,
                        t: 0,
                        feu: -1,
                        touche: false,
                        frappee: -99,
                    };
                    self.jeter(&mut ch, m.x + m.lancee * m.face, if air { r.vol_air } else { r.vol } as f64);
                    self.charges.push(ch);
                    self.faits.push(Fait::Lancer { par: i, x: ch.x, y: ch.y })
                }
                let coupe = u >= 4
                    && if air {
                        self.agir_en_air(i, c, None, None)
                    } else {
                        self.agir(i, c, Droits { course: false, garde: u >= 6, marche: u >= 8 })
                    };
                if !coupe && self.c[i].t >= fin {
                    self.c[i].poser(if self.c[i].y > 0. { Etat::Saut } else { Etat::Libre })
                }
            }
            Etat::Touche | Etat::Bloque => {
                if self.secours(i) {
                    return self.apres(i);
                }
                if self.c[i].y > 0. {
                    self.tomber(i)
                }
                let m = &mut self.c[i];
                m.reste -= 1;
                if m.reste <= 0 && m.y <= 0. {
                    m.poser(Etat::Libre);
                    m.sauf_prise = p.sauf_prise;
                    self.fin_serie(j)
                }
            }
            Etat::Envol => {
                if !(actif && self.secours(i)) {
                    self.voler(i, c, actif)
                }
            }
            Etat::Couche => {
                if self.c[i].t >= p.couche {
                    self.c[i].poser(Etat::Releve);
                    self.fin_serie(j);
                    self.faits.push(Fait::Releve(i))
                }
            }
            Etat::Releve => {
                let m = &mut self.c[i];
                // Une direction tenue en se relevant fait rouler de ce côté.
                if m.t == 1 {
                    m.roule = sens(c)
                }
                let f = p.releve as f64;
                m.x += m.roule * p.roulade * (lisse(0., f, m.t as f64) - lisse(0., f, (m.t - 1) as f64));
                if m.t >= p.releve - 2 && self.secours(i) {
                    return self.apres(i);
                }
                let m = &mut self.c[i];
                if m.t >= p.releve {
                    m.sauf_prise = p.sauf_prise;
                    m.poser(Etat::Libre);
                    m.envols = 0;
                    m.rebonds = 0
                }
            }
            Etat::Ko | Etat::Victoire => {}
        }
        self.apres(i)
    }
    fn apres(&mut self, i: usize) {
        let p = self.physique;
        let m = &mut self.c[i];
        if self.entrainement && m.etat == Etat::Libre && m.t > 40 {
            m.vie = p.vie.min(m.vie + 12.);
            m.grise = 0.;
            if self.voyages.is_empty() {
                self.crocs = [self.reglage_crocs.depart; 2]
            }
        }
        let m = &mut self.c[i];
        m.x = m.x.clamp(-p.mur, p.mur)
    }
    pub(crate) fn fin_serie(&mut self, i: usize) {
        self.c[i].combo = 0;
        self.c[i].degats_combo = 0.;
        self.c[1 - i].mordu = 0
    }
    fn debout(&mut self, i: usize, c: &Commande, actif: bool) {
        self.regarder(i);
        let a = self.c[1 - i];
        let (avant, arriere) = (self.c[i].avant(c), self.c[i].arriere(c));
        let (x, meche) = (self.c[i].x, self.reglage_charges.meche);
        let menace = a.etat == Etat::Coup && !a.touche && (a.x - x).abs() < 2.6
            || self.charges.iter().any(|k| k.cible == i && (k.x - x).abs() < 1.3 && (!k.sol || k.feu > 0 || k.t > meche - 22));
        if !actif {
            if self.c[i].etat != Etat::Libre {
                self.c[i].poser(Etat::Libre)
            }
            self.c[i].marche = 0.;
            return;
        }
        if self.agir(i, c, Droits::default()) {
            return;
        }
        let al = self.camps[i].allure * if self.c[i].shift > 0 { self.reglage_shift.allure } else { 1. };
        let m = &mut self.c[i];
        m.garde = menace && arriere;
        if c.bas {
            if m.etat != Etat::Accroupi {
                m.poser(Etat::Accroupi)
            }
            return;
        }
        if m.etat != Etat::Libre {
            m.poser(Etat::Libre)
        }
        let v = if m.garde || avant == arriere {
            0.
        } else if avant {
            self.physique.marche * D * al
        } else {
            -self.physique.recule * D * al
        };
        if signe(v) != m.marche {
            m.marche = signe(v);
            m.t = 0;
            m.pas = 0.
        }
        m.pas += v.abs();
        m.x += v * m.face;
        if v < 0. {
            self.arracher(1 - i, self.reglage_crocs.fuite * D, false)
        }
    }
    /// Un coup en cours, de l'élan au retour en garde.
    fn porter(&mut self, i: usize, c: &Commande) {
        let a = self.c[1 - i];
        // Deux boutons presque ensemble : le premier était déjà parti, on le change en ce que l'accord demande.
        if self.c[i].t <= 4 && !self.c[i].touche && self.convertir(i) {
            return;
        }
        let n = self.c[i].coup.unwrap();
        let p = self.physique;
        let k = &self.camps[i].coups[n];
        let (debut, actif, retour, suite, avance, pas) = (k.debut, k.actif, k.retour, k.suite, k.avance, k.pas);
        let portee = self.camps[i].portees[n as usize];
        if k.air {
            let ecart = self.camps[i].ecarts[n as usize];
            let m = &mut self.c[i];
            // L'élan rapproche du corps en vol : le poing arrive dessus, jamais à côté.
            if !m.touche
                && m.t <= debut
                && a.etat == Etat::Envol
                && a.ecrase == 0
                && (a.x - m.x).abs() < 1.7
                && (a.y - m.y).abs() < 1.5
            {
                let r = (debut - m.t + 1) as f64;
                let h = a.y - ecart - m.y;
                let l = (a.x - m.x).abs() - portee + 0.05;
                m.y = (m.y + (h / r).min(0.15).max(-0.16)).max(0.05);
                m.x += m.face * (l / r).min(0.07).max(-0.07)
            }
            let (touche, t) = (m.touche, m.t);
            if touche && t > debut && self.agir_en_air(i, c, Some(n), Some(suite)) {
                return;
            }
            if t as f64 >= (debut + actif) as f64 + retour as f64 * p.coupe_retour && self.agir_en_air(i, c, None, None) {
                return;
            }
            if t > debut + actif + retour {
                self.c[i].poser(Etat::Saut)
            }
            return self.tomber(i);
        }
        if n == Super && self.c[i].t == p.charge {
            self.plan = p.gros_plan;
            self.auteur = i;
            self.faits.push(Fait::GrosPlan(i))
        }
        // Coup chargé : l'armé tient tant que le bouton reste enfoncé. Un dash l'annule, c'est une feinte.
        if self.c[i].tenue != 0 && self.c[i].t == debut - pas {
            let max = self.camps[i].coups[n].tenue;
            let m = &mut self.c[i];
            if c.lourd && m.tenue < max {
                m.tenue = m.tenue.max(0) + 1;
                m.t -= 1;
                if self.demande(i, Bouton::Dash) {
                    self.c[i].poser(Etat::Libre);
                    self.agir(i, c, Droits::default());
                }
                return;
            }
            m.bonus *= 1. + 0.45 * m.tenue.max(0) as f64 / max as f64;
            m.tenue = m.tenue.max(0)
        }
        // Pas d'approche : tout le déplacement se fait pendant que le pied avant est levé.
        let m = &mut self.c[i];
        let q = m.t - (debut - pas);
        if avance != 0. && q >= 1 && q <= pas {
            let d = (a.x - m.x) * m.face - portee;
            let r = (pas - q + 1) as f64;
            let av = avance + if m.suite { 0.6 } else { 0. };
            let f = pas as f64;
            m.x += m.face * (av / f * 1.6).min((if d > av + 0.6 { av * 0.8 / f } else { d / r }).max(0.))
        }
        // Une fois le coup porté, il peut être coupé par le suivant.
        if m.touche && m.t > debut {
            if self.accorder(i, false) {
                return;
            }
            let bloque = a.etat == Etat::Bloque;
            if let Some(s) = self.choisir(i, c, Some(n)).or_else(|| self.tenir(i, c, n))
                && suite.coup(s)
            {
                return self.lancer(i, s, true);
            }
            if self.demande(i, Bouton::Dash) && n != Super {
                // Offert par quelques coups quand ils touchent ; sinon l'ombre prête son élan contre un croc.
                let offert = suite.dash() && !bloque;
                if offert || !(bloque && self.c[i].volte_en_garde) && self.ombres[i].chez_elle() && self.depenser(i, self.reglage_crocs.volte) {
                    self.c[i].volte_en_garde |= bloque;
                    self.oublier(i, Bouton::Dash);
                    let recule = self.c[i].arriere(c);
                    self.c[i].poser(if recule { Etat::Bond } else { Etat::Dash });
                    return self.faits.push(if !offert { Fait::Volte(i) } else if recule { Fait::Bond(i) } else { Fait::Dash(i) });
                }
            }
            if suite.saut() && (c.haut || self.demande(i, Bouton::Haut)) && matches!(a.etat, Etat::Envol | Etat::Touche) {
                return self.sauter(i, c, 1., true);
            }
        }
        // La fin du retour appartient au joueur : la première action demandée la coupe, un déplacement un peu plus tard qu'un coup.
        let u = (self.c[i].t - debut - actif) as f64;
        let r = retour as f64;
        // Touché, le joueur reprend la main très tôt ; bloqué ou dans le vide, il en paie un peu plus.
        let coupe = if self.c[i].touche && a.etat != Etat::Bloque { p.coupe_retour } else { p.coupe_retour_rate };
        if n != Super && u >= r * coupe && self.agir(i, c, Droits { course: false, garde: u >= r * coupe.max(0.5), marche: u >= r * coupe.max(0.6) }) {
            return;
        }
        if self.c[i].t >= debut + actif + retour {
            self.c[i].poser(Etat::Libre)
        }
    }
    /// Un corps projeté : chute, rebonds, et reprise.
    fn voler(&mut self, i: usize, c: &Commande, actif: bool) {
        let p = self.physique;
        let m = &mut self.c[i];
        m.vy -= p.pesanteur / 3600.;
        m.y += m.vy;
        m.x += m.vx;
        // Le bord de la rue renvoie le corps, une fois par série.
        if m.x.abs() >= p.mur && m.vx.abs() > 0.055 && m.y > 0.3 && m.ecrase == 0 && m.rebonds < 2 && m.vie > 0. {
            m.rebonds += 2;
            m.vx *= -0.45;
            m.vy = 0.125;
            self.faits.push(Fait::Mur(i))
        }
        // Reprise : passé le plus fort du choc, une direction ou un saut remet le combattant d'aplomb.
        let m = &self.c[i];
        if m.vie > 0.
            && m.ecrase == 0
            && m.t > 34
            && m.y > 0.6
            && m.vy < 0.
            && actif
            && (self.prendre(i, Bouton::Haut) || self.prendre(i, Bouton::Dash))
        {
            let m = &mut self.c[i];
            m.poser(Etat::Saut);
            m.vy = 0.06;
            m.vx = sens(c) * p.saut_lateral * D;
            m.vrille = 0;
            m.envols = 0;
            m.rebonds = 0;
            self.fin_serie(1 - i);
            return self.faits.push(Fait::Reprise(i));
        }
        let m = &mut self.c[i];
        if m.y <= 0. && m.vy < 0. {
            m.y = 0.;
            if m.ecrase == 1 {
                m.ecrase = 2;
                m.vy = if m.rebonds % 2 == 1 { 0.087 } else { 0.142 };
                m.rebonds |= 1;
                m.vx = signe(m.vx) * if m.vy > 0.1 { 0.022 } else { 0.048 };
                self.faits.push(Fait::Marteau(i))
            } else {
                m.vx = 0.;
                m.ecrase = 0;
                m.poser(if m.vie <= 0. { Etat::Ko } else { Etat::Couche });
                self.faits.push(Fait::Chute(i))
            }
        }
    }
    pub(crate) fn tomber(&mut self, i: usize) {
        let m = &mut self.c[i];
        m.vy -= self.physique.pesanteur / 3600.;
        m.y += m.vy;
        m.x += m.vx;
        if m.y <= 0. {
            m.y = 0.;
            m.vy = 0.;
            m.vx = 0.;
            if !matches!(m.etat, Etat::Touche | Etat::Bloque) {
                m.poser(Etat::Libre)
            }
            self.faits.push(Fait::Reception(i))
        }
    }
    /// Deux corps debout ne se traversent pas.
    fn separer(&mut self) {
        let [a, b] = self.c;
        // Dans une prise, c'est elle qui place les deux corps.
        let absent = |c: &Combattant| matches!(c.etat, Etat::Couche | Etat::Ko | Etat::Releve | Etat::Tient | Etat::Tenu);
        if (a.y - b.y).abs() > 0.9 || absent(&a) || absent(&b) {
            return;
        }
        let d = b.x - a.x;
        let s = if d == 0. { a.face } else { signe(d) };
        // En garde, ils s'écartent en douceur ; un coup, lui, a le droit d'entrer.
        let calme = |c: &Combattant| matches!(c.etat, Etat::Libre | Etat::Accroupi) && c.y <= 0.;
        let p = self.physique;
        let mut e = p.largeur - d.abs();
        if calme(&a) && calme(&b) {
            // Qui marche vers l'autre le pousse : ses pas sont rendus en entier.
            let pas = [&a, &b].iter().filter(|c| c.marche > 0.).count() as f64 * p.marche * D * 1.5;
            e = e.max((p.aise - d.abs()).min(DOUCEUR + pas))
        }
        if e <= 0. {
            return;
        }
        self.c[0].x -= s * e / 2.;
        self.c[1].x += s * e / 2.;
        for (u, v) in [(0, 1), (1, 0)] {
            let x = self.c[u].x.clamp(-self.physique.mur, self.physique.mur);
            if x != self.c[u].x {
                self.c[v].x += x - self.c[u].x;
                self.c[u].x = x
            }
        }
    }
    /// Une esquive en cours fait passer les coups à côté, sauf les bas.
    pub(crate) fn esquive(&self, a: &Combattant) -> bool {
        a.etat == Etat::Esquive && a.t >= self.physique.esquive_debut && a.t <= self.physique.esquive_fin
    }
    /// Deux coups qui porteraient à la même image se heurtent : personne n'est blessé, et chacun peut enchaîner.
    fn choquer(&mut self) -> bool {
        let porte = |i: usize| {
            let m = &self.c[i];
            m.etat == Etat::Coup && !m.touche && {
                let n = m.coup.unwrap();
                let k = &self.camps[i].coups[n];
                m.t >= k.debut && m.t < k.debut + k.actif && self.atteint(i, self.camps[i].portees[n as usize], k)
            }
        };
        if !(porte(0) && porte(1)) {
            return false;
        }
        for m in &mut self.c {
            m.touche = true
        }
        self.gel = 10;
        self.gel_total = 10;
        self.faits.push(Fait::Choc);
        true
    }
    fn frapper(&mut self, i: usize, cmd: Commande) {
        let j = 1 - i;
        let (m, a) = (self.c[i], self.c[j]);
        if m.etat != Etat::Coup || m.touche {
            return;
        }
        let p = self.physique;
        let n = m.coup.unwrap();
        let k = self.camps[i].coups[n].clone();
        if m.t < k.debut || m.t >= k.debut + k.actif {
            return;
        }
        let portee = self.camps[i].portees[n as usize];
        // Le même poing peut blesser la bête de l'autre et toucher son corps.
        let bete = m.t == k.debut && self.blesser(j, m.x, m.face, m.y, portee);
        if !self.atteint(i, portee, &k) {
            self.c[i].touche |= bete;
            return;
        }
        let d = (a.x - m.x) * m.face;
        // Le coup passe à côté : l'esquive est réussie dès qu'il l'aurait touché.
        if self.esquive(&a) && k.hauteur != Hauteur::Bas {
            if a.t < 90 {
                self.recompenser(j, self.reglage_crocs.esquive);
                self.c[j].t = self.c[j].t.max(p.esquive_coupe);
                self.c[i].touche = false;
                self.c[i].t = k.debut + k.actif;
                self.faits.push(Fait::Esquive(j))
            }
            return;
        }
        // Un élan blindé encaisse le premier coup sans s'arrêter.
        if a.etat == Etat::Coup
            && !a.encaisse
            && !matches!(n, Super | Assaut)
            && self.camps[j].coups[a.coup.unwrap()].blinde.is_some_and(|[u, v]| a.t >= u && a.t <= v)
        {
            // Un coup encaissé ne s'enchaîne pas : marteler contre un élan blindé, c'est se faire punir.
            self.c[i].touche = false;
            self.c[i].t = k.debut + k.actif;
            let x = &mut self.c[j];
            x.encaisse = true;
            let dg = arrondi(k.degats * 0.5);
            let perte = dg.min(x.vie - 1.);
            x.vie -= perte;
            x.grise += perte;
            self.gel = 8;
            self.gel_total = 8;
            self.recompenser(j, 0.);
            return self.faits.push(Fait::Blindage(j));
        }
        let special = matches!(n, Super | Percee);
        {
            let (gauche, droite) = self.c.split_at_mut(1);
            let (m, a) = if i == 0 { (&mut gauche[0], &mut droite[0]) } else { (&mut droite[0], &mut gauche[0]) };
            m.touche = true;
            // Le corps touché se place à la bonne distance du poing : l'impact est toujours net.
            if !k.air && d > portee {
                m.x += m.face * (d - portee)
            }
            if !k.air && d < portee {
                let x = m.x + m.face * portee;
                a.x = x.clamp(-p.mur, p.mur);
                if a.x != x {
                    m.x = a.x - m.face * portee
                }
            }
            // Un corps en l'air descend à hauteur du poing : le spécial ne frappe jamais sous lui.
            if special && a.y > 0.4 {
                a.y = 0.4
            }
        }
        let charge = m.tenue > 0 && m.tenue >= k.tenue;
        let bloque = self.pare(j, &cmd, k.hauteur);
        let face = m.face;
        self.gel_total = if bloque { arrondi(k.gel as f64 * if k.fort > 1. { 0.5 } else { 0.8 }) as i32 } else { k.gel };
        self.gel = self.gel_total;
        self.c[j].recu = Some(n);
        self.c[j].age_recul = 0;
        if bloque {
            let juste = self.garde_juste(j);
            self.arracher(i, self.reglage_crocs.pression * (0.5 + k.fort), false);
            if n == Assaut {
                self.arracher(i, 0.5, true)
            }
            let brise = charge && !juste;
            let a = &mut self.c[j];
            a.poser(Etat::Bloque);
            a.garde = true;
            a.reste = if juste { (k.bloque + 1) / 2 } else { k.bloque + if brise { 16 } else { 0 } };
            if a.y > 0. {
                a.vx = face * 0.02;
                a.vy = a.vy.max(0.02)
            }
            a.recul = face * (k.recul * 1.1).min(if k.fort >= 2. { 1.2 } else { 0.65 }).max(0.35);
            if !juste {
                let perte = arrondi(k.degats * if k.fort >= 1. { 0.12 } else { 0.04 }).min(a.vie - 1.).max(0.);
                a.vie -= perte;
                a.grise += perte
            }
            if brise {
                self.faits.push(Fait::GardeBrisee(j))
            }
            self.echo(i, k.degats, true);
            return self.faits.push(Fait::Impact { par: i, coup: n, bloque: true, ko: false });
        }
        // Surpris dans son élan, ou puni pendant son retour.
        let pris = matches!(a.etat, Etat::Coup | Etat::Prise) && m.combo == 0;
        let contre = pris
            && !a.touche
            && match a.coup {
                Some(q) => a.t < self.camps[j].coups[q].debut + self.camps[j].coups[q].actif,
                None => a.t < p.prise + p.prise_actif,
            };
        let (fois, plus) = if contre {
            (p.contre, p.contre_etourdi)
        } else if pris || a.etat == Etat::Rupture {
            (p.punition, p.punition_etourdi)
        } else {
            (1., 0)
        };
        if contre {
            self.arracher(i, self.reglage_crocs.contre, true);
            self.faits.push(Fait::Contre(j))
        } else if pris {
            self.faits.push(Fait::Punition(j))
        }
        let ko = self.blesser_corps(i, k.degats * m.bonus * fois);
        self.eteindre(j, None);
        let (gauche, droite) = self.c.split_at_mut(1);
        let (m, a) = if i == 0 { (&mut gauche[0], &mut droite[0]) } else { (&mut droite[0], &mut gauche[0]) };
        let fini = m.combo >= p.serie_max;
        if matches!(k.reaction, Reaction::Envol | Reaction::Fauche) || a.y > 0. || a.etat == Etat::Envol || fini {
            a.envols = if a.etat == Etat::Envol { a.envols + 1 } else { 1 };
            a.poser(Etat::Envol);
            a.recul = 0.;
            let v = a.envols as f64;
            let [vx, vy] = k.lance.unwrap_or([0.026, 0.095 - 0.008 * v]);
            // Un corps relancé plusieurs fois monte de moins en moins : aucune série ne dure toujours.
            a.vy = vy * (1. - 0.09 * (v - 1.)).max(0.4);
            a.vx = face * vx;
            a.y = a.y.max(0.02);
            a.ecrase = 0;
            if k.marteau {
                a.ecrase = 1;
                a.y = a.y.max(0.35);
                a.vy = -a.y / 4.;
                a.vx = face * 0.09
            }
            if k.air {
                // Les deux corps restent ensemble en l'air : celui qui frappe flotte, celui qui reçoit est tenu à hauteur du coup.
                let ecart = self.camps[i].ecarts[n as usize];
                let h = (1. - 0.07 * v).max(0.3);
                let e = m.y + ecart - a.y;
                m.vy = m.vy.max(0.05 * h);
                m.vx = face * 0.026;
                a.vx = face * (0.030 + ((portee - d) * 0.08).min(0.03).max(-0.03));
                if n == AirUppercut {
                    a.y += (m.y + 0.8 - a.y).min(0.35).max(0.);
                    a.vy = 0.135 * h;
                    a.vx = face * 0.02;
                    m.vy = 0.07 * h
                } else if n == AirSmash {
                    a.ecrase = 1;
                    a.vy = -0.27;
                    a.vx = face * 0.035;
                    m.vy = 0.045
                } else {
                    a.vy = 0.058 * h + (e / 16.).min(0.03).max(-0.03)
                }
            }
            // Série trop longue : le corps échappe à tout jusqu'au sol.
            if fini {
                a.envols = p.envols
            }
        } else {
            a.poser(Etat::Touche);
            let usure = arrondi(p.usure * (m.combo - 3).max(0) as f64) as i32;
            a.reste = (k.etourdi + plus + if charge { 10 } else { 0 } - usure).max(p.etourdi_mini);
            a.recul = face * k.recul
        }
        if ko {
            self.gel = self.gel.max(18);
            self.gel_total = self.gel;
            if a.etat == Etat::Touche {
                a.poser(Etat::Ko);
                a.recul = face * (k.recul * 0.6).max(0.3)
            }
            self.finir(Some(i))
        } else {
            self.echo(i, k.degats, false)
        }
        self.faits.push(Fait::Impact { par: i, coup: n, bloque: false, ko })
    }
    /// Le coup est actif : le corps de l'autre est-il à sa portée, et peut-il le recevoir ?
    fn atteint(&self, i: usize, portee: f64, k: &Coup) -> bool {
        let (m, a) = (&self.c[i], &self.c[1 - i]);
        // L'uppercut au sol ne craint pas les coups qui viennent d'en haut.
        let up = &self.camps[1 - i].coups[Uppercut];
        if k.air && m.y > 0.25 && a.etat == Etat::Coup && a.coup == Some(Uppercut) && a.t >= 3 && a.t < up.debut + up.actif {
            return false;
        }
        if matches!(a.etat, Etat::Couche | Etat::Releve | Etat::Ko | Etat::Victoire | Etat::Tient | Etat::Tenu | Etat::Echappe | Etat::Permute)
            || a.etat == Etat::Rupture && a.t < self.reglage_rupture.debut + 3
            || a.vie <= 0. && a.etat != Etat::Envol
            || a.etat == Etat::Bond && a.t < 8
            || a.etat == Etat::Envol && a.envols >= self.physique.envols
        {
            return false;
        }
        if self.intouchable(1 - i) {
            return false;
        }
        let d = (a.x - m.x) * m.face;
        if d < if k.air { -0.4 } else { -0.15 } || d > portee + if k.air && a.y > 0. { 0.45 } else { 0.20 } {
            return false;
        }
        let e = a.y - m.y;
        if k.air { e <= k.plafond && e >= -1.35 } else { a.y <= k.plafond }
    }
    /// Les premières images de certains coups ne craignent rien.
    pub(crate) fn intouchable(&self, i: usize) -> bool {
        let a = &self.c[i];
        a.coup.is_some_and(|n| self.camps[i].coups[n].intouchable.is_some_and(|[u, v]| a.t >= u && a.t <= v))
    }
    /// Vrai si le combattant pare un coup de cette hauteur avec les touches tenues.
    pub(crate) fn pare(&self, j: usize, cmd: &Commande, h: Hauteur) -> bool {
        let a = &self.c[j];
        matches!(a.etat, Etat::Libre | Etat::Accroupi | Etat::Bloque | Etat::Saut)
            && a.arriere(cmd)
            && (a.y > 0. || h == Hauteur::Milieu || (h == Hauteur::Bas) == cmd.bas)
    }
    /// Garde prise au dernier moment. Appuyer sans arrêt ne marche pas : il faut avoir laissé la touche un moment.
    pub(crate) fn garde_juste(&mut self, j: usize) -> bool {
        let p = self.physique;
        let [r, avant] = self.m[j].recule;
        if self.n - r > p.garde_juste || r - avant < p.garde_juste_repos {
            return false;
        }
        self.m[j].recule[1] = r;
        self.m[j].recule[0] = -99;
        self.recompenser(j, self.reglage_crocs.garde_juste);
        self.faits.push(Fait::GardeJuste(j));
        true
    }
    /// Une défense réussie : elle arrache des crocs, et arme les combattants qui vivent de ça.
    pub(crate) fn recompenser(&mut self, j: usize, crocs: f64) {
        self.arracher(j, crocs, true);
        let b = self.camps[j].bete;
        if b.genie == Trait::Riposteur {
            self.c[j].crans = (self.c[j].crans + 1).min(b.crans);
            self.c[j].age_crans = 0
        }
    }
    /// Dégâts d'un coup de `i` sur l'autre : série, dos au mur, part récupérable, crocs de la douleur. Rend vrai s'il en tombe.
    pub(crate) fn blesser_corps(&mut self, i: usize, degats: f64) -> bool {
        let (p, j) = (self.physique, 1 - i);
        let m = &mut self.c[i];
        m.combo += 1;
        let serie = p.degats_mini.max(1. - p.degressif * (m.combo - 1) as f64);
        let mur = if self.c[j].vie < p.dos_au_mur * p.vie { p.cran } else { 1. };
        // Plus une série a déjà fait mal, moins elle peut encore en faire : elle tend vers le plafond sans le dépasser.
        let plafond = if self.c[i].shift > 0 { p.plafond_shift } else { p.plafond_serie };
        let reste = (1. - self.c[i].degats_combo / plafond).max(0.);
        let bete = 1. + self.reglage_crocs.force * (self.crocs[i] - self.reglage_crocs.depart);
        let dg = arrondi(degats * serie * mur * bete * reste).max(1.);
        let m = &mut self.c[i];
        m.degats_combo += dg;
        let rendu = (dg * p.regain).min(m.grise);
        m.grise -= rendu;
        m.vie += rendu;
        let a = &mut self.c[j];
        a.vie = (a.vie - dg).max(0.);
        a.grise = arrondi(dg * p.grise);
        a.combo = 0;
        self.arracher(j, dg / 100. * self.reglage_crocs.douleur, false);
        self.c[j].vie <= 0. && self.phase == Phase::Combat
    }
}
