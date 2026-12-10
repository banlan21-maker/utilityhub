// 미국 현장식 인치 표기 — 1/16 분수, 긴 길이는 피트·인치(4′ 2 3/8″).
// 케이블 트레이·전선관 벤딩 계산기가 함께 쓴다. 숫자 사이는 줄바꿈 없는 공백(\u00a0).

/** 인치 → 가장 가까운 1/16 분수: 1.0625 → 1 1/16″, 0.5 → 1/2″, 4 → 4″ */
export function inchFrac(inches: number): string {
  const neg = inches < 0;
  const n = Math.round(Math.abs(inches) * 16);
  const whole = Math.floor(n / 16);
  let num = n % 16, den = 16;
  while (num && num % 2 === 0) { num /= 2; den /= 2; }
  const body = !num ? `${whole}″` : whole ? `${whole}\u00a0${num}/${den}″` : `${num}/${den}″`;
  return neg ? `−${body}` : body;
}

/** 인치 → 피트·인치 (12인치 미만이면 인치만): 50.375 → 4′ 2 3/8″, −5 → −5″ */
export function ftIn(inches: number): string {
  if (inches < 0) return `−${ftIn(-inches)}`;
  const n16 = Math.round(inches * 16);
  const ft = Math.floor(n16 / 192);
  const restIn = (n16 - ft * 192) / 16;
  if (!ft) return inchFrac(restIn);
  return restIn ? `${ft}′\u00a0${inchFrac(restIn)}` : `${ft}′`;
}

/**
 * 현장에서 쓰는 인치 입력을 숫자로: "12", "12.5", "12 3/8", "12-3/8", "3/8", "4' 2 3/8", "4'", "1′ 6″".
 * 읽을 수 없으면 NaN.
 */
export function parseInches(raw: string): number {
  // 아이폰 "스마트 문장부호"는 ' " 를 ‘ ’ “ ” 로 바꿔 넣는다
  const s = raw.trim().replace(/[″"“”]/g, '').replace(/[′‘’]/g, "'").replace(/\s+/g, ' ');
  if (!s) return NaN;
  let feet = 0;
  let rest = s;
  const q = s.indexOf("'");
  if (q >= 0) {
    feet = Number(s.slice(0, q).trim());
    if (!Number.isFinite(feet) || feet < 0) return NaN;
    rest = s.slice(q + 1).trim().replace(/^-\s*/, '');
    if (!rest) return feet * 12;
  }
  const m = rest.match(/^(\d+(?:\.\d+)?)?(?:[\s-]+)?(?:(\d+)\/(\d+))?$/);
  if (!m || (m[1] === undefined && m[2] === undefined)) return NaN;
  const whole = m[1] !== undefined ? Number(m[1]) : 0;
  const frac = m[2] !== undefined ? Number(m[2]) / Number(m[3]) : 0;
  if (m[2] !== undefined && (!Number(m[3]) || m[1]?.includes('.'))) return NaN;
  return feet * 12 + whole + frac;
}
