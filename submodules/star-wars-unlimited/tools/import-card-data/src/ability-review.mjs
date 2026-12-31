// Compare individual printed lines with the active definitions. This is a
// review queue. Matching text alone does not establish correct game behavior.
export function normalizeRulesText(text) {
  return String(text ?? "")
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    .replaceAll("−", "-")
    .replaceAll("‑", "-")
    .replace(/\s+/g, " ")
    .trim();
}

function normalized(text) {
  return normalizeRulesText(text).replaceAll("’", "'").toLowerCase();
}

function keywordLine(line, keywords) {
  // A reminder may follow a standalone keyword. Retain the line for review
  // if the keyword is qualified or is followed by a second effect.
  return line
    .replace(/\)\s+(?=[a-z])/gi, "), ")
    .split(/\s*,\s*(?![^()]*\))/)
    .every((part) => {
      const keyword = part
        .replace(/\s*\([^()]*\)\s*$/, "")
        .replace(/\s+\d+$/, "")
        .trim();
      return keywords.has(keyword);
    });
}

export function abilityReview(cards) {
  const ids = new Set();
  const rows = [];
  for (const card of cards) {
    if (!card.id || ids.has(card.id))
      throw new Error("Missing or repeated SWU definition " + card.id);
    ids.add(card.id);
    const abilities = card.abilities ?? [];
    const keywords = new Set(
      abilities.filter((a) => a.kind === "keyword").map((a) => normalized(a.text ?? a.keyword)),
    );
    const structured = new Set(
      abilities
        .filter(
          (a) =>
            a.kind !== "keyword" &&
            (a.effects?.length ||
              (a.kind === "constant" && a.target && /^Attach to /i.test(a.text))),
        )
        .flatMap((a) =>
          String(a.text ?? "")
            .split(/\r?\n/)
            .map(normalized),
        ),
    );
    const unaligned = [];
    for (const field of ["text", "deployBox", "epicAction"]) {
      const lines = String(card[field] ?? "").split(/\r?\n/);
      for (const [index, value] of lines.entries()) {
        const line = normalized(value);
        if (!line || structured.has(line) || keywordLine(line, keywords)) continue;
        unaligned.push(field + "/" + (index + 1));
      }
    }
    if (!unaligned.length) continue;
    const label = !abilities.length
      ? "no-abilities"
      : !structured.size
        ? "keyword-or-empty"
        : "line-review";
    rows.push({ id: card.id, label, unaligned });
  }
  if (!ids.size) throw new Error("Empty SWU inventory");
  return { total: ids.size, rows };
}

if (import.meta.main) {
  const { allCardDefinitions } = await import("../../../packages/cards/src/cards/index.ts");
  console.log(JSON.stringify(abilityReview(allCardDefinitions)));
}
