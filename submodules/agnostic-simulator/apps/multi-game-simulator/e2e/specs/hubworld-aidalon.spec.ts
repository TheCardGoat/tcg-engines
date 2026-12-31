import { expect, test, type Page, type Locator } from "@playwright/test";
import { applyMove, chooseBotMove, createGame, projectGame } from "@tcg/hubworld-aidalon-engine";

const practice = "/hubworld-aidalon/simulator/practice";
const decisions = (page: Page) => page.getByRole("region", { name: "Match decisions" });
const council = (page: Page) => page.getByRole("region", { name: "Your council" });
const hand = (page: Page) => council(page).locator("button.hwa-hand-hit");

async function observeSounds(page: Page) {
  await page.addInitScript(() => localStorage.setItem("tcg:audioDebug", "1"));
  const sounds: string[] = [];
  page.on("console", async (message) => {
    if (!message.text().startsWith("[sim-audio] started")) return;
    const data = await message.args()[1].jsonValue();
    sounds.push(data.cue);
  });
  return sounds;
}

async function drag(page: Page, source: Locator, target: Locator, legal: boolean) {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (!from) throw new Error("Missing card");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 - 12, { steps: 3 });
  await expect(page.locator(".hwa-card-tile[data-dragging]")).toHaveCount(1);
  const to = await target.boundingBox();
  if (!to) throw new Error("Missing destination");
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  if (legal) await expect(target).toHaveAttribute("data-over", "true");
  await page.mouse.up();
  await expect(page.locator(".hwa-drag-face")).toHaveCount(0);
}

async function openFirstAction(page: Page, mode: "hotseat" | "bot" = "hotseat", mobile = false) {
  // Resume a real saved match just after both players passed in the opening window.
  const decks: [string, string] = ["PRC-001", "PRC-003"];
  const opening = { seed: 42, firstPlayer: 0 as const, decks };
  let game = createGame(opening);
  const moves: string[] = [];
  while (game.phase !== "action") {
    const move = projectGame(game, game.actor).moves.find((m) =>
      ["mulliganConfirm", "pass", "passReaction"].includes(m.kind),
    )!;
    moves.push(move.id);
    game = applyMove(game, game.actor, move.id);
  }
  await page.addInitScript(
    (record) => {
      const key = "tcg.hubworld-aidalon.practice.v1";
      if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, JSON.stringify(record));
    },
    {
      ...opening,
      moves,
      mode,
    },
  );
  await page.goto(practice);
  if (mode === "hotseat") await page.getByRole("button", { name: "Open Player 1 view" }).click();
  if (mobile) {
    await expect(page.locator(".hwa-pocket-grid")).toBeVisible();
    return;
  }
  await expect(page.locator(".hwa-mat canvas")).toBeVisible();
  await expect(page.locator(".hwa-mat[data-fallback]")).toHaveCount(0);
}

test("the full raised Council card is visible on hover and keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 720 });
  await openFirstAction(page);
  const cards = hand(page);
  await expect
    .poll(() => cards.first().evaluate((button) => button.getBoundingClientRect().bottom))
    .toBeGreaterThan(720);
  async function expectRaisedFace(card: Locator) {
    await expect
      .poll(() =>
        card.evaluate((button) => {
          const slot = button.closest(".card-fan-item");
          if (!slot || new DOMMatrix(getComputedStyle(slot).transform).a < 1.11) return false;
          const r = button.getBoundingClientRect();
          for (const y of [r.top + 4, r.bottom - 4])
            for (const x of [r.left + 10, r.right - 10]) {
              const node = document.elementFromPoint(x, y);
              if (!button.contains(node)) return [x, y, node?.className];
            }
          return true;
        }),
      )
      .toBe(true);
  }
  await cards.first().hover();
  await expectRaisedFace(cards.first());
  await page.mouse.move(0, 0);
  await cards.first().focus();
  await page.keyboard.press("Tab");
  await expect(cards.nth(1)).toBeFocused();
  await expectRaisedFace(cards.nth(1));
});

test("pickup keeps the raised card size and grip point", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 720 });
  await openFirstAction(page);
  const card = council(page).locator("button[data-draggable]").first();
  await card.hover();
  await expect
    .poll(() =>
      card.evaluate((node) => {
        const item = node.closest(".card-fan-item");
        return item && new DOMMatrix(getComputedStyle(item).transform).a;
      }),
    )
    .toBeCloseTo(1.12, 2);
  const from = await card.boundingBox();
  if (!from) throw new Error("Missing raised card");
  const x = from.x + from.width * 0.3;
  const y = from.y + from.height * 0.25;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 6, { steps: 2 });
  const held = page.locator(".hwa-drag-face");
  await expect(held).toBeVisible();
  const measured = await held.locator(".sim-card-face").boundingBox();
  if (!measured) throw new Error("Missing held card");
  expect(Math.abs(measured.width - from.width)).toBeLessThan(3);
  expect(Math.abs(measured.height - from.height)).toBeLessThan(3);
  expect(Math.abs(measured.x - from.x)).toBeLessThan(3);
  // Sensors can start tracking at the activation point or at the original press.
  expect(Math.abs(measured.y - from.y)).toBeLessThan(9);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(held).toHaveCount(0);
  await expect(hand(page)).toHaveCount(5);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`a staged card settles at the marked slot with motion preference ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await openFirstAction(page);
    const source = council(page).locator("button[data-draggable]").first();
    const name = await source.getAttribute("aria-label");
    const slot = page.getByRole("button", { name: "Player 1, Middle council, Empty" });
    // Observe the release synchronously so the test also works on slow rendering devices.
    const landingSeen = await page.evaluateHandle(() => {
      const result = { seen: false };
      const observer = new MutationObserver((records) => {
        if (
          records.some((record) =>
            Array.from(record.addedNodes).some(
              (node) => node instanceof Element && node.matches(".hwa-landing-card"),
            ),
          )
        ) {
          result.seen = true;
          observer.disconnect();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      return result;
    });
    await drag(page, source, slot, true);
    const landed = page.getByRole("button", { name: `Player 1, Middle council, ${name}` });
    await expect(landed).toHaveAccessibleDescription(/Unforged/);
    await expect(page.locator(".hwa-landing-card")).toHaveCount(0);
    await expect(landed.locator(".hwa-slot-label")).toHaveText(name + " · Unforged");
    await expect(page.locator(".action-flight")).toHaveCount(0);
    expect(await landingSeen.evaluate((result) => result.seen)).toBe(reducedMotion !== "reduce");
  });
}

test("the ticket punch stays docked when priority ends", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1018, height: 799 });
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "tcg.hubworld-aidalon.practice.v1",
      JSON.stringify({
        seed: 1,
        firstPlayer: 0,
        decks: ["PRC-001", "PRC-003"],
        mode: "bot",
        priorityMode: "Manual",
        moves: ["mulliganConfirm", "mulliganConfirm"],
      }),
    );
  });
  await page.goto(practice);
  const pass = page.getByRole("button", { name: "Pass instant priority" });
  await expect(pass).toBeEnabled();
  const punch = await pass.elementHandle();
  const position = await pass.boundingBox();
  await page.screenshot({ path: testInfo.outputPath("board-priority.png") });
  await pass.click();
  const idle = page.getByRole("button", { name: "Pass unavailable" });
  await expect(idle).toBeDisabled();
  await expect(decisions(page).locator('h2[data-phase="action"]')).toBeVisible();
  expect(await idle.evaluate((button, prior) => button === prior, punch)).toBe(true);
  expect(await idle.boundingBox()).toEqual(position);
  await page.screenshot({ path: testInfo.outputPath("board-main.png") });
});

test("drag a Council card onto its grid and shift it by clicking", async ({ page }, testInfo) => {
  const sounds = await observeSounds(page);
  await openFirstAction(page);
  const source = council(page).locator("button[data-draggable]").first();
  const name = await source.getAttribute("aria-label");
  await expect(source.locator(".hwa-action-label")).toHaveText("Stage");
  await drag(
    page,
    source,
    page.getByRole("button", { name: "Player 2, Front archives, Empty" }),
    false,
  );
  await expect(hand(page)).toHaveCount(5);
  await drag(
    page,
    source,
    page.getByRole("button", { name: "Player 1, Front archives, Empty" }),
    true,
  );
  await expect(hand(page)).toHaveCount(4);
  // Return priority through the visible table and have the rival gain a shard.
  for (let step = 0; step < 25; step++) {
    const legalShift = page.locator(".hwa-slot[data-draggable]");
    if (await legalShift.count()) break;
    const turn = page.getByRole("button", {
      name: /^(Open Player [12] view|Pass (instant|reaction) priority|Gain 1 shard)$/,
    });
    await turn.first().click();
  }
  await expect.poll(() => sounds.filter((cue) => cue === "card.play")).toHaveLength(1);
  const staged = page.getByRole("button", { name: `Player 1, Front archives, ${name}` });
  await staged.press("Shift+F10");
  await expect(page.getByRole("dialog")).toContainText(name!);
  await page.keyboard.press("Escape");
  await expect(staged.locator(".hwa-action-label")).toContainText("Shift");
  // Select a hand placement first. Picking up the grid card must take over all feedback.
  await council(page).locator("button[data-draggable]").first().click();
  await expect(page.locator(".hwa-slot[data-target]")).toHaveCount(9);
  await expect(staged).toHaveAccessibleDescription(/Stage to Front archives · Replace/);
  const corner = page.getByRole("button", { name: "Player 1, Back network, Empty" });
  const from = await staged.boundingBox();
  const illegal = await corner.boundingBox();
  if (!from || !illegal) throw new Error("Missing grid slot");
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 16, { steps: 3 });
  await page.mouse.move(illegal.x + illegal.width / 2, illegal.y + illegal.height / 2, {
    steps: 8,
  });
  await expect(page.locator(".hwa-slot[data-target]")).toHaveCount(2);
  await expect(corner).not.toHaveAttribute("data-target", "true");
  await expect(decisions(page)).toContainText("Release elsewhere to cancel");
  await expect(decisions(page).getByRole("button", { name: "Cancel" })).toHaveCount(0);
  const legal = page.getByRole("button", { name: "Player 1, Middle archives, Empty" });
  const to = await legal.boundingBox();
  if (!to) throw new Error("Missing shift destination");
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  await expect(legal).toHaveAttribute("data-over", "true");
  await expect(decisions(page)).toContainText("Shift to Middle archives");
  await page.screenshot({ path: testInfo.outputPath("skyrail-drag.png") });
  await page.mouse.move(illegal.x + illegal.width / 2, illegal.y + illegal.height / 2, {
    steps: 6,
  });
  await page.mouse.up();
  await expect(page.locator(".hwa-slot[data-target]")).toHaveCount(0);
  await expect(page.locator(".hwa-drag-face")).toHaveCount(0);
  await staged.press("Enter");
  await expect(page.locator(".hwa-slot[data-target]")).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath("table-placement.png") });
  await page.getByRole("button", { name: "Player 1, Front council, Empty" }).press("Enter");
  await expect(page.getByRole("button", { name: "Player 1, Front archives, Empty" })).toHaveCount(
    1,
  );
  await expect(
    page.getByRole("button", { name: /^Player 1, Front council, (?!Empty)/ }),
  ).toHaveCount(1);
});

test.describe("touch placement", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("selecting a hand card brings its legal grid into view", async ({ page }, testInfo) => {
    await openFirstAction(page, "hotseat", true);
    await expect(hand(page).first()).toBeInViewport({ ratio: 0.98 });
    await expect(hand(page).last()).toBeInViewport({ ratio: 0.98 });
    await page.getByRole("button", { name: "Opponent’s grid" }).tap();
    const source = council(page).locator("button[data-draggable]").first();
    await expect(source.locator(".hwa-action-label")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("skyrail-touch.png") });
    await source.tap();
    await expect(page.getByRole("button", { name: "Your grid" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const slot = page.getByRole("button", { name: "Player 1, Front archives, Empty" });
    await expect(slot).toHaveAttribute("data-target", "true");
    await slot.tap();
    await expect(hand(page)).toHaveCount(4);
  });
});

test("both opening Seekers show their full card without changing replacements", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1018, height: 799 });
  await page.goto(practice);
  await page.getByRole("button", { name: "Start match" }).click();
  const card = hand(page).first();
  await card.click();
  const replace = page.getByRole("button", { name: "Replace 1 card" });
  await expect(replace).toBeVisible();
  await page.getByRole("button", { name: /You.*Abnus Orzo/i }).hover();
  const preview = page.getByRole("tooltip");
  const art = preview.getByRole("img", { name: "Abnus Orzo full card" });
  await expect(art).toBeVisible();
  await expect
    .poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(art).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("seeker-preview.png") });
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  await page.mouse.move(0, 0);
  await card.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(preview.getByRole("img", { name: "Chairman Bo Pax full card" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: testInfo.outputPath("opening-selection.png") });
  await card.click();
  await expect(page.getByRole("button", { name: "Keep opening hand" })).toBeVisible();
});

test("mobile mulligan uses the card face and restores behind a private handoff", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/hubworld-aidalon/simulator");
  await page.getByRole("radio", { name: "Pass and play" }).check();
  await page.getByRole("button", { name: "Start match" }).click();
  await page.getByRole("button", { name: "Open Player 1 view" }).click();
  await expect(hand(page)).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Inspect council" })).toHaveCount(0);
  await page.getByRole("button", { name: /Opponent.*Chairman Bo Pax/i }).click();
  const inspection = page.getByRole("dialog", { name: "Card details" });
  await expect(inspection.getByRole("heading", { name: "Chairman Bo Pax" })).toBeVisible();
  await expect(inspection.locator(".sim-card-image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(inspection).toHaveCount(0);
  await hand(page).first().click();
  await expect(decisions(page).getByRole("button", { name: /Replace 1 card/ })).toBeVisible();
  await page.reload();
  await expect(council(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Open Player 1 view" }).click();
  await expect(hand(page).first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Opening Council" })).toBeVisible();
  for (let index = 1; index < 5; index++) await hand(page).nth(index).click();
  await expect(decisions(page).getByRole("button", { name: /Replace 5 cards/ })).toBeVisible();
  await expect(page.locator(".hwa-replace-stamp")).toHaveCount(5);
  for (let index = 1; index < 5; index++) await hand(page).nth(index).press("Space");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("mobile-opening.png"), fullPage: true });
  await decisions(page)
    .getByRole("button", { name: /Replace 1 card/ })
    .click();
  await expect(page.getByRole("heading", { name: "Pass to Player 2" })).toBeVisible();
  await expect(council(page)).toHaveCount(0);
});

test("a single browser plays from setup to a result against the heuristic", async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  // Fix only the opening shuffle. Setup, draws and all subsequent moves use the real engine.
  await page.addInitScript(() => {
    const sample = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends Exclude<BufferSource, ArrayBuffer>>(buffer: T): T => {
      if (buffer instanceof Uint32Array && buffer.length === 1) {
        buffer[0] = 9;
        return buffer;
      }
      return sample(buffer);
    };
  });
  await page.goto(practice);
  await expect(page.getByRole("radio", { name: "Play against computer" })).toBeChecked();
  await page.getByRole("button", { name: "Start match" }).click();
  const panel = decisions(page);
  await panel.getByRole("button", { name: "Keep opening hand" }).click();
  await page.getByRole("button", { name: "Priority: Smart" }).click();
  await page.getByRole("button", { name: /^Manual/ }).click();
  const phase = panel.locator("h2[data-phase]:not([data-bot-turn])");
  const review = panel.getByRole("button", { name: "Continue computer turn" });
  const result = page.getByRole("button", { name: "Play again" });
  const active = phase.or(review).or(result);
  let delved = false;
  for (let step = 0; step < 450; step++) {
    await active.first().waitFor({ state: "visible", timeout: 15000 });
    if (await result.isVisible()) break;
    await expect(page.getByRole("button", { name: /^Open Player [12] view$/ })).toHaveCount(0);
    if (await review.isVisible()) {
      await review.click();
      continue;
    }
    const current = await phase.getAttribute("data-phase");
    if (current === "finished") break;
    if (current === "action") {
      const delve = page.locator('.hwa-district[data-command="delve"]').last();
      const draw = page.locator('.hwa-district[data-command="draw"]');
      if (!delved && (await delve.isVisible())) {
        await delve.click();
        delved = true;
      } else if (await draw.isVisible()) await draw.click();
      else await page.getByRole("button", { name: "Gain 1 shard" }).click();
      continue;
    }
    if (current === "refresh") {
      await hand(page).first().click();
      continue;
    }
    const pass = page.locator("button.hwa-ticket-punch:enabled");
    if (await pass.isVisible()) {
      await pass.click();
      continue;
    }
    const controls = panel.locator("button.hwa-consent");
    const labels = (await controls.allTextContents()).map((text) => text.trim());
    const next =
      labels.find((s) =>
        /^(Pass |Skip |Approach |Avoid |Secure |Breach without |Leave |Retreat|Decline)/.test(s),
      ) ?? labels[0];
    if (next) await panel.getByRole("button", { name: next, exact: true }).first().click();
    else {
      const target = page.locator(".hwa-slot[data-target]").first();
      await expect(target, "Expected a legal grid target in " + current).toBeVisible();
      await target.click();
    }
  }
  expect(delved).toBe(true);
  await expect(result).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: /Victory|Defeat|Draw/ }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("computer-result.png"), fullPage: true });
  await page.getByRole("button", { name: "View board" }).click();
  const show = page.getByRole("button", { name: "Show result" });
  await expect(show).toBeFocused();
  await show.click();
  await expect(result).toBeVisible();
  await expect(page.locator('[role="dialog"]:focus-within')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(show).toBeFocused();
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Round 2");
});

test("restored results keep scores, log and final board reachable on a phone", async ({
  page,
}, testInfo) => {
  const decks: [string, string] = ["PRC-001", "PRC-003"];
  const opening = { decks, seed: 8412, firstPlayer: 0 as const };
  let state = createGame(opening);
  const moves: string[] = [];
  while (state.winner === null && moves.length < 1000) {
    const move = chooseBotMove(projectGame(state, state.actor));
    if (!move) throw new Error("Missing move");
    moves.push(move.id);
    state = applyMove(state, state.actor, move.id);
  }
  expect(state.winner).not.toBeNull();
  await page.addInitScript(
    (record) => sessionStorage.setItem("tcg.hubworld-aidalon.practice.v1", JSON.stringify(record)),
    { ...opening, moves, mode: "hotseat" },
  );
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto(practice);
  const summary = page.getByRole("dialog", { name: "Match ended" });
  await expect(summary.locator(".hwa-standings b")).toHaveText(
    state.players.map((player) => String(player.score.length)),
  );
  await page.screenshot({ path: testInfo.outputPath("result-phone.png") });
  await summary.getByRole("button", { name: "Match log" }).click();
  await page
    .getByRole("dialog", { name: "Match log" })
    .getByRole("button", { name: "Close" })
    .click();
  await summary.getByRole("button", { name: "View board" }).click();
  const show = page.getByRole("button", { name: "Show result" });
  await expect(show).toBeFocused();
  await show.click();
  await summary.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText("Choose your seekers")).toBeVisible();
});
for (const reduced of [false, true]) {
  test(
    "Network draw has a single sound and respects motion preferences, reduced=" + reduced,
    async ({ page }, testInfo) => {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      if (reduced) await page.setViewportSize({ width: 390, height: 844 });
      const sounds = await observeSounds(page);
      await openFirstAction(page, "bot", reduced);
      await page.locator('[data-command="draw"]').click();
      const flight = page.locator('.action-flight[data-from="0:network"][data-to="0:council:5"]');
      await expect(page.locator(".hwa-report")).toContainText("Network → Council");
      if (!reduced) {
        await expect(flight).toHaveCount(1);
        await expect(page.locator(".hwa-card-tile[data-arriving]")).toHaveCount(1);
        await page.screenshot({ path: testInfo.outputPath("draw.png") });
      }
      await expect(flight).toHaveCount(0);
      await expect(page.locator("[data-arriving]")).toHaveCount(0);
      await expect(hand(page)).toHaveCount(6);
      await expect.poll(() => sounds.filter((s) => s === "card.draw")).toHaveLength(1);
      if (reduced) await page.getByRole("button", { name: "Table menu" }).click();
      await page.getByRole("button", { name: "Sound effects" }).click();
      await page.getByRole("button", { name: "Mute", exact: true }).click();
      await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
    },
  );
}

test("unmuting after reload restores the chosen effects volume", async ({ page }) => {
  await page.goto(practice);
  const sound = page.getByRole("button", { name: "Sound effects" });
  await sound.click();
  const slider = page.getByRole("slider", { name: /Sound effects/ });
  await slider.press("Home");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("1");
  await page.getByRole("button", { name: "Mute", exact: true }).click();
  await page.reload();
  await sound.click();
  await page.getByRole("button", { name: "Unmute" }).click();
  await expect(slider).toHaveValue("1");
});
