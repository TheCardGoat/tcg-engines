import { RuneTransferContacts } from "./transfer-contacts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MantineProvider } from "@mantine/core";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { RiftboundRuneArea } from "./RiftboundRuneArea";
const { playCue, inspect, dispatch, preferences } = vi.hoisted(() => ({
  playCue: vi.fn(),
  inspect: vi.fn(),
  dispatch: vi.fn(),
  preferences: { animationSpeed: "normal", reducedMotion: false },
}));
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue }) }));
vi.mock("../../simulator/settings/SimulatorSettingsProvider", () => ({
  useSimulatorSettings: () => ({ settings: preferences }),
}));
vi.mock("@mantine/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mantine/hooks")>()),
  useReducedMotion: () => preferences.reducedMotion,
}));
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  preferences.animationSpeed = "normal";
  preferences.reducedMotion = false;
  window.matchMedia ??= vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
function fixture() {
  return createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { a: "rune", b: "rune" }, owners: { p1: ["a", "b"], p2: [] } },
    { rune: { name: "Body Rune", cardType: "Rune", domains: ["Body"] } },
  );
}
const channel = (state: RiftboundClientMatchStateV1) =>
  reduceRiftboundClientMatchStateV1(state, {
    type: "channel_runes",
    count: 1,
    actorId: "p1",
    actionId: "channel",
    at: 1,
  });
function view(state: RiftboundClientMatchStateV1, readOnly = false) {
  return (
    <MantineProvider>
      <RiftboundRuneArea
        state={state}
        player="p1"
        local
        disabled={readOnly}
        readOnly={readOnly}
        selected={null}
        onSelect={() => {}}
        onInspect={inspect}
        dispatch={dispatch}
      />
    </MantineProvider>
  );
}
it("produces a measured flight and one sound only for a new confirmed action", () => {
  const initial = fixture();
  const { rerender } = render(view(initial));
  expect(playCue).not.toHaveBeenCalled();
  expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(0);
  const next = channel(initial);
  rerender(view(next));
  expect(playCue).toHaveBeenCalledExactlyOnceWith("card.reveal");
  expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(1);
  rerender(view(next));
  expect(playCue).toHaveBeenCalledTimes(1);
  rerender(view(next, true));
  expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(0);
});
it("keeps read-only replay silent, disables mutations, and permits keyboard inspection", () => {
  const initial = fixture();
  const { rerender } = render(view(initial, true));
  rerender(view(channel(initial), true));
  expect(playCue).not.toHaveBeenCalled();
  expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(0);
  expect(
    screen
      .getByRole("button", { name: "Your rune deck, 1 runes, channel options" })
      .hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.keyDown(screen.getByRole("button", { name: "Your Body Rune 1, ready" }), {
    key: "Enter",
  });
  expect(inspect).toHaveBeenCalledWith("b");
  expect(dispatch).not.toHaveBeenCalled();
});

it.each(["animation off", "reduced motion"])(
  "respects %s without suppressing action feedback",
  (mode) => {
    preferences.animationSpeed = mode === "animation off" ? "off" : "normal";
    preferences.reducedMotion = mode === "reduced motion";
    const initial = fixture();
    const { rerender } = render(view(initial));
    rerender(view(channel(initial)));
    expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Your Body Rune 1, ready" })).toBeTruthy();
    expect(playCue).toHaveBeenCalledExactlyOnceWith("card.reveal");
  },
);

it("does not expose a concealed rune's name, basic abilities or inspection", async () => {
  const hidden = reduceRiftboundClientMatchStateV1(channel(fixture()), {
    type: "set_face",
    cardId: "b",
    face: "down",
    actorId: "p1",
    actionId: "hide",
    at: 2,
  });
  render(view(hidden));
  fireEvent.keyDown(screen.getByRole("button", { name: "Your Hidden rune 1, ready" }), {
    key: "Enter",
  });
  const inspectButton = await screen.findByRole("button", { name: "Inspect rune" });
  expect(screen.queryByRole("button", { name: /\+1 Energy/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /\+1 Body Power/ })).toBeNull();
  expect(inspectButton.hasAttribute("disabled")).toBe(true);
  expect(inspect).not.toHaveBeenCalled();
  expect(dispatch).not.toHaveBeenCalled();
});

it("reports measured rune contacts and completes a flight when animation is switched off", () => {
  const initial = fixture();
  const next = channel(initial);
  const contacts = { onReady: vi.fn(), onLand: vi.fn() };
  const renderView = (state: RiftboundClientMatchStateV1) => (
    <RuneTransferContacts.Provider value={{ p1: contacts }}>
      {view(state)}
    </RuneTransferContacts.Provider>
  );
  const { rerender } = render(renderView(initial));
  expect(contacts.onReady).toHaveBeenCalledExactlyOnceWith([]);
  contacts.onReady.mockClear();
  rerender(renderView(next));
  expect(contacts.onReady).toHaveBeenCalledExactlyOnceWith(["b"]);
  expect(contacts.onLand).not.toHaveBeenCalled();
  preferences.animationSpeed = "off";
  rerender(renderView(next));
  expect(contacts.onLand).toHaveBeenCalledExactlyOnceWith("b");
  expect(document.querySelectorAll(".riftbound-rune-flight")).toHaveLength(0);
  rerender(renderView(next));
  expect(contacts.onLand).toHaveBeenCalledTimes(1);
});
it("settles instant rune outcomes without a flight and keeps repeated renders silent", () => {
  preferences.animationSpeed = "off";
  const contacts = { onReady: vi.fn(), onLand: vi.fn() };
  const renderView = (state: RiftboundClientMatchStateV1) => (
    <RuneTransferContacts.Provider value={{ p1: contacts }}>
      {view(state)}
    </RuneTransferContacts.Provider>
  );
  const initial = fixture();
  const next = channel(initial);
  const { rerender } = render(renderView(initial));
  expect(contacts.onReady).toHaveBeenCalledExactlyOnceWith([]);
  contacts.onReady.mockClear();
  rerender(renderView(next));
  rerender(renderView(next));
  expect(contacts.onReady).toHaveBeenCalledExactlyOnceWith([]);
  expect(contacts.onLand).not.toHaveBeenCalled();
});

it.each([12, 24])("keeps all %i runes accessible in the standard or overflow bank", (count) => {
  const ids = Array.from({ length: count }, (_, i) => `rune-${i}`);
  let state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    {
      cardInstances: Object.fromEntries(ids.map((id) => [id, "rune"])),
      owners: { p1: ids, p2: [] },
    },
    { rune: { name: "Body Rune", cardType: "Rune", domains: ["Body"] } },
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "channel_runes",
    count,
    actorId: "p1",
    actionId: "all-runes",
    at: 1,
  });
  render(view(state, true));
  const area = screen.getByRole("region", { name: "Your rune area" });
  expect(area.getAttribute("data-rune-layout")).toBe(count === 12 ? "standard" : "overflow");
  expect(area.querySelectorAll(".riftbound-rune-anchor")).toHaveLength(count);
  expect(
    area
      .querySelector<HTMLElement>(".riftbound-rune-bank")
      ?.style.getPropertyValue("--rune-columns"),
  ).toBe(String(count / 2));
});
