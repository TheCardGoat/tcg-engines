import { describe, expect, it } from "vitest";
import { parseRiftboundRulesText } from "./rules-text.ts";

describe("Riftbound printed rules tokens", () => {
  it.each([
    ["en-US", "Action", "Assault 3", "Might"],
    ["pt-BR", "Ação", "Assalto 3", "Força"],
  ])("renders Cleave badges and Might in %s", (locale, action, assault, might) => {
    const parts = parseRiftboundRulesText(`[${action}]\n[${assault}] (+3 :rb_might:)`, locale);
    expect(parts).toEqual([
      { kind: "keyword", raw: `[${action}]`, keyword: "action", label: action, tone: "action" },
      { kind: "text", text: "\n" },
      { kind: "keyword", raw: `[${assault}]`, keyword: "assault", label: assault, tone: "keyword" },
      { kind: "text", text: " (+3 " },
      expect.objectContaining({
        kind: "symbol",
        symbol: "might",
        label: might,
        imageUrl: expect.stringContaining("/might.svg"),
      }),
      { kind: "text", text: ")" },
    ]);
  });
  it("retains Ganking and numbered keyword values", () => {
    expect(
      parseRiftboundRulesText("[Ganking] [Nível 16] [Reação]", "pt-br").filter(
        (p) => p.kind === "keyword",
      ),
    ).toEqual([
      expect.objectContaining({ keyword: "ganking", label: "Ganking" }),
      expect.objectContaining({ keyword: "level", label: "Nível 16" }),
      expect.objectContaining({ keyword: "reaction", tone: "reaction" }),
    ]);
  });
  it("parses adjacent cost symbols with localized accessible labels", () => {
    expect(
      parseRiftboundRulesText(
        ":rb_energy_0::rb_energy_12::rb_rune_fury::rb_rune_rainbow::rb_exhaust:",
        "pt-BR",
      ).map((p) => (p.kind === "symbol" || p.kind === "energy") && p.label),
    ).toEqual(["0 Energia", "12 Energia", "1 Poder · Fúria", "1 Poder · Universal", "Exaurir"]);
  });
  it("preserves unknown, malformed, and HTML-like text without interpretation", () => {
    const text =
      '  [Unknown] [[Action]] [Assault\n3] :rb_energy_invalid: :rb_unknown: <img onerror="bad()">\n';
    expect(parseRiftboundRulesText(text)).toEqual([{ kind: "text", text }]);
  });
  it("round-trips source whitespace and tokens", () => {
    const text = " [Action]\n\nGive [Assault 3] (+3 :rb_might:).\n[Ganking]  ";
    expect(
      parseRiftboundRulesText(text)
        .map((p) => (p.kind === "text" ? p.text : p.raw))
        .join(""),
    ).toBe(text);
    expect(parseRiftboundRulesText("")).toEqual([]);
  });
});

it.each(["0", "1", "12", "13", "20", "99", "100", "9007199254740993"])(
  "renders Energy %s without requiring another image",
  (amount) => {
    for (const locale of ["en-US", "pt-BR"]) {
      const raw = `:rb_energy_${amount}:`;
      expect(parseRiftboundRulesText(raw, locale)).toEqual([
        {
          kind: "energy",
          raw,
          amount,
          label: `${amount} ${locale === "pt-BR" ? "Energia" : "Energy"}`,
        },
      ]);
    }
  },
);
