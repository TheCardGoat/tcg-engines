import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("End game resolves both gear triggers before the rival takes a Gig", async ({ page }) => {
  await page.goto("/cyberpunk/simulator/tests/endGame?ai=off&auto-advance-attack=off");
  const board = page.getByTestId("cyberpunk-board-v2");
  const clock = board.getByTestId("phase-clock");
  await expect(board).toBeVisible();
  await expect(clock).toHaveAttribute("data-phase", "MAIN");
  await expect(clock).toHaveAttribute("data-active-side", "player");
  await expect(board.locator('[data-zone="p-hand"]')).toHaveCount(9);
  await expect(board.locator('[data-zone="p-field"]')).toHaveCount(4);
  await expect(board.locator('[data-zone="opp-field"]')).toHaveCount(4);
  const localLegends = board.locator('[data-zone="p-legendArea"]');
  const rivalLegends = board.locator('[data-zone="opp-legendArea"]');
  await expect(localLegends).toHaveCount(3);
  await expect(rivalLegends).toHaveCount(3);
  await expect(localLegends.and(page.locator('[data-face-down="true"]'))).toHaveCount(1);
  await expect(rivalLegends.and(page.locator('[data-face-down="true"]'))).toHaveCount(0);

  const localFixer = board.locator('[data-zone-id="p-fixer"]');
  const rivalFixer = board.locator('[data-zone-id="opp-fixer"]');
  await expect(localFixer.getByTestId("fixer-die")).toHaveCount(2);
  await expect(rivalFixer.getByTestId("fixer-die")).toHaveCount(3);
  await expect(board.getByLabel(/^Friendly Gigs: 4 Gigs, 26 Street Cred/)).toBeVisible();
  await expect(board.getByLabel(/^Rival Gigs: 3 Gigs, 15 Street Cred/)).toBeVisible();
  // Each side also has three ready Legends, in addition to eight and seven Eddies.
  await expect(board.getByRole("button", { name: /^Your resources: 11 of 11/ })).toBeVisible();
  await expect(board.getByRole("button", { name: /^Rival resources: 10 of 10/ })).toBeVisible();

  await page.getByRole("button", { name: "Pass", exact: true }).click();
  await page.getByRole("button", { name: /^Pass turn/ }).click();
  const chooser = page.getByRole("dialog", { name: "Choose next effect" });
  await expect(chooser.getByTestId("pending-effect-option")).toHaveCount(2);
  const gear = chooser.getByRole("button", { name: "Resolve Sandevistan next" });
  const pistol = chooser.getByRole("button", { name: "Resolve Dying Night: V's Pistol next" });
  await expect(gear).toHaveAttribute("data-option-requirement", "required");
  await expect(pistol).toHaveAttribute("data-option-requirement", "required");
  await expect(clock).toHaveAttribute("data-active-side", "player");
  await gear.click();

  await expect(chooser).toBeHidden();
  await expect(clock).toHaveAttribute("data-phase", "START");
  await expect(clock).toHaveAttribute("data-active-side", "opponent");
  await expect(rivalFixer).toHaveAttribute("data-picking", "true");
  await expect(rivalFixer.getByRole("button", { name: /^Take D/ })).toHaveCount(2);
  await expect(localFixer.getByRole("button", { name: /^Take D/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Waiting for Rival" })).toBeVisible();
});
