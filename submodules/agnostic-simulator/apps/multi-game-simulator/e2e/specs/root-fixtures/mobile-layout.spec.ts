import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({ hasTouch: true });

const OPENING_MAIN_MOBILE =
  "/cyberpunk/simulator/tests/openingMain?ui=v1&ai=off&auto-advance-attack=off&mobile=1";
const REACT_STEP_MOBILE =
  "/cyberpunk/simulator/tests/reactStep?ui=v1&ai=off&auto-advance-attack=off&mobile=1";
const LONG_HAND_MOBILE =
  "/cyberpunk/simulator/tests/retailProgramTargetBench?ui=v1&ai=off&auto-advance-attack=off&mobile=1";
const RETAIL_GEAR_LEGEND_BENCH_MOBILE =
  "/cyberpunk/simulator/tests/retailGearLegendBench?ui=v1&ai=off&auto-advance-attack=off&mobile=1";

async function expectNoDocumentOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));
  expect(overflow.scrollWidth).toBe(overflow.clientWidth);
  expect(overflow.scrollHeight).toBe(overflow.clientHeight);
}

async function expectHandCardsInsideZone(page: Page, side: string) {
  await expect
    .poll(async () =>
      page.locator(`[data-testid="hand-zone"][data-side="${side}"]`).evaluate((zone) => {
        const zoneRect = zone.getBoundingClientRect();
        const cards = Array.from(zone.querySelectorAll('[data-testid="hand-card"]'));
        return cards.every((card) => {
          const rect = card.getBoundingClientRect();
          return rect.left >= zoneRect.left - 1 && rect.right <= zoneRect.right + 1;
        });
      }),
    )
    .toBeTruthy();
}

test("small portrait shows the mobile board instead of the rotate gate", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(OPENING_MAIN_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  await expectNoDocumentOverflow(page);
});

function ledgerLegends(page: Page, side: "player" | "opponent") {
  return page.getByTestId("mobile-ledger-legends").filter({
    has: page.locator(`[data-testid="legends-zone"][data-side="${side}"]`),
  });
}

async function expectInside(container: Locator, child: Locator) {
  await expect(child).toBeVisible();
  await expect
    .poll(async () => {
      const [bounds, box] = await Promise.all([container.boundingBox(), child.boundingBox()]);
      return (
        bounds &&
        box &&
        box.x >= bounds.x - 1 &&
        box.x + box.width <= bounds.x + bounds.width + 1 &&
        box.y >= bounds.y - 1 &&
        box.y + box.height <= bounds.y + bounds.height + 1
      );
    })
    .toBe(true);
}

for (const [width, height] of [
  [568, 320],
  [844, 390],
  [932, 430],
]) {
  test(`landscape ${width} × ${height} keeps both fields playable beside the ledger`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(OPENING_MAIN_MOBILE);
    await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
    const board = page.getByTestId("mobile-cyberpunk-board");
    await expect(board).toBeVisible();
    const ledger = board.locator('[data-mobile-portrait-slot="ledger"]');
    for (const side of ["player", "opponent"] as const) {
      const field = board.locator(`[data-testid="field-zone"][data-side="${side}"]`);
      const units = field.getByTestId("field-unit");
      await expect(units).toHaveCount(2);
      for (const unit of await units.all()) {
        await expectInside(field, unit);
        await expect(unit).toBeInViewport({ ratio: 0.99 });
      }
      const legends = ledgerLegends(page, side);
      await expectInside(ledger, legends.getByTestId("legends-zone"));
      const ledgerBox = await ledger.boundingBox();
      const fieldBox = await field.boundingBox();
      expect(fieldBox!.x).toBeGreaterThanOrEqual(ledgerBox!.x + ledgerBox!.width - 1);
      await expectHandCardsInsideZone(page, side);
    }
    await expectNoDocumentOverflow(page);
  });
}

test("small portrait keeps the board clear of mobile navigation and card inspect fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(OPENING_MAIN_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();
  await expect(page.getByRole("button", { name: "Actions", exact: true })).toHaveCount(0);

  const boardBox = await page.getByTestId("mobile-cyberpunk-board").boundingBox();
  const viewportAtLoad = page.viewportSize();
  expect(boardBox).not.toBeNull();
  expect(viewportAtLoad).not.toBeNull();
  expect(Math.round(boardBox!.y + boardBox!.height)).toBeLessThanOrEqual(viewportAtLoad!.height);

  await page.getByRole("button", { name: "Open match activity" }).tap();
  const activity = page.getByRole("dialog", { name: "Match activity" });
  await expect(activity.getByTestId("event-log")).toBeVisible();
  await expect(page.getByText("Logs are not available in this build.")).toHaveCount(0);

  await activity.getByRole("tab", { name: "Chat" }).tap();
  await expect(activity.getByTestId("chat-send")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("chat")).toHaveCount(0);
  await expect(activity).toHaveCount(0);

  await page.getByRole("button", { name: "Open more match options" }).tap();
  await activity.getByRole("tab", { name: "Details" }).tap();
  await expect(activity.getByTestId("chat")).toBeHidden();
  await expect(activity.getByTestId("ai-take-control")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(activity).toHaveCount(0);

  await page.locator('[data-testid="hand-card"][data-card-name="Floor It"]').tap();
  const menu = page.getByTestId("card-context-menu");
  await menu.getByRole("button", { name: "Inspect Floor It" }).tap();
  const image = page.getByTestId("card-inspect-image");
  const close = page.getByRole("button", { name: "Close inspect" });
  await expect(image).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(image).toBeHidden();
  await expect(menu).toBeVisible();
  await page.getByRole("button", { name: "Close card menu" }).tap();
  await expect(menu).toBeHidden();
  await expectNoDocumentOverflow(page);
});

test("small portrait offers the sell drop target only for a legal sale", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(OPENING_MAIN_MOBILE);
  const target = page.locator(
    '[data-drop-zone="p-eddies"][data-drop-surface="friendly-gigs-legends"]',
  );
  const hand = page.locator('[data-testid="hand-zone"][data-side="player"]');
  const summary = page.locator('[data-mobile-portrait-slot="player-zone-summary"]');
  await expect(hand).toHaveAttribute("data-count", "3");
  await expect(summary).toContainText("7/7");

  const dragToLedger = async (name: string) => {
    const card = hand.locator(`[data-testid="hand-card"][data-card-name="${name}"]`);
    const cardBox = await card.boundingBox();
    const targetBox = await target.boundingBox();
    expect(cardBox).not.toBeNull();
    expect(targetBox).not.toBeNull();
    await page.mouse.move(cardBox!.x + cardBox!.width / 2, cardBox!.y + cardBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      targetBox!.x + targetBox!.width / 2,
      targetBox!.y + targetBox!.height / 2,
      { steps: 12 },
    );
  };

  await dragToLedger("Mox Inciters");
  await expect(target).toHaveAttribute("data-active", "false");
  await expect(target).toHaveAttribute("data-over", "false");
  await page.mouse.up();
  await expect(hand).toHaveAttribute("data-count", "3");
  await expect(summary).toContainText("7/7");

  await dragToLedger("Floor It");
  await expect(target).toHaveAttribute("data-active", "true");
  await expect(target).toHaveAttribute("data-over", "true");
  await expect(target.getByText("Drop to sell")).toBeVisible();
  await expect(target.getByText("+1 Eddie")).toBeVisible();
  await page.mouse.up();
  await expect(hand).toHaveAttribute("data-count", "2");
  await expect(hand.locator('[data-card-name="Floor It"]')).toHaveCount(0);
  await expect(summary).toContainText("8/8");
  await expectNoDocumentOverflow(page);
});

test("tablet landscape does not force rotation", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(OPENING_MAIN_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  await expectNoDocumentOverflow(page);
});

test("tablet portrait does not force rotation", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(OPENING_MAIN_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  await expectNoDocumentOverflow(page);
});

test("mobile combat phase controls fit a short command bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(REACT_STEP_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  const phaseHud = page.getByTestId("phase-hud");
  await expect(phaseHud).toHaveAttribute("data-attack-in-progress", "true");
  await expect(page.getByTestId("combat-arrow-overlay")).toHaveAccessibleName(
    /Minotaur attacks the player/i,
  );
  await expect(page.getByTestId("direct-attack-steal-cue")).toBeVisible();

  const bar = page.locator('[data-layout="mobile"] > footer');
  const advance = bar.getByTestId("phase-advance");
  await expect(advance).toHaveAccessibleName("Skip block");
  await expectInside(bar, phaseHud);
  await expectInside(phaseHud, advance);
  await advance.tap();
  await expect(advance).toHaveAccessibleName("Are you sure?");
  await expectInside(phaseHud, advance);
  await advance.tap();
  await expect(advance).toHaveAccessibleName("Waiting for Rival");
  await expect(advance).toBeDisabled();
  await expectInside(phaseHud, advance);
  await expectNoDocumentOverflow(page);
});

test("portrait keeps legends in the ledger above an oversized hand", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(LONG_HAND_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  const boardBox = await page.getByTestId("mobile-cyberpunk-board").boundingBox();
  expect(boardBox).not.toBeNull();
  expect(Math.round(boardBox!.y + boardBox!.height)).toBeLessThanOrEqual(
    page.viewportSize()!.height,
  );

  const legends = ledgerLegends(page, "player");
  await expectInside(legends, legends.getByTestId("legends-zone"));

  const firstHandCard = page.locator('[data-testid="hand-card"][data-face-down="false"]').first();
  const firstHandCardBox = await firstHandCard.boundingBox();
  expect(firstHandCardBox).not.toBeNull();
  expect(firstHandCardBox!.x).toBeLessThan(48);
  await expectNoDocumentOverflow(page);
});

test("portrait shows all three legends inside the player half of the ledger", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(RETAIL_GEAR_LEGEND_BENCH_MOBILE);

  await expect(page.getByLabel("Rotate to portrait to play Cyberpunk TCG")).toHaveCount(0);
  await expect(page.getByTestId("mobile-cyberpunk-board")).toBeVisible();

  const legends = ledgerLegends(page, "player");
  await expect(legends).toHaveAttribute("data-legend-count", "3");
  const occupiedLegendSlots = legends.locator('[data-testid="legend-slot"][data-occupied="true"]');
  await expect(occupiedLegendSlots).toHaveCount(3);
  for (const slot of await occupiedLegendSlots.all()) {
    await expectInside(legends, slot);
    await expect(slot).toBeInViewport({ ratio: 0.99 });
  }

  await expectNoDocumentOverflow(page);
});
