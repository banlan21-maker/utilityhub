// 전선 굵기 계산기 본문 — sq(㎟)별 허용전류표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 숫자는 화면 계산과 같은 src/lib/wireSize.ts 표에서 꺼낸다.
// "1sq 허용전류", "10sq 허용전류" 처럼 표를 찾는 검색이 많아 한국어 페이지에만 넣는다(영문판은 NEC AWG 표가 따로 있다).
import { ampacity, SIZES, BREAKER_RATINGS, MIN_INDOOR_SIZE, TEMP_FACTOR, AMBIENT_TEMPS, GROUP_BUNCHED, GROUP_TRAY, type Insulation, type Method } from '@/lib/wireSize';
import r from '@/app/components/ToolReference.module.css';

const METHODS: Method[] = ['A1', 'B1', 'B2', 'C', 'E'];
const METHOD_KO: Record<Method, string> = {
  A1: '단열벽 속 전선관',
  B1: '전선관·몰드 속 전선',
  B2: '전선관 속 다심케이블',
  C: '벽·천장 직접 고정',
  E: '트레이 위 다심케이블',
};
/** 자주 찾는 굵기 — 문장으로도 적어 검색 결과에 바로 읽히게 */
const COMMON = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95];

const sq = (n: number) => `${n}sq`;
const a = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
/** 허용전류 이하인 가장 큰 표준 차단기 (KEC 212.4.1 In ≤ IZ) */
const maxBreaker = (iz: number) => [...BREAKER_RATINGS].reverse().find(b => b <= iz) ?? null;

function AmpTable({ ins, loaded, caption }: { ins: Insulation; loaded: 2 | 3; caption: string }) {
  return (
    <div className={r.table_wrap}>
      <table className={r.table}>
        <caption>{caption}</caption>
        <thead>
          <tr><th>굵기</th>{METHODS.map(m => <th key={m}>{m}<br />{METHOD_KO[m]}</th>)}</tr>
        </thead>
        <tbody>
          {SIZES.map(z => (
            <tr key={z}>
              <td>{sq(z)}{z < MIN_INDOOR_SIZE ? ' *' : ''}</td>
              {METHODS.map(m => <td key={m}>{a(ampacity(ins, loaded, m, z))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function WireReference({ locale }: { locale: string }) {
  if (locale !== 'ko') return null;
  const ex = { z: 2.5, iz: ampacity('xlpe', 2, 'B1', 2.5) };

  return (
    <section className={r.ref} aria-labelledby="wire-ref">
      <h2 id="wire-ref">전선 굵기(sq)별 허용전류표 — KEC 기준</h2>
      <p>
        허용전류는 전선이 절연물을 상하게 하지 않고 계속 흘릴 수 있는 전류입니다. 현장에서 말하는 <strong>sq(스퀘어)</strong>는 전선 단면적 ㎟를 뜻합니다.
        아래 표는 KEC 232.5가 준용하는 <strong>KS C IEC 60364-5-52 부속서 B</strong>의 값으로, 동 도체·기중 주위온도 30℃·1회로 기준입니다.
        같은 굵기라도 열이 빠지는 조건(공사방법)과 부하 도체 수(단상 2개, 3상 3개)에 따라 허용전류가 다르므로, 내 배선에 맞는 칸을 찾아 읽어야 합니다.
        예를 들어 HFIX {sq(ex.z)}를 전선관(B1)에 넣은 단상 회로는 {a(ex.iz)}A이므로 {maxBreaker(ex.iz)}A 차단기까지 쓸 수 있습니다.
      </p>
      <ul>
        <li><strong>HFIX·CV·F-CV</strong>는 90℃ 가교 절연(XLPE) 표를, <strong>비닐 절연(PVC, 70℃)</strong> 전선은 PVC 표를 봅니다. HFIX는 전선관·몰드 안(A1·B1)에만 시설합니다.</li>
        <li><strong>1sq(1.0㎟)는 이 표에 없습니다.</strong> 표준 굵기는 1.5·2.5·4·6·10·16sq … 순서이고, 저압 옥내배선은 KEC 231.3.1에 따라 {MIN_INDOOR_SIZE}sq 이상 연동선을 씁니다(* 표시는 최소 굵기 미만, 제어회로 등 예외는 해당 조항 참고).</li>
        <li>주위온도가 30℃보다 높거나 여러 회로를 한 전선관·트레이에 넣으면 아래 보정계수를 곱해 줄입니다.</li>
        <li>차단기는 <code>부하전류 ≤ 차단기 정격 ≤ 보정 후 허용전류</code>(KEC 212.4.1)가 되도록 고릅니다. 전압강하까지 확인하려면 위 계산기에 부하전류와 거리를 넣으세요.</li>
      </ul>

      <h3>자주 찾는 굵기의 허용전류 (30℃, 1회로)</h3>
      <ul>
        {COMMON.map(z => {
          const b1s = ampacity('xlpe', 2, 'B1', z), b1t = ampacity('xlpe', 3, 'B1', z);
          const cs = ampacity('xlpe', 2, 'C', z), ct = ampacity('xlpe', 3, 'C', z);
          return (
            <li key={z}>
              <strong>{sq(z)} 허용전류</strong>: HFIX 전선관(B1) 단상 {a(b1s)}A · 3상 {a(b1t)}A, CV 직접 고정(C) 단상 {a(cs)}A · 3상 {a(ct)}A
              {z < MIN_INDOOR_SIZE
                ? <> → 옥내 배선 최소 굵기({MIN_INDOOR_SIZE}sq)보다 가늘어 계산기는 권하지 않습니다</>
                : <>{' '}→ 전선관 단상이면 차단기 {maxBreaker(b1s)}A까지</>}
            </li>
          );
        })}
      </ul>

      <h3>HFIX·CV (XLPE 90℃) 허용전류 — 단상 (부하 도체 2개), 단위 A</h3>
      <AmpTable ins="xlpe" loaded={2} caption="KS C IEC 60364-5-52 표 B.52.3(A1~C), B.52.12(E 다심). 동 도체, 기중 30℃. * 저압 옥내배선 최소 굵기(2.5sq) 미만." />

      <h3>HFIX·CV (XLPE 90℃) 허용전류 — 3상 (부하 도체 3개), 단위 A</h3>
      <AmpTable ins="xlpe" loaded={3} caption="KS C IEC 60364-5-52 표 B.52.5(A1~C), B.52.12(E 다심). 3상 4선식도 중성선에 전류가 거의 없으면 3개 기준입니다." />

      <h3>비닐 절연 (PVC 70℃) 허용전류 — 단상 / 3상, 단위 A</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>KS C IEC 60364-5-52 표 B.52.2·B.52.4(A1~C), B.52.10(E 다심). 같은 굵기면 XLPE보다 약 20% 낮습니다.</caption>
          <thead>
            <tr><th>굵기</th><th>단상 B1<br />전선관</th><th>단상 C<br />직접 고정</th><th>단상 E<br />트레이</th><th>3상 B1<br />전선관</th><th>3상 C<br />직접 고정</th><th>3상 E<br />트레이</th></tr>
          </thead>
          <tbody>
            {SIZES.map(z => (
              <tr key={z}>
                <td>{sq(z)}{z < MIN_INDOOR_SIZE ? ' *' : ''}</td>
                {([2, 3] as const).flatMap(n => (['B1', 'C', 'E'] as Method[]).map(m => <td key={`${n}${m}`}>{a(ampacity('pvc', n, m, z))}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>굵기별 쓸 수 있는 최대 차단기 (HFIX 전선관 B1, 30℃, 1회로)</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>허용전류 이하인 가장 큰 표준 차단기 정격(KEC 212.4.1). 온도가 높거나 회로가 여럿이면 보정 후 허용전류로 다시 고릅니다. * 옥내 배선 최소 굵기({MIN_INDOOR_SIZE}sq)보다 가는 전선 — 참고값.</caption>
          <thead><tr><th>굵기</th><th>단상 허용전류</th><th>단상 차단기</th><th>3상 허용전류</th><th>3상 차단기</th></tr></thead>
          <tbody>
            {SIZES.filter(z => z <= 240).map(z => {
              const s1 = ampacity('xlpe', 2, 'B1', z), t3 = ampacity('xlpe', 3, 'B1', z);
              const low = z < MIN_INDOOR_SIZE ? '*' : '';
              return <tr key={z}><td>{sq(z)}{low}</td><td>{a(s1)}A</td><td>{maxBreaker(s1)}A{low}</td><td>{a(t3)}A</td><td>{maxBreaker(t3)}A{low}</td></tr>;
            })}
          </tbody>
        </table>
      </div>

      <h3>주위온도 보정계수 (기중, 30℃ = 1.00)</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>KS C IEC 60364-5-52 표 B.52.14. 표의 허용전류에 곱합니다. 여름철 천장 속·기계실은 40℃ 이상으로 보는 경우가 많습니다.</caption>
          <thead><tr><th>절연</th>{AMBIENT_TEMPS.map(t => <th key={t}>{t}℃</th>)}</tr></thead>
          <tbody>
            {(['xlpe', 'pvc'] as Insulation[]).map(ins => (
              <tr key={ins}><td>{ins === 'xlpe' ? 'XLPE (HFIX·CV)' : 'PVC'}</td>{AMBIENT_TEMPS.map(t => <td key={t}>{TEMP_FACTOR[ins][t].toFixed(2)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>여러 회로를 함께 시설할 때 저감계수</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>KS C IEC 60364-5-52 표 B.52.17. 전선관·묶음은 항목 1, 통풍형 트레이 1단은 항목 4. 표에 없는 회로 수는 더 많은 쪽 값으로 보고, 트레이 1단은 9회로를 넘어도 더 줄이지 않습니다(0.72).</caption>
          <thead><tr><th>회로 수</th>{GROUP_BUNCHED.map(([n]) => <th key={n}>{n}</th>)}</tr></thead>
          <tbody>
            <tr><td>전선관·묶음</td>{GROUP_BUNCHED.map(([n, f]) => <td key={n}>{f.toFixed(2)}</td>)}</tr>
            <tr><td>트레이 1단</td>{GROUP_BUNCHED.map(([n]) => { const hit = GROUP_TRAY.find(([c]) => c === n); return <td key={n}>{(hit ?? GROUP_TRAY[GROUP_TRAY.length - 1])[1].toFixed(2)}</td>; })}</tr>
          </tbody>
        </table>
      </div>
      <p>
        예: HFIX {sq(4)} 전선관(B1) 3상 회로 3개를 한 관에 넣고 주위온도가 40℃면 {a(ampacity('xlpe', 3, 'B1', 4))}A × {TEMP_FACTOR.xlpe[40].toFixed(2)} × {GROUP_BUNCHED[2][1].toFixed(2)} = {a(ampacity('xlpe', 3, 'B1', 4) * TEMP_FACTOR.xlpe[40] * GROUP_BUNCHED[2][1])}A로 줄어,
        표만 보고 고른 차단기({maxBreaker(ampacity('xlpe', 3, 'B1', 4))}A)는 쓸 수 없고 {maxBreaker(ampacity('xlpe', 3, 'B1', 4) * TEMP_FACTOR.xlpe[40] * GROUP_BUNCHED[2][1])}A 이하로 낮추거나 굵기를 올려야 합니다.
        표 값은 설계 참고용이며, 최종 선정은 케이블 제조사 허용전류와 설계도서로 확인하세요.
      </p>
    </section>
  );
}
