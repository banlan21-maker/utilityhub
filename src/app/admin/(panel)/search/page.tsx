import { GSC_LIMITS, gscReport, type GscPageQuery, type GscRow } from '@/lib/admin/gsc';
import { Delta, PageHead, RankDelta, fmt, pct } from '../ui';
import BarChart from '../BarChart';
import { pageName } from '../pageName';
import s from '../../admin.module.css';

export default async function SearchPerf({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const res = await gscReport();

  if (!res.ok) {
    return (
      <>
        <PageHead title="검색 성과" sub="Google Search Console 데이터 (28일)" />
        {res.error !== 'not-configured' && <p className={s.errorText} style={{ marginBottom: '1rem' }}>연결 오류: {res.error}</p>}
        <section className={`${s.card} ${s.setup}`}>
          <div className={s.cardHead}><h2 className={s.cardTitle}>Search Console 연결 방법 (한 번만)</h2></div>
          <ol>
            <li><a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">Google Cloud 콘솔</a>에서 새 프로젝트를 만듭니다(이름 예: utilhub-admin).</li>
            <li>상단 검색창에 <b>Google Search Console API</b>를 검색해 <b>사용</b>을 누릅니다.</li>
            <li>IAM 및 관리자 → <b>서비스 계정</b> → 서비스 계정 만들기 → 이름만 넣고 완료(역할은 주지 않아도 됩니다).</li>
            <li>만든 서비스 계정 → <b>키</b> 탭 → 키 추가 → 새 키 만들기 → <b>JSON</b> → 파일이 내려받아집니다.</li>
            <li>서비스 계정의 이메일(…@…iam.gserviceaccount.com)을 복사해 <a href="https://search.google.com/search-console/users" target="_blank" rel="noreferrer">Search Console → 설정 → 사용자 및 권한</a>에서 <b>사용자 추가</b>, 권한은 <b>제한됨</b>으로 넣습니다.</li>
            <li>Vercel → Settings → Environment Variables에 이름 <code>GSC_SERVICE_ACCOUNT</code>, 값에 JSON 파일 내용 전체를 붙여 넣고 저장한 뒤 재배포합니다. 키 파일은 채팅에 붙여 넣지 말고, 넣은 뒤에는 컴퓨터에서 지워도 됩니다.</li>
          </ol>
        </section>
      </>
    );
  }

  const r = res.data;
  const params = await searchParams;
  const page = typeof params.page === 'string' ? params.page : '';
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  const topQueries = r.queries.slice(0, 100);
  const capped = [
    r.queries.length >= GSC_LIMITS.queries && '검색어',
    r.pages.length >= GSC_LIMITS.pages && '페이지',
    r.pageQueries.length >= GSC_LIMITS.pageQueries && '페이지×검색어',
  ].filter(Boolean);
  return (
    <>
      <PageHead
        title="검색 성과"
        sub={`${r.range.start} ~ ${r.range.end} (직전 28일 ${r.range.prevStart} ~ ${r.range.prevEnd}와 비교) · ${r.site} · 6시간마다 새로 읽음`}
      />
      <div className={s.cardHead} style={{ flexWrap: 'wrap', justifyContent: 'flex-start' }}>
        <span className={s.cardNote}>CSV 다운로드</span>
        <a className={s.btn} download href="/admin/search/csv?type=queries">검색어 전체</a>
        <a className={s.btn} download href="/admin/search/csv?type=pages">페이지 전체</a>
        <a className={s.btn} download href="/admin/search/csv?type=page-queries">페이지×검색어 전체</a>
        <span className={s.cardNote}>
          구글에서 받아 오는 최대치: 검색어 {fmt(GSC_LIMITS.queries)}개 · 페이지 {fmt(GSC_LIMITS.pages)}개 · 페이지×검색어 {fmt(GSC_LIMITS.pageQueries)}행
          {capped.length > 0 && ` — ${capped.join('·')}는 최대치에 닿아 일부만 들어 있습니다`}
        </span>
      </div>
      <div className={`${s.grid} ${s.cols4}`} style={{ marginBottom: '1rem' }}>
        <Tile label="클릭" value={fmt(r.totals.clicks)} delta={<Delta cur={r.totals.clicks} prev={r.prev.clicks} />} prev={fmt(r.prev.clicks)} />
        <Tile label="노출" value={fmt(r.totals.impressions)} delta={<Delta cur={r.totals.impressions} prev={r.prev.impressions} />} prev={fmt(r.prev.impressions)} />
        <Tile label="CTR" value={pct(r.totals.ctr, 2)} delta={<Delta cur={r.totals.ctr} prev={r.prev.ctr} />} prev={pct(r.prev.ctr, 2)} />
        <Tile label="평균 순위 (숫자가 작을수록 위)" value={`${r.totals.position.toFixed(1)}위`} delta={<RankDelta cur={r.totals.position} prev={r.prev.position} />} prev={`${r.prev.position.toFixed(1)}위`} />
      </div>

      {/* 클릭과 노출은 크기가 달라 축 하나에 겹치지 않고 따로 그린다 */}
      <div className={`${s.grid} ${s.cols2}`} style={{ marginBottom: '1rem' }}>
        <section className={s.card}>
          <div className={s.cardHead}><h2 className={s.cardTitle}>일별 클릭</h2></div>
          <BarChart title="일별 클릭" data={r.daily.map((d) => ({ label: d.date.slice(5), value: d.clicks }))} height={140} />
        </section>
        <section className={s.card}>
          <div className={s.cardHead}><h2 className={s.cardTitle}>일별 노출</h2></div>
          <BarChart title="일별 노출" data={r.daily.map((d) => ({ label: d.date.slice(5), value: d.impressions }))} height={140} />
        </section>
      </div>

      <section className={s.card} style={{ marginBottom: '1rem' }}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>CTR 개선 후보</h2>
          <span className={s.cardNote}>노출 100회 이상 · CTR 1% 미만 — 제목·설명을 다듬으면 클릭이 늘 수 있는 페이지</span>
        </div>
        <Rows rows={r.lowCtr} kind="page" empty="해당하는 페이지가 없습니다." />
      </section>

      <PageQueries rows={r.pageQueries} page={page} q={q} />

      <div className={`${s.grid} ${s.cols2}`}>
        <section className={s.card}>
          <div className={s.cardHead}><h2 className={s.cardTitle}>페이지별</h2></div>
          <Rows rows={r.pages.slice(0, 40)} kind="page" />
        </section>
        <section className={s.card}>
          <div className={s.cardHead}>
            <h2 className={s.cardTitle}>검색어별</h2>
            <span className={s.cardNote}>전체 {fmt(r.queries.length)}개 중 {fmt(topQueries.length)}개 · 전체는 CSV</span>
          </div>
          <Rows rows={topQueries} kind="query" />
        </section>
      </div>
    </>
  );
}

function Tile({ label, value, delta, prev }: { label: string; value: string; delta: React.ReactNode; prev: string }) {
  return (
    <div className={`${s.card} ${s.stat}`}>
      <span className={s.statLabel}>{label}</span>
      <span className={s.statValue}>{value}</span>
      <span className={s.statSub}>{delta} 이전 {prev}</span>
    </div>
  );
}

function PageQueries({ rows, page: pageParam, q }: { rows: GscPageQuery[]; page: string; q: string }) {
  const pages = new Map<string, { count: number; impressions: number }>();
  for (const row of rows) {
    const stats = pages.get(row.page) ?? { count: 0, impressions: 0 };
    stats.count++;
    stats.impressions += row.impressions;
    pages.set(row.page, stats);
  }
  const options = [...pages].sort(([, a], [, b]) => b.impressions - a.impressions);
  // 목록에 없는 주소(오래된 북마크 등)는 고르지 않은 것으로 본다
  const page = pages.has(pageParam) ? pageParam : '';
  // 한글 자모가 풀어진(NFD) 입력도 맞도록 정규화
  const norm = (t: string) => t.normalize('NFC').toLowerCase();
  const term = norm(q);
  const matches = page || term
    ? rows.filter((row) => (!page || row.page === page) && norm(row.query).includes(term))
    : [];
  const visible = page ? matches : matches.slice(0, 300);

  return (
    <section className={s.card} style={{ marginBottom: '1rem' }}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>페이지별 검색어</h2>
        {(page || q) && <span className={s.cardNote}>
          결과 {fmt(matches.length)}행{visible.length < matches.length && ' 중 상위 300행 표시'}
        </span>}
      </div>
      <form method="get" className={s.cardHead} style={{ flexWrap: 'wrap' }}>
        <select className={s.input} style={{ flex: '2 1 16rem', minWidth: 0 }} name="page" aria-label="페이지" defaultValue={page}>
          <option value="">전체/선택 안 함</option>
          {options.map(([url, stats]) => (
            <option key={url} value={url}>{pageName(url)} (검색어 {fmt(stats.count)}개)</option>
          ))}
        </select>
        <input className={s.input} style={{ flex: '1 1 12rem', minWidth: 0 }} name="q" aria-label="검색어 포함" placeholder="검색어 포함" defaultValue={q} />
        <button className={s.btn} type="submit">보기</button>
      </form>
      {page || q
        ? <Rows rows={visible.map((row) => ({ ...row, key: row.query }))} kind="query" showPage={!page} empty="일치하는 검색어가 없습니다." />
        : <p className={s.empty}>페이지를 고르거나 검색어를 입력하세요.</p>}
    </section>
  );
}

function Rows({ rows, kind, showPage, empty = '데이터가 없습니다.' }: {
  rows: (GscRow & { page?: string })[]; kind: 'page' | 'query'; showPage?: boolean; empty?: string;
}) {
  if (!rows.length) return <p className={s.empty}>{empty}</p>;
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>{showPage && <th>페이지</th>}<th>{kind === 'page' ? '페이지' : '검색어'}</th><th className={s.num}>클릭</th><th className={s.num}>노출</th><th className={s.num}>CTR</th><th className={s.num}>순위</th></tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={JSON.stringify([x.page, x.key])}>
              {showPage && <td>{x.page && <a href={x.page} target="_blank" rel="noreferrer" title={x.page}>{pageName(x.page)}</a>}</td>}
              <td>
                {kind === 'page'
                  ? <a href={x.key} target="_blank" rel="noreferrer" title={x.key}>{pageName(x.key)}</a>
                  : x.key}
              </td>
              <td className={s.num}>{fmt(x.clicks)}</td>
              <td className={s.num}>{fmt(x.impressions)}</td>
              <td className={s.num}>{pct(x.ctr)}</td>
              <td className={s.num}>{x.position.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
