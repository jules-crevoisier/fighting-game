// Barres, portraits et lettres. Une seule façon de dessiner, tout part en un appel.
struct Forme { c: vec4f, axes: vec4f, uv: vec4f, haut: vec4f, bas: vec4f, trait_: vec4f, reste: vec4f }
@group(0) @binding(0) var<uniform> ecran: vec4f;
@group(0) @binding(1) var<storage, read> formes: array<Forme>;
@group(0) @binding(2) var lettres: texture_2d<f32>;
@group(0) @binding(3) var lineaire: sampler;
struct Point { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) u: vec2f, @location(2) @interpolate(flat) i: u32 }
@vertex fn sommet(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Point {
    let u = vec2f(f32(v & 1u), f32(v >> 1u)); let f = &formes[i]; let c = u * 2. - 1.;
    let p = (*f).c.xy + (*f).axes.xy * c.x + (*f).axes.zw * c.y;
    return Point(vec4f(p.x / ecran.x * 2. - 1., 1. - p.y / ecran.y * 2., 0., 1.), mix((*f).uv.xy, (*f).uv.zw, u), u, i);
}
@fragment fn peindre(p: Point) -> @location(0) vec4f {
    let f = &formes[p.i];
    let d = textureSample(lettres, lineaire, p.uv).r;
    // Deux aplats, séparés à la hauteur donnée.
    let plein = select((*f).bas, (*f).haut, p.u.y < (*f).reste.x);
    if (*f).reste.y < .5 { return plein; }
    // Lettre : la distance au bord donne l'intérieur, le contour et un bord toujours net.
    let a = max(fwidth(d) * .7, 1e-4);
    let dedans = smoothstep(.5 - a, .5 + a, d);
    let e = (*f).reste.z;
    let autour = smoothstep(.5 - e - a, .5 - e + a, d) * (*f).trait_.a * select(0., 1., e > 0.);
    let o = mix((*f).trait_.rgb, plein.rgb, dedans);
    return vec4f(o, max(dedans * plein.a, autour) * (*f).reste.w);
}
