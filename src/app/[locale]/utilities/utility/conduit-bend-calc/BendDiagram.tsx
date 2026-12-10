// 전선관 벤딩 그림 2개 — ① 꺾기 전 곧은 관에 표시할 위치 ② 다 꺾은 뒤 모양(장애물과 함께).
// 상태가 없는 그림 부품이라 서버·클라이언트 어디서나 쓸 수 있다. 색은 CSS 변수만.
import type { BendMark } from '@/lib/conduitBend';
import { bentPath } from '@/lib/conduitBend';
import s from './conduit-bend-calc.module.css';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

interface LayoutProps {
  marks: BendMark[];
  /** 관 끝에서 잰 거리 문구 (단위 포함) */
  fmt: (n: number) => string;
  ko: boolean;
  /** 90° 처럼 표시가 꺾임 위치와 다를 때 표시만 그린다 */
  title: string;
}

const ALIGN = {
  arrow: { sym: '➜', ko: '화살표', en: 'arrow' },
  star: { sym: '★', ko: '별표', en: 'star' },
  center: { sym: '◆', ko: '가운데 표시', en: 'center mark' },
} as const;

/** 휴대폰은 좁은 그림을 따로 그린다 — 넓은 그림을 줄이면 글자가 너무 작아진다 (CSS 로 하나만 보임) */
const WIDE = 640, NARROW = 360;

/** ① 곧은 관에 표시 — 관 끝(왼쪽)에서 각 표시까지 치수를 줄마다 따로 그린다 (겹치지 않게) */
export function MarkLayout(props: LayoutProps) {
  return (
    <figure className={s.fig}>
      <figcaption className={s.fig_title}>{props.title}</figcaption>
      <MarkSvg {...props} W={WIDE} id="w" />
      <MarkSvg {...props} W={NARROW} id="n" />
    </figure>
  );
}

function MarkSvg({ marks, fmt, ko, W, id }: LayoutProps & { W: number; id: string }) {
  const PAD = 24;
  const last = marks[marks.length - 1]?.at ?? 1;
  const total = last * 1.12 + 1e-9;
  const sx = (W - PAD * 2) / total;
  const X = (v: number) => PAD + v * sx;
  const pipeY = 46, pipeH = 14;
  const dimTop = pipeY + pipeH + 22;
  const ROW = 30;
  const H = dimTop + marks.length * ROW + 8;

  return (
      <svg viewBox={`0 0 ${W} ${H}`} className={`${s.svg} ${W === NARROW ? s.narrow : s.wide}`} role="img"
        aria-label={marks.map((m, i) => `${CIRCLED[i]} ${fmt(m.at)}`).join(', ')}>
        {/* 관 */}
        <rect x={X(0)} y={pipeY} width={X(total) - X(0)} height={pipeH} rx={3} className={s.pipe} />
        <text x={X(0)} y={pipeY - 26} className={s.t_small}>{ko ? '관 끝' : 'Conduit end'}</text>
        <line x1={X(0)} y1={pipeY - 20} x2={X(0)} y2={dimTop + marks.length * ROW - 14} className={s.ext} />
        {marks.map((m, i) => {
          const x = X(m.at);
          const y = dimTop + i * ROW;
          const a = ALIGN[m.align];
          const label = `${CIRCLED[i]} ${fmt(m.at)}`;
          // 표시가 그림 오른쪽 절반이면 글자를 선 왼쪽 위에 붙인다 (오른쪽 끝을 넘지 않게)
          const right = x < W / 2;
          return (
            <g key={i}>
              <line x1={x} y1={pipeY - 8} x2={x} y2={pipeY + pipeH + 8} className={s.mark} />
              <text x={x} y={pipeY - 12} textAnchor="middle" className={s.t_mark}>{CIRCLED[i]}</text>
              <line x1={x} y1={pipeY + pipeH + 8} x2={x} y2={y + 4} className={s.ext} />
              <line x1={X(0)} y1={y} x2={x} y2={y} className={s.dim} markerStart={`url(#cb-arr-${id})`} markerEnd={`url(#cb-arr-${id})`} />
              <text x={right ? x + 6 : x - 6} y={right ? y + 5 : y - 6} textAnchor={right ? 'start' : 'end'} className={s.t_dim}>
                {label} <tspan className={s.t_align}>{a.sym}{W === NARROW ? '' : ` ${ko ? a.ko : a.en}`}</tspan>
              </text>
            </g>
          );
        })}
        <defs>
          <marker id={`cb-arr-${id}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className={s.arrowhead} />
          </marker>
        </defs>
      </svg>
  );
}

interface ShapeProps {
  kind: 'offset' | 'saddle3' | 'saddle4' | 'stub';
  marks: BendMark[];
  /** 넘을 높이(오프셋 깊이·장애물 높이·세운 높이) */
  height: number;
  /** 오프셋·4점: 장애물 앞면까지 / 3점: 장애물 가운데까지 */
  obstacleAt?: number;
  /** 4점 새들 장애물 폭 */
  width?: number;
  fmt: (n: number) => string;
  ko: boolean;
  title: string;
}

/** ② 꺾은 뒤 모양 — 꺾임을 점으로 그린 개략도. 낮고 긴 모양은 높이만 키워 보여 주고 그렇다고 적는다. */
export function BentShape(props: ShapeProps) {
  return (
    <>
      <ShapeSvg {...props} W={WIDE} id="w" />
      <ShapeSvg {...props} W={NARROW} id="n" />
    </>
  );
}

function ShapeSvg({ kind, marks, height, obstacleAt = 0, width = 0, fmt, ko, title, W, id }: ShapeProps & { W: number; id: string }) {
  const PAD = W === NARROW ? 12 : 28, TOP = 34, BOTTOM = 34;
  const last = marks[marks.length - 1]?.at ?? 0;
  const tail = Math.max(last * 0.15, height * 0.8);
  const pts = kind === 'stub'
    ? [{ x: 0, y: height }, { x: 0, y: 0 }, { x: Math.max(height * 2.5, 1), y: 0 }]
    : bentPath(marks, tail);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs, 0), maxX = Math.max(...xs);
  const minY = Math.min(...ys, 0), maxY = Math.max(...ys, height);
  const sx = (W - PAD * 2 - 66) / Math.max(maxX - minX, 1e-9);
  const natural = (maxY - minY) * sx;
  const exaggerate = kind !== 'stub' && natural < 70;
  const sy = exaggerate ? 70 / Math.max(maxY - minY, 1e-9) : sx;
  const plotH = (maxY - minY) * sy;
  const H = TOP + plotH + BOTTOM;
  const X = (x: number) => PAD + 66 + (x - minX) * sx;
  const Y = (y: number) => TOP + (maxY - y) * sy;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');

  // 장애물
  let obstacle: React.ReactNode = null;
  // 장애물 위치는 그려진 꺾임 자리에서 잡는다 (벤더 표 값이면 점 꺾임과 조금 어긋나므로 그림끼리 맞춘다)
  if (kind === 'offset') {
    const x0 = X(pts[2]?.x ?? obstacleAt);
    obstacle = <rect x={x0} y={Y(height) + 8} width={Math.max(X(maxX) - x0 - 4, 10)} height={Math.max(Y(0) - Y(height) - 8, 4)} className={s.obstacle} />;
  } else if (kind === 'saddle4') {
    const e0 = pts[2]?.x ?? obstacleAt, e1 = pts[3]?.x ?? obstacleAt + width;
    obstacle = <rect x={X(e0)} y={Y(height) + 8} width={Math.max(X(e1) - X(e0), 4)} height={Math.max(Y(0) - Y(height) - 8, 4)} className={s.obstacle} />;
  } else if (kind === 'saddle3') {
    const cx = pts[2]?.x ?? obstacleAt;
    const r = Math.max((Y(0) - Y(height)) / 2 - 5, 3);
    obstacle = <ellipse cx={X(cx)} cy={Y(0) - r - 2} rx={Math.min(r * (sx / sy), 60)} ry={r} className={s.obstacle} />;
  }

  // 높이 치수 (왼쪽)
  const hx = PAD + 54;
  return (
    <figure className={`${s.fig} ${W === NARROW ? s.narrow : s.wide}`}>
      <figcaption className={s.fig_title}>
        {title}
        {exaggerate && <span className={s.fig_note}>{ko ? ' · 높이 방향을 키워 그림' : ' · height drawn taller than scale'}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg} role="img" aria-label={title}>
        <line x1={PAD + 60} y1={Y(0) + 9} x2={W - 6} y2={Y(0) + 9} className={s.ground} />
        {obstacle}
        <path d={path} className={s.bent} />
        {kind !== 'stub' && pts.slice(1, -1).map((p, i) => (
          <text key={i} x={X(p.x)} y={Y(p.y) - 10} textAnchor="middle" className={s.t_mark}>{CIRCLED[i]}</text>
        ))}
        <line x1={hx} y1={Y(0)} x2={hx} y2={Y(height)} className={s.dim} markerStart={`url(#cb-arr2-${id})`} markerEnd={`url(#cb-arr2-${id})`} />
        {/* 높이 숫자는 치수선 위쪽 끝에 — 왼쪽 여백이 좁은 휴대폰 그림에서도 잘리지 않게 */}
        <text x={hx - 8} y={Y(height) - 10} textAnchor="start" className={s.t_dim}>{fmt(height)}</text>
        {kind === 'stub' && <text x={X(0) + 12} y={Y(height) + 22} className={s.t_small}>{ko ? '세운 높이 (관 끝 → 꺾인 바깥면)' : 'Stub height (end → back of bend)'}</text>}
        <defs>
          <marker id={`cb-arr2-${id}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className={s.arrowhead} />
          </marker>
        </defs>
      </svg>
    </figure>
  );
}
