import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import type { Camera } from "@babylonjs/core/Cameras/camera";
import type { Rig } from "./rig";

// Only distort the resolved scene in two small ellipses downstream of the nozzles.
// The HUD lives on a second canvas and never passes through this effect.
ShaderStore.ShadersStore.exhaustPixelShader = `
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec4 jets;
uniform vec4 heat;
void main(){
 vec2 p=vUV;
 vec2 a=(p-jets.xy)*heat.xy;
 vec2 b=(p-jets.zw)*heat.xy;
 float w=max(0.,1.-min(dot(a,a),dot(b,b)));
 vec2 flow=sin(p.yx*vec2(206.,313.)+heat.z+sin(p*133.-heat.z*1.4));
 gl_FragColor=texture2D(textureSampler,p+flow*(w*w*heat.w));
}`;
ShaderStore.ShadersStoreWGSL.exhaustPixelShader = `
varying vUV: vec2f;
var textureSamplerSampler: sampler;
var textureSampler: texture_2d<f32>;
uniform jets: vec4f;
uniform heat: vec4f;
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {
 let p=input.vUV;
 let a=(p-uniforms.jets.xy)*uniforms.heat.xy;
 let b=(p-uniforms.jets.zw)*uniforms.heat.xy;
 let w=max(0.,1.-min(dot(a,a),dot(b,b)));
 let flow=sin(p.yx*vec2f(206.,313.)+vec2f(uniforms.heat.z)+sin(p*133.-vec2f(uniforms.heat.z*1.4)));
 fragmentOutputs.color=textureSample(textureSampler,textureSamplerSampler,p+flow*(w*w*uniforms.heat.w));
}`;
export class Exhaust {
  pass: PostProcess;
  attached = false;
  phase = 0;
  constructor(
    private cam: Camera,
    private rig: Rig,
  ) {
    const scene = cam.getScene(),
      engine = scene.getEngine();
    this.pass = new PostProcess("jet refraction", "exhaust", {
      size: 1,
      engine,
      uniforms: ["jets", "heat"],
      samplingMode: 2,
      shaderLanguage: engine.isWebGPU ? 1 : 0,
    });
    this.pass.onApply = (effect) => {
      const vp = cam.viewport.toGlobal(1, 1);
      const project = (side: number) => {
        const flame = rig.node("jet" + side)!;
        const tail = Vector3.TransformCoordinates(
          new Vector3(0, -0.165, 0),
          flame.getWorldMatrix(),
        );
        return Vector3.Project(
          tail,
          Matrix.IdentityReadOnly,
          scene.getTransformMatrix(),
          vp,
        );
      };
      const a = project(-1),
        b = project(1),
        aspect = engine.getAspectRatio(cam);
      const size = Math.min(
        0.13,
        Math.max(0.052, Math.abs(b.x - a.x) * aspect * 0.55),
      );
      effect.setFloat4("jets", a.x, 1 - a.y, b.x, 1 - b.y);
      effect.setFloat4("heat", aspect / size, 0.56 / size, this.phase, 0.00245);
    };
    scene.onDisposeObservable.addOnce(() => this.pass.dispose());
  }
  update(enabled: boolean, time: number) {
    this.phase = (time * 21) % (20 * Math.PI);
    const on =
      enabled &&
      !!this.rig.node("jet1")?.isEnabled() &&
      !!this.rig.node("jet-1")?.isEnabled() &&
      this.pass.isReady();
    if (this.attached === on) return;
    if (on) this.cam.attachPostProcess(this.pass);
    else this.cam.detachPostProcess(this.pass);
    this.attached = on;
  }
}
