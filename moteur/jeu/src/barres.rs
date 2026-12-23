//! L'affichage du combat : la gueule au milieu (temps, yeux des bêtes, six crocs partagés), la vie qui se fait mordre, les séries.

use crate::ecrans::annonces::bref;
use crate::ecrans::charte::*;
use glam::{Affine2, Vec2, Vec4, vec2};
use crate::ecrans::betes::Bete;
use moteur::ui::{PAR_VISAGE, Matiere, Style, Ui, dechire, hasard, teinte};
use regles::{Duel, EtatOmbre, Fait, Phase, Trait};

#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub enum Oeil {
    /// La bête est dans l'ombre de son combattant.
    #[default]
    Ferme,
    /// Elle est dehors.
    Ouvert,
    /// Blessée, avec la part de temps qui reste.
    Blesse(f32),
}
/// Ce que l'écran doit dire d'un combattant.
#[derive(Clone, Default)]
pub struct Camp {
    pub nom: String,
    pub couleur: Vec4,
    pub portrait: usize,
    /// 0 calme, 1 frappé, 2 à l'attaque.
    pub visage: usize,
    /// Parts de la vie entière : ce qui reste, ce qui peut revenir, ce qui vient de partir.
    pub vie: f32,
    pub grise: f32,
    pub perte: f32,
    pub manches: i32,
    /// Crans propres au combattant : pleins, en tout ; et leur nom.
    pub crans: [i32; 2],
    pub style: String,
    pub oeil: Oeil,
    /// Part restante du SHIFT.
    pub shift: f32,
    pub combo: i32,
    pub degats: i32,
    /// Images depuis le dernier coup compté, depuis la dernière touche de la série, et depuis le dernier coup reçu.
    pub serie_vue: f32,
    pub serie_change: f32,
    pub touche: f32,
    /// Crocs fins et longs, ou larges et courts : on sait à qui ils sont même sans leur couleur.
    pub fin: bool,
}
#[derive(Clone, Copy)]
pub struct Voyage {
    pub vers: usize,
    /// Part du chemin faite.
    pub t: f32,
    pub rang: usize,
}
/// Le phare qui passe : ce qui reste, de 1 à 0.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Phare {
    /// Il arrive.
    Annonce(f32),
    /// Il éclaire : les bêtes portent plus loin.
    Passage(f32),
}
/// Un mot bref sous la barre d'un joueur.
#[derive(Clone, Copy, Debug)]
pub struct Mot {
    pub texte: &'static str,
    /// À qui il fait honneur.
    pub a: usize,
    pub n: i32,
}
#[derive(Clone, Default)]
pub struct Affiche {
    pub c: [Camp; 2],
    /// Crocs de chacun, de 0 à 6, fractions comprises.
    pub crocs: [f32; 2],
    pub voyages: Vec<Voyage>,
    pub phare: Option<Phare>,
    pub mot: Option<Mot>,
    pub temps: Option<i32>,
    pub manches: i32,
    /// Horloge du combat, en images.
    pub n: f32,
    /// Entrée en scène, de 0 (caché) à 1.
    pub entree: f32,
}

/// Longueur de chaque croc, de gauche à droite : les canines dominent, comme dans une vraie gueule.
const LONG: [f32; 6] = [72., 98., 66., 66., 98., 72.];
const PAS: f32 = 63.;
const VIE: [f32; 2] = [236., 800.];

fn place(i: usize) -> Vec2 {
    vec2((i as f32 - 2.5) * PAS, 62.)
}

impl Affiche {
    pub fn dessiner(&self, ui: &mut Ui) {
        let e = claque(self.entree, 0., 1.);
        let pose = haut(ui) * Affine2::from_translation(vec2(0., -210. * (1. - e)));
        // Écran plus étroit que la maquette : tout suit k. Plus large : les barres restent près du centre, sous les yeux.
        ui.sous(pose, |ui| {
            for i in 0..2 {
                self.vie(ui, i)
            }
            self.gueule(ui)
        });
        let pose = haut(ui);
        ui.sous(pose, |ui| {
            for i in 0..2 {
                self.serie(ui, i)
            }
            if let Some(m) = self.mot {
                let s = if m.a == 0 { -1. } else { 1. };
                bref(ui, m.texte, s * 890., 184., s, (self.n - m.n as f32).max(0.) / 60., self.c[m.a].couleur)
            }
        })
    }

    fn gueule(&self, ui: &mut Ui) {
        // La tête : une tache d'encre, front bas, joues qui descendent sur les barres.
        let demi = [vec2(0., -30.), vec2(262., -30.), vec2(254., 34.), vec2(228., 74.), vec2(196., 92.), vec2(150., 78.), vec2(60., 82.), vec2(0., 76.)];
        let mut l: Vec<Vec2> = demi.to_vec();
        l.extend(demi[1..7].iter().rev().map(|p| vec2(-p.x, p.y)));
        ui.forme(&dechire(&l, 3., 15., 41), &encre());

        let [a, b] = self.crocs;
        for i in 0..6 {
            let p = place(i);
            let pointe = p + vec2((2.5 - i as f32) * 3.2, LONG[i]);
            let courbe = (i as f32 - 2.5) * 0.075;
            // Le plein se compte depuis le bord de chacun.
            let (pa, pb) = ((a - i as f32).clamp(0., 1.), (b - (5 - i) as f32).clamp(0., 1.));
            let (plein, a_qui) = if pa >= pb { (pa, &self.c[0]) } else { (pb, &self.c[1]) };
            let c = a_qui.couleur;
            let (large, long) = if plein < 0.02 { (0.86, 0.94) } else if a_qui.fin { (0.70, 1.12) } else { (1.08, 0.92) };
            let toutes = a >= 5.99 || b >= 5.99;
            let bat = if toutes { 0.5 + 0.5 * (self.n * 0.25 - i as f32 * 0.7).sin() } else { 0. };
            // Vide : un vieil ivoire éteint. L'encre du joueur y coule depuis la gencive.
            let ivoire = teinte(OS).lerp(teinte(0x2a2d2e), 1. - plein.powi(2));
            Dent { courbe, plein, ivoire, contour: 6., graine: i as f32 * 7. + 1., ..Dent::nouvelle(p - vec2(0., 6.), p + (pointe - p) * long, PAS * large, ton(c, bat * 0.5)) }.dessiner(ui)
        }
        for v in &self.voyages {
            self.voyage(ui, v)
        }
        if let Some(p) = self.phare {
            self.phare(ui, p)
        }
        // À nu : plus un croc, la gencive saigne.
        for (i, q) in [a, b].into_iter().enumerate() {
            if q < 0.02 && (self.n / 18.) as i32 % 2 == 0 {
                let s = if i == 0 { -1. } else { 1. };
                let st = Style { cale: 0.5, ..titre(26., VERMILLON) };
                ui.texte("SANS CROCS", s * 292., 92., &Style { epais: 0.09, ..st })
            }
        }
        if let Some(t) = self.temps {
            let peu = t <= 10;
            let coup = if peu { 1. + 0.16 * (1. - (self.n % 60.) / 60.).powi(6) } else { 1. };
            let s = 58. * coup;
            ui.texte(&format!("{t:02}"), 0., 12. - (s - 58.) * 0.4, &Style { cale: 0.5, ..titre(s, if peu { VERMILLON } else { OS }) })
        }
        for i in 0..2 {
            let s = if i == 0 { miroir() } else { Affine2::IDENTITY };
            ui.sous(s, |ui| oeil(ui, vec2(118., 32.), self.c[i].couleur, self.c[i].oeil, self.n + i as f32 * 90.))
        }
    }

    /// Sous la mâchoire : un pinceau de lumière qui balaie, trois griffures qui s'effacent, puis le trait du temps qui reste.
    fn phare(&self, ui: &mut Ui, p: Phare) {
        let (o, y) = (teinte(0xffe9b0), 226.);
        let st = Style { cale: 0.5, epais: 0.08, ..titre(38., OS) };
        match p {
            Phare::Annonce(r) => {
                let v = vient(1. - r, 0., 0.08);
                let a = (1. - 2. * r) * 0.9;
                let bout = |e: f32| vec2(0., y - 6.) + Vec2::from_angle(std::f32::consts::FRAC_PI_2 - a + e) * vec2(620., 210.);
                ui.forme(&[vec2(-6., y - 40.), vec2(6., y - 40.), bout(-0.17), bout(0.17)], &Matiere::uni(moteur::ui::voile(o, 0.30 * v)));
                ui.texte("LE PHARE ARRIVE", 0., y, &Style { alpha: v, ..st });
                for k in 0..3 {
                    // Une griffure par seconde.
                    let e = (r * 3. - k as f32).clamp(0., 1.);
                    let q = vec2(-26. + 26. * k as f32, y + 48.);
                    let l = [q + vec2(9., 0.), q + vec2(17., 2.), q + vec2(17. - 16. * e, 2. + 26. * e), q + vec2(9. - 14. * e, 31. * e)];
                    if e > 0. {
                        ui.forme_large(&l, 4., &encre());
                        ui.forme(&l, &papier(o))
                    }
                }
            }
            Phare::Passage(r) => {
                let v = vient(1. - r, 0., 0.05);
                ui.pinceau(vec2(-230. * r, y + 58.), vec2(230. * r, y + 56.), 22., o, 6.);
                ui.texte("OMBRES LONGUES", 0., y, &Style { couleur: o, taille: 38. * (1.6 - 0.6 * v), ..st })
            }
        }
    }

    fn voyage(&self, ui: &mut Ui, v: &Voyage) {
        let sens = if v.vers == 1 { 1. } else { -1. };
        let (de, vers) = (vec2(-sens * (60. + 46. * v.rang as f32), 118.), vec2(sens * (52. + 50. * v.rang as f32), 100.));
        let place = |t: f32| {
            let t = t.clamp(0., 1.);
            de.lerp(vers, t * t * (3. - 2. * t)) + vec2(0., 66. * (t * std::f32::consts::PI).sin())
        };
        // En route, il n'est à personne : un croc d'os nu, qui traîne la couleur de celui qui l'a perdu.
        // Il prend la couleur de l'autre en arrivant.
        let p = place(v.t);
        let trace: Vec<(Vec2, f32)> = (0..9).map(|k| (place(v.t - k as f32 * 0.045), 23. * (1. - k as f32 / 9.))).collect();
        let bord = |s: f32| (0..trace.len()).map(move |k| (k, s));
        let point = |(k, s): (usize, f32)| {
            let d = (trace[k.saturating_sub(1)].0 - trace[(k + 1).min(trace.len() - 1)].0).normalize_or(Vec2::X);
            trace[k].0 + d.perp() * s * (trace[k].1 + 4. * (hasard(k as u32 * 5 + 2) - 0.5))
        };
        let mut l: Vec<Vec2> = bord(1.).map(point).collect();
        l.extend(bord(-1.).rev().map(point));
        ui.forme_large(&l, 5., &encre());
        ui.forme(&l, &papier(self.c[1 - v.vers].couleur));
        let d = Vec2::from_angle(v.t * std::f32::consts::TAU * sens + std::f32::consts::FRAC_PI_2) * 42.;
        let arrive = ((v.t - 0.72) / 0.28).clamp(0., 1.);
        Dent { plein: arrive, ivoire: teinte(OS), contour: 5., ..Dent::nouvelle(p - d * 0.8, p + d, 44., self.c[v.vers].couleur) }.dessiner(ui)
    }

    fn vie(&self, ui: &mut Ui, i: usize) {
        let c = &self.c[i];
        let g = i == 0;
        let secousse = (1. - c.touche / 14.).max(0.) * 7.;
        let tremble = vec2((self.n * 2.9).sin(), (self.n * 3.7).cos()) * secousse;
        let pose = Affine2::from_translation(tremble) * if g { miroir() } else { Affine2::IDENTITY };
        let bas_ = c.vie < 0.25;
        ui.sous(pose, |ui| {
            let [x0, x1] = VIE;
            let (y0, large) = (30., x1 - x0);
            // Plus épaisse près du centre, là où la vie finit.
            let haut = |x: f32| y0 - 3. * (x - x0) / large;
            let bas = |x: f32| y0 + 43. - 13. * (x - x0) / large;
            let cadre = [vec2(x0 - 34., haut(x0) - 9.), vec2(x1 + 24., haut(x1) - 9.), vec2(x1 + 16., bas(x1) + 10.), vec2(x0 - 34., bas(x0) + 11.)];
            ui.forme(&dechire(&cadre, 2.6, 19., 90 + i as u32), &encre());
            // Un morceau de barre de `de` à `a` : le bout est mordu.
            let bout = |v: f32| x0 + large * v.clamp(0., 1.);
            let morceau = |de: f32, a: f32, creux: bool| {
                let mordu = |v: f32| {
                    let x = bout(v);
                    (0..=18).map(move |k: usize| {
                        // Trois empreintes de dents : des creux ronds, séparés par des arêtes vives.
                        let t = k as f32 / 18.;
                        let creux = |n: usize, u: f32| [15., 24., 17.][n] * (1. - (u * 2. - 1.).powi(2)).max(0.).sqrt();
                        let d = if v <= 0.001 { 0. } else { 6. - creux((k / 6).min(2), (k % 6) as f32 / 6.) * (k < 18) as i32 as f32 };
                        vec2((x + d).max(x0), haut(x) + (bas(x) - haut(x)) * t)
                    })
                };
                let mut l: Vec<Vec2> = if creux { mordu(de).collect::<Vec<_>>().into_iter().rev().collect() } else { vec![vec2(x0, bas(x0)), vec2(x0, haut(x0))] };
                l.extend(mordu(a));
                l
            };
            let creux = Matiere::papier(teinte(0x26221f), 0.05);
            ui.forme(&morceau(0., 1., false), &creux);
            if c.grise > c.vie + 0.002 {
                ui.forme(&morceau(c.vie, c.grise, true), &papier(teinte(0x5d5a53)));
                ui.forme(&morceau(c.vie, c.grise, true), &Matiere::hachures(teinte(OS), 11., 0.34))
            }
            let depuis = c.vie.max(c.grise);
            if c.perte > depuis + 0.002 {
                ui.forme(&morceau(depuis, c.perte, true), &papier(teinte(if bas_ { OS } else { VERMILLON })))
            }
            if c.vie > 0. {
                let bat = 0.5 + 0.5 * (self.n * 0.16).sin();
                let m = Matiere::os(if bas_ { ton(teinte(VERMILLON), 0.25 * bat) } else { teinte(0xfff4e0) }, [x0, y0 - 3., large, 46.]);
                ui.forme(&morceau(0., c.vie, false), &m);
            }
            // Éclats arrachés par le dernier coup.
            if c.touche < 48. {
                let t = c.touche / 48.;
                for k in 0..11u32 {
                    let (r, q) = (hasard(k * 31 + i as u32), hasard(k * 57 + 9));
                    let p = vec2(bout(c.vie) + (r - 0.25) * 330. * t, bas(x0) - 24. + (q - 0.75) * 150. * t + 620. * t * t);
                    let s = (8. + 15. * r * q) * (1. - t * t);
                    let d = Vec2::from_angle(r * 9. + t * 8.) * s;
                    ui.forme(&[p + d, p + d.perp() * 0.6, p - d * 0.8], &os())
                }
            }
            self.portrait(ui, c, i)
        });
        // Le nom ne se retourne pas.
        let s = if g { -1. } else { 1. };
        let st = Style { cale: if g { 0. } else { 1. }, epais: 0.065, ecart: 0.035, ..titre(45., OS) };
        let x = s * (VIE[1] - 14.);
        ui.sous(Affine2::from_translation(tremble), |ui| {
            ui.texte(&c.nom, x, 78., &st);
            let l = ui.largeur(&c.nom, &st);
            if c.crans[0] > 0 {
                // Le style du combattant : son mot, puis un trait par cran. Rien quand il n'y a rien à dire.
                let st = Style { cale: st.cale, epais: 0.08, couleur: c.couleur, ..titre(30., OS) };
                let x = x - s * (l + 30.);
                ui.texte(&c.style, x, 88., &st);
                let large = ui.largeur(&c.style, &st);
                for k in 0..c.crans[1] {
                    let q = vec2(x - s * (large + 24. + 25. * k as f32), 98.);
                    let r = if k < c.crans[0] { 10. } else { 6. };
                    let l = [vec2(0., -r * 1.25), vec2(r, 0.), vec2(0., r * 1.25), vec2(-r, 0.)].map(|p| p + q);
                    ui.forme_large(&l, 4., &encre());
                    ui.forme(&l, &papier(if k < c.crans[0] { c.couleur } else { teinte(0x6f716c) }))
                }
            }
            let pose = if g { miroir() } else { Affine2::IDENTITY };
            ui.sous(pose, |ui| {
                if c.shift > 0. {
                    // SHIFT : le temps qui reste, en un trait de pinceau sous le nom.
                    let f = VIE[1] - 6.;
                    ui.pinceau(vec2(f, 134.), vec2(f - 330. * c.shift, 134.), 20., c.couleur, 4.)
                }
            })
        })
    }

    fn portrait(&self, ui: &mut Ui, c: &Camp, i: usize) {
        // La case : un lambeau de papier de sa couleur, dont le bas finit en crocs.
        let l = [vec2(806., -20.), vec2(972., -20.), vec2(972., 128.), vec2(946., 164.), vec2(924., 131.), vec2(893., 172.), vec2(866., 130.), vec2(838., 156.), vec2(818., 120.)];
        let l: Vec<Vec2> = dechire(&l, 2.2, 21., 7 + i as u32);
        ui.forme_large(&l, 7., &encre());
        ui.forme(&l, &papier(c.couleur));
        let coup = (1. - c.touche / 10.).max(0.);
        // Une ombre plus grande que lui, puis le visage, trop grand pour la case. Un coup le tasse et le repousse.
        let image = c.portrait + c.visage * PAR_VISAGE;
        let grand = [742., -70., 300., 300.];
        ui.forme(&l, &Matiere::image(image, grand).silhouette(ombre(c.couleur, 1.)));
        let souffle = 1.5 * (self.n * 0.05).sin();
        let cadre = [790. + 10. * coup, -22. + souffle + 9. * coup, 194. - 6. * coup, 194. - 14. * coup];
        let m = Matiere::image(image, cadre);
        ui.forme(&l, &if coup > 0.6 { m.silhouette(teinte(OS)) } else { m });
        // Les manches gagnées : des griffures dans le coin du portrait.
        for k in 0..self.manches.min(c.manches) {
            let x = 906. + 27. * k as f32;
            let g = [vec2(x + 26., 74.), vec2(x + 34., 78.), vec2(x + 12., 122.), vec2(x - 8., 150.), vec2(x + 2., 116.)];
            ui.forme_large(&g, 5., &encre());
            ui.forme(&g, &os())
        }
    }

    fn serie(&self, ui: &mut Ui, i: usize) {
        let c = &self.c[i];
        if c.combo < 2 || c.serie_vue > 80. {
            return;
        }
        let g = i == 0;
        let s = if g { -1. } else { 1. };
        let sort = part(c.serie_vue, 58., 22.);
        let coup = (1. - c.serie_change / 9.).max(0.).powi(2);
        // Le chiffre grossit avec la série.
        let gros = 150. + 6. * (c.combo.min(12) as f32);
        let x = s * (890. + 260. * sort);
        let y = 284.;
        ui.sous(Affine2::from_translation(vec2(x, y)) * Affine2::from_scale_angle_translation(Vec2::splat(1. + 0.5 * coup), -0.06 * s, Vec2::ZERO), |ui| {
            let n = c.combo.to_string();
            let st = Style { cale: if g { 0. } else { 1. }, epais: 0.05, ..titre(gros, OS) };
            let l = ui.largeur(&n, &st);
            let long = l + 250.;
            let v = vient(c.serie_change, 0., 8.).max(if c.combo > 2 { 1. } else { 0. });
            ui.pinceau(vec2(s * 46., gros * 0.38), vec2(-s * long * v, gros * 0.30), gros * 0.74, c.couleur, 11. + i as f32);
            ui.texte(&n, 0., 0., &st);
            let pied = Style { cale: st.cale, epais: 0.08, ..titre(52., OS) };
            ui.texte("COUPS", -s * (l + 16.), gros * 0.71 - 40., &pied);
            let st = Style { cale: st.cale, epais: 0.08, ecart: 0.03, ..titre(36., OS) };
            ui.texte(&format!("{} DÉGÂTS", c.degats), 0., gros * 0.71 + 30., &st)
        })
    }
}

/// L'œil d'une bête : une fente quand elle dort, grand ouvert quand elle est dehors, barré quand elle est blessée.
pub fn oeil(ui: &mut Ui, p: Vec2, c: Vec4, o: Oeil, n: f32) {
    regard(ui, p, c, o, n, Vec2::ZERO)
}
/// Un oeil qui regarde quelque part : `vers`, de -1 à 1.
pub fn regard(ui: &mut Ui, p: Vec2, c: Vec4, o: Oeil, n: f32, vers: Vec2) {
    let ouvert = match o {
        Oeil::Ferme => 0.17,
        // Elle cligne parfois.
        Oeil::Ouvert => 1. - 0.9 * (1. - ((n % 170.) - 6.).abs() / 6.).max(0.),
        Oeil::Blesse(_) => 0.34,
    };
    let (w, h) = (39., 21. * ouvert);
    let paupiere = |s: f32| (1..10).map(move |i| i as f32 / 10.).map(move |t| vec2(-w + 2. * w * t, s * h * (t * std::f32::consts::PI).sin().powf(0.8)));
    let mut l = vec![vec2(-w, 5.)];
    l.extend(paupiere(-1.));
    l.push(vec2(w + 6., -7.));
    l.extend(paupiere(1.).collect::<Vec<_>>().into_iter().rev());
    ui.sous(Affine2::from_angle_translation(-0.2, p), |ui| {
        let blesse = matches!(o, Oeil::Blesse(_));
        ui.forme(&l, &papier(if blesse { teinte(0x6f716c) } else { c }));
        if o == Oeil::Ouvert {
            let (r, q) = (h * (0.98 - 0.2 * vers.length()), vec2(17., h * 0.22) * vers);
            ui.forme(&[vec2(-1., -r), vec2(6.5, 0.), vec2(-1., r), vec2(-8.5, 0.)].map(|p| p + q), &encre());
            ui.forme(&[vec2(-13., -h * 0.5), vec2(-9., -h * 0.62), vec2(-10., -h * 0.2)].map(|p| p + q), &os())
        }
        if let Oeil::Blesse(reste) = o {
            // Trois griffures, qui se referment avec le temps.
            for k in 0..3 {
                let x = -20. + 20. * k as f32;
                ui.forme(&[vec2(x + 9., -22.), vec2(x + 13., -20.), vec2(x + 13. - 20. * reste, -20. + 44. * reste)], &papier(teinte(VERMILLON)))
            }
        }
    })
}

/// Ce que l'affichage retient d'une image du combat à l'autre, et les chiffres du bilan.
#[derive(Clone, Default)]
pub struct Suivi {
    perte: [f32; 2],
    vie: [f32; 2],
    combo: [i32; 2],
    degats: [i32; 2],
    /// Image où la série a changé, dernière où elle était en cours, et dernier coup reçu.
    change: [i32; 2],
    vue: [i32; 2],
    touche: [i32; 2],
    manche: i32,
    debut: i32,
    /// Sur tout le duel : dégâts donnés et plus longue série de chacun, images de combat.
    pub donnes: [f32; 2],
    pub meilleure: [i32; 2],
    pub duree: i32,
    shift: [i32; 2],
    pleine: [bool; 2],
    mot: Option<Mot>,
    /// Crocs arrachés à l'autre pendant le duel.
    pub crocs: [f32; 2],
    /// Sons d'affichage à jouer.
    pub sons: Vec<&'static str>,
}
impl Suivi {
    pub fn nouveau() -> Self {
        Suivi { perte: [1.; 2], vie: [1.; 2], change: [-999; 2], vue: [-999; 2], touche: [-999; 2], ..Default::default() }
    }
    /// À chaque image du combat.
    pub fn tic(&mut self, d: &Duel, n: i32) {
        if d.manche != self.manche {
            self.manche = d.manche;
            self.debut = n
        }
        self.duree += (d.phase == Phase::Combat) as i32;
        self.mot = self.mot.filter(|m| n - m.n < 60);
        for f in &d.faits {
            // Un seul mot à la fois, du côté de celui qui l'a mérité.
            let (texte, a) = match *f {
                Fait::Contre(i) => ("CONTRE", 1 - i),
                Fait::Punition(i) => ("PUNITION", 1 - i),
                Fait::GardeBrisee(i) => ("GARDE BRISÉE", 1 - i),
                Fait::GardeJuste(i) => ("GARDE JUSTE", i),
                Fait::Esquive(i) => ("ESQUIVE", i),
                Fait::Blindage(i) => ("BLINDAGE", i),
                Fait::Riposte(i) => ("RIPOSTE", i),
                Fait::Rupture(i) => ("RUPTURE", i),
                Fait::Blessure { par, .. } => ("BÊTE BLESSÉE", par),
                Fait::Echappee => ("ÉCHAPPÉE", 0),
                Fait::Refus(i) => {
                    if i == 0 {
                        self.sons.push("refuse")
                    }
                    ("PAS ASSEZ DE CROCS", i)
                }
                Fait::Croc { vers, combien, paye } => {
                    self.crocs[vers] += if paye { 0. } else { combien as f32 };
                    continue;
                }
                _ => continue,
            };
            self.mot = Some(Mot { texte, a, n })
        }
        for i in 0..2 {
            let s = d.c[i].shift;
            self.shift[i] = if s > 0 { self.shift[i].max(s) } else { 0 };
            let pleine = d.crocs[i] >= d.reglage_crocs.total - 0.05;
            if pleine && !self.pleine[i] {
                self.sons.push("jauge-pleine")
            }
            self.pleine[i] = pleine
        }
        for i in 0..2 {
            let (c, v) = (&d.c[i], (d.c[i].vie / d.physique.vie) as f32);
            if v < self.vie[i] - 1e-4 {
                self.touche[i] = n;
                // Le premier passage sous le quart, une fois par manche.
                if self.vie[i] >= 0.25 && v < 0.25 && v > 0. {
                    self.sons.push("vie-basse")
                }
                self.donnes[1 - i] += (self.vie[i] - v) * d.physique.vie as f32
            }
            self.vie[i] = v;
            if d.c[1 - i].combo == 0 {
                self.perte[i] -= 0.012
            }
            self.perte[i] = self.perte[i].max(v);
            if c.combo > 1 {
                if c.combo != self.combo[i] {
                    self.change[i] = n;
                    match c.combo {
                        10 => self.sons.push("combo-10"),
                        20 => self.sons.push("combo-20"),
                        _ => {}
                    }
                }
                self.combo[i] = c.combo;
                self.degats[i] = c.degats_combo as i32;
                self.meilleure[i] = self.meilleure[i].max(c.combo);
                self.vue[i] = n
            }
        }
    }
    /// `n` : horloge du combat, en images, qui avance entre deux images aussi.
    pub fn affiche(&self, d: &Duel, f: [&Fiche; 2], n: f32) -> Affiche {
        let camp = |i: usize| Camp {
            nom: f[i].nom.clone(),
            couleur: f[i].couleur,
            portrait: f[i].portrait,
            visage: if n - (self.touche[i] as f32) < 34. {
                1
            } else if d.c[i].shift > 0 || (self.combo[i] >= 3 && n - (self.change[i] as f32) < 50.) || self.vie[i] < 0.25 {
                2
            } else {
                0
            },
            vie: self.vie[i],
            grise: (self.vie[i] + (d.c[i].grise / d.physique.vie) as f32).min(1.),
            crans: [d.c[i].crans, d.camps[i].bete.crans],
            style: match d.camps[i].bete.genie {
                Trait::Cadence => "RYTHME",
                Trait::Riposteur => "RIPOSTE",
                Trait::Aucun => "",
            }
            .into(),
            oeil: match d.ombres[i].etat {
                EtatOmbre::Blessee => Oeil::Blesse(1. - (d.ombres[i].t as f32 / d.camps[i].bete.blessee.max(1) as f32).min(1.)),
                _ if d.ombres[i].dehors() || d.c[i].shift > 0 => Oeil::Ouvert,
                _ => Oeil::Ferme,
            },
            shift: d.c[i].shift as f32 / self.shift[i].max(1) as f32,
            perte: self.perte[i],
            manches: d.c[i].manches,
            combo: self.combo[i],
            degats: self.degats[i],
            serie_vue: n - self.vue[i] as f32,
            serie_change: n - self.change[i] as f32,
            touche: n - self.touche[i] as f32,
            fin: f[i].bete == Bete::Murene,
            ..Default::default()
        };
// Un croc payé pour un SHIFT ne part qu'à la fin : il ne traverse que sur ses dernières images.
        let route = d.reglage_crocs.voyage.max(1);
        let entre = n.fract();
        let mut voyages = vec![];
        for v in d.voyages.iter().filter(|v| v.reste <= route) {
            let t = (1. - (v.reste as f32 - entre) / route as f32).clamp(0., 1.);
            voyages.extend((0..v.combien.ceil() as usize).map(|rang| Voyage { vers: v.vers, t, rang }))
        }
        let p = d.reglage_phare;
        let u = d.phare % p.periode.max(1);
        let phare = if d.phase != Phase::Combat {
            None
        } else if u >= p.periode - p.duree {
            Some(Phare::Passage((p.periode - u) as f32 / p.duree.max(1) as f32))
        } else if u >= p.periode - p.duree - p.annonce {
            Some(Phare::Annonce((p.periode - p.duree - u) as f32 / p.annonce.max(1) as f32))
        } else {
            None
        };
        Affiche {
            c: [camp(0), camp(1)],
            crocs: d.crocs.map(|v| v as f32),
            voyages,
            phare,
            mot: self.mot.filter(|_| d.phase == Phase::Combat),
            temps: (!d.entrainement).then_some((d.temps as f32 / 60.).ceil() as i32),
            manches: d.physique.manches,
            n,
            entree: if self.manche <= 1 { ((n - self.debut as f32) / 24.).clamp(0., 1.) } else { 1. },
        }
    }
    /// La note du duel, de S à D : la victoire, les coups évités, la plus longue série.
    pub fn note(&self, i: usize, gagne: bool) -> &'static str {
        let (a, b) = (self.donnes[i], self.donnes[1 - i]);
        let p = if gagne { 35. } else { 0. } + 45. * a / (a + b).max(1.) + 2. * self.meilleure[i].min(10) as f32;
        match p {
            p if p >= 88. => "S",
            p if p >= 74. => "A",
            p if p >= 58. => "B",
            p if p >= 40. => "C",
            _ => "D",
        }
    }
}
