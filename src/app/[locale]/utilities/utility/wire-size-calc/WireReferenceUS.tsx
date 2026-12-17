import {
  AWG_TABLE, NEC_BREAKERS, NEC_TEMP, SMALL_CONDUCTOR_MAX, US_SYSTEMS,
  awgLabel, calcWireUS, necAdjFactor, usAmpacity,
} from '@/lib/wireSize';
import r from '@/app/components/ToolReference.module.css';

const conditions = { conductor: 'thhn', termC: 75, ambientC: 30, ccc: 3 } as const;
const commonSizes = AWG_TABLE.filter(([size]) => ['14', '12', '10', '8', '6', '4', '2'].includes(size));
const loads = [5, 10, 15, 20, 30, 50, 75, 100];
const counts = [4, 7, 10, 21, 31, 41];

function phaseCells(kw: number, system: '208_3' | '480_3') {
  const loadA = (kw * 1000) / (Math.sqrt(3) * US_SYSTEMS[system].V); // PF = 1
  const { sizeByAmpacity: size } = calcWireUS({
    ...conditions, system, loadA, continuous: false, lengthFt: 0, dropLimitPct: 3,
  });
  return (
    <>
      <td>{loadA.toFixed(2)}</td>
      <td>{size && !(Number(size) > 600) ? awgLabel(size) : 'Out of range'}</td>
    </>
  );
}

export default function WireReferenceUS() {
  return (
    <section className={r.ref} aria-labelledby="wire-us-ref">
      <h2 id="wire-us-ref">Copper wire sizing tables (NEC 2023)</h2>
      <h3>AWG ampacity chart for common copper sizes</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>Table 310.16 at 30 °C. The calculator caps standard breakers at the 75 °C ampacity or the 240.4(D) limit, whichever is lower. A dash means no small-conductor cap applies.</caption>
          <thead><tr>
            <th scope="col">AWG</th>
            <th scope="col">60 °C (A)</th><th scope="col">75 °C (A)</th><th scope="col">90 °C (A)</th>
            <th scope="col">240.4(D) cap (A)</th><th scope="col">Max breaker at 75 °C (A)</th>
          </tr></thead>
          <tbody>
            {commonSizes.map(row => {
              const [size, a60, a75, a90] = row;
              const cap = SMALL_CONDUCTOR_MAX[size];
              const limit = Math.min(usAmpacity(row, conditions), cap ?? a75);
              const breaker = NEC_BREAKERS.filter(a => a <= limit).at(-1);
              return (
                <tr key={size}>
                  <th scope="row">{size}</th><td>{a60}</td><td>{a75}</td><td>{a90}</td>
                  <td>{cap ?? '—'}</td><td>{breaker ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>16 AWG and 18 AWG copper ampacity</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>NEC 2023 Table 310.16 lists these sizes only in the 90 °C column. Section 240.4(D) limits overcurrent protection after correction and adjustment factors; see 240.4(D)(1) and (2) for the conditions. The calculator starts at 14 AWG.</caption>
          <thead><tr><th scope="col">AWG</th><th scope="col">60 °C (A)</th><th scope="col">75 °C (A)</th><th scope="col">90 °C (A)</th><th scope="col">240.4(D) cap (A)</th></tr></thead>
          <tbody>
            <tr><th scope="row">18</th><td>—</td><td>—</td><td>14</td><td>7</td></tr>
            <tr><th scope="row">16</th><td>—</td><td>—</td><td>18</td><td>10</td></tr>
          </tbody>
        </table>
      </div>

      <h3>3 phase wire sizes at 208 V and 480 V</h3>
      <p>Balanced, noncontinuous loads at PF 1.0 with three current-carrying copper THHN conductors, 75 °C terminals and 30 °C ambient temperature.</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>Each size has an ampacity at least equal to the smallest standard breaker rating at or above the load current (15 A minimum in this calculator), the same rule the calculator uses. NEC 240.4(B) can allow the next standard breaker above a conductor&apos;s ampacity (up to 800 A), which may permit one size smaller. Sizes run through 600 kcmil.</caption>
          <thead><tr>
            <th scope="col">kW</th>
            <th scope="col">208 V (A)</th><th scope="col">208 V min. size</th>
            <th scope="col">480 V (A)</th><th scope="col">480 V min. size</th>
          </tr></thead>
          <tbody>
            {loads.map(kw => (
              <tr key={kw}>
                <th scope="row">{kw}</th>{phaseCells(kw, '208_3')}{phaseCells(kw, '480_3')}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>Voltage drop depends on distance and is excluded here. Enter the one-way run length in the calculator to check it.</li>
        <li>Resistive-load basis. For motor circuits, follow NEC Article 430. Motor conductor sizing generally uses tabulated full-load current, while overload protection generally uses nameplate FLA.</li>
        <li>Continuous loads: size at 125% of load current.</li>
      </ul>

      <h3>Ambient temperature correction factors (310.15(B)(1))</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <caption>Use the first row whose upper limit covers the ambient temperature.</caption>
          <thead><tr>
            <th scope="col">Ambient up to</th>
            <th scope="col">60 °C</th><th scope="col">75 °C</th><th scope="col">90 °C</th>
          </tr></thead>
          <tbody>
            {NEC_TEMP.map(([temp, f60, f75, f90]) => (
              <tr key={temp}>
                <th scope="row">{temp} °C ({Math.round(temp * 9 / 5 + 32)} °F)</th><td>{f60 > 0 ? f60.toFixed(2) : "—"}</td><td>{f75.toFixed(2)}</td><td>{f90.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Current-carrying conductor adjustment factors (310.15(C)(1))</h3>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th scope="col">Current-carrying conductors</th><th scope="col">Factor</th></tr></thead>
          <tbody>
            {counts.map((start, index) => {
              const next = counts[index + 1];
              return (
                <tr key={start}>
                  <th scope="row">{next ? `${start}–${next - 1}` : `${start}+`}</th>
                  <td>{necAdjFactor(start).toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
