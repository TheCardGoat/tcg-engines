import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { captureActionFeedback } from "./AutomatedActionFeedback";

beforeEach(() => vi.stubGlobal("CSS", { escape: (value: string) => value }));

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("anchors public buffs, retaining repeated events without showing private targets", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const id = game.id("p1", "ogn-219-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  const element = document.createElement("div");
  element.dataset.riftboundCard = id;
  document.body.append(element);
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(20, 30, 100, 140));
  const events = [
    { sequence: 5, type: "buffed", card: id, amount: 1 },
    { sequence: 6, type: "buffed", card: id, amount: 1 },
  ];
  const entries = captureActionFeedback(events, before, after, 4);
  expect(entries.map((entry) => entry.id)).toEqual(["4:5", "4:6"]);
  expect(entries[0]?.rect).toEqual({ left: 20, top: 30, width: 100, height: 140 });
  after.cards[id]!.face = "down";
  expect(captureActionFeedback(events, before, after, 4)).toEqual([]);
});

it("does not paint an outcome over the old position of a transferred card", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const id = game.id("p1", "ogn-219-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  after.cards[id]!.zone = "hand";
  expect(
    captureActionFeedback([{ sequence: 1, type: "buffed", card: id }], before, after, 1),
  ).toEqual([]);
});

it("closes a counter at its public pending source despite its accepted transfer to trash", () => {
  const game = new RiftboundTestEngine({ p1: { hand: ["ogn-009-298"] } });
  const id = game.id("p1", "ogn-009-298");
  const before = projectRiftboundPractice(game.state, "p1");
  before.cards[id]!.face = "up";
  const after = structuredClone(before);
  after.cards[id]!.zone = "discard";
  const stage = document.createElement("div");
  stage.dataset.simEntityId = id;
  const card = document.createElement("div");
  card.dataset.simAnchorId = "pending-source";
  stage.append(card);
  document.body.append(stage);
  vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(25, 40, 100, 140));
  const events = [{ sequence: 7, type: "countered", card: id }];
  expect(captureActionFeedback(events, before, after, 8)).toEqual([
    { id: "8:7", action: "counter", rect: { left: 25, top: 40, width: 100, height: 140 } },
  ]);
  before.cards[id]!.face = "down";
  expect(captureActionFeedback(events, before, after, 8)).toEqual([]);
});

it.each(["deck", "runeDeck"] as const)(
  "anchors a %s shuffle to the pile without requiring a visible card",
  (deck) => {
    const game = new RiftboundTestEngine({});
    const board = projectRiftboundPractice(game.state, "p1");
    const pile = document.createElement("div");
    pile.dataset.riftboundPile = `p2:${deck}`;
    document.body.append(pile);
    vi.spyOn(pile, "getBoundingClientRect").mockReturnValue(new DOMRect(300, 25, 60, 84));
    const event = { sequence: 9, type: "shuffled", player: "p2" as const, deck };
    expect(captureActionFeedback([event], board, board, 10)).toEqual([
      { id: "10:9", action: "shuffle", rect: { left: 300, top: 25, width: 60, height: 84 } },
    ]);
    pile.remove();
    expect(captureActionFeedback([event], board, board, 10)).toEqual([]);
  },
);

it.each([
  { delta: -1, raw: "mightReduced", action: "debuff", label: "−1" },
  { delta: 1, raw: "buffed", action: "buff", label: "+1" },
])("sends $label from the top stack card to the Might number", ({ delta, raw, action, label }) => {
  const game = new RiftboundTestEngine({
    p1: { legend: "ogn-255-298", board: [{ cardId: "ogn-219-298" }] },
  });
  const source = game.id("p1", "ogn-255-298");
  const target = game.id("p1", "ogn-219-298");
  const before = projectRiftboundPractice(game.state, "p1");
  before.cards[target]!.mightOverride = 4;
  const after = structuredClone(before);
  after.cards[target]!.mightOverride = 4 + delta;
  const stack = document.createElement("div");
  stack.dataset.simEntityId = source;
  stack.dataset.active = "true";
  stack.dataset.stackDepth = "0";
  const anchor = document.createElement("div");
  anchor.dataset.simAnchorId = "pending";
  stack.append(anchor);
  const unit = document.createElement("div");
  unit.dataset.riftboundCard = target;
  const number = document.createElement("span");
  number.dataset.mightNumber = target;
  document.body.append(stack, unit, number);
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 100, 140));
  vi.spyOn(unit, "getBoundingClientRect").mockReturnValue(new DOMRect(220, 320, 100, 140));
  vi.spyOn(number, "getBoundingClientRect").mockReturnValue(new DOMRect(308, 332, 0, 0));
  const events = [
    { type: "mightChanged", sequence: 10, card: target, amount: delta },
    { type: raw, sequence: 11, card: target, source, amount: 1 },
  ];
  expect(captureActionFeedback(events, before, after, 12)).toMatchObject([
    {
      action,
      label,
      origin: { x: 60, y: 20 },
      value: { from: 4, to: 4 + delta, x: 308, y: 332 },
    },
  ]);
  before.cards[source]!.face = "down";
  expect(captureActionFeedback(events, before, after, 12)[0]?.origin).toBeUndefined();
});
