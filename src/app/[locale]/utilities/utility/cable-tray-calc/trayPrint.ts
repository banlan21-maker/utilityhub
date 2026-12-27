import { FIELD_BEND_MAX_DEG, SUPPORT_NEAR_JOINT_M, type CutKind, type LapHole, type SegmentInput, type SegmentResult, type SingleBendResult } from '@/lib/cableTray';
import { lapBasis, lapCutNote, lapHoleWarning } from './lapText';
import { ftIn, inchFrac, longText, MM_PER_IN, type TrayUnits } from './trayUnits';

export type PrintJobKind = 'segment' | 'single-bend' | 'riser' | 'tee' | 'cross';
export type PrintField = { label: string; value: string };
export type PrintCut = {
  id: string;
  label: string;
  method: string;
  note?: string;
  depthMm?: number;
  halfWidthMm?: number;
  removalWidthMm?: number;
  openingGapMm?: number;
  /** 겹쳐서 볼팅: 볼트 구멍 */
  hole?: LapHole;
};

export type TrayPrintData = {
  kind: PrintJobKind;
  title: string;
  units: TrayUnits;
  inputs: PrintField[];
  cuts: PrintCut[];
  markings: PrintField[];
  supports: PrintField[];
  warnings: string[];
  /** 근거·확인할 것 (겹쳐서 볼팅은 두 작업 모두, 연결판은 한 번 꺾기만) */
  basis?: string[];
};

/** 0보다 크지만 0.1 mm 로 반올림하면 0 이 되는 값은 '< 0.1 mm' (아주 작은 각도) */
const mmText = (mm: number) => (mm > 0 && mm < 0.05 ? '< 0.1 mm' : `${mm.toFixed(1)} mm`);

export function shortDimension(mm: number, units: TrayUnits) {
  return units === 'metric' ? mmText(mm) : inchFrac(mm / MM_PER_IN);
}

/** 가공 치수(V-컷 폭·틈): 인치면 화면 카드처럼 mm 를 함께 — 1/16″ 아래로 작아 0″ 가 되는 경우도 읽히게 */
export function cutDimension(mm: number, units: TrayUnits) {
  return units === 'metric' ? mmText(mm) : `${inchFrac(mm / MM_PER_IN)} (${mmText(mm)})`;
}

/** 규격 폭·높이: mm 는 정수, 인치는 1/16 분수 */
function sizeLabel(mm: number, units: TrayUnits) {
  return units === 'metric' ? `${Math.round(mm)} mm` : inchFrac(mm / MM_PER_IN);
}

export function singleBendBasis(isKo: boolean) {
  const mm = SUPPORT_NEAR_JOINT_M * 1000;
  return isKo ? [
    `연결판·지지: NEMA VE 2-2018 3.4.3–3.4.4 — 반경이 필요 없는 방향 전환은 조절형 연결판, 양쪽 ${mm}mm(2ft) 이내 지지`,
    `절단 폭·틈: 기하 계산(표준에 공식 없음) · ${FIELD_BEND_MAX_DEG}°는 이 계산기의 적용 상한`,
  ] : [
    `Splices and supports: NEMA VE 2-2018 3.4.3–3.4.4 — Where no bend radius is required, use adjustable splice plates with a support within ${mm} mm (2 ft) on each side.`,
    `Cut width and gap: Calculated from geometry. The standard gives no formula. This calculator limits single bends to ${FIELD_BEND_MAX_DEG}°.`,
  ];
}

type SingleBendPrintOptions = {
  result: Extract<SingleBendResult, { status: 'ok' }>;
  routeLabel: string;
  cutName: (kind: CutKind) => string;
  units: TrayUnits;
  isKo: boolean;
  /** 겹쳐서 볼팅일 때만 */
  hole?: LapHole;
};

export function singleBendPrintData({ result, routeLabel, cutName, units, isKo, hole }: SingleBendPrintOptions): TrayPrintData {
  const { bend, angleDeg, refMm } = result;
  const horizontal = bend.innerRail === 'toward';
  const lap = bend.kind === 'lap';
  const holeWarning = lap && hole ? lapHoleWarning(hole, units, isKo) : null;
  const note = lap ? lapCutNote(bend, isKo) : horizontal
    ? (isKo ? '꺾이는 쪽이 안쪽입니다. 바닥판 V-컷 폭만큼 안쪽 레일을 잘라 내고 바깥 레일은 접습니다.'
      : 'The inside rail faces the turn. Remove the full V width from that rail and fold the outer rail.')
    : (isKo ? '양쪽 측면 레일만 가공하고 바닥판은 자르지 않고 접습니다.'
      : 'Cut both side rails. Leave the bottom intact for the fold.');
  const cut = { id: '1', label: routeLabel, method: cutName(bend.kind), note, depthMm: bend.depthMm };
  return {
    kind: 'single-bend',
    title: isKo ? '케이블 트레이 · 한 번 꺾기' : 'Cable tray · Single bend',
    units,
    inputs: [
      { label: isKo ? '방향' : 'Direction', value: routeLabel },
      { label: horizontal ? (isKo ? '트레이 폭 W' : 'Tray width W') : (isKo ? '레일 높이 H' : 'Rail height H'), value: cutDimension(refMm, units) },
      { label: isKo ? '꺾임 각도' : 'Bend angle', value: `${angleDeg}°` },
    ],
    cuts: [bend.kind === 'slit'
      ? { ...cut, openingGapMm: bend.fullMm }
      : { ...cut, halfWidthMm: bend.halfMm, removalWidthMm: bend.fullMm, ...(lap && { hole }) }],
    basis: lap ? lapBasis(isKo) : singleBendBasis(isKo),
    markings: [],
    supports: [{
      label: lap ? (isKo ? '겹쳐서 볼팅' : 'Overlap & bolt') : horizontal ? (isKo ? '수평 조절형 연결판' : 'Horizontal adjustable splice plate')
        : (isKo ? '수직 조절형 연결판' : 'Vertical adjustable splice plate'),
      value: isKo ? `양쪽 ${SUPPORT_NEAR_JOINT_M * 1000}mm(2ft) 이내 지지`
        : `Support within ${SUPPORT_NEAR_JOINT_M * 1000} mm (2 ft) on each side`,
    }],
    warnings: [isKo ? '곡률 반경이 필요하면 기성 엘보를 검토하세요.' : 'If the bend needs a radius, consider a factory elbow.', ...(holeWarning ? [holeWarning] : [])],
  };
}

type SegmentPrintOptions = {
  input: SegmentInput;
  seg: SegmentResult;
  supports: number[];
  maxSpan: number;
  names: [string, string];
  /** 화면과 같은 이름을 쓰도록 Client 가 넘긴다 */
  routeLabel: string;
  cutName: (kind: CutKind) => string;
  units: TrayUnits;
  isKo: boolean;
  shortSegment: boolean;
  /** 겹쳐서 볼팅일 때만 */
  hole?: LapHole;
};

export function segmentPrintData({
  input, seg, supports, maxSpan, names, routeLabel, cutName, units, isKo, shortSegment, hole,
}: SegmentPrintOptions): TrayPrintData {
  // 화면 lenM 과 같은 식(m ÷ 0.0254)으로 바꿔야 1/16″ 반올림 경계에서 화면과 어긋나지 않는다
  const distance = (m: number) => (units === 'metric' ? longText(m * 1000, units) : ftIn(m / (MM_PER_IN / 1000)));
  const offset = input.direction === 'horizontal';
  const warnings: string[] = [];
  if (!seg.fieldBendOk) {
    warnings.push(isKo
      ? `경고 — 현장 가공 권장 각도 ${FIELD_BEND_MAX_DEG}° 초과. 기성 엘보 사용을 우선 검토하세요.`
      : `Warning — Above the recommended ${FIELD_BEND_MAX_DEG}° field bend limit. Consider factory elbows first.`);
  }
  const lap = seg.bends[0].kind === 'lap';
  const holeWarning = lap && hole ? lapHoleWarning(hole, units, isKo) : null;
  if (holeWarning) warnings.push(holeWarning);
  if (shortSegment && !lap) {
    warnings.push(isKo ? '짧은 구간입니다. 두 연결판이 서로 닿지 않는지 확인하세요.' : 'Short segment. Check clearance between splice plates.');
  }

  const count = supports.length;
  const supportFields: PrintField[] = [
    { label: isKo ? '최대 간격' : 'Max span', value: count ? distance(maxSpan) : (isKo ? '입력 필요' : 'Enter span') },
  ];
  if (count) {
    supportFields.push({ label: isKo ? '총 지지점 수' : 'Total supports', value: String(count) });
    if (count <= 12) {
      supportFields.push({ label: isKo ? '위치' : 'Positions', value: supports.map(distance).join(' · ') });
    } else {
      supportFields.push(
        { label: isKo ? '첫 위치' : 'First', value: distance(supports[0]) },
        { label: isKo ? '끝 위치' : 'Last', value: distance(supports[count - 1]) },
        {
          // 반올림한 간격을 반복해 재면 오차가 쌓이므로, 첫~끝을 등분하라고 적는다
          label: isKo ? '사이 간격' : 'Spacing',
          value: isKo
            ? `첫~끝 위치를 ${count - 1}등분 (약 ${distance(supports[1] - supports[0])})`
            : `Divide first–last into ${count - 1} equal spaces (≈ ${distance(supports[1] - supports[0])})`,
        },
      );
    }
  }

  return {
    kind: 'segment',
    title: isKo ? '케이블 트레이 절단 치수표' : 'Cable tray cut sheet',
    units,
    inputs: [
      { label: isKo ? '구간' : 'Segment', value: routeLabel },
      { label: isKo ? '트레이 폭' : 'Tray width', value: sizeLabel(input.widthMm, units) },
      { label: isKo ? '레일 높이' : 'Rail height', value: sizeLabel(input.heightMm, units) },
      { label: offset ? (isKo ? '옆 이동 거리 D' : 'Offset D') : (isKo ? '높이차 H' : 'Rise H'), value: distance(input.riseM) },
      { label: isKo ? '진행 거리 L' : 'Run L', value: distance(input.runM) },
      { label: isKo ? '꺾임 각도' : 'Bend angle', value: `${seg.angleDeg.toFixed(1)}°` },
    ],
    cuts: seg.bends.map((bend, i) => {
      const base = { id: String(bend.index), label: `${i === 0 ? '①' : '②'} ${names[i]}`, depthMm: bend.depthMm };
      if (bend.kind === 'slit') {
        return { ...base, method: cutName('slit'), openingGapMm: bend.fullMm };
      }
      if (bend.kind === 'lap') {
        return { ...base, method: cutName('lap'), halfWidthMm: bend.halfMm, removalWidthMm: bend.fullMm, hole, note: lapCutNote(bend, isKo) };
      }
      const rail = isKo
        ? { toward: '안쪽 레일 · 이동 방향 쪽', away: '안쪽 레일 · 이동 반대쪽' }
        : { toward: 'Inner rail on offset side', away: 'Inner rail opposite offset' };
      return {
        ...base, method: cutName('vcut'),
        halfWidthMm: bend.halfMm, removalWidthMm: bend.fullMm,
        note: bend.innerRail && rail[bend.innerRail],
      };
    }),
    markings: [
      { label: isKo ? '두 중심선 사이 마킹 간격 A' : 'Flat centerline spacing A', value: longText(seg.markingAmm, units) },
      { label: isKo ? '사선 길이' : 'Slope length', value: distance(seg.slopeLengthM) },
    ],
    supports: supportFields,
    warnings,
    ...(lap && { basis: lapBasis(isKo) }),
  };
}
