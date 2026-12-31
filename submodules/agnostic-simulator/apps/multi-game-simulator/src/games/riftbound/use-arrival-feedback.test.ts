import { afterEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { ArrivalFeedback } from "./use-arrival-feedback";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function setup() {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const id = game.id("p1", "ogn-219-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  after.cards[id]!.zone = "hand";
  const events = [
    { sequence: 1, type: "mightChanged", card: id, amount: 1 },
    { sequence: 2, type: "stunned", card: id },
  ];
  const controller = new AbortController(),
    show = vi.fn(),
    cue = vi.fn();
  const feedback = new ArrivalFeedback(events, before, after, 7, controller.signal, show, cue);
  return { id, after, events, before, controller, show, cue, feedback };
}
it("measures the landing anchor once and preserves separate outcome identities", () => {
  const { id, feedback, show, cue } = setup();
  expect([...feedback.ownedIds]).toEqual(["7:1", "7:2"]);
  feedback.ready("runes:p1", []);
  feedback.ready("cards", [id]);
  expect(show).not.toHaveBeenCalled();
  expect(cue).not.toHaveBeenCalled();
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = id;
  document.body.append(anchor);
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(new DOMRect(300, 400, 80, 112));
  feedback.landed(id);
  feedback.landed(id);
  expect(show).toHaveBeenCalledOnce();
  expect(show.mock.calls[0]![1]).toEqual([
    {
      id: "7:1",
      action: "buff",
      label: "+1",
      rect: { left: 300, top: 400, width: 80, height: 112 },
    },
    { id: "7:2", action: "statusApply", rect: { left: 300, top: 400, width: 80, height: 112 } },
  ]);
  expect(cue).not.toHaveBeenCalled();
});
it("keeps fallback audio for unmeasured arrivals and cancels stale contacts", () => {
  const first = setup();
  first.feedback.ready("cards", []);
  first.feedback.landed(first.id);
  expect(first.cue.mock.calls).toEqual([["stat.increase"], ["status.apply"]]);
  const second = setup();
  second.controller.abort();
  second.feedback.ready("cards", []);
  second.feedback.landed(second.id);
  expect(second.show).not.toHaveBeenCalled();
  expect(second.cue).not.toHaveBeenCalled();
});
it("never schedules a concealed destination", () => {
  const { events, before, after, id, controller, show, cue } = setup();
  after.cards[id]!.face = "down";
  const feedback = new ArrivalFeedback(events, before, after, 7, controller.signal, show, cue);
  expect(feedback.ownedIds.size).toBe(0);
  feedback.landed(id);
  expect(show).not.toHaveBeenCalled();
  expect(cue).not.toHaveBeenCalled();
});

it("keeps board movement feedback out of the card-flight fallback", () => {
  const { events, before, after, id, controller, show, cue } = setup();
  after.cards[id]!.zone = "play";
  const feedback = new ArrivalFeedback(events, before, after, 7, controller.signal, show, cue);
  feedback.ready("cards", []);
  feedback.ready("runes:p1", []);
  feedback.landed(id, "cards");
  expect(cue).not.toHaveBeenCalled();
  expect(show).not.toHaveBeenCalled();
  feedback.landed(id, "board");
  expect(cue.mock.calls).toEqual([["stat.increase"], ["status.apply"]]);
});

it("does not move a counter cutoff to the spell's discard arrival", () => {
  const { before, after, id, controller, show, cue } = setup();
  after.cards[id]!.zone = "discard";
  const feedback = new ArrivalFeedback(
    [{ sequence: 3, type: "countered", card: id }],
    before,
    after,
    7,
    controller.signal,
    show,
    cue,
  );
  expect(feedback.ownedIds.size).toBe(0);
  feedback.ready("cards", []);
  feedback.landed(id);
  expect(show).not.toHaveBeenCalled();
  expect(cue).not.toHaveBeenCalled();
});
