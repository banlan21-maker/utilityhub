// 마네킹의 몸 — 얼굴 없는 매장 마네킹 비율 (키 1.80m, 약 7.8등신)
import type { BufferGeometry } from 'three';
import { TAU, bump, clamp, mirrored, mix, oval, sheet, smooth, table, tube, type V3 } from './shape';

/** 몸통 단면: 높이 → [좌우 반폭, 앞 두께, 뒤 두께, 중심 z, 모서리] */
export const torso = table([
  [1.515, 0.056, 0.054, 0.056, -0.014, 2],
  [1.49, 0.066, 0.059, 0.062, -0.015, 2],
  [1.468, 0.095, 0.066, 0.07, -0.015, 2.05],
  [1.447, 0.134, 0.074, 0.078, -0.014, 2.15],
  [1.424, 0.16, 0.083, 0.086, -0.012, 2.25],
  [1.385, 0.172, 0.097, 0.094, -0.008, 2.4],
  [1.33, 0.174, 0.114, 0.1, -0.002, 2.4],
  [1.25, 0.163, 0.12, 0.098, 0.002, 2.35],
  [1.16, 0.146, 0.106, 0.088, 0.003, 2.3],
  [1.08, 0.137, 0.097, 0.083, 0.003, 2.2],
  [1.0, 0.149, 0.099, 0.099, 0, 2.2],
  [0.93, 0.164, 0.1, 0.113, -0.003, 2.3],
  [0.86, 0.167, 0.096, 0.11, -0.005, 2.3],
  [0.8, 0.162, 0.092, 0.1, -0.005, 2.3],
]);

export function torsoPoint(a: number, y: number, ease = 0): V3 {
  const [rx, front, back, cz, e] = torso(y);
  const r = oval(a, rx + ease, (Math.cos(a) >= 0 ? front : back) + ease, e);
  return [Math.sin(a) * r, y, cz + Math.cos(a) * r];
}

/** 팔 중심선: [t, x, y, z, 반지름, 반지름] (t = 0 어깨, 1 손목) */
export const ARM = [
  [0, 0.115, 1.382, -0.012, 0.044, 0.056],
  [0.09, 0.156, 1.37, -0.012, 0.05, 0.059],
  [0.2, 0.188, 1.323, -0.013, 0.048, 0.056],
  [0.36, 0.215, 1.235, -0.016, 0.044, 0.049],
  [0.54, 0.234, 1.125, -0.016, 0.038, 0.042],
  [0.68, 0.247, 1.035, -0.004, 0.037, 0.04],
  [0.86, 0.26, 0.93, 0.02, 0.029, 0.032],
  [1, 0.267, 0.862, 0.036, 0.023, 0.028],
];
/** 다리 중심선 (t = 0 골반, 1 발목) */
export const LEG = [
  [0, 0.082, 0.94, -0.006, 0.074, 0.08],
  [0.16, 0.089, 0.82, -0.001, 0.08, 0.09],
  [0.34, 0.094, 0.665, 0.005, 0.066, 0.074],
  [0.52, 0.097, 0.51, 0.006, 0.051, 0.056],
  [0.6, 0.098, 0.445, 0.001, 0.048, 0.052],
  [0.72, 0.099, 0.345, -0.012, 0.049, 0.055],
  [0.88, 0.101, 0.205, -0.019, 0.036, 0.041],
  [1, 0.102, 0.075, -0.02, 0.031, 0.037],
];
/** 표의 일부 구간만 쓰고 반지름을 늘린다 (소매·바짓가랑이) */
export function part(rows: number[][], from: number, to: number, ease: (t: number) => number | [number, number], steps = 9): number[][] {
  const f = table(rows);
  return Array.from({ length: steps }, (_, i) => {
    const t = mix(from, to, i / (steps - 1));
    const [x, y, z, rx, rz] = f(t);
    const e = ease(t);
    const [ex, ez] = Array.isArray(e) ? e : [e, e];
    return [t, x, y, z, rx + ex, rz + ez];
  });
}

export const HEAD = { y: 1.655, z: 0.004, h: 0.122, w: 0.0755, d: 0.094 };
/** 머리 표면: a = 방향, v = 0 정수리 → 1 턱. grow 만큼 바깥 */
export function headPoint(a: number, v: number, grow = 0): V3 {
  const ph = v * Math.PI;
  const c = Math.cos(ph), s = Math.sin(ph);
  const low = smooth(0.1, 1, -c); // 턱으로 갈수록 좁게
  const w = (HEAD.w + grow) * (1 - 0.24 * low);
  const front = Math.cos(a) >= 0;
  const d = (HEAD.d + grow) * (front ? 1 - 0.14 * low : 1 - 0.34 * low);
  const r = oval(a, w, d, 2.15) * s;
  // 이마 → 코 → 턱의 옅은 굴곡
  const face = front && !grow ? bump(a, 0.42) * (0.0075 * bump(v - 0.575, 0.075) - 0.0045 * bump(v - 0.47, 0.055) + 0.004 * bump(v - 0.84, 0.09)) : 0;
  return [Math.sin(a) * (r + face), HEAD.y + c * (HEAD.h + grow), HEAD.z + 0.012 * low + Math.cos(a) * (r + face)];
}

const finger = (x: number, z: number, y: number, l: number, r: number, curl: number) => sheet(tube([
  [0, x, y, z, r, r], [0.5, x + 0.002, y - l * 0.52, z + curl * 0.3, r * 0.95, r * 0.95],
  [0.92, x - 0.003, y - l * 0.96, z + curl, r * 0.78, r * 0.78], [1, x - 0.003, y - l, z + curl * 1.05, r * 0.15, r * 0.15],
]), { nu: 10, nv: 12, closed: true });

/** 손목(0.262, 0.865, 0.035)을 기준으로 조금 키운다 */
const grow = (g: BufferGeometry) => { g.translate(-0.267, -0.868, -0.036); g.scale(1.14, 1.14, 1.14); g.translate(0.267, 0.868, 0.036); return g; };

function hand(): BufferGeometry[] {
  return [
    sheet(tube([
      [0, 0.266, 0.875, 0.034, 0.0225, 0.0275], [0.35, 0.269, 0.846, 0.04, 0.018, 0.031],
      [0.75, 0.272, 0.806, 0.049, 0.0165, 0.038], [1, 0.273, 0.776, 0.055, 0.012, 0.035],
    ]), { nu: 20, nv: 14, closed: true }),
    finger(0.274, 0.08, 0.785, 0.066, 0.0086, 0.009),
    finger(0.275, 0.063, 0.782, 0.077, 0.009, 0.007),
    finger(0.275, 0.046, 0.782, 0.071, 0.0086, 0.004),
    finger(0.273, 0.03, 0.786, 0.056, 0.0076, 0.001),
    sheet(tube([
      [0, 0.264, 0.846, 0.058, 0.011, 0.012], [0.45, 0.262, 0.817, 0.081, 0.0105, 0.0105],
      [0.92, 0.262, 0.782, 0.094, 0.0085, 0.0085], [1, 0.262, 0.776, 0.095, 0.002, 0.002],
    ]), { nu: 10, nv: 12, closed: true }),
  ].map(grow);
}

const both = (list: BufferGeometry[]) => list.flatMap((g) => [g, mirrored(g)]);

export function bodyParts(): BufferGeometry[] {
  const neck = sheet((u, v) => {
    const y = mix(1.59, 1.44, v);
    const a = u * TAU;
    const base = torsoPoint(a, Math.min(y, 1.5), -0.004);
    const k = smooth(1.47, 1.53, y);
    const r = oval(a, 0.0515, 0.055);
    return [mix(base[0], Math.sin(a) * r, k), y, mix(base[2], -0.012 + (y - 1.5) * 0.12 + Math.cos(a) * r, k)];
  }, { nu: 48, nv: 24, closed: true });
  const chest = sheet((u, v) => torsoPoint(u * TAU, mix(1.46, 0.885, v), -0.007), { nu: 56, nv: 40, closed: true });
  const head = sheet((u, v) => headPoint(u * TAU, v), { nu: 56, nv: 44, closed: true });
  const ear = sheet((u, v) => {
    const a = u * TAU, ph = v * Math.PI;
    return [0.0735 + Math.cos(ph) * -0.007, 1.645 + Math.sin(ph) * Math.cos(a) * 0.027 + 0.004, -0.004 + Math.sin(ph) * Math.sin(a) * (0.014 + 0.004 * Math.cos(a))];
  }, { nu: 20, nv: 12, closed: true });
  const arm = sheet(tube(ARM), { nu: 28, nv: 48, closed: true });
  const leg = sheet(tube(LEG, (a, t) => 0.006 * bump(t - 0.7, 0.1) * clamp(-Math.cos(a)) + 0.004 * bump(t - 0.5, 0.035) * clamp(Math.cos(a))), { nu: 32, nv: 56, closed: true });
  return [neck, chest, head, ...both([ear, arm, leg, ...hand()])];
}

// ── 머리카락 ──
/** hat 을 쓰면 정수리 머리는 모자 안에 눌리도록 얇게 */
export function hairParts(style: 'short' | 'long', hat = ''): BufferGeometry[] {
  const flat = hat ? 0.35 : 1;
  const strand = (a: number, v: number) => 0.0015 * Math.sin(a * 34 + v * 9) + 0.0009 * Math.sin(a * 61 - v * 14);
  if (style === 'short') {
    return [sheet((u, v) => {
      const a = u * TAU;
      const c = Math.cos(a), sn = Math.sin(a);
      // 앞은 이마 위로 살짝 비스듬히, 옆은 귀 앞, 뒤는 목덜미까지
      const end = c > 0 ? mix(0.44, 0.285 + 0.035 * sn, smooth(0.12, 0.62, c)) : mix(0.44, 0.7, smooth(0, 0.7, -c));
      const k = v * end;
      const crown = 0.019 + 0.012 * bump(k - 0.12, 0.17) * (0.75 + 0.45 * c + 0.25 * sn);
      return headPoint(a, k, crown * flat + (hat ? 0.004 : 0) - 0.012 * smooth(0.72, 1, v) * flat + strand(a, v) * smooth(0, 0.35, v) * (1 - 0.8 * smooth(0.8, 1, v)));
    }, { nu: 120, nv: 32, closed: true, thick: 0.004 })];
  }
  const cap = sheet((u, v) => {
    const a = u * TAU, c = Math.cos(a);
    const end = c > 0 ? mix(0.56, 0.27, smooth(0.25, 0.85, c)) : 0.56;
    return headPoint(a, v * end, (0.02 + 0.004 * bump(v, 0.5)) * flat + strand(a, v) * smooth(0, 0.35, v) * (1 - 0.8 * smooth(0.8, 1, v)) - 0.006 * smooth(0.8, 1, v));
  }, { nu: 110, nv: 28, closed: true, thick: 0.004 });
  const from = 0.86;
  const fall = sheet((u, v) => {
    // 머리 옆면에 붙어 시작해서 어깨·등으로 내려오는 커튼
    const a = mix(from, TAU - from, u);
    const puff = hat ? 0.55 : 1;
    const start = headPoint(a, 0.3, 0.01 * puff), full = headPoint(a, 0.5, 0.0215 * puff);
    const back = Math.max(0, -Math.cos(a)), edge = smooth(0, 0.1, Math.min(u, 1 - u));
    // 옆은 어깨에 닿는 데까지, 뒤는 등까지
    const y = mix(start[1], mix(1.478, 1.35, smooth(0.3, 0.85, back)) - 0.004 * Math.sin(a * 9), v);
    const l = mix(Math.hypot(start[0], start[2] - HEAD.z), Math.hypot(full[0], full[2] - HEAD.z), smooth(0, 0.34, v));
    // 턱 옆에서 살짝 붙었다가 어깨 위에서 퍼진다
    const r = l + 0.004 * smooth(0, 0.2, v) - 0.012 * bump(v - 0.5, 0.2) + (0.01 + 0.022 * back) * smooth(0.5, 0.95, v) - 0.012 * smooth(0.9, 1, v)
      + 0.0035 * Math.sin(a * 11 + v * 5) * v + 0.0018 * Math.sin(a * 27 - v * 7) - 0.008 * (1 - edge);
    return [Math.sin(a) * r, y, HEAD.z + Math.cos(a) * r - 0.012 * v];
  }, { nu: 130, nv: 40, thick: 0.007 });
  return [cap, fall];
}
