/**
 * Drawn portraits of pests with a transparent background, for the boss card, the wave box and the drawer. Own light and own ink lines, independent of the level that is running.
 * `pestPicture(renderer, 'mouse')` → canvas. One sculpt, one render and one reading back: do it once per pest and keep the result.
 */
import * as THREE from 'three';
import { CEL_UNIFORMS, EXPOSURE } from '@/render/cel';
import { GLSL_PAINT } from '@/render/post/final';
import { LAYER, U } from '@/render/shared';
import type { EnemyId } from '@/sim/types';
import { buildPestSpecimen } from './index';

export interface PestPictureOpts {
  /** side of the square in pixels (320) */ size?: number; /** the gilded one with the crown */ elite?: boolean; /** degrees: which way it looks (positive = to the viewer's right), camera above the horizon */ yaw?: number; pitch?: number;
  /** `whole` animal or its `face` for small sizes */ crop?: 'whole' | 'face'; /** width of the outer line in pixels */ line?: number; /** seconds into the idle loop */ t?: number;
}
/** how much of the world the bust shows, in widths of the eyes */
const BUST: Partial<Record<EnemyId, number>> = { spider: 2.5, centipede: 2.6, mouse: 1.8, hawkmoth: 1.45, stag: 2.6, mold: 2.4, weevil: 2.5, silverfish: 1.9, moth: 1.7, dragon: 2.6, wyvern: 2.6, balloon: 2.4, knight: 2.6 };
const POSE: Partial<Record<EnemyId, { yaw?: number; pitch?: number }>> = { centipede: { yaw: 38, pitch: 30 }, spider: { yaw: 24, pitch: 16 }, mouse: { yaw: 34, pitch: 12 }, hawkmoth: { yaw: 22, pitch: 30 }, moth: { pitch: 14 }, hornet: { pitch: 20 }, bats: { yaw: 18, pitch: 12 }, mold: { yaw: 24, pitch: 12 }, stag: { yaw: 26, pitch: 24 }, knight: { yaw: 26, pitch: 12 }, balloon: { yaw: 24, pitch: 6 }, wyvern: { yaw: 30, pitch: 22 }, dragon: { yaw: 34, pitch: 20 }, shade: { yaw: 22, pitch: 10 }, ant: { yaw: 24, pitch: 12 } };
/** noon in a bright room */
const STUDIO: Partial<Record<keyof typeof CEL_UNIFORMS, readonly number[]>> = { uCelKey: [1.24, 1.20, 1.12], uCelShade: [0.52, 0.50, 0.78], uCelLow: [0.46, 0.42, 0.62], uCelAir: [0.012, 0.010, 0.030], uCelGlint: [1.2, 1.15, 1.05], uCelDir: [-0.52, 0.66, 0.54], uCelSky: [0.62, 0.80, 1.05], uCelGround: [0.40, 0.32, 0.34] };
const SS = 2, FOV = 18;
export function pestPicture(r: THREE.WebGLRenderer, id: EnemyId, o: PestPictureOpts = {}): HTMLCanvasElement {
  const size = o.size ?? 320, W = size * SS, g = buildPestSpecimen(id, { elite: o.elite, seed: id === 'dustling' ? 0.1 : undefined }), scene = new THREE.Scene(), D = Math.PI / 180; g.userData.auto = false; scene.add(g);
  const t = o.t ?? 1.1; for (let q = 0; q <= t; q += 1 / 30) g.userData.update(q); // let it settle into its idle pose
  const yaw = -(o.yaw ?? POSE[id]?.yaw ?? 30) * D, pitch = (o.pitch ?? POSE[id]?.pitch ?? 20) * D, dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3().crossVectors(dir, right);
  const tan = Math.tan((FOV * D) / 2), near = o.crop === 'face', f = g.userData.frame(dir, right, up, tan, near), cx = f.x, cy = f.y, span = f.span * (near ? BUST[id] ?? 2.1 : 1.08), at = new THREE.Vector3();
  const dist = span / 2 / tan, cam = new THREE.PerspectiveCamera(FOV, 1, Math.max(0.1, dist - 14), dist + 14); cam.position.copy(dir).multiplyScalar(dist).addScaledVector(right, cx).addScaledVector(up, cy); cam.up.copy(up); cam.lookAt(at.set(0, 0, 0).addScaledVector(right, cx).addScaledVector(up, cy)); cam.updateMatrixWorld(); cam.layers.set(LAYER.OPAQUE);
  // ---- borrow the light
  const keep: [THREE.Vector3, number[]][] = [], C = CEL_UNIFORMS as unknown as Record<string, { value: THREE.Vector3 }>; for (const [k, v] of Object.entries(STUDIO)) { const q = C[k].value; keep.push([q, q.toArray() as number[]]); q.fromArray(v as number[]); } C.uCelDir.value.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).normalize();
  const night = U.uNight.value, wet = U.uWetness.value, wy = U.uWaterY.value, t0 = r.getRenderTarget(), auto = r.autoClear, col = new THREE.Color(), al = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.getClearColor(col); U.uNight.value = 0; U.uWetness.value = 0; U.uWaterY.value = -1000; r.shadowMap.autoUpdate = false; r.autoClear = true;
  const rt = new THREE.WebGLRenderTarget(W, W, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(W, W, THREE.UnsignedIntType) }), out = new THREE.WebGLRenderTarget(W, W, { depthBuffer: false });
  const post = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: rt.texture }, d: { value: rt.depthTexture }, nf: { value: new THREE.Vector2(cam.near, cam.far) }, R: { value: (o.line ?? 3) * SS }, S: { value: span }, X: { value: EXPOSURE } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; layout(location = 0) out vec4 o; uniform sampler2D t, d; uniform vec2 nf; uniform float R, X, S; ${GLSL_PAINT}
      float D(ivec2 p){ return texelFetch(d, clamp(p, ivec2(0), textureSize(d, 0) - 1), 0).r; } float Z(ivec2 p){ return nf.x * nf.y / (nf.y - D(p) * (nf.y - nf.x)); }
      void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(t, p, 0);
        if (D(p) >= 1.0) { int n = int(ceil(R)); float far = 1e9; vec3 nc = vec3(0.0); for (int y = -n; y <= n; y++) for (int x = -n; x <= n; x++) { float l = length(vec2(x, y)); if (l < far && l <= R + 1.0 && D(p + ivec2(x, y)) < 1.0) { far = l; nc = texelFetch(t, p + ivec2(x, y), 0).rgb; } }
          if (far > R + 1.0) { o = vec4(0.0); return; } o = vec4(paint(mix(vec3(0.030, 0.016, 0.055), nc * 0.10, 0.45) * X, 1.0, 1.1), clamp(R + 1.0 - far, 0.0, 1.0)); return; }
        const int s = 2; float z = Z(p); vec4 q = vec4(Z(p + ivec2(s, 0)), Z(p - ivec2(s, 0)), Z(p + ivec2(0, s)), Z(p - ivec2(0, s))); vec2 lap = vec2(q.x + q.y, q.z + q.w) - 2.0 * z; float a = smoothstep(0.016, 0.045, -min(lap.x, lap.y) / S);
        float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); vec3 deep = max(vec3(0.0), mix(vec3(l), c.rgb, 1.45)) * 0.17 + l * vec3(0.012, 0.006, 0.030); o = vec4(paint(mix(c.rgb, deep, a * step(0.03, c.a)) * X, 1.0, 1.0), 1.0); }` });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), post); quad.frustumCulled = false; const s2 = new THREE.Scene(); s2.add(quad); const px = new Uint8Array(W * W * 4);
  try { r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(out); r.clear(); r.render(s2, new THREE.Camera()); r.readRenderTargetPixels(out, 0, 0, W, W, px); }
  finally { r.setRenderTarget(t0); r.setClearColor(col, al); r.autoClear = auto; r.shadowMap.autoUpdate = sh; for (const [q, v] of keep) q.fromArray(v); U.uNight.value = night; U.uWetness.value = wet; U.uWaterY.value = wy; g.userData.dispose(); rt.depthTexture!.dispose(); rt.dispose(); out.dispose(); post.dispose(); quad.geometry.dispose(); }
  const big = document.createElement('canvas'); big.width = big.height = W; const k = big.getContext('2d')!, im = k.createImageData(W, W); for (let y = 0; y < W; y++) im.data.set(px.subarray((W - 1 - y) * W * 4, (W - y) * W * 4), y * W * 4); k.putImageData(im, 0, 0);
  const c = document.createElement('canvas'); c.width = c.height = size; const q = c.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(big, 0, 0, size, size); return c;
}
