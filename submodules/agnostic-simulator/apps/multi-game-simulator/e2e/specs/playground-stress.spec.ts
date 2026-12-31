import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/animation-fixtures?tab=stress", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("stress-run")).toBeVisible({ timeout: 45_000 });
  return page.getByRole("region", { name: "Match stress" });
}

test("Cyberpunk events queue in order and release input after all four transfers", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const bench = await open(page);
  const board = bench.getByTestId("stress-board");
  await page.getByLabel("Playback speed").selectOption("slow");
  await bench.getByTestId("stress-run").click();
  await expect(board).toHaveAttribute("data-input", "blocked", { timeout: 30_000 });
  await expect(page.locator('[data-animation-transfer-entity="stress-unit"]')).toBeVisible();
  await expect(bench.getByTestId("stress-result")).toHaveAttribute("data-result", "passed", {
    timeout: 12_000,
  });
  await expect(board).toHaveAttribute("data-input", "ready");
  await expect(board).toHaveAttribute("data-settled", "4");
  await expect(board.locator('[data-zone="field"]')).toBeVisible();
  await expect(bench).toContainText("Peak queue 3");
  await expect(bench).toContainText("Sound starts 4");
  await expect(page.locator('[data-animation-transfer-entity="stress-unit"]')).toHaveCount(0);
});

test("live catch-up skips stale playback and a fresh snapshot cancels the queued landing", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const bench = await open(page);
  const board = bench.getByTestId("stress-board");
  for (const [id, skipped, version, zone] of [
    ["backlog", 28, "28", "field"],
    ["sync", 4, "5", "trash"],
  ] as const) {
    await bench.locator('[data-stress-case="' + id + '"]').click();
    await bench.getByTestId("stress-run").click();
    await expect(bench.getByTestId("stress-result")).toHaveAttribute("data-result", "passed", {
      timeout: 30000,
    });
    await expect(bench).toContainText("Skipped " + skipped);
    await expect(bench).toContainText("Sound starts 0");
    await expect(board).toHaveAttribute("data-settled", version);
    await expect(board).toHaveAttribute("data-input", "ready");
    await expect(board.locator('[data-zone="' + zone + '"]')).toBeVisible();
    await expect(page.locator('[data-animation-transfer-entity="stress-unit"]')).toHaveCount(0);
  }
});

test("stop clears the queue and a hidden final card fails the instant check", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 375, height: 812 });
  const bench = await open(page);
  const board = bench.getByTestId("stress-board");
  await page.getByLabel("Mute previews").click();
  await bench.getByTestId("stress-run").click();
  await expect(board).toHaveAttribute("data-input", "blocked", { timeout: 30000 });
  await bench.getByRole("button", { name: "Stop" }).click();
  await expect(board).toHaveAttribute("data-settled", "0");
  await expect(board).toHaveAttribute("data-input", "ready");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByLabel(/Reduce motion/)).toBeChecked();
  const css = await page.addStyleTag({
    content:
      '[data-zone="field"] [data-sim-entity-id="stress-unit"] {visibility: hidden !important}',
  });
  await bench.getByTestId("stress-run").click();
  const result = bench.getByTestId("stress-result");
  await expect(result).toHaveAttribute("data-result", "failed");
  await expect(result).toContainText("Unexpected final board");
  await css.evaluate((element) => element.parentNode?.removeChild(element));
  await bench.getByTestId("stress-run").click();
  await expect(result).toHaveAttribute("data-result", "instant");
  await expect(bench).toContainText("Sound starts 0");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("switching tabs during a transfer cancels its pending sound and clears the old queue", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => window.localStorage.setItem("tcg:audioDebug", "1"));
  const starts: string[] = [];
  page.on("console", (event) => {
    if (event.text().includes("[sim-audio] started")) starts.push(event.text());
  });
  const bench = await open(page);
  await page.getByLabel("Playback speed").selectOption("slow");
  await bench.getByTestId("stress-run").click();
  const copy = page.locator('[data-animation-transfer-entity="stress-unit"]');
  await expect(copy).toBeVisible({ timeout: 30000 });
  await page.getByTestId("tab-motion").click();
  await expect(copy).toHaveCount(0);
  await page.getByTestId("tab-stress").click();
  await expect(bench.getByTestId("stress-board")).toHaveAttribute("data-settled", "0");
  // A second silent reconnect outlasts the cancelled first landing.
  await bench.locator('[data-stress-case="sync"]').click();
  await bench.getByTestId("stress-run").click();
  await expect(bench.getByTestId("stress-result")).toHaveAttribute("data-result", "passed");
  expect(starts).toEqual([]);
});
