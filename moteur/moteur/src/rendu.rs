//! Dessine une image : peau déformée une seule fois, ombres, profondeur, corps, décor, effets, lueurs, affichage.
//! Tout ce qui se dessine est compilé au chargement : aucun à-coup au premier impact.

use crate::corps::Maillage;
use crate::donnees::{Decor, Lumiere};
use crate::effets::{Carre, DESSINS, Dessin, RUBAN, Trait};
use crate::scene::Image;
use crate::textures::{self, Forme, Texture};
use crate::ui::{self, Ui};
use bytemuck::{Pod, Zeroable, bytes_of, cast_slice};
use glam::{Affine3A, Mat4, Vec3, Vec4};
use std::ops::Range;
use std::path::Path;
use std::sync::Arc;
use wgpu::util::DeviceExt;
use wgpu::*;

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
}
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Etat {
    encres: [Vec4; 4],
    aura: [Vec4; 2],
    etat: Vec4,
    autre: Vec4,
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
    n: u32,
}
/// Une image préparée hors du fil de dessin, prête à partir sur la carte.
pub enum Prete {
    Comprimee(Texture, Forme),
    /// Carte sans compression : image entière, et si ce sont des couleurs.
    Simple(image::RgbaImage, bool),
}
impl Prete {
    pub fn lire(o: &[u8], f: Forme, comprime: bool, cache: &Path) -> Result<Self, String> {
        let couleur = f == Forme::Couleur;
        if o.is_empty() {
            return Ok(Prete::Simple(image::RgbaImage::from_pixel(1, 1, image::Rgba([128, 128, 255, 255])), couleur));
        }
        if comprime {
            return Ok(Prete::Comprimee(textures::preparer(o, f, if couleur { 4096 } else { 2048 }, cache)?, f));
        }
        let mut im = image::load_from_memory(o).map_err(|e| e.to_string())?.into_rgba8();
        while im.width() > 2048 {
            im = textures::reductions(&im, couleur).swap_remove(1)
        }
        Ok(Prete::Simple(im, couleur))
    }
}
/// Une tenue : couleurs et relief.
pub struct Tenue(BindGroup);
/// La place d'un combattant à l'écran : sa peau déformée et son état.
struct Place {
    peau: Arc<Peau>,
    tenue: Arc<Tenue>,
    os: Buffer,
    sortie: Buffer,
    etat: Buffer,
    calcul: BindGroup,
    lien: BindGroup,
    palette: Vec<Affine3A>,
}
struct Cibles {
    taille: [u32; 2],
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
}
struct Formes {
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
    cibles: Option<Cibles>,
    places: Vec<Place>,
    decor: Vec<BindGroup>,
    z_decor: f32,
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
        let peau = module("peau", include_str!("shaders/peau.wgsl").into());
        let bouge = vertex_attr_array![0 => Float32x3, 1 => Snorm16x2, 2 => Snorm16x2, 3 => Snorm16x2];
        let fixe = vertex_attr_array![4 => Float32x2, 5 => Float32];
        let bouge = VertexBufferLayout { array_stride: PEAU, step_mode: VertexStepMode::Vertex, attributes: &bouge };
        let fixe = VertexBufferLayout { array_stride: HABIT, step_mode: VertexStepMode::Vertex, attributes: &fixe };
        let (nue, complete) = ([Some(bouge.clone())], [Some(bouge), Some(fixe)]);
        let seule = [Some(&f.vue_seule)];
        let vue_corps = [Some(&f.vue), Some(&f.corps)];
        let vue_tenue = [Some(&f.vue), Some(&f.corps), Some(&f.tenue)];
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
            tenue: forme(d, "tenue", ShaderStages::FRAGMENT, &[co, co, fil]),
            peau: forme(d, "peau", ShaderStages::COMPUTE, &[stockage(true), stockage(true), stockage(false)]),
            decor: forme(d, "decor", tout, &[co, co, co, fil, u]),
            effets: forme(d, "effets", tout, &[stockage(true); 3]),
            image: forme(d, "image", ShaderStages::FRAGMENT, &[co, co]),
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
            lien_effets: lier(d, &formes.effets, &[carres.0.as_entire_binding(), traits.0.as_entire_binding(), rubans.0.as_entire_binding()]),
            ui: ui::Dessin::nouveau(d, &queue, sortie, polices)?,
            comprime: f.contains(Features::TEXTURE_COMPRESSION_BC),
            d: dessins,
            formes,
            vue,
            cibles: None,
            places: vec![],
            decor: vec![],
            z_decor: -4.2,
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
                format: if f == Forme::Couleur { TextureFormat::Bc7RgbaUnormSrgb } else { TextureFormat::Bc5RgUnorm },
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
    pub fn tenue(&self, couleurs: &Prete, relief: &Prete) -> Arc<Tenue> {
        let (c, r) = (self.prete(couleurs), self.prete(relief));
        Arc::new(Tenue(lier(&self.device, &self.formes.tenue, &[t(&c), t(&r), s(&self.anisotrope)])))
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
                Place {
                    calcul: lier(d, &self.formes.peau, &[peau.sommets.as_entire_binding(), os.as_entire_binding(), sortie.as_entire_binding()]),
                    lien: lier(d, &self.formes.corps, &[etat.as_entire_binding()]),
                    palette: vec![Affine3A::IDENTITY; 256],
                    peau,
                    tenue,
                    os,
                    sortie,
                    etat,
                }
            })
            .collect()
    }
    pub fn decor(&mut self, x: &Decor, dossier: &Path) -> Result<(), String> {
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
        self.cibles = Some(Cibles {
            taille,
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
        {
            let fond = l.ciel.0;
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
            let etage = |i: usize| if im.r.corps[i].pleine { 0 } else { 1 };
            p.set_pipeline(&self.d.corps);
            for &i in &qui {
                p.set_bind_group(1, &self.places[i].lien, &[]);
                p.set_bind_group(2, &self.places[i].tenue.0, &[]);
                p.set_vertex_buffer(1, self.places[i].peau.fixe.slice(..));
                self.poser(&mut p, i, etage(i))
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
            fin: Vec4::new(r.graine, r.impact, r.blanc, w as f32 / h as f32),
            encre: r.encre,
            fond: Vec4::new(self.z_decor, 0., 0., 0.),
            pieds: im.pieds.map(|p| p.extend(0.)),
        };
        q.write_buffer(&self.vue, 0, bytes_of(&v));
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
            let etat = Etat {
                encres: a.encres,
                aura: a.aura,
                etat: Vec4::new(a.electro, a.blanc, a.gros, a.flammes),
                autre: Vec4::new(im.poses[i].racine.miroir as u32 as f32, 0., 0., 0.),
            };
            q.write_buffer(&p.etat, 0, bytes_of(&etat))
        }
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
}
