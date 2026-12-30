import { PLATES, type Load, type Unit } from '@/lib/oneRepMax';
import s from './gym.module.css';

/** 안쪽(몸 쪽)부터 바깥쪽까지 한 장씩 편 목록 */
export const spread = (unit: Unit, load: Load) =>
  load.perSide.flatMap(({ w, count }) => Array.from({ length: count }, () => PLATES[unit].find((p) => p.w === w)!));

/** 한쪽 슬리브에 끼운 모습. 왼쪽이 몸 쪽(안쪽), 오른쪽이 바깥쪽이다. */
export default function PlateStack({ unit, load, label }: { unit: Unit; load: Load; label: string }) {
  const plates = spread(unit, load);
  const X0 = 70, GAP = 3, MID = 68;
  const starts = plates.map((_, i) => X0 + plates.slice(0, i).reduce((sum, p) => sum + p.t + GAP, 0));
  const last = plates.length - 1;
  const width = Math.max(340, last < 0 ? 0 : starts[last] + plates[last].t + 46);
  return (
    <svg className={s.stack} viewBox={`0 0 ${width} 136`} role="img" aria-label={label}>
      <rect x={0} y={MID - 5} width={X0 - 12} height={10} className={s.steel} />
      <rect x={X0 - 12} y={MID - 16} width={9} height={32} rx={2} className={s.steel} />
      <rect x={X0 - 3} y={MID - 8} width={width - X0 - 5} height={16} rx={3} className={s.steel} />
      {plates.map((p, i) => {
        const px = starts[i];
        return (
          <g key={i}>
            <rect x={px} y={MID - p.h / 2} width={p.t} height={p.h} rx={4} fill={p.color} className={s.plate} />
            <text x={px + p.t / 2} y={MID} transform={`rotate(-90 ${px + p.t / 2} ${MID})`} className={p.dark ? s.plate_dark : s.plate_light}>{p.w}</text>
          </g>
        );
      })}
    </svg>
  );
}
