import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "public/og-image.png");
const width = 1200;
const height = 630;
const pixels = Buffer.alloc(width * height * 4);

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const glow = Math.max(0, 1 - Math.hypot((x - 850) / 650, (y - 180) / 520));
    pixels[i] = Math.round(7 + glow * 9);
    pixels[i + 1] = Math.round(10 + glow * 8);
    pixels[i + 2] = Math.round(18 + glow * 12);
    pixels[i + 3] = 255;
  }
}

function polygon(points, color) {
  const minY = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(...points.map((p) => p[1]))));
  for (let y = minY; y <= maxY; y++) {
    const intersections = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) intersections.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    intersections.sort((a, b) => a - b);
    for (let n = 0; n + 1 < intersections.length; n += 2) {
      const left = Math.max(0, Math.ceil(intersections[n]));
      const right = Math.min(width - 1, Math.floor(intersections[n + 1]));
      for (let x = left; x <= right; x++) {
        const i = (y * width + x) * 4;
        pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2]; pixels[i + 3] = 255;
      }
    }
  }
}

const gold = [212, 175, 55];
polygon([[180, 135], [285, 135], [405, 390], [520, 135], [625, 135], [455, 500], [365, 500]], gold);
polygon([[665, 385], [760, 385], [820, 485], [725, 485]], [245, 220, 160]);

const glyphs = {
  O:["01110","10001","10001","10001","10001","10001","01110"],
  Q:["01110","10001","10001","10001","10101","10010","01101"],
  V:["10001","10001","10001","10001","01010","01010","00100"],
  A:["01110","10001","10001","11111","10001","10001","10001"],
  R:["11110","10001","10001","11110","10100","10010","10001"],
  E:["11111","10000","10000","11110","10000","10000","11111"],
  N:["10001","11001","10101","10011","10001","10001","10001"],
  T:["11111","00100","00100","00100","00100","00100","00100"]
};
function drawText(value, x, y, scale, color) {
  let cursor = x;
  for (const char of value) {
    if (char === " ") { cursor += scale * 4; continue; }
    const glyph = glyphs[char];
    if (!glyph) continue;
    for (let row = 0; row < glyph.length; row++) for (let col = 0; col < glyph[row].length; col++) {
      if (glyph[row][col] !== "1") continue;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const px = cursor + col * scale + dx, py = y + row * scale + dy;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const i = (py * width + px) * 4;
        pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2]; pixels[i + 3] = 255;
      }
    }
    cursor += scale * 6;
  }
}
drawText("OQ VARENTO", 675, 190, 11, [238, 220, 165]);
drawText("INTELLIGENCE WITHOUT LIMITS", 675, 300, 4, [150, 163, 184]);

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}
const scanlines = Buffer.alloc(height * (1 + width * 4));
for (let y = 0; y < height; y++) pixels.copy(scanlines, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
header[8] = 8; header[9] = 6; header[10] = 0; header[11] = 0; header[12] = 0;
const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(scanlines, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, png);
if (png.length <= 6000 || png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height) throw new Error("Generated social image failed PNG validation.");
process.stdout.write("Generated " + output + " (" + png.length + " bytes, " + width + "x" + height + ").\\n");
