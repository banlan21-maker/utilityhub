// 브라우저에서 방문·버튼 이벤트를 /api/track 으로 보낸다 (실패해도 화면에는 영향 없음)

function send(data: Record<string, string>) {
  if (typeof window === 'undefined') return;
  try {
    if (navigator.doNotTrack === '1') return;
    const body = JSON.stringify(data);
    if (navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }))) return;
    fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
  } catch { /* 무시 */ }
}

export function trackPageView(path: string) {
  let r = '';
  try {
    // 외부 유입 경로는 첫 페이지에서만 보낸다 (사이트 안 이동은 같은 referrer가 반복됨)
    if (!sessionStorage.getItem('uh_ref')) {
      r = document.referrer;
      sessionStorage.setItem('uh_ref', '1');
    }
  } catch { /* 저장소 막힘 */ }
  send({ p: path, r });
}

/** 도구 안 주요 버튼 사용 횟수 (예: trackEvent('tile:upload')) */
export function trackEvent(name: string) {
  if (typeof window === 'undefined') return;
  send({ p: window.location.pathname, e: name });
}

/**
 * '/ko/utilities/utility/paint-calc' → 'paint-calc' (도구 페이지가 아니면 '').
 * 도구 아래 하위 페이지(예: 퀴즈 빌더의 /play 풀이 화면)는 그 도구를 쓴 것이 아니므로 제외한다.
 */
export function toolSlug(path: string): string {
  const m = path.match(/^\/(?:ko|en)\/utilities\/[^/]+\/([^/?#]+)\/?$/);
  return m ? m[1] : '';
}

export type ToolAction = 'use' | 'copy' | 'download' | 'share' | 'print';

// 페이지 조회 한 번에 같은 동작은 한 번만 보낸다 → "이 방문에서 복사까지 했는가"를 센다 (기록 양도 작게)
const seen = new Set<string>();

/** 새 페이지 조회가 시작될 때(PageViewTracker 가 주소 바뀔 때마다) 부른다 — 같은 도구에 다시 와도 다시 센다 */
export function resetToolActions() {
  seen.clear();
}

/**
 * 도구 실사용 기록 — 이벤트 이름은 '도구 주소:동작' (예: 'paint-calc:copy').
 * 복사·다운로드·인쇄는 도구를 쓴 것이므로 'use' 를 함께 남긴다. 공유는 써 보지 않고도 누를 수 있어 'use' 로 치지 않는다.
 */
export function trackToolAction(action: ToolAction) {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  const slug = toolSlug(path);
  if (!slug) return;
  for (const a of action === 'use' ? ['use'] : action === 'share' ? ['share'] : ['use', action]) {
    if (seen.has(a)) continue;
    seen.add(a);
    send({ p: path, e: `${slug}:${a}` });
  }
}

/** 화면 안 위치가 도구 영역인지 — 머리말·바닥글·공유·뒤로 가기 버튼은 사용으로 치지 않는다 */
function inTool(el: Element | null): boolean {
  return !!el && !!el.closest('main') && !el.closest('header, nav, footer, [data-track-ignore]');
}

let installed = false;

/**
 * 모든 도구에 공통으로 실사용 감지를 붙인다 (도구 코드를 하나하나 고치지 않음).
 * - 사용: 도구 영역에서 입력·선택·버튼 누름·파일 끌어 놓기
 * - 복사: navigator.clipboard.writeText·write(이미지), document.execCommand('copy') (공유 바의 링크 복사는 제외)
 * - 다운로드: download 속성이 있는 링크 클릭 (코드로 만든 a.click(), file-saver·jsPDF 의 dispatchEvent(click) 포함)
 * - 인쇄: window.print()
 * 입력한 내용·파일 이름은 보내지 않는다. 동작 종류만 보낸다.
 */
export function installToolTracking() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const onInput = (e: Event) => {
    const t = e.target as Element | null;
    if (t?.matches?.('input, select, textarea, [contenteditable="true"]') && inTool(t)) trackToolAction('use');
  };
  document.addEventListener('input', onInput, true);
  document.addEventListener('change', onInput, true);
  document.addEventListener('drop', (e) => { if (inTool(e.target as Element)) trackToolAction('use'); }, true);
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    if (!t?.closest) return;
    if (t.closest('a[download]')) return trackToolAction('download');
    const b = t.closest('button, [role="button"], [role="tab"], [role="switch"], [role="radio"], label, input[type="checkbox"], input[type="radio"]');
    if (b && inTool(b)) trackToolAction('use');
  }, true);

  try {
    const proto = HTMLAnchorElement.prototype;
    const click = proto.click;
    proto.click = function (this: HTMLAnchorElement) {
      if (this.hasAttribute('download')) trackToolAction('download');
      return click.call(this);
    };
    // file-saver·jsPDF 는 화면에 없는 링크에 dispatchEvent(new MouseEvent('click')) 로 내려받는다
    const dispatch = EventTarget.prototype.dispatchEvent;
    proto.dispatchEvent = function (this: HTMLAnchorElement, ev: Event) {
      if (ev?.type === 'click' && this.hasAttribute('download')) trackToolAction('download');
      return dispatch.call(this, ev);
    };
  } catch { /* 무시 */ }

  try {
    const cb = navigator.clipboard;
    if (cb?.writeText) {
      const write = cb.writeText.bind(cb);
      cb.writeText = (text: string) => {
        if (text !== window.location.href) trackToolAction('copy');
        return write(text);
      };
    }
    if (cb?.write) {
      const writeItems = cb.write.bind(cb);
      cb.write = (data: ClipboardItems) => {
        trackToolAction('copy');
        return writeItems(data);
      };
    }
  } catch { /* 무시 */ }

  try {
    // 오래된 브라우저용 복사 방식
    const exec = document.execCommand.bind(document);
    document.execCommand = (commandId: string, showUI?: boolean, value?: string) => {
      if (commandId?.toLowerCase() === 'copy') trackToolAction('copy');
      return exec(commandId, showUI, value);
    };
  } catch { /* 무시 */ }

  try {
    const print = window.print.bind(window);
    window.print = () => {
      trackToolAction('print');
      print();
    };
  } catch { /* 무시 */ }
}
