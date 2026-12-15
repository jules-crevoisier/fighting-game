// Petits outils partagés par les ateliers de synthèse du jeu.
export const hz = 24_000
export const tau = Math.PI * 2
const { sin, exp, min } = Math
export const env = (t: number, attack: number, decay: number) => t < 0 ? 0 : min(1, t / attack) * exp(-t / decay)
export const tone = (cycles: number) => sin(tau * cycles)
export const bend = (t: number, end: number, delta: number, time: number) => t * end + delta * time * (1 - exp(-t / time))
export const saw = (f: number) => 2 * (f - Math.floor(f + .5))

// Résonateur passe-bande à gain maximal unitaire.
export function filtre(f: number, q: number) {
  const w = tau * f / hz, a = sin(w) / (2 * q)
  const b = a / (1 + a), p = 2 * Math.cos(w) / (1 + a), r = (a - 1) / (1 + a)
  let a1 = 0, a2 = 0, y1 = 0, y2 = 0
  return (v: number) => {
    const y = b * (v - a2) + p * y1 + r * y2
    a2 = a1; a1 = v; y2 = y1; y1 = y
    return y
  }
}

// Générateur stable pour conserver exactement le même grain au prochain lancement.
export function hasard(seed: number) {
  let x = seed | 0 || 7
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5
    return x / 2147483648
  }
}


export type Prise = { son: AudioBuffer, calculer: (taille: number)=>boolean }
export type Tampon = (duree:number, calcul:(t:number)=>number)=>Prise
