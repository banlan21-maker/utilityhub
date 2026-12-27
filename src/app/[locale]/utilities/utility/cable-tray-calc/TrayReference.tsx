// 케이블 트레이 가공 계산기 본문 — 꺾임 기준표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. V-컷 폭·일자 절개 틈은 계산기와 같은 src/lib/cableTray.ts 함수로 계산한다.
// 영문 검색어 "cable tray bend calculator", "cable tray offset calculator" → 미국 현장 단위(인치, 1/16 분수)로,
// 한국어판은 mm 로 보여 준다.
import { vcutWidth, slitGap, FIELD_BEND_MAX_DEG, SUPPORT_NEAR_JOINT_M } from '@/lib/cableTray';
import r from '@/app/components/ToolReference.module.css';
import { inchFrac as frac16, MM_PER_IN } from './trayUnits';

const VERTICAL_ANGLES = [15, 22.5, 30, 45, 60];
const OFFSET_ANGLES = [15, 22.5, 30, 45, 60];
const rad = (d: number) => (d * Math.PI) / 180;

export default function TrayReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  // 표의 기준 치수 (한국: mm, 미국: in)
  const rails = ko ? [50, 75, 100, 150] : [3, 4, 5, 6];
  const widths = ko ? [150, 200, 300, 400, 500, 600] : [6, 12, 18, 24, 30, 36];
  const toMm = (v: number) => (ko ? v : v * MM_PER_IN);
  const cell = (mm: number) => (ko ? (Math.round(mm * 10) / 10).toFixed(1) : `${(mm / MM_PER_IN).toFixed(2)} (${frac16(mm / MM_PER_IN)})`);
  const u = ko ? 'mm' : 'in';
  const deg = (a: number) => `${a}°`;

  const verticalHeaders = VERTICAL_ANGLES.map(a => (
    <th key={a} scope="col">
      {deg(a)}
      {a > FIELD_BEND_MAX_DEG && <><br /><small>{ko
        ? `계산기 기준(${FIELD_BEND_MAX_DEG}°) 밖`
        : `Above calculator limit (${FIELD_BEND_MAX_DEG}°)`}</small></>}
    </th>
  ));

  const ex = ko ? { h: 100, a: 30 } : { h: 4, a: 30 };
  const exV = vcutWidth(toMm(ex.h), ex.a);
  const exS = slitGap(toMm(ex.h), ex.a);

  return (
    <section className={r.ref} aria-labelledby="tray-ref">
      <h2 id="tray-ref">{ko ? '케이블 트레이 꺾임 기준표 — V-컷 폭·일자 절개 틈·오프셋 배수' : 'Cable tray bend formula and chart: V-cut widths and slit gaps'}</h2>
      <p>
        {ko
          ? <>현장에서 직선 트레이를 잘라 접어 오르막·내리막·오프셋을 만들 때, 레일이 겹치는 쪽은 V자로 잘라 내고(V-컷) 벌어지는 쪽은 일자로 절개한 뒤 틈을 연결판으로 덮습니다.
            V-컷 전체 폭은 <code>2 × 기준 치수 × tan(각도 ÷ 2)</code>, 일자 절개를 접은 뒤 생기는 틈은 <code>2 × 기준 치수 × sin(각도 ÷ 2)</code>입니다.
            상하 꺾임의 기준 치수는 측면 레일 높이, 좌우 꺾임(오프셋)은 트레이 폭입니다. 예를 들어 레일 높이 {ex.h}mm를 {ex.a}° 꺾으면 V-컷 폭은 {cell(exV)}mm, 반대쪽 일자 절개의 틈은 {cell(exS)}mm입니다.</>
          : <>When you field-bend straight cable tray into a rise, drop or offset, the side that closes up gets a V-cut and the side that opens is slit straight and covered with a splice plate.
            Cable tray bending formula: the full V-cut width is <code>2 × reference size × tan(angle ÷ 2)</code> and the gap a slit opens to is <code>2 × reference size × sin(angle ÷ 2)</code>.
            For a vertical bend (rise or drop) the reference size is the side rail height; for a horizontal bend (offset) it is the tray width.
            For example, a {ex.h} in side rail bent {ex.a}° needs a V-cut {cell(exV)} wide, and the slit at the other bend opens {cell(exS)}. The calculator above works in inches and feet or in millimetres — pick the units at the top (1 in = 25.4 mm).</>}
      </p>
      <ul>
        {ko ? (
          <>
            <li>NEMA VE 2-2018은 반경이 필요 없는 방향 전환에 조절형 연결판을 쓸 수 있다고만 하고(3.4.3~3.4.4) 현장 꺾임 각도 상한은 정하지 않습니다. 이 계산기는 {FIELD_BEND_MAX_DEG}°까지를 현장 가공 범위로 보고, 그보다 큰 각도는 기성 엘보(30·45·60·90°)를 안내합니다.</li>
            <li>V-컷은 중심선에서 양쪽으로 같은 폭(표 값의 절반)을 마킹하고, 깊이는 기준 치수 전체(레일 높이 또는 트레이 폭)입니다.</li>
            <li>겹쳐서 볼팅(사다리형, 상하 꺾임)은 V자로 따내지 않습니다. 표의 V-컷 폭이 곧 없앨 테두리 폭이고, 볼트 구멍은 중심선에서 구멍 높이 × tan(각도 ÷ 2) 떨어진 곳입니다. 두 절단선 간격은 사선 길이 + 레일 높이 × tan(각도 ÷ 2)입니다.</li>
            <li>꺾임부 연결판 양쪽 {SUPPORT_NEAR_JOINT_M * 1000}mm 안에 지지점을 둡니다(NEMA VE 2-2018 3.4.3~3.4.4).</li>
          </>
        ) : (
          <>
            <li>NEMA VE 2-2018 allows adjustable splice plates for direction changes that need no radius (3.4.3–3.4.4) but sets no maximum field bend angle. This calculator treats up to {FIELD_BEND_MAX_DEG}° as the field range and points to factory elbows (30, 45, 60, 90°) beyond that.</li>
            <li>Mark half the V-cut width on each side of the bend centerline; the cut depth is the full reference size (rail height or tray width).</li>
            <li>Overlap and bolt (ladder tray, vertical bends) removes no V. The V-cut width in the chart becomes the length of flange to remove, and each bolt hole sits hole height × tan(angle ÷ 2) from the centerline. Space the two center cuts at slope length + rail height × tan(angle ÷ 2).</li>
            <li>Support the tray within 2 ft ({SUPPORT_NEAR_JOINT_M * 1000} mm) of each side of an adjustable splice plate (NEMA VE 2-2018, 3.4.3–3.4.4).</li>
          </>
        )}
      </ul>

      <h3>{ko ? '상하 꺾임(오르막·내리막) — 측면 레일 V-컷 폭 (mm)' : 'Vertical bend (rise or drop): V-cut width in the side rails (in)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? 'V-컷 전체 폭 = 2 × 레일 높이 × tan(각도/2). 90°는 기성 수직 엘보(NEMA VE 2-2018 3.5.1.6 지지).' : 'Full V-cut width = 2 × rail height × tan(angle/2), decimal inches with the nearest 1/16 in brackets. For 90°, use a factory vertical elbow (supports per NEMA VE 2-2018 3.5.1.6).'}</caption>
          <thead><tr><th>{ko ? '레일 높이' : 'Rail height'}</th>{verticalHeaders}</tr></thead>
          <tbody>{rails.map(h => <tr key={h}><td>{h} {u}</td>{VERTICAL_ANGLES.map(a => <td key={a}>{cell(vcutWidth(toMm(h), a))}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '상하 꺾임 — 일자 절개를 접은 뒤 벌어지는 틈 (mm)' : 'Vertical bend: gap a straight slit opens to (in)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '틈 = 2 × 레일 높이 × sin(각도/2). 이 틈을 연결판으로 덮습니다. 같은 각도의 V-컷 폭보다 조금 작습니다.' : 'Gap = 2 × rail height × sin(angle/2), covered by the splice plate. Slightly smaller than the V-cut at the same angle.'}</caption>
          <thead><tr><th>{ko ? '레일 높이' : 'Rail height'}</th>{verticalHeaders}</tr></thead>
          <tbody>{rails.map(h => <tr key={h}><td>{h} {u}</td>{VERTICAL_ANGLES.map(a => <td key={a}>{cell(slitGap(toMm(h), a))}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '좌우 꺾임(오프셋) — 바닥판 V-컷 폭 (mm)' : 'Horizontal bend (offset): V-cut width across the bottom (in)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? 'V-컷 전체 폭 = 2 × 트레이 폭 × tan(각도/2). 안쪽 레일도 같은 폭만큼 잘라 냅니다.' : 'Full V-cut width = 2 × tray width × tan(angle/2). The inside rail is cut out over the same width.'}</caption>
          <thead><tr><th>{ko ? '트레이 폭' : 'Tray width'}</th>{verticalHeaders}</tr></thead>
          <tbody>{widths.map(w => <tr key={w}><td>{w} {u}</td>{OFFSET_ANGLES.map(a => <td key={a}>{cell(vcutWidth(toMm(w), a))}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '오프셋·경사 배수 — 높이차(옆 이동)에서 사선 길이와 진행 거리' : 'Cable tray offset formula and multipliers'}</h3>
      <p>
        {ko
          ? '전선관 오프셋과 같은 방식입니다. 높이차(또는 옆으로 비킬 거리)에 배수를 곱하면 꺾임 사이 사선 길이와 앞으로 나아가는 거리가 나옵니다. 예: 30°로 300mm 비키면 사선 600mm, 진행 거리 약 520mm.'
          : 'Cable tray offset formula: travel = offset ÷ sin(angle) and run = offset ÷ tan(angle), the same as a conduit offset. Or multiply the rise (or side offset) by the factor to get the travel between the two bends and the run it takes. Example: a 12 in offset at 30° needs 24 in of travel and about 20 13/16 in of run.'}
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '사선 길이 = 높이차 ÷ sin(각도), 진행 거리 = 높이차 ÷ tan(각도). 좌우 오프셋의 마킹 간격은 사선 길이에 바닥판 V-컷 폭의 절반을 더합니다(계산기가 자동 반영).' : 'Travel and run multipliers by bend angle. For a horizontal offset the marking distance adds half the bottom V-cut width to the travel — the calculator does this for you.'}</caption>
          <thead><tr><th>{ko ? '각도' : 'Angle'}</th><th>{ko ? '사선 배수' : 'Travel ×'}</th><th>{ko ? '진행 배수' : 'Run ×'}</th><th>{ko ? '높이차 300mm일 때 사선' : 'Travel for 12 in'}</th><th>{ko ? '높이차 300mm일 때 진행' : 'Run for 12 in'}</th></tr></thead>
          <tbody>
            {OFFSET_ANGLES.map(a => {
              const t = 1 / Math.sin(rad(a)), run = 1 / Math.tan(rad(a));
              return (
                <tr key={a}>
                  <td>{deg(a)}</td><td>{t.toFixed(3)}</td><td>{run.toFixed(3)}</td>
                  <td>{ko ? `${Math.round(300 * t)} mm` : `${(12 * t).toFixed(2)} (${frac16(12 * t)})`}</td>
                  <td>{ko ? `${Math.round(300 * run)} mm` : `${(12 * run).toFixed(2)} (${frac16(12 * run)})`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
