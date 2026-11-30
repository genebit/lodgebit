// Exports the Lodgebit brand icons from the SVG sources in src/assets/icons.
// Run: node scripts/generate-brand-icons.mjs
//
// Writes:
//   public/icons/icon.svg, icon-192.png, icon-512.png     PWA "any" icons (rounded square)
//   public/icons/icon-maskable-512.png                     PWA maskable icon (full-bleed square)
//   public/icons/apple-touch-icon.png (180)                iOS home screen (full bleed: iOS rounds it)
//   public/favicon/favicon.svg, favicon-16/32/48.png        browser tab icons
//   public/favicon/favicon.ico, src/app/favicon.ico         16 + 32 + 48 in one .ico (PNG entries)
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname;
const src = join(root, "src/assets/icons");
const iconsOut = join(root, "public/icons");
const faviconOut = join(root, "public/favicon");

async function png(svgFile, size) {
  const svg = await readFile(join(src, svgFile));
  return sharp(svg, { density: Math.max(72, Math.ceil((72 * size) / 32)) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** An .ico holding PNG images (supported by every current browser and Windows). */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

await mkdir(iconsOut, { recursive: true });
await mkdir(faviconOut, { recursive: true });

await copyFile(join(src, "app-icon.svg"), join(iconsOut, "icon.svg"));
await writeFile(join(iconsOut, "icon-192.png"), await png("app-icon.svg", 192));
await writeFile(join(iconsOut, "icon-512.png"), await png("app-icon.svg", 512));
await writeFile(join(iconsOut, "icon-maskable-512.png"), await png("app-icon-maskable.svg", 512));
await writeFile(join(iconsOut, "apple-touch-icon.png"), await png("app-icon-maskable.svg", 180));

await copyFile(join(src, "favicon.svg"), join(faviconOut, "favicon.svg"));
const sizes = [16, 32, 48];
const favicons = [];
for (const size of sizes) {
  const data = await png("favicon.svg", size);
  favicons.push({ size, data });
  await writeFile(join(faviconOut, `favicon-${size}x${size}.png`), data);
}
const icoFile = ico(favicons);
await writeFile(join(faviconOut, "favicon.ico"), icoFile);
await writeFile(join(root, "src/app/favicon.ico"), icoFile);

console.log("Brand icons written to public/icons, public/favicon and src/app/favicon.ico");
