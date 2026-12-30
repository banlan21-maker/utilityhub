// 입체 마네킹 장면 — 조명·재질·회전·선택·이미지 저장. 화면이 바뀔 때만 그린다(가만히 있으면 전기를 안 쓴다).
import {
  BackSide, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  MeshBasicMaterial, Raycaster, RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, Vector2, WebGLRenderer, type Material, type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SLOT_ORDER, type SlotKey, type SlotsMap } from '@/lib/outfitColor';
import { bodyParts, hairParts } from './body';
import { garment, type Fabric, type Piece } from './garments';

export interface MannequinState { slots: SlotsMap; skin: string; hair: 'short' | 'long'; selected: SlotKey }

const FOV = 20;
const CENTER = 0.905;
/** 화면에 담을 세로·가로 길이(m) */
const FIT_H = 1.98, FIT_W = 0.86;
const HAIR_COLOR = '#3A2E2A';

/** 천 짜임·니트 골의 아주 옅은 요철 무늬 */
function weave(kind: 'cloth' | 'knit'): Texture {
  const n = 64, c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h: number;
    if (kind === 'cloth') {
      const over = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0;
      h = over ? Math.sin(((x % 8) + 0.5) / 8 * Math.PI) : Math.sin(((y % 8) + 0.5) / 8 * Math.PI) * 0.8;
    } else {
      const u = (x % 32) / 32, k = ((y + Math.abs(u - 0.5) * 26) % 16) / 16;
      h = Math.sin(u * Math.PI) ** 0.6 * (0.55 + 0.45 * Math.sin(k * Math.PI));
    }
    const i = (y * n + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(h * 255);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  // 무늬 좌표가 미터 단위라서, 1m 에 몇 번 되풀이할지 정한다
  const rep = kind === 'cloth' ? 90 : 48;
  t.repeat.set(rep, rep);
  t.anisotropy = 8;
  return t;
}

function softShadow(): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 20, 64, 64, 64);
  g.addColorStop(0, 'rgba(24,16,48,0.34)');
  g.addColorStop(0.55, 'rgba(24,16,48,0.2)');
  g.addColorStop(1, 'rgba(24,16,48,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export class MannequinScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.5, 30);
  private turn = new Group();
  private body = new Group();
  private hairGroup = new Group();
  private parts = new Map<SlotKey, { key: string; group: Group }>();
  private skinMat = new MeshPhysicalMaterial({ roughness: 0.58, sheen: 0.15, sheenRoughness: 0.6 });
  private hairMat = new MeshStandardMaterial({ color: HAIR_COLOR, roughness: 0.74, side: DoubleSide });
  private outline = new ShaderMaterial({
    side: BackSide,
    uniforms: { color: { value: new Color('#8b5cf6') }, grow: { value: 0.0045 } },
    vertexShader: 'uniform float grow; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * grow, 1.0); }',
    fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.0); }\n',
  });
  private textures = { cloth: weave('cloth'), knit: weave('knit'), floor: softShadow() };
  private env: Texture;
  private state: MannequinState | null = null;
  private hairKey = '';
  private frame = 0;
  private yaw = 0;
  private target = 0;
  private last = 0;
  private w = 1;
  private h = 1;
  private dead = false;
  /** 그릴 때마다 불린다 (작은 미리보기 복사용) */
  onRender: (() => void) | null = null;
  reducedMotion = false;

  constructor(private canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer = r;
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping; // 고른 색이 물 빠지지 않게
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    const pm = new PMREMGenerator(r);
    const room = new RoomEnvironment();
    this.env = pm.fromScene(room, 0.05).texture;
    room.dispose();
    pm.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.38;

    const key = new DirectionalLight('#fffaf4', 1.7);
    key.position.set(-1.5, 3.1, 3.2);
    key.target.position.set(0, 0.95, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 1.15, bottom: -1.15, near: 1, far: 8 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.006;
    key.shadow.radius = 3.5;
    const rim = new DirectionalLight('#e8ecff', 0.75);
    rim.position.set(2.4, 2.2, -2.4);
    const fill = new HemisphereLight('#ffffff', '#d9d4e2', 0.55);
    this.scene.add(key, key.target, rim, fill);

    // 바닥 그림자는 가장자리가 부드러운 그림 한 장이면 된다
    const floor = new Mesh(new PlaneGeometry(1.02, 0.94), new MeshBasicMaterial({ map: this.textures.floor, transparent: true, depthWrite: false, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.016;
    const base = new Mesh(new CylinderGeometry(0.29, 0.297, 0.014, 96), new MeshStandardMaterial({ color: '#E9E6EE', roughness: 0.45 }));
    base.position.y = -0.0085;
    base.receiveShadow = true;
    this.scene.add(floor, this.turn);
    this.turn.add(base, this.body, this.hairGroup);
    for (const g of bodyParts()) this.body.add(this.mesh(g, this.skinMat));
  }

  private mesh(g: BufferGeometry, m: Material): Mesh {
    const o = new Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  }

  private material(p: Piece): Material {
    const f: Fabric = p.fabric;
    const bump = f === 'cloth' ? this.textures.cloth : f === 'knit' ? this.textures.knit : null;
    const soft = f === 'cloth' || f === 'knit';
    return new MeshPhysicalMaterial({
      side: DoubleSide,
      roughness: f === 'leather' ? 0.42 : f === 'rubber' ? 0.7 : f === 'trim' ? 0.45 : 0.88,
      sheen: soft ? 0.25 : 0,
      sheenRoughness: 0.55,
      clearcoat: f === 'leather' ? 0.22 : 0,
      clearcoatRoughness: 0.35,
      ...(bump ? { bumpMap: bump, bumpScale: f === 'knit' ? 1.1 : 0.35 } : {}),
    });
  }

  private paint(slot: SlotKey) {
    const st = this.state!;
    const base = new Color(st.slots[slot].color);
    this.parts.get(slot)?.group.children.forEach((o) => {
      const piece = o.userData.piece as Piece | undefined;
      if (!piece) return;
      const m = (o as Mesh).material as MeshPhysicalMaterial;
      if (piece.color === 'skin') m.color.set(st.skin);
      else if (piece.color) m.color.set(piece.color);
      else m.color.copy(base).multiplyScalar(1 - (piece.shade ?? 0));
      m.sheenColor.copy(m.color).lerp(new Color('#ffffff'), 0.35);
    });
  }

  private clear(g: Group, keepMaterial = false) {
    for (const o of [...g.children] as Mesh[]) {
      g.remove(o);
      if (o.userData.outline) continue;
      o.geometry.dispose();
      if (!keepMaterial) (o.material as Material).dispose();
    }
  }

  update(next: MannequinState) {
    if (this.dead) return;
    this.state = next;
    for (const k of SLOT_ORDER) {
      const s = next.slots[k];
      // 상의·하의 모양은 위에 걸친 겉옷에 따라 달라진다
      const over = (k === 'top' || k === 'bottom') && next.slots.outer.active ? next.slots.outer.style : '';
      const key = s.active ? `${s.style}/${over}` : '';
      const old = this.parts.get(k);
      if (old?.key !== key) {
        if (old) { this.clear(old.group); this.turn.remove(old.group); }
        const group = new Group();
        if (key) for (const piece of garment(k, next.slots)) {
          const o = this.mesh(piece.geo, this.material(piece));
          o.userData = { slot: k, piece };
          group.add(o);
          if (piece.color) continue;
          const line = new Mesh(piece.geo, this.outline);
          line.userData = { outline: true };
          line.raycast = () => {};
          group.add(line);
        }
        this.parts.set(k, { key, group });
        this.turn.add(group);
      }
      this.paint(k);
    }
    const hat = next.slots.hat.active ? next.slots.hat.style : '';
    const hairKey = `${next.hair}/${hat}`;
    if (hairKey !== this.hairKey) {
      this.hairKey = hairKey;
      this.clear(this.hairGroup, true);
      for (const g of hairParts(next.hair, hat)) this.hairGroup.add(this.mesh(g, this.hairMat));
    }
    this.skinMat.color.set(next.skin);
    this.skinMat.sheenColor.set(next.skin);
    this.marks(true);
    this.invalidate();
  }

  private marks(show: boolean) {
    for (const [k, p] of this.parts) for (const o of p.group.children) if (o.userData.outline) o.visible = show && k === this.state?.selected;
  }

  private frameCamera(w: number, h: number) {
    const cam = this.camera;
    cam.aspect = w / h;
    const t = Math.tan((FOV * Math.PI) / 360);
    const d = Math.max(FIT_H / 2 / t, FIT_W / 2 / t / cam.aspect);
    cam.position.set(0, CENTER + 0.16, d);
    cam.lookAt(0, CENTER, 0);
    cam.updateProjectionMatrix();
  }

  resize(w: number, h: number, dpr = 1) {
    if (w < 2 || h < 2 || this.dead) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setSize(w, h, false);
    this.frameCamera(w, h);
    this.invalidate();
  }

  invalidate() {
    if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.dead) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    const gap = this.target - this.yaw;
    if (Math.abs(gap) > 0.002) {
      this.yaw += this.reducedMotion ? gap : gap * (1 - Math.exp(-(dt || 0.016) * 9));
      this.last = now;
      this.invalidate();
    } else { this.yaw = this.target; this.last = 0; }
    this.draw();
    this.onRender?.();
  };

  private draw() {
    this.turn.rotation.y = this.yaw;
    this.renderer.render(this.scene, this.camera);
  }

  /** 손가락·마우스로 끌 때: 바로 따라온다 */
  rotateBy(rad: number) { this.yaw += rad; this.target = this.yaw; this.invalidate(); }
  /** 앞·옆·뒤 단추: 가까운 쪽으로 부드럽게 돈다 */
  rotateTo(rad: number) {
    const turns = Math.round((this.yaw - rad) / (Math.PI * 2));
    this.target = rad + turns * Math.PI * 2;
    this.invalidate();
  }

  /** 화면 좌표(0~1)에 있는 아이템. 머리·모자 자리를 누르면 'head' */
  pick(x: number, y: number): SlotKey | 'head' | null {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    for (const hit of ray.intersectObjects([this.turn], true)) {
      if (hit.object.userData.slot) return hit.object.userData.slot as SlotKey;
      if (hit.object.parent === this.hairGroup || (hit.object.parent === this.body && hit.point.y > 1.56)) return 'head';
      if (hit.object.parent === this.body) return null;
    }
    return null;
  }

  /** 선택 표시 없이 앞모습(또는 지금 방향)을 그려서 돌려준다 */
  snapshot(w: number, h: number): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ratio = this.renderer.getPixelRatio();
    this.marks(false);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.frameCamera(w, h);
    this.draw();
    out.getContext('2d')!.drawImage(this.canvas, 0, 0, w, h);
    this.marks(true);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.w, this.h, false);
    this.frameCamera(this.w, this.h);
    this.draw();
    return out;
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    for (const p of this.parts.values()) this.clear(p.group);
    this.scene.traverse((o) => {
      if (o instanceof DirectionalLight) o.dispose(); // 그림자 그림까지
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as Material).dispose();
    });
    this.outline.dispose();
    Object.values(this.textures).forEach((t) => t.dispose());
    this.env.dispose();
    this.renderer.dispose();
  }
}
