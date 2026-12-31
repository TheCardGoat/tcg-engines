import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { breakApart } from "../../P26/actions/break-apart.ts";
import { revokerBell } from "./revoker-bell.ts";

/** @covers YGNgrHBAh2-a2 */
for (const opponent of [true, false])
  it(`returns the selected card to its own graveyard when the Bell leaves, opponent=${opponent}`, () => {
    const { game, p, q, object, pay } = cardScenario(revokerBell, {
      reserve: 3,
      zones: { field: [revokerBell], hand: [reduceToAsh], graveyard: [giantTortoise] },
      opponent: { graveyard: [giantTortoise], banishment: [blitzMage] },
    });
    const bell = p.card(revokerBell),
      target = (opponent ? q : p).card(giantTortoise),
      other = (opponent ? p : q).card(giantTortoise);
    const use = (ref: typeof target) =>
      p.activateAbility(bell, "YGNgrHBAh2-a2", { targets: { "target-card": [ref.objectId] } });
    expect(() => use(q.card(blitzMage))).toThrow();
    use(target);
    expect(object(bell).states.has("rested")).toBe(true);
    expect(object(target).zone).toBe("graveyard");
    passEffectsStack(game);
    expect(object(target).zone).toBe("banishment");
    expect(object(other).zone).toBe("graveyard");
    const restored = resumeScenario(game);
    for (const fixture of [{ game, p, object, pay }, restored]) {
      fixture.p.activate(reduceToAsh, {
        reservePayment: fixture.pay(3),
        targets: { "target-1": [bell.objectId] },
      });
      passEffectsStack(fixture.game);
      expect(fixture.object(bell).zone).toBe("banishment");
      expect(fixture.object(target).zone).toBe("graveyard");
      expect(fixture.object(other).zone).toBe("graveyard");
      expect(
        fixture.game
          .player(q.id)
          .zone("banishment")
          .map((c) => c.objectId),
      ).toEqual([q.card(blitzMage).objectId]);
    }
  });

/** @covers YGNgrHBAh2-a1 */
it("stays rested across its controller's next wake phase", () => {
  const { game, p, q, object } = cardScenario(revokerBell, {
    zones: { field: [revokerBell, giantTortoise], "main-deck": copies(4) },
    opponent: { graveyard: [giantTortoise, blitzMage], "main-deck": copies(4) },
  });
  const bell = p.card(revokerBell),
    target = q.card(giantTortoise);
  p.activateAbility(bell, "YGNgrHBAh2-a2", { targets: { "target-card": [target.objectId] } });
  passEffectsStack(game);
  const ally = p.card(giantTortoise);
  p.declareAttack(ally, q.zone("field")[0]!);
  game.resolveCombatWithoutRetaliation();
  expect(object(ally).states.has("rested")).toBe(true);
  advanceToMain(game, p.id, game.state.turn.number);
  expect(object(ally).states.has("rested")).toBe(false);
  expect(object(bell).states.has("rested")).toBe(true);
  expect(object(target).zone).toBe("banishment");
  expect(() =>
    p.activateAbility(bell, "YGNgrHBAh2-a2", {
      targets: { "target-card": [q.card(blitzMage).objectId] },
    }),
  ).toThrow();
});

it("does not move the card if the Bell leaves before the banish effect", () => {
  const remove = entryConditionResponse("remove-bell", {
    kind: "banish-object",
    subject: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ITEM"] } },
    },
  });
  const { game, p, q, object } = cardScenario(revokerBell, {
    zones: { field: [revokerBell], hand: [remove] },
    opponent: { graveyard: [giantTortoise] },
  });
  const bell = p.card(revokerBell),
    target = q.card(giantTortoise),
    initial = object(target).incarnation;
  p.activateAbility(bell, "YGNgrHBAh2-a2", { targets: { "target-card": [target.objectId] } });
  p.activate(remove);
  passEffectsStack(game);
  expect(object(bell).zone).toBe("banishment");
  expect(object(target)).toMatchObject({ zone: "graveyard", incarnation: initial });
});

for (const own of [false, true]) {
  it(`holds exactly the selected graveyard card until that Bell leaves the field, own=${own}`, () => {
    const champion = createClassBonusTestChampion(breakApart, false, "activation-discount");
    const deck = Array.from({ length: 6 }, () => woodlandSquirrels);
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [revokerBell, revokerBell],
          graveyard: [woodlandSquirrels],
          hand: [breakApart, breakApart, ...deck, ...deck],
          "main-deck": deck,
        },
      },
      playerTwo: { champion, zones: { graveyard: [woodlandSquirrels], "main-deck": deck } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const [source, other] = p.cards(revokerBell, { zone: "field" }),
      owner = own ? p : q,
      untouched = own ? q : p;
    const target = owner.card(woodlandSquirrels, { zone: "graveyard" });
    const before = game.state;
    expect(() =>
      p.activateAbility(source!, "YGNgrHBAh2-a2", {
        targets: { "target-card": [other!.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(source!, "YGNgrHBAh2-a2", { targets: { "target-card": [target.objectId] } });
    expect(game.state.objects[source!.objectId]!.states.has("rested")).toBe(true);
    expect(owner.zone("graveyard")).toEqual([target]);
    passEffectsStack(game);
    expect(owner.zone("banishment")).toEqual([target]);
    expect(untouched.zone("graveyard")).toHaveLength(1);
    game = restoreImbuedEntry(game);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(game.state.objects[source!.objectId]!.states.has("rested")).toBe(true);
    const current = game.player(p.id);
    expect(() =>
      current.activateAbility(source!, "YGNgrHBAh2-a2", {
        targets: { "target-card": [game.player(untouched.id).zone("graveyard")[0]!.objectId] },
      }),
    ).toThrow();
    for (const bell of [other!, source!]) {
      current.activate(current.cards(breakApart, { zone: "hand" })[0]!, {
        reservePayment: current
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 5)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
        targets: { "target-1": [bell.objectId] },
      });
      expect(game.player(owner.id).zone("banishment")).toContainEqual(target);
      passEffectsStack(game);
      expect(game.state.objects[bell.objectId]!.zone).toBe("banishment");
      expect(game.state.objects[target.objectId]!.zone).toBe(
        bell === source ? "graveyard" : "banishment",
      );
    }
    expect(game.player(owner.id).zone("graveyard")).toContainEqual(target);
  });
}
