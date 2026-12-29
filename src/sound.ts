import type { Effect, Mech } from "./match";
import { distance, clear } from "./arena";
export class Sound {
  context?: AudioContext;
  noise?: AudioBuffer;
  volume = 0.45;
  voices = 0;
  // Reserve headroom for the pilot and objective cues when many impacts overlap.
  private voiceLimit = 96;
  master?: DynamicsCompressorNode;
  bus?: GainNode;
  echo?: DelayNode;
  motor?: OscillatorNode;
  throttle?: GainNode;
  wind?: GainNode;
  lowpass = 18000;
  rotor?: OscillatorNode;
  spin?: GainNode;
  lastGat = -2;
  lastT = 0;
  speed = 0;
  ambience(m?: Mech, active = false) {
    const c = this.context;
    if (!c || !this.wind || !this.motor || !this.throttle) return;
    const t = c.currentTime,
      volume = active ? this.volume : 0;
    this.wind.gain.setTargetAtTime(0.065 * volume, t, 0.17);
    if (this.spin && this.rotor) {
      const spinning = t - this.lastGat < 0.15 && active;
      const dt = Math.min(0.06, t - this.lastT);
      this.lastT = t;
      this.speed = spinning
        ? Math.min(1, this.speed + dt * 2.65)
        : Math.max(0, this.speed - dt * 1.94);
      this.rotor.frequency.setTargetAtTime(64 + this.speed * 217, t, 0.044);
      this.spin.gain.setTargetAtTime(this.speed * volume * 0.065, t, 0.042);
    }
    const thrust = m?.boost || m?.dash;
    this.motor.frequency.setTargetAtTime(
      thrust ? 116 : 34 + (m?.speed || 0) * 2.9,
      t,
      0.09,
    );
    this.throttle.gain.setTargetAtTime(
      (thrust ? 0.118 : 0.022) * volume,
      t,
      0.073,
    );
  }
  start() {
    if (!this.context) {
      const c = (this.context = new AudioContext());
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      this.master = c.createDynamicsCompressor();
      this.master.threshold.value = -13;
      this.master.ratio.value = 5;
      this.master.connect(c.destination);
      this.bus = c.createGain();
      this.bus.connect(this.master);
      const delay = (this.echo = c.createDelay(0.4)),
        bounce = c.createGain(),
        damp = c.createBiquadFilter();
      delay.delayTime.value = 0.134;
      bounce.gain.value = 0.185;
      damp.frequency.value = 1240;
      this.bus.connect(delay);
      delay.connect(damp);
      damp.connect(bounce);
      bounce.connect(this.master);
      bounce.connect(delay);
      const d = this.noise.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1;
      this.wind = c.createGain();
      this.wind.gain.value = 0;
      this.wind.connect(this.master);
      this.windSources(c);
      this.rotor = c.createOscillator();
      this.rotor.type = "sawtooth";
      this.spin = c.createGain();
      this.spin.gain.value = 0;
      this.rotor.connect(this.spin);
      this.spin.connect(this.master);
      this.rotor.start();
      this.motor = c.createOscillator();
      this.motor.type = "triangle";
      this.throttle = c.createGain();
      this.throttle.gain.value = 0;
      this.motor.connect(this.throttle);
      this.throttle.connect(this.master);
      this.motor.start();
    }
    void this.context.resume();
  }
  play(
    f: number,
    to: number,
    len: number,
    amp: number,
    pan = 0,
    hiss = false,
    delay = 0,
  ) {
    const c = this.context;
    if (!c || !this.volume || amp < 0.002 || this.voices >= this.voiceLimit)
      return;
    this.voices++;
    let oc: BiquadFilterNode | undefined;
    const a = c.createGain(),
      s = c.createStereoPanner(),
      t = c.currentTime + delay;
    s.pan.value = pan;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(amp * this.volume, t + 0.004);
    a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    a.connect(s);
    if (this.lowpass < 17000) {
      oc = c.createBiquadFilter();
      oc.frequency.value = this.lowpass;
      s.connect(oc);
      oc.connect(this.bus!);
    } else s.connect(this.bus!);
    const schedule = this.scheduler(a, s, oc, t, len);
    if (hiss) {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter();
      src.buffer = this.noise!;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(f, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + len);
      src.connect(filter);
      filter.connect(a);
      schedule(src, filter);
    } else {
      const src = c.createOscillator();
      src.type = "triangle";
      src.frequency.setValueAtTime(f, t);
      src.frequency.exponentialRampToValueAtTime(to, t + len);
      src.connect(a);
      schedule(src);
    }
  }
  lastImpact = -1;
  effect(e: Effect, m: Mech) {
    if (e.type === "damage" && e.source === 0 && e.amount) {
      const now = this.context?.currentTime ?? 0;
      if (now - this.lastImpact < 0.045) return;
      this.lastImpact = now;
      this.lowpass = 18000;
      this.voiceLimit = 80;
      if (e.surface === "shield") this.play(1620, 630, 0.12, 0.115);
      else {
        this.play(1080, 1820, 0.055, 0.12);
        if (e.amount >= 38) this.play(242, 56, 0.14, 0.29, 0, true, 0.018);
      }
      return;
    }
    if (e.type === "crossfire") {
      if (!e.id) {
        this.lowpass = 18000;
        this.voiceLimit = 96;
        this.play(1040, 565, 0.08, 0.19);
        this.play(1040, 565, 0.09, 0.17, 0, false, 0.105);
      }
      return;
    }
    if (["trail", "damage", "pellet", "info", "spawn"].includes(e.type)) return;
    const { noise, tone, v, pan } = this.spatialMix(e, m);
    this.playEvent(e, noise, tone, v, pan);
    this.lowpass = 18000;
    this.voiceLimit = 96;
  }

  private windSources(c: AudioContext) {
    for (const [hz, rate] of [
      [352, 0.122],
      [1040, 0.069],
      [109, 0.32],
    ]) {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        lfo = c.createOscillator(),
        gain = c.createGain();
      src.buffer = this.noise!;
      src.loop = true;
      src.playbackRate.value = 0.7 + rate;
      filter.type = "lowpass";
      filter.frequency.value = hz;
      gain.gain.value = hz * 0.68;
      lfo.frequency.value = rate;
      lfo.connect(gain);
      gain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(this.wind!);
      lfo.start();
      src.start();
    }
  }

  private scheduler(
    a: GainNode,
    s: StereoPannerNode,
    oc: BiquadFilterNode | undefined,
    t: number,
    len: number,
  ) {
    const schedule = (
      src: AudioScheduledSourceNode,
      filter?: BiquadFilterNode,
    ) => {
      src.onended = () => {
        src.onended = null;
        src.disconnect();
        filter?.disconnect();
        a.disconnect();
        s.disconnect();
        oc?.disconnect();
        this.voices--;
      };
      src.start(t);
      src.stop(t + len);
    };

    return schedule;
  }

  private spatialMix(e: Effect, m: Mech) {
    this.voiceLimit = [
      "boom",
      "break",
      "counter",
      "overload",
      "take",
      "swap",
      "score",
    ].includes(e.type)
      ? 96
      : !e.id
        ? 80
        : e.type === "step"
          ? 32
          : 56;
    this.lowpass = e.id && !clear(m.eye, e.pos) ? 1100 : 18000;
    const d = distance(m.pos, e.pos),
      v = e.id ? Math.min(0.68, 4 / (1 + d)) : 1;
    const pan = e.id
      ? Math.sin(Math.atan2(e.pos.x - m.pos.x, e.pos.z - m.pos.z) - m.yaw) *
        0.85
      : 0;
    const noise = (f: number, t: number, l: number, g: number) =>
      this.play(f, t, l, g * v, pan, true);
    const tone = (f: number, t: number, l: number, g: number) =>
      this.play(f, t, l, g * v, pan);

    return { noise, tone, v, pan };
  }

  private weaponReport(
    e: Effect,
    v: number,
    pan: number,
    tone: (f: number, t: number, l: number, g: number) => void,
    noise: (f: number, t: number, l: number, g: number) => void,
  ) {
    if (e.gear === "gat") {
      if (!e.id && this.context) this.lastGat = this.context.currentTime;
      this.play(2850, 620, 0.045, 0.16 * v, pan, true, 0.028);
      tone(326, 149, 0.077, 0.24);
      noise(11953, 690, 0.084, 0.44);
      tone(67, 38, 0.12, 0.29);
    }
    if (e.gear === "shot") {
      this.play(618, 115, 0.126, 0.33 * v, pan, true, 0.193);
      this.play(1421, 380, 0.093, 0.267 * v, pan, true, 0.327);
      this.play(207, 112, 0.075, 0.25 * v, pan, false, 0.34);
      tone(104, 26, 0.54, 0.78);
      noise(8800, 194, 0.47, 1.22);
      tone(419, 164, 0.21, 0.16);
    }
    if (e.gear === "rail") {
      this.play(86, 27, 0.54, 0.51 * v, pan, false, 0.052);
      this.play(2570, 329, 0.35, 0.2 * v, pan, true, 0.142);
      tone(157, 24, 0.68, 0.93);
      tone(2360, 171, 0.31, 0.19);
      noise(10800, 332, 0.56, 0.83);
    }
  }

  private hitSound(
    e: Effect,
    tone: (f: number, t: number, l: number, g: number) => void,
    noise: (f: number, t: number, l: number, g: number) => void,
  ) {
    if (e.surface === "shield") {
      tone(919, 195, 0.23, 0.29);
    }
    if (e.surface === "metal" || e.surface === "armor")
      tone(2264, 1614, 0.16, 0.087);
    if (e.surface === "sea") noise(945, 6399, 0.31, 0.24);
    if (e.surface === "ground") noise(300, 83, 0.17, 0.24);
    if (e.gear === "rail") tone(1150, 38, 0.48, 0.42);
    else tone(160, 32, 0.19, 0.46);
    noise(6700, 100, e.gear === "gat" ? 0.15 : 0.35, 0.7);
  }

  private breakSound(
    e: Effect,
    noise: (f: number, t: number, l: number, g: number) => void,
    tone: (f: number, t: number, l: number, g: number) => void,
  ) {
    if (e.source === 0) {
      this.play(1240, 1744, 0.074, 0.2);
      this.play(
        e.type === "boom" ? 1910 : 1650,
        812,
        0.135,
        0.2,
        0,
        false,
        0.069,
      );
    }
    noise(2600, 55, 0.88, 1.25);
    tone(106, 22, 0.65, 0.78);
  }

  private movementSounds(
    noise: (f: number, t: number, l: number, g: number) => void,
    tone: (f: number, t: number, l: number, g: number) => void,
    v: number,
    pan: number,
    e: Effect,
  ) {
    switch (e.type) {
      case "step":
        noise(700, 3064, 0.19, 0.12);
        tone(377, 207, 0.068, 0.08);
        tone(102, 34, 0.174, 0.26);
        this.play(1700, 310, 0.18, 0.145 * v, pan, true, 0.045);
        this.play(298, 166, 0.081, 0.083 * v, pan, false, 0.074);
        if (!e.id) tone(68, 28, 0.231, 0.18);
        noise(1240, 170, 0.13, 0.22);
        break;
      case "ram":
      case "hit":
        noise(3410, 120, 0.16, 0.31);
        tone(186, 43, 0.17, 0.21);
        break;
      case "evade":
        tone(224, 54, 0.18, 0.37);
        noise(5000, 260, 0.32, 0.46);
        this.play(350, 1200, 0.115, 0.18 * v, pan, false, 0.05);
        break;
      case "vent":
      case "dash":
        noise(630, 5700, 0.52, 0.34);
        break;
      case "swap":
        tone(250, 1100, 0.26, 0.36);
        noise(1700, 300, 0.15, 0.5);
        break;
      case "take":
      case "score":
        this.play(315, 950, 0.46, 0.29);
    }
  }

  private playEvent(
    e: Effect,
    noise: (f: number, t: number, l: number, g: number) => void,
    tone: (f: number, t: number, l: number, g: number) => void,
    v: number,
    pan: number,
  ) {
    switch (e.type) {
      case "intercept":
        noise(2500, 160, 0.36, 0.55);
        tone(115, 39, 0.32, 0.46);
        break;
      case "overload":
        tone(726, 72, 0.5, 0.45);
        noise(7700, 250, 0.23, 0.36);
        break;
      case "windup":
        noise(310, 3400, 0.11, 0.4);
        break;
      case "counter":
        tone(303, 1090, 0.21, 0.4);
        break;
      case "charge":
        tone(159, 1250, 0.38, 0.22);
        break;
      case "launch":
        noise(8080, 344, 0.64, 0.86);
        tone(235, 45, 0.43, 0.48);
        break;
      case "detonate":
        noise(5500, 63, 1.13, 1.05);
        tone(118, 23, 0.82, 0.91);
        break;
      case "fire":
        this.weaponReport(e, v, pan, tone, noise);
        if (e.gear === "blade") {
          noise(413, 8600, 0.23, 0.57);
          tone(407, 976, 0.16, 0.25);
          break;
        }
        this.hitSound(e, tone, noise);

        break;
      case "boom":
      case "break":
        this.breakSound(e, noise, tone);
        break;
      default:
        this.movementSounds(noise, tone, v, pan, e);
    }
  }
}
