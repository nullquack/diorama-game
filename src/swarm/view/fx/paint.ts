/**
 * What the night draws on the ground itself: danger that fills up, the light of the lantern, cold, storms, staves, the circles of the shrines.
 * Boxes that read the opaque depth buffer, like src/view/fx/decals.ts, with two differences that a crowd of 400 asks for:
 *   - our own fields RECOLOUR the ground instead of covering it (what lies there stays readable), only their rims are painted;
 *   - danger lies on the ground: a figure is always above it (depth, by its exact shape), and through a crowd only the outline is seen, never the filled inside.
 * One program, two calls: ours below, danger above everything else that shines.
 */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { GUARD, uGuard } from './guard';
import { FX_FRAG, FX_PARS, PREMUL, fxUniforms } from '@/view/fx/common';

export const PK = {
  /** circle that will hurt; k = how full */ TELL: 0, /** the same as a lane along +z: r = half width, hz = half length */ LANE: 1, /** under something that flies at us */ MARK: 2, /** ring that closes; r outer, p0 = present radius 0..1 */ NOOSE: 3, /** ground that hurts: p0 = 0 hot, 1 spores, 2 slows */ BAD: 4,
  /** circle of the lantern; p0 = heat 0..1, p2 = beat */ LIGHT: 5, COLD: 6, /** p0 = 0 storm, 1 whirl of a top or a gust */ GALE: 7, /** staff lines at the rim; p0 = 1 sleepy */ STAFF: 8, /** draws in */ MAW: 9, /** beam along +z from the near end: p0 = half width at the far end / near end, p1 = 1: line through everything */ BEAM: 10,
  /** p0: 0 waiting, 1 busy, 2 done; k = progress */ CIRCLE: 11, /** the Hour Bell: twelve strokes that light up one after the other; k = age 0..1 */ DIAL: 12, /** under a find */ FIND: 13, /** splash of ink */ SPLAT: 14, /** a ring that runs outward, k 0..1, p0 = tails */ WAVE: 15, /** licking rim, the middle stays open; p0 = 1 pulls in */ BLAZE: 16, /** low smoke */ REEK: 17, LAVA: 18, ICE: 19, /** thin ring with ticks round a figure */ HALO: 20, SEAM: 21, /** plain shadow of something in the air */ SHADE: 22, /** where a fist came down: four knuckles and the back of a hand, k = age 0..1 */ PRINT: 23,
} as const;

const VERT = /* glsl */`
attribute vec4 d0, d1, d2, d3, d4, d5; varying vec3 vW; flat varying vec4 v0, v1, v2, v3, v4, v5; varying float vPx; uniform vec2 uResolution;
void main(){ vec3 q = position * vec3(d1.x, d1.y, d1.z) * 2.; float s = sin(d1.w), c = cos(d1.w); vec3 w = vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + d0.xyz; vW = w; v0 = d0; v1 = d1; v2 = d2; v3 = d3; v4 = d4; v5 = d5; vPx = 2. / (projectionMatrix[1][1] * uResolution.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const FRAG = /* glsl */`
varying vec3 vW; flat varying vec4 v0, v1, v2, v3, v4, v5; varying float vPx; uniform float uCalm;
${FX_PARS}${FX_FRAG}${GUARD}
float px;
float I(float d){ return clamp(d / px * .5 + .5, 0., 1.); }
float ln(float d, float w){ float m = max(w, px * .7); return I(m - abs(d)) * min(1., .35 + w / m); }
vec4 paint(vec3 c, float a){ return vec4(c * a, a); }
vec4 over(vec4 a, vec4 b){ return b + a * (1. - b.a); }
float around(float an, float n, float s){ float u = (an / TAU + .5) * n, i = floor(u), f = u - i; f = f * f * (3. - 2. * f); return mix(h11(mod(i, n) + s), h11(mod(i + 1., n) + s), f); }
vec2 kites(vec2 q, float R, float n, float rin, float s, float cut){ float an = atan(q.y, q.x) + s, d = length(q), cell = TAU / n, id = floor(an / cell + .5), f = an - id * cell, h = h11(mod(id, n) + s * 17.), tip = R * mix(.80, 1., h), hf = cell * .5; vec2 A = vec2(tip, 0.), B = R * rin * vec2(cos(hf), sin(hf)), e = normalize(B - A), nn = vec2(e.y, -e.x), p = d * vec2(cos(f), abs(sin(f))); return vec2(min(-dot(p - A, nn), d - cut), step(0., f)); }
/** broken line round a circle: n dashes, 'on' share of each */
float dash(float an, float n, float on, float turn){ return step(fract((an / TAU + .5) * n + turn), on); }
vec3 seen(){ return texture(tOpaque, gl_FragCoord.xy / uResolution).rgb; }
/** the ground in another light: its drawing stays, only its colour changes. b = how much brighter */
vec3 lit(vec3 tint, float b){ vec3 g = seen(); float l = dot(g, vec3(.3, .55, .15)); return mix(g, vec3(l), .45) * tint * b + tint * .012 * uInvExp; }
void main(){
  int ty = int(v0.w + .5); float dz = sceneDepth(); vec3 ray = vW - cameraPosition, fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), P = cameraPosition + ray * (dz / dot(ray, fwd));
  float mark = texture(tOpaque, gl_FragCoord.xy / uResolution).a * 7.2165, body = step(5., mark) * step(mark, 7.1); /* the ink of figures and pests (cel.ts): their exact shape, down to the feet */
  float above = P.y - groundY(P.xz), thru = 0.; bool shines = ty == ${PK.BEAM} || ty == ${PK.LIGHT};
  if (above > (shines ? 2.6 : .27) || body > .5 && ty <= ${PK.NOOSE}) { if (ty > ${PK.NOOSE}) discard; float y = v0.y - 1.; for (int i = 0; i < 3; i++) { P = cameraPosition + ray * ((y - cameraPosition.y) / ray.y); y = groundY(P.xz); } thru = 1.; dz = dot(P - cameraPosition, fwd); } /* somebody stands there: only the edge of the danger goes on across him (ins = share of the filled inside) */
  gl_FragDepth = (uCamNearFar.y - uCamNearFar.x * uCamNearFar.y / max(dz - 9., uCamNearFar.x * 1.01)) / (uCamNearFar.y - uCamNearFar.x); /* before everything but the shapes of the figures, which stand 14 units before themselves (ontop.ts) */
  float bd = boundD(P.xz); if (bd < 0. || thru < .5 && above < (bd < .35 ? -.12 : -.9)) discard;
  vec3 L = P - v0.xyz; vec2 q = vec2(L.x * cos(v1.w) - L.z * sin(v1.w), L.x * sin(v1.w) + L.z * cos(v1.w)); if (abs(q.x) > v1.x || abs(q.y) > v1.z) discard;
  float k = v3.x, age = v3.y, seed = v3.z, R = v3.w; px = max(vPx * dz, .004) * .8;
  float d = length(q), r = d / R, an = atan(q.y, q.x), tw = floor(age * 12. + .001); vec3 C1 = v2.rgb, C2 = v4.rgb; float al = v2.a, p0 = v4.w, p1 = v5.x; vec4 o = vec4(0.);
  if (ty == ${PK.TELL} || ty == ${PK.LANE}) { // flat red-orange, hatched, between two lines of ink; the ground under it is darkened, more the brighter it is, so that it reads on snow and on sand. Paint rises until it is full, then it strikes
    float ed, lead, pat; bool lane = ty == ${PK.LANE};
    if (lane) { float len = v1.z * 2. - .6, s = q.y + len * .5, hw = R; ed = min(hw - abs(q.x), min(s, len - s)); lead = s - len * k; pat = step(fract((s + abs(q.x) * .85 - age * 7.) / 2.5), .36); }
    else { ed = R - d; lead = d - R * sqrt(k); pat = I((.5 - abs(fract((P.x + P.z) * .5) - .5) * 2.) * .5); }
    float wo = min(max(.13, px * 2.2), .26), day = 1. - uNight, br = smoothstep(.16, .5, dot(seen(), vec3(.3, .55, .15)) / uInvExp); if (ed < -wo - px) discard; float ins = body > .5 ? 0. : mix(1., .28, thru), in_ = I(ed) * step(.01, ins), fill = I(-lead), born = smoothstep(0., .05, k), hot = smoothstep(.86, .9, k) * (1. - .5 * uCalm);
    float a = in_ * (.20 + .10 * pat + fill * (.24 + .14 * pat)); a = mix(a, in_ * .78, hot) * ins; vec3 red = mix(C1, vec3(1., .16, .035), hot);
    o = paint(vec3(.09, .012, .022) * uInvExp, in_ * (.10 + .38 * br) * ins); o = over(o, paint(celGlow(red), a)); vec3 cream = mix(C1, vec3(1., .92, .76), .9);
    o = over(o, paint(celGlow(cream), I(.075 - abs(lead + .075)) * step(.30, ed) * step(.02, k) * mix(.95, .5, thru) * step(.01, ins)));
    float w = (.13 + .06 * hot) * clamp(R * .9, .5, 1.); o = over(o, paint(vec3(.05, .008, .018) * uInvExp, I(ed + wo) * I(w * 2. + .07 - ed) * mix(.88, .42, thru))); o = over(o, paint(celGlow(mix(mix(C1, vec3(1., .30, .06), .3), vec3(.93, .055, .02), day * .65)), I(ed) * I(w * 2. - ed) * mix(1., .5, thru))); o = over(o, paint(celGlow(cream), ln(ed - w * 2. - .07, .028 + .05 * hot) * mix(.8, .0, thru)));
    o *= born * al; }
  else if (ty == ${PK.MARK}) { float b = .5 + .5 * sin(age * 14.); o = paint(vec3(.05, .01, .015) * uInvExp, I(R - d) * .66 * (1. - body)); o = over(o, paint(celGlow(C1), ln(d - R * (.80 + .08 * b), .055))); o *= al * mix(1., .55, thru); }
  else if (ty == ${PK.NOOSE}) { float rr = R * p0, x = d - rr, n = floor(rr * 2.4), u = (an / TAU + .5) * n, f = abs(fract(u) - .5) * TAU / n * d, tri = I((.55 - abs(x - .1)) * .5 - f + .1) * step(-.5, x) * step(x, .65); o = paint(celGlow(C1), I(x) * step(.42 + .55 * x / (1.5 + 1.1 * h11(mod(floor((an / TAU + .5) * floor(n * .5) - x * .22), floor(n * .5)))), fract((an / TAU + .5) * floor(n * .5) - x * .22)) * .26); o = over(o, paint(vec3(.05, .01, .015) * uInvExp, I(.26 - abs(x)) * .85)); o = over(o, paint(celGlow(C1), max(ln(x, .10), tri))); o = over(o, paint(celGlow(vec3(1., .9, .72)), ln(x + .2, .03) * .8)); o *= al * mix(1., .6, thru); }
  else if (ty == ${PK.BAD}) { // ground that belongs to the others: a broken red-orange rim always, and a body of its own
    float en = smoothstep(0., .1, k) * (1. - smoothstep(.9, 1., k)), n = around(an, 9., seed * 20.), lim = R * en * (.88 + .10 * n), x = lim - d; vec2 g = P.xz * 1.5 + seed * 7., gi = floor(g), gf = fract(g) - .5; float h = h11(dot(gi, vec2(7.1, 57.3)) + seed); vec2 of = (h31(h * 91.).xy - .5) * .5; float rad = (.12 + .2 * h) * (.8 + .2 * sin(age * 3. + h * 20.)), dots = I((rad - length(gf - of)) / 1.5);
    o = paint(lit(C1, .75), I(x) * .75); o = over(o, paint(celGlow(C2), dots * I(x - .25) * .8)); o = over(o, paint(vec3(.05, .008, .018) * uInvExp, I(x + .10) * I(.22 - x) * .7)); o = over(o, paint(celGlow(vec3(1., .27, .08)), ln(x - .08, .055) * mix(1., dash(an, floor(R * 7.), .6, age * .2), step(1.5, p0)) * .95)); o *= al; }
  else if (ty == ${PK.LIGHT}) { // nothing is covered: the ground is lit, and the rim is a line of small tongues that turn
    float n = floor(R * 7.), u = (an / TAU + .5) * n + age * .7, id = floor(u), h = h11(mod(id, n) + floor(age * 7.) * .37), f = abs(fract(u) - .5) * TAU / n * d, x = d - R, tall = .14 + .42 * h * (.4 + p0), lick = I((.10 + .22 * h * p0) * pow(clamp(1. - x / tall, 0., 1.), .7) - f) * step(0., x) * step(x, tall);
    float ground = step(above, .27), in_ = I(-x); vec3 g = seen(); o = vec4((g + .006 * uInvExp) * C1 * in_ * (.16 + .13 * step(d, R * .62) + .20 * v5.y), 0.) * al; float e = ground * al; o = over(o, paint(celGlow(C2), max(ln(x, .035) * .9, lick * step(.35, h)) * e)); o = over(o, paint(celGlow(mix(C2, C1, .5)), ln(x + .20, .018) * dash(an, n * .5, .55, -age * .25) * .6 * e)); }
  else if (ty == ${PK.COLD}) { float en = smoothstep(0., .06, k) * (1. - smoothstep(.92, 1., k)), n = floor(9. + R * 3.2); vec2 A = kites(q, R * en, n, .87, seed * 6., 0.), B = kites(q, R * .985 * en, n, .80, seed * 11. + 1., 0.); float in_ = I(A.x); vec3 hi = vec3(.93, .985, 1.);
    o = paint(lit(vec3(.72, .96, 1.32), 1.22), in_ * .62); float rim = I(d - R * .86 * en); o = over(o, paint(celGlow(mix(C1 * .62, C1, A.y)), in_ * rim * .55)); o = over(o, paint(celGlow(mix(C1, hi, B.y)), I(B.x) * I(d - R * .93 * en) * .8)); o = over(o, paint(celGlow(hi), ln(A.x - .03, .022) * .85));
    vec2 g = P.xz * .55 + seed, gi = floor(g), gf = fract(g) - .5; float h = h11(dot(gi, vec2(7.1, 57.3))); gf = rot2(gf - (h31(h * 77.).xy - .5) * .5, h * 6.); float ga = atan(gf.y, gf.x), arm = abs(fract(ga / TAU * 6. + .5) - .5) / 6. * TAU * length(gf); o = over(o, paint(celGlow(hi), step(.62, h) * step(length(gf), .20 + .08 * h) * I((.026 - arm) * 1.8) * in_ * .55)); o *= al; }
  else if (ty == ${PK.GALE}) { // wind drawn as a few comma strokes along the rim; the inside stays open
    float en = smoothstep(0., .08, k) * (1. - smoothstep(.9, 1., k)), a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), rr = R * (.64 + .13 * f), m = 3. + mod(f, 2.), u = (an / TAU) * m - age * (.85 - .16 * f) + f * .37 - d * .04, v = fract(u), h = h11(floor(u) + f * 7. + seed), w = (.05 + .014 * R) * (.5 + .5 * h) * sqrt(v) * (1. - v) * 2.4; a = max(a, I(w - abs(d - rr - .30 * sin(an * 2. + f + seed * 9.))) * step(.25, h)); }
    float edge_ = R * (.97 + .02 * sin(an * 7. + age * 5.)) - d; o = paint(lit(mix(vec3(1.), C1, .7) * 1.02, 1.12), I(edge_) * .3 * step(p0, .5)); o = over(o, paint(celGlow(C2), a * step(0., edge_) * .95)); o = over(o, paint(celGlow(C2), ln(edge_ - .05, .05) * dash(an, 24., .55, -age * .9) * .85)); o *= en * al; }
  else if (ty == ${PK.STAFF}) { float sp = .20 + .006 * R, wv = .09 * sin(an * 6. + age * 3. + seed * 6.), u = d - R + wv, a = 0.; for (int i = 0; i < 5; i++) a = max(a, ln(u + float(i) * sp, .030)); float n = max(4., floor(R * .9)), bar = step(-4. * sp, u) * step(u, 0.) * ln((abs(fract((an / TAU) * n + seed) - .5)) * TAU / n * d, .05), band = I(u + 4. * sp + .16) * I(.16 - u); o = paint(lit(C1, 1.5), band * .45); o = over(o, paint(celGlow(mix(C1, vec3(1.), .25)), max(a, bar) * .95)); o *= al; }
  else if (ty == ${PK.MAW}) { // ink on its way to the middle
    float en = smoothstep(0., .10, k) * (1. - smoothstep(.90, 1., k)), n = around(an + d * .5 - age * 1.4, 9., seed * 20.), lim = R * en * (.80 + .18 * n), x = lim - d, a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), u = (an / TAU) * 3. + log(max(d, .05)) * 1.15 + age * (1.5 + .2 * f) + f * .33, v = fract(u); a = max(a, step(.62 + .12 * f, v) * I(d - R * .16) * step(.3, h11(floor(u) + f * 3. + seed))); }
    o = paint(C1 * .08 * uInvExp, I(x) * .62); o = over(o, paint(celGlow(C1), a * I(x - .1) * .55)); o = over(o, paint(vec3(.008, .004, .02) * uInvExp, I(R * .22 * en - d))); o = over(o, paint(celGlow(C2), max(ln(x, .06), ln(d - R * .22 * en, .035)))); o *= al; }
  else if (ty == ${PK.BEAM}) { float len = v1.z * 2. - .6, s = (q.y + len * .5) / len, hw = R * mix(1., max(p0, .01), clamp(s, 0., 1.)), x = hw - abs(q.x); if (s < 0. || s > 1. || x < 0.) discard; float gr = step(above, .27), tick = step(fract((q.y * .55 - age * 6.) + abs(q.x) / hw * .25), .16), fade = mix(1. - s * .55, 1., p1), core = I(hw * .34 - abs(q.x)); vec3 g = seen(); o = vec4((g * .8 + .055 * uInvExp) * C1 * (.65 + .75 * core + .35 * tick * core) * fade, 0.) * al; o = over(o, paint(celGlow(C1), max(ln(x - .04, .035) * .85, core * .10) * fade * gr * al)); o = over(o, paint(celGlow(C2), I(hw * .09 - abs(q.x)) * fade * .8 * gr * al)); }
  else if (ty == ${PK.CIRCLE}) { float busy = step(.5, p0) * step(p0, 1.5), done = step(1.5, p0), n = floor(R * 5.), a01 = fract(.75 - an / TAU), on = step(a01, k), x = d - R, thin = ln(x, .035) * mix(dash(an, n, .62, age * .12), 1., done), q4 = abs(fract(an / TAU * 4.) - .5) / 4. * TAU * d, tick = I(.10 - q4) * I(.22 - abs(x)); vec3 g = seen();
    o = vec4((g + .005 * uInvExp) * C1 * I(-x) * (.06 + .16 * busy) * al, 0.); float bar = I(.13 - abs(x + .30)) * busy; o = over(o, paint(C1 * .10 * uInvExp, bar * .55 * al)); o = over(o, paint(celGlow(C2), bar * on * al)); o = over(o, paint(celGlow(C1), max(thin * mix(.85, .45, done), tick * (1. - done) * .9) * al)); float rn = fract(age * .6); o = over(o, paint(celGlow(C1), ln(d - R * (1. - rn), .03) * busy * (1. - rn) * rn * 2.6 * al)); }
  else if (ty == ${PK.DIAL}) { // twelve strokes in a ring, every third one longer; they light up in turn, all within the first third
    float gr = 1. - pow(1. - min(k * 3.2, 1.), 3.), out_ = 1. - smoothstep(.62, 1., k), rr = R * (.86 + .14 * gr), u = (an / TAU + .5) * 12., f = abs(fract(u + .5) - .5) / 12. * TAU * d, id = mod(floor(u + .5) + 3., 12.), big = step(mod(id, 3.), .5), l0 = rr * mix(.84, .70, big), on = step(id / 12., k * 3.4), w = (big > .5 ? .10 : .055) * R * .13 + .03, tk = I(w * (d > l0 ? 1. : 0.) * (.45 + .55 * (d - l0) / (rr - l0)) - f) * step(l0, d) * step(d, rr * .95) * on;
    float rim = max(ln(d - rr, .07), ln(d - rr * .66, .02)); o = paint(lit(C1, 1.35), I(rr - d) * .30); o = over(o, paint(celGlow(C1), rim)); o = over(o, paint(celGlow(mix(C1, C2, .55)), tk)); o *= out_ * al; }
  else if (ty == ${PK.BLAZE}) { // our fire: hardly any soot, a rim of small golden tongues with a pale root
    float en = smoothstep(0., .05, k) * (1. - smoothstep(.92, 1., k)), lim = R * (.86 + .10 * around(an, 11., seed * 30.)) * sqrt(en), N = floor(7. + R * 5.), u = (an / TAU + .5) * N + age * .35, f = abs(fract(u) - .5) * 2., h = h11(mod(floor(u), N) + floor(age * 7.) * .37 + seed * 9.), y = lim + (.10 + .26 * h) * (1. - f) - d; if (y < -.06) discard;
    float in_ = I(lim - d), root = I(d - lim + .10); o = paint(vec3(.10, .07, .05) * (uCelShade + .4 * uCelKey), in_ * .15); o = over(o, paint(celGlow(vec3(1., .84, .22)), in_ * .07)); if (p0 > .5 && al > .6) { float v = fract((an / TAU) * 3. + log(max(d, .05)) * .9 + age * 1.1); o = over(o, paint(celGlow(vec3(1., .90, .45)), step(.93, v) * in_ * I(d - R * .5) * .6)); }
    o = over(o, paint(celGlow(vec3(1., .77, .08)), I(y) * root * .95)); o = over(o, paint(celGlow(vec3(1., .97, .74)), I(y - .05 - .06 * h) * I(d - lim + .055) * .95)); o *= al; }
  else if (ty == ${PK.REEK}) { float en = smoothstep(0., .10, k) * (1. - smoothstep(.86, 1., k)), n = max(7., floor(TAU * R / 1.3)), u = (an + age * .15 + seed * 6.) / TAU * n, sc = abs(fract(u) - .5) * 2., lim = R * (.55 + .45 * en) - .30 * sc * sc, x = lim - d; o = paint(lit(C1, 1.35), I(x) * .72); o = over(o, paint(celGlow(C1), I(x - .5 - .2 * sin(u * TAU * .5)) * .12)); o = over(o, paint(celGlow(mix(C1, vec3(1.), .4)), I(.07 - abs(x - .07)) * .8)); o *= al * en; }
  else if (ty == ${PK.LAVA}) { float en = smoothstep(0., .1, k) * (1. - smoothstep(.9, 1., k)), n = around(an, 9., seed * 20.), lim = R * en * (.82 + .16 * n), x = lim - d; if (I(x) < .01) discard; float g = texture(tFxN, P.xz * .22 + seed).b, h = texture(tFxN, P.xz * .13 + seed + age * .02).r; o = paint(vec3(.05, .025, .035) * uInvExp, I(x) * .92); o = over(o, paint(celGlow(mix(vec3(.96, .22, .03), vec3(1., .74, .24), step(.55, h))), step(g, .20) * I(x - .2))); o = over(o, paint(celGlow(vec3(1., .30, .05)), I(x) * I(.26 - x))); o = over(o, paint(celGlow(vec3(1., .80, .36)), I(x) * I(.09 - x))); o *= al; }
  else if (ty == ${PK.ICE}) { float en = smoothstep(0., .1, k) * (1. - smoothstep(.9, 1., k)); vec2 A = kites(q, R * en, floor(9. + R * 2.), .8, seed * 6., 0.); float s1 = fract((q.x * .8 + q.y * .5) * .5 + seed), sh = step(.86, s1) * step(.3, texture(tFxN, P.xz * .1).r); o = paint(lit(vec3(.70, .92, 1.25), 1.35), I(A.x) * .85); o = over(o, paint(celGlow(vec3(.90, .97, 1.)), I(A.x) * sh * .5)); o = over(o, paint(vec3(.05, .008, .018) * uInvExp, ln(A.x - .05, .11) * .6)); o = over(o, paint(celGlow(vec3(1., .42, .16)), ln(A.x - .05, .045) * dash(an, floor(R * 7.), .55, 0.) * .9)); o *= al; }
  else if (ty == ${PK.HALO}) { float x = d - R; o = paint(celGlow(C1), max(ln(x, .05) * dash(an, 3., .80, age * .5), ln(x + .16, .022) * dash(an, 24., .5, -age * .5) * .8) * al); if (k < 1.) o = over(o, paint(celGlow(C2), ln(x, .085) * step(fract(.75 - an / TAU), k) * al)); }
  else if (ty == ${PK.SEAM}) { float en = min(1., age * 9.) * (1. - smoothstep(.75, 1., k)), len = v1.z * 2. - .6, s = (q.y + len * .5) / len, zz = (abs(fract(q.y * .9 + seed) - .5) * 2. - .5) * R * .55, w = (.05 + .07 * R) * sin(PI * clamp(s, 0., 1.)) * en + .02, in_ = step(0., s) * step(s, 1.), a = I(w - abs(q.x - zz)), fork = I(w * .5 - abs(q.x - zz * -1.6)) * step(.5, fract(q.y * .45 + seed)); o = paint(lit(C1, 1.6), I(R - abs(q.x)) * .35 * en); o = over(o, paint(celGlow(C1), max(a, fork))); o = over(o, paint(celGlow(C2), I(w * .4 - abs(q.x - zz)))); o *= al * in_; }
  else if (ty == ${PK.SHADE}) o = paint(uCelShade * .10, I(R - d) * al);
  else if (ty == ${PK.PRINT}) { // pressed into the ground: dark inside, a lit lip on the side away from the eye's light
    float en = smoothstep(0., .03, k) * (1. - smoothstep(.68, 1., k)), m = 9.; vec2 p = q / R; for (int i = 0; i < 4; i++) { float fi = float(i), up = (i == 1 || i == 2) ? .09 : 0.; m = min(m, length((p - vec2((fi - 1.5) * .43, .34 + up)) * vec2(1., .78)) - .185); } vec2 b = abs(p - vec2(0., -.28)) - vec2(.60, .24); m = min(m, length(max(b, 0.)) - .13);
    float in_ = I(-m * R); o = paint(vec3(.9) * uCelShade * .13, in_ * .62); o = over(o, paint(lit(C1, 1.25), I(.07 - abs(m * R - .07)) * .75)); o *= al * en; }
  if (ty == ${PK.COLD} || ty == ${PK.GALE} || ty == ${PK.STAFF} || ty == ${PK.MAW} || ty == ${PK.SPLAT} || ty == ${PK.WAVE} || ty == ${PK.BLAZE} || ty == ${PK.REEK} || ty == ${PK.SEAM}) o *= guard();
  if (o.a < .004 && max(o.r, max(o.g, o.b)) < .002) discard;
  gl_FragColor = o;
}`;

const ST = 24;
const WHITE = new THREE.Color(1, 1, 1);
export class Paint {
  readonly mesh: THREE.Mesh; private buf: Float32Array; private ib: THREE.InstancedInterleavedBuffer; private geo: THREE.InstancedBufferGeometry; private n = 0;
  constructor(scene: THREE.Scene, private cap: number, order: number, calm: THREE.IUniform, name: string, /** never over a figure, by its exact shape */ behind = false) {
    this.buf = new Float32Array(cap * ST); const box = new THREE.BoxGeometry(1, 1, 1); this.geo = new THREE.InstancedBufferGeometry(); this.geo.setIndex(box.index); this.geo.setAttribute('position', box.attributes.position);
    this.ib = new THREE.InstancedInterleavedBuffer(this.buf, ST, 1); this.ib.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 6; i++) this.geo.setAttribute('d' + i, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ ...PREMUL, uniforms: fxUniforms({ uCalm: calm, uGuard }), vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthTest: behind, name: 'swarm-paint' }));
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.layers.set(LAYER.FX); this.mesh.visible = false; scene.add(this.mesh);
  }
  /** for this frame only. r = radius or half width, k = progress 0..1, hz = half length for lanes and beams (then x, z is the middle) */
  push(kind: number, x: number, y: number, z: number, r: number, c1: THREE.Color, c2: THREE.Color = WHITE, alpha = 1, k = 0, age = 0, seed = 0, p0 = 0, p1 = 0, rot = 0, hz = 0, p2 = 0): void {
    if (this.n >= this.cap || alpha <= 0.004 || r <= 0.02) return; const b = this.buf, o = this.n++ * ST, m = kind === PK.LIGHT || kind === PK.FIND ? r * 1.3 + 0.55 : hz ? r + 0.3 : r + 0.35;
    b[o] = x; b[o + 1] = y + 1; b[o + 2] = z; b[o + 3] = kind; b[o + 4] = m; b[o + 5] = Math.min(6, 3 + r * 0.25); b[o + 6] = hz ? hz + 0.3 : m; b[o + 7] = rot; b[o + 8] = c1.r; b[o + 9] = c1.g; b[o + 10] = c1.b; b[o + 11] = alpha;
    b[o + 12] = k; b[o + 13] = age; b[o + 14] = seed; b[o + 15] = r; b[o + 16] = c2.r; b[o + 17] = c2.g; b[o + 18] = c2.b; b[o + 19] = p0; b[o + 20] = p1; b[o + 21] = p2; b[o + 22] = 0; b[o + 23] = 0;
  }
  get count(): number { return this.n; }
  flush(): void { const n = this.n; this.n = 0; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * ST); this.ib.needsUpdate = true; } }
  dispose(): void { this.mesh.removeFromParent(); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
