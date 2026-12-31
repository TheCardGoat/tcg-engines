import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  riven,
  transposer,
  unit,
  big,
  rune,
  resources,
  settle,
  activate,
} from "../testing/riven-transpositionist-poster.ts";

describe("Transpositionist", () => {
  it("still pays the replacement unit's additional costs", () => {
    const ekko = "rad-061-167",
      g = new RiftboundTestEngine({
        p1: { hand: [ekko], board: [...resources(), { cardId: transposer }, { cardId: big }] },
      }),
      target = g.id("p1", big, "board"),
      source = g.id("p1", transposer, "board"),
      card = g.id("p1", ekko, "hand");
    activate(g, target);
    g.playerOne.chooseCards([card]);
    settle(g);
    g.playerOne.expectFailure({ type: "play", card });
    g.playerOne.play(card, { costs: [[source]] });
    settle(g);
    expect(g.state.cards[source].zone).toBe("hand");
    expect(g.state.cards[card].zone).toBe("board");
    expect(g.state.players.p1.energy).toBe(0);
  });

  it("snapshots current Might before returning, allowing the same now-unbuffed unit to be replayed free", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [...resources(), { cardId: transposer }, { cardId: unit, buff: 1 }] },
    });
    const target = g.id("p1", unit, "board");
    activate(g, target);
    expect(g.state.cards[target].zone).toBe("hand");
    expect(g.state.prompt?.type).toBe("selectCards");
    g.playerOne.chooseCards([target]);
    settle(g);
    const action = { type: "play" as const, card: target };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target]).toMatchObject({ zone: "board", buff: 0, ready: false });
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("rejects equal Might and non-units, but can decline a lower-Might choice", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [unit, "rad-097-167", "rad-100-167"],
        board: [...resources(), { cardId: transposer }, { cardId: unit }],
      },
    });
    const target = g.id("p1", unit, "board"),
      equal = g.id("p1", unit, "hand"),
      spell = g.id("p1", "rad-100-167", "hand");
    activate(g, target);
    g.playerOne.expectFailure({ type: "chooseCards", cards: [equal] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [spell] });
    g.playerOne.chooseCards([]);
    settle(g);
    expect(g.state.cards[target].zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
  });
  it("can play the Chosen Champion and ignores its Energy and Power base cost", () => {
    const g = new RiftboundTestEngine({
      p1: { champion: riven, board: [...resources(), { cardId: transposer }, { cardId: big }] },
    });
    const target = g.id("p1", big, "board"),
      champion = g.id("p1", riven, "champion");
    activate(g, target);
    g.playerOne.chooseCards([champion]);
    settle(g);
    g.playerOne.play(champion);
    settle(g);
    expect(g.state.cards[champion].zone).toBe("board");
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.players.p1.power.chaos ?? 0).toBe(0);
  });
  it("does not offer a replacement when the return target left before resolution", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-104-298", "rad-097-167"],
        board: [...resources(), { cardId: transposer }, { cardId: unit }],
      },
    });
    const target = g.id("p1", unit, "board");
    g.power("p1", rune, 1);
    g.playerOne.activate(g.id("p1", transposer, "board"), 0, { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[target]] });
    settle(g);
    expect(g.state.cards[target].zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.cards[g.id("p1", "rad-097-167", "hand")].zone).toBe("hand");
  });
});
