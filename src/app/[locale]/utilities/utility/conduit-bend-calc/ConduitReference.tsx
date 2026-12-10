// 전선관 벤딩 계산기 본문 — 공식 풀이와 기준표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 표 숫자는 화면과 같은 src/lib/conduitBend.ts 로 계산한다.
// 영어판은 미국 현장 단위(인치, 1/16 분수), 한국어판은 mm.
import { offset, saddle3, offsetMultiplier, shrinkPerUnit, OFFSET_ANGLES, BENDER_CHART, TAKE_UP_IN, SADDLE3 } from '@/lib/conduitBend';
import { inchFrac } from '@/lib/inchFormat';
import r from '@/app/components/ToolReference.module.css';

const MM = 25.4;
const QUICK_ANGLES = [22.5, 30, 45, 60] as const;

export default function ConduitReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const depths = ko ? [50, 75, 100, 150, 200, 250, 300] : [2, 3, 4, 5, 6, 8, 10, 12];
  const heights = ko ? [25, 50, 75, 100, 125, 150] : [1, 2, 3, 4, 5, 6];
  const len = (v: number) => (ko ? `${Math.round(v)}` : inchFrac(v));
  const n3 = (n: number) => n.toFixed(3);

  // 예시 (본문 문장에 들어가는 숫자도 같은 함수로)
  const ex = ko ? { d: 150, a: 30, x: 900 } : { d: 6, a: 30, x: 36 };
  const exOff = offset(ex.d, ex.a, ex.x);
  const exS = ko ? { h: 75, x: 750 } : { h: 3, x: 30 };
  const exSad = saddle3(exS.h, exS.x, 45);

  return (
    <section className={r.ref} aria-labelledby="conduit-ref">
      <h2 id="conduit-ref">{ko ? '전선관 벤딩 공식과 기준표 — 오프셋 배수·줄어듦·새들·공제값' : 'Conduit bending chart: offset multipliers, shrink, saddles and take-up'}</h2>

      {ko ? (
        <>
          <h3>1. 오프셋 — 두 표시 사이 = 높이 × 배수</h3>
          <p>
            오프셋은 같은 각도로 두 번 반대로 꺾어 관을 한 단 올리거나 내리는 벤딩입니다. 두 꺾임 사이 거리는 <code>오프셋 높이 × 배수</code>, 배수는 <code>1 ÷ sin(각도)</code>입니다.
            꺾는 동안 관은 진행 방향으로 조금 짧아지는데, 이 줄어듦은 <code>높이 × tan(각도 ÷ 2)</code>입니다.
            장애물 쪽으로 재면서 작업할 때는 장애물까지 거리에 줄어듦을 더해 두 번째 표시를 잡고, 거기서 두 표시 사이 거리를 빼서 첫 표시를 잡습니다(Gardner Bender 안내: 줄어듦은 장애물 쪽으로 작업할 때만 더한다).
            예를 들어 높이 {ex.d}mm를 {ex.a}°로 비켜 관 끝에서 {ex.x}mm 떨어진 장애물을 넘으려면 두 표시 사이는 {exOff.ok ? len(exOff.between) : '-'}mm, 줄어듦은 {exOff.ok ? len(exOff.shrink) : '-'}mm로, 관 끝에서 {exOff.ok ? `${len(exOff.marks[0].at)}mm와 ${len(exOff.marks[1].at)}mm` : '-'}에 표시합니다.
          </p>
          <ul>
            <li>벤더 몸통에 찍힌 배수(6.0·2.6·2.0·1.4·1.2)와 줄어듦은 실제 꺾임 반지름을 감안해 반올림한 값입니다. 계산기는 이 값을 기본으로 쓰고, 정확한 삼각값으로 바꿀 수 있습니다.</li>
            <li>두 번째 꺾임 전에는 관을 정확히 180° 돌립니다. 조금만 틀어져도 두 꺾임이 다른 평면에 놓이는 ‘도그레그’가 생겨 관이 바닥에서 뜹니다.</li>
            <li>옆과 위로 동시에 비키는 롤링 오프셋은 실제 높이를 <code>√(세로² + 옆²)</code>로 구해 같은 방법으로 꺾고, 완성된 관을 수직에서 <code>atan(옆 ÷ 세로)</code>만큼 기울여 설치합니다(두 꺾임은 보통 오프셋처럼 한 평면).</li>
          </ul>
        </>
      ) : (
        <>
          <h3>1. Offsets — distance between bends = depth × multiplier</h3>
          <p>
            An offset is two equal bends in opposite directions that step the conduit up, down or sideways around an obstruction. The distance between the two marks is <code>offset depth × multiplier</code>, and the multiplier is the cosecant of the bend angle, <code>1 ÷ sin(angle)</code>.
            Bending also takes up length: the run gets shorter by the shrink, <code>depth × tan(angle ÷ 2)</code>. When you work toward an obstruction, add the shrink to your measurement for the second mark, then measure back the distance between bends for the first mark. Gardner Bender&apos;s guide puts it simply: shrink is only added when working into an object, not away from it.
            Example: a {inchFrac(ex.d)} offset at {ex.a}° to clear something {inchFrac(ex.x)} from the end gives marks {exOff.ok ? inchFrac(exOff.between) : '-'} apart with {exOff.ok ? inchFrac(exOff.shrink) : '-'} of shrink, so you mark at {exOff.ok ? `${inchFrac(exOff.marks[0].at)} and ${inchFrac(exOff.marks[1].at)}` : '-'}.
          </p>
          <ul>
            <li>The multipliers stamped on hand benders (6.0, 2.6, 2.0, 1.4, 1.2) and their shrink figures are rounded with the real bend radius in mind. The calculator uses them by default; switch to exact trig if you prefer.</li>
            <li>Spin the conduit exactly 180° before the second bend. Even a few degrees off puts the bends in different planes — a dog-leg — and the piece won&apos;t lie flat.</li>
            <li>For a rolling offset, the true offset is <code>√(rise² + roll²)</code>. Bend that depth as a normal offset (both bends in one plane), then install it tilted <code>atan(roll ÷ rise)</code> from vertical.</li>
          </ul>
        </>
      )}

      <h3>{ko ? '오프셋 각도별 배수와 줄어듦' : 'Offset multiplier and shrink by angle'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko
            ? '벤더 표 값은 Gardner Bender Hand Bender How-To Guide Table 2. 줄어듦은 오프셋 높이 1(인치든 mm든)당 값입니다. 정확값 = 1/sin θ, tan(θ/2).'
            : 'Chart values from the Gardner Bender Hand Bender How-To Guide, Table 2. Shrink is per inch of offset depth. Exact = 1/sin θ and tan(θ/2).'}</caption>
          <thead>
            <tr>
              <th>{ko ? '각도' : 'Angle'}</th>
              <th>{ko ? '배수 (벤더 표)' : 'Multiplier (chart)'}</th>
              <th>{ko ? '배수 (정확)' : 'Multiplier (exact)'}</th>
              <th>{ko ? '줄어듦 (벤더 표)' : 'Shrink / inch (chart)'}</th>
              <th>{ko ? '줄어듦 (정확)' : 'Shrink / inch (exact)'}</th>
            </tr>
          </thead>
          <tbody>
            {OFFSET_ANGLES.map(a => (
              <tr key={a}>
                <td>{a}°</td>
                <td>{BENDER_CHART[a].mult.toFixed(1)}</td>
                <td>{n3(offsetMultiplier(a))}</td>
                <td>{BENDER_CHART[a].shrinkIn}{ko ? '' : '″'} ({BENDER_CHART[a].shrink.toFixed(4)})</td>
                <td>{n3(shrinkPerUnit(a))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{ko ? '오프셋 높이별 두 표시 사이 거리 / 줄어듦 (mm, 벤더 표 값)' : 'Offset quick chart — distance between bends / shrink (inches, chart values)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko
            ? '예: 높이 100mm를 30°로 비키면 두 표시는 200mm 떨어지고 관은 25mm 짧아집니다. 너무 가까운 칸(두 꺾임이 벤더 머리보다 짧음)도 계산은 되지만 실제로는 꺾기 어렵습니다.'
            : 'Example: a 4″ offset at 30° puts the marks 8″ apart and shrinks the run 1″. Matches the Klein Tools ZIP guide offset table.'}</caption>
          <thead>
            <tr><th>{ko ? '높이' : 'Depth'}</th>{QUICK_ANGLES.map(a => <th key={a}>{a}°</th>)}</tr>
          </thead>
          <tbody>
            {depths.map(d => (
              <tr key={d}>
                <td>{len(d)}</td>
                {QUICK_ANGLES.map(a => {
                  const o = offset(d, a, d * 10);
                  return <td key={a}>{o.ok ? `${len(o.between)} / ${len(o.shrink)}` : '-'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ko ? (
        <>
          <h3>2. 3점 새들 — 둥근 관이나 작은 장애물 넘기</h3>
          <p>
            3점 새들은 가운데를 45°, 양쪽을 22.5°로 꺾어 장애물 위를 타고 넘는 벤딩입니다(60°/30°도 씁니다). Klein Tools 새들 표 기준으로 45° 새들은 가운데 표시에서 양쪽 표시까지 <code>장애물 높이 × 2.5</code>,
            가운데 표시는 장애물 가운데까지 거리에 높이 1당 3/16(0.1875)을 더한 자리입니다. 60° 새들은 <code>높이 × 2</code>와 높이 1당 1/4입니다.
            예를 들어 높이 {exS.h}mm 관을 관 끝에서 {exS.x}mm 지점에서 넘으려면 가운데를 {exSad.ok ? len(exSad.center) : '-'}mm, 양쪽을 {exSad.ok ? `${len(exSad.marks[0].at)}mm와 ${len(exSad.marks[2].at)}mm` : '-'}에 표시합니다.
            가운데 꺾임은 화살표가 아니라 벤더의 가운데 표시(눈물방울·노치)에 맞춘다는 점이 오프셋과 다릅니다.
          </p>
        </>
      ) : (
        <>
          <h3>2. Three-point saddles — over a pipe or small obstruction</h3>
          <p>
            A three-point saddle uses a 45° center bend and two 22.5° side bends (or 60° and 30°) to ride over an obstruction. Per the Klein Tools saddle chart, the side marks sit <code>obstruction height × 2-1/2</code> from the center mark for a 45° saddle,
            and the center mark is the distance to the center of the obstruction plus 3/16″ for every inch of height. A 60° saddle uses <code>height × 2</code> and 1/4″ per inch.
            Example: to clear a {inchFrac(exS.h)} pipe centered {inchFrac(exS.x)} from the end, mark the center at {exSad.ok ? inchFrac(exSad.center) : '-'} and the sides at {exSad.ok ? `${inchFrac(exSad.marks[0].at)} and ${inchFrac(exSad.marks[2].at)}` : '-'}.
            Unlike an offset, the center bend is lined up with the bender&apos;s center-of-bend mark (teardrop or notch), not the arrow.
          </p>
        </>
      )}

      <h3>{ko ? '3점 새들 표 (mm) — 가운데에서 양쪽 표시까지 / 가운데에 더할 줄어듦' : 'Three-point saddle chart (inches) — center to side marks / shrink added to center'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? 'Klein Tools ZIP guide(MKT200815) 새들 표의 배수(2.5·2)와 줄어듦(3/16·1/4)으로 계산.' : 'From the Klein Tools ZIP guide (MKT200815): multipliers 2-1/2 and 2, shrink 3/16″ and 1/4″ per inch of height.'}</caption>
          <thead>
            <tr><th>{ko ? '높이' : 'Height'}</th><th>45° / 22.5°</th><th>60° / 30°</th></tr>
          </thead>
          <tbody>
            {heights.map(h => (
              <tr key={h}>
                <td>{len(h)}</td>
                {([45, 60] as const).map(t => <td key={t}>{len(h * SADDLE3[t].mult)} / {len(h * SADDLE3[t].shrink)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ko ? (
        <>
          <h3>3. 4점 새들과 90° 세우기</h3>
          <p>
            덕트·보처럼 폭이 넓은 장애물은 오프셋 두 개를 이어 붙인 4점 새들로 넘습니다. 첫 오프셋의 두 번째 표시를 장애물 앞면 + 줄어듦에 두고, 세 번째 표시는 거기서 장애물 폭만큼 떨어뜨립니다.
            90° 세우기는 <code>표시 = 세울 높이 − 공제값</code>으로, 표시를 벤더 화살표에 맞춰 꺾습니다. 공제값(take-up)은 벤더 머리마다 정해져 있어 몸통에 찍혀 있습니다.
            두 관이 같은 쪽으로 서는 U자 백투백은 첫 90°의 바깥면에서 원하는 거리를 재어 표시하고, 벤더를 반대로 놓아 표시를 별표(★)에 맞춰 꺾습니다.
            한국 현장의 후강·박강 전선관용 벤더도 원리는 같으니, 쓰는 벤더의 공제값을 mm로 넣으면 됩니다.
          </p>
        </>
      ) : (
        <>
          <h3>3. Four-point saddles and 90° stubs</h3>
          <p>
            Wide obstructions such as ducts or beams take a four-point saddle — two offsets back to back. Put the second mark at the face of the obstruction plus shrink, and the third mark one obstruction width further along.
            A 90° stub-up is simply <code>mark = stub height − take-up</code>, lined up with the arrow. Take-up (also called deduct) belongs to the bender shoe and is usually stamped on it.
            For a back-to-back 90 (both stubs pointing the same way, a U), measure the second length from the back of the first 90, mark it, turn the bender around and line that mark up with the star.
          </p>
        </>
      )}

      <h3>{ko ? '90° 공제값 (Gardner Bender 표)' : '90° take-up / deduct (Gardner Bender chart)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko
            ? '같은 벤더 머리로 구부리는 EMT·후강(Rigid/IMC)은 공제값이 같습니다. 벤더마다 다를 수 있으니 몸통에 찍힌 값을 우선합니다.'
            : 'EMT and rigid/IMC sizes bent in the same shoe share a deduct. Benders differ — always trust the number stamped on yours.'}</caption>
          <thead>
            <tr><th>EMT</th><th>{ko ? '후강 (Rigid/IMC)' : 'Rigid / IMC'}</th><th>{ko ? '공제값' : 'Take-up'}</th></tr>
          </thead>
          <tbody>
            {TAKE_UP_IN.map(t => (
              <tr key={t.id}>
                <td>{t.emt}″</td>
                <td>{t.rigid ? `${t.rigid}″` : '—'}</td>
                <td>{ko ? `${t.in}″ (${Math.round(t.in * MM)} mm)` : `${t.in}″`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p>
        {ko
          ? '출처: Gardner Bender "Hand Benders How To Guide"(공제값·오프셋 배수·줄어듦), Klein Tools "Conduit Bender and Angle Setter Guide" ZIP guide(새들·오프셋 표). 숫자는 벤더 제조사 안내를 옮긴 것이며, 실제 작업은 쓰는 벤더에 찍힌 값을 따르세요.'
          : 'Sources: Gardner Bender "Hand Benders How To Guide" (take-up, offset multipliers and shrink) and the Klein Tools "Conduit Bender and Angle Setter Guide" ZIP guide (saddle and offset tables). Always follow the values stamped on the bender you are using.'}
      </p>
    </section>
  );
}
