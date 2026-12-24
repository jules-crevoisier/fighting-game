//! Charge les règles et les combattants du jeu sans image : les portées viennent de `portees.toml`, mesurées sur les gestes.
#![allow(dead_code)]
use regles::*;

pub fn regles() -> Regles {
    let f = format!("{}/../donnees/regles.toml", env!("CARGO_MANIFEST_DIR"));
    Regles::lire(&std::fs::read_to_string(f).unwrap()).unwrap()
}
fn fiche(id: &str) -> toml::Table {
    let f = format!("{}/../donnees/combattants/{id}/fiche.toml", env!("CARGO_MANIFEST_DIR"));
    std::fs::read_to_string(f).unwrap().parse().unwrap()
}
pub fn camp(r: &Regles, id: &str, contre: &str) -> Camp {
    let f = fiche(id);
    let mesures: toml::Table = include_str!("portees.toml").parse().unwrap();
    let lire = |quoi: &str| {
        let t = &mesures[id][contre][quoi];
        COUPS.map(|n| t[n.nom()].as_float().unwrap())
    };
    Camp {
        coups: r.table(f.get("coups").and_then(|v| v.as_table())).unwrap(),
        portees: lire("portees"),
        ecarts: lire("ecarts"),
        charges: false,
        bete: r.bete(f.get("bete").and_then(|v| v.as_str()).unwrap_or("")).unwrap(),
        saisie: f.get("saisie").map_or(0.95, |v| v.as_float().unwrap()),
        allure: f.get("allure").map_or(1., |v| v.as_float().unwrap()),
    }
}
pub fn duel(r: &Regles, a: &str, b: &str) -> Duel {
    Duel::nouveau(r, [camp(r, a, b), camp(r, b, a)], false)
}
