// Partagé par tous les dessins. Les coordonnées d'écran montent vers le haut : (0,0) est en bas à gauche.
struct Vue {
    vp: mat4x4f,
    vue: mat4x4f,
    proj: mat4x4f,
    lumiere: mat4x4f,
    ecran: vec4f,        // largeur, hauteur, puis leurs inverses
    oeil: vec4f,
    dir: vec4f,          // vers la lumière, vu de la caméra ; w : taille de la carte d'ombre
    ambiance: vec4f,
    sol: vec4f,
    bord: vec4f,         // w : force
    traits: vec4f,       // contour, intérieur, largeur du bord, temps
    lieu: vec4f,         // lumière du coup ; w : force
    teinte: vec4f,
    voile: vec4f,        // part, plein, graine
    voile_c: vec4f,
    voile_d: vec4f,
    centre: vec4f,       // point du choc à l'écran, flou, lignes
    fin: vec4f,          // graine, libre, blanc, rapport largeur/hauteur
    encre: vec4f,
    fond: vec4f,         // z du plan le plus proche
    pieds: array<vec4f, 8>,
    // Arène en volume.
    mur: vec4f,          // carte d'encre sur le mur : x0, y0, largeur, hauteur
    mur_t: vec4f,        // z du mur, secondes, vu dans le miroir, arène en volume
    lampe: vec4f,        // place ; w : force
    lampe_c: vec4f,
    ciel: vec4f,         // lumière de ce qui n'est pas cuit ; w : force
    sol_r: vec4f,        // étendue de la carte d'eau
    eau: vec4f,          // niveau, libre, force du reflet, présence de la carte
    phare: vec4f,        // place ; w : cosinus du demi-angle
    phare_d: vec4f,
    phare_c: vec4f,      // w : force
    oeils: array<vec4f, 2>,   // sur le mur : x, y, rayon, éclat
    voix: array<vec4f, 2>,    // couleur du combattant ; w : sens
    brume: vec4f,        // couleur, part perdue par mètre
    brume_h: vec4f,      // hauteur
    image: vec4f,        // exposition, contraste, saturation
    image_o: vec4f,
    image_l: vec4f,
    shift: vec4f,        // couleur du combattant ; w : part de l'image en trois couleurs
    eau_c: vec4f,
    lampe_d: vec4f,      // où vise la lampe ; w : cosinus du bord de son cône
    lampes: array<vec4f, 8>,  // lampes d'appoint, deux par deux : place et portée, couleur x force
    foule: vec4f,        // dernière fois que le public s'est levé, en secondes ; y : part fondue du cône de la lampe
    rompt: vec4f,        // porte qui lâche : côté (-1 ou 1), âge en secondes (0 : elle tient), à qui est l'ombre déchirée
    panneau: vec4f,      // demi-largeur et hauteur du panneau qui reçoit les bêtes ; secondes avant que la tôle s'abatte, vitesse de la vague
    plis: array<vec4f, 40>,   // fentes sombres des têtes, vingt par bête, deux par deux : bouts, puis milieu et demi-largeur
}
@group(0) @binding(0) var<uniform> V: Vue;
@group(0) @binding(1) var prof: texture_depth_2d;
@group(0) @binding(2) var ombres: texture_depth_2d;
@group(0) @binding(3) var compare: sampler_comparison;
@group(0) @binding(4) var lineaire: sampler;

// 1 si rien n'est plus près que z (mètres devant la caméra) à cet endroit de l'écran.
fn libre(uv: vec2f, z: f32) -> f32 {
    return textureSampleCompareLevel(prof, compare, vec2f(uv.x, 1. - uv.y), (V.proj[3][2] - V.proj[2][2] * z) / z);
}
fn ecran_uv(p: vec4f) -> vec2f { return vec2f(p.x, V.ecran.y - p.y) * V.ecran.zw; }
fn ombre_a(c: vec3f, d: vec2f) -> f32 { return textureSampleCompareLevel(ombres, compare, c.xy + d, c.z); }
fn lieu_ombre(p: vec3f, n: vec3f) -> vec3f {
    let c = V.lumiere * vec4f(p + n * .012, 1.);
    return vec3f(c.x / c.w * .5 + .5, .5 - c.y / c.w * .5, c.z / c.w - .0006);
}
fn dehors(c: vec3f) -> bool { return any(c < vec3f(0.)) || any(c > vec3f(1.)); }
fn direction(e: vec2f) -> vec3f {
    var v = vec3f(e, 1. - abs(e.x) - abs(e.y));
    let t = max(-v.z, 0.);
    v = vec3f(v.x + select(t, -t, v.x >= 0.), v.y + select(t, -t, v.y >= 0.), v.z);
    return normalize(v);
}
// Lumière de la lampe de chantier sur une face tournée vers elle, sans les ombres.
fn projecteur(w: vec3f) -> vec3f {
    let d = w - V.lampe.xyz; let r2 = dot(d, d); let bord = V.lampe_d.w;
    return V.lampe_c.rgb * V.lampe.w / max(r2, .4) * smoothstep(bord, mix(bord, 1., V.foule.y), dot(d, V.lampe_d.xyz) * inverseSqrt(r2));
}
// Lampe d'appoint i : vers elle, et sa lumière.
struct Appoint { l: vec3f, c: vec3f }
fn appoint(i: u32, w: vec3f) -> Appoint {
    let a = V.lampes[i * 2u]; let d = a.xyz - w; let r = max(length(d), .1); let k = r / a.w; let f = max(1. - k * k * k * k, 0.);
    return Appoint(d / r, V.lampes[i * 2u + 1u].rgb * f * f / (r * r));
}
fn vue_n(n: vec3f) -> vec3f { return (V.vue * vec4f(n, 0.)).xyz; }
fn h1(n: f32) -> f32 { return fract(sin(n) * 43758.5453); }
fn h2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn br(p: vec2f) -> f32 {
    let i = floor(p);
    var f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2f(1., 0.)), f.x), mix(h2(i + vec2f(0., 1.)), h2(i + vec2f(1., 1.)), f.x), f.y);
}
fn fb(p: vec2f) -> f32 { return br(p) * .55 + br(p * 2.1 + 7.) * .3 + br(p * 4.3 + 3.) * .15; }
fn modulo(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
struct Plein { @builtin(position) p: vec4f, @location(0) u: vec2f }
@vertex fn plein(@builtin(vertex_index) i: u32) -> Plein {
    let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.);
    return Plein(vec4f(q, 0., 1.), q * .5 + .5);
}
fn brume(c: vec3f, w: vec3f) -> vec3f {
    let d = max(distance(w, V.oeil.xyz) - 6., 0.);
    let f = 1. - exp(-V.brume.w * d * exp(-max(w.y, 0.) / V.brume_h.x));
    return mix(c, V.brume.rgb, f);
}
