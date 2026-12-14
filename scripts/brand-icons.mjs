// Run with `node scripts/brand-icons.mjs` after updating the vector wordmark.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const logo = await readFile("public/logo.svg", "utf8");
const cut = logo.match(/<path id="cut"[^>]*\/>/)?.[0];
if (!cut) throw new Error("Missing Cut path in public/logo.svg");

const background = "#0c0c0f";
function icon(size, viewBox) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${cut}</svg>`;
  return sharp(Buffer.from(svg)).png();
}

// Leave extra room around the tips for circular home screen masks.
for (const [path, size] of [
  ["apple-touch-icon.png", 180],
  ["icons/icon-192.png", 192],
  ["icons/icon-512.png", 512],
]) {
  await icon(size, "-18 -20 132 132").flatten({ background }).toFile(`public/${path}`);
}
await icon(512, "-28 -29 154 154").flatten({ background }).toFile("public/icons/icon-maskable-512.png");

// Preserve the original image URL for existing links and cached pages.
await sharp(Buffer.from(logo), { density: 720 }).png().toFile("public/logo.png");

// ICO directory with one transparent PNG per size. Use the full canvas at tab sizes.
const sizes = [16, 24, 32, 48, 64];
const images = await Promise.all(sizes.map(size => icon(size, "6 5 90 90").toBuffer()));
const directory = Buffer.alloc(6 + images.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(images.length, 4);
let offset = directory.length;
images.forEach((image, i) => {
  const entry = 6 + i * 16;
  directory[entry] = directory[entry + 1] = sizes[i];
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(image.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += image.length;
});
await writeFile("app/favicon.ico", Buffer.concat([directory, ...images]));
