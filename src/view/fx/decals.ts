/**
 * Drawings that lie on whatever is actually there: shock rings, warnings, frost, webs, scorch. Each decal is a box that reads the opaque depth buffer
 * and paints the surface inside it, as long as that surface is close to walkable ground (so towers and roofs stay clean).
 * Flat shapes, hard edges, two or three tones; every kind has its own pattern, so nothing depends on telling colours apart. One instanced draw call.
 */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { FX_FRAG, FX_PARS, PREMUL, fxUniforms, type Ground, len2 } from './common';

export const D = {
  /** shock ring; p > 0: of light, 0: of dust */ RING: 0, /** soot; p > 0: still glowing */ SCORCH: 1,
  /** warnings, p: 0 fills from the middle outward, 1 fills along the lane, +2 = something good happens here */ WARN: 2, WARNBAND: 3, WARNALL: 4,
  CRACK: 5, STAVES: 6, FIRE: 7, FROST: 8, /** smoke on the ground; p = 1: the kind that sends to sleep */ HAZE: 9, WEB: 10, STICKY: 11, STATIC: 12, SPORE: 13, TARGET: 14, DUST: 15, PING: 16, /** flat pool of light */ POOL: 17, /** a stroke along local +z */ LINE: 18, RIPPLE: 19, FROSTRING: 20, ACTIVE: 21, /** patchwork laid out over the ground; p = share of its life in which it grows */ QUILT: 22,
  /** shadow of something about to come down; k = how near it is */ SHADOW: 23, /** speed lines on the ground, running outward (p > 0: of light) */ BURST: 24, /** how far the light of the Lamp helps */ LAMPLIGHT: 25,
  /** a golden crack along local +z; p = 1: it bursts */ SEAM: 26, /** spilt ink, colour + glowing rim; p = 1: a pool that stays */ BLOTCH: 27, /** Rune's full stop: everything runs to the middle; k = share of its life */ BLOT: 28,
  /**
   * What the player aims, for himself alone (view/aim.ts): a paper white line with ink outside it, a thin colour inside, hatching that runs outward. Never red and never filled: that is theirs.
   * Every box is AIM_EDGE larger than the shape, for the outer line. colour = the line, color2 = the fill, k = how ready it is 0..1: only that share of the line is bright. age = 0: nothing runs.
   * disc, r: p 0 as it is, 1 pulled in to the edge of reach (broken line), 2 nobody there (a cross in the middle), 3 a small mark that hangs on to something (no ticks). lane, r and hz = halves, rot = direction: p 0 a shot, 1 a run (marks of feet), 2 a thin thread.
   * cone, r = hz = length, rot = direction, p = half the opening. reach, r: a fine dotted ring, p 1: the hand is beyond it. plate, r and hz = halves, rot = the way it faces: something will stand here. road: a piece of one, `seg` as for band().
   */
  AIMDISC: 29, AIMLANE: 30, AIMCONE: 31, AIMREACH: 32, AIMPLATE: 33, AIMROAD: 34,
} as const;
export const AIM_EDGE = 0.12;

const VERT = /* glsl */`
attribute vec4 d0, d1, d2, d3, d4, d5, d6, d7; varying vec3 vW; flat varying vec4 v0, v1, v2, v3, v4, v5, v6, v7; varying float vPx; uniform vec2 uResolution;
void main(){ vec3 q = position * d1.xyz * 2.; float s = sin(d1.w), c = cos(d1.w); vec3 w = vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + d0.xyz; vW = w; v0 = d0; v1 = d1; v2 = d2; v3 = d3; v4 = d4; v5 = d5; v6 = d6; v7 = d7; vPx = 2. / (projectionMatrix[1][1] * uResolution.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const FRAG = /* glsl */`
varying vec3 vW; flat varying vec4 v0, v1, v2, v3, v4, v5, v6, v7; varying float vPx;
${FX_PARS}${FX_FRAG}
float px;
/** 1 inside (d > 0, world units), one pixel of edge */
float I(float d){ return clamp(d / px * .5 + .5, 0., 1.); }
/** line of half width w, never thinner than a pixel; thin ones get paler instead */
float ln(float d, float w){ float m = max(w, px * .7); return I(m - abs(d)) * min(1., .35 + w / m); }
vec4 paint(vec3 c, float a){ return vec4(c * a, a); }
vec4 over(vec4 a, vec4 b){ return b + a * (1. - b.a); }
/** value noise round a circle, n lobes, 0..1 */
float around(float an, float n, float s){ float u = (an / TAU + .5) * n, i = floor(u), f = u - i; f = f * f * (3. - 2. * f); return mix(h11(mod(i, n) + s), h11(mod(i + 1., n) + s), f); }
/** star of kites: n shards of uneven length. x = inside distance, y = 0/1 which half of the shard */
vec2 kites(vec2 q, float R, float n, float rin, float s, float cut){ float an = atan(q.y, q.x) + s, d = length(q), cell = TAU / n, id = floor(an / cell + .5), f = an - id * cell, h = h11(mod(id, n) + s * 17.), tip = R * mix(.62, 1., h), hf = cell * .5; vec2 A = vec2(tip, 0.), B = R * rin * vec2(cos(hf), sin(hf)), e = normalize(B - A), nn = vec2(e.y, -e.x), p = d * vec2(cos(f), abs(sin(f))); return vec2(min(-dot(p - A, nn), d - cut), step(0., f)); }
void main(){
  float dz = sceneDepth(); vec3 ray = vW - cameraPosition; vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 P = cameraPosition + ray * (dz / dot(ray, fwd)); vec3 L = P - v0.xyz;
  vec2 q = vec2(L.x * cos(v1.w) - L.z * sin(v1.w), L.x * sin(v1.w) + L.z * cos(v1.w));
  if (abs(q.x) > v1.x || abs(q.y) > v1.z) discard;
  float above = P.y - groundY(P.xz); float fit = step(above, .27) * step(boundD(P.xz) < .35 ? -.12 : -.9, above); /* nothing runs down the side of the cabinet */ /* the ground and what is as low as grass: never the pests and heroes who stand there */ if (fit < .5) discard;
  int ty = int(v0.w + .5); float k = v3.x, age = v3.y, seed = v3.z, dur = age / max(k, 1e-4), R = v1.x; px = max(vPx * dz, .004) * .8;
  float d = length(q), r = d / R, an = atan(q.y, q.x), tw = floor(age * 12. + .001), ks = min((floor(age * 24.) + .5) / max(dur * 24., 1.), .999); vec3 C1 = v2.rgb, C2 = v4.rgb; float al = v2.a, p = v4.w; vec4 o = vec4(0.);
  #define AE .12
  #define INK vec3(.03, .02, .05)
  /* strokes that run outward along the way of the light */
  #define AIMHATCH step(.80, fract((P.x + P.z) * .9 - age * .30))
  #define SUN smoothstep(.4, .6, sunVis(P + vec3(0., .06, 0.)))
  if (ty == ${D.RING}) { // a brush ring: uneven weight, breaks up as it runs out of paint
    float e = 1. - pow(1. - ks, 2.6), rr = e * R * .94 + .05, n = around(an, 9., seed * 40.), n2 = around(an, 23., seed * 71.), th = (.05 + R * mix(.075, .055, p)) * pow(1. - ks, 1.2) * (.45 + 1.1 * n) + px * .7, x = d - rr;
    float a = min(I(x + th), I(th * .45 - x)) * step(smoothstep(.40, 1., ks) * 1.05, n2 + .02), lead = min(I(x + th * .25), I(th * .45 - x)); float in2 = min(I(d - rr * .74 + th * .25), I(rr * .74 + th * .1 - d)) * step(.45, n) * step(ks, .55); if (a < .01 && in2 < .01) discard;
    vec3 c = p > 0. ? celGlow(mix(C1, vec3(1.), lead * .75)) : mix(celMatter(C1, .35), celMatter(C1, 1.), lead * SUN + .15); a = max(a, in2 * .8) * al; o = paint(c, a); }
  else if (ty == ${D.BURST}) { float N = floor(14. + R * 3.), u = (an / TAU + .5) * N, id = floor(u), h = h11(id + seed * 33.), h2 = h11(id * 2.3 + seed * 11.), e = 1. - pow(1. - ks, 2.2), r0 = mix(.18, .96, e * (.7 + .3 * h)), r1 = min(1., r0 + (.22 + .46 * h2) * (1. - e * .55)), v = (r - r0) / (r1 - r0); if (v < 0. || v > 1. || h2 < .15) discard;
    float w = TAU / N * d * .5 * (.12 + .26 * h) * (1. - v) * min(v * 9., 1.), a = I(w - abs((fract(u) - .5) * TAU / N * d)) * al; o = paint(p > 0. ? celGlow(C1) : celMatter(C1, SUN), a); }
  else if (ty == ${D.SHADOW}) { float rr = R * mix(.45, 1., k), a = I(rr - d), in_ = I(rr * mix(1., .55, k) - d); float dash = step(.5, fract(an / TAU * 14. + .02 * tw)) * ln(d - rr * 1.12, .05); o = paint(uCelShade * .10, max(a * .34, in_ * .5) * al); o = over(o, paint(celGlow(C1), dash * .85 * al)); }
  else if (ty == ${D.LAMPLIGHT}) { float e = R - d, u = an / TAU * 40., f = abs(fract(u) - .5) * TAU / 40. * d, lg = .30 + .30 * step(.5, fract(floor(u) * .5)), tick = I(.055 * (1. - clamp((e - .24) / lg, 0., 1.)) - f) * step(.24, e) * step(e, .24 + lg); o = paint(celGlow(C1), (I(e) * .06 + max(ln(e - .08, .04) * .7, tick * .7)) * al); }
  else if (ty == ${D.SCORCH}) { float n = around(an, 11., seed * 30.), n2 = around(an, 29., seed * 9.), out_ = 1. - smoothstep(.7, 1., k), lim = R * (.52 + .40 * n * n + .10 * n2) * sqrt(out_), a = I(lim - d), in_ = I(lim * .62 + R * .10 * (n2 - .5) - d); if (a < .01) discard; vec3 c = mix(C1 * .30, vec3(.035, .028, .040), in_); o = paint(c * (uCelShade + uCelKey * .35 * SUN), a * mix(.62, .85, in_) * al);
    float hot = p * (1. - smoothstep(0., .30, k)), g = texture(tFxN, P.xz * .42 + seed).r; o = over(o, paint(celGlow(mix(vec3(.95, .22, .04), vec3(1., .72, .25), step(.72, g))), step(1. - .55 * hot, g) * a * step(.01, hot))); }
  else if (ty == ${D.WARN} || ty == ${D.WARNBAND} || ty == ${D.WARNALL}) { // an area that will hurt: flat colour, a firm outline, and paint that rises until it is full
    float ed, fill, lead, s = 0., lat = 0., len = R; bool good = p > 1.5, along = mod(p, 2.) > .5;
    if (ty == ${D.WARN}) { ed = R - .12 - d; fill = I(R * k - d); lead = d - R * k; }
    else if (ty == ${D.WARNBAND}) { vec2 p0 = v5.xy, p1 = v5.zw, t0 = v6.xy, t1 = v6.zw; float a0 = dot(P.xz - p0, t0), a1 = dot(P.xz - p1, t1); if (a0 < 0. || a1 >= 0.) discard; float u = a0 / (a0 - a1); vec2 tt = normalize(mix(t0, t1, u)), dd = P.xz - mix(p0, p1, u); lat = dd.x * -tt.y + dd.y * tt.x; s = mix(v7.x, v7.y, u); float hw = v7.z, tot = v7.w; ed = min(hw - abs(lat), min(s, tot - s)); len = tot; lead = along ? s - tot * k : abs(lat) - hw * k; fill = I(-lead); }
    else { ed = boundD(P.xz) - .5; lead = (1. - k) * 13. - ed; lead = -lead; fill = I(ed < 13. ? -((1. - k) * 13. - ed) : 1.); fill = I(13. * k - ed); lead = ed - 13. * k; }
    if (ed < -px) discard; float in_ = I(ed), born = smoothstep(0., .06, k), blink = smoothstep(.88, .92, k), line = I(.15 - abs(ed - .15)), cream = ln(ed - .38, .035), pat;
    if (good) { vec2 g = fract(P.xz * .8) - .5; pat = max(I(.045 - abs(g.x) / .8) * step(abs(g.y), .17), I(.045 - abs(g.y) / .8) * step(abs(g.x), .17)); }
    else if (along) { float ch = fract((s - abs(lat) * .8 - age * 5.) / 2.6); pat = step(ch, .32); }
    else pat = I((.5 - abs(fract((P.x + P.z) * .42) - .5) * 2. + .0) * .6);
    float base = .20, a = in_ * max(base + pat * .10, fill * (.38 + pat * .16)); a = mix(a, in_ * .72, blink);
    if (ty == ${D.WARNALL}) a = in_ * step(ed, 2.6) * (.16 + pat * .34); /* the whole board: a border along the rim and one line that closes in; the field itself stays clean */ o = paint(celGlow(C1), a);
    o = over(o, paint(celGlow(mix(C1, vec3(1., .93, .80), .85)), max(cream * .85, I(.09 - abs(lead + .09)) * step(.03, k) * step(.30, ed)))); o = over(o, paint(celGlow(C1), line)); o = over(o, paint(vec3(.03, .02, .03), I(.05 - abs(ed + .0)) * .6)); o *= born * al; }
  else if (ty == ${D.CRACK}) { // strokes that run out thick to thin, one lit side
    float gr = 1. - pow(1. - min(k * 8., 1.), 2.), out_ = 1. - smoothstep(.72, 1., k), N = 8., u = (an / TAU + .5) * N, id = floor(u), h = h11(id + seed * 9.), h2 = h11(id * 3.1 + seed * 5.), len = R * (.5 + .5 * h) * gr, zz = abs(fract(d * (.55 + .25 * h2) + h) - .5) * 2. - .5, c = ((id + .5 + (h2 - .5) * .7) / N - .5) * TAU, off = (an - c) * d + zz * (.16 + .05 * d), w = (.05 + R * .035) * (1. - d / max(len, .01)) * out_; float a = step(d, len) * I(w - abs(off)), hl = step(d, len) * I(w * .55 - abs(off - w * 1.4));
    float br = step(d, len * .75) * step(len * .3, d) * I(w * .6 * (1. - (d - len * .3) / (len * .45)) - abs(off - (d - len * .3) * .6 * sign(h2 - .5))), hub = I(R * .13 * (.6 + .8 * around(an, 7., seed)) * out_ - d); a = max(a, max(br, hub)); o = paint(celMatter(C1, 1.) * 1.15, hl * .8); o = over(o, paint(vec3(.05, .035, .05) * (uCelShade + .4 * uCelKey), a * .92)); o *= al; }
  else if (ty == ${D.STAVES}) { // five staff lines travelling outward
    float e = 1. - pow(1. - k, 1.8), rr = e * (R - .3) + .2, sp = mix(.17, .27, k), w = .034 * (1. - smoothstep(.55, 1., k)), wv = min(d * .05, .13) * sin(an * 4. + age * 2.2 + seed * 6.), a = 0., bar = 0.; for (int i = 0; i < 5; i++) a = max(a, ln(d - rr + float(i) * sp + wv, w)); float u = d - rr + wv; bar = step(-4. * sp, u) * step(u, 0.) * ln((abs(fract((an / TAU) * 5. + seed) - .5)) * TAU / 5. * d, w * 1.3); a = max(a, bar) * step(d, R) * step(k, .985); o = paint(celGlow(C1), a * al); }
  else if (ty == ${D.FIRE}) { // charred patch with live edges
    float in0 = smoothstep(0., .05, k) * (1. - smoothstep(.9, 1., k)), n = around(an, 13., seed * 30.), fl = around(an, 17., seed * 9. + floor(age * 6.) * 3.7), lim = R * (.80 + .18 * n) * sqrt(in0), a = I(lim - d), lick = I(lim + .10 + .22 * fl * R * .3 - d); if (lick < .01) discard; float g = texture(tFxN, P.xz * .33 + seed + floor(age * 4.) * .013).r, v = texture(tFxN, P.xz * .21 + seed).b;
    o = paint(celGlow(vec3(.93, .27, .05)), lick * .95); o = over(o, paint(celGlow(vec3(1., .70, .20)), I(lim + .10 * fl - d) * .95)); float in1 = I(lim - .10 - .14 * fl - d); o = over(o, paint(vec3(.075, .045, .055) * (uCelShade + .35 * uCelKey), in1 * .92)); float vein = step(v, .10 + .05 * fl); o = over(o, paint(celGlow(mix(vec3(.90, .24, .05), vec3(1., .74, .26), step(.56, g))), in1 * vein * step(.38, g))); o *= al; }
  else if (ty == ${D.FROST} || ty == ${D.FROSTRING}) { // ice as cut facets, one half of every shard lit
    bool ring = ty == ${D.FROSTRING}; float gr = ring ? 1. - pow(1. - min(ks * 1.5, 1.), 3.) : smoothstep(0., .06, k) * (1. - smoothstep(.92, 1., k)), n = floor(9. + R * 1.6), cut = ring ? R * smoothstep(.18, 1., ks) : 0.; vec2 A = kites(q, R * gr, n, .66, seed * 6., cut), B = kites(q, R * .66 * gr, max(7., n - 3.), .55, seed * 11. + 1., cut), E = kites(q, R * .34 * gr, 6., .5, seed * 3. + 2., cut); vec3 deep = mix(C1, vec3(.36, .62, .92), .62), mid = mix(C1, vec3(.62, .82, 1.), .5), hi = vec3(.97, .995, 1.); float S = SUN;
    #define ICE(c, u) mix(celMatter(c, S), celGlow(c), u)
    o = paint(ICE(mix(deep, mid, A.y), .25), I(A.x) * (ring ? .46 : .72)); o = over(o, paint(ICE(mix(mid, hi, B.y), .3), I(B.x) * (ring ? .62 : .8))); o = over(o, paint(ICE(mix(mid, hi, 1. - E.y), .35), I(E.x) * .9)); o = over(o, paint(ICE(hi, .5), max(ln(A.x - .05, .025), ln(B.x - .04, .02)))); o *= al; }
  else if (ty == ${D.HAZE}) { // smoke on the ground: scalloped like a cloud; the sleepy kind has moons in it
    float en = smoothstep(0., .06, k) * (1. - smoothstep(.9, 1., k)), n = max(7., floor(TAU * R / 1.7)), u = (an + age * .12) / TAU * n, sc = abs(fract(u) - .5) * 2., lim = R * en * .97 - .42 * sc * sc, x = lim - d, a = I(x), rim = I(.10 - abs(x - .10)), in_ = I(x - .55 - .25 * sin(u * TAU * .5 + 1.)); vec2 g = P.xz * .62 + vec2(age * .10, 0.), gi = floor(g), gf = fract(g) - .5 + (h31(dot(gi, vec2(7.1, 57.3))).xy - .5) * .35; float moon = p > .5 ? min(step(length(gf), .20), step(.17, length(gf - vec2(.09, .05)))) : 0.;
    o = paint(celGlow(C1 * .72), a * .30); o = over(o, paint(celGlow(C1), in_ * .14)); o = over(o, paint(celGlow(mix(C1, vec3(1.), .45)), max(rim * .9, moon * in_ * .75))); o *= al; }
  else if (ty == ${D.WEB}) { float N = 11., u = an / TAU * N + (h11(floor(an / TAU * N + 6.) + seed) - .5) * .0, f = fract(u) - .5, sg = f / N * TAU * d, ce = 1. - .34 * (1. - 4. * f * f), gr = smoothstep(0., .04, k), lim = R * gr * (.80 + .2 * step(.44, abs(f))), rs = d / ce / .52, sp = (fract(rs) - .5) * .52 * ce, a = max(ln((.5 - abs(f)) / N * TAU * d, .034), ln(sp, .026) * step(d, R * .82 * gr)) * I(lim * (1. - smoothstep(.9, 1., k)) - d); o = paint(celGlow(vec3(.93, .95, 1.)) * .55, I(R * .8 * gr - d) * .16 * step(k, .95)); o = over(o, paint(mix(celMatter(vec3(1.), SUN), celGlow(vec3(1.)), .35), a * .95)); vec2 g = fract(vec2(rs, u)) - .5; o *= al; }
  else if (ty == ${D.STICKY}) { // a puddle: dark rim, flat body, window lights
    float en = smoothstep(0., .05, k) * (1. - smoothstep(.93, 1., k)), n = around(an, 8., seed * 20.), n2 = around(an, 17., seed * 5.), lim = R * en * (.74 + .20 * n + .05 * n2), x = lim - d, a = I(x); if (a < .01) discard; vec2 vd = normalize(cameraPosition.xz - P.xz); float side = dot(q / max(d, .01), vd), S = SUN; vec3 c = mix(C1 * .55, C1, I(x - .10 - .10 * (1. + side))); o = paint(celMatter(c, max(S, .3)), a * .88); float gl = I(x - .20) * I(.34 + .12 * n2 - x) * step(.45, -side) * step(.22, n2), g2 = step(.80, texture(tFxN, P.xz * vec2(.16, .30) + seed).r) * I(x - .5); o = over(o, paint(celMatter(vec3(1., .985, .93), max(S, .45)), max(gl, g2) * .85)); o *= al; }
  else if (ty == ${D.STATIC}) { // jagged rings that jump, and little plus signs
    float en = smoothstep(0., .08, k) * (1. - smoothstep(.9, 1., k)), t = floor(age * 6.), a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), rr = R * (.95 - .30 * f), N = floor(16. - 4. * f), u = (an / TAU + .5) * N + h11(t + f * 7.) , z = (abs(fract(u) - .5) * 2. - .5) * (h11(floor(u) + t * 3. + f) * .5 + .28), on = step(.36, h11(floor(u * .5) + t * 1.7 + f * 5.)); a = max(a, ln(d - rr + z, .05 - .008 * f) * on); }
    vec2 g = P.xz * 1.1, gi = floor(g), gf = fract(g) - .5; float s = step(.55, h11(dot(gi, vec2(3.1, 17.7)) + t * .37)), pl = max(step(abs(gf.x), .035) * step(abs(gf.y), .13), step(abs(gf.y), .035) * step(abs(gf.x), .13)) * s * step(d, R * .9); o = paint(celGlow(C1 * .5), I(R * .97 - d) * .12); o = over(o, paint(celGlow(mix(C1, vec3(1.), .55)), max(a, pl * .7))); o *= en * al; }
  else if (ty == ${D.SPORE}) { // mould: rings and dots, like mushrooms seen from above
    float en = smoothstep(0., .10, k) * (1. - smoothstep(.88, 1., k)), lim = R * en * (.86 + .14 * around(an, 9., seed * 20.)), S = SUN; o = paint(celMatter(C1 * .8, S), I(lim - d) * .34); vec2 g = P.xz * 1.05 + seed * 3., gi = floor(g), b = vec2(0.); float best = -1.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = gi + vec2(i, j); vec3 h = h31(dot(c, vec2(7.1, 57.3)) + seed); vec2 cc = c + .25 + .5 * h.xy; float cr = (.16 + .30 * h.z) * clamp((lim - length((cc - seed * 3.) / 1.05 - v0.xz) ) * 1.4, 0., 1.), x = cr - length(g - cc); if (x > best) { best = x; b = vec2(cr, h.z); } }
    float x = best / 1.05; if (best > -.5) { float R2 = b.x / 1.05; o = over(o, paint(celMatter(C1, S), I(x))); o = over(o, paint(celMatter(mix(C2, vec3(1.), .25), S), I(x - R2 * .25) * (1. - I(x - R2 * .5)))); o = over(o, paint(celMatter(C1 * .5, S), I(x - R2 * .75))); } o *= al; }
  else if (ty == ${D.TARGET}) { float en = smoothstep(0., .05, k) * (1. - smoothstep(.88, 1., k)), a = max(ln(d - R + .15, .07), max(ln(d - R * .62, .035), I(R * .10 - d))), f = abs(fract(an / TAU * 4. + .5) - .5) / 4. * TAU, tri = I((R - .25 - d) * .5 - f * d) * step(R * .72, d) * step(d, R - .25); a = max(a, tri) ; o = paint(celGlow(C1), I(R - .15 - d) * .10); o = over(o, paint(celGlow(C1), a * .9)); o *= en * al; }
  else if (ty == ${D.DUST}) { // wind drawn as comma strokes going round
    float en = smoothstep(0., .08, k) * (1. - smoothstep(.88, 1., k)), S = SUN, a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), rr = R * (.34 + .25 * f), u = (an / TAU) * (3. + f) - age * (.55 - .10 * f) + f * .37 - d * .08, v = fract(u), w = .20 * (1. + .3 * f) * sqrt(v) * (1. - v) * 2.4; a = max(a, I(w - abs(d - rr - .25 * sin(an * 2. + f)))); } o = paint(celMatter(C1, S), I(R * .96 - d) * .22); o = over(o, paint(celMatter(mix(C1, vec3(1.), .3), S), a * .85)); o = over(o, paint(celMatter(mix(C1, vec3(1.), .3), S), ln(d - R * .95, .05) * step(.45, fract(an / TAU * 18. - age * .5)))); o *= en * al; }
  else if (ty == ${D.PING}) { float b = fract(age * .8), a = max(I(.16 * (1. - b) - abs(d - R * (1. - pow(1. - b, 2.)) + .1)), ln(d - .5, .06)); o = paint(celGlow(mix(C1, vec3(1.), .2)), a * al * (1. - smoothstep(.9, 1., k))); }
  else if (ty == ${D.POOL}) { float n = .04 * sin(an * 5. + seed * 9.), m = (1. - ks), b = step(r, .36 * m + n) * .5 + step(r, .66 * m + n) * .3 + step(r, m - .04 + n) * .2; vec3 bg = texture(tOpaque, gl_FragCoord.xy / uResolution).rgb; o = vec4((bg + .02 * uInvExp) * C1 * b * p * 1.6 * al, 0.); }
  else if (ty == ${D.LINE}) { // one broad stroke torn into the ground, running ahead, drying from behind
    float u = (q.y + v1.z) / (2. * v1.z), fr = 1. - pow(1. - min(k * 3.4, 1.), 2.), tl = smoothstep(.35, 1., k), v = clamp((u - tl) / max(fr - tl, .001), 0., 1.), on = step(tl, u) * step(u, fr), n = texture(tFxN, vec2(u * .8 + seed, q.x * .35)).r; float w = v1.x * .42 * pow(sin(PI * pow(v, .6)), .6), a = on * I(w - abs(q.x) + (n - .5) * .3), dark = on * I(w * .55 - abs(q.x) + (n - .5) * .3), wl = v1.x * (.35 + .6 * clamp((fr - u) * 2.4, 0., 1.)), wing = on * I(.10 * (1. - k) + .02 - abs(abs(q.x) - wl)) * step(.35, n); o = paint(celMatter(C1 * 1.05, SUN), max(a, wing)); o = over(o, paint(vec3(.10, .07, .08) * (uCelShade + .4 * uCelKey), dark * .85)); o *= al; }
  else if (ty == ${D.RIPPLE}) { float a = 0., lum = step(.2, p); for (int i = 0; i < 3; i++) { float kk = clamp(k * 1.5 - float(i) * .17, 0., 1.), rr = R * (1. - pow(1. - kk, 1.8)) * .97, w = .13 * (1. - kk) * (1. - .22 * float(i)); a = max(a, I(w - abs(d - rr)) * step(.001, kk) * step(kk, .97) * step(kk * .8, around(an, 15., seed * 9. + float(i) * 5.) + .25)); } o = paint(lum > .5 ? celGlow(mix(C1, vec3(1.), .3)) : celMatter(C1, SUN), a * al); }
  else if (ty == ${D.ACTIVE}) { float ed = R - .2 - d, m = 1. - k; o = paint(celGlow(mix(C1, vec3(1.), .3)), max(I(.20 * m - abs(ed)), I(ed) * .28 * m * m) * al); }
  else if (ty == ${D.QUILT}) { // patches pop up one after another, running outward; four cloths, cream stitches
    float gs = p > 1.5 ? 1. : 1.25, gk = 1. - smoothstep(.86, 1., k), fr = R * 1.15 * (1. - pow(1. - min(k / .34, 1.), 1.7)), bk = R * 1.25 * smoothstep(.78, 1., k); vec2 g = P.xz / gs + seed, ci = floor(g), f = fract(g) - .5; vec2 cw = (ci + .5 - seed) * gs - v0.xz; float cd = length(cw), hh = h11(dot(ci, vec2(7.1, 57.3))), grow = clamp((fr - cd) * .9, 0., 1.); grow = grow < 1. ? grow * (1.9 - .9 * grow) : 1.; float gone = clamp((bk - cd) * .7, 0., 1.), sz = .5 * grow * (1. - gone); if (cd > R - .2 || sz < .02) discard; vec2 fa = abs(f); float ed = (sz - max(fa.x, fa.y)) * gs, a = I(ed - .012); if (a < .01) discard;
    int kind = int(hh * 4.); vec3 pal = hh < .25 ? C1 : hh < .5 ? C2 : hh < .75 ? vec3(.80, .52, .11) : vec3(.20, .42, .24); float hn = h11(hh * 91.); vec2 w = f / max(grow, .3); float pt = hn < .3 ? step(.5, fract(w.x * 4.)) : hn < .55 ? step(length(fract(w * 3.) - .5), .24) : hn < .8 ? mod(floor(w.x * 4. + 8.) + floor(w.y * 4. + 8.), 2.) : 0.; vec3 c = mix(pal, mix(pal, vec3(.96, .90, .78), .62), pt * .9); float st = I(.035 - abs(ed - .15)) * step(.42, fract((fa.x > fa.y ? f.y : f.x) * gs * 4.2)); c = mix(c, vec3(.98, .94, .86), st); float seam = max(st, I(.055 - ed)); a *= mix(1., mix(.06, .6, seam), clamp(max((fr - cd - 2.2) * .5, (k - .3) * 9.), 0., 1.)); /* a belt of cloth runs outward; behind it the seams stay and the road shows */ float S = SUN; o = paint(mix(celMatter(c, S), celGlow(c), .3), a * al); }
  else if (ty == ${D.SEAM}) { // broken along a line and put together with gold
    float hz = v1.z, c = .58, u = q.y / c + 40., i = floor(u), f = u - i, cx = mix(h11(i + seed * 31.), h11(i + 1. + seed * 31.), f) - .5, x = q.x - cx * .56, tp = clamp((hz - abs(q.y)) * 1.3, 0., 1.), h = h11(i * 2.3 + seed * 9.), h2 = h11(i * 5.1 + seed * 3.), sg = h2 > .5 ? 1. : -1.;
    float gr = step(q.y, -hz + 2. * hz * min(age / .12, 1.)), hot = p > .5 ? 1. - ks : smoothstep(.55, 1., k), w = (.045 + .05 * h) * tp * (p > .5 ? 1.7 * (1. - ks) : .8 + 1.3 * hot), a = I(w - abs(x) * .8), xs = x * sg, L = R * (.35 + .5 * h), br = step(0., xs) * step(xs, L) * I(w * .7 * (1. - xs / L) - abs((f - .4) * c - xs * .7));
    if (p > .5) { float sd = step(0., q.x), d1 = abs(q.x), s = q.y / .72 + 40. + sd * .37, id = floor(s), hh = h11(id * 1.7 + seed * 7. + sd * 4.), h3 = h11(id * 4.3 + seed * 5. + sd * 9.), g = abs(fract(s) - .28 - .44 * h3 - (hh - .5) * d1 * .5) * .72, e = 1. - pow(1. - min(ks * 3.5, 1.), 3.), T = R * (.18 + .95 * hh * hh) * tp * e * pow(1. - ks, .55), wd = .08 + .15 * h3; float sp = I(wd * (1. - d1 / max(T, .01)) * step(d1, T) - g) * step(d1, T); o = paint(celGlow(C1), sp); o = over(o, paint(celGlow(vec3(1., .96, .80)), I(wd * .5 * (1. - d1 / max(T * .8, .01)) - g) * step(d1, T * .8))); }
    else o = paint(celGlow(C1), I(w * 3.4 - abs(x)) * .22 * gr); o = over(o, paint(celGlow(C1), max(a, br) * gr)); o = over(o, paint(celGlow(vec3(1., .97, .86)), I(w * .42 - abs(x) * .8) * gr)); o *= al * (p > .5 ? 1. - smoothstep(.8, 1., k) : 1.); }
  else if (ty == ${D.BLOTCH}) { // ink on the floor: tongues, loose drops, a window in the wet, light along the rim
    float gr = p > .5 ? smoothstep(0., .05, k) * (1. - smoothstep(.94, 1., k)) : (1. - pow(1. - min(k * 6., 1.), 3.)) * sqrt(1. - smoothstep(.5, 1., k)), n = around(an, 9., seed * 40.), n2 = around(an, 21., seed * 13. + 2.), lim = R * gr * (.44 + .42 * n * n + .12 * n2), x = lim - d, S = SUN; float N = 13., s = (an / TAU + .5) * N, id = floor(s), h = h11(id + seed * 21.), dr = R * gr * (.80 + .18 * h), xd = R * gr * .075 * (.4 + h) - length(vec2((fract(s) - .5) / N * TAU * d, d - dr)); x = max(x, step(.35, h) * (xd + .5) + step(h, .35) * -9. - .5); if (x < -.12) discard;
    vec2 vd = normalize(cameraPosition.xz - P.xz); float side = dot(q / max(d, .01), vd); o = paint(celGlow(C2), I(x + .055) * .9); o = over(o, paint(celMatter(C1, .5 * S) + celGlow(C1) * .22, I(x - .01) * .95)); o = over(o, paint(celGlow(mix(C2, vec3(1.), .55)), I(x - .13 - .05 * n2) * I(.23 + .10 * n - x) * step(.35, -side) * .9)); float fl = step(.80, texture(tFxN, P.xz * .55 + seed + vec2(age * .02, 0.)).r) * I(x - .3); o = over(o, paint(celGlow(C2), fl * .55)); o *= al; }
  else if (ty == ${D.BLOT}) { // the floor runs into the point
    float op = 1. - pow(1. - min(age / .22, 1.), 3.), sh = smoothstep(.89, 1., k), n = around(an + age * .8, 13., seed * 9.), lim = R * op * (1. - .72 * sh * sh) * (.93 + .06 * n), x = lim - d, a = I(x); if (x < -.12) discard; float sw = an + 2.6 * log(max(d, .05)) + age * 3.4, s1 = fract(sw / TAU * 5.), s2 = fract(sw / TAU * 3. + age * .35 + .3), w1 = I((.5 - abs(s1 - .5) - .33 - .10 * r) * TAU / 5. * d * .5), w2 = I((.5 - abs(s2 - .5) - .43) * TAU / 3. * d * .5);
    o = paint(celGlow(C1) * .8, a * mix(.94, .70, r)); o = over(o, paint(celGlow(mix(C1, C2, .42)), a * w1 * step(.12, r) * .85)); o = over(o, paint(celGlow(mix(C2, vec3(1.), .35)), a * w2 * step(.2, r) * .9)); float g = step(.82, texture(tFxN, vec2(sw * .16, d * .22 - age * .0 + log(max(d, .05)) * .3) + seed).r); o = over(o, paint(celGlow(C2), a * g * .45)); o = over(o, paint(celGlow(C1) * .35, I(R * (.10 + .12 * k) * op - d))); o = over(o, paint(celGlow(C2), max(I(.09 - abs(x - .06)), ln(x - .30, .025) * .7))); o *= al; }
  else if (ty == ${D.AIMDISC}) { float R1 = R - AE, ed = R1 - d, N = max(12., floor(R1 * 6.)), u = abs(fract(an / TAU * N) - .5) / N * TAU * d, lit = mix(.35, 1., step(fract(an / TAU + .5), k + .001)), small = step(2.5, p);
    float br = p > .5 && p < 1.5 ? step(.38, fract(an / TAU * floor(R1 * 4. + 3.) + .5)) : 1., hat = AIMHATCH * I(ed - .34), tick = I(.032 - u) * step(.24, ed) * step(ed, .36 + .05 * R1) * (1. - small);
    o = paint(celGlow(C2), I(ed) * (.10 + .15 * hat + .16 * smoothstep(.55 + .12 * R1, 0., ed))); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74 * br));
    float mid = p > 1.5 && p < 2.5 ? max(I(.055 - abs(q.x - q.y) * .707), I(.055 - abs(q.x + q.y) * .707)) * I(min(.45, R1 * .5) - d) : max(I(.085 - d), ln(d - .21, .018) * .6) * (1. - small);
    o = over(o, paint(celGlow(C1), max(max(ln(ed - .075, .055) * br, tick * .8) * lit, mid * .95))); o *= al; }
  else if (ty == ${D.AIMLANE}) { float W = v1.x - AE, H = v1.z - AE, ed = min(W - abs(q.x), H - abs(q.y)), s = q.y + H, u = s / (2. * H), fade = smoothstep(0., min(.9 / max(2. * H, .9), .5), u), lit = mix(.35, 1., step(u, k + .001));
    if (p > 1.5) { /* a thread; 3: the sight of who has no cursor, thicker and with a tip */ float S = step(2.5, p), m = I(H - .05 - abs(q.y)), w = mix(.046, .068, S), c = fract(s * mix(1.5, 1.05, S) - age * .8), ds = smoothstep(.36, .40, c) * smoothstep(1., .96, c), a = abs(q.x), tp = (q.y - H + .42) + a * .85 - .22, tip = S * I(.36 - a);
      o = paint(INK, max(ln(q.x, w + .05) * ds * m, I(.115 - abs(tp)) * tip) * .62); o = over(o, paint(celGlow(C1), max(ln(q.x, w) * ds * m * lit, I(.06 - abs(tp)) * tip))); }
    else if (p > .5) { /* a run: left, right, left */ float st = .86, v = (s - age * .9) / st, i = floor(v), f = (fract(v) - .5) * st, side = mod(i, 2.) * 2. - 1., off = min(W * .42, .30), fx = q.x - side * off, foot = I(.145 - length(vec2(fx * 1.55, f - .07))), heel = I(.085 - length(vec2(fx * 1.25, f + .17))), ft = max(foot, heel) * I(H - abs(q.y) - .05);
      o = paint(celGlow(C2), I(ed) * (.10 + .14 * smoothstep(.5, 0., ed)) * fade); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74 * fade)); o = over(o, paint(celGlow(C1), max(ln(ed - .075, .05) * lit, ft * .85) * fade)); }
    else { float x = abs(q.x), c = fract((s + x * .75 - age * 1.5) / 1.5), wd = min(W * .55, .62), ch = step(.80, c) * I(wd - x), glow = smoothstep(W * .9, 0., x) * .07;
      o = paint(celGlow(C2), I(ed) * (.09 + glow + .15 * smoothstep(.5, 0., ed) + .10 * step(.55, c) * I(wd - x)) * fade); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74 * fade)); o = over(o, paint(celGlow(C1), max(ln(ed - .075, .055) * lit, ch * .62 * I(ed - .2)) * fade)); }
    o *= al; }
  else if (ty == ${D.AIMCONE}) { float R1 = R - AE, a = abs(atan(q.x, q.y)), side = d * sin(clamp(p - a, -1.57, 1.57)), ed = min(min(R1 - d, side), d - .55), c = fract((d - age * 1.5) / 1.5), ch = step(.82, c) * I(ed - .26), lit = mix(.35, 1., step((d - .55) / (R1 - .55), k + .001)), out_ = smoothstep(.2, 1., d / R1);
    o = paint(celGlow(C2), I(ed) * (.09 + .15 * smoothstep(.6, 0., ed) + .12 * step(.55, c) * I(ed - .26))); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74)); o = over(o, paint(celGlow(C1), max(ln(ed - .075, .055) * lit, ch * .5 * out_))); o *= al; }
  else if (ty == ${D.AIMREACH}) { float R1 = R - AE, n = floor(R1 * 5.), on = step(p > .5 ? .30 : .55, fract(an / TAU * n)); o = paint(INK, ln(d - R1, .05) * on * .45); o = over(o, paint(celGlow(C1), ln(d - R1, p > .5 ? .036 : .024) * on)); o *= al; }
  else if (ty == ${D.AIMPLATE}) { vec2 h = vec2(v1.x - AE, v1.z - AE), e = h - abs(q); float ed = min(e.x, e.y), lx = min(h.x * .5, .8), lz = min(h.y * .7, .6), corner = max(step(e.y, .16) * step(e.x, lx), step(e.x, .16) * step(e.y, lz)), edge = ln(ed - .07, .055), lit = mix(.35, 1., step((q.x + h.x) / (2. * h.x), k + .001)), cs = min(h.x, h.y * 1.5), yy = q.y - h.y * .12 + abs(q.x) * .62 - .14, chv = max(ln(yy, .058), ln(yy + .24, .036) * .6) * I(min(.55, cs * .6) - abs(q.x)) * I(ed - .1), hat = step(.72, fract((q.x + q.y) * .9 - age * .35)) * I(ed - .2);
    o = paint(celGlow(C2), I(ed) * (.14 + .10 * hat + .12 * smoothstep(.4, 0., ed))); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74)); o = over(o, paint(celGlow(C1), max(edge * mix(.42, 1., corner) * lit, chv))); o *= al; }
  else if (ty == ${D.AIMROAD}) { vec2 p0 = v5.xy, p1 = v5.zw, t0 = v6.xy, t1 = v6.zw; float a0 = dot(P.xz - p0, t0), a1 = dot(P.xz - p1, t1); if (a0 < 0. || a1 >= 0.) discard; float u = a0 / (a0 - a1); vec2 tt = normalize(mix(t0, t1, u)), D0 = p1 - p0, dd = P.xz - mix(p0, p1, u) - u * (1. - u) * ((1. - u) * (t0 * length(D0) - D0) - u * (t1 * length(D0) - D0)); float lat = abs(dd.x * -tt.y + dd.y * tt.x), s = mix(v7.x, v7.y, u), hw = v7.z, ed = min(hw - lat, min(s, v7.w - s)), c = fract((s + lat * .75 - age * 3.2) / 2.8), m = I(hw * .62 - lat);
    o = paint(celGlow(C2), I(ed) * (.11 + .12 * smoothstep(.55, 0., ed) + .12 * step(.55, c) * m)); o = over(o, paint(INK, I(.062 - abs(ed + .03)) * .74)); o = over(o, paint(celGlow(C1), max(ln(ed - .075, .055), step(.84, c) * m * .6 * I(ed - .2)))); o *= al; }
  if (o.a < .004 && max(o.r, max(o.g, o.b)) < .002) discard;
  gl_FragColor = o;
}`;

const ST = 32;
export interface DecalOpts { rot?: number; color2?: THREE.Color; p?: number; seed?: number; alpha?: number; hz?: number; delay?: number }
interface Live { type: number; x: number; y: number; z: number; r: number; hz: number; rot: number; c: THREE.Color; c2: THREE.Color; p: number; seed: number; alpha: number; t: number; dur: number; seg: Float32Array | null; box?: Float32Array }
const WHITE = new THREE.Color(1, 1, 1);

export class Decals {
  readonly mesh: THREE.Mesh; private readonly buf: Float32Array; private ib: THREE.InstancedInterleavedBuffer; private geo: THREE.InstancedBufferGeometry; private n = 0; private live: Live[] = []; private pool: Live[] = [];
  /** cap: so many at once, more are not drawn. order: what is pushed here lies over a pool of a lower one */
  constructor(scene: THREE.Scene, private ground: Pick<Ground, 'y'>, private readonly cap = 224, order = 10) {
    this.buf = new Float32Array(cap * ST); const box = new THREE.BoxGeometry(1, 1, 1); this.geo = new THREE.InstancedBufferGeometry(); this.geo.setIndex(box.index); this.geo.setAttribute('position', box.attributes.position);
    this.ib = new THREE.InstancedInterleavedBuffer(this.buf, ST, 1); this.ib.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 8; i++) this.geo.setAttribute('d' + i, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ ...PREMUL, uniforms: fxUniforms(), vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthTest: false, name: 'fx-decals' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.layers.set(LAYER.FX); this.mesh.visible = false; scene.add(this.mesh);
  }
  /** a decal that lives for `dur` seconds */
  add(type: number, x: number, z: number, r: number, color: THREE.Color, dur: number, o: DecalOpts = {}): Live {
    const l = this.pool.pop() ?? ({} as Live); l.type = type; l.x = x; l.y = this.ground.y(x, z); l.z = z; l.r = r; l.hz = o.hz ?? r; l.rot = o.rot ?? 0; l.c = color; l.c2 = o.color2 ?? WHITE; l.p = o.p ?? 0; l.seed = o.seed ?? Math.random(); l.alpha = o.alpha ?? 1; l.t = -(o.delay ?? 0); l.dur = dur; l.seg = null;
    if (this.live.length > 150) this.pool.push(this.live.shift()!); this.live.push(l); return l;
  }
  /** stretch of road between two path samples (part of a longer band [0..total], half width hw) */
  band(x0: number, z0: number, tx0: number, tz0: number, x1: number, z1: number, tx1: number, tz1: number, s0: number, s1: number, hw: number, total: number, color: THREE.Color, dur: number, p = 0): void {
    const l = this.add(D.WARNBAND, (x0 + x1) / 2, (z0 + z1) / 2, len2(x1 - x0, z1 - z0) / 2 + hw + 0.4, color, dur); const g = l.box ??= new Float32Array(12); g[0] = x0; g[1] = z0; g[2] = x1; g[3] = z1; g[4] = tx0; g[5] = tz0; g[6] = tx1; g[7] = tz1; g[8] = s0; g[9] = s1; g[10] = hw; g[11] = total; l.seg = g; l.p = p;
  }
  /** draw for this frame only (zones, telegraphs driven by the sim). k = progress 0..1 */
  push(type: number, x: number, y: number, z: number, r: number, hz: number, rot: number, c: THREE.Color, alpha: number, k: number, age: number, seed: number, c2: THREE.Color = WHITE, p = 0, seg: Float32Array | null = null): void {
    if (this.n >= this.cap) return; const b = this.buf, o = this.n++ * ST;
    b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = type; b[o + 4] = r; b[o + 5] = Math.min(6, 1.6 + r * 0.35); b[o + 6] = hz; b[o + 7] = rot; b[o + 8] = c.r; b[o + 9] = c.g; b[o + 10] = c.b; b[o + 11] = alpha; b[o + 12] = k; b[o + 13] = age; b[o + 14] = seed; b[o + 15] = 0; b[o + 16] = c2.r; b[o + 17] = c2.g; b[o + 18] = c2.b; b[o + 19] = p;
    if (seg) b.set(seg, o + 20);
  }
  flush(dt: number): void {
    let w = 0; for (const l of this.live) { l.t += dt; if (l.t >= l.dur) { this.pool.push(l); continue; } this.live[w++] = l; if (l.t >= 0) this.push(l.type, l.x, l.y, l.z, l.r, l.hz, l.rot, l.c, l.alpha, l.t / l.dur, l.t, l.seed, l.c2, l.p, l.seg); } this.live.length = w;
    const n = this.n; this.n = 0; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * ST); this.ib.needsUpdate = true; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
