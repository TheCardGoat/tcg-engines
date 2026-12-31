import { test, expect } from "@playwright/test";
import { waitForCyberpunkInput } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";

test.describe("?ai=both unattended mode", () => {
  test("steps a seeded practice AI mirror through visible controls", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/cyberpunk/simulator/practice");
    await page.getByTestId("practice-setup-your-deck").selectOption("arasaka-print-n-play");
    await page.getByTestId("practice-setup-bot-deck").selectOption("merc-print-n-play");
    await page.getByTestId("practice-setup-player-strategy").selectOption("first-legal");
    await page.getByTestId("practice-setup-bot-strategy").selectOption("first-legal");
    await page.getByTestId("practice-setup-seed").fill("e2e-ai-mirror-seed");
    await page.getByTestId("practice-setup-start").click();

    await expect(page.getByTestId("practice-match-seed")).toHaveAttribute(
      "data-seed",
      "e2e-ai-mirror-seed",
    );

    const board = page.getByTestId("cyberpunk-board-v2");
    await board.waitFor();
    await page.getByRole("button", { name: "Skip guide" }).click();
    await page.getByRole("button", { name: "Pause bot" }).click();
    const paused = page.getByRole("button", { name: "Resume bot" });
    await expect(paused).toBeVisible();

    // Each manual bot decision advances the board by one version. A single
    // decision can produce multiple entries in the visible match log.
    const presentation = page.locator("[data-cyberpunk-presentation-version]");
    const step = page.getByRole("button", { name: "Next bot decision" });
    await waitForCyberpunkInput(page);
    for (let i = 0; i < 4; i += 1) {
      await expect(step).toBeEnabled();
      const version = await presentation.getAttribute("data-cyberpunk-presentation-version");
      expect(version).toMatch(/^\d+$/);
      await step.click();
      await expect(presentation).toHaveAttribute(
        "data-cyberpunk-presentation-version",
        String(Number(version) + 1),
      );
      await waitForCyberpunkInput(page);
      await expect(paused).toBeVisible();
    }

    await expect(board.locator('[data-testid="card"][data-zone="p-hand"]').first()).toBeVisible();
    await expect(board.locator('[data-zone-id="p-field"]')).toBeVisible();
    await page.getByRole("button", { name: "Match", exact: true }).click();
    await expect(page.getByTestId("event-log")).toContainText(/TURN 1/i);
  });
});
