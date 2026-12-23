// Une arène en volume : lumière cuite, lampe de chantier et phare en direct, encre des ombres vivantes, sol en miroir, brume.
struct Matiere { couleur: vec4f, emission: vec4f, forces: vec4f, plus: vec4f } // forces : rugosité, métal, relief, découpe ; plus : rôle, carte de lumière
@group(1) @binding(0) var couleurs: texture_2d<f32>;
@group(1) @binding(1) var reliefs: texture_2d<f32>;
@group(1) @binding(2) var mesures: texture_2d<f32>;
@group(1) @binding(3) var emissions: texture_2d<f32>;
@group(1) @binding(4) var cuite: texture_2d<f32>;
@group(1) @binding(5) var fine: sampler;
@group(1) @binding(6) var<uniform> M: Matiere;
@group(2) @binding(0) var<storage, read> places: array<mat3x4f>;
@group(2) @binding(1) var sonde: texture_2d<f32>;
@group(2) @binding(2) var flaques: texture_2d<f32>;
@group(2) @binding(3) var encre: texture_2d<f32>;
@group(2) @binding(4) var miroir: texture_2d<f32>;

struct Coin { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv1: vec2f, @location(4) lum: vec3f }
fn partage(v: u32) -> vec3f { return vec3f(vec3u(v & 511u, (v >> 9u) & 511u, (v >> 18u) & 511u)) * exp2(f32(v >> 27u) - 24.); }
@vertex fn batir(@builtin(instance_index) i: u32, @location(0) p: vec3f, @location(1) n: vec2f, @location(2) uv: vec2f, @location(3) uv1: vec2f, @location(4) plus: vec4f, @location(5) lum: u32) -> Coin {
    let m = places[i]; var w = vec4f(p, 1.) * m; let t = V.mur_t.y;
    // Le vent : deux ondes lentes qui traversent la place.
    w += plus.x * vec3f(sin(t * 1.3 + w.x * .9 + w.y * .7) * .6 + sin(t * 2.9 + w.x * 2.3) * .25, 0., cos(t * 1.1 + w.x * .7) * .5) * .09;
    return Coin(V.vp * vec4f(w, 1.), w, vec4f(direction(n), 0.) * m, uv, uv1, partage(lum));
}
fn panorama(d: vec3f, flou: f32) -> vec3f {
    let u = vec2f(atan2(d.z, d.x) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.14159265);
    return textureSampleLevel(sonde, fine, u, flou * 7.).rgb;
}
fn relief_n(n: vec3f, w: vec3f, uv: vec2f) -> vec3f {
    let q1 = dpdx(w); let q2 = -dpdy(w); let s1 = dpdx(uv); let s2 = -dpdy(uv);
    let a = cross(q2, n); let b = cross(n, q1);
    let t = a * s1.x + b * s2.x; let u = a * s1.y + b * s2.y;
    let d = max(dot(t, t), dot(u, u)); let k = select(inverseSqrt(d), 0., d == 0.);
    var m = vec3f((textureSample(reliefs, fine, uv).xy * 2. - 1.) * M.forces.z, 0.);
    m.z = sqrt(max(.05, 1. - dot(m.xy, m.xy)));
    return normalize(t * k * m.x - u * k * m.y + n * m.z);
}
fn eclat(n: vec3f, v: vec3f, l: vec3f, r: f32, f0: vec3f) -> vec3f {
    let h = normalize(l + v); let a = max(r * r, .02); let nh = max(dot(n, h), 0.); let nv = max(dot(n, v), .05); let nl = max(dot(n, l), 0.);
    let d = nh * nh * (a * a - 1.) + 1.; let D = a * a / (3.14159 * d * d); let k = a * .5;
    let G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k) * 4.);
    return (f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.)) * min(D * G, 40.) * nl;
}
// Ombre portée de la lampe : huit lectures, plus larges loin de celui qui la projette.
fn ombre_lampe(w: vec3f, n: vec3f) -> f32 {
    let c = lieu_ombre(w, n);
    if dehors(c) { return 1.; }
    let r = .0012 + .0035 * clamp((V.lampe.z - w.z) / 12., 0., 1.); let g = h2(w.xz * 91.7) * 6.28; var s = 0.;
    for (var i = 0; i < 8; i++) { let a = f32(i) * 2.4 + g; s += ombre_a(c, vec2f(cos(a), sin(a)) * sqrt((f32(i) + .5) / 8.) * r); }
    return s / 8.;
}
fn lire_encre(w: vec3f) -> vec4f { let u = (w.xy - V.mur.xy) / V.mur.zw; return textureSampleLevel(encre, lineaire, vec2f(u.x, 1. - u.y), 0.); }
fn yeux(w: vec3f) -> vec3f {
    var c = vec3f(0.);
    for (var i = 0; i < 2; i++) {
        let o = V.oeils[i]; if o.w <= 0. { continue; }
        // Une fente couchée, un halo qui bave dans l'encre.
        let d = (w.xy - o.xy) / o.z; let e = length(vec2f(d.x, d.y * 1.9 + d.x * .25 * V.voix[i].w));
        c += V.voix[i].rgb * o.w * (5. * smoothstep(1.05, .75, e) + .55 * exp(-length(d) * .55) );
    }
    return c;
}
@fragment fn eclairer(e: Coin, @builtin(front_facing) devant: bool) -> @location(0) vec4f {
    let role = u32(M.plus.x);
    if V.mur_t.z > .5 && (e.w.y < .004 || role >= 2u) { discard; }
    var t = textureSample(couleurs, fine, e.uv) * M.couleur;
    if t.a < M.forces.w { discard; }
    let me = textureSample(mesures, fine, e.uv).rgb;
    let v = normalize(V.oeil.xyz - e.w);
    let g = normalize(e.n) * select(-1., 1., dot(e.n, v) > 0.);
    var n = relief_n(g, e.w, e.uv);
    var rug = clamp(me.g * M.forces.x, .04, 1.); let metal = me.b * M.forces.y; var albedo = t.rgb;
    var eau = 0.;
    if role == 2u {
        let u = (e.w.xz - V.sol_r.xy) / (V.sol_r.zw - V.sol_r.xy);
        let f = textureSample(flaques, fine, u);
        eau = f.r * V.eau.w; rug = mix(rug * mix(.55, 1., f.g), .05, eau);
        albedo *= mix(.72, .42, eau); n = normalize(mix(n, vec3f(0., 1., 0.), eau * .92));
    }
    // Lumière cuite : carte, sommets, ou à défaut un ciel simple.
    var cuit = e.lum + textureSampleLevel(cuite, lineaire, e.uv1, 0.).rgb * M.plus.y;
    cuit += V.ciel.rgb * (.55 + .45 * n.y) * V.ciel.w * step(max(cuit.r, max(cuit.g, cuit.b)), 1e-5) * step(M.plus.y, .5);
    let f0 = mix(vec3f(.04), albedo, metal); let diffus = albedo * (1. - metal);
    var c = diffus * cuit * me.r;
    // Lampe de chantier.
    let dl = V.lampe.xyz - e.w; let r2 = dot(dl, dl); let l = dl * inverseSqrt(r2);
    // Le projecteur a un coeur : la lumière tombe vers les bords.
    let axe = normalize(vec3f(dl.x * .8, dl.y * .9 + .9, dl.z));
    var jour = V.lampe.w / (r2 + 1.) * smoothstep(-.12, .06, l.z + .35) * mix(.10, 1.25, smoothstep(.62, .99, abs(axe.z)));
    if role == 1u {
        let d = lire_encre(e.w); let k = min(d.x, d.y);
        // L'encre : pleine dedans, une pénombre qui boit la lumière juste autour.
        jour *= mix(.0, 1., smoothstep(-.012, .012, k)) * (1. - .45 * exp(-max(k, 0.) / .16));
        c *= mix(.10, 1., smoothstep(-.02, .10, k));
    } else { jour *= ombre_lampe(e.w, g); }
    c += (diffus * max(dot(n, l), 0.) / 3.14159 + eclat(n, v, l, rug, f0)) * jour * V.lampe_c.rgb;
    // Phare : un cône blanc qui balaie.
    if V.phare_c.w > 0. {
        let dp = V.phare.xyz - e.w; let lp = normalize(dp); let cone = smoothstep(V.phare.w, mix(V.phare.w, 1., .35), dot(-lp, V.phare_d.xyz));
        c += (diffus * max(dot(n, lp), 0.) / 3.14159 + eclat(n, v, lp, rug, f0)) * cone * V.phare_c.rgb * V.phare_c.w;
    }
    // Lueur des coups.
    let dc = V.lieu.xyz - e.w; let rc = length(dc);
    c += (diffus * max(dot(n, dc / max(rc, 1e-4)), 0.) + f0 * .4 * eau) * V.teinte.rgb * V.lieu.w * 2.2 / (1. + rc * rc * .55);
    // Reflets du lieu, éteints là où la lumière cuite dit qu'il fait sombre.
    let q = reflect(-v, n); let fr = f0 + (max(vec3f(1. - rug), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.);
    var ciel = panorama(q, rug) * clamp(dot(cuit, vec3f(.4)) * 2. + .15, 0., 1.);
    if role == 2u {
        let o = n.xz * vec2f(.05, .09) * mix(1.6, .5, eau); let u = e.pos.xy * V.ecran.zw + vec2f(o.x, -abs(o.y) * .4);
        // Plus le sol est rugueux, plus le reflet s'étire vers le bas.
        var m = vec3f(0.); let flou = mix(.05, .004, eau);
        for (var i = 0; i < 6; i++) { m += textureSampleLevel(miroir, lineaire, u + vec2f(0., (f32(i) - 2.) * flou * .5) + (vec2f(h2(e.pos.xy + f32(i)), h2(e.pos.yx - f32(i))) - .5) * flou * .5, 0.).rgb; }
        ciel = m / 6.;
        c += ciel * (mix(.10, .16, eau) + .84 * pow(1. - max(dot(n, v), 0.), 4.)) * mix(1. - rug, 1., eau) * V.eau.z;
    } else { c += ciel * fr * me.r; }
    var em = textureSample(emissions, fine, e.uv).rgb * M.emission.rgb;
    c += em;
    if role == 1u { c += yeux(e.w); }
    // Pieds posés : une ombre serrée là où ils touchent.
    if role >= 2u {
        var ct = 1.;
        for (var i = 0; i < 8; i++) { let d = (e.w.xz - V.pieds[i].xz) * vec2f(1., 1.4); ct *= 1. - .8 * exp(-dot(d, d) / .012) * clamp(1. - V.pieds[i].y * 5., 0., 1.); }
        c *= mix(.12, 1., ct);
    }
    return vec4f(brume(c, e.w), select(1., t.a, M.plus.z > .5));
}

// Ce qu'on voit là où il n'y a rien : le panorama.
struct Ciel { @builtin(position) pos: vec4f, @location(0) u: vec2f }
@vertex fn ciel(@builtin(vertex_index) i: u32) -> Ciel {
    let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.);
    return Ciel(vec4f(q, 1., 1.), q);
}
@fragment fn voir(e: Ciel) -> @location(0) vec4f {
    let d = transpose(mat3x3f(V.vue[0].xyz, V.vue[1].xyz, V.vue[2].xyz)) * normalize(vec3f(e.u.x / V.proj[0][0], e.u.y / V.proj[1][1], -1.));
    return vec4f(mix(panorama(d, 0.), V.brume.rgb, .35), 1.);
}
