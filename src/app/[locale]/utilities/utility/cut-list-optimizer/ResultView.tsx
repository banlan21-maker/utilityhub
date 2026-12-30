'use client';

// STEP 3: 규격별 필요 본수 · 본별 절단 배치 · 중량
import { ui } from '@/app/components/ui';
import { angleText, barRanges, cutOrder, fmtLen, fmtLenU, fmtPct, fmtTotalLen, fmtWt, markLines, markMap, partMark, partMean, planStatus, spliceLines, statusText, toMeters, weightsOf, yieldOf, type SectionResult, type Units } from './model';
import { SHAPE_NAMES } from './text';
import s from './cut-list-optimizer.module.css';

/** 같은 길이는 어느 본에서나 같은 색 */
const TONES = ['violet', 'blue', 'green', 'amber', 'pink', 'sky', 'orange', 'red'] as const;
const COLOR = Object.fromEntries(TONES.map((t) => [t, { background: `var(--tint-${t}-bg)`, borderColor: `var(--tint-${t}-fg)`, color: `var(--tint-${t}-fg)` }]));

export default function ResultView({ list, units, isKo, onPick }: { list: SectionResult[]; units: Units; isKo: boolean; onPick: (sectionId: string, i: number) => void }) {
  return <>{list.map((x) => <SectionBlock key={x.prep.section.id} x={x} units={units} isKo={isKo} onPick={(i) => onPick(x.prep.section.id, i)} />)}</>;
}

function SectionBlock({ x, units, isKo, onPick }: { x: SectionResult; units: Units; isKo: boolean; onPick: (i: number) => void }) {
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const { prep, result: r } = x;
  const marks = markMap(prep, r);
  const lengths = [...new Set(r.patterns.flatMap((p) => p.cuts.map((c) => c.lengthMm)))].sort((a, b) => b - a);
  const joints = spliceLines(prep, r, isKo);
  const tone = (len: number) => COLOR[TONES[Math.max(0, lengths.indexOf(len)) % TONES.length]];
  const w = weightsOf(r, prep.kgm, units);
  const ranges = barRanges(r, isKo);
  const name = prep.label || SHAPE_NAMES[prep.section.shape][isKo ? 0 : 1];
  const longest = Math.max(...r.patterns.map((p) => p.stockMm), 1);
  const trim = prep.job?.input.settings.trimMm ?? 0;

  return (
    <section className={s.res_section} aria-label={name}>
      <h3 className={s.res_title}>{name}</h3>

      {x.candidates.length > 0 && (
        <div className={s.order_box}>
          <p className={s.sub}>{L('추천 주문 길이', 'Best order lengths')}</p>
          <div className={s.order_list} role="group" aria-label={L('주문 길이 고르기', 'Pick an order length')}>
            {x.candidates.map((c, i) => (
              <button key={c.stockMm} type="button" aria-pressed={i === x.picked} className={`${s.order_btn} ${i === x.picked ? s.order_on : ''}`} onClick={() => onPick(i)}>
                <strong>{fmtLenU(c.stockMm, units)} × {c.result.bars}{L('본', ' bars')}</strong>
                <span>{L('수율', 'Yield')} {fmtPct(yieldOf(c.result))} · {prep.kgm === null ? fmtTotalLen(c.result.stockTotalMm, units) : fmtWt(weightsOf(c.result, prep.kgm, units).stock, units)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={s.stock_need}>
        {!r.bars && r.patterns.length > 0 && !r.unplaced.length && <span className={s.need}>{L('새로 살 자재 없음', 'Nothing to buy')}</span>}
        {r.stockCounts.map((c) => <span key={c.stockMm} className={s.need}>{fmtLenU(c.stockMm, units)} <b>× {c.bars}{L('본', '')}</b></span>)}
        {r.ownedBars > 0 && <span className={s.need}>{L('보유 토막', 'Remnants used')} <b>× {r.ownedBars}</b></span>}
        <span className={`${ui.badge} ${planStatus(r) === 'proven' ? ui.green : ui.amber}`}>{statusText(r, isKo)}</span>
      </div>
      {planStatus(r) === 'best' && <p className={s.hint}>{L(
        `이론상 최소는 총 ${fmtTotalLen(r.lowerBoundMm, units)}이고 지금 배치는 ${fmtTotalLen(r.stockTotalMm, units)}입니다. 이보다 더 줄 수 있는지는 확인하지 못했습니다.`,
        `The theoretical minimum is ${fmtTotalLen(r.lowerBoundMm, units)}; this plan uses ${fmtTotalLen(r.stockTotalMm, units)}. Whether it can go lower was not proven.`)}</p>}

      <dl className={s.weights}>
        {([
          [r.ownedBars ? L('새 원자재', 'New stock') : L('원자재', 'Stock'), w.stock, r.stockTotalMm],
          ...(r.ownedBars ? [[L('쓴 보유 토막', 'Remnants used'), w.owned, r.ownedStockMm]] as const : []),
          [L('부재 (절단 후)', 'Finished parts'), w.parts, r.partsTotalMm],
          [L('재사용 잔재', 'Reusable remnants'), w.reusable, r.reusableMm],
          [L('고철 (짧은 잔재)', 'Scrap (short ends)'), w.scrap, r.scrapMm],
          [prep.depth ? L('톱밥·사선·끝단', 'Kerf, miter and trim') : L('톱밥·끝단 정리', 'Kerf and end trim'), w.loss, r.kerfTotalMm + r.trimTotalMm],
        ] as const).map(([t, kg, len]) => (
          <div key={t}><dt>{t}</dt><dd>{prep.kgm === null ? fmtTotalLen(len, units) : fmtWt(kg, units)}</dd></div>
        ))}
        <div className={s.yield}><dt>{L('수율', 'Yield')}</dt><dd>{fmtPct(yieldOf(r))}</dd></div>
      </dl>

      {joints.length > 0 && (
        <div className={`${ui.notice} ${ui.amber}`}><div>
          <strong>{L('이어붙이는 부재 — 이음 위치와 용접 방법은 설계 확인을 받으세요', 'Spliced parts — have the joint location and weld approved')}</strong>
          <ul className={s.omitted}>{joints.map((t) => <li key={t}>{t}</li>)}</ul>
        </div></div>
      )}

      <ol className={s.patterns}>
        {r.patterns.map((p, i) => {
          const at = markLines(prep, r, p);
          const pct = (v: number) => `${(v / p.stockMm) * 100}%`;
          const pieces = p.cuts.reduce((n, c) => n + c.count, 0);
          return (
            <li key={i} className={s.pattern}>
              <div className={s.pattern_head}>
                <b>{ranges[i]}</b>
                {p.owned && <span className={`${ui.badge} ${ui.green}`}>{L('보유 토막', 'Remnant')}</span>}
                <span>{fmtLenU(p.stockMm, units)}{p.bars > 1 && <strong> × {p.bars}{L('본', ' bars')}</strong>}</span>
                <span className={s.remnant}>{L('잔재', 'Remnant')} {fmtLenU(p.remnantMm, units)}</span>
              </div>
              {/* 폭은 실제 비율. 조각이 너무 많으면(60개 초과) 길이별로 묶어 그린다 */}
              {at.length > 0 ? (
                <div className={`${s.bar} ${s.bar_miter}`} style={{ width: `${Math.max(12, (p.stockMm / longest) * 100)}%` }} aria-hidden>
                  {trim > 0 && <span className={s.trim} style={{ width: pct(trim) }} />}
                  <svg className={s.miter_svg} viewBox="0 0 100 100" preserveAspectRatio="none">
                    {at.map((q, k) => {
                      const c = tone(p.pieces![k].lengthMm), px = (v: number) => ((v / p.stockMm) * 100).toFixed(3);
                      return <polygon key={k} points={`${px(q.high[0])},0 ${px(q.high[1])},0 ${px(q.low[1])},100 ${px(q.low[0])},100`} style={{ fill: c.background, stroke: c.color }} />;
                    })}
                  </svg>
                  {at.map((q, k) => {
                    const len = p.pieces![k].lengthMm, x0 = (q.low[0] + q.high[0]) / 2, x1 = (q.low[1] + q.high[1]) / 2;
                    return len / p.stockMm > 0.09 && <span key={k} className={s.miter_piece} style={{ color: tone(len).color, left: pct(x0), width: pct(x1 - x0) }}>{fmtLen(len, units)}</span>;
                  })}
                </div>
              ) : <div className={s.bar} style={{ width: `${Math.max(12, (p.stockMm / longest) * 100)}%` }} aria-hidden>
                {trim > 0 && <span className={s.trim} style={{ flexGrow: trim }} />}
                {p.cuts.flatMap((c) => (pieces > 60
                  ? [<span key={c.partId} className={s.piece} style={{ ...tone(c.lengthMm), flexGrow: c.lengthMm * c.count }}>{fmtLen(c.lengthMm, units)}×{c.count}</span>]
                  : Array.from({ length: c.count }, (_, k) => <span key={`${c.partId}-${k}`} className={s.piece} style={{ ...tone(c.lengthMm), flexGrow: c.lengthMm }}>{c.lengthMm / p.stockMm > 0.09 ? fmtLen(c.lengthMm, units) : ''}</span>)))}
                {p.remnantMm > 0 && <span className={s.left} style={{ flexGrow: p.remnantMm }} />}
              </div>}
              <p className={s.cuts}>{cutOrder(p).map((c, k) => (
                <span key={k} className={s.cut}><i style={tone(c.lengthMm)}>{marks.get(c.partId)}</i>{fmtLenU(c.lengthMm, units)} × {c.count}</span>
              ))}</p>
              {at.length > 0 && (
                <details className={s.details}>
                  <summary>{L('표시 위치 (원자재 왼쪽 끝에서)', 'Marking positions from the left end')}</summary>
                  <div className={s.table_wrap}>
                    <table className={s.table}>
                      <thead><tr><th>{L('순서', 'Order')}</th><th>{L('위 모서리', 'Top edge')}</th><th>{L('아래 모서리', 'Bottom edge')}</th></tr></thead>
                      <tbody>{at.map((q, k) => <tr key={k}><td>{k + 1}. {q.mark}</td><td>{fmtLen(q.high[0], units)} → {fmtLen(q.high[1], units)}</td><td>{fmtLen(q.low[0], units)} → {fmtLen(q.low[1], units)}</td></tr>)}</tbody>
                    </table>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>

      <details className={s.details}>
        <summary>{L('부재별 중량', 'Weight by part')}</summary>
        <div className={s.table_wrap}>
          <table className={s.table}>
            <thead><tr><th>{L('번호', 'Mark')}</th><th>{L('길이', 'Length')}</th><th>{L('수량', 'Qty')}</th><th>{L('1개', 'Each')}</th><th>{L('합계', 'Total')}</th></tr></thead>
            <tbody>
              {prep.parts.map((p) => {
                const each = prep.kgm === null ? null : toMeters(partMean(prep, r, p), units) * prep.kgm;
                return <tr key={p.id}><td>{partMark(r, p, isKo)}</td><td>{fmtLenU(p.len, units)}{(p.a1 || p.a2) ? ` ∠${angleText(p, isKo)}` : ''}</td><td>{p.qty.toLocaleString('en-US')}</td><td>{fmtWt(each, units)}</td><td>{fmtWt(each === null ? null : each * p.qty, units)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </details>

    </section>
  );
}
