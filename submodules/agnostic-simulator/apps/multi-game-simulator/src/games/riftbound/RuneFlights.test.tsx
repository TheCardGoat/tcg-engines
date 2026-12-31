import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { projectRiftboundPractice } from "./practice-projection";
import { RuneTransferContacts, type TransferContacts } from "./transfer-contacts";
import { useRuneFlights } from "./RuneFlights";

afterEach(cleanup);

it.each([0, 400])(
  "settles an automated rune request without a new activity marker (duration %s)",
  (duration) => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-007-298" }] } });
    const id = game.id("p1", "ogn-007-298", "board");
    const before = projectRiftboundPractice(game.state, "p1");
    game.playerOne.act({ type: "rune", card: id, mode: "power" });
    const after = { ...projectRiftboundPractice(game.state, "p1"), activity: before.activity };
    const node = document.createElement("div");
    const nodes = { current: new Map([[id, node]]) };
    const deck = { current: document.createElement("button") };
    const contacts = { onReady: vi.fn(), onLand: vi.fn() };
    function Flights({ state }: { state: RiftboundClientMatchStateV1 }) {
      useRuneFlights(state, "p1", duration, false, deck, nodes);
      return null;
    }
    const view = (state: RiftboundClientMatchStateV1, request?: TransferContacts) => (
      <RuneTransferContacts.Provider value={request ? { p1: request } : undefined}>
        <Flights state={state} />
      </RuneTransferContacts.Provider>
    );
    const rendered = render(view(before));
    rendered.rerender(view(after, contacts));
    expect(contacts.onReady).toHaveBeenCalledExactlyOnceWith(duration ? [id] : []);
    // A rerender of the same request must not release an in-flight rune early.
    rendered.rerender(view(after, contacts));
    expect(contacts.onReady).toHaveBeenCalledTimes(1);
    const next = { onReady: vi.fn(), onLand: vi.fn() };
    rendered.rerender(view(after, next));
    expect(next.onReady).toHaveBeenCalledExactlyOnceWith([]);
  },
);
