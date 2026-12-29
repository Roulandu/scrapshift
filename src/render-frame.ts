import { tuning } from "./drive";
import { serviceBay } from "./bay";
import { sectors } from "./arena";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 as V, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { color } from "./dock";
import { Match, Mech } from "./match";
import { p, offset, clamp, distance } from "./arena";
import type { View } from "./render";

function relayBeacon(view: View, g: Match, preview: Mech | undefined) {
  if (g.relay && !preview && !view.relayRings.length) {
    for (let i = 1; i <= 2; i++) {
      const r = CreateTorus(
        "relay-" + i,
        { diameter: 8, thickness: 0.16, tessellation: 48 },
        view.scene,
      );
      r.position.set(sectors[i].x, 0.13, sectors[i].z);
      r.material = view.glow(0x29edff);
      view.relayRings.push(r);
    }
  }
}

export function switchBay(view: View, preview: Mech | undefined) {
  if (view.garage !== !!preview) {
    if (preview) {
      view.bay ??= serviceBay(view);
      view.bayLights = view.scene.lights.slice(0, 3).map((l) => l.intensity);
      view.scene.lights[0].intensity = 0.332;
      view.sun.intensity = 4.36;
      view.scene.lights[2].intensity = 3.07;
      view.shadow.bias = 0.00016;
      view.sun.shadowFrustumSize = 13;
      view.sun.forceProjectionMatrixCompute();
    } else {
      view.bayLights?.forEach(
        (val, i) => (view.scene.lights[i].intensity = val),
      );
      view.sun.shadowFrustumSize = 111;
      view.sun.forceProjectionMatrixCompute();
      view.shadow.bias = 0.00045;
    }
    view.bay?.setEnabled(!!preview);
    view.map.solids.setEnabled(!preview);
    view.map.deck.setEnabled(!preview);
    view.map.sky.setEnabled(!preview);
    view.map.distant.setEnabled(!preview);
    view.map.sea.setEnabled(!preview);
  }
}

export function previewCamera(
  view: View,
  cam: FreeCamera,
  preview: Mech,
  dt: number,
) {
  cam.position.set(0, 0.97 + view.hangarTilt, -5.87 + view.hangarZoom);
  cam.setTarget(new V(0, 1.963 + 0.355 * view.hangarZoom, 0));
  cam.fov =
    innerWidth > innerHeight
      ? Math.max(0.873, (1.326 * innerHeight) / innerWidth)
      : 1.36;
  if (innerWidth <= innerHeight)
    cam.setTarget(new V(0, 0.04 + 0.4 * view.hangarZoom, 0));
  preview.pos = p(
    innerWidth > innerHeight
      ? Math.min(
          1.54,
          ((innerWidth * 0.14 + Math.max(0, 376 - innerWidth * 0.29) * 0.5) /
            innerHeight) *
            5.24,
        ) *
          (1 - view.hangarZoom * 0.14)
      : 0,
    0,
    0,
  );
  if (view.orbit) view.angle += dt * 0.59;
  view.bay!.position.x = preview.pos.x;
  view.optics.pipe.depthOfField.focusDistance = 1000 * (5.68 - view.hangarZoom);
  preview.yaw = view.angle;
  view.rigs[0].update(preview, 0, dt);
  view.map.rings[1].setEnabled(false);
}

export function pilotCamera(
  view: View,
  m: Mech,
  dt: number,
  shake: number,
  cam: FreeCamera,
) {
  view.map.rings[1].setEnabled(true);
  view.zoom = clamp(
    view.zoom + ((m.focused && !m.dead ? 1 : -1) * dt) / tuning.ads,
    0,
    1,
  );
  const smooth = view.zoom * view.zoom * (3 - 2 * view.zoom);
  const { pos, dir, close } = view.camera(m, dt),
    r = () => view.shake * (Math.random() - 0.5) * shake;
  if (view.rigs[0].lastVy < -5 && m.vy === 0)
    view.footShock = Math.min(0.17, -view.rigs[0].lastVy * 0.009);
  cam.position.set(
    pos.x + r(),
    pos.y + r() - view.footShock * shake * (1 - view.zoom),
    pos.z + r(),
  );
  view.footShock *= Math.exp(-20 * dt);
  cam.setTarget(cam.position.add(new V(dir.x, dir.y, dir.z)));
  view.dashLens +=
    (+(m.dash > 0) - view.dashLens) * (1 - Math.exp(-dt * (m.dash ? 22 : 9)));
  view.lensKick *= Math.exp(-dt * 17);
  view.rollImpulse *= Math.exp(-dt * 15);
  const gait = Math.cos(m.stride) * Math.min(m.speed / 8, 1) * (1 - smooth);
  cam.rotation.z =
    shake * (view.rollImpulse + gait * 0.0052 - view.rigs[0].yawLag * 0.029);
  cam.fov =
    (0.84 + view.config.lens * 0.005) * (1 - 0.405 * smooth) +
    view.config.dynamic *
      (view.dashLens * 0.105 +
        view.rigs[0].skid * 0.045 +
        view.lensKick * (1 - 0.72 * smooth));
  view.shake *= Math.exp(-14 * dt);
  const decay = Math.exp(-view.spring * dt),
    v = view.kickV + view.spring * view.kick;
  view.kick = (view.kick + v * dt) * decay;
  view.kickV = (view.kickV - view.spring * v * dt) * decay;
  view.side *= Math.exp(-14 * dt);
  view.spread *= Math.exp(-8 * dt);

  return { close, smooth };
}

export function posePilots(
  view: View,
  g: Match,
  close: boolean,
  m: Mech,
  dt: number,
  smooth: number,
) {
  for (const b of g.bots) {
    if (!b.id && close && view.boom < 0.24) view.rigs[0].root.setEnabled(false);
    else
      view.rigs[b.id].update(
        b,
        (!b.id || b.size > 1) && view.quality
          ? 0
          : distance(m.pos, b.pos) >
              (view.rigs[b.id].key.endsWith("/2") ? 32 : 38)
            ? 2
            : 1,
        dt,
      );
  }
  const fade = clamp((view.boom - 0.24) * 3.5, 0, 1);
  // Clear the sightline without moving either the reticle ray or the weapon socket.
  const pilot = view.rigs[0];
  const right = pilot.node("right"),
    left = pilot.node("left");
  const opacity =
    1 -
    0.94 *
      smooth *
      clamp(
        (0.96 - view.boom) * 3.2 + 1 - Math.abs(view.sideBlend) * 1.65,
        0,
        1,
      );
  for (const mesh of pilot.parts) {
    const shoulder =
      mesh === right ||
      mesh.parent === right ||
      mesh === left ||
      mesh.parent === left
        ? opacity
        : 1;
    mesh.visibility = fade * shoulder;
  }
}

export function salvageMeshes(view: View, g: Match) {
  for (const [id, item] of view.loot)
    if (!g.drops.some((d) => d.id === id)) {
      item.dispose();
      view.loot.delete(id);
    }
  for (const d of g.drops) {
    if (!view.loot.has(d.id)) {
      const id = Math.max(0, d.owner);
      const item = view.piece(d.gear, id, 1, 1);
      if (d.gear === "gat") {
        const barrels = view.piece("rotor", id, 1, 1);
        barrels.parent = item;
        barrels.position.z = 0.813;
      }
      item.scaling.setAll(d.owner < 0 ? 0.54 : 0.72);
      item.rotationQuaternion = Quaternion.Identity();
      view.loot.set(d.id, item);
    }
    const item = view.loot.get(d.id)!;
    item.position.copyFromFloats(
      d.pos.x,
      d.pos.y +
        (d.owner < 0 ? 0.76 + Math.sin(view.time * 2 + d.id) * 0.09 : 0.18),
      d.pos.z,
    );
    if (d.owner >= 0) {
      const q = d.body.rotation();
      item.rotationQuaternion!.copyFromFloats(q.x, q.y, q.z, q.w);
    } else
      Quaternion.RotationYawPitchRollToRef(
        view.time * 1.1 + d.id,
        0,
        0,
        item.rotationQuaternion!,
      );
  }
}

export function targetOutline(
  view: View,
  preview: Mech | undefined,
  m: Mech,
  g: Match,
) {
  const reticle =
    !preview && !m.dead && view.zoom > 0.45 ? view.aim(g) : undefined;
  const frame = reticle?.target
    ? view.rigs[reticle.target.id].mount(reticle.part)
    : undefined;
  if (view.outlined !== frame) {
    if (view.outlined && !view.outlined.isDisposed())
      view.outlined.renderOutline = false;
    view.outlined = frame;
    if (frame) {
      frame.outlineColor = color(0xffb224);
      frame.outlineWidth = 0.034;
      frame.renderOutline = true;
    }
  }
}

export function relayMarker(view: View, preview: Mech | undefined, g: Match) {
  const zone = view.map.rings[1];
  zone.setEnabled(!preview && (g.mode === 0 || g.mode === 2));
  zone.position.set(
    g.mode === 2 ? g.zone.x : 0,
    0.125,
    g.mode === 2 ? g.zone.z : 0,
  );
  zone.scaling.setAll(g.mode === 2 ? 1.7667 : g.priming ? 7 / 3 : 1);
  relayBeacon(view, g, preview);
  for (const r of view.relayRings)
    r.setEnabled(!preview && g.needsRelay && !!g.carrier);
  zone.material = view.glow(
    g.mode !== 2 || g.occupation < 0
      ? 0xffc126
      : g.occupation === 0
        ? 0x12ddff
        : g.occupation === 1
          ? 0xff4621
          : 0xf074fb,
  );
}

export function zoneLights(view: View, g: Match, preview: Mech | undefined) {
  for (let i = 0; i < 3; i++) {
    const mark = g.bombs[i],
      line = view.columns[i],
      ring = view.blast[i];
    line.setEnabled(!preview && !!mark);
    ring.setEnabled(!preview && !!mark);
    if (mark) {
      ring.position.set(mark.pos.x, mark.pos.y + 0.107, mark.pos.z);
      line.position.set(mark.pos.x, mark.pos.y + 15.5, mark.pos.z);
      line.scaling.x = line.scaling.z =
        1 + clamp(1 - (mark.at - g.clock), 0, 1) * 6;
      ring.visibility = 0.8 + 0.2 * Math.sin(g.clock * 24);
    }
  }
}

export function pickupMarkers(view: View, g: Match, preview: Mech | undefined) {
  for (let i = 0; i < Math.max(view.beacons.length, g.tags.length); i++) {
    const tag = g.tags[i];
    if (!view.beacons[i]) {
      const chip = CreateCylinder(
        "bounty",
        { height: 0.22, diameter: 1.19, tessellation: 6 },
        view.scene,
      );
      const inset = CreateCylinder(
        "processor",
        { height: 0.31, diameter: 0.79, tessellation: 6 },
        view.scene,
      );
      inset.material = view.mat;
      inset.parent = chip;
      view.beacons.push(chip);
    }
    const coin = view.beacons[i];
    coin.setEnabled(!!tag && !preview);
    if (tag) {
      coin.rotation.set(1.57, view.time * 2.4, 0);
      coin.material = view.glow(tag.team ? 0xffb720 : 0x23dfff);
      coin.position.set(
        tag.pos.x,
        tag.pos.y + 1.16 + Math.sin(view.time * 4 + i) * 0.151,
        tag.pos.z,
      );
    }
  }
}

export function updateEffects(
  view: View,
  preview: Mech | undefined,
  g: Match,
  dt: number,
) {
  if (preview) {
    const key = view.fx.lights[0];
    key.position.set(-1 + Math.sin(view.time * 0.46) * 1.6, 4.8, -3.74);
    key.diffuse = color(0xffdfb9);
    key.range = 11;
  }
  const c = g.carrier
    ? offset(g.carrier.pos, g.carrier.yaw, 0, 3.96, -0.56)
    : g.core;
  view.core.position.set(
    c.x,
    c.y + (g.carrier ? 0 : 1.57 + Math.sin(view.time * 3) * 0.12),
    c.z,
  );
  view.core.rotation.y = view.time * 2;
  view.fx.tick(g, dt, !!preview);
  if (preview) {
    view.fx.lights[0].intensity = 31;
    view.fx.lights[0].diffuse = color(0xffd7af);
    const edge = view.fx.lights[1];
    edge.position.set(4, 3.75, -1.47);
    edge.range = 8;
    edge.intensity = 22;
    edge.diffuse = color(0xa0dbff);
  }
}
