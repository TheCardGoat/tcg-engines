import { it, expect } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  blue,
  black,
  green,
  triggers,
  roundTrip,
  select,
  resolve,
  spent,
} from "./nexus-helpers.ts";
const born = gallery("ac7-013"),
  hunger = gallery("ac7-014"),
  terror = gallery("ac7-017"),
  unphased = gallery("ac7-018"),
  writhe = gallery("ac7-019");
const victim = clashCard({
  id: "guard",
  name: "Guard",
  affiliation: "rogue",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 6,
});
const second = clashCard({
  ...victim,
  id: "second",
  name: "Second",
  affiliation: "rogue",
  keywords: ["daunting"],
});
const slay = action({
  id: "slay",
  name: "Slay",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const banish = action({
  ...slay,
  id: "banish",
  name: "Banish",
  effects: [
    {
      type: "banish",
      target: { type: "card", zones: ["oblivion", "clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const cast = action({ ...slay, id: "cast", name: "Cast", effects: [] });
const definitions = [...stagedCardData, victim, second, slay, banish, cast];
it.each(["types", "same", "empty"])(
  "AC7-013 checks actual types after each player banishes the top card (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [slay], oblivion: [cast], clash: [born, victim] },
      playerTwo: {
        oblivion: mode === "empty" ? [] : [mode === "types" ? writhe : banish],
        clash: [victim, second],
      },
    });
    g.playerOne.play(slay, born);
    triggers(g);
    expect(g.playerOne.zone(born)).toBe("oblivion");
    // Slay completed before the pending Defeat resolved.
    expect(g.playerOne.zone(slay)).toBe("banished");
    expect(g.playerOne.zone(cast)).toBe("oblivion");
    if (mode !== "empty")
      expect(g.playerTwo.zone(mode === "types" ? writhe : banish)).toBe("banished");
    for (const card of [victim, second])
      expect(g.playerTwo.at(card, "clash").phaseDamage).toBe(mode === "types" ? 2 : 0);
    expect(g.playerOne.at(victim, "clash").phaseDamage).toBe(0);
  },
);
it.each(["pay", "decline", "short", "opponent"])(
  "AC7-013 Void pays before resolving. Rebanish at the end of the current turn (%s)",
  (mode) => {
    const ours = mode !== "opponent";
    const owner = {
      health: 20,
      resource: [black, black, mode === "short" ? red : black],
      oblivion: [born],
      hand: ours ? [banish] : [],
    };
    let g = Spec.fromFixture({
      definitions,
      playerOne: ours ? owner : { hand: [banish] },
      playerTwo: ours ? {} : owner,
    });
    const player = ours ? "player-one" : "player-two";
    g.playerOne.play(banish, g.asPlayer(player).at(born, "oblivion"));
    triggers(g);
    expect(g.asPlayer(player).health()).toBe(20);
    if (mode !== "short") {
      g = roundTrip(g);
      expect(g.state.pendingChoices[0]?.playerId).toBe(player);
      resolve(g, mode === "decline" ? "no" : "yes");
      triggers(g);
    }
    const accepted = mode === "pay" || !ours;
    if (ours) expect(spent(g)).toHaveLength(accepted ? 3 : 0);
    expect(g.asPlayer(player).health()).toBe(accepted ? 19 : 20);
    expect(g.asPlayer(player).zone(born)).toBe(accepted ? "clash" : "banished");
    expect(g.state.pendingChoices).toHaveLength(0);
    if (accepted) {
      g = roundTrip(g);
      g.playerOne.endTurn();
      triggers(g);
      expect(g.asPlayer(player).zone(born)).toBe("banished");
    }
  },
);
it.each(["discard", "decline", "empty"])(
  "AC7-014 lets the opponent avoid Daunting and boosts Daunting on either side (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: mode === "empty" ? [cast] : [cast, slay], clash: [second] },
      playerTwo: { clash: [hunger] },
    });
    g.playerOne.play(cast);
    g.run({
      type: "activateAbility",
      cardId: g.playerTwo.at(hunger, "clash").instanceId,
      playerId: "player-two",
      abilityIndex: 0,
      targetId: "player-one",
    });
    triggers(g);
    expect(g.playerTwo.ready(hunger)).toBe(false);
    resolve(g, "yes");
    triggers(g);
    if (mode !== "empty") {
      g = roundTrip(g);
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
      select(g, mode === "discard" ? slay.name : "Done");
      triggers(g);
      expect(g.playerOne.zone(slay)).toBe(mode === "discard" ? "oblivion" : "hand");
    }
    expect(g.state.portalOpen).toBe(true);
    expect(g.playerOne.atk(second)).toBe(3);
    expect(g.playerTwo.atk(hunger)).toBe(mode === "discard" ? 4 : 5);
    expect(
      effectiveKeywords(g.state, g.playerTwo.at(hunger, "clash").instanceId).includes("daunting"),
    ).toBe(mode !== "discard");
  },
);
it("AC7-017 banishes on defeat before its Void grants attack to a friendly Absence", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [slay], clash: [terror, writhe, victim] },
    playerTwo: { clash: [born] },
  });
  g.playerOne.play(slay, terror);
  triggers(g);
  expect(g.playerOne.zone(terror)).toBe("banished");
  expect(g.playerOne.atk(writhe)).toBe(2);
  expect(g.playerOne.atk(victim)).toBe(2);
  expect(g.playerTwo.atk(born)).toBe(5);
});
it.each([true, false])(
  "AC7-018 has Daunting only under a closed Portal and discards on both sides (%s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { hand: [slay, red] },
      playerTwo: { clash: [unphased], hand: [green] },
    });
    expect(
      effectiveKeywords(g.state, g.playerTwo.at(unphased, "clash").instanceId).includes("daunting"),
    ).toBe(!portalOpen);
    g.playerOne.play(slay, unphased);
    triggers(g);
    expect(g.playerOne.zone(red)).toBe("oblivion");
    expect(g.playerTwo.zone(green)).toBe("oblivion");
  },
);
it.each([true, false])(
  "AC7-019 Challenge requires clash damage beyond defense and lasts through the opponent's turn (%s)",
  (passesDefense) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [writhe, victim], deck: [red, green] },
      playerTwo: {
        contender: passesDefense ? gallery("ac6-104") : undefined,
        clash: [victim],
        deck: [blue, green],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo,
      id = a.at(writhe, "clash").instanceId;
    a.attack(writhe, b.contender());
    triggers(g);
    expect(effectiveKeywords(g.state, id)).not.toContain("daunting");
    g.clashToDamage();
    triggers(g);
    if (!passesDefense) {
      expect(effectiveKeywords(g.state, id)).not.toContain("daunting");
      return;
    }
    expect(effectiveKeywords(g.state, id)).toContain("daunting");
    a.endTurn();
    triggers(g);
    b.pass();
    expect(effectiveKeywords(g.state, id)).toContain("daunting");
    expect(b.attackFail(victim, a.contender())).toBeTruthy();
    b.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, id)).not.toContain("daunting");
  },
);
