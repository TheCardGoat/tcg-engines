import { expect, it } from "vite-plus/test";
import { clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  select,
  roundTrip,
  spent,
  triggers,
} from "./nexus-helpers.ts";

const creation = gallery("ac5-094"),
  aster = gallery("ac5-090"),
  cheap = gallery("ac5-070"),
  fair = gallery("ac5-016"),
  over = gallery("ac5-067");
const body = clashCard({
  id: "body",
  name: "Body",
  colors: ["red"],
  cost: { total: 1 },
  attack: 2,
  defense: 3,
  affiliation: "alpha",
});
const mixed = clashCard({
  ...body,
  affiliation: "alpha",
  id: "mixed",
  name: "Mixed",
  colors: ["red", "blue"],
});
const blank = clashCard({ ...body, affiliation: "alpha", id: "blank", name: "Blank", colors: [] });
const target = clashCard({
  ...body,
  affiliation: "alpha",
  id: "target",
  name: "Target",
  defense: 1,
});
const definitions = [...stagedCardData, body, mixed, blank, target];
function setup(resource: typeof definitions, contender = aster) {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: {
      contender,
      hand: [creation],
      clash: [body],
      deck: [green, white, black],
      resource,
      oblivion: [cheap, fair, over],
    },
    playerTwo: { clash: [{ card: target, ready: false }] },
  });
  g.playerOne.attack(body, target);
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("attackerBuff");
  return g;
}
it("AC5-094 is restricted to Alpha Aster and requires a friendly target", () => {
  const g = setup([red, blue], gallery("ac5-002"));
  expect(g.playerOne.playFail(creation, body, 2)).toMatch(/Alpha Aster/);
  const h = setup([green, black]);
  expect(h.playerOne.playFail(creation, target, 2)).toMatch(/target/);
});
it.each(["duplicate", "colorless", "declared"])(
  "AC5-094 rejects the %s payment and retains the resources",
  (mode) => {
    const g = setup(
      mode === "duplicate" ? [red, red] : mode === "colorless" ? [red, blank] : [red, mixed],
    );
    const sources = Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-one",
    );
    const error = g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.hand(creation).instanceId,
      targetId: g.playerOne.at(body, "clash").instanceId,
      xValue: 2,
      ...(mode === "declared"
        ? { resourcePayment: sources.map((c) => ({ cardId: c.instanceId, color: "red" as const })) }
        : {}),
    });
    expect(error).toMatch(/color/);
    expect(spent(g)).toHaveLength(0);
  },
);
it.each([1, 2])(
  "AC5-094 funds X=%i, preserves the payment through a saved Victory and expires at end of turn",
  (x) => {
    let g = setup([mixed, red]);
    g.playerOne.play(creation, body, x);
    triggers(g);
    expect(g.playerOne.handCount()).toBe(x > 1 ? 1 : 0);
    expect(g.playerOne.atk(body)).toBe(2 + x);
    expect(g.playerOne.dfn(body)).toBe(3 + x);
    expect(spent(g)).toHaveLength(x);
    g = roundTrip(g);
    g.clashToDamage();
    triggers(g);
    const c = g.state.pendingChoices[0];
    if (c?.kind === "modal") {
      const names = c.options.map((o) => o.label);
      expect(names).not.toContain(over.name);
      expect(names.includes(fair.name)).toBe(x === 2);
      select(g, x === 1 ? cheap.name : fair.name);
      triggers(g);
    }
    expect(g.playerOne.hand(x === 1 ? cheap : fair)).toBeDefined();
    expect(g.playerOne.zone(over)).toBe("oblivion");
    g.playerOne.endTurn();
    triggers(g);
    expect(g.playerOne.atk(body)).toBe(2);
    expect(g.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(false);
  },
);
