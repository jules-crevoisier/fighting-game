@group(1) @binding(0) var image: texture_2d<f32>;
@group(1) @binding(1) var lueur: texture_2d<f32>;
fn lire(u: vec2f) -> vec3f { return textureSampleLevel(image, lineaire, vec2f(u.x, 1. - u.y), 0.).rgb; }
@fragment fn lumieres(e: Plein) -> @location(0) vec4f {
    let p = 1. / vec2f(textureDimensions(image));
    let c = (min(lire(e.u + p * vec2f(-1., -1.)), vec3f(3.)) + min(lire(e.u + p * vec2f(-1., 1.)), vec3f(3.)) + min(lire(e.u + p * vec2f(1., -1.)), vec3f(3.)) + min(lire(e.u + p), vec3f(3.))) * .25;
    return vec4f(c * smoothstep(.95, 1.6, max(c.r, max(c.g, c.b))), 1.);
}
// Flou gaussien de 21 points en 11 lectures : le filtre de la carte fait la moyenne de deux voisins.
fn flouter(u: vec2f, d: vec2f) -> vec3f {
    var c = lire(u); var s = 1.;
    for (var i = 1; i <= 9; i += 2) {
        let a = exp(-f32(i * i) / 36.); let b = exp(-f32((i + 1) * (i + 1)) / 36.); let w = a + b; let o = d * (f32(i) + b / w);
        c += (lire(u + o) + lire(u - o)) * w; s += 2. * w;
    }
    return c / s;
}
@fragment fn flou_x(e: Plein) -> @location(0) vec4f { return vec4f(flouter(e.u, vec2f(1. / f32(textureDimensions(image).x), 0.)), 1.); }
@fragment fn flou_y(e: Plein) -> @location(0) vec4f { return vec4f(flouter(e.u, vec2f(0., 1. / f32(textureDimensions(image).y))), 1.); }
@fragment fn flou_xx(e: Plein) -> @location(0) vec4f { return vec4f(flouter(e.u, vec2f(2.2 / f32(textureDimensions(image).x), 0.)), 1.); }
@fragment fn flou_yy(e: Plein) -> @location(0) vec4f { return vec4f(flouter(e.u, vec2f(0., 2.2 / f32(textureDimensions(image).y))), 1.); }

fn trait_vitesse(p: vec2f, n: f32, g: f32) -> f32 {
    let a = atan2(p.y, p.x) / 6.2832 * n; let i = floor(a); let f = abs(fract(a) - .5) * 2.; let h = h1(modulo(i, n) + g * 13.7);
    return select(0., smoothstep(f * .9 - .05, f * .9 + .02, (length(p) - mix(.42, .95, h1(i + g * 3.1))) * 1.3), h > .45);
}
fn etalonner(entree: vec3f) -> vec3f {
    var c = entree;
    c = max(c, vec3f(0.)) * V.image.x;
    c *= pow(max(dot(c, vec3f(.27, .67, .06)), 1e-5) / .18, V.image.y - 1.);
    c = max(mix(vec3f(dot(c, vec3f(.27, .67, .06))), c, V.image.z), vec3f(0.));
    c = c * V.image_l.rgb + V.image_o.rgb * (1. - smoothstep(vec3f(0.), vec3f(.25), c));
    let a = .55; let m = max(c.r, max(c.g, c.b));
    if m > a { let k = a + (1. - a) * (1. - exp((a - m) / (1. - a))); c = mix(c * k / m, vec3f(k), .55 * smoothstep(1.1, 5., m)); }
    return c;
}
// Un corps détouré pour les écrans : même étalonnage, la transparence en plus.
@fragment fn detourer(e: Plein) -> @location(0) vec4f {
    let i = textureSampleLevel(image, lineaire, vec2f(e.u.x, 1. - e.u.y), 0.);
    if i.a < .004 { return vec4f(0.); }
    let c = clamp(etalonner(i.rgb / i.a), vec3f(0.), vec3f(1.));
    return vec4f(mix(c * 12.92, 1.055 * pow(max(c, vec3f(1e-5)), vec3f(1. / 2.4)) - .055, step(vec3f(.0031308), c)), i.a);
}
// Dernière passe : lueur, lignes de vitesse, éclat blanc, et l'image d'impact en trois encres.
@fragment fn finir(e: Plein) -> @location(0) vec4f {
    let u = e.u; let centre = V.centre.xy; let flou = V.centre.z; let as_ = V.fin.w; let graine = V.fin.x; let impact = V.fin.y;
    let p = (u - centre) * vec2f(as_, 1.);
    var c = vec3f(0.);
    if flou > .001 {
        for (var i = 0; i < 10; i++) { c += lire(mix(u, centre, flou * f32(i) / 10. * smoothstep(.08, .6, length(p)))); }
        c *= .1;
    } else { c = lire(u); }
    // Ce qui passe au premier plan, devant les combattants, est flou comme dans un objectif.
    if V.mur_t.w > .5 && V.shift.w <= 0. {
        let pres = V.oeil.z - 4.8; let r = .013;
        if pres > .3 {
            var s = vec3f(0.); var k = 0.;
            for (var i = 0; i < 20; i++) { let a = f32(i) * 2.4; let q = u + vec2f(cos(a) / as_, sin(a)) * r * sqrt((f32(i) + .5) / 20.); let v = 1. - libre(q, pres); s += min(lire(q), vec3f(4.)) * v; k += v; }
            if k > 0. { c = mix(c, s / k, smoothstep(0., 10., k)); }
        }
    }
    c += textureSampleLevel(lueur, lineaire, vec2f(u.x, 1. - u.y), 0.).rgb * .55;
    if V.mur_t.w > .5 {
        // Étalonnage : exposition, contraste autour du gris moyen, teintes, puis une épaule douce. Tout se fait sur la force
        // de la lumière et non couleur par couleur : le jade reste jade et l'or reste or, même très éclairés.
        c = etalonner(c);
    }
    // Le faisceau du phare dans l'air humide : une nappe qui descend du haut de l'image.
    if V.mur_t.w > .5 && V.phare_c.w > 0. {
        let d = transpose(mat3x3f(V.vue[0].xyz, V.vue[1].xyz, V.vue[2].xyz)) * normalize(vec3f((u.x * 2. - 1.) / V.proj[0][0], (u.y * 2. - 1.) / V.proj[1][1], -1.));
        let a = V.phare_d.xyz; let w = V.oeil.xyz - V.phare.xyz; let b = dot(d, a); let q = max(1. - b * b, 1e-3);
        let s = max((b * dot(a, w) - dot(d, w)) / q, 0.); let t = max(dot(a, V.oeil.xyz + d * s - V.phare.xyz), 1.);
        let loin = distance(V.oeil.xyz + d * s, V.phare.xyz + a * t) / (t * sqrt(1. - V.phare.w * V.phare.w));
        let grain = .75 + .5 * fb(u * vec2f(6., 3.) + V.mur_t.y * vec2f(.15, .05));
        c += V.phare_c.rgb * exp(-loin * loin * 1.6) * grain * .10 * V.phare_c.w / 900. * mix(1., .45, 1. - libre(u, 40.));
    }
    var f = 1.;
    if V.centre.w > 0. || impact > .5 { f = libre(u, 40.); }
    if V.centre.w > 0. { c = mix(c, vec3f(1., .96, .9) * 1.2, V.centre.w * trait_vitesse(p, 90., graine) * mix(.15, 1., f)); }
    c *= 1. - mix(.32, .58, V.mur_t.w) * smoothstep(mix(.45, .38, V.mur_t.w), 1.15, length((u - .5) * vec2f(as_ * .62, 1.)));
    c = mix(c, vec3f(1.), V.fin.z);
    // SHIFT : une demi-seconde en trois couleurs, l'encre, l'os et celle du combattant.
    if V.shift.w > 0. {
        // Lieu et corps arrivent déjà en aplats : rien à étalonner, seuls les traits du choc s'ajoutent sur le fond.
        let t = trait_vitesse(p, 70., graine) * libre(u, 40.);
        c = mix(clamp(lire(u), vec3f(0.), vec3f(1.)), vec3f(.0033, .0052, .0080), t);
    }
    if impact > .5 {
        let l = dot(c, vec3f(.35, .5, .15)); let t = max(trait_vitesse(p, 56., graine), trait_vitesse(p * .8, 120., graine + 4.)); let n = vec3f(.012, .004, .02);
        let a = V.encre.rgb; let un = impact < 1.5;
        let fo = select(mix(vec3f(1.), n, t), mix(n, a, t), un);
        let pe = select(mix(n, a, step(.16, l)), mix(a, vec3f(1.), step(.07, l)), un);
        c = mix(mix(pe, fo, f), select(vec3f(1., .95, .9), vec3f(1.), un), step(1.05, l));
    }
    c = clamp(c, vec3f(0.), vec3f(1.));
    return vec4f(mix(c * 12.92, 1.055 * pow(max(c, vec3f(1e-5)), vec3f(1. / 2.4)) - .055, step(vec3f(.0031308), c)), 1.);
}
