//! Rejoue des combats enregistrés avec les règles d'origine (outils/temoins.mjs) : tout doit tomber au même endroit, image par image.
use regles::*;

const REGLES: &str = include_str!("../../donnees/regles.toml");
const TEMOINS: &str = include_str!("temoins.txt");

fn fiche(id: &str) -> toml::Table {
    let f = format!("{}/../donnees/combattants/{id}/fiche.toml", env!("CARGO_MANIFEST_DIR"));
    std::fs::read_to_string(f).unwrap().parse().unwrap()
}
fn camp(r: &Regles, id: &str) -> Camp {
    let f = fiche(id);
    Camp {
        coups: r.table(f.get("coups").and_then(|v| v.as_table())).unwrap(),
        portees: std::array::from_fn(|i| 0.70 + 0.05 * (i % 5) as f64),
        ecarts: std::array::from_fn(|i| match COUPS[i] {
            NomCoup::AirKick => 0.05,
            NomCoup::AirUppercut => 0.8,
            NomCoup::AirSmash => -0.12,
            _ => 0.1,
        }),
        charges: f.get("charges").is_some_and(|v| v.as_bool() == Some(true)),
        allure: f.get("allure").map_or(1., |v| v.as_float().unwrap_or_else(|| v.as_integer().unwrap() as f64)),
    }
}

#[test]
fn memes_combats_que_les_regles_d_origine() {
    let r = Regles::lire(REGLES).unwrap();
    let mut duel: Option<Duel> = None;
    let mut ordi = [Ordinateur::nouveau(0, 0.9), Ordinateur::nouveau(1, 0.6)];
    let (mut deux, mut images) = (false, 0);
    for (n, l) in TEMOINS.lines().enumerate() {
        let v: Vec<&str> = l.split(' ').collect();
        if v[0] == "D" {
            duel = Some(Duel::nouveau(&r, [camp(&r, v[1]), camp(&r, v[2])], v[3] == "1"));
            ordi = [Ordinateur::nouveau(0, 0.9), Ordinateur::nouveau(1, 0.6)];
            deux = v[4] == "1";
            continue;
        }
        let d = duel.as_mut().unwrap();
        let v: Vec<f64> = v.iter().map(|x| x.parse().unwrap()).collect();
        let cmd = [0, 1].map(|i| {
            let mut c = Commande::default();
            for (k, b) in BOUTONS.into_iter().enumerate() {
                c.mettre(b, v[i] as u32 >> k & 1 == 1)
            }
            c
        });
        if deux {
            assert_eq!(ordi[0].jouer(d), cmd[0], "ordinateur 0, ligne {}", n + 1)
        }
        assert_eq!(ordi[1].jouer(d), cmd[1], "ordinateur 1, ligne {}", n + 1);
        d.pas(cmd);
        images += 1;
        let mut ici = vec![d.gel as f64, d.plan as f64, d.temps as f64, d.faits.len() as f64];
        for c in &d.c {
            let coup = c.coup.map_or(-1., |k| k as usize as f64);
            ici.extend([c.etat as u8 as f64, c.t as f64, coup, c.face, c.x, c.y, c.vie, c.jauge, c.combo as f64])
        }
        for k in &d.charges {
            ici.extend([k.par as f64, k.cible as f64, k.x, k.y, k.feu as f64])
        }
        assert_eq!(ici.len(), v.len() - 2, "ligne {} : pas le même nombre de charges", n + 1);
        for (k, (a, b)) in ici.iter().zip(&v[2..]).enumerate() {
            assert!((a - b).abs() < 1e-5, "ligne {} : champ {k} vaut {a} au lieu de {b}\n{ici:?}\n{:?}", n + 1, &v[2..])
        }
    }
    println!("{images} images identiques")
}
