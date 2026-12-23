// Une arène en volume : lumière cuite, lampe de chantier et phare en direct, encre des ombres vivantes, sol en miroir, brume.
struct Matiere { couleur: vec4f, emission: vec4f, forces: vec4f, plus: vec4f, boucle: vec4f, danse: vec4f } // forces : rugosité, métal, relief, découpe ; plus : rôle, carte de lumière, transparente, sans cuisson ; boucle : images du calme et de la joie ; danse : ampleur
@group(1) @binding(0) var couleurs: texture_2d<f32>;
@group(1) @binding(1) var reliefs: texture_2d<f32>;
@group(1) @binding(2) var mesures: texture_2d<f32>;
@group(1) @binding(3) var emissions: texture_2d<f32>;
@group(1) @binding(4) var cuite: texture_2d<f32>;
@group(1) @binding(5) var fine: sampler;
@group(1) @binding(6) var<uniform> M: Matiere;
@group(1) @binding(7) var danse: texture_2d<f32>;
struct Place { m: mat3x4f, plus: vec4f } // plus : décalage de l'animation
@group(2) @binding(0) var<storage, read> places: array<Place>;
@group(2) @binding(1) var sonde: texture_2d<f32>;
@group(2) @binding(2) var flaques: texture_2d<f32>;
@group(2) @binding(3) var encre: texture_2d<f32>;
@group(2) @binding(4) var miroir: texture_2d<f32>;

struct Coin { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv1: vec2f, @location(4) lum: vec3f, @location(5) teinte: vec3f }
fn partage(v: u32) -> vec3f { return vec3f(vec3u(v & 511u, (v >> 9u) & 511u, (v >> 18u) & 511u)) * exp2(f32(v >> 27u) - 24.); }
fn pas_de_danse(s: i32, image: f32) -> vec3f {
    let h = f32(textureDimensions(danse).y) - 1.; let a = clamp(image, 0., h); let i = i32(a);
    return mix(textureLoad(danse, vec2i(s, i), 0).xyz, textureLoad(danse, vec2i(s, min(i + 1, i32(h))), 0).xyz, fract(a)) * 2. - 1.;
}
// Un spectateur tourne sur sa boucle calme ; au coup lourd il se lève, chacun avec son retard.
fn danser(s: i32, retard: f32) -> vec3f {
    let b = M.boucle; let t = V.mur_t.y * 30. + retard; let n = max(b.y - b.x, 1.);
    var p = pas_de_danse(s, b.x + modulo(t, n - 1.));
    let j = (V.mur_t.y - V.foule.x) * 30. - modulo(retard, 13.); let m = b.w - b.z - 1.;
    let c = (V.mur_t.y - V.foule.z) * 30. - modulo(retard, 5.); let mc = M.danse.z - M.danse.y - 1.;
    if c > 0. && c < mc { p = mix(p, pas_de_danse(s, M.danse.y + c), smoothstep(0., 4., c) * smoothstep(mc, mc - 10., c)); }
    if j > 0. && j < m { p = mix(p, pas_de_danse(s, b.z + j), smoothstep(0., 5., j) * smoothstep(m, m - 12., j)); }
    return p * M.danse.x;
}
// Le premier plan se tient aux bords de l'image, à deux mètres et demi de l'objectif. Il glisse quand la caméra bouge, s'écarte devant
// un combattant qui vient à ce bord, et sort tout à fait quand on serre sur un visage.
fn au_cadre(p: vec3f) -> vec4f {
    let s = sign(p.x); let loin = 2.6; let haut = loin / V.proj[1][1]; let demi = loin / V.proj[0][0]; let t = V.mur_t.y;
    var bord = -.2;
    for (var i = 0; i < 8; i++) { if V.pieds[i].y < 5. { let q = V.vp * vec4f(V.pieds[i].xyz, 1.); bord = max(bord, s * q.x / q.w); } }
    let serre = smoothstep(2.9, 2.3, 2. * V.oeil.z / V.proj[1][1]);
    var x = abs(p.x) - 9.94 + .75 * smoothstep(.62, .92, bord) + .9 * serre - s * .035 * V.oeil.x;
    x += (sin(t * .55 + s) * .012 + sin(t * 1.27 + s * 2.) * .005) * p.y * p.y;
    return V.proj * vec4f(s * (demi + x * haut), (1. + p.y) * haut, -loin, 1.);
}
@vertex fn batir(@builtin(instance_index) i: u32, @location(0) p: vec3f, @location(1) n: vec2f, @location(2) uv: vec2f, @location(3) uv1: vec2f, @location(4) plus: vec4f, @location(5) lum: u32) -> Coin {
    let m = places[i].m; var q = p;
    if M.danse.x > 0. { q += danser(i32(round(uv1.x * 65535.)), places[i].plus.x); }
    var w = vec4f(q, 1.) * m; let t = V.mur_t.y;
    if u32(M.plus.x) == 8u { return Coin(select(au_cadre(w), vec4f(2., 2., 2., 1.), V.mur_t.z > .5), w, vec3f(0., 0., 1.), uv, uv1, vec3f(0.), vec3f(sign(w.x), 0., 0.)); }
    if u32(M.plus.x) == 3u { w = vec3f(mix(V.sol_r.x, V.sol_r.z, p.x), V.eau.x, mix(V.sol_r.y, V.sol_r.w, p.z)); }
    // Le public recule d'un pas quand la porte lâche, chacun à son rythme.
    if M.danse.x > 0. && V.rompt.y > 0. { let k = V.rompt.y - places[i].plus.x * .004; w.z -= .34 * smoothstep(0., .22, k) * smoothstep(2.6, 1.4, k); }
    // La tôle qui s'abat écrase ce qui traînait dessous : l'eau l'emporte à l'instant où elle le couvre.
    if u32(M.plus.x) == 7u && V.rompt.y > 0. { let x = w.x * V.rompt.x; w.y -= 1.6 * smoothstep(V.panneau.z - .22, V.panneau.z, V.rompt.y) * f32(x > 1.05 && x < 3.45 && w.z < -3.2); }
    // Le vent : deux ondes lentes qui traversent la place.
    w += plus.x * vec3f(sin(t * 1.3 + w.x * .9 + w.y * .7) * .6 + sin(t * 2.9 + w.x * 2.3) * .25, 0., cos(t * 1.1 + w.x * .7) * .5) * .09;
    return Coin(V.vp * vec4f(w, 1.), w, vec4f(direction(n), 0.) * m, uv, uv1, partage(lum), plus.yzw);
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
// Qui reçoit la bête : tout le fond, puis les murs de côté jusqu'à l'aplomb des combattants, pour qu'elle reste entière au bord du terrain.
// La barque (7), posée devant le mur, cache la bête au lieu de la recevoir à moitié.
fn recoit(w: vec3f, role: u32) -> bool { return role != 7u && (w.z < -4.2 || (role == 0u && abs(w.x) > 4.2 && w.z < 1.)); }
// Là où le rayon de la lampe qui passe par w touche le mur : l'encre se pose aussi sur ce qui est devant lui.
// Quand le phare passe, les ombres fuient à l'opposé du faisceau et s'étirent : leurs pieds tiennent, leur tête part.
fn au_mur(w: vec3f) -> vec3f {
    var p = V.lampe.xy + (w.xy - V.lampe.xy) * (V.lampe.z - V.mur_t.x) / max(V.lampe.z - w.z, .5);
    p.x -= .42 * clamp(p.y, 0., 4.) * tanh((p.x - V.phare_d.w) / 3.) * exp(-pow((p.x - V.phare_d.w) / 9., 2.)) * smoothstep(420., 820., V.phare_c.w);
    return vec3f(p, w.z);
}
fn lire_encre(w: vec3f) -> vec4f { let u = (w.xy - V.mur.xy) / V.mur.zw; if any(u < vec2f(0.)) || any(u > vec2f(1.)) { return vec4f(4.); } return textureSampleLevel(encre, lineaire, vec2f(u.x, 1. - u.y), 0.); }
// Où était ce point du panneau avant que la porte lâche.
fn avant_rupture(e: Coin) -> vec2f { return vec2f((e.uv.x * 2. - 1.) * V.panneau.x, (1. - e.uv.y) * V.panneau.y); }
// L'encre reçue ici. Quand la porte lâche, l'ombre du perdant reste collée à la tôle et se déchire avec elle ; celle du gagnant ne bouge pas.
fn encre_ici(e: Coin, role: u32) -> vec4f {
    var d = lire_encre(au_mur(e.w));
    if role == 1u && V.rompt.y > 0. {
        let t = lire_encre(au_mur(vec3f(avant_rupture(e), V.mur_t.x)));
        if V.rompt.z < .5 { d.x = t.x; } else { d.y = t.y; }
    }
    return d;
}
fn yeux(w: vec3f, d_autre: vec2f) -> vec3f {
    var c = vec3f(0.);
    for (var i = 0; i < 2; i++) {
        let o = V.oeils[i]; if o.w <= 0. { continue; }
        // Une fente taillée à angles vifs, penchée vers la proie, et un halo qui bave dans l'encre.
        let d = (w.xy - o.xy) / o.z; let f = abs(d.y + d.x * .28 * V.voix[i].w); let e = max(abs(d.x) * .62 + f * 1.75, f * 2.6);
        if d_autre[1 - i] < 0. && i32(V.eau_c.w) != i { continue; }
        c += V.voix[i].rgb * o.w * mix(1.6, 1.0, step(.5, V.voix[i].r)) * smoothstep(1.03, .93, e) + V.voix[i].rgb * mix(vec3f(1.), vec3f(1.25, .50, .25), step(.5, V.voix[i].r)) * o.w * .20 * exp(-length(d) * 1.25);
    }
    return c;
}
const PI: f32 = 3.14159265;
// La nuit : le lieu entier passe en bleu profond, seuls les lampions et les coups restent chauds.
fn nuit(c: vec3f, k: f32) -> vec3f { let l = dot(c, vec3f(.3, .6, .1)); let q = mix(vec3f(.03, .13, .52), vec3f(.13, .50, 1.05), smoothstep(.02, .8, l)); return mix(c, q * l * .85, k); }
// La bête : une lumière vivante sous une peau d'encre. Bord brûlant, muscles qui coulent le long du corps, coeur sombre.
fn fente(p: vec2f, a: vec2f, b: vec2f, l: f32) -> f32 { let d = b - a; let u = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0., 1.); return length(p - a - d * u) - l * u; }
fn lueur_bete(w: vec2f, p: vec2f, d: f32, g: vec2f, i: u32) -> vec3f {
    let v = V.voix[i].rgb; let t = V.mur_t.y; let fonce = v * v * vec3f(.55, .55, .75) * .55;
    if d >= 0. { return v * (.42 * exp(-d / .07) + .20 * exp(-d / .45)); }
    let k = -d; let fil = vec2f(-g.y, g.x);
    // Traits de pinceau couchés le long du corps : un grain étiré dans son sens, qui coule lentement.
    var trait_ = 0.;
    for (var j = -3; j <= 3; j++) { let q = (p + fil * f32(j) * .062) * 11. + vec2f(t * .9, k * 5. - t * .35); trait_ += br(q); }
    trait_ = clamp((trait_ / 7. - .5) * 2.1 + .5, 0., 1.);
    let bord = exp(-k / .022); let chair = smoothstep(.34, .02, k);
    var c = fonce * .55 + v * chair * .28;
    c += v * smoothstep(.55, .63, trait_) * mix(.16, .75, chair);
    c = mix(c, c * .25, smoothstep(.45, .36, trait_) * .8);
    c += mix(v, vec3f(1.), .5) * bord * 1.5;
    // Fentes du front, des babines et de la narine : elles s'effilent aux deux bouts.
    if V.oeils[i].w > 0. && length(w - V.oeils[i].xy) < 2.2 {
        var f = 9.;
        for (var j = i * 20u; j < i * 20u + 20u; j += 2u) {
            let a = V.plis[j]; let b = V.plis[j + 1u]; if b.z <= 0. { break; }
            f = min(f, min(fente(w, a.xy, b.xy, b.z), fente(w, a.zw, b.xy, b.z)));
        }
        c *= mix(1., mix(.10, 1., smoothstep(-.004, .008, f)), smoothstep(.5, 1., V.oeils[i].w));
    }
    return c;
}
// Vagues courtes de l'eau peu profonde, et ronds autour des pieds.
fn vagues(p: vec2f) -> vec2f {
    let t = V.mur_t.y; var g = vec2f(0.);
    for (var i = 0; i < 4; i++) {
        let a = f32(i) * 1.9 + .4; let d = vec2f(cos(a), sin(a)); let k = 5. + f32(i) * 6.3;
        g += d * cos(dot(p, d) * k + t * sqrt(k) * 1.5 + br(p * 1.3 + f32(i)) * 5.) * .013;
    }
    for (var i = 0; i < 8; i++) {
        let d = p - V.pieds[i].xz; let r = length(d) + 1e-3;
        g += d / r * sin(r * 34. - t * 11.) * exp(-r * 4.5) * .10 * clamp(1. - V.pieds[i].y * 4., 0., 1.);
    }
    return g;
}
// La vague partie de la tôle abattue : pente de l'eau, puis part d'écume sur sa crête.
fn grande_vague(p: vec2f) -> vec3f {
    let age = V.rompt.y - V.panneau.z; if age <= 0. { return vec3f(0.); }
    let d = p - vec2f(V.rompt.x * V.panneau.x * .5, -3.6); let r = length(d) + 1e-3; let x = r - age * V.panneau.w; let force = exp(-r * .10);
    let crete = exp(-x * x * 9.); let suite = step(x, 0.) * exp(x * 1.1) * sin(x * 8.);
    let bruit = br(p * 3.1 + V.mur_t.y * .4) * .3 + br(p * 9.3 - V.mur_t.y * .7) * .35 + br(p * 23. + V.mur_t.y) * .35;
    let ecume = smoothstep(.44, .56, bruit) * (smoothstep(-.9, -.05, x) * smoothstep(.16, .02, x) + .5 * exp(min(x, 0.) * .8) * step(x, 0.) * exp(-age * .5));
    return vec3f(d / r * (-x * 5. * crete + suite * .45) * .55 * force, ecume * force);
}
fn reflet_du_sol(e: Coin, n: vec3f, flou: f32) -> vec3f {
    let u = e.pos.xy * V.ecran.zw + n.xz * vec2f(.35, .5) * min(1., 6. / e.pos.w); var m = vec3f(0.);
    // Plus la surface est rugueuse, plus le reflet s'étire vers le bas.
    for (var i = 0; i < 6; i++) {
        let g = vec2f(h2(e.pos.xy + f32(i)), h2(e.pos.yx - f32(i))) - .5;
        m += textureSampleLevel(miroir, lineaire, clamp(u + vec2f(g.x * flou * .4, (f32(i) - 2.5 + g.y) * flou * .45), vec2f(.002), vec2f(.998)), 0.).rgb;
    }
    return m / 6.;
}
@fragment fn eclairer(e: Coin) -> @location(0) vec4f {
    let role = u32(M.plus.x);
    if V.mur_t.z > .5 && (e.w.y < V.eau.x + .004 || role == 2u || role == 3u) { discard; }
    if role == 8u {
        // Presque noir, un fil de lune sur les arêtes. Au SHIFT, de l'encre.
        let t = textureSample(couleurs, fine, e.uv); if t.a < .004 { discard; }
        let l = dot(t.rgb, vec3f(.3, .6, .1)); let c = mix(vec3f(.0022, .0050, .0125), vec3f(.075, .150, .330), smoothstep(.004, .11, l));
        return vec4f(select(c, vec3f(.0033, .0052, .0080), V.shift.w > 0.), t.a);
    }
    let v = normalize(V.oeil.xyz - e.w);
    // SHIFT : le lieu n'est plus qu'une affiche. La porte est d'os, tout le reste est d'encre, seule la bête s'y découpe.
    if V.shift.w > 0. {
        if role == 6u || (role == 7u && M.plus.z > .5) { discard; }
        let encre = vec3f(.0033, .0052, .0080); let os = vec3f(.939, .905, .838); var c = encre;
        if role == 1u {
            let d = encre_ici(e, role); let k = min(d.x, d.y); let a = fwidth(k) + 1e-4;
            c = mix(encre, os, smoothstep(-a, a, k) * smoothstep(.10, .14, e.w.y));
            let o = yeux(vec3f(au_mur(e.w).xy, e.w.z), d.xy); c = mix(c, V.shift.rgb, step(.5, max(o.r, max(o.g, o.b))));
        } else if role == 2u || role == 3u {
            let f = textureSampleLevel(flaques, fine, (e.w.xz - V.sol_r.xy) / (V.sol_r.zw - V.sol_r.xy), 0.).r;
            let m = textureSampleLevel(miroir, lineaire, e.pos.xy * V.ecran.zw, 0.).rgb; c = mix(encre, m, smoothstep(.45, .55, f) * .9);
        }
        return vec4f(c, 1.);
    }
    if role == 3u {
        // L'eau qui revient : fine, elle suit les creux de la dalle ; ses vagues tremblent sous les pieds.
        let fl = textureSampleLevel(flaques, fine, (e.w.xz - V.sol_r.xy) / (V.sol_r.zw - V.sol_r.xy), 0.).r;
        let fond = V.eau.x + (fl - .62) * .05; if fond <= 0. { discard; }
        let grande = grande_vague(e.w.xz); let g0 = vagues(e.w.xz) * smoothstep(0., .08, fond); let g = g0 + grande.xy; let n = normalize(vec3f(-g.x, 1., -g.y));
        let n0 = normalize(vec3f(-g0.x, 1., -g0.y));  // le flanc de la grande vague ne doit pas renvoyer les lampes en une nappe brûlée
        let fr = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.); let bu = (1. - exp(-fond * 9. / max(v.y, .12))) * .85;
        let l = normalize(V.lampe.xyz - e.w);
        var r = reflet_du_sol(e, n, .004) * V.eau.z + eclat(n0, v, l, .09, vec3f(.02)) / max(fr, .05) * PI * projecteur(e.w) * ombre_lampe(e.w, vec3f(0., 1., 0.));
        for (var i = 0u; i < 4u; i++) { if V.lampes[i * 2u + 1u].w > 0. { let a = appoint(i, e.w); r += eclat(n0, v, a.l, .12, vec3f(.02)) / max(fr, .05) * PI * a.c; } }
        // Sombre sous les combattants, claire vers la porte : les jambes se détachent.
        let corps = V.eau_c.rgb * (.4 + projecteur(e.w) * .25) * mix(.40, 1., smoothstep(-1.5, -6., e.w.z));
        let a = fr + (1. - fr) * bu;
        let ecume = vec3f(.80, .84, .76) * min(dot(projecteur(e.w) * .22 + panorama(vec3f(0., 1., 0.), 1.) * .6, vec3f(.2, .7, .1)), .45);
        return vec4f(brume(mix((r * fr + corps * (1. - fr) * bu) / a, ecume, grande.z), e.w), max(a, grande.z) * smoothstep(0., .006, fond));
    }
    if role == 1u && V.rompt.y > 0. {
        // La tôle s'arrache le long d'une couture, en dents.
        var r = avant_rupture(e); r.x -= V.rompt.x * V.panneau.x / 3.; let dent = abs(fract(r.y * 1.7 + br(vec2f(r.y * 2.1, 3.)) * 1.4) - .5);
        if r.x * V.rompt.x > -.05 && r.x * V.rompt.x < .06 + .34 * dent { discard; }
    }
    let image = textureSample(couleurs, fine, e.uv); let t = vec4f(image.rgb * M.couleur.rgb * e.teinte, image.a * M.couleur.a);
    if t.a < M.forces.w { discard; }
    let me = textureSample(mesures, fine, e.uv).rgb; let em = textureSample(emissions, fine, e.uv).rgb * M.emission.rgb;
    if role == 4u { return vec4f(brume(em, e.w), 1.); }
    if role == 6u {
        // Eau sous pression : des mèches qui filent, déchirées sur les bords et de plus en plus blanches en tombant.
        var f = select(V.brume_h.y, V.brume_h.z, e.teinte.x > .5);
        // La brèche : une masse d'eau, d'un seul côté, qui arrive d'un coup puis coule sans faiblir.
        let breche = e.teinte.y > .5;
        if breche { f = 0.; if V.rompt.y > 0. && (e.teinte.z > .5) == (V.rompt.x > 0.) { f = 1.12 * (1. - e.teinte.x) * smoothstep(0., .30, V.rompt.y - (1. - e.uv.y) * .25); } }
        if f <= .01 { discard; }
        let u = e.uv; let t = V.mur_t.y; let large = select(select(9., 90., e.teinte.x > .5), 14., breche);
        let me1 = br(vec2f(u.x * large, u.y * 2.2 - t * 3.4)); let me2 = br(vec2f(u.x * large * 2.7 + 9., u.y * 5. - t * 5.1));
        let bord = smoothstep(0., .16, u.x) * smoothstep(1., .84, u.x); let m = me1 * .6 + me2 * .4;
        let a = smoothstep(1. - .72 * min(f, 1.2), 1.15 - .45 * min(f, 1.2), m + .16 * bord) * mix(bord, 1., f32(e.teinte.x > .5)) * select(smoothstep(1., .72, u.y), 1.15 * smoothstep(1., .94, u.y), breche) * mix(.55, .9, me2);
        if a <= .01 { discard; }
        // Le phare n'éclaire l'eau que dans son faisceau, et jamais jusqu'à la brûler.
        let dp = V.phare.xyz - e.w; let cone = smoothstep(V.phare.w, mix(V.phare.w, 1., .12), dot(-normalize(dp), V.phare_d.xyz));
        var jour = projecteur(e.w) * .30 + panorama(vec3f(0., 1., 0.), 1.) * .5 + V.phare_c.rgb * V.phare_c.w * .12 * cone / dot(dp, dp);
        jour /= 1. + max(jour.r, max(jour.g, jour.b)) * .6;
        // Dans la brèche, l'écume accroche la lampe par mèches : du blanc, puis du noir entre deux.
        if breche { return vec4f(brume(nuit(mix(vec3f(.05, .10, .10), vec3f(1.05, 1., .90), smoothstep(.35, .75, m)) * jour * 1.9, .85), e.w), a); }
        return vec4f(brume(nuit(mix(vec3f(.30, .42, .38), vec3f(.85, .88, .82), clamp(u.y + me2 * .4, 0., 1.)) * jour * 1.6, .9), e.w), a * .32 * smoothstep(0., .5, u.y));
    }
    var g = normalize(e.n) * select(-1., 1., dot(e.n, v) > 0.);
    let facette = normalize(cross(dpdx(e.w), dpdy(e.w)));
    // Un spectateur qui se lève n'a plus les normales de sa pose assise : là où elles mentent, on prend celle du triangle.
    if role == 5u { let k = facette * select(-1., 1., dot(facette, v) > 0.); g = normalize(mix(k, g, smoothstep(.55, .9, dot(k, g)))); }
    var n = relief_n(g, e.w, e.uv);
    var rug = clamp(me.g * M.forces.x, .05, 1.); let metal = me.b * M.forces.y; var albedo = t.rgb; var eau = 0.;
    if role == 2u {
        let f = textureSample(flaques, fine, (e.w.xz - V.sol_r.xy) / (V.sol_r.zw - V.sol_r.xy));
        eau = f.r; rug = mix(rug * mix(.55, 1., f.g), .05, eau);
        albedo *= mix(.80, .45, eau); n = normalize(mix(n, vec3f(0., 1., 0.), eau * .95));
    }
    // Lumière cuite : carte ou sommets ; ce qui n'en a pas prend celle du panorama.
    var cuit = e.lum + textureSampleLevel(cuite, lineaire, e.uv1, 0.).rgb * M.plus.y;
    if M.plus.w > .5 { cuit = panorama(n, 1.) + V.ciel.rgb * (.55 + .45 * n.y); }
    let f0 = mix(vec3f(.04), albedo, metal); let diffus = albedo * (1. - metal);
    var c = diffus * cuit * me.r;
    // Lampe de chantier, coupée par les corps et par l'encre des ombres vivantes.
    let l = normalize(V.lampe.xyz - e.w); var jour = projecteur(e.w);
    // Le regard va au centre de la porte : la lampe y brûle, les côtés s'éteignent.
    if role == 1u { jour *= 1. + .55 * exp(-e.w.x * e.w.x / 9. - pow(e.w.y - 1.7, 2.) / 3.5); }
    else { let loin = smoothstep(3.4, 6.2, abs(e.w.x)) * select(1., .25 + .75 * max(smoothstep(-1.5, 2., e.w.z), smoothstep(2.6, 3., e.w.y)), role == 0u || role == 7u); jour *= 1. - .62 * loin; c = mix(c, vec3f(dot(c, vec3f(.3, .6, .1))), .45 * loin) * (1. - .35 * loin); albedo = mix(albedo, vec3f(dot(albedo, vec3f(.3, .6, .1))), .45 * loin); }
    var encre_mur = 1.;
    if recoit(e.w, role) {
        // L'encre : pleine dedans, une pénombre qui boit la lumière juste autour. Elle s'éteint sur le public.
        let d = encre_ici(e, role); let k = min(d.x, d.y); let la = 1. - smoothstep(3.6, 5.2, e.w.y) * .75;
        jour *= mix(1., smoothstep(-.012, .012, k) * (1. - .45 * exp(-max(k, 0.) / .16)), la);
        c *= mix(1., mix(.04, 1., smoothstep(-.02, .10, k)), la);
        encre_mur = smoothstep(-.012, .05, k);
    } else if role != 5u { jour *= ombre_lampe(e.w, g); }
    c += (diffus * max(dot(n, l), 0.) + eclat(n, v, l, rug, f0) * PI * f32(role != 5u)) * jour;
    if role == 5u {
        // Le public : une masse sombre, détourée par les lampions.
        let ras = pow(1. - max(dot(n, v), 0.), 4.); c += vec3f(.10, .17, .16) * .010 * ras;
        for (var i = 0u; i < 4u; i++) { if V.lampes[i * 2u + 1u].w > 0. { let a = appoint(i, e.w); c += diffus * max(dot(n, a.l), 0.) * a.c * .21; } }
    }
    if V.phare_c.w > 0. {
        var ombre = 1.; if recoit(e.w, role) { let d = encre_ici(e, role); ombre = smoothstep(-.012, .012, min(d.x, d.y)); }
        let dp = V.phare.xyz - e.w; let lp = normalize(dp); let cone = smoothstep(V.phare.w, mix(V.phare.w, 1., .12), dot(-lp, V.phare_d.xyz));
        c += (diffus * max(dot(n, lp), 0.) + eclat(n, v, lp, rug, f0) * PI) * cone * ombre * V.phare_c.rgb * V.phare_c.w * .48 / dot(dp, dp);
    }
    // Lueur des coups.
    let dc = V.lieu.xyz - e.w; let rc = length(dc);
    c += (diffus * max(dot(n, dc / max(rc, 1e-4)), 0.) + f0 * .4 * eau) * V.teinte.rgb * V.lieu.w * select(2.2 / (1. + rc * rc * .55), encre_mur * 5. / (1. + rc * rc * .16), recoit(e.w, role) && role != 5u);
    // Reflets du lieu, éteints là où la lumière cuite dit qu'il fait sombre.
    let fr = f0 + (max(vec3f(1. - rug), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.);
    // Le miroir est déjà passé à la nuit : on l'ajoute après, pour que le rouge d'une bête s'y reflète rouge.
    var miroite = vec3f(0.);
    if role == 2u { miroite = reflet_du_sol(e, n * vec3f(.35, 1., .35), mix(.06, .004, eau)) * mix(fr * (1. - rug), vec3f(.05 + .9 * pow(1. - max(dot(n, v), 0.), 4.)), eau) * V.eau.z; }
    else { c += panorama(reflect(-v, n), rug) * clamp(dot(cuit, vec3f(.4)) * 2. + .15, 0., 1.) * fr * me.r; }
    c = nuit(c, select(select(.97, .92, role == 2u), .95, role == 1u || role == 5u)) * select(1., .95, role == 1u);
    // La dalle mouillée prend la nuit : plus claire que les murs, pour que les bottes s'y lisent.
    if role == 2u { c = c * 1.9 + vec3f(.004, .010, .024) * me.r + miroite * 1.4; }
    if role == 5u {
        // Le public vit : un ton plus clair que les murs, les lanternes posent un liseré chaud sur les têtes et les épaules.
        c = c * 1.5 + diffus * vec3f(.05, .09, .18);
        c += vec3f(1., .42, .11) * .21 * smoothstep(.25, .85, n.y) * pow(1. - max(dot(n, v), 0.), 3.) * smoothstep(.15, .6, me.r);
    }
    c += em;
    if role == 7u {
        // Posé devant une bête : sa lumière passe par derrière, elle détoure l'objet et lèche ce qu'il a de rond.
        let z = lire_encre(au_mur(e.w)).xy; let ras = pow(1. - max(dot(n, v), 0.), 2.5);
        for (var i = 0; i < 2; i++) { c += V.voix[i].rgb * (ras * .55 + diffus * (.22 * max(-n.z, 0.) + .10 * max(n.y, 0.)) + .003) * exp(-max(z[i], 0.) / .55) * smoothstep(-1., -4., e.w.z) * me.r; }
    }
    // L'air du port : plus c'est loin derrière la porte, plus la nuit bleue l'éclaircit. Les grues et les toits s'y découpent.
    if role != 4u && e.w.z < -11. { let k = 1. - exp((e.w.z + 11.) * .045); c = mix(c, vec3f(.012, .042, .135) * (2.3 - 1.5 * smoothstep(3., 15., e.w.y)), k * .85) + em * k * 1.2; }
    if recoit(e.w, role) {
        // Une lumière ne s'arrête pas au public : elle passe sur lui, un peu moins forte, et la bête reste entière au-dessus de la porte.
        let p = au_mur(e.w).xy; var z = encre_ici(e, role).xy; let dev = u32(V.eau_c.w); let arr = 1u - dev;
        let haut = (1. - smoothstep(3.6, 5.2, e.w.y) * .30) * select(1., .62, role == 5u); let dedans = min(z.x, z.y);
        // Le bord brûlant montrerait les marches de la carte d'encre : près de lui, quatre lectures les arrondissent, plus serrées autour
        // de la gueule pour garder les crocs.
        if min(abs(z.x), abs(z.y)) < .10 && V.rompt.y <= 0. {
            let gueule = min(length(p - V.oeils[0].xy), length(p - V.oeils[1].xy)); let t = mix(.35, .9, smoothstep(.7, 1.3, gueule)) * V.mur.zw / vec2f(textureDimensions(encre)); z = vec2f(0.);
            for (var i = 0; i < 4; i++) { z += lire_encre(vec3f(p + t * vec2f(f32(i & 1) * 2. - 1., f32(i >> 1u) * 2. - 1.), V.mur_t.x)).xy * .25; }
        }
        // Le sens du corps ne se lit que dans la bête : dehors, il n'y a que son halo.
        var gx = vec2f(1.); var gy = vec2f(0.);
        if dedans < 0. { gx = lire_encre(vec3f(p.x + .12, p.y, V.mur_t.x)).xy - z; gy = lire_encre(vec3f(p.x, p.y + .12, V.mur_t.x)).xy - z; }
        c *= mix(1., .12, step(dedans, 0.) * haut);
        // Celle qui attaque passe devant, entière : son bord brûlant la détache de l'autre.
        if z[dev] >= 0. { c += lueur_bete(p, p, z[arr], normalize(vec2f(gx[arr], gy[arr]) + 1e-4), arr) * haut * .75; }
        c += lueur_bete(p, p + 7., z[dev], normalize(vec2f(gx[dev], gy[dev]) + 1e-4), dev) * haut * .75;
        // Sa lueur monte sur les jambes de ceux qui sont assis au-dessus d'elle.
        if role == 5u { for (var i = 0; i < 2; i++) { c += V.voix[i].rgb * (diffus * 1.4 + .012) * exp(-max(z[i], 0.) / .75) * (.35 + .65 * max(-n.y * .6 + n.z * .5, 0.)) * smoothstep(5.4, 3.9, e.w.y); } }
        c += yeux(vec3f(p, e.w.z), z) * f32(role == 1u);
    }
    // Pieds posés : une ombre serrée là où ils touchent.
    if role == 2u {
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
    if V.shift.w > 0. { return vec4f(.0033, .0052, .0080, 1.); }
    let d = transpose(mat3x3f(V.vue[0].xyz, V.vue[1].xyz, V.vue[2].xyz)) * normalize(vec3f(e.u.x / V.proj[0][0], e.u.y / V.proj[1][1], -1.));
    return vec4f(nuit(mix(panorama(d, 0.), V.brume.rgb, .35), .85), 1.);
}
