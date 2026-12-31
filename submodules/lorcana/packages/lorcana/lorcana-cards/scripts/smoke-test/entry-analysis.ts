import { type AbilityDefinition, isShiftKeywordAbility } from "@tcg/lorcana-types";
import type { NormalizedTextEntry } from "./types";
import { KNOWN_KEYWORD_PATTERNS } from "./types";
import { collectAbilitySignals } from "./signals";
import { normalizeCardTextContent } from "./utils";

function matchesEntry(entry: NormalizedTextEntry, ability: AbilityDefinition): boolean {
  const title = entry.title.trim();
  if (!title) return false;
  const shift = /^(?:(Temporary) )?(?:(.+?) )?Shift (\d+) \{I\}$/.exec(title);
  if (shift) {
    if (ability.type !== "keyword" || !isShiftKeywordAbility(ability)) return false;
    const [, temporary, variant, cost] = shift;
    if (ability.cost.ink !== Number(cost) || Boolean(ability.temporaryShift) !== Boolean(temporary))
      return false;

    if (variant === "Duo") {
      const duo = ability.multiShift;
      const names = /one named (.+?) and one named (.+?)\.\)/.exec(entry.description);
      return (
        !!duo &&
        !!names &&
        duo.minTargets === 2 &&
        duo.maxTargets === 2 &&
        duo.requireDistinctNames === true &&
        duo.requireEachTargetName === true &&
        duo.targetNames.length === 2 &&
        duo.targetNames.includes(names[1]!) &&
        duo.targetNames.includes(names[2]!)
      );
    }
    const named = /\b(characters|items) named ([^.]+)\./.exec(entry.description);
    if (named) {
      const type = named[1] === "items" ? "item" : "character";
      return (
        (ability.shiftTargetCardType ?? "character") === type &&
        ability.shiftTarget === named[2] &&
        (!variant || variant === named[2])
      );
    }
    return ability.shiftClassification === variant;
  }
  const normalizedTitle = title.toLowerCase();
  const normalizedFullText = entry.fullText.trim().toLowerCase();
  const name = normalizeCardTextContent(ability.name ?? "")
    .trim()
    .toLowerCase();
  const text = normalizeCardTextContent(ability.text ?? "")
    .trim()
    .toLowerCase();
  return (
    name === normalizedTitle ||
    name.startsWith(normalizedTitle + " ") ||
    text === normalizedFullText ||
    text.startsWith(normalizedTitle + " ")
  );
}

export function hasDirectAbilityMatch(
  entry: NormalizedTextEntry,
  abilities: AbilityDefinition[] | undefined,
): boolean {
  return abilities?.some((ability) => matchesEntry(entry, ability)) ?? false;
}

export function hasCompositeKeywordGrantMatch(
  entry: NormalizedTextEntry,
  abilities: AbilityDefinition[] | undefined,
): boolean {
  if (!abilities?.length) {
    return false;
  }

  const entrySignals = collectAbilitySignals(abilities);
  if (
    !entrySignals.hasKeywordGrantSupport ||
    !abilities.every(
      (ability) =>
        ability.type === "static" &&
        !normalizeCardTextContent(ability.name ?? "").trim() &&
        !normalizeCardTextContent(ability.text ?? "").trim(),
    )
  ) {
    return false;
  }

  const mentionedKeywords = KNOWN_KEYWORD_PATTERNS.filter(
    ({ keyword, pattern }) =>
      pattern.test(entry.fullText) ||
      new RegExp(
        `\\bgain(?:s)?\\b[\\s\\S]*\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(entry.fullText),
  ).map(({ keyword }) => keyword);

  return (
    mentionedKeywords.length >= 2 &&
    mentionedKeywords.every((keyword) => entrySignals.grantedKeywords.includes(keyword))
  );
}

export function getRelevantAbilitiesForEntry(
  entry: NormalizedTextEntry,
  abilities: AbilityDefinition[] | undefined,
): AbilityDefinition[] | undefined {
  if (!abilities?.length) {
    return abilities;
  }

  const relevant = abilities.filter((ability) => matchesEntry(entry, ability));

  return relevant.length > 0 ? relevant : abilities;
}
