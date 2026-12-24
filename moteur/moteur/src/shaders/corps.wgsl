struct Corps {
    encres: array<vec4f, 4>,
    aura: array<vec4f, 2>,
    etat: vec4f,         // électrisé, blanc, grosseur et vie des flammes
    autre: vec4f,        // miroir ; y : côté du liseré
    bord: vec4f,         // couleur du liseré
}
@group(1) @binding(0) var<uniform> C: Corps;
@group(2) @binding(0) var carte: texture_2d<f32>;
@group(2) @binding(1) var relief: texture_2d<f32>;
@group(2) @binding(2) var mesure: texture_2d<f32>;
@group(2) @binding(3) var texture_lisse: sampler;
@group(2) @binding(4) var<uniform> G: vec4f; // genre de la matière

struct Place { m: mat3x4f, plus: vec4f }
@group(3) @binding(0) var<storage, read> lieu_places: array<Place>;
@group(3) @binding(1) var sonde: texture_2d<f32>;
fn panorama(d: vec3f, flou: f32) -> vec3f {
    return textureSampleLevel(sonde, texture_lisse, vec2f(atan2(d.z, d.x) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.14159265), flou * 7.).rgb;
}
struct Entree {
    @location(0) p: vec3f, @location(1) n: vec2f, @location(2) lisse: vec2f, @location(3) rond: vec2f,
    @location(4) uv: vec2f, @location(5) visage: f32,
}
@vertex fn profondeur(@location(0) p: vec3f) -> @builtin(position) vec4f { return V.vp * vec4f(p, 1.); }
@vertex fn ombre(@location(0) p: vec3f) -> @builtin(position) vec4f { return V.lumiere * vec4f(p, 1.); }

struct Trajet {
    @builtin(position) pos: vec4f,
    @location(0) n: vec3f, @location(1) p: vec3f, @location(2) w: vec3f, @location(3) uv: vec2f, @location(4) rond: vec4f, @location(5) o: vec3f,
}
@vertex fn sommet(e: Entree) -> Trajet {
    var t: Trajet;
    let n = direction(e.n);
    t.pos = V.vp * vec4f(e.p, 1.);
    t.n = vue_n(n);
    t.p = -(V.vue * vec4f(e.p, 1.)).xyz;
    // Un pan recouvre toujours ce qu'il cache : il est rangé quelques centimètres plus près de l'oeil, sans bouger à l'image.
    if e.visage < 0. {
        let q = V.proj * vec4f(-t.p * (1. - .09 * min(-e.visage, 1.) / length(t.p)), 1.);
        t.pos.z = q.z / q.w * t.pos.w;
    }
    t.w = e.p;
    t.uv = e.uv;
    t.rond = vec4f(vue_n(direction(e.rond)), e.visage);
    // En volume, l'ombre portée se lit un peu au-dessus de la peau, du côté qu'on voit : un pli ne se tache pas lui-même.
    t.o = lieu_ombre(e.p + direction(e.rond) * select(.05, -.05, dot(t.rond.xyz, t.p) < 0.) * V.mur_t.w, n);
    return t;
}
fn net(s: f32, x: f32, d: f32) -> f32 { let a = max(fwidth(x) * .75, d) + 1e-4; return smoothstep(s - a, s + a, x); }
fn portee(c: vec3f) -> f32 {
    if dehors(c) { return 1.; }
    let p = 1.9 / V.dir.w;
    return (ombre_a(c, vec2f(0.)) * 2. + ombre_a(c, vec2f(p, -p * .4)) + ombre_a(c, vec2f(-p, p * .4)) + ombre_a(c, vec2f(-p * .4, -p)) + ombre_a(c, vec2f(p * .4, p))) / 6.;
}
// Ombre portée sur un corps : moyenne large puis bord net, pour qu'aucune tache plus petite qu'un poing ne survive.
fn portee_large(c: vec3f) -> f32 {
    if dehors(c) { return 1.; }
    var s = ombre_a(c, vec2f(0.));
    for (var i = 0u; i < 12u; i++) {
        let a = f32(i) * 2.399963; let r = sqrt((f32(i) + .5) / 12.) * 7. / V.dir.w;
        s += ombre_a(c, vec2f(cos(a), sin(a)) * r);
    }
    return s / 13.;
}
fn bosse(n: vec3f, vp: vec3f, uv: vec2f) -> vec3f {
    let q1 = dpdx(vp); let q2 = -dpdy(vp); let s1 = dpdx(uv); let s2 = -dpdy(uv);
    let a = cross(q2, n); let b = cross(n, q1);
    let t = a * s1.x + b * s2.x; let u = a * s1.y + b * s2.y;
    let d = max(dot(t, t), dot(u, u));
    let k = select(inverseSqrt(d), 0., d == 0.);
    var m = vec3f(textureSample(relief, texture_lisse, uv).xy * 2. - 1., 0.);
    m.z = sqrt(max(0., 1. - dot(m.xy, m.xy)));
    m = vec3f(m.xy * vec2f(.85, -.85), m.z);
    return normalize(t * k * m.x + u * k * m.y + n * m.z);
}
// Ce que chaque matière fait de la lumière.
struct Etoffe {
    bord: f32,      // flou de la limite entre jour et ombre
    mi: f32,        // force de la valeur du milieu
    rug: f32,       // rugosité du reflet
    force: f32,     // force du reflet
    file: f32,      // reflet étiré le long du fil
    velours: f32,   // clarté rasante
    miroir: f32,    // ce qu'elle renvoie du lieu
}
fn etoffe(g: u32) -> Etoffe {
    switch g {
        case 0u: { return Etoffe(.13, .62, .50, .5, 0., .25, .06); }
        case 1u: { return Etoffe(.30, .90, .10, 1.6, 0., 0., .35); }
        case 2u: { return Etoffe(.16, .50, .34, .9, 1., .20, .08); }
        case 3u: { return Etoffe(.06, .46, .42, .75, 0., .08, .10); }
        case 4u: { return Etoffe(.12, .55, .30, .8, 1., .18, .12); }
        case 6u: { return Etoffe(.06, .44, .22, .8, 0., .05, .12); }
        case 7u: { return Etoffe(.04, .30, .22, 1.6, 0., 0., 1.0); }
        default: { return Etoffe(.06, .50, .85, .10, 0., .45, 0.); }
    }
}
// Deux masses, ombre et jour, et un seul bord franc entre elles ; le jour monte à peine vers la lampe.
fn valeurs(nl: f32, m: Etoffe) -> f32 { let b = m.bord * .55; return (.84 + .16 * smoothstep(.3, .95, nl)) * smoothstep(-b, b, nl - .40); }
fn brillant(n: vec3f, v: vec3f, l: vec3f, fil: vec3f, m: Etoffe) -> f32 {
    let h = normalize(l + v); let nl = smoothstep(-.02, .22, dot(n, l));
    if m.file > .5 { let th = dot(fil, h); let s = sqrt(max(1. - th * th, 0.)); return pow(s, 2.2 / (m.rug * m.rug * m.rug * m.rug + .004)) * nl * .55; }
    let a = max(m.rug * m.rug, .02); let nh = max(dot(n, h), 0.); let d = nh * nh * (a * a - 1.) + 1.;
    // Le reflet a un coeur net et un voile autour : peint, mais juste.
    let g = min(a * a / (d * d), 60. * a) ; return (g * .04 / (a * a) * .35 + .5 * smoothstep(.35, .6, a * a / (d * d) * .35 + 0. * g)) * nl;
}
// Le dessin du visage (sourcils, paupières, bouche) : son encre s'épaissit à mesure que la caméra s'éloigne, sinon il fond dans la peau.
fn dessin_du_visage(uv: vec2f, teinte: vec3f) -> vec3f {
    let gris = vec3f(.3, .6, .1); let dx = dpdx(uv); let dy = dpdy(uv);
    let grain = max(length(dx * vec2f(textureDimensions(carte))), length(dy * vec2f(textureDimensions(carte))));
    let loin = smoothstep(3., 14., grain); let pas = .8 * loin;
    var bas = dot(teinte, gris);
    for (var i = 0u; i < 8u; i++) {
        let a = f32(i) * .7853982; let q = uv + (dx * cos(a) + dy * sin(a)) * pas;
        bas = min(bas, dot(textureSampleGrad(carte, texture_lisse, q, dx * .5, dy * .5).rgb, gris));
    }
    // La peau nue du modèle, prise au cou, sert de blanc.
    let nu = dot(textureSampleLevel(carte, texture_lisse, vec2f(.25, .86), 6.).rgb, gris);
    let encre = 1. - smoothstep(.22, .62, bas / nu);
    return mix(teinte, teinte * .12, encre * mix(.35, .95, loin));
}
fn peindre_en_volume(e: Trajet, g0: vec3f, n0: vec3f, masse: vec3f, vi: f32) -> vec3f {
    let genre = u32(G.x); var brut = textureSample(carte, texture_lisse, e.uv).rgb;
    if genre == 0u { brut = mix(brut, dessin_du_visage(e.uv, brut), vi); }
    // Une tête claire reçoit moins de lampe, une tête sombre davantage : les deux dessins se lisent à la même distance.
    let clair = smoothstep(.10, .34, dot(textureSampleLevel(carte, texture_lisse, vec2f(.25, .86), 6.).rgb, vec3f(.3, .6, .1)));
    let tete = mix(-2.2, 1., clair) * (f32(genre == 2u) * clair + vi * f32(genre == 0u)); let me = textureSample(mesure, texture_lisse, e.uv);
    let n = n0; let g = g0; let v = normalize(e.p); let vue3 = mat3x3f(V.vue[0].xyz, V.vue[1].xyz, V.vue[2].xyz);
    let lu = dot(brut, vec3f(.3, .6, .1));
    var m = etoffe(genre); var peau = f32(genre == 0u);
    if genre == 8u {
        // Modèle d'une seule matière : la peau se devine à sa couleur, tout le reste est de la toile mate.
        peau = smoothstep(.08, .22, brut.r - brut.b) * smoothstep(.10, .26, lu) * smoothstep(.16, .30, brut.g);
        m.rug = mix(.85, .5, peau); m.force = mix(.10, .5, peau); m.bord = mix(.06, .13, peau); m.mi = mix(.5, .62, peau); m.velours = mix(.45, .25, peau); m.miroir = mix(.0, .06, peau);
    } else { m.rug = clamp(mix(m.rug, me.g, .6), .06, 1.); }
    // Une étoffe blanche ne doit jamais éclairer plus que le visage. Ses plis bleutés sont peints dans sa matière.
    let blanche = smoothstep(.30, .52, lu) * smoothstep(.30, .12, max(brut.r, max(brut.g, brut.b)) - min(brut.r, min(brut.g, brut.b))) * (1. - peau) * f32(genre != 2u && genre != 7u && genre != 1u);
    brut *= mix(1., .88, blanche);
    // L'occlusion peinte creuse les plis, davantage dans l'ombre.
    let creux = mix(1., me.r, .85); let doux = mix(1., me.r, .35); let pied = mix(.45, 1., smoothstep(0., .9, e.w.y));
    let metal = select(me.b, 1., genre == 7u) * f32(genre != 8u);
    let mat = brut * (1. - metal); let f0 = mix(vec3f(.045), brut, metal);
    let nw = n * vue3; // du repère de la caméra à celui du monde
    let fil = normalize((V.vue * vec4f(0., 1., 0., 0.)).xyz - n * dot((V.vue * vec4f(0., 1., 0., 0.)).xyz, n) + 1e-5);
    // Ombre : l'air de la nuit, plus la lumière orange renvoyée par le mur et la dalle.
    var amb = panorama(nw, 1.) * 1.15 + V.ciel.rgb * .4 + V.lampe_c.rgb * V.lampe.w * .0011 * (.6 + .4 * abs(nw.z)) * vec3f(1., .8, .6);
    // Le satin renvoie sa propre teinte de pli en pli : son ombre reste colorée.
    if genre == 4u { amb = amb * 1.6 + vec3f(.15); }
    if genre == 6u { amb = amb * 1.25 + vec3f(.06); }
    amb *= doux * pied;
    // Ombre chaude et saturée sur la peau, froide sur l'étoffe.
    var c = mat * amb * mix(vec3f(.62, .82, 1.45), vec3f(1.35, .72, .72), peau);
    // Lampe de chantier.
    let l = normalize((V.vue * vec4f(V.lampe.xyz, 1.)).xyz + e.p); let e1 = projecteur(e.w);
    // La peau et les étoffes gardent leur couleur : sur les corps, la lampe tire vers l'os.
    let e0 = mix(e1, vec3f(1.02, .95, .86) * max(e1.r, .0), .9);
    let po = mix(portee_large(e.o), 1., vi * .35);
    // Les masses se lisent sous une lampe un peu plus haute et plus de côté que la vraie : le dessous et le dos des volumes passent à l'ombre.
    let haut = normalize(l + (V.vue * vec4f(0., .75, 0., 0.)).xyz + vec3f(C.autre.y * -.85, 0., 0.));
    let nl = mix(dot(masse, haut), dot(g, haut), mix(.10, .40, vi)) + 3.4 * (me.a - .502); let jour = valeurs(nl, m) * smoothstep(.36, .52, po) * mix(.88, 1., creux);
    // Sous la peau, le sang rougit la limite de l'ombre.
    let sang = peau * smoothstep(.30, .0, abs(nl - .34)) * po;
    c += mat * e0 * (jour + vec3f(.11, .03, .008) * sang) * mix(.21 * (1. - .38 * smoothstep(.35, .8, lu)), .205, peau) * (1. - .33 * tete);
    // Tout plafonne sans changer de teinte : un jaune en pleine lampe reste jaune, le dessin du visage reste lisible.
    { let k = max(c.r, max(c.g, c.b)); let h = mix(.30, .38, peau); if k > h { c *= (h + (1. - exp((h - k) / .32)) * .32) / k; } }
    c *= 1. - .16 * max(tete, 0.);
    c += mix(vec3f(1.), brut / max(max(brut.r, max(brut.g, brut.b)), .05), max(metal, f32(genre == 4u) * .8 + f32(genre == 6u) * .75)) * max(f0, vec3f(.045)) * e0 * min(brillant(n, v, l, fil, m), select(select(1e3, 1.5, genre == 6u), .10, genre == 1u)) * m.force * po * creux;
    // Lampes d'appoint : contre-jour froid, lampions.
    for (var i = 0u; i < 4u; i++) {
        if V.lampes[i * 2u + 1u].w <= 0. { continue; }
        let a = appoint(i, e.w); let la = vue_n(a.l); let nd = mix(dot(masse, la), dot(n, la), .3);
        c += a.c * .8 * (mat * valeurs(nd, m) + f0 * brillant(n, v, la, fil, m) * m.force * 1.4) * creux;
    }
    if V.phare_c.w > 0. {
        let q = V.phare.xyz - e.w; let lp = normalize(q); let k = smoothstep(V.phare.w, mix(V.phare.w, 1., .12), dot(-lp, V.phare_d.xyz)); let lv = vue_n(lp);
        c += V.phare_c.rgb * V.phare_c.w * .16 / dot(q, q) * k * (mat * valeurs(dot(n, lv), m) + f0 * brillant(n, v, lv, fil, m) * m.force);
    }
    // Ce que la matière renvoie du lieu : franc pour le métal, à peine un voile pour le tissu.
    let fr = pow(1. - max(dot(n, v), 0.), 4.); let q = reflect(-v, n) * vue3;
    c += panorama(q, m.rug) * mix(f0, vec3f(1.), fr * (1. - m.rug)) * m.miroir * 2. * creux * mix(vec3f(1.), brut * 2., metal);
    if genre == 7u { c += brut * e0 * .5 * smoothstep(.02, .10, q.y) * (1. - smoothstep(.35, .42, q.y)); }
    c += mat * m.velours * fr * (amb * 2. + e0 * .12 * po);
    let fort = max(c.r, max(c.g, c.b)); let plafond = .13;
    return mix(c, c * min(1., (plafond + max(fort - plafond, 0.) * .15) / max(fort, 1e-4)), blanche);
}
@fragment fn peindre(e: Trajet, @builtin(front_facing) devant: bool) -> @location(0) vec4f {
    if V.mur_t.z > .5 && e.w.y < V.eau.x { discard; }
    let endroit = select(-1., 1., (devant != (C.autre.x > .5)) != (V.mur_t.z > .5));
    var g = normalize(e.n) * endroit;
    var n = bosse(g, e.p, e.uv);
    let v = normalize(e.p); let l = normalize(mix(V.dir.xyz, (V.vue * vec4f(V.lampe.xyz, 1.)).xyz + e.p, V.mur_t.w)); let h = normalize(l + v); let up = normalize(vue_n(vec3f(0., 1., 0.)));
    // Visage : ombre dessinée sur une forme simple, sinon le relief tord la bouche et le nez dès que la lumière tourne.
    let vi = clamp(e.rond.w, 0., 1.); let ro = normalize(e.rond.xyz + 1e-5);
    // Les têtes sculptées par le studio gardent leur modelé : arcade, nez et mâchoire portent leur ombre.
    let lisse = vi * mix(1., .25, V.mur_t.w);
    n = normalize(mix(n, ro, lisse * .86)); g = normalize(mix(g, ro, lisse * .80));
    let z = e.p.z; let nl = dot(n, l); let gl = dot(g, l); let p = mix(portee(e.o), 1., vi * .65);
    var t = textureSample(carte, texture_lisse, e.uv).rgb;
    let y = clamp(e.w.y / 1.8, 0., 1.); let lu = dot(t, vec3f(.3, .6, .1));
    // La peau et les rouges gardent une ombre chaude ; les noirs sont relevés pour rester lisibles sur la rue sombre.
    let chaud = smoothstep(.06, .26, t.r - t.b) * smoothstep(.10, .3, lu);
    t += vec3f(.030, .031, .046) * (1. - smoothstep(0., .14, lu));
    t = mix(vec3f(dot(t, vec3f(.3, .6, .1))), t, 1.14);
    let s = net(.07, mix(nl, gl, .25), .035) * net(.5, p, .06) * smoothstep(-.05, .1, gl);
    let jour = t * mix(1.02, 1.22, y) * (1. + .26 * smoothstep(.35, 1., nl));
    var ombre = t * mix(vec3f(.40, .40, .62), vec3f(.62, .36, .40), chaud) * V.ambiance.rgb * mix(.9, 1.08, y);
    ombre += t * V.sol.rgb * .42 * max(0., -dot(n, up));
    ombre *= mix(1., .74, 1. - net(-.5, nl, .06));
    var c = mix(ombre, jour, s);
    if V.mur_t.w > .5 { c = peindre_en_volume(e, g, n, ro * select(1., -1., dot(ro, v) < -.2), vi); }
    else {
    // Reflet serré, discret : cuir, cheveux, peau tendue.
    let hn = max(dot(n, h), 0.);
    c += t * .5 * net(.93, hn, .02) * s * (1. - chaud * .6) + vec3f(.05) * net(.965, hn, .008) * s * (1. - chaud);
    }
    // Lumière de bord : seulement là où, du côté de la lumière, il n'y a plus rien derrière.
    let dir = normalize(vec2f(mix(1., C.autre.y, V.mur_t.w), .35)); let k = dot(g.xy, dir);
    if k > .12 && V.mur_t.z < .5 {
        let lb = V.traits.z * mix(1., .6, V.mur_t.w) * clamp(pow(V.proj[1][1] / z, .7), .5, 1.4) * smoothstep(.12, .75, k);
        let bo = libre(ecran_uv(e.pos) + dir * lb * vec2f(V.ecran.y * V.ecran.z, 1.), z + .14) * smoothstep(.12, .2, k);
        c = mix(c, t * .5 + mix(V.bord.rgb * .72, C.bord.rgb * 1.7, V.mur_t.w), bo * V.bord.w * (1. - vi));
    }
    // Lueur de l'effet : un second jour, coloré, avec la même limite nette.
    let d = (V.vue * vec4f(V.lieu.xyz, 1.)).xyz + e.p; let r = length(d);
    let pale = smoothstep(.30, .55, min(t.r, min(t.g, t.b))) * V.mur_t.w;
    c += (t * .9 * (1. - .75 * pale) + .09 * (1. - .6 * pale)) * V.teinte.rgb * net(.12, dot(n, d / max(r, 1e-5)), .05) * V.lieu.w / (1. + r * r * 3.2);
    // Corps électrisé : le dessin reste lisible, en quatre encres, avec un liseré brûlant.
    if C.etat.x > .001 {
        let w = dot(c, vec3f(.3, .6, .1)); let a = .02;
        var q = mix(C.encres[0].rgb, C.encres[1].rgb, smoothstep(.035 - a, .035 + a, w));
        q = mix(q, C.encres[2].rgb, smoothstep(.20 - a, .20 + a, w));
        q = mix(q, C.encres[3].rgb * 1.5, 1. - smoothstep(.40, .62, abs(dot(g, v))));
        c = mix(c, q, C.etat.x);
    }
    // SHIFT : le corps que prend la bête est de sa couleur, l'autre d'os ; les plis et les ombres restent d'encre.
    if V.shift.w > 0. {
        let lui = abs(V.shift.w - 1. - C.autre.w) < .25; let w = dot(c, vec3f(.3, .6, .1)); let encre = vec3f(.0033, .0052, .0080);
        let seuil = select(.075, .028, lui); let a = fwidth(w) * .7 + 1e-4;
        c = mix(encre, select(vec3f(.939, .905, .838), V.shift.rgb, lui), smoothstep(seuil - a, seuil + a, w));
        return vec4f(c, 1.);
    }
    // La bête a pris le corps : l'encre coule dessus, et son bord brûle de la couleur du combattant.
    if C.autre.z > 0. {
        let q = e.w * vec3f(5., 3.2, 5.); let b = fb(vec2f(q.x + q.z, q.y - V.mur_t.y * 1.3)) * .7 + (1. - e.w.y / 2.1) * .3; let s = C.autre.z * 1.15 - b;
        let ras = pow(1. - max(dot(g, v), 0.), 2.5);
        // Le dessin reste sous l'encre : les parties au jour s'allument en deux tons, le visage plus fort que le reste.
        let w = dot(c, vec3f(.3, .6, .1)); let dessin = mix(.07, .20, vi) * net(.10, w, .02) + mix(.13, .42, vi) * net(.30, w, .03);
        c = mix(c, vec3f(.003, .005, .008) + C.bord.rgb * (min(pow(ras, 1.5) * 1.8, 1.1) + dessin + .24 * net(.97, max(dot(n, h), 0.), .01)), smoothstep(-.02, .02, s));
        c += C.bord.rgb * 2.2 * smoothstep(.05, .0, abs(s)) * step(C.autre.z, .99);
    }
    c = mix(c, vec3f(.939, .905, .838), C.etat.y);
    return vec4f(c, 1.);
}

struct Trait { @builtin(position) pos: vec4f, @location(0) d: vec3f, @location(1) q: vec4f }
@vertex fn contour(@location(0) p: vec3f, @location(2) lisse: vec2f) -> Trait {
    var t: Trait;
    let n = normalize(vue_n(direction(lisse)));
    var m = (V.vue * vec4f(p, 1.)).xyz;
    let z = -m.z; let u = z / V.proj[1][1] * 2.;
    let e = V.traits.x * clamp(pow(1.6 / u, .3), .85, 1.5) * (1. - .3 * n.y);
    t.d = vec3f(n.xy / max(length(n.xy), 1e-4) * e * vec2f(V.ecran.y * V.ecran.z, 1.), z);
    m += n * max(e * u, 0.);
    m.z -= .002 + .0016 * u;
    t.q = V.proj * vec4f(m, 1.);
    t.pos = t.q;
    return t;
}
// Trait plein autour de la silhouette, affiné à l'intérieur.
@fragment fn encrer(t: Trait) -> @location(0) vec4f {
    let uv = t.q.xy / t.q.w * .5 + .5;
    if libre(uv, t.d.z + .16) < .5 && libre(uv - t.d.xy * V.traits.y * .55, t.d.z - .012) > .5 { discard; }
    return vec4f(.012, .006, .016, 1.);
}

struct Flamme { @builtin(position) pos: vec4f, @location(0) w: vec3f }
@vertex fn aura(@location(0) p: vec3f, @location(2) lisse: vec2f) -> Flamme {
    let n = direction(lisse); let t = V.traits.w; let gros = C.etat.z;
    let f = .5 + .5 * sin(p.y * 17. - t * .9 + p.x * 23.) * sin(p.x * 31. + t * .6 + p.z * 19.);
    let w = p + n * gros * (.35 + f * .55) + vec3f(0., 1., 0.) * gros * (.3 + f * f * 3.4) * smoothstep(-.2, .9, n.y);
    var o: Flamme;
    o.pos = V.vp * vec4f(w, 1.);
    o.pos.z += .005 * o.pos.w;
    o.w = w;
    return o;
}
@fragment fn bruler(o: Flamme) -> @location(0) vec4f {
    let k = fb(vec2f(o.w.x * 6. + o.w.z * 4., o.w.y * 4.5 - V.traits.w * .16)) + C.etat.w * .62 - .62;
    if k < 0. { discard; }
    let a = C.aura[0].rgb; let b = C.aura[1].rgb;
    return vec4f(mix(mix(b * .55, b * 1.5, step(.10, k)), a * 1.7, step(.56, k)), 1.);
}
