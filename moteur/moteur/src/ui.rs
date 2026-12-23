//! L'affichage par-dessus l'image : aplats inclinés et lettres, en pixels, y vers le bas.

use bytemuck::{Pod, Zeroable};
use glam::{Vec2, Vec4};
use std::collections::HashMap;
use std::path::Path;
use wgpu::*;

#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable, Default)]
struct Forme {
    c: Vec4,
    axes: Vec4,
    uv: Vec4,
    haut: Vec4,
    bas: Vec4,
    trait_: Vec4,
    /// Hauteur de la coupure, lettre ou aplat, épaisseur du contour, opacité.
    reste: Vec4,
}
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Police {
    Titre,
    Texte,
}
#[derive(Clone, Copy)]
struct Lettre {
    uv: Vec4,
    /// Coin haut gauche et taille, pour une police de 1 pixel.
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    avance: f32,
}
/// Les lettres rangées dans une image : chaque point dit à quelle distance il est du bord, la lettre reste nette à toute taille.
pub struct Lettres {
    l: HashMap<(Police, char), Lettre>,
    monte: [f32; 2],
}
const CORPS: f32 = 72.;
const MARGE: i32 = 12;
const ATLAS: u32 = 2048;

/// Couleur écrite comme elle se voit (sans conversion : l'affichage se pose après l'image).
pub fn teinte(h: u32) -> Vec4 {
    let c = |d: u32| (h >> d & 255) as f32 / 255.;
    Vec4::new(c(16), c(8), c(0), 1.)
}
#[derive(Clone, Copy)]
pub struct Style {
    pub police: Police,
    pub taille: f32,
    pub couleur: Vec4,
    pub contour: Vec4,
    /// Épaisseur du contour, de 0 à 0.45.
    pub epais: f32,
    pub alpha: f32,
    /// Place du texte autour du point : 0 à gauche, 0.5 au milieu, 1 à droite.
    pub cale: f32,
    pub angle: f32,
}
impl Style {
    pub fn nouveau(police: Police, taille: f32, couleur: u32) -> Self {
        Style { police, taille, couleur: teinte(couleur), contour: teinte(0x150c26), epais: 0.32, alpha: 1., cale: 0., angle: 0. }
    }
}

/// Liste de ce qu'il faut afficher, refaite à chaque image.
pub struct Ui {
    formes: Vec<Forme>,
    lettres: std::sync::Arc<Lettres>,
    pub ecran: [f32; 2],
}
impl Ui {
    pub fn vider(&mut self, ecran: [u32; 2]) {
        self.formes.clear();
        self.ecran = ecran.map(|v| v as f32)
    }
    /// Unité de l'affichage : un centième de la largeur, ou de la hauteur si l'écran est très large.
    pub fn u(&self) -> f32 {
        (self.ecran[0] * 0.01).min(self.ecran[1] * 0.017)
    }
    /// Rectangle de coin (x, y), penché de `penche` pixels par pixel de hauteur, en deux aplats séparés à `coupe`.
    pub fn aplat(&mut self, [x, y, w, h]: [f32; 4], penche: f32, haut: Vec4, bas: Vec4, coupe: f32) {
        self.formes.push(Forme {
            c: Vec4::new(x + w / 2., y + h / 2., 0., 0.),
            axes: Vec4::new(w / 2., 0., -penche * h / 2., h / 2.),
            haut,
            bas,
            reste: Vec4::new(coupe, 0., 0., 1.),
            ..Default::default()
        })
    }
    pub fn losange(&mut self, x: f32, y: f32, r: f32, c: Vec4) {
        self.formes.push(Forme {
            c: Vec4::new(x, y, 0., 0.),
            axes: Vec4::new(r / 2., -r / 2., r / 2., r / 2.),
            haut: c,
            bas: c,
            reste: Vec4::new(1., 0., 0., 1.),
            ..Default::default()
        })
    }
    pub fn largeur(&self, t: &str, s: &Style) -> f32 {
        t.chars().filter_map(|c| self.lettres.l.get(&(s.police, c))).map(|l| l.avance).sum::<f32>() * s.taille
    }
    /// Écrit une ligne ; `y` : haut des capitales.
    pub fn texte(&mut self, t: &str, x: f32, y: f32, s: &Style) {
        let (si, co) = s.angle.sin_cos();
        let tourne = |v: Vec2| Vec2::new(v.x * co - v.y * si, v.x * si + v.y * co);
        let mut plume = -self.largeur(t, s) * s.cale;
        let haut = self.lettres.monte[s.police as usize];
        let lettres = self.lettres.clone();
        for c in t.chars() {
            let Some(l) = lettres.l.get(&(s.police, c)) else { continue };
            if l.w > 0. {
                let d = Vec2::new(l.w, l.h) * s.taille / 2.;
                let m = tourne(Vec2::new(plume + l.x * s.taille, (l.y - haut) * s.taille) + d) + Vec2::new(x, y);
                let (a, b) = (tourne(Vec2::new(d.x, 0.)), tourne(Vec2::new(0., d.y)));
                self.formes.push(Forme {
                    c: m.extend(0.).extend(0.),
                    axes: Vec4::new(a.x, a.y, b.x, b.y),
                    uv: l.uv,
                    haut: s.couleur,
                    bas: s.couleur,
                    trait_: s.contour,
                    reste: Vec4::new(1., 1., s.epais, s.alpha),
                })
            }
            plume += l.avance * s.taille
        }
    }
}

pub struct Dessin {
    pipe: RenderPipeline,
    forme: BindGroupLayout,
    lien: BindGroup,
    ecran: Buffer,
    formes: Buffer,
    n: u32,
    atlas: TextureView,
    filtre: Sampler,
    lettres: std::sync::Arc<Lettres>,
}

/// Distance au bord le plus proche, positive dedans, par le carré exact de Felzenszwalb.
fn distances(plein: &[bool], w: usize, h: usize) -> Vec<f32> {
    let passe = |dedans: bool| {
        let mut d: Vec<f32> = plein.iter().map(|p| if *p == dedans { 0. } else { 1e9 }).collect();
        let ligne = |f: &mut [f32]| {
            let n = f.len();
            let (mut v, mut z, mut k) = (vec![0usize; n], vec![0f32; n + 1], 0usize);
            z[0] = f32::MIN;
            z[1] = f32::MAX;
            let coupe = |f: &[f32], q: usize, p: usize| ((f[q] + (q * q) as f32) - (f[p] + (p * p) as f32)) / (2. * (q as f32 - p as f32));
            for q in 1..n {
                let mut s = coupe(f, q, v[k]);
                while s <= z[k] && k > 0 {
                    k -= 1;
                    s = coupe(f, q, v[k])
                }
                k += 1;
                v[k] = q;
                z[k] = s;
                z[k + 1] = f32::MAX
            }
            let source = f.to_vec();
            k = 0;
            for (q, f) in f.iter_mut().enumerate() {
                while z[k + 1] < q as f32 {
                    k += 1
                }
                *f = (q as f32 - v[k] as f32).powi(2) + source[v[k]]
            }
        };
        d.chunks_exact_mut(w).for_each(ligne);
        for x in 0..w {
            let mut c: Vec<f32> = (0..h).map(|y| d[y * w + x]).collect();
            ligne(&mut c);
            for (y, v) in c.into_iter().enumerate() {
                d[y * w + x] = v
            }
        }
        d
    };
    let (dehors, dedans) = (passe(true), passe(false));
    dehors.iter().zip(&dedans).map(|(o, i)| i.sqrt() - o.sqrt()).collect()
}

impl Dessin {
    pub fn nouveau(d: &Device, q: &Queue, sortie: TextureFormat, polices: &Path) -> Result<Self, String> {
        let mut atlas = vec![0u8; (ATLAS * ATLAS) as usize];
        // Le premier carré, plein, sert aux aplats.
        let (mut x, mut y, mut rang) = (0i32, 0i32, 0i32);
        let mut l = HashMap::new();
        let mut monte = [0.; 2];
        let signes: Vec<char> = (' '..='~').chain("ÀÂÇÈÉÊËÎÏÔÙÛŒàâçèéêëîïôùûœ«»’·…°×–".chars()).collect();
        for (p, f) in [(Police::Titre, "Anton.ttf"), (Police::Texte, "BarlowCondensed-SemiBold.ttf")] {
            let o = std::fs::read(polices.join(f)).map_err(|e| format!("polices/{f} : {e}"))?;
            let police = fontdue::Font::from_bytes(o, fontdue::FontSettings { scale: CORPS * 4., ..Default::default() }).map_err(|e| format!("polices/{f} : {e}"))?;
            // Dessinée quatre fois plus grande puis mesurée : le bord est juste au quart de point.
            const G: i32 = 4;
            let capitale = police.metrics('H', CORPS);
            monte[p as usize] = -(capitale.height as f32 + capitale.ymin as f32) / CORPS;
            for &c in &signes {
                if police.lookup_glyph_index(c) == 0 && c != ' ' {
                    continue;
                }
                let (m, im) = police.rasterize(c, CORPS * G as f32);
                let avance = m.advance_width / (CORPS * G as f32);
                if m.width == 0 {
                    l.insert((p, c), Lettre { uv: Vec4::ZERO, x: 0., y: 0., w: 0., h: 0., avance });
                    continue;
                }
                let (w, h) = ((m.width as i32 + G - 1) / G + 2 * MARGE, (m.height as i32 + G - 1) / G + 2 * MARGE);
                if x + w > ATLAS as i32 {
                    x = 0;
                    y += rang;
                    rang = 0
                }
                if y + h > ATLAS as i32 {
                    return Err("trop de lettres pour l'atlas".into());
                }
                let (gw, gh) = ((w * G) as usize, (h * G) as usize);
                let mut plein = vec![false; gw * gh];
                for j in 0..m.height {
                    for i in 0..m.width {
                        plein[(j + (MARGE * G) as usize) * gw + i + (MARGE * G) as usize] = im[j * m.width + i] > 127
                    }
                }
                let dist = distances(&plein, gw, gh);
                for j in 0..h {
                    for i in 0..w {
                        let mut s = 0.;
                        for (a, b) in [(1, 1), (2, 1), (1, 2), (2, 2)] {
                            s += dist[((j * G + b) as usize) * gw + (i * G + a) as usize] / 4.
                        }
                        let v = 0.5 + s / (G * MARGE) as f32 / 2.;
                        atlas[((y + j) * ATLAS as i32 + x + i) as usize] = (v.clamp(0., 1.) * 255.) as u8
                    }
                }
                let a = ATLAS as f32;
                let e = CORPS * G as f32;
                l.insert(
                    (p, c),
                    Lettre {
                        uv: Vec4::new(x as f32 / a, y as f32 / a, (x + w) as f32 / a, (y + h) as f32 / a),
                        x: m.xmin as f32 / e - MARGE as f32 / CORPS,
                        y: -(m.ymin + m.height as i32) as f32 / e - MARGE as f32 / CORPS,
                        w: w as f32 / CORPS,
                        h: h as f32 / CORPS,
                        avance,
                    },
                );
                x += w;
                rang = rang.max(h)
            }
        }
        let texture = d.create_texture(&TextureDescriptor {
            label: Some("lettres"),
            size: Extent3d { width: ATLAS, height: ATLAS, depth_or_array_layers: 1 },
            mip_level_count: 1,
            sample_count: 1,
            dimension: TextureDimension::D2,
            format: TextureFormat::R8Unorm,
            usage: TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_DST,
            view_formats: &[],
        });
        q.write_texture(
            texture.as_image_copy(),
            &atlas,
            TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ATLAS), rows_per_image: None },
            texture.size(),
        );
        let module = d.create_shader_module(include_wgsl!("shaders/ui.wgsl"));
        let entree = |i, ty| BindGroupLayoutEntry { binding: i, visibility: ShaderStages::VERTEX_FRAGMENT, ty, count: None };
        let tampon = |ty| BindingType::Buffer { ty, has_dynamic_offset: false, min_binding_size: None };
        let forme = d.create_bind_group_layout(&BindGroupLayoutDescriptor {
            label: Some("affichage"),
            entries: &[
                entree(0, tampon(BufferBindingType::Uniform)),
                entree(1, tampon(BufferBindingType::Storage { read_only: true })),
                entree(
                    2,
                    BindingType::Texture {
                        sample_type: TextureSampleType::Float { filterable: true },
                        view_dimension: TextureViewDimension::D2,
                        multisampled: false,
                    },
                ),
                entree(3, BindingType::Sampler(SamplerBindingType::Filtering)),
            ],
        });
        let plan = d.create_pipeline_layout(&PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&forme)], immediate_size: 0 });
        let pipe = d.create_render_pipeline(&RenderPipelineDescriptor {
            label: Some("affichage"),
            layout: Some(&plan),
            vertex: VertexState { module: &module, entry_point: Some("sommet"), compilation_options: Default::default(), buffers: &[] },
            primitive: PrimitiveState { topology: PrimitiveTopology::TriangleStrip, ..Default::default() },
            depth_stencil: None,
            multisample: Default::default(),
            fragment: Some(FragmentState {
                module: &module,
                entry_point: Some("peindre"),
                compilation_options: Default::default(),
                targets: &[Some(ColorTargetState { format: sortie, blend: Some(BlendState::ALPHA_BLENDING), write_mask: ColorWrites::ALL })],
            }),
            multiview_mask: None,
            cache: None,
        });
        let vide = |t, u| d.create_buffer(&BufferDescriptor { label: Some("affichage"), size: t, usage: u | BufferUsages::COPY_DST, mapped_at_creation: false });
        let (ecran, formes) = (vide(16, BufferUsages::UNIFORM), vide(64 << 10, BufferUsages::STORAGE));
        let filtre = d.create_sampler(&SamplerDescriptor { mag_filter: FilterMode::Linear, min_filter: FilterMode::Linear, ..Default::default() });
        let atlas = texture.create_view(&Default::default());
        let lien = Self::lier(d, &forme, &ecran, &formes, &atlas, &filtre);
        Ok(Dessin { pipe, forme, lien, ecran, formes, n: 0, atlas, filtre, lettres: std::sync::Arc::new(Lettres { l, monte }) })
    }
    fn lier(d: &Device, f: &BindGroupLayout, e: &Buffer, b: &Buffer, a: &TextureView, s: &Sampler) -> BindGroup {
        d.create_bind_group(&BindGroupDescriptor {
            label: None,
            layout: f,
            entries: &[
                BindGroupEntry { binding: 0, resource: e.as_entire_binding() },
                BindGroupEntry { binding: 1, resource: b.as_entire_binding() },
                BindGroupEntry { binding: 2, resource: BindingResource::TextureView(a) },
                BindGroupEntry { binding: 3, resource: BindingResource::Sampler(s) },
            ],
        })
    }
    pub fn liste(&self) -> Ui {
        Ui { formes: Vec::with_capacity(256), lettres: self.lettres.clone(), ecran: [1.; 2] }
    }
    pub fn preparer(&mut self, d: &Device, q: &Queue, ui: &Ui, [w, h]: [u32; 2]) {
        let o: &[u8] = bytemuck::cast_slice(&ui.formes);
        if o.len() as u64 > self.formes.size() {
            self.formes = d.create_buffer(&BufferDescriptor {
                label: Some("affichage"),
                size: (o.len() as u64).next_power_of_two(),
                usage: BufferUsages::STORAGE | BufferUsages::COPY_DST,
                mapped_at_creation: false,
            });
            self.lien = Self::lier(d, &self.forme, &self.ecran, &self.formes, &self.atlas, &self.filtre)
        }
        q.write_buffer(&self.formes, 0, o);
        q.write_buffer(&self.ecran, 0, bytemuck::cast_slice(&[w as f32, h as f32, 0., 0.]));
        self.n = ui.formes.len() as u32
    }
    pub fn dessiner(&self, p: &mut RenderPass) {
        if self.n > 0 {
            p.set_pipeline(&self.pipe);
            p.set_bind_group(0, &self.lien, &[]);
            p.draw(0..4, 0..self.n)
        }
    }
}
