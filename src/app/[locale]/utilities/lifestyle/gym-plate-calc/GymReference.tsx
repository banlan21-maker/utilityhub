// 1RM·바벨 원판 계산기 본문 — 공식 비교와 기준표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 숫자는 화면과 같은 계산(oneRepMax)으로 만든다.
import { DEFAULT_STOCK, FORMULAS, PERCENT_ROWS, convert, makeLoader, oneRepMax, round1, type Unit } from '@/lib/oneRepMax';
import r from '@/app/components/ToolReference.module.css';

const REPS = [2, 3, 5, 8, 10, 12, 15];
const TOTALS: Record<Unit, number[]> = {
  kg: [40, 50, 60, 70, 80, 90, 100, 110, 120, 140, 160, 180, 200],
  lb: [95, 115, 135, 155, 185, 205, 225, 275, 315, 365, 405, 495],
};
const LOADER = { kg: makeLoader('kg', 20, DEFAULT_STOCK.kg), lb: makeLoader('lb', 45, DEFAULT_STOCK.lb) };

export default function GymReference({ locale }: { locale: string }) {
  const isKo = locale === 'ko';
  const unit: Unit = isKo ? 'kg' : 'lb';
  const other: Unit = isKo ? 'lb' : 'kg';
  const base = isKo ? 100 : 225;
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const spreadOf = (id: (typeof FORMULAS)[number]['id'], reps: number) => round1(oneRepMax(id, base, reps));

  return (
    <section className={r.ref}>
      <h2>{L('1RM 계산식 4개 비교표', '1RM formulas compared')}</h2>
      <p>{L(
        `${base}kg을 여러 번 들었을 때 계산식마다 1RM이 얼마나 다른지 보여 주는 표입니다. w는 든 무게, r은 반복 횟수입니다. 10회에서는 Epley와 Brzycki가 똑같이 ${spreadOf('epley', 10)}kg이지만, 15회가 되면 가장 낮은 식과 가장 높은 식이 ${round1(spreadOf('brzycki', 15) - spreadOf('lombardi', 15))}kg이나 벌어집니다.`,
        `Estimated 1RM after lifting ${base} lb for different reps, where w is the weight and r is the reps. At 10 reps Epley and Brzycki agree exactly (${spreadOf('epley', 10)} lb), but by 15 reps the lowest and highest formulas are ${round1(spreadOf('brzycki', 15) - spreadOf('lombardi', 15))} lb apart.`)}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{L('단위 kg. 1회를 들었다면 식을 쓰지 않고 그 무게를 1RM으로 봅니다.', 'Values in lb. A single rep is taken as the 1RM itself, with no formula.')}</caption>
          <thead><tr><th>{L('계산식', 'Formula')}</th><th>{L('식', 'Equation')}</th>{REPS.map((n) => <th key={n}>{L(`${n}회`, `${n} reps`)}</th>)}</tr></thead>
          <tbody>{FORMULAS.map((f) => (
            <tr key={f.id}><td>{f.name}</td><td>{f.expr}</td>{REPS.map((n) => <td key={n}>{spreadOf(f.id, n)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <p>{L(
        '남성 220명의 벤치프레스를 조사한 연구(Mayhew 외, 1995)에서는 10회 이하를 든 경우 Brzycki 식이 가장 정확했고, 다른 식들은 실제보다 높거나 낮게 나오는 경향이 있었습니다. 70명을 조사한 다른 연구(Reynolds 외, 2006)는 5회 기록으로 추정할 때 가장 정확했고, 직선형 계산식에는 10회 이하 기록만 쓰라고 했습니다.',
        'In a study of 220 men on the bench press (Mayhew et al., 1995), Brzycki was the most accurate for sets of 10 or fewer, while several other equations ran high or low. A second study of 70 adults (Reynolds et al., 2006) found that a 5-rep max predicted best, and advised using no more than 10 reps with linear equations.')}</p>

      <h2>{L('1RM 퍼센트와 반복 횟수표', '% of 1RM and reps chart')}</h2>
      <p>{L(
        `강도별로 최대 몇 회를 들 수 있는지 나타낸 기준표입니다. 오른쪽은 1RM이 ${base}kg일 때와 ${base * 1.5}kg일 때의 무게입니다.`,
        `How many reps most people can do at each percentage, with example weights for a ${base} lb and a ${base + 90} lb max.`)}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{L('횟수: 미국체력관리학회(NSCA) 교재 표(Nuzzo 외, 2024 논문에 실린 값). 65%보다 가벼우면 15회를 넘습니다.', 'Reps from the NSCA textbook table, as reprinted in Nuzzo et al. (2024). Below 65%, expect more than 15.')}</caption>
          <thead><tr><th>{L('강도', '% of 1RM')}</th><th>{L('최대 횟수', 'Max reps')}</th><th>1RM {base}{unit}</th><th>1RM {isKo ? 150 : 315}{unit}</th></tr></thead>
          <tbody>{PERCENT_ROWS.map((p) => (
            <tr key={p.pct}><td>{p.pct}%</td><td>{p.reps ?? L('15회 이상', '15+')}</td><td>{round1((base * p.pct) / 100)}</td><td>{round1(((isKo ? 150 : 315) * p.pct) / 100)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p>{L(
        '이 표는 평균이라 종목과 사람에 따라 다릅니다. 연구 269개, 약 7,000명의 자료를 모은 분석(Nuzzo 외, 2024)에서는 1RM의 80%로 벤치프레스를 평균 8.8회, 레그프레스를 평균 13.1회 했습니다. 70%에서는 각각 14.1회와 19.0회였습니다. 다리 운동은 표보다 더 많이 들 수 있다고 보면 됩니다.',
        'These are averages, and the exercise matters. A 2024 analysis of 269 studies and about 7,000 people (Nuzzo et al.) found that at 80% of 1RM people averaged 8.8 reps on the bench press but 13.1 on the leg press. At 70% it was 14.1 and 19.0. Expect more reps than the chart shows on leg work.')}</p>
      <h3>{L('목적별로 어느 강도를 쓰나요?', 'Which percentage for which goal?')}</h3>
      <ul>
        <li>{L('근력: 1RM의 80% 이상, 한 번에 2~3세트, 주 2회 이상', 'Strength: 80% of 1RM or more, 2–3 sets per session, at least twice a week')}</li>
        <li>{L('근육 키우기: 무게는 30%부터 100%까지 큰 차이가 없었고, 근육 부위마다 주 10세트 이상 하는 것이 더 중요', 'Muscle growth: loads from 30% to 100% worked similarly; doing 10 or more sets per muscle a week mattered more')}</li>
        <li>{L('순발력(파워): 30~70%를 빠르게, 횟수 × 세트는 24 이하', 'Power: 30–70% moved fast, with reps × sets kept to 24 or fewer')}</li>
      </ul>
      <p>{L('미국스포츠의학회(ACSM)가 2026년에 새로 낸 권고(Currier 외, 2026)를 정리한 것으로, 건강한 성인 기준입니다.', 'Summarized from the 2026 American College of Sports Medicine position stand (Currier et al.), written for healthy adults.')}</p>

      <h2>{L('자주 쓰는 무게별 원판 조합표 (20kg 바)', 'Plate loading chart (45 lb bar)')}</h2>
      <p>{L('바 무게를 포함한 총 무게와 한쪽에 끼울 원판입니다. 반대쪽에도 똑같이 끼웁니다. 원판 수가 가장 적은 조합입니다.', 'Total weight including the bar, and what goes on each side. Load the other side the same way. These use the fewest plates.')}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{L('총 무게', 'Total')}</th><th>{other}</th><th>{L('한쪽 원판 (kg)', 'Plates per side (lb)')}</th></tr></thead>
          <tbody>{TOTALS[unit].map((t) => (
            <tr key={t}><td>{t} {unit}</td><td>{round1(convert(t, unit, other))}</td><td>{LOADER[unit].below(t)!.perSide.map((p) => (p.count > 1 ? `${p.w} × ${p.count}` : p.w)).join(' + ')}</td></tr>
          ))}</tbody>
        </table>
      </div>

      <h2>{L('바와 원판의 무게와 색', 'Bar weights and plate colors')}</h2>
      <ul>
        <li>{L('올림픽 바: 남자 경기용 20kg, 여자 경기용 15kg. 10kg짜리 기술 연습용 바도 있습니다.', 'Olympic bars: 45 lb (about 20 kg) and 35 lb (about 15 kg) are the usual gym bars. Lighter 10 kg technique bars also exist.')}</li>
        <li>{L('트랩바·이지바·스미스머신: 제품마다 다릅니다. 예를 들어 트랩바는 약 20kg(45lb)짜리도 있고 25kg짜리도 있으며, 스미스머신 바는 약 9kg(20lb)인 제품도 있습니다. 기구에 적힌 무게를 "직접 입력"에 넣으세요.', 'Trap, EZ and Smith bars vary by product: trap bars come in 45 lb and 55 lb versions, and some Smith machine bars start at just 20 lb. Check the label and use “Custom”.')}</li>
        <li>{L('국제 역도 색: 25kg 빨강, 20kg 파랑, 15kg 노랑, 10kg 초록, 5kg 흰색, 2.5kg 빨강. 파워리프팅(IPF)은 25·20·15kg 색만 같고 10kg 이하는 자유입니다.', 'Competition kg plates: 25 red, 20 blue, 15 yellow, 10 green, 5 white, 2.5 red. Powerlifting (IPF) fixes only the 25, 20 and 15 kg colors. Pound plates have no single color standard, so go by the number.')}</li>
        <li>{L('경기용 칼라(고정쇠)는 한 개에 2.5kg이라 두 개면 5kg입니다. 헬스장의 가벼운 집게는 보통 계산에 넣지 않습니다.', 'Competition collars weigh 2.5 kg each, so a pair adds 5 kg (11 lb). Light spring clips are usually left out of the count.')}</li>
      </ul>
    </section>
  );
}
