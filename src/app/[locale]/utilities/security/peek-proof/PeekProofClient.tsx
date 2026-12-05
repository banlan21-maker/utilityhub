'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { EyeOff, Copy, RotateCcw, Eye } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import ToolHeader from '@/app/components/ToolHeader';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import s from './peek-proof.module.css';
import { ui } from '@/app/components/ui';

/*
 * 구조 (가상 거울)
 * - 맨 앞: 실제 입력을 받는 textarea (글자는 투명, 커서만 보임)
 * - 뒤: 같은 글을 그리는 표시 층 3장 — ① 전체를 흐리게 ② 커서 위·아래 줄 띠만 약하게 흐리게 ③ 커서 줄 띠만 선명하게
 *   ②·③은 clip-path 로 "화면 줄" 띠만 잘라 보여 준다. 긴 문단이 자동 줄바꿈돼도 커서가 있는 화면 줄만 선명하다.
 * - 커서가 몇 번째 화면 줄인지는 같은 모양의 숨은 측정 층에 커서 앞 글자를 넣고 표식의 위치로 잰다.
 * 모든 층은 글꼴·크기·줄간격·여백·줄바꿈·스크롤 여백(scrollbar-gutter)이 같아야 한다 (.layer). 굵기도 바꾸지 않는다.
 */

const STRENGTH_MIN = 2;
const STRENGTH_MAX = 12;
const STRENGTH_DEFAULT = 6;
const FONT_MIN = 14;
const FONT_MAX = 28;
const FONT_DEFAULT = 16;
const LINE_HEIGHT = 1.8;
const PANIC_BLUR = 12;
const CLEAR_SECONDS = 30;
/** 입력이 없으면 자동 가리기 (초). 0 = 끔 */
const IDLE_CHOICES = [0, 30, 60, 180, 300] as const;

type ModalKind = null | 'copy' | 'reset';

/** 표시 층에 넣을 글: 마지막이 줄바꿈이면 textarea 처럼 빈 줄 하나가 생기도록 */
const displayText = (t: string) => (t.endsWith('\n') || t === '' ? `${t}​` : t);

export default function PeekProofClient({ seo }: { seo?: React.ReactNode }) {
  const t = useTranslations('PeekProof');

  const [text, setText] = useState('');
  const [activeLine, setActiveLine] = useState(0);
  /** 커서가 있는 화면 줄 (자동 줄바꿈 포함, 0부터) */
  const [caretRow, setCaretRow] = useState(0);
  const [box, setBox] = useState({ scrollTop: 0, padTop: 32, height: 0 });
  const [strength, setStrength] = useState(STRENGTH_DEFAULT);
  const [fontSize, setFontSize] = useState(FONT_DEFAULT);
  const [showAdjacent, setShowAdjacent] = useState(true);
  const [autoPanicLeave, setAutoPanicLeave] = useState(true);
  const [idleSec, setIdleSec] = useState<number>(0);
  const [panic, setPanic] = useState(false);
  const [autoClear, setAutoClear] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const isComposingRef = useRef(false);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingClear = useRef(false);

  const lineH = fontSize * LINE_HEIGHT;

  /** 표시 층들의 스크롤을 입력 층에 맞춘다 */
  const syncLayers = useCallback((top: number) => {
    mirrorRef.current?.querySelectorAll<HTMLElement>('[data-layer]').forEach(el => { el.scrollTop = top; });
  }, []);

  // ── 커서 위치 → 논리 줄(엔터 기준)·화면 줄(자동 줄바꿈 포함) ─────
  const measure = useCallback(() => {
    const ta = textareaRef.current;
    const m = measureRef.current;
    if (!ta || !m) return;
    const pos = ta.selectionStart ?? 0;
    const before = ta.value.slice(0, pos);
    let count = 0;
    for (let i = 0; i < before.length; i++) if (before[i] === '\n') count++;
    setActiveLine(count);

    const cs = getComputedStyle(ta);
    const padTop = parseFloat(cs.paddingTop) || 0;
    m.textContent = before;
    const marker = document.createElement('span');
    marker.textContent = '​';
    m.appendChild(marker);
    const row = Math.max(0, Math.round((marker.offsetTop - padTop) / (parseFloat(cs.lineHeight) || lineH)));
    setCaretRow(row);
    setBox({ scrollTop: ta.scrollTop, padTop, height: ta.clientHeight });
    syncLayers(ta.scrollTop);
  }, [lineH, syncLayers]);

  const syncCaret = useCallback(() => {
    if (isComposingRef.current) return; // IME 조합 중에는 갱신 보류
    measure();
  }, [measure]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (!isComposingRef.current) requestAnimationFrame(syncCaret);
  };
  const handleCompositionEnd = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    isComposingRef.current = false;
    setText((e.target as HTMLTextAreaElement).value);
    requestAnimationFrame(syncCaret);
  };

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    syncLayers(ta.scrollTop);
    setBox(b => ({ ...b, scrollTop: ta.scrollTop }));
  };

  // 글자 크기·폭이 바뀌면 줄바꿈 위치가 달라지므로 다시 잰다
  useLayoutEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    ro.observe(ta);
    return () => ro.disconnect();
  }, [measure]);
  useEffect(() => {
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [fontSize, measure]);

  // ── 알림 ─────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // ── 클립보드 비우기 ───────────────────────────────────────────
  // 다른 창에 가 있으면 브라우저가 클립보드 쓰기를 막는다 → 돌아왔을 때 다시 시도
  const tryClearClipboard = useCallback(() => {
    if (!document.hasFocus()) {
      pendingClear.current = true;
      showToast(t('clipboard_clear_pending'));
      return;
    }
    navigator.clipboard
      ?.writeText('')
      .then(() => { pendingClear.current = false; showToast(t('clipboard_cleared_toast')); })
      .catch(() => {
        if (!document.hasFocus()) { pendingClear.current = true; showToast(t('clipboard_clear_pending')); }
        else { pendingClear.current = false; showToast(t('clipboard_clear_failed')); }
      });
  }, [showToast, t]);

  const cancelCountdown = useCallback(() => {
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current);
      countdownTimer.current = null;
    }
    setCountdown(null);
  }, []);

  const startCountdown = useCallback(() => {
    cancelCountdown();
    pendingClear.current = false;
    setCountdown(CLEAR_SECONDS);
    let left = CLEAR_SECONDS;
    countdownTimer.current = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        if (countdownTimer.current) clearInterval(countdownTimer.current);
        countdownTimer.current = null;
        setCountdown(null);
        tryClearClipboard();
        return;
      }
      setCountdown(left);
    }, 1000);
  }, [cancelCountdown, tryClearClipboard]);

  // ── 복사·초기화 ───────────────────────────────────────────────
  const doCopy = useCallback(async () => {
    setModal(null);
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('copy_done'));
      if (autoClear) startCountdown();
    } catch {
      showToast(t('copy_failed'));
    }
  }, [text, autoClear, startCountdown, showToast, t]);

  const doReset = useCallback(() => {
    setModal(null);
    setText('');
    setActiveLine(0);
    setCaretRow(0);
    cancelCountdown();
    showToast(t('reset_done'));
    textareaRef.current?.focus();
  }, [cancelCountdown, showToast, t]);

  // ── ESC: 조합 중 무시 → 창 닫기 → 패닉 켜고 끄기 ───────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isComposingRef.current) return;
      e.preventDefault();
      if (modal !== null) { setModal(null); return; }
      setPanic(p => !p);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal]);

  // ── 탭을 숨기거나 창을 벗어나면 자동 가리기, 돌아오면 미뤄 둔 클립보드 비우기 ──
  useEffect(() => {
    const leave = () => { if (autoPanicLeave) setPanic(true); };
    const onVis = () => {
      if (document.hidden) leave();
      else if (pendingClear.current) tryClearClipboard();
    };
    const onFocus = () => { if (pendingClear.current) tryClearClipboard(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', leave);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', onFocus);
    };
  }, [autoPanicLeave, tryClearClipboard]);

  // ── 일정 시간 입력이 없으면 자동 가리기 ─────────────────────────
  useEffect(() => {
    if (!idleSec || panic) return;
    let timer = setTimeout(() => setPanic(true), idleSec * 1000);
    const reset = () => { clearTimeout(timer); timer = setTimeout(() => setPanic(true), idleSec * 1000); };
    const events = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'] as const;
    for (const ev of events) window.addEventListener(ev, reset, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const ev of events) window.removeEventListener(ev, reset);
    };
  }, [idleSec, panic]);

  // ── 글이 있을 때 페이지를 떠나려 하면 확인 (저장은 하지 않는다) ──
  useEffect(() => {
    if (!text) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [text]);

  // 층이 새로 나타날 때(패닉 해제 등)도 입력 층과 같은 스크롤 위치로
  useLayoutEffect(() => {
    if (textareaRef.current) syncLayers(textareaRef.current.scrollTop);
  });

  useEffect(() => () => {
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // ── 띠 위치 (표시 층 기준 px) ────────────────────────────────
  const band = (firstRow: number, rows: number): React.CSSProperties => {
    const top = box.padTop + firstRow * lineH - box.scrollTop;
    const bottom = top + rows * lineH;
    return { clipPath: `inset(${Math.max(0, top)}px 0 calc(100% - ${Math.max(0, bottom)}px) 0)` };
  };
  const fontStyle: React.CSSProperties = { fontSize: `${fontSize}px`, lineHeight: LINE_HEIGHT };
  const shown = displayText(text);


  return (
    <div className={s.container}>
      <NavigationActions />

      <ToolHeader icon={<EyeOff />} title={t('title')} subtitle={t('subtitle')} />

      <div className={s.layout}>
        {/* ── 설정 (왼쪽) ── */}
        <aside className={`${ui.card} ${s.settings}`}>
          <h2 className={`${ui.cardTitle} ${s.tight}`}>{t('settings_title')}</h2>

          <div className={ui.field}>
            <label className={`${ui.label} ${s.field_label}`} htmlFor="pp-strength">
              <span>{t('strength_label')}</span>
              <span className={s.field_value}>{strength}px</span>
            </label>
            <input id="pp-strength" className={s.slider} type="range" min={STRENGTH_MIN} max={STRENGTH_MAX} value={strength}
              onChange={e => setStrength(Number(e.target.value))} />
            <span className={ui.hint}>{t('strength_hint')}</span>
          </div>

          <div className={ui.field}>
            <label className={`${ui.label} ${s.field_label}`} htmlFor="pp-font">
              <span>{t('fontsize_label')}</span>
              <span className={s.field_value}>{fontSize}px</span>
            </label>
            <input id="pp-font" className={s.slider} type="range" min={FONT_MIN} max={FONT_MAX} value={fontSize}
              onChange={e => setFontSize(Number(e.target.value))} />
          </div>

          <div className={s.zone_box}>
            <p className={s.zone_box_title}>{t('active_zone_title')}</p>
            <div className={s.zone_row}><span className={`${s.zone_dot} ${s.zone_dot_focus}`} />{t('active_zone_focus')}</div>
            <div className={s.zone_row}><span className={`${s.zone_dot} ${s.zone_dot_adjacent}`} />{t('active_zone_adjacent')}</div>
            <div className={s.zone_row}><span className={`${s.zone_dot} ${s.zone_dot_masked}`} />{t('active_zone_masked')}</div>
            <label className={s.check_row}>
              <input type="checkbox" checked={showAdjacent} onChange={e => setShowAdjacent(e.target.checked)} />
              <span>{t('show_adjacent_label')}</span>
            </label>
          </div>

          <div className={`${ui.notice} ${ui.green} ${s.stack}`}>
            <p className={s.info_box_title}>{t('esc_guide_title')}</p>
            {t('esc_guide_body')}
          </div>

          {/* 자동 가리기 */}
          <div className={s.clip_box}>
            <label className={s.clip_check_row}>
              <input type="checkbox" checked={autoPanicLeave} onChange={e => setAutoPanicLeave(e.target.checked)} aria-describedby="pp-leave-help" />
              <span className={s.clip_label}>{t('auto_panic_leave_label')}</span>
            </label>
            <p id="pp-leave-help" className={s.clip_help}>{t('auto_panic_leave_help')}</p>
            <label className={s.idle_row} htmlFor="pp-idle">
              <span className={s.clip_label}>{t('idle_label')}</span>
              <select id="pp-idle" className={`${ui.input} ${s.idle_select}`} value={idleSec} onChange={e => setIdleSec(Number(e.target.value))}>
                {IDLE_CHOICES.map(sec => (
                  <option key={sec} value={sec}>{sec === 0 ? t('idle_off') : sec < 60 ? t('idle_seconds', { n: sec }) : t('idle_minutes', { n: sec / 60 })}</option>
                ))}
              </select>
            </label>
          </div>

          <div className={`${ui.notice} ${ui.amber}`}>{t('single_line_tip')}</div>

          <div className={`${s.clip_box} ${autoClear ? s.clip_box_active : ''}`}>
            <label className={s.clip_check_row}>
              <input type="checkbox" checked={autoClear}
                onChange={e => { setAutoClear(e.target.checked); if (!e.target.checked) { cancelCountdown(); pendingClear.current = false; } }}
                aria-describedby="pp-clip-help" />
              <span className={s.clip_label}>{t('clipboard_auto_clear_label')}</span>
            </label>
            <p id="pp-clip-help" className={s.clip_help}>{t('clipboard_auto_clear_help')}</p>
          </div>

          <div className={s.actions}>
            {countdown !== null ? (
              <button className={`${ui.button} ${ui.danger} ${ui.block}`} onClick={cancelCountdown} aria-label={t('clipboard_countdown_cancel')}>
                {t('clipboard_countdown_label', { seconds: countdown })}
              </button>
            ) : (
              <button className={`${ui.button} ${ui.primary} ${ui.block}`} onClick={() => setModal('copy')} disabled={text.length === 0}>
                <Copy size={16} /> {t('copy_btn')}
              </button>
            )}
            <button className={`${ui.button} ${ui.secondary} ${ui.block}`} onClick={() => setModal('reset')} disabled={text.length === 0}>
              <RotateCcw size={16} /> {t('reset_btn')}
            </button>
          </div>

          <div className="sr-only" aria-live="polite">
            {countdown !== null && countdown % 5 === 0 ? t('clipboard_countdown_label', { seconds: countdown }) : ''}
          </div>
        </aside>

        {/* ── 에디터 (오른쪽) ── */}
        <div className={s.editor_panel}>
          <div className={s.toolbar}>
            <span className={s.line_indicator}>{t('current_line', { line: activeLine + 1 })}</span>
            <button
              className={`${ui.button} ${ui.sm} ${panic ? ui.danger : ui.secondary}`}
              onClick={() => setPanic(p => !p)}
              aria-pressed={panic}
            >
              {panic ? <Eye size={15} /> : <EyeOff size={15} />}
              {panic ? t('panic_active') : t('panic_label')}
            </button>
          </div>

          <div ref={mirrorRef} className={s.mirror}>
            {text.length === 0 && (
              <div className={s.empty_hint} style={{ fontSize: `${fontSize}px` }} aria-hidden="true">{t('empty_hint')}</div>
            )}

            {/* 표시 층 ① 전체 흐림 */}
            <div data-layer className={`${s.layer} ${s.visual} ${s.v_masked}`} style={{ ...fontStyle, filter: `blur(${panic ? PANIC_BLUR : strength}px)` }} aria-hidden="true">
              {shown}
            </div>
            {/* ② 위·아래 줄: 약하게 흐림 */}
            {!panic && showAdjacent && text.length > 0 && (
              <div data-layer className={`${s.layer} ${s.visual} ${s.v_adjacent}`}
                style={{ ...fontStyle, ...band(caretRow - 1, 3), filter: `blur(${Math.max(1, strength * 0.25)}px)` }} aria-hidden="true">
                {shown}
              </div>
            )}
            {/* ③ 커서 줄: 선명 */}
            {!panic && text.length > 0 && (
              <div data-layer className={`${s.layer} ${s.visual} ${s.v_focus}`} style={{ ...fontStyle, ...band(caretRow, 1) }} aria-hidden="true">
                {shown}
              </div>
            )}

            {/* 커서 줄을 재는 숨은 층 (표시 층과 같은 모양) */}
            <div ref={measureRef} className={`${s.layer} ${s.measure}`} style={fontStyle} aria-hidden="true" />

            {/* 입력 층 */}
            <textarea
              ref={textareaRef}
              className={`${s.layer} ${s.input}`}
              style={fontStyle}
              value={text}
              onChange={handleChange}
              onSelect={syncCaret}
              onKeyUp={syncCaret}
              onClick={syncCaret}
              onFocus={syncCaret}
              onScroll={handleScroll}
              onCompositionStart={() => { isComposingRef.current = true; }}
              onCompositionUpdate={() => { isComposingRef.current = true; }}
              onCompositionEnd={handleCompositionEnd}
              placeholder={t('placeholder')}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t('input_label')}
            />

            {panic && (
              <div className={s.panic_notice} role="status">{t('panic_notice')}</div>
            )}
          </div>
        </div>
      </div>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('tips_title')}</h2>
        <ul className={s.tips_list}>
          <li>{t('tip_1')}</li>
          <li>{t('tip_2')}</li>
          <li>{t('tip_3')}</li>
          <li>{t('tip_4')}</li>
          <li>{t('tip_single_line')}</li>
        </ul>
      </section>

      <ShareBar title={t('title')} description={t('subtitle')} />
      <RelatedTools toolId="utilities/security/peek-proof" />

      {seo}

      {modal === 'copy' && (
        <div className={s.modal_overlay} onClick={() => setModal(null)} role="dialog" aria-modal="true" aria-labelledby="pp-copy-title">
          <div className={s.modal} onClick={e => e.stopPropagation()}>
            <h3 id="pp-copy-title" className={s.modal_title}>{t('copy_confirm_title')}</h3>
            <p className={s.modal_body}>
              {t('copy_confirm_body')}
              {!autoClear && <><br /><br />{t('clipboard_security_notice')}</>}
            </p>
            <div className={s.modal_actions}>
              <button className={`${ui.button} ${ui.secondary}`} onClick={() => setModal(null)}>{t('modal_cancel')}</button>
              <button className={`${ui.button} ${ui.primary}`} onClick={doCopy}>{t('copy_confirm_ok')}</button>
            </div>
          </div>
        </div>
      )}

      {modal === 'reset' && (
        <div className={s.modal_overlay} onClick={() => setModal(null)} role="dialog" aria-modal="true" aria-labelledby="pp-reset-title">
          <div className={s.modal} onClick={e => e.stopPropagation()}>
            <h3 id="pp-reset-title" className={s.modal_title}>{t('reset_confirm_title')}</h3>
            <p className={s.modal_body}>{t('reset_confirm_body')}</p>
            <div className={s.modal_actions}>
              <button className={`${ui.button} ${ui.secondary}`} onClick={() => setModal(null)}>{t('modal_cancel')}</button>
              <button className={`${ui.button} ${ui.primary}`} onClick={doReset}>{t('reset_confirm_ok')}</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={s.toast} role="status">{toast}</div>}
    </div>
  );
}
