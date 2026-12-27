import type { BendCut, LapHole } from '@/lib/cableTray';
import { Dim } from './FlatPattern';
import s from './cable-tray-calc.module.css';
import { cutText, longText, type TrayUnits } from './trayUnits';

const VB_W = 360;
/** 그림에서 테두리(플랜지)를 나타내는 띠 두께 (px, 실제 치수 아님) */
const LIP = 9;

const drawable = (hole: LapHole) => hole.status === 'ok' || hole.status === 'thin';

/**
 * 겹쳐서 볼팅 마킹 상세 — 측면 레일을 옆에서 본 모습, 실제 비율(테두리 띠 두께만 예외).
 * 접는 테두리(축)가 아래면 자르는 테두리는 위, 위면 그 반대로 뒤집어 그린다.
 */
export function LapDetail({ bend, hole, name, isKo, units }: { bend: BendCut; hole: LapHole; name: string; isKo: boolean; units: TrayUnits }) {
  const L = (mm: number) => cutText(mm, units);
  const H = bend.depthMm, half = bend.halfMm;
  const hingeBottom = bend.hinge !== 'top';
  const windowMm = Math.max(half * 4, H * 2.4, 160);
  const k = (VB_W - 40) / windowMm;
  const cx = VB_W / 2, left = 20, right = VB_W - 20;
  const top = 104, Hp = H * k, hp = half * k;
  /** z = 접는 테두리에서 잰 높이 (mm) → 화면 y */
  const y = (z: number) => (hingeBottom ? top + (H - z) * k : top + z * k);
  const yHinge = y(0), yFree = y(H);
  const out = hingeBottom ? -1 : 1; // 자르는 테두리의 바깥 방향
  const bot = top + Hp;
  const show = drawable(hole);
  const op = hole.offsetMm * k, hy = y(hole.heightMm);
  const narrow = hp < L(half).length * 8.5 + 6;
  const yHalf = hingeBottom ? top - 26 : bot + 44; // 자르는 테두리 쪽 치수선
  const yHole = hingeBottom ? bot + 58 : top - 36; // 접는 테두리 쪽 치수선 (구멍 위치)
  const holeNarrow = op < L(hole.offsetMm).length * 8.5 + 6;
  const lip = (xa: number, xb: number, yEdge: number, dir: number) => (
    <rect x={xa} y={dir < 0 ? yEdge - LIP : yEdge} width={xb - xa} height={LIP} className={s.stock} />
  );
  return (
    <svg viewBox={`0 0 ${VB_W} ${bot + 66}`} className={s.pattern_svg} role="img"
      aria-label={isKo ? `${name} 겹쳐서 볼팅 마킹 상세도` : `${name} lap joint marking detail`}>
      <text x={left} y={16} className={s.pattern_title}>
        {name} — {isKo ? `레일 높이 ${L(H)}` : `rail ${L(H)} high`}
      </text>
      <text x={left} y={32} className={s.pattern_note}>{isKo ? '옆에서 본 레일 · 실제 비율' : 'Side view, true proportion'}</text>

      <rect x={left} y={top} width={right - left} height={Hp} className={s.stock} />
      {/* 접는 테두리는 그대로, 자르는 테두리는 세로선 사이만 없앤다 */}
      {lip(left, right, yHinge, -out)}
      {lip(left, cx - hp, yFree, out)}
      {lip(cx + hp, right, yFree, out)}
      <rect x={cx - hp} y={out < 0 ? yFree - LIP : yFree} width={hp * 2} height={LIP} className={s.vcut_area} />

      {/* 표시만 하는 선: 양쪽 세로선 + 사선 */}
      {[-1, 1].map(d => (
        <g key={d}>
          <line x1={cx + d * hp} y1={yFree} x2={cx + d * hp} y2={yHinge} className={s.lap_mark} />
          <line x1={cx} y1={yHinge} x2={cx + d * hp} y2={yFree} className={s.lap_mark} />
          {show && <circle cx={cx + d * op} cy={hy} r={(hole.diaMm / 2) * k} className={s.lap_hole} />}
        </g>
      ))}
      <line x1={cx} y1={yFree + out * LIP} x2={cx} y2={yHinge} className={s.slit_line} />
      <circle cx={cx} cy={yHinge} r={4} className={s.fold_dot} />

      <text x={left + 4} y={hingeBottom ? bot + LIP + 13 : top - LIP - 5} className={s.edge_label}>
        {hingeBottom ? (isKo ? '아래 테두리 — 접는 곳' : 'Bottom flange: fold') : (isKo ? '위 테두리 — 접는 곳' : 'Top flange: fold')}
      </text>

      {narrow
        ? <Dim x1={cx - hp} x2={cx + hp} y={yHalf} lift={11} label={isKo ? `한쪽 ${L(half)} · 테두리 제거 ${L(bend.fullMm)}` : `half ${L(half)} · flange out ${L(bend.fullMm)}`} />
        : <><Dim x1={cx - hp} x2={cx} y={yHalf} label={L(half)} /><Dim x1={cx} x2={cx + hp} y={yHalf} label={L(half)} /></>}
      {show && (
        <>
          {holeNarrow
            ? <Dim x1={cx - op} x2={cx + op} y={yHole} lift={11} label={isKo ? `구멍 한쪽 ${L(hole.offsetMm)}` : `hole ${L(hole.offsetMm)} each side`} />
            : <><Dim x1={cx - op} x2={cx} y={yHole} label={L(hole.offsetMm)} /><Dim x1={cx} x2={cx + op} y={yHole} label={L(hole.offsetMm)} /></>}
          <g className={s.dim}>
            <line x1={right - 14} y1={hy} x2={right - 14} y2={yHinge} />
            <line x1={right - 20} y1={hy} x2={right - 8} y2={hy} />
          </g>
          <text x={right - 24} y={(hy + yHinge) / 2 + 4} textAnchor="end" className={`${s.depth_text} ${s.lap_note}`}>
            {isKo ? `구멍 높이 ${L(hole.heightMm)}` : `hole at ${L(hole.heightMm)}`}
          </text>
        </>
      )}
    </svg>
  );
}

/** 펼친 레일 위 두 꺾임 개략도 (길이 축척 아님). 자르는 테두리가 위·아래로 번갈아 있다 */
export function LapOverview({ bends, hole, names, angleDeg, markingAmm, isKo, units }: {
  bends: [BendCut, BendCut]; hole: LapHole; names: [string, string]; angleDeg: number; markingAmm: number; isKo: boolean; units: TrayUnits;
}) {
  const t = Math.tan((Math.min(angleDeg, 89) * Math.PI) / 360);
  const xs = [112, 248], top = 62, RH = 50, bot = top + RH, hp = RH * t;
  const show = drawable(hole);
  const kH = RH / bends[0].depthMm;
  return (
    <svg viewBox={`0 0 ${VB_W} ${bot + 76}`} className={s.pattern_svg} role="img"
      aria-label={isKo ? '펼친 레일 위 겹쳐서 볼팅 마킹 위치' : 'Lap joint marks on the flat side rail'}>
      <text x={10} y={16} className={s.pattern_title}>{isKo ? '옆에서 본 레일 (펼친 상태)' : 'Side rail, flat (side view)'}</text>
      <text x={VB_W - 10} y={16} textAnchor="end" className={s.pattern_note}>{isKo ? '길이 축척 아님' : 'Length not to scale'}</text>
      <rect x={10} y={top} width={VB_W - 20} height={RH} className={s.stock} />
      {bends.map((b, i) => {
        const x = xs[i], bottomHinge = b.hinge !== 'top';
        const yH = bottomHinge ? bot : top, yF = bottomHinge ? top : bot, d = bottomHinge ? 1 : -1;
        const hy = yH - d * hole.heightMm * kH;
        return (
          <g key={b.index}>
            {[-1, 1].map(q => (
              <g key={q}>
                <line x1={x} y1={yH} x2={x + q * hp} y2={yF} className={s.lap_mark} />
                {show && <circle cx={x + q * hole.offsetMm * kH} cy={hy} r={Math.max(2, (hole.diaMm / 2) * kH)} className={s.lap_hole} />}
              </g>
            ))}
            <line x1={x} y1={yF} x2={x} y2={yH} className={s.slit_line} />
            <line x1={x - hp} y1={yF} x2={x + hp} y2={yF} className={s.rail_cut} />
            <circle cx={x} cy={yH} r={4} className={s.fold_dot} />
            <text x={x} y={38} textAnchor="middle" className={s.ov_name}>{names[i]}</text>
            <text x={x} y={bottomHinge ? top - 8 : bot + 17} textAnchor="middle" className={s.ov_cut}>
              {isKo ? `${bottomHinge ? '위' : '아래'} 테두리 ${cutText(b.fullMm, units)} 제거` : `${bottomHinge ? 'top' : 'bottom'} flange: cut ${cutText(b.fullMm, units)}`}
            </text>
          </g>
        );
      })}
      <Dim x1={xs[0]} x2={xs[1]} y={bot + 58} label={`A = ${longText(markingAmm, units)}`} />
    </svg>
  );
}
