import { chromium } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
export async function captureComparison(previous, priorTag, currentTag) {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const old = process.argv.includes("old"),
    tag = old ? priorTag : currentTag;
  p.setDefaultTimeout(17000);
  let count = 0;
  p.on("console", (m) => {
    if (count++ < 16) console.log(m.text().slice(0, 240));
  });
  p.on("pageerror", (e) => {
    if (count++ < 12) console.log(e.stack.slice(0, 600));
  });
  await stabilizeClock(p);
  try {
    await p.goto(
      pathToFileURL(resolve(old ? previous : "SCRAPSHIFT.html")).href,
    );
    const click = (id) =>
      p
        .locator("[data-do=" + id + "]:visible")
        .first()
        .click();
    await click("settings");
    await p.selectOption("[data-key=quality]", "2");
    await click("back");
    await click("garage");
    await p.waitForSelector("#overlay.garage");
    await p.waitForTimeout(1600);
    const shot = async (k) =>
      p.screenshot({
        path: "comparisons/" + tag + "-" + k + ".jpg",
        quality: 95,
      });
    await shot("garage");
    await click("play");
    await p.waitForTimeout(1950);
    await shot("combat");
  } finally {
    await b.close();
  }
}
function stabilizeClock(p) {
  return p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let at = 0;
    window.requestAnimationFrame = (fn) =>
      raf((t) => {
        if (fn.name === "frame" || document.querySelector("#home[hidden]")) {
          if (
            !document.querySelector("#home[hidden]") ||
            document.querySelector("#overlay.garage")
          )
            at = t;
          else if (!at) at = t;
          t = at + Math.min(170, Math.max(0, t - at));
        }
        fn(t);
      });
  });
}
