import { test, expect } from "@playwright/test";
import {
  ROOT_FIXTURE_SCENARIO_CASES,
  ROOT_FIXTURE_SCENARIO_IDS,
} from "../../src/games/cyberpunk/testing/root-fixture-scenarios";

test.describe("main page route coverage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/cyberpunk/simulator/");
    await expect(page).toHaveTitle(/Cyberpunk/i);
    await expect(page.getByRole("heading", { name: "Cyberpunk tester hub" })).toBeVisible();
  });

  test("home exposes every root fixture scenario from the shared list", async ({ page }) => {
    const links = page.locator('a[data-testid^="tester-hub-fixture-"]');
    await expect(links).toHaveCount(ROOT_FIXTURE_SCENARIO_IDS.length);
    const paths = await links.evaluateAll((items) =>
      items.map((item) => item.getAttribute("href") ?? ""),
    );
    expect(paths.sort()).toEqual(
      ROOT_FIXTURE_SCENARIO_IDS.map((id) => `/cyberpunk/simulator/tests/${id}`).sort(),
    );
  });

  test("opens a fixture route from the main page", async ({ page }) => {
    const scenario = ROOT_FIXTURE_SCENARIO_CASES[0];
    if (!scenario) {
      throw new Error("Expected at least one root fixture scenario.");
    }

    const route = page.locator(`a[href="/cyberpunk/simulator/tests/${scenario.id}"]`);
    await expect(route).toBeVisible();
    await route.click();

    await expect(page).toHaveURL(
      new RegExp(`/cyberpunk/simulator/tests/${scenario.id}(?:\\?ai=off)?$`),
    );
    const board = page.getByTestId("cyberpunk-board-v2");
    await board.waitFor();
    await expect(board.locator('[data-zone-id="p-field"]')).toBeVisible();
    await expect(board.locator('[data-zone-id="opp-field"]')).toBeVisible();
    await expect(board.getByTestId("pinfo-zone").first()).toBeVisible();
  });

  test("opens practice, matchmaking and grouped fixture routes from the hub", async ({ page }) => {
    await page.locator('a[href="/cyberpunk/simulator/practice"]').click();
    await expect(page.getByRole("heading", { name: "Practice match" })).toBeVisible();

    await page.goto("/cyberpunk/simulator/");
    await page.locator('a[href="/cyberpunk/simulator/matchmaking"]').click();
    await expect(page.getByRole("heading", { name: "Find a game" })).toBeVisible();
    await page.getByRole("link", { name: "Open practice" }).click();
    await expect(page.getByRole("heading", { name: "Practice match" })).toBeVisible();

    await page.goto("/cyberpunk/simulator/");
    await page.locator('a[href="/cyberpunk/simulator/tests"]').click();
    await expect(page.getByRole("heading", { name: "Cyberpunk route bench" })).toBeVisible();
    await expect(
      page.locator('a[href="/cyberpunk/simulator/tests/unitMaxtacSquadron"]'),
    ).toBeVisible();
  });
});
