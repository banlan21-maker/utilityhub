import { isAdmin } from '@/lib/admin/auth';
import { gscReport, type GscTotals } from '@/lib/admin/gsc';

export const dynamic = 'force-dynamic';

function quote(value: string) {
  // 스프레드시트 수식으로 읽히지 않게 (앞 공백·줄바꿈·전각 기호 포함)
  const safe = /^(?:[\t\r\n]|\s*[=+@\-\uFF1D\uFF0B\uFF20\uFF0D])/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}

function line(row: GscTotals, ...labels: string[]) {
  return [...labels.map(quote), row.clicks, row.impressions, (row.ctr * 100).toFixed(2), row.position.toFixed(1)].join(',');
}

export async function GET(request: Request) {
  if (!(await isAdmin())) return new Response('관리자 로그인이 필요합니다.', { status: 401 });

  const type = new URL(request.url).searchParams.get('type');
  if (type !== 'queries' && type !== 'pages' && type !== 'page-queries') {
    return new Response('잘못된 CSV 유형입니다.', { status: 400 });
  }

  const result = await gscReport();
  if (!result.ok) {
    const message = result.error === 'not-configured' ? 'Search Console 연결 설정이 필요합니다.' : '검색 성과를 불러오지 못했습니다.';
    return new Response(message, { status: 503 });
  }

  const { range, pages, queries, pageQueries } = result.data;
  const labels = type === 'page-queries' ? ['page', 'query'] : [type === 'pages' ? 'page' : 'query'];
  const header = [...labels, 'clicks', 'impressions', 'ctr_pct', 'position'].map(quote).join(',');
  const rows = type === 'page-queries'
    ? pageQueries.map((row) => line(row, row.page, row.query))
    : (type === 'pages' ? pages : queries).map((row) => line(row, row.key));

  return new Response('\uFEFF' + [header, ...rows, ''].join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="gsc-${type}-${range.start}_${range.end}.csv"`,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
