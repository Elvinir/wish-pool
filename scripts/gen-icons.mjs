// scripts/gen-icons.mjs — 生成 PWA 图标（铜钱造型：圆币方孔），零依赖
// 运行：node scripts/gen-icons.mjs
import zlib from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'icons');
mkdirSync(OUT, { recursive: true });

const crc32 = zlib.crc32 || (() => { throw new Error('需要 Node >= 22.2'); })();

function encodePng(w, h, draw) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = draw(x, y);
      const o = y * stride + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const smooth = (edge, d) => Math.max(0, Math.min(1, edge - d + 0.5)); // 简易抗锯齿

function drawCoin(size) {
  const c = size / 2;
  const R = size * 0.40;      // 币半径
  const ring = size * 0.30;   // 内环线半径
  const hole = size * 0.085;  // 方孔半边长
  return (x, y) => {
    const dx = x + 0.5 - c, dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy);
    const bg = [16, 16, 20, 255];
    // 币面：左上亮、右下暗的径向渐变
    const t = Math.min(1, Math.hypot(dx + R * 0.35, dy + R * 0.35) / (R * 1.6));
    const gold = [Math.round(240 - 113 * t), Math.round(211 - 120 * t), Math.round(137 - 84 * t)];
    const a = smooth(R, d);
    if (a <= 0) return bg;
    let col = gold;
    // 内环线
    if (Math.abs(d - ring) < size * 0.008) col = [58, 45, 16];
    // 方孔
    const inHole = Math.max(Math.abs(dx), Math.abs(dy)) < hole;
    if (inHole) return bg;
    return [Math.round(bg[0] + (col[0] - bg[0]) * a), Math.round(bg[1] + (col[1] - bg[1]) * a), Math.round(bg[2] + (col[2] - bg[2]) * a), 255];
  };
}

for (const size of [180, 192, 512]) {
  writeFileSync(path.join(OUT, `icon-${size}.png`), encodePng(size, size, drawCoin(size)));
  console.log(`icon-${size}.png ✓`);
}
