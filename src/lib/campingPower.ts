// 캠핑 전력 계산기 — 계산 규칙 (화면과 서버 기준표가 함께 쓴다)
// 근거는 기획/camping-power-calc-제작계획.md 4장. 숫자를 바꾸면 그 문서와 기준표 문장도 같이 본다.

import type { Port } from './campingAppliances';

/** 보조배터리 mAh → Wh 환산 전압. 샤오미 3.7V(20,000mAh = 74Wh), 앤커 3.6V(72Wh) */
export const MAH_VOLTS = [3.7, 3.6] as const;
/** 변환 효율 기본값 — Jackery 공식 사용시간 = 용량 × 0.85 ÷ W, Anker "AC 약 85%".
 *  독립 측정: Jackery Explorer 240 v2 리뷰 AC 75%·12V 86%(thetechnologyman), 1,260Wh 제품 AC 62%·12V 53%(Didier Stevens 2025).
 *  USB·전기차 V2L 은 검증 가능한 측정 자료가 없어 같은 기본값을 쓴다. */
export const EFF = 0.85;
/** 화면에서 고르는 효율 — 기본(제조사 안내)과 독립 측정 사례 */
export const EFF_OPTIONS = [
  { eff: 0.85, ko: '85% — 제조사 안내 (Jackery·Anker)', en: '85% — maker guidance (Jackery, Anker)' },
  { eff: 0.75, ko: '75% — 독립 측정 사례 (Jackery 240 v2, 콘센트)', en: '75% — independent test (Jackery 240 v2, AC)' },
] as const;
/** 12V 배터리 종류별 쓸 수 있는 비율 — Dometic(LiFePO4 거의 100%, 납축 50%), Trojan(20~50% 권장). 모름은 가장 보수적인 납산 */
export const USABLE = { lifepo4: 1, leadAcid: 0.5, unknown: 0.5 } as const;
export type Chem = keyof typeof USABLE;
/** 전기차 V2L 최대 출력 — 현대차: 230V 3.6kVA, 120V 1.9kVA (아이오닉5·6, EV6) */
export const V2L_MAX_W = { ko: 3600, en: 1900 } as const;
/** A → W 바꿀 때 기본 전압 (국가 표준 전압) */
export const MAINS_V = { ko: 220, en: 120 } as const;
export const HOURS_PER_MONTH = 720;
/** 현대·기아 V2L 방전 제한 설정 범위 하한 */
export const EV_KEEP_MIN = 20;

export type BatteryUnit = 'mAh' | 'Ah' | 'Wh' | 'kWh' | 'W';

export interface BatteryInput {
  unit: BatteryUnit;
  value: number;
  /** mAh: 3.7/3.6, Ah: 12 등 */
  volts?: number;
  chem?: Chem;
  ev?: { nowPct: number; keepPct: number } | null;
}

export type BatteryResult =
  | { ok: true; rawWh: number; usableWh: number; ratio: number }
  | { ok: false; reason: 'empty' | 'volts' | 'keep' | 'pct' };

const pos = (n: number | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

export function batteryWh(b: BatteryInput): BatteryResult {
  if (!pos(b.value)) return { ok: false, reason: 'empty' };
  let raw: number;
  switch (b.unit) {
    case 'mAh':
      if (!pos(b.volts)) return { ok: false, reason: 'volts' };
      raw = (b.value / 1000) * b.volts; break;
    case 'Ah':
      if (!pos(b.volts)) return { ok: false, reason: 'volts' };
      raw = b.value * b.volts; break;
    case 'kWh': raw = b.value * 1000; break;
    default: raw = b.value; // Wh, 'W 로만 적힘' 은 Wh 로 본다
  }
  let ratio = 1;
  if (b.unit === 'Ah') ratio = USABLE[b.chem ?? 'unknown'];
  if (b.unit === 'kWh' && b.ev) {
    const { nowPct, keepPct } = b.ev;
    if (![nowPct, keepPct].every(p => Number.isFinite(p) && p >= 0 && p <= 100)) return { ok: false, reason: 'pct' };
    if (nowPct <= keepPct) return { ok: false, reason: 'keep' };
    ratio = (nowPct - keepPct) / 100;
  }
  return { ok: true, rawWh: raw, usableWh: raw * ratio, ratio };
}

/** 전자제품 한 줄 (프리셋이든 직접 입력이든 같은 모양) */
export interface Load {
  id: string;
  /** 정격(또는 측정 평균) W, 개수 1개 기준 */
  w: number;
  duty: number;
  count: number;
  hours: number;
  port: Port;
  surge: number;
}

/** 이 제품 때문에 배터리에서 빠져나가는 평균 W */
export const drawW = (l: Load, eff: number = EFF) => (l.w * l.duty * l.count) / eff;

export interface Runtime {
  /** 전부 같이 계속 켜 둘 때 배터리 부담 합 */
  totalDrawW: number;
  hoursAll: number;
  dailyWh: number;
  days: number;
  shares: { id: string; wh: number; pct: number }[];
}

export function runtime(usableWh: number, loads: Load[], eff: number = EFF): Runtime | null {
  const live = loads.filter(l => pos(l.w) && pos(l.count) && l.duty > 0);
  if (!live.length || !pos(usableWh)) return null;
  const totalDrawW = live.reduce((a, l) => a + drawW(l, eff), 0);
  const per = live.map(l => ({ id: l.id, wh: drawW(l, eff) * Math.max(0, l.hours) }));
  const dailyWh = per.reduce((a, p) => a + p.wh, 0);
  return {
    totalDrawW,
    hoursAll: usableWh / totalDrawW,
    dailyWh,
    days: dailyWh > 0 ? usableWh / dailyWh : Infinity,
    shares: per.map(p => ({ ...p, pct: dailyWh > 0 ? (p.wh / dailyWh) * 100 : 0 })),
  };
}

/** 라벨의 A → W */
export const ampsToW = (amps: number, volts: number) => amps * volts;
/** 에너지 라벨의 월간 소비전력량(kWh/월) → 평균 W. 이미 평균이라 가동률은 1 */
export const monthlyKwhToW = (kwh: number) => (kwh * 1000) / HOURS_PER_MONTH;

export type Warning =
  | { code: 'no-ac'; id: string }
  | { code: 'over-output'; totalW: number; maxW: number }
  | { code: 'surge'; id: string; peakW: number; maxW: number }
  | { code: 'big-load'; id: string }
  | { code: 'heater-tip'; id: string }
  | { code: 'lead-acid' }
  | { code: 'ev-keep-low' }
  | { code: 'v2l-over'; totalW: number; maxW: number };

export interface WarnInput {
  loads: (Load & { heating?: boolean })[];
  usableWh: number | null;
  usbOnly: boolean;
  maxOutW: number | null;
  chem: Chem | null;
  ev: { keepPct: number } | null;
  v2lMaxW: number;
}

/** 원본 기획서 10장 경고 규칙 */
export function warnings(x: WarnInput): Warning[] {
  const out: Warning[] = [];
  const peakSum = x.loads.reduce((a, l) => a + l.w * l.count, 0);
  if (x.usbOnly) for (const l of x.loads) if (l.port === 'ac') out.push({ code: 'no-ac', id: l.id });
  if (pos(x.maxOutW ?? undefined)) {
    const max = x.maxOutW as number;
    if (peakSum > max) out.push({ code: 'over-output', totalW: peakSum, maxW: max });
    for (const l of x.loads) if (l.surge > 1 && l.w * l.surge > max) out.push({ code: 'surge', id: l.id, peakW: l.w * l.surge, maxW: max });
  }
  for (const l of x.loads) {
    if (l.port === 'ac' && l.w >= 500 && x.usableWh !== null && x.usableWh < 500) out.push({ code: 'big-load', id: l.id });
    if (l.heating && l.w >= 500) out.push({ code: 'heater-tip', id: l.id });
  }
  if (x.chem === 'leadAcid') out.push({ code: 'lead-acid' });
  if (x.ev) {
    if (x.ev.keepPct < EV_KEEP_MIN) out.push({ code: 'ev-keep-low' });
    if (peakSum > x.v2lMaxW) out.push({ code: 'v2l-over', totalW: peakSum, maxW: x.v2lMaxW });
  }
  return out;
}

/** 대략 크기로 고르기 (라벨을 못 찾을 때). 보조배터리는 3.7V 환산, 파워뱅크는 흔한 용량 등급(예: Jackery Explorer 300·500·1000 = 293·518·1,002Wh) */
export const ROUGH_SIZES = [
  { wh: 37, ko: '손바닥만 한 보조배터리 (10,000mAh 정도)', en: 'Pocket power bank (about 10,000 mAh)' },
  { wh: 74, ko: '큰 보조배터리 (20,000mAh 정도)', en: 'Large power bank (about 20,000 mAh)' },
  { wh: 300, ko: '도시락통만 한 캠핑용 파워뱅크 (300Wh급)', en: 'Lunchbox-size power station (300 Wh class)' },
  { wh: 500, ko: '손잡이 달린 작은 파워뱅크 (500Wh급)', en: 'Small power station with a handle (500 Wh class)' },
  { wh: 1000, ko: '두 손으로 드는 큰 파워뱅크 (1,000Wh급)', en: 'Large two-hand power station (1,000 Wh class)' },
] as const;
