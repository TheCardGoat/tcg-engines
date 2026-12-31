import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const morac = getCard("ac-ac3-011"),
  black = getCard("ac-ac4-008");
const eligible = clashCard({
  id: "devourer-eligible",
  name: "Morac's Challenger",
  characterName: "Krung",
  affiliation: "discarded",
  colors: [],
  cost: { total: 3 },
  attack: 1,
  defense: 8,
});
const otherMorac = clashCard({
  ...eligible,
  id: "devourer-excluded",
  name: "Different title",
  characterName: "Morac",
  affiliation: "discarded",
});
const expensive = clashCard({
  ...eligible,
  id: "devourer-expensive",
  name: "Expensive",
  affiliation: "discarded",
  cost: { total: 4 },
});
const unrivaled = clashCard({
  ...eligible,
  id: "devourer-unrivaled",
  name: "Unrivaled",
  affiliation: "discarded",
  keywords: ["unrivaled"],
});
const alpha = clashCard({
  ...eligible,
  id: "devourer-alpha",
  name: "Alpha",
  affiliation: "alpha",
  attack: 0,
});
function settle(g: Spec) {
  for (
    let n = 0;
    n < 40 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
    n++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, label: string, index = 0) {
  const c = g.state.pendingChoices[0];
  if (!c || (c.kind !== "modal" && c.kind !== "option")) throw Error("Expected choice");
  const o = c.options.filter((o) => o.label === label)[index];
  if (!o) throw Error("Missing " + label + " in " + JSON.stringify(c.options));
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
it("Morac's erratum filters printed characters rather than title substrings and preserves duplicate identity through JSON", () => {
  const g = Spec.fromFixture({
    definitions: [eligible, otherMorac, expensive, unrivaled, alpha],
    playerOne: {
      hand: [morac],
      resource: [black, black, black],
      deck: [otherMorac, eligible, eligible, expensive, unrivaled, alpha],
    },
  });
  const ids = g.state.deckOrder["player-one"].slice();
  g.playerOne.play(morac);
  settle(g);
  answer(g, "Yes");
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected search");
  expect(c.options.map((o) => o.label)).toEqual([eligible.name, eligible.name, "Done"]);
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: ids[0] }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, eligible.name, 1);
  expect(saved.state.cards[ids[2]].zone).toBe("hand");
  expect(saved.state.cards[ids[1]].zone).toBe("deck");
  expect(saved.playerOne.handCount()).toBe(1);
  expect(saved.state.deckOrder["player-one"]).toHaveLength(5);
  expect(
    saved.state.moveLog.filter((e) => e.type === "effect.reveal").map((e) => e.message),
  ).toEqual([`${eligible.name} is revealed.`]);
  expect(saved.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(1);
});
it("declining Morac's search does not shuffle or reveal", () => {
  const g = Spec.fromFixture({
      definitions: [eligible],
      playerOne: { hand: [morac], resource: [black, black, black], deck: [eligible, eligible] },
    }),
    deck = g.state.deckOrder["player-one"].slice();
  g.playerOne.play(morac);
  settle(g);
  answer(g, "No");
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(
    g.state.moveLog.some((e) => e.type === "effect.shuffle" || e.type === "effect.reveal"),
  ).toBe(false);
  expect(g.playerOne.handCount()).toBe(0);
});
it.each([false, true])(
  "Morac's Ambush pays the current Portal cost and fires Enter (open %s)",
  (portalOpen) => {
    const target = clashCard({ ...eligible, name: "Eligible", affiliation: "discarded" }),
      g = Spec.fromFixture({
        turnNumber: 3,
        portalOpen,
        definitions: [target, alpha],
        playerOne: { clash: [alpha] },
        playerTwo: {
          accessory: [{ card: morac, faceDown: true, setOnTurn: 1 }],
          resource: [black, black],
          deck: [target],
        },
      });
    g.playerOne.attack(alpha, g.playerTwo.contender());
    g.playerTwo.respond(morac);
    settle(g);
    expect(g.playerTwo.at(morac, "clash")).toMatchObject({ ready: true, faceDown: false });
    expect(
      g.playerTwo.instances(black).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(portalOpen ? 1 : 0);
    answer(g, "Yes");
    answer(g, target.name);
    expect(g.playerTwo.zone(target)).toBe("hand");
    expect(g.state.moveLog.some((e) => e.type === "effect.reveal")).toBe(true);
  },
);
it.each(["same-turn", "short", "wrong-color", "wrong-window"])(
  "Morac rejects invalid Ambush (%s) without mutation",
  (kind) => {
    const green = getCard("ac-ac2-025"),
      noop = action({
        id: "devourer-noop",
        name: "Noop",
        colors: [],
        cost: { total: 0 },
        subtype: "basic",
        effects: [],
      }),
      g = Spec.fromFixture({
        turnNumber: 3,
        definitions: [alpha, noop],
        playerOne: { clash: [alpha], hand: [noop] },
        playerTwo: {
          accessory: [{ card: morac, faceDown: true, setOnTurn: kind === "same-turn" ? 3 : 1 }],
          resource:
            kind === "short" ? [black] : kind === "wrong-color" ? [black, green] : [black, black],
        },
      });
    if (kind === "wrong-window") g.playerOne.play(noop);
    else g.playerOne.attack(alpha, g.playerTwo.contender());
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(morac)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["alpha", "discarded"] as const)(
  "Morac deals damage once at the appropriate multiplier to %s Clash cards",
  (affiliation) => {
    const victim = clashCard({ ...alpha, affiliation }),
      g = Spec.fromFixture({
        definitions: [victim],
        playerOne: { clash: [morac] },
        playerTwo: { clash: [{ card: victim, ready: false }] },
      }),
      id = g.playerOne.at(morac, "clash").instanceId;
    g.playerOne.attack(morac, g.playerTwo.at(victim, "clash"));
    g.clashToDamage();
    settle(g);
    expect(g.state.damageDealtBySourceThisTurn[id]).toBe(affiliation === "alpha" ? 4 : 2);
    expect(g.playerTwo.zone(victim)).toBe("clash");
  },
);
it("Morac does not double damage to an Alpha Contender", () => {
  const hero = contender({
      id: "devourer-hero",
      name: "Hero",
      affiliation: "alpha",
      colors: [],
      health: 30,
      attack: 0,
      defense: 0,
    }),
    g = Spec.fromFixture({
      definitions: [hero],
      playerOne: { clash: [morac] },
      playerTwo: { contender: hero },
    });
  g.playerOne.attack(morac, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
});
it("a second Morac does not multiply the attacking Morac's replacement again", () => {
  const g = Spec.fromFixture({
      definitions: [alpha],
      playerOne: { clash: [morac, morac] },
      playerTwo: { clash: [{ card: alpha, ready: false }] },
    }),
    attacker = g.playerOne.instances(morac)[0];
  g.playerOne.attack(attacker, g.playerTwo.at(alpha, "clash"));
  g.clashToDamage();
  settle(g);
  expect(g.state.damageDealtBySourceThisTurn[attacker.instanceId]).toBe(4);
});
it("printed-character exclusion applies consistently to static recipients and counted conditions", () => {
  const target = {
    type: "card",
    controller: "friendly",
    zones: ["clash"],
    affiliations: ["discarded"],
    excludeCharacterName: "Morac",
  } as const;
  const aura = clashCard({
    ...alpha,
    id: "devourer-aura",
    name: "Aura",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "Other characters gain a bonus",
        statMod: { target, attack: 1, defense: 1 },
      },
    ],
  });
  const count = action({
    id: "devourer-count",
    name: "Count",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "conditional",
        condition: { type: "cardCount", target, comparison: { operator: "eq", value: 1 } },
        then: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [aura, count, eligible, otherMorac],
    playerOne: { clash: [aura, eligible, otherMorac], hand: [count] },
  });
  expect(g.playerOne.atk(eligible)).toBe(2);
  expect(g.playerOne.atk(otherMorac)).toBe(1);
  g.playerOne.play(count);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it.each([false, true])(
  "Morac's ordinary play costs three resources including black (%s)",
  (valid) => {
    const green = getCard("ac-ac2-025"),
      g = Spec.fromFixture({
        playerOne: { hand: [morac], resource: [valid ? black : green, green, green] },
      }),
      before = structuredClone(g.state);
    if (valid) {
      g.playerOne.play(morac);
      settle(g);
      answer(g, "No");
      expect(g.playerOne.zone(morac)).toBe("clash");
      expect(
        g.playerOne.instances(green).filter((c) => c.zone === "resource" && c.ready),
      ).toHaveLength(0);
    } else {
      expect(g.playerOne.playFail(morac)).toBeTruthy();
      expect(g.state).toEqual(before);
    }
  },
);
