import { expect, test, type Locator, type Page } from "@playwright/test";

const landscape = { width: 844, height: 390 };
const preview = "/riftbound/simulator/tests/previews?fixture=scenes&bot=manual&scene=";
const portuguese = "/riftbound/simulator/practice?lang=pt-br&fixture=scenes&bot=manual&scene=";
const field = '[data-decision-zone="shared:play"]';
const hand = ".riftbound-flat-hand.is-local [data-riftbound-card]";
const hidden = '.riftbound-arena-card-target[aria-label="Hidden card"]';

test.use({ viewport: landscape, hasTouch: true, contextOptions: { reducedMotion: "reduce" } });

async function point(locator: Locator, fractionX = 0.5) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Missing touch target");
  // The hand is clipped to show the top of each card, including its cost.
  const height = locator.page().viewportSize()!.height;
  return {
    x: box.x + box.width * fractionX,
    y: (box.y + Math.min(box.y + box.height, height)) / 2,
  };
}

// Real touch events exercise the drag sensor, including its activation threshold.
// Do not wait for a long press before moving.
async function drag(page: Page, source: Locator, target: Locator, fraction = 0.5, startX = 0.5) {
  const start = await point(source, startX);
  const client = await page.context().newCDPSession(page);
  try {
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    // Rune modes and eligible chain entries appear only after movement starts.
    const lifted = source === target ? start : { x: start.x, y: start.y - 18 };
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [lifted] });
    const end = await point(target, fraction);
    const drop = await target.getAttribute("data-phone-drop");
    for (let step = 1; step <= 10; step++) {
      const x = lifted.x + ((end.x - lifted.x) * step) / 10;
      const y = lifted.y + ((end.y - lifted.y) * step) / 10;
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    return drop;
  } finally {
    await client.detach();
  }
}

async function accepted(page: Page, type: string, card: string | null, details = {}) {
  await lastAccepted(page, { type, card, ...details });
}

async function lastAccepted(page: Page, action: Record<string, unknown>) {
  const log = page.locator("[data-accepted-actions]");
  await expect
    .poll(async () => JSON.parse((await log.getAttribute("data-accepted-actions"))!).at(-1))
    .toMatchObject(action);
}

async function fitsWithoutScroll(surface: Locator) {
  await expect(surface).toBeInViewport({ ratio: 1 });
  const overflow = await surface.evaluate((el) =>
    Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight),
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function holdToInspect(page: Page, card: Locator) {
  const panel = page.locator(".riftbound-card-inspection-panel");
  const client = await page.context().newCDPSession(page);
  try {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [await point(card)],
    });
    await expect(panel).toBeVisible();
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await client.detach();
  }
  await expect(panel.locator(".riftbound-inspection-face")).toBeInViewport({ ratio: 1 });
  await fitsWithoutScroll(panel.locator("[data-has-details] > [role=region]"));
  await expect(panel.getByRole("button", { name: "Markers & gear" })).toHaveCount(0);
  return panel;
}

test("keeps the board in landscape and restores the same decision after rotation", async ({
  page,
}) => {
  await page.goto(preview + "opponent-turn-focus");
  const button = page.locator(".riftbound-timing-action");
  await expect(page.locator(".riftbound-phone-turn")).toHaveText("Opponent's turn");
  await expect(button).toContainText("Your Focus");
  await expect(button).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Rotate to landscape", { exact: true })).toBeVisible();
  await expect(page.locator("[inert] .riftbound-arena")).toHaveCount(1);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
  await expect(button).toBeEnabled();
  await expect(page.locator(".riftbound-arena [data-window=focus]")).toContainText("Your Focus");
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    "[]",
  );
  const bounds = await page
    .locator(".riftbound-landscape-frame,.riftbound-timing-action,.riftbound-base-information")
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
  expect(bounds).toHaveLength(5);
  for (const rect of bounds) {
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(568);
    expect(rect.bottom).toBeLessThanOrEqual(320);
  }
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([568, 320]);
});

test("the other seat sees a private back and waits through the same showdown", async ({ page }) => {
  await page.goto(preview + "opponent-turn-focus&seat=p2");
  await expect(page.locator(".riftbound-phone-turn")).toHaveText("Your turn");
  const action = page.locator(".riftbound-timing-action");
  await expect(action).toContainText("Opponent’s Focus");
  await expect(action).toBeDisabled();
  await expect(page.locator(hidden)).toHaveAttribute("data-drag-disabled", "true");
  await expect(page.locator(hidden)).toHaveAttribute("data-riftbound-card", /^concealed:/);
  await page.locator(hidden).tap();
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    "[]",
  );
});

test("manual target arrows use the physical source and target after closing the menu", async ({
  page,
}) => {
  await page.goto(
    "/riftbound/simulator/tests/previews?fixture=manual&case=battlefield_conquer_pass_focus",
  );
  await page.getByRole("button", { name: "Open match panel" }).tap();
  await page.getByRole("button", { name: "Table actions" }).tap();
  await page.getByRole("tab", { name: "Table", exact: true }).tap();
  await page.getByRole("button", { name: "Add target arrow · T" }).tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const cards = page.locator(".riftbound-arena-card-target");
  await cards.filter({ hasText: "Ahri, Alluring" }).first().tap();
  await expect(page.locator(".riftbound-gesture-hint")).toContainText("Choose target");
  await cards.filter({ hasText: "Albus Ferros" }).first().tap();
  await expect(page.locator('[aria-label="Declared target arrows"] > path')).toHaveCount(1);
});

for (const choice of ["Banish", "Sacrifice"]) {
  test(`Smite accepts ${choice} on the affected card`, async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto("/riftbound/simulator/tests/previews?fixture=showdown&scene=smite-hourglass");
    const options = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
    await expect(options).toHaveCount(2);
    await page.locator(`[data-native-candidate][data-choice-mark="${choice}"]`).tap();
    await expect(options).toHaveCount(0);
    const survivor = choice === "Sacrifice" ? "Irresistible Faefolk" : "Zhonya's Hourglass";
    await expect(
      page.locator(`.riftbound-arena-card-target[aria-label^="${survivor}"]`),
    ).toHaveCount(1);
  });
}

test("identical damage effects are selected by their card faces", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "prompt-damageReplacement");
  const effects = page.locator(".riftbound-replacement-options .riftbound-prompt-card");
  await expect(effects).toHaveCount(2);
  await effects.last().tap();
  await lastAccepted(page, { type: "chooseDamageReplacement" });
});

test("manual play keeps the turn and the current Focus separate", async ({ page }) => {
  await page.goto(
    "/riftbound/simulator/tests/previews?fixture=manual&case=battlefield_conquer_pass_focus",
  );
  const action = page.locator(".riftbound-turn-controls .riftbound-turn-action");
  await expect(action).toHaveText("Pass focus");
  const bounds = await action.boundingBox();
  await action.tap();
  await expect(action).toHaveText("Opponent’s Focus");
  await expect(action).toBeDisabled();
  expect(await action.boundingBox()).toEqual(bounds);
  await expect(page.locator(".riftbound-turn-shortcut")).toBeVisible();
});

test("keeps all additional cost actions on screen and accepts the last card of a large hand", async ({
  page,
}) => {
  await page.goto(preview + "cost-paging");
  const local = page.locator(".riftbound-flat-hand.is-local");
  const spell = local.getByRole("button", { name: "Ruthless Strike", exact: true });
  await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
  const id = await spell.getAttribute("data-riftbound-card");
  const start = await point(spell, 0.2);
  await page.touchscreen.tap(start.x, start.y);
  await page.locator(".riftbound-arena-card-target[data-native-candidate=true]").first().tap();
  const surface = page.locator(".riftbound-card-action-surface");
  const more = page.getByRole("button", { name: "Show more cost choices" });
  await expect(more).toBeVisible();
  expect(
    await surface.evaluate((node) => node.scrollHeight - node.clientHeight),
  ).toBeLessThanOrEqual(1);
  await more.tap();
  const next = local.getByRole("button", { name: /Next .*hand page/ });
  for (let i = 0; i < 6 && (await next.isEnabled()); ++i) await next.tap();
  await expect(next).toBeDisabled();
  const last = local.locator("[data-riftbound-card]").last();
  const discard = await last.getAttribute("data-riftbound-card");
  const end = await point(last);
  await page.touchscreen.tap(end.x, end.y);
  await page.getByRole("button", { name: "Pay selected cost" }).tap();
  await accepted(page, "play", id, { costs: [[discard]] });
});

test("keeps the full Portuguese pass action accessible and its timer clear of the label", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(portuguese + "opponent-turn-focus");
  const action = page.getByRole("button", { name: "Passar para encerrar o confronto" });
  await expect(action.locator(".riftbound-primary-label")).toBeVisible();
  await expect(action.locator(".riftbound-primary-label")).toHaveText("Resolver");
  const position = await action.boundingBox();
  await page.goto(portuguese + "timer-response");
  const pass = page.getByRole("button", { name: "Passar prioridade", exact: true });
  const progress = pass.locator(".riftbound-pass-timer-fill");
  await expect(progress).toBeVisible();
  expect(await pass.boundingBox()).toEqual(position);
  const label = await pass.locator(".riftbound-primary-label").boundingBox();
  expect(label!.y + label!.height).toBeLessThan((await progress.boundingBox())!.y);
});

test("shows all four inspection choices and accepts a Portuguese draw with one tap", async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 270 });
  await page.goto(portuguese + "captain-inspect&seat=p1");
  const cards = page.locator('[data-card-picker="inspect"] .riftbound-prompt-card');
  await expect(cards).toHaveCount(4);
  await fitsWithoutScroll(page.locator(".riftbound-card-action-surface"));
  await expect(cards.last().locator(".riftbound-tray-card-art")).toBeInViewport({ ratio: 1 });
  await expect(cards.last().locator(".riftbound-prompt-card-caption")).toBeHidden();
  await expect(cards.last()).toBeDisabled();
  const choice = page.getByRole("button", { name: /Revelar e comprar .*Last Rites/ });
  const card = (await choice.getAttribute("data-testid"))?.slice("choice-card:".length);
  await choice.tap();
  await lastAccepted(page, { type: "chooseCards", cards: [card] });
});

test("shows all five spells without a list and opens the public face", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "long-spell-stack");
  await page.locator(".riftbound-stack-toggle").tap();
  const entries = page.locator("[data-chain-entry]");
  await expect(entries).toHaveCount(5);
  await expect(entries.last()).toBeInViewport({ ratio: 1 });
  await entries.last().tap();
  await expect(page.locator(".riftbound-card-inspection-panel")).toBeVisible();
});
test("keeps nine units in each base and the face-down card fixed across chain pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "deep-counter");
  const slots = page.locator(".riftbound-arena-card-target");
  await expect(slots).toHaveCount(21);
  const positions = () =>
    slots.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [
          node.getAttribute("data-riftbound-card"),
          x,
          y,
          width,
          height,
          node.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
        ];
      }),
    );
  const portraits = page.locator(".riftbound-arena-card-target[data-portrait]");
  await expect(portraits).toHaveCount(18);
  await expect(page.locator(".riftbound-art-tile[data-portrait] [data-might-number]")).toHaveCount(
    18,
  );
  expect(
    await portraits.evaluateAll((nodes) =>
      nodes.every((node) => {
        const box = node.getBoundingClientRect();
        return box.width >= 24 && box.height >= 30;
      }),
    ),
  ).toBe(true);
  const start = await positions();
  expect(start.filter((slot) => !slot[5])).toEqual([]);
  const action = page.locator(".riftbound-timing-action");
  const bounds = await action.boundingBox();
  const stack = page.locator(".riftbound-stack-toggle");
  await expect(stack).toHaveText("+11");
  await stack.tap();
  await page.locator("button.riftbound-chain-page").last().tap();
  await page.locator("button.riftbound-chain-page").last().tap();
  await expect(page.locator("[data-chain-entry='12']")).toBeVisible();
  expect(await positions()).toEqual(start);
  expect(await action.boundingBox()).toEqual(bounds);
  await expect(page.locator(hidden)).toBeVisible();
});
test("field rules stay accessible from the info icon", async ({ page }) => {
  await page.goto(preview + "opponent-turn-focus");
  const button = page.locator("button.riftbound-field-name").first();
  await expect(button).toHaveAccessibleName(/.+/);
  await expect(button.locator("svg")).toBeVisible();
  await button.tap();
  await expect(page.locator(".riftbound-card-inspection-panel")).toBeVisible();
});

test("keeps damage amounts in sync with both board targets on a short screen", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 270 });
  await page.goto(preview + "split");
  const targets = page.locator(".riftbound-arena-card-target:has(.riftbound-split-badge)");
  const badges = targets.locator(".riftbound-split-badge");
  await expect(badges).toHaveText(["3", "2"]);
  const ids = await targets.evaluateAll((cards) =>
    cards.map((c) => c.getAttribute("data-riftbound-card")!),
  );
  await fitsWithoutScroll(page.locator(".riftbound-card-action-surface"));
  await targets.last().tap();
  await expect(badges).toHaveText(["2", "3"]);
  await expect(page.locator(".sim-decision-split input")).toHaveValue("2");
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    "[]",
  );
  await page.locator(".sim-decision-commit").tap();
  await lastAccepted(page, {
    type: "assignSplitDamage",
    allocations: { [ids[0]!]: 2, [ids[1]!]: 3 },
  });
});

for (const viewport of [{ width: 667, height: 270 }, { width: 568, height: 320 }, landscape]) {
  test("six domains match the visible breakdown at " + viewport.width, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(preview + "deep-counter");
    for (const seat of ["is-local", "is-rival"]) {
      const area = page.locator(".riftbound-rune-area." + seat);
      const rows = area.locator(".riftbound-rune-group > span");
      await expect(rows).toHaveCount(6);
      const fractions = await rows.allTextContents();
      expect(fractions.every((value) => /^\d+\/\d+$/.test(value))).toBe(true);
      expect(
        await rows.evaluateAll((nodes) =>
          nodes.every((node) => {
            const box = node.getBoundingClientRect();
            const icon = node.querySelector("img")!.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(node);
            const content = range.getBoundingClientRect();
            return (
              box.height >= 9 &&
              icon.width >= 9 &&
              icon.left >= box.left - 0.5 &&
              content.right <= box.right + 0.5 &&
              node.scrollWidth <= node.clientWidth + 1
            );
          }),
        ),
      ).toBe(true);
      await expect(area.locator(".riftbound-rune-deck > span")).toBeInViewport({ ratio: 0.999 });
      await area.locator(".riftbound-resource-widget").tap();
      const table = page.getByRole("table", { name: "Runes on board" });
      await expect(table).toBeInViewport({ ratio: 1 });
      await fitsWithoutScroll(page.locator(".riftbound-resource-detail"));
      await expect(table.locator("tbody tr td:first-of-type")).toHaveText(fractions);
      await page.getByRole("button", { name: "Close resources" }).tap();
      await expect(table).toHaveCount(0);
    }
  });
}

test("two domains fit in the resource breakdown on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "equipped-base-overflow");
  const area = page.locator(".riftbound-rune-area.is-local");
  const rows = area.locator(".riftbound-rune-group > span");
  await expect(rows).toHaveCount(2);
  await area.locator(".riftbound-resource-widget").tap();
  await fitsWithoutScroll(page.locator(".riftbound-resource-detail"));
  await expect(
    page.getByRole("table", { name: "Runes on board" }).locator("tbody tr td:first-of-type"),
  ).toHaveText(await rows.allTextContents());
});

test("Sett can pay with one of six domains without covering the hand", async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  await page.goto(preview + "prompt-replacementPayment");
  const tray = page.locator(".riftbound-card-action-surface");
  const payments = tray.getByRole("group", { name: "Fund and pay" }).getByRole("button");
  await expect(payments).toHaveCount(6);
  await fitsWithoutScroll(tray);
  const bottom = await tray.evaluate((el) => el.getBoundingClientRect().bottom);
  const handTop = await page
    .locator(hand)
    .evaluateAll((cards) => Math.min(...cards.map((card) => card.getBoundingClientRect().top)));
  expect(Number.isFinite(handTop)).toBe(true);
  expect(bottom).toBeLessThanOrEqual(handTop);
  for (const choice of [
    ...(await payments.all()),
    tray.getByRole("button", { name: /Skip Sett/ }),
  ]) {
    await choice.tap({ trial: true });
  }
  await tray.getByRole("button", { name: /Recycle Body Rune.*Pay/ }).tap();
  await lastAccepted(page, { type: "payDeathReplacement", pay: true });
  await expect(tray).toHaveCount(0);
});

test("keeps every rune center reachable in a dense bank", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await page.goto(preview + "crowded-spell&seat=p1");
  const runes = page.locator(".riftbound-rune-area.is-local .riftbound-rune-hit");
  await expect(runes).toHaveCount(23);
  await expect
    .poll(() =>
      runes.evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const b = node.getBoundingClientRect();
            return !node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
          })
          .map((node) => node.getAttribute("aria-label")),
      ),
    )
    .toEqual([]);
});

test.describe("one continuous touch", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "CDP dispatches native touch movement in Chromium",
  );
  test("inspects gear on a crowded base and returns to the same position", async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "equipped-base-overflow");
    const unit = page.locator('.riftbound-arena-card-target[data-portrait][data-gear-count="2"]');
    await expect(unit).toHaveCount(1);
    const before = await unit.boundingBox();
    const panel = await holdToInspect(page, unit);
    await expect(panel.getByRole("button", { name: "Inspect attached Long Sword" })).toHaveCount(2);
    await panel.getByRole("button", { name: /Close Soaring Scout/ }).tap();
    await expect(panel).toHaveCount(0);
    expect(await unit.boundingBox()).toEqual(before);
  });

  test("holds the unit to inspect either attached card and returns without acting", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 270 });
    await page.goto(preview + "equipped-board&seat=p1");
    const unit = page.locator('.riftbound-arena-card-target[aria-label^="Soaring Scout,"]').first();
    const panel = await holdToInspect(page, unit);
    const gear = panel.getByRole("button", { name: "Inspect attached Long Sword" });
    await expect(gear).toHaveCount(2);
    await expect(gear.last()).toBeInViewport({ ratio: 1 });
    const bounds = await panel.boundingBox();
    await gear.last().tap();
    await expect(panel.getByRole("heading", { name: "Long Sword" })).toBeVisible();
    await panel.getByRole("button", { name: /← Soaring Scout/ }).tap();
    await expect(gear).toHaveCount(2);
    expect(await panel.boundingBox()).toEqual(bounds);
    await panel.getByRole("button", { name: "Close Soaring Scout" }).tap();
    await expect(panel).toHaveCount(0);
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      "[]",
    );
  });

  test("inspects a hidden card without spending Focus and plays it from that view", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto(preview + "opponent-turn-focus&seat=p1");
    const card = page.locator(hidden);
    const id = await card.getAttribute("data-riftbound-card");
    const panel = await holdToInspect(page, card);
    await expect(panel.getByText("Only you can see this card.")).toBeInViewport({ ratio: 1 });
    await expect(panel.getByRole("button", { name: "Play and hold" })).toBeVisible();
    const action = page.locator(".riftbound-timing-action");
    await expect(action).toContainText("Your Focus");
    const after = await panel.boundingBox();
    expect(after!.x + after!.width).toBeLessThan((await action.boundingBox())!.x);
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      "[]",
    );
    await panel.getByRole("button", { name: "Play from Hidden" }).tap();
    await accepted(page, "play", id);
  });
  test("moves the third trigger into first place in one drag and waits for confirmation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "equipped-trigger-order&seat=p2");
    const rows = page.locator(".sim-decision-grip");
    await expect(rows).toHaveCount(3);
    await fitsWithoutScroll(page.locator(".sim-decision-order ol"));
    const confirm = await point(page.locator(".sim-decision-commit"));
    expect(confirm.x).toBeGreaterThan(450);
    expect(confirm.y).toBeGreaterThan(260);
    expect(Math.abs((await point(rows.first())).y - 145)).toBeLessThan(5);
    const names = rows.locator("strong");
    const before = await names.allTextContents();
    const ids = await page
      .locator(".sim-decision-order li")
      .evaluateAll((items) => items.map((item) => item.getAttribute("data-order-id")));
    await drag(page, rows.last(), page.locator(".riftbound-phone-turn"));
    await expect(names).toHaveText(before);
    await drag(page, rows.last(), rows.first());
    await expect(names).toHaveText([before[2]!, before[0]!, before[1]!]);
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      "[]",
    );
    await page.locator(".sim-decision-commit").tap();
    await lastAccepted(page, {
      type: "orderTriggers",
      ids: [ids[2], ids[0], ids[1]],
    });
  });

  test("moves one damage between units with one slider drag", async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(portuguese + "split");
    const slider = page.locator(".sim-decision-split input");
    await expect(slider).toHaveValue("3");
    await drag(page, slider, slider, 0.98, 2 / 3);
    await expect(page.locator(".riftbound-split-badge")).toHaveText(["4", "1"]);
    await expect(page.locator(".sim-decision-endpoints b")).toHaveText(["4", "1"]);
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      "[]",
    );
  });

  test("stages a move before switching the same action button to combat damage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto(portuguese + "main");
    const source = page.locator(
      '.riftbound-arena-card-target[aria-label^="Vanguard Sergeant"]:not([data-drag-disabled])',
    );
    await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
    await drag(page, source, page.locator(field), 0.32);
    const confirm = page.locator(".riftbound-confirm-before-pass");
    await expect(confirm).toBeVisible();
    await expect(confirm.locator(".riftbound-unit-count")).toHaveText("1");
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      "[]",
    );
    expect(
      await confirm.evaluate((node) => node.scrollWidth - node.clientWidth),
    ).toBeLessThanOrEqual(1);
    const position = await confirm.boundingBox();
    await confirm.tap();
    const damage = page.locator(".riftbound-field-damage-confirm");
    await expect(damage).toHaveAccessibleName("Distribuir dano");
    await expect(damage).toHaveText("Atribuir");
    await expect(damage).toBeEnabled();
    expect(await damage.boundingBox()).toEqual(position);
    await damage.tap();
    await expect(damage).toHaveText("Vez do oponente");
    await expect(damage).toBeDisabled();
  });

  test("declares a spell on the assisted chain and records one approval", async ({ page }) => {
    await page.goto("/riftbound/simulator/tests/previews?fixture=manual&case=move_card");
    const spell = page.locator('.riftbound-flat-hand.is-local [data-riftbound-card="p1-spell"]');
    await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
    await drag(page, spell, page.locator('[data-phone-drop="manual:chain"]'));
    const entry = page.locator(".riftbound-physical-chain-entry");
    await expect(entry).toContainText("0/2");
    await page.getByRole("button", { name: "Approve effect", exact: true }).tap();
    await expect(entry).toContainText("1/2");
    await expect(page.getByRole("button", { name: "Revoke", exact: true })).toBeVisible();
  });

  test("uses a basic rune for energy on the assisted table", async ({ page }) => {
    await page.goto("/riftbound/simulator/tests/previews?fixture=manual&case=move_card");
    const source = page.locator(".riftbound-rune-area.is-local .riftbound-rune-hit").first();
    await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
    await drag(page, source, page.locator('[data-phone-drop="rune:energy"]'));
    await expect(source).toHaveAttribute("aria-label", /exhausted/);
  });
  test("recycles the last Fury rune beside the first Calm rune, without changing its domain", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto(preview + "crowded-spell&seat=p1");
    const source = page.locator('.riftbound-rune-hit[aria-label="Your Fury Rune 3, ready"]');
    const id = await source.getAttribute("data-riftbound-card");
    await drag(page, source, page.locator('[data-phone-drop="rune:power"]'));
    await accepted(page, "rune", id, { mode: "power" });
    await expect(page.locator(".riftbound-phone-drops")).toHaveCount(0);
  });
  for (const mode of ["power", "energy"]) {
    test("uses a rune for " + mode + " without a menu", async ({ page }) => {
      await page.goto(preview + "hidden");
      const source = page.locator(".riftbound-rune-area.is-local .riftbound-rune-hit").first();
      await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
      const id = await source.getAttribute("data-riftbound-card");
      await drag(page, source, page.locator('[data-phone-drop="rune:' + mode + '"]'));
      await accepted(page, "rune", id, { mode });
    });
  }

  test("targets the second attached Sword without hitting its host", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto(preview + "gear-targets");
    const spell = page.locator(hand + '[aria-label="Detonate"]');
    const card = await spell.getAttribute("data-riftbound-card");
    const target = page
      .locator(".riftbound-phone-gear [data-phone-drop]")
      .filter({ has: page.getByRole("button", { name: /Long Sword 2/ }) });
    const drop = await drag(page, spell, target);
    expect(drop).toMatch(/^attach:/);
    await accepted(page, "play", card, { targets: [[drop?.slice("attach:".length)]] });
  });

  test("keeps the selected page when starting a counter and cancels over Pass", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "deep-counter");
    await page.locator(".riftbound-stack-toggle").tap();
    const arrow = page.locator("button.riftbound-chain-page").last();
    const bounds = await arrow.boundingBox();
    await arrow.tap();
    await arrow.tap();
    await expect(page.locator('[data-chain-entry="12"]')).toBeVisible();
    expect(await page.locator("span.riftbound-chain-page").last().boundingBox()).toEqual(bounds);
    const source = page.locator(hand + '[aria-label="Wind Wall"]').first();
    const start = await point(source);
    const client = await page.context().newCDPSession(page);
    try {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: start.x, y: start.y - 22 }],
      });
      await expect(page.locator('[data-targeting] [data-chain-entry="12"]')).toBeVisible();
      const pass = await point(page.locator(".riftbound-timing-action"));
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pass] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await expect(page.locator("[data-phone-drop]")).toHaveCount(0);
      await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
        "data-accepted-actions",
        "[]",
      );
    } finally {
      await client.detach();
    }
  });

  test("holds a counter over the page arrow and drops it on the ninth entry", async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "deep-counter");
    const source = page.locator(hand + '[aria-label="Wind Wall"]').first();
    const id = await source.getAttribute("data-riftbound-card");
    const client = await page.context().newCDPSession(page);
    const start = await point(source);
    try {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: start.x, y: start.y - 22 }],
      });
      const arrow = page
        .locator(".riftbound-phone-chain[data-targeting] .riftbound-chain-page")
        .last();
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [await point(arrow)],
      });
      const ninth = page.locator('[data-phone-drop][data-chain-entry="9"]');
      const end = await point(ninth);
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
      const drop = await ninth.getAttribute("data-phone-drop");
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await accepted(page, "play", id, { targets: [[drop?.slice("attach:".length)]] });
    } finally {
      await client.detach();
    }
  });

  test("counters the chosen spell on a chain with two targets", async ({ page }) => {
    await page.goto(preview + "counter-targets");
    const source = page.locator(hand + '[aria-label="Wind Wall"]').first();
    await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
    const id = await source.getAttribute("data-riftbound-card");
    const target = page.locator('[data-phone-drop][aria-label*="Target Stupefy"]');
    const drop = await drag(page, source, target);
    expect(drop).toMatch(/^attach:/);
    await accepted(page, "play", id, { targets: [[drop?.slice("attach:".length)]] });
    await expect(page.locator("[data-phone-drop]")).toHaveCount(0);
  });
  for (const [intent, fraction] of [
    ["play", 0.24],
    ["hide", 0.76],
  ] as const) {
    test(
      "commits " + intent + " directly on the selected half of a controlled battlefield",
      async ({ page }) => {
        await page.goto(preview + "hidden");
        const source = page.locator(hand).first();
        await expect(page.locator(".riftbound-arena[data-phone]")).toBeVisible();
        const id = await source.getAttribute("data-riftbound-card");
        await drag(page, source, page.locator(field), fraction);
        await accepted(page, intent, id);
        await expect(page.locator('[data-hidden-choice="true"]')).toHaveCount(0);
      },
    );
  }

  for (const [scene, status] of [
    ["opponent-turn-focus", "Your Focus"],
    ["hidden-reaction", "Your Priority"],
  ] as const) {
    test("plays from face down on the opponent's turn with " + status, async ({ page }) => {
      await page.goto(preview + scene);
      await expect(page.locator(".riftbound-phone-turn")).toHaveText("Opponent's turn");
      await expect(page.locator(".riftbound-pass-face small")).toHaveText(status);
      const source = page.locator(hidden);
      const id = await source.getAttribute("data-riftbound-card");
      await drag(page, source, page.locator(field), 0.3);
      await accepted(page, "play", id);
      await expect(page.locator(hidden)).toHaveCount(0);
      expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
    });
  }
});
for (const additional of [false, true])
  test(
    "preserves the battlefield after a drop with " +
      (additional ? "additional cost" : "standard cost"),
    async ({ page }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await page.goto(preview + "optional-cost");
      const source = page.locator(hand).first();
      const id = await source.getAttribute("data-riftbound-card");
      await drag(page, source, page.locator(field));
      const options = page.locator(".riftbound-phone-pick");
      await fitsWithoutScroll(options);
      await expect(options).toContainText("Draw 1");
      await expect(options.locator(".riftbound-rules-energy")).toHaveText(["2", "2"]);
      await expect(
        options.getByRole("button", { name: "Additional cost" }).locator("img"),
      ).toHaveAttribute("src", /calm/i);
      await expect(page.locator(".riftbound-pick-art")).toBeVisible();
      await expect(options.getByRole("button", { name: "Additional cost" })).toBeVisible();
      await options
        .getByRole("button", { name: additional ? "Additional cost" : "Play card" })
        .tap();
      await accepted(page, "play", id, {
        location: "battlefield:0",
        ...(additional ? { payAdditional: true } : {}),
      });
    },
  );

test("leaves the hand clear while picking an equipment target", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "equip-targets");
  const pick = page.locator(".riftbound-card-action-surface:has(.riftbound-phone-pick)");
  const targets = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
  await expect(targets).toHaveCount(2);
  await expect(pick.locator(".riftbound-pick-art")).toBeVisible();
  expect((await pick.boundingBox())!.x).toBeGreaterThan(450);
  await pick.getByRole("button", { name: "Restore decision" }).tap();
  await page.getByRole("button", { name: "Minimize decision" }).tap();
  expect(await targets.first().evaluate((el) => getComputedStyle(el, "::after").content)).toBe(
    '""',
  );
  await targets.last().tap();
  await lastAccepted(page, { type: "chooseTargets" });
});
test("shows both rune owners and a fixed action for fifteen eligible runes", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "rune-owners");
  const panel = page.locator(".riftbound-rune-choice");
  await fitsWithoutScroll(panel);
  await expect(panel.getByRole("button", { name: "Skip" })).toBeInViewport({ ratio: 1 });
  await panel
    .getByRole("button", { name: /^Opponent/ })
    .first()
    .tap();
  await panel.getByRole("button", { name: /^You/ }).first().tap();
  await expect(panel.locator("footer b")).toHaveText("2 / 2");
  const button = await point(panel.getByRole("button", { name: "Confirm" }));
  expect(button.x).toBeGreaterThan(450);
  expect(button.y).toBeGreaterThan(260);
  const rows = await panel
    .locator(".riftbound-rune-picks")
    .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect()));
  expect(rows[0]!.bottom).toBeLessThan(120);
  expect(rows[1]!.top).toBeGreaterThan(200);
  expect(rows.every((row) => row.right < 110)).toBe(true);
  await panel.getByRole("button", { name: "Undo" }).tap();
  await expect(panel.locator("footer b")).toHaveText("1 / 2");
  await panel.getByRole("button", { name: "Confirm" }).tap();
  await lastAccepted(page, { type: "chooseTargets" });
});

test("cancel returns a staged Charm to the hand with motion enabled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(preview + "charm");
  const unit = page.locator(".riftbound-arena-card-target").first();
  const source = page.locator(hand).first();
  await drag(page, source, unit);
  await page.locator(".riftbound-cancel-destination").tap();
  await expect(page.locator(".riftbound-cancel-destination")).toHaveCount(0);
  await expect(page.locator(".riftbound-phone-chain")).toHaveCount(0);
  await expect(page.locator(".riftbound-timing-action")).toBeEnabled();
  await drag(page, source, unit);
  await expect(page.locator(".riftbound-cancel-destination")).toBeVisible();
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    "[]",
  );
});

// The portaled layer spans the board. Measure only its visible controls.
async function handsClear(page: Page, controls: Locator) {
  await expect(page.locator("[data-riftbound-hand]:visible")).toHaveCount(2);
  await expect(controls.first()).toBeVisible();
  const overlap = await controls.evaluateAll((nodes) => {
    const hands = Array.from(document.querySelectorAll("[data-riftbound-hand]")).map((hand) =>
      hand.getBoundingClientRect(),
    );
    return nodes
      .filter((node) => {
        const r = node.getBoundingClientRect();
        return hands.some(
          (h) => r.right > h.left && r.left < h.right && r.bottom > h.top && r.top < h.bottom,
        );
      })
      .map((node) => node.className);
  });
  expect(overlap).toEqual([]);
}

for (const viewport of [{ width: 568, height: 320 }, { width: 667, height: 320 }, landscape]) {
  test(
    "keeps a paged hand usable during payment and rune selection at " + viewport.width,
    async ({ page }) => {
      await page.setViewportSize(viewport);
      const local = page.locator(".riftbound-flat-hand.is-local");
      const next = local.getByRole("button", { name: /Next .*hand page/ });
      const back = local.getByRole("button", { name: /Previous .*hand page/ });
      await page.goto(preview + "payment-full-hand");
      await expect(next).toBeEnabled();
      const card = page.locator(hand).first();
      const id = await card.getAttribute("data-riftbound-card");
      await drag(page, card, page.locator(field), 0.5, 0.18);
      const tray = page.locator(".riftbound-card-action-surface[data-payment]");
      const cost = tray.getByRole("button", { name: "Additional cost" });
      await expect(cost).toBeVisible();
      await handsClear(page, tray);
      await expect(local.locator("[data-hand-active]")).toHaveCount(0);
      await tray.getByRole("button", { name: "Restore decision" }).tap();
      const minimize = tray.getByRole("button", { name: "Minimize decision" });
      await expect(minimize).toBeVisible();
      await handsClear(page, tray);
      await tray.getByRole("button", { name: /Move decision to/ }).tap();
      await handsClear(page, tray);
      await minimize.tap();
      await expect(cost).toBeVisible();
      await next.tap();
      await expect(back).toBeEnabled();
      await cost.tap();
      await accepted(page, "play", id, { location: "battlefield:0", payAdditional: true });
      await page.goto(preview + "runes-full-hand");
      const rows = page.locator(".riftbound-rune-picks, .riftbound-rune-choice footer");
      await expect(rows).toHaveCount(3);
      await handsClear(page, rows);
      await page.locator(".riftbound-rune-picks[data-local=true] button").first().tap();
      const undo = page
        .locator(".riftbound-rune-choice")
        .getByRole("button", { name: "Undo", exact: true });
      await expect(undo).toBeEnabled();
      await handsClear(page, rows);
      await next.tap();
      await back.tap();
      await expect(page.locator(".riftbound-rune-choice footer b")).toHaveText("1 / 2");
      await undo.tap();
      await page
        .locator(".riftbound-rune-choice footer")
        .getByRole("button", { name: "Skip" })
        .tap();
      await lastAccepted(page, { type: "chooseTargets" });
    },
  );
}

test("Veiled Temple leaves the hand and equipment accessible beside Skip", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "veiled-temple");
  const tray = page.locator(".riftbound-card-action-surface");
  const skip = tray.getByRole("button", { name: "Skip", exact: true });
  await expect(skip).toBeVisible();
  await handsClear(page, tray);
  await skip.tap();
  await lastAccepted(page, { type: "chooseTargets", payCost: false });
  await page.reload();
  const gear = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
  await expect(gear).toHaveCount(1);
  const id = await gear.getAttribute("data-riftbound-card");
  await gear.tap();
  await lastAccepted(page, { type: "chooseTargets", targets: [[id]] });
});

for (const scene of ["hirana-buff", "shaman-buff"]) {
  test(`${scene} spends the buff from the highlighted unit without a name button`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + scene);
    const card = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
    await expect(card).toHaveCount(1);
    await expect(page.getByRole("button", { name: /Spend a buff from/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Keep buff" })).toBeVisible();
    const id = await card.getAttribute("data-riftbound-card");
    await card.tap();
    await lastAccepted(page, { type: "chooseTargets", costs: [[id]] });
  });
}

test("the first Might effect can be chosen from either base", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "prompt-harmReplacement");
  const cards = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
  await expect(cards).toHaveCount(2);
  await cards.first().tap({ trial: true });
  await cards.last().tap();
  await lastAccepted(page, { type: "chooseHarmReplacement" });
});

test("Lunar Boon discards the tapped hand card without a second copy in the tray", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "lunar-boon");
  const picks = page.locator(hand + "[data-native-candidate=true]");
  await expect(picks).toHaveCount(2);
  await expect(
    page.locator(".riftbound-hand-choice-badge, .riftbound-prompt-card, .choice-chip"),
  ).toHaveCount(0);
  const card = picks.first();
  const handTop = (await page.locator(".riftbound-flat-hand.is-local").boundingBox())!.y;
  expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(handTop);
  await handsClear(page, page.locator(".riftbound-card-action-surface"));
  const id = await card.getAttribute("data-riftbound-card");
  const pos = await point(card, 0.25);
  await page.touchscreen.tap(pos.x, pos.y);
  await lastAccepted(page, { type: "chooseCards", cards: [id] });
});

test("Singularity keeps targets at their board coordinates through both picks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "singularity");
  const units = page.locator(".riftbound-arena-card-target");
  await expect(units).toHaveCount(3);
  const positions = () =>
    units.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [node.getAttribute("data-riftbound-card"), x, y, width, height];
      }),
    );
  const before = await positions();
  await page.locator(hand).first().tap();
  const picks = page.locator(".riftbound-arena-card-target[data-native-candidate]");
  await expect(picks).toHaveCount(2);
  await handsClear(page, page.locator(".riftbound-card-action-surface"));
  await expect(page.locator(".riftbound-prompt-card")).toHaveCount(0);
  expect(await positions()).toEqual(before);
  const ids = await picks.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-riftbound-card")),
  );
  await picks.first().tap();
  await picks.last().tap();
  await expect(page.locator(".riftbound-arena-card-target[data-native-selected]")).toHaveCount(2);
  expect(await positions()).toEqual(before);
  await page.getByRole("button", { name: /Confirm 2 target/i }).tap();
  // Singularity accepts an unordered pair. The engine canonicalizes the group.
  await lastAccepted(page, { type: "play", targets: [expect.arrayContaining(ids)] });
});

test("Transpositionist keeps the playable card in the hand beside Skip", async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  await page.goto(portuguese + "prompt-selectCards");
  const pick = page.locator(hand + "[data-native-candidate]");
  await expect(pick).toHaveCount(1);
  const surface = page.locator(".riftbound-card-action-surface");
  await handsClear(page, surface);
  await fitsWithoutScroll(surface);
  await expect(surface.locator(".riftbound-prompt-card")).toHaveCount(0);
  const id = await pick.getAttribute("data-riftbound-card");
  const start = await point(pick, 0.25);
  await page.touchscreen.tap(start.x, start.y);
  await lastAccepted(page, { type: "chooseCards", cards: [id] });
});

test("Yasuo selects one of two identical units directly on its battlefield", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "unforgiven-targets");
  await page.locator('[data-riftbound-card][aria-label="Yasuo, Unforgiven"]').tap();
  const picks = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
  await expect(picks).toHaveCount(2);
  await expect(page.locator(".sim-decision-option, .choice-chip")).toHaveCount(0);
  const id = await picks.last().getAttribute("data-riftbound-card");
  await picks.last().tap();
  await lastAccepted(page, { type: "activate", targets: [[id]], destinations: ["p1:base"] });
});

test("Fox-Fire keeps a legal subset on the cards after a reaction", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "fox-fire-retain");
  const picks = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
  await expect(picks).toHaveCount(4);
  const keep = page.locator(".riftbound-phone-pick button");
  await expect(keep).toBeDisabled();
  const ids = await picks.evaluateAll((cards) =>
    cards.map((c) => c.getAttribute("data-riftbound-card")),
  );
  for (const i of [3, 1, 2]) {
    await picks.nth(i).tap();
    await expect(picks.nth(i)).toHaveAttribute("data-choice-mark", "✓");
  }
  await expect(keep).toBeEnabled();
  await picks.nth(1).tap();
  await expect(keep).toBeDisabled();
  await picks.nth(1).tap();
  await keep.tap();
  await lastAccepted(page, { type: "chooseTargetSubset", targets: [ids.slice(1)] });
});

test("a tapped counter uses the original chain and keeps the next page reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "deep-counter");
  const source = page.locator(hand + '[aria-label="Wind Wall"]').first();
  const id = await source.getAttribute("data-riftbound-card");
  const start = await point(source);
  await page.touchscreen.tap(start.x, start.y);
  const chain = page.locator(".riftbound-phone-chain[data-targeting]");
  await chain.locator("button.riftbound-chain-page").last().tap();
  const target = chain.locator('button[data-chain-entry="9"]');
  const targetId = await target.getAttribute("data-riftbound-card");
  await target.tap();
  await accepted(page, "play", id, { targets: [[targetId]] });
});

for (const copy of [2, 3]) {
  test(`Aspiring Engineer picks Sprite Fountain ${copy} by its face with both hands clear`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "aspiring-engineer");
    const tray = page.locator(".riftbound-card-action-surface");
    const cards = tray.locator(".riftbound-offboard-targets button");
    await expect(cards.locator(".riftbound-tray-card-art")).toHaveCount(3);
    await expect(tray.locator(".choice-chip, .sim-decision-option")).toHaveCount(0);
    await expect(tray.getByRole("button", { name: /^Activate/ })).toHaveCount(0);
    await expect(page.locator(".riftbound-arena [data-activation]")).toHaveCount(2);
    await expect(tray.locator("button.riftbound-prompt-card")).toHaveCount(3);
    const gear = cards.nth(copy - 1);
    await expect(gear).toHaveAccessibleName(new RegExp(`Sprite Fountain · ${copy}`));
    const id = await gear.getAttribute("data-riftbound-card");
    expect(id).toBeTruthy();
    await fitsWithoutScroll(tray);
    await handsClear(page, tray);
    if (copy === 3) {
      await tray.getByRole("button", { name: "Move decision to bottom" }).tap();
      await expect(tray.getByRole("button", { name: "Move decision to top" })).toBeVisible();
      await fitsWithoutScroll(tray);
      await handsClear(page, tray);
    }
    await gear.tap();
    await lastAccepted(page, { type: "chooseTargets", targets: [[id]] });
  });
}

test("Aspiring Engineer keeps both abilities on their sources on a short Portuguese phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 270 });
  await page.goto(portuguese + "aspiring-engineer");
  const tray = page.locator(".riftbound-card-action-surface");
  await expect(tray.locator(".riftbound-offboard-targets .riftbound-tray-card-art")).toHaveCount(3);
  await expect(page.locator(".riftbound-arena [data-activation]")).toHaveCount(2);
  await fitsWithoutScroll(tray);
  await handsClear(page, tray);
  await page.locator(".riftbound-rail-card[data-activation]").tap({ trial: true });
  const ability = page.locator(".riftbound-arena-card-target[data-activation]");
  await ability.tap();
  await lastAccepted(page, { type: "activate" });
});

test("starting a practice game closes the match menu before the next deal", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/riftbound/simulator/practice?mode=bot");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Play first").or(button("Confirm deck")).first().waitFor();
  if (await button("Play first").isVisible()) await button("Play first").tap();
  await button("Confirm deck").tap();
  await button("Keep opening hand").tap();
  await button("Open match panel").tap();
  const menu = page.getByRole("dialog", { name: "Match menu" });
  await menu.getByText("Decks and new game", { exact: true }).tap();
  await menu.getByLabel("Shuffle seed").fill("429929");
  await button("Start new game").tap();
  await expect(menu).toBeHidden();
  await button("Play first").tap();
  await button("Confirm deck").tap();
  await button("Keep opening hand").tap();
  await expect(button("End turn")).toBeEnabled();
});

for (const edge of ["Top", "Bottom"]) {
  test(
    "opens the inspected card from the " + edge.toLowerCase() + " of the physical deck",
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(
        "/riftbound/simulator/tests/previews?fixture=manual&case=battlefield_conquer_pass_focus",
      );
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      await button("Open match panel").tap();
      await button("Table actions").tap();
      await page.getByRole("tab", { name: "Piles" }).tap();
      await button("Browse deck").tap();
      // Observe insertion even on devices where an entire flight fits between polls.
      const moves = await page.evaluateHandle(() => {
        const origins: string[] = [];
        const observer = new MutationObserver((records) => {
          for (const record of records)
            for (const node of record.addedNodes) {
              if (node instanceof HTMLElement && node.dataset.riftboundReveal)
                origins.push(node.dataset.riftboundReveal);
            }
        });
        observer.observe(document.body, { childList: true });
        return { origins, observer };
      });
      await button(edge).tap();
      await expect.poll(() => moves.evaluate((m) => m.origins)).toEqual([edge.toLowerCase()]);
      await expect(page.locator("[data-riftbound-reveal]")).toHaveCount(0);
      const card = page.locator(".riftbound-deck-peek [aria-pressed=false][data-riftbound-card]");
      await card.tap();
      await expect(
        page.locator(".riftbound-deck-peek [aria-pressed=true][data-riftbound-card]"),
      ).toHaveCount(1);
      expect(
        await moves.evaluate((m) => {
          m.observer.disconnect();
          return m.origins;
        }),
      ).toEqual([edge.toLowerCase()]);
    },
  );
}

for (const viewport of [{ width: 568, height: 320 }, { width: 667, height: 375 }, landscape]) {
  test(
    "Open Edge aligns four counters and keeps the opponent hand private at " + viewport.width,
    async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(preview + "opponent-turn-focus");
      const groups = page.locator("[data-open-edge] .riftbound-resource-piles");
      await expect(groups).toHaveCount(2);
      const centers = async () =>
        groups.evaluateAll((nodes) =>
          nodes.map((group) =>
            Array.from(
              group.querySelectorAll(
                ".riftbound-field-score-line > span, .zone-deck .riftbound-zone-count, .zone-discard .riftbound-zone-count",
              ),
              (cell) => {
                const rect = cell.getBoundingClientRect();
                return rect.x + rect.width / 2;
              },
            ),
          ),
        );
      const columns = await centers();
      expect(columns[0]).toHaveLength(4);
      for (const [index, x] of columns[0]!.entries()) {
        expect(Math.abs(x - columns[1]![index]!)).toBeLessThanOrEqual(1);
        if (index) expect(x - columns[0]![index - 1]!).toBeGreaterThanOrEqual(24);
      }
      const rival = page.locator(".riftbound-rival-count");
      const action = page.locator(".riftbound-timing-action");
      const before = await action.boundingBox();
      await rival.tap();
      const fan = page.locator(".riftbound-blind-fan > div");
      await expect(fan.locator("button")).toHaveCount(5);
      await expect(fan.locator("img, [data-riftbound-card], [title]")).toHaveCount(0);
      await expect(fan.locator("button:enabled")).toHaveCount(0);
      await rival.tap();
      await expect(fan).toHaveCount(0);
      expect(await action.boundingBox()).toEqual(before);
      await page.goto(preview + "payment-full-hand");
      await expect(groups.locator(".riftbound-field-score-line > span")).toHaveText([
        "0",
        "0",
        "0",
        "0",
      ]);
      expect(await centers()).toEqual(columns);
    },
  );
}

for (const repeat of [true, false]) {
  test(`Falling Star keeps both picks on the board with undo (repeat target ${repeat})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto(preview + "falling-star");
    await page.locator(hand).first().tap();
    const picks = page.locator(".riftbound-arena-card-target[data-native-candidate=true]");
    await expect(picks).toHaveCount(2);
    const ids = await picks.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-riftbound-card")),
    );
    const hint = page.locator(".riftbound-target-caption");
    await expect(hint).toContainText("Choose target 1");
    await picks.first().tap();
    await expect(hint).toContainText("Choose target 2");
    const corner = page.locator(".riftbound-card-action-surface");
    expect((await corner.boundingBox())!.x).toBeGreaterThan(450);
    await corner.getByRole("button", { name: "Undo", exact: true }).tap();
    await expect(hint).toContainText("Choose target 1");
    await picks.first().tap();
    await picks.nth(repeat ? 0 : 1).tap();
    await lastAccepted(page, { type: "play", targets: [[ids[0]], [ids[repeat ? 0 : 1]]] });
  });
}

test("uses a single row for funded amounts and keeps additional funding reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(preview + "payment");
  const surface = page.locator(".riftbound-card-action-surface[data-payment]");
  const picks = surface.locator("[data-spend]");
  await expect(picks.locator("button")).toHaveCount(3);
  expect((await surface.boundingBox())!.height).toBeLessThan(52);
  await handsClear(page, surface);
  await surface.getByRole("button", { name: "Restore decision" }).tap();
  await expect(surface.getByText("Additional funding", { exact: true })).toBeVisible();
  await surface.getByRole("button", { name: "Minimize decision" }).tap();
  await picks.getByRole("button", { name: /Spend 2 Power/i }).tap();
  await lastAccepted(page, { type: "payPower", amount: 2 });
});
test("keeps the artwork, readable costs and exhausted markers separate from hidden cards", async ({
  page,
}) => {
  await page.goto(preview + "opponent-turn-focus");
  await expect(page.locator(".riftbound-art-tile[data-exhausted]")).toHaveCount(2);
  await expect(page.locator(".riftbound-hand-cost b")).toHaveText(["4", "2", "1", "7", "3", "7"]);
  await expect(page.locator(".riftbound-art-tile [data-might-number]")).toHaveCount(7);
  await expect(page.locator(hidden)).toHaveCount(1);
  const card = page.locator(hand).first();
  await holdToInspect(page, card);
});
