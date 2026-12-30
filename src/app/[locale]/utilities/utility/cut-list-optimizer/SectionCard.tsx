'use client';

// STEP 1 의 규격 카드 하나: 형상·규격 → 원자재 길이 → 부재 목록
import { Plus, Trash2 } from 'lucide-react';
import { ui } from '@/app/components/ui';
import { PRESETS, SAMPLE_DIMS, shapeDef, type DimKey } from '@/lib/metalWeight';
import {
  BAR_SHAPES, MATERIALS, STD_LENGTHS, defaultStocks, fmtLenU, newPart, parseLen, parseQty, presetText, sectionLabel, unitMass, withFillet, MAX_LEN, MAX_QTY,
  type BarShape, type PartRow, type Prepared, type SectionState, type Units,
} from './model';
import { SHAPE_NAMES, issueText } from './text';
import s from './cut-list-optimizer.module.css';

const DIM_NAMES: Partial<Record<BarShape, Partial<Record<DimKey, [string, string]>>>> = {
  hbeam: { H: ['높이 H', 'Depth H'], W: ['폭 B', 'Width B'], t1: ['웹 t1', 'Web t1'], t2: ['플랜지 t2', 'Flange t2'], r: ['필렛 r (선택)', 'Fillet r (opt.)'] },
  tshape: { H: ['높이 H', 'Depth H'], W: ['폭 B', 'Width B'], t1: ['웹 t1', 'Web t1'], t2: ['플랜지 t2', 'Flange t2'], r: ['필렛 r (선택)', 'Fillet r (opt.)'] },
  channel: { H: ['높이 H', 'Depth H'], W: ['폭 B', 'Width B'], t1: ['웹 t1', 'Web t1'], t2: ['플랜지 t2', 'Flange t2'], r1: ['필렛 r1 (선택)', 'Fillet r1 (opt.)'], r2: ['끝 r2 (선택)', 'Toe r2 (opt.)'] },
  angle: { W: ['변 A', 'Leg A'], H: ['변 B', 'Leg B'], t: ['두께 t', 'Thickness t'], r1: ['필렛 r1 (선택)', 'Fillet r1 (opt.)'], r2: ['끝 r2 (선택)', 'Toe r2 (opt.)'] },
  sqtube: { W: ['가로 A', 'Side A'], H: ['세로 B', 'Side B'], t: ['두께 t', 'Wall t'], r: ['모서리 R (선택)', 'Corner R (opt.)'] },
  pipe: { D: ['바깥지름 D', 'Outside dia. D'], t: ['두께 t', 'Wall t'] },
  round: { D: ['지름 D', 'Diameter D'] },
  square: { W: ['가로 W', 'Width W'], H: ['세로 H', 'Height H'] },
  flat: { W: ['폭 W', 'Width W'], t: ['두께 t', 'Thickness t'] },
  hex: { S: ['맞변 거리 S', 'Across flats S'] },
};

interface Props {
  index: number;
  x: SectionState;
  units: Units;
  isKo: boolean;
  prep: Prepared;
  /** 이 카드의 첫 부재가 받을 자동 번호 */
  autoMark: (id: string) => string;
  onChange: (next: SectionState) => void;
  onRemove?: () => void;
}

export default function SectionCard({ index, x, units, isKo, prep, autoMark, onChange, onRemove }: Props) {
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const set = (patch: Partial<SectionState>) => onChange({ ...x, ...patch });
  const setPart = (id: string, patch: Partial<PartRow>) => set({ parts: x.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const id = (k: string) => `cl-${index}-${k}`;
  const lenUnit = units === 'metric' ? 'mm' : L('인치', 'ft / in');
  const lenHint = units === 'metric' ? '1200' : `4' 2 3/8`;

  const groups = x.shape === 'custom' ? undefined : PRESETS[x.shape];
  const current = x.shape === 'custom' ? '' : groups?.flatMap((g) => g.items).find((p) => {
    const t = presetText(p.dims, units);
    return Object.keys({ ...t, ...x.dims }).every((k) => (x.dims[k as DimKey] ?? '') === (t[k as DimKey] ?? ''));
  })?.label ?? '';
  const pickPreset = (label: string) => {
    const hit = groups?.flatMap((g) => g.items).find((p) => p.label === label);
    set({ dims: hit ? presetText(hit.dims, units) : {}, autoR: true });
  };
  const editDim = (k: DimKey, value: string) => {
    if (x.shape === 'custom') return;
    const { optional } = shapeDef(x.shape), dims = { ...x.dims, [k]: value };
    if (optional.includes(k)) return set({ dims, autoR: false });
    // 자동으로 채운 필렛은 치수가 바뀌면 지우고, 칸을 벗어날 때 새 규격 값으로 다시 채운다
    if (x.autoR) for (const o of optional) delete dims[o];
    set({ dims });
  };
  const kgm = unitMass(x, units);
  const label = sectionLabel(x, units);
  const badLen = (v: string) => { const n = parseLen(v, units); return v.trim() !== '' && !(n > 0 && n <= MAX_LEN[units]); };
  const badQty = (v: string) => { const n = parseQty(v); return v.trim() !== '' && !(n > 0 && n <= MAX_QTY); };
  const hasRows = x.parts.some((p) => p.len.trim() || p.qty.trim());

  return (
    <section className={`${ui.card} ${s.card}`} aria-labelledby={id('title')}>
      <div className={s.card_head}>
        <h2 id={id('title')} className={ui.cardTitle}>{L(`규격 ${index + 1}`, `Section ${index + 1}`)}{label && <span className={s.spec}>{label}</span>}</h2>
        {onRemove && (
          <button type="button" className={`${ui.button} ${ui.ghost} ${ui.sm}`} onClick={onRemove}>
            <Trash2 aria-hidden />{L('규격 삭제', 'Remove')}
          </button>
        )}
      </div>

      <div className={s.fields}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={id('shape')}>{L('종류', 'Shape')}</label>
          <select id={id('shape')} className={ui.input} value={x.shape} onChange={(e) => {
            const shape = e.target.value as BarShape;
            // 길이를 직접 고르지 않았으면 새 종류의 기본 길이로
            set({ shape, dims: {}, stocks: String(x.stocks) === String(defaultStocks(units, x.shape)) ? defaultStocks(units, shape) : x.stocks });
          }}>
            {BAR_SHAPES.map((k) => <option key={k} value={k}>{SHAPE_NAMES[k][isKo ? 0 : 1]}</option>)}
          </select>
        </div>
        {groups && (
          <div className={ui.field}>
            <label className={ui.label} htmlFor={id('preset')}>{L('KS 규격에서 고르기', 'KS / JIS size')}</label>
            <select id={id('preset')} className={ui.input} value={current} onChange={(e) => pickPreset(e.target.value)}>
              <option value="">{L('— 직접 입력 —', '— Type dimensions —')}</option>
              {groups.map((g, i) => g.group
                ? <optgroup key={i} label={g.group}>{g.items.map((p) => <option key={p.label}>{p.label}</option>)}</optgroup>
                : g.items.map((p) => <option key={p.label}>{p.label}</option>))}
            </select>
          </div>
        )}
        {x.shape !== 'custom' && (
          <div className={ui.field}>
            <label className={ui.label} htmlFor={id('mat')}>{L('재질', 'Material')}</label>
            <select id={id('mat')} className={ui.input} value={x.material} onChange={(e) => set({ material: e.target.value })}>
              {MATERIALS.map((m) => <option key={m.id} value={m.id}>{isKo ? m.ko : m.en}</option>)}
            </select>
          </div>
        )}
      </div>

      {x.shape === 'custom' ? (
        <div className={s.fields}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={id('name')}>{L('규격 이름', 'Section name')}</label>
            <input id={id('name')} className={ui.input} value={x.name} maxLength={60} autoComplete="off" placeholder={units === 'metric' ? L('예: 레일 30K', 'e.g. Rail 30K') : 'W8x31'} onChange={(e) => set({ name: e.target.value })} />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={id('wt')}>{L('단위중량 (선택)', 'Unit weight (optional)')}</label>
            <div className={ui.inputGroup}>
              <input id={id('wt')} className={ui.input} inputMode="decimal" value={x.unitWt} onChange={(e) => set({ unitWt: e.target.value.replace(/[^0-9.]/g, '') })} />
              <span className={ui.unit}>{units === 'metric' ? 'kg/m' : 'lb/ft'}</span>
            </div>
            <p className={ui.hint}>{L('비우면 중량 없이 본수와 배치만 계산합니다. W8x31 같은 미국 규격은 이름에서 읽습니다.', 'Read from the name for W, S, HP, C and MC shapes (W8x31 = 31 lb/ft). Leave blank to skip weights.')}</p>
          </div>
        </div>
      ) : (
        <div className={s.dims}>
          {shapeDef(x.shape).fields.map((k) => (
            <div key={k} className={ui.field}>
              <label className={ui.label} htmlFor={id(k)}>{DIM_NAMES[x.shape]?.[k]?.[isKo ? 0 : 1] ?? k}</label>
              <div className={ui.inputGroup}>
                <input id={id(k)} className={ui.input} inputMode={units === 'metric' ? 'decimal' : 'text'} autoComplete="off" value={x.dims[k] ?? ''}
                  placeholder={shapeDef(x.shape as Exclude<BarShape, 'custom'>).optional.includes(k) ? (x.shape === 'sqtube' ? '2t' : '0') : presetText(SAMPLE_DIMS[x.shape as Exclude<BarShape, 'custom'>], units)[k]}
                  onChange={(e) => editDim(k, e.target.value)}
                  onBlur={() => { if (x.shape !== 'custom') { const next = withFillet(x.shape, x.dims, units); if (next !== x.dims) set({ dims: next, autoR: true }); } }} />
                <span className={ui.unit}>{units === 'metric' ? 'mm' : 'in'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {kgm !== null && <p className={s.hint}>{L('단위중량', 'Unit weight')} <strong>{units === 'metric' ? `${kgm.toFixed(2)} kg/m` : `${(kgm * 0.3048 / 0.45359237).toFixed(2)} lb/ft`}</strong></p>}

      <div className={s.block}>
        <h3 className={s.sub}>{L('원자재 길이', 'Stock length')}</h3>
        <div className={ui.chips} role="group" aria-label={L('원자재 고르는 방법', 'Stock type')}>
          {([['std', L('기성(정척) 길이', 'Standard lengths')], ['order', L('주문 제작 길이', 'Cut-to-order length')]] as const).map(([v, t]) => (
            <button key={v} type="button" aria-pressed={x.stockMode === v} className={`${ui.chip} ${x.stockMode === v ? ui.chipActive : ''}`} onClick={() => set({ stockMode: v })}>{t}</button>
          ))}
        </div>
        {x.stockMode === 'std' ? (
          <>
            <div className={ui.chips} role="group" aria-label={L('쓸 수 있는 길이', 'Available lengths')}>
              {STD_LENGTHS[units].map((v) => {
                const on = x.stocks.includes(v);
                return <button key={v} type="button" aria-pressed={on} className={`${ui.chip} ${on ? ui.chipActive : ''}`} onClick={() => set({ stocks: on ? x.stocks.filter((n) => n !== v) : [...x.stocks, v] })}>{v}{units === 'metric' ? 'm' : "'"}</button>;
              })}
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={id('cs')}>{L('다른 길이 (여러 개는 쉼표로)', 'Other lengths (comma separated)')}</label>
              <div className={ui.inputGroup}>
                <input id={id('cs')} className={ui.input} autoComplete="off" value={x.customStock} placeholder={units === 'metric' ? '5500, 7200' : "25', 36' 6"} onChange={(e) => set({ customStock: e.target.value })} />
                <span className={ui.unit}>{lenUnit}</span>
              </div>
            </div>
            <p className={s.hint}>{L('여러 길이를 고르면 원자재 총중량이 가장 적은 조합을 찾습니다. 실제로 살 수 있는 길이만 고르세요.', 'Pick several and the tool finds the mix with the least total material. Choose only lengths you can actually buy.')}</p>
          </>
        ) : (
          <>
            <div className={s.row3}>
              {([['orderMin', L('가장 짧게', 'Shortest')], ['orderMax', L('가장 길게', 'Longest')], ['orderStep', L('길이 간격', 'Step')]] as const).map(([k, t]) => (
                <div key={k} className={ui.field}>
                  <label className={ui.label} htmlFor={id(k)}>{t}</label>
                  <div className={ui.inputGroup}>
                    <input id={id(k)} className={ui.input} autoComplete="off" inputMode={units === 'metric' ? 'decimal' : 'text'} value={x[k]} onChange={(e) => set({ [k]: e.target.value })} />
                    <span className={ui.unit}>{lenUnit}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className={s.hint}>{L('이 범위에서 한 가지 길이로 주문할 때 가장 덜 버리는 길이를 찾습니다. 주문 가능 길이와 최소 수량은 제강사나 대리점에 확인하세요.', 'Finds the single order length in this range that wastes the least. Check mill length limits and minimum quantity with your supplier.')}</p>
          </>
        )}
      </div>

      <div className={s.block}>
        <h3 className={s.sub}>{L('자를 부재', 'Parts to cut')}</h3>
        <div className={s.parts}>
          <div className={s.parts_head} aria-hidden><span>{L('번호', 'Mark')}</span><span>{L('길이', 'Length')} ({lenUnit})</span><span>{L('수량', 'Qty')}</span><span /></div>
          {x.parts.map((p, i) => (
            <div key={p.id} className={s.part_row}>
              <input className={ui.input} aria-label={L(`${i + 1}번째 부재 번호`, `Part ${i + 1} mark`)} value={p.mark} maxLength={20} autoComplete="off" placeholder={autoMark(p.id)} onChange={(e) => setPart(p.id, { mark: e.target.value })} />
              <input className={`${ui.input} ${badLen(p.len) ? s.bad : ''}`} aria-invalid={badLen(p.len)} aria-label={L(`${i + 1}번째 부재 길이`, `Part ${i + 1} length`)} value={p.len} inputMode={units === 'metric' ? 'decimal' : 'text'} autoComplete="off" placeholder={i === 0 ? lenHint : ''} onChange={(e) => setPart(p.id, { len: e.target.value })} />
              <input className={`${ui.input} ${badQty(p.qty) ? s.bad : ''}`} aria-invalid={badQty(p.qty)} aria-label={L(`${i + 1}번째 부재 수량`, `Part ${i + 1} quantity`)} value={p.qty} inputMode="numeric" autoComplete="off" placeholder={i === 0 ? '10' : ''} onChange={(e) => setPart(p.id, { qty: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && i === x.parts.length - 1) set({ parts: [...x.parts, newPart()] }); }} />
              <button type="button" className={s.del} aria-label={L(`${i + 1}번째 부재 삭제`, `Delete part ${i + 1}`)} onClick={() => set({ parts: x.parts.length > 1 ? x.parts.filter((q) => q.id !== p.id) : [newPart()] })}>✕</button>
            </div>
          ))}
        </div>
        <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm} ${s.self_start}`} onClick={() => set({ parts: [...x.parts, newPart()] })}><Plus aria-hidden />{L('부재 추가', 'Add part')}</button>
      </div>

      {hasRows && prep.issues.filter((k) => k !== 'settings').map((k) => (
        <div key={k} className={`${ui.notice} ${ui.amber}`} role="status"><div>{issueText(k, isKo)}</div></div>
      ))}
      {prep.tooLongFor !== null && (
        <div className={`${ui.notice} ${ui.red}`} role="status"><div>{L(
          `원자재(최대 ${fmtLenU(prep.tooLongFor, units)})보다 긴 부재가 있어 배치하지 못합니다. 더 긴 길이를 고르세요. 이어붙이기는 이음 위치를 설계에서 정해야 하므로 자동으로 나누지 않습니다.`,
          `Some parts are longer than the longest stock (${fmtLenU(prep.tooLongFor, units)}) and cannot be placed. Pick a longer length. Parts are never spliced automatically because the joint position must come from the design.`)}</div></div>
      )}
    </section>
  );
}
