@group(1) @binding(0) var image: texture_2d<f32>;
@group(1) @binding(1) var eau: texture_2d<f32>;
@group(1) @binding(2) var facade: texture_2d<f32>;
@group(1) @binding(3) var texture_lisse: sampler;
@group(1) @binding(4) var<uniform> plan: array<vec4f, 2>; // centre ; demi-largeur, demi-hauteur

struct Mur { @builtin(position) pos: vec4f, @location(0) u: vec2f }
fn coin(i: u32) -> vec2f { return vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; }
@vertex fn mur(@builtin(vertex_index) i: u32) -> Mur {
    let c = coin(i);
    return Mur(V.vp * vec4f(plan[0].xy + c * plan[1].xy, plan[0].z, 1.), vec2f(c.x * .5 + .5, .5 - c.y * .5));
}
// Étalonnage : le soir tombe, les bleus s'enfoncent, les lampes gardent leur chaleur.
@fragment fn peindre_mur(e: Mur) -> @location(0) vec4f {
    let c = textureSample(image, texture_lisse, e.u);
    let y = dot(c.rgb, vec3f(.3, .6, .1));
    return vec4f(max(mix(vec3f(y), c.rgb, 1.28) * mix(vec3f(.40, .50, .74), vec3f(1.12, 1.0, .9), smoothstep(.12, .50, y)), vec3f(0.)), c.a);
}
struct Sol { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) u: vec2f, @location(2) o: vec3f }
@vertex fn sol(@builtin(vertex_index) i: u32) -> Sol {
    let c = coin(i);
    let w = vec3f(c.x * 9., 0., V.fond.x + 4.5 - c.y * 4.5);
    return Sol(V.vp * vec4f(w, 1.), w, vec2f(c.x * .5 + .5, .5 - c.y * .5), lieu_ombre(w, vec3f(0., 1., 0.)));
}
fn tache(w: vec2f, c: vec2f) -> f32 { let d = (w - c) * vec2f(.6, .55); return exp(-dot(d, d)); }
@fragment fn peindre_sol(e: Sol) -> @location(0) vec4f {
    let w = e.w;
    var c = textureSample(image, texture_lisse, e.u).rgb;
    let f0 = smoothstep(.25, .6, textureSample(eau, texture_lisse, e.u).r);
    // Le reflet : on prolonge le rayon jusqu'aux façades. Étiré, tremblé par l'eau.
    var r = w - V.oeil.xyz;
    r.y = -r.y;
    let o = sin(w.x * 9. + sin(w.z * 7.) * 2.) * .012 + sin(w.z * 31.) * .006;
    let q = w + r * ((V.fond.x - w.z) / r.z);
    let f = vec2f(q.x + o * 4., q.y + .05) / vec2f(18., 8.) + vec2f(.5, 0.);
    var m = vec3f(0.);
    for (var i = 0; i < 5; i++) { m += textureSampleBias(facade, texture_lisse, vec2f(f.x + o, 1. - f.y - (f32(i) - 2.) * .014), 1.2).rgb; }
    m *= .2;
    let fr = mix(.30, .62, 1. - smoothstep(-4., 3.5, w.z)); let lo = 1. - smoothstep(-4., 3.6, w.z);
    c = mix(c * vec3f(.92, .72, .72), c * vec3f(1.75, 1.12, .74), lo * .9);
    c = mix(c, m * vec3f(.72, .82, 1.02) + vec3f(.01, .02, .04) * f0, mix(fr * .4, .86, f0));
    c += vec3f(.30, .17, .09) * pow(max(0., 1. - abs(w.z + 3.6) / 2.4), 2.) * .30;
    // Les lampes posent deux flaques chaudes sur les dalles.
    c *= 1. + vec3f(.55, .30, .10) * (tache(w.xz, vec2f(-1.9, -2.2)) + tache(w.xz, vec2f(3.3, -2.2)));
    var s = 1.;
    if !dehors(e.o) {
        s = 0.;
        for (var i = 0; i < 8; i++) {
            let a = f32(i) * 2.4 + .5;
            s += ombre_a(e.o, vec2f(cos(a), sin(a)) * sqrt((f32(i) + .5) / 8.) * .009);
        }
        s /= 8.;
    }
    c *= mix(mix(vec3f(.30, .27, .44), vec3f(.5, .48, .62), f0), vec3f(1.), s);
    var ct = 1.;
    for (var i = 0; i < 8; i++) {
        let d = (w.xz - V.pieds[i].xz) * vec2f(1., 1.5);
        ct *= 1. - .62 * exp(-dot(d, d) / .013) * clamp(1. - V.pieds[i].y * 5., 0., 1.);
    }
    c *= mix(vec3f(.24, .2, .36), vec3f(1.), ct);
    c *= mix(.62, 1., 1. - smoothstep(1.2, 4.2, w.z));
    return vec4f(c, 1.);
}
