import type {
  SimulatorAriaRole,
  SimulatorClickOptions,
  SimulatorDomDriver,
  SimulatorDomElement,
} from "./dom-driver";

export interface PlaywrightLocatorLike {
  locator(selector: string): PlaywrightLocatorLike;
  first(): PlaywrightLocatorLike;
  evaluateAll<R>(pageFunction: (elements: Element[], arg: string) => R, arg: string): Promise<R>;
  count(): Promise<number>;
  click(options?: SimulatorClickOptions): Promise<void>;
  dispatchEvent(type: string): Promise<void>;
  getAttribute(name: string): Promise<string | null>;
  textContent(): Promise<string | null>;
  isVisible(): Promise<boolean>;
  waitFor(options?: { timeout?: number; state?: "attached" | "visible" }): Promise<void>;
}

export interface PlaywrightPageLike {
  keyboard: { press(key: string): Promise<void> };
  locator(selector: string): PlaywrightLocatorLike;
  getByTestId(testId: string): PlaywrightLocatorLike;
  getByRole(role: SimulatorAriaRole, options?: { name?: string | RegExp }): PlaywrightLocatorLike;
  waitForTimeout(timeout: number): Promise<void>;
}

export class PlaywrightDomDriver implements SimulatorDomDriver {
  private readonly page: PlaywrightPageLike;

  constructor(
    page: PlaywrightPageLike,
    private readonly afterClick?: () => Promise<void>,
  ) {
    this.page = page;
  }

  pressEscape(): Promise<void> {
    return this.page.keyboard.press("Escape");
  }

  locator(selector: string): SimulatorDomElement {
    return new PlaywrightDomElement(this.page.locator(selector), this.afterClick);
  }

  getByTestId(testId: string): SimulatorDomElement {
    return new PlaywrightDomElement(this.page.getByTestId(testId), this.afterClick);
  }

  getByRole(
    role: SimulatorAriaRole,
    options: { name?: string | RegExp } = {},
  ): SimulatorDomElement {
    return new PlaywrightDomElement(this.page.getByRole(role, options), this.afterClick);
  }

  async waitFor(
    predicate: () => boolean | Promise<boolean>,
    options: { timeoutMs?: number; message?: string } = {},
  ): Promise<void> {
    const timeoutMs = options.timeoutMs ?? 5_000;
    const deadline = Date.now() + timeoutMs;
    let lastError: unknown;

    while (Date.now() <= deadline) {
      try {
        if (await predicate()) {
          return;
        }
      } catch (error) {
        lastError = error;
      }
      await this.page.waitForTimeout(25);
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(options.message ?? `Timed out after ${timeoutMs}ms.`);
  }
}

class PlaywrightDomElement implements SimulatorDomElement {
  private readonly locatorRef: PlaywrightLocatorLike;

  constructor(
    locatorRef: PlaywrightLocatorLike,
    private readonly afterClick?: () => Promise<void>,
  ) {
    this.locatorRef = locatorRef;
  }

  locator(selector: string): SimulatorDomElement {
    return new PlaywrightDomElement(this.locatorRef.locator(selector), this.afterClick);
  }

  first(): SimulatorDomElement {
    return new PlaywrightDomElement(this.locatorRef.first(), this.afterClick);
  }

  count(): Promise<number> {
    return this.locatorRef.count();
  }

  async click(options: SimulatorClickOptions = {}): Promise<void> {
    await this.locatorRef.click(options);
    await this.afterClick?.();
  }

  async clickJs(): Promise<void> {
    await this.locatorRef.dispatchEvent("click");
    await this.afterClick?.();
  }

  getAttribute(name: string): Promise<string | null> {
    return this.locatorRef.getAttribute(name);
  }

  getAttributeAll(name: string): Promise<ReadonlyArray<string | null>> {
    return this.locatorRef.evaluateAll(
      (elements, attributeName) => elements.map((element) => element.getAttribute(attributeName)),
      name,
    );
  }

  async textContent(): Promise<string> {
    return (await this.locatorRef.textContent()) ?? "";
  }

  isVisible(): Promise<boolean> {
    return this.locatorRef.isVisible();
  }

  async waitFor(
    options: { timeoutMs?: number; state?: "attached" | "visible" } = {},
  ): Promise<void> {
    await this.locatorRef.waitFor({
      timeout: options.timeoutMs,
      state: options.state ?? "visible",
    });
  }
}
