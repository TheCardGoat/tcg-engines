import { expect, test, type Page } from "@playwright/test";

const FIXTURE_ROUTE = "/flesh-and-blood/simulator/tests/defender-zone-exit";

// Read the first frame in the browser. The reduced-motion crossfade can finish
// between two separate Playwright assertions.
async function playIntoTheMuck(page: Page) {
  const card = page.locator('img[alt="Into the Muck"]');
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId("fab-chain-blocks").locator('img[alt="Nimblism"]')).toBeVisible();
  await expect(page.getByTestId("fab-chain-total-defense")).toContainText("2");

  const [frame] = await Promise.all([
    page.waitForFunction(
      () => {
        const layer = document.querySelector("[data-animation-transfer-layer]");
        if (!layer) return;
        const transfers = Array.from(layer.querySelectorAll("[data-animation-transfer-entity]"));
        if (transfers.length < 2) return;
        return {
          busy: Boolean(document.querySelector('[aria-busy="true"]')),
          defense: document.querySelector('[data-testid="fab-chain-total-defense"]')?.textContent,
          cards: transfers
            .flatMap((transfer) =>
              Array.from(transfer.querySelectorAll("img"), (image) => image.alt),
            )
            .sort(),
          transforms: transfers.map((transfer) => getComputedStyle(transfer).transform),
          sources: layer.querySelectorAll("[data-animation-reduced-source]").length,
          destinations: layer.querySelectorAll("[data-animation-reduced-destination]").length,
        };
      },
      undefined,
      { timeout: 1_000 },
    ),
    card.click(),
  ]);
  const sample = await frame.jsonValue();
  if (!sample) throw new Error("Missing defender exit frame");
  expect(sample.busy).toBe(true);
  // The target board is presented once the transfer starts, while the
  // departing defender remains visible in the overlay until settlement.
  expect(sample.defense).toContain("0");
  return sample;
}

test.describe("FAB defender zone-exit animation", () => {
  test.setTimeout(60_000);
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
  });

  test("moves Into the Muck and its defender through the complete combat lifecycle", async ({
    page,
  }) => {
    await page.goto(FIXTURE_ROUTE, { waitUntil: "domcontentloaded" });

    const defense = page.getByTestId("fab-chain-total-defense");
    const defender = page.getByTestId("fab-chain-blocks").locator('img[alt="Nimblism"]');
    const frame = await playIntoTheMuck(page);
    expect(frame.cards).toEqual(["Into the Muck", "Nimblism"]);
    expect(frame.transforms).not.toContain("none");

    await expect(page.locator("[data-animation-transfer-layer]")).toHaveCount(0, {
      timeout: 3_000,
    });
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(defender).toHaveCount(0);
    await expect(defense).toContainText("0");
    await expect(page.getByRole("button", { name: "Inspect Banished, 1 card" })).toBeVisible();
    await expect(page.getByText("Practice bot banished Nimblism", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Close combat chain" }).click();
    await expect(page.getByRole("heading", { name: "COMBAT CHAIN" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Inspect Graveyard, 2 cards" })).toBeVisible();
  });

  test("crossfades the same exit without spatial motion when motion is reduced", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(FIXTURE_ROUTE, { waitUntil: "domcontentloaded" });

    const frame = await playIntoTheMuck(page);
    expect(frame.cards).toEqual(["Into the Muck", "Into the Muck", "Nimblism", "Nimblism"]);
    expect(frame.transforms).toEqual(["none", "none"]);
    expect(frame.sources).toBe(2);
    expect(frame.destinations).toBe(2);

    await expect(page.locator("[data-animation-transfer-layer]")).toHaveCount(0, {
      timeout: 1_000,
    });
    await expect(page.getByTestId("fab-chain-total-defense")).toContainText("0");
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  });
});
