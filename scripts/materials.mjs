import sharp from "sharp";
const s = 640,
  W = 4 * s,
  H = 2 * s;
const raw = await sharp("assets/metal.png")
  .resize(s * 2, s * 2)
  .removeAlpha()
  .raw()
  .toBuffer();
await sharp("assets/sky.png").webp({ quality: 96 }).toFile("assets/sky.webp");
const albedo = Buffer.alloc(W * H * 3),
  orm = Buffer.alloc(W * H * 3),
  normal = Buffer.alloc(W * H * 3),
  emit = Buffer.alloc(W * H * 3);
const sat = (x) => Math.min(255, Math.max(0, x)),
  samples = new Float32Array(W * H);
let seed = 71423;
const random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
for (let k = 0; k < 8; k++)
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const tile = [0, 1, 2, 3, 1, 1, 0, 0][k],
        i = (k % 4) * s + x + ((k >> 2) * s + y) * W,
        u = i * 3;
      const j =
        ((tile % 2) * s +
          6 +
          Math.floor(x * 0.978) +
          ((tile >> 1) * s + 6 + Math.floor(y * 0.978)) * 2 * s) *
        3;
      const grey = raw[j + 1],
        avg = [147, 76, 167, 124][tile];
      const noise = grey - avg,
        edge = Math.min(x, y, s - 1 - x, s - 1 - y);
      const scratch = randEdge(x, y) * 19 + random() * 6;
      const worn =
        (k === 0 || k === 2) &&
        (edge < scratch + 1 || (noise < -45 && random() > 0.04));
      const rust = k === 2 && raw[j] - raw[j + 2] > 25;
      const val =
        k === 7
          ? 255
          : worn
            ? 89 + random() * 128
            : [237, 202, 224, 168, 231, 172, 220][k] +
              noise * [1.22, 1.31, 1.35, 1.2, 0.78, 0.42, 0.35][k];
      for (let t = 0; t < 3; t++)
        albedo[u + t] = sat(val + (rust ? raw[j + t] - grey : 0));
      orm[u] = sat(248 + Math.min(0, noise * 0.72) - (edge < 3 ? 22 : 0));
      orm[u + 1] = sat(
        worn ? 133 : [91, 81, 149, 192, 42, 185, 122, 70][k] - noise * 0.74,
      );
      orm[u + 2] = worn ? 230 : [96, 199, 89, 2, 245, 4, 86, 0][k];
      samples[i] =
        k === 7
          ? 0
          : noise * (k === 3 ? 1.4 : k === 4 ? 0.26 : 0.48) + (worn ? -26 : 0);
      if (k === 7) emit.fill(255, u, u + 3);
      if (k === 0) {
        const score = Math.sin(12.5 * x + Math.floor(y / 23) * 0.2 + 0.07 * y);
        if (
          (Math.abs(score) > 0.996 && noise < -7) ||
          (edge < 41 && noise < -29)
        ) {
          albedo.fill(82, u, u + 3);
          orm[u + 2] = 221;
          orm[u + 1] = 76;
          samples[i] -= 22;
        }
      }
    }
function randEdge(x, y) {
  return (
    (Math.sin(x * 0.47) +
      Math.cos(y * 0.81) +
      Math.sin(x * 0.051 + y * 0.084) * 2 +
      Math.sin(y * 0.023 + x * 0.019) * 3 +
      4) /
    8
  );
}
for (let i = 0; i < W * H; i++) {
  const x = samples[i - 1] - samples[i + 1] || 0,
    y = samples[i - W] - samples[i + W] || 0,
    l = 127 / Math.hypot(x, y, 91);
  normal[i * 3] = 128 + x * l;
  normal[i * 3 + 1] = 128 + y * l;
  normal[i * 3 + 2] = 128 + 91 * l;
}
for (const [name, buf] of Object.entries({ albedo, orm, normal, emit })) {
  await sharp(buf, { raw: { width: W, height: H, channels: 3 } })
    .webp({ quality: 95, smartSubsample: true })
    .toFile("assets/" + name + ".webp");
}
await sharp(raw, { raw: { width: 1280, height: 1280, channels: 3 } })
  .extract({ left: 649, top: 649, width: 620, height: 620 })
  .webp({ quality: 95 })
  .toFile("assets/concrete.webp");
