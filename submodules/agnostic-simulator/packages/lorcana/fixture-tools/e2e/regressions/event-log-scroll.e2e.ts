import { expect, test, LorcanaSimulatorPom, PLAYER_ONE } from "../support/lorcana-test.js";

for (const viewport of [
  { width: 1440, height: 854 },
  { width: 915, height: 412 },
]) {
  test(`event log follows new rows until the reader scrolls up at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: "all-card-types-full-board", aiPlayMode: "step" });
    const panel = page.getByRole("region", { name: "Event log", exact: true });
    if (!(await panel.isVisible())) {
      await page.getByRole("button", { name: "Open event log", exact: true }).click();
    }
    const log = panel.locator(".overflow-y-auto");
    async function addRow(amount: number) {
      const result = await pom.execute("authoritative", "manualSetLore", {
        playerId: PLAYER_ONE,
        amount,
      });
      expect(result.success, result.reason).toBe(true);
    }
    const position = () =>
      log.evaluate((element) => ({
        top: element.scrollTop,
        bottom: element.scrollHeight - element.scrollTop - element.clientHeight,
        height: element.scrollHeight,
      }));

    // Consecutive changes from one player share a group. The log still needs to follow each row.
    for (let amount = 1; amount <= 16; amount++) await addRow(amount);
    await expect.poll(async () => (await position()).top).toBeGreaterThan(24);
    await expect.poll(async () => (await position()).bottom).toBeLessThanOrEqual(1);

    await log.hover();
    await page.mouse.wheel(0, -1800);
    await expect.poll(async () => (await position()).top).toBe(0);
    const before = await position();
    await addRow(17);
    await expect.poll(async () => (await position()).height).toBeGreaterThan(before.height);
    await log.getByText(/lore to 17\./).waitFor({ state: "attached" });
    expect((await position()).top).toBe(0);

    await page.mouse.wheel(0, 1800);
    await expect.poll(async () => (await position()).bottom).toBeLessThanOrEqual(1);
    const resumed = await position();
    await addRow(18);
    await expect.poll(async () => (await position()).top).toBeGreaterThan(resumed.top);
    await expect.poll(async () => (await position()).bottom).toBeLessThanOrEqual(1);
  });
}
