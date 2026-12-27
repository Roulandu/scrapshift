import { chromium as engine } from "playwright";

// Runs in every document before its scripts, including reloads and new tabs.
// A test never needs to ask the operating system to capture or release a cursor.
function installVirtualPointer() {
  let owner = null;
  const change = () => document.dispatchEvent(new Event("pointerlockchange"));
  const request = async function () {
    if (!this.isConnected)
      throw new DOMException("Detached", "InvalidStateError");
    owner = this;
    queueMicrotask(change);
  };
  const release = () => {
    if (owner === null) return;
    owner = null;
    queueMicrotask(change);
  };
  const fixed = (obj, key, value) =>
    Object.defineProperty(obj, key, {
      value,
      configurable: false,
      writable: false,
    });
  fixed(Element.prototype, "requestPointerLock", request);
  fixed(Document.prototype, "exitPointerLock", release);
  Object.defineProperty(Document.prototype, "pointerLockElement", {
    get: () => owner,
    configurable: false,
  });
  fixed(window, "focus", () => {});
  fixed(
    window,
    "__scrapshiftVirtualPointer",
    () =>
      Element.prototype.requestPointerLock === request &&
      document.exitPointerLock === release &&
      document.pointerLockElement === owner,
  );
}

export const chromium = {
  async launch(options = {}) {
    const browser = await engine.launch({
      ...options,
      headless: true,
      args: [...(options.args || []), "--no-startup-window", "--mute-audio"],
    });
    async function newContext(opts) {
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(installVirtualPointer);
      // Never navigate to the game unless the protected API can be installed.
      const check = await ctx.newPage();
      try {
        if (
          !(await check.evaluate(() => window.__scrapshiftVirtualPointer?.()))
        )
          throw Error("Virtual pointer isolation unavailable");
      } finally {
        await check.close();
      }
      return ctx;
    }
    return {
      newContext,
      async newPage(opts) {
        const ctx = await newContext(opts);
        return ctx.newPage();
      },
      close: () => browser.close(),
    };
  },
};

// Target the game canvas directly. No cursor positioning, pointer capture or foregrounding.
export async function trigger(page, down, button = 0) {
  await page.evaluate(
    ({ down, button }) => {
      if (!window.__scrapshiftVirtualPointer?.())
        throw Error("Unprotected page");
      document.querySelector("#world").dispatchEvent(
        new PointerEvent(down ? "pointerdown" : "pointerup", {
          pointerType: "mouse",
          pointerId: 1,
          isPrimary: true,
          bubbles: true,
          cancelable: true,
          button,
          buttons: down ? [1, 4, 2][button] : 0,
        }),
      );
    },
    { down, button },
  );
}
