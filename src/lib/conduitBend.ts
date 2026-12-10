// 전선관(EMT·후강) 손 벤더 마킹 계산 — 화면(Client)과 서버 기준표(Reference)가 함께 쓴다.
// 함수는 길이 단위와 무관하다 (인치를 넣으면 인치, mm 를 넣으면 mm 가 나온다).
//
// 출처
//  - Gardner Bender, "Hand Benders How To Guide" (GAR_BRO_032_1220): 90° 공제값(Table 1), 오프셋 배수·줄어듦(Table 2),
//    "줄어듦은 장애물 쪽으로 작업할 때만 더한다".
//  - Klein Tools, "Conduit Bender and Angle Setter Guide" ZIP guide (MKT200815 Rev. 09/20): 3점 새들 표
//    (45° 가운데 = 높이 × 2-1/2, 1인치당 3/16″ / 60° 가운데 = 높이 × 2, 1인치당 1/4″), 오프셋 표.

const rad = (deg: number) => (deg * Math.PI) / 180;

export const OFFSET_ANGLES = [10, 22.5, 30, 45, 60] as const;
export type OffsetAngle = (typeof OFFSET_ANGLES)[number];

/** 두 꺾임 사이 거리 배수 = 1 / sin θ (오프셋 깊이 1당) */
export const offsetMultiplier = (deg: number) => 1 / Math.sin(rad(deg));
/** 줄어듦(shrink) = (1 − cos θ) / sin θ = tan(θ/2) (오프셋 깊이 1당) */
export const shrinkPerUnit = (deg: number) => Math.tan(rad(deg / 2));

/** 벤더에 찍혀 있는 반올림 값 (Gardner Bender Table 2) — 화면에 정확값과 나란히 보여 준다 */
export const BENDER_CHART: Record<OffsetAngle, { mult: number; shrinkIn: string; shrink: number }> = {
  10: { mult: 6.0, shrinkIn: '1/16', shrink: 1 / 16 },
  22.5: { mult: 2.6, shrinkIn: '3/16', shrink: 3 / 16 },
  30: { mult: 2.0, shrinkIn: '1/4', shrink: 1 / 4 },
  45: { mult: 1.4, shrinkIn: '3/8', shrink: 3 / 8 },
  60: { mult: 1.2, shrinkIn: '1/2', shrink: 1 / 2 },
};

/** 90° 공제값(take-up, 인치) — Gardner Bender Table 1. 같은 벤더 머리(shoe)로 구부리는 EMT·후강은 값이 같다. */
export const TAKE_UP_IN = [
  { id: 'emt-1/2', emt: '1/2', rigid: null, in: 5 },
  { id: 'emt-3/4', emt: '3/4', rigid: '1/2', in: 6 },
  { id: 'emt-1', emt: '1', rigid: '3/4', in: 8 },
  { id: 'emt-1-1/4', emt: '1-1/4', rigid: '1', in: 12 },
] as const;

/** 3점 새들 — Klein ZIP guide 표 값 (가운데 꺾임은 벤더의 "가운데 표시"를 쓰므로 정확한 삼각값과 다르다) */
export const SADDLE3 = {
  45: { center: 45, side: 22.5, mult: 2.5, shrink: 3 / 16 },
  60: { center: 60, side: 30, mult: 2.0, shrink: 1 / 4 },
} as const;
export type Saddle3Type = keyof typeof SADDLE3;

/**
 * 배수·줄어듦 기준 — 'chart' = 벤더에 찍힌 표 값(기본, 실제 벤더의 꺾임 반지름에 맞춰 둔 값이라 현장에서 쓰는 숫자),
 * 'exact' = 꺾임을 점으로 본 삼각함수 값. 표에 없는 각도는 늘 정확값.
 */
export type Basis = 'chart' | 'exact';
export function factors(deg: number, basis: Basis = 'chart') {
  const c = basis === 'chart' ? BENDER_CHART[deg as OffsetAngle] : undefined;
  return c
    ? { multiplier: c.mult, shrinkPer: c.shrink, basis: 'chart' as const }
    : { multiplier: offsetMultiplier(deg), shrinkPer: shrinkPerUnit(deg), basis: 'exact' as const };
}

/** 결과에 들어가는 표시 하나 — 관 끝에서 잰 위치, 꺾는 각도(+는 위로, −는 반대로), 벤더의 어느 표시에 맞추는지 */
export interface BendMark {
  at: number;
  deg: number;
  align: 'arrow' | 'star' | 'center';
}

export interface OffsetResult {
  ok: true;
  /** 두 꺾임 사이 거리 */
  between: number;
  /** 이 오프셋으로 관이 줄어드는 길이 */
  shrink: number;
  /** 오프셋이 차지하는 수평 길이 */
  run: number;
  marks: BendMark[];
  multiplier: number;
  shrinkPer: number;
  basis: Basis;
}
export type Fail = { ok: false; reason: 'input' | 'too-short' | 'stub-short' };

const pos = (n: number) => Number.isFinite(n) && n > 0;
/** 0 이상 유한한 수 (거리는 0 도 된다 — 관 끝 바로 앞) */
const nonneg = (n: number) => Number.isFinite(n) && n >= 0;

/**
 * 오프셋 — depth: 비켜 갈 높이, toObstacle: 관 끝에서 장애물(또는 오프셋이 끝나야 할 곳)까지.
 * toward = true: 장애물 쪽으로 작업 → 두 번째 표시 = 거리 + 줄어듦 (Gardner Bender: 장애물 쪽으로 작업할 때만 더한다)
 * toward = false: 관 끝 쪽 기준점에서 오프셋을 시작 → 첫 표시 = 거리, 줄어듦은 관 반대쪽 끝으로 간다.
 */
export function offset(depth: number, deg: number, toObstacle: number, toward = true, basisWanted: Basis = 'chart'): OffsetResult | Fail {
  if (!pos(depth) || !(deg > 0 && deg < 90) || !nonneg(toObstacle)) return { ok: false, reason: 'input' };
  const { multiplier, shrinkPer, basis } = factors(deg, basisWanted);
  const between = depth * multiplier;
  const shrink = depth * shrinkPer;
  const first = toward ? toObstacle + shrink - between : toObstacle;
  if (first < 0) return { ok: false, reason: 'too-short' };
  return {
    ok: true, between, shrink, multiplier, shrinkPer, basis,
    run: depth / Math.tan(rad(deg)),
    marks: [
      { at: first, deg, align: 'arrow' },
      { at: first + between, deg: -deg, align: 'arrow' },
    ],
  };
}

/** 롤링 오프셋 — 세로로 rise, 옆으로 roll 만큼 동시에 비켜 갈 때 실제 오프셋 깊이와 관을 돌릴 각도 */
export function rollingDepth(rise: number, roll: number) {
  const depth = Math.hypot(rise, roll);
  /** 수직(위쪽)에서 옆으로 돌리는 각도 */
  const rotate = (Math.atan2(roll, rise) * 180) / Math.PI;
  return { depth, rotate };
}

export interface Saddle3Result {
  ok: true;
  center: number;
  side: number;
  shrinkToCenter: number;
  /** 새들 전체로 관이 줄어드는 길이 (가운데까지 줄어듦의 2배) */
  shrinkTotal: number;
  marks: BendMark[];
}

/** 3점 새들 — height: 장애물 높이(관 바닥에서 넘을 높이), toCenter: 관 끝에서 장애물 가운데까지 */
export function saddle3(height: number, toCenter: number, type: Saddle3Type = 45): Saddle3Result | Fail {
  if (!pos(height) || !nonneg(toCenter)) return { ok: false, reason: 'input' };
  const t = SADDLE3[type];
  const shrinkToCenter = height * t.shrink;
  const center = toCenter + shrinkToCenter;
  const side = height * t.mult;
  if (center - side < 0) return { ok: false, reason: 'too-short' };
  return {
    ok: true, center, side, shrinkToCenter, shrinkTotal: shrinkToCenter * 2,
    marks: [
      { at: center - side, deg: t.side, align: 'arrow' },
      { at: center, deg: -t.center, align: 'center' },
      { at: center + side, deg: t.side, align: 'arrow' },
    ],
  };
}

export interface Saddle4Result {
  ok: true;
  between: number;
  shrinkTotal: number;
  multiplier: number;
  shrinkPer: number;
  basis: Basis;
  marks: BendMark[];
}

/**
 * 4점 새들 — 오프셋 두 개. height: 넘을 높이, toEdge: 관 끝에서 장애물 앞면까지, width: 장애물 폭(관 진행 방향).
 * 두 번째 표시가 장애물 앞면에 오도록 줄어듦을 더하고, 세 번째 표시 = 두 번째 + 폭.
 */
export function saddle4(height: number, deg: number, toEdge: number, width: number, basisWanted: Basis = 'chart'): Saddle4Result | Fail {
  if (!pos(height) || !pos(width) || !(deg > 0 && deg < 90) || !nonneg(toEdge)) return { ok: false, reason: 'input' };
  const { multiplier, shrinkPer, basis } = factors(deg, basisWanted);
  const between = height * multiplier;
  const shrink = height * shrinkPer;
  const m2 = toEdge + shrink;
  const m1 = m2 - between;
  if (m1 < 0) return { ok: false, reason: 'too-short' };
  const m3 = m2 + width;
  return {
    ok: true, between, shrinkTotal: shrink * 2, multiplier, shrinkPer, basis,
    marks: [
      { at: m1, deg, align: 'arrow' },
      { at: m2, deg: -deg, align: 'arrow' },
      { at: m3, deg: -deg, align: 'arrow' },
      { at: m3 + between, deg, align: 'arrow' },
    ],
  };
}

export interface StubResult {
  ok: true;
  mark: number;
}

/**
 * 90° 세우기 — stub: 관 끝에서 꺾인 바깥면(뒤)까지 원하는 높이, takeUp: 벤더 공제값.
 * 표시 = 높이 − 공제값, 벤더 화살표에 맞춘다. 공제값보다 짧은 높이는 이 벤더로 만들 수 없다.
 */
export function stub90(stub: number, takeUp: number): StubResult | Fail {
  if (!pos(stub) || !pos(takeUp)) return { ok: false, reason: 'input' };
  const mark = stub - takeUp;
  if (mark <= 0) return { ok: false, reason: 'stub-short' };
  return { ok: true, mark };
}

/**
 * 완성 모양(점 꺾임 근사) — 관 끝(0,0)에서 시작해 표시 위치마다 각도만큼 꺾는다. y 는 위가 +.
 * 오프셋은 두 번째 꺾임의 수평 위치가 정확히 "장애물까지 거리"가 된다 (줄어듦 = tan(θ/2) 이므로).
 */
export function bentPath(marks: BendMark[], tail: number): { x: number; y: number }[] {
  const pts = [{ x: 0, y: 0 }];
  let x = 0, y = 0, dir = 0, at = 0;
  for (const m of marks) {
    const len = m.at - at;
    x += len * Math.cos(rad(dir));
    y += len * Math.sin(rad(dir));
    pts.push({ x, y });
    dir += m.deg;
    at = m.at;
  }
  pts.push({ x: x + tail * Math.cos(rad(dir)), y: y + tail * Math.sin(rad(dir)) });
  return pts;
}
