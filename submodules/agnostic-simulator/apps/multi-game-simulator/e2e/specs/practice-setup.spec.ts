import { test, expect } from "@playwright/test";

test.describe("Practice match setup", () => {
  test("practice page loads with print-and-play decks", async ({ page }) => {
    await page.goto("/cyberpunk/simulator/practice");
    await expect(page.getByTestId("practice-setup-title")).toBeVisible();
    await expect(page.getByTestId("practice-setup-your-deck")).toBeVisible();
    await expect(page.getByTestId("practice-setup-bot-deck")).toBeVisible();
    await expect(page.getByTestId("practice-setup-player-strategy")).toBeVisible();
    await expect(page.getByTestId("practice-setup-bot-strategy")).toBeVisible();
    await expect(page.getByTestId("practice-setup-seed")).toBeVisible();
    await expect(page.getByTestId("practice-setup-start")).toBeVisible();

    const yourDeck = page.getByTestId("practice-setup-your-deck");
    await expect(yourDeck.locator("option[value='arasaka-print-n-play']")).toHaveCount(1);
    await expect(yourDeck.locator("option[value='merc-print-n-play']")).toHaveCount(1);

    const botDeck = page.getByTestId("practice-setup-bot-deck");
    await expect(botDeck.locator("option[value='arasaka-print-n-play']")).toHaveCount(1);
    await expect(botDeck.locator("option[value='merc-print-n-play']")).toHaveCount(1);

    const botStrategy = page.getByTestId("practice-setup-bot-strategy");
    await expect(botStrategy).toHaveValue("expert-oracle");
    await expect(botStrategy.locator("option[value='default']")).toHaveCount(1);
    await expect(botStrategy.locator("option[value='greedy']")).toHaveCount(1);
    await expect(botStrategy.locator("option[value='first-legal']")).toHaveCount(1);
    await expect(botStrategy.locator("option[value='random']")).toHaveCount(1);
  });

  test("starts a practice match with Arasaka vs Merc and renders board", async ({ page }) => {
    await page.goto("/cyberpunk/simulator/practice");
    await page.getByTestId("practice-setup-your-deck").selectOption("arasaka-print-n-play");
    await page.getByTestId("practice-setup-bot-deck").selectOption("merc-print-n-play");
    await page.getByTestId("practice-setup-bot-strategy").selectOption("greedy");
    await page.getByTestId("practice-setup-seed").fill("e2e-practice-seed");
    await page.getByTestId("practice-setup-start").click();

    await expect(page).toHaveURL(/\/practice\/practice_/);
    await expect(page.getByTestId("practice-match-seed")).toHaveAttribute(
      "data-seed",
      "e2e-practice-seed",
    );
    const board = page.getByTestId("cyberpunk-board-v2");
    await board.waitFor();
    await expect(board.getByTestId("board-wrap")).toBeVisible();
    await page.getByRole("button", { name: "Skip guide" }).click();
    await page.getByRole("button", { name: "Go first", exact: true }).click();
    await expect(board.getByTestId("prompt-verb-keepHand")).toBeVisible();

    for (const [prefix, side, rack] of [
      ["p", "player", "local"],
      ["opp", "opponent", "rival"],
    ]) {
      const cards = board.locator(`[data-testid="card"][data-zone="${prefix}-hand"]`);
      await expect(cards).toHaveCount(6);
      await expect(cards.first()).toBeVisible();
      await expect(board.locator(`[data-zone-id="${prefix}-field"]`)).toBeVisible();
      await expect(board.locator(`[data-testid="fixer-zone"][data-side="${side}"]`)).toBeVisible();
      await expect(
        board.locator(`[data-v2-legend-rack="${rack}"]`).getByTestId("card"),
      ).toHaveCount(3);
      await expect(board.locator(`button[data-sim-zone-id="${prefix}-eddieArea"]`)).toBeVisible();
      await expect(board.locator(`[data-testid="gig-row"][data-side="${side}"]`)).toBeVisible();
    }
  });
});
