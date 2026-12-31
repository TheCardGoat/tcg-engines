import { LORCANA_REGRESSION_FIXTURES } from "@tcg/lorcana-cards/fixture-catalog/regressions";

export const resolveRegressionFixtureForTestRoute = (fixtureId: string) =>
  LORCANA_REGRESSION_FIXTURES[fixtureId];
