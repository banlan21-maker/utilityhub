// 겹쳐서 볼팅 방식의 공통 문구·입력 처리 — 화면, 한 번 꺾기, 인쇄가 같은 말을 쓴다.
import { LAP_HOLE_DIA_MM, LAP_HOLE_RATIO, SUPPORT_NEAR_JOINT_M, type BendCut, type LapHole } from '@/lib/cableTray';
import { cutText, MM_PER_IN, type TrayUnits } from './trayUnits';

/** 빈칸이면 쓰는 구멍 높이: 레일 높이의 65% (mm 는 5 단위, 인치는 1/4 단위) */
export const defaultHoleHeight = (railMm: number, units: TrayUnits) => (units === 'metric'
  ? Math.round((railMm * LAP_HOLE_RATIO) / 5) * 5
  : (Math.round((railMm / MM_PER_IN) * LAP_HOLE_RATIO * 4) / 4) * MM_PER_IN);
/** 빈칸이면 쓰는 구멍 지름: 14 mm / 9/16 in */
export const defaultHoleDia = (units: TrayUnits) => (units === 'metric' ? LAP_HOLE_DIA_MM : 0.5625 * MM_PER_IN);

/** 입력칸 글자 → mm. 빈칸은 기본값, 잘못된 값은 0(계산에서 invalid 처리) */
export const fieldMm = (text: string, units: TrayUnits, fallbackMm: number) => {
  if (!text.trim()) return fallbackMm;
  const v = Number(text);
  return Number.isFinite(v) && v > 0 ? (units === 'metric' ? v : v * MM_PER_IN) : 0;
};

/** 구멍 위치 경고. 문제가 없으면 null */
export function lapHoleWarning(hole: LapHole, units: TrayUnits, isKo: boolean): string | null {
  if (hole.status === 'ok') return null;
  const C = (mm: number) => cutText(mm, units);
  if (hole.status === 'invalid') {
    return isKo ? '구멍이 레일 높이를 벗어납니다. 구멍 높이와 지름을 다시 확인하세요.'
      : 'The hole does not fit inside the rail height. Check the hole height and diameter.';
  }
  // 권하는 값을 그대로 넣었을 때 경고가 사라지도록 최소는 올림, 최대는 내림 (1 mm · 1/16 in 단위).
  // 반올림하고 나서 최소가 최대를 넘으면 자리가 없는 것으로 본다
  const unit = units === 'metric' ? 1 : MM_PER_IN / 16;
  const lo = hole.minHeightMm == null ? null : Math.ceil(hole.minHeightMm / unit - 1e-6) * unit;
  const hi = Math.floor(hole.maxHeightMm / unit + 1e-6) * unit;
  const noRoom = lo == null || lo > hi + 1e-6;
  const fix = !noRoom && hole.heightMm < lo
    ? (isKo ? `구멍 높이를 ${C(lo)} 이상으로 올리거나 구멍 지름을 줄이세요.` : `Raise the hole to ${C(lo)} or more, or use a smaller hole.`)
    : noRoom
      ? (isKo ? '이 각도와 레일 높이에서는 구멍 지름을 줄이거나 연결판 방식을 쓰세요.' : 'At this angle and rail height, use a smaller hole or splice plates.')
      : (isKo ? `구멍 높이를 ${C(hi)} 이하로 낮추거나 구멍 지름을 줄이세요.` : `Lower the hole to ${C(hi)} or less, or use a smaller hole.`);
  if (hole.status === 'cuts-slit') {
    return (isKo ? '구멍이 가운데 절단선에 걸립니다. ' : 'The hole runs into the center cut. ') + fix;
  }
  return (isKo ? '구멍 중심이 절단선이나 레일 끝에서 구멍 지름보다 가까워, 볼트 옆에 남는 살이 적습니다(이 계산기의 기준). '
    : 'The hole center is closer to the cut or the rail edge than one hole diameter, so little metal is left beside the bolt (this calculator’s own limit). ') + fix;
}

/** 꺾임 하나를 어떻게 자르는지 한 문장 */
export function lapCutNote(bend: BendCut, isKo: boolean) {
  const bottom = bend.hinge !== 'top';
  return isKo
    ? `${bottom ? '아래' : '위'} 테두리는 자르지 않고 접습니다. ${bottom ? '위' : '아래'} 테두리만 양쪽 세로선 사이를 없애고, 레일은 가운데 한 줄만 자릅니다.`
    : `Leave the ${bottom ? 'bottom' : 'top'} flange whole; it is the fold. Remove the ${bottom ? 'top' : 'bottom'} flange between the two outer marks and cut the rail once down the center.`;
}

/** 근거와 확인할 것 */
export function lapBasis(isKo: boolean) {
  const mm = SUPPORT_NEAR_JOINT_M * 1000;
  return isKo ? [
    '방식: 연결판 없이 레일을 겹쳐 볼트로 조이는 국내 현장 방식(사다리형 트레이, 상하 꺾임). NEMA VE 2-2018과 한국전기설비규정(KEC 232.41)에는 이 방식을 허용하거나 금지하는 문구가 없습니다. 시공 전 감리·설계도서·제조사 기준을 확인하세요.',
    `접지·지지: KEC 232.41은 트레이를 기계적·전기적으로 완전하게 접속하고 접지하도록 합니다. 겹친 자리의 접지 연결을 확인하고 필요하면 본딩 점퍼를 답니다. 지지 ${mm}mm는 조절형 연결판 기준(NEMA VE 2-2018 3.4.3–3.4.4)을 참고로 적용한 값입니다.`,
    '표시 폭·구멍 위치: 기하 계산(높이 × tan(각도 ÷ 2)). 볼트 크기와 개수는 설계도서와 제조사 기준을 따르세요.',
  ] : [
    'Method: a Korean field practice for ladder tray in vertical bends, where the rails overlap and are bolted without splice plates. NEMA VE 2-2018 neither permits nor prohibits it. Get approval from the engineer, inspector or manufacturer before using it.',
    `Bonding and supports: check electrical continuity across the lap and add a bonding jumper where needed. The ${mm} mm (2 ft) support distance is borrowed from the adjustable splice plate guidance (NEMA VE 2-2018, 3.4.3–3.4.4).`,
    'Mark widths and hole positions are geometry: height × tan(angle ÷ 2). Take bolt size and quantity from the project and manufacturer requirements.',
  ];
}
