//! Prend des photos des écrans, sans fenêtre : `cargo run --profile rapide -p fangshift --example ecrans -- sortie [largeur hauteur] [scène] [fond.jpg]`
#![allow(dead_code)]
#[path = "../src/barres.rs"]
mod barres;
#[path = "../src/ecrans/mod.rs"]
mod ecrans;
#[path = "../src/entrees.rs"]
mod entrees;

use barres::*;
use ecrans::charte;
use moteur::ui::{Dessin, Matiere, Ui, rect, teinte};
use wgpu::*;

fn affiche() -> Affiche {
    let camp = |nom: &str, c, portrait| Camp {
        nom: nom.into(),
        couleur: teinte(c),
        portrait,
        fin: portrait == 0,
        vie: 1.,
        grise: 1.,
        perte: 1.,
        crans: [0, 4],
        style: if portrait == 0 { "RYTHME" } else { "RIPOSTE" }.into(),
        serie_vue: 999.,
        serie_change: 999.,
        touche: 999.,
        ..Default::default()
    };
    Affiche { c: [camp("ILSE", 0x2fd9a8, 0), camp("BASTIEN", 0xffc043, 1)], crocs: [3., 3.], phare: None, mot: None, voyages: vec![], temps: Some(99), manches: 2, n: 100., entree: 1. }
}

fn fiches() -> Vec<charte::Fiche> {
    [
        ("ILSE", "LA MURÈNE", "Elle s’enroule, tire et mord de loin.", 0x2fd9a8, 0, [3, 4, 5]),
        ("BASTIEN", "LE DOGUE", "Il encaisse, avance, écrase.", 0xffc043, 1, [5, 2, 3]),
        ("GÉANTE", "LE BÉLIER", "Lente et lourde.", 0xd9573a, 2, [5, 1, 4]),
        ("NINJA", "LE HÉRON", "Vive, jamais là où on frappe.", 0x7fb8d8, 3, [2, 5, 3]),
        ("ARTIFICIÈRE", "LE CRAPAUD", "Elle pose ses charges et choisit le moment.", 0xe88a3a, 4, [4, 3, 4]),
        ("LUTTEUR", "LE HIBOU", "S’il t’attrape, c’est fini.", 0x4aa7b0, 5, [5, 2, 2]),
    ]
    .map(|(n, s, m, c, p, k)| charte::Fiche { nom: n.into(), surnom: s.into(), mot: m.into(), couleur: teinte(c), portrait: p, notes: k, bete: if p % 2 == 0 { ecrans::betes::Bete::Murene } else { ecrans::betes::Bete::Dogue }, ..Default::default() })
    .to_vec()
}
fn choix() -> ecrans::choix::Choix {
    ecrans::choix::Choix { fiches: fiches(), qui: [0, 1], etape: 0, niveau: "NORMAL".into(), t: 9., bouge: [9.; 2], choisi: [99.; 2], manette: false }
}

fn scenes() -> Vec<(&'static str, Box<dyn Fn(&mut Ui)>)> {
    let mut l: Vec<(&'static str, Box<dyn Fn(&mut Ui)>)> = vec![];
    l.push(("combat-debut", Box::new(|ui| affiche().dessiner(ui))));
    l.push(("combat-milieu", Box::new(|ui| {
        let mut a = affiche();
        a.crocs = [1.4, 3.];
        a.voyages = vec![Voyage { vers: 1, t: 0.55, rang: 0 }];
        a.temps = Some(47);
        a.c[0] = Camp { vie: 0.62, visage: 2, grise: 0.74, perte: 0.74, manches: 1, crans: [2, 4], oeil: Oeil::Ouvert, combo: 7, degats: 312, serie_vue: 0., serie_change: 20., ..a.c[0].clone() };
        a.c[1] = Camp { vie: 0.38, grise: 0.38, perte: 0.61, crans: [1, 3], visage: 1, oeil: Oeil::Blesse(0.7), touche: 8., ..a.c[1].clone() };
        a.dessiner(ui)
    })));
    l.push(("combat-fin", Box::new(|ui| {
        let mut a = affiche();
        a.crocs = [0., 6.];
        a.temps = Some(8);
        a.c[0] = Camp { vie: 0.14, grise: 0.3, perte: 0.3, manches: 1, crans: [4, 4], ..a.c[0].clone() };
        a.c[1] = Camp { vie: 0.55, grise: 0.55, perte: 0.55, manches: 1, crans: [3, 3], oeil: Oeil::Ouvert, shift: 0.6, combo: 14, degats: 527, serie_vue: 0., serie_change: 3., ..a.c[1].clone() };
        a.dessiner(ui)
    })));
    for (n, p) in [("combat-phare-1", barres::Phare::Annonce(0.6)), ("combat-phare-2", barres::Phare::Passage(1.))] {
        l.push((n, Box::new(move |ui| {
            Affiche { n: 80., phare: Some(p), mot: Some(barres::Mot { texte: "CONTRE", a: 0, n: 65 }), voyages: vec![barres::Voyage { vers: 0, t: 0.35, rang: 0 }, barres::Voyage { vers: 0, t: 0.7, rang: 1 }], crocs: [4., 0.], ..affiche() }.dessiner(ui)
        })));
    }
    l.push(("choix", Box::new(|ui| ecrans::choix::dessiner(&choix(), ui))));
    l.push(("choix-2", Box::new(|ui| {
        let c = ecrans::choix::Choix { etape: 1, qui: [0, 1], choisi: [9., 99.], ..choix() };
        ecrans::choix::dessiner(&c, ui)
    })));
    l.push(("titre", Box::new(|ui| ecrans::titre::dessiner(ui, 3., teinte(0x2fd9a8), false, 1.))));
    l.push(("menu", Box::new(|ui| ecrans::menu::dessiner(ui, [&fiches()[0], &fiches()[1]], 0, 9., 9., Default::default(), false))));
    l.push(("duel", Box::new(|ui| { let f = fiches(); ecrans::duel::dessiner(ui, [&f[0], &f[1]], 1.2) })));
    l.push(("pause", Box::new(|ui| { affiche().dessiner(ui); ecrans::pause::dessiner(ui, &ecrans::pause::MOTS, 1, 9., 9., teinte(0x2fd9a8), true) })));
    l.push(("pause-ecole", Box::new(|ui| ecrans::pause::dessiner(ui, &ecrans::pause::ECOLE, 2, 9., 9., teinte(0x2fd9a8), false))));
    // Les douze leçons d'un coup : chaque phrase doit tenir.
    for (n, de, manette) in [("ecole-1", 0, false), ("ecole-2", 6, true)] {
        l.push((n, Box::new(move |ui| {
            for i in 0..6 {
                let mut c = ecrans::ecole::Cours::nouveau(de + i);
                (0..60).for_each(|_| c.vieillir());
                let k = ui.k();
                ui.sous(glam::Affine2::from_translation(glam::vec2(0., (165. * i as f32 - 150.) * k)), |ui| c.bande(ui, 1, &fiches()[0], manette))
            }
        })));
    }
    for (n, m, t) in [("annonce-round", "ROUND 1", 0.5), ("annonce-combat", "COMBAT !", 0.3), ("annonce-ko", "K.O.", 1.1)] {
        l.push((n, Box::new(move |ui| { affiche().dessiner(ui); ecrans::annonces::dessiner(ui, m, t, 9., None) })));
    }
    l.push(("bilan", Box::new(|ui| {
        let b = ecrans::bilan::Bilan { fiche: fiches()[0].clone(), gagne: true, vainqueur: teinte(0x2fd9a8), chiffres: [("Dégâts", 842), ("Meilleure série", 14), ("Crocs pris", 11), ("Secondes", 68)].map(|(a, b)| (a.to_string(), b)).to_vec(), note: "A".into() };
        ecrans::bilan::dessiner(ui, &b, 0, 9., 9., false)
    })));
    l.push(("options", Box::new(|ui| {
        use ecrans::options::*;
        let m = |n: &str, a: &str, v: &str| Ligne { nom: n.into(), aide: a.into(), valeur: Valeur::Mot(v.into()) };
        let l = [m("PLEIN ÉCRAN", "Le jeu prend tout l’écran.", "OUI"), m("SYNCHRO VERTICALE", "", "OUI"), Ligne { nom: "DÉFINITION".into(), aide: "Part de la définition de l’écran. Moins, c’est plus rapide.".into(), valeur: Valeur::Part(0.75) }, m("LISSAGE", "", "X 4"), m("OMBRES", "", "FINES")];
        dessiner(ui, &fiches()[0], &Options { onglets: &["IMAGE", "SON", "JEU"], onglet: 0, lignes: &l, ici: 2, t: 9., bouge: 9., tourne: 9., vie: Default::default(), manette: false })
    })));
    for (n, page, ici, qui, manette) in [("commandes", 0, 2, 0, false), ("commandes-tenir", 1, 2, 1, true), ("commandes-ruser", 2, 1, 0, false), ("commandes-corps", 3, 7, 1, true)] {
        l.push((n, Box::new(move |ui| {
            let f = charte::Fiche { couts: [1, 1, 1, 1, 2, 3], ..fiches()[qui].clone() };
            ecrans::commandes::dessiner(ui, &f, &ecrans::commandes::Commandes { page, ici, t: 9., bouge: 9., tourne: 9., vie: ecrans::betes::Vie { t: 1., gueule: 0.6, vers: glam::vec2(-0.9, 0.3) }, manette })
        })));
    }
    for (n, f) in [("machoire-1", 0.45), ("machoire-2", 0.8), ("machoire-3", 1.)] {
        l.push((n, Box::new(move |ui| charte::machoire(ui, f, [teinte(0x2fd9a8), teinte(0xffc043)]))));
    }
    for (n, f) in [("balai-1", 0.5), ("balai-2", 0.85), ("balai-3", 1.4)] {
        l.push((n, Box::new(move |ui| charte::balai(ui, f))));
    }
    l
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h) = (a.get(2).map_or(1920, |v| v.parse().unwrap()), a.get(3).map_or(1080, |v| v.parse().unwrap()));
    let inst = Instance::new(InstanceDescriptor { backends: Backends::VULKAN, ..InstanceDescriptor::new_without_display_handle() });
    let ad = pollster::block_on(inst.request_adapter(&Default::default())).unwrap();
    let (d, q) = pollster::block_on(ad.request_device(&moteur::rendu::demande(&ad))).unwrap();
    let f = TextureFormat::Rgba8Unorm;
    let dossier = moteur::donnees::Donnees::trouver().expect("dossier donnees");
    let t = std::time::Instant::now();
    let mut dessin = Dessin::nouveau(&d, &q, f, &dossier.join("polices")).unwrap();
    println!("lettres prêtes en {:?}", t.elapsed());
    let texture = |w, h, u| {
        d.create_texture(&TextureDescriptor { label: None, size: Extent3d { width: w, height: h, depth_or_array_layers: 1 }, mip_level_count: 1, sample_count: 1, dimension: TextureDimension::D2, format: f, usage: u, view_formats: &[] })
    };
    for (i, n) in ["ilse", "bastien", "colosse", "ninja", "artificiere", "lutteur"].iter().enumerate() {
        let _ = dessin.visages(&q, i, &dossier.join("portraits"), n);
    }
    let lire = |p: &str| {
        let im = image::open(p).unwrap().to_rgba8();
        let t = texture(im.width(), im.height(), TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_DST);
        q.write_texture(t.as_image_copy(), &im, TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(im.width() * 4), rows_per_image: None }, t.size());
        t.create_view(&Default::default())
    };
    let cible = texture(w, h, TextureUsages::RENDER_ATTACHMENT | TextureUsages::COPY_SRC);
    let vue = cible.create_view(&Default::default());
    let voulue = a.get(4).filter(|s| *s != "-");
    for (nom, scene) in scenes() {
        if voulue.is_some_and(|v| !nom.starts_with(v.as_str())) {
            continue;
        }
        let mut ui = dessin.liste();
        ui.vider([w, h]);
        // LANGUE=en, TEXTE=1.3 : l'anglais et le petit texte agrandi, où un mot trop long se voit.
        if std::env::var("LANGUE").is_ok_and(|v| v == "en") {
            ui.langue = Some(ecrans::langue::anglais)
        }
        ui.gros = std::env::var("TEXTE").ok().and_then(|v| v.parse().ok()).unwrap_or(1.);
        // Un fond de combat, ou des corps détourés dont l'écran se sert lui-même.
        let detoure = format!("/tmp/vues/{}.png", nom.split('-').next().unwrap());
        let fond = !std::path::Path::new(&detoure).exists();
        dessin.poser_vue(&d, lire(if fond { a.get(5).map_or("/tmp/photos/fond-84.png", |s| s) } else { &detoure }));
        if fond {
            let r = [0., 0., w as f32, h as f32];
            ui.forme(&rect(r[0], r[1], r[2], r[3]), &Matiere::vue(r))
        }
        let t = std::time::Instant::now();
        scene(&mut ui);
        println!("{nom} : {:?}", t.elapsed());
        dessin.preparer(&d, &q, &ui, [w, h]);
        let mut e = d.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                color_attachments: &[Some(RenderPassColorAttachment { view: &vue, depth_slice: None, resolve_target: None, ops: Operations { load: LoadOp::Clear(Color { r: 0.07, g: 0.19, b: 0.18, a: 1. }), store: StoreOp::Store } })],
                ..Default::default()
            });
            dessin.dessiner(&mut p)
        }
        let ligne = (w * 4).next_multiple_of(256);
        let b = d.create_buffer(&BufferDescriptor { label: None, size: (ligne * h) as u64, usage: BufferUsages::COPY_DST | BufferUsages::MAP_READ, mapped_at_creation: false });
        e.copy_texture_to_buffer(cible.as_image_copy(), TexelCopyBufferInfo { buffer: &b, layout: TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ligne), rows_per_image: None } }, cible.size());
        q.submit([e.finish()]);
        b.slice(..).map_async(MapMode::Read, |r| r.unwrap());
        d.poll(PollType::wait_indefinitely()).unwrap();
        let m = b.slice(..).get_mapped_range().unwrap();
        let o: Vec<u8> = (0..h).flat_map(|y| m[(y * ligne) as usize..(y * ligne + w * 4) as usize].iter().copied()).collect();
        let mut im = image::RgbaImage::from_raw(w, h, o).unwrap();
        im.pixels_mut().for_each(|p| p[3] = 255);
        im.save(format!("{}/{nom}.png", a[1])).unwrap()
    }
}
