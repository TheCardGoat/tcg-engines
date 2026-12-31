import { expect, it } from "vite-plus/test";
import { hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { roundTrip, staged, black, blue, triggers, select, tokens } from "./nexus-helpers.ts";

const trap = staged(28),
  bond = staged(30),
  shift = staged(38),
  hunter = staged(44),
  relic = staged(24),
  ally = staged(19);
const spawn = action({
  id: "exchange-spawn",
  name: "Spawn",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      token: { name: "Ally", cardType: "clash", attack: 1, defense: 1, colors: ["green"] },
      amount: 1,
      controller: "friendly",
    },
  ],
});
const definitions = [...stagedCardData, spawn];
it.each([1, 3])(
  "28 opponent discards only from the offered cards then the responder foretells (%i in hand)",
  (count) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [spawn, ...[ally, hawk, hunter].slice(0, count)] },
      playerTwo: {
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
        resource: [black, black],
        deck: [blue, black, hawk],
      },
    });
    const [first, second] = g.state.deckOrder["player-two"];
    const life = g.playerTwo.health();
    g.playerOne.play(spawn);
    const response = {
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
    } as const;
    expect(g.fail({ ...response, targetId: "player-two" })).toBeTruthy();
    g.run({ ...response, targetId: "player-one" });
    triggers(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    select(g, ally.name);
    if (count === 3) select(g, hawk.name);
    g = roundTrip(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected discard");
    expect(p.playerId).toBe("player-one");
    expect(p.options.map((o) => o.label).sort()).toEqual(
      [ally.name, hawk.name].slice(0, Math.min(count, 2)).sort(),
    );
    select(g, ally.name);
    triggers(g);
    expect(g.playerOne.zone(ally)).toBe("oblivion");
    if (count === 3) {
      expect(g.playerOne.zone(hawk)).toBe("hand");
      expect(g.playerOne.zone(hunter)).toBe("hand");
    }
    expect(g.playerTwo.health()).toBe(life);
    const choice = g.state.pendingChoices[0];
    expect(choice.playerId).toBe("player-two");
    g.run({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      deckOrder: { top: [second], bottom: [first] },
    });
    triggers(g);
    expect(g.playerTwo.health()).toBe(life - 2);
    expect(g.state.deckOrder["player-two"][0]).toBe(second);
    expect(g.state.deckOrder["player-two"].at(-1)).toBe(first);
  },
);
it.each(["clash", "accessory"] as const)(
  "30 the opponent selects a matching %s, never the other type",
  (kind) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [bond], clash: [hunter], accessory: [relic], resource: [black, black] },
      playerTwo: { clash: [hawk], accessory: [relic] },
    });
    const play = {
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(bond, "hand").instanceId,
    } as const;
    expect(g.fail(play)).toBeTruthy();
    g.run({ ...play, targetId: "player-two" });
    triggers(g);
    const mine = kind === "clash" ? hunter : relic,
      other = kind === "clash" ? hawk : relic;
    select(g, mine.name);
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.zone(mine)).toBe("oblivion");
    const target = g.state.pendingChoices[0];
    if (target?.kind !== "modal") throw Error("Missing opposing choice");
    expect(target.playerId).toBe("player-two");
    expect(target.options.map((o) => o.label)).toEqual([other.name]);
    select(g, other.name);
    triggers(g);
    expect(g.playerTwo.zone(other)).toBe("oblivion");
    expect(g.playerTwo.zone(kind === "clash" ? relic : hawk)).toBe(
      kind === "clash" ? "accessory" : "clash",
    );
  },
);
it("30 no sacrifice means no opposing send", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [bond], resource: [black, black] },
    playerTwo: { clash: [hawk] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(bond, "hand").instanceId,
    targetId: "player-two",
  });
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(hawk)).toBe("clash");
});
it("38 grants defense, Breakthrough and one Challenge draw only this clash", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [shift], clash: [hawk], deck: [blue] },
  });
  const id = g.playerOne.at(hawk, "clash").instanceId,
    defense = g.playerOne.dfn(hawk);
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(shift, hawk);
  triggers(g);
  expect(g.playerOne.dfn(hawk)).toBe(defense + 1);
  expect(effectiveKeywords(g.state, id)).toContain("breakthrough");
  expect(g.playerOne.zone(blue)).toBe("deck");
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.zone(blue)).toBe("hand");
  expect(g.playerOne.dfn(hawk)).toBe(defense);
  expect(effectiveKeywords(g.state, id)).not.toContain("breakthrough");
});
it.each([true, false])(
  "44 the attack boost requires spending a friendly token and expires (%s)",
  (created) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [hunter, hawk], hand: [spawn] },
    });
    if (created) {
      g.playerOne.play(spawn);
      triggers(g);
    }
    g.playerOne.attack(hunter, g.playerTwo.contender());
    triggers(g);
    if (created) {
      select(g, "Ally");
      triggers(g);
    }
    expect(tokens(g, "Ally")).toHaveLength(0);
    expect(g.playerOne.atk(hunter)).toBe(created ? 4 : 3);
    expect(g.playerOne.zone(hawk)).toBe("clash");
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.atk(hunter)).toBe(3);
  },
);
