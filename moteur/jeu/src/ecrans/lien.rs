//! Ce que les écrans lisent du moteur : fiches, combat en cours, chiffres du duel.

use super::betes::Bete;
use super::bilan::Bilan;
use super::charte::{Fiche, OS};
use super::suite::Reglages;
use super::{annonces, langue};
use crate::barres::Suivi;
use glam::Vec4;
use moteur::donnees::Donnees;
use moteur::effets::Camera;
use moteur::scene::Scene;
use moteur::ui::{Ui, hexa_teinte, teinte};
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
pub fn combat(ui: &mut Ui, s: &Scene, camera: &Camera, suivi: &Suivi, f: [&Fiche; 2], n: f32, crie: bool) {
    let d = &s.duel;
    if d.plan <= 0 && !matches!(d.phase, Phase::Fini | Phase::Victoire) {
        // Les mots passent sous les barres.
        let [l, h] = ui.ecran;
        for m in suivi.mots() {
            let v = camera.projection() * camera.vue() * Vec4::new(m.x, m.y, 0., 1.);
            let p = v.truncate() / v.w;
            let bord = 230. * ui.k();
            let x = ((p.x * 0.5 + 0.5) * l).clamp(bord, l - bord);
            annonces::bref(ui, m.texte, x, ((0.5 - p.y * 0.5) * h).max(250. * ui.k()), (n - m.n as f32).max(0.) / 60., f[m.a].couleur)
        }
        suivi.affiche(d, f, n).dessiner(ui)
    }
    if let Some(a) = &s.annonce
        && crie
    {
        annonces::dessiner(ui, &a.texte, (n - a.n as f32).max(0.) / 60., a.duree as f32 / 60., None)
    }
}
pub fn bilan(s: &Suivi, scene: &Scene, f: &[Fiche], qui: [usize; 2]) -> Bilan {
    let gagne = scene.duel.gagnant == Some(0);
    let i = if gagne { 0 } else { 1 };
    let chiffres = [("Dégâts", s.donnes[0] as i32), ("Meilleure série", s.meilleure[0]), ("Crocs pris", s.crocs[0].round() as i32), ("Secondes", s.duree / 60)];
    Bilan { fiche: f[qui[i]].clone(), gagne, vainqueur: f[qui[i]].couleur, chiffres: chiffres.map(|(n, v)| (n.to_string(), v)).to_vec(), note: s.note(0, gagne).into() }
}
