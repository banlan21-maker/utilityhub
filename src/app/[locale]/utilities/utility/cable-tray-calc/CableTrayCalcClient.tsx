'use client';

import { useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Ruler } from 'lucide-react';
import { TrayActions } from './PrintSheet';
import SingleBendPanel, { type SingleBendFields } from './SingleBendPanel';
import TrayFittingGuide from './TrayFittingGuide';
import { segmentPrintData } from './trayPrint';
import NavigationActions from '@/app/components/NavigationActions';
import ToolHeader from '@/app/components/ToolHeader';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import {
  calcSegment, lapHole, nearestElbow, supportPositions,
  FIELD_BEND_MAX_DEG, SUPPORT_NEAR_JOINT_M,
  type BendDirection, type CutKind, type RouteKind,
} from '@/lib/cableTray';
import TrayWork3D from './TrayWork3D';
import { BendDetail, SegmentOverview } from './FlatPattern';
import JoinFields, { type JoinState } from './JoinFields';
import { LapDetail, LapOverview } from './LapPattern';
import { defaultHoleDia, defaultHoleHeight, fieldMm, lapBasis, lapCutNote, lapHoleWarning } from './lapText';
import s from './cable-tray-calc.module.css';
import { MM_PER_IN, M_PER_FT, US_TRAY_WIDTHS_IN, US_TRAY_HEIGHTS_IN, cutText, longText, ftIn, inchFrac, type TrayUnits } from './trayUnits';
import { ui } from '@/app/components/ui';

const TRAY_WIDTHS = [100, 150, 200, 300, 400, 450, 600];
const TRAY_HEIGHTS = [60, 80, 100, 120, 150];
const PRESET_ANGLES = [30, 45, 60] as const;
/** 지지점을 화면에 다 적는 최대 개수 (넘으면 "외 N곳") */
const MAX_SUPPORTS_SHOWN = 12;
/** 이보다 크면 mm 를 m 칸에 넣었을 가능성이 높다 (m) */
const UNIT_CHECK_M = 20;
/** 인치 입력에서 이보다 크면(20피트) 피트를 인치 칸에 넣었는지 확인을 권한다 */
const UNIT_CHECK_IN = 240;
const M_PER_IN = MM_PER_IN / 1000;
/** 인치 규격 → mm (선택 상자 값이 정확히 같도록 소수 셋째 자리까지) */
const inToMm = (i: number) => Math.round(i * MM_PER_IN * 1000) / 1000;
/** 꺾임 사이가 이보다 짧으면 연결판 자리 확인을 권한다 (mm) */
const SHORT_SEGMENT_MM = 300;

type Job = 'segment' | 'single-bend' | 'riser' | 'branch';
type Route = { direction: BendDirection; route: RouteKind };

/** 꺾임 이름: 번호(①②) 대신 구간에서의 위치로 부른다 */
const BEND_NAMES: Record<'up' | 'down' | 'offset', { ko: [string, string]; en: [string, string] }> = {
  up: { ko: ['오르막 시작', '오르막 끝'], en: ['Bottom of rise', 'Top of rise'] },
  down: { ko: ['내리막 시작', '내리막 끝'], en: ['Top of drop', 'Bottom of drop'] },
  offset: { ko: ['비키기 시작', '비키기 끝'], en: ['Offset start', 'Offset end'] },
};
const ROUTES: Record<'up' | 'down' | 'offset', Route> = {
  up: { direction: 'vertical', route: 'up' },
  down: { direction: 'vertical', route: 'down' },
  offset: { direction: 'horizontal', route: 'offset' },
};

/** 구간 모양 실루엣 (상하는 옆에서, 좌우는 위에서 본 모습) */
function RouteIcon({ kind }: { kind: 'up' | 'down' | 'offset' }) {
  const d = kind === 'up'
    ? 'M6 46 H46 L94 14 H134'
    : kind === 'down'
      ? 'M6 14 H46 L94 46 H134'
      : 'M6 40 H46 L94 20 H134';
  return (
    <svg viewBox="0 0 140 60" className={s.route_icon} aria-hidden="true">
      {kind === 'offset' ? (
        <>
          <path d={d} fill="none" stroke="currentColor" strokeWidth="14" strokeLinejoin="round" opacity="0.18" />
          <path d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <path d={d} fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
          <path d="M0 56 H140" stroke="currentColor" strokeWidth="1" opacity="0.3" />
        </>
      )}
    </svg>
  );
}

/** H·L(D·L)을 어디서 재는지 보여주는 그림 */
function MeasureDiagram({ direction, down, isKo }: { direction: BendDirection; down: boolean; isKo: boolean }) {
  const riseLabel = direction === 'vertical' ? (isKo ? 'H 높이차' : 'H rise') : (isKo ? 'D 옆 이동' : 'D offset');
  const runLabel = isKo ? 'L 진행 거리' : 'L run';
  // 내리막은 위에서 아래로 내려가는 모양으로 그린다
  const y1 = down ? 50 : 130, y2 = down ? 130 : 50;
  return (
    <svg viewBox="0 0 360 170" className={s.measure_svg} role="img"
      aria-label={isKo ? '측정 위치 그림' : 'Where to measure'}>
      <text x="20" y="16" style={{ fontSize: 12, fontWeight: 500 }}>
        {direction === 'vertical'
          ? (isKo ? '옆에서 본 모습 · 트레이 바닥 기준으로 잼' : 'Side view · measure at tray bottom')
          : (isKo ? '위에서 본 모습 · 트레이 중심선 기준으로 잼' : 'Top view · measure at tray centerline')}
      </text>
      <path d={`M20 ${y1} H120 L240 ${y2} H340`} className={s.measure_line} />
      <line x1="120" y1="148" x2="240" y2="148" className={s.measure_dim} />
      <text x="180" y="166" textAnchor="middle">{runLabel}</text>
      <line x1="252" y1="50" x2="252" y2="130" className={s.measure_dim} />
      <text x="258" y="95">{riseLabel}</text>
      <circle cx="120" cy={y1} r="6" fill="var(--primary)" />
      <circle cx="240" cy={y2} r="6" fill="var(--primary)" />
      <text x="120" y={y1 - 12} textAnchor="middle">{isKo ? '시작' : 'start'}</text>
      <text x="240" y={y2 - 12} textAnchor="middle">{isKo ? '끝' : 'end'}</text>
    </svg>
  );
}

export default function CableTrayCalcClient({ seo }: { seo?: React.ReactNode }) {
  const locale = useLocale();
  const isKo = locale === 'ko';

  const [job, setJob] = useState<Job>('segment');
  const [single, setSingle] = useState<SingleBendFields>({ turn: 'horizontal', angleText: '' });
  /** 상하 꺾임 고정 방식 (경사 구간·한 번 꺾기 공용) */
  const [join, setJoin] = useState<JoinState>({ method: 'plate', holeText: '', diaText: '' });
  const [routeKey, setRouteKey] = useState<'up' | 'down' | 'offset' | null>(null);
  // 영문판은 미국 현장 단위(인치·피트)가 기본. 계산은 늘 mm·m
  const [units, setUnits] = useState<TrayUnits>(isKo ? 'metric' : 'imperial');
  const imp = units === 'imperial';
  const [trayWidth, setTrayWidth] = useState(isKo ? 200 : inToMm(12));
  const [trayHeight, setTrayHeight] = useState(isKo ? 100 : inToMm(4));
  const [inputMode, setInputMode] = useState<'preset' | 'manual'>('preset');
  const [presetAngle, setPresetAngle] = useState<number | null>(null);
  const [riseText, setRiseText] = useState('');
  const [runText, setRunText] = useState('');
  const [activeBend, setActiveBend] = useState<0 | 1>(0);
  /** 단위별로 마지막에 고른 규격 (단위를 갔다 올 때 되돌리기용) */
  const specMemo = useRef<Partial<Record<TrayUnits, { w: number; h: number }>>>({});
  const [maxSpanText, setMaxSpanText] = useState(isKo ? '1.5' : '5');

  const route = job === 'segment' && routeKey ? ROUTES[routeKey] : null;
  const direction = route?.direction ?? 'vertical';
  // 입력칸 숫자(미터 또는 인치) → 계산용 미터
  const riseIn = parseFloat(riseText) || 0;
  const runIn = parseFloat(runText) || 0;
  const toM = (v: number) => (imp ? v * M_PER_IN : v);
  const rise = toM(riseIn);
  const run = inputMode === 'preset'
    ? (presetAngle ? rise / Math.tan((presetAngle * Math.PI) / 180) : 0)
    : toM(runIn);
  // 실측 L 이 음수면 0(수직)으로 고치지 않고 입력 대기 — 정확히 0일 때만 수직 안내
  const inputReady = inputMode === 'preset' ? presetAngle !== null && rise > 0 : rise > 0 && runText.trim() !== '' && run >= 0;

  const segmentInput = route && inputReady
    ? { direction, route: route.route, widthMm: trayWidth, heightMm: trayHeight, riseM: rise, runM: run, join: join.method }
    : null;
  const seg = segmentInput && calcSegment(segmentInput);
  const elbow = seg ? nearestElbow(seg.angleDeg, rise) : null;
  const maxSpan = (parseFloat(maxSpanText) || 0) * (imp ? M_PER_FT : 1);
  const supports = seg && !seg.isVerticalRiser ? supportPositions(seg.slopeLengthM, maxSpan) : [];
  const bend = seg?.bends[direction === 'horizontal' ? 0 : activeBend];
  const holeMm = fieldMm(join.holeText, units, defaultHoleHeight(trayHeight, units));
  const diaMm = fieldMm(join.diaText, units, defaultHoleDia(units));
  /** 겹쳐서 볼팅일 때만 있는 구멍 계산 */
  const hole = seg?.bends[0].kind === 'lap' ? lapHole(trayHeight, seg.angleDeg, holeMm, diaMm) : undefined;
  const holeOk = !!hole && (hole.status === 'ok' || hole.status === 'thin');
  const holeWarn = hole ? lapHoleWarning(hole, units, isKo) : null;
  const names = routeKey ? BEND_NAMES[routeKey][isKo ? 'ko' : 'en'] : (['', ''] as [string, string]);

  const lu = imp ? 'in' : 'm';
  const riseLabel = direction === 'vertical' ? (isKo ? `높이차 H (${lu})` : `Rise H (${lu})`) : (isKo ? `옆 이동 거리 D (${lu})` : `Offset D (${lu})`);
  const runLabel = isKo ? `진행 거리 L (${lu})` : `Run L (${lu})`;

  // 화면 표시: 미터법은 기존 그대로, 인치는 1/16 분수·피트-인치
  const lenM = (m: number, d = 3) => (imp ? ftIn(m / M_PER_IN) : `${m.toFixed(d)}${isKo ? 'm' : ' m'}`);
  const cut = (mm: number) => cutText(mm, units);
  /** 치수 카드: 큰 숫자 + 작은 단위 (인치면 분수와 mm 병기) */
  const cutNum = (mm: number) => (imp ? inchFrac(mm / MM_PER_IN) : mm.toFixed(1));
  const cutUnit = (mm: number) => (imp ? `${mm.toFixed(1)} mm` : 'mm');
  const long = (mm: number) => longText(mm, units);
  const nearJoint = imp ? '2 ft (600 mm)' : `${SUPPORT_NEAR_JOINT_M * 1000}${isKo ? 'mm' : ' mm'}`;

  /** 단위 바꾸기: 입력값을 같은 길이로 옮기고, 규격은 가까운 것으로 */
  const switchUnits = (u: TrayUnits) => {
    if (u === units) return;
    const toImp = u === 'imperial';
    const conv = (t: string, d: number) => {
      const v = parseFloat(t);
      if (t.trim() === '' || Number.isNaN(v)) return t;
      const out = toImp ? v / M_PER_IN : v * M_PER_IN;
      return String(Math.round(out * 10 ** d) / 10 ** d);
    };
    setRiseText(t => conv(t, toImp ? 2 : 3));
    setRunText(t => conv(t, toImp ? 2 : 3));
    setMaxSpanText(t => {
      const v = parseFloat(t);
      if (Number.isNaN(v)) return t;
      return String(Math.round((toImp ? v / M_PER_FT : v * M_PER_FT) * 10) / 10);
    });
    // 구멍 입력: mm ↔ 인치 (빈칸은 그대로 기본값)
    const convHole = (t: string) => {
      const v = parseFloat(t);
      if (Number.isNaN(v)) return t;
      return String(toImp ? Math.round((v / MM_PER_IN) * 1000) / 1000 : Math.round(v * MM_PER_IN * 10) / 10);
    };
    setJoin(j => ({ ...j, holeText: convHole(j.holeText), diaText: convHole(j.diaText) }));
    const nearest = (mm: number, list: number[]) => list.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
    const widths = (to: TrayUnits) => (to === 'imperial' ? US_TRAY_WIDTHS_IN.map(inToMm) : TRAY_WIDTHS);
    const heights = (to: TrayUnits) => (to === 'imperial' ? US_TRAY_HEIGHTS_IN.map(inToMm) : TRAY_HEIGHTS);
    // 단위를 갔다 오면 원래 규격으로 되돌린다 (그 사이 규격을 바꾸지 않았을 때만) — 가까운 규격으로 두 번 옮기면 100mm → 4in → 150mm 처럼 바뀐다
    const prev = specMemo.current[u];
    const backW = prev && nearest(prev.w, widths(units)) === trayWidth ? prev.w : nearest(trayWidth, widths(u));
    const backH = prev && nearest(prev.h, heights(units)) === trayHeight ? prev.h : nearest(trayHeight, heights(u));
    specMemo.current[units] = { w: trayWidth, h: trayHeight };
    setTrayWidth(backW);
    setTrayHeight(backH);
    setUnits(u);
  };
  const widthOptions = imp ? US_TRAY_WIDTHS_IN.map(i => ({ v: inToMm(i), t: `${i} in` })) : TRAY_WIDTHS.map(w => ({ v: w, t: `${w}mm` }));
  const heightOptions = imp ? US_TRAY_HEIGHTS_IN.map(i => ({ v: inToMm(i), t: `${i} in` })) : TRAY_HEIGHTS.map(h => ({ v: h, t: `${h}mm` }));

  const fillExample = () => {
    setRouteKey('down');
    setActiveBend(0);
    setTrayWidth(imp ? inToMm(12) : 300);
    setTrayHeight(imp ? inToMm(4) : 100);
    setInputMode('preset');
    setPresetAngle(30);
    setRiseText(imp ? '10' : '0.25');
  };

  const routeName = (k: 'up' | 'down' | 'offset') => ({
    up: isKo ? '오르막' : 'Rise',
    down: isKo ? '내리막' : 'Drop',
    offset: isKo ? '옆으로 비키기' : 'Side offset',
  })[k];

  const cutName = (k: CutKind) => k === 'lap' ? (isKo ? '겹쳐서 볼팅' : 'Overlap & bolt') : k === 'vcut' ? (isKo ? 'V-컷' : 'V-cut') : (isKo ? '일자 절개' : 'Straight slit');

  const widthField = (
    <div className={ui.field}>
      <label className={ui.label} htmlFor="ct-width">{isKo ? `트레이 폭 (${imp ? 'in' : 'mm'})` : `Tray width (${imp ? 'in' : 'mm'})`}</label>
      <select id="ct-width" className={ui.input} value={trayWidth} onChange={e => setTrayWidth(Number(e.target.value))}>
        {widthOptions.map(o => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </div>
  );
  const heightField = (
    <div className={ui.field}>
      <label className={ui.label} htmlFor="ct-height">{isKo ? `측면 레일 높이 (${imp ? 'in' : 'mm'})` : `Side rail height (${imp ? 'in' : 'mm'})`}</label>
      <select id="ct-height" className={ui.input} value={trayHeight} onChange={e => setTrayHeight(Number(e.target.value))}>
        {heightOptions.map(o => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
      <p className={ui.hint}>{isKo ? '바닥에서 레일 윗면까지' : 'From bottom to top of rail'}</p>
    </div>
  );

  const segmentCopyText = () => {
    if (!seg || !routeKey) return '';
    const lines = [
      `[${isKo ? '케이블 트레이 경사·오프셋 가공' : 'Cable Tray Bend Fabrication'}]`,
      `${isKo ? '구간' : 'Segment'}: ${routeName(routeKey)} · ${isKo ? '폭' : 'W'} ${cut(trayWidth)} · ${isKo ? '레일' : 'Rail'} ${cut(trayHeight)}`,
      `${isKo ? '각도' : 'Angle'}: ${seg.angleDeg.toFixed(1)}° · ${isKo ? '사선 길이' : 'Slope'}: ${lenM(seg.slopeLengthM)}`,
      ...seg.bends.map((b, i) => (b.kind === 'lap'
        ? `${names[i]}: ${cutName(b.kind)} · ${isKo ? '한쪽' : 'half'} ${cut(b.halfMm)} / ${isKo ? '테두리 제거' : 'flange removal'} ${cut(b.fullMm)} / ${lapCutNote(b, isKo)}`
        : b.kind === 'vcut'
        ? `${names[i]}: ${cutName(b.kind)} · ${isKo ? '한쪽' : 'half'} ${cut(b.halfMm)} / ${isKo ? '전체' : 'full'} ${cut(b.fullMm)} / ${isKo ? '깊이' : 'depth'} ${cut(b.depthMm)}`
        : `${names[i]}: ${cutName(b.kind)} · ${isKo ? '접은 뒤 틈' : 'gap after bending'} ${cut(b.fullMm)} / ${isKo ? '깊이' : 'depth'} ${cut(b.depthMm)}`)),
      hole && holeOk ? (isKo
        ? `볼트 구멍: 중심선에서 한쪽 ${cut(hole.offsetMm)} · 접는 테두리에서 ${cut(hole.heightMm)} · 지름 ${cut(hole.diaMm)}`
        : `Bolt holes: ${cut(hole.offsetMm)} each side of center · ${cut(hole.heightMm)} from the fold flange · ${cut(hole.diaMm)} dia.`) : '',
      `${isKo ? '마킹 간격 A' : 'Marking A'}: ${long(seg.markingAmm)}`,
      `${isKo ? '지지점(시작 꺾임부터)' : 'Supports (from the start bend)'}: ${supports.slice(0, MAX_SUPPORTS_SHOWN).map(x => lenM(x, 2)).join(', ')}${supports.length > MAX_SUPPORTS_SHOWN ? (isKo ? ` … 외 ${supports.length - MAX_SUPPORTS_SHOWN}곳` : ` … +${supports.length - MAX_SUPPORTS_SHOWN} more`) : ''}`,
      elbow ? `${isKo ? '기성 엘보' : 'Factory elbow'}: ${elbow.elbowDeg}° ${elbow.elbowDeg < 90 ? `(L ${lenM(elbow.runForRiseM, 2)})` : ''}` : '',
      // 화면·인쇄에 나오는 경고(45° 초과, 짧은 구간)를 복사문에도
      ...(segmentInput ? segmentPrintData({
        input: segmentInput, seg, supports, maxSpan, names, units, isKo,
        routeLabel: routeName(routeKey), cutName, shortSegment: seg.markingAmm < SHORT_SEGMENT_MM, hole,
      }).warnings : []),
      ...(hole ? lapBasis(isKo) : []),
    ].filter(Boolean);
    return lines.join('\n');
  };

  const titleStr = isKo ? '케이블 트레이 경사·오프셋 가공 계산기' : 'Cable Tray Slope & Offset Fabrication Calculator';
  const descStr = isKo
    ? '높이차와 거리만 넣으면 꺾임 두 곳의 V-컷·일자 절개 치수, 마킹 간격, 지지점 위치를 계산하고, 표시·절단·접기·고정까지 작업 순서를 3D로 보여줍니다.'
    : 'Enter rise and run to get V-cut and slit dimensions for both bends, marking distance and support positions, plus a step-by-step 3D of marking, cutting, bending and fixing.';

  return (
    <div className={s.container}>
      <NavigationActions />

      <ToolHeader icon={<Ruler />} title={titleStr} subtitle={descStr} />

      {/* ── STEP 1 구간 종류 ── */}
      <section className={`${ui.card} ${s.step_card}`}>
        <div className={`${ui.badge} ${s.step_label}`}>STEP 1</div>
        <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '어떤 작업인가요?' : 'Choose a task'}</h2>
        <div className={`${ui.chips} ${s.job_chips}`} role="group" aria-label={isKo ? '가공 종류' : 'Task'}>
          {(['segment', 'single-bend', 'riser', 'branch'] as const).map(k => (
            <button type="button" key={k} aria-pressed={job === k} onClick={() => setJob(k)}
              className={`${ui.chip} ${job === k ? ui.chipActive : ''}`}>
              {{
                segment: isKo ? '경사·비키기' : 'Slope & offset',
                'single-bend': isKo ? '한 번 꺾기' : 'Single bend',
                riser: isKo ? '90° 수직 전환' : '90° vertical turn',
                branch: isKo ? '분기(T·십자)' : 'Tee & cross',
              }[k]}
            </button>
          ))}
        </div>
        {job === 'segment' && (
          <>
            <div className={s.route_grid} role="radiogroup" aria-label={isKo ? '구간 종류' : 'Segment type'}>
              {(['up', 'down', 'offset'] as const).map(k => (
                <button key={k} type="button" role="radio" aria-checked={routeKey === k}
                  className={`${s.route_card} ${routeKey === k ? s.route_active : ''}`}
                  onClick={() => { setRouteKey(k); setActiveBend(0); }}>
                  <RouteIcon kind={k} />
                  <span className={s.route_label}>{routeName(k)}</span>
                  <span className={s.route_desc}>
                    {k === 'up' && (isKo ? '수평 → 위로 → 수평 (상하 꺾임)' : 'Level → up → level')}
                    {k === 'down' && (isKo ? '수평 → 아래로 → 수평 (상하 꺾임)' : 'Level → down → level')}
                    {k === 'offset' && (isKo ? '같은 높이에서 옆으로 비킴 (좌우 꺾임)' : 'Shift sideways on the same level')}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm} ${s.example_btn}`} onClick={fillExample}>
              {imp
                ? (isKo ? '예시 채우기: 천장 랙에서 10인치 내려가는 30° 구간' : 'Example: 30° drop of 10 in from a ceiling rack')
                : (isKo ? '예시 채우기: 천장 랙에서 0.25m 내려가는 30° 구간' : 'Example: 30° drop of 0.25 m from a ceiling rack')}
            </button>
          </>
        )}
        {(job === 'segment' || job === 'single-bend') && (
          <div className={ui.chips} role="group" aria-label={isKo ? '단위' : 'Units'}>
            {(['metric', 'imperial'] as const).map(u => (
              <button key={u} type="button" aria-pressed={units === u} className={`${ui.chip} ${units === u ? ui.chipActive : ''}`} onClick={() => switchUnits(u)}>
                {u === 'metric' ? (isKo ? 'mm · m' : 'Metric (mm · m)') : (isKo ? '인치 · 피트' : 'Inches & feet')}
              </button>
            ))}
          </div>
        )}
        {job === 'segment' && <div className={s.spec_grid}>{widthField}{heightField}</div>}
      </section>

      {job === 'single-bend' && (
        <SingleBendPanel fields={single} onChange={setSingle} isKo={isKo} units={units} widthMm={trayWidth} heightMm={trayHeight}
          widthField={widthField} heightField={heightField} cutName={cutName}
          join={join} onJoinChange={setJoin} holeMm={holeMm} diaMm={diaMm} />
      )}
      {(job === 'riser' || job === 'branch') && <TrayFittingGuide key={job} kind={job} isKo={isKo} />}

      {/* ── STEP 2 치수 ── */}
      {route && (
        <section className={`${ui.card} ${s.step_card}`}>
          <div className={`${ui.badge} ${s.step_label}`}>STEP 2</div>
          <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '치수 입력' : 'Dimensions'}</h2>
          <MeasureDiagram direction={direction} down={routeKey === 'down'} isKo={isKo} />

          <div className={ui.segmented}>
            <button type="button" className={`${ui.segment} ${inputMode === 'preset' ? ui.segmentActive : ''}`}
              aria-pressed={inputMode === 'preset'} onClick={() => setInputMode('preset')}>
              {isKo ? '각도로 정하기' : 'By angle'}
            </button>
            <button type="button" className={`${ui.segment} ${inputMode === 'manual' ? ui.segmentActive : ''}`}
              aria-pressed={inputMode === 'manual'} onClick={() => setInputMode('manual')}>
              {isKo ? '실측 H·L 입력' : 'Measured H & L'}
            </button>
          </div>

          {inputMode === 'preset' && (
            <div className={s.preset_grid}>
              {PRESET_ANGLES.map(a => (
                <button key={a} type="button" className={`${ui.chip} ${s.preset_btn} ${presetAngle === a ? ui.chipActive : ''}`}
                  aria-pressed={presetAngle === a} aria-label={isKo ? `${a}도 선택` : `Select ${a} degrees`}
                  onClick={() => setPresetAngle(a)}>
                  {a}°
                </button>
              ))}
            </div>
          )}

          <div className={s.spec_grid}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="ct-rise">{riseLabel}</label>
              <input id="ct-rise" className={`${ui.input} ${ui.inputLg}`} type="number" inputMode="decimal" step="0.01" min="0"
                placeholder={imp ? (isKo ? '예: 10' : 'e.g. 10') : (isKo ? '예: 0.25' : 'e.g. 0.25')} value={riseText} onChange={e => setRiseText(e.target.value)} />
              {imp && <p className={ui.hint}>{isKo ? '인치로 입력 — 2피트 = 24' : 'Inches — 2 ft = 24, 1/2 = 0.5'}</p>}
            </div>
            {inputMode === 'manual' && (
              <div className={ui.field}>
                <label className={ui.label} htmlFor="ct-run">{runLabel}</label>
                <input id="ct-run" className={`${ui.input} ${ui.inputLg}`} type="number" inputMode="decimal" step="0.01" min="0"
                  placeholder={imp ? (isKo ? '예: 17.3' : 'e.g. 17.3') : (isKo ? '예: 0.43' : 'e.g. 0.43')} value={runText} onChange={e => setRunText(e.target.value)} />
                {direction === 'vertical' && (
                  <p className={ui.hint}>{isKo ? '수직으로 올라가면 0 입력' : 'Enter 0 for a vertical riser'}</p>
                )}
              </div>
            )}
          </div>
          {!imp && (rise >= UNIT_CHECK_M || (inputMode === 'manual' && run >= UNIT_CHECK_M * 2.5)) && (
            <div className={`${ui.notice} ${ui.amber}`}>
              {isKo
                ? `입력 단위는 미터(m)입니다. 지금 값은 ${rise >= UNIT_CHECK_M ? `${rise}m` : `${run}m`}로 계산됩니다. 250mm라면 0.25를 넣으세요.`
                : `Inputs are in metres. This is being read as ${rise >= UNIT_CHECK_M ? `${rise} m` : `${run} m`}. For 250 mm enter 0.25.`}
            </div>
          )}
          {imp && (riseIn >= UNIT_CHECK_IN || (inputMode === 'manual' && runIn >= UNIT_CHECK_IN * 2.5)) && (
            <div className={`${ui.notice} ${ui.amber}`}>
              {isKo
                ? `입력 단위는 인치입니다. 지금 값은 ${riseIn >= UNIT_CHECK_IN ? ftIn(riseIn) : ftIn(runIn)}로 계산됩니다. 2피트라면 24를 넣으세요.`
                : `Inputs are in inches. This is being read as ${riseIn >= UNIT_CHECK_IN ? ftIn(riseIn) : ftIn(runIn)}. For 2 ft enter 24.`}
            </div>
          )}
          {direction === 'vertical' && (
            <JoinFields value={join} onChange={setJoin} isKo={isKo} units={units} railMm={trayHeight} idBase="ct-seg" />
          )}
          {inputMode === 'manual' && direction === 'horizontal' && runText.trim() !== '' && run <= 0 && (
            <div className={`${ui.notice} ${ui.amber}`}>{isKo ? '옆으로 비키는 구간은 진행 거리 L이 0보다 커야 합니다. 90° 방향 전환은 기성 90° 수평 엘보를 사용하세요.' : 'Run L must be greater than 0. For a 90° turn use a factory 90° horizontal elbow.'}</div>
          )}
        </section>
      )}

      {/* ── STEP 3 결과 + 시공 방식 ── */}
      {seg?.isVerticalRiser && routeKey && (
        <TrayFittingGuide kind="riser" isKo={isKo} step={3}
          summary={isKo
            ? `${routeName(routeKey)} · 높이차 H ${lenM(rise)} · 진행 거리 L 0 · 90° 수직 엘보 × 2`
            : `${routeName(routeKey)} · H ${lenM(rise)} · Run L 0 · Two 90° vertical elbows`} />
      )}
      {seg && !seg.isVerticalRiser && elbow && routeKey && (
        <section className={`${ui.card} ${s.step_card}`}>
          <div className={`${ui.badge} ${s.step_label}`}>STEP 3</div>
          <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '계산 결과와 시공 방식' : 'Results and method'}</h2>

          <div className={s.result_big_grid}>
            <div className={`${ui.result} ${s.result_big}`}>
              <span className={s.result_num}>{seg.angleDeg.toFixed(1)}</span><span className={s.result_unit}>°</span>
              <div className={s.result_label}>{isKo ? '꺾임 각도' : 'Bend angle'}</div>
            </div>
            <div className={`${ui.result} ${s.result_big}`}>
              <span className={s.result_num}>{imp ? ftIn(seg.slopeLengthM / M_PER_IN) : seg.slopeLengthM.toFixed(3)}</span>{!imp && <span className={s.result_unit}>m</span>}
              <div className={s.result_label}>{isKo ? '사선 길이 (시작 → 끝 꺾임)' : 'Slope length (start → end bend)'}</div>
            </div>
          </div>
          <div className={s.result_sub_grid}>
            <div className={s.result_sub}><span>{isKo ? '진행 거리 L' : 'Run L'}</span><strong>{lenM(run)}</strong></div>
            <div className={s.result_sub}><span>{direction === 'vertical' ? (isKo ? '높이차 H' : 'Rise H') : (isKo ? '옆 이동 D' : 'Offset D')}</span><strong>{lenM(rise)}</strong></div>
            <div className={s.result_sub}><span>{isKo ? '사선 구간 자재 +5%' : 'Slope stock +5%'}</span><strong>{lenM((seg.markingAmm / 1000) * 1.05, 2)}</strong></div>
            <div className={s.result_sub}><span>{isKo ? '사선 구간 자재 +10%' : 'Slope stock +10%'}</span><strong>{lenM((seg.markingAmm / 1000) * 1.1, 2)}</strong></div>
          </div>

          <div className={s.method_grid}>
            <div className={`${s.method_card} ${seg.fieldBendOk ? '' : s.method_dim}`}>
              <h3>{isKo ? '① 현장 가공 (자르고 접기)' : 'A. Field fabrication (cut & bend)'}</h3>
              <span>{hole ? (isKo ? '꺾임 두 곳을 가공해 레일을 겹치고 볼트로 조입니다. 아래 STEP 4 치수를 사용하세요.' : 'Cut both bends, overlap the rails and bolt them. Use the STEP 4 dimensions below.') : isKo ? `꺾임 두 곳을 가공하고 각도 조절형 연결판으로 고정합니다. 아래 STEP 4 치수를 사용하세요.` : 'Cut both bends and join them with adjustable splice plates. Use the STEP 4 dimensions below.'}</span>
              {!seg.fieldBendOk && (
                <strong>{isKo ? `${FIELD_BEND_MAX_DEG}°를 넘으면 현장 가공보다 기성 엘보를 권장합니다.` : `Above ${FIELD_BEND_MAX_DEG}°, factory elbows are recommended.`}</strong>
              )}
            </div>
            <div className={s.method_card}>
              <h3>{isKo ? '② 기성 엘보 사용' : 'B. Factory elbows'}</h3>
              <span>
                {isKo ? '가장 가까운 규격: ' : 'Nearest size: '}
                <strong>{elbow.elbowDeg}° {direction === 'vertical' ? (isKo ? '수직 엘보' : 'vertical elbow') : (isKo ? '수평 엘보' : 'horizontal elbow')} × 2</strong>
              </span>
              {elbow.elbowDeg < 90 && Math.abs(elbow.elbowDeg - seg.angleDeg) > 0.5 && (
                <span>
                  {isKo
                    ? `같은 ${direction === 'vertical' ? '높이차' : '옆 이동'} ${lenM(rise, 2)}를 ${elbow.elbowDeg}°로 맞추려면 진행 거리 L을 약 ${lenM(elbow.runForRiseM, 2)}로 잡으세요.`
                    : `To keep ${lenM(rise, 2)} at ${elbow.elbowDeg}°, set run L to about ${lenM(elbow.runForRiseM, 2)}.`}
                </span>
              )}
              <span className={ui.hint}>{isKo ? '엘보는 곡률 반경이 있어 시작·끝 위치가 달라집니다. 제조사 카탈로그 치수를 확인하세요.' : 'Elbows have a radius, so start/end points shift. Check the manufacturer catalog.'}</span>
            </div>
          </div>
        </section>
      )}

      {/* ── STEP 4 작업 순서 3D + 가공 치수 ── */}
      {seg && routeKey && !seg.isVerticalRiser && !seg.feasible && (
        <section className={`${ui.card} ${s.step_card}`}>
          <div className={`${ui.badge} ${s.step_label}`}>STEP 4</div>
          <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '이 치수로는 가공할 수 없습니다' : 'This cannot be fabricated'}</h2>
          <div className={`${ui.notice} ${ui.red}`}>
            {hole ? (isKo
              ? `꺾임 두 곳이 너무 가깝습니다. 겹친 레일끼리 서로 닿습니다. 마킹 간격이 ${long(seg.minMarkingMm)}보다 커야 하는데 ${long(seg.markingAmm)}입니다. 레일 ${cut(trayHeight)}를 ${seg.angleDeg.toFixed(1)}°로 꺾으려면 높이차가 ${long(seg.minRiseM * 1000)}보다 커야 합니다. 높이차를 키우거나 각도를 줄이세요.`
              : `The two bends are too close, so the overlapping rails would run into each other. The marks must be more than ${long(seg.minMarkingMm)} apart but are ${long(seg.markingAmm)}. A ${cut(trayHeight)} rail bent ${seg.angleDeg.toFixed(1)}° needs a rise of more than ${long(seg.minRiseM * 1000)}. Increase the rise or use a smaller angle.`)
              : isKo
              ? `꺾임 두 곳이 너무 가깝습니다. V-컷이 중심선에서 한쪽으로 ${cut(seg.minMarkingMm)} 들어가는데, 두 꺾임 사이는 ${long(seg.markingAmm)}뿐이라 맞은편 꺾임을 넘어갑니다. 레일 ${cut(trayHeight)}를 ${seg.angleDeg.toFixed(1)}°로 꺾으려면 높이차가 ${long(seg.minRiseM * 1000)}보다 커야 합니다. 높이차를 키우거나 각도를 줄이세요.`
              : `The two bends are too close. The V-cut reaches ${cut(seg.minMarkingMm)} from its centerline, but the bends are only ${long(seg.markingAmm)} apart, so it would run past the other bend. A ${cut(trayHeight)} rail bent ${seg.angleDeg.toFixed(1)}° needs a rise of more than ${long(seg.minRiseM * 1000)}. Increase the rise or use a smaller angle.`}
          </div>
        </section>
      )}
      {seg && bend && routeKey && !seg.isVerticalRiser && seg.feasible && (
        <section className={`${ui.card} ${s.step_card}`}>
          <div className={`${ui.badge} ${s.step_label}`}>STEP 4</div>
          <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '작업 순서와 가공 치수' : 'Work steps and cut dimensions'}</h2>
          {!hole && seg.markingAmm < SHORT_SEGMENT_MM && (
            <div className={`${ui.notice} ${ui.amber}`}>
              {isKo
                ? `두 꺾임 사이가 ${long(seg.markingAmm)}로 짧습니다. 꺾임마다 대는 연결판 두 장이 서로 닿지 않는지 연결판 길이를 먼저 확인하세요.`
                : `The bends are only ${long(seg.markingAmm)} apart. Check that the splice plates at the two bends do not run into each other.`}
            </div>
          )}
          <p className={s.step_hint}>
            {hole
              ? (isKo ? '양쪽 레일에 똑같이 작업합니다. 두 꺾임은 위아래만 뒤집힌 같은 모양이고, 둘 다 레일이 겹쳐서 벌어지는 틈이 없습니다. 바닥판이 통으로 있는 트레이에는 쓸 수 없습니다.' : 'Do the same on both rails. The two bends are the same shape flipped top to bottom; both overlap, so no gap opens. Not for solid-bottom or trough tray.')
              : direction === 'vertical'
              ? (isKo ? '상하 꺾임은 바닥판을 접고 양쪽 측면 레일만 가공합니다. 바닥판은 자르지 않습니다.' : 'For vertical bends the bottom folds; only the two side rails are cut. Never cut the bottom.')
              : (isKo ? '좌우 꺾임은 바닥판에 V-컷을 넣고 안쪽 레일을 잘라내며, 바깥 레일은 자르지 않고 접습니다.' : 'For horizontal bends, V-cut the bottom, remove the inner rail section and fold the outer rail.')}
          </p>

          <TrayWork3D key={`${routeKey}-${hole ? 'lap' : 'plate'}`} hole={hole} route={route!.route} angleDeg={seg.angleDeg} W={trayWidth} H={trayHeight}
            A={seg.markingAmm} riseM={rise} names={names} isKo={isKo} units={units} />

          <h3 className={s.sub_title}>{isKo ? '자재에 표시할 위치' : 'Where to mark the tray'}</h3>
          {hole
            ? <LapOverview bends={seg.bends} hole={hole} names={names} angleDeg={seg.angleDeg} markingAmm={seg.markingAmm} isKo={isKo} units={units} />
            : <SegmentOverview bends={seg.bends} names={names} angleDeg={seg.angleDeg} markingAmm={seg.markingAmm} direction={direction} isKo={isKo} units={units} />}
          <p className={s.step_hint}>
            {hole
              ? (isKo
                ? `마킹 간격 A = 두 절단선 사이 거리 (${long(seg.markingAmm)}) = 사선 길이 + 레일 높이 × tan(각도 ÷ 2). 접는 축이 한 번은 아래, 한 번은 위라서 ${cut(seg.bends[0].halfMm)}를 더합니다. ${routeKey === 'up' ? '오르막 시작 절단선은 바닥에서 잰 시작점과 같은 자리입니다.' : `내리막 시작 절단선은 바닥에서 잰 시작점보다 ${cut(seg.bends[0].halfMm)} 더 나간 자리입니다.`}`
                : `Marking A = distance between the two center cuts (${long(seg.markingAmm)}) = slope length + rail height × tan(angle ÷ 2). The fold is on the bottom flange once and on the top flange once, which adds ${cut(seg.bends[0].halfMm)}. ${routeKey === 'up' ? 'The first cut sits exactly at the start point measured at the tray bottom.' : `The first cut sits ${cut(seg.bends[0].halfMm)} past the start point measured at the tray bottom.`}`)
              : direction === 'vertical'
              ? (isKo ? `마킹 간격 A = 두 꺾임 중심선 사이를 바닥판을 따라 잰 거리 (${long(seg.markingAmm)}).` : `Marking A = distance between the two bend centerlines along the bottom (${long(seg.markingAmm)}).`)
              : (isKo ? `마킹 간격 A = 평평한 자재에서 두 V-컷 중심선 사이 거리 (${long(seg.markingAmm)}). 중심선 사선 길이에 V-컷으로 줄어드는 몫을 더한 값입니다.` : `Marking A = distance between the two V-cut centerlines on the flat tray (${long(seg.markingAmm)}), including the length lost to the V-cuts.`)}
          </p>

          <h3 className={s.sub_title}>{isKo ? '자르는 치수' : 'Cut dimensions'}</h3>
          {direction === 'vertical' ? (
            <div className={ui.segmented} role="tablist" aria-label={isKo ? '꺾임 선택' : 'Select bend'}>
              {seg.bends.map((b, i) => (
                <button key={b.index} type="button" role="tab" aria-selected={activeBend === i}
                  className={`${ui.segment} ${activeBend === i ? ui.segmentActive : ''}`} onClick={() => setActiveBend(i as 0 | 1)}>
                  {names[i]}<small>{cutName(b.kind)}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className={`${ui.notice} ${ui.blue}`}>
              {isKo
                ? `${names[0]}과 ${names[1]}은 치수가 같습니다. 방향만 반대라서, 시작은 비키는 쪽 레일을, 끝은 반대쪽 레일을 잘라 냅니다.`
                : `${names[0]} and ${names[1]} use the same dimensions in opposite directions: the start cuts the rail on the offset side, the end cuts the opposite rail.`}
            </div>
          )}

          <div className={s.cut_grid}>
            {bend.kind !== 'slit' ? (
              <>
                <div className={s.cut_card}>
                  <div className={`${s.cut_num} ${s.cut_num_key}`}>{cutNum(bend.halfMm)}</div>
                  <div className={s.cut_unit}>{cutUnit(bend.halfMm)}</div>
                  <div className={s.cut_label}>{isKo ? '중심선에서 한쪽' : 'Each side of center'}</div>
                </div>
                <div className={s.cut_card}>
                  <div className={s.cut_num}>{cutNum(bend.fullMm)}</div>
                  <div className={s.cut_unit}>{cutUnit(bend.fullMm)}</div>
                  <div className={s.cut_label}>{hole ? (isKo ? '테두리 제거 폭' : 'Flange removal') : (isKo ? 'V-컷 전체 폭' : 'Full V width')}</div>
                </div>
                {hole && holeOk && ([
                  [hole.offsetMm, isKo ? '구멍: 중심선에서 한쪽' : 'Hole: each side of center'],
                  [hole.heightMm, isKo ? '구멍: 접는 테두리에서' : 'Hole: from fold flange'],
                  [hole.diaMm, isKo ? '구멍 지름' : 'Hole diameter'],
                ] as const).map(([mm, label]) => (
                  <div key={label} className={s.cut_card}>
                    <div className={`${s.cut_num} ${mm === hole.offsetMm ? s.cut_num_key : ''}`}>{cutNum(mm)}</div>
                    <div className={s.cut_unit}>{cutUnit(mm)}</div>
                    <div className={s.cut_label}>{label}</div>
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className={s.cut_card}>
                  <div className={`${s.cut_num} ${s.cut_num_slit}`}>0</div>
                  <div className={s.cut_unit}>{imp ? 'in' : 'mm'}</div>
                  <div className={s.cut_label}>{isKo ? '잘라 내는 폭 (한 줄로 자름)' : 'Width removed (one straight cut)'}</div>
                </div>
                <div className={s.cut_card}>
                  <div className={s.cut_num}>{cutNum(bend.fullMm)}</div>
                  <div className={s.cut_unit}>{cutUnit(bend.fullMm)}</div>
                  <div className={s.cut_label}>{isKo ? '접은 뒤 벌어지는 틈 (윗면)' : 'Gap at the top after bending'}</div>
                </div>
              </>
            )}
            <div className={s.cut_card}>
              <div className={s.cut_num}>{imp ? inchFrac(bend.depthMm / MM_PER_IN) : bend.depthMm}</div>
              <div className={s.cut_unit}>{imp ? `${Math.round(bend.depthMm)} mm` : 'mm'}</div>
              <div className={s.cut_label}>
                {direction === 'vertical'
                  ? (isKo ? '절단 깊이 (레일 높이)' : 'Cut depth (rail height)')
                  : (isKo ? 'V 길이 (트레이 폭)' : 'V length (tray width)')}
              </div>
            </div>
          </div>

          {hole && <p className={s.step_hint}>{lapCutNote(bend, isKo)}</p>}
          {holeWarn && <div className={`${ui.notice} ${holeOk ? ui.amber : ui.red}`}>{holeWarn}</div>}
          {hole ? <LapDetail bend={bend} hole={hole} name={names[activeBend]} isKo={isKo} units={units} /> : <BendDetail bend={bend} name={direction === 'vertical' ? names[activeBend] : `${names[0]} · ${names[1]}`} direction={direction} isKo={isKo} units={units} />}

          <div className={`${ui.notice} ${ui.blue}`}>
            {hole ? (isKo
              ? `볼트 구멍은 접기 전에 뚫습니다. 접었을 때 양쪽 구멍이 하나로 맞으면 각도도 맞은 것입니다. 중심선 양쪽 ${cut(trayHeight * Math.sin((seg.angleDeg * Math.PI) / 180))} 안에 가로대가 있으면 레일이 겹칠 때 걸릴 수 있으니 자리를 먼저 확인하세요. 절단·천공 부위는 버를 제거한 뒤 아연 보수 도장을 합니다.`
              : `Drill the holes before folding. When the two holes line up, the angle is right. A rung within ${cut(trayHeight * Math.sin((seg.angleDeg * Math.PI) / 180))} of the center cut may block the overlap, so check rung positions first. Deburr and touch up galvanizing on cut and drilled edges.`)
              : isKo
              ? '볼트 구멍: 꺾은 뒤 각도 조절형 연결판을 절단면에 맞춰 대고, 연결판 구멍 위치를 표시해 천공합니다(연결판을 형판으로 사용). 구멍 크기는 기존 트레이 구멍과 같게 맞추고, 절단·천공 부위는 버를 제거한 뒤 아연 보수 도장을 합니다.'
              : 'Bolt holes: after bending, clamp the adjustable splice plate against the cut ends and drill through its holes (use the plate as a template). Match the existing hole size, deburr, and touch up galvanizing on cut edges.'}
          </div>
          {!seg.fieldBendOk && (
            <div className={`${ui.notice} ${ui.amber}`}>
              {isKo
                ? `${seg.angleDeg.toFixed(1)}°는 현장 가공 권장 범위(${FIELD_BEND_MAX_DEG}° 이하)를 넘습니다. 기성 엘보 사용을 검토하세요.`
                : `${seg.angleDeg.toFixed(1)}° exceeds the recommended field-bend range (≤ ${FIELD_BEND_MAX_DEG}°). Consider using factory elbows.`}
            </div>
          )}
        </section>
      )}

      {/* ── STEP 5 지지 ── */}
      {seg && !seg.isVerticalRiser && seg.feasible && segmentInput && routeKey && (
        <section className={`${ui.card} ${s.step_card}`}>
          <div className={`${ui.badge} ${s.step_label}`}>STEP 5</div>
          <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '지지(행거) 위치' : 'Support (hanger) positions'}</h2>
          <div className={s.spec_grid}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="ct-span">{isKo ? `최대 지지 간격 (${imp ? 'ft' : 'm'})` : `Max support span (${imp ? 'ft' : 'm'})`}</label>
              <input id="ct-span" className={`${ui.input} ${ui.inputLg}`} type="number" inputMode="decimal" step="0.1" min="0.3"
                value={maxSpanText} onChange={e => setMaxSpanText(e.target.value)} />
              <p className={ui.hint}>{imp
                ? (isKo ? '설계도서·제조사 허용 간격을 피트로 입력하세요. 기본 5피트(약 1.5m).' : 'Use the design or manufacturer span. 5 ft (about 1.5 m) is a common default.')
                : (isKo ? '설계도서·제조사 허용 간격을 입력하세요. 기본 1.5m는 국내 실무 관례값입니다.' : 'Use the design or manufacturer span. 1.5 m is a common default.')}</p>
            </div>
          </div>
          <p className={s.step_hint}>{isKo ? '사선 구간 지지점 (시작 꺾임에서 잰 거리):' : 'Supports on the slope (measured from the start bend):'}</p>
          <ul className={s.support_list}>
            {supports.slice(0, MAX_SUPPORTS_SHOWN).map((x, i) => <li key={i}>{imp ? lenM(x) : `${x.toFixed(2)} m`}</li>)}
            {supports.length > MAX_SUPPORTS_SHOWN && (
              <li>{isKo ? `… 같은 간격으로 ${supports.length - MAX_SUPPORTS_SHOWN}곳 더 (모두 ${supports.length}곳)` : `… ${supports.length - MAX_SUPPORTS_SHOWN} more at the same spacing (${supports.length} in all)`}</li>
            )}
          </ul>
          <p className={s.step_hint}>
            {hole ? (isKo
              ? `꺾임부 양쪽 ${nearJoint} 이내에 지지점을 둡니다(조절형 연결판 기준을 참고로 적용). 시작 꺾임 앞쪽, 끝 꺾임 뒤쪽 직선 구간에도 각각 ${nearJoint} 이내에 하나씩 추가하세요.`
              : `Place a support within ${nearJoint} of each side of every bend (borrowed from the adjustable splice plate guidance), including the straight runs before the start bend and after the end bend.`)
              : isKo
              ? `꺾임부(연결판) 양쪽 ${nearJoint} 이내에 지지점을 둡니다. 시작 꺾임 앞쪽, 끝 꺾임 뒤쪽 직선 구간에도 각각 ${nearJoint} 이내에 하나씩 추가하세요.`
              : `Place a support within ${nearJoint} of each side of every bend joint, including the straight runs before the start bend and after the end bend.`}
          </p>
          <p className={s.source_note}>
            {isKo
              ? '근거: NEMA VE 2-2018 케이블트레이 설치 지침 3.4.3~3.4.4(조절형 연결판 양쪽 600mm 이내 지지), 3.5.1.1·3.5.1.6(엘보 지지 위치), 3.6.2~3.6.4(현장 절단·천공·보수 도장). V-컷 폭·틈은 표준에 공식이 없어 기하 계산으로 구합니다. 한국전기설비규정(KEC)과 KCS 31 65 10에는 트레이 지지 간격 수치가 따로 없으므로 설계도서와 제조사 기준을 우선합니다.'
              : 'Basis: NEMA VE 2-2018 Cable Tray Installation Guidelines 3.4.3–3.4.4 (supports within 600 mm of adjustable splice plates), 3.5.1.1 and 3.5.1.6 (elbow supports), 3.6.2–3.6.4 (field cutting, drilling and touch-up). The standard gives no formula for V-cut widths or slit gaps; they are computed from geometry. Korean codes (KEC, KCS 31 65 10) give no numeric tray span, so project and manufacturer specs take priority.'}
          </p>

          {hole && lapBasis(isKo).map(t => <p key={t} className={s.source_note}>{t}</p>)}

          <TrayActions isKo={isKo} copyText={segmentCopyText} sheet={{
            data: segmentPrintData({
              input: segmentInput, seg, supports, maxSpan, names, units, isKo,
              routeLabel: routeName(routeKey), cutName,
              shortSegment: seg.markingAmm < SHORT_SEGMENT_MM, hole,
            }),
            diagram: hole ? (
              <>
                <LapOverview bends={seg.bends} hole={hole} names={names} angleDeg={seg.angleDeg} markingAmm={seg.markingAmm} isKo={isKo} units={units} />
                <LapDetail bend={seg.bends[0]} hole={hole} name={names[0]} isKo={isKo} units={units} />
              </>
            ) : <SegmentOverview bends={seg.bends} names={names} angleDeg={seg.angleDeg}
              markingAmm={seg.markingAmm} direction={direction} isKo={isKo} units={units} />,
          }} />
        </section>
      )}

      {/* 현장 꺾기 가이드 (서버 HTML에 포함되는 고정 내용) */}
      <section className={`${ui.card} ${s.step_card}`} aria-labelledby="tray-bend-guide">
        <h2 id="tray-bend-guide" className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '케이블 트레이 현장 꺾기 순서 (V-컷 공식)' : 'How to bend cable tray in the field (V-cut formula)'}</h2>
        <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.6rem', lineHeight: 1.65, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          {(isKo ? [
            '각도 정하기 — 높이차 H와 수평거리 L로 꺾임 각 θ = atan(H ÷ L). 기성 엘보가 30·45·60·90°이므로 현장 가공은 45° 이하가 무리가 없습니다.',
            'V-컷 폭 — 상하 꺾임은 측면 레일 높이 h, 좌우 꺾임은 트레이 폭 w를 기준으로 한쪽 폭 = 기준치수 × tan(θ/2), 전체 폭은 그 두 배입니다. 레일 100mm를 30°로 꺾으면 한쪽 26.8mm(전체 53.6mm), 45°면 한쪽 41.4mm(전체 82.8mm)입니다. 폭 300mm 트레이를 옆으로 30° 꺾으면 한쪽 80.4mm입니다.',
            '깊이와 방향 — V-컷 깊이는 기준치수 전체(레일 높이 또는 트레이 폭)이고, 꺾임 안쪽 면만 잘라냅니다. 바깥으로 벌어지는 쪽은 일자로 절개한 뒤 벌어진 틈을 연결판으로 덮습니다.',
            '마킹 간격 — 첫 꺾임과 둘째 꺾임 사이 바닥판 길이는 사선 길이 √(H² + L²)입니다. 좌우 오프셋은 V-컷으로 줄어드는 몫을 더해야 하며, 위 계산기가 자동으로 반영합니다.',
            '고정과 지지 — 꺾은 부분은 조절형 연결판이나 볼트로 고정하고, NEMA VE 2-2018(3.4.3~3.4.4)에 따라 꺾임부·연결부 양쪽 600mm(2ft) 안에 지지대를 둡니다.',
          ] : [
            'Find the angle — with rise H and run L, the bend angle is θ = atan(H ÷ L). Factory elbows come in 30°, 45°, 60° and 90°, so field bends of 45° or less are the practical range.',
            'Size the V-cut — for an up or down bend use the side-rail height h; for a horizontal bend use the tray width w. Half-width of the notch = reference × tan(θ/2), and the full notch is twice that. A 100 mm rail bent 30° needs 26.8 mm each side (53.6 mm total); at 45° it is 41.4 mm each side (82.8 mm total). A 300 mm wide tray offset 30° sideways needs 80.4 mm each side.',
            'Cut depth and side — cut the V the full depth of the reference (rail height or tray width) on the inside of the bend only. On the side that opens up, make a straight slit and cover the gap with a splice plate.',
            'Mark the distance — the bottom between the two bends equals the slope length √(H² + L²). For a horizontal offset, add back the length lost to the V-cuts; the calculator above does this automatically.',
            'Fix and support — bolt the bend with adjustable splice plates and place supports within 600 mm (2 ft) of each bend and splice, as NEMA VE 2-2018 (3.4.3–3.4.4) recommends.',
          ]).map((x, i) => <li key={i}>{x}</li>)}
        </ol>
      </section>

      <ShareBar title={titleStr} description={descStr} />
      <RelatedTools toolId="utilities/utility/cable-tray-calc" />
      {seo}
    </div>
  );
}
