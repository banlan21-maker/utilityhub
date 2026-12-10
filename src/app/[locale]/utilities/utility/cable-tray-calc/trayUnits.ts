// 케이블 트레이 계산기 단위 — 계산은 늘 mm·m, 화면만 mm·m 또는 인치·피트로 보여 준다.
// 미국 현장 관행대로 인치는 1/16 분수, 긴 길이는 피트·인치(4′ 2 3/8″)로 적는다.
// 화면(Client)과 서버 기준표(TrayReference)가 함께 쓴다 — 'use client' 없음.

// 인치 분수·피트 표기는 전선관 벤딩 계산기와 함께 쓰려고 src/lib/inchFormat.ts 로 옮겼다
import { inchFrac, ftIn } from '@/lib/inchFormat';
export { inchFrac, ftIn };

export type TrayUnits = 'metric' | 'imperial';

export const MM_PER_IN = 25.4;
export const M_PER_FT = 0.3048;

/** 미국 트레이 규격 (인치) — 폭과 레일(적재) 높이 */
export const US_TRAY_WIDTHS_IN = [6, 9, 12, 18, 24, 30, 36];
export const US_TRAY_HEIGHTS_IN = [3, 4, 5, 6, 7];

const r1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-US');

/** 짧은 치수 (V-컷 폭·틈·깊이): 26.8 mm / 1 1/16″ */
export const cutText = (mm: number, u: TrayUnits) => (u === 'metric' ? `${r1(mm)} mm` : inchFrac(mm / MM_PER_IN));

/** 긴 치수 (마킹 간격·사선 길이·지지점): 1,234 mm / 4′ 2 3/8″ */
export const longText = (mm: number, u: TrayUnits) => (u === 'metric' ? `${Math.round(mm).toLocaleString('en-US')} mm` : ftIn(mm / MM_PER_IN));
