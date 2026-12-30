// 절단 지시서 PDF — A4(영문은 레터) 쪽을 캔버스에 직접 그려 넣는다.
// jsPDF 기본 글꼴에는 한글이 없어서, 브라우저에 있는 글꼴로 그린 쪽 그림을 담는다.
import { angleText, barRanges, cutOrder, fmtLen, fmtLenU, fmtPct, fmtTotalLen, fmtWt, markLines, markMap, partMark, partMean, spliceLines, statusText, toMeters, totals, weightsOf, yieldOf, type JobState, type SectionResult } from './model';

const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", Arial, sans-serif';
/** 인쇄물 색 (화면 테마와 무관하게 흰 종이 기준) */
const INK = '#0f172a', MUTED = '#475569', LINE = '#94a3b8', PALE = '#f1f5f9', ALERT = '#b91c1c';
const FILLS = ['#ddd6fe', '#bfdbfe', '#bbf7d0', '#fde68a', '#fbcfe8', '#bae6fd', '#fed7aa', '#fecaca'];
const DPI = 170;
const PX = DPI / 25.4;

export async function savePdf(j: JobState, list: SectionResult[], omitted: string[], isKo: boolean, fileName: string) {
  const { jsPDF } = await import('jspdf');
  const u = j.units, L = (ko: string, en: string) => (isKo ? ko : en);
  const letter = u === 'imperial';
  const W = letter ? 215.9 : 210, H = letter ? 279.4 : 297, M = 12;
  const doc = new jsPDF({ unit: 'mm', format: letter ? 'letter' : 'a4', compress: true });

  // 쪽을 하나씩 그려 바로 PDF 에 넣는다 (배치가 많아도 캔버스가 쌓이지 않게)
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * PX); cv.height = Math.round(H * PX);
  const g = cv.getContext('2d');
  if (!g) throw new Error('canvas');
  let y = 0, page = 0;
  const right = W - M, width = W - 2 * M, bottom = H - 14;

  const text = (t: string, x: number, yy: number, size = 3.3, opt: { bold?: boolean; color?: string; align?: CanvasTextAlign } = {}) => {
    g.font = `${opt.bold ? '700' : '400'} ${size}px ${FONT}`;
    g.fillStyle = opt.color ?? INK; g.textAlign = opt.align ?? 'left'; g.textBaseline = 'alphabetic';
    g.fillText(t, x, yy);
  };
  const measure = (t: string, size: number, bold = false) => { g.font = `${bold ? '700' : '400'} ${size}px ${FONT}`; return g.measureText(t).width; };
  const fit = (t: string, max: number, size: number, bold = false) => {
    if (measure(t, size, bold) <= max) return t;
    let k = t.length;
    while (k > 1 && measure(`${t.slice(0, k)}…`, size, bold) > max) k--;
    return `${t.slice(0, k)}…`;
  };
  const wrap = (words: string[], max: number, size: number) => {
    const lines: string[] = []; let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && measure(next, size) > max) { lines.push(cur); cur = w; } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const rule = (yy: number, color = LINE, w = 0.2) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(M, yy); g.lineTo(right, yy); g.stroke(); };

  const begin = () => {
    page++;
    g.setTransform(PX, 0, 0, PX, 0, 0);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    y = M + 4;
  };
  const flush = () => {
    rule(H - 11);
    text(`theutilhub.com/${isKo ? 'ko' : 'en'}/utilities/utility/cut-list-optimizer`, M, H - 7, 2.7, { color: MUTED });
    text(String(page), right, H - 7, 3, { align: 'right', color: MUTED });
    if (page > 1) doc.addPage();
    doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, W, H, undefined, 'FAST');
  };
  const need = (h: number, again?: () => void) => { if (y + h > bottom) { flush(); begin(); again?.(); } };

  const table = (heads: string[], rows: string[][], cols: number[], alignRight: number[]) => {
    const total = cols.reduce((a, b) => a + b, 0), xs: number[] = []; let x = M;
    const ws = cols.map((c) => (c / total) * width);
    for (const w of ws) { xs.push(x); x += w; }
    const row = (cells: string[], head: boolean) => {
      if (head) { g.fillStyle = PALE; g.fillRect(M, y, width, 6); }
      cells.forEach((c, i) => {
        const r = alignRight.includes(i);
        text(fit(c, ws[i] - 2.4, 3.1, head), r ? xs[i] + ws[i] - 1.2 : xs[i] + 1.2, y + 4.2, 3.1, { bold: head, align: r ? 'right' : 'left', color: head ? MUTED : INK });
      });
      y += 6; rule(y, '#cbd5e1', 0.15);
    };
    need(14); row(heads, true);
    for (const r of rows) { need(6, () => row(heads, true)); row(r, false); }
    y += 6;
  };

  begin();
  text(fit(j.title.trim() || L('형강 절단 지시서', 'Cutting plan'), width - 40, 6, true), M, y + 2, 6, { bold: true });
  text(new Date().toLocaleDateString(isKo ? 'ko-KR' : 'en-US'), right, y + 2, 3.2, { align: 'right', color: MUTED });
  y += 6; rule(y, INK, 0.5); y += 5;
  const first = list.find((x) => x.prep.job)?.prep.job?.input.settings;
  if (first) text(`${L('톱날 두께', 'Kerf')} ${fmtLenU(first.kerfMm, u)}   ·   ${L('끝단 정리', 'End trim')} ${fmtLenU(first.trimMm, u)}   ·   ${L('재사용 잔재 기준', 'Reusable from')} ${fmtLenU(first.minRemnantMm, u)}`, M, y, 3.2, { color: MUTED });
  y += 4.6;
  text(L('중량은 규격 치수로 계산한 이론값입니다. 자르기 전에 원자재 실제 길이와 도면 치수를 확인하세요.', 'Weights are theoretical, from nominal dimensions. Check actual bar lengths and drawings before cutting.'), M, y, 2.9, { color: MUTED });
  y += 4;

  if (omitted.length) {
    y += 2;
    text(L('⚠ 결과에 들어가지 못한 것', '⚠ Not included in this plan'), M, y, 3.6, { bold: true, color: ALERT }); y += 5;
    for (const line of omitted.flatMap((o) => wrap(o.split(' '), width - 2, 3.2))) { need(4.4); text(line, M + 1, y, 3.2, { color: ALERT }); y += 4.4; }
    y += 1;
  }
  const t = totals(list, u);
  table(
    [L('규격', 'Section'), L('원자재', 'Stock to buy'), L('원자재 중량', 'Stock wt.'), L('부재 중량', 'Parts wt.'), L('수율', 'Yield')],
    [
      ...list.flatMap(({ prep, result: r }) => {
        const w = weightsOf(r, prep.kgm, u);
        const own = r.ownedBars ? [[r.stockCounts.length ? '' : prep.label || '—', `${L('보유 토막', 'Remnants')} × ${r.ownedBars}`, fmtWt(w.owned, u), r.stockCounts.length ? '' : fmtWt(w.parts, u), r.stockCounts.length ? '' : fmtPct(yieldOf(r))]] : [];
        return [...r.stockCounts.map((c, i) => [i ? '' : prep.label || '—', `${fmtLenU(c.stockMm, u)} × ${c.bars}${L('본', '')}`,
          fmtWt(prep.kgm === null ? null : toMeters(c.stockMm * c.bars, u) * prep.kgm, u), i ? '' : fmtWt(w.parts, u), i ? '' : fmtPct(yieldOf(r))]), ...own];
      }),
      [t.ownedBars ? L('합계 (새 자재)', 'Total (new stock)') : L('합계', 'Total'), `${t.bars}${L('본', ' bars')} · ${fmtTotalLen(t.stockLen, u)}`, t.unknown ? '—' : fmtWt(t.weights.stock, u), t.unknown ? '—' : fmtWt(t.weights.parts, u), fmtPct(t.yield)],
    ],
    [34, 34, 22, 22, 13], [2, 3, 4],
  );

  for (const { prep, result: r } of list) {
    const marks = markMap(prep, r), ranges = barRanges(r, isKo), joints = spliceLines(prep, r, isKo);
    const lengths = [...new Set(r.patterns.flatMap((p) => p.cuts.map((c) => c.lengthMm)))].sort((a, b) => b - a);
    const longest = Math.max(...r.patterns.map((p) => p.stockMm), 1);
    const trim = prep.job?.input.settings.trimMm ?? 0;
    const title = (more: boolean) => { text(fit(`${prep.label || L('규격 없음', 'Section')}${more ? L(' (이어서)', ' (cont.)') : ''}`, width - 60, 4.6, true), M, y + 3, 4.6, { bold: true }); };
    need(34);
    title(false);
    text(statusText(r, isKo), right, y + 3, 3.1, { align: 'right', color: MUTED });
    y += 7;
    if (joints.length) {
      need(9.4, () => { title(true); y += 7; });
      text(L('이어붙이는 부재 — 이음 위치와 용접 방법은 설계 확인 필요', 'Spliced parts — joint location and weld need approval'), M, y + 2, 3.3, { bold: true, color: ALERT }); y += 6;
      for (const line of joints.flatMap((o) => wrap(o.split(' '), width - 2, 3.2))) { need(4.4, () => { title(true); y += 7; }); text(line, M + 1, y + 0.6, 3.2); y += 4.4; }
      y += 2;
    }
    r.patterns.forEach((p, i) => {
      const order = cutOrder(p), words = order.map((c, k) => `[${marks.get(c.partId)}] ${fmtLenU(c.lengthMm, u)} × ${c.count}${k < order.length - 1 ? '  +' : ''}`);
      const at = markLines(prep, r, p);
      const lines = wrap(words, width - 8, 3.2);
      // 사선: 톱 앞에서 바로 표시할 수 있게 위·아래 모서리 위치를 적는다
      if (at.length) lines.push(...wrap([L('표시 위치(위 | 아래):', 'Marks (top | bottom):'), ...at.map((q, k) => `${k + 1}.${q.mark} ${fmtLen(q.high[0], u)}→${fmtLen(q.high[1], u)} | ${fmtLen(q.low[0], u)}→${fmtLen(q.low[1], u)}${k < at.length - 1 ? '  /' : ''}`)], width - 8, 3.2));
      need(14 + Math.min(lines.length, 4) * 4.4, () => { title(true); y += 7; });
      // 확인 칸 + 본 번호
      g.strokeStyle = INK; g.lineWidth = 0.25; g.strokeRect(M, y - 0.2, 3.4, 3.4);
      text(`${ranges[i]}   ${p.owned ? L('보유 토막 ', 'Remnant ') : ''}${fmtLenU(p.stockMm, u)}${p.bars > 1 ? ` × ${p.bars}${L('본', ' bars')}` : ''}`, M + 5, y + 2.7, 3.5, { bold: true });
      text(`${L('톱질', 'Cuts')} ${p.kerfs}   ${L('잔재', 'Remnant')} ${fmtLenU(p.remnantMm, u)}`, right, y + 2.7, 3.2, { align: 'right', color: MUTED });
      y += 4.8;
      const barW = width * Math.max(0.12, p.stockMm / longest), k = barW / p.stockMm, h = 6;
      let x = M;
      if (trim > 0) { g.fillStyle = LINE; g.fillRect(x, y, trim * k, h); x += trim * k; }
      const kerf = prep.job?.input.settings.kerfMm ?? 0;
      const paint = (len: number, corners: [number, number][], label: string, w1: number, mid: number) => {
        g.fillStyle = FILLS[Math.max(0, lengths.indexOf(len)) % FILLS.length]; g.strokeStyle = INK; g.lineWidth = 0.15;
        g.beginPath(); corners.forEach(([cx, cy], n) => (n ? g.lineTo(cx, cy) : g.moveTo(cx, cy))); g.closePath(); g.fill(); g.stroke();
        if (measure(label, 2.9) < w1 - 1) text(label, mid, y + 4.1, 2.9, { align: 'center' });
      };
      at.forEach((q, n) => {
        const len = p.pieces![n].lengthMm, inner = (Math.min(q.low[1], q.high[1]) - Math.max(q.low[0], q.high[0])) * k;
        paint(len, [[M + q.high[0] * k, y], [M + q.high[1] * k, y], [M + q.low[1] * k, y + h], [M + q.low[0] * k, y + h]], fmtLen(len, u), inner, M + ((q.low[0] + q.low[1] + q.high[0] + q.high[1]) / 4) * k);
      });
      if (!at.length) for (const c of p.cuts) for (let q = 0; q < c.count; q++) {
        const pw = c.lengthMm * k;
        paint(c.lengthMm, [[x, y], [x + pw, y], [x + pw, y + h], [x, y + h]], fmtLen(c.lengthMm, u), pw, x + pw / 2);
        x += pw + kerf * k;
      }
      g.strokeStyle = INK; g.lineWidth = 0.3; g.strokeRect(M, y, barW, h);
      y += h + 4;
      // 한 본에 부재 종류가 아주 많으면 목록이 다음 쪽으로 이어진다
      for (const line of lines) {
        need(4.4, () => { title(true); y += 7; text(`${ranges[i]} ${L('이어서', 'cont.')}`, M, y + 2.7, 3.5, { bold: true }); y += 7; });
        text(line, M + 1, y, 3.2); y += 4.4;
      }
      y += 2.2;
    });
    table(
      [L('번호', 'Mark'), L('길이', 'Length'), L('수량', 'Qty'), L('1개 중량', 'Each'), L('합계 중량', 'Total')],
      prep.parts.map((p) => {
        const each = prep.kgm === null ? null : toMeters(partMean(prep, r, p), u) * prep.kgm;
        return [partMark(r, p, isKo), `${fmtLenU(p.len, u)}${p.a1 || p.a2 ? ` ∠${angleText(p, isKo)}` : ''}`, p.qty.toLocaleString('en-US'), fmtWt(each, u), fmtWt(each === null ? null : each * p.qty, u)];
      }),
      prep.depth ? [26, 40, 10, 16, 18] : [34, 22, 12, 18, 20], [1, 2, 3, 4],
    );
    y += 2;
  }
  flush();
  doc.save(`${fileName}.pdf`);
}
