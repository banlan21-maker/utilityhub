'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Plus, X, Download, RotateCcw, Check, AlertTriangle, Info, Link2 } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import ToolHeader from '@/app/components/ToolHeader';
import ShareBar from '@/app/components/ShareBar';
import RelatedTools from '@/app/components/RelatedTools';
import {
  PALETTE, SEASONS, SLOT_ORDER, STYLES, analyze, decodeOutfit, encodeOutfit, lightness, nearestName, recommend, styleName,
  type LookType, type SeasonKey, type SlotKey, type SlotsMap,
} from '@/lib/outfitColor';
import { FIG_H, FIG_W, type HairStyle } from './OutfitFigure';
import Mannequin from './Mannequin';
import type { MannequinScene } from './mannequin/scene';
import { trackEvent } from '@/lib/track';
import s from './color-coordinator.module.css';
import { ui } from '@/app/components/ui';

const INITIAL_SLOTS: SlotsMap = {
  hat:    { color: '#1E1F23', active: false, optional: true,  style: 'bucket' },
  outer:  { color: '#B98A5A', active: false, optional: true,  style: 'jacket' },
  top:    { color: '#1F3354', active: true,  optional: false, style: 'tee' },
  bottom: { color: '#D9C4A3', active: true,  optional: false, style: 'pants' },
  shoes:  { color: '#F5F5F2', active: true,  optional: false, style: 'sneakers' },
};

const SLOT_LABEL: Record<SlotKey, { ko: string; en: string; icon: string }> = {
  hat:    { ko: '모자',   en: 'Hat',    icon: '🧢' },
  outer:  { ko: '아우터', en: 'Outer',  icon: '🧥' },
  top:    { ko: '상의',   en: 'Top',    icon: '👕' },
  bottom: { ko: '하의',   en: 'Bottom', icon: '👖' },
  shoes:  { ko: '신발',   en: 'Shoes',  icon: '👟' },
};

const SKINS = [
  { hex: '#F3D9C4', ko: '밝은 톤', en: 'Fair' },
  { hex: '#E6BE98', ko: '중간 밝은 톤', en: 'Light' },
  { hex: '#C99A70', ko: '중간 톤', en: 'Medium' },
  { hex: '#9C6B45', ko: '어두운 톤', en: 'Tan' },
  { hex: '#6B4630', ko: '깊은 톤', en: 'Deep' },
];

const LOOKS: { key: LookType; emoji: string; ko: string; en: string; descKo: string; descEn: string }[] = [
  { key: 'daily', emoji: '☀️', ko: '데일리', en: 'Daily', descKo: '기본색으로 무난하게', descEn: 'Easy basics' },
  { key: 'point', emoji: '🎯', ko: '포인트', en: 'Point', descKo: '한 곳만 색을 준 조합', descEn: 'One pop of color' },
  { key: 'soft', emoji: '🌸', ko: '소프트', en: 'Soft', descKo: '비슷한 색으로 은은하게', descEn: 'Tone-on-tone' },
];

const SEASON_TABS: SeasonKey[] = ['all', 'spring', 'summer', 'autumn', 'winter'];

// ── 저장·링크: '아이템들~피부번호·머리·계절' 한 줄 (예: 0bucket1E1F23.….1sneakersF5F5F2~1s0) ──
const STORE_KEY = 'utilhub-ootd';
interface Outfit { slots: SlotsMap; skin: string; hair: HairStyle; season: SeasonKey }
const packOutfit = (o: Outfit) => `${encodeOutfit(o.slots)}~${SKINS.findIndex((k) => k.hex === o.skin)}${o.hair === 'long' ? 'l' : 's'}${SEASON_TABS.indexOf(o.season)}`;
function unpackOutfit(text: string | null): Outfit | null {
  const m = /^([\w.]{1,120})~([0-4])([sl])([0-4])$/.exec(text ?? '');
  const slots = m && decodeOutfit(m[1]);
  return m && slots ? { slots, skin: SKINS[Number(m[2])].hex, hair: m[3] === 'l' ? 'long' : 'short', season: SEASON_TABS[Number(m[4])] } : null;
}

const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';

/** 캔버스 줄바꿈: 띄어쓰기 단위로 끊고, 한 단어가 너무 길 때만 글자 단위 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxW) { line = test; continue; }
    if (line) lines.push(line);
    line = '';
    for (const ch of Array.from(word)) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ''; }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function ColorCoordinatorClient({ seo }: { seo?: React.ReactNode }) {
  const locale = useLocale();
  const isKo = locale === 'ko';

  const [slots, setSlots] = useState<SlotsMap>(INITIAL_SLOTS);
  const [history, setHistory] = useState<SlotsMap[]>([]);
  const [selected, setSelected] = useState<SlotKey>('top');
  const [season, setSeason] = useState<SeasonKey>('all');
  const [skin, setSkin] = useState(SKINS[1].hex);
  const [hair, setHair] = useState<HairStyle>('short');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [is3d, setIs3d] = useState(false);
  const [dock, setDock] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const sceneRef = useRef<MannequinScene | null>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<{ slot: SlotKey; at: number } | null>(null);

  const packed = packOutfit({ slots, skin, hair, season });

  // 링크로 받은 코디 → 없으면 지난번에 하던 코디. 링크를 열어도 내 코디는 되돌리기로 돌아갈 수 있다
  useEffect(() => {
    void Promise.resolve().then(() => {
      let mine: Outfit | null = null;
      try { mine = unpackOutfit(localStorage.getItem(STORE_KEY)); } catch { /* 저장소 막힘 */ }
      const hash = /^#c=(.+)$/.exec(window.location.hash);
      const shared = hash && unpackOutfit(hash[1]);
      if (hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      const next = shared || mine;
      if (next) { setSlots(next.slots); setSkin(next.skin); setHair(next.hair); setSeason(next.season); }
      if (shared && mine) setHistory([mine.slots]);
      setLoaded(true);
    });
    // 이 페이지를 띄워 둔 채 코디 링크를 붙여 넣으면 주소만 바뀌므로 새로 읽는다
    const again = () => { if (window.location.hash.startsWith('#c=')) window.location.reload(); };
    window.addEventListener('hashchange', again);
    return () => window.removeEventListener('hashchange', again);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE_KEY, packed); } catch { /* 저장 못 해도 그대로 쓸 수 있다 */ }
  }, [packed, loaded]);

  // 휴대폰: 마네킹이 화면 위로 사라지면 작은 미리보기 막대를 띄운다
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const fig = figRef.current?.getBoundingClientRect(), grid = gridRef.current?.getBoundingClientRect();
      if (fig && grid) setDock(fig.bottom < 150 && grid.bottom > 260);
    };
    const later = () => { frame ||= requestAnimationFrame(check); };
    check();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', later); window.removeEventListener('resize', later); };
  }, []);
  const onMode = useCallback((on: boolean) => setIs3d(on), []);
  const setMini = useCallback((el: HTMLCanvasElement | null) => {
    miniRef.current = el;
    if (el) sceneRef.current?.invalidate();
  }, []);

  const harmony = useMemo(() => analyze(slots, season), [slots, season]);
  const label = (k: SlotKey) => (isKo ? SLOT_LABEL[k].ko : SLOT_LABEL[k].en);
  const colorName = (hex: string) => {
    const n = nearestName(hex);
    return `${n.exact ? '' : '≈ '}${isKo ? n.ko : n.en}`;
  };

  const suggestions = useMemo(() => recommend(selected, slots, season), [selected, slots, season]);

  const update = (next: SlotsMap) => {
    dragging.current = null;
    setHistory((h) => [...h.slice(-29), slots]);
    setSlots(next);
  };
  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    dragging.current = null;
    setSlots(prev);
    setHistory(history.slice(0, -1));
    if (!prev[selected].active) setSelected('top');
  };

  const isDress = slots.top.style === 'dress';
  const itemName = (k: SlotKey) => `${label(k)} · ${styleName(k, slots[k].style, isKo)}`;
  const toggleSlot = (k: SlotKey, on: boolean) => {
    if (k === 'bottom' && isDress) return;
    update({ ...slots, [k]: { ...slots[k], active: on } });
    if (on) setSelected(k);
    else if (selected === k) setSelected('top');
  };
  const selectSlot = (k: SlotKey) => { if (slots[k].active) setSelected(k); };
  const pickColor = (hex: string) => {
    update({ ...slots, [selected]: { ...slots[selected], color: hex.toUpperCase() } });
  };
  // 색 고르는 창에서 끌면 색이 수십 번 바뀐다 — 한 번 고른 것으로 묶어 되돌리기를 아낀다
  const pickCustom = (hex: string) => {
    const now = Date.now(), d = dragging.current;
    if (d && d.slot === selected && now - d.at < 1500) setSlots((cur) => ({ ...cur, [selected]: { ...cur[selected], color: hex.toUpperCase() } }));
    else pickColor(hex);
    dragging.current = { slot: selected, at: now };
  };
  // 모양 바꾸기. 원피스는 하의를 끄고, 원피스에서 다른 상의로 바꾸면 하의를 다시 켠다
  const pickStyle = (style: string) => {
    const next: SlotsMap = { ...slots, [selected]: { ...slots[selected], style } };
    if (selected === 'top') next.bottom = { ...slots.bottom, active: style !== 'dress' };
    update(next);
  };
  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#c=${packed}`;
    trackEvent('ootd:link');
    try {
      await navigator.clipboard.writeText(url);
      setCopied(packed);
    } catch {
      window.prompt(isKo ? '아래 주소를 복사하세요' : 'Copy this link', url);
    }
  };

  const figLabel = (isKo ? '코디 미리보기: ' : 'Outfit preview: ')
    + SLOT_ORDER.filter((k) => slots[k].active).map((k) => `${itemName(k)} ${colorName(slots[k].color)}`).join(', ');

  // ── 1080×1350(4:5) PNG 저장 ──
  const handleSave = async () => {
    const svg = svgRef.current;
    if (!svg || saving) return;
    setSaving(true);
    trackEvent('ootd:save');
    try {
      const fx = 48, fy = 150, fw = 500, fh = Math.round((fw * FIG_H) / FIG_W);
      let figure: CanvasImageSource;
      if (sceneRef.current) figure = sceneRef.current.snapshot(fw * 2, fh * 2);
      else {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.querySelectorAll('[data-ui]').forEach((n) => n.remove());
        clone.setAttribute('width', String(FIG_W * 3));
        clone.setAttribute('height', String(FIG_H * 3));
        clone.removeAttribute('style');
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
        const img = new Image();
        await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('svg')); img.src = url; });
        URL.revokeObjectURL(url);
        figure = img;
      }

      const W = 1080, H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#F7F5FB';
      ctx.fillRect(0, 0, W, H);

      // 마네킹 카드
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 28);
      ctx.clip();
      const bg = ctx.createRadialGradient(fx + fw / 2, fy + fh * 0.28, 20, fx + fw / 2, fy + fh * 0.4, fh * 0.75);
      bg.addColorStop(0, '#FFFFFF');
      bg.addColorStop(1, '#E3DEEE');
      ctx.fillStyle = bg;
      ctx.fillRect(fx, fy, fw, fh);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(figure, fx, fy, fw, fh);
      ctx.restore();

      // 제목
      ctx.fillStyle = '#1E1B2E';
      ctx.font = `800 52px ${FONT}`;
      ctx.fillText('OOTD', 48, 96);
      ctx.font = `500 26px ${FONT}`;
      ctx.fillStyle = '#7A7490';
      const date = new Date().toLocaleDateString(isKo ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      ctx.fillText(date, 200, 94);
      if (season !== 'all') {
        const tag = isKo ? `퍼스널 컬러 · ${SEASONS[season].ko}` : `Personal color · ${SEASONS[season].en}`;
        ctx.font = `700 22px ${FONT}`;
        const tw = ctx.measureText(tag).width + 36;
        ctx.fillStyle = '#EDE7FB';
        ctx.beginPath(); ctx.roundRect(W - 48 - tw, 62, tw, 44, 22); ctx.fill();
        ctx.fillStyle = '#6D4BC9';
        ctx.fillText(tag, W - 48 - tw + 18, 92);
      }

      // 아이템별 색
      const rx = 590;
      let y = 200;
      for (const k of SLOT_ORDER) {
        if (!slots[k].active) continue;
        const hex = slots[k].color;
        ctx.beginPath(); ctx.arc(rx + 34, y + 30, 32, 0, Math.PI * 2);
        ctx.fillStyle = hex; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.stroke();
        ctx.fillStyle = '#1E1B2E';
        ctx.font = `700 28px ${FONT}`;
        ctx.fillText(itemName(k), rx + 86, y + 24);
        ctx.fillStyle = '#6B6680';
        ctx.font = `500 22px ${FONT}`;
        ctx.fillText(`${colorName(hex)}  ${hex}`, rx + 86, y + 56);
        y += 92;
      }

      // 조합 점검
      y += 18;
      ctx.font = `500 19px ${FONT}`;
      const checkLines = harmony.checks.map((c) => ({ c, lines: wrapText(ctx, isKo ? c.ko : c.en, W - 48 - rx - 60) }));
      const contentH = 62 + checkLines.reduce((sum, x) => sum + 27 * x.lines.length + 12, 0) + 26;
      ctx.fillStyle = '#FFFFFF';
      const boxY = y;
      const boxH = Math.min(contentH, H - 110 - boxY);
      ctx.beginPath(); ctx.roundRect(rx - 8, boxY, W - 48 - rx + 8, boxH, 22); ctx.fill();
      y += 46;
      ctx.fillStyle = harmony.verdict === 'warn' ? '#C2410C' : harmony.verdict === 'ok' ? '#B45309' : '#15803D';
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText(isKo ? harmony.ko : harmony.en, rx + 16, y);
      y += 16;
      ctx.font = `500 19px ${FONT}`;
      for (const { c, lines } of checkLines) {
        if (y + 30 * lines.length > boxY + boxH - 14) break;
        ctx.fillStyle = c.level === 'warn' ? '#C2410C' : c.level === 'ok' ? '#B45309' : '#15803D';
        ctx.fillText(c.level === 'good' ? '✓' : '!', rx + 16, y + 30);
        ctx.fillStyle = '#3F3A52';
        lines.forEach((ln, i) => ctx.fillText(ln, rx + 40, y + 30 + i * 27));
        y += 27 * lines.length + 12;
      }

      ctx.fillStyle = '#9A95A8';
      ctx.font = `500 22px ${FONT}`;
      ctx.fillText(isKo ? 'theutilhub.com · 코디 색상 추천' : 'theutilhub.com · Outfit Color Coordinator', 48, H - 52);

      const a = document.createElement('a');
      a.download = `ootd-${new Date().toISOString().slice(0, 10)}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    } catch {
      alert(isKo ? '이미지를 만들지 못했어요. 다른 브라우저에서 다시 시도해 주세요.' : 'Could not create the image. Please try another browser.');
    } finally {
      setSaving(false);
    }
  };

  const seasonInfo = season === 'all' ? null : SEASONS[season];
  const swatchGroups = seasonInfo
    ? [{ ko: seasonInfo.ko, en: seasonInfo.en, colors: seasonInfo.colors }]
    : PALETTE;
  const cur = slots[selected];

  return (
    <div className={s.container}>
      <NavigationActions />

      <ToolHeader
        icon="🧥"
        title={isKo ? '코디 색상 추천' : 'Outfit Color Coordinator'}
        subtitle={isKo
          ? '가진 옷 색을 하나 고르면 어울리는 조합을 추천하고, 돌려 보는 입체 마네킹에 바로 입혀 줍니다'
          : 'Pick the color of one piece you own, get matching outfits, and see them on a 3D mannequin you can turn'}
      />

      {dock && (
        <div className={s.dock}>
          {is3d && <button type="button" className={s.dockFig} onClick={() => figRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} aria-label={isKo ? '마네킹으로 올라가기' : 'Back to the mannequin'}>
            <canvas ref={setMini} width={132} height={216} />
          </button>}
          <div className={s.dockMain}>
            <div className={s.dockDots} role="group" aria-label={isKo ? '아이템 선택' : 'Select piece'}>
              {SLOT_ORDER.filter((k) => slots[k].active).map((k) => (
                <button key={k} type="button" className={selected === k ? s.dockOn : ''} aria-pressed={selected === k} onClick={() => selectSlot(k)}>
                  <span style={{ background: slots[k].color }} />{label(k)}
                </button>
              ))}
            </div>
            <p className={s[`v_${harmony.verdict}`]}>{isKo ? harmony.ko : harmony.en}</p>
          </div>
        </div>
      )}

      <div className={s.mainGrid} ref={gridRef}>
        {/* 마네킹 */}
        <div className={s.figCard} ref={figRef}>
          <Mannequin
            isKo={isKo}
            slots={slots}
            skin={skin}
            hair={hair}
            selected={selected}
            onSelect={selectSlot}
            onAddHat={() => toggleSlot('hat', true)}
            label={figLabel}
            svgRef={svgRef}
            sceneRef={sceneRef}
            miniRef={miniRef}
            onMode={onMode}
          />
          <div className={s.skinRow} role="group" aria-label={isKo ? '피부 톤' : 'Skin tone'}>
            {SKINS.map((t) => (
              <button
                key={t.hex}
                type="button"
                className={`${s.skinChip} ${skin === t.hex ? s.skinChipOn : ''}`}
                style={{ background: t.hex }}
                aria-label={isKo ? t.ko : t.en}
                aria-pressed={skin === t.hex}
                title={isKo ? t.ko : t.en}
                onClick={() => setSkin(t.hex)}
              />
            ))}
          </div>
          <div className={`${ui.chips} ${s.hairRow}`} role="group" aria-label={isKo ? '머리 길이' : 'Hair'}>
            {(['short', 'long'] as const).map((h) => (
              <button key={h} type="button" className={`${ui.chip} ${ui.pill} ${s.hairBtn} ${hair === h ? ui.chipActive : ''}`} aria-pressed={hair === h} onClick={() => setHair(h)}>
                {h === 'short' ? (isKo ? '짧은 머리' : 'Short hair') : (isKo ? '긴 머리' : 'Long hair')}
              </button>
            ))}
          </div>
          <p className={s.figHint}>{is3d ? (isKo ? '좌우로 끌면 돌아가고, 옷을 누르면 선택됩니다' : 'Drag to turn, tap a garment to select it') : (isKo ? '옷을 누르면 그 아이템이 선택됩니다' : 'Tap a garment to select it')}</p>
        </div>

        {/* 아이템 */}
        <section className={`${ui.card} ${s.card} ${s.slots}`} aria-labelledby="cc-items">
          <div className={s.cardHead}>
            <h2 id="cc-items" className={`${ui.cardTitle} ${s.cardTitle}`}>{isKo ? '아이템' : 'Pieces'}</h2>
            <button type="button" className={`${ui.button} ${ui.ghost} ${ui.sm}`} onClick={undo} disabled={!history.length}>
              <RotateCcw size={13} /> {isKo ? '되돌리기' : 'Undo'}
            </button>
          </div>
          <ul className={s.slotList}>
            {SLOT_ORDER.map((k) => {
              const st = slots[k];
              const sel = selected === k && st.active;
              const lockedByDress = k === 'bottom' && isDress;
              return (
                <li key={k} className={`${s.slotRow} ${sel ? s.slotRowSel : ''} ${!st.active ? s.slotRowOff : ''}`}>
                  <button
                    type="button"
                    className={s.slotMain}
                    onClick={() => (st.active ? selectSlot(k) : toggleSlot(k, true))}
                    aria-pressed={sel}
                    disabled={lockedByDress}
                  >
                    <span className={s.slotDot} style={{ background: st.active ? st.color : 'transparent' }} />
                    <span className={s.slotLabel}>{label(k)}</span>
                    <span className={s.slotColor}>
                      {lockedByDress
                        ? (isKo ? '원피스 착용 중' : 'Wearing a dress')
                        : st.active ? `${styleName(k, st.style, isKo)} · ${colorName(st.color)}` : (isKo ? '없음' : 'None')}
                    </span>
                  </button>
                  {st.optional && (st.active ? (
                    <button type="button" className={s.slotRemove} aria-label={isKo ? `${label(k)} 빼기` : `Remove ${label(k)}`} onClick={() => toggleSlot(k, false)}>
                      <X size={14} />
                    </button>
                  ) : (
                    <button type="button" className={s.slotAdd} onClick={() => toggleSlot(k, true)}>
                      <Plus size={12} /> {isKo ? '추가' : 'Add'}
                    </button>
                  ))}
                </li>
              );
            })}
          </ul>
        </section>

        {/* 추천 조합 */}
        <section className={`${ui.card} ${s.card} ${s.looks}`} aria-labelledby="cc-looks">
          <h2 id="cc-looks" className={`${ui.cardTitle} ${s.cardTitle}`}>{isKo ? '어울리는 조합 추천' : 'Matching outfits'}</h2>
          <p className={s.lookBase}>
            {isKo
              ? <><b>{label(selected)} · {colorName(cur.color)}</b> 색은 그대로 두고 나머지를 맞춘 조합입니다. 누르면 바로 입혀 봅니다.</>
              : <>These keep your <b>{label(selected).toLowerCase()} · {colorName(cur.color)}</b> and match the rest. Tap one to try it on.</>}
            {seasonInfo && (isKo ? ` 상의·아우터·모자는 ${seasonInfo.ko} 색으로 골랐습니다.` : ` Tops, outer layers and hats use ${seasonInfo.en} colors.`)}
          </p>
          {LOOKS.map((l) => {
            const list = suggestions.filter((x) => x.look === l.key);
            if (!list.length) return null;
            return (
              <div key={l.key} className={s.lookRow} role="group" aria-label={isKo ? l.ko : l.en}>
                <p><span aria-hidden="true">{l.emoji}</span> <b>{isKo ? l.ko : l.en}</b> <span>{isKo ? l.descKo : l.descEn}</span></p>
                <div className={s.lookCards}>
                  {list.map((x) => {
                    const items = SLOT_ORDER.filter((k) => x.slots[k].active);
                    const on = items.every((k) => x.slots[k].color === slots[k].color);
                    return (
                      <button
                        key={items.map((k) => x.slots[k].color).join()}
                        type="button"
                        className={`${s.lookCard} ${on ? s.lookCardOn : ''}`}
                        aria-pressed={on}
                        aria-label={items.map((k) => `${label(k)} ${colorName(x.slots[k].color)}`).join(', ')}
                        title={items.map((k) => `${label(k)} ${colorName(x.slots[k].color)}`).join('\n')}
                        onClick={() => { if (!on) update(x.slots); }}
                      >
                        {items.map((k) => <span key={k} className={s[`bar_${k}`]} style={{ background: x.slots[k].color }} />)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* 팔레트 */}
        <section className={`${ui.card} ${s.card} ${s.palette}`} aria-labelledby="cc-palette">
          <h2 id="cc-palette" className={`${ui.cardTitle} ${s.cardTitle}`}>
            {isKo ? `${label(selected)} 모양·색` : `${label(selected)} style & color`}
            <span className={s.curColor}>
              <span className={s.curDot} style={{ background: cur.color }} />
              {colorName(cur.color)} · {cur.color}
            </span>
          </h2>
          <div className={`${ui.chips} ${s.styleRow}`} role="group" aria-label={isKo ? '모양' : 'Style'}>
            {STYLES[selected].map((st) => (
              <button
                key={st.key}
                type="button"
                className={`${ui.chip} ${ui.pill} ${cur.style === st.key ? ui.chipActive : ''}`}
                aria-pressed={cur.style === st.key}
                onClick={() => pickStyle(st.key)}
              >
                {isKo ? st.ko : st.en}
              </button>
            ))}
          </div>
          <p className={s.swGroupName}>{isKo ? '퍼스널 컬러 팔레트' : 'Personal color palette'}</p>
          <div className={`${ui.segmented} ${s.tabs}`} role="group" aria-label={isKo ? '퍼스널 컬러' : 'Personal color'}>
            {SEASON_TABS.map((k) => (
              <button
                key={k}
                type="button"
                className={`${ui.segment} ${season === k ? ui.segmentActive : ''}`}
                aria-pressed={season === k}
                onClick={() => setSeason(k)}
              >
                {k === 'all' ? (isKo ? '기본 팔레트' : 'Basics') : isKo ? SEASONS[k].ko : SEASONS[k].en}
              </button>
            ))}
          </div>
          {seasonInfo && <p className={`${ui.notice} ${ui.violet} ${s.seasonNote}`}>{isKo ? seasonInfo.noteKo : seasonInfo.noteEn}</p>}
          {swatchGroups.map((g) => (
            <div key={g.en} className={s.swGroup}>
              {!seasonInfo && <p className={s.swGroupName}>{isKo ? g.ko : g.en}</p>}
              <div className={s.swGrid}>
                {g.colors.map((c) => {
                  const on = cur.color.toUpperCase() === c.hex.toUpperCase();
                  return (
                    <button
                      key={c.hex + c.en}
                      type="button"
                      className={`${s.swatch} ${on ? s.swatchOn : ''}`}
                      style={{ background: c.hex }}
                      title={`${isKo ? c.ko : c.en} ${c.hex}`}
                      aria-label={`${isKo ? c.ko : c.en} ${c.hex}`}
                      aria-pressed={on}
                      onClick={() => pickColor(c.hex)}
                    >
                      {on && <Check size={14} className={s.swCheck} style={{ color: lightness(c.hex) > 65 ? '#1E1B2E' : '#FFFFFF' }} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <label className={`${ui.button} ${ui.secondary} ${ui.sm} ${s.customBtn}`}>
            <Plus size={12} /> {isKo ? '커스텀 색상' : 'Custom color'}
            <input
              type="color"
              className={s.hiddenInput}
              value={cur.color.toLowerCase()}
              onChange={(e) => pickCustom(e.target.value)}
            />
          </label>
        </section>

        {/* 조합 점검 */}
        <section className={`${ui.card} ${s.card} ${s.harmony}`} aria-labelledby="cc-harmony" aria-live="polite">
          <h2 id="cc-harmony" className={`${ui.cardTitle} ${s.cardTitle}`}>{isKo ? '조합 점검' : 'Harmony check'}</h2>
          <p className={`${s.verdict} ${s[`v_${harmony.verdict}`]}`}>{isKo ? harmony.ko : harmony.en}</p>
          <ul className={s.checks}>
            {harmony.checks.map((c) => (
              <li key={c.id} className={s[`c_${c.level}`]}>
                {c.level === 'good' ? <Check size={15} /> : c.level === 'ok' ? <Info size={15} /> : <AlertTriangle size={15} />}
                <span>{isKo ? c.ko : c.en}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className={s.saveRow}>
        <button type="button" className={`${ui.button} ${ui.primary} ${ui.lg} ${ui.block}`} onClick={handleSave} disabled={saving}>
          <Download size={18} />
          {saving ? (isKo ? '이미지 만드는 중…' : 'Creating image…') : (isKo ? '코디 이미지 저장 (PNG)' : 'Save outfit image (PNG)')}
        </button>
        <button type="button" className={`${ui.button} ${ui.secondary} ${ui.lg} ${ui.block}`} onClick={copyLink}>
          <Link2 size={18} /> {isKo ? '코디 링크 복사' : 'Copy outfit link'}
        </button>
        <p role="status">{copied === packed ? (isKo ? '코디 링크를 복사했어요. 열면 이 코디가 그대로 보입니다.' : 'Link copied. Opening it shows this exact outfit.') : (isKo ? '지금 코디는 이 브라우저에 자동으로 저장되어 다음에 이어서 볼 수 있습니다.' : 'Your outfit is kept in this browser, so you can pick up where you left off.')}</p>
        </div>
      </div>

      <ShareBar
        title={isKo ? '코디 색상 추천' : 'Outfit Color Coordinator'}
        description={isKo ? '가진 옷 색에 어울리는 조합을 추천받고 입체 마네킹에 입혀 보는 무료 도구' : 'Get matching outfit colors and try them on a 3D mannequin — free.'}
      />
      <RelatedTools toolId="utilities/lifestyle/color-coordinator" />
      {seo}
    </div>
  );
}
