struct Carre { c: vec4f, x: vec4f, y: vec4f, e: array<vec4f, 4>, l: array<vec4f, 8> }
struct Trait { c: vec4f, x: vec4f, y: vec4f, couleur: vec4f }
@group(1) @binding(0) var<storage, read> carres: array<Carre>;
@group(1) @binding(1) var<storage, read> traits: array<Trait>;
@group(1) @binding(2) var<storage, read> rubans: array<vec4f>;

struct Point { @builtin(position) pos: vec4f, @location(0) u: vec2f, @location(1) @interpolate(flat) i: u32 }
@vertex fn carre(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Point {
    let u = vec2f(f32(v & 1u), f32(v >> 1u)) * 2. - 1.;
    let k = &carres[i];
    return Point(V.vp * vec4f((*k).c.xyz + (*k).x.xyz * u.x + (*k).y.xyz * u.y, 1.), u, i);
}
@vertex fn ruban(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Point {
    let p = rubans[u32(carres[i].y.w) + v];
    return Point(V.vp * vec4f(p.xyz, 1.), vec2f(p.w, f32(v & 1u)), i);
}
struct Etincelle { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) c: vec3f }
@vertex fn etincelle(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Etincelle {
    var q = array<vec2f, 4>(vec2f(-1., 0.), vec2f(-.1, -.5), vec2f(-.1, .5), vec2f(.35, 0.));
    let t = &traits[i];
    return Etincelle(V.vp * vec4f((*t).c.xyz + (*t).x.xyz * q[v].x + (*t).y.xyz * q[v].y, 1.), (*t).couleur.rgb);
}
@fragment fn gerbe(e: Etincelle) -> @location(0) vec4f { return vec4f(e.c, 1.); }

// Quelques lames effilées qui partent dans le sens du coup, puis s'amincissent en aiguilles et filent vers la pointe.
@fragment fn fourche(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let b = carres[p.i].e[0].rgb; let m = carres[p.i].e[1].rgb;
    var v = -9.; let f = pow(1. - t, 1.7); var bl = 0.;
    for (var i = 0; i < 8; i++) {
        let l = carres[p.i].l[i];
        if l.y <= 0. { continue; }
        let d = vec2f(cos(l.x), sin(l.x)); let s = dot(u, d); let c = abs(d.x * u.y - d.y * u.x); let a = l.y * t * t * .62; let q = (s - a) / (l.y - a);
        // Base ventrue, pointe longue ; la base remonte vers la pointe avec l'âge.
        let w = l.z * f * smoothstep(-.10, .16, q) * pow(max(0., 1. - q), 1.15);
        v = max(v, select(-9., w - c, q > -.1 && q < 1.));
        bl = max(bl, exp(-max(0., c - w) * 14.) * smoothstep(-.3, .2, q) * (1. - smoothstep(.5, 1.15, q)) * f);
    }
    // Noeud anguleux au point de contact, jamais rond.
    let et = abs(fract(atan2(u.y, u.x) * 1.114 + .2) - .5) * 2.;
    v = max(v, (.045 + .075 * et * et) * f * (1. - smoothstep(0., .5, t)) - length(u));
    let a = min(fwidth(v), .012) + 1e-4; let k = smoothstep(-a, a, v);
    var c = mix(b * 1.25, m * 1.25, smoothstep(.007 - a, .007 + a, v));
    c = mix(c, vec3f(1., .97, .70) * 1.25, smoothstep(.022 - a, .022 + a, v));
    return vec4f(mix(b * 1.3, c, k), max(k, bl * .30 * step(v, 0.)));
}
// Une mâchoire de profil, charnière en -1, couchée sur l'axe : x la chair, y les crocs, tournés vers le bas.
fn mandibule(p: vec2f, g: f32, d: f32) -> vec2f {
    let x = (p.x + 1.) / 1.85;
    // La chair : épaisse à la charnière, un creux, puis un mufle ; son dos est hérissé à coups de pinceau.
    let dos = (.30 + .13 * sin(x * 7.4 + .6 + d) - .13 * x) * smoothstep(-.03, .12, x) * smoothstep(1.04, .86, x) * (.72 + .40 * br(vec2f(p.x * 6. + g, g)) + .34 * br(vec2f(p.x * 23. - p.y * 9., g)));
    let chair = min(p.y + .015 + .075 * br(vec2f(p.x * 11. + g, 2.)), dos - p.y);
    // Les crocs : recourbés vers la gorge, deux grands devant, les autres inégaux.
    let q = p.x + (p.y * p.y) * .55; let n = (q + 1.) * 3.6 + d; let i = floor(n);
    let grand = select(select(.55, .95, h1(i * 1.7 + g) > .5), 1.55, abs(i - 5.) < .5);
    let long = .36 * grand * smoothstep(.10, .45, x); let f = (fract(n) - .5) / 3.6;
    let dent = select(-1., .125 * pow(max(0., 1. + p.y / max(long, .01)), .8) - abs(f) - .030 * br(vec2f(p.x * 34. + g, p.y * 26.)), p.y < .02 && p.y > -long && x > .1 && x < .97);
    return vec2f(chair, dent);
}
// Un croc d'os porte une ombre franche le long de son bord.
fn p_ombre(a: f32, b: f32) -> f32 { return .34 * (1. - smoothstep(.010, .030, max(a, b))); }
// La matière des bêtes : leur couleur en nappes sur un fond sombre, et un bord qui brûle. v : profondeur dans la forme.
fn chair_vive(q: vec2f, v: f32, c: vec3f) -> vec3f {
    let m = br(q * vec2f(3.2, 6.) + br(q * 2.3) * 2.);
    let f = mix(c * .07, c * .62, smoothstep(.42, .52, m) * smoothstep(.02, .07, v));
    return mix(mix(c, vec3f(1.), .45) * 1.35, mix(c * 1.15, f, smoothstep(.028, .045, v)), smoothstep(.008, .014, v));
}
// L'encre arrachée au mur : une langue large au départ, qui file s'effiler vers la victime, puis se rompt.
@fragment fn jet(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w; let e = carres[p.i].e;
    let x = u.x * .5 + .5; let tete = 1.; let fil = br(vec2f(x * 3. + g, u.y * 9.)); let gros = br(vec2f(x * 7. - t * 4., g));
    // Large sur la bête, étranglée au milieu, elle s'évase dans la mâchoire.
    var v = .34 + .50 * (2. * x - 1.) * (2. * x - 1.) - (1. - smoothstep(0., .10, x)) * .5 * fil - abs(u.y - .30 * sin(x * 3.1)) - .30 * fil - .10 * gros;
    v = min(v, (tete - x) * 3. + (fil - .5) * .5) - smoothstep(.35, 1., t) * (.30 + 1.2 * fil);
    let w = min(fwidth(v), .06) + 1e-4;
    return vec4f(chair_vive(vec2f(x * 2. + g, u.y), v, e[0].rgb), smoothstep(-w, w, v));
}
// La gueule d'encre claque sur la victime, puis l'encre s'effiloche et seules restent les entailles des crocs.
@fragment fn machoire(p: Point) -> @location(0) vec4f {
    let u = p.u * 1.225 - vec2f(.225, 0.); let t = carres[p.i].c.w; let g = carres[p.i].x.w; let ferme = carres[p.i].y.w; let e = carres[p.i].e;
    let a = mix(.66, .19, ferme * ferme) + smoothstep(.40, .80, t) * .20; let c = cos(a); let s = sin(a);
    let o = vec2f(-1., 0.); let q = u - o;
    let h = mandibule(vec2f(c * q.x + s * q.y, c * q.y - s * q.x) + o, g, 0.);
    let b = mandibule(vec2f(c * q.x - s * q.y, -c * q.y - s * q.x) + o, g + 17., .5);
    let ronge = smoothstep(.30, .72, t) * (.03 + .42 * br(u * vec2f(5., 11.) + g)); let grain = br(u * vec2f(19., 27.) + g);
    
    // Vers le mur, la nuque se déchire en longs fils.
    let nuque = select(-1., .40 * smoothstep(-1.46, -.92, u.x) - abs(u.y) - .42 * br(vec2f(u.x * 2.5 + g, u.y * 15.)) * (1. - smoothstep(-1.15, -.80, u.x)), u.x < -.72);
    let bout = smoothstep(.80, 1., u.x) * .10; let chair = max(max(h.x, b.x), nuque) - ronge - bout; let dent = max(h.y, b.y) - ronge * .6;
    let w = min(fwidth(chair), .02) + 1e-4; let z = min(fwidth(dent), .02) + 1e-4;
    // Des mâchoires de lumière : la couleur de la bête en traits couchés, un coeur sombre, un bord blanc brûlant et sa lueur autour.
    let vif = e[0].rgb; let trait_ = br(vec2f(u.x * 5. + g, u.y * 17.)) * .6 + br(vec2f(u.x * 11., u.y * 34. + g)) * .4;
    var lum = mix(vif * vif * .16, vif * .72, smoothstep(.50, .58, trait_)); lum = mix(lum, vif * .95, smoothstep(.05, .015, chair) * .5);
    lum = mix(lum, vec3f(1.3, 1.25, 1.15), exp(-max(chair, 0.) / .007));
    let halo = exp(min(chair, 0.) / .016) * .6 * (1. - smoothstep(.45, .85, t)) * smoothstep(1., .82, max(abs(p.u.x), abs(p.u.y)));
    var o4 = vec4f(mix(vif * 1.3, lum, smoothstep(-w, w, chair)), max(smoothstep(-w, w, chair), halo));
    let d = smoothstep(-z, z, dent) * (1. - smoothstep(-w, w, chair));
    o4 = vec4f(mix(o4.rgb, mix(vif * .9, mix(vec3f(1.02, .98, .90), vif * .55 + .12, step(.70, grain + p_ombre(h.y, b.y))), smoothstep(.007 - z, .007 + z, dent)), d), max(o4.a, d));
    // Les entailles : cinq griffures effilées en deux arcs, dans la couleur de la bête.
    let k = smoothstep(.28, .40, t) * (1. - smoothstep(.62, 1., t)); let n = (u.x + .55) * 4.; let f = (fract(n) - .5) / 4.;
    let l = (abs(u.y) - .20 + .10 * u.x * u.x) / (.13 + .07 * h1(floor(n) + g + sign(u.y)));
    let m = select(-1., .030 * k * (1. - l * l) - abs(f + (abs(u.y) - .2) * .35), abs(l) < 1. && u.x > -.55 && u.x < .70);
    let v = min(fwidth(m), .010) + 1e-4; let trace = smoothstep(-v, v, m) * step(.01, k) * (1. - o4.a);
    return vec4f(mix(o4.rgb, mix(e[0].rgb * 1.2, e[1].rgb * 1.4, smoothstep(.007, .013, m)), step(o4.a, .01) * step(.001, trace)), max(o4.a, trace));
}
// La trace d'un membre : une lame figée entre le chemin du poing et l'épaule, qui se défait.
@fragment fn croissant(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w; let e = carres[p.i].e;
    let s = br(vec2f(u.x * 3. + g, u.y * 16.)); let k = br(vec2f(u.x * 7. - g, u.y * 9. + g)); let y = u.y + (s - .5) * .22;
    var c = mix(e[0].rgb * 1.35, e[1].rgb * 1.25, smoothstep(.20, .24, y));
    c = mix(c, e[2].rgb, smoothstep(.46, .50, y));
    var o = mix(1., .62, smoothstep(.46, .5, y));
    let v = (1. - t * 1.35) - (1. - u.x) * .55 * t - k * t * .9 - (u.y * .6) * t;
    o *= smoothstep(0., .04, v) * (1. - smoothstep(.80, 1., y)) * smoothstep(0., .10, u.x);
    return vec4f(c, o);
}
// La poussière chassée au ras du sol, en longues lames.
@fragment fn biseau(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w;
    let x = u.x * .5 + .5; let y = u.y * .5 + .5; let e = 1. - pow(1. - min(1., t * 2.6), 3.);
    let q = br(vec2f(x * 7. + g, g)) * .55 + br(vec2f(x * 17., g * 2.)) * .45;
    let h = (.06 + .94 * (1. - x) * x * 2.2) * (.45 + .6 * q) * smoothstep(0., .12, x) * (1. - smoothstep(e - .10, e, x));
    let v = h * (1. - t * .75) - y - t * t * (.2 + .6 * br(u * 4. + g)); let w = fwidth(v) + 1e-4;
    if V.mur_t.w > .5 {
        // L'eau chassée par la semelle : des filets couchés, plus serrés près du pied.
        let grain = fb(vec2f(x * 26. - t * 5. + g, y * 7. + g)); let a = smoothstep(.50, .58, grain - t * .15 + v * .35) * smoothstep(0., .12, v);
        return vec4f(vec3f(.42, .47, .41), a * .45 * (1. - smoothstep(.5, 1., t)));
    }
    return vec4f(mix(carres[p.i].e[1].rgb, carres[p.i].e[0].rgb, smoothstep(.12, .16, v + (y - .3) * .25)), smoothstep(-w, w, v) * .85 * (1. - smoothstep(.6, 1., t)));
}
// Un anneau d'encre vu de biais. v : profondeur dans la forme ; quatre encres franches, le coeur déborde de lumière.
@fragment fn onde(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w; let w = carres[p.i].y.w; let e = carres[p.i].e;
    let a = atan2(u.y, u.x); let b = fb(vec2f(cos(a), sin(a)) * 3. + g); let k = w * (1. - t) * (.55 + .9 * b);
    var v = (k - abs(length(u) - (.95 - k))) / w * .9;
    v -= smoothstep(.45, 1., t) * (.2 + b) * .6;
    let f = min(fwidth(v), .08) + 1e-4;
    var c = mix(e[3].rgb, e[2].rgb * 1.25, smoothstep(.07 - f, .07 + f, v));
    c = mix(c, e[1].rgb * 1.6, smoothstep(.30 - f, .30 + f, v));
    c = mix(c, e[0].rgb * 2.4, smoothstep(.52 - f, .52 + f, v));
    return vec4f(c, smoothstep(0., f, v - .004));
}
// Poussière en trois tons, qui gonfle puis se troue.
@fragment fn bouffee(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w; let e = carres[p.i].e;
    let q = fb(u * 2.3 + g);
    let k = .86 - length(u) - (q - .5) * .75 - smoothstep(.25, 1., t) * (.25 + fb(u * 3.5 - g) * 1.3);
    let w = fwidth(k) + 1e-4; let l = dot(normalize(vec3f(u + vec2f(q - .5) * .9, .6)), normalize(vec3f(-.5, .75, .4)));
    var o = mix(e[2].rgb, e[1].rgb, smoothstep(.12, .16, l));
    o = mix(o, e[0].rgb, smoothstep(.62, .66, l));
    if V.mur_t.w > .5 {
        // Sur la dalle mouillée, c'est de l'eau qui part, pas de la poussière : une gerbe dense au coeur, qui s'égrène en gouttes.
        let d = 1. - length(u * vec2f(1., .92)); let grain = fb(vec2f(u.x * 10. + g, u.y * 4.5 - t * 3. - g));
        let a = smoothstep(0., .05, grain - .66 + d * .34 - t * .16) * smoothstep(0., .22, d);
        return vec4f(mix(vec3f(.10, .17, .15), vec3f(.62, .66, .58), smoothstep(.42, .62, grain)), a * .42);
    }
    return vec4f(o, smoothstep(-w, w, k) * .93);
}
// Boule de feu : deux encres vives qui roulent, puis une fumée sombre que le trou central ronge.
@fragment fn boule(p: Point) -> @location(0) vec4f {
    let u = p.u; let t = carres[p.i].c.w; let g = carres[p.i].x.w; let e = carres[p.i].e; let f = carres[p.i].l[0].rgb;
    let r = length(u); let q = fb(u * 2.1 + vec2f(g, g - t * 2.2)); let b = fb(u * 4.3 + vec2f(-g, t * 1.6));
    // Bord en gros bourrelets, jamais un cercle.
    var v = .94 * (1. - pow(1. - min(1., t * 4.5), 3.)) * (.80 + .34 * (q - .5) * 2. + .05 * sin(atan2(u.y, u.x) * 7. + g)) - r;
    v -= smoothstep(.26, .92, t) * (.10 + smoothstep(.22, .72, b) * 1.5);
    let chaud = 1. - smoothstep(.22, .74, t + (b - .5) * .55 + r * .22);
    let n = v * 1.25 + .10 * chaud; let a = min(fwidth(n), .08) + 1e-4; let w = fwidth(v) + 1e-4;
    var c = mix(e[3].rgb, e[2].rgb * 1.25, smoothstep(.07 - a, .07 + a, n));
    c = mix(c, e[1].rgb * 1.6, smoothstep(.30 - a, .30 + a, n));
    c = mix(c, e[0].rgb * 2.4, smoothstep(.52 - a, .52 + a, n));
    let l = (b - .5) * 1.5 + (q - .5) + u.y * .35 - u.x * .2;
    let s = mix(mix(f * .5, f * 1.25, smoothstep(-.06, -.02, l)), f * 2.3 + .05, smoothstep(.24, .28, l));
    return vec4f(mix(s, c, smoothstep(.45, .55, chaud)), smoothstep(-w, w, v) * mix(.94, 1., chaud));
}
// Une charge : boule cerclée de fer, goulot, mèche qui grésille. e : coque, ombre, fer, alerte.
@fragment fn grenade(i: Point) -> @location(0) vec4f {
    let k = carres[i.i].c.w; let tour = carres[i.i].x.w; let g = carres[i.i].y.w; let e = carres[i.i].e; let f = e[2].rgb;
    let p = i.u * 1.9; let c = cos(tour); let s = sin(tour); let q = vec2f(c * p.x + s * p.y, c * p.y - s * p.x);
    let R = length(p); let w = fwidth(R) + 1e-4;
    let l = dot(normalize(vec3f(p, sqrt(max(0., 1. - dot(p, p))) + .001)), normalize(vec3f(-.5, .75, .5)));
    var o = mix(e[1].rgb, e[0].rgb, smoothstep(.18, .24, l));
    o = mix(o, vec3f(1., .97, .8) * 1.3, smoothstep(.90, .93, l));
    o = mix(o, f * select(1., 1.6, l > .2), 1. - smoothstep(.25 - w, .25 + w, abs(q.x)));
    o = mix(o, f * .35, smoothstep(.82 - w, .82 + w, R));
    o = mix(o, e[3].rgb * 1.9, k * select(.4, 1., R < .82));
    var al = 1. - smoothstep(1. - w, 1. + w, R);
    let n = max(abs(q.x) - .24, abs(q.y - 1.08) - .16);
    if al < .5 && n < 0. { o = f * select(1.5, .35, n > -.07); al = 1.; }
    let z = q - vec2f(.06, 1.42); let y = .16 + .14 * h1(g) - length(z) * (1. + .5 * sin(atan2(z.y, z.x) * 5. + g * 9.));
    if y > 0. && al < .5 { o = mix(vec3f(1., .55, .1), vec3f(1., 1., .8), smoothstep(.02, .12, y)) * 2.2; al = 1.; }
    return vec4f(o, al);
}
// Au sol, jusqu'où elle souffle.
@fragment fn cercle(p: Point) -> @location(0) vec4f {
    let u = p.u; let k = carres[p.i].c.w; let t = carres[p.i].x.w; let R = length(u); let w = fwidth(R) + 1e-4;
    let b = (1. - smoothstep(-w, w, abs(R - .95) - .035)) * step(.35, fract(atan2(u.y, u.x) * 1.91 + t * .02));
    let d = (1. - smoothstep(-w, w, abs(R - .95 * fract(t / 18.)) - .02)) * .6;
    return vec4f(mix(carres[p.i].e[0].rgb, carres[p.i].e[1].rgb, k) * 1.3, min(1., b + d + .10 * step(R, .95)));
}
// La rue s'assombrit, les combattants restent en pleine lumière.
@fragment fn voile(e: Plein) -> @location(0) vec4f {
    let uv = e.u; let q = (uv - vec2f(.42, .55)) * vec2f(1.78, 1.); let r = length(q);
    let n = br(vec2f(atan2(q.y, q.x) * 14., V.voile.z)); let l = smoothstep(.62, .70, n) * smoothstep(.12, .75, r);
    let c = V.voile_c.rgb; let d = V.voile_d.rgb;
    let z = mix(c, mix(mix(d * 1.25, c * .9 + d * .16, smoothstep(.05, 1.05, r)), d * 1.5, l * .5), V.voile.y);
    return vec4f(z, max(V.voile.x, V.voile.y) * libre(uv, 40.));
}
