#![windows_subsystem = "windows"]
//! Fangshift : la fenêtre, la boucle et les écrans autour du combat.
//!
//! Une image se fait dans cet ordre : attendre que l'écran soit prêt, lire les touches, avancer le combat, dessiner.
//! Les touches sont donc lues le plus tard possible : ce que le doigt fait se voit sur l'image qui suit.

mod atelier;
mod barres;
mod ecrans;
mod entrees;
mod finesse;
mod mesures;

use atelier::{Atelier, Avancee, Vue};
use barres::Suivi;
use ecrans::loge::Loge;
use ecrans::charte::{ENCRE, VERMILLON};
use ecrans::ecole::Cours;
use ecrans::lien::{bilan, combat, fiches, regler_ui};
use ecrans::suite::{Lieu, NIVEAUX, Ordre, Reglage, Reglages, Suite};
use entrees::Entrees;
use finesse::Finesse;
use mesures::Mesures;
use moteur::donnees::{Donnees, Options, Veille};
use moteur::corps;
use moteur::rendu::{self, Peau, Rendu, Tenue, Vestiaire};
use moteur::scene::{Image, Personnage, Scene};
use moteur::son::{Moment, Son, Volumes};
use moteur::ui::{Matiere, Police, Style, Ui, rect, teinte};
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
    images: Vestiaire,
}
/// Ce qui se joue : combattants, niveau, mode.
#[derive(Clone, Copy)]
struct Choix {
    qui: [usize; 2],
    niveau: usize,
    entrainement: bool,
}
struct Carte {
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    vue: wgpu::TextureFormat,
    r: Rendu,
    nom: String,
    /// Comment montrer une image : calée sur l'écran, ou sans l'attendre.
    modes: [wgpu::PresentMode; 2],
}
struct Partie {
    scene: Scene,
    image: Image,
    ordi: Ordinateur,
    suivi: Suivi,
    /// Les leçons de l'entraînement.
    cours: Option<Cours>,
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
    loge: Option<Loge>,
    /// Qui a gagné le dernier duel.
    gagnant: Option<usize>,
    atelier: Option<Atelier>,
    essai: Option<Essai>,
    /// Les deux combattants posés sur la carte, et si le second porte son autre tenue.
    poses: Option<[usize; 2]>,
    suite: Suite,
    /// Ce qui se joue vraiment.
    joue: Choix,
    /// La leçon où l'on en est : elle survit au retour au menu.
    lecon: usize,
    /// Le bilan est prêt : il attend que la mâchoire se ferme.
    fini: bool,
    /// Horloge du combat, en images : elle avance au rythme de l'écran.
    tau: f64,
    avant: Instant,
    /// Retard ou avance de l'horloge sur le temps réel, en secondes.
    ecart: f64,
    finesse: Finesse,
    /// La même pour les corps des menus, qui ne pèsent pas autant qu'un combat.
    finesse_loge: Finesse,
    /// Durée de la dernière image et période de l'écran, en millisecondes.
    dt: f32,
    periode: f32,
    m: Mesures,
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
        let reglages = Reglages {
            plein_ecran: options.plein_ecran,
            synchro: options.synchro,
            finesse: options.definition.clamp(0.5, 1.),
            lissage: options.lissage,
            ombres: options.ombres,
            volumes: [options.volume, options.musique, options.effets, options.ambiance],
            niveau,
            secousses: options.secousses,
            eclairs: options.eclairs,
            texte: options.texte.clamp(1., 1.3),
            anglais: options.langue == "en",
            mesures: options.mesures,
        };
        let suite = Suite::nouvelle(fiches(&d), choix.qui, reglages);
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
            loge: None,
            gagnant: None,
            atelier: None,
            essai: None,
            poses: None,
            suite,
            joue: choix,
            lecon: 0,
            fini: false,
            tau: 0.,
            avant: Instant::now(),
            ecart: 0.,
            finesse: Finesse::nouvelle(),
            finesse_loge: Finesse::nouvelle(),
            dt: 0.,
            periode: 16.7,
            m: Mesures::nouvelles(),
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
                let libre = [wgpu::PresentMode::Immediate, wgpu::PresentMode::Mailbox].into_iter().find(|m| c.present_modes.contains(m)).unwrap_or_default();
                let modes = [wgpu::PresentMode::Fifo, libre];
                let mode = modes[!o.synchro as usize];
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
                Ok(Carte { surface, config, vue, r, nom, modes })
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
                    let images = Vestiaire::lire(&dossier, &modele.matieres, comprime, &cache).map_err(|e| format!("{id} : {e}"))?;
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
            Ok(Pret { p, peau, tenues: r.vetir(&l.images) })
        });
        match pret {
            Ok(p) => self.prets.push(p),
            Err(e) => {
                log::error!("{e}");
                self.erreur = Some(e)
            }
        }
        self.suite.charge = self.prets.len() as f32 / self.d.fiches.len() as f32;
        if self.prets.len() == self.d.fiches.len() {
            self.lecture = None
        }
    }
    fn commencer(&mut self) {
        let c = Choix { qui: self.suite.qui, niveau: self.suite.reglages.niveau, entrainement: self.suite.entrainement };
        self.joue = c;
        let double = c.qui[0] == c.qui[1];
        let mut scene = Scene::nouvelle(&self.d, c.qui.map(|i| self.prets[i].p.clone()), c.entrainement);
        scene.doubles = [false, double];
        scene.secousses = self.suite.reglages.secousses;
        self.son.silence();
        self.son.voix(c.qui.map(|i| self.prets[i].p.id.as_str()));
        if !c.entrainement {
            scene.entrer()
        }
        let image = scene.image();
        self.partie = Some(Partie { image, scene, ordi: Ordinateur::nouveau(1, NIVEAUX[c.niveau].1), suivi: Suivi::nouveau(), cours: c.entrainement.then(|| Cours::nouveau(self.lecon)) });
        self.fini = false;
        self.tau = 0.;
        self.e.oublier();
        self.avant = Instant::now()
    }
    /// Met deux combattants sur la carte. Le même des deux côtés : le second porte son autre tenue.
    fn poser(&mut self, qui: [usize; 2]) {
        if self.poses != Some(qui) {
            let place = |i: usize, t: usize| (self.prets[i].peau.clone(), self.prets[i].tenues[t].clone());
            self.carte.as_mut().unwrap().r.placer([place(qui[0], 0), place(qui[1], (qui[0] == qui[1]) as usize)]);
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
        let synchro = self.suite.reglages.synchro;
        let (Some(c), Some(f)) = (&mut self.carte, &self.fenetre) else { return };
        let t = f.inner_size();
        if t.width > 0 && t.height > 0 {
            (c.config.width, c.config.height) = (t.width, t.height);
            c.config.present_mode = c.modes[!synchro as usize];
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
        let hz = self.fenetre.as_ref().and_then(|f| f.current_monitor()).and_then(|m| m.refresh_rate_millihertz());
        let hz = cadence(hz);
        let periode = 1. / hz;
        self.dt = dt as f32 * 1000.;
        self.periode = periode as f32 * 1000.;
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
        self.suite.tic((self.tau - avant) as f32 / 60.);
        self.obeir(el);
        self.son.moment(match self.suite.lieu {
            Lieu::Titre | Lieu::Menu => Moment::Menu,
            Lieu::Choix => Moment::Selection,
            Lieu::Duel => Moment::Versus,
            Lieu::Combat => Moment::Combat,
            Lieu::Bilan => Moment::Resultat,
            // Les options et les commandes gardent la musique de l'écran d'où elles viennent.
            _ if self.partie.is_some() => Moment::Pause,
            _ => Moment::Menu,
        });
        let Some(c) = &mut self.carte else { return };
        let ecran = [c.config.width, c.config.height];
        let ui = self.ui.get_or_insert_with(|| c.r.ui.liste());
        ui.vider(ecran);
        regler_ui(ui, &self.suite.reglages);
        let vue = prise.texture.create_view(&wgpu::TextureViewDescriptor { format: Some(c.vue), ..Default::default() });
        if self.partie.is_some() {
            self.poser(self.joue.qui)
        } else {
            self.ouvrir_loge()
        }
        let Some(c) = &mut self.carte else { return };
        let ui = self.ui.as_mut().unwrap();
        let visible = self.suite.combat_visible();
        if let Some(p) = &mut self.partie
            && visible
        {
            p.scene.aspect = ecran[0] as f32 / ecran[1] as f32;
            // Rien n'avance derrière un écran ; et après un arrêt (machine occupée), le combat reprend où il en était.
            if !self.suite.en_combat() {
                self.tau = p.scene.n() as f64
            } else if self.tau.ceil() - p.scene.n() as f64 > 5. {
                self.tau = p.scene.n() as f64 + 1.
            }
            while (p.scene.n() as f64) < self.tau - 1e-6 {
                let a = self.e.commande();
                let ordres = match &p.cours {
                    Some(c) => c.commandes(&p.scene.duel, a),
                    // Pendant les entrées, seul le joueur peut les passer.
                    None if p.scene.entrant().is_some() => [a, Commande::default()],
                    None => [a, p.ordi.jouer(&p.scene.duel)],
                };
                p.scene.tic(ordres);
                if p.scene.entrant().is_none() {
                    p.suivi.tic(&p.scene.duel, p.scene.n())
                }
                if let Some(c) = &mut p.cours {
                    p.suivi.sons.extend(c.avancer(&p.scene.duel));
                    self.lecon = c.rang()
                }
                for n in p.suivi.sons.drain(..) {
                    self.son.menu(n)
                }
                for b in p.scene.bruits.drain(..) {
                    self.son.faire(b)
                }
                self.son.suivre(&p.scene.duel)
            }
            if !self.fini && p.scene.duel.phase == Phase::Fini {
                self.fini = true;
                self.gagnant = p.scene.duel.gagnant;
                self.suite.bilan = bilan(&p.suivi, &p.scene, &self.suite.fiches, self.joue.qui);
                self.suite.passer(Lieu::Bilan);
                self.e.oublier()
            }
            let k = (self.tau - p.scene.n() as f64 + 1.).clamp(1e-3, 1.) as f32;
            p.scene.composer(k, &mut p.image);
            let e = self.suite.reglages.eclairs;
            p.image.r.blanc *= e;
            for c in &mut p.image.r.corps {
                c.blanc *= e
            }
            combat(ui, &p.scene, &p.suivi, self.joue.qui.map(|i| &self.suite.fiches[i]), p.scene.n() as f32 - 1. + k, self.suite.lieu != Lieu::Combat || self.suite.en_combat() || self.tau > 1.);
            if let Some(c) = &p.cours {
                c.dessiner(ui, &p.scene.duel, &self.suite.fiches[self.joue.qui[0]], self.suite.manette)
            }
            self.suite.dessiner(ui);
            pied(ui, &mut self.m, self.suite.reglages.mesures, &c.nom, c.r.carte_ms, self.erreur.as_deref());
            let (x, y) = (p.scene.personnage(0).clone(), p.scene.personnage(1).clone());
            if self.options.automatique && self.suite.en_combat() {
                self.finesse.image(c.r.carte_ms, self.dt, self.periode)
            }
            let part = self.options.definition.clamp(0.4, 2.) * if self.options.automatique { self.finesse.part() } else { 1. };
            let taille = ecran.map(|v| ((v as f32 * part) as u32).max(1));
            c.r.dessiner(&mut p.image, &self.d.scene.lumiere, [&x.corps, &y.corps], ui, &vue, [0, 0, ecran[0], ecran[1]], taille)
        } else {
            self.suite.dessiner(ui);
            pied(ui, &mut self.m, self.suite.reglages.mesures, &c.nom, c.r.carte_ms, self.erreur.as_deref());
            if let Some(l) = &mut self.loge {
                let h = (ecran[1] as f32).min(ecran[0] as f32 * 9. / 16.);
                // La carte n'est chronométrée qu'en combat : ici, seule une image manquée se voit.
                if self.options.automatique && self.lecture.is_none() {
                    self.finesse_loge.image(0., self.dt, self.periode)
                }
                let part = self.options.definition.clamp(0.4, 1.) * if self.options.automatique { self.finesse_loge.part() } else { 1. };
                let h = (h * part) as u32;
                l.dessiner(&mut c.r, &self.d, self.suite.lieu, self.suite.choix_menu(), (self.tau - avant) as f32 / 60., h.max(16))
            }
            c.r.vide(ui, &vue, ecran)
        }
        c.r.queue.present(prise);
        self.m.calcul(debut.elapsed().as_secs_f64());
        // Le chargement ne compte pas dans les mesures.
        if self.lecture.is_some() {
            self.recevoir();
            self.m = Mesures::nouvelles();
            self.avant = Instant::now()
        }
    }

    /// Prépare les combattants que l'écran ouvert montre en volume.
    fn ouvrir_loge(&mut self) {
        let l = self.suite.lieu;
        if self.lecture.is_some() || self.prets.len() != self.d.fiches.len() || self.erreur.is_some() || !Loge::montre(l) {
            return;
        }
        let (qui, fete) = if l == Lieu::Bilan { (self.joue.qui, self.gagnant) } else { (self.suite.qui, None) };
        if !self.loge.as_ref().is_some_and(|x| x.sert(qui, fete)) {
            self.loge = Some(Loge::nouvelle(&self.d, qui, qui.map(|i| self.prets[i].p.clone()), fete))
        }
        self.poser(qui)
    }
    /// Fait ce que les écrans demandent.
    fn obeir(&mut self, el: &ActiveEventLoop) {
        for n in std::mem::take(&mut self.suite.sons) {
            self.son.menu(n)
        }
        for o in std::mem::take(&mut self.suite.ordres) {
            match o {
                Ordre::Commencer => self.commencer(),
                Ordre::Reprendre => self.e.oublier(),
                Ordre::Montrer | Ordre::Lecon(_) => {
                    if let Some(c) = self.partie.as_mut().and_then(|p| p.cours.as_mut()) {
                        if let Ordre::Lecon(de) = o { c.tourner(de) } else { c.montrer() }
                        self.lecon = c.rang();
                        self.son.menu("onglet")
                    }
                }
                Ordre::Ranger => {
                    if self.partie.take().is_some() {
                        self.son.silence()
                    }
                }
                Ordre::Regler(r) => self.regler(r),
                Ordre::Quitter => el.exit(),
            }
        }
    }
    /// Applique un réglage tout de suite, et l'écrit dans `options.toml`.
    fn regler(&mut self, quoi: Reglage) {
        let r = self.suite.reglages;
        let (nom, v): (&str, toml_edit::Value) = match quoi {
            Reglage::PleinEcran => {
                if let Some(f) = &self.fenetre {
                    f.set_fullscreen(r.plein_ecran.then_some(Fullscreen::Borderless(None)))
                }
                ("plein_ecran", r.plein_ecran.into())
            }
            Reglage::Synchro => {
                self.options.synchro = r.synchro;
                self.recadrer();
                ("synchro", r.synchro.into())
            }
            Reglage::Finesse => {
                self.options.definition = r.finesse;
                ("definition", rond(r.finesse))
            }
            Reglage::Bords => ("lissage", (r.lissage as i64).into()),
            Reglage::Ombres => ("ombres", (r.ombres as i64).into()),
            Reglage::Volume(i) => {
                let [general, musique, effets, ambiance] = r.volumes;
                self.son.volumes(Volumes { general, musique, effets, ambiance });
                (["volume", "musique", "effets", "ambiance"][i], rond(r.volumes[i]))
            }
            Reglage::Niveau => {
                // Le combat en cours change aussi d'adversaire.
                if let Some(p) = &mut self.partie {
                    p.ordi = Ordinateur::nouveau(1, NIVEAUX[r.niveau].1)
                }
                ("niveau", NIVEAUX[r.niveau].1.into())
            }
            Reglage::Secousses => {
                if let Some(p) = &mut self.partie {
                    p.scene.secousses = r.secousses
                }
                ("secousses", rond(r.secousses))
            }
            Reglage::Eclairs => ("eclairs", rond(r.eclairs)),
            Reglage::Texte => ("texte", rond(r.texte)),
            Reglage::Langue => ("langue", if r.anglais { "en" } else { "fr" }.into()),
            Reglage::Mesures => ("mesures", r.mesures.into()),
        };
        if let Err(e) = ecrire_option(&self.dossier.join("options.toml"), nom, v) {
            log::warn!("options.toml : {e}")
        }
    }

    /// Un fichier vient d'être enregistré : le combat en cours prend les nouveaux réglages.
    fn recharger(&mut self, l: Vec<PathBuf>) {
        if self.lecture.is_some() || self.prets.is_empty() || !l.iter().any(|f| f.extension().is_some_and(|e| e == "toml" || e == "glb")) {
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
            self.suite.fiches = fiches(&self.d);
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
        let ui = self.ui.get_or_insert_with(|| c.r.ui.liste());
        ui.vider([zone[2], zone[3]]);
        regler_ui(ui, &self.suite.reglages);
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
                if p.scene.entrant().is_none() {
                    p.suivi.tic(&p.scene.duel, p.scene.n())
                }
                for n in p.suivi.sons.drain(..) {
                    self.son.menu(n)
                }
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
            let p = self.partie.as_ref().unwrap();
            combat(ui, &p.scene, &p.suivi, self.joue.qui.map(|i| &self.suite.fiches[i]), tau as f32, true)
        }
        if let Some(e) = &self.erreur {
            erreur(ui, e)
        }
        let scene = if essai { &self.essai.as_ref().unwrap().scene } else { &self.partie.as_ref().unwrap().scene };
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
        // Depuis les menus, l'atelier ouvre un combat avec les combattants choisis.
        if self.partie.is_none() {
            self.commencer()
        }
        self.suite.montrer_combat();
        let (Some(a), Some(f)) = (&mut self.atelier, &self.fenetre) else { return };
        if ouvrir {
            if let Err(e) = a.ouvrir(&self.d, &self.options.decor) {
                self.erreur = Some(e)
            }
            a.qui = self.joue.qui[0]
        }
        a.ouvert &= ouvrir;
        f.set_cursor_visible(ouvrir || f.fullscreen().is_none());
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

    fn menus(&mut self, _: &ActiveEventLoop) {
        let l = std::mem::take(&mut self.e.menus);
        self.suite.manette = self.e.manette;
        if !self.atelier.as_ref().is_some_and(|a| a.ouvert) {
            for m in l {
                self.suite.touche(m)
            }
        }
    }
    fn plein_ecran(&mut self) {
        self.suite.reglages.plein_ecran ^= true;
        self.regler(Reglage::PleinEcran)
    }
}

/// Les mesures et les erreurs, par-dessus tout le reste.
fn pied(ui: &mut Ui, m: &mut Mesures, mesures: bool, carte: &str, ms: f32, e: Option<&str>) {
    if mesures {
        m.dessiner(ui, carte, ms)
    }
    if let Some(e) = e {
        erreur(ui, e)
    }
}
fn erreur(ui: &mut Ui, e: &str) {
    let k = ui.k();
    let [l, h] = ui.ecran;
    ui.forme(&rect(0., h - 150. * k, l, 96. * k), &Matiere::papier(teinte(VERMILLON), 0.1));
    let st = Style { epais: 0., ..Style::nouveau(Police::Texte, 34. * k, ENCRE) };
    for (i, t) in e.lines().take(1).chain(e.lines().skip(1).last()).enumerate() {
        ui.texte(t, 40. * k, h - (138. - 40. * i as f32) * k, &st)
    }
}
/// Un nombre à deux décimales, sans les restes du calcul.
fn rond(v: f32) -> toml_edit::Value {
    ((v as f64 * 100.).round() / 100.).into()
}
/// Change une seule ligne du fichier : les autres et leurs explications restent.
fn ecrire_option(f: &Path, nom: &str, v: toml_edit::Value) -> Result<(), String> {
    let t = std::fs::read_to_string(f).unwrap_or_default();
    let mut d: toml_edit::DocumentMut = t.parse().map_err(|e| format!("{e}"))?;
    let decor = d.get(nom).and_then(|i| i.as_value()).map(|v| v.decor().clone());
    d[nom] = toml_edit::value(v);
    if let (Some(k), Some(v)) = (decor, d[nom].as_value_mut()) {
        *v.decor_mut() = k
    }
    std::fs::write(f, d.to_string()).map_err(|e| e.to_string())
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
                for (i, (id, _)) in self.d.fiches.iter().enumerate() {
                    if let Err(e) = c.r.ui.visages(&c.r.queue, i, &self.dossier.join("portraits"), id) {
                        log::warn!("{e}")
                    }
                }
                let comprime = c.r.comprime();
                self.carte = Some(c);
                self.lire(comprime)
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
                if !ouvert {
                    self.suite.pause()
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
                    KeyCode::F1 if bas && !event.repeat && self.suite.charge >= 1. => self.basculer_atelier(!ouvert),
                    KeyCode::F3 if bas && !event.repeat => {
                        self.suite.reglages.mesures ^= true;
                        self.regler(Reglage::Mesures)
                    }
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

/// Images par seconde de l'écran. Bureau à distance, machine virtuelle et certains pilotes annoncent 0 ou 1 : on compte alors 60.
fn cadence(millihertz: Option<u32>) -> f64 {
    millihertz.map(|v| v as f64 / 1000.).filter(|v| *v >= 20.).unwrap_or(60.)
}
#[cfg(test)]
mod essais {
    #[test]
    fn un_ecran_muet_compte_pour_soixante() {
        assert_eq!([None, Some(0), Some(1000), Some(59_940), Some(144_000)].map(super::cadence), [60., 60., 60., 59.94, 144.])
    }
}
