//! L'atelier : change le jeu pendant qu'il tourne. F1 l'ouvre et le ferme.
//!
//! Il modifie les fichiers de `donnees`, les mêmes que ceux qu'on ouvre à la main : les commentaires et l'ordre restent.
//! Chaque changement est enregistré tout de suite, et Ctrl+Z le défait.

use egui::{Align2, Color32, FontId, Rect, RichText, Sense, Ui, pos2, vec2};
use moteur::donnees::Donnees;
use regles::{COUPS, NomCoup};
use std::path::{Path, PathBuf};
use toml_edit::{Array, DocumentMut, Item, Value};
use winit::window::Window;

const ORANGE: Color32 = Color32::from_rgb(255, 181, 46);
const GRIS: Color32 = Color32::from_rgb(150, 142, 178);
const PHASES: [(&str, &str, Color32); 3] = [
    ("debut", "Élan", Color32::from_rgb(74, 140, 255)),
    ("actif", "Touche", Color32::from_rgb(255, 77, 60)),
    ("retour", "Retour", Color32::from_rgb(118, 108, 150)),
];

/// Un réglage expliqué : clé, nom, aide, bornes du curseur (0 et 0 : pas de curseur).
type Mot<'a> = (&'a str, &'a str, &'a str, f64, f64);
const COUP: &[Mot] = &[
    ("degats", "Dégâts", "Vie retirée. Une barre pleine vaut 1000.", 0., 500.),
    ("debut", "Élan", "Images avant que le coup touche. 60 images font une seconde.", 1., 40.),
    ("actif", "Touche", "Images pendant lesquelles il peut toucher.", 1., 12.),
    ("retour", "Retour", "Images pour revenir en garde.", 1., 50.),
    ("gel", "Arrêt à l'impact", "Images où tout se fige quand il touche.", 0., 30.),
    ("fort", "Poids", "Force du coup à l'image et à l'oreille.", 0., 2.),
    ("etourdi", "Sonné", "Images où l'adversaire touché ne peut rien faire.", 0., 60.),
    ("bloque", "Bloqué", "Images où l'adversaire en garde ne peut rien faire.", 0., 50.),
    ("recul", "Recul infligé", "En mètres.", 0., 2.),
    ("avance", "Avance", "Distance rattrapée pendant le coup, en mètres.", 0., 2.),
    ("pas", "Images du pas", "Durée du pas qui porte le coup.", 1., 10.),
    ("reaction", "Réaction", "Ce que fait le corps touché.", 0., 0.),
    ("hauteur", "Garde", "Milieu se bloque toujours, haut se bloque debout, bas se bloque accroupi.", 0., 0.),
    ("suite", "S'enchaîne avec", "Ce qui peut couper ce coup quand il a touché.", 0., 0.),
    ("lance", "Projection", "Vitesse donnée au corps projeté : devant, puis vers le haut.", 0., 0.),
    ("plafond", "Hauteur touchée", "Jusqu'où il touche un adversaire au-dessus de lui, en mètres.", 0., 3.),
    ("marteau", "Écrase au sol", "Au lieu de projeter.", 0., 0.),
    ("air", "Coup aérien", "Se joue pendant un saut.", 0., 0.),
];
const ECLAT: &[Mot] = &[
    ("taille", "Taille de l'éclat", "En mètres.", 0.1, 4.),
    ("angle", "Direction de l'éclat", "En radians : 0 vers l'avant, 1,57 vers le haut.", -3.2, 3.2),
    ("lames", "Forme de l'éclat", "Les formes se règlent dans la page Image.", 0., 0.),
    ("attente", "Attente de l'éclat", "Images entre l'impact et l'éclat.", 0., 12.),
    ("geste", "Animation", "Fichier joué, dans le dossier gestes du combattant.", 0., 0.),
    ("ouverture", "Membre tendu", "Angle du coude ou du genou à l'impact : 180 est tout droit.", 90., 180.),
    ("bascule", "Corps penché", "Pendant un coup aérien, en radians.", -1., 1.),
    ("jambe", "Direction de la jambe", "À l'impact : devant, puis hauteur.", 0., 0.),
    ("trace", "Trace du membre", "", 0., 0.),
    ("axe", "axe", "Axe de rotation de la trace.", 0., 0.),
    ("part", "part", "Part du rayon couverte.", 0., 1.),
];
const REGLE: &[Mot] = &[
    ("vie", "Vie", "", 100., 3000.),
    ("mur", "Demi-longueur de la rue", "En mètres.", 2., 10.),
    ("largeur", "Écart entre deux corps", "En mètres.", 0.2, 1.2),
    ("aise", "Écart en garde", "Celui que deux corps trop serrés reprennent, en mètres.", 0.2, 1.4),
    ("depart", "Distance de départ", "De chacun au centre, en mètres.", 0.5, 4.),
    ("manches", "Manches à gagner", "", 1., 5.),
    ("duree", "Durée d'une manche", "En secondes.", 10., 180.),
    ("gros_plan", "Gros plan", "Images du gros plan du grand spécial.", 0., 90.),
    ("charge", "Début du gros plan", "Image du grand spécial où il commence.", 0., 30.),
    ("marche", "Marche", "Mètres par seconde.", 0.5, 8.),
    ("recule", "Marche arrière", "Mètres par seconde.", 0.5, 8.),
    ("course", "Course", "Mètres par seconde.", 1., 12.),
    ("saut", "Saut", "Vitesse de départ, en mètres par seconde.", 3., 16.),
    ("super_saut", "Grand saut", "", 3., 20.),
    ("double_saut", "Double saut", "", 3., 16.),
    ("saut_lateral", "Saut de côté", "", 0., 8.),
    ("poursuite", "Saut de poursuite", "Vitesse maximale pour suivre un corps projeté.", 5., 25.),
    ("pesanteur", "Pesanteur", "Plus haut : les sauts retombent plus vite.", 5., 60.),
    ("envols", "Coups sur un corps en l'air", "Au-delà, il ne peut plus être touché.", 1., 30.),
    ("tampon", "Mémoire des touches", "Une touche trop tôt compte encore pendant ce nombre d'images.", 0., 30.),
    ("degressif", "Dégâts perdus par coup", "Dans une même série.", 0., 0.3),
    ("degats_mini", "Dégâts minimum", "Part gardée à la fin d'une longue série.", 0., 1.),
    ("meche", "Mèche", "Images au sol avant que la charge explose seule.", 1., 240.),
    ("rayon", "Portée de l'explosion", "En mètres.", 0.2, 4.),
    ("charges.poids", "Chute de la charge", "Plus haut : le lancer fait une cloche plus haute.", 0.002, 0.04),
    ("vol", "Durée du vol", "En images, lancée du sol.", 5., 80.),
    ("vol_air", "Durée du vol, en l'air", "En images.", 5., 80.),
    ("portees", "Distance du lancer", "En arrière, sans direction, en avant.", 0., 0.),
    ("degats", "Dégâts de l'explosion", "", 0., 500.),
    ("gel", "Arrêt à l'explosion", "Images où tout se fige.", 0., 30.),
    ("bloque", "Bloqué par l'explosion", "Images où l'adversaire en garde ne peut rien faire.", 0., 50.),
    ("souffle", "Projection", "Vitesse donnée au corps soufflé : de côté, puis vers le haut.", 0., 0.),
    ("degats_vol", "Dégâts au vol", "Quand la charge touche avant d'exploser.", 0., 300.),
    ("gel_vol", "Arrêt au vol", "", 0., 30.),
    ("etourdi_vol", "Sonné au vol", "", 0., 60.),
    ("bloque_vol", "Bloqué au vol", "", 0., 50.),
    ("lancer", "Lancer", "Image où la charge part, puis durée du geste.", 0., 0.),
    ("lancer_air", "Lancer en l'air", "Image où la charge part, puis durée du geste.", 0., 0.),
    ("declencher", "Déclencher", "Image où l'explosion est demandée, puis durée du geste.", 0., 0.),
    ("leger", "Touche léger", "", 0., 0.),
    ("lourd", "Touche lourd", "", 0., 0.),
];
const IMAGE: &[Mot] = &[
    ("hauteur", "Hauteur visible", "Plus petit : plus près des combattants.", 1.5, 6.),
    ("marge", "Marge", "Mètres gardés autour d'eux.", 0.5, 4.),
    ("oeil", "Hauteur de l'œil", "", 0.2, 3.),
    ("vitesse", "Vitesse de la caméra", "", 0.01, 1.),
    ("vitesse_air", "Vitesse en l'air", "", 0.01, 1.),
    ("ouverture", "Angle de vue", "En degrés.", 8., 70.),
    ("camera.bord", "Bord de la rue", "La caméra ne montre jamais plus loin, en mètres.", 2., 12.),
    ("bord", "Couleur du liseré", "", 0., 0.),
    ("position", "Place du soleil", "Côté, hauteur, devant.", 0., 0.),
    ("ambiance", "Teinte des ombres", "", 0., 0.),
    ("sol", "Lumière du sol", "", 0., 0.),
    ("ciel", "Ciel", "", 0., 0.),
    ("force_bord", "Force du liseré", "", 0., 2.),
    ("largeur_bord", "Largeur du liseré", "", 0., 0.03),
    ("contour", "Épaisseur du trait", "", 0., 0.01),
    ("interieur", "Traits intérieurs", "Part de l'épaisseur du trait.", 0., 1.),
    ("taille", "Taille de la charge", "Rayon, en mètres.", 0.03, 0.5),
    ("coque", "Coque", "", 0., 0.),
    ("ombre", "Coque à l'ombre", "", 0., 0.),
    ("fer", "Cerclage", "", 0., 0.),
    ("alerte", "Prête à sauter", "", 0., 0.),
    ("feu", "Feu", "", 0., 0.),
    ("lame", "Éclat", "", 0., 0.),
    ("fumee", "Fumée", "", 0., 0.),
    ("poussiere", "Poussière", "", 0., 0.),
    ("penche", "Buste penché en course", "En radians.", 0., 1.),
    ("foulee", "Foulée", "Images de course par mètre.", 5., 25.),
];
const FICHE: &[Mot] = &[
    ("nom", "Nom", "", 0., 0.),
    ("double", "Nom du double", "Quand les deux camps prennent le même.", 0., 0.),
    ("mot", "Présentation", "", 0., 0.),
    ("allure", "Allure", "Vitesse de déplacement : 1 est la normale.", 0.4, 2.),
    ("saisie", "Écart de prise", "Mètres entre les deux corps quand il tient l'autre.", 0.7, 1.3),
    ("charges", "Charges explosives", "Son spécial en lance une ; le grand spécial passe sur bas + spécial.", 0., 0.),
    ("corps", "Largeur du corps", "En mètres.", 0.1, 1.),
    ("matiere", "Son des coups", "", 0., 0.),
    ("poids", "Son des pas", "", 0., 0.),
    ("couleurs.corps", "Corps à l'impact", "", 0., 0.),
    ("gerbe", "Étincelles", "", 0., 0.),
    ("lame", "Éclat", "", 0., 0.),
    ("arc", "Trace", "", 0., 0.),
    ("lueur", "Lueur", "", 0., 0.),
    ("impact", "Image d'impact", "", 0., 0.),
    ("aura", "Aura", "", 0., 0.),
    ("voile", "Voile du grand spécial", "", 0., 0.),
    ("hauteur", "Hauteur", "", 0., 2.),
    ("decalage", "Décalage", "", -1., 1.),
    ("recul", "Recul de la caméra", "", 0.5, 2.),
    ("cote", "Côté", "", -1., 1.),
    ("descente", "Descente", "", 0., 4.),
];
const DECOR: &[Mot] = &[
    ("nom", "Nom", "", 0., 0.),
    ("largeur", "Largeur", "En mètres.", 1., 60.),
    ("hauteur", "Hauteur", "En mètres.", 1., 40.),
    ("bas", "Bas de l'image", "Hauteur du bord inférieur, en mètres.", -5., 5.),
    ("recul", "Distance", "Derrière les combattants, en mètres.", 1., 60.),
];
const TITRES: &[(&str, &str)] = &[
    ("physique", "Mouvements et manches"),
    ("serie", "Séries automatiques"),
    ("camera", "Caméra"),
    ("lumiere", "Lumière et traits"),
    ("course", "Course"),
    ("lames", "Formes des éclats"),
    ("charges", "Charge explosive"),
    ("couleurs", "Couleurs"),
    ("victoire", "Pose de victoire"),
    ("gros_plan", "Gros plan"),
];
/// Valeurs possibles d'un réglage qui se choisit dans une liste.
fn choix(cle: &str) -> &'static [&'static str] {
    match cle {
        "reaction" => &["haut", "ventre", "envol", "fauche"],
        "hauteur" => &["milieu", "haut", "bas"],
        "matiere" => &["poing", "gant", "glace", "metal"],
        "poids" => &["vif", "normal", "lourd"],
        _ => &[],
    }
}
pub fn nom_coup(n: NomCoup) -> &'static str {
    match n {
        NomCoup::Jab => "Direct avant",
        NomCoup::Cross => "Direct arrière",
        NomCoup::Hook => "Crochet",
        NomCoup::Kick => "Coup de pied",
        NomCoup::Uppercut => "Uppercut",
        NomCoup::Sweep => "Balayage",
        NomCoup::Percee => "Spécial",
        NomCoup::Super => "Grand spécial",
        NomCoup::AirPunch => "Poing aérien",
        NomCoup::AirKick => "Pied aérien",
        NomCoup::AirUppercut => "Montant aérien",
        NomCoup::AirSmash => "Plongeant aérien",
        NomCoup::PetitBas => "Petit coup bas",
        NomCoup::Plongeant => "Plongeant",
        NomCoup::Assaut => "Assaut blindé",
        NomCoup::Riposte => "Riposte",
        NomCoup::ContreLeger => "Contre léger",
        NomCoup::ContreLourd => "Contre lourd",
    }
}

struct Fichier {
    chemin: PathBuf,
    doc: DocumentMut,
    /// Le texte tel qu'il est sur le disque, et tel qu'il était à l'ouverture.
    texte: String,
    origine: String,
}
impl Fichier {
    fn ouvrir(chemin: PathBuf) -> Option<Self> {
        let texte = std::fs::read_to_string(&chemin).ok()?;
        Some(Fichier { doc: texte.parse().ok()?, origine: texte.clone(), texte, chemin })
    }
    fn lire(&self, l: &[&str]) -> Option<&Item> {
        l.iter().try_fold(self.doc.as_item(), |t, k| t.get(k))
    }
    /// Change une valeur sans toucher à ce qui l'entoure.
    fn poser(&mut self, l: &[&str], mut v: Value) {
        let mut t = self.doc.as_item_mut();
        for k in l {
            t = &mut t[*k]
        }
        if let Some(a) = t.as_value() {
            *v.decor_mut() = a.decor().clone()
        }
        *t = Item::Value(v)
    }
    fn retirer(&mut self, l: &[&str]) {
        let (cle, parents) = l.split_last().unwrap();
        let mut t = self.doc.as_item_mut();
        for k in parents {
            let Some(x) = t.get_mut(k) else { return };
            t = x
        }
        if let Some(t) = t.as_table_like_mut() {
            t.remove(cle);
        }
        // Une rubrique vide n'a plus de raison d'être.
        if parents.len() > 1 && t.as_table_like().is_some_and(|t| t.is_empty()) {
            self.retirer(parents)
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Page {
    Coups,
    Combattant,
    Regles,
    Image,
    Decor,
}
/// Ce que montre la vue pendant que l'atelier est ouvert.
#[derive(Clone, Copy, PartialEq)]
pub enum Vue {
    /// Un coup seul, rejoué en boucle.
    Essai,
    /// Le combat, qu'on joue pour de vrai.
    Combat,
}
struct Pas {
    fichier: usize,
    avant: String,
    apres: String,
    cle: String,
    quand: f64,
}

pub struct Atelier {
    pub ouvert: bool,
    pub page: Page,
    pub vue: Vue,
    pub qui: usize,
    pub coup: NomCoup,
    /// Ce coup est un spécial à charges.
    charge: bool,
    /// Vitesse du temps, et arrêt.
    pub vitesse: f32,
    pub pause: bool,
    /// Images à avancer d'un coup, demandées par les boutons.
    pub sauter: i32,
    /// Image où se placer dans l'essai.
    pub aller: Option<i32>,
    pub immobile: bool,
    pour_tous: bool,
    fichiers: Vec<Fichier>,
    faits: Vec<Pas>,
    defaits: Vec<Pas>,
    lames: Vec<String>,
    gestes: Vec<String>,
    gestes_de: usize,
    ctx: egui::Context,
    etat: egui_winit::State,
    peintre: egui_wgpu::Renderer,
    sortie: Option<(Vec<egui::ClippedPrimitive>, egui::TexturesDelta, f32)>,
}

/// L'avancement de l'essai, pour le dessiner.
#[derive(Clone, Copy, Default)]
pub struct Avancee {
    pub image: i32,
    pub total: i32,
    /// Image du coup, sans les arrêts.
    pub coup: Option<i32>,
    pub degats: i32,
}

impl Atelier {
    pub fn nouveau(f: &Window, d: &wgpu::Device, format: wgpu::TextureFormat) -> Self {
        let ctx = egui::Context::default();
        ctx.set_visuals(visuels());
        ctx.global_style_mut(|s| {
            s.spacing.item_spacing = vec2(8., 6.);
            s.spacing.button_padding = vec2(10., 5.);
            s.spacing.slider_width = 130.;
            s.spacing.interact_size.y = 22.
        });
        let etat = egui_winit::State::new(ctx.clone(), egui::ViewportId::ROOT, f, Some(f.scale_factor() as f32), None, None);
        Atelier {
            ouvert: false,
            page: Page::Coups,
            vue: Vue::Essai,
            qui: 0,
            coup: NomCoup::Cross,
            charge: false,
            vitesse: 1.,
            pause: false,
            sauter: 0,
            aller: None,
            immobile: true,
            pour_tous: false,
            fichiers: vec![],
            faits: vec![],
            defaits: vec![],
            lames: vec![],
            gestes: vec![],
            gestes_de: usize::MAX,
            ctx,
            etat,
            peintre: egui_wgpu::Renderer::new(d, format, Default::default()),
            sortie: None,
        }
    }
    /// Ouvre les fichiers de réglages. Rend une phrase si l'un d'eux ne se lit pas.
    pub fn ouvrir(&mut self, d: &Donnees, decor: &str) -> Result<(), String> {
        let mut l = vec![d.dossier.join("regles.toml"), d.dossier.join("mise_en_scene.toml"), d.dossier.join("decors").join(decor).join("decor.toml")];
        l.extend(d.fiches.iter().map(|(id, _)| d.combattant(id).join("fiche.toml")));
        self.fichiers = l
            .into_iter()
            .map(|f| Fichier::ouvrir(f.clone()).ok_or_else(|| format!("{} : fichier illisible", f.display())))
            .collect::<Result<_, _>>()?;
        self.faits.clear();
        self.defaits.clear();
        self.ouvert = true;
        Ok(())
    }
    /// Donne un événement de la fenêtre. Rend vrai si le jeu ne doit pas le voir.
    pub fn evenement(&mut self, f: &Window, e: &winit::event::WindowEvent) -> bool {
        self.etat.on_window_event(f, e).consumed
    }
    /// Des fichiers ont changé sur le disque : garde ceux que l'atelier n'a pas écrits lui-même.
    pub fn dehors(&mut self, l: Vec<PathBuf>) -> Vec<PathBuf> {
        l.into_iter()
            .filter(|c| {
                let Some(f) = self.fichiers.iter_mut().find(|f| f.chemin == *c) else { return true };
                let Ok(t) = std::fs::read_to_string(c) else { return true };
                if t == f.texte {
                    return false;
                }
                if let Ok(d) = t.parse() {
                    (f.doc, f.texte) = (d, t);
                    self.faits.clear();
                    self.defaits.clear()
                }
                true
            })
            .collect()
    }

    /// Dessine les panneaux. Rend la partie de l'écran laissée au jeu, en pixels, et les fichiers changés.
    pub fn panneaux(&mut self, f: &Window, d: &Donnees, a: Avancee) -> ([u32; 4], Vec<PathBuf>) {
        if self.gestes_de != self.qui {
            self.gestes_de = self.qui;
            self.gestes = noms(&d.combattant(&d.fiches[self.qui].0).join("gestes"));
            self.lames = d.scene.lames.keys().cloned().collect()
        }
        self.charge = self.coup == NomCoup::Percee && d.fiches[self.qui].1.charges;
        let entree = self.etat.take_egui_input(f);
        let ctx = self.ctx.clone();
        let mut zone = Rect::ZERO;
        let mut change = vec![];
        let s = ctx.run_ui(entree, |ui| {
            let fond = egui::Frame::new().fill(Color32::from_rgb(22, 17, 40)).inner_margin(12.);
            egui::Panel::right("reglages").exact_size(440.).resizable(false).frame(fond).show(ui, |ui| change.extend(self.reglages(ui, d)));
            egui::Panel::bottom("temps").exact_size(if self.vue == Vue::Essai { 138. } else { 52. }).resizable(false).frame(fond).show(ui, |ui| {
                change.extend(self.temps(ui, a))
            });
            zone = ui.available_rect_before_wrap()
        });
        self.etat.handle_platform_output(f, s.platform_output);
        let k = s.pixels_per_point;
        self.sortie = Some((ctx.tessellate(s.shapes, k), s.textures_delta, k));
        let mut l: Vec<PathBuf> = vec![];
        for i in change {
            let c = &self.fichiers[i].chemin;
            if !l.contains(c) {
                l.push(c.clone())
            }
        }
        let t = f.inner_size();
        let (w, h) = (((zone.width() * k) as u32).clamp(16, t.width.max(16)), ((zone.height() * k) as u32).clamp(16, t.height.max(16)));
        ([0, 0, w, h], l)
    }
    /// Peint les panneaux par-dessus l'image du jeu.
    pub fn peindre(&mut self, d: &wgpu::Device, q: &wgpu::Queue, vue: &wgpu::TextureView, ecran: [u32; 2]) {
        let Some((formes, textures, k)) = self.sortie.take() else { return };
        for (id, l) in &textures.set {
            for t in l {
                self.peintre.update_texture(d, q, *id, t)
            }
        }
        let desc = egui_wgpu::ScreenDescriptor { size_in_pixels: ecran, pixels_per_point: k };
        let mut e = d.create_command_encoder(&Default::default());
        let mut l = self.peintre.update_buffers(d, q, &mut e, &formes, &desc);
        {
            let p = e.begin_render_pass(&wgpu::RenderPassDescriptor {
                label: Some("atelier"),
                color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                    view: vue,
                    depth_slice: None,
                    resolve_target: None,
                    ops: wgpu::Operations { load: wgpu::LoadOp::Load, store: wgpu::StoreOp::Store },
                })],
                ..Default::default()
            });
            self.peintre.render(&mut p.forget_lifetime(), &formes, &desc)
        }
        l.push(e.finish());
        q.submit(l);
        for id in &textures.free {
            self.peintre.free_texture(id)
        }
    }

    /// Enregistre un fichier changé. Les gestes d'un même glissement ne font qu'un pas à défaire.
    fn garder(&mut self, i: usize, cle: String) {
        let quand = self.ctx.input(|e| e.time);
        let f = &mut self.fichiers[i];
        let apres = f.doc.to_string();
        if apres == f.texte {
            return;
        }
        let avant = std::mem::replace(&mut f.texte, apres.clone());
        ecrire(&f.chemin, &apres);
        self.defaits.clear();
        match self.faits.last_mut() {
            Some(p) if p.fichier == i && p.cle == cle && quand - p.quand < 0.8 => (p.apres, p.quand) = (apres, quand),
            _ => self.faits.push(Pas { fichier: i, avant, apres, cle, quand }),
        }
    }
    /// Défait ou refait un changement. Rend le fichier touché.
    fn reculer(&mut self, refaire: bool) -> Option<usize> {
        let p = if refaire { self.defaits.pop() } else { self.faits.pop() }?;
        let t = if refaire { &p.apres } else { &p.avant };
        let f = &mut self.fichiers[p.fichier];
        f.doc = t.parse().ok()?;
        f.texte = t.clone();
        ecrire(&f.chemin, t);
        let i = p.fichier;
        if refaire { self.faits.push(p) } else { self.defaits.push(p) }
        Some(i)
    }

    fn reglages(&mut self, ui: &mut Ui, d: &Donnees) -> Vec<usize> {
        let mut change = vec![];
        ui.horizontal(|ui| {
            ui.label(RichText::new("ATELIER").size(20.).strong().color(ORANGE));
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                if ui.button("Fermer (F1)").clicked() {
                    self.ouvert = false
                }
                let z = |k| ui.input_mut(|e| e.consume_shortcut(&k));
                use egui::{Key, KeyboardShortcut as R, Modifiers as M};
                let (refaire, defaire) = (z(R::new(M::COMMAND, Key::Y)) || z(R::new(M::COMMAND | M::SHIFT, Key::Z)), z(R::new(M::COMMAND, Key::Z)));
                let r = ui.add_enabled(!self.defaits.is_empty(), egui::Button::new("Refaire")).clicked();
                let a = ui.add_enabled(!self.faits.is_empty(), egui::Button::new("Défaire")).clicked();
                if r || refaire {
                    change.extend(self.reculer(true))
                } else if a || defaire {
                    change.extend(self.reculer(false))
                }
            })
        });
        ui.horizontal(|ui| {
            for (p, n) in [(Page::Coups, "Coups"), (Page::Combattant, "Combattant"), (Page::Regles, "Règles"), (Page::Image, "Image"), (Page::Decor, "Décor")] {
                ui.selectable_value(&mut self.page, p, n);
            }
        });
        ui.separator();
        if matches!(self.page, Page::Coups | Page::Combattant) {
            ui.horizontal(|ui| {
                for (i, (_, f)) in d.fiches.iter().enumerate() {
                    ui.selectable_value(&mut self.qui, i, minuscule(&f.nom));
                }
            });
        }
        if self.page == Page::Coups {
            egui::Grid::new("coups").num_columns(4).spacing(vec2(4., 4.)).show(ui, |ui| {
                for (i, n) in COUPS.into_iter().enumerate() {
                    if ui.add_sized([96., 24.], egui::Button::selectable(self.coup == n, RichText::new(nom_coup(n)).size(11.5))).clicked() {
                        self.coup = n;
                        self.vue = Vue::Essai;
                        self.aller = Some(0)
                    }
                    if i % 4 == 3 {
                        ui.end_row()
                    }
                }
            });
            ui.horizontal(|ui| {
                ui.label("Changer pour");
                ui.selectable_value(&mut self.pour_tous, false, format!("{} seulement", minuscule(&d.fiches[self.qui].1.nom)));
                ui.selectable_value(&mut self.pour_tous, true, "tout le monde");
            });
        }
        ui.add_space(4.);
        egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
            let fiche = 3 + self.qui;
            match self.page {
                Page::Coups => {
                    let n = self.coup.nom();
                    if self.charge {
                        // Ce spécial n'est pas un coup : il lance une charge, commune à tous ceux qui en ont.
                        for (i, mots) in [(0, REGLE), (1, IMAGE)] {
                            ui.label(RichText::new(["La charge", "Ce qu'on voit"][i]).strong().color(ORANGE));
                            let l = self.fichiers[i].doc["charges"].as_table_like().into_iter().flat_map(|t| t.iter());
                            let l = l.map(|(c, _)| vec!["charges".into(), c.into()]).collect();
                            change.extend(self.lignes(ui, i, ["charge", "charge vue"][i], mots, l));
                            ui.add_space(8.)
                        }
                    } else {
                        change.extend(self.rubrique_coup(ui, "Le coup", 0, "coups", n, COUP));
                        change.extend(self.rubrique_coup(ui, "Ce qu'on voit", 1, "eclats", n, ECLAT))
                    }
                }
                Page::Combattant => change.extend(self.tout(ui, fiche, FICHE, &["rang", "coups", "eclats"])),
                Page::Regles => change.extend(self.tout(ui, 0, REGLE, &["coups"])),
                Page::Image => change.extend(self.tout(ui, 1, IMAGE, &["eclats"])),
                Page::Decor => change.extend(self.tout(ui, 2, DECOR, &[])),
            }
            ui.add_space(10.);
            let i = match self.page {
                Page::Regles => 0,
                Page::Image => 1,
                Page::Decor => 2,
                _ => fiche,
            };
            let f = &self.fichiers[i];
            if f.texte != f.origine && ui.button("Remettre comme à l'ouverture de l'atelier").clicked() {
                let t = f.origine.clone();
                self.fichiers[i].doc = t.parse().unwrap();
                self.garder(i, "origine".into());
                change.push(i)
            }
            let ou = f_nom(&self.fichiers[i].chemin);
            ui.label(RichText::new(format!("Enregistré à chaque changement dans {ou}")).small().color(GRIS));
        });
        change
    }
    /// Les réglages d'un coup : la valeur commune, ou celle du combattant s'il a la sienne.
    fn rubrique_coup(&mut self, ui: &mut Ui, titre: &str, commun: usize, table: &str, n: &str, mots: &[Mot]) -> Vec<usize> {
        let (fiche, mut change) = (3 + self.qui, vec![]);
        ui.label(RichText::new(titre).strong().color(ORANGE));
        egui::Grid::new(titre).num_columns(3).striped(true).min_col_width(20.).show(ui, |ui| {
            for m in mots {
                let ch = [table, n, m.0];
                let propre = self.fichiers[fiche].lire(&ch).and_then(Item::as_value).cloned();
                let base = self.fichiers[commun].lire(&ch).and_then(Item::as_value).cloned();
                let Some(mut v) = propre.clone().or(base) else { continue };
                nom(ui, m.1, m.2, propre.is_some());
                if v.as_bool() == Some(false) && m.0 != "marteau" && m.0 != "air" {
                    ui.label(RichText::new("aucune").color(GRIS));
                } else if self.champ(ui, m, &mut v) {
                    let ou = if self.pour_tous && propre.is_none() { commun } else { fiche };
                    self.fichiers[ou].poser(&ch, v);
                    self.garder(ou, ch.join("."));
                    change.push(ou)
                }
                if propre.is_some() {
                    if ui.small_button("commun").on_hover_text("Reprendre la valeur commune à tous").clicked() {
                        self.fichiers[fiche].retirer(&ch);
                        self.garder(fiche, format!("{} commun", ch.join(".")));
                        change.push(fiche)
                    }
                } else {
                    ui.label("");
                }
                ui.end_row()
            }
        });
        ui.add_space(8.);
        change
    }
    /// Tous les réglages d'un fichier, rubrique par rubrique.
    fn tout(&mut self, ui: &mut Ui, i: usize, mots: &[Mot], sauf: &[&str]) -> Vec<usize> {
        let mut change = vec![];
        let cles: Vec<(String, bool)> = self.fichiers[i].doc.iter().filter(|(k, _)| !sauf.contains(k)).map(|(k, v)| (k.into(), v.is_value())).collect();
        let simples: Vec<Vec<String>> = cles.iter().filter(|c| c.1).map(|c| vec![c.0.clone()]).collect();
        if !simples.is_empty() {
            change.extend(self.lignes(ui, i, "general", mots, simples))
        }
        for (k, _) in cles.iter().filter(|c| !c.1) {
            let titre = TITRES.iter().find(|t| t.0 == k).map_or(k.as_str(), |t| t.1);
            if let Some(n) = self.fichiers[i].doc[k].as_array_of_tables().map(|t| t.len()) {
                for q in 0..n {
                    change.extend(self.plan(ui, i, k, q, mots))
                }
                continue;
            }
            let l = self.fichiers[i].doc[k].as_table_like().into_iter().flat_map(|t| t.iter()).map(|(c, _)| vec![k.clone(), c.into()]).collect();
            ui.add_space(6.);
            ui.label(RichText::new(titre).strong().color(ORANGE));
            change.extend(self.lignes(ui, i, k, mots, l))
        }
        change
    }
    fn lignes(&mut self, ui: &mut Ui, i: usize, id: &str, mots: &[Mot], l: Vec<Vec<String>>) -> Vec<usize> {
        let mut change = vec![];
        egui::Grid::new(id).num_columns(2).striped(true).show(ui, |ui| {
            for ch in l {
                let ch: Vec<&str> = ch.iter().map(String::as_str).collect();
                let Some(mut v) = self.fichiers[i].lire(&ch).and_then(Item::as_value).cloned() else { continue };
                // Sans nom prévu, le commentaire écrit à côté du réglage sert d'aide.
                let cle = ch[ch.len() - 1];
                let aide = v.decor().suffix().and_then(|s| s.as_str()).unwrap_or("").trim().trim_start_matches('#').trim().to_string();
                let entier = ch.join(".");
                let m = mots.iter().find(|m| m.0 == entier).or_else(|| mots.iter().find(|m| m.0 == cle)).copied();
                let (titre, bulle) = m.map_or((COUPS.iter().find(|c| c.nom() == cle).map_or_else(|| phrase(cle), |c| nom_coup(*c).into()), aide), |m| (m.1.into(), m.2.into()));
                nom(ui, &titre, &bulle, false);
                let m = m.unwrap_or(("", "", "", 0., 0.));
                if self.champ(ui, &(cle, m.1, m.2, m.3, m.4), &mut v) {
                    self.fichiers[i].poser(&ch, v);
                    self.garder(i, ch.join("."));
                    change.push(i)
                }
                ui.end_row()
            }
        });
        change
    }
    /// Un plan du décor.
    fn plan(&mut self, ui: &mut Ui, i: usize, k: &str, q: usize, mots: &[Mot]) -> Vec<usize> {
        let mut change = vec![];
        let t = self.fichiers[i].doc[k].as_array_of_tables().and_then(|t| t.get(q)).unwrap().clone();
        ui.add_space(6.);
        ui.label(RichText::new(t.get("image").and_then(Item::as_str).unwrap_or("Plan")).strong().color(ORANGE));
        egui::Grid::new((k, q)).num_columns(2).striped(true).show(ui, |ui| {
            for m in mots {
                let Some(mut v) = t.get(m.0).and_then(Item::as_value).cloned() else { continue };
                nom(ui, m.1, m.2, false);
                if self.champ(ui, m, &mut v) {
                    let t = self.fichiers[i].doc[k].as_array_of_tables_mut().unwrap().get_mut(q).unwrap();
                    t[m.0] = Item::Value(v);
                    self.garder(i, format!("{k}.{q}.{}", m.0));
                    change.push(i)
                }
                ui.end_row()
            }
        });
        change
    }

    /// Le bon outil pour chaque sorte de valeur. Rend vrai si elle a changé.
    fn champ(&self, ui: &mut Ui, m: &Mot, v: &mut Value) -> bool {
        let decor = v.decor().clone();
        let r = match v {
            Value::Integer(_) | Value::Float(_) => {
                let entier = v.is_integer();
                let mut x = v.as_float().unwrap_or_else(|| v.as_integer().unwrap() as f64);
                let ecart = m.4 - m.3;
                // Un nombre écrit sans virgule peut quand même en prendre une, si le réglage n'est pas un compte d'images.
                let rond = entier && (ecart == 0. || ecart > 8. || m.3 >= 1.);
                let r = if ecart > 0. {
                    let s = egui::Slider::new(&mut x, m.3..=m.4).clamping(egui::SliderClamping::Never).max_decimals(if rond { 0 } else if ecart < 0.1 { 4 } else { 2 });
                    ui.add(if rond { s.step_by(1.) } else { s })
                } else {
                    ui.add(egui::DragValue::new(&mut x).speed(if rond { 0.1 } else { 0.01 }).max_decimals(3))
                };
                if r.changed() {
                    *v = nombre(x, rond)
                }
                r.changed()
            }
            Value::Boolean(b) => {
                let mut x = *b.value();
                let r = ui.checkbox(&mut x, "").changed();
                if r {
                    *v = x.into()
                }
                r
            }
            Value::String(s) => {
                let mut x = s.value().clone();
                let listes: Vec<&str> = match m.0 {
                    "lames" => self.lames.iter().map(String::as_str).collect(),
                    "geste" => self.gestes.iter().map(String::as_str).collect(),
                    c => choix(c).to_vec(),
                };
                let r = if let Some(c) = couleur(&x) {
                    let mut c = c;
                    let r = ui.color_edit_button_srgb(&mut c).changed();
                    x = format!("#{:02x}{:02x}{:02x}", c[0], c[1], c[2]);
                    r
                } else if !listes.is_empty() {
                    let avant = x.clone();
                    egui::ComboBox::from_id_salt(m.0).selected_text(phrase(&x)).width(150.).show_ui(ui, |ui| {
                        for l in listes {
                            ui.selectable_value(&mut x, l.into(), phrase(l));
                        }
                    });
                    x != avant
                } else {
                    ui.text_edit_singleline(&mut x).changed()
                };
                if r {
                    *v = x.into()
                }
                r
            }
            Value::Array(a) if m.0 == "suite" => return suite(ui, a),
            Value::Array(a) => {
                let mut r = false;
                let lignes = a.iter().all(|x| x.is_array());
                let mut dedans = |ui: &mut Ui| {
                    for x in a.iter_mut() {
                        r |= self.champ(ui, &("", "", "", 0., 0.), x)
                    }
                };
                if lignes { ui.vertical(&mut dedans) } else { ui.horizontal(&mut dedans) };
                r
            }
            Value::InlineTable(t) => {
                let mut r = false;
                ui.vertical(|ui| {
                    for (k, x) in t.iter_mut() {
                        ui.horizontal(|ui| {
                            let m = COUPS.iter().find(|c| c.nom() == k.get()).map(|c| nom_coup(*c).to_string()).unwrap_or(phrase(k.get()));
                            ui.label(m);
                            if x.is_str() && COUPS.iter().any(|c| Some(c.nom()) == x.as_str()) {
                                r |= choisir_coup(ui, k.get(), x)
                            } else {
                                r |= self.champ(ui, &(if x.is_array() { "" } else { "?" }, "", "", 0., 0.), x)
                            }
                        });
                    }
                });
                r
            }
            _ => false,
        };
        if r {
            *v.decor_mut() = decor
        }
        r
    }

    /// La barre du bas : lecture, vitesse, et les phases du coup sur une ligne de temps.
    fn temps(&mut self, ui: &mut Ui, a: Avancee) -> Vec<usize> {
        ui.horizontal(|ui| {
            ui.selectable_value(&mut self.vue, Vue::Essai, "Essayer un coup");
            if ui.selectable_value(&mut self.vue, Vue::Combat, "Combattre").clicked() {
                self.pause = false
            }
            ui.separator();
            if ui.button(if self.pause { "Lire" } else { "Pause" }).clicked() {
                self.pause = !self.pause
            }
            if self.vue == Vue::Essai && ui.button("-1 image").on_hover_text("Une image en arrière").clicked() {
                self.pause = true;
                self.aller = Some((a.image - 1).max(0))
            }
            if ui.button("+1 image").on_hover_text("Une image en avant").clicked() {
                self.pause = true;
                self.sauter = 1
            }
            ui.separator();
            for (v, n) in [(0.1, "10 %"), (0.25, "25 %"), (0.5, "50 %"), (1., "100 %")] {
                ui.selectable_value(&mut self.vitesse, v, n);
            }
            ui.separator();
            if self.vue == Vue::Combat {
                ui.checkbox(&mut self.immobile, "Adversaire immobile");
            } else {
                ui.label(RichText::new(format!("{} / {}  ·  {} dégâts", a.image, a.total, a.degats)).color(GRIS));
            }
        });
        if self.vue == Vue::Combat {
            return vec![];
        }
        let (fiche, n) = (3 + self.qui, self.coup.nom());
        let mut change = vec![];
        let valeur = |s: &Self, k: &str| {
            let l = ["coups", n, k];
            s.fichiers[fiche].lire(&l).or_else(|| s.fichiers[0].lire(&l)).and_then(Item::as_integer).unwrap_or(1) as i32
        };
        let d = PHASES.map(|p| valeur(self, p.0));
        let r = ui.available_rect_before_wrap();
        let total = (d.iter().sum::<i32>() + 8).max(30) as f32;
        let pas = r.width() / total;
        let (haut, bas) = (r.min.y + 18., r.min.y + 58.);
        let p = ui.painter().clone();
        let mut x = r.min.x;
        let petit = FontId::proportional(12.);
        for (i, (cle, nom, c)) in PHASES.into_iter().enumerate().take(if self.charge { 0 } else { 3 }) {
            let zone = Rect::from_min_max(pos2(x, haut), pos2(x + d[i] as f32 * pas, bas));
            p.rect_filled(zone, 3., c);
            for k in 1..d[i] {
                p.vline(x + k as f32 * pas, haut + 4.0..=bas - 4., (1., Color32::from_black_alpha(60)));
            }
            p.text(pos2(zone.min.x, r.min.y), Align2::LEFT_TOP, if d[i] as f32 * pas > 60. { format!("{nom} {}", d[i]) } else { d[i].to_string() }, petit.clone(), c);
            x = zone.max.x;
            // Le bord de chaque phase se tire à la souris.
            let bord = Rect::from_center_size(pos2(x, (haut + bas) / 2.), vec2(12., bas - haut));
            let b = ui.interact(bord, ui.scope_id().with(cle), Sense::drag()).on_hover_cursor(egui::CursorIcon::ResizeHorizontal);
            if b.hovered() || b.dragged() {
                p.vline(x, haut - 3.0..=bas + 3., (3., Color32::WHITE));
            }
            if let (true, Some(s)) = (b.dragged(), b.interact_pointer_pos()) {
                let v = (((s.x - zone.min.x) / pas).round() as i32).max(1);
                if v != d[i] {
                    let propre = self.fichiers[fiche].lire(&["coups", n, cle]).is_some();
                    let ou = if self.pour_tous && !propre { 0 } else { fiche };
                    self.fichiers[ou].poser(&["coups", n, cle], (v as i64).into());
                    self.garder(ou, format!("coups.{n}.{cle}"));
                    change.push(ou)
                }
            }
        }
        if let Some(t) = a.coup {
            let x = r.min.x + (t as f32 + 0.5) * pas;
            p.vline(x, haut - 5.0..=bas + 5., (2., ORANGE));
        }
        // Dessous, tout le film de l'essai : on y glisse la souris pour aller à une image.
        let film = Rect::from_min_max(pos2(r.min.x, bas + 12.), pos2(r.max.x, bas + 28.));
        p.rect_filled(film, 3., Color32::from_rgb(42, 34, 70));
        let ici = film.min.x + film.width() * a.image as f32 / a.total.max(1) as f32;
        p.rect_filled(film.with_max_x(ici), 3., ORANGE.gamma_multiply(0.45));
        p.circle_filled(pos2(ici, film.center().y), 7., ORANGE);
        let b = ui.interact(film, ui.scope_id().with("film"), Sense::click_and_drag());
        if let Some(s) = b.interact_pointer_pos() {
            self.pause = true;
            self.aller = Some(((s.x - film.min.x) / film.width() * a.total as f32).round().clamp(0., a.total as f32) as i32)
        }
        change
    }
    pub fn clavier_pris(&self) -> bool {
        self.ctx.egui_wants_keyboard_input()
    }
}

fn nom(ui: &mut Ui, titre: &str, aide: &str, propre: bool) -> egui::Response {
    let t = RichText::new(titre);
    let gauche = egui::Layout::left_to_right(egui::Align::Center);
    let r = ui
        .allocate_ui_with_layout(vec2(150., 22.), gauche, |ui| {
            ui.set_min_width(150.);
            ui.add(egui::Label::new(if propre { t.color(ORANGE) } else { t }).truncate())
        })
        .inner;
    match (aide, propre) {
        ("", false) => r,
        (a, false) => r.on_hover_text(a),
        (a, true) => r.on_hover_text(format!("{a}\nPropre à ce combattant.")),
    }
}
fn nombre(x: f64, entier: bool) -> Value {
    if entier { (x.round() as i64).into() } else { ((x * 1e4).round() / 1e4).into() }
}
fn couleur(t: &str) -> Option<[u8; 3]> {
    let n = u32::from_str_radix(t.strip_prefix('#').filter(|t| t.len() == 6)?, 16).ok()?;
    Some([(n >> 16) as u8, (n >> 8) as u8, n as u8])
}
/// « saut_lateral » devient « Saut lateral ».
fn phrase(t: &str) -> String {
    let t = t.replace('_', " ");
    let mut c = t.chars();
    c.next().map_or(String::new(), |a| a.to_uppercase().chain(c).collect())
}
fn minuscule(t: &str) -> String {
    phrase(&t.to_lowercase())
}
fn choisir_coup(ui: &mut Ui, id: &str, v: &mut Value) -> bool {
    let mut x = v.as_str().unwrap().to_string();
    let avant = x.clone();
    let titre = NomCoup::lire(&x).map_or(x.clone(), |c| nom_coup(c).into());
    egui::ComboBox::from_id_salt((ui.scope_id(), id)).selected_text(titre).width(140.).show_ui(ui, |ui| {
        for c in COUPS {
            ui.selectable_value(&mut x, c.nom().into(), nom_coup(c));
        }
    });
    if x != avant {
        *v = x.into();
        return true;
    }
    false
}
/// Les coups qui peuvent suivre : une case par coup.
fn suite(ui: &mut Ui, a: &mut Array) -> bool {
    let mut change = false;
    let noms = COUPS.iter().map(|c| (c.nom(), nom_coup(*c))).chain([("saut", "Saut"), ("dash", "Dash")]);
    ui.menu_button(format!("{} actions", a.len()), |ui| {
        for (k, n) in noms {
            let ou = a.iter().position(|x| x.as_str() == Some(k));
            let mut b = ou.is_some();
            if ui.checkbox(&mut b, n).changed() {
                match ou {
                    Some(i) => {
                        a.remove(i);
                    }
                    None => a.push(k),
                }
                change = true
            }
        }
    });
    change
}
fn noms(d: &Path) -> Vec<String> {
    let mut l: Vec<String> = std::fs::read_dir(d)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|f| f.path().file_stem().map(|n| n.to_string_lossy().into_owned()))
        .collect();
    l.sort();
    l
}
fn f_nom(p: &Path) -> String {
    let l: Vec<_> = p.iter().map(|x| x.to_string_lossy()).collect();
    l[l.iter().rposition(|x| x == "donnees").unwrap_or(0)..].join("/")
}
/// Écrit à côté puis remplace : un arrêt au mauvais moment ne laisse jamais un fichier à moitié écrit.
fn ecrire(f: &Path, t: &str) {
    let a = f.with_extension("tmp");
    if let Err(e) = std::fs::write(&a, t).and_then(|_| std::fs::rename(&a, f)) {
        log::error!("{} : {e}", f.display())
    }
}
fn visuels() -> egui::Visuals {
    let mut v = egui::Visuals::dark();
    v.override_text_color = Some(Color32::from_rgb(240, 234, 250));
    v.panel_fill = Color32::from_rgb(22, 17, 40);
    v.window_fill = Color32::from_rgb(30, 24, 52);
    v.extreme_bg_color = Color32::from_rgb(12, 9, 24);
    v.faint_bg_color = Color32::from_rgb(28, 22, 50);
    v.selection.bg_fill = Color32::from_rgb(106, 73, 242);
    v.selection.stroke.color = Color32::WHITE;
    v
}
