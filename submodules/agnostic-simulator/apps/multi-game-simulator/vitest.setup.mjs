import { installBrowserShims } from "./src/testing/browser-shims.ts";

// Node's Web Storage globals can shadow jsdom, even when localStorage is
// unavailable. Keep both stores scoped to the current test document.
const browser = globalThis.jsdom.window;
if (browser !== window) {
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(window, name, { configurable: true, get: () => browser[name] });
  }
}

installBrowserShims();
globalThis.__TCG_TEST_DISABLE_SIMULATOR_MOTION__ = true;
