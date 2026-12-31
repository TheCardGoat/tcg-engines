import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("changing the target clears a staged discard before Ruthless Strike is played", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/riftbound/simulator/tests/previews?fixture=scenes&scene=additional-costs");
  await page.getByRole("button", { name: "Ruthless Strike", exact: true }).click();
  const units = page.locator('[data-native-candidate="true"][data-riftbound-card]');
  await expect(units).toHaveCount(2);
  const replacement = await units.nth(1).getAttribute("data-riftbound-card");
  await units.first().click();
  await page.getByRole("button", { name: "Discard Meditation", exact: true }).click();
  const pay = page.getByRole("button", { name: "Pay selected cost" });
  await expect(pay).toBeEnabled();
  await page.getByRole("button", { name: "Edit Mega-Mech" }).click();
  await units.nth(1).click();
  await expect(pay).toBeDisabled();
  await page.getByRole("button", { name: "Decline optional cost" }).click();
  const log = page.locator("[data-accepted-actions]");
  await expect
    .poll(async () => JSON.parse((await log.getAttribute("data-accepted-actions"))!))
    .toContainEqual(
      expect.objectContaining({ type: "play", targets: [[replacement]], costs: [[]] }),
    );
});

test("Charm offers only legal battlefields after editing its target", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/riftbound/simulator/tests/previews?fixture=scenes&scene=charm");
  await page.getByRole("button", { name: "Charm", exact: true }).click();
  const unit = page.locator('[data-native-candidate="true"][data-riftbound-card]');
  await unit.click();
  await page.getByRole("button", { name: "Edit Mega-Mech" }).click();
  await unit.click();
  await expect(page.getByRole("button", { name: "Choose Battlefield I", exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Choose Battlefield II", exact: true }).click();
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    /"destinations":\["battlefield:1"\]/,
  );
});
