/**
 * 도장 계산기 — 이슬점 판정, 도막 두께(WFT↔DFT), 도료 소요량, 2액형 혼합비.
 * 화면 없이 계산만 한다 (노드에서 바로 검증). 내부 단위는 ℃ · µm · ㎡ · L · kg.
 *
 * 근거
 * - 이슬점: Magnus 근사식 a = 17.62, b = 243.12 ℃ (물 표면, −45~60 ℃).
 * - 결로 판정: ISO 8502-4, 업계 관행 "표면온도가 이슬점보다 3 ℃ 이상", 상대습도 85 % 이하.
 * - 도막 두께: WFT = DFT × (100 + 희석률) ÷ 부피 고형분.
 * - 이론 도포율(㎡/L) = 10 × 부피 고형분(%) ÷ DFT(µm). 실제 도포율 = 이론 × (1 − 손실률).
 * - 손실률 참고값: Resene "cost considerations" — 실제/이론 도포율 붓·롤러 0.90, 실내 스프레이 0.80, 실외 스프레이 0.70.
 */

export const MAGNUS_A = 17.62;
export const MAGNUS_B = 243.12;

export const DEFAULT_MARGIN_C = 3;
export const DEFAULT_RH_MAX = 85;
/** "주의" 판정 폭: 차이가 기준 + 2 ℃ 미만이거나 습도가 기준 − 5 % 초과 */
export const CAUTION_MARGIN_C = 2;
export const CAUTION_RH = 5;

const gamma = (t: number, rh: number) => Math.log(rh / 100) + (MAGNUS_A * t) / (MAGNUS_B + t);

/** 이슬점 (℃) */
export function dewPoint(tempC: number, rh: number): number {
  const g = gamma(tempC, rh);
  return (MAGNUS_B * g) / (MAGNUS_A - g);
}

/** 이 기온에서 이슬점이 dpC 가 되는 상대습도 (%) */
export function rhForDewPoint(tempC: number, dpC: number): number {
  return 100 * Math.exp((MAGNUS_A * dpC) / (MAGNUS_B + dpC) - (MAGNUS_A * tempC) / (MAGNUS_B + tempC));
}

export type Verdict = 'ok' | 'caution' | 'no';

export interface DewInput {
  tempC: number;
  rh: number;
  /** 강판 표면온도. 없으면 기온으로 대신 계산 */
  surfaceC?: number | null;
  marginC?: number;
  rhMax?: number;
  /** 화면 온도 단위로 바꾸는 배율 (℃ = 1, ℉ = 1.8). 판정을 화면에 보이는 소수 1자리 값으로 하려고 쓴다 */
  displayScale?: number;
}

export interface DewResult {
  dewPointC: number;
  surfaceC: number;
  surfaceMeasured: boolean;
  /** 표면온도 − 이슬점 */
  spreadC: number;
  verdict: Verdict;
  /** 불가·주의 이유 */
  reasons: ('spread' | 'rh' | 'spreadNear' | 'rhNear')[];
  /** 도장 가능 최소 표면온도 = 이슬점 + 기준 */
  minSurfaceC: number;
  /** 지금 표면온도에서 허용되는 최대 습도 (기준 습도와 결로 기준 중 낮은 쪽) */
  maxRhNow: number;
  marginC: number;
  rhMax: number;
  belowZero: boolean;
}

export function judgeDew(i: DewInput): DewResult {
  const marginC = i.marginC ?? DEFAULT_MARGIN_C;
  const rhMax = i.rhMax ?? DEFAULT_RH_MAX;
  const dp = dewPoint(i.tempC, i.rh);
  const surfaceMeasured = i.surfaceC != null && Number.isFinite(i.surfaceC);
  const surfaceC = surfaceMeasured ? (i.surfaceC as number) : i.tempC;
  const spread = surfaceC - dp;
  // 판정은 화면에 보이는 소수 1자리 값으로 한다 (2.95 가 "3.0 → 불가"로 보이는 일이 없게).
  // ℉ 화면이면 ℉ 로 바꾼 값을 반올림해 비교한다.
  const k = i.displayScale ?? 1;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const shown = r1(spread * k);
  const reasons: DewResult['reasons'] = [];
  if (shown < r1(marginC * k)) reasons.push('spread');
  if (r1(i.rh) > rhMax) reasons.push('rh');
  let verdict: Verdict = reasons.length ? 'no' : 'ok';
  if (verdict === 'ok') {
    if (shown < r1((marginC + CAUTION_MARGIN_C) * k)) reasons.push('spreadNear');
    if (r1(i.rh) > rhMax - CAUTION_RH) reasons.push('rhNear');
    if (reasons.length) verdict = 'caution';
  }
  const maxRhNow = Math.min(rhMax, rhForDewPoint(i.tempC, surfaceC - marginC));
  return {
    dewPointC: dp, surfaceC, surfaceMeasured, spreadC: spread, verdict, reasons,
    minSurfaceC: dp + marginC, maxRhNow: Math.max(0, maxRhNow), marginC, rhMax, belowZero: i.tempC < 0,
  };
}

/* ── 도막 두께 ── */

/** 목표 DFT → 필요한 WFT (µm). thinnerPct = 도료 부피 대비 희석률 */
export const wftForDft = (dftUm: number, solidsPct: number, thinnerPct = 0) => (dftUm * (100 + thinnerPct)) / solidsPct;
/** 측정 WFT → 예상 DFT (µm) */
export const dftFromWft = (wftUm: number, solidsPct: number, thinnerPct = 0) => (wftUm * solidsPct) / (100 + thinnerPct);
/** 희석 후 실제 고형분 (%) */
export const thinnedSolids = (solidsPct: number, thinnerPct = 0) => (solidsPct * 100) / (100 + thinnerPct);

/* ── 소요량 ── */

/** 손실률 참고값 (%). Resene: 실제/이론 도포율 = 붓·롤러 0.90, 실내 스프레이 0.80, 실외 스프레이 0.70 */
export const LOSS_PRESETS = [
  { id: 'brush', pct: 10 },
  { id: 'sprayIn', pct: 20 },
  { id: 'sprayOut', pct: 30 },
] as const;

export interface CoatInput {
  solidsPct: number;
  dftUm: number;
  lossPct: number;
  /** 포장 단위 (L) */
  canL: number;
  /** 통 단가 (원 또는 달러) — 0 이면 비용 계산 안 함 */
  pricePerCan?: number;
  /** 희석률 (%) — 시너 필요량 표시용 */
  thinnerPct?: number;
}

export interface CoatResult {
  theoreticalM2PerL: number;
  practicalM2PerL: number;
  liters: number;
  cans: number;
  leftoverL: number;
  cost: number;
  thinnerL: number;
}

/** 이론 도포율 (㎡/L) */
export const theoreticalRate = (solidsPct: number, dftUm: number) => (10 * solidsPct) / dftUm;

export function coatQuantity(areaM2: number, c: CoatInput): CoatResult | null {
  // 손실률 칸이 비면 NaN — "NaN통"이 보이지 않게 범위 밖과 같이 계산하지 않는다
  if (!(areaM2 > 0 && c.solidsPct > 0 && c.dftUm > 0 && c.canL > 0 && c.lossPct >= 0 && c.lossPct < 100)) return null;
  const theoretical = theoreticalRate(c.solidsPct, c.dftUm);
  const practical = theoretical * (1 - c.lossPct / 100);
  const liters = areaM2 / practical;
  // 부동소수 오차로 8.0000001통이 9통이 되지 않게
  const cans = Math.ceil(liters / c.canL - 1e-9);
  return {
    theoreticalM2PerL: theoretical,
    practicalM2PerL: practical,
    liters,
    cans,
    leftoverL: cans * c.canL - liters,
    cost: c.pricePerCan && c.pricePerCan > 0 ? cans * c.pricePerCan : 0,
    thinnerL: liters * ((c.thinnerPct ?? 0) / 100),
  };
}

/* ── 혼합비 ── */

export type MixBasis = 'weight' | 'volume';
export type MixBy = 'total' | 'base' | 'hardener';

export interface MixInput {
  /** 비율 [주제, 경화제, (시너)] */
  parts: number[];
  by: MixBy;
  /** 기준 양 (비율 기준 단위: 무게비면 kg, 부피비면 L) */
  amount: number;
}

/** 각 성분 양 (비율 기준 단위). 잘못된 입력이면 null */
export function mixAmounts(i: MixInput): number[] | null {
  const parts = i.parts.filter((p, k) => k < 2 || p > 0);
  if (parts.length < 2 || parts.some(p => !(p > 0)) || !(i.amount > 0)) return null;
  const sum = parts.reduce((a, b) => a + b, 0);
  const total = i.by === 'total' ? i.amount : i.by === 'base' ? (i.amount * sum) / parts[0] : (i.amount * sum) / parts[1];
  return parts.map(p => (total * p) / sum);
}

/** 비율 기준과 계량 방법이 다를 때 변환: 무게 = 부피 × 비중 */
export const kgFromL = (liters: number, sg: number) => liters * sg;
export const lFromKg = (kg: number, sg: number) => kg / sg;

/* ── 단위 ── */
export const UNIT = {
  umPerMil: 25.4,
  ft2PerM2: 10.7639104,
  galPerL: 1 / 3.785411784,
  lbPerKg: 2.20462262,
};
export const cToF = (c: number) => (c * 9) / 5 + 32;
export const fToC = (f: number) => ((f - 32) * 5) / 9;
/** 온도 "차이" 변환 (℃ 차 → ℉ 차) */
export const dC2dF = (d: number) => (d * 9) / 5;

/* ── 재도장 ── */
export interface RecoatWindow { earliest: Date; latest: Date | null }
export function recoatWindow(finishedAt: Date, minHours: number, maxHours?: number | null): RecoatWindow | null {
  if (!(minHours >= 0) || Number.isNaN(finishedAt.getTime())) return null;
  const h = 3600_000;
  return {
    earliest: new Date(finishedAt.getTime() + minHours * h),
    latest: maxHours != null && maxHours > minHours ? new Date(finishedAt.getTime() + maxHours * h) : null,
  };
}
