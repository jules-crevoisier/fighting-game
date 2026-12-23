// L'ombre-bête : la silhouette du combattant et celle de sa bête deviennent deux distances, mêlées en une seule encre.
struct Place { mur: vec4f, lampe: vec4f, qui: vec4f }  // mur : x0, y0, largeur, hauteur ; lampe : place, z du mur ; qui : numéro
@group(0) @binding(0) var<uniform> P: Place;
struct Sortie { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) c: vec4f }
fn mur(p: vec2f, c: vec4f) -> Sortie { return Sortie(vec4f((p - P.mur.xy) / P.mur.zw * 2. - 1., 0., 1.), c); }
@vertex fn homme(@location(0) p: vec3f) -> Sortie {
    let z = min(p.z, P.lampe.z - .4);
    let q = P.lampe.xy + (p.xy - P.lampe.xy) * (P.lampe.z - P.lampe.w) / (P.lampe.z - z);
    return mur(q, select(vec4f(0., 1., 0., 0.), vec4f(1., 0., 0., 0.), P.qui.x < .5));
}
@vertex fn bete(@location(0) p: vec2f) -> Sortie { return mur(p, select(vec4f(0., 0., 0., 1.), vec4f(0., 0., 1., 0.), P.qui.x < .5)); }
@fragment fn encre(s: Sortie) -> @location(0) vec4f { return s.c; }
