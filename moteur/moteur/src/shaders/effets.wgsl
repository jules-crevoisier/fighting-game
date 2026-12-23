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
    return vec4f(o, smoothstep(-w, w, k) * .93);
}
// La rue s'assombrit, les combattants restent en pleine lumière.
@fragment fn voile(e: Plein) -> @location(0) vec4f {
    let uv = e.u; let q = (uv - vec2f(.42, .55)) * vec2f(1.78, 1.); let r = length(q);
    let n = br(vec2f(atan2(q.y, q.x) * 14., V.voile.z)); let l = smoothstep(.62, .70, n) * smoothstep(.12, .75, r);
    let c = V.voile_c.rgb; let d = V.voile_d.rgb;
    let z = mix(c, mix(mix(d * 1.25, c * .9 + d * .16, smoothstep(.05, 1.05, r)), d * 1.5, l * .5), V.voile.y);
    return vec4f(z, max(V.voile.x, V.voile.y) * libre(uv, 40.));
}
