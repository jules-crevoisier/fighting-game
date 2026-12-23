//! Un adversaire tenu par l'ordinateur.

use crate::{Bouton, Commande, Duel, Etat, Fait, Hauteur, NomCoup, Phase};

#[derive(Clone)]
pub struct Ordinateur {
    i: usize,
    /// 0 laisse vivre, 1 ne pardonne rien.
    pub niveau: f64,
    suite: Vec<(Commande, f64)>,
    repos: f64,
    graine: u64,
}
impl Ordinateur {
    pub fn nouveau(i: usize, niveau: f64) -> Self {
        Ordinateur { i, niveau, suite: Vec::with_capacity(8), repos: 30., graine: 7 }
    }
    fn hasard(&mut self) -> f64 {
        self.graine = self.graine * 16807 % 2147483647;
        self.graine as f64 / 2147483647.
    }
    fn prevoir(&mut self, l: &[(Commande, f64)]) {
        self.suite.clear();
        self.suite.extend_from_slice(l)
    }
    pub fn jouer(&mut self, d: &Duel) -> Commande {
        use Bouton::*;
        let r = Commande::default();
        let mut c = r;
        let (m, a, niv) = (&d.c[self.i], &d.c[1 - self.i], self.niveau);
        let dist = (a.x - m.x).abs();
        let (av, ar) = if a.x > m.x { (Droite, Gauche) } else { (Gauche, Droite) };
        if d.phase != Phase::Combat {
            return c;
        }
        // Garde : décidée au départ de chaque coup, tenue jusqu'au bout.
        for f in &d.faits {
            if let Fait::Elan { par, coup } = *f
                && par != self.i
                && dist < 2.4
                && self.hasard() < 0.22 + 0.6 * niv
            {
                let k = &d.camps[par].coups[coup];
                let mut g = r.avec(ar);
                g.bas = k.hauteur == Hauteur::Bas;
                self.prevoir(&[(g, (k.debut + k.actif + 10) as f64)])
            }
        }
        if let Some(&(x, n)) = self.suite.first() {
            if d.gel == 0 && d.plan == 0 {
                self.suite[0].1 = n - 1.
            }
            if n <= 1. {
                self.suite.remove(0);
            }
            return x;
        }
        if matches!(m.etat, Etat::Touche | Etat::Envol | Etat::Couche | Etat::Releve) {
            self.repos = 4. + self.hasard() * 20. * (1. - niv);
            return c;
        }
        // Une charge arrive : il se met en garde, la renvoie d'un coup, ou s'écarte.
        let art = d.camps[self.i].charges;
        let meche = d.reglage_charges.meche;
        let debout = m.y <= 0. && matches!(m.etat, Etat::Libre | Etat::Accroupi);
        if let Some(ch) = d.charges.iter().find(|k| k.cible == self.i).filter(|_| debout) {
            let l = (ch.x - m.x).abs();
            if l < 1.25 && (!ch.sol || ch.t > meche - 20) && self.hasard() < 0.15 + 0.6 * niv {
                if !ch.sol && self.hasard() < 0.25 * niv {
                    c.leger = true;
                    return c;
                }
                self.prevoir(&[(r.avec(ar), if ch.sol { 22. } else { 12. })]);
                return c;
            }
            if ch.sol && l < 1.1 && self.hasard() < 0.2 * niv {
                self.prevoir(&[(r.avec(Haut).avec(av), 3.), (r, 10.)]);
                return c;
            }
        }
        // Avec des charges : tenir l'autre à distance, et la faire sauter quand il est dessus.
        if art && debout {
            let k = d.charges.iter().find(|k| k.par == self.i);
            if k.is_some_and(|k| k.cible != self.i && k.sol && (k.x - a.x).abs() < 0.9) && self.hasard() < 0.04 + 0.14 * niv {
                c.special = true;
                return c;
            }
            if k.is_none() && dist > 1.5 && self.hasard() < 0.012 + 0.03 * niv {
                let mut x = r.avec(Special);
                x.mettre(av, dist > 2.7);
                x.mettre(ar, dist < 1.7);
                self.prevoir(&[(x, 2.), (r.avec(ar), 14.)]);
                return c;
            }
        }
        let en_coup = m.etat == Etat::Coup;
        // En l'air : il frappe si le corps est à portée, sinon il ressaute ou file vers lui.
        if m.y > 0. && (matches!(m.etat, Etat::Saut | Etat::DashAir) || en_coup && m.touche) {
            let e = a.y - m.y;
            let pres = dist < 1.35 && e < 1. && e > -1.3;
            let vole = a.etat == Etat::Envol;
            if d.gel > 0 || d.n % 5 != 0 {
                return c;
            }
            if vole || !en_coup {
                let h = self.hasard();
                if pres && h < 0.35 + 0.6 * niv {
                    if m.coup == Some(NomCoup::AirUppercut) || h < 0.12 {
                        c.special = true
                    } else if h < 0.75 {
                        c.leger = true
                    } else {
                        c.lourd = true
                    }
                } else if vole && a.y > 0.8 && h < 0.7 * niv {
                    if m.sauts > 0 {
                        c.haut = true
                    } else if m.dashs > 0 {
                        c.dash = true;
                        c.mettre(av, true)
                    }
                }
            }
            return c;
        }
        // Il monte chercher le corps qu'il vient de lancer.
        if en_coup && m.touche && m.coup == Some(NomCoup::Uppercut) && a.etat == Etat::Envol && d.gel > 0 {
            if self.hasard() < 0.08 + 0.3 * niv {
                c.haut = true
            }
            return c;
        }
        // Enchaîne quand son coup a touché.
        if en_coup && m.touche {
            if d.gel > 0 && self.hasard() < 0.05 + 0.26 * niv {
                if m.jauge >= d.physique.jauge && self.hasard() < 0.4 {
                    c.special = true;
                    c.bas = art
                } else if self.hasard() < 0.6 {
                    c.leger = true
                } else {
                    c.lourd = true;
                    c.bas = self.hasard() < 0.5
                }
            }
            return c;
        }
        if !matches!(m.etat, Etat::Libre | Etat::Accroupi) {
            return c;
        }
        // Attaque venue d'en haut : l'uppercut la contre.
        if a.y > 0.7 && a.etat != Etat::Envol && a.vy < 0. && dist < 1.3 && self.hasard() < 0.10 * niv {
            self.prevoir(&[(r.avec(Bas).avec(Lourd), 2.)]);
            return c;
        }
        self.repos -= 1.;
        if self.repos > 0. {
            if dist > 1.7 {
                c.mettre(av, true)
            } else if self.repos % 50. > 34. {
                c.mettre(ar, true)
            }
            return c;
        }
        let h = self.hasard();
        self.repos = 10. + self.hasard() * 55. * (1.15 - niv);
        let saute = r.avec(Haut).avec(av);
        let file = r.avec(Dash).avec(av);
        if dist > 2.3 {
            if h < 0.35 {
                self.prevoir(&[(file, 2.)])
            } else if h < 0.5 {
                self.prevoir(&[(saute, 3.), (r, 12.)])
            } else if h < 0.62 {
                self.prevoir(&[(r.avec(Bas), 2.), (saute, 3.), (r, 16.), (file, 2.), (r, 4.)])
            } else {
                self.prevoir(&[(r.avec(av), 18.)])
            }
        } else if dist > 1.35 {
            if h < 0.4 {
                self.prevoir(&[(r.avec(Lourd), 2.)])
            } else if h < 0.65 {
                self.prevoir(&[(r.avec(av), 8.), (r.avec(Leger), 2.)])
            } else if h < 0.8 {
                self.prevoir(&[(r.avec(av).avec(Lourd), 2.)])
            } else {
                self.prevoir(&[(r.avec(ar), 14.)])
            }
        } else {
            let x = if m.jauge >= d.physique.jauge && h < 0.12 {
                if art { r.avec(Bas).avec(Special) } else { r.avec(Special) }
            } else if h < 0.5 {
                r.avec(Leger)
            } else if h < 0.65 {
                r.avec(Bas).avec(Leger)
            } else if h < 0.78 {
                r.avec(Bas).avec(Lourd)
            } else if h < 0.9 {
                r.avec(Lourd)
            } else {
                r.avec(Dash).avec(ar)
            };
            self.prevoir(&[(x, 2.)])
        }
        c
    }
}
