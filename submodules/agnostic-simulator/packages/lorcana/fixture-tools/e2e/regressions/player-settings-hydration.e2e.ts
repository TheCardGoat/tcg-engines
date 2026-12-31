import { SUPPORT_REMINDER_DISMISSED_AT_KEY } from "../../src/lib/features/simulator/support/support-reminder-state.svelte.js";
import { expect, test } from "../support/lorcana-test.js";

test("keeps a player setting changed after server hydration", async ({ page }) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, String(Date.now())),
    SUPPORT_REMINDER_DISMISSED_AT_KEY,
  );
  await page.goto("/lorcana/simulator/tests/empty-board");

  await page.getByRole("button", { name: "Open game settings" }).click();

  const animationSpeed = page.locator("#player-animation-speed-select");
  await animationSpeed.selectOption("fast");

  await expect(animationSpeed).toHaveValue("fast");
});
