// 광고·후원 설정 — 이 파일 한 곳에서 켜고 끈다.

/**
 * 애드센스 광고 자리.
 * 승인 전에는 enabled=false (아무것도 그리지 않음).
 * 승인 후 애드센스에서 '디스플레이 광고 단위'를 만들어 슬롯 ID를 넣고 enabled=true.
 * 광고는 입력칸·버튼·결과 옆에 두지 않는다 — 설명글 사이와 페이지 하단에만 (SeoSection).
 */
export const ADS: { enabled: boolean; client: string; slots: { inContent: string; bottom: string } } = {
  enabled: false,
  client: 'ca-pub-9517850144901016',
  slots: {
    /** 설명글과 활용 사례 사이 */
    inContent: '',
    /** 자주 묻는 질문 아래 (페이지 하단) */
    bottom: '',
  },
};

/**
 * 후원 링크. enabled=false 이거나 주소가 비어 있으면 버튼·안내 문구를 모두 숨긴다.
 * 2026-12-27 끔: 세금 신고 방법(국세상담센터 126) 확인 전까지. 확인되면 enabled=true 한 곳만 바꾼다.
 * 켤 때 개인정보처리방침·이용약관의 최종 업데이트 날짜(messages PrivacyPolicy.date · TermsOfService.date)도 그날로 고친다.
 * 계좌번호·실명·개인 송금 링크는 절대 넣지 않는다.
 * 애드센스 금지 문구: '사이트 운영에 도움이 필요합니다', '도와주세요' 류. 후원 버튼은 광고와 떨어뜨린다.
 * 켜는 법: 아래 url 에 후원 페이지 주소를 넣고 enabled=true → 하단 메뉴·/support 버튼·사이트맵이 함께 켜진다.
 * 서비스 이름은 버튼과 개인정보처리방침에 그대로 나온다.
 */
interface SupportLink { nameKo: string; nameEn: string; url: string }
export const SUPPORT: { enabled: boolean; global: SupportLink; domestic: SupportLink; showInTools: boolean } = {
  /** 후원 기능 전체 스위치 */
  enabled: false,
  /** 해외 카드 결제 — 예: https://buymeacoffee.com/아이디 (Gumroad 로 바꾸면 https://아이디.gumroad.com/coffee, 이름도 같이) */
  global: { nameKo: 'Buy Me a Coffee', nameEn: 'Buy Me a Coffee', url: 'https://buymeacoffee.com/utilityhub_21' },
  /** 국내 — 크티(CTEE) 후원 페이지 주소 (다른 플랫폼으로 바꾸면 이름도 같이). 2026-12-27 조사: 카카오페이 송금은 실명 노출, 토스아이디는 종료 */
  domestic: { nameKo: '크티', nameEn: 'CTEE', url: '' },
  /** 각 도구의 공유 버튼 아래에 작은 후원 안내 한 줄 (링크가 하나라도 있을 때만) */
  showInTools: true,
};

export const hasSupportLinks = () => SUPPORT.enabled && Boolean(SUPPORT.global.url || SUPPORT.domestic.url);

/** 주소가 들어 있는 후원 서비스 (개인정보처리방침 표시용) */
export const activeSupport = (): SupportLink[] => SUPPORT.enabled ? [SUPPORT.domestic, SUPPORT.global].filter((x) => x.url) : [];
