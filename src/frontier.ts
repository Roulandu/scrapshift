import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Kit } from "./model";
import { field, arena, bridges, pads, type Point } from "./arena";
import { color } from "./dock";
import { fields } from "./operations";
export function frontier(
  scene: Scene,
  paint: PBRMaterial,
  photos: HTMLImageElement[],
) {
  const snow = field === 1,
    fire = field === 2,
    city = field === 3;
  let seed = 2777 + field;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const glow = (hex: number, power = 1) => {
    const m = new StandardMaterial("illumination", scene);
    m.disableLighting = true;
    m.emissiveColor = color(hex).scale(power);
    return m;
  };
  const strip = (k: Kit, z: number, y: number, w: number, d: number, x = 0) =>
    k.box(x, y, z, w, 0.09, d, 0xffffff);
  const bright = glow(snow ? 0x39eaff : fire ? 0xff470c : 0x17cbff, 2.2);
  const accent = glow(snow ? 0xff6520 : fire ? 0xffb020 : 0xfe2282, 2.4);
  const sky = CreateSphere(
    "horizon",
    { diameter: 440, segments: 56, sideOrientation: 1 },
    scene,
  );
  const t = new DynamicTexture(
    "horizon",
    { width: 4096, height: 1536 },
    scene,
    true,
  );
  const ctx = t.getContext() as CanvasRenderingContext2D;
  const photo = photos[2],
    slice = photo.height / 3;
  ctx.fillStyle = snow ? "#2866a5" : fire ? "#4c3036" : "#102647";
  ctx.fillRect(0, 0, 4096, 1536);
  for (let j = 0; j < 2; j++) {
    ctx.save();
    if (j) {
      ctx.translate(4096, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      photo,
      0,
      slice * (field - 1) + 3,
      photo.width,
      slice - 6,
      0,
      331,
      2048,
      657,
    );
    ctx.drawImage(
      photo,
      0,
      slice * (field - 1) + 4,
      photo.width,
      3,
      0,
      0,
      2048,
      332,
    );
    ctx.drawImage(
      photo,
      0,
      slice * field - 6,
      photo.width,
      2,
      0,
      986,
      2048,
      550,
    );
    ctx.restore();
  }
  t.update(false);
  const sm = new StandardMaterial("clouds", scene);
  sm.emissiveTexture = t;
  sm.disableLighting = true;
  sky.material = sm;
  sky.infiniteDistance = true;
  sky.applyFog = false;
  sky.rotation.y = fire ? -0.92 : 0.32;
  const deck = CreateGround("platform", { width: 64, height: 88 }, scene);
  const base = new DynamicTexture(
    "road",
    { width: 1536, height: 2112 },
    scene,
    true,
  );
  const g = base.getContext() as CanvasRenderingContext2D;
  g.fillStyle = snow ? "#c2d3dc" : fire ? "#544942" : "#233047";
  g.fillRect(0, 0, 1536, 2112);
  for (let x = 0; x < 1536; x += 96)
    for (let y = 0; y < 2112; y += 96) {
      g.fillStyle = snow ? "#638caf1c" : "#0c12265c";
      g.fillRect(x, y, 96, 2);
      g.fillRect(x, y, 2, 96);
      g.fillStyle = rand() > 0.5 ? "#fff1" : "#06151e15";
      g.fillRect(x + 3, y + 3, 92, 92);
      if (!snow)
        for (const a of [7, 88])
          for (const b of [7, 88]) g.fillRect(x + a, y + b, 3, 3);
    }
  for (let j = 0; j < 112000; j++) {
    g.fillStyle = rand() < 0.5 ? "#06172911" : "#fff2";
    g.fillRect(rand() * 1536, rand() * 2112, rand() * 5, rand() * 2);
  }
  for (const x of [87, 314, 634, 902, 1222, 1449]) {
    g.fillStyle = city ? "#29bceb" : fire ? "#e8af37" : "#6286a8";
    for (let y = 0; y < 2112; y += 66) g.fillRect(x - 2, y, 4, fire ? 56 : 37);
    for (let y = 0; y < 2112; y += 9) g.fillRect(x + 8, y, 10, 2);
  }
  for (const side of [-1, 1]) {
    g.save();
    g.translate(768, 1056 + side * 840);
    if (side < 0) g.rotate(Math.PI);
    g.fillStyle = side > 0 ? "#1782ad" : "#c34131";
    g.beginPath();
    g.arc(0, 0, 107, 0, 6.29);
    g.fill();
    g.fillStyle = "#e5f3fb";
    g.textAlign = "center";
    g.font = "900 57px Arial";
    g.fillText(side > 0 ? "01" : "02", 0, 17);
    g.font = "900 28px Arial";
    g.fillStyle = snow ? "#3a6685" : "#dce2da";
    g.fillText(fields[field].code, 0, -144);
    for (let j = 0; j < 7; j++) {
      g.save();
      g.translate(-90 + j * 30, -202);
      g.transform(1, 0, -0.45, 1, 0, 0);
      g.fillRect(0, 0, 15, 24);
      g.restore();
    }
    g.restore();
  }
  g.globalCompositeOperation = "overlay";
  g.globalAlpha = snow ? 0.24 : 0.58;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 6; j++)
      g.drawImage(photos[1], i * 384, j * 384, 384, 384);
  base.update();
  const water = new StandardMaterial("ground finish", scene);
  water.diffuseTexture = base;
  water.specularPower = 72;
  water.specularColor = color(city ? 0x4775af : 0x202122);
  deck.material = water;
  deck.receiveShadows = true;
  const k = new Kit(),
    bg = new Kit(),
    lit = new Kit(),
    hot = new Kit();
  k.industrial = bg.industrial = true;
  const b = k.box.bind(k),
    c = k.cyl.bind(k);
  const metal = 0x516577,
    coal = 0x253748,
    black = 0x14202d,
    alloy = 0xa9b6bf,
    orange = 0xee671a,
    white = 0xf4f9fa;
  b(0, -1.3, 0, 64, 2.56, 88, coal);
  const signs = new Map<string, StandardMaterial>();
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    dir: number,
    name: string,
  ) {
    if (!signs.has(name)) {
      const tx = new DynamicTexture(
          "district",
          { width: 512, height: 160 },
          scene,
          true,
        ),
        a = tx.getContext() as CanvasRenderingContext2D;
      a.fillStyle = city ? "#241335" : "#142637";
      a.fillRect(0, 0, 512, 160);
      a.fillStyle = city ? "#ff63b1" : snow ? "#9decff" : "#ffac3a";
      a.fillRect(15, 14, 9, 132);
      a.font = "900 103px Arial, Microsoft YaHei";
      a.textAlign = "center";
      a.fillText(name, 266, 116, 431);
      tx.update();
      const m = new StandardMaterial(name, scene);
      m.emissiveTexture = tx;
      m.disableLighting = true;
      m.backFaceCulling = false;
      signs.set(name, m);
    }
    const panel = CreatePlane(name, { width: w, height: h }, scene);
    panel.material = signs.get(name)!;
    panel.position.set(x, y, z);
    panel.rotation.y = dir > 0 ? Math.PI : 0;
  }
  arena.forEach(({ x, z, w, h, d, kind }, idx) => {
    const color = snow
      ? kind === "ice"
        ? 0x9dcfe4
        : 0xd6e0e2
      : fire
        ? kind === "kiln"
          ? 0x9f4227
          : 0x5d5d62
        : kind === "tower"
          ? 0x34324b
          : 0x34496a;
    b(x, h / 2, z, w, h, d, color, 0.18);
    for (const side of [-1, 1]) {
      const f = z + (d * side) / 2,
        X = x + (w * side) / 2;
      for (const a of [-1, 1])
        b(x + (w / 2 - 0.16) * a, h * 0.5, f, 0.33, h, 0.23, coal, 0.05);
      b(X, h * 0.48, z, 0.23, h * 0.92, d * 0.35, coal, 0.073);
      b(X, h * 0.81, z, 0.28, 0.21, d, metal);
      for (const y of [0.24, h - 0.33]) b(x, y, f, w, 0.38, 0.21, coal, 0.034);
      strip(
        idx % 3 || !city ? lit : hot,
        f + side * 0.124,
        h - 0.419,
        w - 0.55,
        0.073,
        x,
      );
      if (snow) {
        b(x, h - 0.006, z, w + 0.09, 0.15, d + 0.1, white, 0.059);
        b(x, h * 0.544, f, w * 0.94, 0.288, 0.125, orange);
        for (let j = 0; j < 4; j++)
          b(
            x - w * 0.369 + 0.201 * j,
            h * 0.546,
            f + 0.071 * side,
            0.091,
            0.275,
            0.044,
            black,
            0,
            0,
            0.4,
          );
        if (kind !== "ice")
          b(x, h * 0.727, f, w * 0.866, h * 0.15, 0.11, black, 0.02);
        for (let j = 0; j < 8; j++)
          b(
            x + (rand() - 0.5) * (w - 0.4),
            h + 0.044,
            f - side * 0.185,
            0.45 + rand() * 0.72,
            0.105 + rand() * 0.15,
            0.44,
            white,
            0.05,
            0.03,
          );
      } else if (fire) {
        for (let j = 0; j < Math.floor(w / 0.52); j++)
          b(
            x - w / 2 + 0.29 + j * 0.52,
            h * 0.53,
            f,
            0.116,
            h - 0.74,
            0.136,
            metal,
            0.035,
          );
        for (const y of [0.523, 0.834])
          c(X, y, z, 0.151, d, steelTone(y), "z", 10);
        b(x, h * 0.466, f, w * 0.672, h * 0.52, 0.243, black, 0.047);
        for (let j = 0; j < 5; j++)
          strip(
            lit,
            f + side * 0.144,
            h * (0.305 + j * 0.077),
            w * 0.565,
            0.031,
            x,
          );
      } else {
        b(x, h * 0.47, f, w * 0.877, h * 0.49, 0.108, black, 0.062);
        for (let j = 0; j < 7; j++)
          b(
            x,
            h * 0.281 + j * 0.173,
            f + side * 0.069,
            w * 0.84,
            0.059,
            0.064,
            metal,
          );
        for (let j = 0; j < 4; j++)
          hot.box(
            X + side * 0.151,
            h * 0.466,
            z + (j - 1.5) * 0.39,
            0.039,
            h * 0.536,
            0.084,
            white,
          );
      }
      if (w > 3.9)
        sign(
          x,
          h * 0.589,
          f + 0.182 * side,
          Math.min(3.68, w * 0.613),
          Math.min(0.922, h * 0.27),
          side,
          city
            ? ["東区 09", "機甲", "NOVA", "零号線"][idx % 4]
            : snow
              ? "RX–" + (idx + 10)
              : "F–" + (idx + 12),
        );
    }
  });
  function steelTone(y: number) {
    return y > 0.6 ? orange : metal;
  }
  for (const { x, y, z, w, h, d } of bridges) {
    b(x, y - h / 2, z, w, h, d, coal, 0.047);
    // Overhead suspension stays leave the traversable area below the deck clear.
    for (const s of [-1, 1]) {
      const support = new V(33 * Math.sign(x || s), y + 6, z + s * (d / 2 + 2));
      bg.box(
        support.x,
        (y + 6) / 2,
        support.z,
        0.51,
        y + 6,
        0.58,
        metal,
        0.066,
      );
      bg.box(support.x, y + 5.166, support.z, 0.74, 1.557, 0.78, orange, 0.071);
      const end = new V(x + s * w * 0.496, y - 0.09, z + s * d * 0.46);
      bg.beam(support, end, 0.065, black);
      bg.beam(support.add(new V(0, -0.57, 0)), end, 0.046, metal);
    }
    for (const s of [-1, 1]) {
      strip(hot, z + s * d * 0.5, y - 0.24, w, 0.11, x);
      strip(lit, z, y - 0.25, 0.119, d, x + w * 0.5 * s);
      for (let i = 0; i < w; i += 0.65)
        b(x - w * 0.5 + i, y - 0.234, z, 0.112, 0.368, d + 0.07, metal);
    }
  }
  const solids = k.mesh(paint, "fortifications");

  const spinners: ReturnType<Kit["mesh"]>[] = [];
  for (const a of [-1, 1]) {
    for (let j = -4; j <= 4; j++) {
      const x = j * 14 + 3,
        z = a * (59 + rand() * 17),
        H = 8 + rand() * 19;
      if (snow) {
        if (j % 3 !== 0) continue;
        bg.cyl(x, 7, z, 1.157, 21, white, "y", 14, 0.61);
        for (let i = 0; i < 4; i++)
          bg.cyl(x, 5 + i * 2, z, 1.118, 0.78, orange, "y", 14);
        const blades = new Kit();
        for (let i = 0; i < 3; i++) {
          const f = i * 2.094;
          blades.box(
            5 * Math.sin(f),
            5 * Math.cos(f),
            0,
            0.674,
            10,
            0.25,
            white,
            0.11,
            0,
            -f,
          );
          blades.box(
            9 * Math.sin(f),
            9 * Math.cos(f),
            0,
            0.702,
            1,
            0.284,
            orange,
            0.091,
            0,
            -f,
          );
        }
        blades.cyl(0, 0, 0, 0.92, 2.24, metal, "z", 16);
        const blade = blades.mesh(paint, "turbine");
        blade.position.set(x, 16, z - 1.4 * a);
        spinners.push(blade);
      } else if (fire) {
        bg.cyl(x, H / 2 - 4, z, 2.39, H, coal, "y", 14, 0.62);
        for (let i = 0; i < 7; i++)
          bg.cyl(
            x,
            H - 5 - i * 1.14,
            z,
            1.65 + i * 0.063,
            0.411,
            i % 2 ? orange : metal,
            "y",
            14,
          );
        hot.cyl(x, H - 3.94, z, 1.51, 0.22, white, "y", 14);
        for (const v of [-1, 1])
          bg.box(x + 2.36 * v, H / 2 - 4, z, 0.235, H, 0.24, steelTone(0.33));
      } else {
        bg.box(x, H / 2 - 4, z, 9, H, 9, black, 0.27);
        for (let i = 0; i < 16; i++)
          strip(i % 3 ? lit : hot, z - a * 4.57, i * 1.65, 7, 0.057, x);
      }
    }
    for (let j = 0; j < 10; j++) {
      const x = a * (38 + rand() * 10),
        z = j * 12 - 54,
        H = 7 + rand() * 34;
      if (city) {
        bg.box(x, H * 0.5 - 12, z, 8, H + 14, 9, coal, 0.26);
        for (let n = 0; n < 10; n++)
          (j % 2 ? lit : hot).box(
            x - 4.078 * a,
            H * 0.065 * n,
            z,
            0.079,
            0.086,
            6,
            white,
          );
        (j % 2 ? hot : lit).box(
          x - 4.05 * a,
          H * 0.36,
          z + 3.51,
          0.16,
          H,
          0.182,
          white,
        );
      } else if (snow) {
        bg.cyl(x, rand() * 3 - 4, z, 4 + rand() * 6, 9, 0x95bed2, "y", 7, 0.82);
        bg.cyl(x, 3, z, 5 + rand() * 3, 0.8, white, "y", 8, 0.87);
      } else {
        bg.box(x, 3, z, 7, H * 0.71, 6, coal, 0.173);
        for (let n = 0; n < 3; n++)
          bg.cyl(
            x - 3 * a,
            3,
            z + n * 0.68,
            0.342,
            H * 0.76,
            n === 1 ? orange : metal,
            "y",
          );
        lit.box(x - 3.57 * a, 6, z - 1, 0.16, 13, 0.433, white);
      }
    }
    if (snow) {
      const globe = CreateSphere("radar", { diameter: 11, segments: 9 }, scene);
      globe.material = paint;
      globe.position.set(a * 22, 10, 56 * a);
      bg.cyl(22 * a, 3, 56 * a, 5.76, 10, white, "y", 16);
      bg.cyl(22 * a, 7, 56 * a, 6.08, 0.66, orange, "y", 16);
    } else if (city) {
      for (const u of [-1, 1]) {
        bg.box(u * 29, 10, a * 28, 1.23, 20, 1.38, coal);
        bg.box(u * 31, 13, a * 28, 3, 1, 20, black);
        sign(
          u * 27.6,
          15,
          a * 28 - 0.8 * a,
          12,
          3.3,
          -a,
          u < 0 ? "星港重工" : "NIGHT RUN",
        );
      }
      bg.box(0, 11, a * 45, 91, 0.987, 2, black);
      strip(hot, a * 43.92, 10.9, 91, 0.12);
    } else {
      for (const u of [-1, 1]) {
        bg.cyl(u * 30, 9, 0, 0.633, 90, metal, "z", 18);
        bg.box(u * 33, 8, a * 16, 1.36, 16, 2, coal);
        bg.beam(
          new V(u * 33, 4, a * 16),
          new V(u * 29, 9, a * 16),
          0.37,
          orange,
        );
      }
      bg.box(0, 14, a * 40, 74, 1, 2.87, coal);
      for (let j = -5; j <= 5; j++)
        bg.beam(
          new V(j * 6, 14, 40 * a),
          new V(j * 6 + 3.1, 17, 40 * a),
          0.23,
          orange,
        );
      bg.box(0, 17, a * 40, 76, 0.4, 1, metal);
    }
  }
  const distant = bg.mesh(paint, "district");
  const bulbs = lit.mesh(bright, "navigation strips"),
    bars = hot.mesh(accent, "district strips");
  const mirror = new MirrorTexture("wet road", 512, scene, false);
  mirror.mirrorPlane = new Plane(0, -1, 0, 0.015);
  mirror.renderList = [sky, solids, bulbs, bars, distant];
  mirror.refreshRate = 5;
  mirror.level = city ? 0.245 : snow ? 0.035 : 0.067;
  water.reflectionTexture = mirror;
  const rings = [-35, 0, 35].map((z) => {
    const ring = CreateTorus(
      "zone",
      { diameter: z ? 8.8 : 6, thickness: 0.146, tessellation: 72 },
      scene,
    );
    ring.position.set(0, 0.095, z);
    ring.material = glow(z < 0 ? 0x10c2fe : z ? 0xff3824 : 0xffcc27, 1.8);
    return ring;
  });
  const weather = new Kit();
  for (let i = 0; i < 780; i++) {
    const x = rand() * 68 - 34,
      y = rand() * 25,
      z = rand() * 91 - 45;
    const w = city ? 0.012 : 0.022 + rand() * 0.032;
    weather.box(
      x,
      y,
      z,
      w,
      city ? 0.512 : fire ? 0.087 : w,
      w,
      white,
      0,
      0.104,
      city ? 0.158 : 0,
    );
  }
  const motes = weather.mesh(
    glow(fire ? 0xff5606 : city ? 0x78c9fa : white, fire ? 2 : 0.88),
    "atmosphere",
  );
  motes.visibility = city ? 0.38 : 0.83;
  const twins = motes.clone("atmosphere layer", null, true);
  const signsMesh = pads.map((q) => {
    const disk = CreateTorus(
      "pad",
      { diameter: fire ? 6.8 : 5.1, thickness: 0.144, tessellation: 48 },
      scene,
    );
    disk.position.set(q.x, 0.11, q.z);
    disk.material = glow(snow ? 0x16d4ff : fire ? 0xfc5b0e : 0xdd36ff, 2);
    const kit = new Kit();
    for (let j = 0; j < 12; j++) {
      const ang = (j * Math.PI) / 6,
        r = fire ? 2.9 : 1.944;
      kit.box(
        Math.cos(ang) * r,
        0,
        Math.sin(ang) * r,
        0.27,
        0.035,
        0.27,
        white,
      );
    }
    if (!fire)
      for (let j = -1; j < 2; j++)
        for (const s of [-1, 1])
          kit.beam(
            new V(0, 0, j * 0.65 + 0.38),
            new V(s * 0.94, 0, j * 0.65 - 0.06),
            0.068,
            white,
          );
    const arrow = kit.mesh(disk.material, "pad glyph");
    arrow.position.set(q.x, 0.105, q.z);
    return { disk, arrow };
  });
  const details = {
    skyline: distant,
    update(time: number, _pos: Point, quality: number) {
      for (const spinner of spinners) spinner.rotation.z = time * 0.441;
      const y = (time * (fire ? 3 : city ? 19 : 2)) % 25;
      motes.position.y = fire ? y : -y;
      twins.position.y = motes.position.y + (fire ? -25 : 25);
      motes.position.x = twins.position.x = 3 * Math.sin(time * 0.75);
      motes.setEnabled(!!quality);
      twins.setEnabled(!!quality);
      for (const { disk, arrow } of signsMesh) {
        disk.position.y = 0.104 + 0.031 * Math.sin(3 * time);
        arrow.rotation.y = time * 0.51;
        if (fire) {
          const phase = time % 10;
          (disk.material as StandardMaterial).emissiveColor = color(
            phase >= 6 ? 0xff1705 : 0xfb8617,
          ).scale(phase >= 6 ? 1.8 + Math.sin(15 * time) : 0.74);
          arrow.scaling.setAll(
            phase > 6 && phase < 8.25 ? (8.25 - phase) / 2.25 : 1,
          );
        }
      }
    },
  };
  return {
    details,
    solids,
    mirror,
    water,
    rings,
    deck,
    sky,
    sea: deck,
    distant,
  };
}
