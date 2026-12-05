// 도장 계산기 본문 — 공식 풀이와 기준표 2개 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 표 숫자는 화면과 같은 src/lib/paintCalc.ts 로 계산한다.
import { dewPoint, wftForDft, theoreticalRate, cToF, fToC, UNIT } from '@/lib/paintCalc';
import s from './paint-calc.module.css';

const KO_TEMPS = [0, 5, 10, 15, 20, 25, 30, 35];
const EN_TEMPS_F = [35, 45, 55, 65, 75, 85, 95];
const RHS = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
const SOLIDS = [40, 50, 60, 65, 70, 80, 100];
const KO_DFTS = [50, 75, 100, 125, 150, 200, 250];
const EN_DFTS_MIL = [2, 3, 4, 5, 6, 8, 10];

export default function PaintReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
  const ex = { t: 20, rh: 60 };
  const exDp = dewPoint(ex.t, ex.rh);

  return (
    <section className={s.ref} aria-labelledby="paint-ref">
      {ko ? (
        <>
          <h2 id="paint-ref">도장 계산 공식과 기준표</h2>

          <h3>1. 이슬점 도장 판정 — 왜 표면온도가 중요한가</h3>
          <p>
            강판 표면 온도가 이슬점까지 내려가면 눈에 보이지 않는 얇은 물막이 생기고, 그 위에 칠한 도료는 부착력이 떨어지거나 들뜨고 녹이 번집니다.
            그래서 도장 시방서는 대부분 <code>표면온도 ≥ 이슬점 + 3℃</code>, <code>상대습도 ≤ 85%</code>를 요구합니다(ISO 8502-4, 업계 관행).
            이슬점은 Magnus 근사식 <code>γ = ln(RH/100) + 17.62·T/(243.12+T)</code>, <code>이슬점 = 243.12·γ/(17.62−γ)</code>로 계산합니다.
            예를 들어 기온 {ex.t}℃·습도 {ex.rh}%면 이슬점은 {f1(exDp)}℃이고, 강판 표면이 {f1(exDp + 3)}℃ 이상이어야 칠할 수 있습니다.
          </p>
          <ul>
            <li>기온이 아니라 <strong>강판 표면온도</strong>를 잽니다. 철판은 밤사이 열을 잃어 이른 아침에는 기온보다 2~5℃ 낮은 일이 흔합니다.</li>
            <li>그늘면·바닥 쪽·블록 안쪽처럼 가장 차가운 곳을 기준으로 잽니다. 해가 비치는 면만 재면 판정이 후해집니다.</li>
            <li>블라스팅 직후에도 같은 기준을 봅니다. 결로가 생기면 표면이 다시 녹슬어(플래시 러스트) 재처리가 필요합니다.</li>
            <li>기준에 겨우 맞는 날(차이 3~5℃)은 해가 지거나 비가 오기 전에 조건이 바로 바뀌니, 측정 간격을 줄이고 기록을 남깁니다.</li>
          </ul>

          <h3>기온·상대습도별 이슬점 (℃)</h3>
          <div className={s.table_wrap}>
            <table className={s.table}>
              <caption>Magnus 근사식(a = 17.62, b = 243.12)으로 계산. 강판 표면이 이 값보다 3℃ 이상 높아야 도장할 수 있습니다.</caption>
              <thead><tr><th>기온 \ 습도</th>{RHS.map(h => <th key={h}>{h}%</th>)}</tr></thead>
              <tbody>{KO_TEMPS.map(t => <tr key={t}><td>{t}℃</td>{RHS.map(h => <td key={h}>{f1(dewPoint(t, h))}</td>)}</tr>)}</tbody>
            </table>
          </div>

          <h3>2. 도막 두께 — WFT와 DFT 환산</h3>
          <p>
            시방서의 도막 두께는 마른 뒤 두께(DFT)지만, 칠하는 사람이 현장에서 바로 잴 수 있는 것은 젖은 두께(WFT)입니다.
            도료에서 용제가 날아가고 고형분만 남으므로 <code>WFT = DFT × (100 + 희석률) ÷ 부피 고형분</code>입니다.
            부피 고형분 65% 도료로 DFT 100µm를 내려면 습막 게이지로 약 {Math.round(wftForDft(100, 65))}µm를 맞추고, 시너를 20% 넣었다면 {Math.round(wftForDft(100, 65, 20))}µm까지 올려야 합니다.
            고형분은 무게 고형분이 아니라 <strong>부피 고형분(Volume Solids)</strong>을 써야 합니다. 데이터시트에 둘 다 적힌 경우가 많아 헷갈리기 쉽습니다.
          </p>

          <h3>목표 DFT별 필요한 WFT (µm, 희석 없음)</h3>
          <div className={s.table_wrap}>
            <table className={s.table}>
              <caption>WFT = DFT × 100 ÷ 부피 고형분. 희석하면 그만큼 더 두껍게 칠해야 합니다.</caption>
              <thead><tr><th>고형분 \ DFT</th>{KO_DFTS.map(d => <th key={d}>{d}</th>)}</tr></thead>
              <tbody>{SOLIDS.map(v => <tr key={v}><td>{v}%</td>{KO_DFTS.map(d => <td key={d}>{Math.round(wftForDft(d, v))}</td>)}</tr>)}</tbody>
            </table>
          </div>

          <h3>3. 도료 소요량 — 이론 도포율과 실제 도포율</h3>
          <p>
            도료 1L가 마른 두께 1µm로 덮는 넓이는 1,000㎡이므로 <code>이론 도포율(㎡/L) = 10 × 부피 고형분(%) ÷ DFT(µm)</code>입니다.
            고형분 63%·DFT 75µm면 {f1(theoreticalRate(63, 75))}㎡/L입니다. 실제로는 스프레이 비산, 통·호스에 남는 양, 거친 표면이 더 먹는 양이 있어
            <code>실제 도포율 = 이론 × (1 − 손실률)</code>로 줄여 잡습니다. 도료사 Resene는 실제 도포율을 이론값의 붓·롤러 90%, 실내 스프레이 80%, 실외 스프레이 70%로 안내합니다.
            예: 면적 500㎡, 고형분 50%, DFT 100µm, 손실 30%면 실제 3.5㎡/L → 142.9L → 18L 8통(잔량 1.1L).
          </p>
          <ul>
            <li>형강은 모서리·플랜지 끝·볼트가 많아 같은 면적의 철판보다 손실이 큽니다. 실적이 없다면 손실률을 5~10%p 더해 보세요.</li>
            <li>통 수는 항상 올림합니다. 하도·중도·상도는 도료가 달라 줄마다 따로 계산합니다.</li>
            <li>스트라이프 코팅(모서리·용접선 붓 덧칠)은 면적 계산에 잡히지 않으니 별도로 여유를 둡니다.</li>
          </ul>

          <h3>4. 2액형 혼합비와 가사시간</h3>
          <p>
            에폭시·우레탄 같은 2액형 도료는 주제와 경화제를 정해진 비율로 섞어야 굳습니다. <code>성분량 = 총량 × (성분 비율 ÷ 비율 합)</code>이므로
            무게비 4:1로 10kg을 만들면 주제 8.0kg, 경화제 2.0kg입니다. 데이터시트 비율이 <strong>무게비인지 부피비인지</strong> 먼저 확인하고,
            기준과 다른 도구(무게비인데 계량컵)로 잰다면 성분별 비중으로 바꿔야 합니다(<code>무게 = 부피 × 비중</code>).
            섞은 뒤 쓸 수 있는 가사시간(Pot Life)은 온도가 높을수록 짧아지므로, 한 번에 쓸 만큼만 소분해 섞는 것이 손실을 줄이는 방법입니다.
          </p>

          <h3>5. 재도장 간격</h3>
          <p>
            다음 코팅은 아래층이 충분히 마른 뒤(최소 간격)에, 너무 굳어 부착이 나빠지기 전(최대 간격)에 해야 합니다. 간격은 제품과 온도에 따라 크게 달라서
            이 계산기는 기본값을 주지 않고 데이터시트 값을 넣게 합니다. 최대 간격을 넘기면 데이터시트가 정한 표면 처리(샌딩·세척 등)를 한 뒤 칠합니다.
          </p>
        </>
      ) : (
        <>
          <h2 id="paint-ref">Coating formulas and reference tables</h2>

          <h3>1. Dew point check — why the surface temperature matters</h3>
          <p>
            When steel cools to the dew point, a thin film of moisture forms that you cannot see, and paint over it loses adhesion, blisters or lets rust creep under it.
            Most coating specifications therefore require <code>surface ≥ dew point + 5 ℉ (3 ℃)</code> and <code>relative humidity ≤ 85 %</code> (ISO 8502-4 and common practice such as SSPC-PA 1).
            The dew point comes from the Magnus formula <code>γ = ln(RH/100) + 17.62·T/(243.12+T)</code>, <code>Td = 243.12·γ/(17.62−γ)</code> with T in ℃.
            At {f1(cToF(ex.t))} ℉ and {ex.rh} % RH the dew point is {f1(cToF(exDp))} ℉, so the steel must be at least {f1(cToF(exDp) + 5)} ℉ before you paint.
          </p>
          <ul>
            <li>Measure the <strong>steel</strong>, not the air. Steel loses heat overnight and is often 4–9 ℉ colder than the air early in the morning.</li>
            <li>Take readings on the coldest areas — shaded faces, the underside and inside of boxed sections — not just the sunny side.</li>
            <li>The same limits apply after blasting. Condensation brings back flash rust and means re-blasting.</li>
            <li>On marginal days (5–9 ℉ of spread), conditions change fast near sunset or before rain, so measure more often and keep a log.</li>
          </ul>

          <h3>Dew point by air temperature and relative humidity (℉)</h3>
          <div className={s.table_wrap}>
            <table className={s.table}>
              <caption>Magnus formula (a = 17.62, b = 243.12). The steel should be at least 5 ℉ above these values.</caption>
              <thead><tr><th>Air \ RH</th>{RHS.map(h => <th key={h}>{h}%</th>)}</tr></thead>
              <tbody>{EN_TEMPS_F.map(t => <tr key={t}><td>{t}℉</td>{RHS.map(h => <td key={h}>{Math.round(cToF(dewPoint(fToC(t), h)))}</td>)}</tr>)}</tbody>
            </table>
          </div>

          <h3>2. Film thickness — converting WFT and DFT</h3>
          <p>
            Specifications call for dry film thickness (DFT), but the painter can only check wet film thickness (WFT) while spraying. Solvent evaporates and only the solids stay,
            so <code>WFT = DFT × (100 + thinner %) ÷ volume solids %</code>. With 65 % volume solids, 4 mil DFT needs about {f1(wftForDft(4, 65))} mil wet;
            with 20 % thinner that rises to {f1(wftForDft(4, 65, 20))} mil. Use <strong>volume solids</strong>, not weight solids — data sheets often list both.
          </p>

          <h3>Wet film needed for each target DFT (mil, no thinner)</h3>
          <div className={s.table_wrap}>
            <table className={s.table}>
              <caption>WFT = DFT × 100 ÷ volume solids. Thinning means applying thicker for the same DFT.</caption>
              <thead><tr><th>Solids \ DFT</th>{EN_DFTS_MIL.map(d => <th key={d}>{d}</th>)}</tr></thead>
              <tbody>{SOLIDS.map(v => <tr key={v}><td>{v}%</td>{EN_DFTS_MIL.map(d => <td key={d}>{f1(wftForDft(d, v))}</td>)}</tr>)}</tbody>
            </table>
          </div>

          <h3>3. Coverage — theoretical and practical spreading rate</h3>
          <p>
            One US gallon spread at 1 mil dry covers 1,604 ft² when the paint is 100 % solids, so <code>theoretical coverage (ft²/gal) = 1604 × volume solids ÷ DFT (mil)</code>
            (metric: <code>m²/L = 10 × VS % ÷ DFT µm</code>). At 63 % solids and 3 mil that is {Math.round((theoreticalRate(63, 3 * UNIT.umPerMil) * UNIT.ft2PerM2) / UNIT.galPerL)} ft²/gal.
            Real jobs lose paint to overspray, what stays in the pail and hose, and rough surfaces, so <code>practical = theoretical × (1 − loss)</code>. Resene puts practical coverage at
            90 % of theoretical for brush and roller, 80 % for interior spray and 70 % for exterior spray.
          </p>
          <ul>
            <li>Structural steel loses more than flat plate because of edges, flange tips and bolts. Without your own records, add 5–10 points to the loss.</li>
            <li>Always round cans up, and work out primer, intermediate and topcoat on separate lines.</li>
            <li>Stripe coats on edges and welds are not in the area figure, so allow extra for them.</li>
          </ul>

          <h3>4. Two-part mixing ratio and pot life</h3>
          <p>
            Epoxy and polyurethane coatings cure only when base and hardener are mixed in the right ratio. <code>Component = total × (its parts ÷ sum of parts)</code>, so 10 lb at 4:1 by weight is
            8.0 lb base and 2.0 lb hardener. Check whether the data sheet ratio is <strong>by weight or by volume</strong>; if you measure the other way, convert with each component’s specific gravity
            (<code>weight = volume × SG</code>). Pot life gets shorter as it gets warmer, so mix only what you can use.
          </p>

          <h3>5. Recoat interval</h3>
          <p>
            The next coat goes on after the minimum interval, once the coat below has dried enough, and before the maximum interval, after which adhesion suffers. Intervals vary widely with
            product and temperature, so this calculator uses the data sheet values you enter. Past the maximum, prepare the surface (sanding, cleaning) as the data sheet requires.
          </p>
        </>
      )}
    </section>
  );
}
