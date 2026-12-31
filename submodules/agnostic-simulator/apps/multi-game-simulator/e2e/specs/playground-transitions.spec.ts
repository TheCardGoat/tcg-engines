import { expect, test, type Locator, type Page } from "@playwright/test";
import { cardMotionMs, type AnimationSpeed } from "@tcg/simulator-runtime/animation";

const gundamPractice =
  "/gundam/simulator/vs-ai?deck=topdecks-02&opponent=coverage-st03-002-to-st07-015&strategy=pass-only&start=1";

// Check the properties on the rendered controls, including portaled menus.
// Reading the root token alone would miss a stale local transition override.
async function expectDuration(
  locator: Locator,
  property: "animationDuration" | "transitionDuration",
  kind: "control" | "panel",
  speed: AnimationSpeed,
) {
  await expect(locator).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() =>
      locator.evaluate((element, key) => {
        const durations = getComputedStyle(element)
          [key].split(",")
          .map((value) => Math.round(parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000)));
        return [...new Set(durations)];
      }, property),
    )
    .toEqual([cardMotionMs(kind, speed)]);
}

async function openInteractionPrompt(
  page: Page,
  state: "ready-action" | "drawer-target",
  speed: AnimationSpeed,
) {
  await page.goto(`/simulator-ui-fixtures/interaction-prompt?state=${state}&speed=${speed}`, {
    waitUntil: "domcontentloaded",
  });
  // The server can paint the controls before the browser attaches their handlers.
  await expect(page.getByRole("main")).toHaveAttribute("data-fixture-ready", "true", {
    timeout: 30_000,
  });
}

for (const speed of ["fast", "normal", "slow", "off"] as const) {
  test(`shared prompt menu and target sheet follow ${speed} motion`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openInteractionPrompt(page, "ready-action", speed);
    const menu = page.locator("[data-interaction-utility-menu]");
    await page.getByRole("button", { name: "Prompt controls" }).click();
    await expectDuration(menu, "animationDuration", "panel", speed);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    await page.goto(
      `/simulator-ui-fixtures/interactions/shared-prompts?case=multi-target&speed=${speed}`,
      { waitUntil: "domcontentloaded" },
    );
    const card = page.getByRole("button", { name: "Select Spirit of Fire", exact: true });
    const confirm = page.getByRole("button", { name: "Confirm targets" });
    await expectDuration(card, "transitionDuration", "panel", speed);
    await expectDuration(confirm, "transitionDuration", "control", speed);
    await card.click();
    await expect(card).toHaveAttribute("aria-pressed", "true");
    if (speed === "slow") {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expectDuration(card, "transitionDuration", "panel", "off");
      await expectDuration(confirm, "transitionDuration", "control", "off");
    }
    await confirm.click();
    await expect(page.getByText("Awaiting authoritative update", { exact: true })).toBeVisible();
  });
}

test.describe("shared interface fixtures", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  test.describe.configure({ timeout: 60_000 });

  async function openPrompt(page: Page, scenario: string) {
    await page.goto(
      `/simulator-ui-fixtures/interactions/shared-prompts?case=${scenario}&speed=fast`,
    );
    // The board controls may be visible in the server HTML before the scene mounts.
    await expect(page.locator("canvas[data-engine]")).toBeAttached({ timeout: 30_000 });
  }

  async function acknowledge(page: Page, values: Record<string, unknown>) {
    await expect(page.locator(".prompt-lab__evidence pre")).toHaveText(
      `Submitted: ${JSON.stringify(values)}`,
    );
    await page.getByRole("button", { name: "Acknowledge result" }).click();
    await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  }

  test("board targeting clears a selection and submits the replacement", async ({ page }) => {
    await openPrompt(page, "spatial");
    const clear = page.getByRole("button", { name: "Clear", exact: true });
    await expect(clear).toBeDisabled();
    await page.getByRole("button", { name: "Select: Spirit of Fire" }).click();
    await expect(page.getByRole("button", { name: "Selected: Spirit of Fire" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await clear.click();
    await expect(clear).toBeDisabled();
    await page.getByRole("button", { name: "Select: Spirit of Wind" }).click();
    await page.getByRole("button", { name: "Confirm targets" }).click();
    await acknowledge(page, { cards: ["beta"] });
  });

  test("card ordering appends a reselected card and preserves the other positions", async ({
    page,
  }) => {
    await openPrompt(page, "ordering");
    const fire = page.getByRole("button", { name: "Select Spirit of Fire" });
    const confirm = page.getByRole("button", { name: "Confirm order" });
    await expectDuration(fire, "transitionDuration", "panel", "fast");
    await expectDuration(confirm, "transitionDuration", "control", "fast");
    await page.getByRole("button", { name: "Select Hasty Messenger" }).click();
    await fire.click();
    await page.getByRole("button", { name: "Select Spirit of Wind" }).click();
    await expect(confirm).toBeEnabled();
    await fire.click();
    await expect(confirm).toBeDisabled();
    await fire.click();
    await confirm.click();
    await acknowledge(page, { order: ["gamma", "beta", "alpha"] });
  });

  test("effect choices block unavailable modes and submit an enabled choice", async ({ page }) => {
    await openPrompt(page, "options");
    await expect(page.getByRole("button", { name: "Unavailable mode" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Ready a card" })).toBeEnabled();
    await page.getByRole("button", { name: "Draw a card" }).click();
    await acknowledge(page, { mode: ["draw"] });
  });

  test("multi-step choice requires an amount only when accepted", async ({ page }) => {
    await openPrompt(page, "conditional");
    await page.getByRole("button", { name: "Use effect" }).click();
    await expect(page.getByRole("button", { name: "Acknowledge result" })).toBeDisabled();
    await page.getByRole("button", { name: "Choose amount 3" }).click();
    await acknowledge(page, { accept: true, amount: 3 });
    await page.getByRole("button", { name: "New request / reset" }).click();
    await page.getByRole("button", { name: "Skip effect" }).click();
    await acknowledge(page, { accept: false });
  });

  test("input lock releases on completion and on skip", async ({ page }) => {
    await page.goto("/simulator-ui-fixtures/interactions/motion-lock?speed=fast");
    const start = page.getByRole("button", { name: "Start transition" });
    const skip = page.getByRole("button", { name: "Finish transition" });
    const action = page.getByRole("button", { name: "Single target" });
    const board = page.getByRole("button", { name: "Board alpha" });
    await expect(board).toBeEnabled();
    for (const skipEarly of [false, true]) {
      await start.click();
      await expect(action).toBeDisabled();
      await expect(board).toBeDisabled();
      await expect(skip).toBeEnabled();
      if (skipEarly) {
        await skip.click();
        // A no-op skip must fail before the 2.8 s fast hold can finish by itself.
        await expect(skip).toBeDisabled({ timeout: 1_000 });
      }
      await expect(board).toBeEnabled();
      await expect(action).toBeEnabled();
      if (!skipEarly) await expect(skip).toBeDisabled();
    }
    await board.click();
    await expect(page.getByText("Target submitted: valid", { exact: true })).toBeVisible();
  });

  test("target drawer enters at panel speed and retains selection on dismissal", async ({
    page,
  }) => {
    await openInteractionPrompt(page, "drawer-target", "fast");
    const dialog = page.getByRole("dialog", { name: "Available choices" });
    await page.getByRole("button", { name: "Choose card" }).click();
    await expectDuration(dialog, "animationDuration", "panel", "fast");
    await dialog.getByRole("button", { name: "Phantasmal Footsteps" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Remove Phantasmal Footsteps" })).toBeVisible();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByText("Submitted choose-card", { exact: true })).toBeVisible();
  });
});

test("Gundam's mobile activity drawer and AI controls honor saved speed and reduced motion", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 843 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => localStorage.setItem("matchmaking.player.animationSpeed", "slow"));
  await page.goto(gundamPractice, { waitUntil: "domcontentloaded" });
  const open = page.getByRole("button", { name: "Open match activity" });
  const drawer = page.getByRole("dialog", { name: "Gundam activity and utilities" });
  for (const speed of ["slow", "off"] as const) {
    if (speed === "off") await page.emulateMedia({ reducedMotion: "reduce" });
    await open.click();
    await expectDuration(drawer, "animationDuration", "panel", speed);
    const more = drawer.getByRole("tab", { name: "More" });
    if ((await more.getAttribute("aria-selected")) !== "true") await more.click();
    await expectDuration(
      drawer.getByTestId("ai-take-control"),
      "transitionDuration",
      "control",
      speed,
    );
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await expect(drawer).toBeHidden();
  }
});
