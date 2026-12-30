// 코디 색상 추천 SEO 본문 — 화면(SeoSection)과 구조화 데이터(page.tsx)가 같은 내용을 쓴다
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO_KO: SeoContent = {
  title: '코디 색상 추천 — 어울리는 옷 색 조합을 입체 마네킹으로 보는 무료 도구',
  description:
    '코디 색상 추천은 가진 옷 한 벌의 색을 고르면 나머지 옷에 어울리는 색을 최대 12가지 조합으로 추천하고, 좌우로 돌려 볼 수 있는 입체 마네킹에 바로 입혀 주는 무료 도구입니다. 추천은 세 갈래입니다. 데일리는 기본색으로 무난하게, 포인트는 신발이나 모자 한 곳에만 색을 준 조합, 소프트는 비슷한 색으로 이어지는 톤온톤입니다. 모자·아우터·상의·하의·신발 다섯 아이템을 다루고, 옷 모양은 반팔 티·셔츠·원피스·와이드 팬츠·미디 스커트·롱코트·가디건·로퍼·앵클부츠 등 19가지입니다. 색은 화이트·차콜 같은 무채색, 베이지·카멜 같은 어스 톤, 네이비와 데님, 버건디·머스터드 같은 포인트 색까지 25가지를 준비했고 원하는 색을 직접 넣을 수도 있습니다. 퍼스널 컬러 탭에서 봄 웜·여름 쿨·가을 웜·겨울 쿨을 고르면 얼굴에 가까운 상의·아우터·모자를 그 계절 색으로 추천합니다. 조합 점검은 색 수, 포인트 색 사이의 관계, 상·하의 밝기 차이, 웜·쿨 섞임을 따져 어디를 바꾸면 좋은지 알려 줍니다. 완성한 코디는 색 이름과 색상 코드가 적힌 이미지로 저장하거나 링크로 보낼 수 있고, 하던 코디는 브라우저에 남아 다음에 이어서 볼 수 있습니다. 사진이나 개인 정보는 받지 않습니다.',
  useCases: [
    { icon: '🛍️', title: '사기 전에 입혀 보기', desc: '머스터드 니트를 살지 고민될 때 가진 연청 데님·차콜 코트와 함께 마네킹에 입혀 보고, 다른 색 신발로 바꿔도 어울리는지 추천 조합에서 확인한 뒤 결정할 수 있습니다.' },
    { icon: '🌸', title: '퍼스널 컬러 활용', desc: '진단에서 여름 쿨이 나왔다면 여름 팔레트로 상의·아우터를 고르고, 팔레트 밖 색은 하의나 신발로 내리면 얼굴은 화사하게 유지하면서 좋아하는 색도 입을 수 있습니다.' },
    { icon: '💼', title: '면접·출근 코디', desc: '네이비 재킷을 선택하면 데일리 추천에 화이트·아이보리·라이트그레이 상의처럼 단정한 조합이 나옵니다. 상·하의 밝기 차이로 인상이 또렷한지도 숫자로 확인합니다.' },
    { icon: '📸', title: '친구에게 물어보기', desc: '코디 링크를 보내면 받은 사람 화면에도 같은 옷과 색이 그대로 나타납니다. 1080×1350 이미지로 저장하면 색 이름과 색상 코드가 함께 들어가 쇼핑 메모나 인스타그램 게시물로 쓸 수 있습니다.' },
  ],
  steps: [
    { step: '아이템을 고르고 모양·색 입히기', desc: '마네킹이나 아이템 목록에서 상의·하의·신발을 눌러 선택한 뒤 셔츠·스커트·롱코트처럼 모양을 고르고 팔레트에서 색을 정합니다. 원피스를 고르면 하의는 자동으로 빠지고, 모자와 아우터는 + 추가 버튼으로 켜고 끕니다.' },
    { step: '퍼스널 컬러 팔레트 고르기', desc: '내 계절을 알고 있다면 봄 웜·여름 쿨·가을 웜·겨울 쿨 탭을 눌러 그 계절의 12색으로 고릅니다. 커스텀 색상 버튼으로 가진 옷과 똑같은 색도 넣을 수 있습니다.' },
    { step: '추천 조합 눌러 입혀 보기', desc: '선택한 아이템의 색은 그대로 두고 나머지를 맞춘 조합이 데일리·포인트·소프트별로 최대 4개씩 나옵니다. 하나를 누르면 마네킹이 바로 갈아입고, 좌우로 끌어 옆모습과 뒷모습도 볼 수 있습니다.' },
    { step: '조합 점검 후 저장', desc: '조합 점검에 주의 표시가 있으면 팁대로 색을 바꿔 봅니다. 마음에 들면 색 이름과 색상 코드가 들어간 이미지를 저장하거나 코디 링크를 복사해 보냅니다.' },
  ],
  faqs: [
    { q: '코디할 때 색은 몇 가지까지 쓰는 게 좋나요?', a: '전신에 3가지 이내로 맞추면 정돈돼 보인다는 것이 널리 쓰이는 코디 관습입니다. 흰색·회색·검정을 세는지는 사람마다 다른데, 이 도구는 바탕색으로 보고 세지 않습니다. 베이지와 카멜처럼 색상이 같고 밝기만 다른 색은 한 가지로 묶어 셉니다. 4가지면 참고 표시, 5가지면 주의 표시가 나옵니다.' },
    { q: '데일리·포인트·소프트 룩은 어떤 원리로 색을 정하나요?', a: '세 가지 모두 지금 선택한 아이템 색은 바꾸지 않습니다. 데일리는 그 색과 밝기 차이가 나는 기본색(데님·차콜·아이보리 등)으로 채웁니다. 포인트는 나머지를 기본색으로 두고 신발이나 모자 한 곳에만 색을 넣는데, 고른 색이 선명하면 색상환 반대편 색을 씁니다. 소프트는 비슷한 색에서 밝기를 바꿉니다. 조합 점검에서 주의가 나오는 조합은 추천에서 뺍니다.' },
    { q: '퍼스널 컬러 팔레트는 어떤 기준인가요?', a: '피부의 노란 기·푸른 기(웜·쿨 언더톤)와 잘 어울리는 밝기·선명도에 따라 사람을 봄·여름·가을·겨울로 나누는 4계절 분류를 따릅니다. 봄 웜은 밝고 맑은 따뜻한 색, 여름 쿨은 밝고 부드러운 차가운 색, 가을 웜은 깊고 차분한 어스 톤, 겨울 쿨은 선명하고 대비가 강한 색입니다. 업체마다 기준과 색 목록이 조금씩 다르니 절대적인 규칙보다는 참고로 쓰는 것이 좋습니다.' },
    { q: '상·하의 밝기 차이는 무엇을 뜻하나요?', a: '사람 눈이 느끼는 밝기를 0~100으로 나타낸 값(CIE L*)의 차이입니다. 12 미만이면 톤온톤처럼 차분하지만 허리선이 흐릿해 보일 수 있고, 45를 넘으면 흰 셔츠에 검정 바지처럼 또렷한 인상이 됩니다. 정답은 없으니 원하는 분위기에 맞춰 참고하세요. 화면 색은 모니터마다 조금씩 다르게 보입니다.' },
    { q: '마네킹이 입체로 안 보이거나 돌아가지 않아요', a: '처음에는 평면 그림이 먼저 나오고, 잠시 뒤 입체 마네킹으로 바뀝니다. 오래된 기기나 브라우저에서 3D 그래픽(WebGL)을 쓸 수 없으면 평면 그림이 그대로 유지됩니다. 이때도 색 고르기, 추천, 점검, 이미지 저장은 똑같이 쓸 수 있고 방향 돌리기만 빠집니다.' },
    { q: '저장한 이미지와 코디 링크에는 무엇이 들어가나요?', a: '인스타그램 피드 비율(4:5)인 1080×1350 PNG에 마네킹 코디, 아이템별 색 이름과 HEX 코드, 조합 점검 결과, 선택한 퍼스널 컬러 계절이 함께 들어갑니다. 링크에는 옷 모양과 색, 피부 톤, 머리 길이, 계절만 들어갑니다. 이미지는 브라우저에서 만들어지며 서버에 올라가지 않습니다.' },
  ],
};

export const SEO_EN: SeoContent = {
  title: 'Outfit Color Coordinator — Matching Outfits on a 3D Mannequin',
  description:
    'Outfit Color Coordinator starts from one piece you own. Pick its color and the tool suggests up to twelve matching outfits, then dresses a 3D mannequin you can turn to see the front, side and back. Suggestions come in three kinds: Daily uses easy basics, Point adds color to just the shoes or hat, and Soft stays tone-on-tone. It covers a hat, outer layer, top, bottom and shoes in 19 garment shapes, including shirts, dresses, wide pants, midi skirts, long coats, cardigans, loafers and ankle boots. The palette holds 25 colors people actually own, from white and charcoal to beige, navy, denim, burgundy and mustard, and you can enter any color of your own. Choose Spring, Summer, Autumn or Winter in the personal color tab and tops, outer layers and hats are suggested from that season. The harmony check looks at how many colors you use, how the accents relate, the lightness gap between top and bottom, and warm/cool mixing, then tells you what to change. Save the outfit as an image with color names and HEX codes, or send it as a link. Your last outfit stays in your browser, and no photos or personal details are collected.',
  useCases: [
    { icon: '🛍️', title: 'Try Before You Buy', desc: 'Thinking about a mustard sweater? Put it on the mannequin with the light-wash jeans and charcoal coat you already own, turn it around, and see which shoe colors the tool would pair with it.' },
    { icon: '🌸', title: 'Use Your Personal Color', desc: 'If you are a cool Summer, choose tops and outer layers from the Summer palette and move colors outside it to trousers or shoes, so your face stays bright while you still wear favorites.' },
    { icon: '💼', title: 'Interview and Office Outfits', desc: 'Select a navy jacket and the Daily row offers crisp tops such as white, ivory and light gray. The top/bottom lightness gap shows how sharp the outfit will look.' },
    { icon: '📸', title: 'Ask a Friend', desc: 'Send the outfit link and your friend sees the same clothes and colors on their own screen. You can also save a 1080×1350 image with color names and HEX codes for a shopping note or an Instagram post.' },
  ],
  steps: [
    { step: 'Select a piece, its shape and color', desc: 'Tap the top, bottom or shoes on the mannequin or in the item list, pick a shape such as a shirt, skirt or long coat, then choose a color. A dress replaces the bottom automatically; turn the hat and outer layer on or off with + Add.' },
    { step: 'Choose a personal color palette', desc: 'If you know your season, open the Spring, Summer, Autumn or Winter tab to pick from its twelve colors, or use Custom color to match a garment you own exactly.' },
    { step: 'Tap a suggestion to try it on', desc: 'The tool keeps the color of your selected piece and shows up to four outfits each for Daily, Point and Soft. Tap one and the mannequin changes; drag sideways to see the side and back.' },
    { step: 'Check harmony and save', desc: 'Follow the tips next to any caution in the harmony check. When you like the result, save an image with the color names and HEX codes, or copy a link to send.' },
  ],
  faqs: [
    { q: 'How many colors should an outfit have?', a: 'A common styling habit is to keep a full outfit to three colors or fewer. People disagree on whether white, gray and black count; this tool treats them as a background and leaves them out. Lighter and darker shades of the same hue, such as beige and camel, count as one color. Four colors gets a note and five gets a caution.' },
    { q: 'How do the Daily, Point and Soft looks pick colors?', a: 'All three keep the color of the piece you selected. Daily fills the rest with basics that contrast with it in lightness, such as denim, charcoal or ivory. Point keeps the rest neutral and adds one color to the shoes or hat, taken from the opposite side of the color wheel when your base color is vivid. Soft uses similar hues in different lightness steps. Any combination that would get a caution in the harmony check is left out.' },
    { q: 'What are the personal color seasons based on?', a: 'Seasonal color analysis groups people into Spring, Summer, Autumn and Winter by skin undertone (warm or cool) and by how light and how clear the flattering colors are. Spring suits warm, light, clear colors; Summer cool, light, soft ones; Autumn warm, deep, muted earth tones; Winter cool, vivid, high-contrast colors. Analysts differ on the exact criteria and color lists, so use the seasons as a guide rather than a strict rule.' },
    { q: 'What does the top/bottom lightness gap mean?', a: 'It is the difference in CIE L*, a 0–100 scale of perceived lightness. Below 12 the outfit reads as calm tone-on-tone but the waistline can blur; above 45 it looks crisp, like a white shirt with black trousers. There is no single right answer, so use it to match the mood you want. Colors also look slightly different on every screen.' },
    { q: 'Why is the mannequin flat or not turning?', a: 'A flat drawing appears first and is replaced by the 3D mannequin a moment later. If your device or browser cannot use 3D graphics (WebGL), the drawing stays. Choosing colors, suggestions, the harmony check and saving an image all work the same; only turning the mannequin is missing.' },
    { q: 'What is in the saved image and the outfit link?', a: 'A 1080×1350 PNG, the 4:5 Instagram feed ratio, with the mannequin outfit, each piece’s color name and HEX code, the harmony check and the personal color season you selected. The link holds only garment shapes, colors, skin tone, hair length and season. The image is drawn in your browser and is never uploaded.' },
  ],
};
