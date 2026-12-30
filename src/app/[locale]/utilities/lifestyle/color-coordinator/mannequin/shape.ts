// 입체 마네킹의 기본 도형 만들기 — 곡면 함수 → 두께가 있는 옷감, 길을 따라가는 관(팔·다리·소매)
// 단위는 미터. x = 마네킹의 왼쪽(화면 오른쪽), y = 위, z = 앞. 각도 0 = 앞, 커질수록 +x 쪽.
import { BufferAttribute, BufferGeometry } from 'three';

export type V3 = [number, number, number];
export type Surface = (u: number, v: number) => V3;

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 0 을 중심으로 폭 w 인 종 모양 */
export const bump = (x: number, w: number) => Math.exp(-((x / w) ** 2));

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** 표: [위치, 값1, 값2, …] 줄들을 단조 3차 곡선으로 잇는다 (꺾이거나 튀지 않음) */
export function table(rows: number[][]): (x: number) => number[] {
  const n = rows.length, m = rows[0].length - 1;
  const xs = rows.map((r) => r[0]);
  const slopes = Array.from({ length: m }, (_, c) => {
    const d = Array.from({ length: n - 1 }, (_, i) => (rows[i + 1][c + 1] - rows[i][c + 1]) / (xs[i + 1] - xs[i]));
    return rows.map((_, i) => {
      if (i === 0) return d[0];
      if (i === n - 1) return d[n - 2];
      return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    });
  });
  return (x) => {
    const up = xs[n - 1] > xs[0];
    let i = 0;
    while (i < n - 2 && (up ? x > xs[i + 1] : x < xs[i + 1])) i++;
    const h = xs[i + 1] - xs[i];
    const t = clamp((x - xs[i]) / h);
    const t2 = t * t, t3 = t2 * t;
    return slopes.map((s, c) => (2 * t3 - 3 * t2 + 1) * rows[i][c + 1] + (t3 - 2 * t2 + t) * h * s[i] + (-2 * t3 + 3 * t2) * rows[i + 1][c + 1] + (t3 - t2) * h * s[i + 1]);
  };
}

/** 모서리가 둥근 타원의 각도 a 방향 반지름 (e = 2 는 타원, 클수록 네모에 가깝다) */
export function oval(a: number, rx: number, rz: number, e = 2): number {
  return (Math.abs(Math.sin(a) / rx) ** e + Math.abs(Math.cos(a) / rz) ** e) ** (-1 / e);
}

export interface SheetOptions {
  nu: number;
  nv: number;
  /** u 방향으로 한 바퀴 도는 면 */
  closed?: boolean;
  /** 옷감 두께 (0 = 한 겹) */
  thick?: number;
  /** 바깥쪽이 반대일 때 */
  flip?: boolean;
  /** 무늬 크기: u·v 방향 길이(m) */
  size?: [number, number];
}

/** 곡면을 격자로 나눠 모델로 만든다. 두께를 주면 안쪽 면과 테두리까지 이어서 옷감처럼 보인다. */
export function sheet(fn: Surface, { nu, nv, closed = false, thick = 0, flip = false, size = [1, 1] }: SheetOptions): BufferGeometry {
  const W = nu + 1, H = nv + 1;
  const P: V3[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) P.push(fn(closed && i === nu ? 0 : i / nu, j / nv));
  const at = (i: number, j: number) => P[j * W + (closed ? (i + nu) % nu : clamp(i, 0, nu))];
  const sign = flip ? -1 : 1;
  const N: V3[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const dv = sub(at(i, Math.min(j + 1, nv)), at(i, Math.max(j - 1, 0)));
    let du = sub(at(i + 1, j), at(i - 1, j));
    // 꼭대기처럼 한 점으로 모이는 줄은 옆 줄의 방향을 빌린다
    if (len(du) < 1e-6) { const jj = j < nv / 2 ? j + 1 : j - 1; du = sub(at(i + 1, jj), at(i - 1, jj)); }
    const c = unit(cross(dv, du));
    N.push([c[0] * sign, c[1] * sign, c[2] * sign]);
  }
  for (const j of [0, nv]) { // 한 점으로 모인 줄은 법선을 평균낸다
    if (len(sub(at(0, j), at(Math.floor(nu / 2), j))) > 1e-6) continue;
    const s: V3 = [0, 0, 0];
    for (let i = 0; i < nu; i++) { const q = N[j * W + i]; s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; }
    const a = unit(s);
    for (let i = 0; i < W; i++) N[j * W + i] = a;
  }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const put = (p: V3, n: V3, a: number, b: number) => { pos.push(...p); nor.push(...n); uv.push(a, b); return pos.length / 3 - 1; };
  const quad = (a: number, b: number, c: number, d: number, rev: boolean) => (rev ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d));
  const layer = (depth: number, dir: 1 | -1) => {
    const base = pos.length / 3;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const p = P[j * W + i], n = N[j * W + i];
      put([p[0] - n[0] * depth, p[1] - n[1] * depth, p[2] - n[2] * depth], [n[0] * dir, n[1] * dir, n[2] * dir], (i / nu) * size[0], (j / nv) * size[1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * W + i;
      quad(a, a + 1, a + W, a + W + 1, (dir < 0) !== flip);
    }
  };
  layer(0, 1);
  if (thick > 0) {
    layer(thick, -1);
    const rim = (line: number[], out: (k: number) => V3) => {
      let prev: [number, number] | null = null;
      for (const k of line) {
        const p = P[k], n = N[k], o = out(k);
        const a = put(p, o, 0, 0);
        const b = put([p[0] - n[0] * thick, p[1] - n[1] * thick, p[2] - n[2] * thick], o, 0, 0);
        if (prev) idx.push(prev[0], a, prev[1], a, b, prev[1], prev[0], prev[1], a, a, prev[1], b);
        prev = [a, b];
      }
    };
    const row = (j: number) => Array.from({ length: W }, (_, i) => j * W + i);
    const col = (i: number) => Array.from({ length: H }, (_, j) => j * W + i);
    rim(row(0), (k) => unit(sub(P[k], P[k + W])));
    rim(row(nv), (k) => unit(sub(P[k], P[k - W])));
    if (!closed) {
      rim(col(0), (k) => unit(sub(P[k], P[k + 1])));
      rim(col(nu), (k) => unit(sub(P[k], P[k - 1])));
    }
  }
  return geometry(pos, nor, uv, idx);
}

function geometry(pos: number[], nor: number[], uv: number[], idx: number[]): BufferGeometry {
  // 삼각형 앞면을 법선 방향에 맞춘다 (뒤집힌 면은 조명이 거꾸로 계산된다)
  const at3 = (a: number[], i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  for (let i = 0; i < idx.length; i += 3) {
    const p = at3(pos, idx[i]);
    const f = cross(sub(at3(pos, idx[i + 1]), p), sub(at3(pos, idx[i + 2]), p));
    const n = at3(nor, idx[i]), m = at3(nor, idx[i + 1]);
    if (f[0] * (n[0] + m[0]) + f[1] * (n[1] + m[1]) + f[2] * (n[2] + m[2]) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

/** 좌우를 뒤집은 복사본 (오른팔 → 왼팔) */
export function mirrored(g: BufferGeometry): BufferGeometry {
  const c = g.clone();
  for (const name of ['position', 'normal']) {
    const a = c.getAttribute(name) as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const ix = c.getIndex()!;
  for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); }
  return c;
}

/** 중심선 표 [t, x, y, z, 반지름x, 반지름z] 를 따라가는 관. extra(각도, t) 만큼 바깥으로 부풀린다. */
export function tube(rows: number[][], extra: (a: number, t: number) => number = () => 0): Surface {
  const f = table(rows);
  const t0 = rows[0][0], t1 = rows[rows.length - 1][0], eps = (t1 - t0) * 0.004;
  return (u, v) => {
    const t = mix(t0, t1, v);
    const [x, y, z, rx, rz] = f(t);
    const p = f(Math.max(t0, t - eps)), q = f(Math.min(t1, t + eps));
    const T = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
    // 앞(z)을 기준으로 단면을 세운다. 팔·다리는 z 방향으로 눕지 않으므로 뒤틀리지 않는다.
    const front = unit([-T[2] * T[0], -T[2] * T[1], 1 - T[2] * T[2]]);
    const side = cross(front, T);
    const a = u * TAU;
    const o = extra(a, t);
    const s = Math.sin(a) * (rx + o), c = Math.cos(a) * (rz + o);
    return [x + side[0] * s + front[0] * c, y + side[1] * s + front[1] * c, z + side[2] * s + front[2] * c];
  };
}
