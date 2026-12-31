import { expect, test, type Page } from "@playwright/test";

const liveLayers =
  "[data-animation-transfer-entity],[data-animation-overlay],[data-animation-state-change],[data-cinematic-scene],[data-cinematic-style]";
async function open(page: Page, tab = "motion") {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/animation-fixtures?tab=" + tab, { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-animation-fixture-ready="true"]')).toBeVisible({
    timeout: 45_000,
  });
}

test("every motion renders, settles once, starts the expected sounds and clears its layers", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await open(page);
  await page.getByLabel("Playback speed").selectOption("fast");
  const count = await page.locator("[data-motion-case]").count();
  expect(count).toBeGreaterThan(60);
  await page.getByTestId("motion-run-all").click();
  await expect(page.locator("[data-cinematic-progress]")).toContainText(
    "Finished " + count + " / " + count,
    { timeout: 100_000 },
  );
  expect(
    await page
      .locator('[data-motion-case]:not([data-result="passed"])')
      .evaluateAll((nodes) =>
        nodes.map((el) => [el.getAttribute("data-motion-case"), el.getAttribute("title")]),
      ),
  ).toEqual([]);
  await expect(page.locator(liveLayers)).toHaveCount(0);
});

test("missing visuals fail a real check, and retry inspects the same case again", async ({
  page,
}) => {
  await open(page);
  const css = await page.addStyleTag({
    content: "[data-animation-transfer-entity]{visibility:hidden!important}",
  });
  await page.getByTestId("motion-play").click();
  const result = page.getByTestId("motion-result");
  await expect(result).toHaveAttribute("data-result", "failed");
  await expect(result).toContainText("No frame");
  await css.evaluate((element) => element.parentNode?.removeChild(element));
  await page.getByRole("button", { name: "Retry failed" }).click();
  await expect(result).toHaveAttribute("data-result", "passed");
  await expect(
    page.locator('[data-zone="cinematic-destination"] [data-sim-entity-id="cinematic-source"]'),
  ).toBeVisible();
  await page.getByLabel("Reset board").click();
  await expect(
    page.locator('[data-zone="cinematic-origin"] [data-sim-entity-id="cinematic-source"]'),
  ).toBeVisible();
});

test("skip, reduced motion and missing targets cannot pass for visible playback", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("Mute previews").click();
  await page.locator('[data-motion-case="scene-volley"]').click();
  await page.getByTestId("motion-play").click();
  await expect(page.locator("[data-cinematic-scene]")).toBeAttached();
  await page.getByTestId("motion-stop").click();
  const result = page.getByTestId("motion-result");
  await expect(result).toHaveAttribute("data-result", "untested");
  await expect(page.locator(liveLayers)).toHaveCount(0);
  await page.getByLabel("Reduce motion").check();
  await page.locator('[data-motion-case="hide-move"]').click();
  await page.getByTestId("motion-play").click();
  await expect(result).toHaveAttribute("data-result", "instant");
  const hidden = page.locator('[data-zone="cinematic-destination"] [data-face="hidden"]');
  await expect(hidden).toHaveText("Hidden card");
  await page.getByLabel("Reduce motion").uncheck();
  await page.getByLabel("Remove targets").check();
  await page.locator('[data-motion-case="connection"]').click();
  await page.getByTestId("motion-play").click();
  await expect(result).toHaveAttribute("data-result", "diagnostic");
  await expect(page.locator(liveLayers)).toHaveCount(0);
});

test("all action recipes and grouped damage contacts complete exactly once", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "actions");
  await page.getByLabel("Playback speed").selectOption("fast");
  const cases = page.locator("[data-action-case]");
  const count = await cases.count();
  expect(count).toBeGreaterThanOrEqual(31);
  await page.getByRole("button", { name: "Run all", exact: true }).click();
  await expect(page.locator("[data-action-progress]")).toContainText("Settled", {
    timeout: 40_000,
  });
  await expect(page.locator('[data-action-case][data-result="passed"]')).toHaveCount(count);
  await page.getByLabel("Playback speed").selectOption("off");
  const double = page.locator('[data-action-case="double"]');
  await double.click();
  await expect(double).toHaveAttribute("data-result", "passed");
  await expect(double).toHaveAttribute("aria-description", /2 of 2 contacts/);
});

test("the compact layout preserves navigation, game selection and transition speed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  await page.getByLabel("Playback speed").selectOption("slow");
  for (const tab of ["motion", "actions", "transitions", "sounds", "stress", "games"]) {
    await page.getByTestId("tab-" + tab).click();
    await expect(page.getByTestId("tab-" + tab)).toHaveAttribute("aria-current", "page");
    if (tab === "transitions")
      await expect(page.getByRole("link", { name: /Prompt controls/ })).toHaveAttribute(
        "href",
        /speed=slow$/,
      );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
  }
  await page.getByTestId("animation-game-riftbound").click();
  await expect(page).toHaveURL(/\?game=riftbound$/);
  await page.getByTestId("tab-sounds").click();
  await expect(page.getByLabel("Game links")).toHaveValue("riftbound");
  await expect(page).toHaveURL(/tab=sounds&game=riftbound$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?game=riftbound$/);
  await expect(page.getByTestId("animation-game-riftbound")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("visible but stationary transfers fail, retry measures travel, and mute leaves no onset", async ({
  page,
}) => {
  await open(page);
  const css = await page.addStyleTag({
    content: "[data-animation-transfer-entity]{transform:none!important}",
  });
  const result = page.getByTestId("motion-result");
  await page.getByTestId("motion-play").click();
  await expect(result).toHaveAttribute("data-result", "failed");
  await expect(result).toContainText("Frozen transfer");
  await expect(page.locator("[data-travel]")).toHaveText("0 px");
  await css.evaluate((node) => node.parentNode?.removeChild(node));
  await page.getByRole("button", { name: "Retry failed" }).click();
  await expect(result).toHaveAttribute("data-result", "passed");
  await expect(page.locator("[data-travel]")).toHaveText(/^[1-9]\d+ px$/);
  await expect(page.locator("[data-frame-count]")).toContainText("Longest gap");
  await page.getByLabel("Mute previews").click();
  await page.getByTestId("motion-play").click();
  await expect(result).toHaveAttribute("data-result", "passed");
  await expect(page.locator("[data-sync-cue]")).toHaveCount(0);
});

test("leading silence flags late sound at the visible landing even when the cue starts on time", async ({
  page,
}) => {
  // Silence only the opening of the live sound. The callback still fires on time.
  await page.addInitScript(() => {
    AudioBufferSourceNode.prototype.start = new Proxy(
      Reflect.get(AudioBufferSourceNode.prototype, "start"),
      {
        apply(start, node: AudioBufferSourceNode, args) {
          const buffer = node.buffer;
          if (node.context instanceof AudioContext && buffer && buffer.duration > 0.18) {
            for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
              const samples = buffer.getChannelData(channel);
              samples.fill(0, 0, Math.round(0.15 * buffer.sampleRate));
            }
          }
          return Reflect.apply(start, node, args);
        },
      },
    );
  });
  await open(page);
  await page.locator('[data-motion-case="underlay"]').click();
  await page.getByTestId("motion-play").click();
  const cue = page.locator('[data-sync-cue="card.play"]');
  await expect(cue).toContainText("arrival");
  await expect(cue).toHaveAttribute("data-clock", /output|render/);
  await expect(cue).toHaveAttribute("data-review", "true");
  expect(Number(await cue.getAttribute("data-drift-ms"))).toBeGreaterThan(80);
  await expect(page.getByTestId("motion-summary")).toContainText("1 timing alert ·");
  await expect(page.getByTestId("motion-result")).toContainText("Check timing");
  await page.getByRole("button", { name: /Recheck timing/ }).click();
  await expect(page.getByTestId("motion-result")).toContainText("Check timing");
  await page.getByLabel("Playback speed").selectOption("off");
  await page.getByTestId("motion-play").click();
  await expect(page.getByTestId("motion-result")).toHaveAttribute("data-result", "instant");
  await expect(page.locator("[data-quality]")).toHaveCount(0);
});

test("both repeated action impacts have their own onset measurement", async ({ page }) => {
  await open(page, "actions");
  await page.locator('[data-action-case="double"]').click();
  const hits = page.locator('[data-sync-cue="combat.hit"]');
  await expect(hits).toHaveCount(2);
  for (const hit of await hits.all()) {
    await expect(hit).toContainText("impact");
    await expect(hit).toHaveAttribute("data-clock", /output|render/);
  }
});

test("weighted landing sync uses the visible compression after travel", async ({ page }) => {
  await open(page);
  await page.locator('[data-motion-case="scene-landing-4"]').click();
  await page.getByTestId("motion-play").click();
  await expect(page.getByTestId("motion-result")).toHaveAttribute("data-result", "passed");
  await expect(page.locator('[data-sync-cue="card.play"]')).toContainText("impact");
  await expect(page.locator("[data-travel]")).toHaveText(/^[1-9]\d+ px$/);
});

// Run timing checks with one browser worker. Capturing the scene during
// playback can stall the renderer and contaminate the frame samples.
test.describe("playground timing", () => {
  test.skip(process.env.PLAYGROUND_TIMING !== "1", "Requires an isolated timing run");

  for (const width of [1280, 375]) {
    test("landing sound stays within the sync target at " + width + " px", async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await open(page);
      await page.getByLabel("Playback speed").selectOption("normal");
      await page.locator('[data-motion-case="sequence"]').click();
      for (const run of ["first play", "replay"]) {
        await page.getByTestId("motion-play").click();
        await expect(page.getByTestId("motion-result")).toHaveAttribute("data-result", "passed");
        const landing = page.locator('[data-sync-cue="card.play"]');
        await expect(landing).toContainText("arrival");
        await expect(landing).toHaveAttribute("data-clock", /output|render/);
        expect(
          await landing.getAttribute("data-review"),
          run + " — " + (await landing.innerText()),
        ).toBe("false");
      }
    });
  }

  test("pixel camera keeps the board effect within the frame gap target", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await open(page);
    await page.getByLabel("Playback speed").selectOption("normal");
    await page.locator('[data-motion-case="scene-camera-pixel"]').click();
    const stage = page.locator("[data-cinematic-stage]");
    const artwork = stage.locator("[data-animation-pixel-surface]");
    await expect(artwork).toHaveCount(3);
    for (const run of ["first play", "replay"]) {
      await page.getByTestId("motion-play").click();
      await expect
        .poll(
          () =>
            artwork.evaluateAll(
              (nodes) =>
                nodes.filter((node) => getComputedStyle(node).filter.includes("-pixels")).length,
            ),
          { intervals: [100] },
        )
        .toBe(3);
      await expect(stage).toHaveCSS("filter", "none");
      await expect(page.locator('[data-scene-kind="backdrop"] path').first()).toBeVisible();
      await expect(page.getByTestId("motion-result")).toHaveAttribute("data-result", "passed");
      await expect(artwork.first()).toHaveCSS("filter", "none");
      const gap = page.locator("[data-frame-count] span").filter({ hasText: "Longest gap" });
      expect(await gap.getAttribute("data-review"), run + " — " + (await gap.innerText())).toBe(
        "false",
      );
    }
  });
});
