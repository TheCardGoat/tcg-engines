import type { Scenario, ScenarioGroup, ScenarioId } from "./types";
import { coreScenarios } from "./core";
import { emptyFieldScenarios } from "./empty-field";
import { gearScenarios } from "./gears";
import { legendScenarios } from "./legends";
import { programScenarios } from "./programs";
import { unitScenarios } from "./units";
import { wtnc22QaScenarios } from "./wtnc-22-qa";
import { releaseSep2026QaScenarios } from "./release-sep-2026-qa";
import { bugRegressionScenarios } from "./bug-regressions";
import { deckSearchPromptScenarios } from "./deck-search-prompts";
import { pendingEffectOrderScenarios } from "./pending-effect-order";

export type { Scenario, ScenarioGroup, ScenarioId } from "./types";
export { P1, P2 } from "./shared";

const SCENARIOS: Scenario[] = [
  ...coreScenarios,
  ...emptyFieldScenarios,
  ...programScenarios,
  ...gearScenarios,
  ...legendScenarios,
  ...unitScenarios,
  ...wtnc22QaScenarios,
  ...releaseSep2026QaScenarios,
  ...bugRegressionScenarios,
  ...deckSearchPromptScenarios,
  ...pendingEffectOrderScenarios,
];

export function getScenario(id: ScenarioId): Scenario {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown scenario: ${id}`);
  }
  return found;
}

export function listScenarios(): readonly Scenario[] {
  return SCENARIOS;
}

export const SCENARIO_GROUPS: readonly { id: ScenarioGroup; label: string }[] = [
  { id: "core", label: "Core" },
  { id: "program-spend", label: "Program · Spend" },
  { id: "program-bounce", label: "Program · Bounce" },
  { id: "program-gig", label: "Program · Gig" },
  { id: "program-choose-effect", label: "Program · Choose Effect" },
  { id: "program-free-play", label: "Program · Free Play" },
  { id: "program-power", label: "Program · Power Buff" },
  { id: "program-gig-manipulation", label: "Program · Gig Manipulation" },
  { id: "program-cost-modifier", label: "Program · Cost Modifier" },
  { id: "program-legend-call", label: "Program · Legend Call" },
  { id: "gear-attack-trigger", label: "Gear · Attack Trigger" },
  { id: "gear-blocker", label: "Gear · Blocker" },
  { id: "gear-stat-boost", label: "Gear · Stat Boost" },
  { id: "gear-rush", label: "Gear · Rush" },
  { id: "gear-fight-reward", label: "Gear · Fight Reward" },
  { id: "gear-gig-steal", label: "Gear · Gig Steal" },
  { id: "gear-spent-trigger", label: "Gear · Spent Trigger" },
  { id: "legend-go-solo", label: "Legend · Go Solo" },
  { id: "legend-passive", label: "Legend · Passive" },
  { id: "legend-attack-trigger", label: "Legend · Attack Trigger" },
  { id: "legend-call-trigger", label: "Legend · Call Trigger" },
  { id: "legend-defeated", label: "Legend · Defeated" },
  { id: "legend-qa", label: "Legend · QA Groups" },
  { id: "unit-blocker", label: "Unit · Blocker" },
  { id: "unit-gig-stolen", label: "Unit · Gig Stolen" },
  { id: "unit-power-scaling", label: "Unit · Power Scaling" },
  { id: "unit-street-cred", label: "Unit · Street Cred" },
  { id: "unit-play-trigger", label: "Unit · Play Trigger" },
  { id: "unit-attack-trigger", label: "Unit · Attack Trigger" },
  { id: "unit-turn-trigger", label: "Unit · Turn Trigger" },
  { id: "unit-defeated", label: "Unit · Defeated" },
  { id: "unit-gig-condition", label: "Unit · Gig Condition" },
  { id: "unit-vanilla", label: "Unit · Vanilla" },
  { id: "unit-activated", label: "Unit · Activated" },
  { id: "unit-rush", label: "Unit · Rush" },
  { id: "unit-fight-trigger", label: "Unit · Fight Trigger" },
  { id: "unit-gig-prevention", label: "Unit · Gig Prevention" },
  { id: "release-qa", label: "Release · Visual QA" },
];

export const DEFAULT_SCENARIO: ScenarioId = "openingMain";
