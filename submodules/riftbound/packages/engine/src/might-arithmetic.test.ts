import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, effectiveMight } from "./index.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const resources = () => runes.flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function play(game: RiftboundTestEngine, cardId: string, targets: string[][]) {
  const cost = getGameplayCard(cardId).cost;
  game.playerOne.energy(cost.energy);
  for (let i = 0; i < cost.power; i++) {
    const domain = cost.domains[i % cost.domains.length];
    const rune = runes.find((id) => getGameplayCard(id).domains.includes(domain))!;
    game.playerOne.power(rune);
  }
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
  game.resolveChain();
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}
/** Stand United strengthens a buff to +3; Smoke Screen snapshots -3 before Wallop spends it. */
function negativeUnit(extraHand: string[]) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-053-298", "ogn-053-298", "ogn-093-298", "ogn-146-298", ...extraHand],
        board: [...resources(), { cardId: "ogn-271-298" }, { cardId: "ogn-219-298" }],
      },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    fields,
  );
  const unit = game.id("p1", "ogn-271-298"),
    other = game.id("p1", "ogn-219-298", "board");
  play(game, "ogn-053-298", [[unit]]);
  play(game, "ogn-053-298", [[unit]]);
  expect(strength(game, unit)).toBe(4);
  play(game, "ogn-093-298", [[unit]]);
  expect(strength(game, unit)).toBe(1);
  game.playerOne.play(game.id("p1", "ogn-146-298", "hand"), { targets: [[unit]], costs: [[unit]] });
  game.resolveChain();
  expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0, buff: 0 });
  expect(strength(game, unit)).toBe(0);
  expect(effectiveMight(game.state, game.card(unit))).toBe(-2);
  return { game, unit, other };
}

describe("Might arithmetic and references (Core 143.2, 479.4, 710–711)", () => {
  it("Convergent Mutation increases from the actual negative Might and snapshots the difference", () => {
    const { game, unit, other } = negativeUnit(["ogn-108-298", "ogn-095-298"]);
    play(game, "ogn-108-298", [[unit], [other]]);
    expect(strength(game, unit)).toBe(4);
    play(game, "ogn-095-298", [[other]]);
    expect(strength(game, other)).toBe(3);
    expect(strength(game, unit)).toBe(4);
    game.playerOne.endTurn();
    expect(strength(game, unit)).toBe(1);
  });

  it("an increase-to never reduces a stronger unit to a negative comparison unit's Might", () => {
    const { game, unit, other } = negativeUnit(["ogn-108-298"]);
    play(game, "ogn-108-298", [[other], [unit]]);
    expect(strength(game, other)).toBe(4);
    expect(strength(game, unit)).toBe(0);
  });

  it("doubling negative Might adds zero without erasing the existing reduction", () => {
    const { game, unit } = negativeUnit(["ogn-069-298", "ogn-058-298", "ogn-058-298"]);
    play(game, "ogn-069-298", [[unit]]);
    expect(strength(game, unit)).toBe(0);
    play(game, "ogn-058-298", [[unit]]);
    expect(strength(game, unit)).toBe(0);
    play(game, "ogn-058-298", [[unit]]);
    expect(strength(game, unit)).toBe(2);
  });

  it("a minimum-limited reduction does not raise negative Might to its minimum", () => {
    const { game, unit } = negativeUnit(["ogn-095-298", "ogn-058-298", "ogn-058-298"]);
    play(game, "ogn-095-298", [[unit]]);
    play(game, "ogn-058-298", [[unit]]);
    expect(strength(game, unit)).toBe(0);
    play(game, "ogn-058-298", [[unit]]);
    expect(strength(game, unit)).toBe(2);
  });

  it("damage equal to a negative Might reference deals zero", () => {
    const { game, unit } = negativeUnit(["ogn-260-298"]);
    const enemy = game.id("p2", "ogn-088-298");
    play(game, "ogn-260-298", [[unit], [enemy]]);
    expect(game.card(enemy)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0 });
  });

  it("negative Might contributes zero to a combat pool without reducing its allies' damage", () => {
    const { game, unit, other } = negativeUnit([]);
    const enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([unit, other], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([enemy]);
    game.playerTwo.assignDamage([unit, other]);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: enemy, amount: 4 }),
    );
    expect(game.card(enemy).zone).toBe("board");
    expect(game.card(unit).zone).toBe("removed");
  });

  it("a negative-Might unit survives undamaged but dies to one damage", () => {
    const { game, unit } = negativeUnit(["ogn-133-298"]);
    game.playerOne.move([unit], "battlefield:0");
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0 });
    play(game, "ogn-133-298", []);
    expect(game.card(unit).zone).toBe("removed");
  });

  it.each(["ogn-028-298", "ogn-109-298", "ogs-004-024"])(
    "%s uses printed Might outside the board and current Might after entering",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            points: 3,
            hand: [cardId, "ogn-104-298"],
            trash: ["ogn-219-298", "ogn-219-298"],
            board: resources(),
          },
        },
        fields,
      );
      const unit = game.id("p1", cardId, "hand"),
        printed = getGameplayCard(cardId).might!;
      expect(strength(game, unit)).toBe(printed);
      play(game, cardId, []);
      expect(strength(game, unit)).toBeGreaterThan(printed);
      play(game, "ogn-104-298", [[unit]]);
      expect(game.card(unit).zone).toBe("hand");
      expect(strength(game, unit)).toBe(printed);
    },
  );
});
