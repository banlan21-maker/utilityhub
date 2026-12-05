// 반려동물 칼로리 — 체중별 하루 권장 칼로리 기준표 (서버에서 그림).
// 계수는 화면 계산(PetCalorieClient)과 같다: 개 중성화 1.6·미중성화 1.8·감량 1.0·4개월 미만 3.0,
// 고양이 중성화 1.2·미중성화 1.4·감량 0.8·새끼 2.5. RER = 70 × 체중(kg)^0.75.
import s from '@/app/components/ToolReference.module.css';

const rer = (kg: number) => 70 * Math.pow(kg, 0.75);
const DOG_KG = [2, 3, 5, 7, 10, 15, 20, 25, 30, 40];
const CAT_KG = [2, 3, 4, 5, 6, 7];
const DOG = [1.6, 1.8, 1.0, 3.0];
const CAT = [1.2, 1.4, 0.8, 2.5];
const r = (n: number) => Math.round(n).toLocaleString('en-US');

export default function PetReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const ex = { kg: 10, f: 1.6, kcal100: 380 };
  const exKcal = rer(ex.kg) * ex.f;
  return (
    <section className={s.ref} aria-labelledby="pet-ref">
      <h2 id="pet-ref">{ko ? '체중별 하루 권장 칼로리 기준표' : 'Daily calorie chart by body weight'}</h2>
      <p>
        {ko
          ? <>먼저 쉬고 있을 때 쓰는 기초 에너지 <code>RER = 70 × 체중(kg)^0.75</code>를 구하고, 나이·중성화·체중 관리 목표에 맞는 계수를 곱해 하루 필요 칼로리(MER)를 냅니다. 체중이 두 배가 돼도 칼로리는 두 배가 아니라 약 1.7배만 늘어나는 것이 이 식의 특징입니다(0.75제곱). 예를 들어 중성화한 10kg 성견은 RER {r(rer(ex.kg))}kcal × 1.6 = 하루 약 {r(exKcal)}kcal이고, 100g당 {ex.kcal100}kcal인 사료라면 하루 약 {r((exKcal / ex.kcal100) * 100)}g입니다.</>
          : <>Start with the resting energy requirement, <code>RER = 70 × body weight (kg)^0.75</code>, then multiply by a factor for age, neuter status and weight goal to get the daily maintenance energy (MER). Because of the 0.75 power, a dog twice as heavy needs only about 1.7 times the calories. A neutered 22 lb (10 kg) adult dog needs RER {r(rer(ex.kg))} kcal × 1.6 ≈ {r(exKcal)} kcal a day — about {r((exKcal / ex.kcal100) * 100)} g of a food with {ex.kcal100} kcal per 100 g.</>}
      </p>

      <h3>{ko ? '개 (하루 kcal)' : 'Dogs (kcal per day)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '계수: 중성화 성견 1.6, 미중성화 성견 1.8, 체중 감량 1.0(목표 체중으로 계산), 4개월 미만 강아지 3.0. 활동량이 많으면 더하고 적으면 줄입니다.' : 'Factors: neutered adult 1.6, intact adult 1.8, weight loss 1.0 (use target weight), puppy under 4 months 3.0. Adjust up for very active dogs and down for inactive ones.'}</caption>
          <thead><tr><th>{ko ? '체중' : 'Weight'}</th><th>RER</th><th>{ko ? '중성화' : 'Neutered'}</th><th>{ko ? '미중성화' : 'Intact'}</th><th>{ko ? '감량' : 'Weight loss'}</th><th>{ko ? '강아지' : 'Puppy'}</th></tr></thead>
          <tbody>{DOG_KG.map(kg => <tr key={kg}><td>{ko ? `${kg}kg` : `${kg} kg (${Math.round(kg * 2.2046)} lb)`}</td><td>{r(rer(kg))}</td>{DOG.map(f => <td key={f}>{r(rer(kg) * f)}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '고양이 (하루 kcal)' : 'Cats (kcal per day)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '계수: 중성화 성묘 1.2, 미중성화 성묘 1.4, 체중 감량 0.8(목표 체중으로 계산), 새끼 고양이 2.5.' : 'Factors: neutered adult 1.2, intact adult 1.4, weight loss 0.8 (use target weight), kitten 2.5.'}</caption>
          <thead><tr><th>{ko ? '체중' : 'Weight'}</th><th>RER</th><th>{ko ? '중성화' : 'Neutered'}</th><th>{ko ? '미중성화' : 'Intact'}</th><th>{ko ? '감량' : 'Weight loss'}</th><th>{ko ? '새끼' : 'Kitten'}</th></tr></thead>
          <tbody>{CAT_KG.map(kg => <tr key={kg}><td>{ko ? `${kg}kg` : `${kg} kg (${(kg * 2.2046).toFixed(1)} lb)`}</td><td>{r(rer(kg))}</td>{CAT.map(f => <td key={f}>{r(rer(kg) * f)}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '표를 쓸 때 알아 둘 것' : 'Using the chart'}</h3>
      <ul>
        {(ko ? [
          '사료 봉지의 "대사 에너지(kcal/kg)"를 100g 단위로 바꿔 나누면 하루 급여량(g)이 나옵니다. 같은 브랜드라도 제품마다 열량이 20% 넘게 차이 나는 일이 흔합니다.',
          '간식은 하루 칼로리의 10% 이내로 잡고, 간식을 준 만큼 사료를 줄입니다. 위 표의 숫자는 간식까지 포함한 하루 총량입니다.',
          '살을 빼야 하는 아이는 지금 체중이 아니라 수의사와 정한 목표 체중으로 계산합니다. 지금 체중으로 감량 계수를 쓰면 너무 많이 먹게 됩니다.',
          '계수는 출발점입니다. 2~4주마다 체중과 체형(갈비뼈가 살짝 만져지는지)을 확인해 10% 안팎으로 조정하세요. 질병·임신·수유 중이면 수의사와 상의하세요.',
        ] : [
          'Divide by the metabolisable energy on the bag, converted to kcal per 100 g, to get grams per day. Foods from the same brand often differ by more than 20 % in calories.',
          'Keep treats within 10 % of the daily calories and cut the main food by the same amount. The numbers above are the total for the whole day, treats included.',
          'For weight loss, use the target weight agreed with your vet, not the current weight; using the loss factor on the current weight overfeeds.',
          'Factors are a starting point. Check weight and body shape (ribs easy to feel under a thin layer) every 2–4 weeks and adjust by about 10 %. Ask a vet for illness, pregnancy or nursing.',
        ]).map(t => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
