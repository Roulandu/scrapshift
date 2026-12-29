import { caption } from "./bindings";
import { tr, english } from "./language";
import { type Match } from "./match";
import { distance, clamp, type Point } from "./arena";
import type { View } from "./render";
import type { Hud } from "./hud";
export const blue = "#51ddff",
  red = "#ff6354",
  gold = "#ffc343",
  dark = "#061726db";

function brushes(c: CanvasRenderingContext2D, z: number) {
  const rect = (x: number, y: number, w: number, h: number, col = dark) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const text = (
    s: string,
    x: number,
    y: number,
    size = 15,
    col = "white",
    align: CanvasTextAlign = "center",
    digit = false,
  ) => {
    c.textAlign = align;
    c.font =
      (digit ? "700 " : "900 ") +
      size * z +
      "px " +
      (digit || english ? '"Barlow Condensed"' : '"Noto Sans SC"') +
      ",sans-serif";
    c.fillStyle = col;
    c.shadowColor = "#000b";
    c.shadowBlur = 4;
    c.fillText(tr(s), x, y);
    c.shadowBlur = 0;
  };
  const bar = (x: number, y: number, width: number, n: number, col: string) => {
    rect(x, y, width, 6 * z, "#ffffff35");
    rect(x, y, width * clamp(n, 0, 1), 6 * z, col);
  };
  return { rect, text, bar };
}
function panelPainter(
  c: CanvasRenderingContext2D,
  z: number,
  rect: ReturnType<typeof brushes>["rect"],
) {
  const panel = (
    a: number,
    b: number,
    width: number,
    height: number,
    accent: string,
  ) => {
    const d = 12 * z;
    c.beginPath();
    c.moveTo(a, b + d);
    c.lineTo(a + d, b);
    c.lineTo(a + width, b);
    c.lineTo(a + width, b + height - d);
    c.lineTo(a + width - d, b + height);
    c.lineTo(a, b + height);
    c.closePath();
    const grad = c.createLinearGradient(a, b, a + width, b + height);
    grad.addColorStop(0, "#031427ee");
    grad.addColorStop(1, "#0d2136c7");
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = "#c3edff55";
    c.lineWidth = 1;
    c.stroke();
    rect(a + d, b, width * 0.29, 2 * z, accent);
    c.strokeStyle = accent;
    c.lineWidth = 2 * z;
    c.beginPath();
    c.moveTo(a, b + d);
    c.lineTo(a + d, b);
    c.stroke();
  };
  return panel;
}
function markers(
  c: CanvasRenderingContext2D,
  z: number,
  rect: ReturnType<typeof brushes>["rect"],
) {
  const occupied: { x: number; y: number }[] = [];
  const free = (a: number, b: number) => {
    if (
      occupied.some(
        (v) => Math.abs(v.x - a) < 78 * z && Math.abs(v.y - b) < 32 * z,
      )
    )
      return false;
    occupied.push({ x: a, y: b });
    return true;
  };
  const diamond = (x: number, y: number, r: number, col: string) => {
    c.save();
    c.translate(x, y);
    c.rotate(0.785);
    rect(-r, -r, r * 2, r * 2, col);
    c.restore();
  };
  return { free, diamond };
}
export function hudFrame(hud: Hud, g: Match, v: View, tab: boolean) {
  const c = hud.c,
    w = innerWidth,
    h = innerHeight,
    x = w / 2,
    y = h / 2,
    m = g.player,
    now = g.clock,
    z = clamp(Math.min(w / 1366, h / 820), 0.68, 1.55);
  c.clearRect(0, 0, w, h);

  const { rect, text, bar } = brushes(c, z);
  const panel = panelPainter(c, z, rect);
  const { free, diamond } = markers(c, z, rect);
  const point = (a: Point, s: string, col: string) => {
    const q = v.project(a),
      behind = q.z < 0 || q.z >= 1;
    let u = clamp(q.x, 76 * z, w - 76 * z),
      r = clamp(q.y, 112 * z, h - 153 * z);
    if (behind) {
      u = q.x > x ? 80 * z : w - 80 * z;
      r = y;
    }
    if (v.zoom > 0.5 && Math.hypot(u - x, r - y) < 86 * z) r -= 105 * z;
    if (!free(u, r)) r -= 35 * z;
    diamond(u, r, 9 * z, dark);
    diamond(u, r, 6 * z, col);
    text(
      s + "  " + Math.round(distance(m.pos, a)) + " m",
      u,
      r - 17 * z,
      14,
      col,
    );
  };
  const key = (k: keyof typeof hud.bindings) => caption(hud.bindings[k]);

  return {
    c,
    w,
    h,
    x,
    y,
    m,
    now,
    z,
    v,
    tab,
    rect,
    text,
    bar,
    panel,
    free,
    diamond,
    point,
    key,
  };
}
export type HudFrame = ReturnType<typeof hudFrame>;
