//! Ce que les écrans lisent du moteur : fiches, combat en cours, chiffres du duel.

use super::betes::Bete;
use super::bilan::Bilan;
use super::charte::{Fiche, OS};
use super::suite::Reglages;
use super::{annonces, langue};
use crate::barres::Suivi;
use moteur::donnees::Donnees;
use moteur::scene::Scene;
use moteur::ui::{Police, Style, Ui, hexa_teinte, teinte};
use regles::Phase;

/// Ce que les écrans disent des combattants, dans l'ordre de la sélection.
pub fn fiches(d: &Donnees) -> Vec<Fiche> {
    let c = &d.regles.crocs;
    let couts = [c.assaut, c.riposte, c.volte, c.permutation, c.rupture, c.shift].map(|v| v.round() as usize);
    let une = |(i, (_, f)): (usize, &(String, moteur::donnees::Fiche))| Fiche {
        nom: f.nom.clone(),
        surnom: f.affiche.surnom.clone(),
        mot: f.mot.clone(),
        couleur: hexa_teinte(&f.affiche.couleur).unwrap_or(teinte(OS)),
        portrait: i,
        bete: if f.affiche.bete == "dogue" { Bete::Dogue } else { Bete::Murene },
        notes: f.affiche.notes,
        couts,
    };
    d.fiches.iter().enumerate().map(une).collect()
}
pub fn regler_ui(ui: &mut Ui, r: &Reglages) {
    ui.gros = r.texte;
    ui.langue = r.anglais.then_some(langue::anglais)
}
/// L'affichage du combat et ce que crie l'arbitre. `crie` : l'écran est assez dégagé pour qu'on le lise.
pub fn combat(ui: &mut Ui, s: &Scene, suivi: &Suivi, f: [&Fiche; 2], n: f32, crie: bool) {
    let d = &s.duel;
    if let Some((i, u)) = s.entrant() {
        return entree(ui, f[i], i == 1, u as f32 + n - s.n() as f32);
    }
    if d.plan <= 0 && !matches!(d.phase, Phase::Fini | Phase::Victoire) {
        suivi.affiche(d, f, n).dessiner(ui)
    }
    if let Some(a) = &s.annonce
        && crie
    {
        annonces::dessiner(ui, &a.texte, (n - a.n as f32).max(0.) / 60., a.duree as f32 / 60., d.gagnant.map(|g| f[g].couleur))
    }
}
/// Le nom de celui qui entre, au pied de l'image, du côté que son corps laisse libre.
fn entree(ui: &mut Ui, f: &Fiche, droite: bool, u: f32) {
    let k = ui.u();
    let e = 1. - (1. - ((u - 14.) / 12.).clamp(0., 1.)).powi(3);
    if e <= 0. {
        return;
    }
    let [w, h] = ui.ecran;
    let cote = if droite { -1. } else { 1. };
    // Au-delà du 16:9, le nom reste près du combattant.
    let x = w / 2. - cote * (w.min(h * 16. / 9.) * 0.45 + (1. - e) * 26. * k);
    let st = |c: f32, t| Style { cale: if droite { 1. } else { 0. }, alpha: e * c, ..Style::nouveau(Police::Titre, t * k, 0xf8f4ec) };
    ui.texte(&f.nom, x, h - 17.5 * k, &Style { couleur: f.couleur.into(), ..st(1., 15.) });
    ui.texte(&f.surnom, x, h - 5. * k, &st(0.95, 4.6))
}
pub fn bilan(s: &Suivi, scene: &Scene, f: &[Fiche], qui: [usize; 2]) -> Bilan {
    let gagne = scene.duel.gagnant == Some(0);
    let i = if gagne { 0 } else { 1 };
    let chiffres = [("Dégâts", s.donnes[0] as i32), ("Meilleure série", s.meilleure[0]), ("Crocs pris", s.crocs[0].round() as i32), ("Secondes", s.duree / 60)];
    Bilan { fiche: f[qui[i]].clone(), gagne, vainqueur: f[qui[i]].couleur, chiffres: chiffres.map(|(n, v)| (n.to_string(), v)).to_vec(), note: s.note(0, gagne).into() }
}
