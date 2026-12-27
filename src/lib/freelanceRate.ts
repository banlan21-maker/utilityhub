/**
 * 프리랜서 적정 단가 — 세금 추정과 단가 역산.
 *
 * 한국: 종합소득세 기본세율(소득세법 제55조) + 지방소득세 10% + 지역가입자 건강보험료(소득분).
 *   건강보험료율은 src/constants/referenceValues.ts 한 곳에서 읽는다. 장기요양·국민연금·재산분은 넣지 않는다(화면에 안내).
 * 미국(독신 자영업자): 자영업세 + 연방소득세. 주 소득세·QBI 공제는 넣지 않는다(화면에 안내).
 */
import { basicTax, currentRegionalYear, regionalRates } from '@/lib/freelanceTax';

export type RateCountry = 'KR' | 'US';

interface USTaxYear {
  /** 표준공제: 독신 · 부부합산 · 세대주 */
  deduction: { single: number; joint: number; head: number };
  /** Social Security(12.4%) 과세 상한 */
  ssWageBase: number;
  /** 독신 세율 구간 [상한, 세율] */
  brackets: [limit: number, rate: number][];
}

/** 새해 값은 여기 한 줄 추가 (IRS Revenue Procedure 11월 전후, SSA 상한 10월 발표). 2026-12-27 원문 확인 */
export const US_TAX: Record<number, USTaxYear> = {
  // Rev. Proc. 2025-32 (P.L. 119-21 반영) · SSA 상한 연방관보 2025-19763
  2026: {
    deduction: { single: 16_100, joint: 32_200, head: 24_150 },
    ssWageBase: 184_500,
    brackets: [[12_400, 0.10], [50_400, 0.12], [105_700, 0.22], [201_775, 0.24], [256_225, 0.32], [640_600, 0.35], [Infinity, 0.37]],
  },
  // Rev. Proc. 2026-35 · SSA 상한 연방관보 2026-21796
  2027: {
    deduction: { single: 16_600, joint: 33_200, head: 24_925 },
    ssWageBase: 192_300,
    brackets: [[12_800, 0.10], [52_025, 0.12], [109_125, 0.22], [208_325, 0.24], [264_550, 0.32], [661_375, 0.35], [Infinity, 0.37]],
  },
};

const US_YEARS = Object.keys(US_TAX).map(Number).sort((a, b) => a - b);

/** 계산에 쓰는 기준 연도 — 한국 시간 올해를 값이 있는 범위 안으로 맞춘다 */
export function currentRateYear(country: RateCountry, now: Date = new Date()): number {
  if (country === 'KR') return currentRegionalYear(now);
  const y = new Date(now.getTime() + 9 * 3600_000).getUTCFullYear();
  return Math.min(Math.max(y, US_YEARS[0]), US_YEARS[US_YEARS.length - 1]);
}

export interface MonthlyTax {
  /** 한국: 종합소득세 + 지방소득세 / 미국: 연방소득세 */
  incomeTax: number;
  /** 한국: 건강보험료 / 미국: 자영업세 */
  contribution: number;
  total: number;
}

export function krMonthlyTax(grossMonthly: number, year: number): MonthlyTax {
  const incomeTax = basicTax(grossMonthly * 12) * 1.1 / 12;
  const contribution = grossMonthly * regionalRates(year).health;
  return { incomeTax, contribution, total: incomeTax + contribution };
}

export function usMonthlyTax(grossMonthly: number, year: number): MonthlyTax {
  const t = US_TAX[year] ?? US_TAX[US_YEARS[US_YEARS.length - 1]];
  const annual = Math.max(0, grossMonthly * 12);
  const base = annual * 0.9235;
  // 12.4%는 상한까지만, 2.9%는 전액. 추가 메디케어 0.9%(독신 20만 달러 초과분)는 절반 공제 대상이 아니다
  const seTax = Math.min(base, t.ssWageBase) * 0.124 + base * 0.029;
  const additionalMedicare = Math.max(0, base - 200_000) * 0.009;
  const taxable = Math.max(0, annual - seTax * 0.5 - t.deduction.single);
  let incomeTax = 0, prev = 0;
  for (const [limit, rate] of t.brackets) {
    if (taxable <= prev) break;
    incomeTax += (Math.min(taxable, limit) - prev) * rate;
    prev = limit;
  }
  const contribution = (seTax + additionalMedicare) / 12;
  return { incomeTax: incomeTax / 12, contribution, total: incomeTax / 12 + contribution };
}

/**
 * 세금을 낸 뒤 target 이 남는 월 총수입. 세율이 100% 미만이라 (총수입 − 세금)은 늘 증가하므로 이분 탐색으로 찾는다.
 */
export function grossForTakeHome(target: number, taxOf: (gross: number) => number): number {
  if (!(target > 0)) return 0;
  let lo = target, hi = target * 2;
  while (hi - taxOf(hi) < target) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (mid - taxOf(mid) < target) lo = mid; else hi = mid;
  }
  return hi;
}

export interface RateInput { country: RateCountry; year: number; netIncome: number; fixedCosts: number; monthlyHours: number; efficiency: number }

export function calcRate(i: RateInput) {
  const sum = i.netIncome + i.fixedCosts;
  const target = Number.isFinite(sum) ? Math.max(0, sum) : 0;
  const taxOf = (g: number) => (i.country === 'KR' ? krMonthlyTax(g, i.year) : usMonthlyTax(g, i.year));
  // 세금은 (목표 + 지출)이 아니라 실제로 벌어야 하는 총수입에 붙는다
  const gross = grossForTakeHome(target, (g) => taxOf(g).total);
  const tax = taxOf(gross);
  const buffer = gross * 0.10;
  const total = gross + buffer;
  const hours = i.monthlyHours * (i.efficiency / 100);
  return { tax, buffer, total, hourly: hours > 0 ? total / hours : 0 };
}
