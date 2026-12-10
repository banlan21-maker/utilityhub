'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { installToolTracking, resetToolActions, trackPageView } from '@/lib/track';

/** 페이지 이동마다 한 번 조회를 기록하고, 도구 실사용(입력·복사·다운로드 등) 감지를 붙인다 (화면에는 아무것도 그리지 않음) */
export default function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    installToolTracking();
  }, []);
  useEffect(() => {
    resetToolActions();
    if (pathname) trackPageView(pathname);
  }, [pathname]);
  return null;
}
