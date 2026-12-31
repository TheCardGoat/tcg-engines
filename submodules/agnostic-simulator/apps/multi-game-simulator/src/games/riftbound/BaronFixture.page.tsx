import { useMemo, useRef, useState } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { RiftboundTestEngine, type PlayerId } from "@tcg/riftbound-engine";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundSoundPreview } from "./fixtures/RiftboundSoundPreview";

/** Deterministic QA setup; every transition uses public engine actions. */
function createScenario() {
  const sevenHand = new URLSearchParams(window.location.search).get("hand") === "7";
  return new RiftboundTestEngine(
    {
      p1: {
        legend: "ogn-255-298",
        champion: "ogn-119-298",
        hand: [
          "unl-147-219",
          "unl-147a-219",
          "ogn-104-298",
          "ogn-094-298",
          ...(sevenHand ? ["ogn-094-298", "ogn-104-298", "ogn-094-298", "ogn-104-298"] : []),
        ],
        board: [
          ...Array.from({ length: 30 }, () => ({ cardId: "ogn-166-298" })),
          { cardId: "ogn-089-298" },
          { cardId: "ogn-219-298", location: "battlefield:0" },
        ],
      },
      p2: {
        legend: "ogn-247-298",
        champion: "ogn-039-298",
        board: [{ cardId: "ogn-219-298", location: "battlefield:1" }],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

export function BaronFixturePage() {
  const game = useRef<RiftboundTestEngine | null>(null);
  if (!game.current) game.current = createScenario();
  const engine = game.current;
  const [state, setState] = useState(() => engine.state);
  const [viewer, setViewer] = useState<PlayerId>("p1");
  const [generation, setGeneration] = useState(0);
  const board = useMemo(() => projectRiftboundPractice(state, viewer), [state, viewer]);
  const run = (action: () => void) => {
    action();
    setState(engine.state);
  };
  const pit = state.battlefields.find((field) => field.cardId === "unl-t01");
  const baron = Object.values(state.cards).find(
    (card) => card.cardId === "unl-147-219" && card.zone === "board",
  );
  const canHide =
    pit?.controller === "p1" &&
    state.players.p1.hand.some((id) => state.cards[id]?.cardId === "ogn-094-298");
  return (
    <RiftboundTabletop
      sessionKey={`baron-fixture:${generation}`}
      state={board}
      viewerId={viewer}
      readOnly
      defaultSidebarOpen
      sidebarExtra={
        <Stack gap="sm">
          <RiftboundSoundPreview />
          <Text fw={600}>Baron Nashor · entrance test</Text>
          <Text size="xs">Public engine actions: create, conquer, hide, return, and replay.</Text>
          <Text role="status" size="sm">
            {state.showdown
              ? "Showdown at Baron Pit"
              : `${state.battlefields.length} battlefields · ${state.players.p1.points} points`}
          </Text>
          <Button
            disabled={
              !!state.showdown ||
              !Object.values(state.cards).some(
                (card) => card.owner === "p1" && card.zone === "champion",
              )
            }
            onClick={() =>
              run(() => {
                engine.playerOne.energy(3).power("ogn-089-298", 1).play("ogn-119-298");
                engine.settle({ triggerOrder: "listed" });
              })
            }
          >
            Play chosen champion
          </Button>
          <Button
            disabled={!!pit}
            onClick={() =>
              run(() => {
                engine.playerOne.energy(10).power("ogn-166-298", 3).play("unl-147-219");
                engine.settle({ triggerOrder: "listed" });
              })
            }
          >
            Play Baron Nashor
          </Button>
          <Button
            disabled={!state.showdown}
            onClick={() =>
              run(() => {
                engine.settle({ showdown: true, triggerOrder: "listed" });
              })
            }
          >
            Resolve showdown
          </Button>
          <Button
            disabled={!canHide || !!state.showdown}
            onClick={() =>
              run(() => {
                engine.playerOne.power("ogn-089-298", 1).hide("ogn-094-298", pit!.id);
              })
            }
          >
            Hide card at Baron Pit
          </Button>
          <Button
            disabled={!baron || !!state.showdown}
            onClick={() =>
              run(() => {
                engine.playerOne.energy(1).play("ogn-104-298", { targets: [[baron!.id]] });
                engine.settle({ triggerOrder: "listed" });
              })
            }
          >
            Return Baron to hand
          </Button>
          <Button
            disabled={
              !pit ||
              !!state.showdown ||
              !state.players.p1.hand.some((id) => state.cards[id]?.cardId === "unl-147a-219")
            }
            onClick={() =>
              run(() => {
                engine.playerOne.energy(10).power("ogn-166-298", 3).play("unl-147a-219");
                engine.settle({ triggerOrder: "listed" });
              })
            }
          >
            Play second Baron
          </Button>
          <Group>
            <Button variant="light" onClick={() => setViewer(viewer === "p1" ? "p2" : "p1")}>
              View as {viewer === "p1" ? "opponent" : "creator"}
            </Button>
            <Button
              variant="light"
              onClick={() => {
                game.current = createScenario();
                setState(game.current.state);
                setGeneration((n) => n + 1);
              }}
            >
              Reset entrance
            </Button>
          </Group>
        </Stack>
      }
    />
  );
}
