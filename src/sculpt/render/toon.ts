import * as T from 'three'
import { MAX_BONES } from '../anim/rig'
import type { Palette } from '../char/build'

// Direction artistique « Vinyle Néon » : aplats laqués en deux tons,
// ombres teintées, reflet net, liseré de contre-jour et contour encré.

const MATS = 10

const vert = /* glsl */`
#define MAX_BONES ${MAX_BONES}
attribute vec2 bone;
attribute float weight;
attribute float mat;
attribute float ao;
uniform mat4 bones[MAX_BONES];
uniform float inkWidth;
varying vec3 vN;
varying vec3 vW;
varying float vMat;
varying float vAo;
varying float vH;
void main(){
  mat4 B = bones[int(bone.x + .5)] * weight + bones[int(bone.y + .5)] * (1. - weight);
  vec4 w = B * vec4(position, 1.);
  vec3 n = normalize(mat3(B) * normal);
  #ifdef INK
    vec4 v = viewMatrix * w;
    // épaisseur constante à l'écran, légèrement réduite de près
    float k = inkWidth * clamp(-v.z * .16, .55, 2.2);
    w.xyz += n * k;
  #endif
  vN = n; vW = w.xyz; vMat = mat; vAo = ao; vH = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const frag = /* glsl */`
#define MATS ${MATS}
uniform vec3 base[MATS];
uniform vec3 shade[MATS];
uniform vec4 param[MATS]; // gloss, glow, ink darkness, -
uniform vec3 inkColor[MATS];
uniform vec3 keyDir;
uniform vec3 keyColor;
uniform vec3 rimDir;
uniform vec3 rimColor;
uniform vec3 fillColor;
uniform vec4 flashColor;
uniform vec4 tintMix;
uniform vec3 tint;
uniform vec3 lightLeft;
uniform vec3 lightRight;
uniform float stageLit;
uniform float glowBoost;
varying vec3 vN;
varying vec3 vW;
varying float vMat;
varying float vAo;
varying float vH;
void main(){
  int m = int(vMat + .5);
  #ifdef INK
    gl_FragColor = vec4(mix(inkColor[m], flashColor.rgb, flashColor.a * .6), 1.);
    #include <colorspace_fragment>
    return;
  #endif
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec4 pr = param[m];
  float ndl = dot(N, keyDir);
  // terminator net mais anti-crénelé
  float lit = smoothstep(.02, .10, ndl * .5 + .5 - .42);
  float cav = smoothstep(.25, .75, vAo);
  lit *= mix(.25, 1., cav);
  vec3 c = mix(shade[m], base[m] * keyColor, lit);
  // remplissage froid depuis le bas
  c += fillColor * base[m] * (.5 - .5 * N.y) * .35;
  // occlusion douce dans les creux
  c *= mix(.55, 1., cav);
  // reflet laqué
  vec3 H = normalize(keyDir + V);
  float sp = pow(max(dot(N, H), 0.), 60. + 140. * pr.x);
  c += keyColor * smoothstep(.45, .55, sp) * pr.x * .85 * lit;
  // contre-jour (liseré)
  float fres = pow(1. - max(dot(N, V), 0.), 2.2);
  float rim = smoothstep(.45, .6, fres * (.6 + .6 * max(dot(N, rimDir), 0.)));
  c += rimColor * rim * .8;
  // dégradé vertical : pieds légèrement plus sombres
  c *= mix(.82, 1., smoothstep(.0, .9, vH));
  // matériaux lumineux
  c = mix(c, base[m] * (1.05 + glowBoost) + vec3(.08), pr.y);
  // lumière du décor : teinte d'ambiance et projecteurs latéraux
  c *= mix(vec3(1.), tint * 1.15, stageLit * .3);
  c += (lightLeft * max(-N.x, 0.) + lightRight * max(N.x, 0.)) * (base[m] + .25) * stageLit * .9;
  c = mix(c, tintMix.rgb * dot(c, vec3(.3, .55, .15)) * 1.6, tintMix.a);
  c = mix(c, flashColor.rgb, flashColor.a);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function lin(hex: string) { return new T.Color(hex) }

function shadeOf(hex: string) {
  // Ombre : saturée et décalée vers le violet, jamais grise.
  const c = new T.Color(hex), hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  const target = .72
  let dh = target - hsl.h
  if (dh > .5) dh -= 1
  if (dh < -.5) dh += 1
  return new T.Color().setHSL((hsl.h + dh * .18 + 1) % 1, Math.min(1, hsl.s * 1.05 + .08), hsl.l * .42)
}

function inkOf(hex: string) {
  const c = new T.Color(hex), hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return new T.Color().setHSL(hsl.h, Math.min(1, hsl.s * .8 + .1), Math.min(.08, hsl.l * .18))
}

export interface ToonSet { body: T.ShaderMaterial; ink: T.ShaderMaterial; bones: T.Matrix4[] }

export function toonMaterials(p: Palette): ToonSet {
  const bones = Array.from({ length: MAX_BONES }, () => new T.Matrix4())
  const uniforms = {
    bones: { value: bones },
    base: { value: Array.from({ length: MATS }, () => new T.Color()) },
    shade: { value: Array.from({ length: MATS }, () => new T.Color()) },
    param: { value: Array.from({ length: MATS }, () => new T.Vector4()) },
    inkColor: { value: Array.from({ length: MATS }, () => new T.Color()) },
    keyDir: { value: new T.Vector3(.35, .75, .55).normalize() },
    keyColor: { value: new T.Color(1, .97, .92) },
    rimDir: { value: new T.Vector3(-.6, .3, -.75).normalize() },
    rimColor: { value: new T.Color('#7fe7ff') },
    fillColor: { value: new T.Color('#5a49c9') },
    flashColor: { value: new T.Vector4(1, 1, 1, 0) },
    tintMix: { value: new T.Vector4(1, 1, 1, 0) },
    tint: { value: new T.Color(1, 1, 1) },
    lightLeft: { value: new T.Vector3() },
    lightRight: { value: new T.Vector3() },
    stageLit: { value: 0 },
    glowBoost: { value: 0 },
    inkWidth: { value: .0065 },
  }
  const body = new T.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag })
  const ink = new T.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: T.BackSide, defines: { INK: 1 } })
  applyPalette(body, p)
  return { body, ink, bones }
}

export function applyPalette(m: T.ShaderMaterial, p: Palette) {
  const u = m.uniforms
  for (let i = 0; i < MATS; i++) {
    const d = p.mats[i] ?? p.mats[0]
    u.base.value[i].copy(lin(d.color))
    u.shade.value[i].copy(d.shade ? lin(d.shade) : shadeOf(d.color))
    u.param.value[i].set(d.gloss ?? .4, d.glow ?? 0, 0, 0)
    u.inkColor.value[i].copy(d.ink ? lin(d.ink) : inkOf(d.color))
  }
}
