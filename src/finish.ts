import horizons from "../assets/horizons.webp?inline";
import { field } from "./arena";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import "@babylonjs/core/Materials/Textures/baseTexture.polynomial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent";
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent";
import "@babylonjs/core/Rendering/depthRendererSceneComponent";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { Camera } from "@babylonjs/core/Cameras/camera";
import alb from "../assets/albedo.webp?inline";
import orm from "../assets/orm.webp?inline";
import normal from "../assets/normal.webp?inline";
import emission from "../assets/emit.webp?inline";
import sky from "../assets/sky.webp?inline";
import slab from "../assets/concrete.webp?inline";
export async function images() {
  return Promise.all(
    [sky, slab, horizons].map(async (url) => {
      const i = new Image();
      i.src = url;
      await i.decode();
      return i;
    }),
  );
}
// Hemispherical sky over dark shipyard silhouettes. Roughness selects the prefiltered mip chain.
function harborProbe(scene: Scene, img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 320;
  const c = canvas.getContext("2d")!;
  if (field)
    c.drawImage(
      img,
      0,
      ((field - 1) * img.height) / 3 + 3,
      img.width,
      img.height * 0.22,
      0,
      0,
      1024,
      320,
    );
  else c.drawImage(img, 0, 0, 1024, 320);
  const data = c.getImageData(0, 0, 1024, 320).data,
    N = 128;
  const faces = cubeFaces(N, data);
  const cube = new RawCubeTexture(scene, faces, N, 5, 0, true, false, 3);
  cube.gammaSpace = true;
  cube.lodGenerationScale = 0.78;
  cube.lodGenerationOffset = 0;
  scene.environmentTexture = cube;
  scene.environmentIntensity = [1.04, 1.06, 0.96, 0.97][field];
}
export function enamel(scene: Scene, img: HTMLImageElement) {
  harborProbe(scene, img);
  const m = new PBRMaterial("maritime coatings", scene);
  const texture = (url: string, linear = true) => {
    const t = new Texture(url, scene, false, false, 3);
    t.gammaSpace = !linear;
    t.anisotropicFilteringLevel = 4;
    return t;
  };
  m.albedoTexture = texture(alb, false);
  m.bumpTexture = texture(normal);
  m.bumpTexture.level = 0.71;
  m.metallicTexture = texture(orm);
  m.metallic = 1;
  m.roughness = 1;
  m.useRoughnessFromMetallicTextureAlpha = false;
  m.useRoughnessFromMetallicTextureGreen = true;
  m.useMetallnessFromMetallicTextureBlue = true;
  m.useAmbientOcclusionFromMetallicTextureRed = true;
  m.emissiveTexture = texture(emission);
  m.emissiveColor = new Color3(0.18, 1.58, 2.13);
  m.maxSimultaneousLights = 5;
  m.specularIntensity = 1.34;
  return m;
}
export function lettering(scene: Scene, label: string, warning = false) {
  const t = new DynamicTexture(label, { width: 512, height: 256 }, scene, true);
  const a = t.getContext() as CanvasRenderingContext2D;
  a.fillStyle = warning ? "#ffc53c" : "#fff8e2";
  a.font = "900 231px Arial";
  a.textAlign = "center";
  if (warning) {
    a.fillRect(0, 0, 512, 256);
    a.fillStyle = "#15202b";
    for (let i = -1; i < 7; i++) {
      a.beginPath();
      a.moveTo(i * 96, 256);
      a.lineTo(i * 96 + 108, 0);
      a.lineTo(i * 96 + 154, 0);
      a.lineTo(i * 96 + 46, 256);
      a.fill();
    }
  } else {
    a.fillText(label, 256, 213, 492);
    a.clearRect(0, 119, 512, 6);
  }
  for (let j = 0; j < 3700; j++)
    a.clearRect(
      Math.random() * 512,
      Math.random() * 256,
      Math.random() * 5,
      Math.random() * 3,
    );
  t.hasAlpha = true;
  t.update();
  const mat = new StandardMaterial(label, scene);
  mat.diffuseTexture = t;
  mat.useAlphaFromDiffuseTexture = true;
  mat.backFaceCulling = false;
  mat.specularColor = Color3.Black();
  return mat;
}
export class Optics {
  pipe: DefaultRenderingPipeline;
  ao?: SSAO2RenderingPipeline;
  aoOn = false;
  dof = false;
  constructor(
    public scene: Scene,
    public camera: Camera,
  ) {
    const pipe = (this.pipe = new DefaultRenderingPipeline(
      "optics",
      true,
      scene,
      [camera],
    ));
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.21;
    ip.contrast = 1.04;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 0.72;
    ip.vignetteStretch = 0.4;
    pipe.bloomThreshold = 1.05;
    pipe.bloomWeight = 0.21;
    pipe.bloomKernel = 42;
    pipe.fxaaEnabled = true;
    pipe.depthOfField.focalLength = 58;
    pipe.depthOfField.fStop = 2.5;
    pipe.depthOfField.focusDistance = 5900;
  }
  apply(q: number) {
    const scene = this.scene;
    if (q === 2 && !this.ao && SSAO2RenderingPipeline.IsSupported) {
      this.ao = new SSAO2RenderingPipeline(
        "ao",
        scene,
        { ssaoRatio: 0.5, blurRatio: 0.5 },
        [this.camera],
        true,
      );
      this.ao.radius = 0.79;
      this.ao.totalStrength = 0.8;
      this.ao.samples = 12;
      this.ao.base = 0.09;
      this.ao.expensiveBlur = false;
      this.aoOn = true;
    }
    if (this.ao && this.aoOn !== (q === 2)) {
      this.aoOn = q === 2;
      if (this.aoOn)
        scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline(
          "ao",
          this.camera,
        );
      else
        scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(
          "ao",
          this.camera,
        );
    }
    this.pipe.bloomEnabled = q !== 0;
  }
  focus(on: boolean) {
    if (this.dof !== on) {
      this.dof = on;
      this.pipe.depthOfFieldEnabled = on;
    }
  }
}

function cubeFaces(N: number, data: ImageDataArray) {
  const faces = Array.from({ length: 6 }, (_, f) => {
    const a = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const u = (2 * ((i % N) + 0.5)) / N - 1,
        v = (2 * (Math.floor(i / N) + 0.5)) / N - 1;
      const [x, y, z] = [
        [1, -v, -u],
        [-1, -v, u],
        [u, 1, v],
        [u, -1, -v],
        [u, -v, 1],
        [-u, -v, -1],
      ][f];
      const h = y / Math.hypot(x, y, z),
        t = Math.atan2(x, z) + Math.PI;
      const X = Math.floor(t * 326) % 1024,
        Y = Math.max(0, Math.floor(318 - h * 341)),
        j = 4 * (Y * 1024 + X);
      const crane =
        !field &&
        ((Math.sin(2 * t) > 0.2 && Math.abs(0.34 - h) < 0.03) ||
          (Math.sin(11 * t) > 0.978 && h < 0.36));
      const low = h < 0.08 + 0.09 * Math.sin(Math.floor(t * 13));
      const rgb =
        h < -0.09
          ? [95, 105, 113]
          : crane
            ? [194, 96, 42]
            : low
              ? [45, 55, 65]
              : [data[j], data[j + 1], data[j + 2]];
      // Narrow cool sky and warm hangar reflections on polished barrel edges.
      if (
        !field &&
        (Math.abs(h - 0.58) < 0.065 || (Math.sin(8 * t) > 0.915 && h > -0.41))
      ) {
        rgb[0] = 248;
        rgb[1] = 222;
        rgb[2] = 190;
      }
      a.set([...rgb, 255], 4 * i);
    }
    return a;
  });

  return faces;
}
