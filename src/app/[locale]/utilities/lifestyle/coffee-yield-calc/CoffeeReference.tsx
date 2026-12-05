// 커피 브루잉 — 물 양·추출 수율 기준표 (서버에서 그림).
// 수율 = 음료 무게 × TDS ÷ 원두량 (화면 계산과 같음). 핸드드립 표는 원두 1g이 물 2g을 머금는다고 가정해
// 음료 무게 = 물 − 2 × 원두로 잡는다.
import s from '@/app/components/ToolReference.module.css';

const DOSES = [12, 15, 18, 20, 22, 25, 30];
const RATIOS = [15, 16, 17, 18];
const DRIP_TDS = [1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45];
const ESP_RATIOS = [1.5, 2, 2.5, 3];
const ESP_TDS = [8, 9, 10, 11, 12];
const ABSORB = 2;
const inGold = (ey: number) => ey >= 18 && ey <= 22;

export default function CoffeeReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const f1 = (n: number) => n.toFixed(1);
  return (
    <section className={s.ref} aria-labelledby="coffee-ref">
      <h2 id="coffee-ref">{ko ? '브루잉 비율·추출 수율 기준표' : 'Brew ratio and extraction yield charts'}</h2>
      <p>
        {ko
          ? <>SCA(스페셜티커피협회) 골든컵 기준은 추출 수율 <code>18~22%</code>, 핸드드립 농도(TDS) <code>1.15~1.35%</code>, 물 1L에 원두 약 55g(약 1:18)입니다. 수율은 <code>음료 무게 × TDS ÷ 원두량</code>이므로 원두 18g으로 음료 250g을 내렸고 TDS가 1.35%면 250 × 1.35 ÷ 18 = {f1((250 * 1.35) / 18)}%입니다. 수율이 18% 아래면 신맛·밍밍함(과소 추출), 22%를 넘으면 쓴맛·떫은맛(과다 추출)이 나기 쉽습니다.</>
          : <>The SCA Golden Cup targets an extraction yield of <code>18–22 %</code>, filter strength (TDS) of <code>1.15–1.35 %</code> and about 55 g of coffee per litre of water (roughly 1:18). Yield is <code>beverage weight × TDS ÷ dose</code>, so 250 g of coffee at 1.35 % TDS from an 18 g dose is 250 × 1.35 ÷ 18 = {f1((250 * 1.35) / 18)} %. Below 18 % a cup tends to taste sour and thin (under-extracted); above 22 % it turns bitter and astringent (over-extracted).</>}
      </p>

      <h3>{ko ? '원두량별 물 양 (g)' : 'Water for each dose (g)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '물 양 = 원두량 × 비율. 1:15~1:16은 진하게, 1:17~1:18은 깔끔하게 마시는 범위입니다.' : 'Water = dose × ratio. 1:15–1:16 brews stronger, 1:17–1:18 cleaner and lighter.'}</caption>
          <thead><tr><th>{ko ? '원두' : 'Dose'}</th>{RATIOS.map(r => <th key={r}>1:{r}</th>)}</tr></thead>
          <tbody>{DOSES.map(d => <tr key={d}><td>{d}g</td>{RATIOS.map(r => <td key={r}>{d * r}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '핸드드립 예상 추출 수율 (%)' : 'Expected filter extraction yield (%)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? `원두 1g이 물 약 ${ABSORB}g을 머금는다고 보고 음료 무게 = 물 − ${ABSORB} × 원두로 계산했습니다. 초록 칸이 골든컵 수율(18~22%)입니다. 실제 음료 무게를 저울로 재면 더 정확합니다.` : `Assumes the grounds hold about ${ABSORB} g of water per gram, so beverage = water − ${ABSORB} × dose. Green cells fall in the 18–22 % Golden Cup range. Weighing the actual beverage is more accurate.`}</caption>
          <thead><tr><th>TDS \ {ko ? '비율' : 'ratio'}</th>{RATIOS.map(r => <th key={r}>1:{r}</th>)}</tr></thead>
          <tbody>{DRIP_TDS.map(t => <tr key={t}><td>{t.toFixed(2)}%</td>{RATIOS.map(r => { const ey = (r - ABSORB) * t; return <td key={r} className={inGold(ey) ? s.good : s.weak}>{f1(ey)}</td>; })}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '에스프레소 추출 수율 (%)' : 'Espresso extraction yield (%)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '에스프레소는 잔에 받은 음료 무게를 바로 재므로 수율 = (음료 ÷ 원두) × TDS입니다. 1:1.5 리스트레토, 1:2 노르말레, 1:2.5~1:3 룽고에 가깝습니다.' : 'For espresso the beverage is weighed in the cup, so yield = (beverage ÷ dose) × TDS. Around 1:1.5 is ristretto, 1:2 normale, 1:2.5–1:3 lungo.'}</caption>
          <thead><tr><th>TDS \ {ko ? '비율' : 'ratio'}</th>{ESP_RATIOS.map(r => <th key={r}>1:{r}</th>)}</tr></thead>
          <tbody>{ESP_TDS.map(t => <tr key={t}><td>{t}%</td>{ESP_RATIOS.map(r => { const ey = r * t; return <td key={r} className={inGold(ey) ? s.good : s.weak}>{f1(ey)}</td>; })}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '맛이 이상할 때 하나씩 바꾸기' : 'Fixing a cup one change at a time'}</h3>
      <ul>
        {(ko ? [
          '시고 밍밍하다(수율 낮음): 분쇄를 한 단계 곱게 하거나, 물을 조금 더 뜨겁게(SCA 권장 약 93℃ 안팎), 추출 시간을 15~20초 늘립니다.',
          '쓰고 떫다(수율 높음): 분쇄를 굵게 하거나 비율을 1:15 쪽으로 진하게 하고, 마지막 물줄기를 일찍 끊습니다.',
          '진하기만 문제라면 수율은 그대로 두고 비율만 바꿉니다. 수율이 골든컵 안인데 너무 진하면 1:17~1:18로, 묽으면 1:15~1:16으로 옮깁니다.',
          '한 번에 한 가지만 바꾸고 같은 저울·같은 물로 비교해야 무엇이 효과였는지 알 수 있습니다.',
        ] : [
          'Sour and thin (low yield): grind one step finer, use hotter water (the SCA suggests about 200 ℉ / 93 ℃) or extend the brew by 15–20 seconds.',
          'Bitter and dry (high yield): grind coarser, move toward a stronger 1:15 ratio, or cut the last pour short.',
          'If only the strength is off, keep the yield and change the ratio: too strong inside the Golden Cup yield means 1:17–1:18, too weak means 1:15–1:16.',
          'Change one thing at a time with the same scale and water so you know which change made the difference.',
        ]).map(t => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
