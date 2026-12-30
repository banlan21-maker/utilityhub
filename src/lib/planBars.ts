// 절단 배치 계산의 입구 — 직각 절단만 있으면 barNesting, 보유 잔재·사선·이어붙이기가 있으면 barNestingPlus 로 보낸다.
// 화면·PDF·엑셀은 여기서 나온 PlanResult 하나만 본다. 길이 단위는 barNesting 과 같다(단위 없는 숫자).
import { bestOrderLengths, nestBars, type NestPattern, type NestResult, type NestSettings, type OrderRange } from './barNesting';
import { nestPlus, type OwnedBar, type PlacedPiece, type PlusPart, type PlusResult } from './barNestingPlus';

export type { OwnedBar, PlacedPiece, PlusPart };

export interface SpliceRule {
  /** 이어붙일 조각 하나의 최소 길이 */
  minPieceMm: number;
  /** 이음마다 두 조각 사이에 두는 틈 (용접 루트 간격) */
  gapMm: number;
}
export interface PlanInput {
  parts: PlusPart[];
  /** 사선이 기울어지는 방향의 단면 치수 */
  heightMm: number;
  owned: OwnedBar[];
  splice: SpliceRule | null;
  settings: NestSettings;
}
export interface PlanPattern extends NestPattern {
  /** 가지고 있던 토막이면 true */
  owned?: boolean;
  /** 사선이 있는 본: 왼쪽부터 놓인 자리 */
  pieces?: PlacedPiece[];
}
/** 이어붙이는 부재 하나의 조각 길이 (왼쪽부터) */
export interface SpliceInfo { partId: string; lengths: number[]; qty: number }
export interface PlanResult extends Omit<NestResult, 'patterns'> {
  // bars · stockCounts · stockTotalMm · lowerBoundMm 은 새로 살 자재만 센다
  patterns: PlanPattern[];
  ownedBars: number;
  ownedStockMm: number;
  splices: SpliceInfo[];
}
export interface PlanCandidate { stockMm: number; result: PlanResult }

/** 조각 id: 원래 부재 id 뒤에 ~1, ~2 … */
export const pieceId = (id: string, i: number) => `${id}~${i + 1}`;

const EPS = 1e-6;
const square = (p: PlusPart) => p.tl === 0 && p.tr === 0;

/** 부재가 원자재에서 차지하는 전체 폭 (가장 긴 모서리 + 나란한 사선이 삐져나온 만큼) */
export function extent(p: Pick<PlusPart, 'lengthMm' | 'tl' | 'tr'>, h: number): number {
  const base = p.lengthMm - Math.max(0, (p.tr - p.tl) * h);
  return Math.max(base, base + p.tr * h) - Math.min(0, p.tl * h);
}

function fromPlain(r: NestResult): PlanResult {
  return { ...r, ownedBars: 0, ownedStockMm: 0, splices: [] };
}
function fromPlus(r: PlusResult, parts: PlusPart[]): PlanResult {
  const counts = new Map<number, number>();
  const patterns = r.patterns.map((p): PlanPattern => {
    if (p.ownedId === null) counts.set(p.stockMm, (counts.get(p.stockMm) ?? 0) + p.bars);
    const cuts: PlanPattern['cuts'] = [];
    for (const q of p.pieces) {
      const hit = cuts.find((c) => c.partId === q.partId);
      if (hit) hit.count++; else cuts.push({ partId: q.partId, lengthMm: q.lengthMm, count: 1 });
    }
    cuts.sort((a, b) => b.lengthMm - a.lengthMm);
    return {
      stockMm: p.stockMm, bars: p.bars, cuts, kerfs: p.cutsPerBar, kerfMm: p.lossMm, remnantMm: p.remnantMm,
      ...(p.ownedId !== null && { owned: true }), ...(p.pieces.some((q) => q.tl || q.tr) && { pieces: p.pieces }),
    };
  });
  const known = new Set(parts.map((p) => p.id));
  return {
    patterns, stockCounts: [...counts].sort(([a], [b]) => b - a).map(([stockMm, bars]) => ({ stockMm, bars })),
    bars: r.newBars, stockTotalMm: r.newStockMm, partsTotalMm: r.partsMeanMm, kerfTotalMm: r.lossMm, trimTotalMm: r.trimMm,
    remnantTotalMm: r.remnantMm, reusableMm: r.reusableMm, scrapMm: r.scrapMm, lowerBoundMm: r.lowerBoundMm, optimal: r.optimal,
    unplaced: r.unplaced.filter((q) => known.has(q.partId)), ownedBars: r.ownedBars, ownedStockMm: r.ownedStockMm, splices: [],
  };
}

function solve(parts: PlusPart[], x: PlanInput, stocks: number[], timeLimitMs: number): PlanResult {
  const s = { ...x.settings, timeLimitMs };
  if (!x.owned.length && parts.every(square)) return fromPlain(nestBars(parts, stocks, s));
  return fromPlus(nestPlus(parts, x.heightMm, stocks, x.owned, s), parts);
}

// ── 이어붙이기 ─────────────────────────────────────────
// 조각 길이는 0.01 단위 정수로 다룬다. 끝 조각에는 사선이 다 들어갈 자리가 있어야 하므로 조각마다 최소 길이가 다르다.
const toU = (v: number) => Math.round(v * 100);
interface Cut { key: string; lens: number[] }

/** 조각마다 [최소, 최대] 를 지키며 합이 sum 이 되게 나눈다. order 순서로 최대까지 채운다. 안 되면 null */
function fill(sum: number, lows: number[], caps: number[], order: number[]): number[] | null {
  const out = lows.slice();
  let left = sum - lows.reduce((a, b) => a + b, 0);
  if (left < 0 || lows.some((v, i) => v > caps[i])) return null;
  for (const i of order) { const add = Math.min(left, caps[i] - out[i]); out[i] += add; left -= add; }
  return left ? null : out;
}
/** 되도록 고르게: 가장 짧은 조각부터 같은 높이까지 올린다 */
function even(sum: number, lows: number[], cap: number): number[] | null {
  const n = lows.length;
  if (sum < lows.reduce((a, b) => a + b, 0) || lows.some((v) => v > cap) || sum > cap * n) return null;
  const up = lows.map((_, i) => i).sort((a, b) => lows[b] - lows[a]), out = lows.slice();
  let left = sum;
  up.forEach((i, k) => { out[i] = Math.max(lows[i], Math.floor(left / (n - k))); left -= out[i]; });
  if (left) for (const i of up) { const add = Math.min(left, cap - out[i]); out[i] += add; left -= add; }
  return left ? null : out;
}

/** 부재 하나를 나누는 방법들. 이음 수가 적은 것부터. targets = 딱 맞추면 좋은 조각 길이(보유 토막, 다른 부재 옆에 남는 자리) */
function cutsOf(p: PlusPart, h: number, r: SpliceRule, stocks: number[], owned: number[], targets: number[]): Cut[] {
  // owned = 토막마다 쓸 수 있는 길이 (긴 것부터, 같은 길이도 개수만큼)
  const full = extent(p, h) * 100, gap = r.gapMm * 100, min = Math.max(1, toU(r.minPieceMm));
  const first = Math.max(min, Math.ceil(Math.abs(p.tl) * h * 100 - 1e-6)), last = Math.max(min, Math.ceil(Math.abs(p.tr) * h * 100 - 1e-6));
  const buy = Math.max(0, ...stocks), top = Math.max(buy, ...owned);
  if (top < Math.max(min, first, last)) return [];
  const lowsOf = (n: number) => Array.from({ length: n }, (_, i) => (i === 0 ? first : i === n - 1 ? last : min));
  const least = (cap: number) => {
    if (cap < Math.max(min, first, last)) return 0;
    const n = Math.max(2, Math.ceil((full + gap) / (cap + gap) - 1e-6));
    return first + last + (n - 2) * min <= Math.round(full - (n - 1) * gap) ? n : 0;
  };
  const from = least(top), to = Math.min(2000, buy ? least(buy) || from : Math.max(from, owned.length)), out: Cut[] = [], seen = new Set<string>();
  const add = (key: string, lens: number[] | null) => { if (lens && !seen.has(String(lens))) { seen.add(String(lens)); out.push({ key, lens: lens.map((v) => v / 100) }); } };
  for (let n = from; n >= 2 && n <= to; n++) {
    // 틈은 모두 더한 뒤에 한 번만 반올림한다
    const sum = Math.round(full - (n - 1) * gap), lows = lowsOf(n), fwd = lows.map((_, i) => i), back = fwd.slice().reverse(), rest = buy || top;
    for (const c of [...new Set([...stocks, ...owned])].sort((x, y) => y - x).slice(0, 8)) {
      add(`F${n - from}:${c}`, fill(sum, lows, lows.map(() => c), fwd));
      add(`B${n - from}:${c}`, fill(sum, lows, lows.map(() => c), back));
    }
    add(`E${n - from}`, even(sum, lows, rest));
    // 길이가 다른 토막 여러 개를 이어 쓰기: 긴 토막 k개 + 나머지는 새 자재
    for (let k = buy ? 1 : n; k <= Math.min(n, owned.length, buy ? 6 : n); k++) {
      const caps = lows.map((_, i) => (i < k ? owned[i] : rest));
      add(`O${n - from}:${k}`, fill(sum, lows, caps, fwd));
      add(`P${n - from}:${k}`, fill(sum, lows, caps.slice().reverse(), back));
    }
    if (n > 60) continue;
    for (const t of targets) for (const at of n > 2 ? [n - 1, 0, 1] : [1, 0]) {
      if (t < lows[at] || t > top) continue;
      const lo = lows.slice(), cap = lows.map(() => rest); lo[at] = cap[at] = t;
      add(`T${n - from}:${t}:${at}`, fill(sum, lo, cap, fwd));
    }
  }
  return out;
}

const lost = (r: PlanResult) => r.unplaced.reduce((n, q) => n + q.qty, 0);
const joints = (r: PlanResult) => r.splices.reduce((n, q) => n + (q.lengths.length - 1) * q.qty, 0);
/** 못 넣은 것 → 이음 수 → 새 자재 총길이 → 본수 → 쓴 토막 길이가 적은 쪽 */
const better = (a: PlanResult, b: PlanResult) =>
  (lost(a) - lost(b) || joints(a) - joints(b) || (Math.abs(a.stockTotalMm - b.stockTotalMm) > 0.005 ? a.stockTotalMm - b.stockTotalMm : 0) || a.bars - b.bars || a.ownedStockMm - b.ownedStockMm) < 0;

/** 고른 원자재 길이들로 배치 */
export function planBars(x: PlanInput, stockMm: number[]): PlanResult {
  const stocks = [...new Set(stockMm)].sort((a, b) => b - a), { splice, heightMm: h, settings: { trimMm: trim, kerfMm: kerf, timeLimitMs } } = x;
  const start = Date.now(), usable = (v: number) => toU(v) - toU(trim);
  const buy = stocks.map(usable).filter((v) => v > 0), have = [...new Set(x.owned.map((o) => usable(o.lengthMm)))].filter((v) => v > 0);
  const isLong = (p: PlusPart) => extent(p, h) * 100 > Math.max(0, ...buy) + EPS;
  const pieces = x.owned.flatMap((o) => Array<number>(Math.min(o.qty, 60)).fill(usable(o.lengthMm))).filter((v) => v > 0).sort((a, b) => b - a).slice(0, 60);
  const long = splice ? x.parts.filter(isLong) : [];
  if (!splice || !long.length) return solve(x.parts, x, stocks, timeLimitMs);

  // 다른 부재를 놓고 남는 자리에 조각이 딱 맞으면 자재가 준다
  const targets = new Set<number>(have);
  for (const c of [...new Set([...buy, ...have])]) for (const p of x.parts) {
    if (isLong(p)) continue;
    const w = toU(extent(p, h)) + toU(kerf);
    for (let n = 1; n <= Math.min(p.qty, 4) && c - n * w > 0 && targets.size < 48; n++) targets.add(c - n * w);
  }
  const cuts = new Map(long.map((p) => [p.id, cutsOf(p, h, splice, buy, pieces, [...targets])]));
  // 가지고 있는 긴 토막에 통째로 들어가는 부재는 잇지 않는다
  const inOwned = (list: PlusPart[], ms: number) => {
    const left = new Map(nestPlus(list, h, [], x.owned, { ...x.settings, timeLimitMs: ms }).unplaced.map((q) => [q.partId, q.qty]));
    return new Map(list.map((p) => [p.id, p.qty - (left.get(p.id) ?? 0)]));
  };
  // keeps = 어느 부재를 몇 개 통째로 둘지: 안 둠 · 되도록 많이 · 한 부재를 먼저
  const keeps: Map<string, number>[] = [new Map()];
  if (Math.max(0, ...have) > Math.max(0, ...buy)) {
    keeps.unshift(inOwned(long, timeLimitMs * 0.08));
    if (long.length > 1) for (const p of long.slice(0, 8)) keeps.push(inOwned([p], timeLimitMs * 0.01));
  }
  const keepOf = new Map(long.map((p) => [p.id, [...new Set(keeps.map((k) => k.get(p.id) ?? 0))]]));
  type Choice = Map<string, { cut: number; keep: number }>;
  const run = (choice: Choice, ms: number): PlanResult => {
    const parts: PlusPart[] = [], splices: SpliceInfo[] = [];
    for (const p of x.parts) {
      const c = choice.get(p.id), lens = c && cuts.get(p.id)![c.cut]?.lens;
      if (!c || !lens || c.keep >= p.qty) { parts.push(p); continue; }
      if (c.keep) parts.push({ ...p, qty: c.keep });
      const qty = p.qty - c.keep;
      lens.forEach((lengthMm, i) => parts.push({ ...p, id: pieceId(p.id, i), qty, lengthMm, tl: i ? 0 : p.tl, tr: i < lens.length - 1 ? 0 : p.tr }));
      splices.push({ partId: p.id, lengths: lens, qty });
    }
    const r = { ...solve(parts, x, stocks, ms), splices };
    // 나누는 자리를 달리해도 넘을 수 없는 하한에 닿았을 때만 증명으로 친다 (이음 수가 같거나 적은 방법들 가운데)
    if (splices.length) {
      r.lowerBoundMm = Math.min(r.lowerBoundMm, spliceBound(x, stocks, joints(r)));
      r.optimal = !lost(r) && r.stockTotalMm - r.lowerBoundMm < 0.005;
    }
    return r;
  };
  let best: PlanResult | null = null, bestChoice: Choice = new Map();
  const spent = () => Date.now() - start;
  const attempt = (choice: Choice, ms: number) => {
    const r = run(choice, ms);
    if (best && !better(r, best)) return false;
    best = r; bestChoice = choice;
    return true;
  };
  const keys = [...new Set([...cuts.values()].flatMap((c) => c.map((q) => q.key)))].filter((k) => !k.startsWith('T')).slice(0, 24);
  // 새 자재만으로 되는 나누기를 맨 먼저 — 시간이 모자라도 부재가 빠지지 않게
  const safe = (w: Map<string, number>): Choice => new Map(long.map((p) => [p.id, { cut: Math.max(0, cuts.get(p.id)!.findIndex((q) => q.lens.every((v) => toU(v) <= Math.max(0, ...buy)))), keep: w.get(p.id) ?? 0 }]));
  const plans = [safe(new Map()), safe(keeps[0]), ...(keys.length ? keys : ['']).flatMap((key) => keeps.map((w): Choice => new Map(long.map((p) => [p.id, { cut: Math.max(0, cuts.get(p.id)!.findIndex((q) => q.key === key)), keep: w.get(p.id) ?? 0 }]))))];
  const fewest = long.reduce((n, p) => { const c = cuts.get(p.id)![0]; return n + (c ? (c.lens.length - 1) * (p.qty - Math.max(...keepOf.get(p.id)!)) : 0); }, 0);
  const done = () => best !== null && best.optimal && joints(best) <= fewest;
  for (const c of plans) { if (best && (done() || spent() > timeLimitMs * 0.4)) break; attempt(c, (timeLimitMs * 0.4) / plans.length); }
  // 부재 하나씩 나누는 자리를 바꿔 본다
  for (let again = true; again && !done();) {
    again = false;
    for (const p of long) for (let cut = 0; cut < cuts.get(p.id)!.length; cut++) for (const keep of keepOf.get(p.id)!) {
      if (spent() > timeLimitMs * 0.7 || done()) { again = false; break; }
      const now = bestChoice.get(p.id)!;
      if (now.cut === cut && now.keep === keep) continue;
      if (attempt(new Map(bestChoice).set(p.id, { cut, keep }), Math.min(20, timeLimitMs * 0.05))) again = true;
    }
  }
  const left = timeLimitMs - spent();
  if (!best!.optimal && left > timeLimitMs * 0.1) attempt(bestChoice, left);
  return best!;
}
/** 이음이 cuts 곳 이하일 때 넘을 수 없는 하한: 부재 부피에서 틈과 토막을 뺀 것을 원자재 길이로 올린다 */
function spliceBound(x: PlanInput, stocks: number[], cuts: number): number {
  const h = x.heightMm, trim = x.settings.trimMm, fit = stocks.filter((s) => s > trim);
  const net = x.parts.reduce((n, p) => n + p.qty * (p.lengthMm - (Math.abs(p.tr - p.tl) * h) / 2), 0)
    - cuts * (x.splice?.gapMm ?? 0) - x.owned.reduce((n, o) => n + o.qty * Math.max(0, o.lengthMm - trim), 0);
  if (net <= 0 || !fit.length) return 0;
  // 한 가지 길이면 본수로 올리고, 여러 길이면 총길이 비율로만 따진다
  if (fit.length === 1) return Math.ceil(net / (fit[0] - trim) - 1e-9) * fit[0];
  return net * Math.min(...fit.map((s) => s / (s - trim)));
}

/** 주문 길이 범위에서 가장 덜 사는 길이 3개 */
export function planOrder(x: PlanInput, range: OrderRange): PlanCandidate[] {
  if (!x.owned.length && !x.splice && x.parts.every(square)) {
    return bestOrderLengths(x.parts, range, x.settings).map((c) => ({ stockMm: c.stockMm, result: fromPlain(c.result) }));
  }
  const start = Date.now(), limit = x.settings.timeLimitMs, before = (share: number) => Date.now() - start < limit * share;
  const count = Math.floor((range.maxMm - range.minMm) / range.stepMm + 1e-9) + 1;
  const at = (i: number) => Math.round((range.minMm + i * range.stepMm) * 100) / 100;
  const trim = x.settings.trimMm, longestOwned = Math.max(0, ...x.owned.map((o) => o.lengthMm));
  // 부재가 안 들어가는 짧은 길이는 뺀다 (이어붙이기를 켰으면 모두 후보)
  const need = x.splice ? trim : Math.max(0, ...x.parts.map((p) => extent(p, x.heightMm)).filter((v) => v > longestOwned - trim + EPS)) + trim;
  let from = Math.max(0, Math.ceil((need - range.minMm) / range.stepMm - 1e-9));
  while (from < count && (at(from) <= trim || at(from) < need - EPS)) from++;
  if (from >= count) return [];
  // 간격이 아주 촘촘하면 범위 전체에서 고르게 솎는다. 양끝은 늘 본다
  const skip = Math.max(1, Math.ceil((count - from) / 20_000)), all: number[] = [];
  for (let i = from; i < count; i += skip) all.push(at(i));
  if (all[all.length - 1] !== at(count - 1)) all.push(at(count - 1));

  const done = new Map<number, PlanResult>();
  const run = (v: number, ms: number) => {
    const r = planBars({ ...x, settings: { ...x.settings, timeLimitMs: ms } }, [v]), old = done.get(v);
    if (!old || better(r, old)) done.set(v, r);
  };
  const ranked = () => [...done].map(([stockMm, result]) => ({ stockMm, result })).sort((a, b) => (better(a.result, b.result) ? -1 : better(b.result, a.result) ? 1 : b.stockMm - a.stockMm));
  // 1) 듬성듬성 훑고 2) 좋은 길이 둘레를 채우고 3) 간격을 반씩 줄여 나머지를 보고 4) 상위 후보를 다시 푼다
  const last = all.length - 1;
  let stride = Math.max(1, Math.ceil(all.length / 60));
  run(all[last], 6);
  if (before(0.4)) run(all[0], 6);
  for (let i = last; i >= 0 && before(0.4); i -= stride) if (!done.has(all[i])) run(all[i], 6);
  const near = ranked().slice(0, 4).flatMap(({ stockMm }) => { const i = all.indexOf(stockMm); return Array.from({ length: 2 * stride - 1 }, (_, k) => all[i - stride + 1 + k]); });
  for (const v of near) if (v !== undefined && !done.has(v) && before(0.55)) run(v, 6);
  while (stride > 1 && before(0.7)) {
    stride = Math.ceil(stride / 2);
    for (let i = last; i >= 0 && before(0.7); i -= stride) if (!done.has(all[i])) run(all[i], 6);
  }
  const top = ranked().slice(0, 5);
  top.forEach(({ stockMm, result }, i) => { const ms = limit * 0.95 - (Date.now() - start); if (ms > 10 && !result.optimal) run(stockMm, ms / (top.length - i)); });
  // 다 배치되는 길이가 있으면 그것만 권한다
  const list = ranked(), full = list.filter((c) => !lost(c.result));
  return (full.length ? full : x.splice ? [] : list).slice(0, 3);
}
