// Affichage : encre, papier, pinceau, lettres et images. Une seule façon de dessiner, tout part en un appel.
struct Ecran { taille: vec2f, k: f32, vide: f32 }
@group(0) @binding(0) var<uniform> ecran: Ecran;
@group(0) @binding(1) var lettres: texture_2d<f32>;
@group(0) @binding(2) var images: texture_2d_array<f32>;
@group(0) @binding(3) var vue: texture_2d<f32>;
@group(0) @binding(4) var lineaire: sampler;
struct Point {
    @builtin(position) pos: vec4f,
    @location(0) uv: vec2f,
    @location(1) c: vec4f,
    @location(2) @interpolate(flat) t: vec4f,
    @location(3) @interpolate(flat) m: vec3f,
    @location(4) coupe: f32,
}
@vertex fn sommet(@location(0) p: vec2f, @location(1) uv: vec2f, @location(2) c: vec4f, @location(3) t: vec4f, @location(4) m: vec4f) -> Point {
    return Point(vec4f(p.x / ecran.taille.x * 2. - 1., 1. - p.y / ecran.taille.y * 2., 0., 1.), uv, c, t, m.xyz, m.w);
}
fn alea(p: vec2f) -> f32 {
    var q = fract(vec3f(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
fn bruit(p: vec2f) -> f32 {
    let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
    return mix(mix(alea(i), alea(i + vec2f(1., 0.)), u.x), mix(alea(i + vec2f(0., 1.)), alea(i + vec2f(1., 1.)), u.x), u.y);
}
// Poils du pinceau : ils s'écartent, sèchent, et le bord garde leurs traces.
fn poils(uv: vec2f, graine: f32, long_: f32) -> f32 {
    let x = uv.x * long_;
    let y = uv.y + (bruit(vec2f(x * .55, graine)) - .5) * .09;
    let gros = bruit(vec2f(x * .5 + graine, y * 13. + graine * 7.));
    let fin = bruit(vec2f(x * 1.6 + graine, y * 48.));
    let charge = gros * .62 + fin * .38;
    let bord = min(y, 1. - y) - .035 - .1 * bruit(vec2f(x * 2.2, graine + select(0., 9., y > .5)));
    let debut = x - .28 * bruit(vec2f(y * 11., graine + 3.)) - .02;
    let fin_ = (1. - uv.x) * long_ - 1.5 * bruit(vec2f(y * 16., graine + 5.)) * .8;
    // Plein au départ, sec à l'arrivée.
    let sec = charge - (.06 + .62 * smoothstep(.45, 1., uv.x));
    return min(min(bord * 6., sec * 3.), min(debut * 3., fin_ * 2.));
}
@fragment fn peindre(p: Point) -> @location(0) vec4f {
    // Les dérivées se prennent avant tout choix.
    let l = textureSample(lettres, lineaire, p.uv).r;
    let dl = fwidth(l);
    let im = textureSample(images, lineaire, p.uv, i32(p.m.y + .5));
    let vu = textureSample(vue, lineaire, p.uv);
    let poil = poils(p.uv, p.m.y, p.m.z);
    let dp = fwidth(poil);
    let genre = i32(p.m.x + .5);
    let ici = clamp(p.coupe + .5, 0., 1.);
    var c = p.c;
    let q = p.pos.xy / ecran.k;
    switch genre {
        case 1: {
            // Lettre : la distance au bord donne l'intérieur, le contour et un bord toujours net.
            let a = max(dl * .7, 1e-4);
            let dedans = smoothstep(.5 - a, .5 + a, l);
            let e = p.m.y;
            let autour = smoothstep(.5 - e - a, .5 - e + a, l) * p.t.a * select(0., 1., e > 0.);
            c = vec4f(mix(p.t.rgb, p.c.rgb, dedans), max(dedans * p.c.a, autour) * p.m.z);
        }
        case 2, 4: {
            let i = select(vu, im, genre == 2);
            if p.m.z > 1.5 {
                // Gravure : deux encres, et des tailles dans les demi-tons.
                let v = dot(i.rgb, vec3f(.3, .59, .11));
                let taille = abs(fract((q.x + q.y * .55) / 7.) - .5) * .5;
                c = vec4f(mix(p.t.rgb, p.c.rgb, smoothstep(-.03, .03, v - .2 - taille)), i.a * p.c.a);
            } else {
                c = vec4f(mix(i.rgb * p.c.rgb, p.t.rgb, p.m.z), i.a * p.c.a);
            }
        }
        case 3: { c.a *= smoothstep(-dp * .7, dp * .7 + 1e-4, poil); }
        case 5: {
            // Encre passée au rouleau : un grain fin et de longues traces.
            let g = alea(floor(p.pos.xy)) * .35 + bruit(q * .7) * .3 + bruit(q * vec2f(.018, .35)) * .35;
            c = vec4f(c.rgb + (g - .5) * p.m.y, c.a);
        }
        case 6: {
            let pas = p.m.y;
            let d = abs(fract((q.x + q.y) / pas) - .5) * 2.;
            let w = 1.6 / pas / ecran.k;
            c.a *= smoothstep(1. - p.m.z - w, 1. - p.m.z + w, d);
        }
        default: {}
    }
    c.a *= ici;
    return c;
}
