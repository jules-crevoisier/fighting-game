//! Les ombres vivantes : sur le mur du fond, le contour de chaque combattant devient celui de sa bête.
//! Deux silhouettes, leurs distances, puis une encre qui respire et qui coule. Le décor ne lit que le résultat.

use crate::bete::{Bete, OS_BETE, SommetBete};
use bytemuck::{Pod, Zeroable, bytes_of, cast_slice};
use glam::{Affine3A, Mat4, Vec4};
use std::sync::Arc;
use wgpu::util::DeviceExt;
use wgpu::*;

/// Finesse de la carte d'encre : 24 m sur 10,5 m de mur.
const TAILLE: [u32; 2] = [1024, 448];
pub const MUR: [f32; 2] = [24., 10.5];
const SAUTS: [i32; 9] = [256, 128, 64, 32, 16, 8, 4, 2, 1];

/// La bête d'un camp à l'instant dessiné.
#[derive(Clone, Debug, Default)]
pub struct VueBete {
    pub palette: Vec<Affine3A>,
    /// Place sur le mur, taille, sens.
    pub lieu: Vec4,
    /// Part de bête dans l'ombre (0 : ombre humaine, 1 : bête entière), agitation de l'encre.
    pub part: f32,
    pub agite: f32,
    /// Oeil sur le mur : place, rayon, éclat.
    pub oeil: Vec4,
}
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Place {
    mur: Vec4,
    lampe: Vec4,
    lieu: Vec4,
    qui: Vec4,
}
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Pas {
    saut: i32,
    temps: f32,
    metres: f32,
    v: f32,
    forme: Vec4,
    lieu: Vec4,
}
pub struct PeauBete {
    sommets: Buffer,
    index: Buffer,
    n: u32,
}
struct Cote {
    place: Buffer,
    os: Buffer,
    lien: BindGroup,
    peau: Option<Arc<PeauBete>>,
}
pub struct Ombres {
    masque: TextureView,
    pub encre: TextureView,
    homme: RenderPipeline,
    bete: RenderPipeline,
    calculs: [ComputePipeline; 3],
    cotes: [Cote; 2],
    pas: Buffer,
    marche: u32,
    liens: Vec<BindGroup>,
}

impl Ombres {
    pub fn nouvelles(d: &Device) -> Self {
        let tex = |nom, format, usage| {
            d.create_texture(&TextureDescriptor {
                label: Some(nom),
                size: Extent3d { width: TAILLE[0], height: TAILLE[1], depth_or_array_layers: 1 },
                mip_level_count: 1,
                sample_count: 1,
                dimension: TextureDimension::D2,
                format,
                usage: usage | TextureUsages::TEXTURE_BINDING,
                view_formats: &[],
            })
            .create_view(&Default::default())
        };
        let masque = tex("silhouettes", TextureFormat::Rgba8Unorm, TextureUsages::RENDER_ATTACHMENT);
        let c: Vec<_> = (0..4).map(|_| tex("bords", TextureFormat::Rgba16Uint, TextureUsages::STORAGE_BINDING)).collect();
        let encre = tex("encre", TextureFormat::Rgba16Float, TextureUsages::STORAGE_BINDING);
        let module = |nom, t: &'static str| d.create_shader_module(ShaderModuleDescriptor { label: Some(nom), source: ShaderSource::Wgsl(t.into()) });
        let (m, k) = (module("ombre", include_str!("shaders/ombre.wgsl")), module("distance", include_str!("shaders/distance.wgsl")));
        let entree = |binding, visibility, ty| BindGroupLayoutEntry { binding, visibility, ty, count: None };
        let tampon = |ty| BindingType::Buffer { ty, has_dynamic_offset: false, min_binding_size: None };
        let forme = d.create_bind_group_layout(&BindGroupLayoutDescriptor {
            label: Some("silhouette"),
            entries: &[
                entree(0, ShaderStages::VERTEX, tampon(BufferBindingType::Uniform)),
                entree(1, ShaderStages::VERTEX, tampon(BufferBindingType::Storage { read_only: true })),
            ],
        });
        let plan = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&forme)], immediate_size: 0 });
        let max = BlendComponent { src_factor: BlendFactor::One, dst_factor: BlendFactor::One, operation: BlendOperation::Max };
        let faire = |nom, tampons: &[Option<VertexBufferLayout>]| {
            d.create_render_pipeline(&RenderPipelineDescriptor {
                label: Some(nom),
                layout: Some(&plan),
                vertex: VertexState { module: &m, entry_point: Some(nom), compilation_options: Default::default(), buffers: tampons },
                primitive: PrimitiveState::default(),
                depth_stencil: None,
                multisample: Default::default(),
                fragment: Some(FragmentState {
                    module: &m,
                    entry_point: Some("encre"),
                    compilation_options: Default::default(),
                    targets: &[Some(ColorTargetState { format: TextureFormat::Rgba8Unorm, blend: Some(BlendState { color: max, alpha: max }), write_mask: ColorWrites::ALL })],
                }),
                multiview_mask: None,
                cache: None,
            })
        };
        let pose = vertex_attr_array![0 => Float32x3];
        let nue = vertex_attr_array![0 => Float32x3, 1 => Uint8x4, 2 => Float32x4];
        let homme = faire("homme", &[Some(VertexBufferLayout { array_stride: 24, step_mode: VertexStepMode::Vertex, attributes: &pose })]);
        let bete = faire("bete", &[Some(VertexBufferLayout { array_stride: 32, step_mode: VertexStepMode::Vertex, attributes: &nue })]);

        let lue = |s| BindingType::Texture { sample_type: s, view_dimension: TextureViewDimension::D2, multisampled: false };
        let ecrite = |f| BindingType::StorageTexture { access: StorageTextureAccess::WriteOnly, format: f, view_dimension: TextureViewDimension::D2 };
        let entiers = TextureFormat::Rgba16Uint;
        let calcul = d.create_bind_group_layout(&BindGroupLayoutDescriptor {
            label: Some("distance"),
            entries: &[
                entree(
                    0,
                    ShaderStages::COMPUTE,
                    BindingType::Buffer { ty: BufferBindingType::Uniform, has_dynamic_offset: true, min_binding_size: BufferSize::new(size_of::<Pas>() as u64) },
                ),
                entree(1, ShaderStages::COMPUTE, lue(TextureSampleType::Float { filterable: false })),
                entree(2, ShaderStages::COMPUTE, lue(TextureSampleType::Uint)),
                entree(3, ShaderStages::COMPUTE, lue(TextureSampleType::Uint)),
                entree(4, ShaderStages::COMPUTE, ecrite(entiers)),
                entree(5, ShaderStages::COMPUTE, ecrite(entiers)),
                entree(6, ShaderStages::COMPUTE, ecrite(TextureFormat::Rgba16Float)),
            ],
        });
        let plan = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&calcul)], immediate_size: 0 });
        let calculs = ["bords", "sauter", "couler"].map(|nom| {
            d.create_compute_pipeline(&ComputePipelineDescriptor {
                label: Some(nom),
                layout: Some(&plan),
                module: &k,
                entry_point: Some(nom),
                compilation_options: Default::default(),
                cache: None,
            })
        });
        let marche = d.limits().min_uniform_buffer_offset_alignment.max(size_of::<Pas>() as u32);
        let vide = |nom, taille, u| d.create_buffer(&BufferDescriptor { label: Some(nom), size: taille, usage: u | BufferUsages::COPY_DST, mapped_at_creation: false });
        let pas = vide("pas", marche as u64 * (SAUTS.len() as u64 + 1), BufferUsages::UNIFORM);
        let t = |v| BindingResource::TextureView(v);
        // Le premier calcul écrit dans la paire 0 ; chaque saut va d'une paire à l'autre.
        let liens = [0, 1]
            .map(|i| {
                let (l, e) = (&c[2 * (1 - i)..], &c[2 * i..]);
                let ress = [
                    BindingResource::Buffer(BufferBinding { buffer: &pas, offset: 0, size: BufferSize::new(size_of::<Pas>() as u64) }),
                    t(&masque),
                    t(&l[0]),
                    t(&l[1]),
                    t(&e[0]),
                    t(&e[1]),
                    t(&encre),
                ];
                let entries: Vec<_> = ress.into_iter().enumerate().map(|(i, resource)| BindGroupEntry { binding: i as u32, resource }).collect();
                d.create_bind_group(&BindGroupDescriptor { label: None, layout: &calcul, entries: &entries })
            })
            .into();
        let cotes = [0, 1].map(|_| {
            let place = vide("place de la bête", size_of::<Place>() as u64, BufferUsages::UNIFORM);
            let os = vide("os de la bête", OS_BETE as u64 * 48, BufferUsages::STORAGE);
            let lien = d.create_bind_group(&BindGroupDescriptor {
                label: None,
                layout: &forme,
                entries: &[BindGroupEntry { binding: 0, resource: place.as_entire_binding() }, BindGroupEntry { binding: 1, resource: os.as_entire_binding() }],
            });
            Cote { place, os, lien, peau: None }
        });
        Ombres { masque, encre, homme, bete, calculs, cotes, pas, marche, liens }
    }
    pub fn peau(d: &Device, b: &Bete) -> Arc<PeauBete> {
        let t = |o: &[u8], usage| d.create_buffer_init(&util::BufferInitDescriptor { label: Some("bête"), contents: o, usage });
        const { assert!(size_of::<SommetBete>() == 32) };
        Arc::new(PeauBete { sommets: t(cast_slice(&b.sommets), BufferUsages::VERTEX), index: t(cast_slice(&b.index), BufferUsages::INDEX), n: b.index.len() as u32 })
    }
    pub fn placer(&mut self, l: [Option<Arc<PeauBete>>; 2]) {
        for (c, p) in self.cotes.iter_mut().zip(l) {
            c.peau = p
        }
    }
    /// `origine` : bas gauche de la carte sur le mur ; `lampe` : sa place, puis z du mur.
    pub fn ecrire(&self, q: &Queue, origine: [f32; 2], lampe: Vec4, temps: f32, l: &[VueBete; 2]) {
        let mur = Vec4::new(origine[0], origine[1], MUR[0], MUR[1]);
        for (i, (c, v)) in self.cotes.iter().zip(l).enumerate() {
            q.write_buffer(&c.place, 0, bytes_of(&Place { mur, lampe, lieu: v.lieu, qui: Vec4::new(i as f32, 0., 0., 0.) }));
            let os: Vec<[Vec4; 3]> = v
                .palette
                .iter()
                .map(|m| {
                    let t = Mat4::from(*m).transpose();
                    [t.x_axis, t.y_axis, t.z_axis]
                })
                .collect();
            q.write_buffer(&c.os, 0, cast_slice(&os))
        }
        let part = |i: usize| if self.cotes[i].peau.is_some() { l[i].part } else { 0. };
        for (i, saut) in SAUTS.iter().chain(&[0]).enumerate() {
            let p = Pas {
                saut: *saut,
                temps,
                metres: MUR[0] / TAILLE[0] as f32,
                v: 0.,
                forme: Vec4::new(part(0), part(1), l[0].agite, l[1].agite),
                lieu: Vec4::new(origine[0], origine[1], 0., 0.),
            };
            q.write_buffer(&self.pas, i as u64 * self.marche as u64, bytes_of(&p))
        }
    }
    /// `corps` : pose le corps d'un camp et le dessine avec le tampon déjà déformé.
    pub fn dessiner(&self, e: &mut CommandEncoder, corps: impl Fn(&mut RenderPass, usize)) {
        {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("silhouettes"),
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &self.masque,
                    depth_slice: None,
                    resolve_target: None,
                    ops: Operations { load: LoadOp::Clear(Color::TRANSPARENT), store: StoreOp::Store },
                })],
                ..Default::default()
            });
            for (i, c) in self.cotes.iter().enumerate() {
                p.set_bind_group(0, &c.lien, &[]);
                p.set_pipeline(&self.homme);
                corps(&mut p, i);
                if let Some(b) = &c.peau {
                    p.set_pipeline(&self.bete);
                    p.set_vertex_buffer(0, b.sommets.slice(..));
                    p.set_index_buffer(b.index.slice(..), IndexFormat::Uint32);
                    p.draw_indexed(0..b.n, 0, 0..1)
                }
            }
        }
        let mut p = e.begin_compute_pass(&ComputePassDescriptor { label: Some("encre"), ..Default::default() });
        let [w, h] = TAILLE.map(|v| v.div_ceil(8));
        p.set_pipeline(&self.calculs[0]);
        p.set_bind_group(0, &self.liens[0], &[0]);
        p.dispatch_workgroups(w, h, 1);
        p.set_pipeline(&self.calculs[1]);
        for i in 0..SAUTS.len() {
            p.set_bind_group(0, &self.liens[(i + 1) % 2], &[i as u32 * self.marche]);
            p.dispatch_workgroups(w, h, 1)
        }
        p.set_pipeline(&self.calculs[2]);
        p.set_bind_group(0, &self.liens[(SAUTS.len() + 1) % 2], &[SAUTS.len() as u32 * self.marche]);
        p.dispatch_workgroups(w, h, 1)
    }
}
