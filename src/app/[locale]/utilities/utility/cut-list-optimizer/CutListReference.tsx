// 형강 절단 배치 계산기 본문 — 계산 방법과 기준표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 예시와 중량표는 화면과 같은 계산(barNesting · metalWeight)으로 만든다.
import { bestOrderLengths, nestBars, type CutPart, type NestResult } from '@/lib/barNesting';
import { PRESETS, sectionArea, type ShapeId } from '@/lib/metalWeight';
import r from '@/app/components/ToolReference.module.css';

const STEEL = 7.85;
const kgm = (shape: ShapeId, dims: Parameters<typeof sectionArea>[1]) => (sectionArea(shape, dims) * STEEL) / 1000;
const pct = (x: NestResult) => `${((x.partsTotalMm / x.stockTotalMm) * 100).toFixed(1)}%`;
const parts = (rows: [number, number][]): CutPart[] => rows.map(([lengthMm, qty], i) => ({ id: String(i), lengthMm, qty }));

// 본문 예시 — 서버가 켜질 때 한 번만 계산 (수십 ms)
const FT = 12 * 64;
const KO_PARTS = parts([[2190, 18], [1425, 36], [2070, 30], [4300, 4]]);
const KO_SET = { kerfMm: 3, trimMm: 0, minRemnantMm: 500, timeLimitMs: 2000 };
const KO_EX = [[6000], [8000], [10000], [12000], [8000, 10000, 12000]].map((s) => ({ name: `기성 ${s.map((v) => `${v / 1000}m`).join('·')}${s.length > 1 ? ' 섞어 쓰기' : ''}`, res: nestBars(KO_PARTS, s, KO_SET) }));
const KO_ORDER = bestOrderLengths(KO_PARTS, { minMm: 6000, maxMm: 12000, stepMm: 100 }, KO_SET)[0];
const EN_PARTS = parts([[12.5 * FT, 8], [(7 * 12 + 3.5) * 64, 14], [(4 * 12 + 8) * 64, 20]]);
const EN_EX = [[20], [40], [60], [20, 40]].map((s) => ({ name: s.map((v) => `${v}′`).join(' + '), res: nestBars(EN_PARTS, s.map((v) => v * FT), { kerfMm: 8, trimMm: 0, minRemnantMm: 2 * FT, timeLimitMs: 2000 }) }));

/** 한 본에서 나오는 개수: 마지막 조각 뒤에는 톱질이 없어도 된다 */
const perBar = (stock: number, len: number, kerf: number) => Math.floor((stock + kerf) / (len + kerf) + 1e-9);

function WeightTable({ shape, bar, caption }: { shape: 'hbeam' | 'angle' | 'channel'; bar: number; caption: string }) {
  const items = PRESETS[shape]![0].items;
  const half = Math.ceil(items.length / 2);
  const head = <><th>규격 (mm)</th><th>kg/m</th><th>{bar}m 1본 (kg)</th></>;
  const cells = (i: number) => {
    const p = items[i];
    if (!p) return <><td /><td /><td /></>;
    const w = kgm(shape, p.dims);
    return <><td>{p.label}</td><td>{w.toFixed(w < 10 ? 2 : 1)}</td><td>{(w * bar).toFixed(1)}</td></>;
  };
  return (
    <div className={r.table_wrap}>
      <table className={r.table}>
        <caption>{caption}</caption>
        <thead><tr>{head}{head}</tr></thead>
        <tbody>{Array.from({ length: half }, (_, i) => <tr key={i}>{cells(i)}{cells(i + half)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function CutListReference({ locale }: { locale: string }) {
  return locale === 'ko' ? <Ko /> : <En />;
}

function Ko() {
  const total = KO_PARTS.reduce((n, p) => n + p.lengthMm * p.qty, 0);
  return (
    <section className={r.ref} aria-labelledby="cut-ref">
      <h2 id="cut-ref">형강 소요 본수 계산 방법과 H빔·앵글·찬넬 중량표</h2>

      <h3>1. 한 본에 몇 개 들어가나 — 톱날 두께까지 빼야 맞습니다</h3>
      <p>
        한 본에 들어가는 조건은 <code>부재 길이 합 + 톱날 두께 × (개수 − 1) + 끝단 정리 ≤ 원자재 길이</code>입니다.
        6m 자재에서 1,000mm 부재를 자르면 계산으로는 6개지만, 톱날 3mm가 다섯 번 빠지므로 실제로는 {perBar(6000, 1000, 3)}개만 나옵니다.
        그래서 원자재 길이를 부재 길이로 나누기만 하면 자재가 모자랄 수 있습니다.
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>원자재 1본에서 나오는 개수 (끝단 정리 0). 톱날 0mm 칸은 길이를 나누기만 했을 때입니다.</caption>
          <thead><tr><th>부재 길이</th><th>6m · 톱날 0</th><th>6m · 톱날 3mm</th><th>10m · 톱날 0</th><th>10m · 톱날 3mm</th></tr></thead>
          <tbody>{[500, 750, 1000, 1200, 1500, 2000, 2500].map((len) => (
            <tr key={len}><td>{len.toLocaleString('en-US')}mm</td>{[6000, 10000].flatMap((s) => [0, 3].map((k) => {
              const n = perBar(s, len, k);
              return <td key={`${s}-${k}`} className={k && n < perBar(s, len, 0) ? r.good : undefined}>{n}개</td>;
            }))}</tr>
          ))}</tbody>
        </table>
      </div>

      <h3>2. 원자재 길이에 따라 버리는 양이 달라집니다</h3>
      <p>
        예시: 2,190mm 18개, 1,425mm 36개, 2,070mm 30개, 4,300mm 4개(합계 {(total / 1000).toFixed(2)}m), 톱날 3mm. 같은 부재라도 고른 원자재 길이에 따라 사야 하는 총길이가 다릅니다.
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>이 도구로 계산한 결과. 모두 총길이를 더 줄일 수 없음이 확인된 배치입니다.</caption>
          <thead><tr><th>원자재</th><th>필요 본수</th><th>원자재 총길이</th><th>수율</th></tr></thead>
          <tbody>
            {KO_EX.map(({ name, res }) => <tr key={name}><td>{name}</td><td>{res.stockCounts.length > 1 ? res.stockCounts.map((c) => `${c.stockMm / 1000}m ${c.bars}본`).join(' + ') : `${res.bars}본`}</td><td>{res.stockTotalMm / 1000}m</td><td>{pct(res)}</td></tr>)}
            {KO_ORDER && <tr><td>주문 길이 {KO_ORDER.stockMm / 1000}m</td><td>{KO_ORDER.result.bars}본</td><td>{KO_ORDER.result.stockTotalMm / 1000}m</td><td className={r.good}>{pct(KO_ORDER.result)}</td></tr>}
          </tbody>
        </table>
      </div>
      <p>총길이가 가장 짧다고 항상 가장 싼 것은 아닙니다. 주문 제작은 납기와 최소 수량이 붙고, 긴 자재는 운반비가 오를 수 있으니 수율과 함께 견적을 비교하세요.</p>

      <h3>3. 기성(정척) 길이와 톱날 두께 참고값</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>길이는 국내 철강 유통사 한 곳(스틸아울렛)의 가격표·안내와 세아제강 카탈로그를 2026년 12월에 확인한 것입니다. 거래처마다 다르므로 주문 전에 확인하세요.</caption>
          <thead><tr><th>종류</th><th>많이 파는 길이</th></tr></thead>
          <tbody>
            <tr><td>H빔 (H형강)</td><td>10m 기본, 규격에 따라 6m·8m·12m</td></tr>
            <tr><td>앵글 (ㄱ형강)</td><td>규격에 따라 6m 또는 10m</td></tr>
            <tr><td>찬넬 (ㄷ형강)</td><td>대부분 6m, 일부 10m</td></tr>
            <tr><td>각파이프·강관·평철</td><td>6m</td></tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li><strong>길이 허용차</strong>: 현대제철 핸드북에 실린 KS D 3502 기준으로 형강은 7m 이하가 +40mm / −0mm입니다. 표시 길이보다 짧게 오지는 않으므로, 끝단을 정리하지 않는다면 끝단 정리 칸은 0으로 두어도 됩니다.</li>
        <li><strong>톱날 두께</strong>: 금속용 콜드쏘 날은 제조사 자료에 절단 폭 약 2.5mm로 나옵니다(Makita A-90532). 14인치 고속절단기 숫돌은 두께가 약 2.4~2.8mm이고 흔들림 때문에 실제로는 더 넓게 잘릴 수 있습니다. 기본값은 3mm로 두었습니다.</li>
      </ul>

      <h3>4. H빔(H형강) 중량표</h3>
      <WeightTable shape="hbeam" bar={10} caption="KS D 3502 계열 치수, 필렛 포함, 비중 7.85로 계산한 이론 중량. 현대제철 카탈로그 등 제조사·유통사 표와 0.5% 안에서 맞습니다." />
      <h3>5. 앵글(ㄱ형강) 중량표</h3>
      <WeightTable shape="angle" bar={6} caption="등변 ㄱ형강. 현대제철·한국특강 카탈로그 치수로 계산했습니다." />
      <h3>6. 찬넬(ㄷ형강) 중량표</h3>
      <WeightTable shape="channel" bar={6} caption="ㄷ형강. H × B × 웹 두께 × 플랜지 두께 순서입니다." />
    </section>
  );
}

function En() {
  const total = EN_PARTS.reduce((n, p) => n + p.lengthMm * p.qty, 0) / FT;
  const best = EN_EX.reduce((a, b) => (b.res.stockTotalMm < a.res.stockTotalMm ? b : a));
  return (
    <section className={r.ref} aria-labelledby="cut-ref">
      <h2 id="cut-ref">How many pieces per bar: kerf, stock lengths and a worked example</h2>

      <h3>1. Pieces per bar, with saw kerf</h3>
      <p>
        A set of parts fits on a bar when <code>sum of lengths + kerf × (pieces − 1) + end trim ≤ stock length</code>.
        Dividing 20 ft by 4 ft gives five pieces, but four cuts at 1/8″ use up half an inch, so you really get {perBar(20 * FT, 4 * FT, 8)}. That missing piece is why hand counts come up one bar short.
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>Full-length pieces from one bar, no end trim. Highlighted cells lose a piece to kerf.</caption>
          <thead><tr><th>Part length</th><th>20′ no kerf</th><th>20′ with 1/8″ kerf</th><th>40′ no kerf</th><th>40′ with 1/8″ kerf</th></tr></thead>
          <tbody>{[18, 24, 30, 36, 48, 60, 96].map((inch) => (
            <tr key={inch}><td>{inch % 12 ? `${Math.floor(inch / 12)}′ ${inch % 12}″` : `${inch / 12}′`}</td>{[20, 40].flatMap((s) => [0, 8].map((k) => {
              const n = perBar(s * FT, inch * 64, k);
              return <td key={`${s}-${k}`} className={k && n < perBar(s * FT, inch * 64, 0) ? r.good : undefined}>{n}</td>;
            }))}</tr>
          ))}</tbody>
        </table>
      </div>

      <h3>2. Example: the same parts from 20, 40 and 60 ft stock</h3>
      <p>
        Parts: 8 pieces at 12′ 6″, 14 at 7′ 3 1/2″ and 20 at 4′ 8″, or {total.toFixed(1)} ft in total, cut with a 1/8″ kerf. In W8x31, which weighs 31 lb per foot, the best option below saves {((Math.max(...EN_EX.map((x) => x.res.stockTotalMm)) - best.res.stockTotalMm) / FT * 31).toLocaleString('en-US')} lb of steel over the worst one.
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>Calculated with this tool. Every row is proven optimal for the stock lengths shown.</caption>
          <thead><tr><th>Stock allowed</th><th>Bars to buy</th><th>Total stock</th><th>Yield</th></tr></thead>
          <tbody>{EN_EX.map(({ name, res }) => (
            <tr key={name}><td>{name}</td><td>{res.stockCounts.map((c) => `${c.bars} × ${c.stockMm / FT}′`).join(' + ')}</td><td>{(res.stockTotalMm / FT).toLocaleString('en-US')} ft</td><td className={res === best.res ? r.good : undefined}>{pct(res)}</td></tr>
          ))}</tbody>
        </table>
      </div>

      <h3>3. Common US stock lengths</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>From the published stock lists of Frederick Steel and A&amp;M Supply, checked December 2026. Availability varies by supplier and size.</caption>
          <thead><tr><th>Product</th><th>Typical stock lengths</th></tr></thead>
          <tbody>
            <tr><td>Wide flange (W) beams</td><td>40′ and 50′ in stock; 20′ to 60′ in 5′ steps</td></tr>
            <tr><td>Angle</td><td>20′ and 40′</td></tr>
            <tr><td>Channel</td><td>20′ to 40′; bar-size channel 20′</td></tr>
            <tr><td>HSS (square and rectangular tube)</td><td>20′, 24′, 40′ and 48′</td></tr>
            <tr><td>Steel pipe</td><td>21′ and 42′</td></tr>
            <tr><td>Hot-rolled round and flat bar</td><td>20′</td></tr>
            <tr><td>Cold-drawn round bar</td><td>12′ (random lengths)</td></tr>
          </tbody>
        </table>
      </div>

      <h3>4. Kerf by saw type</h3>
      <ul>
        <li><strong>Metal-cutting cold saw:</strong> about 0.098″ (2.5 mm). Makita lists that kerf for its 12″ carbide blade, A-90532.</li>
        <li><strong>14″ abrasive chop saw:</strong> wheels are 3/32″ to 7/64″ thick. The cut can be wider than the wheel, which is why the tool starts at 1/8″.</li>
        <li><strong>Band saw:</strong> blades run from 0.035″ to 0.063″ thick in the Starrett catalog. The tooth set makes the kerf wider than the blade, so measure a test cut.</li>
      </ul>

      <h3>5. How weights are worked out</h3>
      <p>
        For W, S, HP, C and MC shapes, the last number in the name is the weight per foot, so a W8x31 weighs 31 lb/ft and a 40 ft length weighs 1,240 lb. Everything else is weighed from its dimensions at 0.2836 lb per cubic inch for carbon steel.
        Angles typed by size alone leave out the root fillet, so they can come out slightly lighter than the AISC table. To match the table exactly, choose “By name” and type the listed weight.
      </p>
    </section>
  );
}
