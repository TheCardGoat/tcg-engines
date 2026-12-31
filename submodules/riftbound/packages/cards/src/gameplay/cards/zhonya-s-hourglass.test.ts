import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  choose,
  fields,
  resources,
  play,
  settle,
  hourglass,
  vengeance,
  basic,
} from "../testing/zhonyas-hourglass.ts";

describe("kills", () => {
  it("resolves both players' Hourglasses in turn order before the unprotected units die", () => {
    const first = "ogn-219-298";
    const second = "ogn-049-298";
    const power = "ogn-123-298";
    const army = (location: "battlefield:0" | "battlefield:1") => [
      { cardId: hourglass },
      { cardId: first, location },
      { cardId: second, location },
    ];
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [power], board: [...resources(), ...army("battlefield:0")] },
        p2: { board: army("battlefield:1") },
      },
      fields,
    );
    play(game, power);
    settle(game);
    const victims = [game.id("p1", second), game.id("p2", first)];
    const saved = [game.id("p1", first), game.id("p2", second)];
    for (const [index, player] of (["p1", "p2"] as const).entries()) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "deathReplacement") throw new Error("Expected a replacement choice");
      expect(prompt.player).toBe(player);
      expect(prompt.options.map((option) => option.unit).sort()).toEqual(
        [saved[index], victims[index]].sort(),
      );
      choose(game, saved[index]!, game.id(player, hourglass));
      settle(game);
    }
    const consequences = game.state.events.filter(
      (event) =>
        event.type === "deathReplaced" ||
        (event.type === "killed" && victims.includes(event.card!)),
    );
    expect(consequences.slice(0, 2)).toMatchObject([
      { type: "deathReplaced", player: "p1", card: saved[0] },
      { type: "deathReplaced", player: "p2", card: saved[1] },
    ]);
    expect(
      consequences
        .slice(2)
        .map((event) => event.card)
        .sort(),
    ).toEqual([...victims].sort());
    for (const victim of victims) expect(game.card(victim).zone).toBe("trash");
    for (const [index, player] of (["p1", "p2"] as const).entries())
      expect(game.card(saved[index]!)).toMatchObject({
        zone: "board",
        location: `${player}:base`,
        damage: 0,
        ready: false,
      });
  });

  it.each(["ogn-219-298", "ogn-049-298"])(
    "lets the Hourglass controller save %s from simultaneous lethal damage across battlefields",
    (survivor) => {
      const game = basic();
      const victims = ["ogn-219-298", "ogn-049-298"].map((id) => game.id("p2", id, "board"));
      const saved = game.id("p2", survivor, "board");
      const gear = game.id("p2", hourglass, "board");
      play(game, "ogn-123-298");
      settle(game);
      const prompt = game.state.prompt;
      if (prompt?.type !== "deathReplacement") throw new Error("Expected a replacement choice");
      expect(prompt.player).toBe("p2");
      expect(prompt.options.map((option) => option.unit).sort()).toEqual([...victims].sort());
      expect(prompt.options.every((option) => option.source === gear)).toBe(true);
      const option = prompt.options.find((candidate) => candidate.unit === saved)!;
      const action = {
        type: "chooseDeathReplacement" as const,
        unit: saved,
        replacement: option.id,
      };
      expect(applyAction(game.state, "p1", action).ok).toBe(false);
      game.act("p2", action);
      settle(game);
      expect(game.card(saved)).toMatchObject({
        zone: "board",
        location: "p2:base",
        damage: 0,
        ready: false,
      });
      const killed = victims.find((id) => id !== saved)!;
      expect(game.card(killed).zone).toBe("trash");
      expect(game.card(gear).zone).toBe("trash");
      expect(game.state.events.filter((event) => event.type === "deathReplaced")).toHaveLength(1);
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        player: "p1",
        trigger: { subject: { id: killed } },
      });
    },
  );

  it("kills the gear instead and heals, exhausts and recalls without changing unit incarnation or buffs", () => {
    const game = basic(),
      unit = game.id("p2", "ogn-219-298", "board"),
      source = game.id("p2", hourglass),
      version = game.state.cards[unit].version;
    play(game, vengeance, [[unit]]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[unit]).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
      damage: 0,
      version,
    });
    expect(game.state.cards[source].zone).toBe("trash");
    expect(game.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toEqual([
      expect.objectContaining({ card: source, actor: "p2", source, spell: false }),
    ]);
    expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
  });
});
