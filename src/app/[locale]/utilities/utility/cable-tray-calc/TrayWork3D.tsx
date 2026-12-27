'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { LapHole, RouteKind } from '@/lib/cableTray';
import { cutText, longText, ftIn, type TrayUnits } from './trayUnits';
import s from './cable-tray-calc.module.css';

/**
 * 가공 작업 순서 3D — 곧은 트레이 한 본이 완성된 경사·오프셋 구간이 되기까지 8단계.
 * 준비 → 중심선 → 자를 모양 → 자르기 → 시작 꺾기 → 끝 꺾기 → 연결판 → 완성.
 * 겹쳐서 볼팅(hole 이 있을 때, 사다리형): 준비 → 중심선 → 선·구멍 → 절단 → 시작 꺾기 → 끝 꺾기 → 볼트 → 완성.
 *   위로 꺾는 곳은 레일 아래, 아래로 꺾는 곳은 레일 위가 축. 사선 구간 레일을 e 만큼 안쪽에 그려 겹침을 보인다.
 * 외부 라이브러리 없이 SVG 정사영. 드래그로 돌려 볼 수 있다.
 *
 * 좌표: x = 길이 방향, y = 폭 방향(0 = 앞쪽 레일 … W = 뒤쪽 레일), z = 위. 단위 mm.
 * 상하 꺾임: 바닥판 접힘선(z = 0)을 축으로 접는다. 골짜기 쪽은 V-컷, 산 쪽은 일자 절개.
 * 좌우 꺾임: 바깥 레일 위 점을 수직축으로 돌린다. 바닥판 V-컷, 안쪽 레일은 V 폭만큼 잘라냄.
 *   시작 꺾임의 안쪽 = 앞쪽 레일(y = 0, 비키는 쪽), 끝 꺾임의 안쪽 = 뒤쪽 레일(y = W).
 */

export const STEP_COUNT = 8;

type V3 = [number, number, number];
type Tone = 'bottom' | 'rail' | 'railFar' | 'wedge' | 'plate';
type OverCls = 'center' | 'hinge' | 'cutfill' | 'slitmark' | 'cut' | 'slit' | 'bolt' | 'mark' | 'hole';
type Overlay =
  | { kind: 'line'; a: V3; b: V3; cls: OverCls }
  | { kind: 'poly'; pts: V3[]; cls: OverCls }
  /** rMm = 실제 반지름 (없으면 화면 2.6px) */
  | { kind: 'dot'; at: V3; cls: OverCls; rMm?: number };
/** sortAt = 앞뒤 순서를 정할 기준점 (없으면 면의 가운데) */
interface Face { pts: V3[]; tone: Tone; opacity?: number; over: Overlay[]; sortAt?: V3 }
type LabelTone = 'name' | 'dim' | 'cut' | 'slit' | 'angle' | 'plate';
interface Label { a: V3; b?: V3; text: string; tone: LabelTone }

export interface WorkModel {
  route: RouteKind;
  angleDeg: number;
  /** 트레이 폭·레일 높이 (mm) */
  W: number;
  H: number;
  /** 두 꺾임 중심선 사이 마킹 간격 (mm) */
  A: number;
  /** 높이차 또는 옆 이동 (m) */
  riseM: number;
  /** [시작 꺾임 이름, 끝 꺾임 이름] */
  names: [string, string];
  isKo: boolean;
  /** 화면 단위 (계산·좌표는 늘 mm) */
  units: TrayUnits;
  /** 있으면 겹쳐서 볼팅 방식으로 그린다 (상하 꺾임만) */
  hole?: LapHole;
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString();
/** 짧은 치수·긴 치수·높이차 글자 (단위에 맞춰) */
const C = (mm: number, m: WorkModel) => cutText(mm, m.units);
const Lg = (mm: number, m: WorkModel) => longText(mm, m.units);
const riseText = (m: WorkModel) => (m.units === 'metric' ? (m.isKo ? `${m.riseM}m` : `${m.riseM} m`) : ftIn(m.riseM / 0.0254));
const f0 = (n: number) => Math.round(n).toLocaleString();
/** 설명 속 강조 */
const B = ({ children }: { children: ReactNode }) => <strong>{children}</strong>;
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

function geometry(m: WorkModel) {
  const vert = m.route !== 'offset';
  const th = (m.angleDeg * Math.PI) / 180;
  const tHalf = Math.tan(th / 2);
  const ref = Math.max(m.W, m.H);
  // 꺾임 사이 길이는 보기 좋은 범위로 줄이거나 늘린다 (실제 값은 글자로 표시)
  const Ad = Math.min(Math.max(m.A, 2.1 * ref), 3.6 * ref);
  const lead = 0.95 * ref;
  const x0 = 0, x1 = lead, x2 = lead + Ad, x3 = x2 + lead;
  const kinds: ['vcut' | 'slit', 'vcut' | 'slit'] = vert ? (m.route === 'up' ? ['vcut', 'slit'] : ['slit', 'vcut']) : ['vcut', 'vcut'];
  return { vert, th, ref, Ad, x0, x1, x2, x3, kinds, half: (vert ? m.H : m.W) * tHalf, s1: m.route === 'down' ? -1 : 1 };
}

/** 단계(1~8)와 그 단계의 진행률 p(0~1)에서의 형상 */
function build(m: WorkModel, step: number, p: number) {
  if (m.hole) return buildLap(m, m.hole, step, p);
  const { W, H, isKo } = m;
  const g = geometry(m);
  const { vert, th, ref, x0, x1, x2, x3, kinds, half, s1 } = g;
  const off = ref * 0.18;
  const cutP = step < 4 ? 0 : step === 4 ? p : 1;
  const ph1 = step < 5 ? 0 : step === 5 ? th * p : th;
  const ph2 = step < 6 ? 0 : step === 6 ? th * p : th;
  const plateP = step < 7 ? 0 : step === 7 ? p : 1;
  const full = half * 2;
  const gap = 2 * H * Math.sin(th / 2); // 일자 절개가 벌어지는 틈 (윗면 직선 거리)

  const rotXZ = ([x, y, z]: V3, hx: number, a: number): V3 =>
    [hx + (x - hx) * Math.cos(a) - z * Math.sin(a), y, (x - hx) * Math.sin(a) + z * Math.cos(a)];
  const rotXY = ([x, y, z]: V3, px: number, py: number, a: number): V3 =>
    [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a), z];
  // 조각 0(시작 전 직선)·1(사선)·2(끝 뒤 직선)의 변환. 조각 2는 끝 꺾임으로 먼저 돌리고, 사선과 함께 시작 꺾임으로 돈다
  const T: ((v: V3) => V3)[] = vert
    ? [v => v, v => rotXZ(v, x1, s1 * ph1), v => rotXZ(rotXZ(v, x2, -s1 * ph2), x1, s1 * ph1)]
    : [v => v, v => rotXY(v, x1, W, -ph1), v => rotXY(rotXY(v, x2, 0, ph2), x1, W, -ph1)];

  const faces: Face[] = [];
  const add = (k: number, tone: Tone, pts: V3[], over: Overlay[] = [], opacity?: number, shift: V3 = [0, 0, 0]) => {
    const t = (v: V3) => { const r = T[k](v); return [r[0] + shift[0], r[1] + shift[1], r[2] + shift[2]] as V3; };
    faces.push({
      tone, opacity, pts: pts.map(t),
      over: over.map(o => (o.kind === 'line' ? { ...o, a: t(o.a), b: t(o.b) } : o.kind === 'poly' ? { ...o, pts: o.pts.map(t) } : { ...o, at: t(o.at) })),
    });
  };
  const line = (a: V3, b: V3, cls: OverCls): Overlay => ({ kind: 'line', a, b, cls });
  const poly = (pts: V3[], cls: OverCls): Overlay => ({ kind: 'poly', pts, cls });
  const rail = (xa: number, xb: number, y: number): V3[] => [[xa, y, 0], [xb, y, 0], [xb, y, H], [xa, y, H]];
  const xs = [x1, x2];

  if (step < 4) {
    // ── 자르기 전: 통짜 트레이 + 표시선
    const bottomOver: Overlay[] = [];
    const railOver: Overlay[][] = [[], []];
    if (step >= 2) {
      for (const xb of xs) {
        // 상하 꺾임은 바닥판 중심선이 곧 접힘선
        bottomOver.push(line([xb, 0, 0], [xb, W, 0], vert && step >= 3 ? 'hinge' : 'center'));
        railOver[0].push(line([xb, 0, 0], [xb, 0, H], 'center'));
        railOver[1].push(line([xb, W, 0], [xb, W, H], 'center'));
      }
    }
    if (step >= 3) {
      if (vert) {
        xs.forEach((xb, i) => {
          [0, 1].forEach(r => {
            const y = r === 0 ? 0 : W;
            railOver[r].push(kinds[i] === 'vcut'
              ? poly([[xb - half, y, H], [xb + half, y, H], [xb, y, 0]], 'cutfill')
              : line([xb, y, 0], [xb, y, H], 'slitmark'));
          });
        });
      } else {
        bottomOver.push(poly([[x1 - half, 0, 0], [x1 + half, 0, 0], [x1, W, 0]], 'cutfill'));
        bottomOver.push(poly([[x2 - half, W, 0], [x2 + half, W, 0], [x2, 0, 0]], 'cutfill'));
        railOver[0].push(poly(rail(x1 - half, x1 + half, 0), 'cutfill'));
        railOver[1].push(poly(rail(x2 - half, x2 + half, W), 'cutfill'));
        // 맞은편 레일은 자르지 않고 접는 곳
        railOver[1].push(line([x1, W, 0], [x1, W, H], 'hinge'));
        railOver[0].push(line([x2, 0, 0], [x2, 0, H], 'hinge'));
      }
    }
    add(0, 'bottom', [[x0, 0, 0], [x3, 0, 0], [x3, W, 0], [x0, W, 0]], bottomOver);
    add(0, 'rail', rail(x0, x3, 0), railOver[0]);
    add(0, 'railFar', rail(x0, x3, W), railOver[1]);
  } else if (vert) {
    // ── 상하: 바닥판은 통째로 접히고, 레일만 잘려 있다
    const h1 = kinds[0] === 'vcut' ? half : 0, h2 = kinds[1] === 'vcut' ? half : 0;
    const cls = (i: number): OverCls => (kinds[i] === 'vcut' ? 'cut' : 'slit');
    add(0, 'bottom', [[x0, 0, 0], [x1, 0, 0], [x1, W, 0], [x0, W, 0]]);
    add(1, 'bottom', [[x1, 0, 0], [x2, 0, 0], [x2, W, 0], [x1, W, 0]], [line([x1, 0, 0], [x1, W, 0], 'hinge'), line([x2, 0, 0], [x2, W, 0], 'hinge')]);
    add(2, 'bottom', [[x2, 0, 0], [x3, 0, 0], [x3, W, 0], [x2, W, 0]]);
    for (const y of [0, W]) {
      const tone: Tone = y === 0 ? 'rail' : 'railFar';
      add(0, tone, [[x0, y, 0], [x1, y, 0], [x1 - h1, y, H], [x0, y, H]], [line([x1, y, 0], [x1 - h1, y, H], cls(0))]);
      add(1, tone, [[x1, y, 0], [x2, y, 0], [x2 - h2, y, H], [x1 + h1, y, H]], [line([x1, y, 0], [x1 + h1, y, H], cls(0)), line([x2, y, 0], [x2 - h2, y, H], cls(1))]);
      add(2, tone, [[x2, y, 0], [x3, y, 0], [x3, y, H], [x2 + h2, y, H]], [line([x2, y, 0], [x2 + h2, y, H], cls(1))]);
      // 잘려 나가는 V 조각: 바깥으로 빠지며 사라진다
      if (cutP < 1) {
        xs.forEach((xb, i) => {
          if (kinds[i] !== 'vcut') return;
          const out = (y === 0 ? -1 : 1) * ref * 0.9 * cutP;
          add(0, 'wedge', [[xb - half, y, H], [xb + half, y, H], [xb, y, 0]], [], 1 - cutP, [0, out, ref * 0.55 * cutP]);
        });
      }
    }
  } else {
    // ── 좌우: 바닥판 V-컷 두 개, 안쪽 레일 잘라냄, 바깥 레일은 접힘
    add(0, 'bottom', [[x0, 0, 0], [x1 - half, 0, 0], [x1, W, 0], [x0, W, 0]], [line([x1 - half, 0, 0], [x1, W, 0], 'cut')]);
    add(1, 'bottom', [[x1 + half, 0, 0], [x2, 0, 0], [x2 - half, W, 0], [x1, W, 0]], [line([x1 + half, 0, 0], [x1, W, 0], 'cut'), line([x2, 0, 0], [x2 - half, W, 0], 'cut')]);
    add(2, 'bottom', [[x2, 0, 0], [x3, 0, 0], [x3, W, 0], [x2 + half, W, 0]], [line([x2, 0, 0], [x2 + half, W, 0], 'cut')]);
    add(0, 'rail', rail(x0, x1 - half, 0), [line([x1 - half, 0, 0], [x1 - half, 0, H], 'cut')]);
    add(1, 'rail', rail(x1 + half, x2, 0), [line([x1 + half, 0, 0], [x1 + half, 0, H], 'cut'), line([x2, 0, 0], [x2, 0, H], 'hinge')]);
    add(2, 'rail', rail(x2, x3, 0));
    add(0, 'railFar', rail(x0, x1, W), [line([x1, W, 0], [x1, W, H], 'hinge')]);
    add(1, 'railFar', rail(x1, x2 - half, W), [line([x2 - half, W, 0], [x2 - half, W, H], 'cut')]);
    add(2, 'railFar', rail(x2 + half, x3, W), [line([x2 + half, W, 0], [x2 + half, W, H], 'cut')]);
    if (cutP < 1) {
      const o1: V3 = [0, -ref * 0.9 * cutP, ref * 0.5 * cutP], o2: V3 = [0, ref * 0.9 * cutP, ref * 0.5 * cutP];
      add(0, 'wedge', [[x1 - half, 0, 0], [x1 + half, 0, 0], [x1, W, 0]], [], 1 - cutP, o1);
      add(0, 'wedge', rail(x1 - half, x1 + half, 0), [], 1 - cutP, o1);
      add(0, 'wedge', [[x2 - half, W, 0], [x2 + half, W, 0], [x2, 0, 0]], [], 1 - cutP, o2);
      add(0, 'wedge', rail(x2 - half, x2 + half, W), [], 1 - cutP, o2);
    }
  }

  // ── 연결판 (레일 바깥면에 붙는 판 두 쪽 + 볼트)
  if (plateP > 0) {
    const pt = Math.max(2, ref * 0.03);
    const zc = H / 2, hp = H * 0.58;
    const plate = (k: number, xa: number, xb: number, yo: number) => add(k, 'plate', [[xa, yo, zc - hp / 2], [xb, yo, zc - hp / 2], [xb, yo, zc + hp / 2], [xa, yo, zc + hp / 2]],
      [{ kind: 'dot', at: [xa + (xb - xa) * 0.3, yo, zc], cls: 'bolt' }, { kind: 'dot', at: [xa + (xb - xa) * 0.72, yo, zc], cls: 'bolt' }], plateP);
    if (vert) {
      const Lp = H * 0.85;
      xs.forEach((xb, i) => {
        for (const yo of [-pt, W + pt]) { plate(i, xb - Lp, xb, yo); plate(i + 1, xb, xb + Lp, yo); }
      });
    } else {
      const Lp = Math.max(H * 0.9, W * 0.3);
      // 시작: 안쪽 = 앞 레일(잘린 끝끼리), 바깥 = 뒤 레일(접힌 곳)
      plate(0, x1 - half - Lp, x1 - half, -pt); plate(1, x1 + half, x1 + half + Lp, -pt);
      plate(0, x1 - Lp, x1, W + pt); plate(1, x1, x1 + Lp, W + pt);
      // 끝: 안쪽 = 뒤 레일, 바깥 = 앞 레일
      plate(1, x2 - half - Lp, x2 - half, W + pt); plate(2, x2 + half, x2 + half + Lp, W + pt);
      plate(1, x2 - Lp, x2, -pt); plate(2, x2, x2 + Lp, -pt);
    }
  }

  // ── 회전 화살표 (지금 접는 꺾임)
  const arrows: V3[][] = [];
  const arc = (k: number, at: (t: number) => V3, to: number) => {
    if (Math.abs(to) < 0.02) return;
    arrows.push(Array.from({ length: 17 }, (_, i) => T[k](at((to * i) / 16))));
  };
  const rA = vert ? H * 1.1 : W * 0.75;
  const arcPts = (xb: number, py: number) => (t: number): V3 => (vert ? [xb + rA * Math.cos(t), -off, rA * Math.sin(t)] : [xb + rA * Math.cos(t), py + rA * Math.sin(t), H]);
  if (step === 5) arc(0, arcPts(x1, W), vert ? s1 * ph1 : -ph1);
  if (step === 6) arc(1, arcPts(x2, 0), vert ? -s1 * ph2 : ph2);

  // ── 글자
  const labels: Label[] = [];
  const at = (k: number, v: V3) => T[k](v);
  const deg = `${f1(m.angleDeg)}°`;
  if (step === 1) {
    labels.push({ a: [x0 + ref * 0.3, -off, 0], b: [x0 + ref * 0.3, -off, H], text: isKo ? `레일 높이 ${C(H, m)}` : `rail ${C(H, m)}`, tone: 'dim' });
    labels.push({ a: [x0 + ref * 0.15, 0, H + off * 0.5], b: [x0 + ref * 0.15, W, H + off * 0.5], text: isKo ? `폭 ${C(W, m)}` : `width ${C(W, m)}`, tone: 'dim' });
  }
  if (step >= 2) {
    const up = vert ? H + ref * 0.45 : H + ref * 0.25;
    labels.push({ a: at(0, [x1, W / 2, up]), text: m.names[0], tone: 'name' });
    labels.push({ a: at(1, [x2, W / 2, up]), text: m.names[1], tone: 'name' });
  }
  if (step === 2) labels.push({ a: [x1, -off, 0], b: [x2, -off, 0], text: isKo ? `중심선 간격 A ${Lg(m.A, m)}` : `A = ${Lg(m.A, m)}`, tone: 'dim' });
  if (step === 3 || step === 4) {
    const vt = isKo ? `V ${C(full, m)} (좌우 ${C(half, m)}씩)` : `V ${C(full, m)} (${C(half, m)} each side)`;
    if (vert) {
      xs.forEach((xb, i) => {
        if (kinds[i] === 'vcut') labels.push({ a: [xb - half, -off * 0.45, H], b: [xb + half, -off * 0.45, H], text: vt, tone: 'cut' });
        else labels.push({ a: [xb, -off * 0.45, H], text: isKo ? '일자로 끝까지 절개' : 'straight slit, full depth', tone: 'slit' });
      });
    } else {
      labels.push({ a: [x1 - half, -off, H], b: [x1 + half, -off, H], text: vt, tone: 'cut' });
      labels.push({ a: [x2 - half, W + off, H], b: [x2 + half, W + off, H], text: vt, tone: 'cut' });
    }
  }
  if (step === 5 || step === 6) {
    const i = step - 5;
    const arr = arrows[0];
    if (arr) labels.push({ a: arr[arr.length - 1], text: `${f0((m.angleDeg * (i === 0 ? ph1 : ph2)) / th)}°`, tone: 'angle' });
    // 산 쪽(일자 절개)은 접으면 위가 벌어진다
    if (vert && kinds[i] === 'slit' && (i === 0 ? ph1 : ph2) > th * 0.5) {
      const xb = xs[i];
      labels.push({ a: at(i, [xb, -off * 0.45, H]), b: at(i + 1, [xb, -off * 0.45, H]), text: isKo ? `틈 ${C(gap, m)} 벌어짐` : `opens ${C(gap, m)}`, tone: 'slit' });
    }
  }
  if (step === 7) {
    const zc = H / 2;
    labels.push({ a: at(0, [x1 - ref * 0.4, -ref * 0.03, zc - H * 0.29]), text: isKo ? '연결판 + 볼트' : 'splice plate + bolts', tone: 'plate' });
  }
  if (step === 8) {
    if (vert) {
      const P = at(2, [x3, W + off, 0]);
      labels.push({ a: [P[0], P[1], 0], b: P, text: isKo ? `높이차 ${riseText(m)}` : `${m.route === 'down' ? 'drop' : 'rise'} ${riseText(m)}`, tone: 'dim' });
    } else {
      const P = at(2, [x3, W / 2, 0]);
      labels.push({ a: [P[0], W / 2, 0], b: P, text: isKo ? `옆 이동 ${riseText(m)}` : `offset ${riseText(m)}`, tone: 'dim' });
    }
    labels.push({ a: at(1, [x1 + ref * 0.9, W / 2, vert ? -ref * 0.25 : H]), text: deg, tone: 'angle' });
  }
  return { faces, arrows, labels, compressed: Math.abs(g.Ad - m.A) > 1 };
}

/** 겹쳐서 볼팅 (사다리형, 상하 꺾임) */
function buildLap(m: WorkModel, hole: LapHole, step: number, p: number) {
  const { W, H, isKo } = m;
  const g = geometry(m);
  const { th, ref, x0, x1, x2, x3, half, s1 } = g;
  const off = ref * 0.18, lip = H * 0.12, e = ref * 0.025;
  const cutP = step < 4 ? 0 : step === 4 ? p : 1;
  const ph1 = step < 5 ? 0 : step === 5 ? th * p : th;
  const ph2 = step < 6 ? 0 : step === 6 ? th * p : th;
  const holes = hole.status === 'ok' || hole.status === 'thin';
  const xs = [x1, x2];
  /** 접는 축 높이: 위로 꺾는 곳은 레일 아래(0), 아래로 꺾는 곳은 레일 위(H) */
  const hz = m.route === 'down' ? [H, 0] : [0, H];
  /** 접는 축에서 h 만큼 떨어진 높이 */
  const zAt = (i: number, h: number) => (hz[i] === 0 ? h : H - h);
  const rot = ([x, y, z]: V3, hx: number, h0: number, a: number): V3 =>
    [hx + (x - hx) * Math.cos(a) - (z - h0) * Math.sin(a), y, h0 + (x - hx) * Math.sin(a) + (z - h0) * Math.cos(a)];
  const T: ((v: V3) => V3)[] = [
    v => v,
    v => rot(v, x1, hz[0], s1 * ph1),
    v => rot(rot(v, x2, hz[1], -s1 * ph2), x1, hz[0], s1 * ph1),
  ];
  const faces: Face[] = [];
  const add = (k: number, tone: Tone, pts: V3[], sortY: number, over: Overlay[] = [], opacity?: number, shift: V3 = [0, 0, 0]) => {
    const t = (v: V3) => { const r = T[k](v); return [r[0] + shift[0], r[1] + shift[1], r[2] + shift[2]] as V3; };
    faces.push({
      tone, opacity, pts: pts.map(t),
      // 겹친 레일은 거의 같은 자리라 면 가운데로 비교하면 순서가 틀린다 → 폭 방향 위치만으로 정한다
      sortAt: [g.x3 / 2, sortY, tone === 'bottom' ? 0 : H / 2],
      over: over.map(o => (o.kind === 'line' ? { ...o, a: t(o.a), b: t(o.b) } : o.kind === 'poly' ? { ...o, pts: o.pts.map(t) } : { ...o, at: t(o.at) })),
    });
  };
  const line = (a: V3, b: V3, cls: OverCls): Overlay => ({ kind: 'line', a, b, cls });
  const rail = (xa: number, xb: number, y: number): V3[] => [[xa, y, 0], [xb, y, 0], [xb, y, H], [xa, y, H]];

  // 가로대: 겹치는 자리를 피해 조각마다 배치
  const clear = Math.max(H * Math.sin(th), half) + ref * 0.08, rw = ref * 0.09;
  const rungs = (k: number, a: number, b: number) => {
    const n = Math.max(1, Math.round((b - a) / (ref * 0.55)));
    for (let i = 0; i < n; i++) {
      const c = a + ((b - a) * (i + 0.5)) / n;
      add(k, 'bottom', [[c - rw, e, H * 0.12], [c + rw, e, H * 0.12], [c + rw, W - e, H * 0.12], [c - rw, W - e, H * 0.12]], W / 2);
    }
  };
  rungs(0, x0, x1 - clear); rungs(1, x1 + clear, x2 - clear); rungs(2, x2 + clear, x3);

  /** 꺾임 i 의 d 쪽(-1 앞 조각, 1 뒤 조각) 표시선과 구멍 */
  const marks = (i: number, d: number, y: number): Overlay[] => {
    if (step < 3) return [];
    const xb = xs[i], o: Overlay[] = [
      line([xb, y, hz[i]], [xb + d * half, y, zAt(i, H)], 'mark'),
      line([xb + d * half, y, hz[i]], [xb + d * half, y, zAt(i, H)], 'mark'),
    ];
    if (holes) o.push({ kind: 'dot', at: [xb + d * hole.offsetMm, y, zAt(i, hole.heightMm)], cls: 'hole', rMm: hole.diaMm / 2 });
    return o;
  };

  for (const y of [0, W]) {
    const tone: Tone = y === 0 ? 'rail' : 'railFar';
    const inY = y === 0 ? e : W - e;
    if (step < 4) {
      const over: Overlay[] = [];
      xs.forEach((xb, i) => {
        if (step >= 2) over.push(line([xb, y, 0], [xb, y, H], step >= 3 ? 'slitmark' : 'center'));
        over.push(...marks(i, -1, y), ...marks(i, 1, y));
        if (step >= 3) over.push(line([xb - half, y, zAt(i, H)], [xb + half, y, zAt(i, H)], 'cut'));
      });
      add(0, tone, rail(x0, x3, y), y, over);
      continue;
    }
    // 사선 구간 레일이 안쪽, 앞뒤 직선 레일이 바깥쪽
    const bolt = (i: number, d: number, yy: number): Overlay[] => (step >= 7 && holes
      ? [{ kind: 'dot', at: [xs[i] + d * hole.offsetMm, yy, zAt(i, hole.heightMm)], cls: 'bolt', rMm: hole.diaMm * 0.7 * (step === 7 ? p : 1) }] : []);
    const slit = (i: number, yy: number) => line([xs[i], yy, 0], [xs[i], yy, H], 'slit');
    add(1, tone, rail(x1, x2, inY), inY, [slit(0, inY), slit(1, inY), ...marks(0, 1, inY), ...marks(1, -1, inY), ...bolt(0, 1, inY), ...bolt(1, -1, inY)]);
    add(0, tone, rail(x0, x1, y), y, [slit(0, y), ...marks(0, -1, y), ...bolt(0, -1, y)]);
    add(2, tone, rail(x2, x3, y), y, [slit(1, y), ...marks(1, 1, y), ...bolt(1, 1, y)]);
    // 없애는 테두리 조각
    if (cutP < 1) {
      xs.forEach((xb, i) => {
        const zf = zAt(i, H), zi = zAt(i, H - lip), up = hz[i] === 0 ? 1 : -1;
        add(0, 'wedge', [[xb - half, y, zf], [xb + half, y, zf], [xb + half, y, zi], [xb - half, y, zi]], y + (y === 0 ? -1 : 1), [], 1 - cutP,
          [0, (y === 0 ? -1 : 1) * ref * 0.6 * cutP, up * ref * 0.45 * cutP]);
      });
    }
  }

  const arrows: V3[][] = [];
  const arc = (k: number, i: number, to: number) => {
    if (Math.abs(to) < 0.02) return;
    const r = H * 1.1;
    arrows.push(Array.from({ length: 17 }, (_, j) => { const t = (to * j) / 16; return T[k]([xs[i] + r * Math.cos(t), -off, hz[i] + r * Math.sin(t)]); }));
  };
  if (step === 5) arc(0, 0, s1 * ph1);
  if (step === 6) arc(1, 1, -s1 * ph2);

  const labels: Label[] = [];
  const at = (k: number, v: V3) => T[k](v);
  if (step === 1) {
    labels.push({ a: [x0 + ref * 0.3, -off, 0], b: [x0 + ref * 0.3, -off, H], text: isKo ? `레일 높이 ${C(H, m)}` : `rail ${C(H, m)}`, tone: 'dim' });
    labels.push({ a: [x0 + ref * 0.15, 0, H + off * 0.5], b: [x0 + ref * 0.15, W, H + off * 0.5], text: isKo ? `폭 ${C(W, m)}` : `width ${C(W, m)}`, tone: 'dim' });
  }
  if (step >= 2) {
    labels.push({ a: at(0, [x1, W / 2, H + ref * 0.45]), text: m.names[0], tone: 'name' });
    labels.push({ a: at(1, [x2, W / 2, H + ref * 0.45]), text: m.names[1], tone: 'name' });
  }
  if (step === 2) labels.push({ a: [x1, -off, 0], b: [x2, -off, 0], text: isKo ? `절단선 간격 A ${Lg(m.A, m)}` : `A = ${Lg(m.A, m)}`, tone: 'dim' });
  if (step === 3 && holes) {
    xs.forEach((xb, i) => labels.push({ a: [xb - hole.offsetMm, -off * 0.45, zAt(i, hole.heightMm)], b: [xb + hole.offsetMm, -off * 0.45, zAt(i, hole.heightMm)],
      text: isKo ? `구멍 좌우 ${C(hole.offsetMm, m)}` : `holes ±${C(hole.offsetMm, m)}`, tone: 'dim' }));
  }
  if (step === 4) {
    xs.forEach((xb, i) => labels.push({ a: [xb - half, -off * 0.45, zAt(i, H)], b: [xb + half, -off * 0.45, zAt(i, H)],
      text: isKo ? `테두리 ${C(half * 2, m)}` : `flange ${C(half * 2, m)}`, tone: 'cut' }));
  }
  if (step === 5 || step === 6) {
    const arr = arrows[0];
    if (arr) labels.push({ a: arr[arr.length - 1], text: `${f0((m.angleDeg * (step === 5 ? ph1 : ph2)) / th)}°`, tone: 'angle' });
  }
  if (step === 7 && holes) labels.push({ a: at(0, [x1 - hole.offsetMm, -off, zAt(0, hole.heightMm) + (hz[0] === 0 ? 1 : -1.4) * H * 0.35]), text: isKo ? '볼트' : 'bolt', tone: 'plate' });
  if (step === 8) {
    const P = at(2, [x3, W + off, 0]);
    labels.push({ a: [P[0], P[1], 0], b: P, text: isKo ? `높이차 ${riseText(m)}` : `${m.route === 'down' ? 'drop' : 'rise'} ${riseText(m)}`, tone: 'dim' });
    labels.push({ a: at(1, [(x1 + x2) / 2, W / 2, -ref * 0.25]), text: `${f1(m.angleDeg)}°`, tone: 'angle' });
  }
  return { faces, arrows, labels, compressed: Math.abs(g.Ad - m.A) > 1 };
}

type Pt = readonly [number, number];
type Anchor = 'start' | 'middle' | 'end';
/** 글자 폭 대략치 (글자 크기 fs 기준) */
const textWidth = (str: string, fs: number) => [...str].reduce((w, ch) => w + (/[가-힣]/.test(ch) ? fs : fs * 0.58), 0);

/** 좁은 화면(휴대폰)인지 — 3D 안 글자를 키운다 */
const NARROW = '(max-width: 520px)';
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

/** 글자 배치: 선 위 또는 옆에 두고, 앞에 놓인 글자와 겹치면 위아래로 민다. 화면 안으로 당긴다 */
function layout(items: { l: Label; a: Pt; b?: Pt }[], vbW: number, vbH: number, fs: number) {
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const order: Record<LabelTone, number> = { name: 0, cut: 1, slit: 1, angle: 2, plate: 2, dim: 3 };
  return [...items].sort((p, q) => order[p.l.tone] - order[q.l.tone]).map(item => {
    const { a, b, l } = item;
    const mx = b ? (a[0] + b[0]) / 2 : a[0], my = b ? (a[1] + b[1]) / 2 : a[1];
    const vertical = !!b && Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) * 1.5;
    const w = textWidth(l.text, l.tone === 'angle' ? fs * 1.15 : fs);
    let anchor: Anchor = vertical ? 'start' : 'middle';
    let tx = vertical ? mx + 8 : mx;
    let ty = vertical ? my + 4 : my - 8;
    const box = (x: number, y: number, an: Anchor) => {
      const x0 = an === 'start' ? x : an === 'end' ? x - w : x - w / 2;
      return { x0: x0 - 3, x1: x0 + w + 3, y0: y - fs - 1, y1: y + fs * 0.34 };
    };
    const fit = () => {
      const bx = box(tx, ty, anchor);
      if (bx.x0 < 4) { anchor = 'start'; tx = 7; }
      else if (bx.x1 > vbW - 4) { anchor = 'end'; tx = vbW - 7; }
      ty = Math.min(vbH - 5, Math.max(fs + 3, ty));
    };
    fit();
    const hits = (bx: ReturnType<typeof box>) => placed.some(q => bx.x0 < q.x1 && bx.x1 > q.x0 && bx.y0 < q.y1 && bx.y1 > q.y0);
    const baseY = ty;
    const L = fs * 1.35;
    for (const shift of [0, -L, L, -2 * L, 2 * L, -3 * L, 3 * L]) {
      ty = baseY + shift;
      fit();
      if (!hits(box(tx, ty, anchor))) break;
    }
    placed.push(box(tx, ty, anchor));
    return { ...item, tx, ty, anchor, box: box(tx, ty, anchor) };
  });
}

export default function TrayWork3D(m: WorkModel) {
  const { isKo, names } = m;
  const vert = m.route !== 'offset';
  const defaultView = vert ? { yaw: -0.5, pitch: 0.32 } : { yaw: -0.42, pitch: 0.95 };
  const [step, setStep] = useState(1);
  const [prevStep, setPrevStep] = useState(1);
  const [p, setP] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState(0);
  const [yaw, setYaw] = useState(defaultView.yaw);
  const [pitch, setPitch] = useState(defaultView.pitch);
  const playingRef = useRef(false);
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const fs = narrow ? 17 : 12;
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  // 단계가 바뀌면 그 단계 동작을 처음부터 재생. 자동 재생 중이면 끝난 뒤 다음 단계로
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dur = reduce ? 0 : step === 1 ? 300 : step === 2 || step === 3 ? 900 : 1700;
    const t0 = performance.now();
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      setP(ease(k));
      if (k < 1) { raf = requestAnimationFrame(frame); return; }
      if (playingRef.current) {
        timer = setTimeout(() => {
          if (!playingRef.current) return;
          if (step < STEP_COUNT) { setPrevStep(step); setP(0); setStep(step + 1); }
          else { playingRef.current = false; setPlaying(false); }
        }, step === 1 ? 1400 : 1900);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); if (timer) clearTimeout(timer); };
  }, [step, tick]);

  const go = (n: number) => {
    playingRef.current = false;
    setPlaying(false);
    setPrevStep(step);
    setP(0);
    setStep(Math.min(STEP_COUNT, Math.max(1, n)));
    setTick(t => t + 1);
  };
  const togglePlay = () => {
    if (playing) { playingRef.current = false; setPlaying(false); return; }
    playingRef.current = true;
    setPlaying(true);
    if (step === STEP_COUNT) { setPrevStep(step); setP(0); setStep(1); }
    setTick(t => t + 1);
  };

  const { faces, arrows, labels, compressed } = build(m, step, p);
  const g = geometry(m);

  // 보기 회전 (z축 yaw → x축 pitch, 정사영)
  const center: V3 = [g.x3 / 2, m.W / 2, m.H / 2];
  const view = (v: V3): V3 => {
    const [x0, y0, z0] = [v[0] - center[0], v[1] - center[1], v[2] - center[2]];
    const x1 = x0 * Math.cos(yaw) - y0 * Math.sin(yaw);
    const y1 = x0 * Math.sin(yaw) + y0 * Math.cos(yaw);
    const y2 = y1 * Math.cos(pitch) - z0 * Math.sin(pitch);
    const z2 = y1 * Math.sin(pitch) + z0 * Math.cos(pitch);
    return [x1, z2, y2]; // 화면 x, 화면 위, 깊이(클수록 멀리)
  };

  // 단계마다 알맞은 범위를 잡는다: 표시·자르기는 펼친 트레이에 가깝게, 접기부터는 전체가 보이게.
  // 단계가 바뀌면 이전 단계 범위에서 지금 단계 범위로 p 에 맞춰 부드럽게 옮겨 간다
  const VB_W = 400, VB_H = 300, PAD = 20;
  const frameOf = (st: number) => {
    const states = st <= 4 ? [2, 3, 4] : st === 5 ? [4, 5] : st === 6 ? [5, 6] : [7, 8];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const k of states) {
      const b = build(m, k, 1);
      for (const pt of [...b.faces.flatMap(f => f.pts), ...b.labels.flatMap(l => (l.b ? [l.a, l.b] : [l.a])), ...b.arrows.flat()]) {
        const [sx, sy] = view(pt);
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
    }
    return [x0, x1, y0, y1];
  };
  const fa = frameOf(prevStep), fb = frameOf(step);
  const [minX, maxX, minY, maxY] = fa.map((v, i) => v + (fb[i] - v) * p);
  const scale = Math.min((VB_W - PAD * 2) / (maxX - minX || 1), (VB_H - PAD * 2) / (maxY - minY || 1));
  const offX = (VB_W - (maxX - minX) * scale) / 2;
  const offY = (VB_H - (maxY - minY) * scale) / 2;
  const scr = (v: V3) => { const [sx, sy] = view(v); return [offX + (sx - minX) * scale, offY + (maxY - sy) * scale] as const; };
  const pts = (list: V3[]) => list.map(v => scr(v).join(',')).join(' ');

  const sorted = faces
    .map(f => ({ f, d: f.sortAt ? view(f.sortAt)[2] : f.pts.reduce((a, v) => a + view(v)[2], 0) / f.pts.length }))
    .sort((a, b) => b.d - a.d);

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.01);
    setPitch(Math.max(-1.3, Math.min(1.45, drag.current.pitch + (e.clientY - drag.current.y) * 0.01)));
  };
  const onUp = () => { drag.current = null; };

  // ── 단계 설명
  const half = g.half, full = half * 2;
  const gap = 2 * m.H * Math.sin(g.th / 2);
  const deg = `${f1(m.angleDeg)}°`;
  const [n1, n2] = names;
  const dirWord = m.route === 'up' ? (isKo ? '위로' : 'up') : (isKo ? '아래로' : 'down');
  const { hole } = m;
  const nearSupport = isKo ? '600mm 안' : m.units === 'imperial' ? '2 ft (600 mm)' : '600 mm (2 ft)';
  const LAP_STEPS: { title: string; body: ReactNode }[] = !hole ? [] : isKo ? [
    { title: '자재 준비', body: <>곧은 <B>사다리형</B> 트레이 한 본을 준비합니다. 옆벽(<B>레일</B>, 높이 {C(m.H, m)}) 두 개를 가로대가 잇는 모양이고, 폭은 {C(m.W, m)}입니다. 레일 위아래에는 접힌 테두리가 있습니다.</> },
    { title: '꺾을 자리 표시', body: <>양쪽 레일에 <B>파란 점선</B>으로 중심선을 두 곳(<B>{n1}</B>, <B>{n2}</B>) 긋습니다. 두 선 사이는 <B>{Lg(m.A, m)}</B>입니다.</> },
    { title: '선 긋고 구멍 뚫기', body: <>중심선 좌우 <B>{C(half, m)}</B>에 세로선을 긋고, 접는 쪽 중심점에서 사선을 이어 긋습니다. {hole.status === 'ok' || hole.status === 'thin'
      ? <>사선 위, 접는 테두리에서 <B>{C(hole.heightMm, m)}</B> 높이(중심선에서 <B>{C(hole.offsetMm, m)}</B>)에 지름 <B>{C(hole.diaMm, m)}</B> 구멍을 <B>접기 전에</B> 뚫습니다.</>
      : <>지금 넣은 구멍 치수로는 뚫을 자리가 없습니다. 구멍 높이와 지름을 다시 정하세요.</>} {n1}은 {m.route === 'up' ? '아래' : '위'}, {n2}은 {m.route === 'up' ? '위' : '아래'} 테두리가 접는 쪽입니다.</> },
    { title: '가운데 자르기', body: <>접는 쪽의 반대편 테두리를 세로선 사이(<B>{C(full, m)}</B>)만큼 없애고, 레일은 중심선을 따라 <B>한 줄로만</B> 자릅니다. 사선은 표시일 뿐 <B>자르지 않고</B>, 접는 쪽 테두리도 남깁니다.</> },
    { title: `${n1} 꺾기`, body: <>사선 구간 레일 끝을 살짝 안쪽으로 밀어 넣으며 <B>{n1}</B>에서 <B>{dirWord} {deg}</B> 접습니다. 레일이 겹치면서 두 구멍이 가까워지고, <B>하나로 맞으면 각도도 맞은 것</B>입니다.</> },
    { title: `${n2} 꺾기`, body: <><B>{n2}</B>에서 반대로 <B>{deg}</B> 접어 다시 수평으로 만듭니다. 이번에도 레일이 겹치고 구멍이 맞습니다.</> },
    { title: '볼트 조이기', body: <>겹친 구멍마다 볼트를 넣어 조입니다. 양쪽 레일과 두 꺾임, 모두 <B>네 곳</B>입니다. 겹친 자리의 접지 연결을 확인하고 필요하면 본딩 점퍼를 답니다.</> },
    { title: '완성', body: <>{m.route === 'up' ? '오르막' : '내리막'} 구간 완성 — 높이차 <B>{riseText(m)}</B>, 각도 <B>{deg}</B>. 꺾인 자리 양쪽 <B>{nearSupport}</B>에 받침(행거)을 답니다.</> },
  ] : [
    { title: 'Get the tray', body: <>Start with one straight length of <B>ladder</B> tray: two <B>side rails</B> ({C(m.H, m)} high, with a flange at top and bottom) joined by rungs, {C(m.W, m)} wide.</> },
    { title: 'Mark the bends', body: <>Draw a centerline (<B>blue dashes</B>) on both rails at <B>{n1}</B> and <B>{n2}</B>, <B>{Lg(m.A, m)}</B> apart.</> },
    { title: 'Mark and drill', body: <>Mark <B>{C(half, m)}</B> each side of the centerline, then draw a diagonal from the fold point to each mark. {hole.status === 'ok' || hole.status === 'thin'
      ? <>On each diagonal, <B>{C(hole.heightMm, m)}</B> from the fold flange (<B>{C(hole.offsetMm, m)}</B> from the centerline), drill a <B>{C(hole.diaMm, m)}</B> hole <B>before folding</B>.</>
      : <>The hole size entered does not fit. Change the hole height or diameter.</>} The fold flange is the {m.route === 'up' ? 'bottom' : 'top'} one at {n1} and the {m.route === 'up' ? 'top' : 'bottom'} one at {n2}.</> },
    { title: 'Cut the center', body: <>Remove the flange opposite the fold between the outer marks (<B>{C(full, m)}</B>), then make <B>one straight cut</B> down the centerline. The diagonals are marks only: <B>do not cut them</B>, and leave the fold flange whole.</> },
    { title: `Bend: ${n1}`, body: <>Ease the slope rails slightly inward and fold <B>{dirWord} {deg}</B> at <B>{n1}</B>. The rails overlap and the holes move together. <B>When they line up, the angle is right.</B></> },
    { title: `Bend: ${n2}`, body: <>Fold back <B>{deg}</B> at <B>{n2}</B> so the tray is level again. The rails overlap and the holes line up here too.</> },
    { title: 'Bolt the overlaps', body: <>Bolt through each pair of holes: <B>four places</B>, two rails at two bends. Check electrical continuity across the lap and add a bonding jumper where needed.</> },
    { title: 'Done', body: <>Finished {m.route === 'up' ? 'rise' : 'drop'}: <B>{riseText(m)}</B> at <B>{deg}</B>. Support the tray within <B>{nearSupport}</B> of each bend.</> },
  ];
  const STEPS: { title: string; body: ReactNode }[] = hole ? LAP_STEPS : isKo ? [
    { title: '자재 준비', body: <>곧은 트레이 한 본을 준비합니다. 바닥판 양옆에 옆벽(<B>레일</B>, 높이 {C(m.H, m)})이 서 있는 ㄷ자 모양이고, 폭은 {C(m.W, m)}입니다.</> },
    { title: '꺾을 자리 표시', body: vert
      ? <>꺾을 자리 두 곳(<B>{n1}</B>, <B>{n2}</B>)에 <B>파란 점선</B>으로 중심선을 긋습니다. 바닥판과 양쪽 레일에 모두 긋고, 두 선 사이는 바닥판을 따라 <B>{Lg(m.A, m)}</B>입니다.</>
      : <>꺾을 자리 두 곳(<B>{n1}</B>, <B>{n2}</B>)에 <B>파란 점선</B>으로 중심선을 긋습니다. 두 선 사이는 <B>{Lg(m.A, m)}</B>입니다.</> },
    { title: '자를 모양 표시', body: vert
      ? (g.kinds[0] === 'vcut'
        ? <><B>{n1}</B>: 양쪽 레일 윗면에 중심선에서 좌우로 <B>{C(half, m)}</B>씩 표시하고 바닥 쪽 중심선 끝과 이어 <B>빨간 V자</B>를 그립니다. <B>{n2}</B>: 중심선을 따라 <B>일자로</B> 자를 곳입니다(주황 선). 파란 실선은 바닥판이 접히는 선입니다.</>
        : <><B>{n1}</B>: 중심선을 따라 <B>일자로</B> 자를 곳입니다(주황 선). <B>{n2}</B>: 양쪽 레일 윗면에 중심선에서 좌우로 <B>{C(half, m)}</B>씩 표시하고 바닥 쪽 중심선 끝과 이어 <B>빨간 V자</B>를 그립니다. 파란 실선은 바닥판이 접히는 선입니다.</>)
      : <>바닥판에 <B>빨간 V자</B>를 두 개 그립니다. <B>{n1}</B>은 비키는 쪽(앞) 레일에서, <B>{n2}</B>는 반대쪽(뒤) 레일에서 중심선 좌우로 <B>{C(half, m)}</B>씩 벌어지고, 뾰족한 끝은 맞은편 레일에 닿습니다. 크기는 같고 방향만 반대입니다. 파란 실선은 자르지 않고 <B>접는 곳</B>입니다.</> },
    { title: '자르기', body: vert
      ? <><B>빨간 V자</B> 부분을 양쪽 레일에서 잘라 냅니다. 일자 절개 자리는 레일 위에서 바닥판까지 <B>한 줄로</B> 자릅니다. <B>바닥판은 어느 쪽도 자르지 않습니다.</B></>
      : <>바닥판의 <B>빨간 V자</B>와, 그 자리의 레일 <B>{C(full, m)}</B>를 잘라 냅니다. 맞은편 레일(파란 실선)은 <B>자르지 않습니다</B> — 그곳이 접히는 곳입니다.</> },
    { title: `${n1} 꺾기`, body: vert
      ? (g.kinds[0] === 'vcut'
        ? <><B>{n1}</B>에서 트레이를 <B>{dirWord} {deg}</B> 접습니다. 잘라 낸 V 틈이 닫히면서 레일 끝끼리 맞닿습니다.</>
        : <><B>{n1}</B>에서 트레이를 <B>{dirWord} {deg}</B> 접습니다. 일자로 자른 레일이 벌어져 위쪽에 <B>{C(gap, m)}</B> 틈이 생깁니다 — 나중에 연결판으로 덮습니다.</>)
      : <><B>{n1}</B>에서 비키는 쪽으로 <B>{deg}</B> 돌립니다. 바닥판의 V 틈이 닫히고, 맞은편 레일은 파란 선에서 꺾입니다.</> },
    { title: `${n2} 꺾기`, body: vert
      ? (g.kinds[1] === 'vcut'
        ? <><B>{n2}</B>에서 반대로 <B>{deg}</B> 접어 다시 수평으로 만듭니다. 잘라 낸 V 틈이 닫히면서 레일 끝끼리 맞닿습니다.</>
        : <><B>{n2}</B>에서 반대로 <B>{deg}</B> 접어 다시 수평으로 만듭니다. 일자로 자른 레일이 벌어져 위쪽에 <B>{C(gap, m)}</B> 틈이 생깁니다 — 연결판으로 덮습니다.</>)
      : <><B>{n2}</B>에서 반대로 <B>{deg}</B> 돌려 원래 방향으로 되돌립니다.</> },
    { title: '연결판 고정', body: <>꺾인 자리마다 양쪽 레일 바깥에 <B>각도 조절형 연결판</B>(초록)을 대고 볼트로 조입니다. 벌어진 틈도 연결판이 덮습니다. 볼트 구멍은 연결판을 대고 그 구멍 위치에 맞춰 뚫습니다.</> },
    { title: '완성', body: vert
      ? <>{m.route === 'up' ? '오르막' : '내리막'} 구간 완성 — 높이차 <B>{riseText(m)}</B>, 각도 <B>{deg}</B>. 꺾인 자리 양쪽 <B>600mm 안</B>에 받침(행거)을 답니다.</>
      : <>옆으로 <B>{riseText(m)}</B> 비킨 구간 완성 — 각도 <B>{deg}</B>. 꺾인 자리 양쪽 <B>600mm 안</B>에 받침(행거)을 답니다.</> },
  ] : [
    { title: 'Get the tray', body: <>Start with one straight length of tray: a bottom with a <B>side rail</B> ({C(m.H, m)} high) on each side, {C(m.W, m)} wide.</> },
    { title: 'Mark the bends', body: <>Draw a centerline (<B>blue dashes</B>) at both bends — <B>{n1}</B> and <B>{n2}</B> — {vert ? 'across the bottom and up both rails' : 'across the bottom'}. They are <B>{Lg(m.A, m)}</B> apart.</> },
    { title: 'Mark the cuts', body: vert
      ? <>At the V-cut bend, mark <B>{C(half, m)}</B> each side of the centerline on top of both rails and join to the bottom of the centerline: the <B>red V</B>. At the other bend the rail is cut <B>straight</B> along the centerline (orange). The solid blue line is where the bottom folds.</>
      : <>Draw two <B>red Vs</B> on the bottom: <B>{n1}</B> opens <B>{C(half, m)}</B> each side on the near (offset-side) rail, <B>{n2}</B> on the far rail; each point touches the opposite rail. Same size, opposite direction. The solid blue line is a <B>fold, not a cut</B>.</> },
    { title: 'Cut', body: vert
      ? <>Cut the <B>red V</B> out of both rails. At the slit bend, cut each rail straight down to the bottom. <B>Never cut the bottom.</B></>
      : <>Cut out the <B>red V</B> in the bottom and <B>{C(full, m)}</B> of rail above it. Do <B>not</B> cut the opposite rail (blue) — that is where it folds.</> },
    { title: `Bend: ${n1}`, body: vert
      ? <>Fold the tray <B>{dirWord} {deg}</B> at <B>{n1}</B>. {g.kinds[0] === 'vcut' ? 'The V closes and the rail ends meet.' : <>The slit rail opens a <B>{C(gap, m)}</B> gap at the top — a splice plate covers it later.</>}</>
      : <>Swing the tray <B>{deg}</B> toward the offset at <B>{n1}</B>. The V in the bottom closes and the opposite rail folds at the blue line.</> },
    { title: `Bend: ${n2}`, body: vert
      ? <>Fold back <B>{deg}</B> at <B>{n2}</B> so the tray is level again. {g.kinds[1] === 'vcut' ? 'The V closes and the rail ends meet.' : <>The slit rail opens a <B>{C(gap, m)}</B> gap at the top — cover it with a splice plate.</>}</>
      : <>Swing back <B>{deg}</B> at <B>{n2}</B> to the original direction.</> },
    { title: 'Fit splice plates', body: <>At every bend, bolt an <B>adjustable splice plate</B> (green) to the outside of both rails. The plates also cover any gap. Drill the bolt holes through the plate holes.</> },
    { title: 'Done', body: vert
      ? <>Finished {m.route === 'up' ? 'rise' : 'drop'}: <B>{riseText(m)}</B> at <B>{deg}</B>. Support the tray within <B>{m.units === 'imperial' ? '2 ft (600 mm)' : '600 mm (2 ft)'}</B> of each bend.</>
      : <>Finished offset: <B>{riseText(m)}</B> sideways at <B>{deg}</B>. Support the tray within <B>{m.units === 'imperial' ? '2 ft (600 mm)' : '600 mm (2 ft)'}</B> of each bend.</> },
  ];

  const placed = layout(labels.map(l => ({ l, a: scr(l.a), b: l.b ? scr(l.b) : undefined })), VB_W, VB_H, fs);
  const cur = STEPS[step - 1];

  return (
    <figure className={s.work}>
      <div className={s.work_head} aria-live="polite">
        <span className={s.work_num}>{step}</span>
        <div>
          <div className={s.work_title}>{isKo ? `${step}단계 / ${STEP_COUNT}` : `Step ${step} of ${STEP_COUNT}`} · {cur.title}</div>
          <p className={s.work_body}>{cur.body}</p>
        </div>
      </div>

      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={s.view3d_svg} role="img"
        aria-label={isKo ? `케이블 트레이 가공 ${step}단계: ${cur.title}` : `Cable tray fabrication step ${step}: ${cur.title}`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {sorted.map(({ f }, i) => (
          <g key={i} style={f.opacity != null && f.opacity < 1 ? { opacity: Math.max(0, f.opacity) } : undefined}>
            <polygon points={pts(f.pts)} className={s[`w3_${f.tone}`]} />
            {f.over.map((o, j) => {
              if (o.kind === 'poly') return <polygon key={j} points={pts(o.pts)} className={s[`o3_${o.cls}`]} />;
              if (o.kind === 'dot') { const [x, y] = scr(o.at); return <circle key={j} cx={x} cy={y} r={o.rMm != null ? Math.max(1.5, o.rMm * scale) : 2.6} className={s[`o3_${o.cls}`]} />; }
              const [x1, y1] = scr(o.a), [x2, y2] = scr(o.b);
              return <line key={j} x1={x1} y1={y1} x2={x2} y2={y2} className={s[`o3_${o.cls}`]} />;
            })}
          </g>
        ))}
        {arrows.map((arr, i) => {
          const sp = arr.map(scr);
          const [ex, ey] = sp[sp.length - 1], [px, py] = sp[sp.length - 2];
          const ang = Math.atan2(ey - py, ex - px);
          const head = [[ex, ey], [ex - 11 * Math.cos(ang - 0.45), ey - 11 * Math.sin(ang - 0.45)], [ex - 11 * Math.cos(ang + 0.45), ey - 11 * Math.sin(ang + 0.45)]];
          return (
            <g key={`a${i}`} className={s.arrow3}>
              <polyline points={sp.map(q => q.join(',')).join(' ')} />
              <polygon points={head.map(q => q.join(',')).join(' ')} />
            </g>
          );
        })}
        <g aria-hidden="true">
          {placed.map(({ l, a, b, tx, ty, anchor, box }, i) => (
            <g key={`l${i}`} className={s[`lb3_${l.tone}`]}>
              {b && Math.hypot(b[0] - a[0], b[1] - a[1]) > 4 && (
                <>
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  <circle cx={a[0]} cy={a[1]} r={2.2} />
                  <circle cx={b[0]} cy={b[1]} r={2.2} />
                </>
              )}
              {l.tone === 'name' && <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} rx={6} />}
              <text x={tx} y={ty} textAnchor={anchor} style={{ fontSize: l.tone === 'angle' ? fs * 1.15 : fs }}>{l.text}</text>
            </g>
          ))}
        </g>
      </svg>

      <div className={s.work_controls}>
        <button type="button" className={s.icon_btn} onClick={() => go(step - 1)} disabled={step === 1} aria-label={isKo ? '이전 단계' : 'Previous step'}>
          <ChevronLeft size={20} />
        </button>
        <button type="button" className={s.play_btn} onClick={togglePlay}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
          {playing ? (isKo ? '멈춤' : 'Pause') : step === 1 || step === STEP_COUNT ? (isKo ? '처음부터 재생' : 'Play all') : (isKo ? '이어서 재생' : 'Continue')}
        </button>
        <button type="button" className={s.icon_btn} onClick={() => go(step + 1)} disabled={step === STEP_COUNT} aria-label={isKo ? '다음 단계' : 'Next step'}>
          <ChevronRight size={20} />
        </button>
        <button type="button" className={s.icon_btn} onClick={() => { setYaw(defaultView.yaw); setPitch(defaultView.pitch); }} aria-label={isKo ? '보는 방향 처음대로' : 'Reset view'}>
          <RotateCcw size={18} />
        </button>
      </div>
      <ol className={s.work_dots}>
        {STEPS.map((st, i) => (
          <li key={i}>
            <button type="button" aria-current={step === i + 1 ? 'step' : undefined} className={step === i + 1 ? s.dot_on : step > i + 1 ? s.dot_done : ''} onClick={() => go(i + 1)}>
              <span>{i + 1}</span>{st.title}
            </button>
          </li>
        ))}
      </ol>

      <figcaption className={s.legend}>
        <span><i className={s.sw_center} />{isKo ? '중심선' : 'Centerline'}</span>
        {!hole && <span><i className={s.sw_hinge} />{isKo ? '접는 곳 (자르지 않음)' : 'Fold (do not cut)'}</span>}
        <span><i className={s.sw_cut} />{hole ? (isKo ? '없앨 테두리' : 'Flange to remove') : (isKo ? '잘라 낼 부분' : 'Cut away')}</span>
        {vert && <span><i className={s.sw_slit} />{hole ? (isKo ? '가운데 절단선' : 'Center cut') : (isKo ? '일자 절개' : 'Straight slit')}</span>}
        {hole && <span><i className={s.sw_hole} />{isKo ? '볼트 구멍' : 'Bolt hole'}</span>}
        <span><i className={s.sw_support} />{hole ? (isKo ? '볼트' : 'Bolt') : (isKo ? '연결판' : 'Splice plate')}</span>
        <span className={s.legend_hint}>{isKo ? '그림을 끌어서 돌려 볼 수 있어요' : 'Drag the model to turn it'}</span>
      </figcaption>
      {compressed && (
        <p className={s.work_note}>
          {isKo
            ? `※ 한눈에 보이도록 두 꺾임 사이 길이를 바꿔 그렸습니다. 실제 중심선 간격은 ${Lg(m.A, m)}입니다.`
            : `※ The length between the bends is drawn shorter or longer to fit. The real spacing is ${Lg(m.A, m)}.`}
        </p>
      )}
    </figure>
  );
}
