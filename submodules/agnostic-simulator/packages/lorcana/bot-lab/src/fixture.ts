import type { LorcanaSimulatorFixtureInput } from "@tcg/lorcana-cards/fixture-catalog/fixture-factory";
import { createFixtureFromDeckList } from "@tcg/lorcana-cards/fixture-catalog/fixture-factory";
import type { AutomatedMatchConfig, AutomatedMatchValidationErrors } from "./types.js";

const VALIDATION_FIXTURE_ID = "automated-match-validation";
const VALIDATION_FIXTURE_NAME = "Automated Match Validation";

function buildFixtureInput(config: AutomatedMatchConfig): LorcanaSimulatorFixtureInput {
  return {
    id: "automated-match",
    name: "Automated Match",
    description: "Automated AI mirror viewer fixture.",
    playerOne: {
      deck: config.playerOneDeckText,
      hand: 0,
      inkwell: 0,
      lore: 0,
      play: [],
      discard: [],
    },
    playerTwo: {
      deck: config.playerTwoDeckText,
      hand: 0,
      inkwell: 0,
      lore: 0,
      play: [],
      discard: [],
    },
    seed: config.seed,
    skipPreGame: false,
  };
}

function sanitizeValidationMessage(message: string): string {
  return message
    .replace(/Fixture "[^"]+" playerOne decklist /i, "")
    .replace(/Fixture "[^"]+" playerTwo decklist /i, "")
    .replace(/Fixture "[^"]+" /i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function createAutomatedMatchFixture(config: AutomatedMatchConfig) {
  return createFixtureFromDeckList(buildFixtureInput(config));
}

export async function validateAutomatedMatchConfig(
  config: AutomatedMatchConfig,
): Promise<AutomatedMatchValidationErrors> {
  const errors: AutomatedMatchValidationErrors = {};
  for (const field of ["playerOneDeckText", "playerTwoDeckText"] as const) {
    const deck = config[field].trim();
    if (!deck) {
      errors[field] = "Enter a deck list.";
      continue;
    }
    try {
      await createFixtureFromDeckList({
        ...buildFixtureInput({ ...config, playerOneDeckText: deck, playerTwoDeckText: deck }),
        id: VALIDATION_FIXTURE_ID,
        name: VALIDATION_FIXTURE_NAME,
      });
    } catch (error) {
      errors[field] =
        error instanceof Error ? sanitizeValidationMessage(error.message) : "Invalid deck list.";
    }
  }
  return errors;
}
