import type { BendCut, BendDirection } from '@/lib/cableTray';
import s from './cable-tray-calc.module.css';
import { cutText, longText, type TrayUnits } from './trayUnits';

const VB_W = 360;

/** 치수선: 양 끝 눈금 + 가운데 글자 */
export function Dim({ x1, x2, y, label, tick = 6, lift = 6 }: { x1: number; x2: number; y: number; label: string; tick?: number; lift?: number }) {
  return (
    <g className={s.dim}>
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <line x1={x1} y1={y - tick} x2={x1} y2={y + tick} />
      <line x1={x2} y1={y - tick} x2={x2} y2={y + tick} />
      <text x={(x1 + x2) / 2} y={y - lift} textAnchor="middle">{label}</text>
    </g>
  );
}

/**
 * 꺾임 1곳 마킹 상세 — 실제 비율(가로·세로 같은 축척).
 * 상하: 측면 레일을 옆에서 본 모습. 좌우: 바닥판을 위에서 본 모습.
 */
export function BendDetail({ bend, name, direction, isKo, units }: { bend: BendCut; name: string; direction: BendDirection; isKo: boolean; units: TrayUnits }) {
  const L = (mm: number) => cutText(mm, units);
  const ref = bend.depthMm;
  const half = bend.halfMm;
  const windowMm = Math.max(half * 4, ref * 2.4, 160);
  const k = (VB_W - 40) / windowMm; // mm → px (가로·세로 동일)
  const cx = VB_W / 2;
  const top = 76;
  const depthPx = ref * k;
  const halfPx = half * k;
  const left = cx - (windowMm * k) / 2;
  const right = cx + (windowMm * k) / 2;
  const VB_H = top + depthPx + 62;

  const isSlit = bend.kind === 'slit';
  // V가 좁으면 양쪽 치수 글자가 붙어 버리므로 한 줄로 합쳐 표시한다.
  // 인치 분수("1 1/16″")는 mm 숫자보다 길어서 글자 길이로 판단한다 (치수 글자 14px 굵게 → 글자 하나 약 8.5px)
  const narrow = halfPx < L(half).length * 8.5 + 6;
  const stockLabel = direction === 'vertical'
    ? (isKo ? `측면 레일 (높이 ${L(ref)})` : `Side rail (${L(ref)} high)`)
    : (isKo ? `바닥판 (폭 ${L(ref)})` : `Bottom (${L(ref)} wide)`);
  const topEdge = direction === 'vertical'
    ? (isKo ? '레일 윗면' : 'Rail top')
    : (isKo ? '안쪽 레일 (V 폭만큼 잘라냄)' : 'Inner rail (remove the V width)');
  const bottomEdge = direction === 'vertical'
    ? (isKo ? '바닥판 쪽 — 자르지 않음' : 'Bottom side — do not cut')
    : (isKo ? '바깥 레일 — 자르지 않고 접음' : 'Outer rail — fold, do not cut');

  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={s.pattern_svg} role="img"
      aria-label={isKo ? `${name} 마킹 상세도` : `${name} marking detail`}>
      <text x={left} y={16} className={s.pattern_title}>{name} — {stockLabel}</text>
      {/* 제목이 길면 오른쪽 "실제 비율" 글자와 겹치므로 생략 */}
      {`${name} — ${stockLabel}`.length <= (isKo ? 22 : 34) && (
        <text x={right} y={16} textAnchor="end" className={s.pattern_note}>{isKo ? '실제 비율' : 'True proportion'}</text>
      )}

      <rect x={left} y={top} width={right - left} height={depthPx} className={s.stock} />
      <text x={left + 4} y={top - 6} className={s.edge_label}>{topEdge}</text>
      {!isSlit && halfPx < 60 && !narrow && (
        <text x={cx} y={30} textAnchor="middle" className={s.pattern_note}>
          {isKo ? '중심선에서 양쪽으로 표시' : 'Mark both sides of center'}
        </text>
      )}
      <text x={left + 4} y={top + depthPx + 16} className={s.edge_label}>{bottomEdge}</text>

      {isSlit ? (
        <line x1={cx} y1={top} x2={cx} y2={top + depthPx} className={s.slit_line} />
      ) : (
        <polygon points={`${cx - halfPx},${top} ${cx + halfPx},${top} ${cx},${top + depthPx}`} className={s.vcut_area} />
      )}
      <line x1={cx} y1={top - 14} x2={cx} y2={top + depthPx + 6} className={s.center_line} />

      {isSlit ? (
        <>
          <text x={cx} y={36} textAnchor="middle" className={s.slit_text}>
            {isKo ? '중심선을 따라 일자로 끝까지 절개' : 'Cut straight down the centerline'}
          </text>
          <text x={cx} y={52} textAnchor="middle" className={s.slit_text}>
            {isKo ? `접으면 위쪽이 ${L(bend.fullMm)} 벌어짐 → 연결판으로 덮음` : `Opens ${L(bend.fullMm)} at the top → cover with splice plate`}
          </text>
        </>
      ) : (
        <>
          {narrow ? (
            <Dim x1={cx - halfPx} x2={cx + halfPx} y={top - 24}
              label={isKo ? `한쪽 ${L(half)} · 전체 ${L(bend.fullMm)}` : `half ${L(half)} · full ${L(bend.fullMm)}`} />
          ) : (
            <>
              <Dim x1={cx - halfPx} x2={cx} y={top - 24} label={L(half)} />
              <Dim x1={cx} x2={cx + halfPx} y={top - 24} label={L(half)} />
              <Dim x1={cx - halfPx} x2={cx + halfPx} y={top + depthPx + 40} label={isKo ? `전체 ${L(bend.fullMm)}` : `Full ${L(bend.fullMm)}`} />
            </>
          )}
          <g className={s.dim}>
            <line x1={right + 0} y1={top} x2={right + 0} y2={top + depthPx} />
          </g>
          <text x={right - 4} y={top + depthPx / 2} textAnchor="end" className={s.depth_text}>
            {direction === 'vertical'
              ? (isKo ? `깊이 ${L(ref)}` : `depth ${L(ref)}`)
              : (isKo ? `폭 전체 ${L(ref)}` : `full width ${L(ref)}`)}
          </text>
        </>
      )}
    </svg>
  );
}

/**
 * 펼친 자재 위 마킹 개략도 (길이 축척 아님, V 모양은 실제 각도).
 * 상하: 옆에서 본 레일 — 시작·끝 꺾임의 V-컷과 일자 절개를 한 그림에.
 * 좌우: 위에서 본 바닥판 — 크기가 같고 방향만 반대인 V 두 개(대칭).
 */
export function SegmentOverview({ bends, names, angleDeg, markingAmm, direction, isKo, units }: {
  bends: [BendCut, BendCut]; names: [string, string]; angleDeg: number; markingAmm: number; direction: BendDirection; isKo: boolean; units: TrayUnits;
}) {
  const t = Math.tan((Math.min(angleDeg, 89) * Math.PI) / 360);
  const xs = [118, 262];
  const fullLabel = (b: BendCut) => `V ${cutText(b.fullMm, units)}`;
  const aLabel = `A = ${longText(markingAmm, units)}`;

  if (direction === 'vertical') {
    const top = 54, RH = 46, bot = top + RH;
    const hp = RH * t;
    return (
      <svg viewBox={`0 0 ${VB_W} ${bot + 64}`} className={s.pattern_svg} role="img"
        aria-label={isKo ? '펼친 레일 위 마킹 위치' : 'Marks on the flat side rail'}>
        <text x={10} y={16} className={s.pattern_title}>{isKo ? '옆에서 본 레일 (펼친 상태)' : 'Side rail, flat (side view)'}</text>
        <text x={VB_W - 10} y={16} textAnchor="end" className={s.pattern_note}>{isKo ? '길이 축척 아님' : 'Length not to scale'}</text>
        <rect x={10} y={top} width={VB_W - 20} height={RH} className={s.stock} />
        <text x={14} y={bot + 14} className={s.edge_label}>{isKo ? '바닥판 쪽' : 'Bottom side'}</text>
        {bends.map((b, i) => {
          const x = xs[i];
          return (
            <g key={b.index}>
              <line x1={x} y1={top - 10} x2={x} y2={bot + 6} className={s.center_line} />
              {b.kind === 'vcut'
                ? <polygon points={`${x - hp},${top} ${x + hp},${top} ${x},${bot}`} className={s.vcut_area} />
                : <line x1={x} y1={top} x2={x} y2={bot} className={s.slit_line} />}
              <text x={x} y={top - 16} textAnchor="middle" className={s.ov_name}>{names[i]}</text>
              <text x={x} y={bot + 18} textAnchor="middle" className={b.kind === 'vcut' ? s.ov_cut : s.slit_text}>
                {b.kind === 'vcut' ? fullLabel(b) : (isKo ? '일자 절개' : 'Straight slit')}
              </text>
            </g>
          );
        })}
        <Dim x1={xs[0]} x2={xs[1]} y={bot + 50} label={aLabel} />
      </svg>
    );
  }

  const top = 56, BH = 70, bot = top + BH;
  const hp = BH * t;
  // 시작: V 넓은 쪽 = 위(비키는 쪽) 레일, 끝: V 넓은 쪽 = 아래(반대쪽) 레일
  const v1 = `${xs[0] - hp},${top} ${xs[0] + hp},${top} ${xs[0]},${bot}`;
  const v2 = `${xs[1] - hp},${bot} ${xs[1] + hp},${bot} ${xs[1]},${top}`;
  return (
    <svg viewBox={`0 0 ${VB_W} ${bot + 66}`} className={s.pattern_svg} role="img"
      aria-label={isKo ? '펼친 바닥판 위 V-컷 두 개 (대칭)' : 'Two mirrored V-cuts on the flat tray bottom'}>
      <text x={10} y={16} className={s.pattern_title}>{isKo ? '위에서 본 바닥판 (펼친 상태)' : 'Tray bottom, flat (top view)'}</text>
      <text x={VB_W - 10} y={16} textAnchor="end" className={s.pattern_note}>{isKo ? '길이 축척 아님' : 'Length not to scale'}</text>
      <rect x={10} y={top} width={VB_W - 20} height={BH} className={s.stock} />
      <text x={14} y={top - 6} className={s.edge_label}>{isKo ? '비키는 쪽 레일' : 'Rail on the offset side'}</text>
      <text x={14} y={bot + 14} className={s.edge_label}>{isKo ? '반대쪽 레일' : 'Opposite rail'}</text>
      <polygon points={v1} className={s.vcut_area} />
      <polygon points={v2} className={s.vcut_area} />
      {/* 잘라 내는 레일 구간 */}
      <line x1={xs[0] - hp} y1={top} x2={xs[0] + hp} y2={top} className={s.rail_cut} />
      <line x1={xs[1] - hp} y1={bot} x2={xs[1] + hp} y2={bot} className={s.rail_cut} />
      {/* 맞은편 레일은 접는 곳 */}
      <circle cx={xs[0]} cy={bot} r={4.5} className={s.fold_dot} />
      <circle cx={xs[1]} cy={top} r={4.5} className={s.fold_dot} />
      {bends.map((b, i) => (
        <g key={b.index}>
          <line x1={xs[i]} y1={top - 4} x2={xs[i]} y2={bot + 4} className={s.center_line} />
          <text x={xs[i]} y={34} textAnchor="middle" className={s.ov_name}>{names[i]}</text>
          <text x={xs[i]} y={bot + 30} textAnchor="middle" className={s.ov_cut}>{fullLabel(b)}</text>
        </g>
      ))}
      <Dim x1={xs[0]} x2={xs[1]} y={bot + 56} label={aLabel} />
    </svg>
  );
}
