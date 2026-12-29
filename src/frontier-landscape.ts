import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Kit } from "./model";
import type { Site } from "./frontier";

function windmill(site: Site, x: number, z: number, a: number) {
  const { paint, bg, metal, orange, white, spinners } = site;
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
}

function skyline(site: Site, a: number) {
  const {
    snow,
    fire,
    rand,
    strip,
    bg,
    lit,
    hot,
    metal,
    coal,
    black,
    orange,
    white,
    steelTone,
  } = site;
  for (let j = -4; j <= 4; j++) {
    const x = j * 14 + 3,
      z = a * (59 + rand() * 17),
      H = 8 + rand() * 19;
    if (snow) {
      if (j % 3 !== 0) continue;
      windmill(site, x, z, a);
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
}

function outskirts(site: Site, a: number) {
  const { snow, city, rand, bg, lit, hot, metal, coal, orange, white } = site;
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
}

function landmarks(site: Site, a: number) {
  const {
    scene,
    paint,
    snow,
    city,
    strip,
    bg,
    hot,
    metal,
    coal,
    black,
    orange,
    white,
    sign,
  } = site;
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
      bg.beam(new V(u * 33, 4, a * 16), new V(u * 29, 9, a * 16), 0.37, orange);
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

export function landscape(site: Site) {
  for (const a of [-1, 1]) {
    skyline(site, a);
    outskirts(site, a);
    landmarks(site, a);
  }
}
