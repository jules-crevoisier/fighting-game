#![windows_subsystem = "windows"]
//! Fangshift : la fenêtre, la boucle et les écrans autour du combat.
//!
//! Une image se fait dans cet ordre : attendre que l'écran soit prêt, lire les touches, avancer le combat, dessiner.
//! Les touches sont donc lues le plus tard possible : ce que le doigt fait se voit sur l'image qui suit.

mod atelier;
mod barres;
mod entrees;
mod mesures;

use atelier::{Atelier, Avancee, Vue};
use barres::Barres;
use entrees::{Entrees, Menu};
use mesures::Mesures;
use moteur::donnees::{Donnees, Options, Veille};
use moteur::rendu::{self, Peau, Prete, Rendu, Tenue};
use moteur::scene::{Bruit, Image, Personnage, Scene};
use moteur::son::{Moment, Son, Volumes};
use moteur::textures::Forme;
use moteur::ui::{Police, Style, Ui, teinte};
use moteur::{corps, ui};
use regles::{Commande, Etat, NomCoup, Ordinateur, Phase};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::mpsc::{Receiver, channel};
use std::time::Instant;
use winit::application::ApplicationHandler;
use winit::event::{ElementState, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow, EventLoop};
use winit::keyboard::{KeyCode, PhysicalKey};
use winit::window::{Fullscreen, Window, WindowId};

/// Un combattant prêt : ses règles, son corps sur la carte, ses deux tenues.
struct Pret {
    p: Arc<Personnage>,
    peau: Arc<Peau>,
    tenues: [Arc<Tenue>; 2],
}
struct Lu {
    id: String,
    modele: corps::Modele,
    images: [Prete; 3],
}
#[derive(Clone, Copy, PartialEq)]
enum Ecran {
    Combat,
    Pause(usize),
    Fin(usize),
}
/// Choix du menu : combattants, niveau, mode.
#[derive(Clone, Copy)]
struct Choix {
    qui: [usize; 2],
    niveau: usize,
    entrainement: bool,
}
const NIVEAUX: [(&str, f64); 3] = [("FACILE", 0.15), ("NORMAL", 0.5), ("DIFFICILE", 0.9)];

struct Carte {
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    vue: wgpu::TextureFormat,
    r: Rendu,
    nom: String,
}
struct Partie {
    scene: Scene,
    image: Image,
    ordi: Ordinateur,
    barres: Barres,
}
/// Un coup seul, rejoué en boucle par l'atelier.
struct Essai {
    scene: Scene,
    image: Image,
    de: (usize, NomCoup),
    tau: f64,
    total: i32,
}
struct Jeu {
    dossier: PathBuf,
    options: Options,
    d: Donnees,
    veille: Veille,
    e: Entrees,
    son: Son,
    fenetre: Option<Arc<Window>>,
    carte: Option<Carte>,
    /// L'image de l'écran, prise d'avance : l'attendre bloque jusqu'au bon moment.
    prise: Option<wgpu::SurfaceTexture>,
    ui: Option<Ui>,
    lecture: Option<Receiver<Result<Lu, String>>>,
    prets: Vec<Pret>,
    partie: Option<Partie>,
    atelier: Option<Atelier>,
    essai: Option<Essai>,
    /// Les deux combattants posés sur la carte, et si le second porte son autre tenue.
    poses: Option<[usize; 2]>,
    ecran: Ecran,
    /// Ce que le menu montre, et ce qui se joue vraiment.
    choix: Choix,
    joue: Choix,
    /// Horloge du combat, en images : elle avance au rythme de l'écran.
    tau: f64,
    avant: Instant,
    /// Retard ou avance de l'horloge sur le temps réel, en secondes.
    ecart: f64,
    m: Mesures,
    montrer_mesures: bool,
    erreur: Option<String>,
}

fn main() {
    let dossier = Donnees::trouver();
    journal(dossier.as_deref());
    let fini = (|| {
        let dossier = dossier.ok_or("Le dossier « donnees » doit rester à côté du jeu. Extrais tout le contenu du fichier zip avant de le lancer.")?;
        let options = Donnees::options(&dossier)?;
        let d = Donnees::charger(&dossier, &options.decor)?;
        let son = Son::nouveau(&dossier, &options.decor, volumes(&options));
        let id = |i: usize| d.fiches.iter().position(|(n, _)| *n == options.combattants[i]).unwrap_or(i.min(d.fiches.len() - 1));
        let niveau = if options.niveau < 0.33 {
            0
        } else if options.niveau < 0.7 {
            1
        } else {
            2
        };
        let choix = Choix { qui: [id(0), id(1)], niveau, entrainement: false };
        let mut j = Jeu {
            veille: Veille::nouvelle(dossier.clone()),
            dossier,
            options,
            d,
            e: Entrees::nouvelles(),
            son,
            fenetre: None,
            carte: None,
            prise: None,
            ui: None,
            lecture: None,
            prets: vec![],
            partie: None,
            atelier: None,
            essai: None,
            poses: None,
            ecran: Ecran::Combat,
            choix,
            joue: choix,
            tau: 0.,
            avant: Instant::now(),
            ecart: 0.,
            m: Mesures::nouvelles(),
            montrer_mesures: true,
            erreur: None,
        };
        let b = EventLoop::new().map_err(|e| e.to_string())?;
        b.set_control_flow(ControlFlow::Poll);
        b.run_app(&mut j).map_err(|e| e.to_string())?;
        if let Some(c) = &j.carte {
            j.m.ecrire(&c.nom, [c.config.width, c.config.height])
        }
        j.erreur.map_or(Ok(()), Err)
    })();
    if let Err(e) = fini {
        log::error!("{e}");
        prevenir(&e)
    }
}

impl Carte {
    fn ouvrir(f: Arc<Window>, o: &Options, polices: &Path) -> Result<Self, String> {
        let mut raisons = vec![];
        // Vulkan d'abord : le chemin le plus court vers la carte. DirectX 12 sinon.
        for b in [wgpu::Backends::VULKAN, wgpu::Backends::DX12] {
            let essai = || -> Result<Carte, String> {
                let inst = wgpu::Instance::new(wgpu::InstanceDescriptor { backends: b, ..wgpu::InstanceDescriptor::new_without_display_handle() });
                let surface = inst.create_surface(f.clone()).map_err(|e| e.to_string())?;
                let a = pollster::block_on(inst.request_adapter(&wgpu::RequestAdapterOptions {
                    power_preference: wgpu::PowerPreference::HighPerformance,
                    compatible_surface: Some(&surface),
                    ..Default::default()
                }))
                .map_err(|e| e.to_string())?;
                let i = a.get_info();
                let (device, queue) = pollster::block_on(a.request_device(&rendu::demande(&a))).map_err(|e| e.to_string())?;
                device.on_uncaptured_error(Arc::new(|e| log::error!("carte graphique : {e}")));
                let c = surface.get_capabilities(&a);
                // On écrit les couleurs déjà prêtes pour l'écran : pas de conversion par la carte.
                let format = *c.formats.iter().find(|f| !f.is_srgb()).or(c.formats.first()).ok_or("écran illisible")?;
                let vue = format.remove_srgb_suffix();
                let t = f.inner_size();
                let mode = if o.synchro {
                    wgpu::PresentMode::Fifo
                } else {
                    [wgpu::PresentMode::Immediate, wgpu::PresentMode::Mailbox].into_iter().find(|m| c.present_modes.contains(m)).unwrap_or_default()
                };
                let mut config = surface.get_default_config(&a, t.width.max(1), t.height.max(1)).ok_or("écran non géré")?;
                config.format = format;
                config.present_mode = mode;
                // Une seule image d'avance : c'est elle qui sépare le doigt de l'écran.
                config.desired_maximum_frame_latency = 1;
                if vue != format {
                    config.view_formats = vec![vue]
                }
                surface.configure(&device, &config);
                let r = Rendu::nouveau(device, queue, vue, o.lissage, o.ombres, polices)?;
                let nom = format!("{} ({:?})", i.name, i.backend);
                log::info!("{nom}, {format:?}, {mode:?}, pilote {} {}", i.driver, i.driver_info);
                Ok(Carte { surface, config, vue, r, nom })
            };
            match essai() {
                Ok(c) => return Ok(c),
                Err(e) => raisons.push(format!("{b:?} : {e}")),
            }
        }
        Err(format!("Aucune carte graphique utilisable. Mets à jour le pilote de la carte.\n{}", raisons.join("\n")))
    }
}

impl Jeu {
    /// Lit tous les combattants sur d'autres fils pendant que la fenêtre s'ouvre.
    fn lire(&mut self, comprime: bool) {
        let (tx, rx) = channel();
        let l: Vec<_> = self.d.fiches.iter().map(|(id, _)| (id.clone(), self.d.combattant(id))).collect();
        let cache = self.dossier.parent().unwrap_or(&self.dossier).join("cache");
        std::thread::spawn(move || {
            for (id, dossier) in l {
                let lu = (|| {
                    let modele = corps::charger(&dossier)?;
                    let o = |n: &str| std::fs::read(dossier.join(n)).map_err(|e| format!("{id}/{n} : {e}"));
                    let (a, b) = (o("tenue-a.webp")?, o("tenue-b.webp")?);
                    let lire = |o: &[u8], f| Prete::lire(o, f, comprime, &cache);
                    let images = std::thread::scope(|s| {
                        let (x, y) = (s.spawn(|| lire(&a, Forme::Couleur)), s.spawn(|| lire(&b, Forme::Couleur)));
                        let r = lire(&modele.relief, Forme::Relief);
                        let j = |f: std::thread::ScopedJoinHandle<Result<Prete, String>>| f.join().map_err(|_| "image illisible".to_string())?;
                        Ok::<_, String>([j(x)?, j(y)?, r?])
                    })?;
                    Ok(Lu { id: id.clone(), modele, images })
                })();
                if tx.send(lu).is_err() {
                    return;
                }
            }
        });
        self.lecture = Some(rx)
    }
    fn recevoir(&mut self) {
        let Some(rx) = &self.lecture else { return };
        let Ok(l) = rx.try_recv() else { return };
        let r = &self.carte.as_ref().unwrap().r;
        let pret = l.and_then(|l| {
            let peau = r.peau(&l.modele.maillage);
            let p = Arc::new(Personnage::nouveau(&l.id, &self.d, Arc::new(l.modele.corps))?);
            let [a, b, relief] = &l.images;
            Ok(Pret { p, peau, tenues: [r.tenue(a, relief), r.tenue(b, relief)] })
        });
        match pret {
            Ok(p) => self.prets.push(p),
            Err(e) => {
                log::error!("{e}");
                self.erreur = Some(e)
            }
        }
        if self.prets.len() == self.d.fiches.len() {
            self.lecture = None;
            self.commencer()
        }
    }
    fn commencer(&mut self) {
        let c = self.choix;
        self.joue = c;
        let double = c.qui[0] == c.qui[1];
        let mut scene = Scene::nouvelle(&self.d, c.qui.map(|i| self.prets[i].p.clone()), c.entrainement);
        scene.doubles = [false, double];
        self.son.silence();
        let image = scene.image();
        self.partie = Some(Partie { image, scene, ordi: Ordinateur::nouveau(1, NIVEAUX[c.niveau].1), barres: Barres::nouvelles() });
        self.ecran = Ecran::Combat;
        self.tau = 0.;
        self.e.oublier();
        self.avant = Instant::now()
    }
    /// Met deux combattants sur la carte. Le même des deux côtés : le second porte son autre tenue.
    fn poser(&mut self, qui: [usize; 2]) {
        if self.poses != Some(qui) {
            let place = |i: usize, t: usize| (self.prets[i].peau.clone(), self.prets[i].tenues[t].clone());
            self.carte.as_mut().unwrap().r.placer([place(qui[0], 0), place(qui[1], (qui[0] == qui[1]) as usize)]);
            let r = &mut self.carte.as_mut().unwrap().r;
            let betes = qui.map(|i| self.prets[i].p.bete.as_ref().map(|b| r.peau_bete(b)));
            r.betes(betes);
            self.poses = Some(qui)
        }
    }
    fn prendre(&mut self) {
        let Some(c) = &mut self.carte else { return };
        use wgpu::CurrentSurfaceTexture::*;
        match c.surface.get_current_texture() {
            Success(t) => self.prise = Some(t),
            Suboptimal(t) => {
                drop(t);
                self.recadrer()
            }
            Outdated | Lost => self.recadrer(),
            // Fenêtre réduite : on ne fait pas tourner la machine pour rien.
            _ => std::thread::sleep(std::time::Duration::from_millis(8)),
        }
    }
    fn recadrer(&mut self) {
        self.prise = None;
        let (Some(c), Some(f)) = (&mut self.carte, &self.fenetre) else { return };
        let t = f.inner_size();
        if t.width > 0 && t.height > 0 {
            (c.config.width, c.config.height) = (t.width, t.height);
            c.surface.configure(&c.r.device, &c.config)
        }
    }

    /// Avance l'horloge du combat. Un écran n'est jamais tout à fait régulier : on compte en images d'écran entières,
    /// et on rattrape l'écart avec le temps réel sans que cela se voie.
    fn avancer(&mut self, vitesse: f64) {
        let ici = Instant::now();
        let dt = (ici - self.avant).as_secs_f64();
        self.avant = ici;
        self.m.image(dt);
        let hz = self.fenetre.as_ref().and_then(|f| f.current_monitor()).and_then(|m| m.refresh_rate_millihertz()).map_or(60., |v| v as f64 / 1000.);
        let periode = 1. / hz;
        let mut pas = dt.min(0.1);
        if self.options.synchro {
            let k = (dt / periode).round().max(1.);
            if (dt - k * periode).abs() < 0.35 * periode || dt < periode {
                pas = k * periode;
                self.ecart = (self.ecart + dt - pas).clamp(-0.05, 0.05);
                let e = self.ecart * 0.02;
                pas += e;
                self.ecart -= e
            }
            // Écran à 60, 120, 180 ou 240 : le combat tombe pile sur les images, sans jamais en sauter ni en répéter.
            let m = (hz / 60.).round().max(1.);
            if vitesse == 1. && (hz / 60. - m).abs() < 0.02 && dt < 0.1 {
                self.tau = ((self.tau * m).round() + k) / m;
                return;
            }
        }
        self.tau += pas * 60. * vitesse
    }

    fn image(&mut self, prise: wgpu::SurfaceTexture, el: &ActiveEventLoop) {
        let debut = Instant::now();
        self.e.relever();
        self.menus(el);
        let mut l = self.veille.changes();
        if let Some(a) = &mut self.atelier {
            l = a.dehors(l)
        }
        self.recharger(l);
        let ouvert = self.atelier.as_ref().is_some_and(|a| a.ouvert) && self.partie.is_some();
        let avant = self.tau;
        self.avancer(if ouvert { self.atelier.as_ref().unwrap().vitesse as f64 } else { 1. });
        if ouvert {
            return self.image_atelier(prise, self.tau - avant, debut)
        }
        self.son.moment(match self.ecran {
            _ if self.partie.is_none() => Moment::Menu,
            Ecran::Combat => Moment::Combat,
            Ecran::Pause(_) => Moment::Pause,
            Ecran::Fin(_) => Moment::Resultat,
        });
        let Some(c) = &mut self.carte else { return };
        let ecran = [c.config.width, c.config.height];
        let ui = self.ui.get_or_insert_with(|| c.r.ui.liste());
        ui.vider(ecran);
        let vue = prise.texture.create_view(&wgpu::TextureViewDescriptor { format: Some(c.vue), ..Default::default() });
        if self.partie.is_some() {
            self.poser(self.joue.qui)
        }
        let Some(c) = &mut self.carte else { return };
        let ui = self.ui.as_mut().unwrap();
        if let Some(p) = &mut self.partie {
            p.scene.aspect = ecran[0] as f32 / ecran[1] as f32;
            if self.ecran != Ecran::Combat {
                self.tau = p.scene.n() as f64
            }
            // Après un arrêt (fenêtre déplacée, machine occupée), le combat reprend où il en était.
            if self.tau.ceil() - p.scene.n() as f64 > 5. {
                self.tau = p.scene.n() as f64 + 1.
            }
            while (p.scene.n() as f64) < self.tau - 1e-6 {
                let a = self.e.commande();
                let b = if self.joue.entrainement { Commande::default() } else { p.ordi.jouer(&p.scene.duel) };
                p.scene.tic([a, b]);
                p.barres.tic(&p.scene.duel, p.scene.n());
                for b in p.scene.bruits.drain(..) {
                    self.son.faire(b)
                }
                self.son.suivre(&p.scene.duel)
            }
            if self.ecran == Ecran::Combat && p.scene.duel.phase == Phase::Fini {
                self.ecran = Ecran::Fin(0);
                self.e.oublier()
            }
            let k = (self.tau - p.scene.n() as f64 + 1.).clamp(1e-3, 1.) as f32;
            p.scene.composer(k, &mut p.image);
            p.barres.dessiner(&p.scene, ui, p.scene.n() as f32 - 1. + k);
            menu(ui, self.ecran, &self.choix, &self.d, p.scene.duel.gagnant);
            if self.montrer_mesures {
                self.m.dessiner(ui, &c.nom, c.r.carte_ms)
            }
            if let Some(e) = &self.erreur {
                erreur(ui, e)
            }
            let (x, y) = (p.scene.personnage(0).clone(), p.scene.personnage(1).clone());
            let taille = ecran.map(|v| ((v as f32 * self.options.definition.clamp(0.4, 2.)) as u32).max(1));
            c.r.dessiner(&mut p.image, &self.d.scene.lumiere, [&x.corps, &y.corps], ui, &vue, [0, 0, ecran[0], ecran[1]], taille)
        } else {
            attente(ui, self.prets.len() as f32 / self.d.fiches.len() as f32, self.erreur.as_deref());
            c.r.vide(ui, &vue, ecran)
        }
        c.r.queue.present(prise);
        self.m.calcul(debut.elapsed().as_secs_f64());
        // Le chargement ne compte pas dans les mesures.
        if self.partie.is_none() {
            self.recevoir();
            self.m = Mesures::nouvelles();
            self.avant = Instant::now()
        }
    }

    /// Un fichier vient d'être enregistré : le combat en cours prend les nouveaux réglages.
    fn recharger(&mut self, l: Vec<PathBuf>) {
        if self.partie.is_none() || !l.iter().any(|f| f.extension().is_some_and(|e| e == "toml" || e == "glb")) {
            return;
        }
        let r = (|| {
            let o = Donnees::options(&self.dossier)?;
            self.son.volumes(volumes(&o));
            self.son.relire(&o.decor);
            let d = Donnees::charger(&self.dossier, &o.decor)?;
            if d.fiches.len() != self.prets.len() {
                return Err("un combattant a été ajouté ou retiré : relance le jeu pour le voir".to_string());
            }
            // Un geste changé se relit seul ; le corps garde tout le reste.
            for (pret, (id, _)) in self.prets.iter_mut().zip(&d.fiches) {
                let touches: Vec<_> = l.iter().filter(|f| f.starts_with(d.combattant(id)) && f.extension().is_some_and(|e| e == "glb")).collect();
                let corps = if touches.is_empty() { pret.p.corps.clone() } else { Arc::new(corps::charger(&d.combattant(id))?.corps) };
                pret.p = Arc::new(Personnage::nouveau(id, &d, corps)?)
            }
            if d.fiches.iter().zip(&self.prets).any(|((id, _), p)| *id != p.p.id) {
                return Err("l'ordre des combattants a changé : relance le jeu pour le voir".to_string());
            }
            if l.iter().any(|f| f.starts_with(self.dossier.join("decors"))) || o.decor != self.options.decor {
                self.carte.as_mut().unwrap().r.decor(&d.decor, &self.dossier.join("decors").join(&o.decor), &self.dossier.parent().unwrap_or(&self.dossier).join("cache"))?
            }
            self.options = o;
            self.d = d;
            self.essai = None;
            Ok(())
        })();
        self.erreur = r.err();
        if self.erreur.is_none()
            && let Some(p) = &mut self.partie
        {
            p.scene.reprendre(&self.d, self.joue.qui.map(|i| self.prets[i].p.clone()));
            p.image = p.scene.image()
        }
    }

    /// Une image avec l'atelier ouvert : le jeu dans la partie gauche, les réglages autour.
    fn image_atelier(&mut self, prise: wgpu::SurfaceTexture, avance: f64, debut: Instant) {
        let mut a = self.atelier.take().unwrap();
        let f = self.fenetre.clone().unwrap();
        self.ecran = Ecran::Combat;
        let etat = self.essai.as_ref().map_or(Avancee::default(), |e| {
            let c = &e.scene.duel.c;
            Avancee {
                image: e.scene.n(),
                total: e.total,
                coup: (c[0].etat == Etat::Coup).then_some(c[0].t),
                degats: (e.scene.duel.physique.vie - c[1].vie) as i32,
            }
        });
        let (zone, change) = a.panneaux(&f, &self.d, etat);
        let place = self.essai.as_ref().map(|e| e.tau);
        self.recharger(change);
        let Some(c) = &self.carte else { return };
        let ecran = [c.config.width, c.config.height];
        let vue = prise.texture.create_view(&wgpu::TextureViewDescriptor { format: Some(c.vue), ..Default::default() });
        let essai = a.vue == Vue::Essai;
        let sauter = std::mem::take(&mut a.sauter);
        self.ui.get_or_insert_with(|| c.r.ui.liste()).vider([zone[2], zone[3]]);
        let qui = if essai { [a.qui, self.joue.qui[1]] } else { self.joue.qui };
        self.poser(qui);
        if essai {
            let cible = if let Some(n) = a.aller.take() { n as f64 } else { place.unwrap_or(0.) + if a.pause { sauter as f64 } else { avance } };
            self.essayer((a.qui, a.coup), cible, !a.pause && a.vitesse == 1.)
        } else if let Some(p) = &mut self.partie {
            if a.pause {
                self.tau = (p.scene.n() + sauter) as f64
            }
            if self.tau - p.scene.n() as f64 > 5. {
                self.tau = p.scene.n() as f64 + 1.
            }
            while (p.scene.n() as f64) < self.tau - 1e-6 {
                let x = self.e.commande();
                let y = if a.immobile { Commande::default() } else { p.ordi.jouer(&p.scene.duel) };
                p.scene.duel.entrainement = a.immobile;
                p.scene.tic([x, y]);
                p.barres.tic(&p.scene.duel, p.scene.n());
                for b in p.scene.bruits.drain(..) {
                    self.son.faire(b)
                }
                self.son.suivre(&p.scene.duel)
            }
        }
        let (scene, image, tau) = match &mut self.essai {
            Some(e) if essai => (&mut e.scene, &mut e.image, e.tau),
            _ => {
                let p = self.partie.as_mut().unwrap();
                (&mut p.scene, &mut p.image, self.tau)
            }
        };
        let (c, ui) = (self.carte.as_mut().unwrap(), self.ui.as_mut().unwrap());
        scene.aspect = zone[2] as f32 / zone[3] as f32;
        let k = (tau - scene.n() as f64 + 1.).clamp(1e-3, 1.) as f32;
        scene.composer(k, image);
        if !essai {
            self.partie.as_ref().unwrap().barres.dessiner(scene_de(&self.partie), ui, tau as f32)
        }
        if let Some(e) = &self.erreur {
            erreur(ui, e)
        }
        let scene = if essai { &self.essai.as_ref().unwrap().scene } else { scene_de(&self.partie) };
        let (x, y) = (scene.personnage(0).clone(), scene.personnage(1).clone());
        let image = if essai { &mut self.essai.as_mut().unwrap().image } else { &mut self.partie.as_mut().unwrap().image };
        let taille = [zone[2], zone[3]].map(|v| ((v as f32 * self.options.definition.clamp(0.4, 2.)) as u32).max(1));
        c.r.dessiner(image, &self.d.scene.lumiere, [&x.corps, &y.corps], ui, &vue, zone, taille);
        a.peindre(&c.r.device, &c.r.queue, &vue, ecran);
        c.r.queue.present(prise);
        self.m.calcul(debut.elapsed().as_secs_f64());
        let ouvert = a.ouvert;
        self.atelier = Some(a);
        if !ouvert {
            self.basculer_atelier(false)
        }
    }
    /// Amène l'essai d'un coup à l'image voulue : le même coup donne toujours le même film.
    fn essayer(&mut self, de: (usize, NomCoup), cible: f64, sons: bool) {
        let refaire = self.essai.as_ref().is_none_or(|e| e.de != de || cible > e.total as f64 || cible.ceil() < e.scene.n() as f64);
        let cible = if self.essai.as_ref().is_some_and(|e| cible > e.total as f64) { 0. } else { cible };
        if refaire {
            let mut scene = Scene::nouvelle(&self.d, [de.0, self.joue.qui[1]].map(|i| self.prets[i].p.clone()), true);
            scene.doubles = [false, de.0 == self.joue.qui[1]];
            scene.essayer(0, de.1);
            // Jusqu'où va le film : les deux corps ont fini de bouger.
            let mut d = scene.duel.clone();
            let mut total = 0;
            while total < 260 && !(d.charges.is_empty() && d.c.iter().all(|c| matches!(c.etat, Etat::Libre))) {
                d.pas([Commande::default(); 2]);
                total += 1
            }
            self.son.silence();
            self.essai = Some(Essai { image: scene.image(), scene, de, tau: 0., total: total + 12 })
        }
        let e = self.essai.as_mut().unwrap();
        e.tau = cible.clamp(0., e.total as f64);
        let mut n = 0;
        while (e.scene.n() as f64) < e.tau - 1e-6 {
            e.scene.tic([Commande::default(); 2]);
            n += 1;
            if n > 4 || !sons {
                e.scene.bruits.clear()
            }
            for b in e.scene.bruits.drain(..) {
                self.son.faire(b)
            }
        }
    }
    fn basculer_atelier(&mut self, ouvrir: bool) {
        let (Some(a), Some(f)) = (&mut self.atelier, &self.fenetre) else { return };
        if ouvrir {
            if let Err(e) = a.ouvrir(&self.d, &self.options.decor) {
                self.erreur = Some(e)
            }
            a.qui = self.joue.qui[0]
        }
        a.ouvert &= ouvrir;
        f.set_cursor_visible(ouvrir || f.fullscreen().is_none());
        self.ecran = Ecran::Combat;
        if let Some(p) = &self.partie {
            self.tau = p.scene.n() as f64;
            if !ouvrir && p.scene.duel.phase == Phase::Fini {
                self.commencer()
            }
        }
        if !ouvrir && let Some(p) = &mut self.partie {
            p.scene.duel.entrainement = self.joue.entrainement
        }
        self.essai = None;
        self.e.lacher()
    }

    fn menus(&mut self, el: &ActiveEventLoop) {
        let l = std::mem::take(&mut self.e.menus);
        if self.atelier.as_ref().is_some_and(|a| a.ouvert) {
            return;
        }
        if self.partie.is_none() {
            if l.contains(&Menu::Retour) {
                el.exit()
            }
            return;
        }
        for m in l {
            let (rang, fin) = match self.ecran {
                Ecran::Combat => {
                    if m == Menu::Retour {
                        self.choix = self.joue;
                        self.ecran = Ecran::Pause(0);
                        self.son.menu("retour")
                    }
                    continue;
                }
                Ecran::Pause(k) => (k, false),
                Ecran::Fin(k) => (k, true),
            };
            let n = LIGNES.len();
            let poser = |k: usize| if fin { Ecran::Fin(k) } else { Ecran::Pause(k) };
            match m {
                Menu::Haut | Menu::Bas => {
                    self.ecran = poser((rang + if m == Menu::Bas { 1 } else { n - 1 }) % n);
                    self.son.menu("bouge")
                }
                Menu::Gauche | Menu::Droite => {
                    let d = |v: usize, n: usize| (v + if m == Menu::Droite { 1 } else { n - 1 }) % n;
                    let c = &mut self.choix;
                    match rang {
                        1 | 2 => c.qui[rang - 1] = d(c.qui[rang - 1], self.d.fiches.len()),
                        3 => {
                            // Trois niveaux, puis l'entraînement.
                            let k = d(if c.entrainement { 3 } else { c.niveau }, 4);
                            c.entrainement = k == 3;
                            if k < 3 {
                                c.niveau = k
                            }
                        }
                        _ => continue,
                    }
                    self.son.menu("bouge")
                }
                Menu::Retour if !fin => {
                    self.ecran = Ecran::Combat;
                    self.e.oublier()
                }
                Menu::Valide => match rang {
                    0 if !fin => {
                        self.ecran = Ecran::Combat;
                        self.e.oublier()
                    }
                    0..=3 => {
                        self.son.menu("valide");
                        self.commencer();
                        return;
                    }
                    _ => el.exit(),
                },
                _ => {}
            }
        }
    }
    fn plein_ecran(&mut self) {
        if let Some(f) = &self.fenetre {
            f.set_fullscreen(if f.fullscreen().is_some() { None } else { Some(Fullscreen::Borderless(None)) })
        }
    }
}
const LIGNES: [&str; 5] = ["", "TOI", "EN FACE", "ADVERSAIRE", "QUITTER"];

fn menu(ui: &mut Ui, e: Ecran, c: &Choix, d: &Donnees, gagnant: Option<usize>) {
    let (rang, fin) = match e {
        Ecran::Combat => return,
        Ecran::Pause(k) => (k, false),
        Ecran::Fin(k) => (k, true),
    };
    let ([l, h], u) = (ui.ecran, ui.u());
    let nuit = teinte(0x0d0a1c).truncate().extend(0.62);
    ui.aplat([-0.2 * l, 0., 0.62 * l, h], 0.3, nuit, nuit, 1.);
    let x = 6. * u;
    let titre = match (fin, gagnant) {
        (false, _) => "PAUSE",
        (true, Some(0)) => "VICTOIRE",
        (true, _) => "DÉFAITE",
    };
    ui.texte(titre, x, 7. * u, &Style::nouveau(Police::Titre, 9. * u, 0xffd23c));
    for (i, nom) in LIGNES.iter().enumerate() {
        let y = (20. + 5. * i as f32) * u;
        let ici = i == rang;
        if ici {
            let c = teinte(0xff5a3c);
            ui.aplat([x - 1.5 * u, y - 1.3 * u, 40. * u, 4.4 * u], 0.3, c, c, 1.)
        }
        let st = Style { epais: 0., ..Style::nouveau(Police::Titre, 2.6 * u, 0xfff6e6) };
        ui.texte(if i == 0 { if fin { "REVANCHE" } else { "REPRENDRE" } } else { nom }, x, y, &st);
        let v = match i {
            1 | 2 => {
                let f = &d.fiches[c.qui[i - 1]].1;
                if i == 2 && c.qui[0] == c.qui[1] { &f.double } else { &f.nom }
            }
            3 if c.entrainement => "IMMOBILE",
            3 => NIVEAUX[c.niveau].0,
            _ => continue,
        };
        ui.texte(&format!("«  {v}  »"), x + 15. * u, y, &st)
    }
    let aide = [
        "Entrée : valider   ·   gauche et droite : changer   ·   changer un combattant relance le combat",
        "Flèches ou ZQSD : bouger, sauter   ·   J léger   ·   K lourd   ·   L spécial   ·   Espace : dash",
        "Artificière : L pose une charge, L la fait sauter, bas + L pour le grand spécial",
        "F1 : atelier, pour changer le jeu   ·   F3 : mesures   ·   F11 : plein écran   ·   Échap : pause",
    ];
    let st = Style::nouveau(Police::Texte, 1.9 * u, 0xfff1d6);
    for (i, t) in aide.iter().enumerate() {
        ui.texte(t, x, h - (11.6 - 2.6 * i as f32) * u, &st)
    }
}
fn scene_de(p: &Option<Partie>) -> &Scene {
    &p.as_ref().unwrap().scene
}
fn erreur(ui: &mut Ui, e: &str) {
    let u = ui.u();
    let rouge = teinte(0x8a1c2c);
    ui.aplat([0., ui.ecran[1] - 9. * u, ui.ecran[0], 5. * u], 0., rouge, rouge, 1.);
    let st = Style { epais: 0., ..Style::nouveau(Police::Texte, 2. * u, 0xffffff) };
    for (i, l) in e.lines().take(1).chain(e.lines().skip(1).last()).enumerate() {
        ui.texte(l, 2. * u, ui.ecran[1] - (8. - 2.1 * i as f32) * u, &st)
    }
}
fn attente(ui: &mut Ui, k: f32, erreur: Option<&str>) {
    let ([l, h], u) = (ui.ecran, ui.u());
    ui.texte("FANGSHIFT", l / 2., h * 0.36, &Style { cale: 0.5, ..Style::nouveau(Police::Titre, 12. * u, 0xfff6e6) });
    let (a, b) = (teinte(0x3a2d63), teinte(0xffb52e));
    ui.aplat([l / 2. - 20. * u, h * 0.6, 40. * u, 1.2 * u], 0.3, a, a, 1.);
    ui.aplat([l / 2. - 20. * u, h * 0.6, 40. * u * k, 1.2 * u], 0.3, b, b, 1.);
    let t = erreur.unwrap_or("Le premier lancement prépare les images, les suivants sont plus rapides.");
    ui.texte(t, l / 2., h * 0.6 + 3. * u, &Style { cale: 0.5, epais: 0., ..Style::nouveau(ui::Police::Texte, 2. * u, 0xc9bfe6) })
}

impl ApplicationHandler for Jeu {
    fn resumed(&mut self, el: &ActiveEventLoop) {
        if self.fenetre.is_some() {
            return;
        }
        let a = Window::default_attributes()
            .with_title("Fangshift")
            .with_inner_size(winit::dpi::LogicalSize::new(1280., 720.))
            .with_fullscreen(self.options.plein_ecran.then_some(Fullscreen::Borderless(None)));
        let r = el.create_window(a).map_err(|e| e.to_string()).and_then(|f| {
            let f = Arc::new(f);
            self.fenetre = Some(f.clone());
            let mut c = Carte::ouvrir(f, &self.options, &self.dossier.join("polices"))?;
            c.r.decor(&self.d.decor, &self.dossier.join("decors").join(&self.options.decor), &self.dossier.parent().unwrap_or(&self.dossier).join("cache"))?;
            Ok(c)
        });
        match r {
            Ok(c) => {
                self.atelier = Some(Atelier::nouveau(self.fenetre.as_ref().unwrap(), &c.r.device, c.vue));
                let comprime = c.r.comprime();
                self.carte = Some(c);
                self.lire(comprime);
                self.son.faire(Bruit::Jouer { nom: "titre".into(), vol: 0.8, cote: 0., ton: 1., retard: 0., voie: None })
            }
            Err(e) => {
                self.erreur = Some(e);
                el.exit()
            }
        }
    }
    fn window_event(&mut self, el: &ActiveEventLoop, _: WindowId, e: WindowEvent) {
        let ouvert = self.atelier.as_ref().is_some_and(|a| a.ouvert);
        if ouvert && let (Some(a), Some(f)) = (&mut self.atelier, &self.fenetre) {
            let pris = a.evenement(f, &e);
            if matches!(e, WindowEvent::KeyboardInput { .. }) && (pris || a.clavier_pris()) {
                return;
            }
        }
        match e {
            WindowEvent::CloseRequested => el.exit(),
            WindowEvent::Resized(_) => self.recadrer(),
            WindowEvent::Focused(false) => {
                self.e.lacher();
                if self.ecran == Ecran::Combat && self.partie.is_some() && !ouvert {
                    self.choix = self.joue;
                    self.ecran = Ecran::Pause(0)
                }
            }
            WindowEvent::CursorEntered { .. } => {
                if let Some(f) = &self.fenetre {
                    f.set_cursor_visible(ouvert || f.fullscreen().is_none())
                }
            }
            WindowEvent::KeyboardInput { event, .. } => {
                let PhysicalKey::Code(t) = event.physical_key else { return };
                let bas = event.state == ElementState::Pressed;
                match t {
                    KeyCode::F1 if bas && !event.repeat && self.partie.is_some() => self.basculer_atelier(!ouvert),
                    KeyCode::F3 if bas && !event.repeat => self.montrer_mesures = !self.montrer_mesures,
                    KeyCode::F11 if bas && !event.repeat => self.plein_ecran(),
                    _ => self.e.touche(t, bas, event.repeat),
                }
            }
            _ => {}
        }
    }
    /// Appelé quand toutes les touches arrivées pendant l'attente de l'écran ont été lues.
    fn about_to_wait(&mut self, el: &ActiveEventLoop) {
        if let Some(t) = self.prise.take() {
            self.image(t, el)
        }
        if !el.exiting() {
            self.prendre()
        }
    }
    fn exiting(&mut self, _: &ActiveEventLoop) {
        self.prise = None;
        self.partie = None
    }
}

fn volumes(o: &Options) -> Volumes {
    Volumes { general: o.volume, musique: o.musique, effets: o.effets, ambiance: o.ambiance }
}
/// Garde les avertissements dans `journal.txt`, à côté du jeu.
fn journal(dossier: Option<&Path>) {
    struct J(std::sync::Mutex<Option<std::fs::File>>, Instant);
    impl log::Log for J {
        fn enabled(&self, m: &log::Metadata) -> bool {
            m.level() <= log::Level::Warn || m.target().starts_with("fangshift")
        }
        fn log(&self, r: &log::Record) {
            use std::io::Write;
            if self.enabled(r.metadata()) {
                eprintln!("{}", r.args());
                if let Some(f) = self.0.lock().unwrap().as_mut() {
                    let _ = writeln!(f, "{:8.3} {} {}", self.1.elapsed().as_secs_f32(), r.level(), r.args());
                }
            }
        }
        fn flush(&self) {}
    }
    let f = dossier.and_then(Path::parent).and_then(|d| std::fs::File::create(d.join("journal.txt")).ok());
    let _ = log::set_boxed_logger(Box::new(J(f.into(), Instant::now())));
    log::set_max_level(log::LevelFilter::Info);
    std::panic::set_hook(Box::new(|p| {
        log::error!("arrêt : {p}");
        prevenir(&format!("Le jeu s'est arrêté.\n{p}\n\nLe détail est dans journal.txt, à côté du jeu."))
    }))
}
#[cfg(windows)]
fn prevenir(t: &str) {
    #[link(name = "user32")]
    unsafe extern "system" {
        fn MessageBoxW(f: isize, t: *const u16, c: *const u16, k: u32) -> i32;
    }
    let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (t, c) = (w(t), w("Fangshift"));
    unsafe { MessageBoxW(0, t.as_ptr(), c.as_ptr(), 0x10) };
}
#[cfg(not(windows))]
fn prevenir(t: &str) {
    eprintln!("{t}")
}
