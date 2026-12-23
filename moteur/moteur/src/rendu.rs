//! Dessine une image : peau déformée une seule fois, ombres, profondeur, corps, décor, effets, lueurs, affichage.
//! Tout ce qui se dessine est compilé au chargement : aucun à-coup au premier impact.

#[path = "rendu/vitrine.rs"]
mod vitrine;

use crate::arene::{self, Arene};
use crate::corps::{Genre, MORPHS, Maillage, MatiereCorps};
use crate::donnees::{Decor, Lieu, Lumiere};
use crate::ombre::{self, Ombres};
use crate::effets::{Carre, DESSINS, Dessin, RUBAN, Trait};
use crate::scene::Image;
use crate::textures::{self, Forme, Texture};
use crate::ui::{self, Ui};
use bytemuck::{Pod, Zeroable, bytes_of, cast_slice};
use glam::{Affine3A, Mat3, Mat4, Quat, Vec3, Vec4};
use std::ops::Range;
use std::path::Path;
use std::sync::Arc;
use wgpu::util::DeviceExt;
use wgpu::*;

pub use vitrine::Cadre;
use vitrine::Vitrine;

#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Vue {
    vp: Mat4,
    vue: Mat4,
    proj: Mat4,
    lumiere: Mat4,
    ecran: Vec4,
    oeil: Vec4,
    dir: Vec4,
    ambiance: Vec4,
    sol: Vec4,
    bord: Vec4,
    traits: Vec4,
    lieu: Vec4,
    teinte: Vec4,
    voile: Vec4,
    voile_c: Vec4,
    voile_d: Vec4,
    centre: Vec4,
    fin: Vec4,
    encre: Vec4,
    fond: Vec4,
    pieds: [Vec4; 8],
    mur: Vec4,
    mur_t: Vec4,
    lampe: Vec4,
    lampe_c: Vec4,
    ciel: Vec4,
    sol_r: Vec4,
    eau: Vec4,
    phare: Vec4,
    phare_d: Vec4,
    phare_c: Vec4,
    oeils: [Vec4; 2],
    voix: [Vec4; 2],
    brume: Vec4,
    brume_h: Vec4,
    image: Vec4,
    image_o: Vec4,
    image_l: Vec4,
    shift: Vec4,
    eau_c: Vec4,
    lampe_d: Vec4,
    lampes: [Vec4; 8],
    foule: Vec4,
    rompt: Vec4,
    panneau: Vec4,
    plis: [Vec4; 4 * crate::bete::PLIS],
}
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Etat {
    encres: [Vec4; 4],
    aura: [Vec4; 2],
    etat: Vec4,
    autre: Vec4,
    bord: Vec4,
}

const PROFONDEUR: TextureFormat = TextureFormat::Depth32Float;
const PEAU: u64 = 24;
const HABIT: u64 = 12;

/// Un corps sur la carte graphique, partagé par toutes ses tenues.
pub struct Peau {
    sommets: Buffer,
    fixe: Buffer,
    index: Buffer,
    etages: [Range<u32>; 3],
    parts: [Vec<Range<u32>>; 3],
    deltas: Buffer,
    morphs: usize,
    n: u32,
}
/// Une image préparée hors du fil de dessin, prête à partir sur la carte.
pub enum Prete {
    Comprimee(Texture, Forme),
    /// Carte sans compression : image entière, et si ce sont des couleurs.
    Simple(image::RgbaImage, bool),
}
impl Prete {
    pub fn lire(o: &[u8], masque: &[u8], f: Forme, max: u32, comprime: bool, cache: &Path) -> Result<Self, String> {
        let couleur = f == Forme::Couleur;
        if o.is_empty() {
            return Ok(Prete::Simple(image::RgbaImage::from_pixel(1, 1, image::Rgba([128, 128, 255, 255])), couleur));
        }
        if comprime {
            return Ok(Prete::Comprimee(textures::preparer(o, masque, f, max, cache)?, f));
        }
        let mut im = image::load_from_memory(o).map_err(|e| e.to_string())?.into_rgba8();
        while im.width() > 2048 {
            im = textures::reductions(&im, couleur).swap_remove(1)
        }
        if f == Forme::Mesures {
            textures::masquer(&mut im, masque)?
        }
        Ok(Prete::Simple(im, couleur))
    }
}
/// Une tenue : couleurs, relief et mesures de chaque matière du corps.
pub struct Tenue(Vec<BindGroup>);
/// Les images des deux tenues d'un combattant, lues et compressées hors du fil de dessin.
pub struct Vestiaire {
    images: Vec<Prete>,
    tenues: [Vec<(Genre, [usize; 3])>; 2],
}
impl Vestiaire {
    /// Pour chaque matière : son fichier, sinon celui de tout le corps, sinon l'image rangée dans le modèle.
    pub fn lire(dossier: &Path, matieres: &[MatiereCorps], comprime: bool, cache: &Path) -> Result<Self, String> {
        let fichier = |noms: &[String]| {
            noms.iter().flat_map(|n| ["png", "webp", "jpg"].map(|e| dossier.join(format!("{n}.{e}")))).find(|f| f.is_file())
        };
        enum Source {
            /// Une image, et son masque d'ombre peint s'il existe.
            Fichier(std::path::PathBuf, Option<std::path::PathBuf>),
            Dedans(usize, usize),
            Unie([u8; 4]),
        }
        let mut sources: Vec<(String, Source, Forme)> = vec![];
        let mut tenues: [Vec<_>; 2] = Default::default();
        for (t, tenue) in tenues.iter_mut().enumerate() {
            for (m, x) in matieres.iter().enumerate() {
                let i = [("couleur", Forme::Couleur), ("relief", Forme::Relief), ("matiere", Forme::Mesures)].into_iter().enumerate().map(|(k, (nom, forme))| {
                    let court = x.nom.split('_').next().unwrap_or("corps").to_string();
                    let base = [x.nom.clone(), court, "corps".into()];
                    let mut l: Vec<String> = if t == 1 { base.iter().map(|b| format!("{b}-{nom}-2")).collect() } else { vec![] };
                    l.extend(base.iter().map(|b| format!("{b}-{nom}")));
                    let ancienne = if t == 0 { "tenue-a" } else { "tenue-b" }.to_string();
                    let s = match fichier(&l) {
                        Some(f) => {
                            // corps-ombre.png sert à toutes les matières « _corps » ; les yeux n'en ont pas.
                            let commun = x.nom.ends_with("_corps").then(|| "corps-ombre".to_string());
                            let ombre = if k == 2 { fichier(&std::iter::once(format!("{}-ombre", x.nom)).chain(commun).collect::<Vec<_>>()) } else { None };
                            (format!("{} {ombre:?}", f.display()), Source::Fichier(f, ombre))
                        }
                        None if k == 0 && fichier(&[ancienne.clone()]).is_some() => (ancienne.clone(), Source::Fichier(fichier(&[ancienne]).unwrap(), None)),
                        None if !x.images[k].is_empty() => (format!("{m}/{k}"), Source::Dedans(m, k)),
                        None => (format!("unie {k}"), Source::Unie([[190, 180, 170, 255], [128, 128, 255, 255], [255, 170, 0, 128]][k])),
                    };
                    sources.iter().position(|v| v.0 == s.0).unwrap_or_else(|| {
                        sources.push((s.0, s.1, forme));
                        sources.len() - 1
                    })
                });
                let i: Vec<usize> = i.collect();
                tenue.push((x.genre, [i[0], i[1], i[2]]))
            }
        }
        let images = sources
            .into_iter()
            .map(|(nom, s, f)| {
                let r = match s {
                    Source::Fichier(p, ombre) => {
                        let lu = |p: &Path| std::fs::read(p).map_err(|e| e.to_string());
                        lu(&p).and_then(|o| Prete::lire(&o, &ombre.map_or(Ok(vec![]), |p| lu(&p))?, f, 4096, comprime, cache))
                    }
                    Source::Dedans(m, k) => Prete::lire(&matieres[m].images[k], &[], f, if f == Forme::Couleur { 4096 } else { 2048 }, comprime, cache),
                    Source::Unie(c) => Ok(Prete::Simple(image::RgbaImage::from_pixel(1, 1, image::Rgba(c)), f == Forme::Couleur)),
                };
                r.map_err(|e| format!("{nom} : {e}"))
            })
            .collect::<Result<_, _>>()?;
        Ok(Vestiaire { images, tenues })
    }
}
/// La place d'un combattant à l'écran : sa peau déformée et son état.
struct Place {
    peau: Arc<Peau>,
    tenue: Arc<Tenue>,
    os: Buffer,
    sortie: Buffer,
    etat: Buffer,
    visage: Buffer,
    calcul: BindGroup,
    lien: BindGroup,
    palette: Vec<Affine3A>,
}
/// L'arène en volume, sur la carte.
struct Batie {
    lieux: Vec<Lieu>,
    a: Arene,
    sommets: Buffer,
    lum: [Buffer; 3],
    index: Buffer,
    places: Buffer,
    /// Par manche, une liaison par matière.
    matieres: [Vec<BindGroup>; 3],
    sondes: [TextureView; 3],
    #[allow(dead_code)]
    foule: Vec<TextureView>,
    eau: TextureView,
    bouges: Vec<(u32, Affine3A)>,
}
struct Cibles {
    taille: [u32; 2],
    miroir: TextureView,
    prof_miroir: TextureView,
    lien_vue_miroir: BindGroup,
    /// Ce que lit l'arène : par manche, à l'écran puis dans le miroir.
    lieux: Vec<[BindGroup; 2]>,
    prof: TextureView,
    multi: Option<TextureView>,
    image: TextureView,
    prof_multi: TextureView,
    petites: [TextureView; 2],
    lien_vue: BindGroup,
    lien_image: BindGroup,
    liens_petites: [BindGroup; 2],
    lien_fin: BindGroup,
}
struct Dessins {
    peau: ComputePipeline,
    ombre: RenderPipeline,
    prof: RenderPipeline,
    corps: RenderPipeline,
    /// Le trait et les flammes montrent l'envers des triangles : normal, puis en miroir.
    trait_: [RenderPipeline; 2],
    aura: [RenderPipeline; 2],
    sol: RenderPipeline,
    mur: RenderPipeline,
    voile: RenderPipeline,
    effets: [RenderPipeline; DESSINS.len()],
    lum: RenderPipeline,
    flous: [RenderPipeline; 4],
    fin: RenderPipeline,
    /// Arène : pleine, découpée, transparente ; puis la même dans le miroir.
    arene: [[RenderPipeline; 3]; 2],
    ciel: [RenderPipeline; 2],
    corps_miroir: RenderPipeline,
    vitrine: vitrine::Outils,
}
struct Formes {
    matiere: BindGroupLayout,
    lieu: BindGroupLayout,
    vue: BindGroupLayout,
    vue_seule: BindGroupLayout,
    corps: BindGroupLayout,
    tenue: BindGroupLayout,
    peau: BindGroupLayout,
    decor: BindGroupLayout,
    effets: BindGroupLayout,
    image: BindGroupLayout,
}
/// Tampon qui grandit quand il le faut.
struct Tampon(Buffer);
impl Tampon {
    fn nouveau(d: &Device, n: u64) -> Self {
        Tampon(d.create_buffer(&BufferDescriptor {
            label: Some("effets"),
            size: n,
            usage: BufferUsages::STORAGE | BufferUsages::COPY_DST,
            mapped_at_creation: false,
        }))
    }
    /// Vrai si le tampon a changé.
    fn tenir(&mut self, d: &Device, n: u64) -> bool {
        let trop = n > self.0.size();
        if trop {
            *self = Tampon::nouveau(d, n.next_power_of_two())
        }
        trop
    }
}
struct Chrono {
    requetes: QuerySet,
    resolu: Buffer,
    lectures: [(Buffer, Arc<std::sync::atomic::AtomicU8>); 4],
    periode: f32,
    i: usize,
}

pub struct Rendu {
    pub device: Device,
    pub queue: Queue,
    formes: Formes,
    d: Dessins,
    vue: Buffer,
    vue_seule: BindGroup,
    ombre: TextureView,
    cote_ombre: u32,
    compare: Sampler,
    lineaire: Sampler,
    anisotrope: Sampler,
    /// Matières qui se répètent.
    pavage: Sampler,
    cibles: Option<Cibles>,
    places: Vec<Place>,
    decor: Vec<BindGroup>,
    z_decor: f32,
    batie: Option<Batie>,
    ombres: Ombres,
    vue_miroir: Buffer,
    /// Manche dont la lumière éclaire l'arène, à partir de 0.
    pub manche: usize,
    carres: Tampon,
    traits: Tampon,
    rubans: Tampon,
    lien_effets: BindGroup,
    lot: Vec<Carre>,
    hdr: TextureFormat,
    lissage: u32,
    chrono: Option<Chrono>,
    /// Temps de la carte graphique pour la dernière image mesurée, en millisecondes.
    pub carte_ms: f32,
    pub ui: ui::Dessin,
    comprime: bool,
    vitrine: Option<Vitrine>,
    /// Format de l'écran.
    sortie: TextureFormat,
}

/// Ce qu'il faut demander à la carte, selon ce qu'elle sait faire.
pub fn demande(a: &Adapter) -> DeviceDescriptor<'static> {
    let voulu = Features::TEXTURE_COMPRESSION_BC | Features::TIMESTAMP_QUERY | Features::RG11B10UFLOAT_RENDERABLE;
    DeviceDescriptor {
        label: Some("Fangshift"),
        required_features: a.features() & voulu,
        required_limits: Limits::default().using_resolution(a.limits()),
        memory_hints: MemoryHints::Performance,
        ..Default::default()
    }
}

fn tampon(d: &Device, nom: &str, o: &[u8], u: BufferUsages) -> Buffer {
    d.create_buffer_init(&util::BufferInitDescriptor { label: Some(nom), contents: o, usage: u })
}
fn uniforme() -> BindingType {
    BindingType::Buffer { ty: BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None }
}
fn stockage(lecture: bool) -> BindingType {
    BindingType::Buffer { ty: BufferBindingType::Storage { read_only: lecture }, has_dynamic_offset: false, min_binding_size: None }
}
fn texture(s: TextureSampleType) -> BindingType {
    BindingType::Texture { sample_type: s, view_dimension: TextureViewDimension::D2, multisampled: false }
}
fn forme(d: &Device, nom: &str, v: ShaderStages, l: &[BindingType]) -> BindGroupLayout {
    let l: Vec<_> = l.iter().enumerate().map(|(i, t)| BindGroupLayoutEntry { binding: i as u32, visibility: v, ty: *t, count: None }).collect();
    d.create_bind_group_layout(&BindGroupLayoutDescriptor { label: Some(nom), entries: &l })
}
fn lier(d: &Device, f: &BindGroupLayout, l: &[BindingResource]) -> BindGroup {
    let l: Vec<_> = l.iter().enumerate().map(|(i, r)| BindGroupEntry { binding: i as u32, resource: r.clone() }).collect();
    d.create_bind_group(&BindGroupDescriptor { label: None, layout: f, entries: &l })
}
fn t(v: &TextureView) -> BindingResource<'_> {
    BindingResource::TextureView(v)
}
fn s(v: &Sampler) -> BindingResource<'_> {
    BindingResource::Sampler(v)
}
fn cible(d: &Device, nom: &str, [w, h]: [u32; 2], f: TextureFormat, n: u32, u: TextureUsages) -> TextureView {
    d.create_texture(&TextureDescriptor {
        label: Some(nom),
        size: Extent3d { width: w.max(1), height: h.max(1), depth_or_array_layers: 1 },
        mip_level_count: 1,
        sample_count: n,
        dimension: TextureDimension::D2,
        format: f,
        usage: u | TextureUsages::RENDER_ATTACHMENT,
        view_formats: &[],
    })
    .create_view(&Default::default())
}

/// Une façon de dessiner.
struct Plan<'a> {
    nom: &'a str,
    module: &'a ShaderModule,
    sommet: &'a str,
    couleur: Option<&'a str>,
    formes: &'a [Option<&'a BindGroupLayout>],
    tampons: &'a [Option<VertexBufferLayout<'a>>],
    bande: bool,
    cache: Option<Face>,
    format: TextureFormat,
    melange: bool,
    /// Lit la profondeur, l'écrit.
    prof: Option<(bool, bool)>,
    n: u32,
}
impl Plan<'_> {
    fn faire(&self, d: &Device) -> RenderPipeline {
        let l = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: self.formes, immediate_size: 0 });
        let cible = [Some(ColorTargetState {
            format: self.format,
            blend: self.melange.then_some(BlendState::ALPHA_BLENDING),
            write_mask: ColorWrites::ALL,
        })];
        d.create_render_pipeline(&RenderPipelineDescriptor {
            label: Some(self.nom),
            layout: Some(&l),
            vertex: VertexState { module: self.module, entry_point: Some(self.sommet), compilation_options: Default::default(), buffers: self.tampons },
            primitive: PrimitiveState {
                topology: if self.bande { PrimitiveTopology::TriangleStrip } else { PrimitiveTopology::TriangleList },
                cull_mode: self.cache,
                ..Default::default()
            },
            depth_stencil: self.prof.map(|(lire, ecrire)| DepthStencilState {
                format: PROFONDEUR,
                depth_write_enabled: Some(ecrire),
                depth_compare: Some(if lire { CompareFunction::LessEqual } else { CompareFunction::Always }),
                stencil: Default::default(),
                bias: Default::default(),
            }),
            multisample: MultisampleState { count: self.n, ..Default::default() },
            fragment: self.couleur.map(|f| FragmentState {
                module: self.module,
                entry_point: Some(f),
                compilation_options: Default::default(),
                targets: &cible,
            }),
            multiview_mask: None,
            cache: None,
        })
    }
}

impl Dessins {
    fn nouveaux(d: &Device, f: &Formes, hdr: TextureFormat, sortie: TextureFormat, n: u32) -> Self {
        let commun = include_str!("shaders/commun.wgsl");
        let module = |nom, texte: String| d.create_shader_module(ShaderModuleDescriptor { label: Some(nom), source: ShaderSource::Wgsl(texte.into()) });
        let corps = module("corps", commun.to_string() + include_str!("shaders/corps.wgsl"));
        let decor = module("decor", commun.to_string() + include_str!("shaders/decor.wgsl"));
        let effets = module("effets", commun.to_string() + include_str!("shaders/effets.wgsl"));
        let fin = module("sortie", commun.to_string() + include_str!("shaders/sortie.wgsl"));
        let volume = module("arene", commun.to_string() + include_str!("shaders/arene.wgsl"));
        let peau = module("peau", include_str!("shaders/peau.wgsl").into());
        let bouge = vertex_attr_array![0 => Float32x3, 1 => Snorm16x2, 2 => Snorm16x2, 3 => Snorm16x2];
        let fixe = vertex_attr_array![4 => Float32x2, 5 => Float32];
        let bouge = VertexBufferLayout { array_stride: PEAU, step_mode: VertexStepMode::Vertex, attributes: &bouge };
        let fixe = VertexBufferLayout { array_stride: HABIT, step_mode: VertexStepMode::Vertex, attributes: &fixe };
        let (nue, complete) = ([Some(bouge.clone())], [Some(bouge), Some(fixe)]);
        let seule = [Some(&f.vue_seule)];
        let vue_corps = [Some(&f.vue), Some(&f.corps)];
        let vue_tenue = [Some(&f.vue), Some(&f.corps), Some(&f.tenue), Some(&f.lieu)];
        let (vue_decor, vue_effets, vue_image) = ([Some(&f.vue), Some(&f.decor)], [Some(&f.vue), Some(&f.effets)], [Some(&f.vue), Some(&f.image)]);
        let base = Plan {
            nom: "",
            module: &corps,
            sommet: "",
            couleur: None,
            formes: &seule,
            tampons: &nue,
            bande: false,
            cache: None,
            format: hdr,
            melange: false,
            prof: Some((true, true)),
            n,
        };
        // Un corps en miroir a ses triangles retournés.
        let envers = |nom: &str, sommet: &str, couleur: &str, melange: bool| {
            [Face::Front, Face::Back].map(|c| {
                Plan { nom, sommet, couleur: Some(couleur), formes: &vue_corps, cache: Some(c), melange, prof: Some((true, !melange)), ..base }.faire(d)
            })
        };
        let effet = |x: Dessin| {
            let (nom, sommet) = match x {
                Dessin::Cercle => ("cercle", "carre"),
                Dessin::Biseau => ("biseau", "carre"),
                Dessin::Bouffee => ("bouffee", "carre"),
                Dessin::Grenade => ("grenade", "carre"),
                Dessin::Croissant => ("croissant", "ruban"),
                Dessin::Onde => ("onde", "carre"),
                Dessin::Boule => ("boule", "carre"),
                Dessin::Fourche => ("fourche", "carre"),
                Dessin::Jet => ("jet", "carre"),
                Dessin::Machoire => ("machoire", "carre"),
                Dessin::Gerbe => ("gerbe", "etincelle"),
            };
            Plan {
                nom,
                module: &effets,
                sommet,
                couleur: Some(nom),
                formes: &vue_effets,
                tampons: &[],
                bande: true,
                melange: true,
                prof: Some((x != Dessin::Fourche, false)),
                ..base
            }
            .faire(d)
        };
        let passe = |nom: &str, format| {
            Plan { nom, module: &fin, sommet: "plein", couleur: Some(nom), formes: &vue_image, tampons: &[], format, prof: None, n: 1, ..base }.faire(d)
        };
        let taille = vertex_attr_array![0 => Float32x3, 1 => Snorm16x2, 2 => Float32x2, 3 => Unorm16x2, 4 => Unorm8x4];
        let lum = vertex_attr_array![5 => Uint32];
        let tampons = [
            Some(VertexBufferLayout { array_stride: 32, step_mode: VertexStepMode::Vertex, attributes: &taille }),
            Some(VertexBufferLayout { array_stride: 4, step_mode: VertexStepMode::Vertex, attributes: &lum }),
        ];
        let vue_arene = [Some(&f.vue), Some(&f.matiere), Some(&f.lieu)];
        let arene = [n, 1].map(|n| {
            [(false, true), (false, true), (true, false)].map(|(melange, ecrire)| {
                let p = Plan { nom: "arène", module: &volume, sommet: "batir", couleur: Some("eclairer"), formes: &vue_arene, tampons: &tampons, melange, prof: Some((true, ecrire)), n, ..base };
                p.faire(d)
            })
        });
        let ciel = [n, 1].map(|n| {
            Plan { nom: "ciel", module: &volume, sommet: "ciel", couleur: Some("voir"), formes: &vue_arene, tampons: &[], prof: Some((true, false)), n, ..base }.faire(d)
        });
        let calcul = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&f.peau)], immediate_size: 0 });
        Dessins {
            peau: d.create_compute_pipeline(&ComputePipelineDescriptor {
                label: Some("peau"),
                layout: Some(&calcul),
                module: &peau,
                entry_point: Some("deformer"),
                compilation_options: Default::default(),
                cache: None,
            }),
            ombre: Plan { nom: "ombre", sommet: "ombre", n: 1, ..base }.faire(d),
            prof: Plan { nom: "profondeur", sommet: "profondeur", n: 1, ..base }.faire(d),
            corps: Plan { nom: "corps", sommet: "sommet", couleur: Some("peindre"), formes: &vue_tenue, tampons: &complete, ..base }.faire(d),
            trait_: envers("trait", "contour", "encrer", false),
            aura: envers("aura", "aura", "bruler", true),
            sol: Plan { nom: "sol", module: &decor, sommet: "sol", couleur: Some("peindre_sol"), formes: &vue_decor, tampons: &[], bande: true, ..base }.faire(d),
            mur: Plan {
                nom: "mur",
                module: &decor,
                sommet: "mur",
                couleur: Some("peindre_mur"),
                formes: &vue_decor,
                tampons: &[],
                bande: true,
                melange: true,
                prof: Some((true, false)),
                ..base
            }
            .faire(d),
            voile: Plan {
                nom: "voile",
                module: &effets,
                sommet: "plein",
                couleur: Some("voile"),
                formes: &vue_effets,
                tampons: &[],
                melange: true,
                prof: Some((false, false)),
                ..base
            }
            .faire(d),
            effets: DESSINS.map(effet),
            lum: passe("lumieres", hdr),
            flous: ["flou_x", "flou_y", "flou_xx", "flou_yy"].map(|n| passe(n, hdr)),
            fin: passe("finir", sortie),
            arene,
            ciel,
            vitrine: vitrine::Outils::nouveaux(
                &Plan { nom: "corps en vitrine", sommet: "sommet", couleur: Some("peindre"), formes: &vue_tenue, tampons: &complete, ..base },
                &Plan { nom: "trait en vitrine", sommet: "contour", couleur: Some("encrer"), formes: &vue_corps, ..base },
                &Plan { nom: "détourer", module: &fin, sommet: "plein", couleur: Some("detourer"), formes: &vue_image, tampons: &[], prof: None, n: 1, ..base },
                d,
            ),
            corps_miroir: Plan { nom: "corps dans le miroir", sommet: "sommet", couleur: Some("peindre"), formes: &vue_tenue, tampons: &complete, n: 1, ..base }.faire(d),
        }
    }
}

impl Rendu {
    pub fn nouveau(device: Device, queue: Queue, sortie: TextureFormat, lissage: u32, ombres: u32, polices: &Path) -> Result<Self, String> {
        let d = &device;
        let f = d.features();
        let hdr = if f.contains(Features::RG11B10UFLOAT_RENDERABLE) { TextureFormat::Rg11b10Ufloat } else { TextureFormat::Rgba16Float };
        let tout = ShaderStages::VERTEX_FRAGMENT;
        let (pr, co) = (texture(TextureSampleType::Depth), texture(TextureSampleType::Float { filterable: true }));
        let (cmp, fil) = (BindingType::Sampler(SamplerBindingType::Comparison), BindingType::Sampler(SamplerBindingType::Filtering));
        let u = uniforme();
        let formes = Formes {
            vue: forme(d, "vue", tout, &[u, pr, pr, cmp, fil]),
            vue_seule: forme(d, "vue seule", tout, &[u]),
            corps: forme(d, "corps", tout, &[u]),
            tenue: forme(d, "tenue", ShaderStages::FRAGMENT, &[co, co, co, fil, u]),
            peau: forme(d, "peau", ShaderStages::COMPUTE, &[stockage(true), stockage(true), stockage(false), stockage(true), stockage(true)]),
            decor: forme(d, "decor", tout, &[co, co, co, fil, u]),
            effets: forme(d, "effets", tout, &[stockage(true); 3]),
            image: forme(d, "image", ShaderStages::FRAGMENT, &[co, co]),
            matiere: forme(d, "matière", tout, &[co, co, co, co, co, fil, u, co]),
            lieu: forme(d, "lieu", tout, &[stockage(true), co, co, co, co]),
        };
        let lissage = if lissage >= 4 { 4 } else { 1 };
        let dessins = Dessins::nouveaux(d, &formes, hdr, sortie, lissage);
        let vue = d.create_buffer(&BufferDescriptor {
            label: Some("vue"),
            size: size_of::<Vue>() as u64,
            usage: BufferUsages::UNIFORM | BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        let filtre = |nom, c: Option<CompareFunction>, a: u16| {
            d.create_sampler(&SamplerDescriptor {
                label: Some(nom),
                mag_filter: FilterMode::Linear,
                min_filter: FilterMode::Linear,
                mipmap_filter: MipmapFilterMode::Linear,
                compare: c,
                anisotropy_clamp: a,
                ..Default::default()
            })
        };
        let cote_ombre = ombres.clamp(256, 8192);
        let (carres, traits, rubans) = (Tampon::nouveau(d, 64 << 10), Tampon::nouveau(d, 64 << 10), Tampon::nouveau(d, 64 << 10));
        let chrono = f.contains(Features::TIMESTAMP_QUERY).then(|| Chrono {
            requetes: d.create_query_set(&QuerySetDescriptor { label: None, ty: QueryType::Timestamp, count: 2 }),
            resolu: d.create_buffer(&BufferDescriptor {
                label: None,
                size: 256,
                usage: BufferUsages::QUERY_RESOLVE | BufferUsages::COPY_SRC,
                mapped_at_creation: false,
            }),
            lectures: std::array::from_fn(|_| {
                let b = d.create_buffer(&BufferDescriptor {
                    label: None,
                    size: 16,
                    usage: BufferUsages::MAP_READ | BufferUsages::COPY_DST,
                    mapped_at_creation: false,
                });
                (b, Arc::default())
            }),
            periode: queue.get_timestamp_period(),
            i: 0,
        });
        Ok(Rendu {
            vue_seule: lier(d, &formes.vue_seule, &[vue.as_entire_binding()]),
            ombre: cible(d, "ombres", [cote_ombre; 2], PROFONDEUR, 1, TextureUsages::TEXTURE_BINDING),
            cote_ombre,
            compare: filtre("compare", Some(CompareFunction::LessEqual), 1),
            lineaire: filtre("lineaire", None, 1),
            anisotrope: filtre("anisotrope", None, 8),
            pavage: d.create_sampler(&SamplerDescriptor {
                label: Some("pavage"),
                address_mode_u: AddressMode::Repeat,
                address_mode_v: AddressMode::Repeat,
                mag_filter: FilterMode::Linear,
                min_filter: FilterMode::Linear,
                mipmap_filter: MipmapFilterMode::Linear,
                anisotropy_clamp: 8,
                ..Default::default()
            }),
            lien_effets: lier(d, &formes.effets, &[carres.0.as_entire_binding(), traits.0.as_entire_binding(), rubans.0.as_entire_binding()]),
            ui: ui::Dessin::nouveau(d, &queue, sortie, polices)?,
            comprime: f.contains(Features::TEXTURE_COMPRESSION_BC),
            vitrine: None,
            sortie,
            d: dessins,
            formes,
            vue,
            cibles: None,
            places: vec![],
            decor: vec![],
            z_decor: -4.2,
            batie: None,
            ombres: Ombres::nouvelles(d),
            vue_miroir: d.create_buffer(&BufferDescriptor {
                label: Some("vue du miroir"),
                size: size_of::<Vue>() as u64,
                usage: BufferUsages::UNIFORM | BufferUsages::COPY_DST,
                mapped_at_creation: false,
            }),
            manche: 0,
            carres,
            traits,
            rubans,
            lot: vec![],
            hdr,
            lissage,
            chrono,
            carte_ms: 0.,
            queue,
            device,
        })
    }

    pub fn peau(&self, m: &Maillage) -> Arc<Peau> {
        let d = &self.device;
        let fixe: Vec<[f32; 3]> = m.uv.iter().zip(&m.sommets).map(|(u, s)| [u[0], u[1], s.visage]).collect();
        Arc::new(Peau {
            sommets: tampon(d, "peau", cast_slice(&m.sommets), BufferUsages::STORAGE),
            fixe: tampon(d, "peau fixe", cast_slice(&fixe), BufferUsages::VERTEX),
            index: tampon(d, "triangles", cast_slice(&m.index), BufferUsages::INDEX),
            etages: m.etages.clone(),
            parts: m.parts.clone(),
            deltas: tampon(d, "expressions", if m.deltas.is_empty() { &[0; 16] } else { cast_slice(&m.deltas) }, BufferUsages::STORAGE),
            morphs: m.morphs,
            n: m.sommets.len() as u32,
        })
    }
    fn image(&self, x: &Texture, f: Forme) -> TextureView {
        let d = self.device.create_texture_with_data(
            &self.queue,
            &TextureDescriptor {
                label: Some("image"),
                size: Extent3d { width: x.cote[0], height: x.cote[1], depth_or_array_layers: 1 },
                mip_level_count: x.etages.len() as u32,
                sample_count: 1,
                dimension: TextureDimension::D2,
                format: match f {
                    Forme::Couleur => TextureFormat::Bc7RgbaUnormSrgb,
                    Forme::Relief => TextureFormat::Bc5RgUnorm,
                    Forme::Mesures => TextureFormat::Bc7RgbaUnorm,
                },
                usage: TextureUsages::TEXTURE_BINDING,
                view_formats: &[],
            },
            util::TextureDataOrder::LayerMajor,
            &x.etages.concat(),
        );
        d.create_view(&Default::default())
    }
    fn image_simple(&self, im: &image::RgbaImage, srgb: bool) -> TextureView {
        let l = textures::reductions(im, srgb);
        self.device
            .create_texture_with_data(
                &self.queue,
                &TextureDescriptor {
                    label: Some("image"),
                    size: Extent3d { width: im.width(), height: im.height(), depth_or_array_layers: 1 },
                    mip_level_count: l.len() as u32,
                    sample_count: 1,
                    dimension: TextureDimension::D2,
                    format: if srgb { TextureFormat::Rgba8UnormSrgb } else { TextureFormat::Rgba8Unorm },
                    usage: TextureUsages::TEXTURE_BINDING,
                    view_formats: &[],
                },
                util::TextureDataOrder::LayerMajor,
                &l.iter().flat_map(|i| i.as_raw().iter().copied()).collect::<Vec<_>>(),
            )
            .create_view(&Default::default())
    }
    pub fn comprime(&self) -> bool {
        self.comprime
    }
    fn prete(&self, p: &Prete) -> TextureView {
        match p {
            Prete::Comprimee(t, f) => self.image(t, *f),
            Prete::Simple(i, srgb) => self.image_simple(i, *srgb),
        }
    }
    pub fn vetir(&self, v: &Vestiaire) -> [Arc<Tenue>; 2] {
        let images: Vec<_> = v.images.iter().map(|p| self.prete(p)).collect();
        [0, 1].map(|k| {
            let l = v.tenues[k].iter().map(|(genre, i)| {
                let u = tampon(&self.device, "genre", cast_slice(&[*genre as u32 as f32, 0., 0., 0.]), BufferUsages::UNIFORM);
                lier(&self.device, &self.formes.tenue, &[t(&images[i[0]]), t(&images[i[1]]), t(&images[i[2]]), s(&self.pavage), u.as_entire_binding()])
            });
            Arc::new(Tenue(l.collect()))
        })
    }
    pub fn placer(&mut self, l: [(Arc<Peau>, Arc<Tenue>); 2]) {
        let d = &self.device;
        let vide = |nom, taille, u| d.create_buffer(&BufferDescriptor { label: Some(nom), size: taille, usage: u, mapped_at_creation: false });
        self.places = l
            .into_iter()
            .map(|(peau, tenue)| {
                let os = vide("os", 256 * 48, BufferUsages::STORAGE | BufferUsages::COPY_DST);
                let sortie = vide("peau posée", peau.n as u64 * PEAU, BufferUsages::STORAGE | BufferUsages::VERTEX);
                let etat = vide("état", size_of::<Etat>() as u64, BufferUsages::UNIFORM | BufferUsages::COPY_DST);
                let visage = vide("visage", (MORPHS + 1) as u64 * 4, BufferUsages::STORAGE | BufferUsages::COPY_DST);
                Place {
                    calcul: lier(d, &self.formes.peau, &[peau.sommets.as_entire_binding(), os.as_entire_binding(), sortie.as_entire_binding(), peau.deltas.as_entire_binding(), visage.as_entire_binding()]),
                    lien: lier(d, &self.formes.corps, &[etat.as_entire_binding()]),
                    palette: vec![Affine3A::IDENTITY; 256],
                    peau,
                    tenue,
                    os,
                    sortie,
                    etat,
                    visage,
                }
            })
            .collect()
    }
    /// Image de lumière, avec ses réductions : les reflets flous lisent les plus petites.
    fn lumineuse(&self, l: &arene::Lumineuse, reduire: bool) -> TextureView {
        let [w, h] = l.cote;
        let lire = |v: u32| Vec3::new((v & 511) as f32, (v >> 9 & 511) as f32, (v >> 18 & 511) as f32) * 2f32.powi((v >> 27) as i32 - 24);
        let mut tout = l.points.clone();
        let mut n = 1;
        if reduire {
            let (mut a, mut w, mut h): (Vec<Vec3>, _, _) = (l.points.iter().map(|v| lire(*v)).collect(), w as usize, h as usize);
            while w > 1 || h > 1 {
                let (x, y) = ((w / 2).max(1), (h / 2).max(1));
                let b: Vec<Vec3> = (0..x * y)
                    .map(|i| {
                        let (u, v) = (i % x * 2, i / x * 2);
                        let p = |u: usize, v: usize| a[v.min(h - 1) * w + u % w];
                        // Un peu plus large qu'une simple moitié : les flous n'ont pas de carreaux.
                        ((p(u, v) + p(u + 1, v) + p(u, v + 1) + p(u + 1, v + 1)) * 2. + p(u + w - 1, v) + p(u + 2, v + 1) + p(u, v.saturating_sub(1)) + p(u + 1, v + 2)) / 12.
                    })
                    .collect();
                tout.extend(b.iter().map(|c| arene::partager(c.to_array())));
                (a, w, h) = (b, x, y);
                n += 1
            }
        }
        self.device
            .create_texture_with_data(
                &self.queue,
                &TextureDescriptor {
                    label: Some("lumière"),
                    size: Extent3d { width: w, height: h, depth_or_array_layers: 1 },
                    mip_level_count: n,
                    sample_count: 1,
                    dimension: TextureDimension::D2,
                    format: TextureFormat::Rgb9e5Ufloat,
                    usage: TextureUsages::TEXTURE_BINDING,
                    view_formats: &[],
                },
                util::TextureDataOrder::LayerMajor,
                cast_slice(&tout),
            )
            .create_view(&Default::default())
    }
    /// Une couleur unie d'un point, à la place d'une image absente.
    fn unie(&self, c: [u8; 4], srgb: bool) -> TextureView {
        self.image_simple(&image::RgbaImage::from_pixel(1, 1, image::Rgba(c)), srgb)
    }
    fn batir(&mut self, a: Arene, lieux: Vec<Lieu>) {
        let d = &self.device;
        let images: Vec<TextureView> = a.images.iter().map(|i| self.image(&i.t, i.forme)).collect();
        let (blanc, plat) = (self.unie([255; 4], true), self.unie([128, 128, 255, 255], false));
        let mesures = self.unie([255; 4], false);
        let nuit = |c: [f32; 3]| self.lumineuse(&arene::Lumineuse { cote: [1, 1], points: vec![arene::partager(c)] }, false);
        let noir = nuit([0.; 3]);
        // Une manche sans carte garde celle d'avant.
        let suite = |l: &[Option<arene::Lumineuse>; 3], reduire: bool, defaut: [f32; 3]| -> [TextureView; 3] {
            let mut avant = nuit(defaut);
            std::array::from_fn(|r| {
                if let Some(c) = &l[r] {
                    avant = self.lumineuse(c, reduire)
                }
                avant.clone()
            })
        };
        let cartes: Vec<_> = a.cartes.iter().map(|c| suite(c, false, [0.; 3])).collect();
        let c = lieux[0].ciel.0 * 0.4;
        let sondes = suite(&a.sondes, true, c.to_array());
        let danses: std::collections::HashMap<u32, (TextureView, f32)> = a
            .foule
            .iter()
            .map(|(n, f)| {
                let x = d.create_texture_with_data(
                    &self.queue,
                    &TextureDescriptor {
                        label: Some("spectateur"),
                        size: Extent3d { width: f.cote[0], height: f.cote[1], depth_or_array_layers: 1 },
                        mip_level_count: 1,
                        sample_count: 1,
                        dimension: TextureDimension::D2,
                        format: TextureFormat::Rgb10a2Unorm,
                        usage: TextureUsages::TEXTURE_BINDING,
                        view_formats: &[],
                    },
                    util::TextureDataOrder::LayerMajor,
                    cast_slice(&f.points),
                );
                (*n, (x.create_view(&Default::default()), f.ampleur))
            })
            .collect();
        let matieres = [0, 1, 2].map(|r| {
            a.matieres
                .iter()
                .map(|m| {
                    let i = |k: usize, defaut| m.images[k].map_or(defaut, |i| &images[i]);
                    let carte = m.lumiere.map(|g| &cartes[g][r]);
                    let aussi = m.lumiere.is_some_and(|g| a.cartes[g].iter().any(|c| c.is_some()));
                    let (danse, ampleur) = m.foule.and_then(|n| danses.get(&n)).map_or((&blanc, 0.), |(t, a)| (t, *a));
                    let boucle = m.foule.and_then(|n| lieux[r].foule.get(&n.to_string())).map_or(Vec4::ZERO, |f| Vec4::new(f.calme[0], f.calme[1], f.joie[0], f.joie[1]));
                    let u = [
                        Vec4::from(m.couleur),
                        Vec3::from(m.emission).extend(0.),
                        Vec4::new(m.rugosite, m.metal, m.relief, m.coupe),
                        Vec4::new(m.role as u32 as f32, aussi as u32 as f32, m.melange as u32 as f32, m.nue as u32 as f32),
                        boucle,
                        {
                            let c = m.foule.and_then(|n| lieux[r].foule.get(&n.to_string())).map_or([0.; 2], |f| f.choc);
                            Vec4::new(ampleur, c[0], c[1], 0.)
                        },
                    ];
                    let u = tampon(d, "matière", cast_slice(&u), BufferUsages::UNIFORM);
                    let l = [t(i(0, &blanc)), t(i(1, &plat)), t(i(2, &mesures)), t(i(3, &blanc)), t(carte.unwrap_or(&noir)), s(&self.pavage), u.as_entire_binding(), t(danse)];
                    lier(d, &self.formes.matiere, &l)
                })
                .collect()
        });
        let places: Vec<_> = a
            .places
            .iter()
            .zip(&a.decalages)
            .map(|(m, d)| {
                let l = arene::lignes(m);
                [l[0], l[1], l[2], [*d, 0., 0., 0.]]
            })
            .collect();
        log::info!("arène : {} triangles, {} matières, {} appels, {} images", a.triangles, a.matieres.len(), a.lots.len(), a.images.len());
        self.batie = Some(Batie {
            sommets: tampon(d, "arène", cast_slice(&a.sommets), BufferUsages::VERTEX),
            lum: [0, 1, 2].map(|r| tampon(d, "lumière des sommets", cast_slice(&a.lum[r]), BufferUsages::VERTEX)),
            index: tampon(d, "triangles de l'arène", cast_slice(&a.index), BufferUsages::INDEX),
            places: tampon(d, "places", cast_slice(&places), BufferUsages::STORAGE | BufferUsages::COPY_DST),
            matieres,
            sondes,
            eau: a.eau.as_ref().map_or_else(|| self.unie([0, 255, 0, 255], false), |i| self.image(&i.t, i.forme)),
            foule: danses.into_values().map(|d| d.0).collect(),
            bouges: vec![],
            a,
            lieux,
        });
        self.vitrine = None;
        self.cibles = None
    }
    pub fn decor(&mut self, x: &Decor, dossier: &Path, cache: &Path) -> Result<(), String> {
        if !x.lieux.is_empty() {
            let deja = self.batie.take().filter(|b| b.a.origine == dossier && std::fs::metadata(dossier.join("arene.glb")).and_then(|m| m.modified()).ok() == b.a.date);
            match deja {
                Some(b) => self.batie = Some(Batie { lieux: x.lieux.clone(), ..b }),
                None => {
                    if !self.comprime {
                        return Err("cette carte graphique ne lit pas les images compressées de l'arène".into());
                    }
                    let a = Arene::charger(dossier, cache)?;
                    self.batir(a, x.lieux.clone())
                }
            }
            self.decor = vec![];
            return Ok(());
        }
        self.batie = None;
        self.vitrine = None;
        self.cibles = None;
        let lire = |f: &str| image::open(dossier.join(f)).map(|i| i.into_rgba8()).map_err(|e| format!("{f} : {e}"));
        let u = |v: [Vec4; 2]| tampon(&self.device, "plan", cast_slice(&v), BufferUsages::UNIFORM);
        let mut l = vec![];
        let (eau, facade) = (self.image_simple(&lire(&x.flaques)?, false), self.image_simple(&lire(&x.facade)?, true));
        let pave = self.image_simple(&lire(&x.pave)?, true);
        let mut lier_plan = |i: &TextureView, v| {
            l.push(lier(&self.device, &self.formes.decor, &[t(i), t(&eau), t(&facade), s(&self.anisotrope), u(v).as_entire_binding()]))
        };
        lier_plan(&pave, [Vec4::ZERO; 2]);
        for p in &x.plans {
            let i = self.image_simple(&lire(&p.image)?, true);
            lier_plan(&i, [Vec4::new(0., p.bas + p.hauteur / 2., -p.recul, 1.), Vec4::new(p.largeur / 2., p.hauteur / 2., 0., 0.)])
        }
        self.z_decor = x.plans.last().map_or(-4.2, |p| -p.recul);
        self.decor = l;
        Ok(())
    }

    fn cibles(&mut self, taille: [u32; 2]) {
        if self.cibles.as_ref().is_some_and(|c| c.taille == taille) {
            return;
        }
        let d = &self.device;
        let lu = TextureUsages::TEXTURE_BINDING;
        let prof = cible(d, "profondeur", taille, PROFONDEUR, 1, lu);
        let image = cible(d, "image", taille, self.hdr, 1, lu);
        let petite = taille.map(|v| (v / 4).max(1));
        let petites = [0, 1].map(|_| cible(d, "lueur", petite, self.hdr, 1, lu));
        let lien = |a: &TextureView, b: &TextureView| lier(d, &self.formes.image, &[t(a), t(b)]);
        // Le sol reflète à demi-définition : l'eau tremble, personne ne compte les points.
        let demi = if self.batie.is_some() { taille.map(|v| (v / 2).max(1)) } else { [1, 1] };
        let miroir = cible(d, "miroir", demi, self.hdr, 1, lu);
        let vide = cible(d, "miroir du miroir", [1, 1], self.hdr, 1, lu);
        // Hors d'une arène en volume, les corps lisent un lieu vide.
        let rien = || {
            let n = self.unie([0; 4], false);
            let l = tampon(d, "places", &[0; 64], BufferUsages::STORAGE);
            let g = lier(d, &self.formes.lieu, &[l.as_entire_binding(), t(&n), t(&n), t(&n), t(&n)]);
            vec![[g.clone(), g]]
        };
        let lieux = self.batie.as_ref().map_or_else(rien, |b| {
            (0..3)
                .map(|r| {
                    [&miroir, &vide].map(|m| lier(d, &self.formes.lieu, &[b.places.as_entire_binding(), t(&b.sondes[r]), t(&b.eau), t(&self.ombres.encre), t(m)]))
                })
                .collect()
        });
        self.cibles = Some(Cibles {
            taille,
            prof_miroir: cible(d, "profondeur du miroir", demi, PROFONDEUR, 1, TextureUsages::empty()),
            lien_vue_miroir: lier(d, &self.formes.vue, &[self.vue_miroir.as_entire_binding(), t(&prof), t(&self.ombre), s(&self.compare), s(&self.lineaire)]),
            lieux,
            miroir,
            multi: (self.lissage > 1).then(|| cible(d, "image lissée", taille, self.hdr, self.lissage, TextureUsages::empty())),
            prof_multi: cible(d, "profondeur lissée", taille, PROFONDEUR, self.lissage, TextureUsages::empty()),
            lien_vue: lier(d, &self.formes.vue, &[self.vue.as_entire_binding(), t(&prof), t(&self.ombre), s(&self.compare), s(&self.lineaire)]),
            lien_image: lien(&image, &image),
            liens_petites: [lien(&petites[0], &petites[0]), lien(&petites[1], &petites[1])],
            lien_fin: lien(&image, &petites[0]),
            prof,
            image,
            petites,
        })
    }

    /// Dessine l'image et l'affichage sur `sortie`. `taille` : définition de la 3D, qui peut être plus petite que l'écran.
    /// Dessine une image du combat. `zone` : la partie de l'écran qu'elle occupe, en pixels.
    #[allow(clippy::too_many_arguments)]
    pub fn dessiner(&mut self, im: &mut Image, l: &Lumiere, corps: [&crate::corps::Corps; 2], ui: &Ui, sortie: &TextureView, zone: [u32; 4], taille: [u32; 2]) {
        self.manche = im.r.manche;
        self.cibles(taille);
        self.ecrire(im, l, corps, taille);
        self.ui.preparer(&self.device, &self.queue, ui, [zone[2], zone[3]]);
        let mut e = self.device.create_command_encoder(&Default::default());
        let c = self.cibles.as_ref().unwrap();
        let temps = |debut: bool| {
            self.chrono.as_ref().map(|c| RenderPassTimestampWrites {
                query_set: &c.requetes,
                beginning_of_pass_write_index: debut.then_some(0),
                end_of_pass_write_index: (!debut).then_some(1),
            })
        };
        let qui: Vec<usize> = (0..self.places.len()).filter(|&i| im.r.corps[i].visible).collect();
        {
            let mut p = e.begin_compute_pass(&Default::default());
            p.set_pipeline(&self.d.peau);
            for &i in &qui {
                p.set_bind_group(0, &self.places[i].calcul, &[]);
                p.dispatch_workgroups(self.places[i].peau.n.div_ceil(64), 1, 1)
            }
        }
        let prof = |v| RenderPassDepthStencilAttachment {
            view: v,
            depth_ops: Some(Operations { load: LoadOp::Clear(1.), store: StoreOp::Store }),
            stencil_ops: None,
        };
        // Ombres et profondeur : la finesse basse suffit.
        for (nom, cible, dessin) in [("ombres", &self.ombre, &self.d.ombre), ("profondeur", &c.prof, &self.d.prof)] {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some(nom),
                depth_stencil_attachment: Some(prof(cible)),
                timestamp_writes: if nom == "ombres" { temps(true) } else { None },
                ..Default::default()
            });
            p.set_pipeline(dessin);
            p.set_bind_group(0, &self.vue_seule, &[]);
            for &i in &qui {
                self.poser(&mut p, i, 2)
            }
        }
        let etage = |i: usize| if im.r.corps[i].pleine { 0 } else { 1 };
        if let Some(b) = &self.batie {
            self.ombres.dessiner(&mut e, |p, i| {
                if qui.contains(&i) {
                    self.poser(p, i, 1)
                }
            });
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("miroir"),
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &c.miroir,
                    depth_slice: None,
                    resolve_target: None,
                    ops: Operations { load: LoadOp::Clear(Color::BLACK), store: StoreOp::Store },
                })],
                depth_stencil_attachment: Some(RenderPassDepthStencilAttachment {
                    depth_ops: Some(Operations { load: LoadOp::Clear(1.), store: StoreOp::Discard }),
                    ..prof(&c.prof_miroir)
                }),
                ..Default::default()
            });
            p.set_bind_group(0, &c.lien_vue_miroir, &[]);
            p.set_pipeline(&self.d.corps_miroir);
            for &i in &qui {
                p.set_bind_group(1, &self.places[i].lien, &[]);
                p.set_bind_group(3, &c.lieux[self.manche.min(2)][1], &[]);
                self.habiller(&mut p, i, 2)
            }
            self.lieu(&mut p, b, &c.lieux, 1)
        }
        {
            let fond = if let Some(b) = &self.batie { b.lieux[0].brume.couleur.0 } else { l.ciel.0 };
            let couleur = RenderPassColorAttachment {
                view: c.multi.as_ref().unwrap_or(&c.image),
                depth_slice: None,
                resolve_target: c.multi.as_ref().map(|_| &c.image),
                ops: Operations {
                    load: LoadOp::Clear(Color { r: fond.x as f64, g: fond.y as f64, b: fond.z as f64, a: 1. }),
                    store: if c.multi.is_some() { StoreOp::Discard } else { StoreOp::Store },
                },
            };
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("scène"),
                color_attachments: &[Some(couleur)],
                depth_stencil_attachment: Some(RenderPassDepthStencilAttachment {
                    depth_ops: Some(Operations { load: LoadOp::Clear(1.), store: StoreOp::Discard }),
                    ..prof(&c.prof_multi)
                }),
                ..Default::default()
            });
            p.set_bind_group(0, &c.lien_vue, &[]);
            // Les corps d'abord : tout ce qu'ils cachent n'est pas calculé.
            p.set_pipeline(&self.d.corps);
            for &i in &qui {
                p.set_bind_group(1, &self.places[i].lien, &[]);
                p.set_bind_group(3, &c.lieux[self.manche.min(c.lieux.len() - 1)][0], &[]);
                self.habiller(&mut p, i, etage(i))
            }
            for &i in &qui {
                p.set_pipeline(&self.d.trait_[im.poses[i].racine.miroir as usize]);
                p.set_bind_group(1, &self.places[i].lien, &[]);
                self.poser(&mut p, i, etage(i))
            }
            if let Some((sol, murs)) = self.decor.split_first() {
                p.set_pipeline(&self.d.sol);
                p.set_bind_group(1, sol, &[]);
                p.draw(0..4, 0..1);
                p.set_pipeline(&self.d.mur);
                for m in murs {
                    p.set_bind_group(1, m, &[]);
                    p.draw(0..4, 0..1)
                }
            }
            if let Some(b) = &self.batie {
                self.lieu(&mut p, b, &c.lieux, 0)
            }
            if im.r.voile > 0. || im.r.plein > 0. {
                p.set_pipeline(&self.d.voile);
                p.set_bind_group(1, &self.lien_effets, &[]);
                p.draw(0..3, 0..1)
            }
            for &i in qui.iter().filter(|&&i| im.r.corps[i].flammes > 0.01) {
                p.set_pipeline(&self.d.aura[im.poses[i].racine.miroir as usize]);
                p.set_bind_group(1, &self.places[i].lien, &[]);
                self.poser(&mut p, i, etage(i))
            }
            p.set_bind_group(1, &self.lien_effets, &[]);
            let mut debut = 0;
            for (d, pipe) in DESSINS.iter().zip(&self.d.effets) {
                let (n, sommets, de) = match d {
                    Dessin::Gerbe => (im.effets.traits.len() as u32, 4, 0),
                    Dessin::Croissant => (im.effets.carres[*d as usize].len() as u32, RUBAN as u32 * 2, debut),
                    _ => (im.effets.carres[*d as usize].len() as u32, 4, debut),
                };
                if n > 0 {
                    p.set_pipeline(pipe);
                    p.draw(0..sommets, de..de + n);
                    if *d != Dessin::Gerbe {
                        debut += n
                    }
                }
            }
        }
        // Lueurs, au quart de la définition.
        let suite = [
            (&self.d.lum, &c.lien_image, &c.petites[0]),
            (&self.d.flous[0], &c.liens_petites[0], &c.petites[1]),
            (&self.d.flous[1], &c.liens_petites[1], &c.petites[0]),
            (&self.d.flous[2], &c.liens_petites[0], &c.petites[1]),
            (&self.d.flous[3], &c.liens_petites[1], &c.petites[0]),
            (&self.d.fin, &c.lien_fin, sortie),
        ];
        for (k, (dessin, lien, cible)) in suite.into_iter().enumerate() {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("sortie"),
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: cible,
                    depth_slice: None,
                    resolve_target: None,
                    ops: Operations { load: LoadOp::Clear(Color::BLACK), store: StoreOp::Store },
                })],
                timestamp_writes: if k == 5 { temps(false) } else { None },
                ..Default::default()
            });
            p.set_pipeline(dessin);
            p.set_bind_group(0, &c.lien_vue, &[]);
            p.set_bind_group(1, lien, &[]);
            if k == 5 {
                let [x, y, w, h] = zone.map(|v| v as f32);
                p.set_viewport(x, y, w, h, 0., 1.)
            }
            p.draw(0..3, 0..1);
            if k == 5 {
                self.ui.dessiner(&mut p)
            }
        }
        self.mesurer(e)
    }
    /// Un fond uni et l'affichage seul, pendant le chargement.
    pub fn vide(&mut self, ui: &Ui, sortie: &TextureView, ecran: [u32; 2]) {
        self.ui.preparer(&self.device, &self.queue, ui, ecran);
        let mut e = self.device.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("attente"),
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: sortie,
                    depth_slice: None,
                    resolve_target: None,
                    ops: Operations { load: LoadOp::Clear(Color { r: 0.051, g: 0.039, b: 0.11, a: 1. }), store: StoreOp::Store },
                })],
                ..Default::default()
            });
            self.ui.dessiner(&mut p)
        }
        self.queue.submit([e.finish()]);
    }
    /// Dessine l'arène : `m` = 1 dans le miroir du sol.
    fn lieu(&self, p: &mut RenderPass, b: &Batie, liens: &[[BindGroup; 2]], m: usize) {
        let r = self.manche.min(2);
        p.set_bind_group(2, &liens[r][m], &[]);
        p.set_vertex_buffer(0, b.sommets.slice(..));
        p.set_vertex_buffer(1, b.lum[r].slice(..));
        p.set_index_buffer(b.index.slice(..), IndexFormat::Uint32);
        let (mut avant, mut matiere, mut ciel) = (usize::MAX, usize::MAX, false);
        for l in &b.a.lots {
            let x = &b.a.matieres[l.matiere];
            if x.role == arene::Role::Eau && b.lieux[r].eau.niveau <= 0. {
                continue;
            }
            let k = if x.melange { 2 } else { (x.coupe > 0.) as usize };
            // Le ciel après tout ce qui est plein, avant ce qui est transparent.
            if k == 2 && !ciel {
                ciel = true;
                p.set_bind_group(1, &b.matieres[r][l.matiere], &[]);
                p.set_pipeline(&self.d.ciel[m]);
                p.draw(0..3, 0..1);
                avant = usize::MAX
            }
            if k != avant {
                p.set_pipeline(&self.d.arene[m][k]);
                avant = k
            }
            if l.matiere != matiere {
                p.set_bind_group(1, &b.matieres[r][l.matiere], &[]);
                matiere = l.matiere
            }
            p.draw_indexed(l.index.clone(), l.base, l.places.clone())
        }
        if !ciel && !b.a.lots.is_empty() {
            p.set_pipeline(&self.d.ciel[m]);
            p.draw(0..3, 0..1)
        }
    }
    /// Le corps, matière par matière.
    fn habiller(&self, p: &mut RenderPass, i: usize, etage: usize) {
        let x = &self.places[i];
        p.set_vertex_buffer(0, x.sortie.slice(..));
        p.set_vertex_buffer(1, x.peau.fixe.slice(..));
        p.set_index_buffer(x.peau.index.slice(..), IndexFormat::Uint32);
        for (part, lien) in x.peau.parts[etage].iter().zip(&x.tenue.0) {
            p.set_bind_group(2, lien, &[]);
            p.draw_indexed(part.clone(), 0, 0..1)
        }
    }
    fn poser(&self, p: &mut RenderPass, i: usize, etage: usize) {
        let x = &self.places[i];
        p.set_vertex_buffer(0, x.sortie.slice(..));
        p.set_index_buffer(x.peau.index.slice(..), IndexFormat::Uint32);
        p.draw_indexed(x.peau.etages[etage].clone(), 0, 0..1)
    }
    /// Envoie l'image à la carte, et relève le temps d'une image précédente sans jamais l'attendre.
    fn mesurer(&mut self, mut e: CommandEncoder) {
        use std::sync::atomic::Ordering::*;
        let mut lire = None;
        if let Some(c) = &mut self.chrono {
            c.i = (c.i + 1) % c.lectures.len();
            let (b, etat) = &c.lectures[c.i];
            if etat.load(Acquire) == 2 {
                if let Ok(m) = b.slice(..).get_mapped_range() {
                    let v = |i: usize| u64::from_le_bytes(m[i * 8..i * 8 + 8].try_into().unwrap());
                    self.carte_ms = v(1).saturating_sub(v(0)) as f32 * c.periode / 1e6;
                }
                b.unmap();
                etat.store(0, Release)
            }
            if etat.load(Acquire) == 0 {
                e.resolve_query_set(&c.requetes, 0..2, &c.resolu, 0);
                e.copy_buffer_to_buffer(&c.resolu, 0, b, 0, Some(16));
                etat.store(1, Release);
                lire = Some((b.clone(), etat.clone()))
            }
        }
        self.queue.submit([e.finish()]);
        if let Some((b, etat)) = lire {
            b.slice(..).map_async(MapMode::Read, move |r| etat.store(if r.is_ok() { 2 } else { 0 }, Release))
        }
        let _ = self.device.poll(PollType::Poll);
    }
    fn ecrire(&mut self, im: &mut Image, l: &Lumiere, corps: [&crate::corps::Corps; 2], [w, h]: [u32; 2]) {
        let q = &self.queue;
        let (r, k) = (&im.r, &im.camera);
        let (vue, proj) = (k.vue(), k.projection());
        let vp = proj * vue;
        // Lumière du soleil des enseignes : elle suit la caméra.
        let vers = Vec3::new(r.lumiere_x, 0.9, 0.);
        let source = Vec3::from(l.position) + Vec3::X * r.lumiere_x;
        let z = (source - vers).normalize();
        let x = Vec3::Y.cross(z).normalize();
        let y = z.cross(x);
        let vl = Mat4::from_cols(x.extend(0.), y.extend(0.), z.extend(0.), source.extend(1.)).inverse();
        let (pres, loin) = (0.1, 14.);
        let ortho = Mat4::from_cols(
            Vec4::X / 2.9,
            Vec4::Y / 1.6,
            Vec4::Z / (pres - loin),
            Vec4::new(0., 0., pres / (pres - loin), 1.),
        );
        let c = vp * r.centre.extend(1.);
        let c = (c.truncate() / c.w) * 0.5 + 0.5;
        let v = Vue {
            vp,
            vue,
            proj,
            lumiere: ortho * vl,
            ecran: Vec4::new(w as f32, h as f32, 1. / w as f32, 1. / h as f32),
            oeil: k.p.extend(1.),
            dir: (vue.transform_vector3(z)).extend(self.cote_ombre as f32),
            ambiance: l.ambiance.v(),
            sol: l.sol.v(),
            bord: l.bord.0.extend(l.force_bord),
            traits: Vec4::new(l.contour, l.interieur, l.largeur_bord, im.temps),
            lieu: r.lieu.extend(r.force),
            teinte: r.teinte,
            voile: Vec4::new(r.voile, r.plein, r.voile_g, 0.),
            voile_c: r.voile_c[0],
            voile_d: r.voile_c[1],
            centre: Vec4::new(c.x, c.y, r.flou, r.lignes),
            fin: Vec4::new(r.graine, 0., r.blanc, w as f32 / h as f32),
            encre: r.encre,
            fond: Vec4::new(self.z_decor, 0., 0., 0.),
            pieds: im.pieds.map(|p| p.extend(0.)),
            image: Vec4::ONE,
            image_l: Vec4::ONE,
            ..Zeroable::zeroed()
        };
        let mut v = v;
        if let Some(b) = &mut self.batie {
            let x = &b.lieux[self.manche.min(2)];
            let s = im.temps / 60.;
            let mut lampe = Vec3::from(x.lampe.position);
            lampe.x += r.lumiere_x * x.lampe.suit;
            // La lampe voit large et bas : tout le terrain, du sol jusqu'aux plus hauts sauts.
            let (gauche, haut, bas, pres, loin) = (1.5, 1.6, -0.35, 1.2, 24.);
            let k = loin / (pres - loin);
            let cadre = Mat4::from_cols(
                Vec4::X / gauche,
                Vec4::Y * (2. / (haut - bas)),
                Vec4::new(0., (haut + bas) / (haut - bas), k, -1.),
                Vec4::Z * (k * pres),
            );
            v.lumiere = cadre * Mat4::from_translation(-lampe);
            let origine = [r.cam[0] - ombre::MUR[0] / 2., -0.6];
            v.mur = Vec4::new(origine[0], origine[1], ombre::MUR[0], ombre::MUR[1]);
            v.mur_t = Vec4::new(x.mur.z, s, 0., 1.);
            v.lampe = lampe.extend(x.lampe.force);
            v.lampe_c = x.lampe.couleur.0.extend(x.lampe.rayon);
            let (demi, fondu) = ((x.lampe.angle.to_radians() / 2.).cos(), x.lampe.fondu.clamp(0.02, 1.));
            v.lampe_d = (Vec3::from(x.lampe.vise) - Vec3::from(x.lampe.position)).normalize_or(Vec3::NEG_Z).extend(demi);
            let [chute, lourd, ko, gauche, droite] = im.secousses.map(|n| n / 60.);
            // La porte qui lâche : de quel côté, depuis combien de secondes, et à qui appartient l'ombre déchirée.
            let cede = gauche.max(droite) + crate::scene::RUPTURE / 60.;
            let age = if cede >= 0. && s >= cede { s - cede } else { 0. };
            v.rompt = Vec4::new(if droite > gauche { 1. } else { -1. }, age, im.perdant as f32, 0.);
            v.panneau = Vec4::new(x.mur.panneau[0], x.mur.panneau[1], crate::scene::FRACAS / 60., crate::scene::VAGUE);
            // Le public recule d'abord, puis se lève.
            v.foule = if cede >= 0. { Vec4::new(ko + 1.7, fondu, cede, 0.) } else { Vec4::new(ko, fondu, lourd.max(chute), 0.) };
            for (i, a) in x.lampes.iter().take(4).enumerate() {
                v.lampes[i * 2] = Vec3::from(a.position).extend(a.portee.max(0.1));
                v.lampes[i * 2 + 1] = (a.couleur.0 * a.force).extend(1.)
            }
            v.ciel = x.ciel.0.extend(1.);
            v.eau_c = x.eau.couleur.0.extend(if im.betes[1].devant { 1. } else { 0. });
            v.sol_r = Vec4::from(x.sol.rect);
            v.eau = Vec4::new(x.eau.niveau, 0., x.sol.reflet, 1.);
            v.brume = x.brume.couleur.0.extend(x.brume.densite);
            // Un gros coup presse la porte : elle crache plus fort, puis se calme.
            let presse = |t: f32, tenue: f32| if s >= t { (-(s - t) / tenue).exp() } else { 0. };
            let [filets, nappe] = x.eau.jets;
            let filets = (filets + 0.55 * presse(lourd, 0.8) + presse(ko, 2.5)).min(1.4);
            // Au dernier K.O., la porte cède et l'eau monte aux mollets.
            let montee = 0.09 * (1. - (-age / 1.2).exp());
            v.brume_h = Vec4::new(x.brume.hauteur.max(0.1), filets, (nappe + 0.35 * nappe.min(1.) * presse(lourd, 0.8) + presse(ko, 2.5) * nappe).min(1.6), 0.);
            v.eau.x += montee;
            v.image = Vec4::new(x.image.exposition, x.image.contraste, x.image.saturation, 0.);
            v.image_o = x.image.ombres.v();
            v.image_l = x.image.lumieres.v();
            // La tour est derrière la porte : ce qu'on voit de son faisceau descend du haut de l'image, côté caméra.
            let source = Vec3::new(im.phare.x * 0.25 + 2., 10.5, 5.);
            v.phare = source.extend(x.phare.angle.to_radians().cos());
            v.phare_d = (im.phare.truncate() - source).normalize_or_zero().extend(im.phare.x);
            v.phare_c = x.phare.couleur.0.extend(x.phare.force * im.phare.w);
            v.shift = r.shift;
            for i in 0..2 {
                v.oeils[i] = im.betes[i].oeil;
                if age > 0. && i == im.perdant {
                    v.oeils[i].w *= (1. - age * 4.).max(0.)
                }
                for (a, b) in v.plis[i * 2 * crate::bete::PLIS..].iter_mut().zip(&im.betes[i].plis) {
                    *a = *b
                }
                v.voix[i] = r.corps[i].bord.truncate().extend(im.betes[i].sens)
            }
            self.ombres.ecrire(q, origine, lampe.extend(x.mur.z), s, &im.betes);
            let depuis = |nom: &str| {
                let t = x.reactions.iter().filter(|r| r.noeud == nom).map(|r| im.secousses[r.quand as usize]).filter(|n| (0. ..=im.temps).contains(n)).reduce(f32::max);
                t.map_or(0., |t| (im.temps - t) / 60.)
            };
            b.a.bouger(s, depuis, &mut b.bouges);
            for (n, m) in &b.bouges {
                q.write_buffer(&b.places, *n as u64 * 64, cast_slice(&arene::lignes(m)))
            }
            // Le miroir est posé sur l'eau dès qu'elle dépasse la dalle.
            let h = v.eau.x.max(0.);
            let miroir = Mat4::from_translation(Vec3::Y * 2. * h) * Mat4::from_scale(Vec3::new(1., -1., 1.));
            let mut w = v;
            w.vp = v.vp * miroir;
            w.vue = v.vue * miroir;
            w.oeil.y = 2. * h - v.oeil.y;
            w.mur_t.z = 1.;
            w.ecran = Vec4::new((w.ecran.x / 2.).floor(), (w.ecran.y / 2.).floor(), w.ecran.z * 2., w.ecran.w * 2.);
            q.write_buffer(&self.vue_miroir, 0, bytes_of(&w))
        }
        q.write_buffer(&self.vue, 0, bytes_of(&v));
        self.habits(im, corps);
        let q = &self.queue;
        let t = &im.effets;
        self.lot.clear();
        for d in DESSINS.iter().filter(|d| **d != Dessin::Gerbe) {
            self.lot.extend_from_slice(&t.carres[*d as usize])
        }
        let d = &self.device;
        let change = self.carres.tenir(d, (self.lot.len() * size_of::<Carre>()) as u64)
            | self.traits.tenir(d, (t.traits.len() * size_of::<Trait>()) as u64)
            | self.rubans.tenir(d, (t.rubans.len() * 16) as u64);
        if change {
            self.lien_effets =
                lier(d, &self.formes.effets, &[self.carres.0.as_entire_binding(), self.traits.0.as_entire_binding(), self.rubans.0.as_entire_binding()])
        }
        q.write_buffer(&self.carres.0, 0, cast_slice(&self.lot));
        q.write_buffer(&self.traits.0, 0, cast_slice(&t.traits));
        q.write_buffer(&self.rubans.0, 0, cast_slice(&t.rubans))
    }
    /// La pose, le visage et l'état de chaque corps.
    fn habits(&mut self, im: &mut Image, corps: [&crate::corps::Corps; 2]) {
        let (q, r) = (&self.queue, &im.r);
        for (i, p) in self.places.iter_mut().enumerate() {
            let a = &r.corps[i];
            if !a.visible {
                continue;
            }
            im.poses[i].palette(corps[i], &mut p.palette);
            // Trois lignes par os : la carte lit un produit de moins qu'avec une matrice entière.
            let mut lignes = [[Vec4::ZERO; 3]; 256];
            let n = corps[i].s.len();
            for (l, m) in lignes.iter_mut().zip(&p.palette[..n]) {
                let t = Mat4::from(*m).transpose();
                *l = [t.x_axis, t.y_axis, t.z_axis]
            }
            q.write_buffer(&p.os, 0, cast_slice(&lignes[..n]));
            if p.peau.morphs > 0 {
                let mut f = [0f32; MORPHS + 1];
                f[0] = p.peau.morphs as f32;
                f[1..].copy_from_slice(&im.visages[i]);
                q.write_buffer(&p.visage, 0, cast_slice(&f))
            }
            let etat = Etat {
                encres: a.encres,
                aura: a.aura,
                etat: Vec4::new(a.electro, a.blanc, a.gros, a.flammes),
                autre: Vec4::new(im.poses[i].racine.miroir as u32 as f32, if im.poses[i].racine.miroir { 1. } else { -1. }, a.possede, i as f32),
                bord: a.bord,
            };
            q.write_buffer(&p.etat, 0, bytes_of(&etat))
        }
    }
}
