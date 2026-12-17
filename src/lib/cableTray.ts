/**
 * 케이블 트레이 경사·오프셋 구간 현장 가공 계산.
 *
 * 형상 모델: 바닥판 + 양쪽 측면 레일(채널형). 구간은 꺾임 2곳(시작·끝)으로 이루어진다.
 * - 상하 꺾임: 바닥판이 접히는 축. 레일이 안쪽으로 접히는 꺾임은 V-컷(재료 제거),
 *   바깥으로 벌어지는 꺾임은 일자 절개(벌어진 틈은 연결판으로 덮음).
 * - 좌우 꺾임: 바깥 레일이 접히는 축. 바닥판에 안쪽 레일 → 바깥 레일 방향 V-컷,
 *   안쪽 레일은 V-컷 폭만큼 잘라냄.
 * 근거: NEMA VE 2-2018 (Cable Tray Installation Guidelines) 3.4.3~3.4.4(조절형 연결판·지지), 3.5.1(엘보 지지), 3.6(현장 절단·천공).
 * V-컷 폭·틈 공식과 45° 상한은 표준에 없다 — 폭·틈은 기하 계산, 45°는 이 계산기의 기준.
 */

export type BendDirection = 'vertical' | 'horizontal';
/** 상하: 오르막(up) / 내리막(down). 좌우: 옆으로 비키는 오프셋(offset) */
export type RouteKind = 'up' | 'down' | 'offset';
export type CutKind = 'vcut' | 'slit';

/** 기성 엘보 표준 각도 (제조사 기성 엘보 각도) */
export const STANDARD_ELBOWS = [30, 45, 60, 90] as const;
/** 현장 가공 최대 각도 — 표준(NEMA VE 2-2018)에는 상한이 없고, 이 계산기의 기준이다 */
export const FIELD_BEND_MAX_DEG = 45;
/** 연결판·꺾임부 양쪽 지지점 최대 거리 (NEMA VE 2-2018 3.4.3~3.4.4: 600 mm) */
export const SUPPORT_NEAR_JOINT_M = 0.6;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** V-컷 전체 폭 = 2 × 기준치수 × tan(θ/2). 90° 이상이면 기준치수 × 2 (계산기·기준표 공용) */
export const vcutWidth = (refMm: number, deg: number) => (deg < 90 ? 2 * refMm * Math.tan(rad(deg / 2)) : 2 * refMm);
/** 일자 절개를 접은 뒤 벌어지는 틈 = 2 × 기준치수 × sin(θ/2) */
export const slitGap = (refMm: number, deg: number) => 2 * refMm * Math.sin(rad(deg / 2));

export interface SegmentInput {
  direction: BendDirection;
  route: RouteKind;
  /** 트레이 폭 (mm) */
  widthMm: number;
  /** 측면 레일 높이 (mm) */
  heightMm: number;
  /** 상하: 높이차 H, 좌우: 옆 이동 거리 D (m) */
  riseM: number;
  /** 수평 진행 거리 L (m). 0이면 수직(상하) */
  runM: number;
}

export interface BendCut {
  /** 1 = 시작점, 2 = 끝점 */
  index: 1 | 2;
  kind: CutKind;
  /** 좌우 꺾임에서 잘려 나가는 안쪽 레일: 옆으로 이동하는 쪽(toward) / 반대쪽(away) */
  innerRail?: 'toward' | 'away';
  /** V-컷: 중심선에서 한쪽 폭 = 기준치수 × tan(θ/2) (mm). 일자 절개: 틈의 절반 */
  halfMm: number;
  /** V-컷: 잘라 내는 전체 폭. 일자 절개: 접은 뒤 레일 윗면에 벌어지는 틈(직선 거리) = 2 × 기준치수 × sin(θ/2) */
  fullMm: number;
  /** V-컷 깊이 = 기준치수 (mm) */
  depthMm: number;
}

export type SingleBendInput =
  | { direction: 'horizontal'; widthMm: number; angleDeg: number }
  | { direction: 'vertical'; turn: 'up' | 'down'; heightMm: number; angleDeg: number };

export type SingleBendResult =
  | { status: 'ok'; angleDeg: number; refMm: number; bend: BendCut }
  | { status: 'factory-elbow'; angleDeg: number }
  | { status: 'invalid'; reason: 'angle' | 'dimension' };

function makeCut(refMm: number, angleDeg: number, index: BendCut['index'], kind: CutKind, innerRail?: BendCut['innerRail']): BendCut {
  const fullMm = kind === 'slit' ? slitGap(refMm, angleDeg) : vcutWidth(refMm, angleDeg);
  return { index, kind, innerRail, halfMm: fullMm / 2, fullMm, depthMm: refMm };
}

export function calcSingleBend(input: SingleBendInput): SingleBendResult {
  const { angleDeg } = input;
  const horizontal = input.direction === 'horizontal';
  const refMm = horizontal ? input.widthMm : input.heightMm;
  if (!Number.isFinite(angleDeg) || angleDeg <= 0) return { status: 'invalid', reason: 'angle' };
  if (!Number.isFinite(refMm) || refMm <= 0) return { status: 'invalid', reason: 'dimension' };
  if (angleDeg > FIELD_BEND_MAX_DEG) return { status: 'factory-elbow', angleDeg };

  const bend = horizontal
    ? makeCut(refMm, angleDeg, 1, 'vcut', 'toward')
    : makeCut(refMm, angleDeg, 1, input.turn === 'up' ? 'vcut' : 'slit');
  return { status: 'ok', angleDeg, refMm, bend };
}

export interface SegmentResult {
  angleDeg: number;
  isVerticalRiser: boolean;
  slopeLengthM: number;
  /** 가공 기준 치수: 상하 = 레일 높이, 좌우 = 트레이 폭 (mm) */
  refMm: number;
  bends: [BendCut, BendCut];
  /** 평평한 자재에서 두 꺾임 중심선 사이 마킹 거리 A (mm) */
  markingAmm: number;
  fieldBendOk: boolean;
  /** 마킹 간격이 이 값(상하 꺾임의 V-컷 한쪽 폭)보다 커야 두 꺾임이 겹치지 않는다. 좌우 꺾임은 0 */
  minMarkingMm: number;
  /** 두 꺾임이 겹치지 않아 가공할 수 있는지 */
  feasible: boolean;
  /** 이 각도·레일 높이에서 가공할 수 있는 최소 높이차 (m). 좌우 꺾임은 0 */
  minRiseM: number;
}

export function calcSegment(i: SegmentInput): SegmentResult | null {
  const rise = Math.max(0, i.riseM);
  const run = Math.max(0, i.runM);
  if (rise <= 0) return null;
  if (i.direction === 'horizontal' && run <= 0) return null;

  const isVerticalRiser = i.direction === 'vertical' && run === 0;
  const angleDeg = isVerticalRiser ? 90 : (Math.atan(rise / run) * 180) / Math.PI;
  const slopeLengthM = Math.hypot(rise, run);
  const refMm = i.direction === 'vertical' ? i.heightMm : i.widthMm;
  const cut = (index: 1 | 2, kind: CutKind, innerRail?: BendCut['innerRail']) =>
    makeCut(refMm, angleDeg, index, kind, innerRail);

  let bends: [BendCut, BendCut];
  if (i.direction === 'vertical') {
    // 오르막: 시작점은 위로 꺾여 레일이 안쪽 → V-컷, 끝점은 다시 수평으로 → 일자 절개
    bends = i.route === 'down'
      ? [cut(1, 'slit'), cut(2, 'vcut')]
      : [cut(1, 'vcut'), cut(2, 'slit')];
  } else {
    // 오프셋: 두 꺾임의 방향이 반대 → 잘려 나가는 안쪽 레일도 반대
    bends = [cut(1, 'vcut', 'toward'), cut(2, 'vcut', 'away')];
  }

  // 상하: 바닥판이 접히는 축이라 바닥판 길이 = 사선 길이.
  // 좌우: 중심선 기준 사선 길이에 V-컷으로 줄어드는 몫(폭 × tan(θ/2))을 더한다.
  const markingAmm = i.direction === 'vertical'
    ? slopeLengthM * 1000
    : slopeLengthM * 1000 + i.widthMm * Math.tan(rad(angleDeg / 2));

  // 상하 꺾임: V-컷이 사선 구간 쪽으로 half 만큼 들어오므로, 꺾임 사이가 그보다 짧으면 맞은편 꺾임을 넘어간다.
  // 좌우 꺾임은 A = 사선 길이 + half 라서 항상 여유가 있다.
  const minMarkingMm = i.direction === 'vertical' && !isVerticalRiser
    ? bends[i.route === 'down' ? 1 : 0].halfMm : 0;
  return {
    angleDeg,
    isVerticalRiser,
    slopeLengthM,
    refMm,
    bends,
    markingAmm,
    fieldBendOk: angleDeg <= FIELD_BEND_MAX_DEG,
    minMarkingMm,
    feasible: markingAmm > minMarkingMm,
    minRiseM: (minMarkingMm * Math.sin(rad(angleDeg))) / 1000,
  };
}

export interface ElbowOption {
  elbowDeg: number;
  /** 같은 높이차(옆 이동 거리)를 이 엘보 각도로 맞출 때 필요한 수평 진행 거리 (m) */
  runForRiseM: number;
}

/** 계산 각도와 가장 가까운 기성 엘보 (같으면 큰 쪽). 엘보 반경만큼 위치가 달라지므로 카탈로그 확인 필요 */
export function nearestElbow(angleDeg: number, riseM: number): ElbowOption {
  const elbowDeg = [...STANDARD_ELBOWS].sort(
    (a, b) => Math.abs(a - angleDeg) - Math.abs(b - angleDeg) || b - a,
  )[0];
  return { elbowDeg, runForRiseM: elbowDeg >= 90 ? 0 : riseM / Math.tan(rad(elbowDeg)) };
}

/**
 * 사선 구간(꺾임 ① → ②) 위 지지점 위치 (꺾임 ①에서 잰 거리, m).
 * 각 꺾임부에서 600 mm 이내에 하나씩, 그 사이는 maxSpan 이하 균등 배치.
 */
/** 지지 간격 하한 (m) — 화면 입력칸 최소값(0.3 m · 0.3 ft)보다 작게 잡아 정상 입력은 막지 않고 폭주만 막는다 */
export const MIN_SUPPORT_SPAN_M = 0.05;

export function supportPositions(slopeLengthM: number, maxSpanM: number): number[] {
  const S = slopeLengthM;
  const near = SUPPORT_NEAR_JOINT_M;
  // 1e-10 같은 값이면 배열이 수십억 칸이 되어 화면이 멈춘다 → 하한보다 짧은 간격은 계산하지 않는다
  if (S <= 0 || !(maxSpanM >= MIN_SUPPORT_SPAN_M)) return [];
  if (S <= near * 2) return [S / 2];
  const inner = S - near * 2;
  const gaps = Math.max(1, Math.ceil(inner / maxSpanM - 1e-9));
  return Array.from({ length: gaps + 1 }, (_, k) => near + (inner * k) / gaps);
}
