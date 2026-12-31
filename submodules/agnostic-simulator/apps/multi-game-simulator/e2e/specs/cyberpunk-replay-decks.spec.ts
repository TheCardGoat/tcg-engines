import { expect, test, type Page } from "@playwright/test";
import { deckCountReplay } from "@cyberpunk/testing/replay-fixture";

async function openReplay(page: Page, ui: "v1" | "v2") {
  const playback = deckCountReplay();
  const replayPath = `/v1/games/cyberpunk/play/replays/${playback.replay.gameId}`;
  await page.route(`**${replayPath}`, (route) => route.fulfill({ json: playback }));
  await page.route(`**${replayPath}/chat`, (route) =>
    route.fulfill({ json: { object: "replay_chat", data: [] } }),
  );
  await page.goto(`/cyberpunk/simulator/replay/${playback.replay.gameId}?ui=${ui}&step=1`);
}

test("the V2 replay shows both deck counts after loading, seeking and reloading", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openReplay(page, "v2");
  const board = page.getByTestId("cyberpunk-board-v2");
  const expectCounts = async (player: number, rival: number) => {
    // The replay controls mount before the lazy-loaded V2 board.
    await expect(board).toBeVisible({ timeout: 20_000 });
    await expect(
      board.getByTestId("p-deck-stack").getByText(String(player), { exact: true }),
    ).toBeVisible();
    await expect(
      board.getByTestId("opp-deck-stack").getByText(String(rival), { exact: true }),
    ).toBeVisible();
  };

  await expectCounts(34, 33);
  await page.getByTitle("Previous step", { exact: true }).click();
  await expectCounts(34, 34);
  await expect(page).toHaveURL((url) => !url.searchParams.has("step"));
  await page.getByTitle("Next step", { exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("step") === "1");
  await page.reload();
  await expectCounts(34, 33);
});

test("the replay controls leave both mobile deck counts visible on either turn", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openReplay(page, "v1");

  const player = page.getByTestId("player-zone-summary-bar");
  const rival = page.getByTestId("rival-zone-summary-bar");
  await expect(player).toBeVisible({ timeout: 20_000 });
  // A number under the fixed toolbar can pass a visibility check but cannot receive a tap.
  await player.getByText("34", { exact: true }).click({ trial: true });
  await rival.getByText("33", { exact: true }).click({ trial: true });
  await page.getByTitle("Previous step", { exact: true }).click();
  await rival.getByText("34", { exact: true }).click({ trial: true });
  await player.getByText("34", { exact: true }).click({ trial: true });
});
