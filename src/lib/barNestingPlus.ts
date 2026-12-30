import { nestBars } from './barNesting';
import type { NestSettings } from './barNesting';
/** 허용되는 돌리기. 끝 기울기 (tl,tr) → R:(tr,tl)  X:(-tl,-tr)  T:(-tr,-tl) */
export type Turn = 'R' | 'X' | 'T';
export interface PlusPart {
  id: string;
  lengthMm: number;      // 가장 긴 모서리 길이
  qty: number;
  tl: number; tr: number; // 왼쪽 · 오른쪽 끝 기울기(= tan, 부호 있음). 직각 = 0
  turns: Turn[];          // 원래 방향은 항상 허용
}
export interface OwnedBar { id: string; lengthMm: number; qty: number }   // 가지고 있는 토막 (개수 제한, 값 0)
export interface PlacedPiece { partId: string; lengthMm: number; tl: number; tr: number; x0: number; x1: number } // 놓인 방향의 기울기, 바닥 모서리(h=0)의 왼쪽 · 오른쪽 x (원자재 왼쪽 끝 = 0)
export interface PlusPattern {
  stockMm: number; bars: number;
  ownedId: string | null;       // 보유 토막이면 그 id, 새 자재면 null
  pieces: PlacedPiece[];        // 왼쪽부터 자르는 순서
  cutsPerBar: number;           // 톱질 횟수
  lossMm: number;               // 1본당 톱밥 + 사선 자투리
  remnantMm: number;
}
export interface PlusResult {
  patterns: PlusPattern[];      // 보유 토막 먼저, 그다음 새 자재 긴 것 · 본수 많은 것부터
  newBars: number; newStockMm: number;      // 새로 사는 것
  ownedBars: number; ownedStockMm: number;  // 쓴 보유 토막
  partsMeanMm: number;          // 부재 평균 길이 합 (중량용)
  lossMm: number; trimMm: number; remnantMm: number; reusableMm: number; scrapMm: number;  // 새 자재 + 쓴 토막 합계
  lowerBoundMm: number;         // 새 자재 총길이의 증명된 하한
  optimal: boolean;             // newStockMm 이 더 줄 수 없음이 증명됐을 때만
  unplaced: { partId: string; lengthMm: number; qty: number }[];
}


const eps = 1e-8
const units = (x: number) => {
  const u = Math.round(x * 100)
  return Number.isSafeInteger(u) && u > 0 ? u : 0
}
const quantity = (x: number) => Number.isSafeInteger(Math.floor(x)) && x >= 1 ? Math.floor(x) : 0

export function meanLength(lengthMm: number, tl: number, tr: number, heightMm: number): number {
  return lengthMm - Math.abs(tr - tl) * heightMm / 2
}

type Shape = { index: number; tl: number; tr: number; mean: number; left: number; right: number }
type Item = { shapes: Shape[]; width: number; qty: number; exclusive: boolean }
type Stock = { size: number; id: string | null; qty: number; scrapIndex?: number }
type Row = { stock: Stock; path: Shape[]; rem: number }
type Plan = { rows: Row[]; missing: number; cost: number; bars: number; used: number; score: number }

function empty(): Plan {
  return { rows: [], missing: 0, cost: 0, bars: 0, used: 0, score: 0 }
}
function add(plan: Plan, row: Row) {
  plan.rows.push(row)
  if (row.stock.id === null) {
    plan.cost += units(row.stock.size)
    plan.bars++
  } else plan.used += units(row.stock.size)
  plan.score += row.rem ** 2
}
function better(a: Plan, b: Plan) {
  const diff = a.missing - b.missing || a.cost - b.cost || a.bars - b.bars || a.used - b.used
  if (diff) return diff < 0
  const lengths = (p: Plan) => p.rows.filter(r => r.stock.id !== null).map(r => r.stock.size).sort((x,y) => x-y)
  const x = lengths(a), y = lengths(b)
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i]
  return a.score > b.score
}

export function nestPlus(parts: PlusPart[], heightMm: number, stockMm: number[], owned: OwnedBar[], s: NestSettings): PlusResult {
  const start = Date.now()
  const budget = Number.isFinite(s.timeLimitMs) ? Math.max(0, s.timeLimitMs) : 0
  const end = start + Math.min(1600, budget * 0.76)
  const half = Number.isFinite(heightMm) && heightMm > 0 ? heightMm / 2 : 0
  const trim = units(s.trimMm) / 100, k = units(s.kerfMm) / 100
  const stocks: Stock[] = [...new Set(stockMm.map(units).filter(Boolean))].sort((a,b) => a-b)
    .map(v => ({ size: v / 100, id: null, qty: Infinity }))
  const scraps: Stock[] = owned.map(o => ({ size: units(o.lengthMm) / 100, id: o.id, qty: quantity(o.qty) }))
    .filter(o => o.qty && o.size > trim).sort((a,b) => a.size-b.size)
    .map((o, scrapIndex) => ({...o, scrapIndex}))
  const maxNew = stocks.at(-1)?.size ?? 0, maxOwned = scraps.at(-1)?.size ?? 0
  const remaining = parts.map(p => quantity(p.qty))
  const items: Item[] = []
  let straight = true
  parts.forEach(({lengthMm, tl, tr, turns}, index) => {
    const length = units(lengthMm) / 100, qty = remaining[index]
    if (!qty || !length || !Number.isFinite(tl) || !Number.isFinite(tr)) return
    const mean = meanLength(length, tl, tr, half * 2)
    if (!(2 * mean >= length - eps)) return
    const shapes: Shape[] = []
    function push(l: number, r: number) {
      if (!shapes.some(v => v.tl === l && v.tr === r))
        shapes.push({ index, tl:l, tr:r, mean, left: Math.abs(l)*half, right: Math.abs(r)*half })
    }
    push(tl,tr)
    if (turns.includes('R')) push(tr,tl)
    if (turns.includes('X')) push(-tl,-tr)
    if (turns.includes('T')) push(-tr,-tl)
    const width = shapes[0].left + mean + shapes[0].right
    if (width + trim > Math.max(maxNew,maxOwned) + eps) return
    items.push({ shapes, width, qty, exclusive: width + trim > maxNew + eps })
    if (tl || tr) straight = false
  })
  const count = items.reduce((n,i) => n+i.qty,0)
  const saw = (t: number) => k * Math.hypot(1,t)
  // 중앙에서 두 경계 사이 거리에 기울기 차이로 생기는 양 끝의 편차를 더한다.
  const gap = (a: number,b: number) => half*Math.abs(a-b) + saw(Math.max(Math.abs(a),Math.abs(b)))
  function advance(x: number, prev: Shape | undefined, v: Shape) {
    if (straight) return (units(x) + (prev ? units(k) : 0) + units(v.mean)) / 100
    return x + (prev ? gap(prev.tr,v.tl) : v.left) + v.mean
  }
  function row(stock: Stock, path: Shape[], right: number): Row {
    return { stock, path, rem: Math.max(0,stock.size-right-saw(path[path.length-1].tr)) }
  }

  // 같은 부분집합과 마지막 기울기에서는 중앙 오른쪽 끝이 가장 이른 경로가
  // 모든 후속 부재에 대해 우세하다. 마지막 톱밥은 본을 닫을 때만 반영한다.
  function exact(): Plan | undefined {
    const list = items.flatMap(i => Array<Item>(i.qty).fill(i))
    const full = (1 << count)-1
    type State = { x: number; path: Shape[] }
    const dp = Array.from({length:full+1}, () => new Map<number,State>())
    dp[0].set(0,{x:trim,path:[]})
    const widths = Array<number>(full+1).fill(Infinity)
    for (let mask=0; mask<full; mask++) {
      if (Date.now() >= end) return
      for (const {x,path} of dp[mask].values()) {
        for (let i=0; i<count; i++) {
          if (mask & (1<<i)) continue
          const next = mask | (1<<i)
          for (const v of list[i].shapes) {
            const nx = advance(x,path.at(-1),v)
            if (nx+v.right > Math.max(maxNew,maxOwned)+eps || nx >= (dp[next].get(v.tr)?.x ?? Infinity)) continue
            dp[next].set(v.tr,{x:nx,path:[...path,v]})
            widths[next] = Math.min(widths[next],nx+v.right)
          }
        }
      }
    }
    const memo = new Map<string,Plan>()
    const left = scraps.map(o => o.qty)
    let visits = 0
    function solve(mask: number): Plan | undefined {
      if (!mask) return empty()
      if (!(++visits % 128) && Date.now() >= end) return
      const key = mask+'|'+left.join(',')
      const cached = memo.get(key)
      if (cached) return cached
      const first = mask & -mask
      let best: Plan | undefined
      if (list[Math.log2(first)].exclusive) {
        const rest = solve(mask ^ first)
        if (!rest) return
        best = {...rest,missing:rest.missing+1}
      }
      for (let sub=mask; sub; sub=(sub-1)&mask) {
        if (!(sub & first) || !dp[sub].size) continue
        // 더 긴 토막을 쓴 해는 짧은 토막과 맞바꿔도 항상 들어간다.
        const h = scraps.findIndex((o,i) => left[i] && o.size+eps >= widths[sub])
        for (const stock of [stocks.find(o => o.size+eps >= widths[sub]),scraps[h]]) {
          if (!stock) continue
          if (stock.id !== null) left[h]--
          const rest = solve(mask ^ sub)
          if (!rest) return
          if (stock.id !== null) left[h]++
          const plan = {...rest,rows:rest.rows.slice()}
          let choice: Row | undefined
          for (const {x,path} of dp[sub].values()) {
            const right = x + path[path.length-1].right
            if (right > stock.size+eps) continue
            const candidate = row(stock,path,right)
            if (!choice || candidate.rem > choice.rem) choice = candidate
          }
          add(plan,choice!)
          if (!best || better(plan,best)) best = plan
        }
      }
      memo.set(key,best!)
      return best
    }
    const result = solve(full)
    return Date.now() < end ? result : undefined
  }


  let bound = 0
  const original = straight && !scraps.length
  function rectangular(demand: Item[], fraction: number, relaxed: boolean) {
    const input = demand.map(i => {
      const v = i.shapes[0]
      return {id:String(v.index),qty:i.qty,lengthMm:relaxed ? Math.floor(v.mean*100)/100 : units(parts[v.index].lengthMm)/100}
    })
    return nestBars(input,stocks.map(o => o.size),{...s,trimMm:trim,kerfMm:k,
      timeLimitMs:Math.max(0,(end-Date.now())*fraction)})
  }
  const byIndex = new Map(items.map(i => [i.shapes[0].index,i]))
  let seed = 397
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed / 4294967296
  }
  function build(pass: number): Plan | undefined {
    const plan = empty()
    const order = items.map(i => ({...i,rank:i.width * (pass < 3 ? 1 : 0.6+random())}))
      .sort((a,b) => Number(b.exclusive)-Number(a.exclusive) ||
        (pass === 1 && a.exclusive ? a.rank-b.rank : b.rank-a.rank))
    const available = pass === 3 && !items.some(i => i.exclusive) ? [] : scraps.map(o => ({...o}))
    const batches = count > 5000 ? new Map(order.map(i => [i.shapes[0].index,i])) : undefined
    let steps = 0
    while (true) {
      if (pass && Date.now() >= end) return
      const first = order.find(i => i.qty)
      if (!first) break
      const fits = (o: Stock) => o.qty && o.size+eps >= trim+first.width
      let stock: Stock | undefined = pass%3 === 2 ? available.slice().reverse().find(fits) : available.find(fits)
      if (!stock && first.exclusive) {
        plan.missing += first.qty
        first.qty = 0
        continue
      }
      if (!stock && straight && pass < 3 && (original || Date.now()+5 < end)) {
        const result = rectangular(order.filter(i => i.qty),original ? 1 : 0.24,false)
        if (original) bound = result.lowerBoundMm
        for (const p of result.patterns) {
          const path = p.cuts.flatMap(c => Array<Shape>(c.count).fill(byIndex.get(Number(c.partId))!.shapes[0]))
          for (let n=0; n<p.bars; n++)
            add(plan,{stock:{size:p.stockMm,id:null,qty:Infinity},path,rem:p.remnantMm})
        }
        break
      }
      stock ??= stocks[stocks.length-1]
      if (stock.id !== null) stock.qty--
      const path: Shape[] = []
      let x = trim
      while (true) {
        if (pass && !(++steps%32) && Date.now() >= end) return
        let chosen: typeof first | undefined, shape: Shape | undefined, nx = 0, score = -Infinity
        const prev = path.at(-1)
        for (const item of order) {
          if (!item.qty || (!prev && item !== first)) continue
          if (chosen?.exclusive && !item.exclusive) break
          if (x + item.shapes[0].mean > stock.size+eps) continue
          for (const v of item.shapes) {
            const next = advance(x,prev,v)
            if (next+v.right > stock.size+eps) continue
            const penalty = next-x-v.mean
            const value = item.rank - penalty*(pass%3 === 1 ? 1 : 4) +
              (!prev && pass%3 === 2 ? v.left*6 : 0) +
              (prev && prev.tr === v.tl && pass%2 === 0 ? item.width*0.15 : 0) - v.right*0.1
            if (value > score) {
              chosen = item
              shape = v
              nx = next
              score = value
            }
          }
        }
        if (!chosen || !shape) break
        chosen.qty--
        path.push(shape)
        x = nx
      }
      const right = x + path[path.length-1].right
      if (stock.id === null) stock = stocks.find(o => o.size+eps >= right)!
      const built = row(stock,path,right)
      add(plan,built)
      if (batches) {
        // 남은 수량으로 같은 선택을 계속할 수 있는 동안 경로를 공유한다.
        const counts = new Map<number,number>()
        for (const v of path) counts.set(v.index,(counts.get(v.index) ?? 0)+1)
        let repeat = stock.qty
        for (const [i,n] of counts) repeat = Math.min(repeat,Math.floor(batches.get(i)!.qty/n))
        for (const [i,n] of counts) batches.get(i)!.qty -= repeat*n
        if (stock.id !== null) stock.qty -= repeat
        for (let n=0; n<repeat; n++) {
          if (pass && !(n%512) && Date.now() >= end) return
          add(plan,built)
        }
      }
    }
    return plan
  }

  // 후보를 원래 좌표계에서 검증한다. 같은 부재 집합은 끝 기울기별로
  // 가장 짧은 경로만 남겨 다음 이음에 사용한다.
  function fit(stock: Stock, path: Shape[]) {
    let x = trim, prev: Shape | undefined
    for (const v of path) {
      x = advance(x,prev,v)
      if (x+v.right > stock.size+eps) return
      prev = v
    }
    if (prev) return row(stock,path,x+prev.right)
  }

  function pack(pool: Shape[], stock: Stock) {
    type Node = { x: number; path: Shape[]; value: number }
    const dp = new Map<number,Map<number,Node>>()
    dp.set(0,new Map([[0,{x:trim,path:[],value:0}]]))
    let winner: Row | undefined, value = -1
    let steps = 0
    for (const [mask,states] of dp) {
      for (const state of states.values()) {
        for (let i=0; i<pool.length; i++) {
          if (!(++steps%128) && Date.now() >= end) return
          if (mask & (1<<i)) continue
          const next = mask | (1<<i)
          for (const v of byIndex.get(pool[i].index)!.shapes) {
            const x = advance(state.x,state.path.at(-1),v)
            const right = x+v.right
            if (right > stock.size+eps) continue
            let group = dp.get(next)
            if (!group) dp.set(next,group=new Map())
            if (x >= (group.get(v.tr)?.x ?? Infinity)) continue
            const path = [...state.path,v], sum = state.value+v.mean+k
            group.set(v.tr,{x,path,value:sum})
            if (path.length === pool.length) return row(stock,path,right)
            if (sum > value || (sum === value && stock.size-right-saw(v.tr) > winner!.rem)) {
              value = sum
              winner = row(stock,path,right)
            }
          }
        }
      }
    }
    return winner
  }

  // 희소 부분합 표. 각 단계에서는 이번 부재를 추가하기 전의 상태만 읽는다.
  function subset(demand: Item[], stock: Stock, stop: number) {
    const cap = units(stock.size)-units(trim)+units(k)
    const sums = [0], parent = new Map<number,Shape>()
    let high = 0
    outer: for (const item of demand) {
      const v = item.shapes[0], size = units(v.mean)+units(k)
      for (let n=0; n<item.qty && (n+1)*size<=cap; n++) {
        for (let j=sums.length-1; j>=0; j--) {
          if (!(j%256) && Date.now() >= stop) return
          const next = sums[j]+size
          if (next > cap || parent.has(next)) continue
          sums.push(next)
          parent.set(next,v)
          high = Math.max(high,next)
          if (high === cap || sums.length >= 40000) break outer
        }
      }
    }
    const path: Shape[] = []
    while (high) {
      const v = parent.get(high)!
      path.push(v)
      high -= units(v.mean)+units(k)
    }
    return fit(stock,path)
  }

  function projected(pass: number) {
    const plan = empty()
    const demand = items.map(i => ({...i,rank:pass < 3 ? i.width : random()}))
      .sort((a,b) => pass === 2 ? a.rank-b.rank : b.rank-a.rank)
    const available = scraps.map(o => ({...o}))
    for (const i of demand) {
      if (!i.exclusive) continue
      while (i.qty) {
        if (Date.now() >= end) return
        const o = available.find(t => t.qty && t.size+eps >= trim+i.width)
        if (!o) {
          plan.missing += i.qty
          i.qty = 0
          break
        }
        const r = fit(o,[i.shapes[0]])
        if (!r) return
        add(plan,r)
        o.qty--
        i.qty--
      }
    }
    if (pass) {
      const left = new Map(demand.map(i => [i.shapes[0].index,i]))
      if (pass%2 === 0) available.reverse()
      for (const o of available) {
        while (o.qty && Date.now() < end) {
          const r = subset(demand,o,end)
          if (!r) break
          for (const v of r.path) left.get(v.index)!.qty--
          add(plan,r)
          o.qty--
        }
      }
    }
    if (Date.now() >= end) return
    let blade = k
    const input = demand.filter(i => i.qty).map(i => {
      const v = i.shapes[0]
      blade = Math.max(blade,saw(v.tl),saw(v.tr))
      return {id:String(v.index),qty:i.qty,lengthMm:Math.ceil(i.width*100-eps)/100}
    })
    const result = nestBars(input,stocks.map(o => o.size),{...s,trimMm:trim,
      kerfMm:Math.ceil(blade*100-eps)/100,timeLimitMs:(end-Date.now())*(pass ? 0.13 : 0.32)})
    if (result.unplaced.length) return
    for (const p of result.patterns) {
      if (Date.now() >= end) return
      const path = p.cuts.flatMap(c => Array<Shape>(c.count).fill(byIndex.get(Number(c.partId))!.shapes[0]))
      const r = fit(stocks.find(o => o.size === p.stockMm)!,path)
      if (!r) return
      for (let n=0; n<p.bars; n++) add(plan,r)
    }
    return plan
  }

  function improve() {
    if (best.rows.length > 5000 || !best.bars) return
    const unused = scraps.map(o => ({...o}))
    for (const r of best.rows) {
      if (r.stock.scrapIndex !== undefined) unused[r.stock.scrapIndex].qty--
    }
    // 한 본을 통째로 없앨 수 있는지, 서로 다른 여러 본과 남은 토막에 나누어 본다.
    function evacuate(first: number) {
      const source = best.rows[first]
      if (source.path.length > 32) return false
      const changed = new Map<number,Row>()
      const free = unused.map(o => ({...o}))
      for (const piece of source.path) {
        let target = -1, choice: Row | undefined
        for (let i=0; i<best.rows.length+free.length; i++) {
          if (!(i%32) && Date.now() >= end) return false
          if (i === first) continue
          const r = changed.get(i) ?? best.rows[i]
          const stock = r?.stock ?? free[i-best.rows.length]
          if (!r && !stock.qty) continue
          const path = r?.path ?? []
          if (path.length > 32 || (r && r.rem+eps < piece.mean && straight)) continue
          for (const v of byIndex.get(piece.index)!.shapes) {
            const placed = fit(stock,[...path,v]) ?? fit(stock,[v,...path])
            if (placed && (!choice || placed.rem < choice.rem)) {
              target = i
              choice = placed
            }
          }
        }
        if (!choice) return false
        changed.set(target,choice)
      }
      const plan = empty()
      plan.missing = best.missing
      for (let i=0; i<best.rows.length; i++)
        if (i !== first) add(plan,changed.get(i) ?? best.rows[i])
      for (const [i,r] of changed) if (i >= best.rows.length) add(plan,r)
      if (!better(plan,best)) return false
      for (const i of changed.keys()) if (i >= best.rows.length) unused[i-best.rows.length].qty--
      best = plan
      return true
    }
    let targets: number[] = [], stale = 0
    while (best.cost/100 > bound && Date.now()+1 < end && stale < 1500+best.rows.length*20) {
      if (!stale) {
        targets = best.rows.map((_,i) => i).filter(i => best.rows[i].stock.id === null)
          .sort((a,b) => best.rows[b].rem-best.rows[a].rem)
        if (!targets.length) break
        if (evacuate(targets[0])) continue
      }
      const first = targets[stale%3 ? 0 : Math.floor(random()*targets.length)]
      const ids = new Set([first])
      if (best.rows[first].path.length > 11) {
        stale++
        continue
      }
      const pool = best.rows[first].path.slice()
      const bins: Stock[] = [best.rows[first].stock]
      const limit = 2+Math.floor(random()*4)
      stale++
      for (let j=0; j<12 && ids.size<limit; j++) {
        const i = Math.floor(random()*best.rows.length), r = best.rows[i]
        if (ids.has(i) || pool.length+r.path.length > 11) continue
        ids.add(i)
        pool.push(...r.path)
        bins.push(r.stock)
      }
      const free = unused.filter(o => o.qty)
      if (free.length) bins.push(free[Math.floor(random()*free.length)])
      if (bins.length < 2) continue
      bins.sort((a,b) => Number(a.id === null)-Number(b.id === null) || a.size-b.size)
      const old = empty(), replacement = empty()
      for (const i of ids) add(old,best.rows[i])
      for (const stock of bins) {
        if (!pool.length || Date.now() >= end) break
        const r = pack(pool,stock)
        if (!r) continue
        for (const v of r.path) pool.splice(pool.findIndex(t => t.index === v.index),1)
        add(replacement,r)
      }
      if (pool.length || !better(replacement,old)) continue
      const plan = empty()
      plan.missing = best.missing
      for (let i=0; i<best.rows.length; i++) if (!ids.has(i)) add(plan,best.rows[i])
      for (const r of replacement.rows) add(plan,r)
      if (better(plan,best)) {
        for (const r of old.rows) if (r.stock.scrapIndex !== undefined) unused[r.stock.scrapIndex].qty++
        for (const r of replacement.rows) if (r.stock.scrapIndex !== undefined) unused[r.stock.scrapIndex].qty--
        best = plan
        stale = 0
      }
    }
  }

  let best = build(0)!
  let interrupted = false
  if (!original && count <= 9) {
    const proof = exact()
    if (proof) {
      best = proof
      if (!best.missing) bound = best.cost/100
    } else interrupted = true
  }
  if (!original && (count > 9 || interrupted || best.missing)) {
    // 토막 전용 수요가 일부 빠진 경우에는 그 종류를 부피 하한에서도 제외한다.
    const mustBuy = items.filter(i => !i.exclusive && i.width+trim > maxOwned+eps)
    if (mustBuy.length && Date.now()+10 < end)
      bound = rectangular(mustBuy,0.18,true).lowerBoundMm
    const volume = items.reduce((sum,i) => sum + (best.missing && i.exclusive ? 0 :
      i.qty*(Math.floor(i.shapes[0].mean*100)+units(k))),0)
    const free = scraps.reduce((sum,o) => sum+o.qty*(units(o.size)-units(trim)+units(k)),0)
    if (volume > free && stocks.length) {
      const efficient = k > trim ? stocks[0].size : maxNew
      const cost = (volume-free)*units(efficient)/(units(efficient)-units(trim)+units(k))
      const step = stocks.length === 1 ? units(efficient) : 1
      bound = Math.max(bound,Math.ceil(cost/step-eps)*step/100)
    }
    function offer(plan: Plan | undefined) {
      if (plan && better(plan,best)) best = plan
    }
    const searching = () => (best.missing || best.cost/100 > bound) && Date.now()+5 < end
    if (searching()) offer(projected(0))
    if (straight && searching()) offer(projected(1))
    for (let pass=1; pass<14 && searching(); pass++) {
      offer(build(pass))
    }
    if (straight) {
      for (let pass=2; pass<=6 && searching(); pass++) offer(projected(pass))
    }
    if (searching()) improve()
  }

  const patterns = new Map<string,PlusPattern>()
  const result: PlusResult = {
    patterns:[],newBars:best.bars,newStockMm:best.cost/100,ownedBars:best.rows.length-best.bars,
    ownedStockMm:best.used/100,partsMeanMm:0,lossMm:0,trimMm:best.rows.length*trim,
    remnantMm:0,reusableMm:0,scrapMm:0,lowerBoundMm:bound,optimal:false,unplaced:[]
  }
  for (const {stock,path,rem} of best.rows) {
    const pieces: PlacedPiece[] = []
    let x = trim, sum = 0, cuts = 0
    let prev: Shape | undefined
    for (const v of path) {
      remaining[v.index]--
      x = advance(x,prev,v)
      sum += v.mean
      cuts += prev ? (prev.tr === v.tl ? 1 : 2) : Number(v.tl !== 0)
      const p = parts[v.index]
      pieces.push({partId:p.id,lengthMm:units(p.lengthMm)/100,tl:v.tl,tr:v.tr,
        x0:x-v.mean-v.tl*half,x1:x-v.tr*half})
      prev = v
    }
    if (prev!.tr || stock.size-x > eps) cuts++
    const loss = Math.max(0,stock.size-trim-sum-rem)
    const key = JSON.stringify([stock.id,stock.size,pieces])
    const found = patterns.get(key)
    if (found) found.bars++
    else patterns.set(key,{stockMm:stock.size,bars:1,ownedId:stock.id,pieces,cutsPerBar:cuts,lossMm:loss,remnantMm:rem})
    result.partsMeanMm += sum
    result.lossMm += loss
    result.remnantMm += rem
    if (rem+eps >= units(s.minRemnantMm)/100) result.reusableMm += rem
    else result.scrapMm += rem
  }
  result.patterns = [...patterns.values()].sort((a,b) =>
    Number(a.ownedId === null)-Number(b.ownedId === null) || b.stockMm-a.stockMm || b.bars-a.bars)
  remaining.forEach((qty,i) => {
    if (qty) result.unplaced.push({partId:parts[i].id,lengthMm:parts[i].lengthMm,qty})
  })
  result.optimal = !interrupted && !result.unplaced.length && bound === result.newStockMm
  return result
}
