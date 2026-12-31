import { expect, it } from "vitest";
import { allRiftboundCards } from "./index.ts";
import { resolveRiftboundCardText } from "./localization.ts";
import { parseRiftboundRulesText } from "./rules-text.ts";

it.each(["en-US", "pt-BR"])(
  "recognizes every placeholder in the complete %s catalog and its printings",
  (locale) => {
    expect(allRiftboundCards.length).toBeGreaterThan(1400);
    for (const card of allRiftboundCards) {
      for (const id of new Set([card.canonicalId, ...card.printings.map((p) => p.id)])) {
        const text = resolveRiftboundCardText(id, locale, card);
        for (const field of ["rulesTextPlain", "effectTextPlain"] as const) {
          const source = text[field] ?? "";
          const parts = parseRiftboundRulesText(source, locale);
          const context = `${locale} ${id} ${field}`;
          expect(parts.map((p) => (p.kind === "text" ? p.text : p.raw)).join(""), context).toBe(
            source,
          );
          expect(
            parts
              .filter((p) => p.kind === "text")
              .map((p) => p.text)
              .join(""),
            context,
          ).not.toMatch(/:rb_[^\s:]+:|\[[^\]\n]+\]/);
          for (const part of parts)
            if (part.kind === "symbol") {
              expect(part.label, context).not.toContain(":rb_");
              expect(part.imageUrl, context).toMatch(
                /^https:\/\/cdn\.tcg\.online\/public\/riftbound\/icons\/v1\/[a-z0-9_]+\.svg$/,
              );
            }
        }
      }
    }
  },
);

it("renders resource badges and source layout markers without leaking placeholders", () => {
  const parts = parseRiftboundRulesText(
    "[Level 6][>] [>>][Reaction][>] :rb_exhaust:: [Add] :rb_energy_1: [NO TEXT]",
  );
  expect(parts.filter((p) => p.kind === "keyword")).toEqual([
    expect.objectContaining({ keyword: "level", chevron: true }),
    expect.objectContaining({ keyword: "reaction", chevron: true }),
    expect.objectContaining({ keyword: "add", label: "Add" }),
  ]);
  expect(parts.filter((p) => p.kind === "control").map((p) => p.control)).toEqual([
    "badge-end",
    "ability-group",
    "badge-end",
    "no-text",
  ]);
});

it.each([
  ["rad-179-167", "buff"],
  ["sfd-247-221", "equip"],
])("preserves the restored Portuguese %s keyword", (id, keyword) => {
  const card = allRiftboundCards.find((c) => c.canonicalId === id)!;
  const translated = resolveRiftboundCardText(id, "pt-BR", card);
  expect(parseRiftboundRulesText(translated.rulesTextPlain ?? "", "pt-BR")).toContainEqual(
    expect.objectContaining({ kind: "keyword", keyword }),
  );
});
