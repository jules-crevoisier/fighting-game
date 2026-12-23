//! La suite des écrans : lequel est ouvert, ce que chaque touche y fait, et la mâchoire qui passe de l'un à l'autre.
//! Rien ici ne connaît la fenêtre ni la carte : les ordres sortent par `ordres`, les sons par `sons`.

use super::betes::Vie;
use super::bilan::Bilan;
use super::charte::*;
use super::options::{Ligne, Valeur};
use super::{bilan, choix, commandes, duel, menu, options, pause, titre};
use crate::entrees::Menu;
use moteur::ui::{Matiere, Ui, rect, teinte};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Lieu {
    Titre,
    Menu,
    Choix,
    Duel,
    Combat,
    Pause,
    Options,
    Commandes,
    Bilan,
}
/// Ce que les écrans demandent au jeu.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Ordre {
    /// Un nouveau duel, avec les combattants et le niveau choisis.
    Commencer,
    /// Le combat reprend où il en était.
    Reprendre,
    /// Le combat est fini : plus rien à garder.
    Ranger,
    /// À l'entraînement : le jeu montre la leçon, ou passe à une autre.
    Montrer,
    Lecon(i32),
    /// Un réglage vient de changer.
    Regler(Reglage),
    Quitter,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Reglage {
    PleinEcran,
    Synchro,
    Finesse,
    Bords,
    Ombres,
    /// Général, musique, effets, ambiance.
    Volume(usize),
    Niveau,
    Secousses,
    Eclairs,
    Texte,
    Langue,
    Mesures,
}
/// Les réglages que les écrans montrent et changent.
#[derive(Clone, Copy, Debug)]
pub struct Reglages {
    pub plein_ecran: bool,
    pub synchro: bool,
    pub finesse: f32,
    pub lissage: u32,
    pub ombres: u32,
    pub volumes: [f32; 4],
    pub niveau: usize,
    pub secousses: f32,
    pub eclairs: f32,
    /// Taille du petit texte, de 1 à 1,3.
    pub texte: f32,
    pub anglais: bool,
    pub mesures: bool,
}
pub const NIVEAUX: [(&str, f64); 3] = [("FACILE", 0.15), ("NORMAL", 0.5), ("DIFFICILE", 0.9)];
const ONGLETS: [&str; 3] = ["IMAGE", "SON", "JEU"];
const PAGES: [&[Reglage]; 3] = [
    &[Reglage::PleinEcran, Reglage::Synchro, Reglage::Finesse, Reglage::Bords, Reglage::Ombres],
    &[Reglage::Volume(0), Reglage::Volume(1), Reglage::Volume(2), Reglage::Volume(3)],
    &[Reglage::Niveau, Reglage::Secousses, Reglage::Eclairs, Reglage::Texte, Reglage::Langue, Reglage::Mesures],
];

/// Un passage d'un écran à l'autre. La mâchoire garde les grands moments, l'entrée au combat et le bilan ;
/// ailleurs, un trait d'encre balaie l'écran.
#[derive(Clone, Copy)]
struct Passage {
    /// Pas encore ouvert.
    vers: Option<Lieu>,
    t: f32,
    grand: bool,
    c: [glam::Vec4; 2],
}
impl Passage {
    /// Temps pour couvrir l'écran, le garder noir, le découvrir.
    fn temps(&self) -> [f32; 3] {
        if self.grand { [0.20, 0.08, 0.30] } else { [0.15, 0.03, 0.17] }
    }
    fn noir(&self) -> f32 {
        let [a, b, _] = self.temps();
        a + b
    }
}

pub struct Suite {
    pub fiches: Vec<Fiche>,
    pub lieu: Lieu,
    /// D'où viennent les options et les commandes.
    retour: Lieu,
    /// Secondes depuis l'ouverture de l'écran, depuis le dernier déplacement, depuis le dernier changement d'onglet.
    t: f32,
    /// Secondes depuis le lancement : la bête ne sursaute pas d'un écran à l'autre.
    heure: f32,
    bouge: f32,
    tourne: f32,
    ici: usize,
    /// Où l'on était dans le menu et dans la pause.
    garde: [usize; 2],
    onglet: usize,
    passage: Option<Passage>,
    /// Hauteur que la bête du menu suit des yeux, de -1 à 1.
    regard: f32,
    pub qui: [usize; 2],
    pub entrainement: bool,
    etape: usize,
    vu: [f32; 2],
    choisi: [f32; 2],
    pub bilan: Bilan,
    pub reglages: Reglages,
    pub manette: bool,
    /// Part des combattants déjà lus : l'entrée du jeu attend qu'ils soient tous là.
    pub charge: f32,
    pub sons: Vec<&'static str>,
    pub ordres: Vec<Ordre>,
}

impl Suite {
    pub fn nouvelle(fiches: Vec<Fiche>, qui: [usize; 2], reglages: Reglages) -> Self {
        Suite {
            fiches,
            lieu: Lieu::Titre,
            retour: Lieu::Menu,
            t: 0.,
            heure: 0.,
            bouge: 9.,
            tourne: 9.,
            ici: 0,
            garde: [0; 2],
            onglet: 0,
            passage: None,
            regard: 0.,
            qui,
            entrainement: false,
            etape: 0,
            vu: [9.; 2],
            choisi: [99.; 2],
            bilan: Bilan::default(),
            reglages,
            manette: false,
            charge: 0.,
            sons: vec!["titre"],
            ordres: vec![],
        }
    }
    /// Le combat avance : aucun écran devant, et la mâchoire assez ouverte pour qu'on le voie.
    pub fn en_combat(&self) -> bool {
        self.lieu == Lieu::Combat && self.passage.is_none_or(|p| p.vers.is_none() && p.t > p.noir() + 0.1)
    }
    /// L'image du combat se voit : pendant le combat, et derrière la pause.
    pub fn combat_visible(&self) -> bool {
        matches!(self.lieu, Lieu::Combat | Lieu::Pause)
    }

    /// Ouvre un écran tout de suite.
    pub fn ouvrir(&mut self, l: Lieu) {
        match self.lieu {
            Lieu::Menu => self.garde[0] = self.ici,
            Lieu::Pause => self.garde[1] = self.ici,
            _ => {}
        }
        let de_retour = matches!(self.lieu, Lieu::Options | Lieu::Commandes);
        self.ici = match l {
            Lieu::Menu => self.garde[0],
            Lieu::Pause if de_retour => self.garde[1],
            _ => 0,
        };
        self.lieu = l;
        self.t = 0.;
        self.bouge = 9.;
        self.tourne = 0.;
        match l {
            Lieu::Choix => {
                self.etape = 0;
                self.vu = [0.; 2];
                self.choisi = [99.; 2]
            }
            Lieu::Duel => self.sons.push("versus"),
            Lieu::Combat => self.ordres.push(Ordre::Commencer),
            _ => {}
        }
        if !self.combat_visible() && !(matches!(l, Lieu::Options | Lieu::Commandes) && self.retour == Lieu::Pause) {
            self.ordres.push(Ordre::Ranger)
        }
    }
    /// Passe à un autre écran derrière la mâchoire.
    pub fn passer(&mut self, l: Lieu) {
        if self.passage.is_none_or(|p| p.vers.is_none()) {
            let grand = matches!(l, Lieu::Combat | Lieu::Bilan);
            // Chacun sa mâchoire à l'entrée au combat ; au bilan, les deux sont au vainqueur.
            let c = if l == Lieu::Bilan { [self.bilan.vainqueur; 2] } else { self.qui.map(|i| self.fiches[i].couleur) };
            self.passage = Some(Passage { vers: Some(l), t: 0., grand, c });
            if grand {
                self.sons.push("croc-ferme")
            }
        }
    }
    /// Revient au combat sans passage : l'atelier vient de s'ouvrir par-dessus.
    pub fn montrer_combat(&mut self) {
        self.lieu = Lieu::Combat;
        self.passage = None;
        self.ordres.clear()
    }
    /// Met le combat en pause : une touche, ou la fenêtre qui n'est plus devant.
    pub fn pause(&mut self) {
        if self.en_combat() {
            self.garde[1] = 0;
            self.ouvrir(Lieu::Pause);
            self.sons.push("ouvre")
        }
    }
    fn reprendre(&mut self) {
        self.lieu = Lieu::Combat;
        self.ordres.push(Ordre::Reprendre);
        self.sons.push("ferme")
    }

    pub fn tic(&mut self, dt: f32) {
        // Une image très longue (chargement, fenêtre déplacée) ne saute jamais une animation.
        let dt = dt.min(0.05);
        for t in [&mut self.t, &mut self.heure, &mut self.bouge, &mut self.tourne].into_iter().chain(&mut self.vu).chain(&mut self.choisi) {
            *t += dt
        }
        let vise = match self.lieu {
            Lieu::Menu => self.ici as f32 / 2. - 0.9,
            Lieu::Options => self.ici as f32 / 3. - 0.8,
            Lieu::Commandes => self.ici as f32 / 5. - 0.9,
            _ => 0.1 * (self.t * 0.8).sin(),
        };
        self.regard += (vise - self.regard) * (1. - (-11. * dt).exp());
        if let Some(p) = &mut self.passage {
            p.t += dt;
            if p.t > p.noir() - 0.03
                && let Some(l) = p.vers.take()
            {
                let grand = p.grand;
                self.ouvrir(l);
                if grand {
                    self.sons.push("croc-ouvre")
                }
            }
        }
        if let Some(p) = self.passage
            && p.vers.is_none()
            && p.t < p.noir()
        {
            // L'écran neuf ne commence qu'à l'ouverture.
            self.t = 0.;
            self.vu = self.vu.map(|v| v.min(0.))
        }
        if self.passage.is_some_and(|p| p.t > p.noir() + p.temps()[2]) {
            self.passage = None
        }
        if self.lieu == Lieu::Duel && self.t > duel::DUREE {
            self.passer(Lieu::Combat)
        }
    }

    fn bouger(&mut self, m: Menu, n: usize) -> bool {
        let d = match m {
            Menu::Haut => n - 1,
            Menu::Bas => 1,
            _ => return false,
        };
        if n > 1 {
            self.ici = (self.ici + d) % n;
            self.bouge = 0.;
            self.sons.push("bouge")
        }
        true
    }
    /// Une touche de menu.
    pub fn touche(&mut self, m: Menu) {
        // L'écran se ferme : le choix est fait.
        if self.passage.is_some_and(|p| p.vers.is_some()) {
            return;
        }
        match self.lieu {
            Lieu::Titre => {
                if m == Menu::Retour {
                    self.ordres.push(Ordre::Quitter)
                } else if self.charge >= 1. {
                    self.sons.push("valide");
                    self.passer(Lieu::Menu)
                }
            }
            Lieu::Menu => {
                if self.bouger(m, menu::MOTS.len()) {
                    return;
                }
                match m {
                    Menu::Valide => match self.ici {
                        k @ (0 | 1) => {
                            self.entrainement = k == 1;
                            self.sons.push("valide");
                            self.passer(Lieu::Choix)
                        }
                        2 | 3 => self.feuille(if self.ici == 2 { Lieu::Commandes } else { Lieu::Options }),
                        _ => self.ordres.push(Ordre::Quitter),
                    },
                    Menu::Retour => {
                        self.sons.push("retour");
                        self.passer(Lieu::Titre)
                    }
                    _ => {}
                }
            }
            Lieu::Choix => self.choix(m),
            Lieu::Duel => {
                if matches!(m, Menu::Valide | Menu::Retour) && self.t > 0.5 {
                    self.passer(Lieu::Combat)
                }
            }
            Lieu::Combat => {
                if m == Menu::Retour {
                    self.pause()
                } else if m == Menu::Montrer && self.entrainement && self.en_combat() {
                    self.ordres.push(Ordre::Montrer)
                }
            }
            Lieu::Pause => {
                if self.bouger(m, self.mots_pause().len()) {
                    return;
                }
                match m {
                    Menu::Retour => self.reprendre(),
                    Menu::Valide => match self.mots_pause()[self.ici] {
                        "REPRENDRE" => self.reprendre(),
                        "COMMANDES" => self.feuille(Lieu::Commandes),
                        "OPTIONS" => self.feuille(Lieu::Options),
                        "REGARDER" => self.lecon(Ordre::Montrer),
                        "LEÇON SUIVANTE" => self.lecon(Ordre::Lecon(1)),
                        "LEÇON D’AVANT" => self.lecon(Ordre::Lecon(-1)),
                        mot => {
                            self.sons.push("valide");
                            self.passer(match mot {
                                "RECOMMENCER" => Lieu::Combat,
                                "COMBATTANTS" => Lieu::Choix,
                                _ => Lieu::Menu,
                            })
                        }
                    },
                    _ => {}
                }
            }
            Lieu::Options => self.options(m),
            Lieu::Commandes => {
                let n = commandes::PAGES.len();
                if self.bouger(m, commandes::gestes(&self.fiches[self.qui[0]], self.onglet).len()) {
                    return;
                }
                match m {
                    Menu::Retour => {
                        self.sons.push("ferme");
                        self.ouvrir(self.retour)
                    }
                    Menu::Gauche | Menu::PageAvant => self.tourner(n - 1, n),
                    Menu::Droite | Menu::PageApres => self.tourner(1, n),
                    _ => {}
                }
            }
            Lieu::Bilan => {
                if self.bouger(m, bilan::MOTS.len()) {
                    return;
                }
                let k = match m {
                    Menu::Valide => self.ici,
                    Menu::Retour => 2,
                    _ => return,
                };
                self.sons.push(if m == Menu::Valide { "valide" } else { "retour" });
                self.passer([Lieu::Combat, Lieu::Choix, Lieu::Menu][k])
            }
        }
    }
    /// La ligne choisie : au menu, l'image change avec elle.
    pub fn choix_menu(&self) -> usize {
        self.ici
    }
    fn mots_pause(&self) -> &'static [&'static str] {
        if self.entrainement { &pause::ECOLE } else { &pause::MOTS }
    }
    /// Change la leçon et rend tout de suite la main.
    fn lecon(&mut self, o: Ordre) {
        self.ordres.push(o);
        self.reprendre()
    }
    fn feuille(&mut self, l: Lieu) {
        self.retour = self.lieu;
        self.onglet = 0;
        self.sons.push("ouvre");
        self.ouvrir(l)
    }
    fn choix(&mut self, m: Menu) {
        let n = self.fiches.len();
        let e = self.etape;
        match m {
            Menu::Gauche | Menu::Droite => {
                let d = |v: usize, n: usize| (v + if m == Menu::Droite { 1 } else { n - 1 }) % n;
                if e < 2 {
                    self.qui[e] = d(self.qui[e], n);
                    self.vu[e] = 0.
                } else {
                    self.reglages.niveau = d(self.reglages.niveau, NIVEAUX.len());
                    self.ordres.push(Ordre::Regler(Reglage::Niveau))
                }
                self.sons.push("bouge")
            }
            Menu::Valide => {
                self.sons.push(if e < 2 { "choisi" } else { "valide" });
                if e < 2 {
                    self.choisi[e] = 0.
                }
                if e == 2 || (e == 1 && self.entrainement) {
                    self.passer(Lieu::Duel)
                } else {
                    self.etape += 1
                }
            }
            Menu::Retour => {
                self.sons.push("retour");
                if e == 0 {
                    self.passer(Lieu::Menu)
                } else {
                    self.etape -= 1;
                    self.choisi[e - 1] = 99.
                }
            }
            _ => {}
        }
    }
    /// Tourne `de` pages dans une feuille qui en a `n`.
    fn tourner(&mut self, de: usize, n: usize) {
        self.onglet = (self.onglet + de) % n;
        self.ici = 0;
        self.tourne = 0.;
        self.bouge = 0.;
        self.sons.push("onglet")
    }
    fn options(&mut self, m: Menu) {
        let page = PAGES[self.onglet];
        if self.bouger(m, page.len()) {
            return;
        }
        match m {
            Menu::Retour => {
                self.sons.push("ferme");
                self.ouvrir(self.retour)
            }
            Menu::PageAvant | Menu::PageApres => {
                let n = PAGES.len();
                self.tourner(if m == Menu::PageApres { 1 } else { n - 1 }, n)
            }
            Menu::Gauche | Menu::Droite | Menu::Valide => {
                let plus = m != Menu::Gauche;
                let quoi = page[self.ici];
                let r = &mut self.reglages;
                let part = |v: &mut f32, bas: f32| {
                    let neuf = ((*v * 20.).round() / 20. + if plus { 0.05 } else { -0.05 }).clamp(bas, 1.);
                    let change = (neuf - *v).abs() > 1e-3;
                    *v = neuf;
                    change
                };
                let cran = |v: &mut u32, l: &[u32]| {
                    let i = l.iter().position(|x| x == v).unwrap_or(0);
                    *v = l[(i + if plus { 1 } else { l.len() - 1 }) % l.len()];
                    true
                };
                let change = match quoi {
                    Reglage::Finesse | Reglage::Volume(_) | Reglage::Secousses | Reglage::Eclairs if m == Menu::Valide => return,
                    Reglage::PleinEcran => {
                        r.plein_ecran ^= true;
                        true
                    }
                    Reglage::Synchro => {
                        r.synchro ^= true;
                        true
                    }
                    Reglage::Mesures => {
                        r.mesures ^= true;
                        true
                    }
                    Reglage::Finesse => part(&mut r.finesse, 0.5),
                    Reglage::Volume(i) => part(&mut r.volumes[i], 0.),
                    Reglage::Secousses => part(&mut r.secousses, 0.),
                    Reglage::Eclairs => part(&mut r.eclairs, 0.),
                    Reglage::Texte => {
                        let mut k = (r.texte * 100.).round() as u32;
                        cran(&mut k, &[100, 115, 130]);
                        r.texte = k as f32 / 100.;
                        true
                    }
                    Reglage::Langue => {
                        r.anglais ^= true;
                        true
                    }
                    Reglage::Bords => cran(&mut r.lissage, &[1, 4]),
                    Reglage::Ombres => cran(&mut r.ombres, &[1024, 2048, 4096]),
                    Reglage::Niveau => {
                        r.niveau = (r.niveau + if plus { 1 } else { NIVEAUX.len() - 1 }) % NIVEAUX.len();
                        true
                    }
                };
                self.bouge = 0.;
                self.sons.push(match quoi {
                    _ if !change => "refuse",
                    Reglage::Finesse | Reglage::Volume(_) | Reglage::Secousses | Reglage::Eclairs => "reglette",
                    _ => "bouge",
                });
                if change {
                    self.ordres.push(Ordre::Regler(quoi))
                }
            }
            _ => {}
        }
    }
    fn ligne(&self, r: Reglage) -> Ligne {
        let o = &self.reglages;
        let mot = |v: &str| Valeur::Mot(v.into());
        let oui = |v: bool| mot(if v { "OUI" } else { "NON" });
        const TARD: &str = " Pris en compte au prochain lancement.";
        let (nom, aide, valeur) = match r {
            Reglage::PleinEcran => ("PLEIN ÉCRAN", "Le jeu prend tout l’écran.".into(), oui(o.plein_ecran)),
            Reglage::Synchro => ("SYNCHRO VERTICALE", "Images calées sur l’écran. Sans elle, la réponse est plus vive mais l’image peut se déchirer.".into(), oui(o.synchro)),
            Reglage::Finesse => ("DÉFINITION", "Part de la définition de l’écran. Moins, c’est plus rapide.".into(), Valeur::Part(o.finesse)),
            Reglage::Bords => ("LISSAGE", format!("Contours nets, sans marches d’escalier.{TARD}"), mot(if o.lissage > 1 { "X 4" } else { "NON" })),
            Reglage::Ombres => ("OMBRES", format!("Finesse des ombres.{TARD}"), mot(match o.ombres {
                0..=1024 => "SIMPLES",
                1025..=2048 => "FINES",
                _ => "TRÈS FINES",
            })),
            Reglage::Volume(i) => {
                let (n, a) = [
                    ("GÉNÉRAL", "Tous les sons du jeu."),
                    ("MUSIQUE", "La musique des écrans et des combats."),
                    ("EFFETS", "Les coups, les bêtes et les menus."),
                    ("AMBIANCE", "L’eau, la foule et le vent."),
                ][i];
                (n, a.into(), Valeur::Part(o.volumes[i]))
            },
            Reglage::Niveau => ("NIVEAU", "La force de l’ordinateur.".into(), mot(NIVEAUX[o.niveau].0)),
            Reglage::Secousses => ("SECOUSSES", "Les secousses de la caméra sur les gros coups.".into(), Valeur::Part(o.secousses)),
            Reglage::Eclairs => ("ÉCLAIRS", "Les éclairs blancs sur les gros coups.".into(), Valeur::Part(o.eclairs)),
            Reglage::Texte => ("PETIT TEXTE", "La taille des phrases comme celle-ci.".into(), mot(if o.texte > 1.2 { "TRÈS GRAND" } else if o.texte > 1.05 { "GRAND" } else { "NORMAL" })),
            Reglage::Langue => ("LANGUE", "Tous les écrans changent tout de suite.".into(), mot(if o.anglais { "ENGLISH" } else { "FRANÇAIS" })),
            Reglage::Mesures => ("IMAGES PAR SECONDE", "Le nombre d’images par seconde, en bas de l’écran.".into(), oui(o.mesures)),
        };
        Ligne { nom: nom.into(), aide, valeur }
    }

    pub fn dessiner(&self, ui: &mut Ui) {
        let (t, b, m) = (self.t, self.bouge, self.manette);
        let f = &self.fiches[self.qui[0]];
        // La bête suit la ligne choisie, et referme la gueule quand on valide.
        let ferme = self.passage.map_or(1., |p| if p.vers.is_some() { 1. - vient(p.t, 0., 0.09) } else { 1. });
        let vie = Vie { t: self.heure, gueule: (0.55 + 0.16 * (self.heure * 1.1).sin()) * ferme, vers: glam::vec2(-0.9, self.regard) };
        if !self.combat_visible() {
            let p = page(ui);
            ui.sous(p, |ui| {
                let [x, y, w, h] = toute(ui);
                ui.forme(&rect(x, y, w, h), &Matiere::uni(teinte(ENCRE)))
            })
        }
        match self.lieu {
            Lieu::Titre => titre::dessiner(ui, t, f.couleur, m, self.charge),
            Lieu::Menu => menu::dessiner(ui, [f, &self.fiches[self.qui[1]]], self.ici, t, b, vie, m),
            Lieu::Choix => {
                let c = choix::Choix {
                    fiches: self.fiches.clone(),
                    qui: self.qui,
                    etape: self.etape,
                    niveau: NIVEAUX[self.reglages.niveau].0.into(),
                    t,
                    bouge: self.vu,
                    choisi: self.choisi,
                    manette: m,
                };
                choix::dessiner(&c, ui)
            }
            Lieu::Duel => duel::dessiner(ui, self.qui.map(|i| &self.fiches[i]), t),
            Lieu::Combat => {}
            Lieu::Pause => pause::dessiner(ui, self.mots_pause(), self.ici, t, b, f.couleur, m),
            Lieu::Options => {
                let l: Vec<_> = PAGES[self.onglet].iter().map(|r| self.ligne(*r)).collect();
                options::dessiner(ui, f, &options::Options { onglets: &ONGLETS, onglet: self.onglet, lignes: &l, ici: self.ici, t, bouge: b, tourne: self.tourne, vie, manette: m })
            }
            Lieu::Commandes => commandes::dessiner(ui, f, &commandes::Commandes { page: self.onglet, ici: self.ici, t, bouge: b, tourne: self.tourne, vie, manette: m }),
            Lieu::Bilan => bilan::dessiner(ui, &self.bilan, self.ici, t, b, m),
        }
        if let Some(p) = self.passage {
            let ([a, _, o], t) = (p.temps(), p.t);
            if p.grand {
                machoire(ui, if t < a { part(t, 0., a) } else { 1. - vient(t, p.noir(), o) }, p.c)
            } else {
                balai(ui, (t / a).min(1.) + ((t - p.noir()) / o).clamp(0., 1.))
            }
        }
    }
}

#[cfg(test)]
mod essais {
    use super::*;

    fn suite() -> Suite {
        let r = Reglages { plein_ecran: true, synchro: true, finesse: 1., lissage: 4, ombres: 2048, volumes: [1.; 4], niveau: 1, secousses: 1., eclairs: 1., texte: 1., anglais: false, mesures: false };
        Suite::nouvelle(vec![Fiche::default(); 3], [0, 1], r)
    }
    fn passe(s: &mut Suite, secondes: f32) {
        for _ in 0..(secondes * 60.) as i32 {
            s.tic(1. / 60.)
        }
    }
    fn touches(s: &mut Suite, l: &[Menu]) {
        for m in l {
            s.touche(*m);
            passe(s, 0.7)
        }
    }

    #[test]
    fn du_titre_au_bilan() {
        let mut s = suite();
        s.touche(Menu::Autre);
        passe(&mut s, 1.);
        assert_eq!(s.lieu, Lieu::Titre, "les combattants ne sont pas tous lus");
        s.charge = 1.;
        touches(&mut s, &[Menu::Autre, Menu::Valide, Menu::Droite, Menu::Valide, Menu::Valide]);
        assert_eq!((s.lieu, s.qui), (Lieu::Choix, [1, 1]));
        touches(&mut s, &[Menu::Gauche, Menu::Valide]);
        assert_eq!((s.lieu, s.reglages.niveau), (Lieu::Duel, 0));
        s.ordres.clear();
        passe(&mut s, duel::DUREE + 1.);
        assert!(s.en_combat());
        assert_eq!(s.ordres, [Ordre::Commencer]);
        s.passer(Lieu::Bilan);
        passe(&mut s, 1.);
        // Revanche : droit au combat.
        s.ordres.clear();
        touches(&mut s, &[Menu::Valide]);
        assert!(s.en_combat());
        assert_eq!(s.ordres, [Ordre::Commencer])
    }

    #[test]
    fn la_pause_garde_le_combat() {
        let mut s = suite();
        s.passer(Lieu::Combat);
        passe(&mut s, 1.);
        s.ordres.clear();
        touches(&mut s, &[Menu::Retour, Menu::Bas, Menu::Bas, Menu::Bas, Menu::Valide, Menu::PageApres, Menu::Gauche]);
        assert_eq!((s.lieu, (s.reglages.volumes[0] * 100.).round()), (Lieu::Options, 95.));
        touches(&mut s, &[Menu::Retour]);
        assert_eq!((s.lieu, s.ici), (Lieu::Pause, 3));
        touches(&mut s, &[Menu::Retour]);
        assert!(s.en_combat());
        assert_eq!(s.ordres, [Ordre::Regler(Reglage::Volume(0)), Ordre::Reprendre]);
        // Quitter vers le menu range le combat.
        touches(&mut s, &[Menu::Retour, Menu::Haut, Menu::Valide]);
        assert_eq!(s.lieu, Lieu::Menu);
        assert_eq!(s.ordres.last(), Some(&Ordre::Ranger))
    }

    #[test]
    fn les_commandes_tournent_leurs_pages() {
        let mut s = suite();
        s.passer(Lieu::Menu);
        passe(&mut s, 1.);
        touches(&mut s, &[Menu::Bas, Menu::Bas, Menu::Valide, Menu::Haut]);
        assert_eq!((s.lieu, s.onglet, s.ici), (Lieu::Commandes, 0, 2));
        touches(&mut s, &[Menu::Gauche, Menu::Haut]);
        assert_eq!((s.onglet, s.ici), (3, 8));
        touches(&mut s, &[Menu::Droite, Menu::Retour]);
        assert_eq!((s.lieu, s.ici), (Lieu::Menu, 2))
    }

    #[test]
    fn la_pause_mene_aux_lecons() {
        let mut s = suite();
        s.entrainement = true;
        s.passer(Lieu::Combat);
        passe(&mut s, 1.);
        s.ordres.clear();
        touches(&mut s, &[Menu::Montrer, Menu::Retour, Menu::Bas, Menu::Bas, Menu::Valide]);
        assert!(s.en_combat());
        assert_eq!(s.ordres, [Ordre::Montrer, Ordre::Lecon(1), Ordre::Reprendre]);
        // Hors de l'entraînement, rien à montrer.
        s.entrainement = false;
        s.ordres.clear();
        touches(&mut s, &[Menu::Montrer]);
        assert_eq!(s.ordres, [])
    }

    /// Une phrase sans anglais resterait en français dans la version anglaise.
    #[test]
    fn les_commandes_se_lisent_en_anglais() {
        for m in commandes::PAGES.iter().chain(&commandes::REGLES) {
            assert!(super::super::langue::anglais(m).is_some(), "{m}")
        }
        for l in &regles::LECONS {
            for t in [l.nom, l.consigne] {
                let t = t.replace('\'', "’");
                assert!(super::super::langue::anglais(&t).is_some(), "{t}")
            }
        }
        for bete in [super::super::betes::Bete::Murene, super::super::betes::Bete::Dogue] {
            for page in 0..commandes::PAGES.len() {
                for g in commandes::gestes(&Fiche { bete, ..Default::default() }, page) {
                    let meme = ["SHIFT", "DASH", "UPPERCUT"].contains(&g.nom);
                    assert!(meme || super::super::langue::anglais(g.nom).is_some(), "{}", g.nom);
                    assert!(super::super::langue::anglais(g.mot).is_some(), "{}", g.mot)
                }
            }
        }
    }

    #[test]
    fn un_appui_pendant_la_morsure_ne_choisit_pas_deux_fois() {
        let mut s = suite();
        s.charge = 1.;
        s.touche(Menu::Valide);
        s.touche(Menu::Valide);
        s.touche(Menu::Bas);
        passe(&mut s, 1.);
        assert_eq!((s.lieu, s.ici), (Lieu::Menu, 0))
    }
}
