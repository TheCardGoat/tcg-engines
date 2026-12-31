import { expect, test } from "@playwright/test";
import { SimulatorAudioCueIdSchema } from "@tcg/protocol/animations";

// CI can exercise Original offline. The opt-in sweep also checks the actual CDN
// recordings in every available pack, including all rotating variants.
test("every sound starts, contains signal and leaves player preferences unchanged", async ({
  page,
}) => {
  const withRecordings = process.env.PLAYGROUND_AUDIO_CDN === "1";
  test.setTimeout(withRecordings ? 360_000 : 90_000);
  await page.addInitScript(() => {
    localStorage.setItem("matchmaking.player.soundPack", "signal");
    localStorage.setItem("matchmaking.player.soundVolume", "30");
    // Observe the decoded sample buffers handed to Web Audio. Keep the real
    // player and audio graph intact and exclude the offline synthesis pass.
    AudioBufferSourceNode.prototype.start = new Proxy(
      Reflect.get(AudioBufferSourceNode.prototype, "start"),
      {
        apply(start, node: AudioBufferSourceNode, args) {
          const buffer = node.buffer;
          if (node.context instanceof AudioContext && buffer && buffer.length > 1) {
            let peak = 0;
            for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
              for (const sample of buffer.getChannelData(channel))
                peak = Math.max(peak, Math.abs(sample));
            }
            performance.mark("fixture-audio-buffer", { detail: peak });
          }
          return Reflect.apply(start, node, args);
        },
      },
    );
  });
  await page.goto("/animation-fixtures?tab=sounds&game=flesh-and-blood", {
    waitUntil: "domcontentloaded",
  });
  const bench = page.getByTestId("sound-bench");
  await expect(bench).toBeVisible({ timeout: 45_000 });
  const total = SimulatorAudioCueIdSchema.options.length + 1;
  await expect(bench.locator("[data-audio-cue]")).toHaveCount(total);
  await expect(bench.getByTestId("sound-volume")).toHaveValue("30");
  await expect(bench.getByTestId("sound-pack-original")).toHaveAttribute("aria-pressed", "true");
  await expect(bench.getByTestId("open-audio-card.draw")).toHaveAttribute(
    "href",
    /dual-target-open$/,
  );
  const packs = withRecordings
    ? await bench.locator('[data-testid^="sound-pack-"]').all()
    : [bench.getByTestId("sound-pack-original")];
  for (const pack of packs) {
    await test.step(await pack.innerText(), async () => {
      await pack.click();
      await page.evaluate(() => performance.clearMarks("fixture-audio-buffer"));
      const samples = await bench
        .locator("[data-audio-cue]")
        .evaluateAll((rows) =>
          rows.reduce((sum, row) => sum + Number(row.getAttribute("data-samples")), 0),
        );
      expect(samples).toBeGreaterThanOrEqual(total);
      await bench.getByTestId("sound-run-all").click();
      await expect(bench.locator('[data-status="started"]')).toHaveCount(total, {
        timeout: 40_000,
      });
      await expect(bench.getByTestId("sound-stop")).toBeDisabled({ timeout: 10_000 });
      await expect(bench.locator('[data-status="started"]')).toHaveCount(total);
      const peaks = await page.evaluate(() =>
        performance
          .getEntriesByName("fixture-audio-buffer")
          .map((entry) => (entry instanceof PerformanceMark ? Number(entry.detail) : 0)),
      );
      expect(peaks).toHaveLength(samples);
      expect(Math.min(...peaks)).toBeGreaterThan(0);
    });
  }
  await page.getByTestId("tab-motion").click();
  await expect(bench).toHaveCount(0);
  expect(
    await page.evaluate(() => [
      localStorage.getItem("matchmaking.player.soundPack"),
      localStorage.getItem("matchmaking.player.soundVolume"),
    ]),
  ).toEqual(["signal", "30"]);
});
