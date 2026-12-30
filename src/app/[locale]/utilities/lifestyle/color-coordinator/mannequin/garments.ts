// 옷 모델 — 몸 치수(body.ts)에 여유분을 더해 만든다. 모양 이름은 outfitColor.ts 의 STYLES 와 같다.
import type { BufferGeometry } from 'three';
import type { SlotKey, SlotsMap } from '@/lib/outfitColor';
import { ARM, HEAD, LEG, headPoint, part, torsoPoint } from './body';
import { TAU, bump, clamp, mirrored, mix, oval, sheet, smooth, table, tube, type Surface, type V3 } from './shape';

export type Fabric = 'cloth' | 'knit' | 'leather' | 'rubber' | 'trim';
/** color 가 없으면 아이템 색, 있으면 고정색(고무창·단추). shade = 아이템 색을 어둡게 하는 정도 */
export interface Piece { geo: BufferGeometry; fabric: Fabric; color?: string; shade?: number }

const cloth = (geo: BufferGeometry, fabric: Fabric = 'cloth', shade = 0): Piece => ({ geo, fabric, shade });
const both = (geo: BufferGeometry) => [geo, mirrored(geo)];
const TH = 0.0035;

// ── 상의 ──
interface TopShape { hem: number; ease: (y: number) => number; dip: number; neck: number; calm?: boolean }

/** 어깨부터 밑단까지의 몸판. y 가 목 근처면 앞을 파서 목둘레를 만든다. */
function bodice(s: TopShape): (a: number, v: number) => V3 {
  return (a, v) => {
    // 어깨 쪽에 줄을 촘촘히
    const top = s.neck;
    const y0 = mix(top, s.hem, v < 0.35 ? (v / 0.35) ** 1.25 * 0.16 : 0.16 + ((v - 0.35) / 0.65) * 0.84);
    const c = Math.cos(a), sn = Math.sin(a);
    // 목둘레는 앞이 낮다: 몸 표면을 따라 내려간 자리에서 시작한다
    const near = 1 - smooth(0, 0.34, v);
    const y = y0 - s.dip * near * smooth(-0.25, 1, c) + 0.004 * near * smooth(0, 1, -c);
    const p = torsoPoint(a, y, s.ease(y));
    const low = smooth(1.2, s.hem, y0);
    const fold = s.calm ? 0 : 0.0032 * low * Math.sin(a * 7 + y0 * 9) + 0.0022 * low * Math.sin(a * 13 - y0 * 21)
      + 0.0025 * bump(y0 - 1.3, 0.09) * Math.sin(y0 * 95 + Math.abs(sn) * 7) * Math.abs(sn) ** 3
      + 0.0025 * bump(y0 - 1.09, 0.07) * Math.sin(y0 * 80 + a * 3) * Math.abs(sn);
    return [p[0] + sn * fold, y, p[2] + c * fold];
  };
}
const TEE: TopShape = { hem: 0.885, neck: 1.486, dip: 0.046, ease: (y) => 0.005 + 0.012 * smooth(1.45, 1.3, y) + 0.01 * smooth(1.15, 0.92, y) + 0.011 * bump(y - 1.08, 0.1) };

/** 목둘레를 따라 도는 시보리 */
function neckRib(at: (a: number) => V3, r = 0.0052, h = 0.0085): BufferGeometry {
  return sheet((u, v) => {
    const a = u * TAU, p = at(a), b = v * TAU;
    const out = Math.cos(b) * r;
    return [p[0] + Math.sin(a) * out, p[1] + Math.sin(b) * h, p[2] + Math.cos(a) * out];
  }, { nu: 72, nv: 12, closed: true, flip: true });
}

function sleeve(to: number, ease: (t: number) => number, folds: number, thick = TH): BufferGeometry {
  const rows = part(ARM, 0, to, ease, 12);
  return sheet(tube(rows, (a, t) => {
    const elbow = bump(t - 0.54, 0.11);
    return folds * (elbow * Math.sin(t * 88 + Math.sin(a) * 2.4) * (0.55 + 0.45 * Math.cos(a))
      + 0.5 * bump(t - 0.16, 0.08) * Math.sin(t * 110 + a * 2)
      + 0.55 * smooth(to - 0.22, to - 0.04, t) * Math.sin(t * 104 + a));
  }), { nu: 40, nv: 72, closed: true, thick, size: [0.3, 0.55] });
}
const cuffRing = (t: number, extra: number, w = 0.05): BufferGeometry =>
  sheet(tube(part(ARM, t - w, t, () => extra, 3)), { nu: 36, nv: 6, closed: true, thick: 0.003 });

function topPieces(style: string, outer: string): Piece[] {
  const underOuter = outer !== '';
  const out: Piece[] = [];
  const shape: TopShape = { ...(style === 'dress' ? { ...TEE, hem: 1.05, ease: (y) => TEE.ease(y) - 0.016 * smooth(1.2, 1.07, y) }
    : style === 'shirt' ? { ...TEE, hem: 0.87, dip: 0.036, ease: (y) => TEE.ease(y) + 0.002 }
      : style === 'sleeveless' ? { ...TEE, dip: 0.07, neck: 1.478, ease: (y) => TEE.ease(y) - 0.003 } : TEE) };
  // 겉옷 안에서는 몸에 붙여서 겉옷 밖으로 비치지 않게
  if (underOuter) { const e = shape.ease; shape.ease = (y) => 0.004 + 0.3 * e(y) + 0.007 * smooth(1.13, 1.07, y); shape.calm = true; }
  const f = bodice(shape);

  if (style === 'dress') {
    // 허리까지는 몸판, 그 아래는 퍼지는 치마 (한 장으로 이어서 만든다)
    const g: Surface = (u, v) => {
      const a = u * TAU;
      if (v < 0.42) return f(a, v / 0.42);
      const t = (v - 0.42) / 0.58;
      const w = f(a, 1);
      const y = mix(shape.hem, 0.47, t);
      const flute = 0.02 * t ** 1.3 * (Math.cos(a * 9) + 0.35 * Math.cos(a * 17 + 1.3));
      const open = 0.03 * smooth(0, 0.22, t) + 0.115 * t ** 1.15 + flute;
      const l = Math.hypot(w[0], w[2]);
      return inside(outer, a, [w[0] + (w[0] / l) * open, y, w[2] + (w[2] / l) * open * 0.92]);
    };
    out.push(cloth(sheet(g, { nu: 168, nv: 96, closed: true, thick: TH, size: [0.9, 1] })));
    out.push(cloth(sheet((u, v) => { // 허리 이음선
      const a = u * TAU, p = f(a, 1), b = v * TAU, o = 0.002 * Math.cos(b) + 0.0005;
      return [p[0] + Math.sin(a) * o, p[1] + 0.007 * Math.sin(b), p[2] + Math.cos(a) * o];
    }, { nu: 72, nv: 10, closed: true, flip: true }), 'cloth', 0.12));
  } else {
    out.push(cloth(sheet((u, v) => f(u * TAU, v), { nu: 96, nv: 84, closed: true, thick: TH, size: [0.9, 0.62] })));
  }
  if (style === 'shirt') out.push(...shirtFront(f));
  else out.push(cloth(neckRib((a) => { const p = f(a, 0); return [p[0], p[1] - 0.001, p[2]]; }), 'knit', 0.1));

  if (!underOuter) {
    if (style === 'tee' || style === 'dress') out.push(...both(sleeve(0.33, (t) => 0.006 + 0.018 * smooth(0.06, 0.33, t), 0.0016)).map((g) => cloth(g)));
    if (style === 'long') {
      out.push(...both(sleeve(0.985, (t) => 0.006 + 0.007 * smooth(0.05, 0.3, t) + 0.002 * bump(t - 0.5, 0.2), 0.0026)).map((g) => cloth(g)));
      out.push(...both(cuffRing(0.995, 0.0095)).map((g) => cloth(g, 'knit', 0.08)));
    }
    if (style === 'shirt') {
      out.push(...both(sleeve(0.965, (t) => 0.007 + 0.009 * smooth(0.05, 0.3, t) + 0.004 * bump(t - 0.6, 0.25), 0.0028)).map((g) => cloth(g)));
      out.push(...both(cuffRing(1, 0.0125, 0.075)).map((g) => cloth(g, 'cloth', 0.04)));
    }
  }
  return out;
}

/** 셔츠 앞단·단추·칼라 */
function shirtFront(f: (a: number, v: number) => V3): Piece[] {
  const out: Piece[] = [];
  const strip: Surface = (u, v) => {
    const p = f(mix(-0.135, 0.135, u), mix(0.03, 0.995, v));
    const x = mix(-0.0155, 0.0155, u);
    return [x, p[1], p[2] + 0.0035];
  };
  out.push(cloth(sheet(strip, { nu: 6, nv: 70, thick: 0.003 }), 'cloth', 0.03));
  for (const v of [0.12, 0.3, 0.44, 0.58, 0.72, 0.86]) out.push(button(f(0, v), 0.0055, 0.0045, '#F2EFE8'));
  out.push(cloth(shirtCollar((a) => f(a, 0), 0.008), 'cloth', 0.02));
  return out;
}
function button(p: V3, r: number, lift: number, color: string): Piece {
  const geo = sheet((u, v) => {
    const a = u * TAU, k = v < 0.5 ? v * 2 : 1, d = v < 0.5 ? 0.0016 + 0.0006 * k : 0.0022 * (2 - v * 2);
    return [p[0] + Math.sin(a) * r * k, p[1] + Math.cos(a) * r * k, p[2] + lift + d];
  }, { nu: 18, nv: 8, closed: true });
  return { geo, fabric: 'trim', color };
}

/** 셔츠 칼라: 목둘레에서 서서 접힌 뒤, 어깨와 가슴 위에 얹힌다 */
function shirtCollar(ring: (a: number) => V3, ease: number): BufferGeometry {
  const gap = 0.13, stand = 0.026, turnAt = 0.34;
  return sheet((u, v) => {
    const a = mix(gap, TAU - gap, u);
    const c = Math.cos(a), sn = Math.sin(a);
    const b = ring(a);
    const near = Math.min(a, TAU - a) - gap;
    const point = bump(near, 0.5);
    const base = Math.hypot(b[0], b[2] + 0.012);
    const top = oval(a, 0.0595, 0.062);
    if (v < turnAt) {
      const k = v / turnAt;
      const r = mix(base, top, smooth(0, 1, k));
      return [sn * r, b[1] + stand * Math.sin(k * 1.5), -0.012 + c * r];
    }
    const k = (v - turnAt) / (1 - turnAt);
    const fall = 0.047 + 0.03 * point;
    const y = b[1] + stand * (1 - 0.1 * k) - fall * k + 0.004 * Math.sin(k * Math.PI);
    const p = torsoPoint(a, y, ease + 0.006);
    const lie = Math.hypot(p[0], p[2] + 0.012);
    const free = top + 0.004 + 0.022 * k;
    const r = Math.max(free, mix(free, lie, smooth(0.25, 0.75, k))) + 0.002 * Math.sin(k * Math.PI);
    const spread = 0.02 * point * k * Math.sign(sn);
    return [sn * r + spread, y, -0.012 + c * r];
  }, { nu: 100, nv: 30, thick: 0.0028 });
}

// ── 하의 ──
function bottomPieces(style: string, outer: string): Piece[] {
  if (style === 'midi' || style === 'mini') {
    const hem = style === 'midi' ? 0.47 : 0.655;
    const n = style === 'midi' ? 10 : 8;
    const g: Surface = (u, v) => {
      const a = u * TAU;
      const y = mix(1.06, hem, v);
      const p = torsoPoint(a, Math.max(y, 0.86), 0.007);
      const l = Math.hypot(p[0], p[2]);
      const t = smooth(0.95, hem, y) * (style === 'midi' ? 1 : 0.62);
      const open = 0.07 * t + 0.021 * t * (Math.cos(a * n) + 0.35 * Math.cos(a * (n * 2 - 1) + 1));
      return inside(outer, a, [p[0] + (p[0] / l) * open, y, p[2] + (p[2] / l) * open * 0.92]);
    };
    return [cloth(sheet(g, { nu: 168, nv: 72, closed: true, thick: TH, size: [0.9, 0.7] })), waistband()];
  }
  // 한쪽 다리를 허리부터 밑단까지 한 장으로: 위는 몸통의 반쪽(가운데 이음선에서 만남), 가랑이 아래는 다리를 감싼 통
  const hem = style === 'shorts' ? 0.61 : 0.092;
  const legAt = table(LEG.map(([, x, y, z, rx, rz]) => [y, x, z, rx, rz]));
  const ease = (y: number): number => style === 'wide' ? 0.012 + 0.052 * smooth(0.86, 0.15, y)
    : style === 'shorts' ? 0.012 + 0.018 * smooth(0.88, 0.62, y)
      : 0.011 + 0.006 * smooth(0.7, 0.45, y) + 0.012 * smooth(0.36, 0.09, y);
  const OUT = 0.7; // 둘레 가운데 바깥쪽(앞중심 → 옆 → 뒤중심)이 차지하는 비율
  const leg: Surface = (u, v) => {
    const y = mix(1.05, hem, v);
    const outer = u < OUT;
    const a = outer ? (u / OUT) * Math.PI : Math.PI; // 몸통 각도
    const s = outer ? 0 : (u - OUT) / (1 - OUT);
    const body = torsoPoint(a, Math.max(y, 0.82), 0.0095);
    const front = torsoPoint(0, Math.max(y, 0.82), 0.0095)[2];
    const hx = outer ? body[0] : 0, hz = outer ? body[2] : mix(body[2], front, s);
    // 다리 각도: 바깥쪽 252°, 안쪽 108°
    const b = outer ? mix(-0.2 * Math.PI, 1.2 * Math.PI, u / OUT) : mix(1.2 * Math.PI, 1.8 * Math.PI, s);
    const [cx, cz, rx, rz] = legAt(Math.min(y, 0.94));
    const c = Math.cos(b), sn = Math.sin(b);
    const e = ease(y);
    const calm = style === 'shorts' ? 0 : 1;
    const wide = style === 'wide';
    const fold = calm * (wide ? 0.6 : 1) * (
      0.0022 * bump(y - 0.46, 0.07) * Math.sin(y * 125 + Math.abs(sn) * 3) * (0.6 - 0.4 * c)
      + 0.002 * smooth(0.27, 0.13, y) * Math.sin(y * 112 + b * 1.5))
      + 0.0016 * bump(y - 0.8, 0.05) * Math.sin(y * 100 + b * 2)
      + (wide ? 0.007 * smooth(0.72, 0.2, y) * Math.cos(b * 5 + 0.6) : 0)
      + (style === 'shorts' ? 0 : 0.0024 * smooth(0.82, 0.68, y) * (bump(Math.sin(b), 0.16)));
    const r = oval(b, rx + e, rz + e, 2.1) + fold;
    const k = smooth(0.89, 0.755, y);
    const x = mix(hx, cx + sn * r, k);
    return [Math.max(x, 0.0008), y, mix(hz, cz + c * r, k)];
  };
  const one = sheet(leg, { nu: 84, nv: style === 'shorts' ? 60 : 120, closed: true, thick: TH, size: [0.5, 0.95] });
  return both(one).map((g) => cloth(g)).concat(waistband());
}
const waistband = (): Piece => cloth(sheet((u, v) => torsoPoint(u * TAU, mix(1.066, 1.026, v), 0.0115), { nu: 72, nv: 5, closed: true, thick: 0.004 }), 'cloth', 0.08);

// ── 아우터: 앞이 열린 한 장짜리 몸판 ──
interface OuterShape { hem: number; ease: number; flare: number; gap: (y: number) => number[]; button: number }
const OUTER: Record<string, OuterShape> = {
  jacket: { hem: 0.835, ease: 0.024, flare: 0.012, button: 1.14, gap: table([[1.49, 1.02], [1.44, 0.7], [1.3, 0.46], [1.14, 0.3], [1.0, 0.34], [0.8, 0.56]]) },
  coat: { hem: 0.5, ease: 0.029, flare: 0.05, button: 1.12, gap: table([[1.49, 1.02], [1.44, 0.72], [1.3, 0.48], [1.12, 0.32], [0.9, 0.34], [0.5, 0.42]]) },
  cardigan: { hem: 0.845, ease: 0.021, flare: 0.006, button: 1.2, gap: table([[1.49, 0.98], [1.42, 0.62], [1.3, 0.42], [1.15, 0.3], [1.0, 0.3], [0.84, 0.36]]) },
};

/** 치마가 겉옷을 뚫고 나오지 않게: 겉옷이 덮는 높이에서는 그 안쪽 폭까지만, 밑단 아래부터 다시 퍼진다 */
function inside(outer: string, a: number, p: V3): V3 {
  const s = OUTER[outer];
  if (!s) return p;
  const y = Math.max(p[1], s.hem);
  const q = torsoPoint(a, Math.max(y, 0.86), s.ease * smooth(1.5, 1.36, y) + s.flare * smooth(1.08, s.hem, y) - 0.007);
  const k = (Math.hypot(q[0], q[2]) + 0.6 * Math.max(0, s.hem - p[1])) / Math.hypot(p[0], p[2]);
  return k < 1 ? [p[0] * k, p[1], p[2] * k] : p;
}

function outerPieces(style: string): Piece[] {
  const s = OUTER[style] ?? OUTER.jacket;
  const knit = style === 'cardigan';
  const top = 1.474;
  const gap = (y: number) => s.gap(y)[0];
  const surf = (a: number, y: number, lift = 0): V3 => {
    const low = smooth(1.08, s.hem, y);
    const sn = Math.sin(a), c = Math.cos(a);
    const fold = low * (0.004 * Math.sin(a * 6 + y * 6) + 0.0025 * Math.sin(a * 11 - y * 14)) * smooth(0.2, 0.9, Math.abs(sn) + Math.max(0, -c));
    const body = torsoPoint(a, Math.max(y, 0.86), s.ease * smooth(1.5, 1.36, y) + 0.008 + s.flare * low + fold + lift);
    return [body[0], y, body[2]];
  };
  const yAt = (v: number) => mix(top, s.hem, v < 0.3 ? (v / 0.3) ** 1.2 * 0.14 : 0.14 + ((v - 0.3) / 0.7) * 0.86);
  const shell: Surface = (u, v) => { const y = yAt(v), g = gap(y); return surf(mix(g, TAU - g, u), y); };
  const out: Piece[] = [cloth(sheet(shell, { nu: 130, nv: 110, thick: 0.006, size: [0.95, 0.75] }), knit ? 'knit' : 'cloth')];

  const arm = sleeve(0.985, (t) => (knit ? 0.013 : 0.0145) + (knit ? 0.006 : 0.008) * smooth(0.04, 0.3, t) + 0.004 * smooth(0.6, 1, t), knit ? 0.0026 : 0.0024, 0.005);
  out.push(...both(arm).map((g) => cloth(g, knit ? 'knit' : 'cloth')));

  if (knit) {
    // 앞단과 목을 잇는 골지 띠, 밑단·소매 골지
    const band: Surface = (u, v) => {
      const y = yAt(v), g = gap(y);
      return surf(g + mix(-0.012, 0.024, u) / 0.1, y, 0.003 + 0.0035 * Math.sin(u * Math.PI));
    };
    out.push(...both(sheet(band, { nu: 10, nv: 110, thick: 0.004 })).map((g) => cloth(g, 'knit', 0.1)));
    out.push(cloth(sheet((u, v) => { const y = mix(s.hem + 0.045, s.hem - 0.004, v), g = gap(y); const a = mix(g, TAU - g, u); return surf(a, y, 0.003 + 0.001 * Math.sin(a * 110)); }, { nu: 420, nv: 6, thick: 0.004 }), 'knit', 0.1));
    out.push(cloth(backNeck(surf, gap(top), 0.012), 'knit', 0.1));
    out.push(...both(cuffRing(1, 0.018, 0.06)).map((g) => cloth(g, 'knit', 0.1)));
    for (const y of [1.17, 1.09, 1.01, 0.93]) { const p = surf(gap(y) + 0.06, y, 0.007); out.push(button(p, 0.0075, 0.001, '#3A302A')); }
    return out;
  }

  // 라펠: 앞 끝에서 바깥으로 접혀 가슴 위에 눕는 면. 아래로 갈수록 좁아져 단추에서 사라진다
  const coat = style === 'coat';
  const notch = 1.398, wide = coat ? 0.072 : 0.06;
  const rad = (a: number, y: number) => { const p = surf(a, y); return Math.hypot(p[0], p[2]); };
  const lapel: Surface = (u, v) => {
    const y = mix(notch, s.button, v), g = gap(y);
    const w = wide * (1 - smooth(-0.15, 1, v)) * (0.9 + 0.1 * smooth(0, 0.1, v)) + 0.004;
    const lift = (0.002 + 0.006 * Math.sin(Math.min(1, u * 1.15) * Math.PI) + 0.002 * u) * (1 - 0.75 * v);
    return surf(g + (w * u) / rad(g, y), y + 0.026 * u * (1 - v) ** 3, 0.0015 + lift);
  };
  out.push(...both(sheet(lapel, { nu: 20, nv: 50, thick: 0.0035 })).map((g) => cloth(g, 'cloth', 0.05)));
  // 깃: 라펠 위 끝 → 목 옆 → 뒷목을 돌아 반대쪽까지 이어지는 띠
  const leaf = coat ? 0.05 : 0.042;
  out.push(cloth(sheet((u, v) => {
    const side = u < 0.5 ? 1 : -1;
    const t = side > 0 ? u * 2 : (1 - u) * 2; // 0 앞 끝 → 1 뒷목 가운데
    const front = 1 - smooth(0.18, 0.5, t);
    const y0 = mix(notch + 0.012, top + 0.004, smooth(0, 0.36, t));
    const g = gap(Math.min(y0, top));
    const a0 = t < 0.36 ? g : mix(g, Math.PI, (t - 0.36) / 0.64);
    const stand = 0.016 * (1 - front);
    const w = leaf * (v < 0.25 ? 0 : (v - 0.25) / 0.75);
    const roll = v < 0.25 ? Math.sin((v / 0.25) * 1.57) : 1;
    const a = a0 + (w * front) / rad(a0, y0);
    const y = y0 - w * (1 - front) * 0.72 - w * front * 0.1;
    const p = surf(a, Math.min(y, top), 0.0035 + 0.0055 * roll + 0.003 * Math.sin(((v - 0.25) / 0.75) * Math.PI) * (v > 0.25 ? 1 : 0));
    const up = stand * roll * (1 - smooth(0.3, 1, v));
    return [p[0] * side, y + up, p[2]];
  }, { nu: 110, nv: 20, thick: 0.0035 }), 'cloth', 0.08));
  // 주머니 덮개, 단추
  const py = style === 'coat' ? 0.93 : 0.985;
  out.push(...both(sheet((u, v) => surf(mix(0.62, 1.16, u), mix(py, py - 0.045, v) + 0.012 * u, 0.0045), { nu: 16, nv: 6, thick: 0.004 })).map((g) => cloth(g, 'cloth', 0.07)));
  for (const y of style === 'coat' ? [1.08, 0.97, 0.86] : [1.1, 1.01]) out.push(button(surf(gap(y) + 0.13, y, 0.004), 0.009, 0.001, '#2A2523'));
  out.push(...both(cuffRing(0.99, 0.0275, 0.02)).map((g) => cloth(g, 'cloth', 0.08)));
  return out;
}
/** 가디건 뒷목 띠 */
function backNeck(surf: (a: number, y: number, lift?: number) => V3, g: number, h: number): BufferGeometry {
  return sheet((u, v) => {
    const a = mix(g + 0.02, TAU - g - 0.02, u), p = surf(a, 1.472, 0.001 + 0.004 * Math.sin(v * Math.PI));
    return [p[0], p[1] + mix(h, -h * 0.6, v), p[2]];
  }, { nu: 70, nv: 8, thick: 0.004 });
}

// ── 신발 (오른쪽 한 짝을 만들고 뒤집는다) ──
const FOOT = { x: 0.103, back: -0.078, front: 0.186, turn: 0.13 };
const place = (p: V3): V3 => {
  const c = Math.cos(FOOT.turn), s = Math.sin(FOOT.turn);
  return [FOOT.x + p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s];
};
const footWidth = table([[0, 0.031], [0.18, 0.0335], [0.42, 0.034], [0.68, 0.046], [0.82, 0.045], [1, 0.034]]);
/** 앞뒤 위치 k(0 뒤꿈치 → 1 코) 의 발 반폭 */
const halfWidth = (k: number, grow: number) => {
  const p = Math.abs(k * 2 - 1);
  return (footWidth(k)[0] + grow) * (1 - p ** 3.2) ** (1 / (k > 0.5 ? 2.1 : 2.5));
};
const footZ = (k: number, grow: number) => mix(FOOT.back - grow, FOOT.front + grow, k);

function sole(h0: number, h1: number, grow: number): BufferGeometry[] {
  const ring = (a: number, extra: number): [number, number, number] => {
    const k = 0.5 - 0.5 * Math.cos(a);
    return [Math.sign(Math.sin(a)) * halfWidth(k, grow + extra), footZ(k, grow + extra), k];
  };
  const wall = sheet((u, v) => {
    const [x, z, k] = ring(-u * TAU, 0.0015 * Math.sin(v * Math.PI));
    const lift = 0.006 * smooth(0.8, 1, k);
    return place([x, mix(h1 + 0.004 * smooth(0.8, 1, k), h0 + lift, v), z]);
  }, { nu: 90, nv: 8, closed: true });
  const cap = sheet((u, v) => { const [x, z] = ring(-u * TAU, 0); return place([x * v, h1 + 0.0005, mix(0.05, z, v)]); }, { nu: 90, nv: 6, closed: true });
  return [wall, cap];
}

/** 발등을 덮는 갑피. open(k) = 옆면이 올라가는 각도 비율(1 이면 가운데서 만나 막힌다) */
function upper(height: (k: number) => number, open: (k: number) => number, base: number, grow: number, power = 2.3): BufferGeometry {
  return sheet((u, v) => {
    const k = 0.5 - 0.5 * Math.cos(v * Math.PI);
    const ang = u * (Math.PI / 2) * open(k);
    const w = halfWidth(k, grow), h = height(k);
    const c = Math.cos(ang) ** (2 / power), s = Math.sin(ang) ** (2 / power);
    return place([w * c, base + h * s, footZ(k, grow)]);
  }, { nu: 26, nv: 90, thick: 0.0032, flip: true, size: [0.12, 0.3] });
}

function shoePieces(style: string): Piece[] {
  const out: Piece[] = [];
  const add = (g: BufferGeometry, p: Omit<Piece, 'geo'>) => both(g).forEach((geo) => out.push({ geo, ...p }));
  const halves = (g: BufferGeometry, p: Omit<Piece, 'geo'>) => { add(g, p); add(flipFoot(g), p); };
  if (style === 'boots') {
    for (const g of sole(0, 0.024, 0.004)) add(g, { fabric: 'rubber', color: '#2B2624' });
    const h = table([[0, 0.085], [0.3, 0.085], [0.48, 0.078], [0.7, 0.05], [0.9, 0.034], [1, 0.012]]);
    halves(upper((k) => h(k)[0], () => 1, 0.022, 0.0025), { fabric: 'leather' });
    add(sheet((u, v) => {
      const a = u * TAU, y = mix(0.205, 0.045, v);
      const g = 0.0035 * bump(y - 0.115, 0.03) * Math.sin(y * 210 + Math.cos(a) * 2);
      const r = oval(a, mix(0.045, 0.036, smooth(0.2, 0.08, y)) + g, mix(0.053, 0.054, v) + g);
      const p = place([Math.sin(a) * r, y, -0.022 + Math.cos(a) * r]);
      return p;
    }, { nu: 44, nv: 34, closed: true, thick: 0.004, size: [0.3, 0.2] }), { fabric: 'leather' });
    add(sheet((u, v) => { // 옆 고무 밴드
      const a = mix(1.15, 1.98, u), y = mix(0.19, 0.09, v);
      const r = oval(a, mix(0.0468, 0.0385, smooth(0.2, 0.08, y)), mix(0.0545, 0.0555, v));
      return place([Math.sin(a) * r, y, -0.022 + Math.cos(a) * r]);
    }, { nu: 14, nv: 14 }), { fabric: 'knit', shade: 0.25 });
    return out;
  }
  if (style === 'loafers') {
    for (const g of sole(0, 0.017, 0.003)) add(g, { fabric: 'rubber', color: '#2E2623' });
    const h = table([[0, 0.054], [0.25, 0.046], [0.45, 0.05], [0.6, 0.054], [0.75, 0.043], [0.9, 0.032], [1, 0.01]]);
    halves(upper((k) => h(k)[0], (k) => (k < 0.02 ? 1 : mix(0.5, 1, smooth(0.5, 0.64, k))), 0.016, 0.0015), { fabric: 'leather' });
    add(foot(), { fabric: 'trim', color: 'skin' });
    halves(sheet((u, v) => { // 발등 띠
      const k = mix(0.6, 0.675, v), ang = u * (Math.PI / 2), w = halfWidth(k, 0.0035), q = h(k)[0] + 0.0025;
      return place([w * Math.cos(ang) ** 0.87, 0.016 + q * Math.sin(ang) ** 0.87, footZ(k, 0.0015)]);
    }, { nu: 18, nv: 6, thick: 0.002, flip: true }), { fabric: 'leather', shade: 0.14 });
    return out;
  }
  for (const g of sole(0, 0.03, 0.006)) add(g, { fabric: 'rubber', color: '#F3F1EC' });
  const h = table([[0, 0.072], [0.25, 0.062], [0.42, 0.068], [0.55, 0.06], [0.72, 0.043], [0.88, 0.031], [1, 0.01]]);
  halves(upper((k) => h(k)[0], (k) => mix(0.72, 1, smooth(0.6, 0.7, k)), 0.027, 0.003), { fabric: 'leather' });
  add(foot(), { fabric: 'trim', color: 'skin' });
  add(sheet((u, v) => { // 혀
    const k = mix(0.36, 0.66, v), y = mix(0.118, 0.077, v), x = mix(-0.021, 0.021, u);
    return place([x, y - 0.012 * (x / 0.021) ** 2, footZ(k, 0) + 0.002]);
  }, { nu: 10, nv: 18, thick: 0.004 }), { fabric: 'cloth', shade: 0.05 });
  add(sheet((u, v) => { // 발목 테두리 쿠션
    const a = u * TAU, b = v * TAU, k = 0.5 + 0.5 * Math.cos(a);
    const x = Math.sin(a) * 0.0335, z = mix(-0.074, 0.032, k);
    const y = mix(0.094, 0.098, k) - 0.008 * Math.sin(a) ** 2;
    return place([x + Math.sin(a) * 0.006 * Math.cos(b), y + 0.0085 * Math.sin(b), z + Math.cos(a) * 0.006 * Math.cos(b)]);
  }, { nu: 48, nv: 12, closed: true, flip: true }), { fabric: 'cloth', shade: 0.08 });
  for (let i = 0; i < 4; i++) { // 끈
    const k = mix(0.45, 0.615, i / 3), y = mix(0.107, 0.0835, i / 3);
    add(sheet((u, v) => {
      const x = mix(-0.0225, 0.0225, v), b = u * TAU;
      return place([x, y + 0.002 - 0.015 * (x / 0.0225) ** 2 + Math.sin(b) * 0.0022, footZ(k, 0) + 0.002 + Math.cos(b) * 0.0034]);
    }, { nu: 8, nv: 14, closed: true }), { fabric: 'rubber', color: '#F7F5F0' });
  }
  return out;
}
/** 신발 안에 보이는 발등 */
const foot = () => sheet((u, v) => {
  const a = u * TAU, y = mix(0.12, 0.03, v);
  const r = oval(a, 0.0305 + 0.001 * v, Math.cos(a) > 0 ? mix(0.037, 0.083, smooth(0, 0.75, v)) : mix(0.036, 0.044, v));
  return place([Math.sin(a) * r, y, -0.02 + Math.cos(a) * r]);
}, { nu: 36, nv: 16, closed: true });
/** 신발 한 짝의 바깥쪽 반을 안쪽 반으로 (발의 중심선 기준) */
function flipFoot(g: BufferGeometry): BufferGeometry {
  const m = mirrored(g);
  const c = Math.cos(FOOT.turn), s = Math.sin(FOOT.turn);
  for (const name of ['position', 'normal']) {
    const a = m.getAttribute(name), o = g.getAttribute(name), base = name === 'position' ? FOOT.x : 0;
    for (let i = 0; i < a.count; i++) {
      const x = o.getX(i) - base, z = o.getZ(i);
      const lx = -(x * c - z * s), lz = x * s + z * c;
      a.setX(i, base + lx * c + lz * s);
      a.setZ(i, lz * c - lx * s);
    }
  }
  return m;
}

// ── 모자 ──
function hatPieces(style: string): Piece[] {
  if (style === 'cap') {
    const tilt = (p: V3): V3 => [p[0], p[1] - p[2] * 0.07, p[2]];
    const crown = sheet((u, v) => {
      const a = u * TAU, p = headPoint(a, v * 0.43, 0.024 + 0.006 * bump(v - 0.45, 0.35));
      const seam = 0.0016 * Math.max(...Array.from({ length: 6 }, (_, i) => bump(((a - (i * Math.PI) / 3 + TAU + Math.PI) % TAU) - Math.PI, 0.035))) * smooth(0.02, 0.15, v);
      return tilt([p[0] - Math.sin(a) * seam, p[1], p[2] - Math.cos(a) * seam]);
    }, { nu: 150, nv: 40, closed: true, thick: 0.003, size: [0.6, 0.2] });
    const bill = sheet((u, v) => {
      const a = mix(-1.02, 1.02, u);
      const p = headPoint(a, 0.425, 0.0245);
      const reach = 0.078 * Math.cos((a / 1.02) * 1.56) ** 0.75 * v;
      return tilt([p[0] * (1 + 0.1 * v), p[1] + 0.002 - 0.016 * v - 0.026 * (p[0] / 0.09) ** 2 * v, p[2] + reach]);
    }, { nu: 48, nv: 18, thick: 0.004 });
    const top = headPoint(0, 0, 0.026);
    const knob = sheet((u, v) => { const a = u * TAU, ph = (v * Math.PI) / 2; return tilt([Math.sin(a) * Math.sin(ph) * 0.0085, top[1] + Math.cos(ph) * 0.006 - 0.001, top[2] + Math.cos(a) * Math.sin(ph) * 0.0085]); }, { nu: 18, nv: 8, closed: true });
    return [cloth(crown), cloth(bill, 'cloth', 0.06), cloth(knob, 'cloth', 0.08)];
  }
  if (style === 'beanie') {
    const rib = (a: number) => 0.0014 * Math.abs(Math.sin(a * 32));
    const body = sheet((u, v) => {
      const a = u * TAU;
      const p = headPoint(a, v * 0.4, 0.022 + 0.011 * (1 - v) ** 1.5 + 0.004 * bump(v - 0.7, 0.2) * Math.sin(a * 5 + 1) + rib(a) * smooth(0.02, 0.2, v));
      return p;
    }, { nu: 384, nv: 34, closed: true, thick: 0.003, size: [0.6, 0.2] });
    const cuff = sheet((u, v) => {
      const a = u * TAU, b = v;
      const p = headPoint(a, mix(0.325, 0.445, b), 0.03 + 0.004 * Math.sin(b * Math.PI) + 0.0018 * Math.abs(Math.sin(a * 32)));
      return p;
    }, { nu: 384, nv: 12, closed: true, thick: 0.005 });
    return [cloth(body, 'knit'), cloth(cuff, 'knit', 0.06)];
  }
  const y0 = 1.728, y1 = 1.832;
  const crown = sheet((u, v) => {
    const a = u * TAU;
    const k = clamp(v / 0.32), y = v < 0.32 ? y1 - 0.004 * k ** 3 : mix(y1 - 0.004, y0, (v - 0.32) / 0.68);
    const edge = smooth(0.2, 0.42, v);
    const r = oval(a, mix(0.083, 0.099, (y1 - y) / (y1 - y0)), mix(0.099, 0.117, (y1 - y) / (y1 - y0)), 2.1);
    return [Math.sin(a) * r * (v < 0.32 ? k * 0.97 : 0.97 + 0.03 * edge), y, HEAD.z + Math.cos(a) * r * (v < 0.32 ? k * 0.97 : 0.97 + 0.03 * edge)];
  }, { nu: 80, nv: 40, closed: true, thick: 0.003, size: [0.6, 0.2] });
  const brim = sheet((u, v) => {
    const a = u * TAU, r = oval(a, 0.0985 + 0.052 * v, 0.1165 + 0.05 * v, 2.05);
    return [Math.sin(a) * r, y0 + 0.004 - 0.043 * v ** 0.9 - 0.004 * Math.cos(a * 2) * v + 0.0009 * Math.sin(v * 44), HEAD.z + Math.cos(a) * r];
  }, { nu: 96, nv: 30, closed: true, thick: 0.0035, size: [0.7, 0.08] });
  const band = sheet((u, v) => { const a = u * TAU, r = oval(a, 0.0995, 0.1175, 2.1) + 0.001; return [Math.sin(a) * r, mix(y0 + 0.022, y0 - 0.001, v), HEAD.z + Math.cos(a) * r]; }, { nu: 80, nv: 4, closed: true });
  return [cloth(crown), cloth(brim), cloth(band, 'cloth', 0.12)];
}

/** 아이템 하나의 모델 조각들 */
export function garment(k: SlotKey, slots: SlotsMap): Piece[] {
  const st = slots[k].style;
  if (k === 'hat') return hatPieces(st);
  if (k === 'outer') return outerPieces(st);
  const outer = slots.outer.active ? slots.outer.style : '';
  if (k === 'top') return topPieces(st, outer);
  if (k === 'bottom') return bottomPieces(st, outer);
  return shoePieces(st);
}
