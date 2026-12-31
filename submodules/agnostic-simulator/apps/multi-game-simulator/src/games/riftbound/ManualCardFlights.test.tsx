import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { useManualCardFlights, type AutomatedFlightHints } from "./ManualCardFlights";

const preferences = vi.hoisted(() => ({ animationSpeed: "normal", reducedMotion: false }));
vi.mock("../../simulator/settings/SimulatorSettingsProvider", () => ({
  useSimulatorSettings: () => ({ settings: preferences }),
}));
vi.mock("@mantine/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mantine/hooks")>()),
  useReducedMotion: () => preferences.reducedMotion,
}));
let anchor: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  preferences.animationSpeed = "normal";
  preferences.reducedMotion = false;
  anchor = document.createElement("div");
  anchor.dataset.riftboundCard = "unit";
  document.body.append(anchor);
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 200, 85, 118));
});
afterEach(() => {
  cleanup();
  anchor.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const input: RiftboundClientMatchActionInputV1 = {
  type: "move_card",
  cardId: "unit",
  zone: "base",
};
function fixture() {
  const initial = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { unit: "unit" }, owners: { p1: ["unit"], p2: [] } },
    { unit: { name: "Unit", cardType: "Unit", domains: [] } },
  );
  return reduceRiftboundClientMatchStateV1(initial, {
    type: "move_card",
    cardId: "unit",
    zone: "hand",
    actorId: "p1",
    actionId: "seed",
    at: 0,
  });
}
function Harness({
  state,
  hints,
}: {
  state: RiftboundClientMatchStateV1;
  hints?: AutomatedFlightHints;
}) {
  const flights = useManualCardFlights(state, false, "p1");
  return (
    <MantineProvider>
      <button onClick={() => flights.capture(input, !!hints, hints)}>Prepare source</button>
      <output data-testid="masked">{flights.masked.size}</output>
      {flights.layer}
    </MantineProvider>
  );
}
it.each(["animation off", "reduced motion"])(
  "%s commits state without a ghost or destination mask",
  (mode) => {
    preferences.animationSpeed = mode === "animation off" ? "off" : "normal";
    preferences.reducedMotion = mode === "reduced motion";
    const before = fixture(),
      after = reduceRiftboundClientMatchStateV1(before, {
        ...input,
        actorId: "p1",
        actionId: "play",
        at: 1,
      });
    const { rerender } = render(<Harness state={before} />);
    fireEvent.click(screen.getByText("Prepare source"));
    rerender(<Harness state={after} />);
    expect(after.cards.unit?.zone).toBe("base");
    expect(screen.getByTestId("masked").textContent).toBe("0");
    expect(document.querySelector(".riftbound-card-flight")).toBeNull();
  },
);
it("normal motion renders a measured ghost, and enabling reduced motion releases it and its destination mask", async () => {
  const before = fixture(),
    after = reduceRiftboundClientMatchStateV1(before, {
      ...input,
      actorId: "p1",
      actionId: "play",
      at: 1,
    });
  const { rerender } = render(<Harness state={before} />);
  fireEvent.click(screen.getByText("Prepare source"));
  rerender(<Harness state={after} />);
  expect(screen.getByTestId("masked").textContent).toBe("1");
  await waitFor(() => expect(document.querySelector(".riftbound-card-flight")).not.toBeNull());
  preferences.reducedMotion = true;
  rerender(<Harness state={after} />);
  expect(screen.getByTestId("masked").textContent).toBe("0");
  expect(document.querySelector(".riftbound-card-flight")).toBeNull();
});

it("an opponent's native play flies from the anonymous hand card, not the deck", async () => {
  const { createBotMatch, advanceBotMatch } = await import("./bot-match");
  const { decideRiftboundBot } = await import("./practice");
  const { botPresentationBoard } = await import("./bot-presentation");
  let match = createBotMatch(17);
  while (match.session.revision < 10)
    match = advanceBotMatch(match, decideRiftboundBot(match.session.state), match.session.revision);
  const before = botPresentationBoard(match, match.cursor, "p1");
  const action = decideRiftboundBot(match.session.state);
  expect(action.type).toBe("play");
  match = advanceBotMatch(match, action, match.session.revision);
  const after = botPresentationBoard(match, match.cursor, "p1");
  const revealed = Object.values(after.cards).find(
    (card) => card.ownerId === "p2" && card.zone === "base",
  )!;
  const hiddenSource = before.zoneOrder["p2:hand"]!.at(-1)!;
  anchor.dataset.riftboundCard = hiddenSource;
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 20, 85, 118));
  const { rerender } = render(<Harness state={before} />);
  fireEvent.click(screen.getByText("Prepare source"));
  const destination = document.createElement("div");
  destination.dataset.riftboundCard = revealed.id;
  vi.spyOn(destination, "getBoundingClientRect").mockReturnValue(new DOMRect(400, 500, 85, 118));
  document.body.append(destination);
  try {
    rerender(<Harness state={after} />);
    await waitFor(() =>
      expect(document.querySelector(`[data-card-flight="${revealed.id}"]`)).not.toBeNull(),
    );
    const flight = document.querySelector<HTMLElement>(`[data-card-flight="${revealed.id}"]`)!;
    expect(flight).not.toBeNull();
    expect(flight.style.transform).toContain("20px");
    expect(flight.style.transform).not.toContain("500px");
  } finally {
    destination.remove();
  }
});

it("animates both cards when a native mulligan replaces a card without changing hand size", async () => {
  const { createBotMatch, advanceBotMatch } = await import("./bot-match");
  const { botPresentationBoard, botFlightHints } = await import("./bot-presentation");
  let match = createBotMatch(17);
  const returned = match.session.state.players.p1.hand[0]!;
  const before = botPresentationBoard(match, 0, "p1");
  match = advanceBotMatch(match, { type: "mulligan", cards: [returned] }, 0);
  const hints = botFlightHints(match, "p1")!;
  anchor.dataset.riftboundCard = returned;
  anchor.dataset.openingSelected = "true";
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 200, 216, 302));
  const hand = document.createElement("div");
  hand.dataset.riftboundHand = "p1";
  document.body.append(hand);
  hand.append(anchor);
  const raisedFace = document.createElement("div");
  raisedFace.className = "riftbound-hand-face";
  vi.spyOn(raisedFace, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 184, 216, 302));
  anchor.append(raisedFace);
  const deck = document.createElement("div");
  deck.dataset.riftboundPile = "p1:deck";
  vi.spyOn(deck, "getBoundingClientRect").mockReturnValue(new DOMRect(500, 50, 85, 118));
  const arrival = document.createElement("div");
  arrival.dataset.riftboundCard = hints.arrivals[0];
  // Motion's newly mounted destination is still below its final slot.
  vi.spyOn(arrival, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 218, 216, 302));
  document.body.append(deck);
  try {
    const { rerender } = render(<Harness state={before} hints={hints} />);
    fireEvent.click(screen.getByText("Prepare source"));
    anchor.remove();
    hand.append(arrival);
    rerender(<Harness state={botPresentationBoard(match, 1, "p1")} hints={hints} />);
    await waitFor(() => expect(document.querySelectorAll("[data-card-flight]")).toHaveLength(2));
    const incoming = document.querySelector<HTMLElement>(
      `[data-card-flight="${hints.arrivals[0]}"]`,
    )!;
    expect(incoming.dataset.flightTargetY).toBe("200");
    expect(parseFloat(incoming.style.height)).toBe(302);
    expect(parseFloat(incoming.style.width)).toBeGreaterThan(215);
    const outgoing = document.querySelector<HTMLElement>(`[data-card-flight="${returned}"]`)!;
    expect(Number(incoming.dataset.flightDelay)).toBeGreaterThan(0.68);
    expect(Number(outgoing.dataset.flightDelay)).toBe(0);
    expect(outgoing.style.transform).toContain("184px");
    expect(outgoing.style.transform).not.toContain("200px");
  } finally {
    deck.remove();
    arrival.remove();
    hand.remove();
  }
});

it("leaves a newly arriving Baron to the mesh entrance without a duplicate HTML flight", async () => {
  const { RiftboundTestEngine } = await import("@tcg/riftbound-engine");
  const { projectRiftboundPractice } = await import("./practice-projection");
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["unl-147-219"],
      board: Array.from({ length: 18 }, () => ({ cardId: "ogn-166-298" })),
    },
  });
  game.playerOne.energy(10).power("ogn-166-298", 3);
  const before = projectRiftboundPractice(game.state);
  game.playerOne.play("unl-147-219");
  game.settle({ triggerOrder: "listed" });
  const after = projectRiftboundPractice(game.state);
  const baron = game.id("p1", "unl-147-219", "board");
  expect(before.cards[baron]?.zone).toBe("hand");
  expect(after.cards[baron]?.zone).toBe("battlefieldThree");
  const hints = { departures: [], arrivals: [baron] };
  const { rerender } = render(<Harness state={before} hints={hints} />);
  fireEvent.click(screen.getByText("Prepare source"));
  rerender(<Harness state={after} hints={hints} />);
  expect(screen.getByTestId("masked").textContent).toBe("0");
  expect(document.querySelector(".riftbound-card-flight")).toBeNull();
});

it("settles automated instant transfers and cancels obsolete ghosts", async () => {
  const before = fixture();
  const after = reduceRiftboundClientMatchStateV1(before, {
    ...input,
    actorId: "p1",
    actionId: "play",
    at: 1,
  });
  const controller = new AbortController();
  const onReady = vi.fn();
  const hints = { departures: [], arrivals: [], signal: controller.signal, onReady };
  preferences.animationSpeed = "off";
  const instant = render(<Harness state={before} hints={hints} />);
  fireEvent.click(screen.getByText("Prepare source"));
  instant.rerender(<Harness state={after} hints={hints} />);
  expect(onReady).toHaveBeenCalledExactlyOnceWith([]);
  instant.unmount();
  preferences.animationSpeed = "normal";
  const animated = render(<Harness state={before} hints={hints} />);
  fireEvent.click(screen.getByText("Prepare source"));
  animated.rerender(<Harness state={after} hints={hints} />);
  await waitFor(() => expect(document.querySelector(".riftbound-card-flight")).not.toBeNull());
  act(() => controller.abort());
  expect(document.querySelector(".riftbound-card-flight")).toBeNull();
  expect(screen.getByTestId("masked").textContent).toBe("0");
});

it("uses the normal back for anonymous automated opponent draws", async () => {
  const before = fixture();
  before.cards.unit = {
    ...before.cards.unit!,
    cardId: "",
    ownerId: "p2",
    zone: "deck",
    face: "down",
  };
  const after = structuredClone(before);
  after.cards.unit = { ...after.cards.unit!, zone: "hand" };
  const { rerender } = render(<Harness state={before} />);
  fireEvent.click(screen.getByText("Prepare source"));
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(300, 20, 85, 118));
  rerender(<Harness state={after} />);
  await waitFor(() => expect(document.querySelector(".riftbound-card-flight")).not.toBeNull());
  await waitFor(() =>
    expect(document.querySelector(".riftbound-card-flight-front img")).not.toBeNull(),
  );
  const front = document.querySelector(".riftbound-card-flight-front")!;
  const { RIFTBOUND_MAIN_DECK_BACK } = await import("./card-backs");
  expect(front.querySelector("img")?.getAttribute("src")).toContain(RIFTBOUND_MAIN_DECK_BACK);
  expect(front.textContent).not.toContain("Riftbound");
});
