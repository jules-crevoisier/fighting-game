//! Filme le jeu du titre au bilan, sans fenêtre, avec les vrais écrans et un vrai combat entre deux ordinateurs.
//! `cargo run --profile rapide -p fangshift --example parcours -- film.mp4 [largeur hauteur] [dossier de corps détourés]`
//! COURT=1 : du titre au K.O. de la troisième manche en une quarantaine de secondes, avec un SHIFT, sans passer par les options. Le son du jeu est à côté, en .wav.
//! Le son est aussi posé sur le film, sous -1 dB une fois compressé. SON=1 : ne refait que ce son, sur un film déjà tourné par la même version du jeu.
#![allow(dead_code)]
#[path = "../src/barres.rs"]
mod barres;
#[path = "../src/ecrans/mod.rs"]
mod ecrans;
#[path = "../src/entrees.rs"]
mod entrees;

use barres::Suivi;
use ecrans::lien::{bilan, combat, fiches, regler_ui};
use ecrans::suite::{Lieu, Ordre, Reglages, Suite};
use ecrans::loge::Loge;
use entrees::Menu::{self, *};
use moteur::donnees::Donnees;
use moteur::rendu::{self, Rendu, Vestiaire};
use moteur::scene::{Personnage, Scene};
use moteur::son::{Moment, Son, Volumes};
use ecrans::ecole::Cours;
use regles::{Ecole, Ordinateur, Phase};
use std::io::Write;
use std::path::Path;
use std::sync::Arc;

/// Images du début de combat montrées par le film court.
const DEBUT: i32 = 1050;

struct Combat {
    scene: Scene,
    ordis: [Ordinateur; 2],
    suivi: Suivi,
    court: bool,
    /// ECOLE=2 : cette leçon de l'entraînement, jouée par un élève sans faute.
    ecole: Option<(Cours, Ecole)>,
}
impl Combat {
    fn nouveau(d: &Donnees, p: &[Arc<Personnage>; 2], essai: u32) -> Self {
        let court = std::env::var("COURT").is_ok();
        let forces = if court { [0.86 - 0.002 * essai as f64, 0.74 + 0.001 * essai as f64] } else { [0.97 - 0.01 * essai as f64, 0.2] };
        let ecole: Option<usize> = std::env::var("ECOLE").ok().and_then(|v| v.parse().ok());
        let mut scene = Scene::nouvelle(d, p.clone(), ecole.is_some());
        if court {
            scene.entrer()
        }
        Combat { court, ecole: ecole.map(|r| (Cours::nouveau(r), Ecole::commencer(r))), scene, ordis: [Ordinateur::nouveau(0, forces[0]), Ordinateur::nouveau(1, forces[1])], suivi: Suivi::nouveau() }
    }
    fn tic(&mut self) {
        if let Some((cours, eleve)) = &mut self.ecole {
            let l = cours.commandes(&self.scene.duel, eleve.montrer(&self.scene.duel));
            self.scene.tic(l);
            self.suivi.tic(&self.scene.duel, self.scene.n());
            self.suivi.sons.extend(cours.avancer(&self.scene.duel));
            eleve.avancer(&self.scene.duel);
            return;
        }
        if self.scene.entrant().is_some() {
            return self.scene.tic(Default::default());
        }
        let [a, b] = [0, 1].map(|i| self.ordis[i].jouer(&self.scene.duel));
        self.scene.tic([a, b]);
        self.suivi.tic(&self.scene.duel, self.scene.n());
    }
    /// Jusqu'à l'image `n`, sans rien montrer ni faire entendre.
    fn sauter(&mut self, n: i32) {
        while self.scene.n() < n {
            self.tic();
            self.scene.bruits.clear()
        }
    }
}
/// Son sur deux voies, 48 000 Hz.
fn ecrire_wav(nom: &str, o: &[i16]) {
    let l = o.len() as u32 * 2;
    let mut w = b"RIFF".to_vec();
    w.extend((36 + l).to_le_bytes());
    w.extend(b"WAVEfmt \x10\0\0\0\x01\0\x02\0");
    w.extend(48000u32.to_le_bytes());
    w.extend(192000u32.to_le_bytes());
    w.extend(b"\x04\0\x10\0data");
    w.extend(l.to_le_bytes());
    o.iter().for_each(|v| w.extend(v.to_le_bytes()));
    std::fs::write(nom, w).unwrap()
}

/// Pose le son sur l'image. La compression AAC invente des crêtes que le jeu n'a pas : le son est baissé jusqu'à ce que
/// le film fini, décodé, tienne sous -1 dB comme le jeu. Ces réglages d'AAC en inventent 2 dB de moins que ceux d'origine.
fn sonoriser(film: &str, wav: &str) {
    let ff = |a: &[&str]| {
        let o = std::process::Command::new("ffmpeg").args(["-nostdin", "-hide_banner", "-y"]).args(a).output().unwrap();
        let dit = String::from_utf8_lossy(&o.stderr).into_owned();
        assert!(o.status.success(), "{dit}");
        dit
    };
    let (tmp, mut gain) = (format!("{film}.son.mp4"), 0f32);
    for _ in 0..8 {
        ff(&["-i", film, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", &format!("volume={gain}dB"), "-c:a", "aac", "-b:a", "320k", "-aac_coder", "fast", "-aac_pns", "0", "-aac_tns", "0", "-aac_is", "0", "-movflags", "+faststart", &tmp]);
        let dit = ff(&["-i", &tmp, "-map", "0:a", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"]);
        let crete: f32 = dit.rsplit_once("Peak:").and_then(|(_, r)| r.split_whitespace().next()?.parse().ok()).expect("crête du film");
        println!("son du film : gain {gain:.1} dB, crête {crete:.1} dB");
        if crete <= -1. {
            break;
        }
        gain -= crete + 1.1
    }
    std::fs::rename(tmp, film).unwrap()
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h) = (a.get(2).map_or(1280, |v| v.parse().unwrap()), a.get(3).map_or(720, |v| v.parse().unwrap()));
    let dossier = Donnees::trouver().expect("dossier donnees");
    let decor = std::env::var("DECOR").unwrap_or("ecluse".into());
    let d = Donnees::charger(&dossier, &decor).unwrap();
    let inst = wgpu::Instance::new(wgpu::InstanceDescriptor { backends: wgpu::Backends::VULKAN, ..wgpu::InstanceDescriptor::new_without_display_handle() });
    let ad = pollster::block_on(inst.request_adapter(&Default::default())).unwrap();
    let (dev, q) = pollster::block_on(ad.request_device(&rendu::demande(&ad))).unwrap();
    let f = wgpu::TextureFormat::Rgba8Unorm;
    let mut r = Rendu::nouveau(dev.clone(), q.clone(), f, 1, 1024, &dossier.join("polices")).unwrap();
    r.decor(&d.decor, &dossier.join("decors").join(&decor), Path::new("/tmp/cache")).unwrap();
    for (i, (id, _)) in d.fiches.iter().enumerate() {
        r.ui.visages(&q, i, &dossier.join("portraits"), id).unwrap()
    }
    let mut places = vec![];
    let p = [0, 1].map(|i: usize| {
        let id = &d.fiches[i].0;
        let dossier = d.combattant(id);
        let m = moteur::corps::charger(&dossier).unwrap();
        let v = Vestiaire::lire(&dossier, &m.matieres, r.comprime(), Path::new("/tmp/cache")).unwrap();
        let [tenue, _] = r.vetir(&v);
        places.push((r.peau(&m.maillage), tenue));
        Arc::new(Personnage::nouveau(id, &d, Arc::new(m.corps)).unwrap())
    });
    r.placer(places.try_into().ok().unwrap());

    // Un combat que le premier gagne, et l'image de son dernier coup.
    let essais = if std::env::var("ECOLE").is_ok() { 0 } else { 400 };
    let (essai, fin, bascule) = (1..essais)
        .find_map(|g| {
            let mut c = Combat::nouveau(&d, &p, g);
            // Le début filmé doit montrer une morsure et un relevé.
            let (mut ko, mut shift, mut mord, mut leve) = (0, 0, false, false);
            for n in 0..60 * 300 {
                let avant = c.scene.duel.phase;
                let libre = c.scene.duel.c[0].shift == 0;
                c.tic();
                c.scene.bruits.clear();
                if n < DEBUT {
                    mord |= c.scene.duel.faits.iter().any(|f| matches!(f, regles::Fait::Morsure { bloque: false, .. }));
                    leve |= c.scene.duel.c.iter().any(|c| c.etat == regles::Etat::Releve)
                }
                if libre && c.scene.duel.c[0].shift > 0 {
                    shift = n
                }
                match c.scene.duel.phase {
                    Phase::Ko if avant != Phase::Ko => ko = n,
                    Phase::Fini => return (c.scene.duel.gagnant == Some(0) && (!c.court || (180..900).contains(&(ko - shift)) && c.scene.duel.manche == 3 && mord && leve)).then_some((g, ko, shift)),
                    _ => {}
                }
            }
            None
        })
        .unwrap_or_default();
    println!("essai {essai}, dernier coup à l'image {fin}, bascule à {bascule}");
    let court = std::env::var("COURT").is_ok();
    let (mut son, mut melange) = Son::hors_ligne(&d.dossier, &decor, Volumes { general: 0.8, musique: 1., effets: 1., ambiance: 1. });
    son.voix([&p[0].id, &p[1].id]);
    let (mut entendu, mut bloc) = (vec![], [0i16; 1600]);

    let texture = |w, h, usage| {
        let size = wgpu::Extent3d { width: w, height: h, depth_or_array_layers: 1 };
        dev.create_texture(&wgpu::TextureDescriptor { label: None, size, mip_level_count: 1, sample_count: 1, dimension: wgpu::TextureDimension::D2, format: f, usage, view_formats: &[] })
    };
    use wgpu::TextureUsages as U;
    let cible = texture(w, h, U::RENDER_ATTACHMENT | U::COPY_SRC);
    let vue = cible.create_view(&Default::default());
    let corps = |nom: &str| {
        let im = image::open(Path::new(a.get(4)?).join(format!("{nom}.png"))).ok()?.to_rgba8();
        let t = texture(im.width(), im.height(), U::TEXTURE_BINDING | U::COPY_DST);
        q.write_texture(t.as_image_copy(), &im, wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(im.width() * 4), rows_per_image: None }, t.size());
        Some(t.create_view(&Default::default()))
    };
    let vide = texture(1, 1, U::TEXTURE_BINDING);

    // SON=1 : refait seulement le son d'un film déjà tourné avec les mêmes réglages, en quelques secondes.
    let son_seul = std::env::var("SON").is_ok();
    let film = if son_seul { "/dev/null" } else { a[1].as_str() };
    let mut ffmpeg = std::process::Command::new("ffmpeg")
        .args(["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-r", "30", "-s", &format!("{w}x{h}"), "-i", "-", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-f", "mp4", film])
        .stdin(std::process::Stdio::piped())
        .spawn()
        .unwrap();
    let ligne = (w * 4).next_multiple_of(256);
    let tampon = dev.create_buffer(&wgpu::BufferDescriptor { label: None, size: (ligne * h) as u64, usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ, mapped_at_creation: false });

    let reglages = Reglages { plein_ecran: true, synchro: true, finesse: 1., lissage: 4, ombres: 2048, volumes: [0.8, 1., 1., 1.], niveau: 1, secousses: 1., eclairs: 1., texte: 1., anglais: a.iter().any(|v| v == "en"), mesures: false };
    let mut s = Suite::nouvelle(fiches(&d), [0, 1], reglages);
    // Les touches, chacune après un temps de l'écran où l'on est.
    let mut touches: Vec<(f32, Lieu, Menu)> = vec![
        (2.4, Lieu::Titre, Valide),
        (1.2, Lieu::Menu, Bas),
        (0.35, Lieu::Menu, Bas),
        (0.35, Lieu::Menu, Bas),
        (0.5, Lieu::Menu, Valide),
        (1.2, Lieu::Options, Bas),
        (0.3, Lieu::Options, Bas),
        (0.3, Lieu::Options, Gauche),
        (0.12, Lieu::Options, Gauche),
        (0.12, Lieu::Options, Gauche),
        (0.6, Lieu::Options, PageApres),
        (0.9, Lieu::Options, PageApres),
        (1.0, Lieu::Options, Retour),
        (0.4, Lieu::Menu, Haut),
        (0.4, Lieu::Menu, Valide),
        (1.4, Lieu::Commandes, Bas),
        (0.4, Lieu::Commandes, Bas),
        (0.8, Lieu::Commandes, Droite),
        (1.0, Lieu::Commandes, Droite),
        (1.0, Lieu::Commandes, Retour),
        (0.2, Lieu::Menu, Haut),
        (0.2, Lieu::Menu, Haut),
        (0.4, Lieu::Menu, Valide),
        (1.4, Lieu::Choix, Valide),
        (0.7, Lieu::Choix, Droite),
        (0.4, Lieu::Choix, Gauche),
        (0.6, Lieu::Choix, Valide),
        (0.8, Lieu::Choix, Valide),
        (4.2, Lieu::Combat, Retour),
        (0.8, Lieu::Pause, Bas),
        (0.3, Lieu::Pause, Haut),
        (0.4, Lieu::Pause, Valide),
        (4.5, Lieu::Bilan, Bas),
    ];
    if court {
        touches = vec![(2.6, Lieu::Titre, Valide), (1.3, Lieu::Menu, Valide), (1.0, Lieu::Choix, Valide), (0.6, Lieu::Choix, Valide), (0.5, Lieu::Choix, Valide), (4.0, Lieu::Bilan, Bas)]
    }
    touches.reverse();
    // BANC=1 : ce que le processeur dépense par image, sur tout un combat. La carte graphique est attendue hors mesure.
    if std::env::var("BANC").is_ok() {
        drop(ffmpeg.stdin.take());
        let mut c = Combat::nouveau(&d, &p, essai);
        let mut im = c.scene.image();
        c.scene.aspect = 16. / 9.;
        let mut temps: [Vec<f32>; 5] = Default::default();
        let mut ui = r.ui.liste();
        while c.scene.duel.phase != Phase::Fini && c.scene.n() < 6000 {
            let mut t = std::time::Instant::now();
            let mut l = [0.; 5];
            let mut pas = |k: usize| {
                l[k] = t.elapsed().as_secs_f32() * 1000.;
                t = std::time::Instant::now()
            };
            c.tic();
            pas(0);
            c.scene.composer(1., &mut im);
            pas(1);
            ui.vider([1920, 1080]);
            regler_ui(&mut ui, &s.reglages);
            combat(&mut ui, &c.scene, &c.suivi, [&s.fiches[0], &s.fiches[1]], c.scene.n() as f32, true);
            pas(2);
            let (x, y) = (c.scene.personnage(0).clone(), c.scene.personnage(1).clone());
            // Sans vraie carte, dessiner est lent : une image sur vingt suffit à mesurer l'envoi.
            let dessine = c.scene.n() % 20 == 0;
            if dessine {
                r.dessiner(&mut im, &d.scene.lumiere, [&x.corps, &y.corps], &ui, &vue, [0, 0, w, h], [w, h]);
                pas(3);
                dev.poll(wgpu::PollType::wait_indefinitely()).unwrap();
            }
            l[4] = l[..3].iter().sum();
            for (k, (v, x)) in temps.iter_mut().zip(l).enumerate() {
                if k != 3 || dessine {
                    v.push(x)
                }
            }
        }
        println!("{} images", temps[4].len());
        for (nom, mut v) in ["règles et gestes", "pose et étoffes", "affichage", "envoi à la carte", "total sans l'envoi"].into_iter().zip(temps) {
            v.sort_by(f32::total_cmp);
            let a = |k: f32| v[((v.len() - 1) as f32 * k) as usize];
            println!("{nom:<20} milieu {:.3} ms, 1 sur 100 {:.3} ms, 1 sur 1000 {:.3} ms, pire {:.3} ms", a(0.5), a(0.99), a(0.999), a(1.))
        }
        return;
    }
    // PHOTOS=1 : une image de chaque écran, sans film.
    if std::env::var("PHOTOS").is_ok() {
        drop(ffmpeg.stdin.take());
        s.charge = 1.;
        let prendre = |nom: &str| {
            let mut e = dev.create_command_encoder(&Default::default());
            e.copy_texture_to_buffer(cible.as_image_copy(), wgpu::TexelCopyBufferInfo { buffer: &tampon, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ligne), rows_per_image: None } }, cible.size());
            q.submit([e.finish()]);
            tampon.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
            dev.poll(wgpu::PollType::wait_indefinitely()).unwrap();
            {
                let m = tampon.slice(..).get_mapped_range().unwrap();
                image::RgbaImage::from_fn(w, h, |x, y| { let i = (y * ligne + x * 4) as usize; image::Rgba([m[i], m[i + 1], m[i + 2], 255]) }).save(format!("{}-{nom}.png", a[1])).unwrap()
            }
            tampon.unmap()
        };
        // PHOTOS=60,200 : ces images du combat, avec l'affichage.
        let mut images: Vec<i32> = std::env::var("PHOTOS").unwrap().split(',').filter_map(|v| v.parse().ok()).filter(|n| *n > 1).collect();
        if !images.is_empty() {
            images.sort();
            let mut c = Combat::nouveau(&d, &p, essai);
            let mut im = c.scene.image();
            c.scene.aspect = w as f32 / h as f32;
            for n in images {
                while c.scene.n() < n {
                    c.tic()
                }
                let mut ui = r.ui.liste();
                ui.vider([w, h]);
                regler_ui(&mut ui, &s.reglages);
                c.scene.composer(1., &mut im);
                combat(&mut ui, &c.scene, &c.suivi, [&s.fiches[0], &s.fiches[1]], n as f32, true);
                if let Some((e, _)) = &c.ecole {
                    e.dessiner(&mut ui, &c.scene.duel, &s.fiches[0], false)
                }
                let (x, y) = (c.scene.personnage(0).clone(), c.scene.personnage(1).clone());
                r.dessiner(&mut im, &d.scene.lumiere, [&x.corps, &y.corps], &ui, &vue, [0, 0, w, h], [w, h]);
                prendre(&format!("combat-{n:04}"))
            }
            return;
        }
        let voulu = std::env::var("ECRAN").ok();
        for (l, nom, t) in [(Lieu::Titre, "titre", 2.5), (Lieu::Menu, "menu", 1.5), (Lieu::Menu, "menu-2", 1.5), (Lieu::Menu, "menu-3", 1.5), (Lieu::Menu, "menu-4", 1.5), (Lieu::Menu, "menu-5", 1.5), (Lieu::Choix, "choix", 1.5), (Lieu::Duel, "duel", 1.3), (Lieu::Options, "options", 1.5), (Lieu::Commandes, "commandes", 1.5), (Lieu::Bilan, "bilan", 3.), (Lieu::Bilan, "bilan-2", 3.)] {
            if voulu.as_ref().is_some_and(|v| !v.split(',').any(|v| v == nom)) {
                continue;
            }
            let g = (nom == "bilan-2") as usize;
            s.ouvrir(l);
            if l == Lieu::Menu {
                let n: usize = nom.chars().last().and_then(|c| c.to_digit(10)).unwrap_or(1) as usize - 1;
                while s.choix_menu() != n {
                    s.touche(Bas)
                }
            }
            if l == Lieu::Bilan {
                s.bilan = ecrans::bilan::Bilan { fiche: s.fiches[g].clone(), gagne: g == 0, vainqueur: s.fiches[g].couleur, chiffres: vec![("Dégâts".into(), 842), ("Meilleure série".into(), 14)], note: "A".into() }
            }
            for _ in 0..(t * 60.) as i32 {
                s.tic(1. / 60.)
            }
            let mut ui = r.ui.liste();
            ui.vider([w, h]);
            regler_ui(&mut ui, &s.reglages);
            if std::env::var("NU").is_ok() { ui.forme(&moteur::ui::rect(0., 0., w as f32, h as f32), &moteur::ui::Matiere::lieu([0., 0., w as f32, h as f32], false, 0., 1., glam::Vec4::ZERO)) } else { s.dessiner(&mut ui) }
            let mut loge = Loge::nouvelle(&d, [0, 1], p.clone(), (l == Lieu::Bilan).then_some(g));
            // Une fois pour entrer, une fois à sa place.
            loge.dessiner(&mut r, &d, l, s.choix_menu(), t, h);
            loge.dessiner(&mut r, &d, l, s.choix_menu(), t, h);
            r.vide(&ui, &vue, [w, h]);
            prendre(nom)
        }
        return;
    }
    let mut c: Option<Combat> = None;
    let (mut attente, mut lieu, mut fini, mut saut, mut reste, mut image_) = (0f32, Lieu::Titre, false, false, 45, 0);
    let mut im = None;
    let mut loge: Option<Loge> = None;
    let debut = std::time::Instant::now();
    loop {
        for _ in 0..2 {
            s.charge = (s.charge + 0.02).min(1.);
            s.tic(1. / 60.);
            for n in s.sons.drain(..) {
                son.menu(n)
            }
            son.moment(match s.lieu {
                Lieu::Titre | Lieu::Menu => Moment::Menu,
                Lieu::Choix => Moment::Selection,
                Lieu::Duel => Moment::Versus,
                Lieu::Combat => Moment::Combat,
                Lieu::Bilan => Moment::Resultat,
                _ => Moment::Pause,
            });
            for o in std::mem::take(&mut s.ordres) {
                match o {
                    Ordre::Commencer => {
                        let n = Combat::nouveau(&d, &p, essai);
                        im = Some(n.scene.image());
                        c = Some(n)
                    }
                    Ordre::Ranger => c = None,
                    _ => {}
                }
            }
            if s.lieu != lieu {
                lieu = s.lieu;
                attente = 0.
            }
            attente += 1. / 60.;
            if let Some((t, l, m)) = touches.last().copied()
                && l == lieu
                && attente >= t
            {
                touches.pop();
                attente = 0.;
                s.touche(m)
            }
            if let Some(c) = &mut c
                && s.en_combat()
            {
                c.tic();
                for n in c.suivi.sons.drain(..) {
                    son.menu(n)
                }
                for b in c.scene.bruits.drain(..) {
                    son.faire(b)
                }
                son.suivre(&c.scene.duel);
                // Le milieu du combat ne se filme pas.
                if !saut && touches.len() == 1 && attente > if court { DEBUT as f32 / 60. } else { 2. } {
                    saut = true;
                    son.silence();
                    c.sauter(if court { bascule - 80 } else { fin - 110 })
                }
                if !fini && c.scene.duel.phase == Phase::Fini {
                    fini = true;
                    s.bilan = bilan(&c.suivi, &c.scene, &s.fiches, [0, 1]);
                    s.passer(Lieu::Bilan)
                }
            }
            melange.remplir(&mut bloc, 2, |v| (v * 32767.) as i16);
            entendu.extend_from_slice(&bloc);
        }
        image_ += 1;
        if touches.is_empty() {
            reste -= 1
        }
        let dernier = reste == 0 || image_ > 2400;
        if son_seul {
            if dernier {
                break;
            }
            continue;
        }
        let mut ui = r.ui.liste();
        ui.vider([w, h]);
        regler_ui(&mut ui, &s.reglages);
        let nom = match s.lieu {
            Lieu::Titre => "titre",
            Lieu::Choix => "choix",
            Lieu::Duel => "duel",
            Lieu::Bilan => "bilan",
            _ => "menu",
        };
        if a.get(4).is_some() { r.ui.poser_vue(&dev, corps(nom).unwrap_or_else(|| vide.create_view(&Default::default()))) }
        match (&mut c, &mut im) {
            (Some(c), Some(im)) if s.combat_visible() => {
                c.scene.aspect = w as f32 / h as f32;
                c.scene.composer(1., im);
                combat(&mut ui, &c.scene, &c.suivi, [&s.fiches[0], &s.fiches[1]], c.scene.n() as f32, c.scene.n() > 1);
                s.dessiner(&mut ui);
                let (x, y) = (c.scene.personnage(0).clone(), c.scene.personnage(1).clone());
                r.dessiner(im, &d.scene.lumiere, [&x.corps, &y.corps], &ui, &vue, [0, 0, w, h], [w, h])
            }
            _ => {
                s.dessiner(&mut ui);
                if Loge::montre(s.lieu) {
                    let fete = (s.lieu == Lieu::Bilan).then_some(0);
                    if !loge.as_ref().is_some_and(|l| l.sert([0, 1], fete)) {
                        loge = Some(Loge::nouvelle(&d, [0, 1], p.clone(), fete))
                    }
                    loge.as_mut().unwrap().dessiner(&mut r, &d, s.lieu, s.choix_menu(), 1. / 30., h.min(w * 9 / 16))
                }
                r.vide(&ui, &vue, [w, h])
            }
        }
        let mut e = dev.create_command_encoder(&Default::default());
        e.copy_texture_to_buffer(cible.as_image_copy(), wgpu::TexelCopyBufferInfo { buffer: &tampon, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ligne), rows_per_image: None } }, cible.size());
        q.submit([e.finish()]);
        tampon.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
        dev.poll(wgpu::PollType::wait_indefinitely()).unwrap();
        {
            let m = tampon.slice(..).get_mapped_range().unwrap();
            let sortie = ffmpeg.stdin.as_mut().unwrap();
            for y in 0..h {
                sortie.write_all(&m[(y * ligne) as usize..(y * ligne + w * 4) as usize]).unwrap()
            }
        }
        tampon.unmap();
        if image_ % 10 == 0 { eprintln!("{image_} {nom} {:?}", debut.elapsed()) }
        if dernier {
            break;
        }
    }
    drop(ffmpeg.stdin.take());
    let _ = ffmpeg.wait();
    let wav = format!("{}.wav", a[1].trim_end_matches(".mp4"));
    ecrire_wav(&wav, &entendu);
    sonoriser(&a[1], &wav);
    println!("{image_} images")
}
