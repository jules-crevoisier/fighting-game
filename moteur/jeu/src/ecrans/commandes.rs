//! Les commandes, par paliers : trois touches pour un premier match, ce qui défend, ce qui ruse, puis le corps.
//! Le prix d'un ordre se voit en crocs.

use super::betes::{Bete, Vie};
use super::charte::*;
use super::options::{feuille_os, onglets};
use glam::{Affine2, Vec2, vec2};
use moteur::ui::{Style, Ui, dechire, teinte, voile};

pub const PAGES: [&str; 4] = ["MORDRE", "TENIR", "RUSER", "LE CORPS"];
/// Ce qu'il faut retenir de chaque page.
pub const REGLES: [&str; 3] = [
    "Six crocs pour deux bêtes. Ceux que tu dépenses passent à l’autre.",
    "Deux touches ensemble : ta bête te défend.",
    "Plus ta bête a de crocs, plus tes coups font mal.",
];

/// Un geste. Dans les touches, un espace sépare deux appuis, `+` les unit.
pub struct Geste {
    pub nom: &'static str,
    clavier: &'static str,
    manette: &'static str,
    /// Crocs qui partent chez l'adversaire.
    cout: usize,
    pub mot: &'static str,
}
const fn geste(nom: &'static str, clavier: &'static str, manette: &'static str, cout: usize, mot: &'static str) -> Geste {
    Geste { nom, clavier, manette, cout, mot }
}

/// Les gestes d'un combattant, page par page. Les coûts viennent des règles, par sa fiche.
pub fn gestes(f: &Fiche, page: usize) -> Vec<Geste> {
    let dogue = f.bete == Bete::Dogue;
    let [assaut, riposte, volte, permutation, rupture, shift] = f.couts;
    match page {
        0 => vec![
            geste("MORSURE", "L", "RB", 0, "Ta bête mord là où se tient l’adversaire, pendant que tu frappes."),
            if dogue {
                geste("CHARGE", "→ + L", "→ + RB", 0, "Le dogue traverse au ras du sol et repousse l’adversaire.")
            } else {
                geste("ENROULÉ", "→ + L", "→ + RB", 0, "La murène saisit de loin et te ramène l’adversaire.")
            },
            geste("SHIFT", "J + L", "X + RB", shift, "Ta bête prend ton corps et répète chacun de tes coups."),
        ],
        1 => vec![
            geste("ASSAUT BLINDÉ", "K + L", "Y + RB", assaut, "Un coup qui encaisse un choc sans s’arrêter."),
            geste("RIPOSTE", "K + L", "Y + RB", riposte, "En garde, ou en te relevant : ta bête repousse l’attaquant."),
            geste("RUPTURE", "K + L", "Y + RB", rupture, "Quand on te frappe : ta bête explose autour de toi et te libère."),
            geste("EMBUSCADE", "↓ + L puis L", "↓ + RB puis RB", 0, "Ta bête se couche dans l’ombre, puis surgit quand tu veux."),
        ],
        2 => vec![
            geste("ÉCHANGE DE PLACE", "↓ + L", "↓ + RB", permutation, "Quand ta bête est sortie : tu prends sa place, elle prend la tienne."),
            geste("VOLTE", "Espace", "LB", volte, "Quand ton coup touche ou est bloqué : tu l’annules et tu repars."),
            geste("GARDE JUSTE", "←", "←", 0, "Recule juste avant l’impact : tu gagnes un peu de croc."),
            geste("FRAPPE JUSTE", "J", "X", 0, "Un seul appui, pile quand ton coup touche : le suivant part plus fort."),
            geste("MISE À MORT", "J + L", "X + RB", 0, "Pendant le SHIFT : le grand coup final. Il termine le SHIFT."),
        ],
        _ => vec![
            geste("BOUGER, SAUTER", "← → ↑", "← → A", 0, "Reculer te met en garde. Fuis trop longtemps et tu perds un croc."),
            geste("DASH", "Espace", "LB", 0, "Un bond en avant. Garde la direction et il devient une course."),
            geste("SÉRIE", "J J J J", "X X X X", 0, "Quatre coups légers qui s’enchaînent. Ta bête mord à la fin."),
            if dogue {
                geste("COUP LOURD", "K", "Y", 0, "Plus lent, plus fort. Garde la touche enfoncée pour le charger.")
            } else {
                geste("COUP LOURD", "K", "Y", 0, "Plus lent, plus fort.")
            },
            geste("COUP BAS", "↓ + J", "↓ + X", 0, "Se bloque accroupi."),
            geste("PLONGEANT", "→ + K", "→ + Y", 0, "Se bloque debout : il passe la garde basse."),
            geste("UPPERCUT", "↓ + K", "↓ + Y", 0, "Il lève l’adversaire. Suis-le en l’air."),
            geste("PRISE", "J + K", "X + Y", 0, "Elle ouvre la garde. Les mêmes touches pour t’en échapper."),
            geste("ESQUIVE", "↓ + Espace", "↓ + LB", 0, "Le coup te traverse. Enchaîne avec un léger ou un lourd."),
        ],
    }
}

/// Une suite de touches, dessinée depuis la gauche.
fn combinaison(ui: &mut Ui, mut x: f32, y: f32, l: &str, c: u32, fond: u32) {
    for m in l.split(' ') {
        x += if matches!(m, "+" | "puis") {
            let st = mot(28., c);
            ui.texte(m, x, y, &st);
            ui.largeur(m, &st) + 10.
        } else {
            touches(ui, x, y, 0., &[(m, m, "")], false, c, fond) + 10.
        }
    }
}

pub struct Commandes {
    pub page: usize,
    pub ici: usize,
    pub t: f32,
    pub bouge: f32,
    pub tourne: f32,
    pub vie: Vie,
    pub manette: bool,
}

pub fn dessiner(ui: &mut Ui, f: &Fiche, o: &Commandes) {
    let (p, d) = (page(ui), debord(ui));
    let l = gestes(f, o.page);
    ui.sous(p, |ui| {
        let glisse = feuille_os(ui, f, o.t, o.vie, "COMMANDES");
        ui.sous(Affine2::from_translation(vec2(glisse - d.x, 0.)), |ui| {
            ui.sous(Affine2::from_translation(vec2(-538., 128.)), |ui| onglets(ui, 630., &PAGES, o.page, o.tourne));
            // Peu de gestes : chacun a la place de dire ce qu'il fait. Beaucoup : la phrase du geste choisi va en bas.
            let large = l.len() < 6;
            let (haut, place) = (378., 540.);
            let pas = (place / l.len() as f32).min(165.);
            let gros = if l.len() < 5 { 1.25 } else { 1. };
            for (i, g) in l.iter().enumerate() {
                let v = vient(o.tourne, 0.02 * i as f32, 0.18);
                let y = haut + pas * i as f32;
                let ici = i == o.ici;
                if ici {
                    let e = vient(o.bouge, 0., 0.12);
                    let q = [vec2(50., y - 17.), vec2(50. + 1180. * e, y - 21.), vec2(50. + 1170. * e, y + pas - 15.), vec2(56., y + pas - 13.)];
                    ui.forme(&dechire(&q, 2.4, 18., 200), &encre())
                } else if i + 1 < l.len() && i + 1 != o.ici {
                    ui.pinceau(vec2(92., y + pas - 14.), vec2(1220., y + pas - 16.), 3., voile(teinte(ENCRE), 0.3), i as f32)
                }
                let c = if ici { OS } else { ENCRE };
                // Le nom et sa phrase, centrés ensemble dans la ligne.
                let y = if large { y + (pas - 30. - 74. * gros) / 2. } else { y };
                ui.texte(g.nom, 92. - 40. * (1. - v), y - 1., &Style { alpha: v, ecart: 0.02, ..titre(42. * gros, c) });
                if large {
                    // Cinq lignes serrées : le petit texte agrandi n'y grandit qu'un peu.
                    let corps = if l.len() > 4 { 36. * (1.1 / ui.gros).min(1.) } else { 36. };
                    let st = tenir(ui, g.mot, mot(corps, if ici { OS } else { ENCRE }), 1105.);
                    ui.texte(g.mot, 92., y + 50. * gros, &Style { alpha: v, ..st })
                }
                ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(gros), 0., vec2(620., y + 4.)), |ui| combinaison(ui, 0., 0., if o.manette { g.manette } else { g.clavier }, c, if ici { ENCRE } else { OS }));
                for k in 0..g.cout {
                    // Le même croc que la jauge du combat. Sous le curseur, il se détache.
                    let part = if ici { 5. * vient(o.bouge, 0.04 * k as f32, 0.16) } else { 0. };
                    let a = vec2(1180. - 50. * k as f32, y - 9. + part);
                    let b = a + vec2(-4., 58.);
                    ui.forme(&moteur::ui::croc(a - vec2(0., 4.), b + vec2(0., 7.), 43., 0.12), &encre());
                    ui.forme(&moteur::ui::croc(a, b, 33., 0.12), &papier(f.couleur))
                }
            }
            let phrase = if large { REGLES[o.page] } else { l.get(o.ici).map_or("", |g| g.mot) };
            let depuis = if large { o.tourne } else { o.bouge };
            let st = tenir(ui, phrase, mot(38., ENCRE), 1130.);
            ui.texte(phrase, 92., 942., &Style { alpha: vient(depuis, 0., 0.2), ..st });
            let pied = [("↑ ↓", "↑ ↓", "Choisir"), ("← →", "← →", "Page"), ("Échap", "B", "Retour")];
            ui.sous(Affine2::from_scale_angle_translation(Vec2::splat(0.86), 0., vec2(92., 1010.)), |ui| {
                touches(ui, 0., 0., 0., &pied, o.manette, ENCRE, OS);
            })
        })
    })
}
