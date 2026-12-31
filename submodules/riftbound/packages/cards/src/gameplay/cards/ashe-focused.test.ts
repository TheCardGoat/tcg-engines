import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const ashe = "unl-169-219",
  unit = "ogn-219-298",
  gear = "ogn-077-298",
  spell = "ogn-104-298",
  kill = "ogn-229-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  g.asPlayer(player).play(card, { targets });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function chooseOpponent(g: RiftboundTestEngine, player: PlayerId = "p1") {
  expect(g.state.prompt?.type).toBe("targets");
  g.asPlayer(player).chooseTargets([[player === "p1" ? "p2" : "p1"]]);
  g.settle({ triggerOrder: "listed" });
}
function chooseCard(g: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  expect(g.state.prompt).toMatchObject({
    type: "selectCards",
    player,
    min: 1,
    max: 1,
    public: true,
  });
  const action = { type: "chooseCards" as const, cards: [card] };
  expect([...suggestedActions(g.state, player)]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
function playAshe(g: RiftboundTestEngine, captive: string) {
  const source = cast(g, ashe);
  chooseOpponent(g);
  chooseCard(g, captive);
  return source;
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
function basic(id = unit) {
  return setup(
    { hand: [ashe] },
    { hand: [id, gear, spell], board: [{ cardId: unit, location: "battlefield:0" }] },
  );
}
describe("Ashe, Focused", () => {
  it.each([unit, gear, spell])(
    "reveals the opponent's whole hand and banishes one mandatory %s card until they hold",
    (id) => {
      const g = basic(id),
        captive = g.id("p2", id, "hand"),
        originalHand = [...g.playerTwo.state.hand];
      cast(g, ashe);
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [["p1"]] });
      chooseOpponent(g);
      expect(g.state.prompt).toMatchObject({ options: originalHand });
      expect(
        g.state.events
          .filter((e) => e.type === "revealed" && originalHand.includes(e.card ?? ""))
          .map((e) => e.card)
          .sort(),
      ).toEqual([...originalHand].sort());
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseCards", cards: [] });
      g.playerOne.expectFailure({ type: "chooseCards", cards: originalHand.slice(0, 2) });
      g.playerTwo.expectFailure({ type: "chooseCards", cards: [captive] });
      expect(g.state).toEqual(before);
      chooseCard(g, captive);
      expect(g.card(captive).zone).toBe("banished");
      expect(g.state.delayedTriggers).toHaveLength(1);
      expect(g.state.delayedTriggers?.[0]).toMatchObject({
        event: "hold",
        eventPlayer: "p2",
        controller: "p1",
        once: true,
      });
      expect(projectGame(g.state, "p1").players.p2.hand).toBeUndefined();
      end(g);
      expect(g.card(captive)).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
      expect(g.state.delayedTriggers).toHaveLength(0);
      expect(
        g.state.events.filter((e) => e.type === "returned" && e.card === captive),
      ).toHaveLength(1);
    },
  );
  it("resolves an empty revealed hand without a selection or delayed return", () => {
    const g = setup({ hand: [ashe] });
    cast(g, ashe);
    chooseOpponent(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.delayedTriggers ?? []).toEqual([]);
  });
  it("keeps the return after Ashe dies and the turn changes", () => {
    const g = setup(
        { hand: [ashe, kill] },
        { hand: [unit], board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      captive = g.id("p2", unit, "hand"),
      source = playAshe(g, captive);
    cast(g, kill, [[source]]);
    expect(g.card(source).zone).toBe("trash");
    end(g);
    expect(g.card(captive).zone).toBe("hand");
    expect(g.state.delayedTriggers).toHaveLength(0);
  });
  it("does not return on the controller's hold or on conquer; it persists until the opponent holds", () => {
    const g = setup(
        { hand: [ashe], board: [{ cardId: unit, location: "battlefield:1" }] },
        { hand: [gear], board: [{ cardId: unit }] },
      ),
      captive = g.id("p2", gear, "hand");
    playAshe(g, captive);
    end(g);
    end(g);
    expect(g.state.turnPlayer).toBe("p1");
    expect(g.card(captive).zone).toBe("banished");
    expect(g.state.delayedTriggers).toHaveLength(1);
    end(g);
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.pass();
    g.pass();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(captive).zone).toBe("banished");
    end(g);
    end(g);
    expect(g.card(captive).zone).toBe("hand");
    expect(g.state.delayedTriggers).toHaveLength(0);
  });
  it("continues the finalized play effect when Ashe returns to hand before it resolves", () => {
    const g = setup(
        { hand: [ashe, spell] },
        { hand: [gear], board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      captive = g.id("p2", gear, "hand");
    const source = cast(g, ashe);
    g.playerOne.chooseTargets([["p2"]]);
    cast(g, spell, [[source]]);
    expect(g.card(source).zone).toBe("hand");
    chooseCard(g, captive);
    expect(g.card(captive).zone).toBe("banished");
    end(g);
    expect(g.card(captive).zone).toBe("hand");
  });
  it("keeps separate links when the same Ashe returns and is played again", () => {
    const g = setup(
        { hand: [ashe, spell] },
        { hand: [unit, gear], board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      first = g.id("p2", unit, "hand"),
      second = g.id("p2", gear, "hand"),
      source = playAshe(g, first),
      version = g.card(source).version;
    cast(g, spell, [[source]]);
    playAshe(g, second);
    expect(g.card(source).version).toBeGreaterThan(version);
    expect(g.state.delayedTriggers).toHaveLength(2);
    expect(g.state.linkedBanishments?.filter((l) => l.key === "asheCaptive")).toHaveLength(2);
    end(g);
    expect(g.card(first).zone).toBe("hand");
    expect(g.card(second).zone).toBe("hand");
    expect(g.state.delayedTriggers).toHaveLength(0);
  });
  it("creates a separate return for two Ashe play triggers, even if she leaves before hold", () => {
    const g = setup(
        { hand: [ashe, ashe, kill] },
        { hand: [unit, gear], board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      first = g.id("p2", unit, "hand"),
      second = g.id("p2", gear, "hand");
    const source = playAshe(g, first);
    playAshe(g, second);
    cast(g, kill, [[source]]);
    end(g);
    expect(g.card(first).zone).toBe("hand");
    expect(g.card(second).zone).toBe("hand");
    expect(
      g.state.events
        .filter((e) => e.type === "returned" && [first, second].includes(e.card ?? ""))
        .map((e) => e.card)
        .sort(),
    ).toEqual([first, second].sort());
  });
  it("returns only once when the opponent holds multiple battlefields in the same Beginning", () => {
    const g = setup(
        { hand: [ashe] },
        {
          hand: [gear],
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      captive = g.id("p2", gear, "hand");
    playAshe(g, captive);
    end(g);
    expect(g.card(captive).zone).toBe("hand");
    expect(g.state.delayedTriggers).toHaveLength(0);
    expect(g.state.events.filter((e) => e.type === "returned" && e.card === captive)).toHaveLength(
      1,
    );
  });
});
