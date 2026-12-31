// Run against the standalone Riftbound simulator. This script starts only Chrome.
// Set REVIEW to a capture directory to save each board, focused decision and accepted action.
// For the review gallery, use implemented/desktop and implemented/landscape, copy the
// sibling review HTML to index.html and the review JSON to implemented/choices.json.
// Original captures and the design/ directory sit beside index.html.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:5195/");
const boardCard = Symbol("highlighted board card");
const cards = (...ids) => ({ type: "chooseCards", cards: ids });
const location = { type: "chooseLocation", location: "battlefield:1" };
const split = (id) => [{ card: id }, "Deal 5 damage"];
const native = [
  ["cards", [/Recycle · Vanguard Sergeant/], cards("card:21")],
  ["choice", ["Channel 1 rune"], { type: "chooseOption", option: 0 }],
  ["damage", ["Assign damage"], { type: "assignDamage", order: ["card:45", "card:43"] }],
  [
    "damageReplacement",
    [/copy 2/],
    { type: "chooseDamageReplacement", replacement: "doubling:340" },
  ],
  [
    "deathReplacement",
    [/copy 2/],
    { type: "chooseDeathReplacement", unit: "card:1", replacement: "replacement:card:146:1" },
  ],
  ["effectPayment", ["Decline cost"], { type: "payEffect", pay: false }],
  ["equipPayment", [/^Equip /], { type: "payEquip", pay: true, ability: 0, costs: [] }],
  [
    "finalizePlay",
    ["Play at base"],
    {
      type: "play",
      card: "card:3",
      targets: [],
      destinations: [],
      costs: [],
      payAdditional: false,
      location: "p1:base",
    },
  ],
  [
    "harmReplacement",
    [/Change Might/],
    { type: "chooseHarmReplacement", replacement: "card:21:1:native:replace" },
  ],
  ["inspectDeck", [/Playful Phantom/], { ...cards("card:1"), order: [] }],
  [
    "inspectReplacement",
    ["Banish"],
    { type: "inspectReplacement", card: "card:1", decision: "banish" },
  ],
  [
    "orderTriggers",
    [/Swap order/, "Place in this order"],
    { type: "orderTriggers", ids: ["trigger:49", "trigger:48"] },
  ],
  ["payEnergy", ["Spend 1 Energy"], { type: "payEnergy", amount: 1 }],
  ["payPower", ["Spend 0 Power"], { type: "payPower", amount: 0 }],
  ["playOrder", [/Swap order/, "Play in this order"], cards("card:144", "card:142")],
  [
    "replacementPayment",
    ["Skip Sett, The Boss replacement"],
    { type: "payDeathReplacement", pay: false },
  ],
  ["selectCards", [boardCard], cards("card:1")],
  ["showdown", [{ zone: "Choose Battlefield II" }], location],
  ["spellChoices", ["Keep current choices"], { type: "keepChoices" }],
  [
    "splitDamage",
    split("card:68"),
    { type: "assignSplitDamage", allocations: { "card:68": 4, "card:70": 1 } },
  ],
  ["targetSubset", ["Continue without targets"], { type: "chooseTargetSubset", targets: [[]] }],
  ["targets", [], { type: "chooseTargets", targets: [[]], destinations: [], costs: [] }],
  ["token", [{ zone: "Choose Battlefield II" }], location],
  ["triggerSubject", [boardCard], cards("card:76")],
  ["recycleOrder", ["Calm Rune Rune deck · Drawn earlier"], cards("card:25", "card:23")],
  ["cards-attachmentCopy", [boardCard], cards("card:146")],
  ["cards-deathSacrifice", [boardCard], cards("card:216")],
  ["cards-discard", [boardCard], cards("card:1")],
  ["cards-hiddenOverflow", [boardCard], cards("card:1")],
  ["cards-predict", ["Leave on top"], cards()],
  ["cards-readyBySpendingBuff", [boardCard, /Ready .* · Spend 1 buff/], cards("card:168")],
  ["cards-readyEntry", ["Play ready Entrenched Boar"], cards("card:1")],
  ["cards-recycle", [/Recycle · Vanguard Sergeant/], cards("card:21")],
  ["cards-spendBuff", [boardCard, /Spend 1 buff ·/], cards("card:31")],
  ["cards-tokenReplacement", [boardCard], cards("card:142")],
];
const alternatives = [
  ["get-excited", [boardCard], cards("card:2")],
  ["lunar-boon", [boardCard], cards("card:3")],
  ["play-trigger", [{ card: "card:70" }], { type: "chooseTargets", targets: [["card:70"]] }],
  ["linked-empty", [/Battlefield 2/], { type: "chooseTargets", targets: [["battlefield:1"], []] }],
  [
    "linked-targets",
    [/Battlefield 1/, { card: "card:90" }],
    { type: "chooseTargets", targets: [["battlefield:0"], ["card:90"]] },
  ],
  [
    "nested-spell",
    [{ card: "card:71" }, { card: "card:73" }],
    {
      type: "play",
      card: "card:70",
      targets: [["card:71"], ["card:73"]],
      destinations: [],
      costs: [],
      location: "p1:base",
      payAdditional: false,
    },
  ],
  ["nested-impossible", ["Continue parent effect"], { type: "cancelPlay" }],
  [
    "shaman-buff",
    [{ anchor: /Spend a buff from/ }],
    { type: "chooseTargets", targets: [], destinations: [], costs: [["card:30"]] },
  ],
  ["remake-spell", [{ anchor: "Keep targets" }], { type: "keepChoices" }],
  ["inspect", [/Playful Phantom/], cards("card:3")],
  [
    "order",
    [/Move Demacian Illuminators · copy 1 later/, "Play in this order"],
    cards("card:23", "card:22", "card:24"),
  ],
  ["damage", ["Assign damage"], { type: "assignDamage", order: ["card:96", "card:94"] }],
  [
    "split",
    split("card:43"),
    { type: "assignSplitDamage", allocations: { "card:43": 4, "card:45": 1 } },
  ],
  ["payment", ["Spend 1 Power"], { type: "payPower", amount: 1 }],
  [
    "prompt-effectPayment",
    [/Exhaust Fury/, /Recycle Fury/, /^Pay 1/],
    { type: "payEffect", pay: true },
  ],
  [
    "prompt-replacementPayment",
    [{ disclosure: "Fund separately" }, /^Recycle Fury Rune$/, /^Pay 1/],
    { type: "payDeathReplacement", pay: true },
  ],
  ["prompt-equipPayment", [{ anchor: /Leave .* unequipped/ }], { type: "payEquip", pay: false }],
  ["prompt-payPower", [/Recycle Fury/, "Spend 1 Power"], { type: "payPower", amount: 1 }],
  [
    "prompt-spellChoices",
    ["Choose new targets", { anchor: /Retarget here · Discipline/ }],
    { type: "remakeChoices", targets: [["card:1"]], destinations: [] },
  ],
  [
    "prompt-inspectReplacement",
    ["Keep in deck"],
    { type: "inspectReplacement", card: "card:1", decision: "keep" },
  ],
  [
    "prompt-inspectReplacement",
    ["Play"],
    { type: "inspectReplacement", card: "card:1", decision: "play" },
  ],
  ["prompt-choice", ["Decline"], { type: "chooseOption", option: 1 }],
  ["prompt-cards-readyEntry", ["Play exhausted Entrenched Boar"], cards()],
  ["prompt-cards-predict", [/Recycle · Vanguard Sergeant/], cards("card:2")],
  [
    "hirana-buff",
    [/Spend a buff/],
    { type: "chooseTargets", targets: [], destinations: [], costs: [["card:2"]] },
  ],
  ["hirana-no-buff", [], { type: "chooseTargets", targets: [], payCost: false }],
  ["captain-inspect", [/Reveal & draw · Last Rites/], cards("card:6")],
  ["captain-inspect", ["Draw none · Recycle all 4"], cards()],
];
function url(fixture, scene) {
  const link = new URL(base);
  link.search = new URLSearchParams(scene ? { fixture, scene } : { fixture });
  return link.href;
}

// Overlapping cards expose only part of their face. Hit-test that visible
// part so this cannot pass by dispatching a click through the decision tray.
async function clickBoardCard(board, id) {
  const target = board
    .locator(`[data-native-candidate="true"][data-riftbound-card="${id}"][aria-label]`)
    .first();
  const findPoint = () =>
    target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const left = Math.max(0, r.left),
        right = Math.min(innerWidth, r.right);
      const top = Math.max(0, r.top),
        bottom = Math.min(innerHeight, r.bottom);
      for (const vertical of [0.5, 0.25, 0.75, 0.1, 0.9]) {
        for (const horizontal of [0.5, 0.25, 0.75, 0.1, 0.9]) {
          const x = left + horizontal * (right - left),
            y = top + vertical * (bottom - top);
          if (el.contains(document.elementFromPoint(x, y))) return { x: x - r.left, y: y - r.top };
        }
      }
      return null;
    });
  await expect.poll(findPoint, { message: `Exposed hit target for ${id}` }).not.toBeNull();
  const position = await findPoint();
  assert.ok(position);
  await target.click({ position });
}

function describeStep(step) {
  if (step === boardCard) return "highlighted board card";
  if (typeof step !== "object" || step instanceof RegExp) return String(step);
  return String(step.card ?? step.zone ?? step.anchor ?? step.disclosure);
}

// Playwright can scroll a clipped button into view before clicking. These fixture
// decisions should expose their controls in the player's initial view.
async function expectClearDecision(surface, scene) {
  await expect
    .poll(
      () =>
        surface.evaluate((el) => {
          return Array.from(el.querySelectorAll("button:enabled, input:enabled, summary")).flatMap(
            (control) => {
              const details = control.closest("details:not([open])");
              if (
                control.closest("[hidden], [inert]") ||
                !control.getClientRects().length ||
                (details && !details.querySelector("summary")?.contains(control))
              )
                return [];
              const r = control.getBoundingClientRect();
              if (!r.width || !r.height) return [];
              const x = r.left + r.width / 2;
              const inset = Math.min(r.height / 2, 4);
              const clear = [r.top + inset, r.top + r.height / 2, r.bottom - inset].every((y) =>
                control.contains(document.elementFromPoint(x, y)),
              );
              return clear
                ? []
                : [control.getAttribute("aria-label") || control.textContent.trim()];
            },
          );
        }),
      { message: `Unobstructed decision controls in ${scene}` },
    )
    .toEqual([]);
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
try {
  const viewport =
    process.argv[3] === "landscape" ? { width: 844, height: 390 } : { width: 1440, height: 900 };
  const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  const errors = [];
  const riotAssets = new Set();
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (/(^|\.)(rgpub\.io|riotgames\.com)$/.test(hostname)) riotAssets.add(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url("prompts"), { waitUntil: "domcontentloaded" });
  const links = page.locator('a[href*="scene=prompt-"]');
  await links.first().waitFor();
  const catalog = await links.evaluateAll((nodes) =>
    nodes.map((node) => new URL(node.href).searchParams.get("scene")),
  );
  const cases = native.map(([scene, steps, command]) => ["prompt-" + scene, steps, command]);
  assert.deepEqual([...new Set(catalog)].sort(), cases.map(([scene]) => scene).sort());
  const folder = process.env.REVIEW;
  const captures = [];
  if (folder) await mkdir(folder, { recursive: true });
  async function capture(scene, surface, choice, focus) {
    if (!folder) return;
    const id = String(captures.length + 1).padStart(2, "0");
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await Promise.race([
        Promise.all([
          document.fonts.ready,
          ...Array.from(document.images)
            .filter((i) => i.offsetWidth)
            .map((i) => i.decode().catch(() => {})),
        ]),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    });
    await page.screenshot({
      path: join(folder, id + ".jpg"),
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });
    const clip = await surface.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const shell = el.closest(".riftbound-card-action-surface,.riftbound-combat-decision");
      const parent = shell?.getBoundingClientRect() ?? r;
      const x = Math.max(0, r.left, parent.left),
        y = Math.max(0, r.top, parent.top);
      return {
        x,
        y,
        width: Math.min(innerWidth, r.right, parent.right) - x,
        height: Math.min(innerHeight, r.bottom, parent.bottom) - y,
      };
    });
    await page.screenshot({ clip, path: join(folder, id + "-detail.png"), animations: "disabled" });
    let hasFocus = false;
    if (focus && (await focus.count()) && (await focus.first().isVisible())) {
      const rect = await focus.first().boundingBox();
      if (rect) {
        const width = Math.min(viewport.width, Math.max(330, rect.width + 80));
        const height = Math.min(viewport.height, Math.max(210, rect.height + 100));
        const x = Math.max(
          0,
          Math.min(viewport.width - width, rect.x + rect.width / 2 - width / 2),
        );
        const y = Math.max(
          0,
          Math.min(viewport.height - height, rect.y + rect.height / 2 - height / 2),
        );
        await page.screenshot({
          path: join(folder, id + "-focus.png"),
          clip: { x, y, width, height },
          animations: "disabled",
        });
        hasFocus = true;
      }
    }
    const title = await surface
      .locator("header strong,h1")
      .first()
      .textContent({ timeout: 250 })
      .catch(() => null);
    captures.push({
      id,
      scene,
      choice,
      title: title?.trim() ?? (await surface.innerText()).split(" · ")[0],
      hasFocus,
      text: await surface.innerText(),
    });
  }
  for (const [scene, steps, expected] of [...cases, ...alternatives]) {
    try {
      await page.goto(url("scenes", scene) + (scene === "captain-inspect" ? "&seat=p1" : ""), {
        waitUntil: "domcontentloaded",
      });
      const board = page.locator(".riftbound-decision-board");
      const tray = board.locator(".riftbound-decision-tray").first();
      const surface = steps.length ? tray : board.locator(".riftbound-decision-notice");
      await surface.waitFor();
      if (scene === "prompt-choice") {
        for (const name of ["Channel 1 rune", "Decline"])
          await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
        await expect(page.locator("[data-stack-status]")).toContainText(
          "Resolving battlefield ability",
        );
        await expect(surface).toContainText("You held this battlefield.");
      }
      const hideFixtureRail = page.getByRole("button", { name: "Hide scene setup" });
      if (await hideFixtureRail.isVisible()) await hideFixtureRail.click();
      if (scene === "prompt-finalizePlay")
        await expect(
          tray.getByRole("button", { name: /Accelerate.*Insufficient energy/i }),
        ).toBeDisabled();
      if (!steps.length) await capture(scene, surface, "Automatic continuation");
      for (const [index, step] of steps.entries()) {
        if (index === steps.length - 1) await expectClearDecision(tray, scene);
        if (folder && index === steps.length - 1) {
          const targetId = step === boardCard ? expected.cards[0] : step.card;
          const subject = targetId
            ? board
                .locator(
                  `[data-native-candidate="true"][data-riftbound-card="${targetId}"][aria-label]`,
                )
                .first()
            : step.zone
              ? board
                  .locator(".riftbound-arena-zone")
                  .getByRole("button", { name: step.zone, exact: true })
              : typeof step === "object" && step.anchor
                ? page.locator(".sim-decision-anchor").getByRole("button", { name: step.anchor })
                : undefined;
          const choice = subject
            ? (await subject.first().getAttribute("aria-label")) ||
              (await subject.first().innerText())
            : await tray
                .getByRole("button", { name: step, exact: typeof step === "string" })
                .first()
                .evaluate((button) => button.getAttribute("aria-label") || button.innerText);
          const damageTargets =
            expected.type === "assignSplitDamage"
              ? board.locator('[aria-label][data-choice-mark*="damage"]')
              : expected.type === "assignDamage"
                ? board.locator('[aria-label][data-damage-lethal="true"]')
                : undefined;
          const stagedSource =
            scene === "prompt-choice"
              ? page.locator('[data-testid="automated-pending-card-entity"]')
              : undefined;
          await capture(scene, surface, choice, subject ?? damageTargets ?? stagedSource);
        }
        if (step === boardCard) await clickBoardCard(board, expected.cards[0]);
        else if (step.zone)
          await board
            .locator(".riftbound-arena-zone")
            .getByRole("button", { name: step.zone, exact: true })
            .click();
        else if (typeof step === "object" && step.anchor)
          await page
            .locator(".sim-decision-anchor")
            .getByRole("button", { name: step.anchor })
            .click();
        else if (step.disclosure) await tray.getByText(step.disclosure, { exact: true }).click();
        else if (step.card) await clickBoardCard(board, step.card);
        else
          await tray
            .getByRole("button", { name: step, exact: typeof step === "string" })
            .first()
            .click();
      }
      // The fixture records commands only after the engine accepts the entire batch.
      await expect
        .poll(async () => {
          const raw = await page
            .locator("[data-accepted-actions]")
            .getAttribute("data-accepted-actions");
          return JSON.parse(raw).at(-1);
        })
        .toEqual(expected);
      if (scene === "prompt-choice") {
        const bonus = expected.option === 0;
        await expect(
          board.getByLabel(`Your runes, 2 ready, ${bonus ? 1 : 0} exhausted`, { exact: true }),
        ).toBeVisible();
        await expect(board.locator('[data-riftbound-pile="p1:runeDeck"]')).toHaveAccessibleName(
          new RegExp(`Your rune deck, ${bonus ? 0 : 1} runes`),
        );
        await expect(page.locator("[data-source-caption]")).toHaveCount(0);
      }
      if (folder)
        captures.at(-1).accepted = JSON.parse(
          await page.locator("[data-accepted-actions]").getAttribute("data-accepted-actions"),
        );
      console.log("PASS", scene, steps.map(describeStep).join(" → "));
    } catch (error) {
      throw new Error(`Failed ${scene}: ${steps.map(describeStep).join(" → ")}`, { cause: error });
    }
  }
  for (const replace of [false, true]) {
    await page.goto(url("scenes", "mulligan"), { waitUntil: "domcontentloaded" });
    const board = page.locator(".riftbound-decision-board");
    await board.getByRole("button", { name: "Keep opening hand" }).waitFor();
    const handCard = board
      .locator('.riftbound-flat-hand.is-local [aria-label^="Replace "]')
      .first();
    const selected = replace ? [await handCard.getAttribute("data-riftbound-card")] : [];
    if (folder) {
      const hide = page.getByRole("button", { name: "Hide scene setup" });
      if (await hide.isVisible()) await hide.click();
    }
    if (replace) {
      await handCard.click();
      const keep = board.getByRole("group", { name: "Replacement slots" }).getByRole("button");
      await keep.click();
      await expect(handCard).toHaveAttribute("aria-pressed", "false");
      await handCard.click();
    }
    await capture(
      "mulligan",
      board.locator(".riftbound-native-opening-hud"),
      replace ? "Replace 1 card" : "Keep opening hand",
    );
    await board
      .getByRole("button", { name: replace ? "Replace 1 card" : "Keep opening hand" })
      .click();
    await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
      "data-accepted-actions",
      JSON.stringify([{ type: "mulligan", cards: selected }]),
    );
    if (folder) captures.at(-1).accepted = [{ type: "mulligan", cards: selected }];
  }
  if (folder) await writeFile(join(folder, "manifest.json"), JSON.stringify(captures, null, 2));
  // Check the one-gesture payment plan and the individual funding path independently.
  await page.goto(url("scenes", "prompt-replacementPayment"));
  await page.getByRole("button", { name: "Recycle Fury Rune → Pay 1 Power" }).click();
  await expect
    .poll(async () =>
      JSON.parse(
        await page.locator("[data-accepted-actions]").getAttribute("data-accepted-actions"),
      ),
    )
    .toEqual([
      { type: "rune", card: expect.any(String), mode: "power" },
      { type: "payDeathReplacement", pay: true },
    ]);
  await page.goto(url("scenes", "split"));
  const splitTray = page.locator(".riftbound-decision-tray");
  await splitTray.getByRole("slider").focus();
  await splitTray.getByRole("slider").press("Home");
  await splitTray.getByRole("button", { name: "Deal 5 damage" }).click();
  await expect
    .poll(async () =>
      JSON.parse(
        await page.locator("[data-accepted-actions]").getAttribute("data-accepted-actions"),
      ).at(-1),
    )
    .toEqual({ type: "assignSplitDamage", allocations: { "card:43": 1, "card:45": 4 } });
  await page.goto(url("scenes", "captain-inspect") + "&seat=p1");
  const decision = page.locator(".riftbound-decision-tray").first();
  await decision.getByRole("button", { name: "Move decision to top" }).click();
  await expect(decision).toHaveAttribute("data-dock", "top");
  await decision.getByRole("button", { name: "Minimize decision" }).click();
  await expect(decision.getByRole("button", { name: /Reveal & draw · Last Rites/ })).toBeHidden();
  await decision.getByRole("button", { name: "Restore decision" }).click();
  const chooseLastRites = decision.getByRole("button", { name: /Reveal & draw · Last Rites/ });
  const trayArt = chooseLastRites.locator("img.sim-card-image");
  await expect
    .poll(() => trayArt.evaluate((node) => node.complete && node.naturalWidth > 0))
    .toBe(true);
  const artworkUrl = await trayArt.evaluate((node) => node.currentSrc);
  await chooseLastRites.click();
  await expect
    .poll(async () =>
      JSON.parse(
        await page.locator("[data-accepted-actions]").getAttribute("data-accepted-actions"),
      ).at(-1),
    )
    .toEqual(cards("card:6"));
  const reveal = page.locator("[data-public-draw]");
  const returning = page.locator("[data-inspection-recycle]");
  await expect(reveal.getByRole("status")).toHaveText("You revealed Last Rites");
  await expect(reveal).toHaveAttribute("data-public-draw", "stationary");
  await expect(reveal.locator(".riftbound-readable-card .sim-card-face")).toHaveAttribute(
    "data-card-face-state",
    "ready",
  );
  expect(await reveal.locator("img.sim-card-image").evaluate((node) => node.currentSrc)).toBe(
    artworkUrl,
  );
  await expect(returning).toHaveCount(0);
  await expect(reveal).toHaveCount(0);
  await expect(
    page.locator('[data-riftbound-hand="p1"]').getByRole("button", { name: "Last Rites" }),
  ).toBeVisible();

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url("scenes", "captain-inspect"));
  await page.getByRole("button", { name: "Show scene setup" }).click();
  await expect(page.getByLabel("Human seat")).toHaveValue("p2");
  await expect(page.getByLabel("Opponent", { exact: true })).toHaveValue("expert");
  await expect(page.getByRole("switch", { name: "Automatic play" })).not.toBeChecked();
  await expect(page.getByRole("button", { name: /Reveal & draw/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Hide scene setup" }).click();
  const playback = page.getByRole("group", { name: "Bot playback" });
  const nextBot = playback.getByRole("button", { name: "Next bot decision" });
  await expect(nextBot).toBeEnabled();
  const deckCard = page
    .locator('[data-riftbound-pile="p1:deck"] .riftbound-zone-cards > *')
    .first();
  const origin = await deckCard.evaluate((card) => {
    const box = card.getBoundingClientRect();
    return [box.x + box.width / 2, box.y + box.height / 2];
  });
  await nextBot.click();
  await expect(nextBot).toBeDisabled();
  await expect(returning).toHaveCount(3);
  await expect(reveal).toHaveCount(1);
  for (const node of await page.locator("[data-public-draw], [data-inspection-recycle]").all()) {
    expect(Number(await node.getAttribute("data-flight-source-x"))).toBeCloseTo(origin[0], 0);
    expect(Number(await node.getAttribute("data-flight-source-y"))).toBeCloseTo(origin[1], 0);
  }
  await expect(returning.getByRole("status")).toHaveCount(0);
  await expect(reveal).toHaveAttribute("data-public-draw", "flight");
  await expect(reveal.getByRole("status")).toHaveText("Opponent revealed Last Rites");
  await expect(reveal.locator(".riftbound-card-flight-front img.sim-card-image")).toHaveCount(1);
  const opponentHand = page.locator('[data-riftbound-hand="p1"]');
  await expect(opponentHand.locator("[data-riftbound-card]")).toHaveCount(3);
  await expect(reveal).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Last Rites" })).toHaveCount(0);
  const log = page.locator(".riftbound-combat-log");
  const lastReveal = log.locator(".riftbound-last-reveal");
  await expect(lastReveal).toContainText("Last Rites");
  await nextBot.click();
  await expect(page.locator("[data-accepted-actions]")).toHaveText("Action 2");
  await expect(lastReveal).toContainText("Last Rites");
  await log.locator("summary").click();
  const publicSelection =
    "Revealed Last Rites and drew it into hand. Moved 3 cards to the bottom of the deck";
  await expect(
    log.locator(".riftbound-move-log-message").filter({ hasText: publicSelection }),
  ).toHaveCount(1);
  await expect(log.locator(".riftbound-log-reveal figcaption > strong")).toHaveText("Last Rites");
  await expect(log.locator(".riftbound-log-reveal figcaption .riftbound-rules-text")).toBeVisible();
  await log.locator("summary").click();

  await page.getByRole("button", { name: "Show scene setup" }).click();
  await page.getByRole("button", { name: "Reset scene" }).click();
  await page.getByLabel("Opponent", { exact: true }).selectOption("suggested");
  await page.getByRole("button", { name: "Next bot decision" }).click();
  await expect(page.locator("[data-accepted-actions]")).toHaveText("Action 1");
  await expect(opponentHand.locator("[data-riftbound-card]")).toHaveCount(2);
  await expect(lastReveal).toHaveCount(0);
  await log.locator("summary").click();
  await expect(
    log
      .locator(".riftbound-move-log-message")
      .filter({ hasText: "Drew no card. Moved 4 cards to the bottom of the deck" }),
  ).toHaveCount(1);
  await log.locator("summary").click();
  await expect(reveal).toHaveCount(0);
  await page.getByRole("button", { name: "Reset scene" }).click();
  await page.getByLabel("Opponent", { exact: true }).selectOption("expert");
  await playback.getByRole("button", { name: "Resume automatic play" }).click();
  await expect(page.getByRole("switch", { name: "Automatic play" })).toBeChecked();
  await expect(reveal.getByRole("status")).toHaveText("Opponent revealed Last Rites");
  await playback.getByRole("button", { name: "Pause bot" }).click();
  await expect(page.getByRole("switch", { name: "Automatic play" })).not.toBeChecked();
  await expect(reveal).toHaveCount(0);
  await expect(page.locator("[data-accepted-actions]")).toHaveText("Action 1");

  await page.goto(url("scenes", "captain-inspect") + "&seat=p1");
  await page
    .locator(".riftbound-decision-tray")
    .first()
    .getByRole("button", { name: "Draw none · Recycle all 4" })
    .click();
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    JSON.stringify([cards()]),
  );
  await expect(returning).toHaveCount(4);
  await expect(reveal).toHaveCount(0);
  await expect(returning).toHaveCount(0);
  await page.goto(url("scenes", "chain") + "&seat=p2&bot=expert&playback=step");
  await expect(page.getByRole("button", { name: "Show scene setup" })).toBeVisible();
  await page.getByRole("button", { name: "Next bot decision" }).click();
  await page
    .locator(".riftbound-decision-board")
    .getByRole("button", { name: "Pass priority", exact: true })
    .click();
  await expect(page.locator("[data-accepted-actions]")).toHaveAttribute(
    "data-accepted-actions",
    JSON.stringify([{ type: "pass" }]),
  );
  assert.deepEqual(errors, []);
  assert.deepEqual([...riotAssets], []);
  console.log(
    `${cases.length} native prompt fixtures and ${alternatives.length} alternate and staged decisions, and both mulligan paths passed.`,
  );
} finally {
  await browser.close();
}
