import { expect, test } from "vite-plus/test";
import { version } from "jsdom/package.json";

test("workspace tasks use the app's declared browser test environment", () => {
  // A root task runner can otherwise auto-install a different optional jsdom
  // peer than the app, changing accessibility queries and animation behavior.
  expect(window.navigator.userAgent).toContain(`jsdom/${version}`);
});
