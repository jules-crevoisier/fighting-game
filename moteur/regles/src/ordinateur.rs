//! Un adversaire tenu par l'ordinateur. Il voit avec retard, comme une personne, et ne lit jamais les touches de l'autre.

use crate::{Bouton, Combattant, Commande, Duel, Etat, EtatOmbre, Hauteur, NomCoup, NomOrdre, Ombre, Phase, Trait};
use Bouton::*;

/// Ce qu'il a vu à une image donnée.
#[derive(Clone, Copy)]
struct Vue {
    c: Combattant,
    o: Ombre,
}
/// Ce qu'il retient de l'autre, de 0 à 1 : à quelle fréquence il garde, saute, saisit, frappe en sortant de garde.
#[derive(Clone, Copy)]
struct Habitudes {
    garde: f64,
    saut: f64,
    prise: f64,
    presse: f64,
}
const VUES: usize = 40;

#[derive(Clone)]
pub struct Ordinateur {
    i: usize,
    /// 0 laisse vivre, 1 ne pardonne rien.
    pub niveau: f64,
    vues: Vec<Vue>,
    suite: Vec<(Commande, i32)>,
    repos: i32,
    graine: u64,
    /// Dernière menace déjà jugée, pour ne décider qu'une fois par coup.
    jugee: (i32, bool),
    serie: i32,
    route: u8,
    tete: Habitudes,
    avant: Etat,
}
impl Ordinateur {
    pub fn nouveau(i: usize, niveau: f64) -> Self {
        Self::avec_graine(i, niveau, 7 + i as u64)
    }
    pub fn avec_graine(i: usize, niveau: f64, graine: u64) -> Self {
        Ordinateur {
            i,
            niveau,
            vues: Vec::with_capacity(VUES),
            suite: Vec::with_capacity(8),
            repos: 20,
            graine: graine.wrapping_mul(0x9E3779B97F4A7C15) | 1,
            jugee: (-1, false),
            serie: 0,
            route: 0,
            tete: Habitudes { garde: 0.5, saut: 0.2, prise: 0.2, presse: 0.4 },
            avant: Etat::Libre,
        }
    }
    fn hasard(&mut self) -> f64 {
        self.graine ^= self.graine << 13;
        self.graine ^= self.graine >> 7;
        self.graine ^= self.graine << 17;
        (self.graine >> 11) as f64 / (1u64 << 53) as f64
    }
    fn chance(&mut self, p: f64) -> bool {
        self.hasard() < p
    }
    fn prevoir(&mut self, l: &[(Commande, i32)]) -> Commande {
        self.suite.clear();
        self.suite.extend_from_slice(l);
        self.suite.first().map_or(Commande::default(), |s| s.0)
    }
    /// Images entre ce qui arrive et ce qu'il en fait : de 28 pour un débutant à 13 pour un expert.
    pub fn reaction(&self) -> usize {
        (28. - 15. * self.niveau).round() as usize
    }
    fn retenir(&mut self, d: &Duel) {
        let a = d.c[1 - self.i];
        let m = d.c[self.i];
        if self.vues.len() == VUES {
            self.vues.remove(0);
        }
        self.vues.push(Vue { c: a, o: d.ombres[1 - self.i] });
        if a.etat != self.avant {
            let pres = (a.x - m.x).abs() < 1.8;
            let vers = |h: &mut f64, v: f64| *h += (v - *h) * 0.12;
            let t = &mut self.tete;
            match a.etat {
                Etat::Bloque => vers(&mut t.garde, 1.),
                Etat::Touche if pres => vers(&mut t.garde, 0.),
                Etat::Appel => vers(&mut t.saut, 1.),
                Etat::Prise => vers(&mut t.prise, 1.),
                Etat::Coup => {
                    vers(&mut t.saut, 0.);
                    vers(&mut t.prise, 0.);
                    if matches!(self.avant, Etat::Bloque | Etat::Releve) || self.avant == Etat::Libre && a.t < 8 {
                        vers(&mut t.presse, 1.)
                    }
                }
                _ => {}
            }
            if self.avant == Etat::Bloque && a.etat == Etat::Libre {
                vers(&mut self.tete.presse, 0.)
            }
            self.avant = a.etat
        }
    }

    pub fn jouer(&mut self, d: &Duel) -> Commande {
        let r = Commande::default();
        if d.phase != Phase::Combat {
            self.suite.clear();
            self.vues.clear();
            self.repos = 10;
            return r;
        }
        let fige = d.gel > 0 || d.plan > 0;
        if !fige {
            self.retenir(d)
        }
        let niv = self.niveau;
        let m = d.c[self.i];
        let vu = {
            let n = self.vues.len();
            if n == 0 {
                return r;
            }
            self.vues[n.saturating_sub(1 + self.reaction())]
        };
        let a = d.c[1 - self.i];
        // La distance, elle, se sent tout de suite : les corps ne se téléportent pas.
        let dist = (a.x - m.x).abs();
        let (av, ar) = if a.x > m.x { (Droite, Gauche) } else { (Gauche, Droite) };
        let garde = |bas: bool| {
            let mut g = r.avec(ar);
            g.bas = bas;
            g
        };

        // Son coup a touché : il enchaîne, au rythme qu'il sait tenir.
        if m.etat == Etat::Coup && m.touche {
            return self.enchainer(d, &m, &a, fige, av);
        }
        if m.combo == 0 {
            self.serie = 0
        }
        if fige {
            return self.suite.first().map_or(r, |s| s.0);
        }

        // Frappé : il peut payer deux crocs pour sortir. Il le décide une fois par coup reçu.
        if matches!(m.etat, Etat::Touche | Etat::Envol) {
            self.suite.clear();
            self.repos = 3 + (self.hasard() * 16. * (1. - niv)) as i32;
            let l = d.c[1 - self.i].combo;
            if m.t == 4 && l >= 2 && d.ombres[self.i].chez_elle() && d.a_crocs(self.i, d.reglage_crocs.rupture) {
                let peur = if m.vie < 400. { 0.4 } else { 0.18 };
                if self.chance(peur * (0.3 + niv)) {
                    return r.avec(Lourd).avec(Special);
                }
            }
            if m.etat == Etat::Envol && m.t > 30 && m.t % 4 == 0 && self.chance(niv * 0.5) {
                return r.avec(Haut);
            }
            return if m.t % 3 == 0 { garde(true) } else { garde(false) };
        }
        if m.etat == Etat::Tenu {
            // S'échapper demande de l'avoir senti venir.
            if m.t == 2 {
                let p = (0.08 + 0.3 * niv + 0.5 * self.tete.prise * niv).min(0.7);
                if self.chance(p) {
                    return r.avec(Leger).avec(Lourd);
                }
            }
            return r;
        }
        if matches!(m.etat, Etat::Couche | Etat::Releve) {
            if m.t == 1 {
                let h = self.hasard();
                self.route = if h < 0.25 { 1 } else if h < 0.5 { 2 } else { 0 };
                self.suite.clear()
            }
            if m.etat == Etat::Releve && m.t >= d.physique.releve - 3 && dist < 1.4 && self.route != 9 {
                self.route = 9;
                if d.a_crocs(self.i, 2.) && d.ombres[self.i].chez_elle() && self.chance(0.05 + 0.1 * niv) {
                    return self.prevoir(&[(r.avec(Lourd).avec(Special), 3)]);
                }
                if self.chance(0.4 + 0.5 * niv) {
                    let bas = self.chance(0.6);
                    return self.prevoir(&[(garde(bas), 14)]);
                }
            }
            return match self.route {
                1 => r.avec(ar),
                2 => r.avec(av),
                _ => r,
            };
        }

        // En garde : tenir, et choisir la hauteur.
        if m.etat == Etat::Bloque {
            if m.t == 1 {
                self.suite.clear();
                if d.ombres[self.i].chez_elle() && d.a_crocs(self.i, 1.) && dist < 1.3 && self.chance(0.02 + 0.07 * niv) {
                    return r.avec(Lourd).avec(Special);
                }
            }
            let haut = vu.c.etat == Etat::Coup && self.hauteur(d, &vu.c) == Some(Hauteur::Haut);
            // Garde juste : il relâche puis reprend la direction au dernier moment.
            if niv > 0.55 && m.reste < 4 && self.chance(0.05 * niv) {
                return self.prevoir(&[(r, 1), (garde(!haut), 12)]);
            }
            self.repos = (self.repos).min(2);
            return garde(!haut);
        }

        // Ce qu'il avait prévu, tant que rien ne presse.
        let menace = self.menace(d, &vu, dist);
        if menace && !(m.etat == Etat::Coup) {
            if let Some(c) = self.parer(d, &vu, &m, dist, av, ar) {
                return c;
            }
        }
        if let Some(s) = self.suite.first_mut() {
            let c = s.0;
            s.1 -= 1;
            if s.1 <= 0 {
                self.suite.remove(0);
            }
            return c;
        }
        if m.y > 0. {
            return self.voler(d, &m, &a, dist, av);
        }
        if m.etat == Etat::Esquive {
            // Il ne contre que s'il a vu l'autre frapper.
            if m.t >= d.physique.esquive_coupe - 2 && dist < 1.4 && self.chance(0.12 + 0.35 * niv) {
                let b = if self.chance(0.5) { Leger } else { Lourd };
                return r.avec(b);
            }
            return r;
        }
        // Son ombre est en embuscade : il la lâche quand l'autre est dessus.
        let o = d.ombres[self.i];
        if o.etat == EtatOmbre::Guet && o.t > 18 {
            let e = (vu.c.x + vu.c.vx * self.reaction() as f64 - o.x).abs();
            if e < d.camps[self.i].bete.embuscade.largeur && vu.c.y < 0.8 && self.chance(0.10 + 0.25 * niv) {
                return self.prevoir(&[(r.avec(Special), 2), (r, 2)]);
            }
        }
        // La bête de l'autre est restée sous son poing : elle rentre, ou elle guette couchée.
        let (b, e) = (vu.o, (vu.o.x - m.x) * m.face);
        let k = d.ordre_en_cours(1 - self.i);
        let la = match b.etat {
            EtatOmbre::Ordre => b.t + self.reaction() as i32 + 4 < k.debut + k.actif + k.retour,
            EtatOmbre::Guet => true,
            _ => false,
        };
        if la && m.etat != Etat::Course && e > -0.1 && e < d.portees(self.i)[NomCoup::Cross as usize] + 0.3 && self.chance(0.05 + 0.4 * niv) {
            return self.prevoir(&[(r.avec(Leger), 2)]);
        }
        // L'autre a manqué son coup ou s'est fait bloquer : il punit s'il l'a vu à temps.
        if matches!(m.etat, Etat::Libre | Etat::Accroupi | Etat::Course) && self.punir(d, &vu, dist) && self.chance(0.06 + 0.5 * niv * niv) {
            let x = if dist < d.portees(self.i)[NomCoup::Jab as usize] + 0.3 {
                if self.chance(0.6) { r.avec(Leger) } else { r.avec(Bas).avec(Lourd) }
            } else {
                r.avec(Lourd)
            };
            return self.prevoir(&[(x, 2)]);
        }
        // Une attaque qui vient d'en haut.
        if vu.c.etat == Etat::Saut && vu.c.vy < 0.03 && a.y > 0.5 && dist < 1.5 && m.etat == Etat::Libre && self.chance(0.02 + 0.22 * niv) {
            return if self.chance(0.75) {
                self.prevoir(&[(r.avec(Bas).avec(Lourd), 2)])
            } else {
                self.prevoir(&[(r.avec(Dash).avec(av), 2)])
            };
        }
        if m.etat == Etat::Course && dist < 1.3 {
            return self.presser(d, &m, &a, av, ar);
        }
        if !matches!(m.etat, Etat::Libre | Etat::Accroupi | Etat::Course) {
            return r;
        }
        self.repos -= 1;
        if self.repos > 0 {
            // Il occupe le terrain : un pas en avant, un pas en arrière, rarement immobile.
            let u = (d.n / 14 + self.i as i32 * 3) % 5;
            return if dist > 2.2 {
                r.avec(av)
            } else if u < 2 {
                r.avec(av)
            } else if u == 2 {
                r
            } else {
                garde(false)
            };
        }
        self.repos = 4 + (self.hasard() * (46. - 38. * niv)) as i32;
        if dist > 1.45 { self.approcher(d, &m, dist, av, ar) } else { self.presser(d, &m, &a, av, ar) }
    }

    fn hauteur(&self, d: &Duel, a: &Combattant) -> Option<Hauteur> {
        a.coup.map(|n| d.camps[1 - self.i].coups[n].hauteur)
    }
    /// Un coup ou une bête arrive, d'après ce qu'il a vu.
    fn menace(&self, d: &Duel, v: &Vue, dist: f64) -> bool {
        let coup = v.c.etat == Etat::Coup
            && !v.c.touche
            && v.c.coup.is_some_and(|n| {
                let k = &d.camps[1 - self.i].coups[n];
                v.c.t < k.debut + k.actif && dist < d.portees(1 - self.i)[n as usize] + k.avance + 0.5
            });
        let (o, m) = (v.o, d.c[self.i]);
        let bete = o.etat == EtatOmbre::Ordre && !o.touche && ((o.x - m.x).abs() < 1.2 || o.ordre == NomOrdre::Propre && dist < 3.5);
        coup || bete || matches!(v.c.etat, Etat::Dash | Etat::Course) && dist < 1.6
    }
    /// Répond à une menace, une seule fois pour chacune.
    fn parer(&mut self, d: &Duel, v: &Vue, m: &Combattant, dist: f64, av: Bouton, ar: Bouton) -> Option<Commande> {
        let niv = self.niveau;
        let r = Commande::default();
        let id = (v.c.t + v.o.t * 7 + v.c.coup.map_or(0, |c| c as i32 + 1) * 1000) - (d.n - 1);
        let bete = v.o.etat == EtatOmbre::Ordre;
        if self.jugee.0 == id && self.jugee.1 == bete {
            return None;
        }
        self.jugee = (id, bete);
        if m.y > 0. {
            return self.chance(0.5 * niv).then(|| r.avec(ar));
        }
        // Son ombre est déjà de l'autre côté : lui céder la place vaut toutes les gardes.
        let o = d.ombres[self.i];
        if o.dehors() && (o.x - m.x).abs() > 1. && d.a_crocs(self.i, 1.) && self.chance(0.35 * niv) {
            return Some(self.prevoir(&[(r.avec(Bas).avec(Special), 2), (r, 6), (r.avec(Leger), 2)]));
        }
        let h = self.hasard();
        // La bête de l'autre est à portée de poing : la blesser rapporte un croc.
        if bete && (v.o.x - m.x).abs() < 1.0 && (v.o.x - m.x) * m.face > 0. && h < 0.12 + 0.25 * niv {
            return Some(self.prevoir(&[(r.avec(Leger), 2)]));
        }
        if h < 0.30 + 0.62 * niv {
            let k = v.c.coup.filter(|_| v.c.etat == Etat::Coup).map(|n| d.camps[1 - self.i].coups[n].clone());
            // Il ne devine la hauteur que s'il a eu le temps de reconnaître le coup.
            let bas = match k {
                Some(k) if k.hauteur == Hauteur::Haut => !self.chance(0.35 + 0.6 * niv),
                Some(k) if k.hauteur == Hauteur::Bas => self.chance(0.4 + 0.5 * niv),
                _ => self.chance(0.55),
            };
            let x = self.hasard();
            if x < 0.10 + 0.12 * niv && dist < 2. {
                return Some(self.prevoir(&[(r.avec(Bas).avec(Dash), 2), (r, 8)]));
            }
            if x < 0.26 && d.camps[self.i].bete.genie == Trait::Riposteur && dist < 1.8 {
                return Some(self.prevoir(&[(r.avec(Bas).avec(Dash), 2), (r, 8)]));
            }
            if bete && x > 0.88 {
                return Some(self.prevoir(&[(r.avec(Haut).avec(av), 3), (r, 8)]));
            }
            let mut g = r.avec(ar);
            g.bas = bas;
            return Some(self.prevoir(&[(g, if bete { 24 } else { 16 })]));
        }
        None
    }
    fn punir(&self, d: &Duel, v: &Vue, dist: f64) -> bool {
        let Some(n) = v.c.coup.filter(|_| v.c.etat == Etat::Coup) else { return v.c.etat == Etat::Prise && v.c.t > 9 && dist < 1.4 };
        let k = &d.camps[1 - self.i].coups[n];
        let bloque = d.c[1 - self.i].touche;
        v.c.t >= k.debut && k.retour >= if bloque { 16 } else { 12 } && dist < 1.6 && d.c[1 - self.i].etat == Etat::Coup
    }

    /// De loin : avancer, envoyer l'ombre, tendre un piège, ou attendre.
    fn approcher(&mut self, d: &Duel, m: &Combattant, dist: f64, av: Bouton, ar: Bouton) -> Commande {
        let r = Commande::default();
        let i = self.i;
        let niv = self.niveau;
        let portee = d.portee_ombre(i);
        let prete = d.ombres[i].chez_elle() && d.a_crocs(i, 1.) && m.shift == 0;
        let b = &d.camps[i].bete;
        let riposteur = b.genie == Trait::Riposteur;
        // [ordre, valeur] : la bête attire d'autant plus qu'elle porte loin et que l'autre avance.
        let l = [
            (0, 0.9),                                                                                      // marcher
            (1, if riposteur { 0.5 } else { 1.1 }),                                                        // foncer
            (2, 0.35 + 0.3 * self.tete.presse),                                                            // sauter
            (3, 0.25),                                                                                     // grand saut
            (4, if prete && dist < portee * b.morsure.portee + 0.3 { 0.5 + 0.3 * d.crocs[i] } else { 0. }),                   // mordre
            (5, if prete && dist < portee * b.propre.portee + 0.4 { 0.5 + 0.3 * d.crocs[i] } else { 0. }),                    // ordre propre
            (6, if prete { if riposteur { 0.55 } else { 0.3 } } else { 0. }),                              // embuscade
            (7, if dist < 2.3 { 0.7 } else { 0. }),                                                        // coup de pied qui avance
            (8, if d.ombres[i].dehors() && d.a_crocs(i, 1.5) { 2.2 * niv } else { 0. }),                   // permuter
            (9, if m.shift > 0 { 0. } else { 0.25 }),                                                      // reculer
            (10, if d.ombres[i].dehors() { 1.4 * niv } else { 0. }),                                       // suivre sa bête
            (11, if dist < 2.4 && d.a_crocs(i, 1.) && d.ombres[i].chez_elle() { 0.12 + 0.15 * self.tete.presse } else { 0. }), // assaut
        ];
        let file = r.avec(Dash).avec(av);
        let court = {
            let mut c = r.avec(av);
            c.dash = true;
            c
        };
        match self.tirer(&l) {
            0 => self.prevoir(&[(r.avec(av), 14)]),
            1 | 10 => self.prevoir(&[(file, 2), (court, ((dist - 1.2) / 0.085).clamp(4., 26.) as i32)]),
            2 => self.prevoir(&[(r.avec(Haut).avec(av), 3), (r.avec(av), 10)]),
            3 => self.prevoir(&[(r.avec(Bas), 2), (r.avec(Haut).avec(av), 3), (r, 14)]),
            4 => self.prevoir(&[(r.avec(Special), 2), (r.avec(av), 10)]),
            5 => self.prevoir(&[(r.avec(av).avec(Special), 2), (r.avec(av), 12)]),
            6 => self.prevoir(&[(r.avec(Bas).avec(Special), 2), (r, 6)]),
            7 => self.prevoir(&[(r.avec(Lourd), 2)]),
            8 => self.prevoir(&[(r.avec(Bas).avec(Special), 2), (r, 8), (r.avec(Leger), 2)]),
            11 => self.prevoir(&[(r.avec(Lourd).avec(Special), 3)]),
            _ => self.prevoir(&[(r.avec(ar), 14)]),
        }
    }
    /// De près : ouvrir la garde, ou s'en méfier.
    fn presser(&mut self, d: &Duel, m: &Combattant, a: &Combattant, av: Bouton, ar: Bouton) -> Commande {
        let r = Commande::default();
        let i = self.i;
        let niv = self.niveau;
        let t = self.tete;
        let prete = d.ombres[i].chez_elle() && d.a_crocs(i, 1.) && m.shift == 0;
        // Un expert joue contre les habitudes de l'autre ; un débutant joue au hasard.
        let lu = |v: f64| 1. + (v - 0.4) * 2. * niv;
        let vie = m.vie < 420. || a.vie < 450.;
        let l = [
            (0, 1.5),                                                        // série légère
            (1, 0.8 * lu(t.garde)),                                          // petit coup bas
            (2, 0.55 * lu(t.garde)),                                         // plongeant
            (3, 0.8 * lu(t.garde)),                                          // prise
            (4, 0.5),                                                        // coup de pied
            (5, 0.35 * lu(t.prise + t.presse)),                              // uppercut
            (6, 0.35 * lu(t.presse)),                                        // esquive
            (7, 0.4 * lu(t.presse)),                                         // garder
            (8, if prete { 0.3 + 0.2 * d.crocs[i] } else { 0. }),                               // mordre et avancer
            (9, 0.25 * lu(t.prise)),                                         // reculer
            (10, if d.a_crocs(i, 1.) && prete { 0.18 * lu(t.presse) } else { 0. }), // assaut
            (11, if m.shift == 0 && d.a_crocs(i, 3.) && prete { if vie { 0.5 } else { 0.08 } } else { 0. }), // SHIFT
            (12, 0.15 * lu(t.prise)),                                        // sauter
        ];
        let g = |bas: bool| {
            let mut g = r.avec(ar);
            g.bas = bas;
            g
        };
        match self.tirer(&l) {
            0 => self.prevoir(&[(r.avec(Leger), 2)]),
            1 => self.prevoir(&[(r.avec(Bas).avec(Leger), 2)]),
            2 => self.prevoir(&[(r.avec(av).avec(Lourd), 2)]),
            3 => {
                let dos = self.chance(0.35 + 0.4 * (a.x.abs() < m.x.abs()) as i32 as f64);
                self.prevoir(&[(r.avec(if dos { ar } else { av }).avec(Leger).avec(Lourd), 2)])
            }
            4 => {
                let n = if d.camps[i].coups[NomCoup::Kick].tenue > 0 && self.chance(0.4) { 24 } else { 2 };
                self.prevoir(&[(r.avec(Lourd), n)])
            }
            5 => self.prevoir(&[(r.avec(Bas).avec(Lourd), 2)]),
            6 => self.prevoir(&[(r.avec(Bas).avec(Dash), 2), (r, 8)]),
            7 => {
                let bas = self.chance(0.6);
                self.prevoir(&[(g(bas), 16)])
            }
            8 => self.prevoir(&[(r.avec(Special), 2), (g(true), 6), (r.avec(Leger), 2)]),
            9 => self.prevoir(&[(r.avec(Dash).avec(ar), 2)]),
            10 => self.prevoir(&[(r.avec(Lourd).avec(Special), 3)]),
            11 => self.prevoir(&[(r.avec(Leger).avec(Special), 3), (r.avec(Leger), 2)]),
            _ => self.prevoir(&[(r.avec(Haut).avec(av), 3)]),
        }
    }
    fn tirer(&mut self, l: &[(u8, f64)]) -> u8 {
        let total: f64 = l.iter().map(|x| x.1.max(0.)).sum();
        let mut h = self.hasard() * total;
        for (k, p) in l {
            h -= p.max(0.);
            if h <= 0. {
                return *k;
            }
        }
        l[0].0
    }
    /// En l'air : frapper s'il y a quelqu'un, sinon se replacer.
    fn voler(&mut self, d: &Duel, m: &Combattant, a: &Combattant, dist: f64, av: Bouton) -> Commande {
        let r = Commande::default();
        let niv = self.niveau;
        let e = a.y - m.y;
        let vole = a.etat == Etat::Envol;
        if d.n % 4 != 0 {
            return r;
        }
        let h = self.hasard();
        if dist < 1.35 && e < 1. && e > -1.3 && h < 0.25 + 0.6 * niv {
            // Un coup aérien se donne en descendant, pour que la suite au sol enchaîne.
            if vole || m.vy < 0.02 {
                return if h < 0.45 { r.avec(Leger) } else { r.avec(Lourd) };
            }
        } else if vole && a.y > 0.8 && h < 0.7 * niv {
            return if m.sauts > 0 { r.avec(Haut) } else { r.avec(Dash).avec(av) };
        } else if dist > 1.8 && m.dashs > 0 && h < 0.10 {
            return r.avec(Dash).avec(av);
        }
        r
    }
    /// Un coup a touché ou a été bloqué : la suite dépend de ce qu'il sait faire et de ce que ça coûte.
    fn enchainer(&mut self, d: &Duel, m: &Combattant, a: &Combattant, fige: bool, av: Bouton) -> Commande {
        let r = Commande::default();
        let niv = self.niveau;
        let i = self.i;
        let n = m.coup.unwrap();
        let bloque = a.etat == Etat::Bloque;
        if d.gel == d.gel_total && fige {
            self.serie += 1;
            self.suite.clear();
            let h = self.hasard();
            // 0 : s'arrête. 1 : série légère. 2 : lourde. 3 : lance et poursuit. 4 : ombre puis suite. 5 : SHIFT ou volte.
            let sait = 0.35 + 0.6 * niv;
            self.route = if bloque {
                if h < 0.30 { 0 } else if h < 0.62 { 1 } else if h < 0.72 { 6 } else if h < 0.86 { 4 } else { 5 }
            } else if h > sait {
                if self.chance(0.6) { 1 } else { 0 }
            } else if h < 0.30 * sait {
                1
            } else if h < 0.62 * sait {
                3
            } else if h < 0.9 * sait {
                4
            } else {
                5
            };
            // Une ouverture nette et trois crocs : le moment de lâcher la bête. Une fois lâchée, la curée la conclut.
            let peut = m.y <= 0. && m.shift == 0 && d.a_crocs(i, 3.) && d.ombres[i].chez_elle() && !bloque;
            if peut && m.combo >= 2 && self.chance(0.1 + 0.3 * niv) || m.shift > 0 && m.shift < 70 && m.y <= 0. {
                self.route = 7
            }
        }
        if !fige {
            return r;
        }
        // Il presse pendant l'arrêt : au bon moment s'il est bon, n'importe quand sinon.
        let depuis = d.gel_total - d.gel;
        let quand = if niv > 0.4 { d.physique.juste_debut + (self.serie + d.n / 60) % 3 - 1 } else { 1 + d.n % 3 };
        if depuis != quand && depuis != quand + 1 {
            return r;
        }
        let prete = d.ombres[i].chez_elle() && d.a_crocs(i, 1.) && m.shift == 0;
        let vole = a.etat == Etat::Envol;
        use NomCoup::*;
        match self.route {
            0 => r,
            6 => {
                // Il s'arrête net et saisit : la garde n'y peut rien.
                self.prevoir(&[(r, 10), (r.avec(av).avec(Leger).avec(Lourd), 2)]);
                r
            }
            4 if prete => {
                self.route = 1;
                self.prevoir(&[(r.avec(Special), 3), (r, 1)]);
                if m.y > 0. { r.avec(Special) } else { r.avec(Special).avec(av) }
            }
            7 => {
                self.prevoir(&[(r.avec(Leger).avec(Special), 3), (r, 1), (r.avec(Leger), 2)]);
                r.avec(Leger).avec(Special)
            }
            5 if d.a_crocs(i, 2.) && prete && matches!(n, Hook | Cross | Kick) && niv > 0.3 => {
                self.prevoir(&[(r.avec(Dash).avec(av), 2), (r, 2), (r.avec(Leger), 2)]);
                r.avec(Dash).avec(av)
            }
            _ if m.y > 0. => match n {
                AirPunch => r.avec(Lourd),
                AirKick if m.sauts > 0 && self.serie < 5 => r.avec(Haut),
                AirUppercut => r.avec(Lourd),
                _ => r.avec(Leger),
            },
            3 => match n {
                Uppercut if vole => r.avec(Haut),
                Jab | PetitBas | Cross | ContreLeger => r.avec(Leger),
                Kick if vole => r.avec(Haut),
                Percee | Assaut => r.avec(Dash).avec(av),
                _ => r.avec(Bas).avec(Lourd),
            },
            _ => match n {
                PetitBas if self.serie < 3 => r.avec(Bas).avec(Leger),
                Sweep | Uppercut => r.avec(Special),
                Plongeant | ContreLourd => r.avec(Leger),
                _ => r.avec(Leger),
            },
        }
    }
}
