// 사이트 로고(U + 너트) — 메뉴·소개·탭 아이콘이 모두 이 그림 하나를 쓴다. 로고를 바꿀 때는 여기와 src/app/favicon.ico 만 고친다.
// 색은 화면 테마와 무관한 로고 고유색. 원본(1024×1024)에서 바깥 여백만 줄였다.
export default function BrandLogo({ size, radius = 140 }: { size: number; radius?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="182 182 660 660" width={size} height={size} aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <rect x="182" y="182" width="660" height="660" rx={radius} fill="#0F172A" />
      <path d="M322 267V507A190 190 0 0 0 702 507V267" fill="none" stroke="#818CF8" strokeWidth="120" />
      <path fill="#F97316" fillRule="evenodd" d="M512 317L607 372V482L512 537L417 482V372ZM512 383A44 44 0 1 0 512 471A44 44 0 1 0 512 383Z" />
    </svg>
  );
}
