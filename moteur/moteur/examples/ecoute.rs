//! Fait se battre deux ordinateurs sans fenêtre ni carte son, et enregistre ce qu'on entendrait.
//! `cargo run --profile rapide -p moteur --example ecoute -- sortie.wav [secondes] [combattant] [combattant] [SHIFT à la seconde…]`
use moteur::donnees::Donnees;
use moteur::scene::{Personnage, Scene};
use moteur::son::{Moment, Son, Volumes};
use regles::{Ordinateur, Phase};
use std::sync::Arc;

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let duree: usize = a.get(1).map_or(60, |v| v.parse().unwrap());
    let shifts: Vec<usize> = a.iter().skip(4).map(|v| (v.parse::<f32>().unwrap() * 60.) as usize).collect();
    let decor = std::env::var("DECOR").unwrap_or_else(|_| "rue".into());
    let d = Donnees::charger(&Donnees::trouver().expect("dossier donnees"), &decor).unwrap();
    let t = std::time::Instant::now();
    let v = |k: &str| std::env::var(k).map_or(1., |v| v.parse().unwrap());
    let (mut son, mut m) = Son::hors_ligne(&d.dossier, &decor, Volumes { general: 0.8, musique: v("MUSIQUE"), effets: v("EFFETS"), ambiance: v("AMBIANCE") });
    println!("sons lus en {:?}", t.elapsed());
    let p = [a.get(2).map_or("ilse", |s| s), a.get(3).map_or("bastien", |s| s)]
        .map(|id| Arc::new(Personnage::nouveau(id, &d, Arc::new(moteur::corps::charger(&d.combattant(id)).unwrap().corps)).unwrap()));
    son.voix([&p[0].id, &p[1].id]);
    let mut s = Scene::nouvelle(&d, p, false);
    // NIVEAUX="0.9 0.85" : l'adresse des deux ordinateurs, pour obtenir un autre combat. ENTREES=1 : les entrées d'abord.
    let niveaux = std::env::var("NIVEAUX").unwrap_or_else(|_| "0.9 0.85".into());
    let mut niveaux = niveaux.split(' ').map(|v| v.parse().unwrap());
    let mut o = [0, 1].map(|i| Ordinateur::nouveau(i, niveaux.next().unwrap()));
    if std::env::var("ENTREES").is_ok() {
        s.entrer()
    }
    let (mut sortie, mut bloc) = (Vec::with_capacity(duree * 48000), vec![[0i16; 2]; 800]);
    let mut calcul = std::time::Duration::ZERO;
    son.moment(Moment::Combat);
    let mut fini = 0;
    for n in 0..duree * 60 {
        let c = if s.entrant().is_some() { Default::default() } else { [0, 1].map(|i| o[i].jouer(&s.duel)) };
        let (manche, phase) = (s.duel.manche, s.duel.phase);
        s.tic(c);
        if phase != s.duel.phase || manche != s.duel.manche {
            println!("{:6.2} s  manche {} {:?}", n as f32 / 60., s.duel.manche, s.duel.phase)
        }
        for b in s.bruits.drain(..) {
            if std::env::var("BRUITS").is_ok() {
                println!("{:6.2} s  {b:?}", n as f32 / 60.)
            }
            son.faire(b)
        }
        son.suivre(&s.duel);
        if shifts.contains(&n) {
            son.shift()
        }
        if s.duel.phase == Phase::Fini {
            fini += 1;
            if fini == 60 {
                son.moment(Moment::Resultat)
            }
            if fini == 420 {
                son.moment(Moment::Menu)
            }
        }
        let t = std::time::Instant::now();
        m.remplir(bloc.as_flattened_mut(), 2, |v| (v * 32767.) as i16);
        calcul += t.elapsed();
        sortie.extend_from_slice(&bloc)
    }
    println!("mélange : {:.2} % d'un coeur", calcul.as_secs_f64() / duree as f64 * 100.);
    let l = sortie.len() as u32 * 4;
    let mut w = Vec::with_capacity(44 + l as usize);
    w.extend(b"RIFF");
    w.extend((36 + l).to_le_bytes());
    w.extend(b"WAVEfmt \x10\0\0\0\x01\0\x02\0");
    w.extend(48000u32.to_le_bytes());
    w.extend(192000u32.to_le_bytes());
    w.extend(b"\x04\0\x10\0data");
    w.extend(l.to_le_bytes());
    sortie.iter().flatten().for_each(|v| w.extend(v.to_le_bytes()));
    std::fs::write(&a[0], w).unwrap()
}
