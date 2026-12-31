import type { CardEffect, CardType } from "@tcg/gundam-types";
import { cleanHtml } from "./effect-parser/helpers.ts";
import {
  splitIntoSegments,
  parseSegment,
  extractPrintedKeyword,
  isAlternateNameSegment,
  unparsedConstant,
} from "./effect-parser/segments.ts";

// CR 5-17-3, 6-2-3 and 6-2-4. Earlier EXR-001 and EXB-001 printings
// use different reminders for the same shared setup and payment actions.
export function setupReminder(effect: string, type?: CardType) {
  const text = cleanHtml(effect).replace(/\s+/g, " ");
  if (
    type === "base" &&
    /^\(At the start of the game, place 1 active EX Base (?:as your shield area's base|into your shield area)\.\)$/.test(
      text,
    )
  )
    return "exBase";
  if (type === "resource") {
    if (text === "(Rest a Resource when paying a cost.)") return "resource";
    if (
      /^\(At the start of the game, the second-turn player places 1 (?:active )?EX Resource into their resource area\.\) \(Rest an EX Resource then (?:exile|remove) it from the game when paying a cost\.\)$/.test(
        text,
      )
    )
      return "exResource";
  }
  return undefined;
}

/**
 * Parse a raw card effect string into a typed CardEffect array.
 * Returns an empty array for cards with no meaningful effect ("-", empty, undefined).
 *
 * Each `【Keyword】...text` block becomes one CardEffect entry.
 * Cards with multiple blocks produce multiple entries.
 *
 * @param rawEffect  The `effect` field from a card definition.
 * @param _cardType  The card's type, used to identify setup reminders.
 */
export function parseEffect(rawEffect: string | undefined, _cardType?: CardType): CardEffect[] {
  if (!rawEffect) return [];
  const trimmed = rawEffect.trim();
  if (trimmed === "-" || trimmed === "") return [];

  if (setupReminder(trimmed, _cardType)) return [];

  const cleaned = cleanHtml(trimmed);
  const segments = splitIntoSegments(cleaned);

  const effects: CardEffect[] = [];
  for (const segment of segments) {
    const effect = parseSegment(segment, segment, _cardType);
    if (effect) effects.push(effect);
    // A recognized sibling (usually Burst) must never hide a lost text block.
    // These are the only nonempty clauses stored outside the effect array.
    else if (
      segment.trim() &&
      segment.trim() !== "-" &&
      !extractPrintedKeyword(segment) &&
      !isAlternateNameSegment(segment.trim())
    ) {
      effects.push(unparsedConstant(segment));
    }
  }
  return effects;
}
