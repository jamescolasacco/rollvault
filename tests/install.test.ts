import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import manifest from "../app/manifest";
import { getInstallOffer, promptInstall, subscribeToInstall } from "../lib/install";

test("the installed app opens the vault and includes the sign-in flow", async () => {
  const app = manifest();
  assert.equal(app.start_url, "/vault");
  assert.equal(app.scope, "/");
  assert.equal(app.display, "standalone");
  const icons = app.icons ?? [];
  for (const size of ["192x192", "512x512"]) {
    assert.ok(icons.some((icon) => icon.purpose === "any" && icon.sizes === size));
  }
  assert.ok(icons.some((icon) => icon.purpose === "maskable"));
  for (const icon of [...icons, { src: "/apple-touch-icon.png", sizes: "180x180" }]) {
    const image = await sharp(`public${icon.src}`).metadata();
    assert.equal(image.format, "png");
    assert.equal(`${image.width}x${image.height}`, icon.sizes);
    assert.equal(image.hasAlpha, false);
  }
});

test("install prompts survive navigation, are single-use and stay hidden in the app", async (t) => {
  const mode = Object.assign(new EventTarget(), { matches: false });
  const browser = Object.assign(new EventTarget(), {
    navigator: { userAgent: "Android", maxTouchPoints: 5, standalone: false },
    isSecureContext: true,
    matchMedia: () => mode,
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  t.after(() => { Reflect.deleteProperty(globalThis, "window"); });
  await import("../instrumentation-client");

  assert.equal(getInstallOffer(), null);
  let prompts = 0;
  const offer = () => Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: async () => { prompts++; },
  });
  const first = offer();
  browser.dispatchEvent(first);
  assert.ok(first.defaultPrevented);
  const updates: ReturnType<typeof getInstallOffer>[] = [];
  const unsubscribe = subscribeToInstall(() => updates.push(getInstallOffer()));
  assert.equal(getInstallOffer(), "prompt");
  await Promise.all([promptInstall(), promptInstall()]);
  assert.equal(prompts, 1);
  browser.dispatchEvent(offer());
  browser.dispatchEvent(new Event("appinstalled"));
  assert.deepEqual(updates, [null, "prompt", null]);

  browser.navigator.userAgent = "iPhone";
  assert.equal(getInstallOffer(), "ios");
  browser.navigator.standalone = true;
  assert.equal(getInstallOffer(), null);
  browser.navigator.standalone = false;
  browser.navigator.userAgent = "Macintosh";
  assert.equal(getInstallOffer(), "ios");
  mode.matches = true;
  mode.dispatchEvent(new Event("change"));
  assert.equal(getInstallOffer(), null);
  unsubscribe();
  assert.equal(updates.length, 4);
});
