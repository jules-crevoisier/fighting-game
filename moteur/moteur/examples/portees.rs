//! Mesure sur les gestes la portée de chaque coup, pour les duels simulés : `cargo run --example portees -- bagarreuse boxeur`.
use moteur::{corps, donnees::Donnees, scene::{Personnage, Scene}};
use regles::COUPS;
use std::sync::Arc;

fn main() {
    let ids: Vec<String> = std::env::args().skip(1).collect();
    let d = Donnees::charger(&Donnees::trouver().expect("dossier donnees"), "rue").unwrap();
    let corps: Vec<_> = ids.iter().map(|id| Arc::new(Personnage::nouveau(id, &d, Arc::new(corps::charger(&d.combattant(id)).unwrap().corps)).unwrap())).collect();
    println!("# Mesuré sur les gestes par `cargo run --example portees`. [combattant.adversaire]");
    for (a, x) in ids.iter().zip(&corps) {
        for (b, y) in ids.iter().zip(&corps) {
            let s = Scene::nouvelle(&d, [x.clone(), y.clone()], true);
            let c = &s.duel.camps[0];
            let l = |v: &regles::Portees| COUPS.iter().map(|n| format!("{} = {:.3}", n.nom(), v[*n as usize])).collect::<Vec<_>>().join(", ");
            println!("[{a}.{b}]\nportees = {{ {} }}\necarts = {{ {} }}", l(&c.portees), l(&c.ecarts));
        }
    }
}
