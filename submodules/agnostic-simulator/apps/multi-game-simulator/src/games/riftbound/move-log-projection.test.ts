import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { projectRiftboundMoveLog } from "./move-log-projection";

const rookie = "ogn-136-298", // Pit Rookie: playing it asks for a friendly buff target
  bird = "ogn-216-298", // Soaring Scout
  order = "ogn-214-298",
  calm = "ogn-042-298";

function engine() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [rookie],
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: order })),
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
          { cardId: bird, location: "battlefield:0" },
        ],
      },
      p2: {},
    },
    ["ogn-294-298", "ogn-297-298"],
  );
}

describe("riftbound move log projection", () => {
  it("keeps mulligan identities private to the acting viewer", () => {
    const game = engine();
    const card = game.id("p1", rookie, "hand");
    const state = game.state;
    state.moveLog = [
      {
        sequence: 1,
        turn: 1,
        player: "p1",
        action: "mulligan",
        private: { text: "Mulliganed Pit Rookie", cardIds: [card] },
        public: { text: "Mulliganed 1 card" },
      },
    ];
    const actor = projectRiftboundPractice(state, "p1");
    const rival = projectRiftboundPractice(state, "p2");
    expect(actor.moveLog?.[0]).toMatchObject({
      audience: "actor",
      text: "Mulliganed Pit Rookie",
      cardIds: [card],
    });
    expect(projectRiftboundMoveLog(actor, "p1")[0]?.sourceKey).toBe(
      "riftbound.move.mulligan.actor",
    );
    expect(rival.moveLog?.[0]).toMatchObject({ audience: "public", text: "Mulliganed 1 card" });
    expect(rival.moveLog?.[0]?.cardIds).toBeUndefined();
  });
  it("shows both players the public play and payment", () => {
    const game = engine();
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", rookie, "hand"), { location: "battlefield:0" });
    if (game.state.prompt?.type === "targets")
      game.playerOne.chooseTargets([[game.id("p1", bird, "board")]]);
    const forP1 = projectRiftboundPractice(game.state, "p1");
    const forP2 = projectRiftboundPractice(game.state, "p2");
    expect(forP1.moveLog!.length).toBeGreaterThanOrEqual(6);
    const playedP1 = forP1.moveLog!.find((entry) => entry.action === "play")!;
    expect(playedP1.audience).toBe("public");
    expect(playedP1.text).toBe("Played Pit Rookie at Trifarian War Camp. Spent 2 energy");
    const playedP2 = forP2.moveLog!.find((entry) => entry.action === "play")!;
    expect(playedP2.sequence).toBe(playedP1.sequence);
    expect(playedP2.audience).toBe("public");
    expect(playedP2.text).toBe(playedP1.text);
    const routineForP2 = forP2.moveLog!.filter((entry) => entry.action === "rune");
    expect(routineForP2.every((entry) => entry.audience === "public")).toBe(true);
  });

  it("maps entries to viewer-relative event-log rows with resolved cards", () => {
    const game = engine();
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", rookie, "hand"), { location: "battlefield:0" });
    if (game.state.prompt?.type === "targets")
      game.playerOne.chooseTargets([[game.id("p1", bird, "board")]]);
    const rows = projectRiftboundMoveLog(projectRiftboundPractice(game.state, "p1"), "p1");
    expect(rows.map((row) => row.id)).toEqual(
      projectRiftboundPractice(game.state, "p1").moveLog!.map(
        (entry) => `riftbound-move-${entry.sequence}`,
      ),
    );
    const played = rows.find((row) => row.sourceKey === "riftbound.move.play")!;
    expect(played).toBeDefined();
    expect(played.seatId).toBe("player");
    expect(played.tags).toEqual(["move"]);
    expect(played.importance).toBe("normal");
    expect(played.cardRefs).toContainEqual({
      entityId: game.id("p1", rookie),
      definitionId: rookie,
      name: "Pit Rookie",
    });
    const runeRows = rows.filter((row) => row.tags.length === 1 && row.tags[0] === "move");
    expect(runeRows.some((row) => row.importance === "routine")).toBe(true);
    const forRival = projectRiftboundMoveLog(projectRiftboundPractice(game.state, "p2"), "p2").find(
      (row) => row.sourceKey === "riftbound.move.play",
    );
    expect(forRival?.seatId).toBe("opponent");
    expect(forRival?.message).toBe(played.message);
  });
});
