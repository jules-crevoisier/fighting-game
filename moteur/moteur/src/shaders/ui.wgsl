// Affichage : encre, papier, pinceau, lettres et images. Une seule façon de dessiner, tout part en un appel.
struct Ecran { taille: vec2f, k: f32, vide: f32 }
@group(0) @binding(0) var<uniform> ecran: Ecran;
@group(0) @binding(1) var lettres: texture_2d<f32>;
@group(0) @binding(2) var images: texture_2d_array<f32>;
@group(0) @binding(3) var vue: texture_2d<f32>;
@group(0) @binding(4) var lineaire: sampler;
@group(0) @binding(5) var lieu: texture_2d<f32>;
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
            var i = select(vu, im, genre == 2);
            // Rien autour de l'image.
            let dans = step(abs(p.uv - .5), vec2f(.5));
            i.a *= dans.x * dans.y;
            if p.m.z > 1.5 {
                // Gravure : encre, demi-ton, lumière, et des tailles entre les deux premiers.
                let v = dot(i.rgb, vec3f(.3, .59, .11));
                let taille = smoothstep(.4, .6, abs(fract((q.x + q.y * .55) / 6.) - .5) * 2.);
                let demi = mix(p.t.rgb, p.c.rgb, .52);
                var g = mix(p.t.rgb, mix(p.t.rgb, demi, taille), smoothstep(.1, .13, v));
                g = mix(g, demi, smoothstep(.22, .25, v));
                c = vec4f(mix(g, p.c.rgb, smoothstep(.44, .47, v)), i.a * p.c.a);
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
        case 7: {
            // Ivoire : strié dans la longueur, sombre à la racine, avec une encre de couleur qui coule vers la pointe.
            let g = p.m.z;
            let y = p.uv.y;
            let s = bruit(vec2f(p.uv.x * 11. + g, y * 1.6)) * .6 + bruit(vec2f(p.uv.x * 34. + g, y * 3.)) * .4;
            let nu = c.rgb * (.74 + .36 * s);
            let bout = p.m.y * 1.12 - .3 * bruit(vec2f(p.uv.x * 6.5 + g, 1.7)) * smoothstep(0., .3, p.m.y);
            let mouille = 1. - smoothstep(bout - .012, bout + .012, y);
            var i = mix(nu, p.t.rgb * (.82 + .3 * s), mouille);
            // L'ombre est franche, comme un coup d'encre.
            i *= mix(1., .56, 1. - smoothstep(.31, .35, p.uv.x + .12 * (bruit(vec2f(y * 5., g)) - .5) - y * .1));
            i = mix(i, i + .16, smoothstep(.8, .83, p.uv.x + y * .1) * (1. - y));
            c = vec4f(mix(vec3f(.07, .055, .05), i, smoothstep(.02, .2, y + .16 * (s - .5))), c.a);
        }
        case 8: {
            // Os : des fibres dans la longueur, quelques fentes, le dessous dans l'ombre.
            let s = bruit(q * vec2f(.016, .42)) * .6 + bruit(q * vec2f(.05, 1.1)) * .4;
            let fente = abs(bruit(q * vec2f(.011, .13) + 40.) - .5);
            var o = c.rgb * (.86 + .2 * s);
            o = mix(o * .5, o, max(smoothstep(.004, .012 + .02 * s, fente), smoothstep(.62, .55, bruit(q * .013 + 9.))));
            o *= mix(1., .66, smoothstep(.7, .73, p.uv.y + .16 * (bruit(q * vec2f(.02, .1)) - .5)));
            c = vec4f(o, c.a);
        }
        case 9: {
            // Le lieu, hors du point : les lampes deviennent des disques, comme dans un objectif ouvert.
            let t = vec2f(textureDimensions(lieu)); let r = p.m.y * vec2f(t.y / t.x, 1.); 
            var s = vec3f(0.); var n = 0.;
            for (var i = 0; i < 64; i++) {
                let a = f32(i) * 2.399963; let o = vec2f(cos(a), sin(a)) * r * sqrt((f32(i) + .5) / 64.);
                let v = textureSampleLevel(lieu, lineaire, p.uv + o, 0.).rgb; let w = .15 + 4. * pow(max(v.r, max(v.g, v.b)), 3.);
                s += v * w; n += w;
            }
            s /= n;
            if p.m.z > .5 {
                // Le jade et le rouge des bêtes tranchent sur le bleu du lieu : c'est à cela qu'on les reconnaît.
                let v = textureSampleLevel(lieu, lineaire, p.uv, 0.).rgb;
                s = mix(s, v, smoothstep(.05, .25, max(v.r, v.g) - v.b));
            }
            let g = dot(s, vec3f(.3, .59, .11));
            s = mix(s, p.t.rgb * (g * 1.7), p.t.a) * p.c.rgb;
            c = vec4f(s + (alea(p.pos.xy + 7.) - .5) * .02, p.c.a);
        }
        case 10: { let d = clamp(1. - length(p.uv - .5) * 2., 0., 1.); c.a = clamp(c.a * d * d * (3. - 2. * d) + (alea(p.pos.xy) - .5) * .008, 0., 1.); }
        case 11: { let d = clamp(1. - select(p.uv.x, p.uv.y, p.m.z > .5), 0., 1.); c.a = clamp(c.a * d * d * (3. - 2. * d) + (alea(p.pos.xy) - .5) * .008, 0., 1.); }
        default: {}
    }
    c.a *= ici;
    return c;
}
