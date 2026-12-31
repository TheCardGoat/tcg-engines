import { expect, it } from "vite-plus/test";
import { action, accessory, clashCard, clashground, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { effectiveKeywords, validateDeck } from "../index.ts";
import { HUNTERS_DECK, Spec } from "../testing/index.ts";
const breach = getCard("ac-ac7-004"),
  krung = getCard("ac-ac3-010"),
  black = getCard("ac-ac4-008");
const body = clashCard({
  id: "breach-body",
  name: "Body",
  affiliation: "discarded",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const alpha = clashCard({ ...body, id: "breach-alpha", name: "Alpha", affiliation: "alpha" });
const relic = accessory({
  id: "breach-relic",
  name: "Relic",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
});
const ground = clashground({ id: "breach-ground", name: "Ground", colors: [], cost: { total: 0 } });
function spell(id: string, effects: readonly AcEffect[]) {
  return action({ id, name: id, colors: [], cost: { total: 0 }, subtype: "basic", effects });
}
const banish = spell("breach-banish", [
  { type: "banish", target: { type: "card", zones: ["hand", "deck", "oblivion"], chosen: true } },
]);
const bounce = action({
  id: "breach-bounce",
  name: "Bounce",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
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
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function setup(upgraded = false, otherContender = false) {
  const g = Spec.fromFixture({
    definitions: [body, alpha, relic, ground, banish, bounce],
    playerOne: {
      ...(!otherContender ? { contender: getCard("ac-ac7-001") } : {}),
      hand: [banish, breach],
      clash: [body, body],
      accessory: [relic],
      clashground: [ground],
      oblivion: [alpha],
      resource: [black],
    },
    playerTwo: { clash: [body], hand: [bounce] },
  });
  if (upgraded) {
    g.playerOne.play(banish, g.playerOne.at(alpha, "oblivion"));
    settle(g);
  }
  g.playerOne.attack(
    g.playerOne.instances(body).filter((c) => c.zone === "clash")[0],
    g.playerTwo.contender(),
  );
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  return g;
}
it("Breach's Destroyer restriction applies to both deck areas at construction", () => {
  const main = HUNTERS_DECK.map((c) => c.id);
  for (const side of [false, true]) {
    const deck = {
      contenderId: "ac-ac7-001",
      deckIds: side ? main : [...main.slice(1), breach.id],
      ...(side ? { sideboardIds: [breach.id] } : {}),
    };
    expect(validateDeck(deck)).toBeNull();
    expect(validateDeck({ ...deck, contenderId: "ac-ac1-047" })).toContain(
      "deck-building restriction",
    );
  }
});
it.each([false, true])(
  "Breach buffs only its declared duplicate, expires at turn end, and can be played under another Contender (upgraded %s)",
  (upgraded) => {
    const g = setup(upgraded, true),
      ids = g.playerOne
        .instances(body)
        .filter((c) => c.zone === "clash")
        .map((c) => c.instanceId),
      hand = g.playerOne.handCount();
    g.playerOne.play(breach, g.state.cards[ids[1]]);
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    if (upgraded) answer(saved, "yes");
    expect(saved.atk(saved.state.cards[ids[1]])).toBe(upgraded ? 4 : 3);
    expect(saved.atk(saved.state.cards[ids[0]])).toBe(2);
    expect(effectiveKeywords(saved.state, ids[1]).includes("undisputed")).toBe(upgraded);
    expect(saved.playerOne.handCount()).toBe(hand - 1 + (upgraded ? 1 : 0));
    saved.clashToDamage();
    saved.playerOne.endTurn();
    settle(saved);
    expect(saved.atk(saved.state.cards[ids[1]])).toBe(2);
    expect(effectiveKeywords(saved.state, ids[1])).not.toContain("undisputed");
  },
);
it.each(["accessory", "clashground"] as const)(
  "Breach's target card includes an in-play %s",
  (zone) => {
    const g = setup(true),
      id = g.playerOne.at(zone === "accessory" ? relic : ground, zone).instanceId;
    g.playerOne.play(breach, g.state.cards[id]);
    settle(g);
    answer(g, "no");
    expect(effectiveKeywords(g.state, id)).toContain("undisputed");
    expect(g.playerOne.handCount()).toBe(0);
  },
);
it("Breach cancels its entire paragraph including optional draw if its target leaves during Standby", () => {
  const g = setup(true),
    target = g.playerOne.instances(body).filter((c) => c.zone === "clash")[1];
  g.playerOne.play(breach, target);
  g.playerTwo.respond(bounce, target);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.state.cards[target.instanceId].zone).toBe("hand");
  expect(saved.state.pendingChoices).toHaveLength(0);
  expect(saved.playerOne.handCount()).toBe(1);
  expect(
    saved.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(0);
});
it.each(["hand", "oblivion", "resource"] as const)(
  "Breach rejects an off-board %s target without paying",
  (zone) => {
    const g = setup(),
      target =
        zone === "hand"
          ? g.playerOne.at(banish, zone)
          : zone === "oblivion"
            ? g.playerOne.at(alpha, zone)
            : g.playerOne.at(black, zone),
      before = structuredClone(g.state);
    expect(g.playerOne.playFail(breach, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["hand", "deck", "oblivion"] as const)(
  "Breach's Void draws when banished from %s",
  (zone) => {
    const g = Spec.fromFixture({
      definitions: [banish],
      playerOne: {
        hand: [banish, ...(zone === "hand" ? [breach] : [])],
        ...(zone !== "hand" ? { [zone]: [breach, black] } : {}),
      },
    });
    g.playerOne.play(banish, g.playerOne.at(breach, zone));
    settle(g);
    expect(g.playerOne.zone(breach)).toBe("banished");
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("Breach's mandatory Void draw loses with an empty deck", () => {
  const g = Spec.fromFixture({
    definitions: [banish],
    playerOne: { hand: [banish], oblivion: [breach], deck: [] },
  });
  g.playerOne.play(banish, g.playerOne.at(breach, "oblivion"));
  settle(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
});
it("Breach rejects wrong-color payment without mutating the clash", () => {
  const green = getCard("ac-ac2-025"),
    g = Spec.fromFixture({
      definitions: [body],
      playerOne: { clash: [body], hand: [breach], resource: [green] },
    });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(breach, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([krung, getCard("ac-ac3-139"), getCard("ac-cd1-010")])(
  "$id buffs only other friendly Discarded Clash cards and loses the bonus when it leaves",
  (card) => {
    const send = spell("krung-send", [
      { type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } },
    ]);
    const g = Spec.fromFixture({
      definitions: [body, alpha, send],
      playerOne: { clash: [card, body, alpha], hand: [send], oblivion: [body] },
      playerTwo: { clash: [body] },
    });
    expect(g.playerOne.atk(card)).toBe(2);
    expect(g.playerOne.dfn(card)).toBe(2);
    expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
    expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(9);
    expect(g.playerOne.atk(alpha)).toBe(2);
    expect(g.playerTwo.atk(body)).toBe(2);
    g.playerOne.play(send, g.playerOne.at(card, "clash"));
    settle(g);
    expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
    expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(8);
  },
);
it("two Krungs buff each other and stack on other Discarded cards after JSON restoration", () => {
  const g = Spec.fromFixture({ definitions: [body], playerOne: { clash: [krung, krung, body] } }),
    saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  for (const c of saved.playerOne.instances(krung)) expect(saved.atk(c)).toBe(3);
  expect(saved.playerOne.atk(body)).toBe(4);
  expect(saved.playerOne.dfn(body)).toBe(10);
});
it.each([1, 8])(
  "Krung's Necrotic distinguishes a %s-defense victim's defeat from sending",
  (defense) => {
    const victim = clashCard({
      ...body,
      id: "krung-victim",
      name: "Victim",
      affiliation: "alpha",
      attack: 0,
      defense,
      abilities: [
        {
          kind: "triggered",
          text: "Draw on defeat",
          trigger: { event: "defeated" },
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [victim],
      playerOne: { clash: [krung] },
      playerTwo: { clash: [{ card: victim, ready: false }] },
    });
    g.playerOne.attack(krung, g.playerTwo.at(victim, "clash"));
    g.clashToDamage();
    settle(g);
    expect(g.playerTwo.zone(victim)).toBe("oblivion");
    expect(g.playerTwo.handCount()).toBe(defense === 1 ? 1 : 0);
    expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(defense === 1 ? 0 : 1);
  },
);
it("Krung does not send a Clash when all its damage is prevented", () => {
  const protect = spell("krung-protect", [
    {
      type: "grantProtection",
      damageType: "any",
      target: { type: "card", zones: ["clash"], controller: "opponent" },
      duration: "endOfTurn",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [body, protect],
    playerOne: { clash: [krung], hand: [protect] },
    playerTwo: { clash: [{ card: body, ready: false }] },
  });
  g.playerOne.play(protect);
  settle(g);
  g.playerOne.attack(krung, g.playerTwo.at(body, "clash"));
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.zone(body)).toBe("clash");
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
it("an opponent banishing your card does not upgrade Breach in the defender's buff step", () => {
  const g = Spec.fromFixture({
    definitions: [body, banish],
    playerOne: { hand: [banish], clash: [body] },
    playerTwo: { oblivion: [body], hand: [breach], resource: [black] },
  });
  g.playerOne.play(banish, g.playerTwo.at(body, "oblivion"));
  settle(g);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  const before = g.playerTwo.atk(g.playerTwo.contender());
  g.playerTwo.play(breach, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(before + 1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("Breach permits either Contender, but rejects opposing Safeguard without payment", () => {
  const guarded = spell("breach-guard", [
    {
      type: "gainKeyword",
      target: { type: "contender", controller: "opponent" },
      keyword: "safeguard",
      duration: "endOfTurn",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [body, guarded],
    playerOne: { hand: [guarded, breach], clash: [body], resource: [black] },
  });
  g.playerOne.play(guarded);
  settle(g);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(breach, g.playerTwo.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
  const atk = g.playerOne.atk(g.playerOne.contender());
  g.playerOne.play(breach, g.playerOne.contender());
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(atk + 1);
});
it("negating Breach consumes its payment and grants neither stats nor a draw", () => {
  const negate = action({
    id: "breach-negate",
    name: "Negate",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  });
  const g = Spec.fromFixture({
    definitions: [body, alpha, banish, negate],
    playerOne: { hand: [banish, breach], clash: [body], oblivion: [alpha], resource: [black] },
    playerTwo: { hand: [negate] },
  });
  g.playerOne.play(banish, g.playerOne.at(alpha, "oblivion"));
  settle(g);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(breach, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.atk(body)).toBe(2);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.zone(breach)).toBe("oblivion");
  expect(g.playerOne.at(black, "resource").ready).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("suppressing Krung removes its aura and Necrotic for that turn", () => {
  const suppress = spell("krung-suppress", [
    { type: "suppressAbilities", target: { type: "card", zones: ["clash"], chosen: true } },
  ]);
  const victim = clashCard({
    ...body,
    id: "krung-suppressed-victim",
    name: "Victim",
    affiliation: "alpha",
    attack: 0,
  });
  const g = Spec.fromFixture({
    definitions: [body, victim, suppress],
    playerOne: { clash: [krung, body], hand: [suppress] },
    playerTwo: { clash: [{ card: victim, ready: false }] },
  });
  g.playerOne.play(suppress, g.playerOne.at(krung, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(2);
  expect(effectiveKeywords(g.state, g.playerOne.at(krung, "clash").instanceId)).not.toContain(
    "necrotic",
  );
  g.playerOne.attack(krung, g.playerTwo.at(victim, "clash"));
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.zone(victim)).toBe("clash");
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.atk(body)).toBe(3);
  expect(effectiveKeywords(g.state, g.playerOne.at(krung, "clash").instanceId)).toContain(
    "necrotic",
  );
});
it.each([false, true])(
  "Krung requires one black resource and accepts a different color for its generic cost (%s)",
  (valid) => {
    const green = getCard("ac-ac2-025"),
      g = Spec.fromFixture({
        playerOne: { hand: [krung], resource: [valid ? black : green, green] },
      }),
      before = structuredClone(g.state);
    if (valid) {
      g.playerOne.play(krung);
      settle(g);
      expect(g.playerOne.zone(krung)).toBe("clash");
    } else {
      expect(g.playerOne.playFail(krung)).toBeTruthy();
      expect(g.state).toEqual(before);
    }
  },
);
