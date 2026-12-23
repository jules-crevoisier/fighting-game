//! Les combattants hors du combat, pour les écrans : un ou deux corps sur fond transparent, chacun avec son cadrage.

use super::*;
use crate::donnees::Couleur;

/// Comment un corps se voit : le point regardé, où il tombe sur l'image, et combien de mètres tiennent dans sa hauteur.
#[derive(Clone, Copy, Debug)]
pub struct Cadre {
    pub vise: Vec3,
    /// Place du point regardé sur l'image, de 0 à 1, depuis le coin en haut à gauche.
    pub place: [f32; 2],
    pub metres: f32,
    /// Ouverture de l'objectif en degrés : petite, le corps est massif ; grande, il est spectaculaire.
    pub ouverture: f32,
    /// Hauteur de l'oeil par rapport au point regardé.
    pub plongee: f32,
    /// Partie de l'image où ce corps a le droit de paraître : x0, y0, x1, y1, de 0 à 1.
    pub coupe: [f32; 4],
    /// D'où vient la lampe : -1 à gauche, 1 à droite.
    pub lampe: f32,
    /// Force de la lampe, et de l'air autour : peu d'air, un visage à moitié dans la nuit.
    pub jour: [f32; 2],
    /// Le contre-jour, qui découpe le corps sur le noir.
    pub contre: Vec3,
}
impl Default for Cadre {
    fn default() -> Self {
        Cadre { vise: Vec3::Y, place: [0.5; 2], metres: 2.2, ouverture: 24., plongee: 0., coupe: [0., 0., 1., 1.], lampe: -1., jour: [1.; 2], contre: Vec3::new(4.6, 6.2, 7.6) }
    }
}
fn regard(oeil: Vec3, vers: Vec3) -> Mat4 {
    let z = (oeil - vers).normalize();
    let x = Vec3::Y.cross(z).normalize();
    Mat4::from_cols(x.extend(0.), z.cross(x).extend(0.), z.extend(0.), oeil.extend(1.)).inverse()
}
fn cone(angle: f32, pres: f32, loin: f32) -> Mat4 {
    let (f, k) = (1. / (angle / 2.).tan(), loin / (pres - loin));
    Mat4::from_cols(Vec4::X * f, Vec4::Y * f, Vec4::new(0., 0., k, -1.), Vec4::Z * (k * pres))
}
const FORMAT: TextureFormat = TextureFormat::Rgba8Unorm;
const LUMIERE: TextureFormat = TextureFormat::Rgba16Float;

pub(super) struct Outils {
    corps: RenderPipeline,
    trait_: [RenderPipeline; 2],
    detourer: RenderPipeline,
}
impl Outils {
    pub(super) fn nouveaux(corps: &Plan, trait_: &Plan, detourer: &Plan, d: &Device) -> Self {
        Outils {
            corps: Plan { format: LUMIERE, ..*corps }.faire(d),
            trait_: [Face::Front, Face::Back].map(|c| Plan { format: LUMIERE, cache: Some(c), ..*trait_ }.faire(d)),
            detourer: Plan { format: FORMAT, ..*detourer }.faire(d),
        }
    }
}
pub(super) struct Vitrine {
    taille: [u32; 2],
    vue: Buffer,
    lien_vue: BindGroup,
    lieu: BindGroup,
    prof: TextureView,
    multi: Option<TextureView>,
    prof_multi: TextureView,
    image: TextureView,
    lien_image: BindGroup,
    sortie: TextureView,
}

impl Rendu {
    fn ouvrir_vitrine(&mut self, taille: [u32; 2]) {
        if self.vitrine.as_ref().is_some_and(|v| v.taille == taille) {
            return;
        }
        let d = &self.device;
        let lu = TextureUsages::TEXTURE_BINDING;
        let prof = cible(d, "profondeur de la vitrine", taille, PROFONDEUR, 1, lu);
        let image = cible(d, "vitrine", taille, LUMIERE, 1, lu);
        let sortie = cible(d, "vitrine détourée", taille, FORMAT, 1, lu);
        let vue = tampon(d, "vue de la vitrine", bytes_of(&Vue::zeroed()), BufferUsages::UNIFORM | BufferUsages::COPY_DST);
        let n = self.unie([0; 4], false);
        let lieu = match &self.batie {
            Some(b) => lier(d, &self.formes.lieu, &[b.places.as_entire_binding(), t(&b.sondes[0]), t(&b.eau), t(&self.ombres.encre), t(&n)]),
            None => {
                let l = tampon(d, "places", &[0; 64], BufferUsages::STORAGE);
                lier(d, &self.formes.lieu, &[l.as_entire_binding(), t(&n), t(&n), t(&n), t(&n)])
            }
        };
        self.vitrine = Some(Vitrine {
            taille,
            lien_vue: lier(d, &self.formes.vue, &[vue.as_entire_binding(), t(&prof), t(&self.ombre), s(&self.compare), s(&self.lineaire)]),
            vue,
            lieu,
            prof,
            multi: (self.lissage > 1).then(|| cible(d, "vitrine lissée", taille, LUMIERE, self.lissage, TextureUsages::empty())),
            prof_multi: cible(d, "profondeur lissée de la vitrine", taille, PROFONDEUR, self.lissage, TextureUsages::empty()),
            lien_image: lier(d, &self.formes.image, &[t(&image), t(&image)]),
            image,
            sortie,
        });
        let v = self.vitrine.as_ref().unwrap().sortie.clone();
        self.ui.poser_vue(&self.device, v)
    }

    /// Le décor seul, vu d'où l'on veut, pour servir de fond aux écrans : il ne se redessine que si on le redemande.
    pub fn toile(&mut self, im: &mut Image, l: &Lumiere, corps: [&crate::corps::Corps; 2], oeil: Vec3, vers: Vec3, ouverture: f32, taille: [u32; 2]) {
        let z = (oeil - vers).normalize();
        let x = Vec3::Y.cross(z).normalize();
        im.camera = crate::effets::Camera { p: oeil, q: Quat::from_mat3(&Mat3::from_cols(x, z.cross(x), z)), aspect: taille[0] as f32 / taille[1] as f32, ouverture };
        for c in &mut im.r.corps {
            c.visible = false
        }
        let v = cible(&self.device, "toile", taille, self.sortie, 1, TextureUsages::TEXTURE_BINDING);
        let ui = self.ui.liste();
        self.dessiner(im, l, corps, &ui, &v, [0, 0, taille[0], taille[1]], taille);
        self.ui.poser_lieu(&self.device, v)
    }

    /// Dessine les corps demandés, tels que `im` les pose, dans la vue que l'interface étale avec `Matiere::vue`.
    pub fn vitrine(&mut self, im: &mut Image, l: &Lumiere, corps: [&crate::corps::Corps; 2], cadres: [Option<Cadre>; 2], taille: [u32; 2]) {
        self.ouvrir_vitrine(taille);
        for i in 0..2 {
            im.r.corps[i].visible = cadres[i].is_some()
        }
        self.habits(im, corps);
        let mut premier = true;
        for i in 0..2 {
            let Some(c) = cadres[i] else { continue };
            let v = self.eclairage(&c, im.temps, l, taille);
            self.queue.write_buffer(&self.vitrine.as_ref().unwrap().vue, 0, bytes_of(&v));
            let mut e = self.device.create_command_encoder(&Default::default());
            self.exposer(&mut e, i, im.poses[i].racine.miroir, c.coupe, premier);
            self.queue.submit([e.finish()]);
            premier = false
        }
        let v = self.vitrine.as_ref().unwrap();
        let mut e = self.device.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("détourer"),
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &v.sortie,
                    depth_slice: None,
                    resolve_target: None,
                    ops: Operations { load: LoadOp::Clear(Color::TRANSPARENT), store: StoreOp::Store },
                })],
                ..Default::default()
            });
            if !premier {
                p.set_pipeline(&self.d.vitrine.detourer);
                p.set_bind_group(0, &v.lien_vue, &[]);
                p.set_bind_group(1, &v.lien_image, &[]);
                p.draw(0..3, 0..1)
            }
        }
        self.queue.submit([e.finish()]);
    }

    /// Lampe de trois quarts, haute et chaude, contre-jour froid derrière l'autre épaule.
    fn eclairage(&self, c: &Cadre, temps: f32, l: &Lumiere, [w, h]: [u32; 2]) -> Vue {
        let aspect = w as f32 / h as f32;
        let d = c.metres / 2. / (c.ouverture.to_radians() / 2.).tan();
        let oeil = c.vise + Vec3::new(0., c.plongee, d);
        let vue = regard(oeil, c.vise);
        let mut proj = crate::effets::Camera { p: oeil, q: Default::default(), aspect, ouverture: c.ouverture }.projection();
        proj.z_axis.x = 1. - 2. * c.place[0];
        proj.z_axis.y = 2. * c.place[1] - 1.;
        let lampe = c.vise + Vec3::new(2.7 * c.lampe, 1.6, 3.6);
        let vers = (c.vise - lampe).normalize();
        // L'ombre se lit dans un cône serré autour du buste, tout le corps tient dedans.
        let ombre = cone(0.75, 1.2, 12.) * regard(lampe, c.vise - Vec3::Y * 0.1);
        let vers_nous = -vers;
        let mut v = Vue {
            vp: proj * vue,
            vue,
            proj,
            lumiere: ombre,
            ecran: Vec4::new(w as f32, h as f32, 1. / w as f32, 1. / h as f32),
            oeil: oeil.extend(1.),
            dir: vue.transform_vector3(vers_nous).extend(self.cote_ombre as f32),
            ambiance: l.ambiance.v(),
            sol: l.sol.v(),
            bord: l.bord.0.extend(1.),
            traits: Vec4::new(l.contour, l.interieur, l.largeur_bord * 2.2, temps),
            fin: Vec4::new(0., 0., 0., aspect),
            ..Zeroable::zeroed()
        };
        let force = 50. * c.jour[0];
        v.lieu = Vec3::splat(99.).extend(0.);
        v.mur_t = Vec4::new(-7., temps / 60., 0., 1.);
        v.lampe = lampe.extend(force);
        v.lampe_c = Couleur::lire("#fff0dc").unwrap().0.extend(0.03);
        v.lampe_d = vers.extend(0.2);
        v.foule = Vec4::new(-99., 0.5, 0., 0.);
        // Le dessin refroidit les étoffes à l'ombre : ce ciel chaud compense, un tissu blanc reste blanc.
        v.ciel = (Vec3::new(0.95, 0.70, 0.30) * c.jour[1]).extend(1.);
        let appoints = [
            // De face et de l'autre côté : un blanc reste blanc dans l'ombre.
            (Vec3::new(-2.2 * c.lampe, 0.4, 3.2), Vec3::new(1., 0.95, 0.9) * 2.6 * c.jour[1]),
            (Vec3::new(-2.4 * c.lampe, 1.2, -2.2), c.contre), (Vec3::new(1.8 * c.lampe, 0.6, -2.6), Vec3::new(1.6, 1.4, 1.2) * c.jour[0])];
        for (k, (p, teinte)) in appoints.into_iter().enumerate() {
            v.lampes[k * 2] = (c.vise + p).extend(9.);
            v.lampes[k * 2 + 1] = teinte.extend(1.)
        }
        v.image = Vec4::new(1.45, 1.18, 1.06, 0.);
        v.image_l = Vec4::ONE;
        v
    }

    fn exposer(&self, e: &mut CommandEncoder, i: usize, miroir: bool, coupe: [f32; 4], premier: bool) {
        let v = self.vitrine.as_ref().unwrap();
        {
            let mut p = e.begin_compute_pass(&Default::default());
            p.set_pipeline(&self.d.peau);
            p.set_bind_group(0, &self.places[i].calcul, &[]);
            p.dispatch_workgroups(self.places[i].peau.n.div_ceil(64), 1, 1)
        }
        let vue_seule = lier(&self.device, &self.formes.vue_seule, &[v.vue.as_entire_binding()]);
        for (cible, dessin) in [(&self.ombre, &self.d.ombre), (&v.prof, &self.d.prof)] {
            let mut p = e.begin_render_pass(&RenderPassDescriptor {
                label: Some("profondeur de la vitrine"),
                depth_stencil_attachment: Some(RenderPassDepthStencilAttachment {
                    view: cible,
                    depth_ops: Some(Operations { load: LoadOp::Clear(1.), store: StoreOp::Store }),
                    stencil_ops: None,
                }),
                ..Default::default()
            });
            p.set_pipeline(dessin);
            p.set_bind_group(0, &vue_seule, &[]);
            self.poser(&mut p, i, 0)
        }
        let mut p = e.begin_render_pass(&RenderPassDescriptor {
            label: Some("vitrine"),
            color_attachments: &[Some(RenderPassColorAttachment {
                view: v.multi.as_ref().unwrap_or(&v.image),
                depth_slice: None,
                resolve_target: v.multi.as_ref().map(|_| &v.image),
                ops: Operations { load: if premier { LoadOp::Clear(Color::TRANSPARENT) } else { LoadOp::Load }, store: StoreOp::Store },
            })],
            depth_stencil_attachment: Some(RenderPassDepthStencilAttachment {
                view: &v.prof_multi,
                depth_ops: Some(Operations { load: LoadOp::Clear(1.), store: StoreOp::Discard }),
                stencil_ops: None,
            }),
            ..Default::default()
        });
        let [w, h] = v.taille.map(|v| v as f32);
        let bord = |k: f32, n: f32| (k.clamp(0., 1.) * n).round() as u32;
        let (x, y) = (bord(coupe[0], w), bord(coupe[1], h));
        p.set_scissor_rect(x, y, (bord(coupe[2], w) - x).max(1), (bord(coupe[3], h) - y).max(1));
        p.set_bind_group(0, &v.lien_vue, &[]);
        p.set_bind_group(1, &self.places[i].lien, &[]);
        p.set_pipeline(&self.d.vitrine.corps);
        p.set_bind_group(3, &v.lieu, &[]);
        self.habiller(&mut p, i, 0);
        p.set_pipeline(&self.d.vitrine.trait_[miroir as usize]);
        self.poser(&mut p, i, 0)
    }
}
