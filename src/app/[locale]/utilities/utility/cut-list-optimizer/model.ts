// 절단 배치 도구의 입력 상태 → 계산 요청 → 결과 합계. 화면·PDF·엑셀이 같은 값을 쓴다.
//
// 길이 단위: 계산에는 '기본 단위' 정수를 쓴다. 미터법 = mm, 인치법 = 1/64 인치.
// (인치를 mm 로 바꿔 계산하면 반올림 때문에 딱 맞는 배치가 안 들어가는 일이 생긴다)
import type { NestResult, NestSettings, OrderCandidate, OrderRange, CutPart } from '@/lib/barNesting';
import { PRESETS, isComplete, sectionArea, shapeDef, validate, type DimKey, type Dims, type ShapeId } from '@/lib/metalWeight';
import { ftIn, inchFrac, parseInches } from '@/lib/inchFormat';

export type Units = 'metric' | 'imperial';
/** 길이로 잘라 쓰는 형상만 (철판류 제외) + 이름과 단위중량을 직접 넣는 custom */
export type BarShape = Exclude<ShapeId, 'plate' | 'checkered'> | 'custom';
export const BAR_SHAPES: BarShape[] = ['hbeam', 'angle', 'channel', 'sqtube', 'pipe', 'round', 'flat', 'square', 'hex', 'tshape', 'custom'];

export interface PartRow { id: string; mark: string; len: string; qty: string }
export interface SectionState {
  id: string;
  shape: BarShape;
  dims: Partial<Record<DimKey, string>>;
  name: string;
  unitWt: string;
  material: string;
  stockMode: 'std' | 'order';
  /** 고른 기성 길이 (m 또는 ft) */
  stocks: number[];
  customStock: string;
  orderMin: string;
  orderMax: string;
  orderStep: string;
  parts: PartRow[];
  /** 필렛 칸을 규격표에서 자동으로 채웠는지 (직접 넣은 값은 건드리지 않는다) */
  autoR?: boolean;
  /** 다른 단위에서 고른 원자재 길이 — 단위를 되돌리면 되살린다 */
  alt?: StockChoice;
}
export type StockChoice = Pick<SectionState, 'stocks' | 'orderMin' | 'orderMax' | 'orderStep'>;
export interface JobState {
  units: Units;
  title: string;
  kerf: string;
  trim: string;
  minRemnant: string;
  sections: SectionState[];
}

export const MATERIALS: { id: string; ko: string; en: string; density: number; tag: string }[] = [
  { id: 'steel', ko: '강철 (SS275 등)', en: 'Carbon steel', density: 7.85, tag: '' },
  { id: 'sus304', ko: '스테인리스 304', en: 'Stainless 304', density: 7.93, tag: 'STS304' },
  { id: 'sus316', ko: '스테인리스 316', en: 'Stainless 316', density: 7.98, tag: 'STS316' },
  { id: 'al', ko: '알루미늄', en: 'Aluminum', density: 2.7, tag: 'AL' },
];

export const MM_PER_IN = 25.4;
const IN_UNIT = 64;
const LB_FT_TO_KG_M = 0.45359237 / 0.3048;
export const KG_TO_LB = 1 / 0.45359237;

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;
export const newPart = (): PartRow => ({ id: newId(), mark: '', len: '', qty: '' });

/** 기성 길이 버튼 (m / ft). 근거는 CutListReference 의 표 */
export const STD_LENGTHS: Record<Units, number[]> = { metric: [6, 7, 8, 9, 10, 11, 12, 15], imperial: [12, 20, 21, 24, 30, 40, 42, 48, 50, 60] };

/** 처음 골라 둘 기성 길이 (흔히 파는 길이 — 근거는 CutListReference) */
export const defaultStocks = (units: Units, shape: BarShape): number[] => {
  if (units === 'metric') return [shape === 'hbeam' ? 10 : 6];
  return shape === 'pipe' ? [21] : ['round', 'flat', 'square', 'hex'].includes(shape) ? [20] : [20, 40];
};

export function newSection(units: Units, shape: BarShape = units === 'metric' ? 'hbeam' : 'custom'): SectionState {
  const metric = units === 'metric';
  return {
    id: newId(), shape, dims: {}, name: '', unitWt: '', material: 'steel',
    stockMode: 'std', stocks: defaultStocks(units, shape), customStock: '',
    orderMin: metric ? '6000' : "20'", orderMax: metric ? '12000' : "60'", orderStep: metric ? '100' : '12',
    parts: [newPart(), newPart(), newPart()],
  };
}
export const defaultJob = (units: Units): JobState => ({
  units, title: '',
  kerf: units === 'metric' ? '3' : '1/8',
  trim: '0',
  minRemnant: units === 'metric' ? '500' : "2'",
  sections: [newSection(units)],
});

// ── 숫자 읽기 ─────────────────────────────────────────────
const plain = (raw: string) => {
  const t = raw.trim().replace(/,/g, '');
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN;
};
/** 길이 글자 → 기본 단위 (읽을 수 없으면 NaN) */
export const parseLen = (raw: string, u: Units): number =>
  u === 'metric' ? plain(raw) : parseInches(raw.replace(/,/g, '')) * IN_UNIT;
/** 단면 치수 글자 → mm */
export const parseDim = (raw: string, u: Units): number =>
  u === 'metric' ? plain(raw) : parseInches(raw) * MM_PER_IN;
export const parseQty = (raw: string): number => {
  const n = plain(raw);
  return Number.isInteger(n) ? n : NaN;
};
/** 길이 최댓값 100 m, 수량 한도 — 이보다 크면 잘못 넣은 것으로 본다 */
export const MAX_LEN: Record<Units, number> = { metric: 100_000, imperial: 330 * 12 * IN_UNIT };
export const MAX_QTY = 99_999;

/** 기본 단위 → m */
export const toMeters = (v: number, u: Units) => (u === 'metric' ? v / 1000 : (v / IN_UNIT) * MM_PER_IN / 1000);
/** 기성 길이(m·ft) → 기본 단위 */
export const stdToUnit = (v: number, u: Units) => (u === 'metric' ? v * 1000 : v * 12 * IN_UNIT);

export const fmtLen = (v: number, u: Units) =>
  u === 'metric' ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) : ftIn(v / IN_UNIT, IN_UNIT); // 계산과 같은 1/64 까지 보여 준다
/** 단위까지 붙인 길이 */
export const fmtLenU = (v: number, u: Units) => (u === 'metric' ? `${fmtLen(v, u)} mm` : fmtLen(v, u));
export const fmtTotalLen = (v: number, u: Units) =>
  u === 'metric' ? `${(v / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })} m`
    : `${(v / IN_UNIT / 12).toLocaleString('en-US', { maximumFractionDigits: 1 })} ft`;
export const wtNumber = (kg: number, u: Units) => (u === 'metric' ? kg : kg * KG_TO_LB);
export const fmtWt = (kg: number | null, u: Units) => {
  if (kg === null) return '—';
  const n = wtNumber(kg, u);
  return `${n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${u === 'metric' ? 'kg' : 'lb'}`;
};
export const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;

/** '5500, 7,200' → ['5500', '7,200'] — 뒤에 숫자 세 자리가 오는 쉼표는 천 단위로 본다 */
const splitLengths = (raw: string) => raw.split(/;|,(?!\d{3}(?!\d))/).map((t) => t.trim()).filter(Boolean);

/** 단위를 바꿀 때 입력칸 글자를 옮긴다 (못 읽는 글자는 그대로 둔다) */
const trimNum = (n: number, d: number) => String(Number(n.toFixed(d)));
export function convertLenText(raw: string, from: Units, to: Units): string {
  const v = parseLen(raw, from);
  if (from === to || !raw.trim() || !Number.isFinite(v)) return raw;
  if (to === 'metric') {
    const mm = toMeters(v, from) * 1000, tidy = Math.round(mm * 10) / 10;
    return trimNum(Math.abs(mm - tidy) < 0.0015 ? tidy : mm, 3);
  }
  // 인치에서 온 값이면 분수 그대로 돌아온다 (3.175mm → 1/8)
  const inch = v / MM_PER_IN, snap = Math.round(inch * IN_UNIT) / IN_UNIT;
  if (snap > 0 && Math.abs(inch - snap) < 0.0001) return inchFrac(snap, IN_UNIT).replace('″', '').replace('\u00a0', ' ');
  return trimNum(inch, 4);
}
export function convertDimText(raw: string, from: Units, to: Units): string {
  const mm = parseDim(raw, from);
  if (from === to || !raw.trim() || !Number.isFinite(mm)) return raw;
  return to === 'metric' ? trimNum(mm, 2) : trimNum(mm / MM_PER_IN, 4);
}
export function convertJob(j: JobState, to: Units): JobState {
  const from = j.units;
  if (from === to) return j;
  const len = (x: string) => convertLenText(x, from, to);
  const base = newSection(to);
  return {
    ...j, units: to,
    kerf: len(j.kerf), trim: len(j.trim), minRemnant: len(j.minRemnant),
    sections: j.sections.map((x) => {
      const w = plain(x.unitWt);
      return {
        ...x,
        dims: Object.fromEntries(Object.entries(x.dims).map(([k, v]) => [k, convertDimText(v ?? '', from, to)])),
        unitWt: Number.isFinite(w) ? trimNum(to === 'metric' ? w * LB_FT_TO_KG_M : w / LB_FT_TO_KG_M, 3) : x.unitWt,
        // 기성 길이는 나라마다 다르므로 그 단위에서 전에 고른 길이, 없으면 기본값으로
        customStock: splitLengths(x.customStock).map(len).join(', '),
        ...(x.alt ?? { stocks: defaultStocks(to, x.shape), orderMin: base.orderMin, orderMax: base.orderMax, orderStep: base.orderStep }),
        alt: { stocks: x.stocks, orderMin: x.orderMin, orderMax: x.orderMax, orderStep: x.orderStep },
        parts: x.parts.map((p) => ({ ...p, len: len(p.len) })),
      };
    }),
  };
}

// ── 단면 ─────────────────────────────────────────────
export function dimsOf(x: SectionState, u: Units): Dims {
  return Object.fromEntries(Object.entries(x.dims).map(([k, v]) => {
    const n = v?.trim() ? parseDim(v, u) : NaN;
    return [k, Number.isFinite(n) ? n : null];
  }));
}
const SHAPE_PREFIX: Record<Exclude<BarShape, 'custom'>, string> = {
  hbeam: 'H-', angle: 'L-', channel: 'C-', tshape: 'T-', sqtube: '□', pipe: 'Ø', round: 'Ø', square: 'SB ', flat: 'FB ', hex: 'HEX ',
};
/** 표시할 규격 이름. 단면 치수가 덜 들어왔으면 '' */
export function sectionLabel(x: SectionState, u: Units): string {
  if (x.shape === 'custom') return x.name.trim();
  const d = dimsOf(x, u);
  if (!isComplete(x.shape, d)) return '';
  const def = shapeDef(x.shape);
  const txt = (k: DimKey) => (x.dims[k] ?? '').trim();
  const tag = MATERIALS.find((m) => m.id === x.material)?.tag;
  return SHAPE_PREFIX[x.shape] + def.fields.filter((k) => !def.optional.includes(k)).map(txt).join('×') + (tag ? ` ${tag}` : '');
}
/** 단위중량 kg/m — 모르면 null (길이 계산은 그대로 된다) */
export function unitMass(x: SectionState, u: Units): number | null {
  if (x.shape === 'custom') {
    const typed = plain(x.unitWt);
    if (typed > 0) return u === 'metric' ? typed : typed * LB_FT_TO_KG_M;
    const lb = aiscWeight(x.name);
    return lb ? lb * LB_FT_TO_KG_M : null;
  }
  const d = dimsOf(x, u);
  if (!isComplete(x.shape, d) || validate(x.shape, d)) return null;
  const density = (MATERIALS.find((m) => m.id === x.material) ?? MATERIALS[0]).density;
  return (sectionArea(x.shape, d) * density) / 1000;
}

const normSpec = (raw: string) => raw.toUpperCase().replace(/(?<=[\d."'])\s*[×X*✕]\s*(?=[\d.])/g, 'x').replace(/[Φ⌀∅]/g, 'Ø').trim();
/** 미국 규격 이름 끝 숫자가 곧 lb/ft 인 형강: W8×31, C6×8.2, HP10×42 … */
export function aiscWeight(name: string): number | null {
  const m = normSpec(name).replace(/\s+/g, '').match(/^(?:W|S|M|HP|C|MC)\d+(?:\.\d+)?x(\d+(?:\.\d+)?)$/);
  return m ? Number(m[1]) : null;
}

/** 규격 글자 → 형상과 치수. 엑셀에서 붙여넣은 'H-300x150x6.5x9', 'L50*50*5', '□100x100x3.2', 'HSS4x4x1/4', 'W8x31' */
export function parseSpec(raw: string, u: Units): Pick<SectionState, 'shape' | 'dims' | 'name' | 'autoR'> | null {
  const text = raw.trim();
  if (!text) return null;
  const custom = { shape: 'custom' as const, dims: {}, name: text };
  if (aiscWeight(text)) return custom;
  const m = normSpec(text).match(/^(HEX|HSS|H빔|H형강|H|L|A|C|\[|T|□|ㅁ|SQ|Ø|RB|SB|FB|PIPE|P|앵글|ㄱ|찬넬|ㄷ|각파이프|각관|환봉|각봉|평철|파이프|강관)[-\s:]*(.*)$/);
  if (!m) return custom;
  const nums = m[2].replace(/T$/, '').split(/[x/]/.test(m[2]) && u === 'metric' ? /[x/]/ : 'x').map((t) => t.replace(/^[Ø□]|[TØ]$/g, '').trim());
  if (!nums.length || nums.some((t) => !(parseDim(t, u) > 0))) return custom;
  const mk = (shape: Exclude<BarShape, 'custom'>, keys: DimKey[], vals = nums) =>
    (vals.length === keys.length ? { shape, name: '', autoR: true, dims: withFillet(shape, Object.fromEntries(keys.map((k, i) => [k, vals[i]])), u) } : custom);
  const n = nums.length;
  switch (m[1]) {
    case 'H': case 'H빔': case 'H형강': return mk('hbeam', ['H', 'W', 't1', 't2']);
    case 'T': return mk('tshape', ['H', 'W', 't1', 't2']);
    case 'C': case '[': case '찬넬': case 'ㄷ': return mk('channel', ['H', 'W', 't1', 't2']);
    case 'L': case 'A': case '앵글': case 'ㄱ': return n === 2 ? mk('angle', ['W', 'H', 't'], [nums[0], nums[0], nums[1]]) : mk('angle', ['W', 'H', 't']);
    case '□': case 'ㅁ': case 'HSS': case 'SQ': case '각관': case '각파이프':
      return n === 2 ? mk('sqtube', ['W', 'H', 't'], [nums[0], nums[0], nums[1]]) : mk('sqtube', ['W', 'H', 't']);
    case 'SB': case '각봉': return n === 1 ? mk('square', ['W', 'H'], [nums[0], nums[0]]) : mk('square', ['W', 'H']);
    case 'FB': case '평철': return mk('flat', ['W', 't']);
    case 'HEX': return mk('hex', ['S']);
    case 'RB': case '환봉': return mk('round', ['D']);
    case 'PIPE': case 'P': case '파이프': case '강관': return mk('pipe', ['D', 't']);
    default: return n === 1 ? mk('round', ['D']) : mk('pipe', ['D', 't']); // Ø
  }
}
/** 필수 치수가 모두 규격표와 같으면 비어 있는 필렛(r)을 채운다 — 빼면 규격표보다 가볍게 나온다 */
export function withFillet(shape: ShapeId, dims: Partial<Record<DimKey, string>>, u: Units): Partial<Record<DimKey, string>> {
  const { fields, optional } = shapeDef(shape);
  if (u !== 'metric' || optional.some((k) => dims[k]?.trim())) return dims;
  const need = fields.filter((k) => !optional.includes(k));
  for (const g of PRESETS[shape] ?? []) {
    const hit = g.items.find((p) => need.every((k) => p.dims[k] === plain(dims[k] ?? '')));
    if (hit) return presetText(hit.dims, u);
  }
  return dims;
}
export const presetText = (d: Dims, u: Units): Partial<Record<DimKey, string>> =>
  Object.fromEntries(Object.entries(d).filter(([, v]) => v != null).map(([k, v]) => [k, u === 'metric' ? String(v) : trimNum(v! / MM_PER_IN, 4)]));

// ── 엑셀 붙여넣기 ─────────────────────────────────────
export interface PasteRow { spec: string; len: string; qty: string; mark: string }
/** '규격 · 길이 · 수량 · 부재번호' 또는 '길이 · 수량 · 부재번호'. 못 읽은 줄은 bad 로 돌려준다 */
export function parsePaste(text: string, u: Units): { rows: PasteRow[]; bad: string[] } {
  const rows: PasteRow[] = [], bad: string[] = [];
  // 엑셀은 " 가 든 칸을 "12' 6""" 처럼 감싸서 복사한다
  const cell = (t: string) => { const v = t.trim(); return /^".*"$/.test(v) && v.includes('""') ? v.slice(1, -1).replace(/""/g, '"') : v; };
  const qtyText = (t: string) => t.replace(/\s*(EA|PCS?|개|본)\.?$/i, '');
  const okLen = (t?: string) => t !== undefined && parseLen(t, u) > 0 && parseLen(t, u) <= MAX_LEN[u];
  const okQty = (t?: string) => t !== undefined && parseQty(qtyText(t)) > 0 && parseQty(qtyText(t)) <= MAX_QTY;
  let specFirst = false; // 제목 줄이 '규격'으로 시작하면 첫 칸은 숫자여도 규격
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const tab = line.includes('\t');
    // 빈칸으로 나눈 줄은 '200 x 100' 을 먼저 붙인다 (부재번호 X1 은 건드리지 않는다)
    const tidy = tab ? line : line.trim().replace(/(?<=[\d."'])(?:\s+[xX×*✕]\s+|[xX×*✕])(?=[\d.])/g, 'x');
    let c = (tab ? tidy.split('\t') : u === 'imperial' ? tidy.split(/\s{2,}|\s*;\s*/) : tidy.split(/\s+/)).map(cell);
    // 'H 300x150x6.5x9 2190 18' 처럼 규격 안에 빈칸이 있는 줄
    if (!tab && !okLen(c[1]) && okLen(c[2]) && okQty(c[3])) c = [`${c[0]} ${c[1]}`, ...c.slice(2)];
    const withSpec = okLen(c[1]) && okQty(c[2]);
    // 앞이 길이·수량이면 규격 없는 줄. 숫자만 네 칸이면 규격부터 적은 줄로 본다
    if (withSpec && (specFirst || !okLen(c[0]) || c.filter(Boolean).length > 3)) rows.push({ spec: c[0], len: c[1], qty: qtyText(c[2]), mark: c[3] ?? '' });
    else if (!specFirst && okLen(c[0]) && okQty(c[1])) rows.push({ spec: '', len: c[0], qty: qtyText(c[1]), mark: c[2] ?? '' });
    else if (!rows.length && !bad.length && !/\d/.test(line)) specFirst = /규격|section|spec|size|profile|shape/i.test(c[0]); // 제목 줄
    else bad.push(line.trim());
  }
  return { rows, bad };
}
/** 붙여넣은 줄을 규격별로 묶어 넣는다. 같은 규격이 이미 있으면 그 아래에 더한다 */
export function applyPaste(j: JobState, rows: PasteRow[]): JobState {
  const sections = j.sections.map((x) => ({ ...x, parts: x.parts.filter((p) => p.len.trim() || p.qty.trim() || p.mark.trim()) }));
  let current = sections[sections.length - 1]; // 규격 칸이 빈 줄은 바로 앞 줄의 규격으로
  for (const r of rows) {
    let target = current;
    if (r.spec) {
      const spec = parseSpec(r.spec, j.units)!;
      const made: SectionState = { ...newSection(j.units, spec.shape), ...spec, parts: [] };
      const label = sectionLabel(made, j.units);
      const found = sections.find((x) => sectionLabel(x, j.units) === label);
      if (found) target = found;
      else {
        // 아직 아무것도 안 넣은 첫 칸은 새 규격으로 바꿔 쓴다
        const blank = sections.findIndex((x) => !x.parts.length && !sectionLabel(x, j.units));
        if (blank >= 0) sections[blank] = made; else sections.push(made);
        target = made;
      }
    }
    current = target;
    target.parts.push({ id: newId(), mark: r.mark.slice(0, 20), len: r.len, qty: r.qty });
  }
  return { ...j, sections: sections.map((x) => (x.parts.length ? x : { ...x, parts: [newPart()] })) };
}

// ── 계산 요청 ─────────────────────────────────────────
export type NestJob = { key: string; parts: CutPart[]; settings: NestSettings } & ({ mode: 'std'; stocks: number[] } | { mode: 'order'; range: OrderRange });
export type JobOutput = { key: string; candidates: OrderCandidate[]; result: NestResult | null };

export type Issue = 'spec' | 'geometry' | 'stock' | 'range' | 'rows' | 'settings';
export interface PreparedPart { id: string; mark: string; len: number; qty: number }
export interface Prepared { units: Units; section: SectionState; label: string; kgm: number | null; parts: PreparedPart[]; issues: Issue[]; job: NestJob | null;
  /** 가장 긴 원자재(끝단 정리 전)보다 부재가 길면 그 원자재 길이 */
  tooLongFor: number | null;
  /** 읽지 못해 계산에서 뺀 줄 */
  skipped: string[] }

export function customStocks(x: SectionState, u: Units): number[] {
  return splitLengths(x.customStock).map((t) => parseLen(t, u));
}

/** 번호를 비운 줄에 붙일 번호 — 직접 넣은 번호와 겹치지 않게 */
export function autoMarks(j: JobState): Map<string, string> {
  const rows = j.sections.flatMap((x) => x.parts).filter((p) => p.len.trim() || p.qty.trim());
  const typed = new Set(rows.map((p) => p.mark.trim()).filter(Boolean)), out = new Map<string, string>();
  let no = 0;
  for (const p of rows) {
    if (p.mark.trim()) continue;
    do no++; while (typed.has(String(no)));
    out.set(p.id, String(no));
  }
  return out;
}

export function prepare(j: JobState): Prepared[] {
  const u = j.units;
  const kerf = parseLen(j.kerf || '0', u), trim = parseLen(j.trim || '0', u), minRemnant = parseLen(j.minRemnant || '0', u);
  const settingsOk = [kerf, trim, minRemnant].every((n) => n >= 0 && n <= MAX_LEN[u]);
  // 입력이 있는 규격 수에 맞춰 시간을 나눈다 (모두 합쳐 6초 안)
  const filled = j.sections.filter((x) => x.parts.some((p) => p.len.trim() && p.qty.trim())).length;
  const timeLimitMs = Math.min(2000, Math.floor(6000 / Math.max(1, filled)));
  const auto = autoMarks(j);
  return j.sections.map((x) => {
    const issues: Issue[] = [];
    const parts: PreparedPart[] = [];
    const skipped: string[] = [];
    for (const p of x.parts) {
      if (!p.len.trim() && !p.qty.trim()) continue;
      const len = parseLen(p.len, u), qty = parseQty(p.qty);
      if (!(len > 0 && len <= MAX_LEN[u]) || !(qty > 0 && qty <= MAX_QTY)) { skipped.push(`${p.mark.trim() || auto.get(p.id)}: ${p.len.trim() || '?'} × ${p.qty.trim() || '?'}`); continue; }
      parts.push({ id: p.id, mark: p.mark.trim() || auto.get(p.id)!, len, qty });
    }
    if (skipped.length) issues.push('rows');
    if (!settingsOk) issues.push('settings');
    const label = sectionLabel(x, u);
    if (!label) issues.push('spec');
    if (x.shape !== 'custom' && validate(x.shape, dimsOf(x, u))) issues.push('geometry');

    let job: NestJob | null = null;
    const base = { key: x.id, parts: parts.map((p) => ({ id: p.id, lengthMm: p.len, qty: p.qty })), settings: { kerfMm: kerf, trimMm: trim, minRemnantMm: minRemnant, timeLimitMs } };
    if (x.stockMode === 'std') {
      const extra = customStocks(x, u);
      const stocks = [...new Set([...x.stocks.map((v) => stdToUnit(v, u)), ...extra])].sort((a, b) => b - a);
      if (!stocks.length || extra.some((n) => !(n > 0 && n <= MAX_LEN[u]))) issues.push('stock');
      else if (parts.length && settingsOk) job = { ...base, mode: 'std', stocks };
    } else {
      const minMm = parseLen(x.orderMin, u), maxMm = parseLen(x.orderMax, u), stepMm = parseLen(x.orderStep, u);
      if (!(minMm > 0 && maxMm >= minMm && maxMm <= MAX_LEN[u] && stepMm > 0)) issues.push('range');
      else if (parts.length && settingsOk) job = { ...base, mode: 'order', range: { minMm, maxMm, stepMm } };
    }
    const maxStock = !job ? 0 : job.mode === 'std' ? job.stocks[0] : job.range.maxMm;
    const tooLongFor = job && parts.some((p) => p.len > maxStock - trim + 1e-6) ? maxStock : null;
    return { units: u, section: x, label, kgm: unitMass(x, u), parts, issues, job, tooLongFor, skipped };
  });
}

// ── 결과 합계 ─────────────────────────────────────────
export interface SectionResult { prep: Prepared; result: NestResult; candidates: OrderCandidate[]; picked: number }
export interface Weights { stock: number | null; parts: number | null; reusable: number | null; scrap: number | null; loss: number | null }
export function weightsOf(r: NestResult, kgm: number | null, u: Units): Weights {
  const w = (len: number) => (kgm === null ? null : toMeters(len, u) * kgm);
  return { stock: w(r.stockTotalMm), parts: w(r.partsTotalMm), reusable: w(r.reusableMm), scrap: w(r.scrapMm), loss: w(r.kerfTotalMm + r.trimTotalMm) };
}
export function totals(list: SectionResult[], u: Units) {
  let bars = 0, stockLen = 0, partLen = 0, unknown = false;
  const sum = { stock: 0, parts: 0, reusable: 0, scrap: 0, loss: 0 };
  for (const x of list) {
    bars += x.result.bars; stockLen += x.result.stockTotalMm; partLen += x.result.partsTotalMm;
    const w = weightsOf(x.result, x.prep.kgm, u);
    if (w.stock === null) { if (x.result.bars) unknown = true; continue; }
    sum.stock += w.stock; sum.parts += w.parts!; sum.reusable += w.reusable!; sum.scrap += w.scrap!; sum.loss += w.loss!;
  }
  return { bars, stockLen, partLen, unknown, weights: sum, yield: unknown || !sum.stock ? (stockLen ? partLen / stockLen : 0) : sum.parts / sum.stock };
}
/** 규격 하나의 수율 */
export const yieldOf = (r: NestResult) => (r.stockTotalMm ? r.partsTotalMm / r.stockTotalMm : 0);

/** 총길이를 더 줄일 수 없음이 확인됐는지 (너무 길어 뺀 부재는 따로 알리므로 여기서는 보지 않는다) */
export const isProven = (r: NestResult) => r.stockTotalMm - r.lowerBoundMm < 0.005;

/** 부재표에 적을 번호 — 배치하지 못한 부재는 구분해 적는다 */
export const partMark = (r: NestResult, p: PreparedPart, isKo: boolean) =>
  r.unplaced.some((q) => q.partId === p.id) ? `${p.mark} (${isKo ? '배치 못 함' : 'not placed'})` : p.mark;

/** 결과에 들어가지 못한 것 — 화면·PDF·엑셀·복사에 같은 문장으로 적는다 */
export function omissions(all: Prepared[], list: SectionResult[], isKo: boolean): string[] {
  return all.flatMap((p, i) => {
    const name = p.label || (isKo ? `규격 ${i + 1}` : `Section ${i + 1}`), out: string[] = [];
    if (p.skipped.length) out.push(`${name} — ${isKo ? '읽지 못한 줄' : 'unreadable rows'}: ${p.skipped.join(', ')}`);
    if (p.parts.length && !list.some((x) => x.prep.section.id === p.section.id)) {
      out.push(`${name} — ${isKo ? '원자재 길이나 조건이 맞지 않아 계산 못 함' : 'not calculated, check stock length and settings'}: ${p.parts.map((q) => `[${q.mark}] ${fmtLenU(q.len, p.units)} × ${q.qty}`).join(', ')}`);
    }
    const un = list.find((x) => x.prep.section.id === p.section.id)?.result.unplaced ?? [];
    const marks = new Map(p.parts.map((q) => [q.id, q.mark]));
    if (un.length) out.push(`${name} — ${isKo ? '원자재보다 긴 부재' : 'longer than the stock'}: ${un.map((q) => `[${marks.get(q.partId)}] ${fmtLenU(q.lengthMm, p.units)} × ${q.qty}`).join(', ')}`);
    return out;
  });
}

/** 본 번호 범위: 배치 순서대로 #1~#3, #4 … */
export function barRanges(r: NestResult): string[] {
  let n = 0;
  return r.patterns.map((p) => { const from = n + 1; n += p.bars; return p.bars > 1 ? `#${from}~#${n}` : `#${from}`; });
}
