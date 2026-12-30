// 1RM 추정식 4개와 바벨 원판 조합 계산 — 화면·본문 기준표·시험이 같은 함수를 쓴다.
// 화면 문구와 색은 여기 두지 않는다 (원판 색은 규정 색이라 값으로 둔다).

export type Unit = 'kg' | 'lb';
export type FormulaId = 'epley' | 'brzycki' | 'lombardi' | 'oconner';

export const KG_PER_LB = 0.45359237;
export const convert = (v: number, from: Unit, to: Unit) => (from === to ? v : from === 'lb' ? v * KG_PER_LB : v / KG_PER_LB);
/** 소수 첫째 자리 반올림. 51.75 가 51.7499…로 계산돼 내려가는 것을 막는다 */
export const round1 = (v: number) => Math.round(v * 10 * (1 + 1e-12)) / 10;

export const MAX_REPS = 15;
/** 입력칸 상한 (999kg 를 lb 로 바꿔도 들어가게) */
export const MAX_WEIGHT: Record<Unit, number> = { kg: 999, lb: 2205 };

/** 1RM ÷ 든 무게. 1회는 식과 관계없이 든 무게 그대로다. */
const FACTOR: Record<FormulaId, (r: number) => number> = {
  epley: (r) => 1 + r / 30,
  brzycki: (r) => 36 / (37 - r),
  lombardi: (r) => r ** 0.1,
  oconner: (r) => 1 + r / 40,
};
export const FORMULAS: { id: FormulaId; name: string; expr: string }[] = [
  { id: 'epley', name: 'Epley', expr: 'w × (1 + r ÷ 30)' },
  { id: 'brzycki', name: 'Brzycki', expr: 'w × 36 ÷ (37 − r)' },
  { id: 'lombardi', name: 'Lombardi', expr: 'w × r^0.10' },
  { id: 'oconner', name: 'O’Conner', expr: 'w × (1 + r ÷ 40)' },
];

export const factor = (id: FormulaId, reps: number) => (reps === 1 ? 1 : FACTOR[id](reps));
export const oneRepMax = (id: FormulaId, weight: number, reps: number) => weight * factor(id, reps);
/** 1RM 이 정해졌을 때 reps 회를 들 수 있는 무게 (위 식을 거꾸로) */
export const weightForReps = (id: FormulaId, max: number, reps: number) => max / factor(id, reps);

// ── 바·원판 ────────────────────────────────────────────────
export const BARS: Record<Unit, number[]> = { kg: [20, 15, 10], lb: [45, 35] };

export interface Plate { w: number; color: string; dark?: boolean; h: number; t: number }
/** h·t 는 그림용 높이·두께 (실제 치수가 아니라 크기 차이를 보이기 위한 값) */
export const PLATES: Record<Unit, Plate[]> = {
  kg: [
    { w: 25, color: '#dc2626', h: 120, t: 28 },
    { w: 20, color: '#2563eb', h: 120, t: 24 },
    { w: 15, color: '#facc15', dark: true, h: 112, t: 22 },
    { w: 10, color: '#16a34a', h: 100, t: 20 },
    { w: 5, color: '#f8fafc', dark: true, h: 80, t: 18 },
    { w: 2.5, color: '#dc2626', h: 66, t: 16 },
    { w: 1.25, color: '#94a3b8', dark: true, h: 56, t: 16 },
    { w: 1, color: '#16a34a', h: 48, t: 14 },
    { w: 0.5, color: '#f8fafc', dark: true, h: 42, t: 14 },
  ],
  lb: [
    { w: 45, color: '#2563eb', h: 120, t: 26 },
    { w: 35, color: '#facc15', dark: true, h: 112, t: 24 },
    { w: 25, color: '#16a34a', h: 100, t: 22 },
    { w: 10, color: '#f8fafc', dark: true, h: 80, t: 18 },
    { w: 5, color: '#475569', h: 66, t: 16 },
    { w: 2.5, color: '#94a3b8', dark: true, h: 56, t: 16 },
    { w: 1.25, color: '#cbd5e1', dark: true, h: 46, t: 14 },
  ],
};

/** 원판 무게 → 가진 쌍 수. null = 넉넉함, 0 = 없음 */
export type Stock = Record<string, number | null>;
export const MAX_PAIRS = 8;
/** 헬스장에 흔히 있는 구성: 작은 보조 원판(1·0.5kg, 1.25lb)은 없는 것으로 시작 */
export const DEFAULT_STOCK: Record<Unit, Stock> = {
  kg: { 25: null, 20: null, 15: null, 10: null, 5: null, 2.5: null, 1.25: null, 1: 0, 0.5: 0 },
  lb: { 45: null, 35: null, 25: null, 10: null, 5: null, 2.5: null, 1.25: 0 },
};

export interface Load { total: number; perSide: { w: number; count: number }[] }
export interface Loader {
  /** 목표를 넘지 않는 가장 무거운 조합. 목표가 바보다 가벼우면 null */
  below(total: number): Load | null;
  /** 목표보다 무거운(같지 않은) 가장 가벼운 조합. 없으면 null */
  above(total: number): Load | null;
}

const STEP = 0.25; // 모든 원판이 0.25 의 배수
const EPS = 1e-6;
/** 계산 상한: 입력 상한(999kg·2205lb) × 15회의 가장 큰 배수(Brzycki 36/22)보다 크게 */
const MAX_TOTAL: Record<Unit, number> = { kg: 1700, lb: 3700 };

/**
 * 한쪽에 끼울 원판 조합을 만든다 (양쪽은 항상 같게). 개수가 정해진 원판이 섞이면
 * 큰 원판부터 채우는 방식은 맞출 수 있는 무게를 놓칠 수 있어, 가능한 합을 모두 구해 고른다.
 * 고르는 순서: 장수가 적은 것 → 원판 종류가 적은 것(25+15 보다 20×2) → 큰 원판이 많은 것.
 */
export function makeLoader(unit: Unit, bar: number, stock: Stock): Loader {
  const plates = PLATES[unit].filter((p) => stock[p.w] !== 0).map((p) => ({ w: p.w, u: Math.round(p.w / STEP), n: stock[p.w] ?? Infinity })).reverse(); // 작은 것부터
  const size = Math.round(MAX_TOTAL[unit] / 2 / STEP) + 1;
  const NONE = 1e9, PLATE = 100, KIND = 1; // 장수가 먼저, 같으면 종류 수
  const best: Int32Array[] = [new Int32Array(size).fill(NONE)];
  best[0][0] = 0;
  plates.forEach(({ u, n }, i) => {
    const prev = best[i];
    const cur = Int32Array.from(prev);
    const used = new Int32Array(size).fill(NONE);
    for (let v = u; v < size; v++) {
      if (n === Infinity) {
        used[v] = Math.min(prev[v - u] + PLATE + KIND, used[v - u] + PLATE); // 이 원판을 한 장 이상 쓴 경우
        if (used[v] < cur[v]) cur[v] = used[v];
      } else for (let c = 1; c <= n && c * u <= v; c++) cur[v] = Math.min(cur[v], prev[v - c * u] + c * PLATE + KIND);
    }
    best.push(cur);
  });
  const last = best[plates.length];

  const build = (v: number): Load => {
    const perSide: Load['perSide'] = [];
    let rest = v;
    for (let i = plates.length; i > 0; i--) {
      const { w, u, n } = plates[i - 1];
      let c = Math.min(n, Math.floor(rest / u));
      while (c > 0 && best[i - 1][rest - c * u] + c * PLATE + KIND !== best[i][rest]) c--;
      if (c > 0) perSide.push({ w, count: c });
      rest -= c * u;
    }
    return { total: bar + v * STEP * 2, perSide };
  };
  const side = (total: number) => (total - bar) / 2 / STEP;

  return {
    below(total) {
      if (!(total >= bar - EPS)) return null;
      let v = Math.min(size - 1, Math.floor(side(total) + EPS));
      while (v > 0 && last[v] >= NONE) v--;
      return build(Math.max(0, v));
    },
    above(total) {
      let v = Math.max(0, Math.floor(side(total) + EPS) + 1);
      while (v < size && last[v] >= NONE) v++;
      return v < size ? build(v) : null;
    },
  };
}

/**
 * 강도(%1RM)와 그 무게로 할 수 있는 최대 반복 횟수 (평균적인 기준). reps 가 없으면 15회보다 많음.
 * 출처: NSCA 교재 4판 표 — Nuzzo 외 2024 (Sports Medicine, PMC10933212) 표 1 에 실린 값으로 확인.
 */
export const PERCENT_ROWS: { pct: number; reps?: number }[] = [
  { pct: 100, reps: 1 }, { pct: 95, reps: 2 }, { pct: 90, reps: 4 }, { pct: 85, reps: 6 }, { pct: 80, reps: 8 }, { pct: 75, reps: 10 },
  { pct: 70, reps: 11 }, { pct: 65, reps: 15 }, { pct: 60 }, { pct: 55 }, { pct: 50 },
];
