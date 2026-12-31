import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "../practice-projection";

export function createTokenArtworkFixture() {
  const game = new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: "token:sand-soldier", location: "battlefield:0" },
          { cardId: "token:mech", location: "battlefield:0", ready: false },
          { cardId: "token:tentacle", location: "battlefield:0" },
          { cardId: "token:shadow-clone" },
          { cardId: "token:bomb" },
        ],
      },
      p2: {
        board: [
          { cardId: "ven-t04", location: "battlefield:1" },
          { cardId: "unl-t02", location: "battlefield:1" },
          { cardId: "unl-t06", location: "battlefield:1" },
          { cardId: "sfd-t03" },
          { cardId: "unl-t07" },
        ],
      },
    },
    ["ogn-280-298", "ogn-294-298"],
  );
  return projectRiftboundPractice(game.state, "p1");
}
