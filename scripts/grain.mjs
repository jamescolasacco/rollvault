// Run `node scripts/grain.mjs` to regenerate the shared background tile.
// Seeded noise keeps the texture still and the asset cacheable.
import sharp from "sharp";

const size = 384;
let seed = 0x35f120;
function random() {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 2 ** 32;
}

const noise = Float32Array.from({ length: size * size }, () => (random() + random()) / 2);
const pixels = Buffer.alloc(noise.length);
for (let i = 0; i < pixels.length; i++) {
  // A little local variation softens the speckle. Wrap both axes at the seam.
  const left = noise[i % size ? i - 1 : i + size - 1];
  const above = noise[(i + noise.length - size) % noise.length];
  const sample = (noise[i] + 0.18 * (left + above)) / 1.36;
  pixels[i] = Math.round(sample ** 1.6 * 15) * 17;
}

await sharp(pixels, { raw: { width: size, height: size, channels: 1 } })
  .png({ palette: true, colours: 16, dither: 0 })
  .toFile("app/grain.png");
