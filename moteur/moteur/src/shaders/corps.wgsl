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
@group(2) @binding(2) var texture_lisse: sampler;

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
    t.w = e.p;
    t.uv = e.uv;
    t.rond = vec4f(vue_n(direction(e.rond)), e.visage);
    t.o = lieu_ombre(e.p, n);
    return t;
}
fn net(s: f32, x: f32, d: f32) -> f32 { let a = max(fwidth(x) * .75, d) + 1e-4; return smoothstep(s - a, s + a, x); }
fn portee(c: vec3f) -> f32 {
    if dehors(c) { return 1.; }
    let p = 1.9 / V.dir.w;
    return (ombre_a(c, vec2f(0.)) * 2. + ombre_a(c, vec2f(p, -p * .4)) + ombre_a(c, vec2f(-p, p * .4)) + ombre_a(c, vec2f(-p * .4, -p)) + ombre_a(c, vec2f(p * .4, p))) / 6.;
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
@fragment fn peindre(e: Trajet, @builtin(front_facing) devant: bool) -> @location(0) vec4f {
    var g = normalize(e.n) * select(-1., 1., (devant != (C.autre.x > .5)) != (V.mur_t.z > .5));
    var n = bosse(g, e.p, e.uv);
    let v = normalize(e.p); let l = normalize(mix(V.dir.xyz, (V.vue * vec4f(V.lampe.xyz, 1.)).xyz + e.p, V.mur_t.w)); let h = normalize(l + v); let up = normalize(vue_n(vec3f(0., 1., 0.)));
    // Visage : ombre dessinée sur une forme simple, sinon le relief tord la bouche et le nez dès que la lumière tourne.
    let vi = clamp(e.rond.w, 0., 1.); let ro = normalize(e.rond.xyz + 1e-5);
    n = normalize(mix(n, ro, vi * .86)); g = normalize(mix(g, ro, vi * .80));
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
    if V.mur_t.w > .5 {
        // Arène en volume : la lampe donne sa couleur au jour, le ciel la sienne à l'ombre.
        let r = distance(V.lampe.xyz, e.w);
        let f = V.lampe_c.rgb * V.lampe.w / (r * r + 1.) * .15;
        let bas = mix(.55, 1., smoothstep(0., 1.1, e.w.y));
        c = mix(t * (V.ciel.rgb * V.ciel.w * 1.6 * bas + f * .05), t * f * (.86 + .3 * smoothstep(.35, 1., nl)), s);
        if V.phare_c.w > 0. {
            let q = V.phare.xyz - e.w; let lp = normalize(q);
            c += t * V.phare_c.rgb * V.phare_c.w * .3 * net(.1, dot(n, vue_n(lp)), .05) * smoothstep(V.phare.w, mix(V.phare.w, 1., .35), dot(-lp, V.phare_d.xyz));
        }
    }
    // Reflet serré, discret : cuir, cheveux, peau tendue.
    let hn = max(dot(n, h), 0.);
    c += t * .5 * net(.93, hn, .02) * s * (1. - chaud * .6) + vec3f(.05) * net(.965, hn, .008) * s * (1. - chaud);
    // Lumière de bord : seulement là où, du côté de la lumière, il n'y a plus rien derrière.
    let dir = normalize(vec2f(mix(1., C.autre.y, V.mur_t.w), .35)); let k = dot(g.xy, dir);
    if k > .12 && V.mur_t.z < .5 {
        let lb = V.traits.z * clamp(pow(V.proj[1][1] / z, .7), .5, 1.4) * smoothstep(.12, .75, k);
        let bo = libre(ecran_uv(e.pos) + dir * lb * vec2f(V.ecran.y * V.ecran.z, 1.), z + .14) * smoothstep(.12, .2, k);
        c = mix(c, t * .5 + mix(V.bord.rgb * .72, C.bord.rgb * 1.5, V.mur_t.w), bo * V.bord.w * (1. - vi));
    }
    // Lueur de l'effet : un second jour, coloré, avec la même limite nette.
    let d = (V.vue * vec4f(V.lieu.xyz, 1.)).xyz + e.p; let r = length(d);
    c += (t * .9 + .09) * V.teinte.rgb * net(.12, dot(n, d / max(r, 1e-5)), .05) * V.lieu.w / (1. + r * r * 3.2);
    // Corps électrisé : le dessin reste lisible, en quatre encres, avec un liseré brûlant.
    if C.etat.x > .001 {
        let w = dot(c, vec3f(.3, .6, .1)); let a = .02;
        var q = mix(C.encres[0].rgb, C.encres[1].rgb, smoothstep(.035 - a, .035 + a, w));
        q = mix(q, C.encres[2].rgb, smoothstep(.20 - a, .20 + a, w));
        q = mix(q, C.encres[3].rgb * 1.5, 1. - smoothstep(.40, .62, abs(dot(g, v))));
        c = mix(c, q, C.etat.x);
    }
    c = mix(c, vec3f(1., .896, .624), C.etat.y);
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
    if libre(uv, t.d.z + .16) < .5 && libre(uv - t.d.xy * V.traits.y * .55, t.d.z + .02) > .5 { discard; }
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
