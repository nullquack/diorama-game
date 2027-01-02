/** Lines drawn on the ground: range (round or a cone, with wings on it where it reaches the air, and a mark that says where the tower aims and by which rule), the rim round a site with its gauge of poured coins, the ring that fills toward the great moment of an awakened tower, whose tower it is, the edge of the Lamp's light. Projected through the opaque depth, so they follow any terrain. One instanced draw. */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { FX_FRAG, FX_PARS, PREMUL, fxUniforms } from '../fx/common';

const CAP = 160, ST = 16;
export const RING = { RANGE: 0, ROUND: 1, SILL: 2, LIGHT: 3, ACT: 4, OWNER: 5 } as const;
/** what lies on a range ring. `wings`: it reaches what flies · `half`: half the angle of a cone, `dir` = where it looks (world, 0 = +Z, toward +X) · `dashed`: nobody is hit from here, somebody flies out · `mark` 1 first 2 strongest 3 flyers: how it aims, set at `dir` */
export interface RangeLook { wings?: boolean; half?: number; dir?: number; dashed?: boolean; mark?: 0 | 1 | 2 | 3; w?: number; grow?: number }
const VERT = /* glsl */`
attribute vec4 d0, d1, d2, d3; varying vec3 vW; varying vec4 v0, v1, v2, v3; varying float vPx; uniform vec2 uResolution;
void main(){ float R = d1.x, h = d0.w < .5 || d0.w > 2.5 ? min(9., 2.5 + R*.45) : 1.6; vec3 q = position*vec3(R, h, R)*2.; vec3 w = q + d0.xyz; vW = w; v0 = d0; v1 = d1; v2 = d2; v3 = d3; vPx = 2./(projectionMatrix[1][1]*uResolution.y); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`;
const FRAG = /* glsl */`
varying vec3 vW; varying vec4 v0, v1, v2, v3; varying float vPx;
${FX_PARS}${FX_FRAG}
void main(){
  float dz = sceneDepth(); vec3 ray = vW - cameraPosition, fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vec3 P = cameraPosition + ray*(dz/dot(ray, fwd)); vec2 q = P.xz - v0.xz; float R = v1.x; if (max(abs(q.x), abs(q.y)) > R) discard;
  float above = P.y - groundY(P.xz), fit = (1. - smoothstep(.55, .75, above))*smoothstep(-1.4, -.9, above)*smoothstep(0., .3, boundD(P.xz)); if (fit < .01) discard;
  int ty = int(v0.w + .5); vec3 C = v2.rgb, INK = C*vec3(.26, .16, .22); float al = v2.a, px = max(vPx*dz, .004)*.75, d = length(q); vec4 o = vec4(0.);
  #define LINE(x, w) (1. - smoothstep(-px, px, abs(x) - (w)))
  if (ty == ${RING.RANGE}) { // one firm line, a fine ink edge outside, notches that wander slowly round, a breath of colour inside
    float r = v1.y*v1.z, w = v1.w, half_ = v3.y, th = atan(q.x, q.y), rel = mod(th - v3.z + PI, TAU) - PI, side = half_ < 3.1 ? (abs(rel) - half_ < 1.57 ? d*sin(abs(rel) - half_) : d) : -9., arc = d - r, x = max(arc, side), n = floor(TAU*v1.y/1.6), s = (fract(th/TAU*n + uFx*.10) - .5)*TAU*r/n, dash = mod(v3.w, 10.) > .5 ? smoothstep(-.05, .05, .30 - abs(fract(th/TAU*floor(r*3.2) - uFx*.22) - .5)) : 1.;
    float foot = half_ < 3.1 ? smoothstep(1.66, 1.74, d) : 1. /* a cone begins outside the plate, not under the tower */, on = (side < 0. ? dash : 1.)*foot, line = LINE(x, .062*w)*on, ink = LINE(x, .062*w + max(.045, px*1.6))*.55*on, tick = side < -.2 && dash > .99 ? LINE(max(abs(s) - .07*w, abs(arc + .20) - .11*w), .0) : 0., fill = foot*step(x, 0.)*(.045 + .10*step(-.62, x));
    o = vec4(C*fill, fill); o = mix(o, vec4(INK, 1.)*ink + o*(1. - ink), step(.01, ink)); float t = max(line, tick*.9); o = vec4(C, 1.)*t + o*(1. - t); o *= al; float aw = min(1., al*1.9); /* wings and mark are signs: they stay firm where the line is quiet */
    if (v3.x > .5) { // a small bird every eighth of the way round: two wings, and it beats them
      float k = mod(th - v3.z + TAU/16., TAU/8.) - TAU/16., u = abs(k*r), ok = abs(rel - k) < half_ + .02 ? 1. : 0., flap = .20 + .07*sin(uFx*3. + floor((th - v3.z + TAU/16.)/(TAU/8.))*2.1), y = arc - .52 - flap*sin(min(u/.60, 1.)*2.4) + .07, wi = .13*(1. - .72*u/.66), dd = max(abs(y) - wi, u - .66), g = (1. - smoothstep(-px, px, dd))*ok*aw, gi = (1. - smoothstep(-px, px, dd - max(.06, px*1.6)))*ok*aw; vec3 air = vec3(1., .115, .345); o = vec4(vec3(.16, .03, .12), 1.)*gi*.85 + o*(1. - gi*.85); o = vec4(air*1.2, 1.)*g + o*(1. - g); }
    float mk = floor(v3.w*.1 + .01);
    if (mk > .5) { // where it aims, and by which rule: an arrow for the first, a gem for the strongest, wings for what flies
      vec2 l = vec2(d*sin(rel), d*cos(rel) - r + .86)/1.55; float f = mk < 1.5 ? max(abs(l.x)*.9 + l.y - .30, -(abs(l.x)*.9 + l.y - .02)) : mk < 2.5 ? abs(l.x)*1.15 + abs(l.y) - .30 : max(abs(l.y - .16*sin(min(abs(l.x)/.42, 1.)*2.5)) - .10*(1. - .7*abs(l.x)/.46), abs(l.x) - .46); if (mk < 1.5) f = max(f, abs(l.x) - .34);
      float dm = min(f, max(abs(l.x) - .03, abs(l.y + .78) - .34))*1.55, g = (1. - smoothstep(-px, px, dm))*aw, gi = (1. - smoothstep(-px, px, dm - max(.06, px*1.5)))*aw; o = vec4(INK*.6, 1.)*gi*.75 + o*(1. - gi*.75); o = vec4(mix(C, vec3(1.), .45), 1.)*g + o*(1. - g); }
  } else if (ty == ${RING.ACT}) { // eight small stones on a thin line round the foot, that light up one after the other; when all of them burn the great moment is there
    float r = v1.y, k = v1.z, wind = v1.w, hit = v3.x, full = step(.999, k), a = fract(atan(q.x, q.y)/TAU - v3.y/TAU + 1.), br = .5 + .5*sin(uFx*6.), R1 = r*(1. - .05*wind), x = d - R1, lit_ = smoothstep(-.004, .004, k - a); vec3 W = mix(C, vec3(1.), .55);
    float line = LINE(x, .020 + .018*lit_ + .02*wind), ink = LINE(x, .020 + .018*lit_ + .02*wind + max(.035, px*1.4))*.5; o = vec4(INK*.5, 1.)*ink*(.5 + .5*lit_); o = vec4(mix(C*.55, C, lit_), 1.)*line*mix(.5, 1., lit_) + o*(1. - line*mix(.5, 1., lit_));
    float i = floor(a*8. + .5), c = (i/8. + v3.y/TAU)*TAU, got = step((i < .5 ? 8. : i) - .01, k*8.); vec2 m = vec2(sin(c), cos(c))*R1, e = q - m; vec2 l = vec2(dot(e, vec2(cos(c), -sin(c))), dot(e, vec2(sin(c), cos(c)))); float big = .115 + .03*got + .035*full*br + .05*wind, f = abs(l.x) + abs(l.y)*.8 - big, g = 1. - smoothstep(-px, px, f), gi = 1. - smoothstep(-px, px, f - max(.04, px*1.5)), hi = step(l.x*.6 + l.y, big*.05);
    o = vec4(INK*.45, 1.)*gi + o*(1. - gi); o = vec4(mix(C*.16 + .03, mix(W, C*1.1, hi), got), 1.)*g + o*(1. - g);
    if (full > .5) { float h = exp(-abs(x)*7.)*.22*(.6 + .4*br)*(1. - ink); o += vec4(C*h, h*.3); }
    if (hit < .5) { float u = hit*2., y = d - mix(R1, r*1.55, 1. - (1. - u)*(1. - u)), fl = LINE(y, .10*(1. - u))*(1. - u); o = vec4(W, 1.)*fl + o*(1. - fl); }
    o *= al;
  } else if (ty == ${RING.OWNER}) { // whose it is: a short bow in front, in their colour, with their stone in the middle
    float r = v1.y, rel = mod(atan(q.x, q.y) - v3.z + PI, TAU) - PI, s = max(abs(d - r) - .070*(1. - .60*abs(rel)/.46), (abs(rel) - .46)*r); vec2 l = vec2(d*sin(rel), d*cos(rel) - r); float f = abs(l.x)*.85 + abs(l.y)*1.1 - .22, m = min(s, f), g = 1. - smoothstep(-px, px, m), gi = 1. - smoothstep(-px, px, m - max(.05, px*1.6)); o = vec4(vec3(.07, .04, .12), 1.)*gi*.85; o = vec4(mix(C*1.25, C + .35, step(f, 0.)*step(l.x*.5 + .02, l.y)), 1.)*g + o*(1. - g); o *= al;
  } else if (ty == ${RING.LIGHT}) { // the edge of the light: a scalloped border, two flat steps of gold inside it
    float r = v1.y, a = atan(q.y, q.x), n = floor(TAU*r/2.2), f = abs(fract(a/TAU*n + uFx*.02) - .5)*2., rr = r - .34*f*f, x = d - rr; float in1 = step(x, 0.), b1 = 1. - smoothstep(-px, px, abs(x + .5) - .5), line = LINE(x, .045);
    float night = .5 + .5*uNight, fill = in1*(.05 + .10*b1)*night; o = vec4(C*fill, fill*.55); float t = line*(.45 + .3*uNight); o = vec4(C*1.05, 1.)*t + o*(1. - t); o *= al;
  } else {
    float s, u, gate;
    if (ty == ${RING.ROUND}) { s = d - v1.y; u = 1. - fract(.5 + atan(q.x, q.y)/TAU); gate = TAU*v1.y; }
    else { float cs = cos(v3.z), sn = sin(v3.z); vec2 l = vec2(q.x*cs - q.y*sn, q.x*sn + q.y*cs); vec2 e = abs(l) - vec2(v1.y - .3, v1.z - .3); s = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .3; u = clamp(l.x/(2.*v1.y) + .5, 0., 1.); gate = 2.*v1.y; }
    float k = v3.x, sel = v3.y, live = v3.w, br = .5 + .5*sin(uFx*2.4), off = .13 + .05*br*live;
    // the rim: a quiet line, which breaks into marching dashes when somebody stands here
    float dash = smoothstep(-.04, .04, .32 - abs(fract(u*(ty == ${RING.ROUND} ? 16. : 10.) - uFx*.35) - .5)), on = mix(1., dash, live), w = .035 + .035*live, line = LINE(s - off, w)*on, ink = LINE(s - off, w + max(.035, px*1.5))*on*.5*live; float wash = step(0., s)*(1. - smoothstep(-px, px, s - .55))*.14*live;
    o = vec4(C*wash, wash); o = vec4(INK, 1.)*ink + o*(1. - ink); o = vec4(C, 1.)*line + o*(1. - line); o *= al;
    if (sel > .01) { // the gauge: a dark groove, bright gold runs round it, with a round head
      float g = (1. - smoothstep(-px, px, abs(s - .24) - .125))*sel, groove = (1. - smoothstep(-px, px, abs(s - .24) - .125 - max(.04, px*1.5)))*sel; float x = (u - k)*gate, body = max(step(x, 0.)*step(.0005, k), 1. - smoothstep(-px, px, length(vec2(x, s - .24)) - .16*step(.0005, k))); float hi = step(.03, s - .24)*step(s - .24, .075); vec3 gold = mix(vec3(1., .66, .10), vec3(1., .90, .42), hi), cc = mix(vec3(.10, .07, .20), gold, clamp(body, 0., 1.)); float head = (1. - smoothstep(-px, px, length(vec2(x, s - .24)) - .16))*step(.0005, k)*step(k, .999); cc = mix(cc, vec3(1., .97, .8), head);
      o = vec4(vec3(.10, .06, .16), 1.)*groove*.75 + o*(1. - groove*.75); g = max(g, head*sel); o = vec4(cc, 1.)*g + o*(1. - g); }
  }
  o *= fit; if (o.a < .004) discard; gl_FragColor = vec4(o.rgb*uInvExp, o.a);
}`;
export class Rings {
  readonly mesh: THREE.Mesh; private buf = new Float32Array(CAP * ST); private ib: THREE.InstancedInterleavedBuffer; private geo = new THREE.InstancedBufferGeometry(); private n = 0;
  constructor(scene: THREE.Scene) {
    const box = new THREE.BoxGeometry(1, 1, 1); this.geo.setIndex(box.index); this.geo.setAttribute('position', box.attributes.position); this.ib = new THREE.InstancedInterleavedBuffer(this.buf, ST, 1); this.ib.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) this.geo.setAttribute('d' + i, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ ...PREMUL, uniforms: fxUniforms(), vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthTest: false, name: 'plot-rings' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -6; this.mesh.layers.set(LAYER.FX); scene.add(this.mesh);
  }
  private put(ty: number, x: number, y: number, z: number, a: number, b: number, c: number, d: number, col: THREE.Color, al: number, e = 0, f = 0, g = 0, h = 0): void { if (this.n >= CAP || al < 0.004) return; const o = this.n++ * ST, B = this.buf; B[o] = x; B[o + 1] = y; B[o + 2] = z; B[o + 3] = ty; B[o + 4] = a; B[o + 5] = b; B[o + 6] = c; B[o + 7] = d; B[o + 8] = col.r; B[o + 9] = col.g; B[o + 10] = col.b; B[o + 11] = al; B[o + 12] = e; B[o + 13] = f; B[o + 14] = g; B[o + 15] = h; }
  /** `grow` 0..1+ scales it while it opens, `w` = weight of the line */
  range(x: number, y: number, z: number, r: number, c: THREE.Color, al: number, o: RangeLook = {}): void { const g = o.grow ?? 1; this.put(RING.RANGE, x, y, z, r * Math.max(1, g) + (o.wings ? 1.4 : 0.5), r, g, o.w ?? 1, c, al, o.wings ? 1 : 0, o.half ?? 4, o.dir ?? 0, (o.dashed ? 1 : 0) + 10 * (o.mark ?? 0)); }
  /** the ring round the foot of an awakened tower: k 0..1 how full, `wind` 0..1 how far into the wind-up, `hit` seconds since the blow; `a0` = where it begins */
  act(x: number, y: number, z: number, r: number, c: THREE.Color, al: number, k: number, wind: number, hit: number, a0: number): void { this.put(RING.ACT, x, y, z, r * 1.6 + 0.2, r, k, wind, c, al, hit, a0); }
  /** whose it is, in front of it */
  owner(x: number, y: number, z: number, r: number, c: THREE.Color, al: number, dir: number): void { this.put(RING.OWNER, x, y, z, r + 0.35, r, 0, 0, c, al, 0, 0, dir); }
  round(x: number, y: number, z: number, r: number, c: THREE.Color, al: number, k: number, sel: number, live: number): void { this.put(RING.ROUND, x, y, z, r + 0.8, r, 0, 0, c, al, k, sel, 0, live); }
  sill(x: number, y: number, z: number, hx: number, hz: number, rot: number, c: THREE.Color, al: number, k: number, sel: number, live: number): void { this.put(RING.SILL, x, y, z, hx + 0.9, hx, hz, 0, c, al, k, sel, rot, live); }
  /** how far the Lamp reaches */
  light(x: number, y: number, z: number, r: number, c: THREE.Color, al: number): void { this.put(RING.LIGHT, x, y, z, r + 0.3, r, 0, 0, c, al); }
  flush(): void { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * ST); this.ib.needsUpdate = true; } this.n = 0; }
  dispose(): void { this.mesh.removeFromParent(); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
