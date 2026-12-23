//! Mesure la fluidité : cadence, images en retard, temps de calcul. Affiché avec F3, et résumé dans `mesures.txt` en quittant.

use moteur::ui::{Police, Style, Ui};
use std::collections::VecDeque;

pub struct Mesures {
    derniers: VecDeque<f32>,
    calculs: VecDeque<f32>,
    /// Toutes les durées d'image de la partie, par dixième de milliseconde.
    tout: Vec<u32>,
    texte: String,
    age: u32,
}
const FENETRE: usize = 240;
fn centile(l: &VecDeque<f32>, k: f32) -> f32 {
    let mut v: Vec<f32> = l.iter().copied().collect();
    if v.is_empty() {
        return 0.;
    }
    v.sort_by(f32::total_cmp);
    v[((v.len() - 1) as f32 * k) as usize]
}
impl Mesures {
    pub fn nouvelles() -> Self {
        Mesures { derniers: VecDeque::with_capacity(FENETRE), calculs: VecDeque::with_capacity(FENETRE), tout: vec![0; 2000], texte: String::new(), age: 0 }
    }
    pub fn image(&mut self, dt: f64) {
        let ms = dt as f32 * 1000.;
        if self.derniers.len() == FENETRE {
            self.derniers.pop_front();
        }
        self.derniers.push_back(ms);
        let i = ((ms * 10.) as usize).min(self.tout.len() - 1);
        self.tout[i] += 1
    }
    pub fn calcul(&mut self, dt: f64) {
        if self.calculs.len() == FENETRE {
            self.calculs.pop_front();
        }
        self.calculs.push_back(dt as f32 * 1000.)
    }
    pub fn dessiner(&mut self, ui: &mut Ui, carte: &str, carte_ms: f32) {
        if self.age % 30 == 0 {
            let moyenne = self.derniers.iter().sum::<f32>() / self.derniers.len().max(1) as f32;
            self.texte = format!(
                "{:.0} images/s  ·  pire image {:.1} ms  ·  processeur {:.2} ms  ·  carte {:.2} ms  ·  {carte}",
                1000. / moyenne.max(0.01),
                centile(&self.derniers, 1.),
                centile(&self.calculs, 0.5),
                carte_ms
            )
        }
        self.age += 1;
        let u = ui.u();
        let st = Style { cale: 0.5, alpha: 0.9, ..Style::nouveau(Police::Texte, 1.7 * u, 0xfff1d6) };
        ui.texte(&self.texte, ui.ecran[0] / 2., ui.ecran[1] - 1.8 * u, &st)
    }
    pub fn ecrire(&self, carte: &str, [w, h]: [u32; 2]) {
        let n: u32 = self.tout.iter().sum();
        if n < 60 {
            return;
        }
        let a = |k: f64| {
            let but = (n as f64 * k) as u32;
            let mut s = 0;
            self.tout.iter().position(|v| {
                s += v;
                s > but
            })
            .unwrap_or(0) as f32
                / 10.
        };
        let t = format!(
            "{carte}, {w} x {h}\n{n} images\nmilieu : {:.1} ms par image\n1 image sur 100 dépasse {:.1} ms\n1 image sur 1000 dépasse {:.1} ms\ncalcul du processeur : {:.2} ms\n",
            a(0.5),
            a(0.99),
            a(0.999),
            centile(&self.calculs, 0.5)
        );
        log::info!("{t}");
        if let Some(d) = moteur::donnees::Donnees::trouver() {
            let _ = std::fs::write(d.with_file_name("mesures.txt"), t);
        }
    }
}
