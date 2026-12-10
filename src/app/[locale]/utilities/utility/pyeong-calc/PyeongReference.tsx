// 평수 계산기 본문 — 평 ↔ ㎡ ↔ ft² 환산표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 숫자는 화면과 같은 src/lib/pyeong.ts 로 계산한다.
// 서치 콘솔 검색어가 "24 pyeong to m2", "100 pyeong to square feet", "10000 pyeong" 처럼 숫자형이라 그 숫자를 표에 모두 담는다.
import { toSqm, toPyeong, EXCLUSIVE_RATIO } from '@/lib/pyeong';
import r from '@/app/components/ToolReference.module.css';

const FT2_PER_M2 = 10.7639104;
const M2_PER_ACRE = 4046.8564224;

const CHART = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 16, 17, 18, 20, 22, 24, 25, 26, 28, 30, 32, 33, 34, 35, 38, 40, 45, 50, 55, 60, 70, 80, 90, 100];
const QUICK = [15, 17, 18, 20, 24, 25, 30, 34, 100];
const CLASSES = [18, 20, 24, 25, 30, 32, 33, 34, 40, 45, 50];
const LARGE = [100, 200, 250, 300, 500, 1000, 3000, 10000];
const SQM = [10, 20, 30, 33, 40, 50, 59, 60, 70, 74, 84, 100, 114, 135, 150, 200];
const SQFT = [300, 500, 800, 1000, 1200, 1500, 2000, 3000];

export default function PyeongReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const nf = (n: number, d: number) => n.toLocaleString(ko ? 'ko-KR' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const m2 = (p: number) => nf(toSqm(p), 2);
  const ft = (p: number) => nf(toSqm(p) * FT2_PER_M2, 1);
  const apt = EXCLUSIVE_RATIO.apartment.typical;
  const py = ko ? '평' : ' pyeong';

  return (
    <section className={r.ref} aria-labelledby="pyeong-chart-title" id="pyeong-chart">
      <h2 id="pyeong-chart-title">{ko ? '평 ↔ ㎡ ↔ ft² 환산표' : 'Pyeong to m² and square feet chart'}</h2>
      <p>
        {ko
          ? '1평 = 400/121㎡ ≈ 3.3058㎡ ≈ 35.58ft²입니다. 아래 표는 자주 찾는 평수를 ㎡와 제곱피트로 바꾼 값이고, 아파트 평형은 공급면적 기준이라 실제 쓰는 전용면적은 그보다 작다는 점을 함께 정리했습니다.'
          : 'One pyeong is 400/121 m² ≈ 3.3058 m² ≈ 35.58 sq ft. The charts below convert the pyeong sizes people search for most into square meters and square feet, explain what a Korean apartment size such as "24 pyeong" or "34 pyeong" really means in usable space, and cover land-sized areas up to 10,000 pyeong in acres and hectares.'}
      </p>

      <h3>{ko ? '자주 찾는 평수' : 'Quick answers'}</h3>
      <ul>
        {QUICK.map(p => (
          <li key={p}><strong>{p}{py}</strong> = {m2(p)} {ko ? '㎡' : 'm²'} = {ft(p)} {ko ? 'ft²' : 'sq ft'}</li>
        ))}
      </ul>

      <h3>{ko ? '1~100평 환산표' : 'Pyeong to m² and sq ft (1–100 pyeong)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '㎡ = 평 × 3.3058, ft² = ㎡ × 10.764. 소수 둘째·첫째 자리에서 반올림.' : 'm² = pyeong × 3.3058; sq ft = m² × 10.764. Rounded to 2 and 1 decimals.'}</caption>
          <thead><tr><th>{ko ? '평' : 'Pyeong'}</th><th>㎡</th><th>{ko ? 'ft²' : 'sq ft'}</th></tr></thead>
          <tbody>{CHART.map(p => <tr key={p}><td>{p}{py}</td><td>{m2(p)}</td><td>{ft(p)}</td></tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '아파트 평형별 공급면적과 전용면적' : 'Korean apartment sizes: what "24 pyeong" really means'}</h3>
      <p>
        {ko
          ? `아파트 평형은 계단·복도 같은 주거공용면적까지 더한 공급면적으로 부릅니다. 전용률을 보통 아파트 ${Math.round(apt * 100)}%로 잡으면 실제 집 안 면적(전용면적)은 아래와 같습니다. 단지마다 전용률이 다르므로 정확한 값은 분양 공고나 등기부의 전용면적을 확인하세요.`
          : `In Korea an apartment is described by its supply area in pyeong, which includes a share of stairs and corridors. The space you actually live in, the exclusive area, is usually about ${Math.round(apt * 100)}% of that. So a "34-pyeong" apartment is about 112 m² on paper but roughly 84 m² (900 sq ft) inside — the most common family size in Korea. Check the listing's exclusive area (전용면적) for the exact figure.`}
      </p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? `전용면적은 아파트 통상 전용률 ${Math.round(apt * 100)}%로 추정한 값입니다(주상복합 약 70%, 오피스텔 약 45~60%).` : `Exclusive area estimated with a typical apartment ratio of ${Math.round(apt * 100)}% (mixed-use about 70%, officetel 45–60%).`}</caption>
          <thead>
            <tr><th>{ko ? '평형' : 'Size class'}</th><th>{ko ? '공급 ㎡' : 'Supply m²'}</th><th>{ko ? '공급 ft²' : 'Supply sq ft'}</th><th>{ko ? '전용 ㎡ (추정)' : 'Exclusive m² (est.)'}</th><th>{ko ? '전용 ft² (추정)' : 'Exclusive sq ft (est.)'}</th></tr>
          </thead>
          <tbody>
            {CLASSES.map(c => {
              const ex = toSqm(c) * apt;
              return <tr key={c}><td>{c}{ko ? '평형' : ' pyeong'}</td><td>{m2(c)}</td><td>{ft(c)}</td><td>{nf(ex, 0)}</td><td>{nf(ex * FT2_PER_M2, 0)}</td></tr>;
            })}
          </tbody>
        </table>
      </div>

      <h3>{ko ? '넓은 면적 (토지·공장)' : 'Large areas: land and factory sites'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '1에이커 = 4,046.86㎡, 1헥타르 = 10,000㎡. 토지 거래에서는 평이 아직 널리 쓰입니다.' : '1 acre = 4,046.86 m²; 1 hectare = 10,000 m². Land in Korea is still often quoted in pyeong.'}</caption>
          <thead><tr><th>{ko ? '평' : 'Pyeong'}</th><th>㎡</th><th>{ko ? 'ft²' : 'sq ft'}</th><th>{ko ? '에이커' : 'Acres'}</th><th>{ko ? '헥타르' : 'Hectares'}</th></tr></thead>
          <tbody>
            {LARGE.map(p => <tr key={p}><td>{nf(p, 0)}{py}</td><td>{nf(toSqm(p), 1)}</td><td>{nf(toSqm(p) * FT2_PER_M2, 0)}</td><td>{nf(toSqm(p) / M2_PER_ACRE, 3)}</td><td>{nf(toSqm(p) / 10000, 3)}</td></tr>)}
          </tbody>
        </table>
      </div>

      <h3>{ko ? '㎡ → 평 환산표' : 'Square meters to pyeong'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '평 = ㎡ × 0.3025. 59㎡·84㎡는 아파트 전용면적에서 가장 흔한 크기입니다.' : 'pyeong = m² × 0.3025. 59 m² and 84 m² are the most common exclusive areas of Korean apartments.'}</caption>
          <thead><tr><th>㎡</th><th>{ko ? '평' : 'Pyeong'}</th><th>{ko ? 'ft²' : 'sq ft'}</th></tr></thead>
          <tbody>{SQM.map(m => <tr key={m}><td>{m} ㎡</td><td>{nf(toPyeong(m), 2)}</td><td>{nf(m * FT2_PER_M2, 1)}</td></tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? 'ft² → 평 환산표' : 'Square feet to pyeong'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>{ko ? '평 = ft² ÷ 35.58.' : 'pyeong = sq ft ÷ 35.58.'}</caption>
          <thead><tr><th>{ko ? 'ft²' : 'sq ft'}</th><th>㎡</th><th>{ko ? '평' : 'Pyeong'}</th></tr></thead>
          <tbody>{SQFT.map(f => <tr key={f}><td>{nf(f, 0)}</td><td>{nf(f / FT2_PER_M2, 1)}</td><td>{nf(toPyeong(f / FT2_PER_M2), 1)}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
