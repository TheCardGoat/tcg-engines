import { allRiftboundCards, resolveRiftboundCardText } from "@tcg/riftbound-cards";
import { parseRiftboundRulesText } from "@tcg/riftbound-cards/rules-text";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { RiftboundRulesText } from "./RiftboundRulesText";
afterEach(cleanup);
it("renders localized card badges and glyphs, with a readable image failure fallback", () => {
  const { container, rerender } = render(
    <RiftboundRulesText text="[Ação] [Assalto 3] +3 :rb_might: [Ganking]" locale="pt-BR" />,
  );
  expect(container.querySelector('[data-keyword="action"]')?.textContent).toBe("Ação");
  expect(container.querySelector('[data-keyword="assault"]')?.textContent).toBe("Assalto 3");
  expect(screen.getByText("Ganking")).toBeTruthy();
  const glyph = screen.getByRole("img", { name: "Força" });
  expect(glyph.getAttribute("src")).toContain("/might.svg");
  fireEvent.error(glyph);
  expect(screen.queryByRole("img", { name: "Força" })).toBeNull();
  expect(screen.getByText("[Força]")).toBeTruthy();
  rerender(<RiftboundRulesText text="[Action] :rb_might:" locale="en-US" />);
  expect(screen.getByText("[Might]")).toBeTruthy();
});
it("keeps unknown placeholders and markup as plain text", () => {
  const { container } = render(
    <RiftboundRulesText text={'[Unknown] :rb_unknown: <img src="bad">'} />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe('[Unknown] :rb_unknown: <img src="bad">');
});

it("omits board reminder copy while preserving parsed keywords and symbols", () => {
  const text =
    "Units here have [Ganking]. (They can move from battlefield to battlefield.)\n" +
    "Units here have +1 :rb_might:. (This includes attackers (even with [Assault 2]).)";
  const { container, rerender } = render(<RiftboundRulesText text={text} omitReminderText />);
  expect(container.textContent).toBe("Units here have Ganking.\nUnits here have +1 .");
  expect(container.querySelector('[data-keyword="ganking"]')).toBeTruthy();
  expect(screen.getByRole("img", { name: "Might" }).getAttribute("src")).toContain("/might.svg");
  expect(container.querySelector('[data-keyword="assault"]')).toBeNull();

  rerender(<RiftboundRulesText text={text} />);
  expect(container.textContent).toContain("(They can move from battlefield to battlefield.)");
  expect(container.querySelector('[data-keyword="assault"]')).toBeTruthy();
});

it("keeps rule text after reminder groups and preserves an unmatched opening parenthesis", () => {
  const { container } = render(
    <RiftboundRulesText
      text={"[Action] (Reminder.) Draw 1. (Another reminder.)\nKeep this (unfinished text."}
      omitReminderText
    />,
  );
  expect(container.textContent).toBe("Action Draw 1.\nKeep this (unfinished text.");
});

it("renders every catalog card in both languages without visible placeholders", () => {
  for (const locale of ["en-US", "pt-BR"])
    for (const card of allRiftboundCards) {
      const translated = resolveRiftboundCardText(card.canonicalId, locale, card);
      const text = [translated.rulesTextPlain, translated.effectTextPlain]
        .filter(Boolean)
        .join("\n\n");
      const parts = parseRiftboundRulesText(text, locale);
      const context = `${locale} ${card.canonicalId}`;
      const target = document.createElement("div");
      target.innerHTML = renderToStaticMarkup(<RiftboundRulesText text={text} locale={locale} />);
      expect(target.textContent, context).not.toMatch(/:rb_[^\s:]+:|\[[^\]\n]+\]/);
      expect(target.querySelectorAll("[data-keyword]").length, context).toBe(
        parts.filter((p) => p.kind === "keyword").length,
      );
      expect(
        [...target.querySelectorAll("img")].map((img) => img.alt),
        context,
      ).toEqual(parts.filter((p) => p.kind === "symbol").map((p) => p.label));
    }
}, 30000);

it.each([
  ["en-US", "20 Energy"],
  ["pt-BR", "20 Energia"],
])("renders an Energy 20 badge in %s without an image request", (locale, label) => {
  render(<RiftboundRulesText text=":rb_energy_12: + :rb_energy_20:" locale={locale} />);
  const badge = screen.getByRole("img", { name: label });
  expect(badge.textContent).toBe("20");
  expect(badge.tagName).toBe("SPAN");
  expect(badge.getAttribute("src")).toBeNull();
  expect(
    screen
      .getByRole("img", { name: locale === "pt-BR" ? "12 Energia" : "12 Energy" })
      .getAttribute("src"),
  ).toBeNull();
});
