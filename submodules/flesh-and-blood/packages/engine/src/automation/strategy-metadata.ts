import {
  FAB_HERO_PROFILE_METADATA,
  type FabHeroMatcher,
} from "./heuristic/profiles/hero-profile-metadata.ts";
export type { FabHeroMatcher } from "./heuristic/profiles/hero-profile-metadata.ts";
export type FabStrategyScope = "hero" | "dispatcher" | "generic";
export interface FabAutomatedActionStrategyMetadata {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly scope: FabStrategyScope;
  readonly heroMatch?: FabHeroMatcher;
  readonly testOnly?: boolean;
}
export const DEFAULT_FAB_AUTOMATED_ACTION_STRATEGY_ID = "hero-profile";
const heroStrategyMetadata: readonly FabAutomatedActionStrategyMetadata[] =
  FAB_HERO_PROFILE_METADATA.map((metadata) => ({ ...metadata, scope: "hero", testOnly: true }));
const HERO_PROFILE_DESCRIPTION = `Dispatches a seated-hero guide when one exists (${FAB_HERO_PROFILE_METADATA.map((binding) => binding.label).join(", ")}); otherwise the value-extract goldfish.`;
export const FAB_AUTOMATED_ACTION_STRATEGY_METADATA: readonly FabAutomatedActionStrategyMetadata[] =
  [
    {
      id: "hero-profile",
      label: "Hero profile",
      description: HERO_PROFILE_DESCRIPTION,
      scope: "dispatcher",
    },
    ...heroStrategyMetadata,
    {
      id: "value-extract",
      label: "Value extract",
      description:
        "Unknown-hero goldfish: compile a play/pitch/arsenal line from the current hand and extract the most value.",
      scope: "generic",
    },
    {
      id: "defend-only",
      label: "Defend only",
      description:
        "Goldfish that only blocks or passes; never opens an attack when a pass or end-turn exists.",
      scope: "generic",
    },
    {
      id: "never-defend",
      label: "Never defend",
      description: "Goldfish that never spends cards on defense and otherwise extracts value.",
      scope: "generic",
    },
    {
      id: "heuristic",
      label: "Heuristic",
      description:
        "Rules-light priority bot: resolves prompts, blocks with high defense, plays on-curve attacks, pitches when short on resources.",
      scope: "generic",
    },
    {
      id: "attack-only",
      label: "Attack only",
      description:
        "Deterministic fixture strategy that opens attack actions and otherwise passes without blocking.",
      scope: "generic",
      testOnly: true,
    },
    {
      id: "first-legal",
      label: "First legal",
      description: "Deterministic test strategy that submits the first legal command.",
      scope: "generic",
      testOnly: true,
    },
    {
      id: "random",
      label: "Random",
      description: "Picks uniformly among legal non-concede commands (seedable via practice seed).",
      scope: "generic",
      testOnly: true,
    },
    {
      id: "pass-only",
      label: "Pass only",
      description: "Prefers pass / end-turn; avoids initiating plays when possible.",
      scope: "generic",
      testOnly: true,
    },
  ];
