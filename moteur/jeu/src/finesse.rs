//! Tient la cadence toute seule : quand la carte graphique n'a plus le temps, le combat et les corps des menus sont dessinés un peu moins fins ;
//! dès qu'elle respire, ils retrouvent leur finesse. Les textes gardent toujours la définition de l'écran.

/// Parts de la définition demandée, de la plus fine à la plus légère.
const CRANS: [f32; 5] = [1., 0.85, 0.72, 0.6, 0.5];
/// Images regardées avant de juger.
const FENETRE: usize = 45;
/// Au-delà de 120 images par seconde, la finesse compte plus que la cadence.
const PLUS_COURTE: f32 = 1000. / 120.;

pub struct Finesse {
    cran: usize,
    temps: Vec<f32>,
    /// Secondes de calme, et ce qu'il en faut avant de remonter : doublé à chaque remontée ratée.
    calme: f32,
    /// Secondes regardées depuis le dernier jugement.
    vu: f32,
    attente: f32,
    /// Secondes depuis la dernière remontée.
    montee: f32,
}
impl Finesse {
    pub fn nouvelle() -> Self {
        Finesse { cran: 0, temps: Vec::with_capacity(FENETRE), calme: 0., vu: 0., attente: 5., montee: f32::MAX }
    }
    pub fn part(&self) -> f32 {
        CRANS[self.cran]
    }
    /// Une image vient d'être montrée. `carte` : temps de la carte en ms, 0 si elle ne sait pas le dire ; `dt` et `periode` en ms.
    pub fn image(&mut self, carte: f32, dt: f32, periode: f32) {
        // Un arrêt (fenêtre déplacée, chargement) ne dit rien de la carte.
        if dt > 1500. {
            self.vu = 0.;
            return self.temps.clear();
        }
        self.montee += dt / 1000.;
        self.temps.push(if carte > 0. { carte } else { dt });
        self.vu += dt / 1000.;
        // Une carte à la peine montre peu d'images : on n'attend pas dix secondes pour la soulager.
        if self.temps.len() < FENETRE && (self.vu < 1.5 || self.temps.len() < 5) {
            return;
        }
        self.temps.sort_by(f32::total_cmp);
        let milieu = self.temps[self.temps.len() / 2];
        let duree = std::mem::take(&mut self.vu);
        self.temps.clear();
        let cible = periode.max(PLUS_COURTE);
        // Sans mesure de la carte, seule une image manquée se voit : le temps saute alors d'une période entière.
        let (trop, large) = if carte > 0. {
            let plus = if self.cran > 0 { (CRANS[self.cran - 1] / CRANS[self.cran]).powi(2) } else { 1. };
            (milieu > cible * 0.88, milieu * plus < cible * 0.7)
        } else {
            (milieu > cible * 1.3, milieu < cible * 1.1)
        };
        if trop {
            if self.montee < 3. {
                self.attente = (self.attente * 2.).min(320.)
            }
            self.calme = 0.;
            self.montee = f32::MAX;
            self.cran = (self.cran + 1).min(CRANS.len() - 1)
        } else if large && self.cran > 0 {
            self.calme += duree;
            if self.calme >= self.attente {
                self.calme = 0.;
                self.montee = 0.;
                self.cran -= 1
            }
        } else {
            self.calme = 0.
        }
    }
}

#[cfg(test)]
mod essais {
    use super::*;
    /// Une carte qui met `plein` ms à la définition entière, dont un quart ne dépend pas de la finesse. Rend le nombre de changements.
    fn jouer(f: &mut Finesse, plein: f32, secondes: f32, dit: bool) -> usize {
        let (p, mut n, mut avant) = (1000. / 60., 0, f.part());
        let mut t = 0.;
        while t < secondes * 1000. {
            let c = plein * (0.25 + 0.75 * f.part() * f.part());
            let dt = (c / p).ceil().max(1.) * p;
            t += dt;
            f.image(if dit { c } else { 0. }, dt, p);
            if f.part() != avant { n += 1; avant = f.part() }
        }
        n
    }
    #[test]
    fn une_carte_rapide_garde_toute_la_finesse() {
        let mut f = Finesse::nouvelle();
        assert_eq!(jouer(&mut f, 9., 60., true), 0);
        assert_eq!(f.part(), 1.)
    }
    #[test]
    fn une_carte_lente_retrouve_la_cadence_vite() {
        for dit in [true, false] {
            let mut f = Finesse::nouvelle();
            jouer(&mut f, 24., 5., dit);
            assert!(24. * (0.25 + 0.75 * f.part() * f.part()) < 1000. / 60., "{dit} {}", f.part());
        }
    }
    #[test]
    fn une_carte_a_la_peine_est_soulagee_vite() {
        let mut f = Finesse::nouvelle();
        jouer(&mut f, 300., 10., true);
        assert_eq!(f.part(), CRANS[4])
    }
    #[test]
    fn elle_remonte_quand_la_charge_retombe() {
        let mut f = Finesse::nouvelle();
        jouer(&mut f, 24., 5., true);
        jouer(&mut f, 8., 40., true);
        assert_eq!(f.part(), 1.)
    }
    #[test]
    fn elle_ne_fait_pas_le_yoyo() {
        for dit in [true, false] {
            let mut f = Finesse::nouvelle();
            assert!(jouer(&mut f, 19., 600., dit) < 20, "{dit}")
        }
    }
}
