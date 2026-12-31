import { expect, it } from "vite-plus/test";
import {
  AUTOMATED_ACTION_STRATEGY_METADATA,
  buildAutomatedActionStrategyMetadata,
} from "./strategy-metadata.ts";
import {
  AUTOMATED_ACTION_STRATEGIES,
  buildAutomatedActionStrategyOptions,
} from "./strategy-registry.ts";

it("publishes the runtime's current practice choices without executable strategies", () => {
  expect(
    AUTOMATED_ACTION_STRATEGIES.map(({ strategy: _strategy, ...metadata }) => metadata),
  ).toEqual(AUTOMATED_ACTION_STRATEGY_METADATA);
});

it("keeps promoted and rejected strategy configurations consistent", () => {
  for (const promotion of [
    { promotedStrategyId: "tactical", informationPolicy: "public" as const },
    { promotedStrategyId: "custom", informationPolicy: "public" as const },
  ]) {
    expect(
      buildAutomatedActionStrategyOptions(promotion).map(
        ({ strategy: _strategy, ...metadata }) => metadata,
      ),
    ).toEqual(buildAutomatedActionStrategyMetadata(promotion));
  }
});
