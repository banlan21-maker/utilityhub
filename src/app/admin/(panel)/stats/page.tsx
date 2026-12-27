import Link from 'next/link';
import { visitDaily, visitRowsExcept, visitTop, type TopRow } from '@/lib/admin/data';
import { aggDaily, aggTop, type VisitDim } from '@/lib/admin/visitAgg';
import { setupStatus } from '@/lib/admin/db';
import { PageHead, SetupGuide, fmt } from '../ui';
import BarChart from '../BarChart';
import { eventName, kstToday, pageName, toolName } from '../pageName';
import { toolSlug } from '@/lib/track';
import s from '../../admin.module.css';

const RANGES = [7, 30, 90] as const;
/** 도구 실사용 기록을 시작한 날 (한국 날짜) — 사용률은 이 날 이후만 비교한다 */
const USAGE_SINCE = '2026-12-10';
const COUNTRY: Record<string, string> = { KR: '한국', US: '미국', JP: '일본', CN: '중국', VN: '베트남', IN: '인도', GB: '영국', CA: '캐나다', DE: '독일', AU: '호주', PH: '필리핀', SG: '싱가포르', TW: '대만', '?': '알 수 없음' };

/** 봇으로 의심되지만 확인되지 않은 나라 — 기본 화면에서는 빼지 않고, 뺀 숫자를 따로 볼 수 있게만 한다 */
const SUSPECT = ['CN', 'SG'] as const;

/** 나라를 뺀 통계. 기록을 한 번만 읽어 화면에 필요한 표를 모두 만든다 */
async function filteredStats(days: number, usageDays: number) {
  const res = await visitRowsExcept(days, SUSPECT);
  if (!res.ok) return { error: res, truncated: false };
  const { rows, truncated } = res.data;
  const since = Date.now() - usageDays * 86400_000;
  const usageRows = rows.filter((r) => Date.parse(r.created_at) >= since);
  const top = (dim: VisitDim, lim: number, from = rows) => ({ ok: true as const, data: aggTop(from, dim, lim) });
  return {
    truncated,
    data: [
      { ok: true as const, data: aggDaily(rows) },
      top('path', 30), top('referrer', 15), top('country', 12), top('device', 5), top('locale', 5), top('event', 20),
      top('path', 500, usageRows), top('event', 500, usageRows),
    ] as const,
  };
}

export default async function Stats({ searchParams }: { searchParams: Promise<{ d?: string; x?: string }> }) {
  const params = await searchParams;
  const d = Number(params.d);
  const exclude = params.x === 'cnsg';
  const days = (RANGES as readonly number[]).includes(d) ? d : 30;
  // 사용률의 분모(방문자)와 분자(사용)가 같은 기간이 되게, 기록 시작 전 날짜는 빼고 센다
  const sinceDays = Math.floor((Date.parse(kstToday()) - Date.parse(USAGE_SINCE)) / 86400_000) + 1;
  const usageDays = Math.max(1, Math.min(days, sinceDays));
  const filtered = exclude ? await filteredStats(days, usageDays) : null;
  if (filtered?.error) {
    return (
      <>
        <PageHead title="방문 통계" sub="중국·싱가포르를 뺀 기록을 읽지 못했습니다." />
        <p className={s.errorText}>{filtered.error.error}</p>
        <Link href={`/admin/stats?d=${days}`} className={s.btn}>전체 보기로 돌아가기</Link>
      </>
    );
  }
  const [daily, pages, refs, countries, devices, locales, events, allPages, usageEvents] = filtered?.data ?? await Promise.all([
    visitDaily(days),
    visitTop(days, 'path', 30),
    visitTop(days, 'referrer', 15),
    visitTop(days, 'country', 12),
    visitTop(days, 'device', 5),
    visitTop(days, 'locale', 5),
    visitTop(days, 'event', 20),
    visitTop(usageDays, 'path', 500),
    visitTop(usageDays, 'event', 500),
  ]);

  if (!daily.ok) {
    return (
      <>
        <PageHead title="방문 통계" />
        <SetupGuide need={[...(!setupStatus().serviceKey ? ['key' as const] : []), 'sql']} />
      </>
    );
  }

  const rows = daily.data;
  const views = rows.reduce((a, r) => a + r.views, 0);
  const visitors = rows.reduce((a, r) => a + r.visitors, 0);
  const deviceTotal = devices.ok ? devices.data.reduce((a, r) => a + r.views, 0) : 0;
  const mobile = devices.ok ? devices.data.find((r) => r.key === 'mobile')?.views ?? 0 : 0;
  const en = locales.ok ? locales.data.find((r) => r.key === 'en')?.views ?? 0 : 0;
  const localeTotal = locales.ok ? locales.data.reduce((a, r) => a + r.views, 0) : 0;

  return (
    <>
      <PageHead title="방문 통계" sub="사이트 자체 기록 — 봇 제외, IP·쿠키 저장 없음. 방문자 수는 날마다 따로 세어 더한 값입니다." />
      <div className={s.tabs}>
        {RANGES.map((r) => (
          <Link key={r} href={`/admin/stats?d=${r}${exclude ? '&x=cnsg' : ''}`} className={`${s.tab} ${r === days ? s.tabOn : ''}`}>최근 {r}일</Link>
        ))}
      </div>
      <div className={s.tabs}>
        <Link href={`/admin/stats?d=${days}`} className={`${s.tab} ${exclude ? '' : s.tabOn}`}>모든 나라</Link>
        <Link href={`/admin/stats?d=${days}&x=cnsg`} className={`${s.tab} ${exclude ? s.tabOn : ''}`}>중국·싱가포르 제외</Link>
      </div>
      {exclude && (
        <p className={s.cardNote} style={{ marginBottom: '1rem' }}>
          봇으로 의심되는 두 나라를 뺀 숫자입니다. 봇인지는 확인되지 않았고 실제 방문자도 함께 빠집니다.
          {filtered?.truncated && ' 기록이 많아 오래된 일부는 들어 있지 않습니다.'}
        </p>
      )}

      <div className={`${s.grid} ${s.cols4}`} style={{ marginBottom: '1rem' }}>
        <Tile label="페이지 조회" value={fmt(views)} sub={`하루 평균 ${fmt(Math.round(views / days))}`} />
        <Tile label="방문자(일별 합)" value={fmt(visitors)} sub={`방문당 ${visitors ? (views / visitors).toFixed(1) : '–'}페이지`} />
        <Tile label="모바일 비율" value={deviceTotal ? `${Math.round((mobile / deviceTotal) * 100)}%` : '–'} sub={`데스크톱 ${deviceTotal ? Math.round(((deviceTotal - mobile) / deviceTotal) * 100) : '–'}%`} />
        <Tile label="영문 페이지 비율" value={localeTotal ? `${Math.round((en / localeTotal) * 100)}%` : '–'} sub={`한국어 ${localeTotal ? fmt(localeTotal - en) : '–'} · 영어 ${fmt(en)}`} />
      </div>

      <section className={s.card} style={{ marginBottom: '1rem' }}>
        <div className={s.cardHead}><h2 className={s.cardTitle}>일별 방문자</h2><span className={s.cardNote}>막대에 마우스를 올리면 조회 수</span></div>
        {rows.length ? (
          <BarChart title="일별 방문자" data={rows.map((r) => ({ label: r.day.slice(5), value: r.visitors, note: `조회 ${fmt(r.views)}` }))} unit="명" />
        ) : <p className={s.empty}>이 기간에는 기록이 없습니다. 방문 기록은 설정을 마친 뒤부터 쌓입니다.</p>}
      </section>

      <div className={`${s.grid} ${s.cols2}`}>
        <TopTable title="많이 본 페이지" res={pages} label={pageName} />
        <div className={s.stack}>
          <TopTable title="유입 경로 (외부 사이트)" res={refs} label={(k) => (k === '(direct)' ? '직접 방문·앱·북마크' : k)} />
          <TopTable title="국가" res={countries} label={(k) => `${COUNTRY[k] ?? k} (${k})`} />
          <TopTable title="버튼 이벤트" res={events} label={eventName} empty="아직 이벤트가 없습니다 (입력·복사·다운로드 등)." />
        </div>
      </div>

      <ToolUsage pages={allPages.ok ? allPages.data : []} events={usageEvents.ok ? usageEvents.data : []} days={usageDays} />
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className={`${s.card} ${s.stat}`}>
      <span className={s.statLabel}>{label}</span>
      <span className={s.statValue}>{value}</span>
      <span className={s.statSub}>{sub}</span>
    </div>
  );
}

function TopTable({ title, res, label, empty = '기록이 없습니다.' }: {
  title: string;
  res: { ok: true; data: TopRow[] } | { ok: false; error: string };
  label: (k: string) => string;
  empty?: string;
}) {
  const rows = res.ok ? res.data : [];
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <section className={s.card}>
      <div className={s.cardHead}><h2 className={s.cardTitle}>{title}</h2></div>
      {rows.length ? (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>항목</th><th className={s.num}>조회</th><th className={s.num}>방문자</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className={s.barCell}>
                    <span className={s.barFill} style={{ width: `${(r.views / max) * 100}%` }} />
                    <span className={s.barText} title={r.key}>{label(r.key)}</span>
                  </td>
                  <td className={s.num}>{fmt(r.views)}</td>
                  <td className={s.num}>{fmt(r.visitors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className={s.empty}>{empty}</p>}
    </section>
  );
}

const USE_ACTIONS = ['copy', 'download', 'share'] as const;

/**
 * 도구별 실제 사용 — 방문자 중 도구에서 입력·버튼·파일 올리기를 한 사람의 비율.
 * 방문자는 ko·en 페이지를 더한 값, 사용·복사 등은 "그 동작을 한 방문"의 방문자 수.
 */
function ToolUsage({ pages, events, days }: { pages: TopRow[]; events: TopRow[]; days: number }) {
  const rows = new Map<string, { visitors: number; use: number; copy: number; download: number; share: number }>();
  const row = (slug: string) => {
    let r = rows.get(slug);
    if (!r) rows.set(slug, (r = { visitors: 0, use: 0, copy: 0, download: 0, share: 0 }));
    return r;
  };
  for (const p of pages) {
    const slug = toolSlug(p.key);
    if (slug) row(slug).visitors += p.visitors;
  }
  for (const e of events) {
    const [slug, action] = e.key.split(':');
    if (action === 'use' || (USE_ACTIONS as readonly string[]).includes(action)) {
      row(slug)[action as 'use' | (typeof USE_ACTIONS)[number]] += e.visitors;
    }
  }
  const list = [...rows.entries()].filter(([, r]) => r.visitors > 0).sort((a, b) => b[1].visitors - a[1].visitors || b[1].use - a[1].use).slice(0, 40);
  const anyUse = events.some((e) => e.key.endsWith(':use'));

  return (
    <section className={s.card} style={{ marginTop: '1rem' }}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>도구별 실제 사용</h2>
        <span className={s.cardNote}>최근 {days}일 · 사용 = 도구에서 값을 넣거나 버튼·파일을 쓴 방문자 · 기록은 {USAGE_SINCE}부터라 그 전 날짜는 빼고 비교</span>
      </div>
      {list.length && anyUse ? (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>도구</th><th className={s.num}>방문자</th><th className={s.num}>사용</th><th className={s.num}>사용률</th>
                <th className={s.num}>복사</th><th className={s.num}>다운로드</th><th className={s.num}>공유</th>
              </tr>
            </thead>
            <tbody>
              {list.map(([slug, r]) => (
                <tr key={slug}>
                  <td>{toolName(slug)}</td>
                  <td className={s.num}>{fmt(r.visitors)}</td>
                  <td className={s.num}>{fmt(r.use)}</td>
                  <td className={s.num}>{r.visitors ? `${Math.min(100, Math.round((r.use / r.visitors) * 100))}%` : '–'}</td>
                  <td className={s.num}>{r.copy ? fmt(r.copy) : '–'}</td>
                  <td className={s.num}>{r.download ? fmt(r.download) : '–'}</td>
                  <td className={s.num}>{r.share ? fmt(r.share) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className={s.empty}>아직 사용 기록이 없습니다. 도구에서 값을 넣거나 복사·다운로드하면 여기에 쌓입니다.</p>}
    </section>
  );
}
