import { expect, test } from "../support/lorcana-test.js";

for (const reason of ["disconnect", "timeout"]) {
  for (const view of ["loser", "winner", "spectator"]) {
    test(`${reason} reason uses the ${view}'s perspective`, async ({ page }) => {
      await page.goto(
        `/lorcana/simulator/tests/post-game-forfeit-reason?reason=${reason}&view=${view}`,
      );
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator(".post-game-header__reason")).toBeVisible();
      await expect(page.getByText("Finalizing match…", { exact: true })).toBeHidden();
      const expected =
        reason === "disconnect"
          ? view === "loser"
            ? "You disconnected."
            : view === "winner"
              ? "Your opponent disconnected."
              : "Player One disconnected."
          : view === "loser"
            ? "Your time ran out."
            : view === "winner"
              ? "Your opponent's time ran out."
              : "Player One's time ran out.";
      await expect(dialog.locator(".post-game-header__reason")).toHaveText(expected);
      await expect(dialog.locator(".post-game-result-badge")).toHaveText(
        view === "loser" ? "Defeat" : view === "winner" ? "Victory" : "Spectating",
      );
    });
  }
  test(`${reason} reason identifies the affected player on mobile`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `/lorcana/simulator/tests/post-game-forfeit-reason?reason=${reason}&view=loser`,
    );
    await expect(page.getByRole("dialog").locator(".post-game-header__reason")).toBeVisible();
    await expect(page.getByText("Finalizing match…", { exact: true })).toBeHidden();
    await expect(page.getByRole("dialog").locator(".post-game-header__reason")).toHaveText(
      reason === "disconnect" ? "You disconnected." : "Your time ran out.",
    );
  });
}
