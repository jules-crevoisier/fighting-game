// Distances à quatre contours à la fois : chaque point apprend de ses voisins, de plus en plus proches, où est le bord.
struct Pas { saut: i32, temps: f32, metres: f32, _v: f32, forme: vec4f, lieu: vec4f, gueules: vec4f } // forme : part de bête et agitation des deux ; lieu : origine du mur
@group(0) @binding(0) var<uniform> S: Pas;
@group(0) @binding(1) var masque: texture_2d<f32>;
@group(0) @binding(2) var a0: texture_2d<u32>;
@group(0) @binding(3) var b0: texture_2d<u32>;
@group(0) @binding(4) var a1: texture_storage_2d<rgba16uint, write>;
@group(0) @binding(5) var b1: texture_storage_2d<rgba16uint, write>;
const RIEN: u32 = 65535u;
@compute @workgroup_size(8, 8) fn bords(@builtin(global_invocation_id) id: vec3u) {
    let t = vec2i(textureDimensions(masque)); let p = vec2i(id.xy);
    if any(p >= t) { return; }
    let m = textureLoad(masque, p, 0) > vec4f(.5);
    let d = textureLoad(masque, min(p + vec2i(1, 0), t - 1), 0) > vec4f(.5); let h = textureLoad(masque, min(p + vec2i(0, 1), t - 1), 0) > vec4f(.5);
    let g = textureLoad(masque, max(p - vec2i(1, 0), vec2i(0)), 0) > vec4f(.5); let b = textureLoad(masque, max(p - vec2i(0, 1), vec2i(0)), 0) > vec4f(.5);
    let n = m & !(d & h & g & b);
    let q = vec2u(p);
    textureStore(a1, p, vec4u(select(vec2u(RIEN), q, n.x), select(vec2u(RIEN), q, n.y)));
    textureStore(b1, p, vec4u(select(vec2u(RIEN), q, n.z), select(vec2u(RIEN), q, n.w)));
}
fn loin(p: vec2i, s: vec2u) -> f32 { let d = vec2f(p) - vec2f(s); return select(dot(d, d), 1e9, s.x == RIEN); }
fn garder(p: vec2i, m: vec4u, v: vec4u) -> vec4u {
    return vec4u(select(m.xy, v.xy, loin(p, v.xy) < loin(p, m.xy)), select(m.zw, v.zw, loin(p, v.zw) < loin(p, m.zw)));
}
@compute @workgroup_size(8, 8) fn sauter(@builtin(global_invocation_id) id: vec3u) {
    let t = vec2i(textureDimensions(a0)); let p = vec2i(id.xy);
    if any(p >= t) { return; }
    var a = textureLoad(a0, p, 0); var b = textureLoad(b0, p, 0);
    for (var i = 0; i < 9; i++) {
        let q = p + vec2i(i % 3 - 1, i / 3 - 1) * S.saut;
        if i == 4 || any(q < vec2i(0)) || any(q >= t) { continue; }
        a = garder(p, a, textureLoad(a0, q, 0)); b = garder(p, b, textureLoad(b0, q, 0));
    }
    textureStore(a1, p, a); textureStore(b1, p, b);
}

@group(0) @binding(6) var fin: texture_storage_2d<rgba16float, write>;
fn hasard(n: f32) -> f32 { return fract(sin(n * 91.17) * 43758.5453); }
fn h2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn br(p: vec2f) -> f32 {
    let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2f(1., 0.)), f.x), mix(h2(i + vec2f(0., 1.)), h2(i + vec2f(1., 1.)), f.x), f.y);
}
fn fb(p: vec2f) -> f32 { return br(p) * .5 + br(p * 2.1 + 7.) * .3 + br(p * 4.3 + 3.) * .2; }
// Distance signée, en mètres, à l'encre du combattant : du contour humain à celui de la bête, sans jamais de fondu.
fn encre(p: vec2i) -> vec2f {
    let t = vec2i(textureDimensions(a0)); let q = clamp(p, vec2i(0), t - 1);
    let m = textureLoad(masque, q, 0); let a = textureLoad(a0, q, 0); let b = textureLoad(b0, q, 0);
    let d = min(sqrt(vec4f(loin(q, a.xy), loin(q, a.zw), loin(q, b.xy), loin(q, b.zw))) * S.metres, vec4f(4.));
    let s = select(d, -d, m > vec4f(.5));
    // Entre l'homme et la bête, aucune forme ne se casse : l'un rentre dans son encre pendant que l'autre en sort entier,
    // et une peau les relie. Mêler les deux distances les mettait en morceaux dès qu'ils étaient loin l'un de l'autre.
    let k = S.forme.xy; let h = 1. - smoothstep(vec2f(0.), vec2f(.8), k);
    let homme = s.xy + .62 * k * k; let bete = s.zw + .50 * h * h; let lien = .02 + .8 * k * (1. - k);
    let u = clamp(.5 + .5 * (homme - bete) / lien, vec2f(0.), vec2f(1.));
    return select(select(mix(homme, bete, u) - lien * u * (1. - u), s.zw, k > vec2f(.999)), s.xy, k < vec2f(.001));
}
@compute @workgroup_size(8, 8) fn couler(@builtin(global_invocation_id) id: vec3u) {
    let t = vec2i(textureDimensions(a0)); let p = vec2i(id.xy);
    if any(p >= t) { return; }
    // Les images se remplissent du haut vers le bas ; w est en mètres sur le mur.
    let w = S.lieu.xy + vec2f(f32(p.x) + .5, f32(t.y - p.y) - .5) * S.metres; let T = S.temps;
    let centre = encre(p); var d = centre;
    // Le bord respire, comme une fumée lourde.
    let n = fb(w * 2.6 + vec2f(0., -T * .35)) - .5; let f = fb(w * 9. + vec2f(T * .25, -T * .8)) - .5;
    // Autour de la gueule le bord se tient : les crocs restent des crocs.
    let calme = 1. - .92 * exp(-vec2f(dot(w - S.gueules.xy, w - S.gueules.xy), dot(w - S.gueules.zw, w - S.gueules.zw)) / .85);
    d += (n * .13 + f * .06) * calme * (.25 + .35 * S.forme.xy + .6 * S.forme.zw);
    // Coulures : rares au repos, longues sous la gueule et le ventre d'une bête qui s'agite. Aucune ne ressemble à sa voisine.
    if min(centre.x, centre.y) < 1.6 {
        for (var c = -1; c <= 1; c++) {
            let pas = .19; let i = floor(w.x / pas) + f32(c); let g = hasard(i); let xc = (i + .5 + (hasard(i + 7.3) - .5) * 1.5) * pas;
            let bave = exp(-pow((vec2f(xc) - S.gueules.xz) / .42, vec2f(2.)));
            let vie = S.forme.xy * (smoothstep(vec2f(.3), vec2f(1.1), S.forme.zw) * .75 + bave * .55);
            let seuil = 1. - .42 * clamp(max(vie.x, vie.y), 0., 1.); if g < seuil { continue; }
            let rang = (g - seuil) / (1. - seuil); let cycle = fract(T * (.04 + .13 * hasard(i + 3.1)) + g * 17.);
            // On ne cherche que trois colonnes : une coulure cesse de compter avant de sortir de la recherche, sinon la lueur se coupe net.
            let large = 4. * smoothstep(.07, .14, abs(w.x - xc));
            let l = (.05 + 1.25 * pow(hasard(i + 11.7), 3.2) + .25 * rang) * smoothstep(0., .7, cycle) * (1. - smoothstep(.92, 1., cycle)); let gros = .007 + .022 * hasard(i + 5.9);
            for (var j = 1; j <= 7; j++) {
                let h = l * f32(j) / 7.; let e = encre(vec2i(p.x + i32((xc - w.x) / S.metres), p.y - i32(h / S.metres)));
                // Un filet qui s'affine, une goutte au bout.
                let col = abs(w.x - xc + .012 * sin(w.y * 9. + i)) - gros * (1.5 - 1.1 * f32(j) / 7. + .9 * smoothstep(.8, 1., f32(j) / 7.));
                d = min(d, select(vec2f(9.), max(e + .02, vec2f(col)) + large, vie > vec2f(.02)));
            }
        }
    }
    textureStore(fin, p, vec4f(d, centre));
}
