// 결과를 인스타 스토리 크기(1080×1920) PNG 로 그린다 (브라우저에서만 부른다)
import type { Load, Plate, Unit } from '@/lib/oneRepMax';
import { spread } from './PlateStack';

export interface StoryData {
  unit: Unit;
  title: string;
  rm: { label: string; value: string; note: string } | null;
  load: { label: string; value: string; sideTitle: string; side: string[]; /** 장수가 너무 많으면 null = 그림 없이 글자만 */ data: Load | null } | null;
}

function drawBar(g: CanvasRenderingContext2D, plates: Plate[], mid: number, family: string) {
  const C = 540;
  const inner = 110, side = plates.reduce((sum, p) => sum + p.t + 3, 0);
  const k = Math.min(2.3, (1080 - 180) / 2 / (inner + side + 30));
  g.fillStyle = '#94a3b8';
  g.fillRect(C - inner * k, mid - 6 * k, inner * 2 * k, 12 * k);
  for (const dir of [-1, 1]) {
    const rect = (x: number, w: number, h: number, color: string) => {
      g.fillStyle = color;
      g.beginPath(); g.roundRect(dir > 0 ? C + x * k : C - (x + w) * k, mid - (h / 2) * k, w * k, h * k, 4 * k); g.fill();
    };
    rect(inner - 9, side + 36, 16, '#94a3b8');
    rect(inner - 12, 9, 32, '#64748b');
    let x = inner;
    for (const p of plates) {
      rect(x, p.t, p.h, p.color);
      g.strokeStyle = 'rgba(100,116,139,0.6)'; g.lineWidth = 2; g.stroke();
      g.save();
      g.translate(C + dir * (x + p.t / 2) * k, mid); g.rotate(-Math.PI / 2);
      g.font = `800 ${12 * k}px ${family}`; g.fillStyle = p.dark ? '#0f172a' : '#ffffff'; g.fillText(String(p.w), 0, 0);
      g.restore();
      x += p.t + 3;
    }
  }
}

export function drawStory(d: StoryData): Promise<Blob | null> {
  const W = 1080, H = 1920, C = W / 2;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return Promise.resolve(null);
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const primary = v('--color-primary', '#8b5cf6'), bg = v('--surface', '#ffffff'), soft = v('--surface-hover', '#f8fafc');
  const text = v('--text-primary', '#0f172a'), sub = v('--text-secondary', '#475569');
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const write = (t: string, y: number, size: number, color: string, weight = 700) => {
    let px = size;
    do { g.font = `${weight} ${px}px ${family}`; px -= 2; } while (g.measureText(t).width > W - 160 && px > 20);
    g.fillStyle = color; g.fillText(t, C, y);
  };
  g.fillStyle = soft; g.fillRect(0, 0, W, H);
  g.fillStyle = bg; g.beginPath(); g.roundRect(50, 230, W - 100, 1430, 48); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  write(d.title, 330, 46, primary, 800);

  // 하나만 있으면 가운데로
  let y = d.rm && d.load ? 470 : 680;
  if (d.rm) {
    write(d.rm.label, y, 44, sub);
    write(d.rm.value, y + 120, 150, primary, 800);
    write(d.rm.note, y + 240, 42, sub);
    y += 380;
  }
  if (d.load) {
    write(d.load.label, y, 44, sub);
    write(d.load.value, y + 100, 110, text, 800);
    // 바벨 전체: 가운데 바 + 양쪽 원판
    if (d.load.data) drawBar(g, spread(d.unit, d.load.data), y + 330, family);
    write(d.load.sideTitle, y + 520, 40, sub);
    write(d.load.side.join('  +  '), y + 590, 50, text, 800);
  }
  write('theutilhub.com', 1590, 36, sub);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}
