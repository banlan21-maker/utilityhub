// 배관 계산기 그림 두 장 — 관 단면도(규격 탭)와 배수 구배 입면도(구배 탭). 계산은 하지 않고 받은 값만 그린다.
import { useId } from 'react';
import s from './piping.module.css';

export type Material = 'steel' | 'stainless' | 'copper' | 'pvc';

const MAT_CLASS: Record<Material, string> = { steel: s.mat_steel, stainless: s.mat_stainless, copper: s.mat_copper, pvc: s.mat_pvc };

/** SVG 안에서 쓸 고유 id (useId 의 ':' 는 url(#…) 에서 깨진다) */
const useSvgId = () => useId().replace(/[^a-zA-Z0-9_-]/g, '');

function Arrows({ id }: { id: string }) {
  return (
    <>
      <marker id={`${id}-a`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 1 L10 5 L0 9 z" className={s.sv_arrow} />
      </marker>
    </>
  );
}

/* ───────── 관 단면도 ───────── */

export interface SectionProps {
  /** 외경·내경 (같은 단위면 무엇이든 — 비율만 쓴다) */
  od: number;
  id: number;
  material: Material;
  odLabel: string;
  idLabel: string;
  wallLabel: string;
  title: string;
  note: string;
  ariaLabel: string;
}

export function PipeSection({ od, id, material, odLabel, idLabel, wallLabel, title, note, ariaLabel }: SectionProps) {
  const uid = useSvgId();
  const cx = 180, cy = 122, R = 88;
  // 실제 비율대로. 너무 얇은 관도 벽이 보이게 최소 3px
  const r = Math.min(R - 3, (R * id) / od);
  const rm = (R + r) / 2;
  const a = (-48 * Math.PI) / 180;
  const wx = cx + rm * Math.cos(a), wy = cy + rm * Math.sin(a);
  const ring = `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0zM${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const dimY = cy + R + 20;

  return (
    <div className={`${s.viz} ${MAT_CLASS[material]}`}>
      <svg viewBox="0 0 360 262" role="img" aria-label={ariaLabel}>
        <defs>
          <Arrows id={uid} />
          <pattern id={`${uid}-h`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" className={s.sv_hatch} />
          </pattern>
          <radialGradient id={`${uid}-w`} cx="42%" cy="38%" r="70%">
            <stop offset="0%" className={s.sv_water_hi} />
            <stop offset="100%" className={s.sv_water_lo} />
          </radialGradient>
        </defs>

        <text x={6} y={18} className={s.sv_title}>{title}</text>
        <text x={6} y={34} className={s.sv_muted}>{note}</text>

        {/* 관 안 물, 관 벽(재질 색 + 단면 해칭) */}
        <circle cx={cx} cy={cy} r={r} fill={`url(#${uid}-w)`} />
        <path d={ring} fillRule="evenodd" className={s.sv_wall} />
        <path d={ring} fillRule="evenodd" fill={`url(#${uid}-h)`} />
        <circle cx={cx} cy={cy} r={R} className={s.sv_edge} />
        <circle cx={cx} cy={cy} r={r} className={s.sv_edge} />

        {/* 중심선 */}
        <line x1={cx - R - 14} y1={cy} x2={cx + R + 14} y2={cy} className={s.sv_center} />
        <line x1={cx} y1={cy - R - 14} x2={cx} y2={cy + R + 10} className={s.sv_center} />

        {/* 내경 치수 (관 안쪽) */}
        <line x1={cx - r + 1} y1={cy} x2={cx + r - 1} y2={cy} className={s.sv_dim} markerStart={`url(#${uid}-a)`} markerEnd={`url(#${uid}-a)`} />
        <text x={cx} y={cy - 8} textAnchor="middle" className={s.sv_text}>{idLabel}</text>

        {/* 외경 치수 (아래) */}
        <line x1={cx - R} y1={cy + 4} x2={cx - R} y2={dimY + 6} className={s.sv_ext} />
        <line x1={cx + R} y1={cy + 4} x2={cx + R} y2={dimY + 6} className={s.sv_ext} />
        <line x1={cx - R} y1={dimY} x2={cx + R} y2={dimY} className={s.sv_dim} markerStart={`url(#${uid}-a)`} markerEnd={`url(#${uid}-a)`} />
        <text x={cx} y={dimY + 20} textAnchor="middle" className={s.sv_text}>{odLabel}</text>

        {/* 두께 지시선 */}
        <circle cx={wx} cy={wy} r={2.2} className={s.sv_dot} />
        <polyline points={`${wx},${wy} ${cx + R + 12},${cy - R + 4} ${354},${cy - R + 4}`} className={s.sv_leader} />
        <text x={354} y={cy - R - 2} textAnchor="end" className={s.sv_text}>{wallLabel}</text>
      </svg>
    </div>
  );
}

/* ───────── 배수 구배 입면도 ───────── */

export interface SlopeProps {
  /** 구배 % (1/96 → 1.04) */
  pct: number;
  /** 기준 최소 구배 % */
  minPct: number;
  ok: boolean;
  runLabel: string;
  dropLabel: string;
  slopeLabel: string;
  minLabel: string;
  flowLabel: string;
  levelLabel: string;
  note: string;
  ariaLabel: string;
}

/** 구배 % → 그림의 낙차(px). 실제 비율로는 거의 수평이라 과장한다 */
const fallPx = (pct: number) => Math.max(8, Math.min(72, 10 + pct * 18));

export function SlopeElevation({ pct, minPct, ok, runLabel, dropLabel, slopeLabel, minLabel, flowLabel, levelLabel, note, ariaLabel }: SlopeProps) {
  const uid = useSvgId();
  const x0 = 34, x1 = 318, y0 = 62;
  const y1 = y0 + fallPx(pct);
  const yMin = y0 + fallPx(minPct);
  const at = (x: number, yEnd = y1) => y0 + ((yEnd - y0) * (x - x0)) / (x1 - x0);
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  const runY = Math.max(y1, ok ? y1 : yMin) + 40;
  const midX = (x0 + x1) / 2;

  return (
    <div className={`${s.viz} ${ok ? '' : s.viz_bad}`}>
      <svg viewBox="0 0 430 200" role="img" aria-label={ariaLabel}>
        <defs>
          <Arrows id={uid} />
          <pattern id={`${uid}-s`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className={s.sv_hatch_slab} />
          </pattern>
        </defs>

        {/* 천장 슬래브와 행거 */}
        <rect x={10} y={6} width={340} height={12} fill={`url(#${uid}-s)`} />
        <line x1={10} y1={18} x2={350} y2={18} className={s.sv_slab} />

        {/* 수평 기준선 (시작점 높이) */}
        <line x1={x0 - 22} y1={y0} x2={414} y2={y0} className={s.sv_level} />
        <text x={414} y={y0 - 6} textAnchor="end" className={s.sv_muted}>{levelLabel}</text>

        {/* 기준 미달이면 최소 구배선 */}
        {!ok && (
          <>
            <line x1={x0} y1={y0} x2={x1} y2={yMin} className={s.sv_min} />
            <text x={x1 - 4} y={yMin + 16} textAnchor="end" className={s.sv_min_text}>{minLabel}</text>
          </>
        )}

        {/* 배관 (관 + 안쪽 물) */}
        <line x1={x0} y1={y0} x2={x1} y2={y1} className={s.sv_pipe} />
        <line x1={x0} y1={y0} x2={x1} y2={y1} className={s.sv_pipe_in} />
        <circle cx={x0} cy={y0} r={7} className={s.sv_pipe_end} />
        {[86, 176, 266].map((x) => {
          const y = at(x);
          return (
            <g key={x}>
              <line x1={x} y1={18} x2={x} y2={y - 11} className={s.sv_rod} />
              <rect x={x - 3} y={y - 15} width={6} height={5} rx={1} className={s.sv_nut} />
              <path d={`M${x - 9.5} ${y - 11} L${x - 9.5} ${y} A9.5 9.5 0 0 0 ${x + 9.5} ${y} L${x + 9.5} ${y - 11} Z`} className={s.sv_clevis} />
            </g>
          );
        })}
        {[0.2, 0.47, 0.74].map((f) => {
          const x = x0 + (x1 - x0) * f;
          return <path key={f} d="M-4 -3 L2 0 L-4 3" transform={`translate(${x} ${at(x)}) rotate(${angle})`} className={s.sv_flow} />;
        })}

        {/* 기울기 표기 (관 아래, 관과 같은 각도 — 위쪽은 행거 줄과 겹친다) */}
        <text transform={`translate(${midX + 20} ${at(midX + 20) + 24}) rotate(${angle})`} textAnchor="middle" className={s.sv_text}>
          {slopeLabel}
        </text>
        <text transform={`translate(${x0 + 12} ${at(x0 + 12) + 22}) rotate(${angle})`} className={s.sv_muted}>{flowLabel}</text>

        {/* 단차 치수 (오른쪽) */}
        <line x1={x1 + 10} y1={y1} x2={358} y2={y1} className={s.sv_ext} />
        <line x1={352} y1={y0} x2={352} y2={y1} className={ok ? s.sv_dim : s.sv_dim_bad} markerStart={`url(#${uid}-a)`} markerEnd={`url(#${uid}-a)`} />
        <text x={358} y={(y0 + y1) / 2 + 4} className={ok ? s.sv_text : s.sv_text_bad}>{dropLabel}</text>

        {/* 수평 길이 치수 (아래) */}
        <line x1={x0} y1={y0 + 10} x2={x0} y2={runY + 6} className={s.sv_ext} />
        <line x1={x1} y1={y1 + 10} x2={x1} y2={runY + 6} className={s.sv_ext} />
        <line x1={x0} y1={runY} x2={x1} y2={runY} className={s.sv_dim} markerStart={`url(#${uid}-a)`} markerEnd={`url(#${uid}-a)`} />
        <text x={midX} y={runY - 6} textAnchor="middle" className={s.sv_text}>{runLabel}</text>
        <text x={424} y={196} textAnchor="end" className={s.sv_muted}>{note}</text>
      </svg>
    </div>
  );
}
