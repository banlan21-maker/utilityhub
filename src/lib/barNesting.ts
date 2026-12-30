export interface CutPart { id: string; lengthMm: number; qty: number }
export interface NestSettings {
  kerfMm: number;          // 톱날 두께 (절단 1회마다 없어지는 길이)
  trimMm: number;          // 끝단 정리: 원자재 1본마다 먼저 버리는 길이(톱날 포함, 양끝 합계)
  minRemnantMm: number;    // 이 길이 이상 남으면 '재사용 잔재', 미만이면 고철
  timeLimitMs: number;     // 이 규격 하나에 쓸 최대 시간
}
export interface PatternCut { partId: string; lengthMm: number; count: number }
export interface NestPattern {
  stockMm: number; bars: number;           // 같은 배치가 몇 본인지
  cuts: PatternCut[];                      // 긴 것부터
  kerfs: number;                           // 1본당 톱질 횟수
  kerfMm: number;                          // 1본당 톱밥으로 없어지는 길이
  remnantMm: number;                       // 1본당 남는 길이
}
export interface NestResult {
  patterns: NestPattern[];
  stockCounts: { stockMm: number; bars: number }[];   // 긴 원자재부터
  bars: number;
  stockTotalMm: number; partsTotalMm: number; kerfTotalMm: number; trimTotalMm: number;
  remnantTotalMm: number;                  // 재사용 + 고철
  reusableMm: number; scrapMm: number;     // remnantTotalMm 을 minRemnantMm 로 나눈 것
  lowerBoundMm: number;                    // 증명된 하한(원자재 총길이)
  optimal: boolean;                        // stockTotalMm 이 더 줄 수 없음이 증명됐을 때만 true
  unplaced: { partId: string; lengthMm: number; qty: number }[]; // 어떤 원자재에도 안 들어가는 부재
}

export interface OrderRange { minMm: number; maxMm: number; stepMm: number }
export interface OrderCandidate { stockMm: number; result: NestResult }

type Demand = { partId: string; length: number; qty: number }
type Job = {
  k: number; t: number; min: number
  sizes: number[]; qty: number[]; groups: Demand[][]
  unplaced: NestResult['unplaced']
}
type Row = { stock: number; counts: number[]; times: number }
type Plan = { rows: Row[]; cost: number; bars: number; score: number }
type Solution = { plan: Plan; bound: number }

function units(mm: number) {
  const n = Math.round(mm * 100)
  return Number.isSafeInteger(n) && n > 0 ? n : 0
}

function prepare(parts: CutPart[], max: number, s: NestSettings): Job {
  const k = units(s.kerfMm), t = units(s.trimMm)
  const bySize = new Map<number, Demand[]>()
  const unplaced: Job['unplaced'] = []
  for (const part of parts) {
    const length = units(part.lengthMm), qty = Math.floor(part.qty)
    if (!length || !Number.isSafeInteger(qty) || qty < 1) continue
    if (length > max - t) {
      unplaced.push({ partId: part.id, lengthMm: length / 100, qty })
      continue
    }
    const size = length + k
    if (!bySize.has(size)) bySize.set(size, [])
    bySize.get(size)!.push({ partId: part.id, length, qty })
  }
  const sizes = [...bySize.keys()].sort((a, b) => b - a)
  const groups = sizes.map(v => bySize.get(v)!)
  const qty = groups.map(g => g.reduce((sum, p) => sum + p.qty, 0))
  return { k, t, min: units(s.minRemnantMm), sizes, groups, qty, unplaced }
}

function dot(a: number[], b: number[]) {
  return a.reduce((sum, v, i) => sum + v * b[i], 0)
}

function better(a: Plan, b: Plan) {
  return (a.cost - b.cost || a.bars - b.bars || b.score - a.score ||
    a.rows.length - b.rows.length) < 0
}

function empty(): Plan {
  return { rows: [], cost: 0, bars: 0, score: 0 }
}

function append(j: Job, plan: Plan, counts: number[], stock: number, times: number) {
  const rem = stock - j.t - dot(counts, j.sizes)
  plan.cost += stock * times
  plan.bars += times
  if (rem >= j.min) plan.score += times * rem ** 2
  plan.rows.push({ counts, stock, times })
}

// 부재마다 톱날을 포함하고 원자재에도 한 번 더해 마지막 절단을 보정한다.
function greedy(j: Job, stocks: number[], mix = false, remaining = j.qty.slice(), plan = empty()) {
  const { sizes, k, t } = j
  for (let i = 0; i < sizes.length; i++) {
    while (remaining[i]) {
      let chosen: number[] = [], stock = 0, used = 0
      for (let h = stocks.length - 1; h >= 0; h--) {
        const cap = stocks[h] - t + k
        if (cap < sizes[i]) break
        const counts = sizes.map(() => 0)
        let left = cap
        for (let r = i; r < sizes.length; r++) {
          counts[r] = Math.min(remaining[r], Math.floor(left / sizes[r]))
          left -= counts[r] * sizes[r]
        }
        const need = cap - left
        const fit = stocks.find(v => v - t + k >= need)!
        if (!stock || need * stock > used * fit) {
          chosen = counts
          stock = fit
          used = need
        }
        if (!mix) break
      }
      let times = Infinity
      chosen.forEach((v, r) => {
        if (v) times = Math.min(times, Math.floor(remaining[r] / v))
      })
      chosen.forEach((v, r) => { remaining[r] -= v * times })
      append(j, plan, chosen, stock, times)
    }
  }
  return plan
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

function ceilRatio(a: number, b: number, c: number) {
  return Number((BigInt(a) * BigInt(b) + BigInt(c) - BigInt(1)) / BigInt(c))
}

function lower(j: Job, stocks: number[], volume: number) {
  const v = j.k > j.t ? stocks[0] : stocks[stocks.length - 1]
  if (stocks.length === 1) {
    const cap = v - j.t + j.k
    let bars = Math.ceil(volume / cap), count = 0
    for (let i = 0; i < j.sizes.length; i++) {
      count += j.qty[i]
      bars = Math.max(bars, Math.ceil(count / Math.floor(cap / j.sizes[i])))
    }
    return bars * v
  }
  let bound = ceilRatio(volume, v, v - j.t + j.k)
  let count = 0
  for (let i = 0; i < j.sizes.length; i++) {
    count += j.qty[i]
    let best = Infinity
    for (const stock of stocks) {
      const slots = Math.floor((stock - j.t + j.k) / j.sizes[i])
      if (slots) best = Math.min(best, ceilRatio(count, stock, slots))
    }
    bound = Math.max(bound, best)
  }
  return bound
}

// 최소 원자재 길이로 나눈 나머지별로 만들 수 있는 가장 짧은 총길이를 구한다.
function roundBound(stocks: number[], bound: number) {
  const unit = stocks.reduce(gcd)
  const n = stocks[0] / unit
  const start = Math.ceil(bound / unit)
  if (n === 1 || n > 512) return start * unit
  const dist = Array<number>(n).fill(Infinity)
  const done = new Uint8Array(n)
  dist[0] = 0
  let result = Infinity
  for (let i = 0; i < n; i++) {
    let r = -1
    for (let h = 0; h < n; h++) {
      if (!done[h] && (r < 0 || dist[h] < dist[r])) r = h
    }
    done[r] = 1
    result = Math.min(result, dist[r] + Math.max(0, Math.ceil((start - dist[r]) / n)) * n)
    for (const v of stocks) {
      const d = dist[r] + v / unit
      dist[d % n] = Math.min(dist[d % n], d)
    }
  }
  return result * unit
}


// 가장 긴 남은 부재를 포함하는 모든 첫 본을 비교한다.
function exact(j: Job, stocks: number[], end: number) {
  const { sizes, k, t } = j
  const remaining = j.qty.slice()
  const memo = new Map<string, Plan>()
  let visits = 0
  const timeout = Symbol()
  function search(): Plan {
    const first = remaining.findIndex(v => v > 0)
    if (first < 0) return empty()
    const key = remaining.join(',')
    const cached = memo.get(key)
    if (cached) return cached
    const counts = sizes.map(() => 0)
    let best = greedy(j, stocks, false, remaining.slice())
    function fill(i: number, used: number) {
      if ((++visits & 127) === 0 && (Date.now() >= end || memo.size > 40000)) throw timeout
      while (i < sizes.length && !remaining[i]) i++
      if (i === sizes.length) {
        const stock = stocks.find(v => v - t + k >= used)!
        const rest = search()
        if (rest.cost + stock > best.cost) return
        const plan = { ...rest, rows: rest.rows.slice() }
        append(j, plan, counts.slice(), stock, 1)
        if (better(plan, best)) best = plan
        return
      }
      const max = Math.min(remaining[i], Math.floor((stocks[stocks.length - 1] - t + k - used) / sizes[i]))
      for (let n = max; n >= Number(i === first); n--) {
        remaining[i] -= n
        counts[i] = n
        fill(i + 1, used + n * sizes[i])
        remaining[i] += n
      }
      counts[i] = 0
    }
    fill(first, 0)
    memo.set(key, best)
    return best
  }
  try { return search() } catch (error) {
    if (error !== timeout) throw error
    return undefined
  }
}

// 단체법의 실수 쌍대값은 배치 선택에만 쓰고 하한은 정수 가격으로 다시 검증한다.
function columns(j: Job, stocks: number[], sol: Solution, end: number) {
  const { sizes, qty, k, t } = j
  const n = sizes.length
  const caps = stocks.map(v => v - t + k)
  const max = caps[caps.length - 1]
  const unit = Math.max(sizes.reduce(gcd), Math.ceil(max / 16000))
  const limit = Math.floor(max / unit)
  const dp = new Float64Array(limit + 1)
  const pick = new Int32Array(limit + 1)
  const basis = sizes.map((size, i) => {
    let h = caps.length - 1
    for (let r = 0; r < caps.length - 1; r++) {
      if (Math.floor(caps[r] / size) * stocks[h] > Math.floor(caps[h] / size) * stocks[r]) h = r
    }
    const count = Math.floor(caps[h] / size)
    return { stock: stocks[h], counts: sizes.map((_, r) => i === r ? count : 0) }
  })
  const inv = basis.map((b, i) => b.counts.map((v, r) => i === r ? 1 / v : 0))
  function price(weights: number[], values: number[]) {
    dp[0] = 0
    for (let c = 1; c <= limit; c++) {
      if (!(c & 1023) && Date.now() >= end) return false
      let best = dp[c - 1], index = -1
      for (let i = 0; i < n; i++) {
        if (weights[i] > c) continue
        const value = dp[c - weights[i]] + values[i]
        if (value > best) { best = value; index = i }
      }
      dp[c] = best
      pick[c] = index
    }
    return true
  }
  const weights = sizes.map(v => Math.ceil(v / unit))
  const relaxed = sizes.map(v => Math.floor(v / unit))
  for (let iter = 0; iter < 4 * n + 80 && Date.now() < end; iter++) {
    const x = inv.map(row => dot(row, qty))
    const dual = sizes.map((_, i) => inv.reduce((sum, row, r) => sum + row[i] * basis[r].stock, 0))
    if (!dual.every(Number.isFinite)) break
    if (iter % 5 === 0 || n <= 10) {
      const plan = empty(), rest = qty.slice()
      basis.forEach(({ stock, counts }, r) => {
        let times = Math.floor(x[r] + 1e-7)
        counts.forEach((v, i) => { if (v) times = Math.min(times, Math.floor(rest[i] / v)) })
        if (times > 0) {
          append(j, plan, counts, stock, times)
          counts.forEach((v, i) => { rest[i] -= times * v })
        }
      })
      greedy(j, stocks, true, rest, plan)
      if (better(plan, sol.plan)) sol.plan = plan
      if (sol.bound === sol.plan.cost) break
    }

    if (!price(weights, dual)) break
    let entering = -1, gain = 1 + 1e-9
    caps.forEach((cap, r) => {
      const ratio = dp[Math.floor(cap / unit)] / stocks[r]
      if (ratio > gain) { gain = ratio; entering = r }
    })
    const counts = sizes.map(() => 0)
    if (entering >= 0) {
      for (let c = Math.floor(caps[entering] / unit); c > 0;) {
        const i = pick[c]
        if (i >= 0) counts[i]++
        c -= i < 0 ? 1 : weights[i]
      }
    }
    if (entering < 0 || iter % 12 === 0 || n <= 10) {
      // 무게를 내린 완화 냅색은 모든 실제 배치를 포함한다. 무게 0은 가격도 0이다.
      const values = dual.map((v, i) => relaxed[i] ? Math.max(0, Math.floor(v * 1000)) : 0)
      if (!price(relaxed, values)) break
      const total = dot(values, qty)
      if (Number.isSafeInteger(total) && Number.isSafeInteger(dp[limit]) && dp[limit] > 0) {
        let bound = Infinity
        caps.forEach((cap, r) => {
          const profit = dp[Math.floor(cap / unit)]
          if (profit) bound = Math.min(bound, ceilRatio(total, stocks[r], profit))
        })
        sol.bound = Math.max(sol.bound, roundBound(stocks, bound))
        if (sol.bound === sol.plan.cost) break
      }
    }
    if (entering < 0) break
    const direction = inv.map(row => dot(row, counts))
    let pivot = -1, step = Infinity
    direction.forEach((v, i) => {
      if (v > 1e-9 && x[i] / v < step) { pivot = i; step = x[i] / v }
    })
    if (pivot < 0) break
    basis[pivot] = { counts, stock: stocks[entering] }
    const row = inv[pivot].map(v => v / direction[pivot])
    for (let i = 0; i < n; i++) {
      if (i === pivot) continue
      for (let r = 0; r < n; r++) inv[i][r] -= direction[i] * row[r]
    }
    inv[pivot] = row
  }
}


// 반복 배치에서 일부를 풀어 마지막 본과 함께 다시 배치한다.
function repack(j: Job, stocks: number[], sol: Solution, end: number) {
  const rows = sol.plan.rows
  for (let i = rows.length - 1; i >= Math.max(0, rows.length - 24) && Date.now() < end; i--) {
    const row = rows[i]
    const count = row.counts.reduce((a, b) => a + b, 0)
    if (count > 15) continue
    const demand = row.counts.slice()
    const plan = empty()
    let size = count
    for (let offset = 0; offset < rows.length; offset++) {
      const h = (i + offset) % rows.length
      const { counts, stock, times } = rows[h]
      const n = counts.reduce((a, b) => a + b, 0)
      const take = h === i ? 1 : Number(size + n <= 15)
      if (take && h !== i) {
        counts.forEach((v, r) => { demand[r] += v })
        size += n
      }
      if (times > take) append(j, plan, counts, stock, times - take)
    }
    if (size === count) continue
    const indices = demand.map((_, r) => r).filter(r => demand[r])
    const sub = { ...j, sizes: indices.map(r => j.sizes[r]), qty: indices.map(r => demand[r]) }
    const rest = exact(sub, stocks, Math.min(end, Date.now() + 8))
    if (!rest) continue
    for (const r of rest.rows) {
      const counts = demand.map(() => 0)
      indices.forEach((index, h) => { counts[index] = r.counts[h] })
      append(j, plan, counts, r.stock, r.times)
    }
    if (better(plan, sol.plan)) sol.plan = plan
    if (sol.bound === sol.plan.cost || rows.length <= 2) break
  }
}

function solve(j: Job, stocks: number[], end: number): Solution {
  if (!j.sizes.length) return { plan: empty(), bound: 0 }
  const sol = {
    plan: greedy(j, stocks),
    bound: roundBound(stocks, lower(j, stocks, dot(j.sizes, j.qty)))
  }
  if (stocks.length > 1) {
    const mixed = greedy(j, stocks, true)
    if (better(mixed, sol.plan)) sol.plan = mixed
  }
  const count = j.qty.reduce((a, b) => a + b, 0)
  if (sol.plan.bars === 1 && sol.plan.cost === sol.bound) return sol
  const small = count <= 22 || (count <= 80 && j.qty.reduce((a, b) => a * (b + 1), 1) <= 6000)
  if (small && Date.now() < end) {
    const plan = exact(j, stocks, Date.now() + (end - Date.now()) * 0.65)
    if (plan) return { plan, bound: plan.cost }
  }
  if (sol.plan.cost > sol.bound && Date.now() < end) columns(j, stocks, sol, end)
  if (sol.plan.cost > sol.bound && Date.now() < end) repack(j, stocks, sol, end)
  return sol
}

function finish(j: Job, { plan, bound }: Solution): NestResult {
  const { sizes, groups, k, t, unplaced } = j
  const pos = sizes.map(() => 0)
  const left = groups.map(g => g.map(p => p.qty))
  const patterns = new Map<string, NestPattern>()
  const stocks = new Map<number, number>()
  let kerf = 0, reusable = 0, scrap = 0
  for (const { counts, stock, times } of plan.rows) {
    stocks.set(stock, (stocks.get(stock) ?? 0) + times)
    const gap = stock - t + k - dot(counts, sizes)
    const rem = Math.max(0, gap - k)
    const n = counts.reduce((a, b) => a + b, 0)
    const loss = (n - 1) * k + Math.min(gap, k)
    kerf += times * loss
    if (rem >= j.min) reusable += times * rem
    else scrap += times * rem
    for (let bars = times; bars > 0;) {
      let batch = bars
      counts.forEach((v, i) => {
        if (v) batch = Math.min(batch, Math.max(1, Math.floor(left[i][pos[i]] / v)))
      })
      const cuts: PatternCut[] = []
      counts.forEach((v, i) => {
        while (v > 0) {
          const p = groups[i][pos[i]]
          const count = Math.min(v, left[i][pos[i]])
          const last = cuts[cuts.length - 1]
          if (last && last.partId === p.partId && last.lengthMm === p.length / 100) last.count += count
          else cuts.push({ partId: p.partId, lengthMm: p.length / 100, count })
          left[i][pos[i]] -= count * batch
          if (!left[i][pos[i]]) pos[i]++
          v -= count
        }
      })
      const key = JSON.stringify([stock, cuts])
      const found = patterns.get(key)
      if (found) found.bars += batch
      else patterns.set(key, { stockMm: stock / 100, bars: batch, cuts,
        kerfs: gap ? n : n - 1, kerfMm: loss / 100, remnantMm: rem / 100 })
      bars -= batch
    }
  }
  return {
    // 톱 앞에서 같은 길이 자재끼리 이어 자르도록 긴 원자재 · 많은 본부터
    patterns: [...patterns.values()].sort((a, b) => b.stockMm - a.stockMm || b.bars - a.bars),
    stockCounts: [...stocks].sort(([a], [b]) => b - a).map(([v, bars]) => ({ stockMm: v / 100, bars })),
    bars: plan.bars, stockTotalMm: plan.cost / 100,
    partsTotalMm: (dot(sizes, j.qty) - k * j.qty.reduce((a, b) => a + b, 0)) / 100,
    kerfTotalMm: kerf / 100, trimTotalMm: plan.bars * t / 100,
    remnantTotalMm: (reusable + scrap) / 100, reusableMm: reusable / 100, scrapMm: scrap / 100,
    lowerBoundMm: bound / 100, optimal: !unplaced.length && bound === plan.cost, unplaced
  }
}

function deadline(s: NestSettings) {
  return Date.now() + Math.max(0, s.timeLimitMs * 0.92 - 2)
}

export function nestBars(parts: CutPart[], stockMm: number[], s: NestSettings): NestResult {
  const end = deadline(s)
  const stocks = [...new Set(stockMm.map(units).filter(Boolean))].sort((a, b) => a - b)
  const j = prepare(parts, stocks.at(-1) ?? 0, s)
  return finish(j, solve(j, stocks.filter(v => v >= j.t + j.sizes.at(-1)! - j.k), end))
}

// 한 본에 들어갈 수 있는 조합이 바뀌는 첫 격자점만 모은다.
function breakpoints(j: Job, first: number, last: number, step: number, end: number) {
  const points = new Set([first])
  let visits = 0
  function visit(i: number, need: number): boolean {
    for (let r = i; r < j.sizes.length; r++) {
      let next = need
      for (let c = 1; c <= j.qty[r]; c++) {
        next += j.sizes[r]
        if (next > last) break
        if (++visits > 30000 || (!(visits & 255) && Date.now() >= end)) return false
        if (next > first) points.add(first + Math.ceil((next - first) / step) * step)
        if (!visit(r + 1, next)) return false
      }
    }
    return true
  }
  if (j.sizes.length > 60 || !visit(0, j.t - j.k)) return undefined
  return [...points].sort((a, b) => a - b)
}

export function bestOrderLengths(parts: CutPart[], range: OrderRange, s: NestSettings): OrderCandidate[] {
  const end = deadline(s)
  const start = Math.round(range.minMm * 100), max = units(range.maxMm), step = units(range.stepMm)
  if (!step || !Number.isSafeInteger(start) || start > max) return []
  const j = prepare(parts, max, s)
  if (j.unplaced.length || !j.sizes.length) return []
  const min = j.sizes[0] - j.k + j.t
  const first = start + Math.max(0, Math.ceil((min - start) / step)) * step
  const last = start + Math.floor((max - start) / step) * step
  if (first > last) return []
  const volume = dot(j.sizes, j.qty)
  type Entry = { stock: number; sol: Solution }
  const top: Entry[] = []
  const pending: { stock: number; stop: number; bound: number; cost: number }[] = []
  function compare(a: Entry, b: Entry) {
    return a.sol.plan.cost - b.sol.plan.cost || a.sol.plan.bars - b.sol.plan.bars || b.stock - a.stock
  }
  function offer(stock: number, stop: number, sol: Solution) {
    for (let i = 0; i < 3 && stock + i * step <= stop; i++) {
      const v = stock + i * step
      const cost = v * sol.plan.bars
      if (top.length === 3 && cost > top[2].sol.plan.cost) break
      const prev = top.findIndex(e => e.stock === v)
      if (prev >= 0) top.splice(prev, 1)
      const plan = i ? { ...sol.plan, cost, rows: sol.plan.rows.map(row => ({ ...row, stock: v })) } : sol.plan
      top.push({ stock: v, sol: { plan, bound: sol.bound / stock * v } })
      top.sort(compare)
      if (top.length > 3) top.pop()
    }
  }
  const scanEnd = Date.now() + (end - Date.now()) * 0.45
  const points = breakpoints(j, first, last, step, Date.now() + (end - Date.now()) * 0.05)
  let index = 0
  // 같은 최소 본수가 유지되는 구간에서 비용이 이미 큰 길이는 건너뛴다.
  for (let stock = first; stock <= last && (top.length < 3 || Date.now() < scanEnd);) {
    while (points && index < points.length && points[index] <= stock) index++
    const stop = points ? (points[index] ?? last + step) - step : stock
    const bars = Math.ceil(volume / (stock - j.t + j.k))
    const worst = top[2]?.sol.plan.cost ?? Infinity
    if (bars * stock > worst) {
      if (bars <= 1) break
      const next = Math.ceil(volume / (bars - 1)) + j.t - j.k
      stock = Math.max(stop + step, stock + Math.max(1, Math.ceil((next - stock) / step)) * step)
      continue
    }
    const bound = lower(j, [stock], volume)
    if (bound <= worst) {
      const sol = { plan: greedy(j, [stock]), bound }
      offer(stock, stop, sol)
      if (bound < sol.plan.cost) pending.push({ stock, stop, bound, cost: sol.plan.cost })
    }
    stock = stop + step
  }
  pending.sort((a, b) => a.bound - b.bound || a.cost - b.cost || b.stock - a.stock)
  for (let i = 0; i < pending.length && Date.now() < end; i++) {
    const entry = pending[i]
    if (entry.bound > (top[2]?.sol.plan.cost ?? Infinity)) break
    const until = Date.now() + (end - Date.now()) / Math.min(8, pending.length - i)
    offer(entry.stock, entry.stop, solve(j, [entry.stock], until))
  }
  return top.map(({ stock, sol }) => ({ stockMm: stock / 100, result: finish(j, sol) }))
}

