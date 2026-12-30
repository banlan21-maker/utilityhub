'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Download, Dumbbell, Table2, TrendingUp } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import ShareBar from '@/app/components/ShareBar';
import RelatedTools from '@/app/components/RelatedTools';
import { ui } from '@/app/components/ui';
import {
  BARS, DEFAULT_STOCK, FORMULAS, MAX_PAIRS, MAX_REPS, MAX_WEIGHT, PERCENT_ROWS, PLATES,
  convert, makeLoader, oneRepMax, round1, weightForReps, type FormulaId, type Stock, type Unit,
} from '@/lib/oneRepMax';
import PlateStack from './PlateStack';
import { drawStory } from './storyImage';
import s from './gym.module.css';

const STORE_KEY = 'utilhub-gym-plate-v1';

interface State {
  unit: Unit;
  weight: string;
  reps: string;
  target: string;
  formula: FormulaId;
  /** 고른 바 무게 또는 'custom' */
  bar: Record<Unit, string>;
  custom: Record<Unit, string>;
  stock: Record<Unit, Stock>;
  /** 단위를 바꾸기 전 값 — 되돌리면 반올림 없이 원래 숫자로 */
  back?: { weight: string; target: string; asWeight: string; asTarget: string };
}

const initial = (isKo: boolean): State => ({
  unit: isKo ? 'kg' : 'lb',
  weight: isKo ? '100' : '225',
  reps: '5',
  target: isKo ? '100' : '225',
  formula: 'epley',
  bar: { kg: '20', lb: '45' },
  custom: { kg: '', lb: '' },
  stock: DEFAULT_STOCK,
});

/** 저장된 값이 깨졌거나 옛 형식이면 쓰지 않는다 */
function readSaved(): State | null {
  try {
    const j = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as State | null;
    const str = (v: unknown) => typeof v === 'string';
    const num = (v: unknown) => str(v) && /^\d*\.?\d*$/.test(v as string);
    if (!j || !['kg', 'lb'].includes(j.unit) || ![j.weight, j.reps, j.target].every(num) || !FORMULAS.some((f) => f.id === j.formula)) return null;
    for (const u of ['kg', 'lb'] as const) {
      if (j.bar?.[u] !== 'custom' && !BARS[u].map(String).includes(j.bar?.[u])) return null;
      if (!num(j.custom?.[u])) return null;
      if (!PLATES[u].every((p) => { const n = j.stock?.[u]?.[p.w]; return n === null || (Number.isInteger(n) && n! >= 0 && n! <= MAX_PAIRS); })) return null;
    }
    const back = j.back && [j.back.weight, j.back.target, j.back.asWeight, j.back.asTarget].every(num) ? j.back : undefined;
    return { back, unit: j.unit, weight: j.weight, reps: j.reps, target: j.target, formula: j.formula, bar: j.bar, custom: j.custom, stock: j.stock };
  } catch { return null; }
}

const fmt = (v: number) => String(Math.round(v * 100) / 100);
/** 목표 칸에 넣을 값 — 화면 표시처럼 둘째 자리에서 자르면 한 단계 아래 조합이 나올 수 있다 */
const exact = (v: number) => String(Number(v.toFixed(6)));
/** 한쪽 장수가 이보다 많으면 그림이 알아볼 수 없게 작아져 그리지 않는다 */
const MAX_DRAWN = 30;

export default function GymPlateCalcClient({ header, seo }: { header: React.ReactNode; seo?: React.ReactNode }) {
  const isKo = useLocale() === 'ko';
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const [st, setSt] = useState<State>(() => initial(isKo));
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<'percent' | 'reps'>('percent');
  const [imageMsg, setImageMsg] = useState('');
  const plateCard = useRef<HTMLDivElement>(null);

  // 저장된 입력 복원 — 서버 화면과 어긋나지 않게 마운트 뒤에
  useEffect(() => {
    void Promise.resolve().then(() => { const saved = readSaved(); if (saved) setSt(saved); setReady(true); });
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch { /* 저장 못 해도 계산은 그대로 */ }
  }, [st, ready]);

  const { unit, formula } = st;
  const set = (patch: Partial<State>) => { setImageMsg(''); setSt((cur) => ({ ...cur, ...patch })); };
  const switchUnit = (to: Unit) => {
    if (to === unit) return;
    const conv = (t: string) => (t.trim() === '' || !Number.isFinite(Number(t)) ? t : String(round1(convert(Number(t), unit, to))));
    const b = st.back;
    const weight = b && b.asWeight === st.weight ? b.weight : conv(st.weight);
    const target = b && b.asTarget === st.target ? b.target : conv(st.target);
    set({ unit: to, weight, target, back: { weight: st.weight, target: st.target, asWeight: weight, asTarget: target } });
  };

  // ── 1RM ──
  const max = MAX_WEIGHT[unit];
  const w = Number(st.weight), r = Number(st.reps);
  const filled = st.weight.trim() !== '' && st.reps.trim() !== '';
  const rmError = st.weight.trim() !== '' && !(w > 0 && w <= max) ? L(`무게는 0보다 크고 ${max}${unit} 이하로 넣어 주세요.`, `Enter a weight above 0 and up to ${max} ${unit}.`)
    : st.reps.trim() !== '' && !(Number.isInteger(r) && r >= 1 && r <= MAX_REPS) ? L(`반복 횟수는 1~${MAX_REPS}회 사이의 정수로 넣어 주세요. 그보다 많으면 추정이 크게 어긋납니다.`, `Enter whole reps from 1 to ${MAX_REPS}. Estimates drift too far beyond that.`)
    : '';
  const rm = filled && !rmError ? oneRepMax(formula, w, r) : null;
  const all = rm === null ? [] : FORMULAS.map((f) => oneRepMax(f.id, w, r));

  // ── 원판 ──
  const isCustom = st.bar[unit] === 'custom';
  const barText = isCustom ? st.custom[unit] : st.bar[unit];
  const bar = Number(barText);
  const barMax = unit === 'lb' ? 200 : 100;
  const barOk = barText.trim() !== '' && bar >= 0 && bar <= barMax;
  const stock = st.stock[unit];
  const loader = useMemo(() => (barOk ? makeLoader(unit, bar, stock) : null), [barOk, unit, bar, stock]);
  const target = Number(st.target);
  const hasTarget = st.target.trim() !== '';
  const plateError = !barOk ? L(`바 무게를 0~${barMax}${unit} 사이로 넣어 주세요.`, `Enter a bar weight from 0 to ${barMax} ${unit}.`)
    : !hasTarget ? ''
    : !(target > 0 && target <= max) ? L(`목표 무게는 0보다 크고 ${max}${unit} 이하로 넣어 주세요.`, `Enter a target above 0 and up to ${max} ${unit}.`)
    : target < bar ? L(`목표 무게가 빈 바(${fmt(bar)}${unit})보다 가볍습니다.`, `The target is lighter than the empty bar (${fmt(bar)} ${unit}).`)
    : '';
  const load = loader && hasTarget && !plateError ? loader.below(target) : null;
  const drawn = !!load && load.perSide.reduce((n, p) => n + p.count, 0) <= MAX_DRAWN;
  const diff = load ? Math.round((target - load.total) * 100) / 100 : 0;
  const next = load && diff > 0 ? loader!.above(target) : null;
  const stockChanged = PLATES[unit].some((p) => stock[p.w] !== DEFAULT_STOCK[unit][p.w]);
  const weightText = (v: number) => (isKo ? `${fmt(v)}${unit}` : `${fmt(v)} ${unit}`);

  const rows = rm === null ? [] : view === 'percent'
    ? PERCENT_ROWS.map((p) => ({ key: `${p.pct}%`, weight: (rm * p.pct) / 100, extra: p.reps ? L(`약 ${p.reps}회`, `${p.reps}`) : L('15회 이상', '15+') }))
    : Array.from({ length: 12 }, (_, i) => ({ key: L(`${i + 1}회`, `${i + 1} rep${i ? 's' : ''}`), weight: weightForReps(formula, rm, i + 1), extra: `${Math.round((weightForReps(formula, rm, i + 1) / rm) * 100)}%` }));

  const showPlates = (total: number) => {
    set({ target: exact(total) });
    plateCard.current?.focus({ preventScroll: true });
    plateCard.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const saveImage = async () => {
    try {
      const blob = await drawStory({
        unit,
        title: L('1RM · 바벨 원판 계산기', '1RM & Plate Calculator'),
        rm: rm === null ? null : {
          label: L('예상 1RM', 'Estimated 1RM'),
          value: `${round1(rm)} ${unit}`,
          note: L(`${weightText(w)} × ${r}회 · ${FORMULAS.find((f) => f.id === formula)!.name} 식`, `${weightText(w)} × ${r} · ${FORMULAS.find((f) => f.id === formula)!.name}`),
        },
        load: load && {
          label: L('바벨 총 무게', 'Loaded barbell'),
          value: `${fmt(load.total)} ${unit}`,
          sideTitle: L(`한쪽 원판 (바 ${weightText(bar)})`, `Plates per side (${weightText(bar)} bar)`),
          side: load.perSide.length ? load.perSide.map((p) => `${p.w} × ${p.count}`) : [L('원판 없음', 'Empty bar')],
          data: drawn ? load : null,
        },
      });
      if (!blob) throw new Error('no image');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `1rm-plates-${load ? fmt(load.total) : round1(rm!)}${unit}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setImageMsg(L('이미지를 저장했습니다.', 'Image saved.'));
    } catch { setImageMsg(L('이미지를 만들지 못했습니다. 다른 브라우저로 다시 해 보세요.', 'The image could not be created. Try another browser.')); }
  };

  return (
    <div className={s.container}>
      <NavigationActions />
      {header}

      <div className={`${ui.segmented} ${s.units}`} role="group" aria-label={L('단위', 'Units')}>
        {(['kg', 'lb'] as const).map((u) => (
          <button key={u} type="button" aria-pressed={unit === u} className={`${ui.segment} ${unit === u ? ui.segmentActive : ''}`} onClick={() => switchUnit(u)}>
            {u === 'kg' ? L('킬로그램 (kg)', 'Kilograms (kg)') : L('파운드 (lb)', 'Pounds (lb)')}
          </button>
        ))}
      </div>

      {/* 1RM */}
      <section className={`${ui.card} ${s.panel}`}>
        <h2 className={ui.cardTitle}><TrendingUp /> {L('1RM 계산', 'One-rep max')}</h2>
        <div className={s.two}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="gym-w">{L(`든 무게 (${unit})`, `Weight lifted (${unit})`)}</label>
            <input id="gym-w" type="number" inputMode="decimal" min="0" step="any" className={`${ui.input} ${ui.inputLg}`} aria-invalid={!!rmError} aria-describedby={rmError ? 'gym-rm-err' : undefined} value={st.weight} onChange={(e) => set({ weight: e.target.value })} />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="gym-r">{L(`반복 횟수 (1~${MAX_REPS}회)`, `Reps (1–${MAX_REPS})`)}</label>
            <input id="gym-r" type="number" inputMode="numeric" min="1" max={MAX_REPS} step="1" className={`${ui.input} ${ui.inputLg}`} aria-invalid={!!rmError} aria-describedby={rmError ? 'gym-rm-err' : undefined} value={st.reps} onChange={(e) => set({ reps: e.target.value })} />
          </div>
        </div>
        <div aria-live="polite">
          {rmError && <p id="gym-rm-err" className={ui.error}>{rmError}</p>}
          {rm !== null && (
            <div className={`${ui.result} ${s.center}`}>
              <p className={ui.resultLabel}>{L('예상 1RM', 'Estimated 1RM')}</p>
              <p className={ui.resultValue}>{round1(rm)} {unit}</p>
              {r > 1 && <p className={ui.hint}>{L(`계산식 4개 범위: ${round1(Math.min(...all))} ~ ${round1(Math.max(...all))}${unit}`, `Range across 4 formulas: ${round1(Math.min(...all))} – ${round1(Math.max(...all))} ${unit}`)}</p>}
            </div>
          )}
        </div>
        {rm !== null && (
          <>
            {r > 1 && (
              <div className={ui.field}>
                <span className={ui.label}>{L('계산식 고르기', 'Choose a formula')}</span>
                <div className={s.formulas}>
                  {FORMULAS.map((f, i) => (
                    <button key={f.id} type="button" aria-pressed={formula === f.id} className={`${ui.chip} ${s.formula} ${formula === f.id ? ui.chipActive : ''}`} onClick={() => set({ formula: f.id })}>
                      <span>{f.name}</span><strong>{round1(all[i])}</strong>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {r === 1 && <p className={ui.hint}>{L('1회를 들었다면 그 무게가 곧 1RM입니다.', 'A single rep is your 1RM, so no formula is applied.')}</p>}
            {r > 10 && <div className={`${ui.notice} ${ui.amber}`}>{L('10회를 넘으면 계산식마다 차이가 커집니다. 더 무거운 무게로 10회 이하를 든 기록을 넣으면 더 믿을 만합니다.', 'Past 10 reps the formulas disagree more. A heavier set of 10 or fewer gives a better estimate.')}</div>}
          </>
        )}
      </section>

      {/* 훈련 무게표 */}
      {rm !== null && (
        <section className={`${ui.card} ${s.panel}`}>
          <h2 className={ui.cardTitle}><Table2 /> {L('훈련 무게표', 'Training weights')}</h2>
          <div className={ui.segmented} role="group" aria-label={L('표 종류', 'Table type')}>
            <button type="button" aria-pressed={view === 'percent'} className={`${ui.segment} ${view === 'percent' ? ui.segmentActive : ''}`} onClick={() => setView('percent')}>{L('강도 (%)별', 'By % of 1RM')}</button>
            <button type="button" aria-pressed={view === 'reps'} className={`${ui.segment} ${view === 'reps' ? ui.segmentActive : ''}`} onClick={() => setView('reps')}>{L('반복 횟수별', 'By reps')}</button>
          </div>
          <div className={s.table_wrap}>
            <table className={s.table}>
              <thead><tr>
                <th>{view === 'percent' ? L('강도', '% 1RM') : L('횟수', 'Reps')}</th>
                <th>{L('계산 무게', 'Weight')}</th>
                <th>{view === 'percent' ? L('가능 횟수', 'Max reps') : L('강도', '% 1RM')}</th>
                <th>{L('바벨로 맞추기', 'On the bar')}</th>
              </tr></thead>
              <tbody>
                {rows.map((x) => {
                  const fit = loader?.below(x.weight);
                  return (
                    <tr key={x.key}>
                      <td>{x.key}</td><td>{round1(x.weight)} {unit}</td><td>{x.extra}</td>
                      <td>{fit && fit.total > 0 && fit.total <= max
                        ? <button type="button" className={`${ui.chip} ${ui.pill}`} aria-label={L(`${weightText(fit.total)} 원판 조합 보기`, `Show plates for ${weightText(fit.total)}`)} onClick={() => showPlates(fit.total)}>{weightText(fit.total)}</button>
                        : <span className={ui.hint}>{barOk && !fit ? L('빈 바보다 가벼움', 'Under bar') : '–'}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={ui.hint}>{L('오른쪽 무게는 아래에서 고른 바와 원판으로 만들 수 있는 값입니다(넘지 않게 내림). 누르면 원판 조합이 나옵니다.', 'The right column is what your bar and plates below can make, rounded down. Tap one to see the plates.')}</p>
        </section>
      )}

      {/* 원판 */}
      <section className={`${ui.card} ${s.panel} ${s.anchor}`} ref={plateCard} tabIndex={-1}>
        <h2 className={ui.cardTitle}><Dumbbell /> {L('바벨 원판 조합', 'Barbell plates')}</h2>
        <div className={ui.field}>
          <span className={ui.label}>{L('바 무게', 'Bar weight')}</span>
          <div className={ui.chips}>
            {BARS[unit].map((b) => (
              <button key={b} type="button" aria-pressed={st.bar[unit] === String(b)} className={`${ui.chip} ${st.bar[unit] === String(b) ? ui.chipActive : ''}`} onClick={() => set({ bar: { ...st.bar, [unit]: String(b) } })}>{weightText(b)}</button>
            ))}
            <button type="button" aria-pressed={isCustom} className={`${ui.chip} ${isCustom ? ui.chipActive : ''}`} onClick={() => set({ bar: { ...st.bar, [unit]: 'custom' } })}>{L('직접 입력', 'Custom')}</button>
          </div>
          {isCustom && (
            <>
              <input type="number" inputMode="decimal" min="0" step="any" className={ui.input} aria-label={L(`바 무게 (${unit})`, `Bar weight (${unit})`)} placeholder={unit === 'kg' ? '10' : '25'} value={st.custom[unit]} onChange={(e) => set({ custom: { ...st.custom, [unit]: e.target.value } })} />
              <p className={ui.hint}>{L('이지바·트랩바·스미스머신은 제품마다 무게가 다릅니다. 무거운 칼라(고정쇠)를 쓰면 두 개 무게도 더해 넣으세요.', 'EZ, trap and Smith bars vary by product. If your collars are heavy, add the weight of both.')}</p>
            </>
          )}
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="gym-t">{L(`목표 총 무게 (${unit}, 바 포함)`, `Target total (${unit}, bar included)`)}</label>
          <input id="gym-t" type="number" inputMode="decimal" min="0" step="any" className={`${ui.input} ${ui.inputLg}`} aria-invalid={!!plateError} aria-describedby={plateError ? 'gym-plate-err' : undefined} value={st.target} onChange={(e) => set({ target: e.target.value })} />
        </div>

        <details className={s.stock}>
          <summary>{L('가진 원판만 쓰기', 'Use only the plates I have')}{stockChanged && <span className={ui.badge}>{L('바꿈', 'Edited')}</span>}</summary>
          <p className={ui.hint}>{L('1쌍 = 양쪽에 한 장씩, 모두 2장입니다.', 'One pair = one plate on each side, two in total.')}</p>
          <div className={s.stock_grid}>
            {PLATES[unit].map((p) => (
              <label key={p.w} className={s.stock_item}>
                <span><i className={s.dot} style={{ backgroundColor: p.color }} />{weightText(p.w)}</span>
                <select className={ui.input} value={stock[p.w] === null ? 'any' : String(stock[p.w])}
                  onChange={(e) => set({ stock: { ...st.stock, [unit]: { ...stock, [p.w]: e.target.value === 'any' ? null : Number(e.target.value) } } })}>
                  <option value="any">{L('넉넉함', 'Plenty')}</option>
                  <option value="0">{L('없음', 'None')}</option>
                  {Array.from({ length: MAX_PAIRS }, (_, i) => <option key={i} value={i + 1}>{L(`${i + 1}쌍`, `${i + 1} pair${i ? 's' : ''}`)}</option>)}
                </select>
              </label>
            ))}
          </div>
          {stockChanged && <button type="button" className={`${ui.button} ${ui.ghost} ${ui.sm}`} onClick={() => set({ stock: { ...st.stock, [unit]: DEFAULT_STOCK[unit] } })}>{L('처음 설정으로', 'Reset')}</button>}
        </details>

        <div aria-live="polite">
          {plateError && <p id="gym-plate-err" className={ui.error}>{plateError}</p>}
          {load && (
            <div className={`${ui.result} ${s.center}`}>
              <p className={ui.resultLabel}>{L('한쪽에 끼울 원판', 'Plates on each side')}</p>
              <p className={`${ui.resultValue} ${s.combo}`}>{load.perSide.length ? load.perSide.map((p) => `${p.w} × ${p.count}`).join(' + ') : L('원판 없이 빈 바', 'Empty bar')}</p>
              <p className={ui.hint}>{L(`한쪽 ${weightText((load.total - bar) / 2)} · 바 포함 총 ${weightText(load.total)}`, `${weightText((load.total - bar) / 2)} per side · ${weightText(load.total)} total`)}</p>
            </div>
          )}
        </div>
        {load && (
          <>
            {diff > 0 && (
              <div className={`${ui.notice} ${ui.amber} ${s.diff}`}>
                <span>{L(`${weightText(target)}은 이 원판으로 딱 맞출 수 없어, 넘지 않는 가장 가까운 ${weightText(load.total)}로 맞췄습니다(${weightText(diff)} 모자람).`, `These plates cannot make exactly ${weightText(target)}. This is the closest without going over: ${weightText(load.total)} (${weightText(diff)} short).`)}</span>
                {next && next.total <= max && <button type="button" className={`${ui.chip} ${ui.pill}`} onClick={() => set({ target: exact(next.total) })}>{L(`한 단계 위 ${weightText(next.total)}`, `Next up: ${weightText(next.total)}`)}</button>}
              </div>
            )}
            {drawn && load.perSide.length > 0 && (
              <figure className={s.figure}>
                <PlateStack unit={unit} load={load} label={L(`한쪽 원판, 안쪽부터 ${load.perSide.map((p) => `${p.w}${unit} ${p.count}장`).join(', ')}`, `One side from the inside out: ${load.perSide.map((p) => `${p.count} × ${p.w} ${unit}`).join(', ')}`)} />
                <figcaption className={ui.hint}>{L('왼쪽이 몸 쪽입니다. 무거운 원판을 안쪽부터 끼웁니다.', 'Left is the inside of the bar. Load the heaviest plates first.')}</figcaption>
              </figure>
            )}
          </>
        )}
      </section>

      <div className={s.save}>
        <button type="button" onClick={saveImage} className={`${ui.button} ${ui.primary}`} disabled={rm === null && !load}>
          <Download /> {L('결과 이미지 저장 (스토리 크기 9:16)', 'Save image (9:16 story size)')}
        </button>
        {imageMsg && <p className={ui.hint} role="status">{imageMsg}</p>}
      </div>

      <ShareBar title={L('1RM·바벨 원판 계산기', '1RM & Barbell Plate Calculator')} />
      <RelatedTools toolId="utilities/lifestyle/gym-plate-calc" />
      {seo}
    </div>
  );
}
