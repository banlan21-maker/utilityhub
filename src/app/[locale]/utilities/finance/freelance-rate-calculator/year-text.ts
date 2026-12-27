// 단가 계산기 도움말의 {krYear}, {health}, {koRate} 같은 자리를 그 해 기준값과 실제 계산 결과로 채운다.
// 값과 계산은 src/lib/freelanceRate.ts — 화면과 같은 함수라 예시 금액이 어긋나지 않는다 (page.tsx 서버 전용).
import { regionalRates } from '@/lib/freelanceTax';
import { US_TAX, calcRate, currentRateYear } from '@/lib/freelanceRate';

const comma = (n: number) => Math.round(n).toLocaleString('en-US');
const man = (n: number) => comma(n / 10_000);

export function fillRateText<T>(value: T): T {
  const krYear = currentRateYear('KR'), usYear = currentRateYear('US');
  // 예시 조건: 한국 300만 + 고정지출 63만, 미국 $5,000 + $1,600, 월 160시간
  const kr = (efficiency: number) => calcRate({ country: 'KR', year: krYear, netIncome: 3_000_000, fixedCosts: 630_000, monthlyHours: 160, efficiency });
  const us = (efficiency: number) => calcRate({ country: 'US', year: usYear, netIncome: 5000, fixedCosts: 1600, monthlyHours: 160, efficiency });
  const k = kr(80), u = us(80), d = US_TAX[usYear];
  const vars: Record<string, string> = {
    krYear: String(krYear), usYear: String(usYear),
    health: String(Number((regionalRates(krYear).health * 100).toFixed(2))),
    std: comma(d.deduction.single), ssBase: comma(d.ssWageBase),
    koTax: man(k.tax.total), koIncome: man(k.tax.incomeTax), koHealth: comma(Math.round(k.tax.total / 10_000) - Math.round(k.tax.incomeTax / 10_000)), // 반올림해도 합이 맞게
    koBuffer: man(k.buffer), koTotal: man(k.total), koRate: comma(k.hourly), koRate60: comma(kr(60).hourly), koRate100: comma(kr(100).hourly),
    usTax: comma(u.tax.total), usSe: comma(u.tax.contribution), usFed: comma(u.tax.incomeTax),
    usBuffer: comma(u.buffer), usTotal: comma(u.total), usRate: u.hourly.toFixed(2), usRate60: comma(us(60).hourly), usRate100: comma(us(100).hourly),
  };
  return JSON.parse(JSON.stringify(value), (_k, x) =>
    typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, key: string) => vars[key] ?? m) : x) as T;
}
