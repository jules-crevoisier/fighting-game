//! L'ombre de chaque combattant, les crocs que les deux ombres se partagent, et tout ce qu'ils paient.

use crate::duel::{Duel, Etat, Fait, Phase, signe};
use crate::{Bouton, Commande, Hauteur, NomCoup, Ordre};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum EtatOmbre {
    /// Rentrée, derrière son combattant. Elle seule permet la riposte, la rupture, la volte et l'assaut.
    Repos,
    /// Elle exécute un ordre : annonce, morsure, retrait.
    Ordre,
    /// Couchée au sol, elle attend le signal.
    Guet,
    /// Elle rentre, et reprend son souffle.
    Rentre,
    Blessee,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NomOrdre {
    Morsure,
    /// Ce que seule cette bête sait faire.
    Propre,
    Embuscade,
}
#[derive(Clone, Copy, Debug)]
pub struct Ombre {
    pub etat: EtatOmbre,
    pub ordre: NomOrdre,
    /// Images passées dans cet état.
    pub t: i32,
    pub x: f64,
    pub sens: f64,
    pub touche: bool,
    /// Ordre donné à pleine cadence : plus vif, plus fort.
    pub grande: bool,
    /// Coups encaissés depuis sa sortie.
    pub coups: i32,
}
impl Ombre {
    pub(crate) fn neuve(x: f64) -> Self {
        Ombre { etat: EtatOmbre::Repos, ordre: NomOrdre::Morsure, t: 0, x, sens: 1., touche: false, grande: false, coups: 0 }
    }
    fn poser(&mut self, e: EtatOmbre) {
        self.etat = e;
        self.t = 0
    }
    pub fn chez_elle(&self) -> bool {
        self.etat == EtatOmbre::Repos
    }
    /// Loin de son combattant, donc à portée de coup.
    pub fn dehors(&self) -> bool {
        matches!(self.etat, EtatOmbre::Ordre | EtatOmbre::Guet)
    }
}
/// Des crocs en route vers l'autre ombre.
#[derive(Clone, Copy, Debug)]
pub struct Voyage {
    pub vers: usize,
    pub combien: f64,
    pub reste: i32,
}
/// Pendant le SHIFT, la bête répète le coup un instant plus tard.
#[derive(Clone, Copy, Debug)]
pub struct Echo {
    pub par: usize,
    pub reste: i32,
    pub degats: f64,
    pub bloque: bool,
}

/// Images entre deux boutons pour qu'ils comptent comme pressés ensemble, et attente du second.
const ACCORD: i32 = 4;
const ATTENTE: i32 = 2;
/// Images pour se coucher en embuscade.
const COUCHER: i32 = 18;

/// Images du demi-tour d'une prise vers l'arrière.
pub const DEMI_TOUR: i32 = 14;

impl Duel {
    // ---- Les crocs ----

    /// Prend des crocs à l'autre ombre, autant qu'elle en a.
    pub(crate) fn arracher(&mut self, i: usize, n: f64, dire: bool) {
        let n = n.min(self.crocs[1 - i]).max(0.);
        self.crocs[1 - i] -= n;
        self.crocs[i] += n;
        if dire && n > 0. {
            self.faits.push(Fait::Croc { vers: i, combien: n, paye: false })
        }
    }
    /// Paie des crocs : ils partent vers l'autre ombre. Faux s'il n'y en a pas assez.
    pub(crate) fn depenser(&mut self, i: usize, n: f64) -> bool {
        self.payer(i, n, self.reglage_crocs.voyage)
    }
    fn payer(&mut self, i: usize, n: f64, reste: i32) -> bool {
        if !self.a_crocs(i, n) {
            return false;
        }
        self.crocs[i] = (self.crocs[i] - n).max(0.);
        self.voyages.push(Voyage { vers: 1 - i, combien: n, reste });
        self.faits.push(Fait::Croc { vers: 1 - i, combien: n, paye: true });
        true
    }
    pub fn a_crocs(&self, i: usize, n: f64) -> bool {
        self.crocs[i] >= n - 1e-6
    }
    pub(crate) fn crocs_vivre(&mut self) {
        self.phare += 1;
        let p = self.reglage_phare;
        let u = self.phare % p.periode;
        if u == p.periode - p.duree - p.annonce {
            self.faits.push(Fait::PhareAnnonce)
        } else if u == p.periode - p.duree {
            self.faits.push(Fait::Phare)
        } else if u == 0 {
            self.faits.push(Fait::FinPhare)
        }
        for v in &mut self.voyages {
            v.reste -= 1;
            if v.reste <= 0 {
                self.crocs[v.vers] += v.combien
            }
        }
        self.voyages.retain(|v| v.reste > 0);
        for i in 0..2 {
            if self.c[i].shift > 0 {
                self.c[i].shift -= 1;
                if self.c[i].shift == 0 {
                    self.finir_shift(i)
                }
            }
        }
    }
    /// Allongement des ombres par le phare : 1 au repos.
    pub fn lumiere(&self) -> f64 {
        let p = self.reglage_phare;
        let u = (self.phare % p.periode - (p.periode - p.duree)) as f64;
        1. + (p.portee - 1.) * crate::lisse(-20., 10., u) * (1. - crate::lisse(p.duree as f64 - 20., p.duree as f64, u))
    }
    /// Jusqu'où l'ombre peut frapper, en mètres depuis son combattant.
    pub fn portee_ombre(&self, i: usize) -> f64 {
        let b = &self.camps[i].bete;
        (b.portee + b.portee_croc * self.crocs[i]) * self.lumiere()
    }

    // ---- Les boutons ensemble ----

    fn ensemble(&self, i: usize, a: Bouton, b: Bouton) -> bool {
        let t = &self.m[i].presse;
        self.demande(i, a) && self.demande(i, b) && (t[a as usize] - t[b as usize]).abs() <= ACCORD
    }
    /// Un autre bouton peut encore venir s'ajouter à celui-ci : on lui laisse deux images.
    pub(crate) fn accord_passe(&self, i: usize, b: Bouton) -> bool {
        self.demande(i, b) && self.h - self.m[i].presse[b as usize] >= ATTENTE
    }
    fn consommer(&mut self, i: usize, a: Bouton, b: Bouton) {
        self.oublier(i, a);
        self.oublier(i, b)
    }
    /// SHIFT (léger + ombre), assaut (lourd + ombre), prise (léger + lourd). neutre : il ne sort pas d'un coup qui a touché.
    pub(crate) fn accorder(&mut self, i: usize, neutre: bool) -> bool {
        use Bouton::*;
        if self.c[i].y > 0. || self.camps[i].charges && !self.ensemble(i, Leger, Lourd) {
            return false;
        }
        let (r, chez) = (self.reglage_crocs, self.ombres[i].chez_elle());
        if self.ensemble(i, Leger, Special) {
            if self.c[i].shift > 0 {
                self.consommer(i, Leger, Special);
                self.lancer(i, NomCoup::Super, false);
                return true;
            }
            let plein = self.crocs[i] >= r.total - 0.05;
            let d = if plein { self.reglage_shift.duree_pleine } else { self.reglage_shift.duree };
            // Les crocs n'arrivent chez l'autre qu'à la fin : il faut conclure avant.
            if self.ombres[i].etat != EtatOmbre::Blessee && self.payer(i, r.shift, d) {
                self.consommer(i, Leger, Special);
                self.shifter(i, d);
                return true;
            }
            self.faits.push(Fait::Refus(i));
            self.m[i].tampon[Leger as usize] = None
        }
        if self.ensemble(i, Lourd, Special) {
            if chez && self.depenser(i, r.assaut) {
                self.consommer(i, Lourd, Special);
                self.lancer(i, NomCoup::Assaut, false);
                return true;
            }
            self.faits.push(Fait::Refus(i));
            self.oublier(i, Special)
        }
        if neutre && self.ensemble(i, Leger, Lourd) {
            self.saisie(i);
            return true;
        }
        false
    }
    fn saisie(&mut self, i: usize) {
        self.consommer(i, Bouton::Leger, Bouton::Lourd);
        self.regarder(i);
        let c = self.m[i].avant;
        self.c[i].poser(Etat::Prise);
        self.c[i].dos = self.c[i].arriere(&c)
    }
    /// Le premier des deux boutons a déjà lancé un coup : le second le change, s'il arrive tout de suite.
    pub(crate) fn convertir(&mut self, i: usize) -> bool {
        use Bouton::*;
        let n = self.c[i].coup.unwrap();
        let t = self.c[i].t;
        if self.c[i].y > 0. || self.c[i].suite || matches!(n, NomCoup::Assaut | NomCoup::Riposte | NomCoup::Super) || self.camps[i].coups[n].air {
            return false;
        }
        let premier = match n {
            NomCoup::Jab | NomCoup::PetitBas | NomCoup::ContreLeger => Leger,
            NomCoup::Percee => Special,
            _ => Lourd,
        };
        let frais = |b| b != premier && self.m[i].tampon[b as usize].is_some_and(|q| self.h - q <= t);
        let second = [Special, Lourd, Leger].into_iter().find(|&b| frais(b));
        let Some(second) = second else { return false };
        let avant = self.m[i].tampon[premier as usize];
        self.m[i].tampon[premier as usize] = self.m[i].tampon[second as usize];
        let ok = self.accorder(i, true);
        if !ok {
            self.m[i].tampon[premier as usize] = avant
        }
        ok
    }
    /// Touché : la rupture. En garde ou au relevé : la riposte. Même accord que l'assaut, c'est la situation qui décide.
    pub(crate) fn secours(&mut self, i: usize) -> bool {
        use Bouton::*;
        if self.c[i].vie <= 0. || !self.ensemble(i, Lourd, Special) {
            return false;
        }
        let (r, e) = (self.reglage_crocs, self.c[i].etat);
        let frappe = matches!(e, Etat::Touche | Etat::Envol);
        if !frappe && self.c[i].y > 0. {
            return false;
        }
        self.consommer(i, Lourd, Special);
        if !self.ombres[i].chez_elle() || !self.depenser(i, if frappe { r.rupture } else { r.riposte }) {
            self.faits.push(Fait::Refus(i));
            return false;
        }
        self.fin_serie(1 - i);
        if frappe {
            let m = &mut self.c[i];
            m.poser(Etat::Rupture);
            m.recul = 0.;
            m.envols = 0;
            m.rebonds = 0;
            m.ecrase = 0;
            m.vx = 0.;
            m.vy = 0.;
            self.faits.push(Fait::Rupture(i))
        } else {
            self.c[i].recul = 0.;
            self.lancer(i, NomCoup::Riposte, false);
            self.faits.push(Fait::Riposte(i))
        }
        true
    }

    // ---- Prise, rupture, SHIFT ----

    /// Les mains se referment. Une frappe de la même image l'emporte ; deux prises s'annulent.
    pub(crate) fn saisir(&mut self, i: usize) {
        let (p, j) = (self.physique, 1 - i);
        let (m, a) = (self.c[i], self.c[j]);
        if m.etat != Etat::Prise || m.t < p.prise || m.t >= p.prise + p.prise_actif || self.phase != Phase::Combat {
            return;
        }
        let d = (a.x - m.x) * m.face;
        let debout = matches!(
            a.etat,
            Etat::Libre | Etat::Accroupi | Etat::Dash | Etat::Course | Etat::Coup | Etat::Geste | Etat::Esquive | Etat::Prise
        ) || a.etat == Etat::Bond && a.t >= 8;
        if a.y > 0. || !debout || a.sauf_prise > 0 || a.vie <= 0. || d < -0.1 || d > p.prise_portee || self.intouchable(j) {
            return;
        }
        if a.etat == Etat::Prise && a.t <= p.prise + p.prise_actif {
            return self.echapper(i);
        }
        self.gel = 4;
        self.gel_total = 4;
        self.c[i].poser(Etat::Tient);
        self.c[j].poser(Etat::Tenu);
        self.c[j].face = -m.face;
        self.c[j].shift = self.c[j].shift.max(0);
        self.faits.push(Fait::Saisie(i))
    }
    fn echapper(&mut self, i: usize) {
        for q in [i, 1 - i] {
            let s = signe(self.c[q].x - self.c[1 - q].x);
            let m = &mut self.c[q];
            m.poser(Etat::Echappe);
            m.recul = if s == 0. { -m.face } else { s } * 0.75;
            m.age_recul = 0
        }
        self.faits.push(Fait::Echappee)
    }
    /// Une image de projection, vue par celui qui tient, par celui qui est tenu, ou après l'échappée.
    pub(crate) fn empoigner(&mut self, i: usize, j: usize) {
        let p = self.physique;
        let m = self.c[i];
        match m.etat {
            Etat::Echappe if m.t >= 18 => {
                self.c[i].poser(Etat::Libre);
                self.c[i].sauf_prise = p.sauf_prise
            }
            Etat::Tenu if m.t <= p.echappee && self.ensemble(i, Bouton::Leger, Bouton::Lourd) => {
                self.consommer(i, Bouton::Leger, Bouton::Lourd);
                self.echapper(i)
            }
            Etat::Tient => {
                // Tiré à bout de bras, puis jeté. Vers l'arrière, les deux tournent d'abord d'un demi-tour autour de leur milieu.
                let (debut, fin) = if m.dos { (DEMI_TOUR + 4, p.prise_duree - 2) } else { (p.echappee, p.prise_duree - 4) };
                let jete = 0.53 * crate::lisse(debut as f64, fin as f64, m.t as f64);
                let saisie = self.camps[i].saisie;
                let angle = |t: i32| if m.dos { std::f64::consts::PI * crate::lisse(0., DEMI_TOUR as f64, t as f64) } else { 0. };
                let (avant, ici) = (angle(m.t - 1).cos().abs(), angle(m.t).cos().abs());
                let pres = (self.c[j].x - m.x).abs();
                let bras = if m.t < 6 {
                    let pres = pres / avant;
                    pres + (saisie - pres) * 0.4
                } else {
                    saisie + jete
                };
                if m.dos && m.t == DEMI_TOUR / 2 {
                    self.c[i].face = -m.face;
                    self.c[j].face = m.face
                }
                let m = self.c[i];
                if m.dos && m.t <= DEMI_TOUR {
                    let milieu = (m.x + self.c[j].x) / 2.;
                    self.c[i].x = milieu - m.face * bras * ici / 2.
                }
                let x = self.c[i].x + m.face * bras * ici;
                self.c[j].x = x.clamp(-p.mur, p.mur);
                // Contre le bord, c'est celui qui tient qui cède la place.
                self.c[i].x += self.c[j].x - x;
                let bord = self.c[i].x.clamp(-p.mur, p.mur) - self.c[i].x;
                self.c[i].x += bord;
                self.c[j].x += bord;
                if m.t < p.prise_duree {
                    return;
                }
                self.arracher(i, self.reglage_crocs.prise, true);
                let ko = self.blesser_corps(i, p.prise_degats);
                self.c[i].poser(Etat::Libre);
                self.regarder(i);
                let a = &mut self.c[j];
                a.recu = Some(NomCoup::Uppercut);
                a.recul = 0.;
                a.poser(if ko { Etat::Ko } else { Etat::Couche });
                self.regarder(j);
                self.faits.push(Fait::Projection(i));
                self.faits.push(Fait::Chute(j));
                if ko {
                    self.gel = 18;
                    self.gel_total = 18;
                    self.finir(Some(i))
                }
            }
            _ => {}
        }
    }
    pub(crate) fn rompre(&mut self, i: usize, j: usize, cmd: Commande) {
        let r = self.reglage_rupture;
        let m = self.c[i];
        let d = self.c[j].x - m.x;
        if m.t == r.debut && d.abs() < r.rayon && (self.c[j].y - m.y).abs() < 1.8 && self.vulnerable(j) {
            let s = if d == 0. { m.face } else { signe(d) };
            let bloque = self.pare(j, &cmd, Hauteur::Milieu);
            let a = &mut self.c[j];
            a.poser(if bloque { Etat::Bloque } else { Etat::Touche });
            a.reste = if bloque { 10 } else { r.etourdi };
            a.garde = bloque;
            a.recu = Some(NomCoup::Cross);
            a.recul = s * if bloque { r.recul * 0.4 } else { r.recul };
            a.age_recul = 0;
            a.vy = 0.;
            a.vx = 0.;
            self.gel = 8;
            self.gel_total = 8
        }
        if m.t > r.debut && m.y > 0. {
            self.tomber(i)
        }
        if self.c[i].etat == Etat::Rupture && m.t >= r.duree && self.c[i].y <= 0. {
            self.c[i].poser(Etat::Libre)
        }
    }
    fn shifter(&mut self, i: usize, duree: i32) {
        self.c[i].poser(Etat::Libre);
        self.c[i].shift = duree;
        let o = &mut self.ombres[i];
        o.poser(EtatOmbre::Repos);
        self.gel = self.reglage_shift.arret;
        self.gel_total = self.gel;
        self.faits.push(Fait::Shift(i))
    }
    pub(crate) fn finir_shift(&mut self, i: usize) {
        self.c[i].shift = 0;
        self.ombres[i].poser(EtatOmbre::Rentre);
        // La curée peut finir le SHIFT avant l'heure : les crocs partent aussitôt.
        for v in self.voyages.iter_mut().filter(|v| v.vers != i) {
            v.reste = v.reste.min(self.reglage_crocs.voyage)
        }
        self.faits.push(Fait::FinShift(i))
    }
    pub(crate) fn echo(&mut self, i: usize, degats: f64, bloque: bool) {
        let r = self.reglage_shift;
        if self.c[i].shift > 0 {
            self.echos.push(Echo { par: i, reste: r.retard, degats: degats * r.part, bloque })
        }
    }
    fn resonner(&mut self, e: Echo) {
        let (i, j, r) = (e.par, 1 - e.par, self.reglage_shift);
        let a = self.c[j];
        if e.bloque && a.etat == Etat::Bloque {
            self.c[j].reste += r.etourdi / 2;
            return self.faits.push(Fait::Echo { par: i, bloque: true, ko: false });
        }
        if a.vie <= 0. || !matches!(a.etat, Etat::Touche | Etat::Envol) {
            return;
        }
        let ko = self.blesser_corps(i, e.degats);
        let a = &mut self.c[j];
        if a.etat == Etat::Touche { a.reste += r.etourdi } else if a.ecrase == 0 { a.vy = a.vy.max(0.045) }
        self.gel = self.gel.max(r.gel);
        self.gel_total = self.gel;
        self.faits.push(Fait::Echo { par: i, bloque: false, ko });
        if ko {
            self.gel = 18;
            self.gel_total = 18;
            if self.c[j].etat == Etat::Touche {
                self.c[j].poser(Etat::Ko)
            }
            self.finir(Some(i))
        }
    }

    // ---- L'ombre ----

    /// Lit le bouton de l'ombre. Il agit pendant que le corps continue ; s'il ne trouve rien à faire, le corps le prendra.
    pub(crate) fn commander(&mut self, i: usize, c: &Commande) {
        let m = self.c[i];
        if self.camps[i].charges || m.shift > 0 || !self.demande(i, Bouton::Special) || !self.accord_passe(i, Bouton::Special) {
            return;
        }
        if self.ensemble(i, Bouton::Leger, Bouton::Special) || self.ensemble(i, Bouton::Lourd, Bouton::Special) {
            return;
        }
        let maitre = matches!(
            m.etat,
            Etat::Libre | Etat::Accroupi | Etat::Appel | Etat::Saut | Etat::Dash | Etat::DashAir | Etat::Course | Etat::Bond | Etat::Coup | Etat::Esquive
        );
        if !maitre || m.coup == Some(NomCoup::Super) {
            return;
        }
        let s = self.m[i].sens[Bouton::Special as usize].unwrap_or(*c);
        let o = self.ombres[i];
        if o.dehors() && s.bas {
            // Prendre la place de son ombre : pas au milieu d'un élan, sauf si le coup a touché.
            let peut = m.etat != Etat::Coup || m.touche;
            if peut && self.depenser(i, self.reglage_crocs.permutation) {
                self.oublier(i, Bouton::Special);
                self.permuter(i)
            }
            return;
        }
        if o.etat == EtatOmbre::Guet && o.t >= COUCHER {
            self.oublier(i, Bouton::Special);
            let o = &mut self.ombres[i];
            o.poser(EtatOmbre::Ordre);
            o.ordre = NomOrdre::Embuscade;
            o.touche = false;
            return self.partir(i);
        }
        let ordre = if s.bas {
            NomOrdre::Embuscade
        } else if m.avant(&s) {
            NomOrdre::Propre
        } else {
            NomOrdre::Morsure
        };
        if self.ordonner(i, ordre) {
            self.oublier(i, Bouton::Special)
        }
    }
    /// Envoie l'ombre. Faux si elle n'est pas là, ou n'a plus un croc.
    pub(crate) fn ordonner(&mut self, i: usize, ordre: NomOrdre) -> bool {
        if !self.ombres[i].chez_elle() || !self.a_crocs(i, 1.) || self.camps[i].charges || self.c[i].shift > 0 {
            return false;
        }
        let (m, b, r) = (self.c[i], self.camps[i].bete, self.portee_ombre(i));
        let vers = signe(self.c[1 - i].x - m.x);
        let o = &mut self.ombres[i];
        o.poser(if ordre == NomOrdre::Embuscade { EtatOmbre::Guet } else { EtatOmbre::Ordre });
        o.ordre = ordre;
        o.sens = if vers == 0. { m.face } else { vers };
        o.touche = false;
        o.coups = 0;
        o.grande = b.genie == crate::Trait::Cadence && m.crans >= b.crans;
        o.x = m.x;
        if ordre == NomOrdre::Embuscade {
            o.x = (m.x + o.sens * (r * b.embuscade.portee)).clamp(-self.physique.mur, self.physique.mur)
        }
        if o.grande {
            self.c[i].crans = 0
        }
        if ordre == NomOrdre::Embuscade {
            self.faits.push(Fait::Guet(i))
        } else {
            self.partir(i)
        }
        true
    }
    fn partir(&mut self, i: usize) {
        let avant = self.ordre_en_cours(i).debut;
        self.faits.push(Fait::Ordre { par: i, ordre: self.ombres[i].ordre, avant })
    }
    fn permuter(&mut self, i: usize) {
        let (de, vers) = (self.c[i].x, self.ombres[i].x);
        let y = self.c[i].y;
        let m = &mut self.c[i];
        m.poser(Etat::Permute);
        m.x = vers;
        m.vx = 0.;
        m.vy = if y > 0. { 0.03 } else { 0. };
        self.ombres[i].x = de;
        self.ombres[i].poser(EtatOmbre::Rentre);
        self.regarder(i);
        self.faits.push(Fait::Permutation { par: i, de, vers })
    }
    /// L'ordre en cours, avec les durées de cette bête.
    pub fn ordre_en_cours(&self, i: usize) -> Ordre {
        let (b, o) = (&self.camps[i].bete, &self.ombres[i]);
        let mut k = match o.ordre {
            NomOrdre::Morsure => b.morsure,
            NomOrdre::Propre => b.propre,
            NomOrdre::Embuscade => b.embuscade,
        };
        // Une bête bien pourvue mord plus fort ; à trois crocs, elle fait les dégâts écrits dans les réglages.
        k.degats *= 0.1 + 0.3 * self.crocs[i];
        if o.grande {
            k.debut = k.debut * 2 / 3;
            k.degats *= 1.5;
            k.etourdi += 8
        }
        k
    }
    /// Fuir en arrière nourrit la bête de l'autre.
    pub(crate) fn fuir(&mut self, i: usize) {
        self.arracher(1 - i, self.reglage_crocs.fuite_saut, true)
    }
    /// Un poing passe là où se trouve l'ombre de `i`.
    pub(crate) fn blesser(&mut self, i: usize, x: f64, face: f64, y: f64, portee: f64) -> bool {
        let o = self.ombres[i];
        let d = (o.x - x) * face;
        if !o.dehors() || o.t < 6 || y > 1.2 || d < -0.1 || d > portee + 0.35 {
            return false;
        }
        self.gel = 5;
        self.gel_total = 5;
        let o = &mut self.ombres[i];
        o.coups += 1;
        self.faits.push(Fait::Blessure { par: 1 - i, x: self.ombres[i].x });
        if self.ombres[i].coups >= self.camps[i].bete.resistance {
            self.ombres[i].poser(EtatOmbre::Blessee);
            self.arracher(1 - i, self.reglage_crocs.blessure, true)
        }
        true
    }
    pub(crate) fn ombres_vivre(&mut self, cmd: [Commande; 2], actif: bool) {
        for i in if self.n % 2 == 0 { [0, 1] } else { [1, 0] } {
            let (m, a) = (self.c[i], self.c[1 - i]);
            let b = self.camps[i].bete;
            let r = self.portee_ombre(i);
            self.ombres[i].t += 1;
            let o = self.ombres[i];
            if !actif {
                if o.dehors() {
                    self.ombres[i].poser(EtatOmbre::Rentre)
                }
                if o.etat == EtatOmbre::Repos {
                    self.ombres[i].x = m.x
                }
                continue;
            }
            // Son combattant frappé : l'ombre qui n'a pas encore pris son élan rentre le protéger.
            let sonne = matches!(m.etat, Etat::Touche | Etat::Envol | Etat::Tenu) && m.t <= 1;
            match o.etat {
                EtatOmbre::Repos => self.ombres[i].x = m.x,
                EtatOmbre::Guet => {
                    if sonne || o.t >= b.guet {
                        self.ombres[i].poser(EtatOmbre::Rentre)
                    }
                }
                // Plus elle a de crocs, plus elle est impatiente de ressortir.
                EtatOmbre::Rentre if o.t as f64 >= b.repos as f64 * (1.75 - 0.25 * self.crocs[i]) => {
                    self.ombres[i].poser(EtatOmbre::Repos);
                    self.faits.push(Fait::Rentree(i))
                }
                EtatOmbre::Blessee if o.t >= b.blessee => {
                    self.ombres[i].poser(EtatOmbre::Repos);
                    self.faits.push(Fait::Rentree(i))
                }
                EtatOmbre::Ordre => {
                    let k = self.ordre_en_cours(i);
                    let recule = a.y > 0. && a.vx * (a.x - m.x) > 0. || a.etat == Etat::Bond;
                    let loin = r * k.portee * if o.ordre == NomOrdre::Propre && recule { self.reglage_crocs.chasse } else { 1. };
                    let mur = self.physique.mur;
                    if sonne && o.t < k.debut * 2 / 3 {
                        self.ombres[i].poser(EtatOmbre::Rentre);
                        continue;
                    }
                    let o = &mut self.ombres[i];
                    if o.ordre != NomOrdre::Embuscade {
                        if k.court {
                            // Elle part du corps et traverse le terrain pendant toutes ses images actives.
                            if o.t < k.debut {
                                o.x = m.x
                            } else if o.t < k.debut + k.actif && !o.touche {
                                o.x = (o.x + o.sens * loin / k.actif as f64).clamp(-mur, mur)
                            }
                        } else if o.t <= k.debut - 9 {
                            // Elle suit sa proie sur le mur, puis fixe l'endroit : un pas de côté suffit alors.
                            o.x = (m.x + o.sens * ((a.x - m.x) * o.sens).clamp(0.4, loin)).clamp(-mur, mur)
                        }
                    }
                    let o = *o;
                    if o.t >= k.debut + k.actif + k.retour {
                        self.ombres[i].poser(EtatOmbre::Rentre)
                    } else if !o.touche && o.t >= k.debut && o.t < k.debut + k.actif {
                        self.mordre(i, &k, &cmd[1 - i])
                    } else if !o.touche && o.t == k.debut + k.actif {
                        self.faits.push(Fait::Manquee { par: i, ordre: o.ordre, x: o.x })
                    }
                }
                _ => {}
            }
        }
        for e in &mut self.echos {
            e.reste -= 1
        }
        while let Some(k) = self.echos.iter().position(|e| e.reste <= 0) {
            let e = self.echos.swap_remove(k);
            self.resonner(e)
        }
    }
    fn mordre(&mut self, i: usize, k: &Ordre, cmd: &Commande) {
        let (p, j) = (self.physique, 1 - i);
        let (m, a, o) = (self.c[i], self.c[j], self.ombres[i]);
        if (a.x - o.x).abs() > k.largeur || a.y > k.plafond || self.phase != Phase::Combat {
            return;
        }
        if self.esquive(&a) {
            self.ombres[i].touche = true;
            self.recompenser(j, self.reglage_crocs.esquive);
            return self.faits.push(Fait::Esquive(j));
        }
        if !self.vulnerable(j) {
            return;
        }
        self.ombres[i].touche = true;
        if let Some(n) = a.coup
            && !a.encaisse
            && self.camps[j].coups[n].blinde.is_some_and(|[u, v]| a.t >= u && a.t <= v)
        {
            self.c[j].encaisse = true;
            return self.faits.push(Fait::Blindage(j));
        }
        let loin = if a.x == m.x { o.sens } else { signe(a.x - m.x) };
        // Elle ramène vers son combattant, ou repousse.
        let recul = if k.tire > 0. { (m.x + loin * k.tire - a.x).clamp(-3., 3.) } else { loin * k.recul };
        let bloque = self.pare(j, cmd, Hauteur::Milieu);
        let dire = |s: &mut Self, ko| s.faits.push(Fait::Morsure { par: i, ordre: o.ordre, x: o.x, y: a.y, bloque, ko });
        self.gel = self.gel.max(if bloque { k.gel / 2 } else { k.gel });
        self.gel_total = self.gel;
        self.c[j].recu = Some(NomCoup::Cross);
        self.c[j].age_recul = 0;
        if bloque {
            let juste = self.garde_juste(j);
            self.arracher(i, self.reglage_crocs.pression, false);
            let a = &mut self.c[j];
            a.poser(Etat::Bloque);
            a.garde = true;
            a.reste = if juste { k.bloque / 2 } else { k.bloque };
            a.recul = if k.tire > 0. { 0. } else { recul * 0.6 };
            if !juste {
                let perte = (k.degats * 0.1).round().min(a.vie - 1.).max(0.);
                a.vie -= perte;
                a.grise += perte
            }
            return dire(self, false);
        }
        let ko = self.blesser_corps(i, k.degats);
        let serie = self.c[i].combo;
        let a = &mut self.c[j];
        a.mordu += 1;
        let fini = a.mordu > self.camps[i].bete.par_serie || serie >= p.serie_max;
        if a.y > 0. || a.etat == Etat::Envol || k.lance != [0., 0.] || fini {
            let v = if a.etat == Etat::Envol { a.envols + 1 } else { 1 };
            a.poser(Etat::Envol);
            // Trop de morsures dans la même série : le corps échappe à tout jusqu'au sol.
            a.envols = if fini { p.envols } else { v };
            a.recul = 0.;
            a.ecrase = 0;
            a.y = a.y.max(0.02);
            let [vx, vy] = if k.lance == [0., 0.] { [0.02, 0.10] } else { k.lance };
            a.vy = vy * (1. - 0.09 * (v - 1) as f64).max(0.4);
            a.vx = if k.tire > 0. { -loin * 0.05 } else { loin * vx }
        } else {
            a.poser(Etat::Touche);
            let usure = (p.usure * (serie - 3).max(0) as f64).round() as i32;
            a.reste = (k.etourdi - usure).max(p.etourdi_mini);
            a.recul = recul
        }
        self.eteindre(j, None);
        dire(self, ko);
        if ko {
            self.gel = 18;
            self.gel_total = 18;
            if self.c[j].etat == Etat::Touche {
                self.c[j].poser(Etat::Ko)
            }
            self.finir(Some(i))
        }
    }
}
