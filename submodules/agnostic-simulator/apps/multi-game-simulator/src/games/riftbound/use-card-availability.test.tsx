import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine, runeBoard } from "@tcg/riftbound-engine";
import { useCardAvailability } from "./use-card-availability";

beforeEach(() => vi.stubGlobal("Worker", undefined));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("clears a positive cue as soon as input is locked and restores it only for the current state", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state;
  const card = state.players.p1.hand[0]!;
  const { result, rerender } = renderHook(({ disabled }) => useCardAvailability(state, disabled), {
    initialProps: { disabled: false },
  });
  await waitFor(() => expect(result.current(card)).toBe("available"));
  rerender({ disabled: true });
  expect(result.current(card)).toBe("unavailable");
  rerender({ disabled: false });
  await waitFor(() => expect(result.current(card)).toBe("available"));
});

it("never reuses a hand highlight after payment changes the position, or reveals an opponent hand cue", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298", "ogn-136-298"], board: runeBoard(2, ["body"]) },
    p2: { hand: ["ogn-136-298"] },
  });
  const initial = game.state;
  const [first, second] = initial.players.p1.hand;
  const opposing = initial.players.p2.hand[0]!;
  const { result, rerender } = renderHook(({ state }) => useCardAvailability(state, false), {
    initialProps: { state: initial },
  });
  await waitFor(() => expect(result.current(second!)).toBe("available"));
  expect(result.current(opposing)).toBeUndefined();
  for (const rune of game.ids("p1", "ogn-126-298", "board")) game.playerOne.rune(rune, "energy");
  game.playerOne.play(first!);
  game.resolveChain();
  rerender({ state: game.state });
  expect(result.current(second!)).not.toBe("available");
  await waitFor(() => expect(result.current(second!)).toBe("unavailable"));
});
