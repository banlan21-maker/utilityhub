// 미국 현장식 인치 표기 — 1/16 분수, 긴 길이는 피트·인치(4′ 2 3/8″).
// 케이블 트레이·전선관 벤딩 계산기가 함께 쓴다. 숫자 사이는 줄바꿈 없는 공백(\u00a0).

/** 인치 → 가장 가까운 1/16 분수(unit 으로 1/32·1/64 도): 1.0625 → 1 1/16″, 0.5 → 1/2″, 4 → 4″ */
export function inchFrac(inches: number, unit = 16): string {
  const neg = inches < 0;
  const n = Math.round(Math.abs(inches) * unit);
  const whole = Math.floor(n / unit);
  let num = n % unit, den = unit;
  while (num && num % 2 === 0) { num /= 2; den /= 2; }
  const body = !num ? `${whole}″` : whole ? `${whole}\u00a0${num}/${den}″` : `${num}/${den}″`;
  return neg ? `−${body}` : body;
}

/** 인치 → 피트·인치 (12인치 미만이면 인치만): 50.375 → 4′ 2 3/8″, −5 → −5″ */
export function ftIn(inches: number, unit = 16): string {
  if (inches < 0) return `−${ftIn(-inches, unit)}`;
  const n = Math.round(inches * unit);
  const ft = Math.floor(n / (12 * unit));
  const restIn = (n - ft * 12 * unit) / unit;
  if (!ft) return inchFrac(restIn, unit);
  return restIn ? `${ft}′\u00a0${inchFrac(restIn, unit)}` : `${ft}′`;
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
  // 분수만(11/16)과 대분수(1 1/16)를 나눠 읽는다. 정수와 분수 사이에는 빈칸이나 - 가 있어야 한다
  const m = rest.match(/^(\d+)\/(\d+)$/) ? rest.match(/^()(\d+)\/(\d+)$/)! : rest.match(/^(\d+(?:\.\d+)?|\.\d+)(?:[\s-]+(\d+)\/(\d+))?$/);
  if (!m) return NaN;
  if (m[2] !== undefined && (!Number(m[3]) || m[1].includes('.'))) return NaN;
  return feet * 12 + Number(m[1]) + (m[2] !== undefined ? Number(m[2]) / Number(m[3]) : 0);
}
