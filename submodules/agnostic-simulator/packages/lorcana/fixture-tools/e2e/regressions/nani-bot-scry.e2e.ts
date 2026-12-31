import { expect, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 720 }],
  ["mobile", { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });
    test("the bot resolves Nani's scry instead of conceding", async ({ page }, testInfo) => {
      const consoleErrors: string[] = [];
      const failedRequests: string[] = [];
      page.on("pageerror", (error) => consoleErrors.push(error.message));
      page.on("requestfailed", (request) => failedRequests.push(request.url()));

      const pom = new LorcanaSimulatorPom(page);
      await pom.gotoPath(
        `/lorcana/simulator/tests/nani-bot-scry${name === "mobile" ? "?auto" : ""}`,
      );
      await page.getByRole("button", { name: "Pass Turn", exact: true }).click();
      await page.getByRole("button", { name: "Confirm Pass Turn", exact: true }).click();

      const nani = page
        .getByRole("region", { name: "Play for Player Two", exact: true })
        .getByRole("button", { name: "Nani - Stage Manager, cost 3", exact: true });
      const pendingNani = page.getByRole("heading", { name: "Nani - Stage Manager", exact: true });

      if (name === "desktop") {
        const next = page.getByRole("button", { name: "Next", exact: true });
        await expect(next).toBeEnabled();
        await next.click();
        await expect(nani).toBeVisible();
        await expect(pendingNani).toBeVisible();
        // The old planner retries the same unresolved item until the deadlock
        // guard concedes on the third attempt.
        for (let attempt = 0; attempt < 3 && (await pendingNani.isVisible()); attempt += 1) {
          await expect(next).toBeEnabled();
          await next.click();
          if ((await pom.getBoard()).bagEffects.length === 0) break;
        }
      } else {
        // Mobile practice runs automatically; the desktop step controls are
        // deliberately absent from its compact layout.
        await expect(nani).toBeVisible();
        await expect
          .poll(async () => {
            const board = await pom.getBoard();
            return { bag: board.bagEffects.length, deck: board.players.player_two?.deckCount };
          })
          .toEqual({ bag: 0, deck: 8 });
        await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeEnabled();
      }

      try {
        await expect(pendingNani).not.toBeVisible();
        await expect(page.getByText("Conceded the game.", { exact: true })).not.toBeVisible();
        await expect(
          page.getByRole("button", { name: "Back to matchmaking", exact: true }),
        ).not.toBeVisible();
        await expect(nani).toBeVisible();
        expect((await pom.getBoard()).winner).toBeNull();
        if (name === "desktop") {
          await expect(page.getByLabel("Deck cards: 8", { exact: true })).toBeVisible();
          await expect(page.getByLabel("Hand cards: 2", { exact: true })).toBeVisible();
        }
        expect(consoleErrors).toEqual([]);
      } finally {
        const screenshotPath = testInfo.outputPath("nani-bot-scry.png");
        await page.screenshot({ path: screenshotPath });
        await testInfo.attach("nani-bot-scry", { path: screenshotPath, contentType: "image/png" });
        await testInfo.attach("browser-diagnostics", {
          body: JSON.stringify({ consoleErrors, failedRequests }, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
