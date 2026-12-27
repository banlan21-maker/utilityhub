import { ImageResponse } from 'next/og';
import BrandLogo from './components/BrandLogo';

// 브라우저 탭 아이콘 (구글 검색 결과 아이콘 권장: 48px 의 배수)
export const size = { width: 96, height: 96 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(<BrandLogo size={size.width} />, { ...size });
}
