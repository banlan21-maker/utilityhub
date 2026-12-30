'use client';

// 마네킹 화면: 처음에는 2D 그림(서버에서 그려짐)을 보여 주고, 준비되면 입체 마네킹으로 바꾼다.
// 입체 화면을 못 쓰는 기기에서는 2D 그림을 그대로 쓴다.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Rotate3d } from 'lucide-react';
import type { SlotKey, SlotsMap } from '@/lib/outfitColor';
import type { MannequinScene } from './mannequin/scene';
import OutfitFigure, { type HairStyle } from './OutfitFigure';
import s from './color-coordinator.module.css';

interface Props {
  isKo: boolean;
  slots: SlotsMap;
  skin: string;
  hair: HairStyle;
  selected: SlotKey;
  onSelect: (k: SlotKey) => void;
  onAddHat: () => void;
  label: string;
  svgRef: RefObject<SVGSVGElement | null>;
  sceneRef: RefObject<MannequinScene | null>;
  /** 화면 위 미리보기 막대의 작은 그림 */
  miniRef: RefObject<HTMLCanvasElement | null>;
  onMode: (is3d: boolean) => void;
}

const VIEWS = [
  { deg: 0, ko: '앞', en: 'Front' },
  { deg: 90, ko: '옆', en: 'Side' },
  { deg: 180, ko: '뒤', en: 'Back' },
];

/** 큰 그림을 작은 캔버스에 옮긴다 (가운데 부분만) */
function copyMini(from: HTMLCanvasElement, to: HTMLCanvasElement | null) {
  const ctx = to?.getContext('2d');
  if (!to || !ctx || !from.width) return;
  const h = from.height, w = Math.min(from.width, (h * to.width) / to.height);
  ctx.clearRect(0, 0, to.width, to.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, (from.width - w) / 2, 0, w, h, 0, 0, to.width, to.height);
}

export default function Mannequin({ isKo, slots, skin, hair, selected, onSelect, onAddHat, label, svgRef, sceneRef, miniRef, onMode }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; moved: number } | null>(null);
  const state = useRef({ slots, skin, hair, selected });
  const mode = useRef(onMode);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    state.current = { slots, skin, hair, selected };
    mode.current = onMode;
    sceneRef.current?.update(state.current);
  }, [slots, skin, hair, selected, onMode, sceneRef]);

  useEffect(() => {
    const box = stage.current, cv = canvas.current;
    if (!box || !cv) return;
    let gone = false;
    let scene: MannequinScene | null = null;
    let ro: ResizeObserver | null = null;
    const stop = () => {
      ro?.disconnect();
      scene?.dispose();
      scene = null;
      sceneRef.current = null;
    };
    const lost = (e: Event) => { e.preventDefault(); stop(); setReady(false); mode.current(false); };
    cv.addEventListener('webglcontextlost', lost);
    const start = async () => {
      try {
        const { MannequinScene: Scene3D } = await import('./mannequin/scene');
        if (gone) return;
        scene = new Scene3D(cv);
        scene.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scene.onRender = () => copyMini(cv, miniRef.current);
        const fit = () => scene?.resize(box.clientWidth, box.clientHeight, window.devicePixelRatio);
        fit();
        scene.update(state.current);
        ro = new ResizeObserver(fit);
        ro.observe(box);
        sceneRef.current = scene;
        setReady(true);
        mode.current(true);
      } catch { stop(); /* 입체 화면을 못 쓰는 기기: 2D 그림 그대로 */ }
    };
    // 글과 단추가 먼저 뜬 다음에 받는다
    const timer = window.setTimeout(start, 200);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      cv.removeEventListener('webglcontextlost', lost);
      stop();
    };
  }, [sceneRef, miniRef]);

  const down = (e: React.PointerEvent) => {
    if (!e.isPrimary || e.button > 0) return;
    drag.current = { x: e.clientX, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    const dx = e.clientX - d.x;
    d.x = e.clientX;
    d.moved += Math.abs(dx);
    if (d.moved > 4) sceneRef.current?.rotateBy(dx * 0.012);
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved > 4) return;
    const r = e.currentTarget.getBoundingClientRect();
    const hit = sceneRef.current?.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (hit === 'head') { if (!slots.hat.active) onAddHat(); } else if (hit) onSelect(hit);
  };

  return (
    <div className={s.stageWrap}>
      <div ref={stage} className={`${s.stage} ${ready ? s.stage3d : ''}`}>
        <div className={s.flat} aria-hidden={ready || undefined} inert={ready}>
          <OutfitFigure slots={slots} skin={skin} hair={hair} selected={selected} onSelect={onSelect} onAddHat={onAddHat} label={label} svgRef={svgRef} />
        </div>
        <canvas
          ref={canvas}
          className={s.canvas}
          role="img"
          aria-label={label}
          aria-hidden={!ready || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { drag.current = null; }}
        />
      </div>
      <div className={s.views} role="group" aria-label={isKo ? '보는 방향' : 'View'}>
        <Rotate3d size={15} aria-hidden="true" />
        {VIEWS.map((v) => (
          <button key={v.deg} type="button" disabled={!ready} onClick={() => sceneRef.current?.rotateTo((v.deg * Math.PI) / 180)}>
            {isKo ? v.ko : v.en}
          </button>
        ))}
      </div>
    </div>
  );
}
