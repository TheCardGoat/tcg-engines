import type { StructuredCardDefinition } from "@tcg/cyberpunk-types";
import type { PlayerId } from "../types/branded.ts";
import { DIE_MAX_VALUES, STANDARD_GIG_DICE, type DieType } from "@tcg/cyberpunk-types";
import type { GamePhase, AttackState } from "../types/match-state.ts";
import type { TimeControlConfig } from "@tcg/engine-core";

export interface GigFixtureEntry {
  dieType: DieType;
  faceValue: number;
  /**
   * Fixture-only source pool for this die. Defaults to this player's fixer
   * area. Use "rival" to model a die this player previously stole.
   */
  source?: "self" | "rival";
}

/**
 * A gig fixture entry, or a bare face value (shorthand). A bare number is
 * auto-expanded into a {@link GigFixtureEntry} whose `dieType` is the smallest
 * standard die that can show that value (e.g. `6` → d6, `11` → d12, `20` → d20).
 * This lets tests write `gigArea: [2, 5, 10]` instead of spelling out die types.
 */
export type GigFixture = GigFixtureEntry | number;

/** A full set of claimed Gigs. The d20 must leave the fixer last (CR 8.6.5.1.1). */
export function fullGigArea(values: Partial<Record<DieType, number>>): GigFixtureEntry[] {
  return STANDARD_GIG_DICE.toReversed().map((dieType) => ({
    dieType,
    faceValue: values[dieType] ?? 1,
  }));
}

export type FixtureCardEntry = StructuredCardDefinition | FixtureCardState;

export interface FixtureCardState {
  card: StructuredCardDefinition;
  spent?: boolean;
  faceDown?: boolean;
  damage?: number;
  powerModifier?: number;
  hasLag?: boolean;
  hasAttackedThisTurn?: boolean;
  counters?: Record<string, number>;
  attachedGearIds?: string[];
  attachedGears?: StructuredCardDefinition[];
}

export interface PlayerFixture {
  hand?: number | FixtureCardEntry[];
  deck?: number | FixtureCardEntry[];
  field?: number | FixtureCardEntry[];
  trash?: number | FixtureCardEntry[];
  legendArea?: number | FixtureCardEntry[];
  eddies?: number;
  spentEddies?: number;
  fixerDice?: DieType[];
  gigArea?: GigFixture[];
}

/**
 * Smallest standard die (ascending: d4, d6, d8, d10, d12, d20) whose maximum
 * face value can hold `faceValue`. Falls back to d20 for out-of-range values
 * (the caller still gets a fixture warning at setup time).
 */
function smallestDieForFaceValue(faceValue: number): DieType {
  for (const dieType of STANDARD_GIG_DICE.slice().reverse()) {
    if (faceValue <= DIE_MAX_VALUES[dieType]) return dieType;
  }
  return "d20";
}

/**
 * Normalize the {@link GigFixture} shorthand into full {@link GigFixtureEntry}s.
 * Bare numbers become entries with an auto-assigned `dieType`.
 */
export function normalizeGigFixtures(
  fixtures: GigFixture[] | undefined,
): GigFixtureEntry[] | undefined {
  if (!fixtures?.length) return undefined;
  return fixtures.map((fixture) =>
    typeof fixture === "number"
      ? { dieType: smallestDieForFaceValue(fixture), faceValue: fixture }
      : fixture,
  );
}

export interface TestEngineOptions {
  /** Diagnostic stepping for rules tests. Production runtimes use automatic. */
  combatProgression?: "automatic" | "manual";
  seed?: string;
  timeControl?: TimeControlConfig;
  skipSetup?: boolean;
  /**
   * For skipped-setup fixtures, choose the phase to place the authored fixture
   * into. Defaults to "main". Use `skipSetup: false` for the production setup
   * and mulligan window.
   */
  gamePhase?: GamePhase;
  /**
   * For `skipSetup: true` fixtures, choose whose turn the fixture represents.
   * Defaults to player one so card-behavior tests can put the subject under
   * test in the first fixture argument without depending on seeded setup
   * randomness. If explicit Gig counts make that active player impossible for
   * a legal turn order, the fixture counts win and a warning is emitted.
   */
  activePlayerId?: PlayerId;
  /**
   * GAIN A GIG surfaces a `gainGig` pending choice when multiple dice are
   * legal; a single legal die is always resolved by the engine. For tests that
   * don't care about a multi-option choice (most card-behavior tests), the
   * harness resolves it automatically by picking the first non-d20. Set this
   * to `false` to exercise the rules-faithful multi-option flow and call
   * `engine.gainGig({ die })` explicitly. Default: `true`.
   */
  autoGainGig?: boolean;
  /** Default true. Set false to assert CR 7.5.2 first-or-second choice. */
  autoChooseFirstPlayer?: boolean;
  /**
   * Put the fixture directly into overtime. This clears both fixer areas and
   * sets the game-state overtime flag plus the legacy turn-metadata mirror.
   * Use this for card tests that depend on "during overtime" without manually
   * constructing two empty-fixer turn completions.
   */
  overtime?: boolean;
  /** Alias for {@link overtime}. */
  overTime?: boolean;
  /**
   * When `true`, preserves the explicit order of cards in `deck` fixtures
   * (when `deck` is an array). Default `false` for backward compatibility.
   */
  preserveDeckOrder?: boolean;
  /**
   * Preset the attack state so fixtures can start mid-attack
   * (e.g., React step, fight step, steal step).
   */
  attackState?: AttackState;
}

export function extractCard(entry: FixtureCardEntry): StructuredCardDefinition {
  if ("card" in entry) return entry.card;
  return entry;
}

export function isFixtureCardState(entry: FixtureCardEntry): entry is FixtureCardState {
  return "card" in entry;
}
