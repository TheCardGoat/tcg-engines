import { isDeepStrictEqual } from "node:util";

// Preserve repeats and signs, including each symbol in a resource cost.
function values(text) {
  return (
    text
      .toLowerCase()
      .replaceAll("−", "-")
      .match(/(?<!\w)[+-]?\d+|\{[a-z]{1,5}\}/g) ?? []
  ).join(" ");
}

function words(text) {
  return text.toLowerCase().replace(/\{[a-z]{1,5}\}|[^a-z]/g, "");
}

// The registry already contains localized ability text and per-card IDs.
// Neither indicates a difference in the underlying effect.
function rules(value, card) {
  if (typeof value === "string")
    return value.replaceAll(card.canonicalId, "<id>").replaceAll(card.slug, "<slug>");
  if (Array.isArray(value)) return value.map((entry) => rules(entry, card));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== "text" && key !== "displayName")
      .map(([key, entry]) => [key, rules(entry, card)]),
  );
}

// An event-object filter compares a literal printed name. "This" on a
// granted trigger refers to the receiving source, never to a card name.
function hasLiteralSelfTrigger(value) {
  if (!value || typeof value !== "object") return false;
  if (value.kind === "event-object" && value.filter?.name === "This") return true;
  return Object.values(value).some(hasLiteralSelfTrigger);
}

// The Attack subtype limits a card filter to attack cards. "Your next
// attack" also includes a weapon or ally attack (CR 1.4.3a and 1.8.10).
function usesOnlyAttackSubtype(value) {
  if (!value || typeof value !== "object") return false;
  const filter = value.appliesTo?.next;
  if (
    filter?.typeBox?.subtypes?.length === 1 &&
    filter.typeBox.subtypes[0] === "Attack" &&
    Object.keys(filter.typeBox).length === 1 &&
    Object.keys(filter).length === 1
  )
    return true;
  return Object.values(value).some(usesOnlyAttackSubtype);
}

// These diagnostics identify likely mistakes for review. Only public-action
// tests establish actual outcomes such as a trigger threshold or a paid cost.
export function auditPrintedValues(cards, modules, runtime, i18n) {
  const issues = [];
  let checkedCards = 0;
  let comparedPairs = 0;
  const families = new Map();
  for (const card of cards) {
    const { canonicalId, slug, functionalTextPlain: printed } = card;
    if (hasLiteralSelfTrigger(runtime.get(canonicalId)?.base?.abilities)) {
      issues.push({
        code: "literal-self-trigger",
        module: modules.get(canonicalId),
        canonicalId,
        slug,
      });
    }
    if (!printed) continue;
    // A destroy event without an object condition also fires for a different
    // permanent or attack. Limit the diagnostic to printed self triggers.
    if (
      /\bwhen(?:ever)? this is destroyed\b/i.test(printed) &&
      runtime.get(canonicalId)?.base?.abilities?.some((ability) => {
        const event = ability.trigger?.event;
        return event?.name === "destroy" && event.observes?.kind === "none";
      })
    ) {
      issues.push({
        code: "unscoped-self-destroy",
        module: modules.get(canonicalId),
        canonicalId,
        slug,
      });
    }
    if (
      // Events use a multiplayer deck and have no supported attack flow in 1v1.
      !card.types?.includes("Event") &&
      /\b(?:(?:your|the|this card's) (?:first|second|next) (?:\d+ )?attacks? (?:this|each|gets?)|their first attack during their next turn|your attacks this turn get|attacks get [+-]\d+\{p\} this combat chain)\b/i.test(
        printed,
      ) &&
      !/\bnext attack action card\b/i.test(printed) &&
      usesOnlyAttackSubtype(runtime.get(canonicalId)?.base?.abilities)
    ) {
      issues.push({
        code: "attack-excludes-proxies",
        module: modules.get(canonicalId),
        canonicalId,
        slug,
      });
    }
    const english = i18n.get(canonicalId)?.locales.en?.text;
    if (!english) {
      issues.push({ code: "missing-english-text", canonicalId, slug });
      continue;
    }
    const row = {
      card,
      printed: values(printed),
      english: values(english),
      sameWords: words(printed) === words(english),
    };
    checkedCards++;
    const key = modules.get(canonicalId);
    if (!key) continue;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(row);
  }
  for (const [module, rows] of families) {
    const pitches = rows.filter(({ card }) => /-(red|yellow|blue)$/.test(card.slug));
    const varies = new Set(pitches.map(({ printed }) => printed)).size > 1;
    for (const { card, printed, english, sameWords } of rows) {
      if (printed !== english && (sameWords || varies)) {
        issues.push({
          code: "printed-value-mismatch",
          module,
          canonicalId: card.canonicalId,
          slug: card.slug,
          printed,
          english,
        });
      }
    }
    if (!varies) continue;
    const seen = [];
    for (const { card, printed } of pitches) {
      const base = runtime.get(card.canonicalId)?.base;
      if (!base) continue; // Missing cards are already reported by the export audit.
      const current = rules({ abilities: base.abilities, keywords: base.keywords }, card);
      for (const other of seen) {
        if (other.printed === printed) continue;
        comparedPairs++;
        if (isDeepStrictEqual(other.rules, current)) {
          issues.push({
            code: "identical-pitch-effects",
            module,
            slug: card.slug,
            other: other.slug,
            printed,
            otherPrinted: other.printed,
          });
        }
      }
      seen.push({ slug: card.slug, printed, rules: current });
    }
  }
  return { issues, checkedCards, comparedPairs };
}
