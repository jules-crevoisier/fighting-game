//! Barres de vie, jauges, séries et annonces.

use glam::Vec4;
use moteur::scene::Scene;
use moteur::ui::{Police, Style, Ui, teinte};
use regles::{Duel, Phase};

const ENCRE: u32 = 0x150c26;
const CREME: u32 = 0xfff1d6;

#[derive(Clone, Copy)]
pub struct Barres {
    /// Part de vie qui vient d'être perdue, encore visible en rouge.
    perte: [f32; 2],
    serie: [i32; 2],
    degats: [i32; 2],
    /// Image où la série a changé, et dernière où elle était en cours.
    change: [i32; 2],
    vue: [i32; 2],
}
impl Barres {
    pub fn nouvelles() -> Self {
        Barres { perte: [1.; 2], serie: [0; 2], degats: [0; 2], change: [-99; 2], vue: [-999; 2] }
    }
    /// À chaque image du combat.
    pub fn tic(&mut self, d: &Duel, n: i32) {
        for i in 0..2 {
            let v = (d.c[i].vie / d.physique.vie) as f32;
            if d.c[1 - i].combo == 0 {
                self.perte[i] -= 0.012
            }
            self.perte[i] = self.perte[i].max(v);
            let c = &d.c[i];
            if c.combo > 1 {
                if c.combo != self.serie[i] {
                    self.change[i] = n;
                    self.serie[i] = c.combo
                }
                self.degats[i] = c.degats_combo as i32;
                self.vue[i] = n
            }
        }
    }
    /// `n` : horloge du combat, en images, qui avance entre deux images aussi.
    pub fn dessiner(&self, s: &Scene, ui: &mut Ui, n: f32) {
        let d = &s.duel;
        if d.plan <= 0 && d.phase != Phase::Fini {
            for i in 0..2 {
                self.camp(d, i, s, ui, n)
            }
            if !d.entrainement {
                let (l, u) = (ui.ecran[0], ui.u());
                let st = Style { cale: 0.5, ..Style::nouveau(Police::Titre, 5.4 * u, 0xfff6e6) };
                ui.texte(&(d.temps as f32 / 60.).ceil().to_string(), l / 2., 1.9 * u, &st)
            }
        }
        if let Some(a) = &s.annonce {
            let (t, u) = (((n - a.n as f32) / 13.).clamp(0., 1.), ui.u());
            let t = 1. - (1. - t).powi(3);
            let st = Style { cale: 0.5, ..Style::nouveau(Police::Titre, 11. * u * (1.7 - 0.7 * t), 0xfff6e6) };
            ui.texte(&a.texte, ui.ecran[0] / 2., ui.ecran[1] * 0.23 - st.taille * 0.36 + 4. * u, &st)
        }
    }
    fn camp(&self, d: &Duel, i: usize, s: &Scene, ui: &mut Ui, n: f32) {
        let ([l, h], u) = (ui.ecran, ui.u());
        let c = &d.c[i];
        let g = i == 0;
        // Place un rectangle compté depuis le bord du camp.
        let cote = |x: f32, w: f32| if g { x } else { l - x - w };
        let pente = if g { 0.445 } else { -0.445 };
        let (blanc, encre) = (teinte(CREME), teinte(ENCRE));
        let plat = |ui: &mut Ui, x: f32, y: f32, w: f32, h: f32, a: Vec4, b: Vec4| ui.aplat([cote(x, w), y, w, h], pente, a, b, 0.42);

        let (x, y, w, e) = (l * 0.024, 2.2 * u, l * 0.41, 2.5 * u);
        for (m, c) in [(0.42 * u, blanc), (0.28 * u, encre)] {
            plat(ui, x - m, y - m, w + 2. * m, e + 2. * m, c, c)
        }
        // La vie se vide vers le bord de l'écran, comme une jauge qui recule.
        let v = (c.vie / d.physique.vie) as f32;
        let bas = |k: f32| (x + w * (1. - k), w * k);
        let rouge = teinte(0xe8374a);
        let (xp, wp) = bas(self.perte[i]);
        plat(ui, xp, y, wp, e, rouge, rouge);
        let (haut, plein) = if v < 0.25 { (0xff9a5a, 0xff5a3c) } else { (0xffe37a, 0xffb52e) };
        let (xv, wv) = bas(v);
        plat(ui, xv, y, wv, e, teinte(haut), teinte(plein));
        let st = Style { cale: if g { 0. } else { 1. }, ..Style::nouveau(Police::Titre, 2.5 * u, 0xfff6e6) };
        let p = s.personnage(i);
        let nom = if s.double(i) { &p.fiche.double } else { &p.fiche.nom };
        let bord = |x: f32| if g { x } else { l - x };
        ui.texte(nom, bord(x + 0.6 * u), y + e + 1.1 * u, &st);
        for k in 0..d.physique.manches {
            let (lx, ly) = (bord(x + w - (1.3 + 2.1 * k as f32) * u), y + e + 1.9 * u);
            ui.losange(lx, ly, 1.25 * u, blanc);
            ui.losange(lx, ly, 0.92 * u, if k < c.manches { teinte(0xffb52e) } else { encre })
        }
        // Jauge du grand spécial.
        let j = (d.crocs[i] / d.reglage_crocs.total) as f32;
        let (x, w, e) = (l * 0.03, l * 0.27, 1.5 * u);
        let y = h - 2.4 * u - e;
        for (m, c) in [(0.34 * u, blanc), (0.22 * u, encre)] {
            plat(ui, x - m, y - m, w + 2. * m, e + 2. * m, c, c)
        }
        let (a, b) = if j >= 1. {
            if (n / 15.) as i32 % 2 == 0 { (0xffffff, 0xffd23c) } else { (0xffffff, 0xffe88a) }
        } else {
            (0xa78bff, 0x6a49f2)
        };
        plat(ui, x, y, w * j, e, teinte(a), teinte(b));
        if j >= 1. {
            let st = Style { cale: if g { 0. } else { 1. }, ..Style::nouveau(Police::Titre, 1.9 * u, 0xfff6e6) };
            ui.texte(if g { "SPÉCIAL PRÊT" } else { "PRÊT" }, bord(x + 0.7 * u), y - 2.4 * u, &st)
        }
        // Série en cours, puis elle s'efface.
        let age = n - self.vue[i] as f32;
        if age < 88. {
            let alpha = 1. - ((age - 70.) / 18.).clamp(0., 1.);
            let coup = 1.5 - 0.5 * ((n - self.change[i] as f32) / 10.).clamp(0., 1.);
            let angle = if g { -0.087 } else { 0.087 };
            let (x, y) = (bord(l * 0.04), h * 0.28);
            let st = Style { cale: if g { 0. } else { 1. }, alpha, angle, ..Style::nouveau(Police::Titre, 7. * u, 0xfff6e6) };
            let nombre = self.serie[i].to_string();
            let gros = Style { taille: st.taille * coup, ..st };
            let large = ui.largeur(&nombre, &st);
            let mots = " COUPS";
            let (xn, xm) = if g { (x, x + large) } else { (x - ui.largeur(mots, &st), x) };
            ui.texte(&nombre, xn, y - (gros.taille - st.taille) * 0.4, &gros);
            ui.texte(mots, xm, y + (xm - xn).abs() * angle * if g { 1. } else { 0. }, &st);
            let petit = Style { taille: 2.2 * u, couleur: teinte(0xffd23c), ..st };
            ui.texte(&format!("{} DÉGÂTS", self.degats[i]), x, y + 7.4 * u, &petit)
        }
    }
}
