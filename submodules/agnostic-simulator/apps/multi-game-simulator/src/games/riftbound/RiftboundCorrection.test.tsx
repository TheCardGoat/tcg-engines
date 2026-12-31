import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundCorrectionPanel, type RiftboundCorrectionSession } from "./RiftboundCorrection";
import { createAutomatedSession } from "./automated-session";
import { projectRiftboundPractice } from "./practice-projection";

afterEach(cleanup);
it("submits only explicit corrections and exposes no concealed opponent hand choices", () => {
  const execute = vi.fn(() => true);
  const session: RiftboundCorrectionSession = {
    enabled: true,
    disabled: false,
    canRequest: true,
    request: vi.fn(),
    exit: vi.fn(),
    execute,
  };
  const state = projectRiftboundPractice(createAutomatedSession("human-vs-bot", 17).state);
  render(
    <MantineProvider env="test">
      <RiftboundCorrectionPanel state={state} session={session} viewerId="p1" />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Other corrections" }));
  fireEvent.change(screen.getByLabelText("Score"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply correction" }));
  expect(execute).toHaveBeenCalledWith({ kind: "score", player: "p1", value: 3 });
  fireEvent.change(screen.getByLabelText("Correction"), { target: { value: "card" } });
  const picker = screen.getByLabelText("Card");
  const values = Array.from(picker.querySelectorAll("option"))
    .map((option) => option.value)
    .filter(Boolean);
  expect(values).toHaveLength(0);
  fireEvent.change(screen.getByLabelText("Correction"), { target: { value: "move" } });
  const knownValues = Array.from(screen.getByLabelText("Card").querySelectorAll("option"))
    .map((option) => option.value)
    .filter(Boolean);
  for (const id of knownValues) {
    expect(state.cards[id].cardId).not.toBe("hidden");
    expect(["deck", "runeDeck"]).not.toContain(state.cards[id].zone);
    if (state.cards[id].zone === "hand") expect(state.cards[id].ownerId).toBe("p1");
  }
  expect(screen.getByRole("button", { name: "Apply correction" }).hasAttribute("disabled")).toBe(
    true,
  );
});

it("offers only gear and friendly unit hosts, and limits hidden-card destinations", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "token:bomb" }] },
    p2: { board: [{ cardId: "ogn-219-298" }] },
  });
  const unit = game.id("p1", "ogn-219-298", "board"),
    gear = game.id("p1", "token:bomb", "board");
  const execute = vi.fn(() => true);
  const session: RiftboundCorrectionSession = {
    enabled: true,
    disabled: false,
    canRequest: true,
    request: vi.fn(),
    exit: vi.fn(),
    execute,
  };
  render(
    <MantineProvider env="test">
      <RiftboundCorrectionPanel
        state={projectRiftboundPractice(game.state)}
        session={session}
        viewerId="p1"
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Other corrections" }));
  fireEvent.change(screen.getByLabelText("Correction"), { target: { value: "attach" } });
  const choices = (label: string) =>
    Array.from(screen.getByLabelText(label).querySelectorAll("option"))
      .map((o) => o.value)
      .filter(Boolean);
  expect(choices("Card")).toEqual([gear]);
  fireEvent.change(screen.getByLabelText("Card"), { target: { value: gear } });
  expect(choices("Host unit")).toEqual([unit]);
  fireEvent.change(screen.getByLabelText("Host unit"), { target: { value: unit } });
  fireEvent.click(screen.getByRole("button", { name: "Apply correction" }));
  expect(execute).toHaveBeenCalledWith({ kind: "attach", card: gear, host: unit });
  fireEvent.change(screen.getByLabelText("Correction"), { target: { value: "face" } });
  expect(choices("Destination")).toEqual(["battlefield:0", "battlefield:1"]);
});

it("shows approval controls before editing and blocks repeat edits while a command is pending", () => {
  const state = projectRiftboundPractice(createAutomatedSession("human-vs-bot", 17).state),
    accept = vi.fn(),
    decline = vi.fn();
  const session: RiftboundCorrectionSession = {
    enabled: false,
    disabled: false,
    canRequest: true,
    incoming: true,
    proposal: {
      actionType: "enable_manual_mode",
      senderPlayerId: "opponent",
      deadline: Date.now() + 60000,
    },
    request: vi.fn(),
    exit: vi.fn(),
    accept,
    decline,
    execute: vi.fn(() => true),
  };
  const view = render(
    <MantineProvider env="test">
      <RiftboundCorrectionPanel state={state} session={session} viewerId="p1" />
    </MantineProvider>,
  );
  expect(screen.queryByLabelText("Correction")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Accept correction" }));
  expect(accept).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
  expect(decline).toHaveBeenCalledOnce();
  view.rerender(
    <MantineProvider env="test">
      <RiftboundCorrectionPanel
        state={state}
        session={{ ...session, enabled: true, disabled: true, pending: true }}
        viewerId="p1"
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Other corrections" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply correction" }));
  expect(session.execute).not.toHaveBeenCalled();
});

it("keeps the board clear until other corrections are requested", () => {
  const state = projectRiftboundPractice(createAutomatedSession("human-vs-bot", 17).state);
  const session: RiftboundCorrectionSession = {
    enabled: true,
    disabled: false,
    canRequest: true,
    request: vi.fn(),
    exit: vi.fn(),
    execute: vi.fn(() => true),
  };
  render(
    <MantineProvider env="test">
      <RiftboundCorrectionPanel state={state} viewerId="p1" session={session} />
    </MantineProvider>,
  );
  expect(screen.queryByLabelText("Correction")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Other corrections" }));
  expect(screen.getByLabelText("Correction")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Hide correction form" }));
  expect(screen.queryByLabelText("Correction")).toBeNull();
  expect(screen.getByRole("button", { name: "Exit correction" })).toBeTruthy();
});
