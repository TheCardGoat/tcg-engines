import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, isAbsolute, join, relative } from "node:path";
import type { CardType } from "@tcg/gundam-types";
import { cardAuditSources } from "../../card-audit-sources.ts";
import { REPO_ROOT } from "./_helpers.ts";
import { hasIncompleteDirective } from "./effect-parser/coverage.ts";
import { cleanHtml } from "./effect-parser/helpers.ts";
import { parseHeader } from "./effect-parser/header.ts";
import { extractPrintedKeyword, splitIntoSegments } from "./effect-parser/segments.ts";
import { parseEffect, setupReminder } from "./parseEffect.ts";

interface StructuredCardEffectRecord {
  cardNumber: string;
  name: string;
  type: CardType;
  filePath: string;
  rawEffect?: string;
  effects: ReturnType<typeof parseEffect>;
  parseStatus: "no-effect" | "keyword-only" | "parsed" | "fallback" | "empty" | "partial";
}

function parseStatus(
  type: CardType,
  rawEffect: string | undefined,
  effects: ReturnType<typeof parseEffect>,
): StructuredCardEffectRecord["parseStatus"] {
  if (!rawEffect?.trim() || rawEffect.trim() === "-" || setupReminder(rawEffect, type))
    return "no-effect";
  const normalized = cleanHtml(rawEffect ?? "");
  const segments = splitIntoSegments(normalized);
  if (
    segments.length > 0 &&
    segments.every((segment) => {
      if (extractPrintedKeyword(segment)) return true;
      if (!segment.startsWith("【")) return false;
      return extractPrintedKeyword(parseHeader(segment).rest) !== null;
    })
  ) {
    return "keyword-only";
  }
  if (effects.length === 0) return "empty";
  if (effects.some((effect) => effect.directives.length === 0 && !effect.pilotKeyword))
    return "partial";
  if (
    effects.some((effect) =>
      effect.directives.some(
        (directive) => "action" in directive && directive.action.action === "unparsedText",
      ),
    )
  )
    return "fallback";
  if (hasIncompleteDirective(effects)) return "partial";
  return "parsed";
}

const outArg = process.argv.find((arg) => arg.startsWith("--out="));
const outPath = outArg
  ? (() => {
      const requested = outArg.slice("--out=".length);
      return isAbsolute(requested) ? requested : join(REPO_ROOT, requested);
    })()
  : join(REPO_ROOT, "tools/gundam-card-parser/data/structured/card-effects.json");

// Use the runtime exports, including the shared tokens. A source text scan
// skipped re-exports and could read metadata fields from nested objects.
const records: StructuredCardEffectRecord[] = (await cardAuditSources())
  .map(({ card, path }) => {
    const { cardNumber, name, type, effect: rawEffect } = card;
    const effects = parseEffect(rawEffect, type);
    return {
      cardNumber,
      name,
      type,
      filePath: path,
      ...(rawEffect !== undefined ? { rawEffect } : {}),
      effects,
      parseStatus: parseStatus(type, rawEffect, effects),
    };
  })
  .sort((a, b) => a.cardNumber.localeCompare(b.cardNumber) || a.filePath.localeCompare(b.filePath));

const summary = {
  cardsScanned: records.length,
  noEffect: records.filter((record) => record.parseStatus === "no-effect").length,
  keywordOnly: records.filter((record) => record.parseStatus === "keyword-only").length,
  parsed: records.filter((record) => record.parseStatus === "parsed").length,
  fallback: records.filter((record) => record.parseStatus === "fallback").length,
  partial: records.filter((record) => record.parseStatus === "partial").length,
  empty: records.filter((record) => record.parseStatus === "empty").length,
};

const checkOnly = process.argv.includes("--check");
const relativeOutPath = relative(REPO_ROOT, outPath);
const previous: unknown = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : null;
const stamp =
  previous &&
  typeof previous === "object" &&
  "summary" in previous &&
  previous.summary &&
  typeof previous.summary === "object" &&
  "generatedAt" in previous.summary
    ? previous.summary.generatedAt
    : undefined;
const render = (generatedAt: string) => ({ summary: { generatedAt, ...summary }, cards: records });
const unchanged =
  typeof stamp === "string" &&
  Number.isFinite(Date.parse(stamp)) &&
  JSON.stringify(previous) === JSON.stringify(render(stamp));

if (unchanged) {
  console.log(`Current ${relativeOutPath}`);
} else if (checkOnly) {
  throw new Error(
    `Stale structured card export ${relativeOutPath}. Run pnpm run export:structured-effects in tools/gundam-card-parser.`,
  );
} else {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(render(new Date().toISOString()), null, 2)}\n`);
  if (!relativeOutPath.startsWith("..")) {
    execFileSync("vp", ["fmt", "--write", relativeOutPath], { cwd: REPO_ROOT, stdio: "ignore" });
  }
  console.log(`Wrote ${relativeOutPath}`);
}
console.log(JSON.stringify(summary, null, 2));
