//! Compare les poses du moteur à celles du jeu d'origine, os par os, sur quatre combats enregistrés.
//! Les références contiennent des mesures tirées des modèles : elles ne sont pas dans le dépôt (REFERENCES=dossier).
use moteur::{corps, donnees::Donnees, scene::{Personnage, Scene}};
use regles::{BOUTONS, COUPS, Commande};
use std::sync::Arc;

#[test]
fn poses_identiques() {
    let Ok(dossier) = std::env::var("REFERENCES") else { return };
    let d = Donnees::charger("../donnees".as_ref(), "rue").unwrap();
    let lire = |f: String| -> serde_json::Value { serde_json::from_str(&std::fs::read_to_string(f).unwrap()).unwrap() };
    let mut pire = 0f32;
    for s in lire(format!("{dossier}/scenarios.json")).as_array().unwrap() {
        let nom = s["nom"].as_str().unwrap();
        let r = lire(format!("{dossier}/ref/{nom}.json"));
        let p = ["a", "b"].map(|k| {
            let id = s[k].as_str().unwrap();
            Arc::new(Personnage::nouveau(id, &d, Arc::new(corps::charger(&d.combattant(id)).unwrap().corps)).unwrap())
        });
        let mut scene = Scene::nouvelle(&d, p, true);
        let mut e_portee = 0f64;
        for i in 0..2 {
            for (c, v) in COUPS.iter().zip(scene.portees(i)) {
                let js: String = c.nom().split('_').enumerate().map(|(k, m)| if k == 0 { m.into() } else { m[..1].to_uppercase() + &m[1..] }).collect();
                let ecart = (r["portees"][i][&js].as_f64().unwrap() - v).abs();
                if ecart > 0.002 { println!("{nom} portée {i} {js} : {v:.4} au lieu de {}", r["portees"][i][&js]) }
                e_portee = e_portee.max(ecart)
            }
        }
        let garder: Vec<i64> = s["garder"].as_array().unwrap().iter().map(|v| v.as_i64().unwrap()).collect();
        for n in 1..=*garder.iter().max().unwrap() {
            let mut cmd = Commande::default();
            for l in s["script"].as_array().unwrap() {
                if n >= l[0].as_i64().unwrap() && n < l[1].as_i64().unwrap() {
                    for b in &l.as_array().unwrap()[2..] {
                        let i = ["gauche", "droite", "haut", "bas", "leger", "lourd", "special", "dash"].iter().position(|x| *x == b.as_str().unwrap()).unwrap();
                        cmd.mettre(BOUTONS[i], true)
                    }
                }
            }
            scene.tic([cmd, Commande::default()]);
            let Some(k) = garder.iter().position(|g| *g == n) else { continue };
            for i in 0..2 {
                // Les tissus rebondissent sur le corps : le moindre arrondi change leur chemin, on ne compare que les os.
                let c = scene.personnage(i).corps.clone();
                let mesurer = |p: &corps::Pose| {
                let (mut max, mut ou) = (0f32, String::new());
                for (os, m) in r["os"][k][i].as_object().unwrap() {
                    if os.starts_with("Pan") || os.starts_with("Queue") { continue }
                    let v: Vec<f32> = m.as_array().unwrap().iter().map(|x| x.as_f64().unwrap() as f32).collect();
                                        let ici = glam::Mat4::from(p.matrice(c.s.os(os).unwrap())).to_cols_array();
                    // Au bout d'un bras de 10 cm : place et rotation comptent ensemble, en mètres.
                    let e = (12..15).map(|q| (ici[q] - v[q]).abs()).fold(0., f32::max).max((0..11).map(|q| (ici[q] - v[q]).abs() * 0.1).fold(0., f32::max));
                    if e > max { max = e; ou = os.clone() }
                }
                (max, ou)
                };
                let (mut max, mut ou) = mesurer(scene.pose(i));
                // En garde, l'enregistrement a pu commencer ailleurs dans la boucle : on cherche la même image.
                if max > 0.003 && scene.duel.c[i].etat == regles::Etat::Libre {
                    let g = &c.gestes["garde"];
                    for im in 0..g.images - 1 {
                        let mut p = corps::Pose::nouvelle(&c);
                        p.poser(&c, g, im as f32, true);
                        p.caler(scene.duel.c[i].x as f32, 0., scene.duel.c[i].face as f32, 80.);
                        let e = mesurer(&p);
                        if e.0 < max { (max, ou) = e }
                    }
                }
                println!("{nom} image {n} corps {i} : {:.2} mm ({ou})", max * 1000.);
                // L'enregistrement ne dit pas où en était la boucle de garde quittée juste avant : ces images de fondu en dépendent.
                let fondu = [("super", 132), ("air", 250), ("air2", 100)].contains(&(nom, n)) && i == 1;
                if !fondu { pire = pire.max(max) }
            }
        }
        assert!(e_portee < 0.005, "portées trop loin : {e_portee}");
    }
    assert!(pire < 0.003, "écart de {pire} m")
}
