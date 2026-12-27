// 3.3% 계산기 문구의 {year}, {health}, {ltc}, {pension} 자리를 그 해 지역가입자 요율로 채운다.
// 요율은 src/constants/referenceValues.ts 한 곳에서 관리 (page.tsx 서버 전용).
import { regionalRates } from '@/lib/freelanceTax';

const pct = (v: number) => String(Number((v * 100).toFixed(2)));

/** 객체 안의 모든 문자열에서 {이름} 을 채운다 */
export function fillYear<T>(value: T, year: number): T {
  const r = regionalRates(year);
  const vars: Record<string, string> = {
    year: String(year), health: pct(r.health), ltc: pct(r.longTermCareOfHealth), pension: pct(r.pension),
    baseMin: String(r.pensionBaseMin / 10_000), baseMax: String(r.pensionBaseMax / 10_000),
    baseMinK: r.pensionBaseMin.toLocaleString('en-US'), baseMaxK: r.pensionBaseMax.toLocaleString('en-US'),
  };
  return JSON.parse(JSON.stringify(value), (_k, x) =>
    typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m) : x) as T;
}
