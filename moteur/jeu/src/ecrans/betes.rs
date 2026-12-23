//! La bête de chaque combattant : elle choisit ses gestes dans la page des commandes.

#[derive(Clone, Copy, PartialEq, Default, Debug)]
pub enum Bete {
    #[default]
    Murene,
    Dogue,
}

