import type { Page } from "@playwright/test";
import { PlaywrightDomDriver } from "@tcg/simulator-testing/playwright";

import {
  CyberpunkSimulatorPom,
  type CyberpunkHarnessClient,
  type CyberpunkSide,
} from "@cyberpunk/testing/cyberpunk-simulator-pom";
import type { EngineAction } from "@cyberpunk/types/e2e";
import type { CyberpunkE2EFixture } from "@cyberpunk/testing/e2e-fixtures";

export type { CyberpunkE2EFixture } from "@cyberpunk/testing/e2e-fixtures";

export interface CreatePlaywrightCyberpunkSimulatorPomOptions {
  readonly fixture?: CyberpunkE2EFixture;
  readonly animationDebug?: boolean;
  readonly skipReady?: boolean;
  readonly skipStructuralState?: boolean;
}

function isFixture(value: unknown): value is CyberpunkE2EFixture {
  return Boolean(
    value &&
    typeof value === "object" &&
    "scenarioId" in value &&
    typeof value.scenarioId === "string",
  );
}

// The displayed board can trail the dispatch log. During a transition the
// simulator drops new commands, even when their controls already exist.
export async function waitForCyberpunkInput(page: Page): Promise<void> {
  await page
    .locator('[data-cyberpunk-input-ready="true"][data-cyberpunk-animation-phase="idle"]')
    .waitFor({ state: "attached" });
}

export async function createPlaywrightCyberpunkSimulatorPom(
  page: Page,
  fixtureOrOptions?: CyberpunkE2EFixture | CreatePlaywrightCyberpunkSimulatorPomOptions,
): Promise<CyberpunkSimulatorPom> {
  const options: CreatePlaywrightCyberpunkSimulatorPomOptions = isFixture(fixtureOrOptions)
    ? { fixture: fixtureOrOptions }
    : (fixtureOrOptions ?? {});

  // Force a desktop viewport so the InteractionPanel is rendered inline
  // rather than hidden behind the mobile-shell tab.
  await page.setViewportSize({ width: 1440, height: 900 });

  // This page object uses the classic board’s side panels and interaction controls.
  if (options.fixture) {
    const params = new URLSearchParams({ ui: "v1", ai: "off", "auto-advance-attack": "off" });
    if (options.animationDebug) params.set("animationDebug", "1");
    await page.goto(`/cyberpunk/simulator/tests/${options.fixture.scenarioId}?${params}`);
  }

  const pom = new CyberpunkSimulatorPom(
    new PlaywrightDomDriver(page, () => waitForCyberpunkInput(page)),
    new PlaywrightCyberpunkHarnessClient(page),
  );

  if (!options.skipReady) {
    await pom.waitForReady();
    await waitForCyberpunkInput(page);
  }
  if (!options.skipStructuralState) {
    await pom.expectStructuralState();
  }

  return pom;
}

export class PlaywrightCyberpunkHarnessClient implements CyberpunkHarnessClient {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async waitForReady(): Promise<void> {
    await this.page.waitForFunction(() =>
      Boolean((window as unknown as CyberpunkHarnessWindow).__cyberpunkSimulator),
    );
  }

  getHumanSide(): Promise<CyberpunkSide> {
    return this.page.evaluate(() => {
      const sim = (window as unknown as CyberpunkHarnessWindow).__cyberpunkSimulator;
      if (!sim) {
        throw new Error("window.__cyberpunkSimulator is unavailable.");
      }
      return sim.getHumanSide();
    });
  }

  async setHumanSide(side: CyberpunkSide): Promise<void> {
    await this.page.evaluate((targetSide) => {
      const sim = (window as unknown as CyberpunkHarnessWindow).__cyberpunkSimulator;
      if (!sim) {
        throw new Error("window.__cyberpunkSimulator is unavailable.");
      }
      sim.setHumanSide(targetSide);
    }, side);
  }

  getDispatchLog(): Promise<ReadonlyArray<{ action: EngineAction; result: unknown }>> {
    return this.page.evaluate(() => {
      const sim = (window as unknown as CyberpunkHarnessWindow).__cyberpunkSimulator;
      if (!sim) {
        throw new Error("window.__cyberpunkSimulator is unavailable.");
      }
      return sim.getDispatchLog();
    });
  }

  async clearDispatchLog(): Promise<void> {
    await this.page.evaluate(() => {
      const sim = (window as unknown as CyberpunkHarnessWindow).__cyberpunkSimulator;
      sim?.clearDispatchLog();
    });
  }
}

interface CyberpunkHarnessWindow {
  __cyberpunkSimulator?: {
    forceRender: () => void;
    getDispatchLog: () => ReadonlyArray<{ action: EngineAction; result: unknown }>;
    clearDispatchLog: () => void;
    getHumanSide: () => CyberpunkSide;
    setHumanSide: (side: CyberpunkSide) => void;
  };
}
