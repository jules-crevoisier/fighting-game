//! Filme le jeu du titre au bilan, sans fenêtre, avec les vrais écrans et un vrai combat entre deux ordinateurs.
//! `cargo run --profile rapide -p fangshift --example parcours -- film.mp4 [largeur hauteur] [dossier de corps détourés]`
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
use regles::{Ordinateur, Phase};
use std::io::Write;
use std::path::Path;
use std::sync::Arc;

struct Combat {
    scene: Scene,
    ordis: [Ordinateur; 2],
    suivi: Suivi,
}
impl Combat {
    fn nouveau(d: &Donnees, p: &[Arc<Personnage>; 2], essai: u32) -> Self {
        Combat { scene: Scene::nouvelle(d, p.clone(), false), ordis: [Ordinateur::nouveau(0, 0.97 - 0.01 * essai as f64), Ordinateur::nouveau(1, 0.2)], suivi: Suivi::nouveau() }
    }
    fn tic(&mut self) {
        let [a, b] = [0, 1].map(|i| self.ordis[i].jouer(&self.scene.duel));
        self.scene.tic([a, b]);
        self.suivi.tic(&self.scene.duel, self.scene.n());
        self.scene.bruits.clear()
    }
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
        r.ui.portrait_lu(&q, i, &dossier.join("portraits").join(format!("{id}.webp"))).unwrap()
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
    let (essai, fin) = (1..40)
        .find_map(|g| {
            let mut c = Combat::nouveau(&d, &p, g);
            let mut ko = 0;
            for n in 0..60 * 300 {
                let avant = c.scene.duel.phase;
                c.tic();
                match c.scene.duel.phase {
                    Phase::Ko if avant != Phase::Ko => ko = n,
                    Phase::Fini => return (c.scene.duel.gagnant == Some(0)).then_some((g, ko)),
                    _ => {}
                }
            }
            None
        })
        .expect("aucun combat gagné");
    println!("essai {essai}, dernier coup à l'image {fin}");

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

    let mut ffmpeg = std::process::Command::new("ffmpeg")
        .args(["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-r", "30", "-s", &format!("{w}x{h}"), "-i", "-", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", &a[1]])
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
    touches.reverse();
    // PHOTOS=1 : une image de chaque écran, sans film.
    if std::env::var("PHOTOS").is_ok() {
        drop(ffmpeg.stdin.take());
        s.charge = 1.;
        for (l, nom, t) in [(Lieu::Titre, "titre", 2.5), (Lieu::Menu, "menu", 1.5), (Lieu::Choix, "choix", 1.5), (Lieu::Duel, "duel", 1.3), (Lieu::Options, "options", 1.5), (Lieu::Bilan, "bilan", 3.)] {
            s.ouvrir(l);
            if l == Lieu::Bilan {
                s.bilan = ecrans::bilan::Bilan { fiche: s.fiches[0].clone(), gagne: true, vainqueur: s.fiches[0].couleur, chiffres: vec![("Dégâts".into(), 842), ("Meilleure série".into(), 14)], note: "A".into() }
            }
            for _ in 0..(t * 60.) as i32 {
                s.tic(1. / 60.)
            }
            let mut ui = r.ui.liste();
            ui.vider([w, h]);
            regler_ui(&mut ui, &s.reglages);
            s.dessiner(&mut ui);
            Loge::nouvelle(&d, [0, 1], p.clone(), (l == Lieu::Bilan).then_some(0)).dessiner(&mut r, &d, l, t, h);
            r.vide(&ui, &vue, [w, h]);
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
        }
        return;
    }
    let mut c: Option<Combat> = None;
    let (mut attente, mut lieu, mut fini, mut saut, mut reste, mut image_) = (0f32, Lieu::Titre, false, false, 45, 0);
    let mut im = None;
    let mut loge: Option<Loge> = None;
    loop {
        for _ in 0..2 {
            s.charge = (s.charge + 0.02).min(1.);
            s.tic(1. / 60.);
            s.sons.clear();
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
                // Le milieu du combat ne se filme pas.
                if !saut && touches.len() == 1 && attente > 2. {
                    saut = true;
                    while c.scene.n() < fin - 110 {
                        c.tic()
                    }
                }
                if !fini && c.scene.duel.phase == Phase::Fini {
                    fini = true;
                    s.bilan = bilan(&c.suivi, &c.scene, &s.fiches, [0, 1]);
                    s.passer(Lieu::Bilan)
                }
            }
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
                combat(&mut ui, &c.scene, &im.camera, &c.suivi, [&s.fiches[0], &s.fiches[1]], c.scene.n() as f32, c.scene.n() > 1);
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
                    loge.as_mut().unwrap().dessiner(&mut r, &d, s.lieu, 1. / 30., h.min(w * 9 / 16))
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
        image_ += 1;
        if touches.is_empty() {
            reste -= 1
        }
        if reste == 0 || image_ > 2400 {
            break;
        }
    }
    drop(ffmpeg.stdin.take());
    ffmpeg.wait().unwrap();
    println!("{image_} images")
}
