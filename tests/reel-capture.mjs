import { chromium } from "./headless.mjs";
export async function openCapture(position = "last") {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const page = await b.newPage({ viewport: { width: 1440, height: 810 } });
  page.on("pageerror", (e) => console.log(e.message));
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...opt) {
      if (dest === this.context.destination) {
        window.tap = this.context.createMediaStreamDestination();
        connect.call(this, window.tap);
      }
      return connect.call(this, dest, ...opt);
    };
  });
  const click = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible')
      [position]()
      .click();
  const sleep = (n) => page.waitForTimeout(n);
  return { b, page, click, sleep };
}
export function trackCapture(page, results) {
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const snap = (name) =>
    page.screenshot({ path: results + name + ".jpg", quality: 93 });
  return { errors, snap };
}
export async function startRecording(page) {
  await page.evaluate(() => {
    const output = document.createElement("canvas");
    output.width = 1440;
    output.height = 810;
    const ctx = output.getContext("2d", { alpha: false });
    const stream = output.captureStream(30);
    stream.addTrack(tap.stream.getAudioTracks()[0]);
    const world = document.getElementById("world"),
      hud = document.getElementById("hud");
    const chunks = [];
    window.rec = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8,opus",
      videoBitsPerSecond: 8500000,
    });
    window.ready = new Promise((resolve) => {
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(",")[1]);
        r.readAsDataURL(new Blob(chunks));
      };
    });
    function copy() {
      if (rec.state !== "paused") {
        ctx.drawImage(world, 0, 0, 1440, 810);
        if (!document.querySelector("#overlay.garage"))
          ctx.drawImage(hud, 0, 0, 1440, 810);
      }
      requestAnimationFrame(copy);
    }
    requestAnimationFrame(copy);
    rec.start();
  });
}
