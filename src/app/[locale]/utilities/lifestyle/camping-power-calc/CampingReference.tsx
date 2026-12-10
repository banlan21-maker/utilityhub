// 캠핑 전력 계산기 본문 — 환산표·사용시간표·소비전력표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 숫자는 화면과 같은 src/lib/campingPower.ts · campingAppliances.ts 로 계산한다.
import { runtime, EFF, USABLE, V2L_MAX_W, type Load } from '@/lib/campingPower';
import { APPLIANCES, applianceW } from '@/lib/campingAppliances';
import r from '@/app/components/ToolReference.module.css';

const MAH = [5000, 10000, 20000, 26800, 30000];
const STATIONS = [300, 500, 1000, 2000];
const RUN_IDS = ['electric-mat', 'electric-blanket', 'compressor-fridge', 'lantern', 'laptop', 'heater', 'kettle'];
const TABLE_IDS = ['electric-mat', 'water-mat', 'electric-blanket', 'heater', 'compressor-fridge', 'thermo-cooler', 'circulator', 'lantern', 'kettle', 'induction', 'rice-cooker', 'microwave', 'phone', 'laptop', 'projector', 'tv', 'hair-dryer'];

export default function CampingReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const nf = (n: number, d = 0) => n.toLocaleString(ko ? 'ko-KR' : 'en-US', { maximumFractionDigits: d });
  const preset = (id: string) => APPLIANCES.find(a => a.id === id)!;
  const load = (id: string): Load => { const a = preset(id); return { id, w: applianceW(a, ko), duty: a.duty, count: 1, hours: a.hours, port: a.port, surge: a.surge }; };
  const hours = (wh: number, id: string) => runtime(wh, [load(id)])!.hoursAll;
  const dur = (h: number) => (h < 1 ? (ko ? `${Math.round(h * 60)}분` : `${Math.round(h * 60)} min`) : ko ? `${nf(h, 1)}시간` : `${nf(h, 1)} h`);
  const name = (id: string) => (ko ? preset(id).ko : preset(id).en);

  // 본문 예시 숫자 (FAQ 와 같은 값)
  const matH = hours(1000, 'electric-mat');
  const fridgeDay = runtime(1000, [load('compressor-fridge')])!.dailyWh;
  const evMatWh = runtime(1000, [{ ...load('electric-mat'), hours: 8 }])!.dailyWh;
  const matW = preset('electric-mat').w;

  return (
    <section className={r.ref} aria-labelledby="camp-ref">
      <h2 id="camp-ref">{ko ? '캠핑 전력 기준표 — mAh·Wh 환산, 파워뱅크 용량별 사용시간, 캠핑 가전 소비전력' : 'Camping power charts: mAh to Wh, power station runtime and appliance watts'}</h2>

      {ko ? (
        <>
          <h3>1. 계산 방법 — 쓸 수 있는 시간 = 용량(Wh) × 효율 ÷ 소비전력(W)</h3>
          <p>
            배터리 용량(Wh)은 물통 크기, 제품 소비전력(W)은 수도꼭지 세기입니다. 물통 크기를 수도꼭지 세기로 나누면 쓸 수 있는 시간이 나옵니다.
            다만 파워뱅크가 배터리 전기를 220V나 USB 전기로 바꾸는 동안 일부가 열로 사라지므로, 계산기는 제조사 안내(Jackery·Anker 약 85%)대로 용량에 {EFF}를 곱합니다.
            독립 측정에서는 이보다 낮게 나온 사례도 있습니다(Jackery Explorer 240 v2 리뷰: 콘센트 75%, 12V 86% / 다른 1,260Wh 제품: 콘센트 62%, 12V 53%). 넉넉하게 잡으려면 계산기에서 효율 75%를 고르세요.
            예를 들어 1,000Wh 파워뱅크로 전기장판(한국소비자원 8개 제품 시험 평균 시간당 약 {matW}W)을 켜면 1,000 × {EFF} ÷ {matW} ≈ <strong>{dur(matH)}</strong>입니다.
            보조배터리처럼 mAh로 적힌 제품은 <code>mAh ÷ 1000 × 3.7V</code>로 Wh를 구하고, 12V 캠핑 배터리(Ah)는 <code>Ah × 12V</code>에 쓸 수 있는 비율을 곱합니다.
          </p>
        </>
      ) : (
        <>
          <h3>1. The math: runtime = capacity (Wh) × efficiency ÷ load (W)</h3>
          <p>
            Battery capacity in watt-hours is the size of the tank; an appliance’s watts are how far the faucet is open. Divide one by the other and you get hours.
            Some energy is lost as heat while a power station converts battery power to AC or USB, so the calculator multiplies capacity by {EFF}, the figure Jackery and Anker both use. Independent tests have measured less — a reviewer got 75% through AC and 86% through 12 V from a Jackery Explorer 240 v2, and another 1,260 Wh unit gave 62% (AC) and 53% (12 V) — so pick 75% in the calculator for a cautious estimate.
            A 1,000 Wh power station running a {nf(applianceW(preset('electric-blanket'), false))} W electric blanket lasts about 1,000 × {EFF} ÷ 60 ≈ <strong>{dur(hours(1000, 'electric-blanket'))}</strong>, and a 12 V compressor fridge averaging {nf(preset('compressor-fridge').w * preset('compressor-fridge').duty, 1)} W runs about <strong>{dur(hours(1000, 'compressor-fridge'))}</strong>.
            Power banks rated in mAh convert with <code>mAh ÷ 1000 × 3.7 V</code>; 12 V batteries rated in Ah use <code>Ah × 12 V</code> times the usable share for that chemistry.
          </p>
        </>
      )}

      <h3>{ko ? '2. 보조배터리 mAh → Wh 환산표' : '2. Power bank mAh to Wh chart'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>mAh</th><th>3.7V</th><th>3.6V</th><th>{ko ? '항공 기내 반입(100Wh 이하)' : 'Carry-on (≤ 100 Wh)'}</th></tr></thead>
          <tbody>
            {MAH.map(m => {
              const a = (m / 1000) * 3.7, b = (m / 1000) * 3.6;
              return <tr key={m}><td>{nf(m)}mAh</td><td>{nf(a, 1)}Wh</td><td>{nf(b, 1)}Wh</td><td className={a <= 100 ? r.good : r.weak}>{a <= 100 ? (ko ? '가능' : 'Yes') : (ko ? '항공사 승인 필요' : 'Airline approval')}</td></tr>;
            })}
          </tbody>
          <caption>{ko
            ? '셀 전압은 제조사마다 3.7V(샤오미: 20,000mAh = 74Wh) 또는 3.6V(앤커: 72Wh)로 적습니다. 라벨에 Wh가 따로 있으면 그 숫자가 가장 정확합니다. 기내 반입 기준은 FAA(100Wh 이하는 승인 없이 휴대)이며 항공사마다 다를 수 있습니다.'
            : 'Makers convert at 3.7 V (Xiaomi: 20,000 mAh = 74 Wh) or 3.6 V (Anker: 72 Wh) per cell; a Wh figure on the label is the most accurate. FAA: spare lithium batteries up to 100 Wh may go in carry-on without approval; airlines can be stricter.'}</caption>
        </table>
      </div>

      <h3>{ko ? '3. 파워뱅크 용량별 사용시간표 (한 가지 제품만 계속 켤 때)' : '3. Power station runtime chart (one device running continuously)'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{ko ? '제품 (계산에 쓴 W)' : 'Device (watts used)'}</th>{STATIONS.map(w => <th key={w}>{nf(w)}Wh</th>)}</tr></thead>
          <tbody>
            {RUN_IDS.map(id => {
              const a = preset(id);
              const wTxt = a.duty < 1 ? (ko ? `평균 ${nf(a.w * a.duty, 1)}W` : `avg ${nf(a.w * a.duty, 1)} W`) : `${nf(applianceW(a, ko))}W`;
              return <tr key={id}><td>{name(id)} ({wTxt})</td>{STATIONS.map(w => <td key={w}>{dur(hours(w, id))}</td>)}</tr>;
            })}
          </tbody>
          <caption>{ko
            ? `효율 ${EFF} 적용. 전기포트·히터처럼 큰 제품은 파워뱅크 최대 출력(W)이 제품보다 커야 켜집니다 — 300~500Wh급은 대개 출력이 모자랍니다. 캠핑 냉장고는 제조사 평균값(Dometic CFX3 45: 시간당 1.03Ah, 바깥 32°C)을 씁니다.`
            : `Includes ${EFF} efficiency. Big loads such as kettles and heaters only start if the station’s max output (W) is higher than the device — most 300–500 Wh units are too small. Fridge figure from maker averages (Dometic CFX3 45: 1.03 Ah per hour at 90°F).`}</caption>
        </table>
      </div>

      <h3>{ko ? '4. 캠핑 가전 소비전력표와 근거' : '4. Camping appliance watts and where the numbers come from'}</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{ko ? '제품' : 'Device'}</th><th>{ko ? '계산에 쓰는 W' : 'Watts used'}</th><th>{ko ? '범위' : 'Range'}</th><th>{ko ? '근거' : 'Source'}</th></tr></thead>
          <tbody>
            {TABLE_IDS.map(id => {
              const a = preset(id);
              return (
                <tr key={id}>
                  <td>{a.icon} {name(id)}</td>
                  <td>{nf(applianceW(a, ko))}W{a.duty < 1 ? (ko ? ` × ${nf(a.duty * 100)}%` : ` × ${nf(a.duty * 100)}%`) : ''}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '12rem', textAlign: 'left' }}>{ko ? a.rangeKo : a.rangeEn}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '10rem', textAlign: 'left' }}>
                    <a href={a.source[0].url} target="_blank" rel="nofollow noopener noreferrer">{a.source[0].label}</a>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <caption>{ko
            ? '제품마다 다르므로 계산기에서 내 제품 라벨의 W(또는 A)를 넣으면 더 정확합니다. 온도에 따라 켜졌다 꺼졌다 하는 비율은 근거 자료가 있는 캠핑 냉장고만 반영하고, 나머지는 계속 켜진 것으로 계산해 결과가 실제보다 짧게 나오는 쪽으로 잡았습니다.'
            : 'Every model differs, so enter the W (or A) from your own label for a closer answer. On/off cycling is applied only where maker data exists (the compressor fridge); everything else is counted as always on, so results lean short rather than long.'}</caption>
        </table>
      </div>

      <h3>{ko ? '5. 배터리 종류별 쓸 수 있는 양, 추울 때, 전기차' : '5. Usable capacity by battery type, cold weather and EVs'}</h3>
      <ul>
        {ko ? (
          <>
            <li><strong>리튬인산철(LiFePO4)</strong>: 용량의 거의 전부({USABLE.lifepo4 * 100}%)를 쓸 수 있습니다(Dometic 안내). 캠핑용 파워뱅크 대부분이 이 종류입니다.</li>
            <li><strong>납산·AGM 딥사이클</strong>: 절반({USABLE.leadAcid * 100}%)까지만 쓰는 것이 수명에 좋습니다(Dometic 50%, Trojan 20~50% 권장). 종류를 모르면 계산기도 50%로 잡습니다.</li>
            <li><strong>추운 날</strong>: 리튬인산철 시험에서 -10°C에 약 15%, -20°C에 약 35% 덜 나왔습니다(MDPI Batteries 2025). 겨울 캠핑은 배터리를 텐트 안이나 보온 가방에 두세요.</li>
            <li><strong>전기차 V2L</strong>: 아이오닉5·6, EV6 같은 차는 220V로 최대 3.6kW까지 씁니다(현대차그룹·기아 자료, 계산기 경고 기준 {nf(V2L_MAX_W.ko)}W). 77.4kWh 차로 전기장판을 8시간 켜면 약 {nf(evMatWh / 1000, 2)}kWh, 배터리의 약 {nf((evMatWh / 77400) * 100, 1)}%가 줄어듭니다(차량 자체 소모는 제외). V2L 방전 제한은 20~80% 사이에서 정합니다(현대차 설명서).</li>
            <li><strong>캠핑 냉장고 하루 전기</strong>: 45W × 30% × 24시간 = {nf(fridgeDay * EFF)}Wh, 효율을 넣으면 배터리에서 약 {nf(fridgeDay)}Wh가 빠집니다.</li>
          </>
        ) : (
          <>
            <li><strong>LiFePO4 (lithium iron phosphate)</strong>: nearly all of the rated capacity ({USABLE.lifepo4 * 100}%) is usable, per Dometic. Most portable power stations use it.</li>
            <li><strong>Lead-acid / AGM deep cycle</strong>: use only about half ({USABLE.leadAcid * 100}%) to protect battery life (Dometic 50%, Trojan recommends 20–50%). If you don’t know the type, the calculator also assumes 50%.</li>
            <li><strong>Cold weather</strong>: a LiFePO4 module test lost about 15% at 14°F (-10°C) and about 35% at -4°F (-20°C) (MDPI Batteries, 2025). Keep the battery inside the tent or an insulated bag.</li>
            <li><strong>EV vehicle-to-load</strong>: Hyundai lists the Ioniq 5 and 6 at 3.6 kVA on 230 V but 1.9 kVA on 120 V outlets, so the calculator warns above {nf(V2L_MAX_W.en)} W on the English page. A 77.4 kWh car running a {matW} W heated pad for 8 hours uses about {nf(evMatWh / 1000, 2)} kWh, or {nf((evMatWh / 77400) * 100, 1)}% of the pack (vehicle standby draw not included).</li>
            <li><strong>Fridge per day</strong>: 45 W × 30% × 24 h = {nf(fridgeDay * EFF)} Wh, or about {nf(fridgeDay)} Wh from the battery after conversion losses.</li>
          </>
        )}
      </ul>
    </section>
  );
}
