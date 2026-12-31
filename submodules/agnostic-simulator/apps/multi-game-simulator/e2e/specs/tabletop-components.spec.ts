import { expect, test, type Page } from "@playwright/test";

const desktop = { width: 1440, height: 900 };
const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

async function denyWebGL2(page: Page) {
  // Keep the 2D and WebGL 1 paths available. Some browsers return null
  // without dispatching a webglcontextcreationerror event.
  await page.addInitScript(() => {
    const getContext = Reflect.get(HTMLCanvasElement.prototype, "getContext");
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === "webgl2" ? null : Reflect.apply(getContext, this, [type, ...args]);
      },
    });
  });
}

test("the library uses real card renderers and keeps private faces out of previews", async ({
  page,
}) => {
  await page.setViewportSize(portrait);
  await page.goto("/component-catalog?game=one-piece&family=Inventory");
  await page.getByLabel("Show shared components used directly").check();
  await page.getByLabel("Find component").fill("FaceDownCards");
  await page.getByRole("button", { name: "Open shared example" }).click();
  const examples = page.getByRole("region", { name: "Shared component fixtures" });
  await expect(examples.locator("[data-face=public]").first()).toBeVisible();
  await expect(examples.getByRole("img", { name: "5 face-down cards" })).toBeVisible();
  await page.getByLabel("Hide card faces").check();
  await expect(examples.locator("[data-face=public]")).toHaveCount(0);
  await expect(examples.locator("[data-face=hidden]").first()).toBeVisible();
  await page.getByLabel("Shared example").selectOption("Tabletop controls");
  const die = page.getByRole("button", { name: "Select d12 showing 3" });
  await die.press("Enter");
  await expect(die).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Disable preview actions").check();
  await expect(die).toBeDisabled();
});

test("the inventory opens the 2D counter controls when the 3D preview is unavailable", async ({
  page,
}) => {
  await denyWebGL2(page);
  await page.setViewportSize(portrait);
  await page.goto("/component-catalog?game=lorcana&family=Inventory");
  await page.getByLabel("Show shared components used directly").check();
  await page.getByLabel("Find component").fill("TabletopCounterBadge");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Open shared example" }).click();
  const panel = page.getByRole("region", { name: "Shared simulator counters" });
  await panel.getByLabel("Counter value").fill("19");
  await panel.getByRole("combobox", { name: "Card rotation" }).selectOption("180");
  const scene = panel.getByRole("group", { name: "Damage 19, card rotation 180 degrees" });
  await expect(scene.getByRole("status")).toContainText("3D preview unavailable");
  await expect(panel.getByRole("img", { name: "Bonus: 19, Shield: 19, Damage: 19" })).toBeVisible();
  await page.getByLabel("Component family").selectOption({ label: "Inventory" });
  await expect(page.getByLabel("Find component")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
});

for (const mode of ["reduce", "no-webgl"] as const) {
  test(`opening toss keeps the engine result with a 2D coin (${mode})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(mode === "reduce" ? portrait : desktop);
    await page.emulateMedia({ reducedMotion: mode === "reduce" ? "reduce" : "no-preference" });
    if (mode === "no-webgl") await denyWebGL2(page);
    await page.goto("/riftbound/simulator/tests/prompts?fixture=prompts&flow=starter");
    await expect(page.getByText("You won the toss")).toBeVisible();
    await expect(page.locator("[data-tabletop-coin]")).toBeInViewport();
    await expect(page.locator(".riftbound-opening-coin canvas")).toHaveCount(0);
    await page.getByRole("button", { name: "Play second" }).click();
    await expect(page.getByText("Bot plays first", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Begin opening" }).click();
    await expect(page.getByText("Your opponent plays first.")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("card piles, individual slots and rows stay usable after rotating the board", async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  await page.goto("/one-piece/simulator/tests/resource-board-state");
  await expect(page.getByTestId("one-piece-tabletop-board")).toBeVisible({ timeout: 30_000 });
  const menu = page.locator("[data-card-context-menu]");
  for (const viewport of [desktop, portrait, landscape]) {
    if (viewport !== desktop) await page.setViewportSize(viewport);
    for (const seat of ["opponent", "player"]) {
      const leader = page.getByTestId(`${seat}-leader-command`).locator("[data-card-kind=leader]");
      await expect(leader).toBeInViewport({ ratio: 0.95 });
      await expect(page.getByTestId(`${seat}-deck-stack`)).toBeInViewport({ ratio: 0.95 });
      await expect(page.getByTestId(`${seat}-life`)).toBeInViewport({ ratio: 0.95 });
    }
    await expect(page.locator("[data-face=hidden][data-sim-entity-id]")).toHaveCount(0);
    const character = page
      .getByTestId("player-character-area")
      .getByRole("button", { name: /Roronoa Zoro/ });
    await character.press("Enter");
    await expect(menu).toContainText("Roronoa Zoro");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: /^Colors Trap,/ }).click();
    await expect(menu).toContainText("Colors Trap");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    if (viewport === desktop) {
      const metrics = page.getByTestId("one-piece-sidebar").locator("dd");
      await expect(metrics).toHaveCount(8);
      for (const metric of await metrics.all()) await expect(metric).toBeInViewport();
    } else {
      await page.getByRole("button", { name: "Open match activity" }).click();
      const activity = page.getByRole("dialog", { name: "One Piece activity" });
      await expect(activity).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(activity).toBeHidden();
    }
  }
});

test("local practice hands off choices, keeps cards private and targets the opposing leader directly", async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  await page.goto("/one-piece/simulator/play/practice?mode=self");
  const session = page.locator("[data-controlled-seat]");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Paper");
  await expect(session).toHaveAttribute("data-controlled-seat", "north");
  await click("Scissors");
  await click("Take the first turn");
  const opponentHand = page.getByTestId("opponent-hand");
  const playerHand = page.getByTestId("player-hand");
  await expect(opponentHand.locator("[data-face=public]")).toHaveCount(5);
  await expect(playerHand.locator("[data-face=hidden]")).toHaveCount(5);
  await click("Keep Hand");
  await expect(session).toHaveAttribute("data-controlled-seat", "south");
  await expect(playerHand.locator("[data-face=public]")).toHaveCount(5);
  await expect(opponentHand.locator("[data-face=hidden]")).toHaveCount(5);
  await click("Keep Hand");
  await expect(session).toHaveAttribute("data-controlled-seat", "north");
  await click("Start the game");
  for (const seat of ["opponent", "player"]) {
    await expect(page.getByTestId(`${seat}-life`)).toHaveAttribute("data-count", "5");
    await expect(page.getByTestId(`${seat}-deck-stack`)).toHaveAttribute("data-count", "40");
  }
  const leader = page.getByTestId("opponent-leader-single-card-zone");
  const power = page.getByTestId("opponent-leader-command");
  const attachment = leader.locator('[data-decoration-id="attached-don"]');
  await leader.getByRole("button").click();
  await page.getByRole("menuitem", { name: /^Give DON/ }).click();
  await expect(attachment).toHaveText("1 DON!!");
  await expect(power).toContainText("6000 power");
  await page.setViewportSize({ width: 568, height: 320 });
  await expect
    .poll(() =>
      attachment.evaluate((badge) => {
        const card = badge.closest("[data-face]")?.getBoundingClientRect();
        const rect = badge.getBoundingClientRect();
        return (
          !!card &&
          rect.width > 0 &&
          rect.left >= card.left &&
          rect.right <= card.right &&
          badge.scrollWidth <= badge.clientWidth &&
          badge.scrollHeight <= badge.clientHeight
        );
      }),
    )
    .toBe(true);
  await click("Pass turn");
  await expect(session).toHaveAttribute("data-controlled-seat", "south");
  await expect(attachment).toHaveText("1 DON!!");
  await expect(power).toContainText("5000 power");
  await expect(power).not.toContainText("+1000");
  await click("Pass turn");
  await expect(session).toHaveAttribute("data-controlled-seat", "north");
  await expect(attachment).toHaveCount(0);
  await leader.getByRole("button").click();
  await page.getByRole("menuitem", { name: /^Attack/ }).click();
  const target = page.getByRole("button", { name: "Monkey.D.Luffy, Valid target" });
  await expect(target).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Pass turn" })).toBeDisabled();
  await page.setViewportSize(portrait);
  await target.click();
  await expect(leader).toHaveAttribute("data-card-states", /rested/);
  await expect(target).toBeHidden();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("practice bot finishes setup and gives the second turn to the player", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/one-piece/simulator/play/practice");
  await page.getByRole("button", { name: "Rock", exact: true }).click();
  await page.getByRole("button", { name: "Keep Hand" }).click();
  await expect(page.getByTestId("one-piece-phase-ribbon")).toContainText("Turn 2", {
    timeout: 20_000,
  });
  await expect(page.getByRole("button", { name: "Pass turn" })).toBeEnabled();
  await expect(page.getByTestId("player-life")).toHaveAttribute("data-count", "5");
  await expect(page.getByTestId("opponent-life")).toHaveAttribute("data-count", "5");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

async function openWebGLBoard(page: Page, path: string) {
  await page.setViewportSize(desktop);
  const supportsLoss = await page.evaluate(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    const loss = context?.getExtension("WEBGL_lose_context");
    loss?.loseContext();
    return !!loss;
  });
  test.skip(!supportsLoss, "This browser lacks WebGL2 context loss support.");
  await page.goto(path);
}

async function loseContext(page: Page) {
  await page
    .locator("canvas")
    .first()
    .evaluate((canvas) => {
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Missing tabletop canvas");
      const loss = canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context");
      if (!loss) throw new Error("Missing board WebGL2 context");
      loss.loseContext();
    });
}

test("the 2D board keeps attack redirects visible without WebGL 2", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await denyWebGL2(page);
  await page.setViewportSize(desktop);
  await page.goto("/cyberpunk/simulator/tests/reactStep?ui=v2&ai=off");
  await expect(page.locator("html")).toHaveAttribute("data-cyberpunk-card-renderer", "dom");
  const overlay = page.getByTestId("combat-arrow-overlay");
  for (const name of ["Corpo Security", "Secondhand Bombus"]) {
    await page.getByAltText(name, { exact: true }).first().click();
    await expect(overlay).toHaveAccessibleName(new RegExp(`attack to ${name}`));
    await expect(
      overlay.locator('[data-stream-fallback] [data-targeting-arrow-variant="attack"]'),
    ).toBeVisible();
  }
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the 2D field keeps all cards in reach when the 3D canvas fails and resizes", async ({
  page,
}) => {
  await openWebGLBoard(page, "/cyberpunk/simulator/tests/retailCombatGigBench?ui=v2&ai=off");
  const cards = page.getByTestId("v2-field-layer").locator("[data-zone-lane=field]");
  await expect(page.locator("[data-mesh-ready=true]").first()).toBeVisible({ timeout: 15_000 });
  await expect(cards).toHaveCount(8);
  await loseContext(page);
  const switchBoard = page.getByRole("button", { name: /return to v1/i }).first();
  await expect(switchBoard).toBeVisible();
  for (const viewport of [desktop, portrait, landscape]) {
    await page.setViewportSize(viewport);
    await expect(cards).toHaveCount(8);
    for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 0.95 });
  }
  await switchBoard.click();
  await expect(page.getByTestId("gig-die").first()).toBeVisible();
});

test("a 3D retry preserves visible counters and the full counter inspector", async ({ page }) => {
  await openWebGLBoard(page, "/grand-archive/simulator/tests/counter-identity");
  // TabletopCanvas hides the render surface from assistive technology in
  // onCreated. Wait for that renderer before forcing an actual context loss.
  const readyCanvas = page.locator('canvas[aria-hidden="true"]').first();
  await expect(readyCanvas).toBeVisible({ timeout: 15_000 });
  const counters = page.getByRole("button", { name: "Inspect counters on Port Smuggler" }).first();
  const checkCounters = () => expect(counters).toHaveText("+3 4 1", { useInnerText: true });
  await checkCounters();
  await loseContext(page);
  const retry = page.getByRole("button", { name: /retry 3d board/i });
  await expect(retry).toBeVisible();
  await checkCounters();
  await retry.click();
  await expect(readyCanvas).toBeVisible();
  await checkCounters();
  await counters.click();
  const close = page.getByRole("button", { name: "Close counters" });
  await expect(close).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(close).toBeHidden();
});
