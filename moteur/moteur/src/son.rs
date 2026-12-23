//! Joue les sons : tout est lu en mémoire au départ, le mélange se fait sur le fil de la carte son.

use crate::scene::Bruit;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, channel};

type Echantillon = Arc<Vec<[f32; 2]>>;
const SR: f64 = 48000.;
const VOIES: usize = 28;

enum Ordre {
    Jouer { son: Echantillon, gain: [f32; 4], pas: f64, retard: f64, voie: Option<usize> },
    Taire(usize),
    Volume(f32),
    ToutTaire,
}
struct Voie {
    son: Echantillon,
    /// Gauche vers gauche, droite vers gauche, gauche vers droite, droite vers droite.
    gain: [f32; 4],
    pas: f64,
    /// Position dans le son ; négative tant qu'il attend.
    pos: f64,
    voie: Option<usize>,
    baisse: Option<f32>,
}
/// Mélange, puis tient les pics comme un compresseur : seuil -9 dB, rapport 9, genou de 6 dB.
struct Melange {
    voies: Vec<Voie>,
    rx: Receiver<Ordre>,
    sr: f64,
    volume: f32,
    niveau: f32,
}
impl Melange {
    fn image(&mut self) -> [f32; 2] {
        let mut o = [0f32; 2];
        let duree = (0.03 * self.sr) as f32;
        self.voies.retain_mut(|v| {
            if v.pos >= 0. {
                let i = v.pos as usize;
                let Some(b) = v.son.get(i + 1) else { return false };
                let (a, k) = (v.son[i], v.pos.fract() as f32);
                let e = match &mut v.baisse {
                    Some(g) => {
                        *g -= 1. / duree;
                        if *g <= 0. {
                            return false;
                        }
                        *g
                    }
                    None => 1.,
                };
                let (g, d) = ((a[0] + (b[0] - a[0]) * k) * e, (a[1] + (b[1] - a[1]) * k) * e);
                o[0] += g * v.gain[0] + d * v.gain[1];
                o[1] += g * v.gain[2] + d * v.gain[3]
            } else if v.baisse.is_some() {
                return false;
            }
            v.pos += v.pas;
            true
        });
        let o = o.map(|v| v * self.volume);
        let pic = o[0].abs().max(o[1].abs());
        let t = if pic > self.niveau { 0.002 } else { 0.09 };
        self.niveau += (pic - self.niveau) * (1. - (-1. / (t * self.sr as f32)).exp());
        let db = 20. * self.niveau.max(1e-6).log10();
        let (seuil, genou) = (-9f32, 6f32);
        let x = db - seuil;
        let trop = if x <= 0. {
            0.
        } else if x < genou {
            x * x / (2. * genou)
        } else {
            x - genou / 2.
        };
        let g = 10f32.powf((4.8 - trop * (1. - 1. / 9.)) / 20.);
        o.map(|v| (v * g).clamp(-1., 1.))
    }
    fn ordres(&mut self) {
        while let Ok(o) = self.rx.try_recv() {
            match o {
                Ordre::Jouer { son, gain, pas, retard, voie } => {
                    if self.voies.len() >= VOIES {
                        self.voies.remove(0);
                    }
                    let pas = pas * SR / self.sr;
                    self.voies.push(Voie { son, gain, pas, pos: -retard * self.sr * pas, voie, baisse: None })
                }
                Ordre::Taire(i) => {
                    self.voies.iter_mut().filter(|v| v.voie == Some(i)).for_each(|v| {
                        v.baisse.get_or_insert(1.);
                    })
                }
                Ordre::Volume(v) => self.volume = v,
                Ordre::ToutTaire => self.voies.iter_mut().for_each(|v| {
                    v.baisse.get_or_insert(1.);
                }),
            }
        }
    }
    fn remplir(&mut self, sortie: &mut [f32], canaux: usize) {
        self.ordres();
        for c in sortie.chunks_exact_mut(canaux) {
            let o = self.image();
            match c {
                [m] => *m = (o[0] + o[1]) * 0.5,
                [g, d, reste @ ..] => {
                    *g = o[0];
                    *d = o[1];
                    reste.fill(0.)
                }
                [] => {}
            }
        }
    }
}

pub struct Son {
    sons: HashMap<String, Vec<Echantillon>>,
    dernier: HashMap<String, usize>,
    tx: Sender<Ordre>,
    hasard: u32,
    _flux: Option<cpal::Stream>,
}
fn wav(o: &[u8]) -> Option<Echantillon> {
    if o.get(..4)? != b"RIFF" {
        return None;
    }
    let (mut i, mut canaux) = (12, 2);
    while let Some(t) = o.get(i..i + 8) {
        let n = u32::from_le_bytes(t[4..8].try_into().ok()?) as usize;
        let corps = o.get(i + 8..(i + 8 + n).min(o.len()))?;
        match &t[..4] {
            b"fmt " => {
                canaux = u16::from_le_bytes(corps.get(2..4)?.try_into().ok()?) as usize;
                let (sr, bits) = (u32::from_le_bytes(corps.get(4..8)?.try_into().ok()?), u16::from_le_bytes(corps.get(14..16)?.try_into().ok()?));
                if sr != 48000 || bits != 16 || !(1..=2).contains(&canaux) {
                    return None;
                }
            }
            b"data" => {
                let v = |b: &[u8]| i16::from_le_bytes([b[0], b[1]]) as f32 / 32768.;
                return Some(Arc::new(corps.chunks_exact(canaux * 2).map(|b| [v(b), v(&b[canaux * 2 - 2..])]).collect()));
            }
            _ => {}
        }
        i += 8 + n + n % 2
    }
    None
}
impl Son {
    /// Lit tous les sons du dossier : `nom-1.wav`, `nom-2.wav`… sont les variantes d'un même bruit.
    /// Sans carte son, le jeu continue en silence.
    pub fn nouveau(dossier: &Path, volume: f32) -> Self {
        let mut sons: HashMap<String, Vec<Echantillon>> = HashMap::new();
        let mut l: Vec<_> = std::fs::read_dir(dossier).into_iter().flatten().flatten().map(|f| f.path()).collect();
        l.sort();
        for f in l.iter().filter(|f| f.extension().is_some_and(|e| e == "wav")) {
            let n = f.file_stem().unwrap_or_default().to_string_lossy().into_owned();
            let nom = n.rsplit_once('-').filter(|(_, k)| k.parse::<u32>().is_ok()).map_or(n.as_str(), |(a, _)| a);
            match std::fs::read(f).ok().and_then(|o| wav(&o)) {
                Some(s) => sons.entry(nom.into()).or_default().push(s),
                None => log::warn!("{n}.wav : il faut un son de 48 000 Hz sur 16 bits"),
            }
        }
        let (tx, rx) = channel();
        let flux = Self::ouvrir(rx, volume).map_err(|e| log::warn!("pas de son : {e}")).ok();
        Son { sons, dernier: HashMap::new(), tx, hasard: 1, _flux: flux }
    }
    fn ouvrir(rx: Receiver<Ordre>, volume: f32) -> Result<cpal::Stream, String> {
        let e = |e: cpal::Error| e.to_string();
        let sortie = cpal::default_host().default_output_device().ok_or("aucune sortie")?;
        let c = sortie.default_output_config().map_err(e)?;
        let config = c.config();
        let canaux = config.channels as usize;
        let mut m = Melange { voies: Vec::with_capacity(VOIES), rx, sr: config.sample_rate as f64, volume, niveau: 0. };
        let rate = |e| log::warn!("son : {e}");
        let flux = match c.sample_format() {
            cpal::SampleFormat::F32 => sortie.build_output_stream(config, move |d: &mut [f32], _: &_| m.remplir(d, canaux), rate, None),
            cpal::SampleFormat::I16 => {
                let mut t = vec![];
                let f = move |d: &mut [i16], _: &cpal::OutputCallbackInfo| {
                    t.resize(d.len(), 0.);
                    m.remplir(&mut t, canaux);
                    d.iter_mut().zip(&t).for_each(|(d, v)| *d = (v * 32767.) as i16)
                };
                sortie.build_output_stream(config, f, rate, None)
            }
            f => return Err(format!("format {f} non géré")),
        }
        .map_err(e)?;
        flux.play().map_err(e)?;
        Ok(flux)
    }
    fn alea(&mut self) -> f32 {
        self.hasard = self.hasard.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.hasard >> 8) as f32 / (1 << 24) as f32
    }
    pub fn faire(&mut self, b: Bruit) {
        match b {
            Bruit::Taire(i) => drop(self.tx.send(Ordre::Taire(i))),
            Bruit::Jouer { nom, vol, cote, ton, retard, voie } => {
                let Some(n) = self.sons.get(&nom).map(Vec::len) else { return };
                // Jamais la même variante deux fois de suite, à peine plus haute ou plus basse.
                let mut i = (self.alea() * n as f32) as usize % n;
                if self.dernier.get(&nom) == Some(&i) {
                    i = (i + 1) % n
                }
                let ton = ton * (0.975 + self.alea() * 0.05);
                let son = self.sons[&nom][i].clone();
                self.dernier.insert(nom, i);
                let c = cote.clamp(-0.7, 0.7);
                let (s, k) = (((if c <= 0. { c + 1. } else { c }) * std::f32::consts::FRAC_PI_2).sin_cos(), c <= 0.);
                let gain = if k { [1., s.1, 0., s.0] } else { [s.1, 0., s.0, 1.] }.map(|g| g * vol);
                let _ = self.tx.send(Ordre::Jouer { son, gain, pas: ton as f64, retard: retard as f64, voie });
            }
        }
    }
    pub fn menu(&mut self, nom: &str) {
        self.faire(Bruit::Jouer { nom: nom.into(), vol: 1., cote: 0., ton: 1., retard: 0., voie: None })
    }
    pub fn volume(&self, v: f32) {
        let _ = self.tx.send(Ordre::Volume(v));
    }
    pub fn silence(&self) {
        let _ = self.tx.send(Ordre::ToutTaire);
    }
}
