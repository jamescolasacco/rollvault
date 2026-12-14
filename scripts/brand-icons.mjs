// Run with `node scripts/brand-icons.mjs` after updating the vector wordmark.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const logo = await readFile("public/logo.svg", "utf8");
const mark = logo.match(/<g id="mark"[^>]*>[\s\S]*?<\/g>/)?.[0];
if (!mark) throw new Error("Missing film and R mark in public/logo.svg");

const background = "#0c0c0f";
function icon(size, viewBox, backdrop = "") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${backdrop}${mark}</svg>`;
  return sharp(Buffer.from(svg)).png();
}

// Leave extra room around the film and letter for circular home screen masks.
for (const [path, size] of [
  ["apple-touch-icon.png", 180],
  ["icons/icon-192.png", 192],
  ["icons/icon-512.png", 512],
]) {
  await icon(size, "-80 -51 196 196").flatten({ background }).toFile(`public/${path}`);
}
await icon(512, "-101 -71 238 238").flatten({ background }).toFile("public/icons/icon-maskable-512.png");

// Preserve the original image URL for existing links and cached pages.
await sharp(Buffer.from(logo), { density: 720 }).png().toFile("public/logo.png");

// Give the light R contrast in both light and dark browser tabs.
const tabBackground = `<rect x="-68" y="-37" width="174" height="174" rx="34" fill="${background}"/>`;
const sizes = [16, 24, 32, 48, 64];
const images = await Promise.all(sizes.map(size => icon(size, "-68 -37 174 174", tabBackground).toBuffer()));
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
