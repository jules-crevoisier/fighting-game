// Déforme la peau une seule fois par image : toutes les passes relisent le même résultat.
struct Sommet { x: f32, y: f32, z: f32, n: u32, l: u32, r: u32, os: u32, p0: u32, p1: u32, v: f32 }
struct Peau { x: f32, y: f32, z: f32, n: u32, l: u32, r: u32 }
@group(0) @binding(0) var<storage, read> entree: array<Sommet>;
@group(0) @binding(1) var<storage, read> os: array<mat3x4f>;
@group(0) @binding(2) var<storage, read_write> sortie: array<Peau>;
fn direction(u: u32) -> vec3f {
    let e = unpack2x16snorm(u);
    var v = vec3f(e, 1. - abs(e.x) - abs(e.y));
    let t = max(-v.z, 0.);
    return normalize(vec3f(v.x + select(t, -t, v.x >= 0.), v.y + select(t, -t, v.y >= 0.), v.z));
}
fn ranger(v0: vec3f) -> u32 {
    let v = v0 / max(abs(v0.x) + abs(v0.y) + abs(v0.z), 1e-9);
    if v.z >= 0. { return pack2x16snorm(v.xy); }
    return pack2x16snorm((1. - abs(v.yx)) * vec2f(select(-1., 1., v.x >= 0.), select(-1., 1., v.y >= 0.)));
}
@compute @workgroup_size(64) fn deformer(@builtin(global_invocation_id) id: vec3u) {
    let i = id.x;
    if i >= arrayLength(&entree) { return; }
    let s = entree[i];
    let a = unpack2x16unorm(s.p0);
    let b = unpack2x16unorm(s.p1);
    // Lignes des matrices : trois produits par vecteur.
    let m = os[s.os & 255u] * a.x + os[s.os >> 8u & 255u] * a.y + os[s.os >> 16u & 255u] * b.x + os[s.os >> 24u] * b.y;
    let p = vec4f(s.x, s.y, s.z, 1.) * m;
    sortie[i] = Peau(p.x, p.y, p.z, ranger(vec4f(direction(s.n), 0.) * m), ranger(vec4f(direction(s.l), 0.) * m), ranger(vec4f(direction(s.r), 0.) * m));
}
