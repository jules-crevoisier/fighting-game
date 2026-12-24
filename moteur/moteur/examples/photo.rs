//! Rejoue des combats écrits à l'avance et enregistre des images, sans fenêtre.
//! `cargo run --release --example photo -- scenarios.json sortie [largeur hauteur] [nom]`
//! DECOR=<dossier de decors> choisit le lieu.
use moteur::{corps, donnees::Donnees, rendu, scene::{Personnage, Scene}, ui::{Police, Style}};
use regles::{BOUTONS, Commande, Ordinateur};
use std::{path::Path, sync::Arc, time::Instant};

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h) = (a.get(3).map_or(1280, |v| v.parse().unwrap()), a.get(4).map_or(720, |v| v.parse().unwrap()));
    let d = Donnees::charger(&Donnees::trouver().expect("dossier donnees"), &std::env::var("DECOR").unwrap_or("rue".into())).unwrap();
    let inst = wgpu::Instance::new(wgpu::InstanceDescriptor { backends: wgpu::Backends::VULKAN, ..wgpu::InstanceDescriptor::new_without_display_handle() });
    let ad = pollster::block_on(inst.request_adapter(&Default::default())).unwrap();
    println!("{:?}", ad.get_info());
    let (dev, q) = pollster::block_on(ad.request_device(&rendu::demande(&ad))).unwrap();
    let f = wgpu::TextureFormat::Rgba8Unorm;
    // VITE=1 : bords non lissés et ombres moyennes, pour filmer sans carte graphique.
    let vite = std::env::var("VITE").is_ok();
    let t = Instant::now();
    let mut r = rendu::Rendu::nouveau(dev.clone(), q.clone(), f, if vite { 1 } else { 4 }, if vite { 1024 } else { 2048 }, &d.dossier.join("polices")).unwrap();
    r.decor(&d.decor, &d.dossier.join("decors").join(std::env::var("DECOR").unwrap_or("rue".into())), Path::new("/tmp/cache")).unwrap();
    println!("rendu prêt en {:?}", t.elapsed());
    let cible = dev.create_texture(&wgpu::TextureDescriptor {
        label: None, size: wgpu::Extent3d { width: w, height: h, depth_or_array_layers: 1 }, mip_level_count: 1, sample_count: 1,
        dimension: wgpu::TextureDimension::D2, format: f, usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC, view_formats: &[],
    });
    let vue = cible.create_view(&Default::default());
    let scenarios: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&a[1]).unwrap()).unwrap();
    for s in scenarios.as_array().unwrap() {
        let nom = s["nom"].as_str().unwrap();
        if a.get(5).is_some_and(|n| n != nom) { continue }
        let mut places = vec![];
        let p = ["a", "b"].map(|k| {
            let t = Instant::now();
            let id = s[k].as_str().unwrap();
            let dossier = d.combattant(id);
            let m = corps::charger(&dossier).unwrap();
            let t1 = t.elapsed();
            let [tenue, _] = r.vetir(&rendu::Vestiaire::lire(&dossier, &m.matieres, r.comprime(), Path::new("/tmp/cache")).unwrap());
            println!("{id} : corps {t1:?}, tout {:?}", t.elapsed());
            places.push((r.peau(&m.maillage), tenue));
            Arc::new(Personnage::nouveau(id, &d, Arc::new(m.corps)).unwrap())
        });
        r.placer(places.try_into().ok().unwrap());
        let mut scene = Scene::nouvelle(&d, p, s["vie"].is_null() && s["ordinateurs"].is_null());
        // « crocs » : taille des deux bêtes ; « manche » : lumière et eau de cette manche.
        let crocs = s["crocs"].as_array().cloned();
        if let Some(c) = &crocs && c[0].is_number() { scene.crocs = Some([0, 1].map(|i| c[i].as_f64().unwrap() as f32)) }
        scene.duel.manche = s["manche"].as_u64().unwrap_or(1) as _;
        scene.aspect = w as f32 / h as f32;
        // « vie » : celle des deux au départ, pour voir un K.O. ; « phare » : image du tour où en est le faisceau.
        if let Some(v) = s["vie"].as_array() { for i in 0..2 { scene.duel.c[i].vie = v[i].as_f64().unwrap() } }
        if let Some(n) = s["phare"].as_i64() { scene.duel.phare = n as i32 }
        let mut im = scene.image();
        // « ordinateurs » : [niveau, niveau, graine], deux ordinateurs jouent un vrai match à la place du script.
        let mut ordi = s["ordinateurs"].as_array().map(|l| [0, 1].map(|i| Ordinateur::avec_graine(i, l[i].as_f64().unwrap(), l[2].as_u64().unwrap() * 613 + i as u64 * 17 + 3)));
        let mut garder: Vec<i64> = s["garder"].as_array().unwrap().iter().map(|v| v.as_i64().unwrap()).collect();
        // « film » : [première, dernière, pas].
        if let Some(f) = s["film"].as_array() { let f: Vec<_> = f.iter().map(|v| v.as_i64().unwrap()).collect(); garder.extend((f[0]..=f[1]).step_by(f[2] as usize)) }
        for n in 1..=*garder.iter().max().unwrap() {
            // « script » mène le premier, « script_b » le second : [de, à, bouton…].
            let ordres = ["script", "script_b"].map(|k| {
                let mut cmd = Commande::default();
                for l in s[k].as_array().into_iter().flatten() {
                    if n >= l[0].as_i64().unwrap() && n < l[1].as_i64().unwrap() {
                        for b in &l.as_array().unwrap()[2..] {
                            let i = ["gauche", "droite", "haut", "bas", "leger", "lourd", "special", "dash"].iter().position(|x| *x == b.as_str().unwrap()).unwrap();
                            cmd.mettre(BOUTONS[i], true)
                        }
                    }
                }
                cmd
            });
            // « crocs » peut aussi être une suite de [image, gauche, droite].
            if let Some(c) = &crocs && c[0].is_array() {
                let v = |k: usize, i: usize| c[k][i].as_f64().unwrap() as f32;
                let k = (1..c.len()).find(|&k| n as f32 <= v(k, 0)).unwrap_or(c.len() - 1).max(1);
                let t = ((n as f32 - v(k - 1, 0)) / (v(k, 0) - v(k - 1, 0))).clamp(0., 1.);
                scene.crocs = Some([1, 2].map(|i| v(k - 1, i) + (v(k, i) - v(k - 1, i)) * t))
            }
            // « shift » : [image, camp].
            if let Some(l) = s["shift"].as_array() && l[0].as_i64() == Some(n) { scene.bascule = Some((l[1].as_u64().unwrap() as usize, n as i32)) }
            let cmd = match &mut ordi { Some(o) => [o[0].jouer(&scene.duel), o[1].jouer(&scene.duel)], None => ordres };
            scene.tic(cmd);
            // « faits » : écrit ce qui se passe et à quelle image, pour choisir quoi photographier.
            if s["faits"].as_bool() == Some(true) { for f in &scene.duel.faits { println!("{n} {f:?}") } }
            if !garder.contains(&n) { continue }
            scene.composer(1., &mut im);
            let mut ui = r.ui.liste();
            ui.vider([w, h]);
            if std::env::var("LETTRES").is_ok() { ui.texte("COMBAT ! Éàç 42", w as f32 / 2., 90., &Style { cale: 0.5, ..Style::nouveau(Police::Titre, 80., 0xfff6e6) }) }
            let (x, y) = (scene.personnage(0).clone(), scene.personnage(1).clone());
            r.dessiner(&mut im, &d.scene.lumiere, [&x.corps, &y.corps], &ui, &vue, [0, 0, w, h], [w, h]);
            sauver(&dev, &q, &cible, w, h, &format!("{}/{nom}-{n}.png", a[2]))
        }
    }
}
fn sauver(d: &wgpu::Device, q: &wgpu::Queue, t: &wgpu::Texture, w: u32, h: u32, nom: &str) {
    let ligne = (w * 4).next_multiple_of(256);
    let b = d.create_buffer(&wgpu::BufferDescriptor { label: None, size: (ligne * h) as u64, usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ, mapped_at_creation: false });
    let mut e = d.create_command_encoder(&Default::default());
    e.copy_texture_to_buffer(t.as_image_copy(), wgpu::TexelCopyBufferInfo { buffer: &b, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ligne), rows_per_image: None } }, t.size());
    q.submit([e.finish()]);
    b.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
    d.poll(wgpu::PollType::wait_indefinitely()).unwrap();
    let m = b.slice(..).get_mapped_range().unwrap();
    let mut im = image::RgbaImage::from_fn(w, h, |x, y| { let i = (y * ligne + x * 4) as usize; image::Rgba([m[i], m[i + 1], m[i + 2], 255]) });
    im.pixels_mut().for_each(|p| p[3] = 255);
    im.save(nom).unwrap()
}
