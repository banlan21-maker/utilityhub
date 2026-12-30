'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { ClipboardPaste, Copy, FileDown, FileSpreadsheet, Plus, RotateCcw } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import { ui } from '@/app/components/ui';
import { trackToolAction } from '@/lib/track';
import SectionCard from './SectionCard';
import ResultView from './ResultView';
import { issueText } from './text';
import {
  BAR_SHAPES, MATERIALS, applyPaste, autoMarks, convertJob, defaultJob, fmtPct, fmtTotalLen, fmtWt, newId, newSection, omissions, parsePaste, parseSpec, prepare, totals,
  type JobOutput, type JobState, type NestJob, type SectionResult, type Units,
} from './model';
import s from './cut-list-optimizer.module.css';

const STORE_KEY = 'utilhub-cut-list-v1';

/** 저장된 값이 옛 형식이거나 깨졌으면 쓰지 않는다 */
function readSaved(): JobState | null {
  try {
    const j = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as JobState | null;
    const str = (v: unknown) => typeof v === 'string';
    const ok = !!j && (j.units === 'metric' || j.units === 'imperial') && [j.title, j.kerf, j.trim, j.minRemnant].every(str) && Array.isArray(j.sections) && j.sections.length > 0
      && j.sections.every((x) => str(x.id) && str(x.shape) && str(x.name) && str(x.unitWt) && str(x.customStock) && str(x.orderMin) && str(x.orderMax) && str(x.orderStep)
        && !!x.dims && typeof x.dims === 'object' && Object.values(x.dims).every(str) && Array.isArray(x.stocks) && x.stocks.every((n) => Number.isFinite(n))
        && Array.isArray(x.parts) && x.parts.length > 0 && x.parts.every((p) => str(p.id) && str(p.mark) && str(p.len) && str(p.qty))
        && BAR_SHAPES.includes(x.shape) && MATERIALS.some((m) => m.id === x.material) && ['std', 'order'].includes(x.stockMode)
        && (x.alt === undefined || (Array.isArray(x.alt?.stocks) && x.alt.stocks.every((n) => Number.isFinite(n)) && [x.alt.orderMin, x.alt.orderMax, x.alt.orderStep].every(str)))
        && [x.miter, x.splice].every((v) => v === undefined || typeof v === 'boolean') && (x.face === undefined || str(x.face)) && x.parts.every((p) => p.dir === undefined || p.dir === 'opp' || p.dir === 'par')
        && [x.minPiece, x.gap, x.faceDim, ...x.parts.flatMap((p) => [p.a1, p.a2])].every((v) => v === undefined || str(v))
        && (x.owned === undefined || (Array.isArray(x.owned) && x.owned.every((o) => str(o?.id) && str(o.len) && str(o.qty)))));
    const ids = ok ? [...j.sections.map((x) => x.id), ...j.sections.flatMap((x) => [...x.parts, ...(x.owned ?? [])].map((p) => p.id))] : [];
    if (new Set(ids).size !== ids.length || ids.some((v) => !/^[\w-]+$/.test(v))) return null;
    return ok ? j : null;
  } catch { return null; }
}

const sample = (units: Units, isKo: boolean): JobState => {
  const base = defaultJob(units);
  const rows = (list: [string, string, string][]) => list.map(([mark, len, qty]) => ({ id: newId(), mark, len, qty }));
  if (units === 'metric') {
    return {
      ...base, title: isKo ? '예시 — 가대 제작' : 'Example — support frame',
      sections: [
        { ...newSection(units), ...parseSpec('H-200x100x5.5x8', units)!, stocks: [8, 10, 12], parts: rows([['A1', '2190', '18'], ['A2', '1425', '36'], ['A3', '2070', '30'], ['A4', '4300', '4']]) },
        { ...newSection(units, 'angle'), ...parseSpec('L-50x50x5', units)!, stocks: [6], parts: rows([['B1', '850', '24'], ['B2', '1240', '16']]) },
      ],
    };
  }
  return {
    ...base, title: 'Example — platform frame',
    sections: [
      { ...newSection(units), ...parseSpec('W8x31', units)!, stocks: [20, 40], parts: rows([['A1', `12' 6`, '8'], ['A2', `7' 3 1/2`, '14'], ['A3', `4' 8`, '20']]) },
      { ...newSection(units, 'angle'), ...parseSpec('L3x3x1/4', units)!, stocks: [20], parts: rows([['B1', `2' 9`, '24'], ['B2', `4' 1`, '16']]) },
    ],
  };
};

export default function CutListClient({ header, seo }: { header: React.ReactNode; seo?: React.ReactNode }) {
  const isKo = useLocale() === 'ko';
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const [job, setJob] = useState<JobState | null>(null);
  const [picks, setPicks] = useState<Record<string, { stock: number }>>({});
  const [paste, setPaste] = useState('');
  const [pasteMsg, setPasteMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [outputs, setOutputs] = useState<{ key: string; done: boolean; byId: Record<string, JobOutput> }>({ key: '', done: true, byId: {} });
  const [failed, setFailed] = useState(false);
  const [unitNote, setUnitNote] = useState(false);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState<'' | 'pdf' | 'xlsx'>('');
  const msgTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // 저장된 입력 복원 — 서버 화면과 어긋나지 않게 마운트 뒤에
  useEffect(() => {
    void Promise.resolve().then(() => setJob((cur) => cur ?? readSaved() ?? defaultJob(isKo ? 'metric' : 'imperial')));
  }, [isKo]);
  useEffect(() => {
    if (!job) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(job)); } catch { /* 저장 못 해도 계산은 그대로 */ }
  }, [job]);
  useEffect(() => () => clearTimeout(msgTimer.current), []);

  const prepared = useMemo(() => (job ? prepare(job) : []), [job]);
  // 번호·규격 이름만 바뀌면 다시 계산하지 않도록, 계산에 쓰는 값만으로 열쇠를 만든다
  const jobsKey = useMemo(() => JSON.stringify(prepared.map((p) => p.job).filter(Boolean)), [prepared]);

  useEffect(() => {
    const jobs = JSON.parse(jobsKey) as NestJob[];
    if (!jobs.length) return;
    let worker: Worker | null = null, stop = false;
    const put = (o: JobOutput) => setOutputs((prev) => ({ key: jobsKey, done: false, byId: { ...(prev.key === jobsKey ? prev.byId : {}), [o.key]: o } }));
    const finish = () => { setFailed(false); setOutputs((prev) => (prev.key === jobsKey ? { ...prev, done: true } : prev)); };
    // 작업자를 못 쓰는 환경에서는 화면에서 바로 계산한다
    const inline = async () => {
      try {
        const { runJob } = await import('./runJob');
        for (const x of jobs) { if (stop) return; put(runJob(x)); await new Promise((r) => setTimeout(r)); }
        if (!stop) finish();
      } catch { if (!stop) setFailed(true); }
    };
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('./nest.worker.ts', import.meta.url));
        worker.onmessage = (e: MessageEvent<JobOutput | 'done'>) => { if (e.data === 'done') { finish(); worker?.terminate(); } else put(e.data); };
        worker.onerror = () => { worker?.terminate(); worker = null; if (!stop) void inline(); };
        worker.postMessage(jobs);
      } catch { void inline(); }
    }, 350);
    return () => { stop = true; clearTimeout(timer); worker?.terminate(); };
  }, [jobsKey]);

  const ready = outputs.key === jobsKey && outputs.done;
  const list: SectionResult[] = useMemo(() => (outputs.key !== jobsKey ? [] : prepared.flatMap((prep) => {
    const o = prep.job && outputs.byId[prep.section.id];
    if (!o) return [];
    const want = picks[prep.section.id]?.stock;
    const picked = Math.max(0, o.candidates.findIndex((c) => c.stockMm === want));
    const result = o.result ?? o.candidates[picked]?.result;
    return result ? [{ prep, result, candidates: o.candidates, picked }] : [];
  })), [outputs, jobsKey, prepared, picks]);

  if (!job) {
    // 서버와 첫 화면: 제목·도움말은 그대로 보이고 입력칸만 잠깐 뒤에 나온다
    return (
      <div className={s.container}>
        <NavigationActions />
        {header}
        <section className={`${ui.card} ${s.loading}`} aria-busy="true"><p className={s.hint}>{L('입력칸을 준비하고 있습니다…', 'Loading the form…')}</p></section>
        {seo}
      </div>
    );
  }

  const u = job.units;
  const set = (patch: Partial<JobState>) => setJob({ ...job, ...patch });
  const flash = (t: string) => { setMsg(t); clearTimeout(msgTimer.current); msgTimer.current = setTimeout(() => setMsg(''), 3000); };
  const marks = autoMarks(job);
  const hasParts = prepared.some((p) => p.parts.length > 0);
  const hasJobs = jobsKey !== '[]';
  const omitted = ready || !hasJobs ? omissions(prepared, list, isKo) : [];
  const t = totals(list, u);
  const fileName = () => (job.title.trim() || L('절단지시서', 'cut-list')).replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);

  const onPaste = () => {
    const { rows, bad } = parsePaste(paste, u, job.sections.some((x) => x.miter));
    if (rows.length) { setJob(applyPaste(job, rows)); setPaste(bad.join('\n')); }
    setPasteMsg(!rows.length ? { ok: false, text: L('읽을 수 있는 줄이 없습니다. 규격, 길이, 수량 순서인지 확인하세요.', 'No readable rows. Check the order: section, length, quantity.') }
      : bad.length ? { ok: false, text: L(`${rows.length}줄을 넣었습니다. 못 읽은 ${bad.length}줄은 칸에 남겨 두었습니다.`, `Added ${rows.length} rows. ${bad.length} unreadable rows are still in the box.`) }
        : { ok: true, text: L(`${rows.length}줄을 넣었습니다.`, `Added ${rows.length} rows.`) });
  };
  const onCopy = async () => {
    try {
      const { resultText } = await import('./exportSheets');
      await navigator.clipboard.writeText(`${resultText(job, list, omitted, isKo)}\nhttps://www.theutilhub.com/${isKo ? 'ko' : 'en'}/utilities/utility/cut-list-optimizer`);
      trackToolAction('copy'); flash(L('✓ 결과를 복사했습니다', '✓ Copied'));
    } catch { flash(L('복사하지 못했습니다', 'Copy failed')); }
  };
  const onSave = async (kind: 'pdf' | 'xlsx') => {
    setSaving(kind);
    try {
      if (kind === 'pdf') await (await import('./exportPdf')).savePdf(job, list, omitted, isKo, fileName());
      else await (await import('./exportSheets')).saveExcel(job, list, omitted, isKo, fileName());
      trackToolAction('download'); flash(L('✓ 파일을 내려받았습니다', '✓ File saved'));
    } catch (e) { console.error(e); flash(L('파일을 만들지 못했습니다', 'Could not create the file')); }
    setSaving('');
  };
  const reset = (next: JobState) => { setJob(next); setPicks({}); setPasteMsg(null); setUnitNote(false); };
  const dirty = job.sections.some((x) => x.parts.some((p) => p.len.trim() || p.qty.trim()));
  const ask = () => !dirty || window.confirm(L('지금 넣은 내용을 지울까요?', 'Clear what you have entered?'));
  const omittedBox = omitted.length > 0 && (
    <div className={`${ui.notice} ${ui.red}`} role="status"><div>
      <strong>{L('결과에 들어가지 못한 부재가 있습니다', 'Some parts are not in this plan')}</strong>
      <ul className={s.omitted}>{omitted.map((o) => <li key={o}>{o}</li>)}</ul>
    </div></div>
  );
  const lenUnit = u === 'metric' ? 'mm' : L('인치', 'ft / in');

  return (
    <div className={s.container}>
      <NavigationActions />
      {header}

      <section className={`${ui.card} ${s.card}`}>
        <div className={s.step}>STEP 1</div>
        <h2 className={ui.cardTitle}>{L('무엇을 자르나요?', 'What are you cutting?')}</h2>
        <div className={s.fields}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="cl-title">{L('작업 이름 (선택)', 'Job name (optional)')}</label>
            <input id="cl-title" className={ui.input} value={job.title} maxLength={80} autoComplete="off" placeholder={L('PDF 제목으로 들어갑니다', 'Used as the PDF title')} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className={ui.field}>
            <span className={ui.label}>{L('단위', 'Units')}</span>
            <div className={ui.chips} role="group" aria-label={L('단위', 'Units')}>
              {(['metric', 'imperial'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={u === v} className={`${ui.chip} ${u === v ? ui.chipActive : ''}`} onClick={() => { if (v === u) return; setUnitNote(job.sections.some((x) => !x.alt)); setJob(convertJob(job, v)); setPicks({}); }}>
                  {v === 'metric' ? 'mm · kg' : L('ft·in · lb', 'ft-in · lb')}
                </button>
              ))}
            </div>
          </div>
        </div>
        {unitNote && <div className={`${ui.notice} ${ui.amber}`} role="status"><div>{L('부재 길이는 그대로 환산했습니다. 원자재 길이는 바꾼 단위에서 흔히 파는 길이로 골라 두었으니 규격마다 확인하세요. 단위를 되돌리면 전에 고른 길이로 돌아갑니다.', 'Part lengths were converted. Stock lengths were set to common sizes in the new units, so check them for each section. Switch back to restore your earlier choice.')}</div></div>}
        <div className={s.actions}>
          <button type="button" className={`${ui.button} ${ui.secondary}`} aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)}><ClipboardPaste aria-hidden />{L('엑셀에서 붙여넣기', 'Paste from Excel')}</button>
          <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => { if (ask()) reset(sample(u, isKo)); }}>{L('예시 넣기', 'Load example')}</button>
          <button type="button" className={`${ui.button} ${ui.ghost}`} onClick={() => { if (ask()) reset(defaultJob(u)); }}><RotateCcw aria-hidden />{L('모두 지우기', 'Clear all')}</button>
        </div>
        {pasteOpen && (
          <div className={s.paste}>
            <label className={ui.label} htmlFor="cl-paste">{L('엑셀 칸 순서: 규격, 길이, 수량, 부재번호(선택), 왼쪽 각도·오른쪽 각도(사선일 때)', 'Columns: section, length, quantity, mark (optional), left and right angle (miters only)')}</label>
            <textarea id="cl-paste" className={`${ui.input} ${s.textarea}`} rows={5} value={paste} spellCheck={false}
              placeholder={u === 'metric' ? 'H-200x100x5.5x8\t2190\t18\tA1\nL-50x50x5\t850\t24\tB1' : `W8x31\t12' 6\t8\tA1\nL3x3x1/4\t2' 9\t24\tB1`} onChange={(e) => setPaste(e.target.value)} />
            <p className={s.hint}>{L('규격이 같은 줄끼리 자동으로 묶습니다. 규격 칸 없이 길이와 수량만 붙여넣으면 마지막 규격에 들어갑니다. 각도는 사선 절단을 켰거나, 제목 줄에 각도가 있거나, 45°처럼 적었을 때만 읽습니다.', 'Rows with the same section are grouped. Rows with only length and quantity go to the last section. Angles are read when Miter cuts is on, the header names them, or they carry a ° sign.')}</p>
            <button type="button" className={`${ui.button} ${ui.primary} ${s.self_start}`} disabled={!paste.trim()} onClick={onPaste}>{L('목록에 넣기', 'Add rows')}</button>
            {pasteMsg && <div className={`${ui.notice} ${pasteMsg.ok ? ui.green : ui.amber}`} role="status"><div>{pasteMsg.text}</div></div>}
          </div>
        )}
      </section>

      {job.sections.map((x, i) => (
        <SectionCard key={x.id} index={i} x={x} units={u} isKo={isKo} prep={prepared[i]} autoMark={(id) => marks.get(id) ?? ''}
          onChange={(next) => setJob({ ...job, sections: job.sections.map((q) => (q.id === next.id ? next : q)) })}
          onRemove={job.sections.length > 1 ? () => setJob({ ...job, sections: job.sections.filter((q) => q.id !== x.id) }) : undefined} />
      ))}
      <button type="button" className={`${ui.button} ${ui.secondary} ${s.add_section}`} onClick={() => setJob({ ...job, sections: [...job.sections, newSection(u)] })}><Plus aria-hidden />{L('다른 규격 추가', 'Add another section')}</button>

      <section className={`${ui.card} ${s.card}`}>
        <div className={s.step}>STEP 2</div>
        <h2 className={ui.cardTitle}>{L('절단 조건', 'Cutting conditions')}</h2>
        <div className={s.row3}>
          {([
            ['kerf', L('톱날 두께', 'Saw kerf'), L('한 번 자를 때 없어지는 길이', 'Lost on every cut')],
            ['trim', L('끝단 정리', 'End trim'), L('1본마다 먼저 버리는 길이 (양끝 합계)', 'Cut off each bar first, both ends together')],
            ['minRemnant', L('재사용할 최소 잔재', 'Shortest reusable remnant'), L('이보다 짧으면 고철로 셉니다', 'Anything shorter counts as scrap')],
          ] as const).map(([k, label, hint]) => (
            <div key={k} className={ui.field}>
              <label className={ui.label} htmlFor={`cl-${k}`}>{label}</label>
              <div className={ui.inputGroup}>
                <input id={`cl-${k}`} className={ui.input} autoComplete="off" inputMode={u === 'metric' ? 'decimal' : 'text'} value={job[k]} onChange={(e) => set({ [k]: e.target.value })} />
                <span className={ui.unit}>{lenUnit}</span>
              </div>
              <p className={ui.hint}>{hint}</p>
            </div>
          ))}
        </div>
        {prepared.some((p) => p.issues.includes('settings')) && <div className={`${ui.notice} ${ui.amber}`} role="status"><div>{issueText('settings', isKo)}</div></div>}
      </section>

      <section className={`${ui.card} ${s.card}`} aria-busy={hasJobs && !ready}>
        <div className={s.step}>STEP 3</div>
        <h2 className={ui.cardTitle}>{L('필요 본수와 절단 배치', 'Bars needed and cut plan')}</h2>
        {!hasParts || !hasJobs ? (
          <>{omittedBox}<p className={s.hint}>{L('부재 길이와 수량을 넣으면 필요한 원자재 본수와 본마다 자르는 순서가 나옵니다. 처음이면 STEP 1 의 "예시 넣기"를 눌러 보세요.', 'Enter part lengths and quantities to see how many bars to buy and how to cut each one. New here? Press “Load example” in STEP 1.')}</p></>
        ) : failed ? (
          <div className={`${ui.notice} ${ui.red}`}><div>{L('계산하지 못했습니다. 화면을 새로고침한 뒤 다시 해 보세요. 넣은 내용은 남아 있습니다.', 'The calculation failed. Reload the page and try again. Your entries are saved.')}</div></div>
        ) : !ready ? (
          <p className={s.hint} role="status">{L('배치를 계산하고 있습니다… (길면 6초)', 'Working out the cut plan… (up to 6 seconds)')}</p>
        ) : !list.length ? (
          <>{omittedBox}<p className={s.hint}>{L('배치할 수 있는 부재가 없습니다. 주문 길이 범위를 부재보다 길게 넓혀 보세요.', 'Nothing could be placed. Widen the order range so it is longer than the parts.')}</p></>
        ) : (
          <>
            <div className={s.big_grid} aria-live="polite">
              <div className={`${ui.result} ${s.big}`}><div className={ui.resultLabel}>{t.ownedBars ? L('새로 살 원자재', 'New bars to buy') : L('필요한 원자재', 'Bars needed')}</div><div className={ui.resultValue}>{t.bars.toLocaleString('en-US')}{L('본', '')}</div></div>
              <div className={`${ui.result} ${s.big}`}><div className={ui.resultLabel}>{t.hasWt ? L('원자재 중량', 'Stock weight') : L('원자재 길이', 'Stock length')}</div><div className={ui.resultValue}>{t.hasWt ? fmtWt(t.weights.stock, u) : fmtTotalLen(t.stockLen, u)}</div></div>
              <div className={`${ui.result} ${s.big}`}><div className={ui.resultLabel}>{t.hasWt ? L('절단 후 부재 중량', 'Finished parts') : L('부재 길이', 'Parts length')}</div><div className={ui.resultValue}>{t.hasWt ? fmtWt(t.weights.parts, u) : fmtTotalLen(t.partLen, u)}</div></div>
              <div className={`${ui.result} ${s.big}`}><div className={ui.resultLabel}>{L('수율', 'Yield')}</div><div className={ui.resultValue}>{fmtPct(t.yield)}</div></div>
            </div>
            {t.unknown && t.hasWt && <div className={`${ui.notice} ${ui.amber}`}><div>{L('단위중량을 모르는 규격이 있어 중량 합계에서 빠졌습니다.', 'Sections without a unit weight are left out of the weight totals.')}</div></div>}
            {omittedBox}
            <div className={s.actions}>
              <button type="button" className={`${ui.button} ${ui.primary}`} disabled={!!saving} onClick={() => onSave('pdf')}><FileDown aria-hidden />{saving === 'pdf' ? L('만드는 중…', 'Creating…') : L('PDF 내려받기', 'Download PDF')}</button>
              <button type="button" className={`${ui.button} ${ui.secondary}`} disabled={!!saving} onClick={() => onSave('xlsx')}><FileSpreadsheet aria-hidden />{L('엑셀', 'Excel')}</button>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={onCopy}><Copy aria-hidden />{L('결과 복사', 'Copy')}</button>
              <span className={s.msg} role="status">{msg}</span>
            </div>
            <ResultView list={list} units={u} isKo={isKo} onPick={(sid, i) => {
              const c = list.find((x) => x.prep.section.id === sid)?.candidates[i];
              if (c) setPicks((p) => ({ ...p, [sid]: { stock: c.stockMm } }));
            }} />
            <p className={s.hint}>{L('중량은 규격 치수와 재질 밀도로 계산한 이론값입니다. 자르기 전에 원자재 실제 길이와 도면 치수를 확인하세요.', 'Weights are theoretical, from nominal dimensions and density. Check actual bar lengths and drawings before cutting.')}</p>
          </>
        )}
      </section>

      <ShareBar title={L('형강 절단 배치 계산기', 'Steel Cut List Optimizer')} description={L('H빔·앵글·환봉을 몇 본 사서 어떻게 잘라야 덜 버리는지 계산해 보세요.', 'Find how many bars to buy and how to cut them with the least waste.')} />
      <RelatedTools toolId="utilities/utility/cut-list-optimizer" />
      {seo}
    </div>
  );
}
