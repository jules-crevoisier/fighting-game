//! La sonothèque : tous les sons du jeu, écrits en code. Aucun enregistrement.
//! `sonotheque <dossier> [--wav] [début de nom]…` : écrit `nom-1.ogg`, `nom-2.ogg`…, par ffmpeg. `--wav` : sans compression, pour mesurer.

mod betes;
mod coups;
mod interface;
mod lieu;
mod musique;
mod outils;
mod voix;

use outils::*;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

type Fabrique = Box<dyn Fn(&mut Hasard) -> Stereo + Send + Sync>;
struct Fiche {
    nom: String,
    /// Tirages différents : le jeu ne rejoue jamais deux fois de suite le même.
    tirages: usize,
    /// Boucle ou musique : sans variante, en .ogg.
    long: bool,
    f: Fabrique,
}
const POIDS: [&str; 3] = ["vif", "normal", "lourd"];

fn catalogue() -> Vec<Fiche> {
    let mut l: Vec<Fiche> = vec![];
    let mut un = |nom: &str, tirages: usize, f: Fabrique| l.push(Fiche { nom: nom.into(), tirages, long: false, f });
    for (m, a) in coups::MATIERES.iter().enumerate() {
        for (r, f) in coups::FORCES.iter().enumerate() {
            un(&format!("coup-{a}-{f}"), [6, 5, 5, 3, 3][r], Box::new(move |h| coups::coup(m, r, h)));
            if r < 4 {
                un(&format!("souffle-{a}-{f}"), [4, 4, 3, 3][r], Box::new(move |h| coups::souffle(m, r, h)))
            }
        }
        un(&format!("garde-{a}-legere"), 4, Box::new(move |h| coups::garde(false, m, h)));
        un(&format!("garde-{a}-lourde"), 4, Box::new(move |h| coups::garde(true, m, h)));
        un(&format!("explosion-{a}"), 2, Box::new(move |h| coups::explosion(m, h)));
        un(&format!("allume-{a}"), 2, Box::new(move |h| coups::allume(m, h)));
        un(&format!("charge-{a}"), 2, Box::new(move |h| coups::charge(m, h)));
    }
    un("os", 5, Box::new(coups::os));
    un("mouille", 5, Box::new(coups::mouille));
    un("poumons", 4, Box::new(coups::poumons));
    un("parade", 3, Box::new(coups::parade));
    un("saisie", 3, Box::new(coups::saisie));
    for (b, a) in betes::BETES.iter().enumerate() {
        for (g, f) in betes::GESTES.iter().enumerate() {
            un(&format!("bete-{a}-{f}"), 3, Box::new(move |h| betes::bete(b, g, h)))
        }
    }
    for (q, a) in voix::QUI.iter().enumerate() {
        for (g, (f, k)) in voix::GESTES.iter().enumerate() {
            un(&format!("voix-{a}-{f}"), *k, Box::new(move |h| voix::voix(q, g, h)))
        }
    }
    un("ombre-encre", 3, Box::new(betes::encre));
    un("ombre-touche", 4, Box::new(betes::ombre_touche));
    un("shift-coupe", 1, Box::new(betes::shift_coupe));
    un("shift-retour", 2, Box::new(betes::shift_retour));
    for (p, a) in POIDS.iter().enumerate() {
        un(&format!("pas-{a}"), 6, Box::new(move |h| lieu::pas(p, false, h)));
        un(&format!("course-{a}"), 6, Box::new(move |h| lieu::pas(p, true, h)))
    }
    for k in 0..3 {
        un(&format!("eclabousse-{}", k + 1), 5, Box::new(move |h| lieu::eclabousse(k, h)));
        un(&format!("plouf-{}", k + 1), 3, Box::new(move |h| lieu::plouf(k, h)))
    }
    un("dash", 3, Box::new(|h| lieu::dash(false, h)));
    un("bond", 3, Box::new(|h| lieu::dash(true, h)));
    un("dash-air", 3, Box::new(lieu::dash_air));
    un("saut", 3, Box::new(|h| lieu::saut(0., h)));
    un("super-saut", 3, Box::new(|h| lieu::saut(1., h)));
    un("double-saut", 3, Box::new(lieu::saut_air));
    un("reprise", 3, Box::new(lieu::reprise));
    un("reception", 4, Box::new(lieu::reception));
    un("chute", 4, Box::new(lieu::tombe));
    un("marteau", 3, Box::new(lieu::marteau));
    un("mur", 3, Box::new(lieu::mur));
    un("releve", 3, Box::new(lieu::releve));
    un("objet", 3, Box::new(lieu::objet));
    un("porte", 4, Box::new(|h| lieu::porte(false, h)));
    un("porte-lourde", 3, Box::new(|h| lieu::porte(true, h)));
    un("corne", 2, Box::new(lieu::corne));
    un("phare", 2, Box::new(lieu::phare));
    un("fete", 2, Box::new(lieu::fete));
    un("echo", 1, Box::new(lieu::echo));
    for (g, k) in [("oh", 4), ("ouh", 3), ("rale", 3), ("acclame", 3), ("ko", 2)] {
        un(&format!("foule-{g}"), k, Box::new(move |h| lieu::foule(g, h)))
    }
    for n in interface::NOMS {
        let k = if ["bouge", "reglette", "compteur", "valide"].contains(&n) { 4 } else { 1 };
        un(n, k, Box::new(move |h| interface::son(n, h)))
    }
    let mut long = |nom: &str, f: Fabrique| l.push(Fiche { nom: nom.into(), tirages: 1, long: true, f });
    // Niveaux moyens : une nuit à -40 dB sous des coups à -10, comme dans les jeux mesurés.
    long("nuit", Box::new(|h| lieu::nuit(h).tour(-37.)));
    long("murmure", Box::new(|h| lieu::murmure(0., h).tour(-36.)));
    long("chaude", Box::new(|h| lieu::murmure(1., h).tour(-29.)));
    long("filets", Box::new(|h| lieu::entree_eau(false, h).tour(-36.)));
    long("cataracte", Box::new(|h| lieu::entree_eau(true, h).tour(-32.)));
    for (i, n) in musique::COMBAT.iter().enumerate() {
        long(&format!("combat-{n}"), Box::new(move |h| musique::combat(i, h)))
    }
    long("menu-theme", Box::new(|h| musique::menu(false, h)));
    long("menu-rythme", Box::new(|h| musique::menu(true, h)));
    long("victoire", Box::new(|h| musique::fin_de_match(true, h)));
    long("defaite", Box::new(|h| musique::fin_de_match(false, h)));
    l
}

fn wav(s: &Stereo) -> Vec<u8> {
    let l = s[0].len() as u32 * 4;
    let mut o = Vec::with_capacity(44 + l as usize);
    o.extend(b"RIFF");
    o.extend((36 + l).to_le_bytes());
    o.extend(b"WAVEfmt ");
    o.extend(16u32.to_le_bytes());
    for v in [1u16, 2] {
        o.extend(v.to_le_bytes())
    }
    o.extend(48000u32.to_le_bytes());
    o.extend(192000u32.to_le_bytes());
    for v in [4u16, 16] {
        o.extend(v.to_le_bytes())
    }
    o.extend(b"data");
    o.extend(l.to_le_bytes());
    // Un grain de dé avant l'arrondi : les queues s'éteignent sans grésiller.
    let mut h = Hasard(7);
    for i in 0..s[0].len() {
        for c in s {
            let v = c[i] as f64 * 32767. + (h.f() - h.f()) * 0.5;
            o.extend((v.round().clamp(-32768., 32767.) as i16).to_le_bytes())
        }
    }
    o
}
/// Dix fois plus léger. Les coups gardent une qualité plus haute : leur attaque est tout ce qu'ils ont.
fn ogg(wav: &Path, long: bool) -> bool {
    let ok = std::process::Command::new("ffmpeg")
        .args(["-nostdin", "-v", "error", "-y", "-i"])
        .arg(wav)
        .args(["-c:a", "libvorbis", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-q:a", if long { "5" } else { "7" }])
        .arg(wav.with_extension("ogg"))
        .status()
        .is_ok_and(|s| s.success());
    if ok {
        let _ = std::fs::remove_file(wav);
    }
    ok
}

fn main() {
    let mut a = std::env::args().skip(1);
    let Some(dossier) = a.next().map(PathBuf::from) else {
        eprintln!("sonotheque <dossier> [début de nom]…");
        std::process::exit(2)
    };
    let (options, choix): (Vec<String>, Vec<String>) = a.partition(|a| a.starts_with("--"));
    let brut = options.iter().any(|o| o == "--wav");
    std::fs::create_dir_all(&dossier).expect("dossier de sortie");
    let mut l = catalogue();
    l.retain(|f| choix.is_empty() || choix.iter().any(|c| f.nom.starts_with(c.as_str())));
    // Les plus longs d'abord, pour que tous les coeurs finissent ensemble.
    let mut travaux: Vec<(usize, usize)> = l.iter().enumerate().flat_map(|(i, f)| (1..=f.tirages).map(move |k| (i, k))).collect();
    travaux.sort_by_key(|&(i, _)| !l[i].long);
    let (suivant, rates) = (AtomicUsize::new(0), AtomicUsize::new(0));
    std::thread::scope(|s| {
        for _ in 0..std::thread::available_parallelism().map_or(4, |n| n.get()) {
            s.spawn(|| {
                while let Some(&(i, k)) = travaux.get(suivant.fetch_add(1, Ordering::Relaxed)) {
                    let f = &l[i];
                    let nom = if f.long { f.nom.clone() } else { format!("{}-{k}", f.nom) };
                    let x = (f.f)(&mut Hasard(graine(&nom)));
                    if x.iter().flatten().any(|v| !v.is_finite()) || x.iter().flatten().all(|v| v.abs() < 1e-4) {
                        eprintln!("{nom} : son vide ou faux");
                        rates.fetch_add(1, Ordering::Relaxed);
                        continue;
                    }
                    let c = dossier.join(format!("{nom}.wav"));
                    std::fs::write(&c, wav(&x)).expect("écriture");
                    if !brut && !ogg(&c, f.long) {
                        eprintln!("{nom} : pas de ffmpeg, le son reste en .wav")
                    }
                }
            });
        }
    });
    println!("{} sons", travaux.len() - rates.load(Ordering::Relaxed));
    std::process::exit((rates.into_inner() > 0) as i32)
}
