import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import type {
  RiftboundClientMatchStateV1,
  RiftboundClientMoveLogV1,
} from "@tcg/riftbound-tabletop";
import { RiftboundMoveLog } from "./RiftboundMoveLog";

afterEach(cleanup);

const log: RiftboundClientMoveLogV1[] = [
  {
    sequence: 1,
    turn: 2,
    playerId: "p1",
    action: "rune",
    audience: "actor",
    text: "Channeled Calm Rune (+1 power)",
  },
  {
    sequence: 2,
    turn: 3,
    playerId: "p1",
    action: "play",
    audience: "actor",
    text: "Played Pit Rookie at Trifarian War Camp (2 energy)",
    cardIds: ["card:9"],
  },
  { sequence: 3, turn: 3, playerId: "p2", action: "pass", audience: "public", text: "Passed" },
];

function clientState(moveLog?: RiftboundClientMoveLogV1[]): RiftboundClientMatchStateV1 {
  return {
    schemaVersion: 1,
    runtimeProfile: "automated-practice",
    players: ["p1", "p2"],
    cards: {
      "card:9": {
        id: "card:9",
        cardId: "ogn-136-298",
        ownerId: "p1",
        controllerId: "p1",
        zone: "discard",
        face: "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      },
    },
    cardDefinitions: {
      "ogn-136-298": { name: "Pit Rookie", cardType: "unit", domains: [] },
    },
    zoneOrder: {},
    scores: { p1: 1, p2: 0 },
    statements: [],
    activity: [],
    moveLog,
    turn: { number: 3, actorId: "p1", startedAt: null },
  };
}

function view(state: RiftboundClientMatchStateV1, viewerId = "p1") {
  return render(
    <MantineProvider>
      <RiftboundMoveLog state={state} viewerId={viewerId} />
    </MantineProvider>,
  );
}

it("renders nothing without a log", () => {
  const { container } = view(clientState());
  expect(container.querySelector(".riftbound-menu-log")).toBeNull();
});

it("starts collapsed with an unread badge and opens from the menu", async () => {
  const { container, rerender } = view(clientState(log));
  const details = container.querySelector<HTMLDetailsElement>(".riftbound-menu-log")!;
  expect(details.open).toBe(false);
  expect(screen.getByText("Match log")).toBeTruthy();
  expect(screen.getByLabelText("3 new log entries")).toBeTruthy();
  await userEvent.click(screen.getByText("Match log"));
  expect(details.open).toBe(true);
  expect(screen.getByText("Passed")).toBeTruthy();
  expect(screen.getByText("Played Pit Rookie at Trifarian War Camp (2 energy)")).toBeTruthy();
  expect(document.querySelectorAll(".riftbound-move-log-private")).toHaveLength(2);
  rerender(
    <MantineProvider>
      <RiftboundMoveLog state={clientState(log)} viewerId="p1" />
    </MantineProvider>,
  );
  expect(screen.queryByLabelText(/new log entries/)).toBeNull();
});

it("labels seats relative to the viewer and shows only the public variant to rivals", async () => {
  const rivalView: RiftboundClientMoveLogV1[] = log.map((entry) =>
    entry.playerId === "p1"
      ? {
          ...entry,
          audience: "public" as const,
          text: entry.text.replace(" (2 energy)", ""),
          cardIds: undefined,
        }
      : entry,
  );
  view(clientState(rivalView), "p2");
  await userEvent.click(screen.getByText("Match log"));
  await screen.findByText("Passed");
  expect(screen.getAllByLabelText("Rival, move")).toHaveLength(2);
  expect(screen.getAllByLabelText("You, move")).toHaveLength(1);
  const publicPlay = screen.getByText("Played Pit Rookie at Trifarian War Camp");
  expect(publicPlay.textContent).not.toContain("(2 energy)");
});

it("keeps the latest opponent reveal across later decisions and clears it on scene reset", () => {
  const publicReveal: RiftboundClientMoveLogV1 = {
    sequence: 4,
    turn: 3,
    playerId: "p1",
    action: "chooseCards",
    audience: "public",
    text: "Revealed Last Rites and drew it into hand. Moved 3 cards to the bottom of the deck",
    revealedCardId: "sfd-150-221",
  };
  const ownReveal = {
    ...publicReveal,
    sequence: 5,
    playerId: "p2",
    revealedCardId: "ogn-204-298",
    text: "Revealed Seal of Discord and drew it into hand",
  };
  const boardLog = (rows: RiftboundClientMoveLogV1[]) => (
    <MantineProvider>
      <RiftboundMoveLog state={clientState(rows)} viewerId="p2" floating />
    </MantineProvider>
  );
  const { rerender } = render(boardLog([...log, publicReveal, ownReveal]));
  expect(screen.getByText("Last reveal").parentElement?.textContent).toContain("Last Rites");
  expect(screen.queryByText("Seal of Discord")).toBeNull();
  rerender(
    boardLog([...log, publicReveal, ownReveal, { ...ownReveal, sequence: 6, playerId: "p1" }]),
  );
  expect(screen.getByText("Last reveal").parentElement?.textContent).toContain("Seal of Discord");
  expect(screen.queryByText("Last Rites")).toBeNull();
  rerender(boardLog(log));
  expect(screen.queryByText("Last reveal")).toBeNull();
});
