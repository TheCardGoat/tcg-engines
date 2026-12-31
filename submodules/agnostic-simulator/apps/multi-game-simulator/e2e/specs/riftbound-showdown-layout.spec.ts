import { expect, test, type Page } from "@playwright/test";

const preview =
  "/riftbound/simulator/tests/previews?fixture=scenes&scene=discipline-chain&bot=manual";

async function monitorLayout(page: Page) {
  await expect(page.locator(".riftbound-landscape-frame").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  // Compare every painted frame, including those between Priority and Focus.
  // Measure hit areas so a card's effect animation can still play inside it.
  return page.evaluateHandle(() => {
    function bounds() {
      const selectors = [
        ".riftbound-board",
        ".riftbound-landscape-frame",
        ".riftbound-flat-hand",
        ".riftbound-arena-card-target",
        ".riftbound-field-score-line [data-combat-side]",
        ".riftbound-timing-action",
        ".riftbound-timing-medallion",
      ];
      return selectors
        .flatMap((selector) =>
          Array.from(document.querySelectorAll(selector), (element, i) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            const id = element.getAttribute("data-riftbound-card") ?? i;
            return `${selector}:${id} ${x},${y} ${width}×${height}`;
          }),
        )
        .sort();
    }

    const initial = bounds();
    const changes = new Set<string>();
    function sample() {
      const current = bounds();
      if (current.length !== initial.length) changes.add("The number of measured elements changed");
      current.forEach((rect, i) => {
        if (rect !== initial[i]) changes.add(`${initial[i]} → ${rect}`);
      });
    }
    function nextFrame() {
      sample();
      frame = requestAnimationFrame(nextFrame);
    }
    let frame = requestAnimationFrame(nextFrame);
    return () => {
      cancelAnimationFrame(frame);
      sample();
      return [...changes];
    };
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 844, height: 390 },
]) {
  test.describe(`Riftbound showdown at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.height === 390 });

    test("keeps the packed battlefield, border counters and Pass control stationary through resolution", async ({
      page,
    }) => {
      await page.goto(preview);
      const resolve = page.getByRole("button", { name: "Pass to resolve Discipline", exact: true });
      const passFocus = page.getByRole("button", { name: "Pass focus", exact: true });
      const damage = page.locator(".riftbound-field-score-line [data-combat-side]");
      await expect(resolve).toBeEnabled();
      await expect(resolve.locator(".riftbound-pass-plate-art")).toHaveJSProperty(
        "naturalWidth",
        1104,
      );
      const medallion = page.getByRole("button", { name: /Timing help/ });
      await expect(medallion.locator(".riftbound-phase-marks-art")).toHaveCount(3);
      await expect(medallion.locator(".riftbound-phase-marks-art").first()).toHaveJSProperty(
        "naturalWidth",
        312,
      );
      await expect(page.getByRole("button", { name: "Inspect Discipline" })).toBeVisible();
      await expect(damage).toHaveText(["8", "4"]);
      await expect(page.locator(".riftbound-arena-card-target")).toHaveCount(9);
      const monitor = await monitorLayout(page);

      await medallion.click();
      await expect(page.getByRole("dialog", { name: /Timing help/ })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(resolve).toBeEnabled();
      await resolve.click();
      await expect(passFocus).toBeEnabled();
      await expect(damage).toHaveText(["8", "6"]);
      await expect(page.getByRole("button", { name: "Inspect Discipline" })).toHaveCount(0);
      await passFocus.click();
      await expect(page.locator(".riftbound-timing-action")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(await monitor.evaluate((stop) => stop())).toEqual([]);
    });

    test("keeps the battlefield and Pass control stationary when damage assignment opens", async ({
      page,
    }) => {
      await page.goto("/riftbound/simulator/tests/previews?fixture=showdown&scene=grouped-focus");
      await page.getByRole("checkbox", { name: "Bot enabled" }).uncheck();
      await page.getByRole("button", { name: "Reset", exact: true }).click();
      const passFocus = page.getByRole("button", { name: "Pass focus", exact: true });
      await expect(passFocus).toBeEnabled();
      const damage = page.locator(".riftbound-field-score-line [data-combat-side]");
      await expect(damage).toHaveText(["21", "19"]);
      const monitor = await monitorLayout(page);

      await passFocus.click();
      await page.getByRole("button", { name: "Advance opponent" }).click();
      await expect(page.getByRole("button", { name: "Assign damage", exact: true })).toBeVisible();
      await expect(
        page.locator('.riftbound-timing-medallion [aria-current="step"]'),
      ).toHaveAttribute("data-step", "Damage");
      await expect(damage).toHaveText(["21", "19"]);
      expect(await monitor.evaluate((stop) => stop())).toEqual([]);
    });
  });
}
