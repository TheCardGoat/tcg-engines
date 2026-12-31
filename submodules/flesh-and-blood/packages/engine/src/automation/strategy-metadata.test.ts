import { expect, it } from "vitest";
import { FAB_AUTOMATED_ACTION_STRATEGY_METADATA } from "./strategy-metadata.ts";
import { FAB_AUTOMATED_ACTION_STRATEGIES } from "./strategy-registry.ts";

it("publishes the same strategy choices without importing executable bots", () => {
  expect(
    FAB_AUTOMATED_ACTION_STRATEGIES.map(({ strategy: _strategy, ...metadata }) => metadata),
  ).toEqual(FAB_AUTOMATED_ACTION_STRATEGY_METADATA);
});
