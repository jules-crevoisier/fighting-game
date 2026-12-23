//! Clavier et manettes. Chaque appui compte, même plus court qu'une image ou répété très vite : il attend son tour.

use regles::{BOUTONS, Bouton, Commande};
use std::time::{Duration, Instant};
use winit::keyboard::KeyCode;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Menu {
    Haut,
    Bas,
    Gauche,
    Droite,
    Valide,
    Retour,
    PageAvant,
    PageApres,
    /// À l'entraînement : regarder la leçon.
    Montrer,
    /// Une touche sans rôle dans les menus : elle suffit à l'entrée du jeu.
    Autre,
}

fn bouton(t: KeyCode) -> Option<Bouton> {
    use KeyCode::*;
    Some(match t {
        // Les places des touches, pas leurs lettres : les mêmes doigts en AZERTY et en QWERTY.
        ArrowLeft | KeyA => Bouton::Gauche,
        ArrowRight | KeyD => Bouton::Droite,
        ArrowUp | KeyW => Bouton::Haut,
        ArrowDown | KeyS => Bouton::Bas,
        KeyJ => Bouton::Leger,
        KeyK => Bouton::Lourd,
        KeyL => Bouton::Special,
        Space | ShiftLeft => Bouton::Dash,
        _ => return None,
    })
}

#[derive(Default)]
pub struct Entrees {
    touches: Vec<KeyCode>,
    appuis: [u8; 8],
    tenu: Commande,
    manettes: Option<gilrs::Gilrs>,
    pub menus: Vec<Menu>,
    manette_avant: Commande,
    /// La main tient la manette : les écrans montrent ses boutons.
    pub manette: bool,
    /// Direction gardée enfoncée à la manette, et moment de sa prochaine répétition.
    repete: Option<(Bouton, Instant)>,
}
impl Entrees {
    pub fn nouvelles() -> Self {
        let manettes = gilrs::Gilrs::new().map_err(|e| log::warn!("manettes : {e}")).ok();
        Entrees { manettes, ..Default::default() }
    }
    pub fn touche(&mut self, t: KeyCode, bas: bool, repete: bool) {
        if !bas {
            self.touches.retain(|x| *x != t);
            return;
        }
        self.manette = false;
        let m = match t {
            KeyCode::ArrowUp | KeyCode::KeyW => Some(Menu::Haut),
            KeyCode::ArrowDown | KeyCode::KeyS => Some(Menu::Bas),
            KeyCode::ArrowLeft | KeyCode::KeyA => Some(Menu::Gauche),
            KeyCode::ArrowRight | KeyCode::KeyD => Some(Menu::Droite),
            KeyCode::Enter | KeyCode::NumpadEnter | KeyCode::Space | KeyCode::KeyJ if !repete => Some(Menu::Valide),
            KeyCode::Escape | KeyCode::Backspace if !repete => Some(Menu::Retour),
            KeyCode::KeyQ if !repete => Some(Menu::PageAvant),
            KeyCode::KeyE if !repete => Some(Menu::PageApres),
            KeyCode::Tab if !repete => Some(Menu::Montrer),
            _ if !repete => Some(Menu::Autre),
            _ => None,
        };
        self.menus.extend(m);
        if repete {
            return;
        }
        if let Some(b) = bouton(t) {
            self.appuis[b as usize] = (self.appuis[b as usize] + 1).min(2)
        }
        if !self.touches.contains(&t) {
            self.touches.push(t)
        }
    }
    /// Oublie les touches : la fenêtre n'est plus devant, ou on change d'écran.
    pub fn lacher(&mut self) {
        self.touches.clear();
        self.oublier()
    }
    pub fn oublier(&mut self) {
        self.appuis = [0; 8];
        self.menus.clear()
    }
    /// Lit les manettes ; leurs appuis servent aussi dans les menus.
    pub fn relever(&mut self) {
        let Some(g) = &mut self.manettes else { return };
        use gilrs::{Axis, Button, EventType};
        while let Some(e) = g.next_event() {
            if let EventType::ButtonPressed(b, _) = e.event {
                self.manette = true;
                self.menus.extend(match b {
                    Button::South => Some(Menu::Valide),
                    Button::East | Button::Start => Some(Menu::Retour),
                    Button::Select => Some(Menu::Montrer),
                    Button::LeftTrigger => Some(Menu::PageAvant),
                    Button::RightTrigger => Some(Menu::PageApres),
                    Button::DPadUp | Button::DPadDown | Button::DPadLeft | Button::DPadRight => None,
                    _ => Some(Menu::Autre),
                })
            }
        }
        let mut c = Commande::default();
        for (_, m) in g.gamepads() {
            let b = |b| m.is_pressed(b);
            let (x, y) = (m.value(Axis::LeftStickX), m.value(Axis::LeftStickY));
            c.gauche |= x < -0.45 || b(Button::DPadLeft);
            c.droite |= x > 0.45 || b(Button::DPadRight);
            c.haut |= y > 0.6 || b(Button::DPadUp) || b(Button::South);
            c.bas |= y < -0.5 || b(Button::DPadDown);
            c.leger |= b(Button::West);
            c.lourd |= b(Button::North) || b(Button::East);
            c.special |= b(Button::RightTrigger) || b(Button::RightTrigger2);
            c.dash |= b(Button::LeftTrigger) || b(Button::LeftTrigger2)
        }
        for b in BOUTONS {
            if c.tient(b) && !self.manette_avant.tient(b) {
                self.appuis[b as usize] = (self.appuis[b as usize] + 1).min(2);
                if let Some(m) = self.sens(b) {
                    self.menus.push(m);
                    self.manette = true;
                    self.repete = Some((b, Instant::now() + Duration::from_millis(380)))
                }
            }
        }
        // Gardée enfoncée, une direction se répète, comme au clavier.
        if let Some((b, quand)) = self.repete {
            if !c.tient(b) {
                self.repete = None
            } else if Instant::now() >= quand {
                self.menus.extend(self.sens(b));
                self.repete = Some((b, Instant::now() + Duration::from_millis(85)))
            }
        }
        self.manette_avant = c
    }
    fn sens(&self, b: Bouton) -> Option<Menu> {
        match b {
            Bouton::Haut if !self.south() => Some(Menu::Haut),
            Bouton::Bas => Some(Menu::Bas),
            Bouton::Gauche => Some(Menu::Gauche),
            Bouton::Droite => Some(Menu::Droite),
            _ => None,
        }
    }
    fn south(&self) -> bool {
        self.manettes.iter().flat_map(|g| g.gamepads()).any(|(_, m)| m.is_pressed(gilrs::Button::South))
    }
    pub fn commande(&mut self) -> Commande {
        let mut c = self.manette_avant;
        for t in &self.touches {
            if let Some(b) = bouton(*t) {
                c.mettre(b, true)
            }
        }
        // Déjà enfoncé à l'image d'avant : on relâche une image pour que le nouvel appui se voie.
        for b in BOUTONS {
            let k = &mut self.appuis[b as usize];
            if *k > 0 {
                let encore = self.tenu.tient(b);
                c.mettre(b, !encore);
                if !encore {
                    *k -= 1
                }
            }
        }
        self.tenu = c;
        c
    }
}
