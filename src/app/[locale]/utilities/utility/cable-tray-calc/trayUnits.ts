// 케이블 트레이 계산기 단위 — 계산은 늘 mm·m, 화면만 mm·m 또는 인치·피트로 보여 준다.
// 미국 현장 관행대로 인치는 1/16 분수, 긴 길이는 피트·인치(4′ 2 3/8″)로 적는다.
// 화면(Client)과 서버 기준표(TrayReference)가 함께 쓴다 — 'use client' 없음.

export type TrayUnits = 'metric' | 'imperial';

export const MM_PER_IN = 25.4;
export const M_PER_FT = 0.3048;

/** 미국 트레이 규격 (인치) — 폭과 레일(적재) 높이 */
export const US_TRAY_WIDTHS_IN = [6, 9, 12, 18, 24, 30, 36];
export const US_TRAY_HEIGHTS_IN = [3, 4, 5, 6, 7];

/** 인치 → 가장 가까운 1/16 분수: 1.0625 → 1 1/16″, 0.5 → 1/2″, 4 → 4″ */
export function inchFrac(inches: number): string {
  const neg = inches < 0;
  const n = Math.round(Math.abs(inches) * 16);
  const whole = Math.floor(n / 16);
  let num = n % 16, den = 16;
  while (num && num % 2 === 0) { num /= 2; den /= 2; }
  // 숫자 사이는 줄바꿈 없는 공백 — "1" 과 "1/16″" 이 다른 줄로 갈라지지 않게
  const body = !num ? `${whole}″` : whole ? `${whole}\u00a0${num}/${den}″` : `${num}/${den}″`;
  return neg ? `−${body}` : body;
}

/** 인치 → 피트·인치 (12인치 미만이면 인치만): 50.375 → 4′ 2 3/8″ */
export function ftIn(inches: number): string {
  const n16 = Math.round(inches * 16);
  const ft = Math.floor(n16 / 192);
  const restIn = (n16 - ft * 192) / 16;
  if (!ft) return inchFrac(restIn);
  return restIn ? `${ft}′\u00a0${inchFrac(restIn)}` : `${ft}′`;
}

const r1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-US');

/** 짧은 치수 (V-컷 폭·틈·깊이): 26.8 mm / 1 1/16″ */
export const cutText = (mm: number, u: TrayUnits) => (u === 'metric' ? `${r1(mm)} mm` : inchFrac(mm / MM_PER_IN));

/** 긴 치수 (마킹 간격·사선 길이·지지점): 1,234 mm / 4′ 2 3/8″ */
export const longText = (mm: number, u: TrayUnits) => (u === 'metric' ? `${Math.round(mm).toLocaleString('en-US')} mm` : ftIn(mm / MM_PER_IN));
