// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { hasCardKind } from "@tcg/riftbound-types";
import { tournamentDecks } from "@tcg/riftbound-engine";
import { getGameplayCard, implementedCards } from "@tcg/riftbound-cards/gameplay";
import { RiftboundSideboard } from "./RiftboundSideboard";
afterEach(cleanup);
const registered = tournamentDecks["gorica-akali"]!;
const legend = getGameplayCard(registered.legend);
const reserve = implementedCards.find(
  (card) =>
    hasCardKind(card, "unit") &&
    !card.token &&
    !card.signature &&
    !registered.main.includes(card.id) &&
    card.id !== registered.champion &&
    card.domains.every((domain) => legend.domains.includes(domain)),
);
if (!reserve) throw new Error("Missing legal sideboard fixture");
const deck = { ...registered, sideboard: [reserve.id] };
it("exchanges one main card for one sideboard card before confirming", () => {
  const onPrepare = vi.fn(() => true);
  render(
    <MantineProvider>
      <RiftboundSideboard deck={deck} onPrepare={onPrepare} error={null} />
    </MantineProvider>,
  );
  const incoming = deck.sideboard![0]!;
  const outgoing = deck.main[0]!;
  fireEvent.click(
    screen.getAllByRole("button", {
      name: `Move ${getGameplayCard(outgoing).name} to sideboard`,
    })[0]!,
  );
  // A card can appear in both sections. The last matching button is in the sideboard.
  fireEvent.click(
    screen
      .getAllByRole("button", { name: `Move ${getGameplayCard(incoming).name} to main deck` })
      .at(-1)!,
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  expect(onPrepare).toHaveBeenNthCalledWith(1, {
    type: "sideboard",
    champion: deck.champion,
    main: [...deck.main.slice(1), incoming],
    sideboard: [...deck.sideboard!.slice(1), outgoing],
  });
  expect(onPrepare).toHaveBeenNthCalledWith(2, { type: "confirmPreparation" });
});
it("does not confirm preparation if deck validation fails", () => {
  const onPrepare = vi.fn(() => false);
  render(
    <MantineProvider>
      <RiftboundSideboard deck={deck} onPrepare={onPrepare} error={null} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  expect(onPrepare).toHaveBeenCalledTimes(1);
});

it("allows an incoming card first, explains the invalid count, and resets", () => {
  const onPrepare = vi.fn(() => true);
  render(
    <MantineProvider>
      <RiftboundSideboard deck={deck} onPrepare={onPrepare} error={null} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: `Move ${reserve.name} to main deck` }));
  expect(screen.getByText("Deck incomplete")).toBeTruthy();
  expect(screen.getByText("Move 1 card to the sideboard to finish.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Confirm deck" }).hasAttribute("disabled")).toBe(true);
  expect(onPrepare).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Reset changes" }));
  expect(screen.getByText("Deck ready")).toBeTruthy();
  expect(screen.getByRole("button", { name: `Move ${reserve.name} to main deck` })).toBeTruthy();
});
it("locks an expired deadline without submitting an invalid or invented selection", () => {
  const onPrepare = vi.fn(() => true);
  render(
    <MantineProvider>
      <RiftboundSideboard
        deck={deck}
        deadlineAt={Date.now() - 1000}
        onPrepare={onPrepare}
        error={null}
      />
    </MantineProvider>,
  );
  expect(screen.getByText("0:00")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Confirm deck" }).hasAttribute("disabled")).toBe(true);
  expect(
    screen
      .getByRole("button", { name: `Move ${reserve.name} to main deck` })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(onPrepare).not.toHaveBeenCalled();
});

it("counts down from the supplied server time without resetting on edits", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-11-04T12:00:00Z"));
    const onPrepare = vi.fn(() => true);
    render(
      <MantineProvider>
        <RiftboundSideboard
          deck={deck}
          serverTime={100000}
          deadlineAt={160000}
          onPrepare={onPrepare}
          error={null}
        />
      </MantineProvider>,
    );
    expect(screen.getByText("1:00")).toBeTruthy();
    void act(() => vi.advanceTimersByTime(10000));
    fireEvent.click(screen.getByRole("button", { name: `Move ${reserve.name} to main deck` }));
    expect(screen.getByText("0:50")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset changes" }));
    expect(screen.getByText("0:50")).toBeTruthy();
    void act(() => vi.advanceTimersByTime(50000));
    expect(screen.getByText("Preparation time expired")).toBeTruthy();
    expect(onPrepare).not.toHaveBeenCalled();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
});
it("changes the champion by returning the old champion to the source pile", () => {
  const alternate = implementedCards.find(
    (card) =>
      card.id !== deck.champion &&
      card.champion &&
      card.tags.some((tag) => legend.tags.includes(tag)) &&
      card.domains.every((domain) => legend.domains.includes(domain)) &&
      !deck.main.includes(card.id),
  );
  if (!alternate) throw new Error("Missing alternate champion fixture");
  const onPrepare = vi.fn(() => true);
  const withChampion = { ...deck, sideboard: [alternate.id] };
  render(
    <MantineProvider>
      <RiftboundSideboard deck={withChampion} onPrepare={onPrepare} error={null} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Change champion" }));
  fireEvent.change(screen.getByLabelText("Choose champion"), { target: { value: alternate.id } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  expect(onPrepare).toHaveBeenNthCalledWith(1, {
    type: "sideboard",
    champion: alternate.id,
    main: deck.main,
    sideboard: [deck.champion],
  });
});
