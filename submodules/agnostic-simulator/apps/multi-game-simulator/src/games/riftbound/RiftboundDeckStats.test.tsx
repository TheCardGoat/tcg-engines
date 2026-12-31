// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { tournamentDecks } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { summarizeRiftboundDeck } from "./RiftboundDeckStats";
import { RiftboundSideboard } from "./RiftboundSideboard";
afterEach(cleanup);
it("counts copies and champion, buckets expensive cards, and excludes reserves and unknown costs from the average", () => {
  const cards = {
    champ: { energy: 3, cardType: "champion unit", domains: [] },
    zero: { energy: 0, cardType: "spell", domains: [] },
    big: { energy: 10, power: 2, cardType: "gear", domains: [] },
    rune: { cardType: "basic rune", domains: ["fury"] },
  };
  const stats = summarizeRiftboundDeck(
    {
      legend: "legend",
      champion: "champ",
      main: ["zero", "big", "big", "missing"],
      sideboard: ["big"],
      runes: ["rune", "rune"],
      battlefields: [],
    },
    (id) => cards[id as keyof typeof cards],
  );
  expect(stats.curve).toEqual([1, 0, 0, 1, 0, 0, 0, 2]);
  expect(stats.types).toEqual({ Units: 1, Spells: 1, Gear: 2, Other: 1 });
  expect(stats.average).toBe(23 / 4);
  expect(stats.unknownCosts).toBe(1);
  expect(stats.requiresPower).toBe(2);
  expect(stats.runes).toEqual({ fury: 2 });
});
it("updates the chart after a transfer and restores the baseline on reset", () => {
  const deck = tournamentDecks["gorica-akali"]!;
  const before = summarizeRiftboundDeck(deck);
  const id = deck.main[0]!;
  const cost = Math.min(7, getGameplayCard(id).cost.energy);
  const label = cost === 7 ? "7 or more" : String(cost);
  render(
    <MantineProvider env="test">
      <RiftboundSideboard deck={deck} error={null} />
    </MantineProvider>,
  );
  const openStats = () => fireEvent.click(screen.getByRole("button", { name: "Stats" }));
  const closeStats = () =>
    fireEvent.click(screen.getByRole("button", { name: "Close deck statistics" }));
  const stats = () => within(screen.getByRole("region", { name: "Deck statistics" }));
  openStats();
  expect(
    stats().getByRole("listitem", {
      name: `${label} energy: ${before.curve[cost]} cards; before ${before.curve[cost]}`,
    }),
  ).toBeTruthy();
  closeStats();
  fireEvent.click(
    screen.getByRole("button", { name: `Move ${getGameplayCard(id).name} to sideboard` }),
  );
  openStats();
  expect(
    stats().getByRole("listitem", {
      name: `${label} energy: ${before.curve[cost]! - 1} cards; before ${before.curve[cost]}`,
    }),
  ).toBeTruthy();
  closeStats();
  fireEvent.click(screen.getByRole("button", { name: "Reset changes" }));
  openStats();
  expect(
    stats().getByRole("listitem", {
      name: `${label} energy: ${before.curve[cost]} cards; before ${before.curve[cost]}`,
    }),
  ).toBeTruthy();
});
