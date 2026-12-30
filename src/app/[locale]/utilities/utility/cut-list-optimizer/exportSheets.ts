// 엑셀 · 복사용 글자. 숫자 칸은 숫자로 넣어 엑셀에서 바로 더할 수 있게 한다.
import { MM_PER_IN, barRanges, fmtLenU, fmtPct, fmtTotalLen, fmtWt, partMark, toMeters, totals, weightsOf, wtNumber, yieldOf, type JobState, type SectionResult, type Units } from './model';

/** 기본 단위 → 표에 넣을 숫자 (mm / inch) */
const num = (v: number, u: Units) => (u === 'metric' ? Math.round(v * 100) / 100 : Math.round((toMeters(v, u) * 1000 / MM_PER_IN) * 10_000) / 10_000);
const wt = (kg: number | null, u: Units) => (kg === null ? '' : Math.round(wtNumber(kg, u) * 100) / 100);

export async function saveExcel(j: JobState, list: SectionResult[], omitted: string[], isKo: boolean, fileName: string) {
  const XLSX = await import('xlsx');
  const u = j.units, L = (ko: string, en: string) => (isKo ? ko : en);
  const lu = u === 'metric' ? 'mm' : 'in', wu = u === 'metric' ? 'kg' : 'lb';
  type Cell = string | number;
  const order: Cell[][] = [[L('규격', 'Section'), L(`원자재 길이(${lu})`, `Stock length (${lu})`), L('본수', 'Bars'), L(`원자재 중량(${wu})`, `Stock weight (${wu})`)]];
  const plan: Cell[][] = [[L('규격', 'Section'), L('본 번호', 'Bar no.'), L(`원자재 길이(${lu})`, `Stock length (${lu})`), L('본수', 'Bars'), L('절단 순서', 'Cuts'), L('1본당 톱질', 'Cuts per bar'), L(`1본당 잔재(${lu})`, `Remnant per bar (${lu})`)]];
  const parts: Cell[][] = [[L('규격', 'Section'), L('번호', 'Mark'), L(`길이(${lu})`, `Length (${lu})`), L('수량', 'Qty'), L(`1개 중량(${wu})`, `Each (${wu})`), L(`합계 중량(${wu})`, `Total (${wu})`)]];
  const sum: Cell[][] = [[L('규격', 'Section'), L('본수', 'Bars'), L(`원자재(${wu})`, `Stock (${wu})`), L(`부재(${wu})`, `Parts (${wu})`), L(`재사용 잔재(${wu})`, `Reusable (${wu})`), L(`고철(${wu})`, `Scrap (${wu})`), L(`톱밥·끝단(${wu})`, `Kerf and trim (${wu})`), L('수율(%)', 'Yield (%)')]];
  for (const x of list) {
    const { prep, result: r } = x, name = prep.label || '-';
    const w = weightsOf(r, prep.kgm, u), marks = new Map(prep.parts.map((p) => [p.id, p.mark])), ranges = barRanges(r);
    for (const c of r.stockCounts) order.push([name, num(c.stockMm, u), c.bars, wt(prep.kgm === null ? null : toMeters(c.stockMm * c.bars, u) * prep.kgm, u)]);
    r.patterns.forEach((p, i) => plan.push([name, ranges[i], num(p.stockMm, u), p.bars, p.cuts.map((c) => `[${marks.get(c.partId)}] ${fmtLenU(c.lengthMm, u)} × ${c.count}`).join(' + '), p.kerfs, num(p.remnantMm, u)]));
    for (const p of prep.parts) {
      const each = prep.kgm === null ? null : toMeters(p.len, u) * prep.kgm;
      parts.push([name, partMark(r, p, isKo), num(p.len, u), p.qty, wt(each, u), wt(each === null ? null : each * p.qty, u)]);
    }
    sum.push([name, r.bars, wt(w.stock, u), wt(w.parts, u), wt(w.reusable, u), wt(w.scrap, u), wt(w.loss, u), Math.round(yieldOf(r) * 1000) / 10]);
  }
  // 빠진 것은 어느 시트를 먼저 봐도 보이게 두 곳에 적는다
  if (omitted.length) for (const sheet of [order, plan]) sheet.push([], [L('⚠ 결과에 들어가지 못한 것', '⚠ Not included in this plan')], ...omitted.map((t) => [t]));
  const wb = XLSX.utils.book_new();
  for (const [title, rows, widths] of [
    [L('발주', 'Order'), order, [26, 16, 8, 16]], [L('절단 배치', 'Cut plan'), plan, [26, 12, 16, 8, 60, 12, 16]],
    [L('부재', 'Parts'), parts, [26, 10, 12, 8, 14, 14]], [L('중량', 'Weights'), sum, [26, 8, 14, 14, 16, 12, 16, 10]],
  ] as [string, Cell[][], number[]][]) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, title);
  }
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export function resultText(j: JobState, list: SectionResult[], omitted: string[], isKo: boolean): string {
  const u = j.units, L = (ko: string, en: string) => (isKo ? ko : en), t = totals(list, u);
  const out: string[] = [j.title.trim() || L('형강 절단 배치', 'Cut list'), ''];
  for (const x of list) {
    const { prep, result: r } = x, marks = new Map(prep.parts.map((p) => [p.id, p.mark])), ranges = barRanges(r), w = weightsOf(r, prep.kgm, u);
    out.push(`■ ${prep.label || L('규격 없음', 'Section')} — ${r.stockCounts.map((c) => `${fmtLenU(c.stockMm, u)} × ${c.bars}${L('본', '')}`).join(', ')}`);
    r.patterns.forEach((p, i) => out.push(`  ${ranges[i]}: ${p.cuts.map((c) => `[${marks.get(c.partId)}] ${fmtLenU(c.lengthMm, u)} × ${c.count}`).join(' + ')} → ${L('잔재', 'remnant')} ${fmtLenU(p.remnantMm, u)}`));
    out.push(`  ${prep.kgm === null ? '' : `${L('원자재', 'Stock')} ${fmtWt(w.stock, u)} · ${L('부재', 'Parts')} ${fmtWt(w.parts, u)} · `}${L('수율', 'Yield')} ${fmtPct(yieldOf(r))}`, '');
  }
  out.push(`${L('합계', 'Total')}: ${t.bars}${L('본', ' bars')}, ${fmtTotalLen(t.stockLen, u)}${t.unknown || !t.weights.stock ? '' : `, ${L('원자재', 'stock')} ${fmtWt(t.weights.stock, u)}, ${L('부재', 'parts')} ${fmtWt(t.weights.parts, u)}`}`);
  if (omitted.length) out.push('', L('⚠ 결과에 들어가지 못한 것', '⚠ Not included in this plan'), ...omitted.map((x) => `- ${x}`));
  return out.join('\n');
}
