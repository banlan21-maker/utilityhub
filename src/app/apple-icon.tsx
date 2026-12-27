import { ImageResponse } from 'next/og';
import BrandLogo from './components/BrandLogo';

// 아이폰 홈 화면 아이콘. 모서리는 iOS 가 둥글게 깎으므로 꽉 찬 사각형으로 둔다. 구글용 사이트 정보(JSON-LD)의 로고로도 쓴다.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(<BrandLogo size={size.width} radius={0} />, { ...size });
}
