#!/usr/bin/env node

/**
 * Audits the three catalog representations that must agree:
 *
 *   official scraped printing -> parser output -> checked-in card definition
 *
 * The report accepts behavioral proof only when a test drives public
 * test-engine actions and is either part of the strict harness inventory or
 * explicitly declares `@behavioral-proof complete`. The declaration keeps
 * newly added, clause-complete tests auditable without inferring completeness
 * merely from a test file's existence.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { selectGundamFormatLegalityPolicy } from "../packages/engine/src/deck/format-legality.ts";
import {
  GUNDAM_EN_US_CONSTRUCTED_FORMAT_ID,
  GUNDAM_EN_US_OFFICIAL_FORMAT_POLICIES,
} from "../packages/engine/src/deck/official-format-policies.ts";
import { cardFixtureEvidence } from "./harness/card-fixture-evidence.ts";
import { cardAuditSources } from "./card-audit-sources.ts";
import type { CardType } from "../packages/types/src/index.ts";
import { hasIncompleteDirective } from "./gundam-card-parser/scripts/effect-parser/coverage.ts";
import { reviewedUnitEffect } from "./gundam-card-parser/src/errata.ts";
import { parseAlternateNames } from "./gundam-card-parser/src/normalizer.ts";
import { parseEffect, setupReminder } from "../tools/gundam-card-parser/scripts/parseEffect.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SCRAPED_ROOT = join(ROOT, "tools/gundam-card-parser/data/scraped");
const INVENTORY_PATH = join(ROOT, "docs/card-audit/inventory-state.json");
const REMEDIATION_BASELINE_PATH = join(ROOT, "docs/card-audit/remediation-baseline.json");
const REMEDIATION_LEDGER_PATH = join(ROOT, "docs/card-audit/remediation-ledger.json");
const JSON_OUT = join(ROOT, "docs/card-audit/gundam-catalog-audit.json");
const MARKDOWN_OUT = join(ROOT, "docs/card-audit/gundam-catalog-audit.md");

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

interface RuntimeCard {
  cardNumber: string;
  canonicalId: string;
  name: string;
  type: CardType;
  set: string;
  hasKeywords: boolean;
  alternateNames: readonly string[];
  path: string;
  testPath: string;
  effect: string;
  effects: JsonValue;
  selectedPrintingId?: string | null;
  printings: Array<{ id?: string; cardNumber?: string }>;
}

interface OfficialPrinting {
  id: string;
  code?: string;
  effect?: string;
  name?: string;
}

type FidelityDisposition =
  | "parser_bug"
  | "runtime_bug"
  | "audit_normalization"
  | "needs_rules_engine_decision";

type BehavioralProofStatus = "public_test_added" | "public_test_reverified";

interface RemediationLedgerEntry {
  cardNumber: string;
  status: "open" | "closed";
  fidelityDisposition?: FidelityDisposition;
  behavioralProof?: BehavioralProofStatus;
  evidence: string[];
}

interface RemediationBaseline {
  generatedAt: string;
  parserRuntimeMismatchCardNumbers: string[];
  behavioralReviewCardNumbers: string[];
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function normalizePrintingId(id: string): string {
  return id
    .trim()
    .toUpperCase()
    .replace(/_P(\d+)$/i, "-P$1");
}

function normalizeText(value: string | undefined): string {
  return (value ?? "")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/[\u00a0\u200b]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

function stable(value: JsonValue, parentKey?: string): JsonValue {
  if (Array.isArray(value)) {
    const normalized = value.map((entry) => {
      const stableEntry = stable(entry);
      return parentKey === "traits" && typeof stableEntry === "string"
        ? stableEntry.toLowerCase()
        : stableEntry;
    });
    // Attribute predicates are an AND set; parser/runtime declaration order
    // does not affect behavior and must not create a false fidelity mismatch.
    return parentKey === "attributeFilters"
      ? [...normalized].sort((left, right) =>
          JSON.stringify(left).localeCompare(JSON.stringify(right)),
        )
      : normalized;
  }
  if (value && typeof value === "object") {
    const normalized = Object.fromEntries(
      Object.keys(value)
        // Source text is retained in the per-clause report for auditability,
        // but it is not executable effect structure. Comparing it here turns
        // harmless reminder-text/sentence-boundary normalization into a false
        // parser/runtime mismatch.
        .filter(
          (key) =>
            // Source text is reported separately and token printing IDs are
            // runtime identity metadata. Neither is an executable effect
            // constraint that can be derived from the official effect text.
            key !== "sourceText" && key !== "printedCardNumber",
        )
        .sort()
        .map((key) => [key, stable(value[key]!, key)]),
    );
    const attribute = normalized.attribute;
    if (
      typeof attribute === "string" &&
      ["name", "pairedPilotTrait", "trait"].includes(attribute) &&
      typeof normalized.value === "string"
    ) {
      normalized.value = normalized.value.toLowerCase();
    }
    if (typeof normalized.trait === "string") {
      normalized.trait = normalized.trait.toLowerCase();
    }
    // Unit targets without an explicit zone resolve against deployed Units.
    // `battleArea` is therefore redundant executable structure, unlike
    // hand/trash/shield/resource zone qualifiers which change legality.
    if (normalized.cardType === "unit" && normalized.zone === "battleArea") {
      delete normalized.zone;
    }
    // A self target identifies the source card, so restating its card type
    // does not change executable legality. Zone remains significant.
    if (normalized.owner === "self") {
      delete normalized.cardType;
      if (normalized.count === 1) delete normalized.count;
    }
    // Battle damage is dealt by attacking Units.  The parser's compact
    // `source: enemy` and a runtime `unitFilter` for an opponent Unit encode
    // the same eligible damage source, so compare them canonically.
    if (
      normalized.action === "preventDamage" &&
      normalized.damageType === "battle" &&
      normalized.source === "enemy"
    ) {
      delete normalized.source;
      normalized.unitFilter = { cardType: "unit", owner: "opponent" };
    }
    // Damage prevention without a printed expiry is permanent; older card
    // data relies on that engine default while the parser spells it out.
    if (normalized.action === "preventDamage" && normalized.duration === "permanent") {
      delete normalized.duration;
    }
    // `dealDamageAll` always resolves against every matching target. Older
    // runtime entries rely on that action default while parser output retains
    // the printed "all" explicitly; the count does not alter eligibility.
    if (
      normalized.action === "dealDamageAll" &&
      normalized.target &&
      typeof normalized.target === "object" &&
      !Array.isArray(normalized.target) &&
      normalized.target.count === "all"
    ) {
      delete normalized.target.count;
    }
    // Setting a card active is only behaviorally meaningful for a rested
    // card; an explicit `state: rested` on that action is redundant.
    if (
      normalized.action === "setActive" &&
      normalized.target &&
      typeof normalized.target === "object" &&
      !Array.isArray(normalized.target) &&
      normalized.target.state === "rested"
    ) {
      delete normalized.target.state;
    }
    // An unfiltered discard resolves by choosing the required number of
    // friendly hand cards. discardChosen encodes that same public prompt
    // explicitly; normalize only the exact default hand-target shape, never
    // a filtered discard or one with additional behavior.
    if (
      normalized.action === "discardChosen" &&
      normalized.target &&
      typeof normalized.target === "object" &&
      !Array.isArray(normalized.target)
    ) {
      const target = normalized.target as Record<string, JsonValue>;
      const targetKeys = Object.keys(target).sort();
      if (
        target.owner === "friendly" &&
        target.zone === "hand" &&
        typeof target.count === "number" &&
        targetKeys.join(",") === "count,owner,zone"
      ) {
        normalized.action = "discard";
        normalized.count = target.count;
        delete normalized.target;
      }
    }
    // Some older runtime definitions carry levelAtMost twice: once as the
    // action shorthand and again as the target's explicit Lv. filter. The
    // latter is what resolves the public target choice, so normalize only an
    // identical duplicate; a broader/narrower target remains distinct.
    if (
      normalized.action === "deployFromTrash" &&
      typeof normalized.levelAtMost === "number" &&
      normalized.target &&
      typeof normalized.target === "object" &&
      !Array.isArray(normalized.target)
    ) {
      const target = normalized.target as Record<string, JsonValue>;
      const filters = target.attributeFilters;
      if (
        Array.isArray(filters) &&
        filters.some(
          (filter) =>
            filter &&
            typeof filter === "object" &&
            !Array.isArray(filter) &&
            filter.attribute === "level" &&
            filter.comparison === "lte" &&
            filter.value === normalized.levelAtMost,
        )
      ) {
        delete normalized.levelAtMost;
      }
    }
    return normalized;
  }
  return value;
}

function stableJson(value: JsonValue): string {
  return JSON.stringify(stable(value));
}

// Compare serialized data, including effects built by shared helpers.
function catalogJson(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  if (Array.isArray(value)) return value.map(catalogJson);
  if (typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, catalogJson(v)]),
    );
  throw new Error("Non-serializable card data");
}

function isKeywordOnly(effect: string): boolean {
  const lines = normalizeText(effect)
    .split("\n")
    .map((line) => line.replace(/^(?:【[^】]+】)+/, "").trim())
    .filter(Boolean);
  return (
    lines.length > 0 &&
    lines.every((line) => /^<[A-Za-z][\w\s-]*?(?:\s+\d+)?>\s*\(.*\)$/.test(line))
  );
}

function isMeaningful(effect: string, type: CardType): boolean {
  const normalized = normalizeText(effect);
  return Boolean(
    normalized &&
    normalized !== "-" &&
    !isKeywordOnly(normalized) &&
    !setupReminder(normalized, type),
  );
}

async function readRuntimeCards(): Promise<RuntimeCard[]> {
  return (await cardAuditSources()).map(({ card, path, testPath, set }) => ({
    cardNumber: card.cardNumber,
    canonicalId: card.canonicalId,
    name: card.name,
    type: card.type,
    set,
    path,
    testPath,
    effect: card.effect ?? "",
    effects: catalogJson(card.effects ?? []),
    hasKeywords: !!card.keywordEffects?.length,
    alternateNames: card.alternateNames ?? [],
    selectedPrintingId: card.selectedPrintingId,
    printings: card.printings,
  }));
}

function canonicalOwner(cards: RuntimeCard[]): RuntimeCard {
  return [...cards].sort((left, right) => {
    if (left.set === "beta" && right.set !== "beta") return 1;
    if (left.set !== "beta" && right.set === "beta") return -1;
    return left.path.localeCompare(right.path);
  })[0]!;
}

function readOfficialPrintings(): OfficialPrinting[] {
  return walk(SCRAPED_ROOT)
    .filter((path) => path.endsWith(".json") && !path.endsWith("manifest.json"))
    .flatMap((path) => {
      const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
      if (Array.isArray(parsed)) return parsed;
      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { cards?: unknown[] }).cards)
      ) {
        return (parsed as { cards: unknown[] }).cards;
      }
      return [];
    })
    .filter((card): card is OfficialPrinting =>
      Boolean(
        card && typeof card === "object" && typeof (card as { id?: unknown }).id === "string",
      ),
    )
    .map((card) =>
      card.effect
        ? { ...card, effect: reviewedUnitEffect(card.code || card.id, card.effect) }
        : card,
    );
}

function publicBehaviorEvidence(testPath: string): {
  exists: boolean;
  public: boolean;
  declaredComplete: boolean;
  reason?: string;
} {
  const absolute = join(ROOT, testPath);
  if (!existsSync(absolute))
    return { exists: false, public: false, declaredComplete: false, reason: "no test file" };
  const source = readFileSync(absolute, "utf8");
  if (!cardFixtureEvidence(absolute, source).publicActions) {
    return {
      exists: true,
      public: false,
      declaredComplete: false,
      reason: "fixture lacks a public behavioral action",
    };
  }
  return {
    exists: true,
    public: true,
    declaredComplete: /@behavioral-proof\s+complete\b/.test(source),
  };
}

const inventory = JSON.parse(readFileSync(INVENTORY_PATH, "utf8")) as {
  verifiedCardIds: string[];
  verifiedSets?: unknown;
};
if ("verifiedSets" in inventory) {
  throw new Error(
    "inventory-state.json must not certify a whole set; use explicit verifiedCardIds only.",
  );
}
const remediationBaseline = JSON.parse(
  readFileSync(REMEDIATION_BASELINE_PATH, "utf8"),
) as RemediationBaseline;
const remediationLedger = JSON.parse(readFileSync(REMEDIATION_LEDGER_PATH, "utf8")) as {
  entries: RemediationLedgerEntry[];
};
const duplicateLedgerCardNumbers = remediationLedger.entries
  .map((entry) => normalizePrintingId(entry.cardNumber))
  .filter((cardNumber, index, entries) => entries.indexOf(cardNumber) !== index);
if (duplicateLedgerCardNumbers.length) {
  throw new Error(
    `Remediation ledger must contain exactly one record per card: ${[
      ...new Set(duplicateLedgerCardNumbers),
    ].join(", ")}`,
  );
}
const remediationEntries = new Map(
  remediationLedger.entries.map((entry) => [normalizePrintingId(entry.cardNumber), entry]),
);
const baselineFidelityIds = new Set(
  remediationBaseline.parserRuntimeMismatchCardNumbers.map(normalizePrintingId),
);
const baselineBehavioralIds = new Set(
  remediationBaseline.behavioralReviewCardNumbers.map(normalizePrintingId),
);
if (baselineFidelityIds.size !== 144 || baselineBehavioralIds.size !== 272) {
  throw new Error(
    "Remediation baseline must freeze exactly 144 parser/runtime mismatches and 272 behavioral reviews.",
  );
}
const verifiedIds = new Set(inventory.verifiedCardIds.map(normalizePrintingId));
const runtime = await readRuntimeCards();
const runtimeByCanonicalId = Map.groupBy(runtime, (card) => card.canonicalId || card.cardNumber);
const canonicals = [...runtimeByCanonicalId.values()]
  .map(canonicalOwner)
  .sort((a, b) => a.cardNumber.localeCompare(b.cardNumber));
const official = readOfficialPrintings();
const officialById = new Map(official.map((card) => [normalizePrintingId(card.id), card]));
const runtimePrintingOwners = new Map<string, Set<string>>();
for (const card of runtime) {
  for (const printing of card.printings) {
    if (!printing.id) continue;
    const id = normalizePrintingId(printing.id);
    const owners = runtimePrintingOwners.get(id) ?? new Set<string>();
    owners.add(card.canonicalId || card.cardNumber);
    runtimePrintingOwners.set(id, owners);
  }
}

const officialIds = new Set(officialById.keys());
const runtimeIds = new Set(runtimePrintingOwners.keys());
const missingOfficialPrintings = [...officialIds].filter((id) => !runtimeIds.has(id)).sort();
const extraRuntimePrintings = [...runtimeIds].filter((id) => !officialIds.has(id)).sort();

const cards = canonicals.map((card) => {
  // Older printings may use earlier reminder text (EXR-001_p5 vs _p6).
  // Compare the face selected by the authored definition first.
  const officialRecord =
    (card.selectedPrintingId
      ? officialById.get(normalizePrintingId(card.selectedPrintingId))
      : undefined) ??
    card.printings
      .map((printing) =>
        printing.id ? officialById.get(normalizePrintingId(printing.id)) : undefined,
      )
      .find((record): record is OfficialPrinting => record !== undefined) ??
    officialById.get(normalizePrintingId(card.cardNumber));
  const parserOutput = catalogJson(parseEffect(card.effect, card.type));
  const parserJson = stableJson(parserOutput);
  const runtimeJson = stableJson(card.effects);
  const reminder = setupReminder(normalizeText(card.effect), card.type);
  const textMatchesOfficial = Boolean(
    officialRecord &&
    (normalizeText(officialRecord.effect) === normalizeText(card.effect) ||
      (reminder && reminder === setupReminder(normalizeText(officialRecord.effect), card.type))),
  );
  const parserEmpty = !Array.isArray(parserOutput) || parserOutput.length === 0;
  const parserHasFallback = hasIncompleteDirective(parserOutput);
  const expectedNames = parseAlternateNames(officialRecord?.effect ?? card.effect) ?? [];
  const namesMatch =
    expectedNames.length === card.alternateNames.length &&
    expectedNames.every((name) => card.alternateNames.includes(name));
  const structureMatchesParser = parserJson === runtimeJson && namesMatch;
  const meaningful = isMeaningful(card.effect, card.type);
  const evidence = publicBehaviorEvidence(card.testPath);
  const harnessVerified = verifiedIds.has(normalizePrintingId(card.cardNumber));
  const ledgerBehaviorVerified =
    remediationEntries.get(normalizePrintingId(card.cardNumber))?.behavioralProof !== undefined;
  const clauses = Array.from(
    {
      length: Math.max(
        Array.isArray(parserOutput) ? parserOutput.length : 0,
        Array.isArray(card.effects) ? card.effects.length : 0,
      ),
    },
    (_, index) => ({
      index,
      printedClause: (() => {
        const parsedClause = Array.isArray(parserOutput) ? parserOutput[index] : undefined;
        const sourceText =
          parsedClause && typeof parsedClause === "object" && !Array.isArray(parsedClause)
            ? parsedClause.sourceText
            : undefined;
        return typeof sourceText === "string" ? sourceText : card.effect;
      })(),
      parsedClause: Array.isArray(parserOutput) ? (parserOutput[index] ?? null) : null,
      runtimeClause: Array.isArray(card.effects) ? (card.effects[index] ?? null) : null,
    }),
  );
  const fidelityStatus = !textMatchesOfficial
    ? "printed_text_mismatch"
    : !meaningful
      ? "no_behavior_required"
      : parserEmpty
        ? "parser_unparsed"
        : parserHasFallback
          ? "parser_fallback"
          : !structureMatchesParser
            ? "parser_runtime_mismatch"
            : "structure_matches";
  const behavioralCoverage = !meaningful
    ? "no_behavior_required"
    : !evidence.exists || !evidence.public
      ? "behavioral_test_missing"
      : // Per-card ledger certification is accepted only after the test has
        // already passed the public-action evidence check above. This replaces
        // broad set certification without treating a test file's existence as
        // proof on its own.
        (harnessVerified || evidence.declaredComplete || ledgerBehaviorVerified) &&
          fidelityStatus === "structure_matches"
        ? "behavioral_test_present"
        : "partial_behavioral_coverage";
  const behavioralBlocker = JSON.stringify(card.effects).includes('"type":"enemyPlayerCount"')
    ? {
        kind: "harness",
        reason:
          "The standard two-player test verifies that the condition stays inactive. Activation requires at least two opponents and is outside this format.",
        evidencePath: "packages/engine/src/gundam/testing/test-engine.ts",
      }
    : undefined;
  const risk =
    fidelityStatus === "parser_unparsed"
      ? 100
      : fidelityStatus === "parser_fallback"
        ? 95
        : fidelityStatus === "printed_text_mismatch"
          ? 90
          : fidelityStatus === "parser_runtime_mismatch"
            ? 85
            : behavioralCoverage === "behavioral_test_missing"
              ? 70
              : behavioralCoverage === "partial_behavioral_coverage"
                ? 45
                : 0;
  return {
    cardNumber: card.cardNumber,
    name: card.name,
    type: card.type,
    sourcePath: card.path,
    testPath: evidence.exists ? card.testPath : null,
    officialPrintingIds: card.printings.map((printing) => printing.id).filter(Boolean),
    officialEffect: officialRecord?.effect ?? null,
    runtimeEffect: card.effect,
    parserOutput,
    runtimeEffects: card.effects,
    clauses,
    fidelityStatus,
    behavioralCoverage,
    behavioralEvidence: { ...evidence, harnessVerified },
    keywordReview:
      card.hasKeywords &&
      !meaningful &&
      !(
        evidence.public &&
        (harnessVerified || evidence.declaredComplete || ledgerBehaviorVerified)
      ),
    ...(behavioralBlocker ? { behavioralBlocker } : {}),
    risk,
  };
});

const fidelityExceptions = cards.filter(
  (card) => !["no_behavior_required", "structure_matches"].includes(card.fidelityStatus),
);
const parserRuntimeMismatches = cards.filter(
  (card) => card.fidelityStatus === "parser_runtime_mismatch",
);
const printedTextMismatches = cards.filter(
  (card) => card.fidelityStatus === "printed_text_mismatch",
);
const behavioralReviewQueue = cards
  .filter(
    (card) =>
      !["no_behavior_required", "behavioral_test_present"].includes(card.behavioralCoverage),
  )
  .sort((left, right) => right.risk - left.risk || left.cardNumber.localeCompare(right.cardNumber));
const missingTestFiles = behavioralReviewQueue.filter((card) => !card.behavioralEvidence.exists);
const runtimeFallbackCards = cards.filter((card) => hasIncompleteDirective(card.runtimeEffects));
const meaningfulRuntimeFallbackCards = runtimeFallbackCards.filter((card) =>
  isMeaningful(card.runtimeEffect, card.type),
);
const untestedRuntimeFallbackCards = meaningfulRuntimeFallbackCards.filter(
  (card) => !card.behavioralEvidence.exists,
);
const currentFidelityIds = new Set(
  parserRuntimeMismatches.map((card) => normalizePrintingId(card.cardNumber)),
);
const currentBehavioralIds = new Set(
  behavioralReviewQueue.map((card) => normalizePrintingId(card.cardNumber)),
);

function closureIsDocumented(cardNumber: string, kind: "fidelity" | "behavioral"): boolean {
  const entry = remediationEntries.get(normalizePrintingId(cardNumber));
  return Boolean(
    entry &&
    entry.status === "closed" &&
    entry.evidence.length > 0 &&
    (kind === "fidelity" ? entry.fidelityDisposition : entry.behavioralProof),
  );
}

const undocumentedFidelityClosures = [...baselineFidelityIds].filter(
  (cardNumber) =>
    !currentFidelityIds.has(cardNumber) && !closureIsDocumented(cardNumber, "fidelity"),
);
const undocumentedBehavioralClosures = [...baselineBehavioralIds].filter(
  (cardNumber) =>
    !currentBehavioralIds.has(cardNumber) && !closureIsDocumented(cardNumber, "behavioral"),
);
const undocumentedFidelityAdditions = [...currentFidelityIds].filter(
  (cardNumber) => !baselineFidelityIds.has(cardNumber) && !remediationEntries.has(cardNumber),
);
const undocumentedBehavioralAdditions = [...currentBehavioralIds].filter(
  (cardNumber) => !baselineBehavioralIds.has(cardNumber) && !remediationEntries.has(cardNumber),
);
// This diagnostic reads the live catalog and reports admission work, including
// unresolved ledger changes. Only the normal, strict command writes the audit.
if (process.argv.includes("--queue-json")) {
  const dateIndex = process.argv.indexOf("--as-of");
  const asOf = dateIndex < 0 ? undefined : process.argv[dateIndex + 1];
  if (
    !asOf ||
    !/^\d{4}-\d{2}-\d{2}$/.test(asOf) ||
    !Number.isFinite(Date.parse(asOf)) ||
    new Date(asOf).toISOString().slice(0, 10) !== asOf
  ) {
    throw new Error("Usage: --queue-json --as-of YYYY-MM-DD");
  }
  const policy = selectGundamFormatLegalityPolicy({
    formatId: GUNDAM_EN_US_CONSTRUCTED_FORMAT_ID,
    policies: GUNDAM_EN_US_OFFICIAL_FORMAT_POLICIES,
    asOf,
  });
  const unresolvedFormatExceptions = policy?.unresolvedExceptions?.map(({ id }) => id) ?? [];
  const ledger = {
    undocumentedFidelityClosures,
    undocumentedBehavioralClosures,
    undocumentedFidelityAdditions,
    undocumentedBehavioralAdditions,
  };
  const rows = cards.flatMap((c) => {
    const issues: string[] = [];
    if (!["no_behavior_required", "structure_matches"].includes(c.fidelityStatus))
      issues.push(c.fidelityStatus);
    if (!["no_behavior_required", "behavioral_test_present"].includes(c.behavioralCoverage))
      issues.push(c.behavioralCoverage);
    if (c.keywordReview) issues.push("keyword_review");
    if (c.behavioralBlocker) issues.push("harness_blocked");
    return issues.length
      ? [{ id: c.cardNumber, issues, source: c.sourcePath, test: c.testPath }]
      : [];
  });
  writeFileSync(
    1,
    JSON.stringify(
      {
        definitions: runtime.length,
        canonicalCards: cards.length,
        missingOfficialPrintings,
        extraRuntimePrintings,
        unresolvedFormatExceptions,
        ledger,
        rows,
      },
      null,
      2,
    ) + "\n",
  );
  process.exit(0);
}
if (
  undocumentedFidelityClosures.length ||
  undocumentedBehavioralClosures.length ||
  undocumentedFidelityAdditions.length ||
  undocumentedBehavioralAdditions.length
) {
  throw new Error(
    [
      "Remediation worklists changed without an explicit per-card ledger entry.",
      undocumentedFidelityClosures.length
        ? `Undocumented fidelity closures: ${undocumentedFidelityClosures.join(", ")}`
        : "",
      undocumentedBehavioralClosures.length
        ? `Undocumented behavioral closures: ${undocumentedBehavioralClosures.join(", ")}`
        : "",
      undocumentedFidelityAdditions.length
        ? `Undocumented fidelity additions: ${undocumentedFidelityAdditions.join(", ")}`
        : "",
      undocumentedBehavioralAdditions.length
        ? `Undocumented behavioral additions: ${undocumentedBehavioralAdditions.join(", ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}
const duplicateOwners = [...runtimeByCanonicalId.entries()]
  .filter(([, entries]) => entries.length > 1)
  .map(([cardNumber, entries]) => ({
    cardNumber,
    canonicalOwner: canonicalOwner(entries).path,
    aliases: entries.map((entry) => entry.path).sort(),
  }));

const cardMatrix = cards.map((card) => ({
  cardNumber: card.cardNumber,
  name: card.name,
  type: card.type,
  sourcePath: card.sourcePath,
  testPath: card.testPath,
  officialPrintingIds: card.officialPrintingIds,
  fidelityStatus: card.fidelityStatus,
  behavioralCoverage: card.behavioralCoverage,
  behavioralEvidence: card.behavioralEvidence,
  remediation: {
    fidelityDisposition: baselineFidelityIds.has(normalizePrintingId(card.cardNumber))
      ? (remediationEntries.get(normalizePrintingId(card.cardNumber))?.fidelityDisposition ??
        "pending")
      : "not_required",
    behavioralProof: baselineBehavioralIds.has(normalizePrintingId(card.cardNumber))
      ? (remediationEntries.get(normalizePrintingId(card.cardNumber))?.behavioralProof ?? "pending")
      : "not_required",
  },
  ...(card.behavioralBlocker ? { behavioralBlocker: card.behavioralBlocker } : {}),
  risk: card.risk,
}));
const fidelityExceptionRecords = fidelityExceptions.map((card) => ({
  cardNumber: card.cardNumber,
  name: card.name,
  type: card.type,
  sourcePath: card.sourcePath,
  testPath: card.testPath,
  fidelityStatus: card.fidelityStatus,
  officialEffect: card.officialEffect,
  runtimeEffect: card.runtimeEffect,
  clauses: card.clauses,
}));
const parserRuntimeMismatchRecords = fidelityExceptionRecords.filter(
  (card) => card.fidelityStatus === "parser_runtime_mismatch",
);
const printedTextMismatchRecords = fidelityExceptionRecords.filter(
  (card) => card.fidelityStatus === "printed_text_mismatch",
);
const behavioralReviewQueueRecords = behavioralReviewQueue.map((card) => ({
  cardNumber: card.cardNumber,
  name: card.name,
  type: card.type,
  sourcePath: card.sourcePath,
  testPath: card.testPath,
  fidelityStatus: card.fidelityStatus,
  behavioralCoverage: card.behavioralCoverage,
  behavioralEvidence: card.behavioralEvidence,
  ...(card.behavioralBlocker ? { behavioralBlocker: card.behavioralBlocker } : {}),
  risk: card.risk,
}));
const missingTestFileRecords = behavioralReviewQueueRecords.filter(
  (card) => !card.behavioralEvidence.exists,
);
const runtimeFallbackRecords = runtimeFallbackCards.map((card) => ({
  cardNumber: card.cardNumber,
  name: card.name,
  type: card.type,
  sourcePath: card.sourcePath,
  testPath: card.testPath,
  fidelityStatus: card.fidelityStatus,
  behavioralCoverage: card.behavioralCoverage,
}));
const meaningfulRuntimeFallbackRecords = runtimeFallbackRecords.filter(
  (card) => card.behavioralCoverage !== "no_behavior_required",
);
const untestedRuntimeFallbackRecords = meaningfulRuntimeFallbackRecords.filter(
  (card) => card.testPath === null,
);

function countBy<T>(items: readonly T[], getKey: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const key = getKey(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

const report = {
  generatedAt: process.env.AUDIT_GENERATED_AT ?? new Date().toISOString(),
  printingParity: {
    officialUniquePrintings: officialIds.size,
    runtimeUniquePrintings: runtimeIds.size,
    missingOfficialPrintings,
    extraRuntimePrintings,
    duplicateRuntimePrintingOwners: [...runtimePrintingOwners.entries()]
      .filter(([, owners]) => owners.size > 1)
      .map(([printingId, owners]) => ({ printingId, canonicalCardNumbers: [...owners].sort() })),
  },
  duplicateReprintHandling: duplicateOwners,
  summary: {
    runtimeDefinitions: runtime.length,
    canonicalCards: cards.length,
    fidelity: countBy(cards, (card) => card.fidelityStatus),
    behavioralCoverage: countBy(cards, (card) => card.behavioralCoverage),
    fidelityExceptions: fidelityExceptions.length,
    parserRuntimeMismatches: parserRuntimeMismatches.length,
    printedTextMismatches: printedTextMismatches.length,
    behavioralReviewQueue: behavioralReviewQueue.length,
    missingTestFiles: missingTestFiles.length,
    runtimeFallbackCards: runtimeFallbackCards.length,
    meaningfulRuntimeFallbackCards: meaningfulRuntimeFallbackCards.length,
    untestedRuntimeFallbackCards: untestedRuntimeFallbackCards.length,
    frozenRemediationBaseline: {
      parserRuntimeMismatches: baselineFidelityIds.size,
      behavioralReviewQueue: baselineBehavioralIds.size,
      explicitHarnessCertifications: verifiedIds.size,
    },
  },
  cards: cardMatrix,
  fidelityExceptions: fidelityExceptionRecords,
  parserRuntimeMismatches: parserRuntimeMismatchRecords,
  printedTextMismatches: printedTextMismatchRecords,
  behavioralReviewQueue: behavioralReviewQueueRecords,
  missingTestFiles: missingTestFileRecords,
  runtimeFallbackCards: runtimeFallbackRecords,
  meaningfulRuntimeFallbackCards: meaningfulRuntimeFallbackRecords,
  untestedRuntimeFallbackCards: untestedRuntimeFallbackRecords,
  verifiedHarnessBlockers: cards
    .filter((card) => card.behavioralBlocker)
    .map((card) => ({
      cardNumber: card.cardNumber,
      name: card.name,
      sourcePath: card.sourcePath,
      behavioralBlocker: card.behavioralBlocker,
    })),
};

function count(group: Partial<Record<string, number>> | undefined, key: string): number {
  return group?.[key] ?? 0;
}

const markdown = [
  "# Gundam Catalog Fidelity and Behavioral Coverage Audit",
  "",
  `Generated: ${report.generatedAt}`,
  "",
  "## Printing parity",
  "",
  `- Official unique printings: ${officialIds.size}`,
  `- Runtime unique printings: ${runtimeIds.size}`,
  `- Missing official printings: ${missingOfficialPrintings.length}`,
  `- Extra runtime printings: ${extraRuntimePrintings.length}`,
  `- Canonical cards: ${cards.length} (${runtime.length} authored definitions; ${duplicateOwners.length} duplicate-owner groups).`,
  "",
  "## Effect fidelity",
  "",
  `- Total fidelity exceptions: ${fidelityExceptions.length}`,
  `- Structure matches parser: ${count(report.summary.fidelity, "structure_matches")}`,
  `- No behavior required: ${count(report.summary.fidelity, "no_behavior_required")}`,
  `- Printed-text mismatches: ${count(report.summary.fidelity, "printed_text_mismatch")}`,
  `- Parser-unparsed: ${count(report.summary.fidelity, "parser_unparsed")}`,
  `- Parser fallbacks: ${count(report.summary.fidelity, "parser_fallback")}`,
  `- Parser/runtime mismatches: ${count(report.summary.fidelity, "parser_runtime_mismatch")}`,
  "",
  "## Behavioral coverage",
  "",
  `- Behavioral review queue: ${behavioralReviewQueue.length}`,
  `- Behavioral proof present: ${count(report.summary.behavioralCoverage, "behavioral_test_present")}`,
  `- Partial behavioral coverage: ${count(report.summary.behavioralCoverage, "partial_behavioral_coverage")}`,
  `- Behavioral test missing: ${count(report.summary.behavioralCoverage, "behavioral_test_missing")}`,
  `- Missing test files: ${missingTestFiles.length}`,
  `- Runtime fallback, empty action, or unparsed cards: ${runtimeFallbackCards.length}`,
  `- Meaningful runtime fallback/unparsed cards: ${meaningfulRuntimeFallbackCards.length}`,
  `- Untested meaningful runtime fallback cards: ${untestedRuntimeFallbackCards.length}`,
  `- No behavior required: ${count(report.summary.behavioralCoverage, "no_behavior_required")}`,
  `- Verified harness blockers: ${report.verifiedHarnessBlockers.length}`,
  "",
  "## Verified harness blockers",
  "",
  ...report.verifiedHarnessBlockers.map(
    (card) => `- ${card.cardNumber} ${card.name}: ${card.behavioralBlocker!.reason}`,
  ),
  "",
  "## Fidelity mismatches",
  "",
  "| Card | Status | Source | Printed clause | Parsed clause | Runtime clause |",
  "| --- | --- | --- | --- | --- | --- |",
  ...fidelityExceptions.flatMap((card) =>
    card.clauses.length
      ? card.clauses.map((clause) =>
          [
            `| ${card.cardNumber} ${card.name}`,
            card.fidelityStatus,
            `\`${card.sourcePath}\``,
            `\`${String(clause.printedClause).replace(/`/g, "'").replace(/\n/g, " ").slice(0, 180)}\``,
            `\`${JSON.stringify(clause.parsedClause).replace(/`/g, "'").slice(0, 180)}\``,
            `\`${JSON.stringify(clause.runtimeClause).replace(/`/g, "'").slice(0, 180)}\` |`,
          ].join(" |"),
        )
      : [
          `| ${card.cardNumber} ${card.name} | ${card.fidelityStatus} | \`${card.sourcePath}\` | \`${card.runtimeEffect.slice(0, 180)}\` | \`[]\` | \`${JSON.stringify(card.runtimeEffects).slice(0, 180)}\` |`,
        ],
  ),
  "",
  "## Behavioral review queue (risk ordered)",
  "",
  "| Card | Risk | Fidelity | Coverage | Source | Test |",
  "| --- | ---: | --- | --- | --- | --- |",
  ...behavioralReviewQueue.map(
    (card) =>
      `| ${card.cardNumber} ${card.name} | ${card.risk} | ${card.fidelityStatus} | ${card.behavioralCoverage} | \`${card.sourcePath}\` | ${card.testPath ? `\`${card.testPath}\`` : "missing"} |`,
  ),
  "",
  "The JSON report lists every canonical card. It includes the printed, parsed and runtime clauses for fidelity exceptions. Behavior requires a public action in each test plus a per-card review record or declaration. The keyword and setup checks run separately.",
  "",
].join("\n");

writeFileSync(JSON_OUT, `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(MARKDOWN_OUT, markdown);
execFileSync("vp", ["fmt", "--write", relative(ROOT, JSON_OUT), relative(ROOT, MARKDOWN_OUT)], {
  cwd: ROOT,
  stdio: "inherit",
});
console.log(
  JSON.stringify(
    {
      report: relative(ROOT, JSON_OUT),
      markdown: relative(ROOT, MARKDOWN_OUT),
      printingParity: report.printingParity,
      summary: {
        canonicalCards: cards.length,
        fidelityExceptions: fidelityExceptions.length,
        parserRuntimeMismatches: parserRuntimeMismatches.length,
        printedTextMismatches: printedTextMismatches.length,
        behavioralReviewQueue: behavioralReviewQueue.length,
        missingTestFiles: missingTestFiles.length,
        runtimeFallbackCards: runtimeFallbackCards.length,
        meaningfulRuntimeFallbackCards: meaningfulRuntimeFallbackCards.length,
        untestedRuntimeFallbackCards: untestedRuntimeFallbackCards.length,
      },
    },
    null,
    2,
  ),
);
