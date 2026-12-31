import { useEffect, useMemo, useState } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  riftboundAutomatedViewerSchema,
  type RiftboundAutomatedViewer,
} from "@tcg/riftbound-server-adapter/automated-view-contract";
import fixture from "./fixtures/hosted-automated.json";
import { projectRiftboundHosted } from "./hosted-projection";
import { useHostedPresentation } from "./use-hosted-presentation";
import { ProjectedSpellFocus } from "./AutomatedSpellFocus";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { RiftboundDecisionLayout } from "./RiftboundDecisionLayout";

import { observeManualMotion } from "./manual-motion-diagnostics";
import { observeSimulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";

/** Deliberate public snapshot transitions: presentation QA, not a local rules engine. */
export function hostedPresentationFixture(): RiftboundAutomatedViewer {
  const state = riftboundAutomatedViewerSchema.parse(fixture.view);
  state.game.cards.push({
    id: "fixture:unit",
    cardId: "ogn-136-298",
    owner: "p1",
    controller: "p1",
    zone: "board",
    location: "p1:base",
    ready: true,
    buff: 0,
    damage: 0,
  });
  state.game.cards.push({
    id: "fixture:spell",
    cardId: "ogn-009-298",
    owner: "p1",
    controller: "p1",
    zone: "chain",
    ready: true,
    buff: 0,
    damage: 0,
  });
  state.game.cards.push({
    id: "fixture:gear",
    cardId: "ogn-017-298",
    owner: "p1",
    controller: "p1",
    zone: "board",
    location: "p1:base",
    ready: true,
    buff: 0,
    damage: 0,
  });
  state.game.cards.push({
    id: "fixture:other",
    cardId: "ogn-088-298",
    owner: "p2",
    controller: "p2",
    zone: "board",
    location: "p2:base",
    ready: true,
    buff: 0,
    damage: 0,
  });
  state.game.phase = "main";
  state.presentation = {
    decisionOwner: "p2",
    lastEventSequence: 0,
    events: [],
    pending: { id: "fixture:chain", card: "fixture:spell", controller: "p1", resolving: false },
  };
  return state;
}

export function HostedPresentationFixturePage() {
  const [state, setState] = useState(hostedPresentationFixture);
  const [trace, setTrace] = useState<unknown[]>([]);
  useEffect(() => {
    const append = (entry: unknown) => setTrace((previous) => [...previous.slice(-39), entry]);
    const stopMotion = observeManualMotion(append);
    const stopAudio = observeSimulatorAudioDebug(append);
    return () => {
      stopMotion();
      stopAudio();
    };
  }, []);
  const presentation = useHostedPresentation("p1");
  const board = useMemo(() => projectRiftboundHosted(state, "p1"), [state]);
  const target = state.game.cards.find(
    (card) => card.zone === "board" && getGameplayCard(card.cardId).kind === "unit",
  );
  const update = (change: (next: RiftboundAutomatedViewer) => void, sync = false) => {
    const next = structuredClone(state);
    next.stateVersion += 1;
    next.presentation!.events = [];
    change(next);
    presentation.accept(
      state,
      riftboundAutomatedViewerSchema.parse(next),
      sync ? "state_sync" : "state_update",
    );
    setState(next);
  };
  const event = (
    next: RiftboundAutomatedViewer,
    value: Omit<
      NonNullable<RiftboundAutomatedViewer["presentation"]>["events"][number],
      "sequence"
    >,
  ) => {
    const data = next.presentation!;
    data.events.push({ ...value, sequence: ++data.lastEventSequence });
  };
  return (
    <div style={{ position: "relative", height: "100vh" }}>
      {presentation.overlay}
      <RiftboundDecisionLayout
        board={
          <div style={{ position: "relative", height: "100%" }}>
            <ProjectedSpellFocus
              effectsPending={presentation.effectsPending}
              pending={state.presentation?.pending}
              queued={state.presentation?.queued}
              board={board}
            />
            <RiftboundTabletop
              state={presentation.heldBoard ?? board}
              viewerId="p1"
              readOnly
              animateReadOnly={presentation.animate}
              captureTransitionRef={presentation.captureTransitionRef}
              feedbackCues={[]}
              decisionOwner={state.presentation?.decisionOwner}
              sessionKey="hosted-presentation-fixture"
            />
          </div>
        }
      >
        <Stack gap="xs">
          <Text fw={700}>Hosted presentation QA</Text>
          <Text role="status">Revision {state.stateVersion}</Text>
          <Text size="xs">Public snapshot fixture. Buttons test presentation, not card rules.</Text>
          <Group gap="xs">
            {([1, 2] as const).map((count) => (
              <Button
                key={count}
                size="xs"
                disabled={state.game.players.p1.deckCount < count}
                onClick={() =>
                  update((next) => {
                    const player = next.game.players.p1;
                    for (let i = 0; i < count; i++) {
                      const drawn = {
                        ...player.hand![0]!,
                        id: `fixture:draw:${next.stateVersion}:${i}`,
                      };
                      player.hand!.push(drawn);
                      player.handCount++;
                      player.deckCount--;
                      event(next, { type: "draw", player: "p1", card: drawn.id });
                    }
                  })
                }
              >
                Draw {count}
              </Button>
            ))}
            {(["deck", "runeDeck"] as const).map((deck) => (
              <Button
                key={deck}
                size="xs"
                onClick={() =>
                  update((next) => {
                    event(next, { type: "shuffled", player: "p2", deck });
                  })
                }
              >
                {deck === "deck" ? "Shuffle opponent deck" : "Shuffle opponent rune deck"}
              </Button>
            ))}
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  next.game.players.p2.handCount += 1;
                  next.game.players.p2.deckCount -= 1;
                  event(next, { type: "draw", player: "p2" });
                })
              }
            >
              Opponent draws
            </Button>
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  event(next, { type: "draw", player: "p2" });
                  event(next, { type: "draw", player: "p2" });
                  event(next, { type: "handReplaced", player: "p2", amount: 2 });
                })
              }
            >
              Replace opponent hand
            </Button>
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  next.game.players.p1.energy += 1;
                })
              }
            >
              Gain Energy
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  const destination =
                    card.location === "battlefield:0" ? "p1:base" : "battlefield:0";
                  card.location = destination;
                  card.buff += 1;
                  next.effectiveMightByCard[card.id] =
                    (next.effectiveMightByCard[card.id] ??
                      getGameplayCard(card.cardId).might ??
                      0) + 1;
                  event(next, { type: "moved", card: card.id, location: destination });
                  event(next, { type: "mightChanged", card: card.id, amount: 1 });
                })
              }
            >
              Move and buff unit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  card.ready = !card.ready;
                  event(next, { type: card.ready ? "readied" : "exhausted", card: card.id });
                })
              }
            >
              {target?.ready ? "Exhaust unit" : "Ready unit"}
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  card.buff += 1;
                  next.effectiveMightByCard[card.id] =
                    (next.effectiveMightByCard[card.id] ??
                      getGameplayCard(card.cardId).might ??
                      0) + 1;
                  event(next, { type: "mightChanged", card: card.id, amount: 1 });
                })
              }
            >
              Buff unit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  event(next, { type: "damage", card: target!.id, amount: 2 });
                  event(next, { type: "damage", card: target!.id, amount: 1 });
                  event(next, { type: "killed", card: target!.id });
                  for (const card of next.game.cards)
                    if (card.id === target!.id || card.id === "fixture:spell") card.zone = "trash";
                  next.presentation!.pending = undefined;
                  next.presentation!.decisionOwner = "p1";
                })
              }
            >
              Damage then remove
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  const destination =
                    card.location === "battlefield:0" ? "p1:base" : "battlefield:0";
                  event(next, { type: "moved", card: card.id, location: destination });
                  event(next, { type: "damage", card: card.id, amount: 3 });
                  event(next, { type: "killed", card: card.id });
                  card.location = destination;
                  card.zone = "trash";
                  card.damage = 3;
                  next.presentation!.pending = undefined;
                  next.presentation!.decisionOwner = "p1";
                })
              }
            >
              Move, hit, then remove
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  const start = card.location === "battlefield:0" ? "battlefield:0" : "p1:base";
                  const destination = start === "battlefield:0" ? "p1:base" : "battlefield:0";
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "moved", card: card.id, location: destination });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "moved", card: card.id, location: start });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.damage += 3;
                })
              }
            >
              Hit, move, hit, return, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "buffed", card: card.id, amount: 1 });
                  event(next, { type: "mightChanged", card: card.id, amount: 1 });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "healed", card: card.id, amount: 1 });
                  event(next, { type: "stunned", card: card.id });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.damage += 2;
                  card.buff += 1;
                  card.stunned = true;
                  next.effectiveMightByCard[card.id] =
                    (next.effectiveMightByCard[card.id] ??
                      getGameplayCard(card.cardId).might ??
                      0) + 1;
                })
              }
            >
              Hit, buff, hit, heal, stun, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  card.location = "battlefield:0";
                  card.buff += 1;
                  card.stunned = true;
                  card.damage += 1;
                  next.effectiveMightByCard[card.id] =
                    (next.effectiveMightByCard[card.id] ??
                      getGameplayCard(card.cardId).might ??
                      0) + 1;
                  event(next, { type: "moved", card: card.id, location: "battlefield:0" });
                  event(next, { type: "buffed", card: card.id, amount: 1 });
                  event(next, { type: "mightChanged", card: card.id, amount: 1 });
                  event(next, { type: "stunned", card: card.id });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                })
              }
            >
              Move, buff, stun, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  const original = card.controller;
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, {
                    type: "controlChanged",
                    card: card.id,
                    player: original === "p1" ? "p2" : "p1",
                  });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "controlChanged", card: card.id, player: original });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.damage += 3;
                })
              }
            >
              Hit, change control, hit, restore, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  const gear = next.game.cards.find((card) => card.id === "fixture:gear")!;
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "attached", card: gear.id, source: card.id });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "detached", card: gear.id, source: card.id });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  gear.location = card.location;
                  card.damage += 3;
                })
              }
            >
              Hit, attach, hit, detach, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  event(next, { type: "exhausted", card: card.id });
                  event(next, { type: "readied", card: card.id });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.ready = true;
                  card.damage += 1;
                })
              }
            >
              Exhaust, ready, hit
            </Button>
            <Button
              size="xs"
              disabled={!target}
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === target!.id)!;
                  event(next, { type: "buffed", card: card.id, amount: 1 });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  event(next, { type: "mightChanged", card: card.id, amount: 2 });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.buff += 1;
                  card.damage += 2;
                  next.effectiveMightByCard[card.id] =
                    (next.effectiveMightByCard[card.id] ??
                      getGameplayCard(card.cardId).might ??
                      0) + 2;
                })
              }
            >
              Buff, hit, Might gain, hit
            </Button>
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === "fixture:unit");
                  const other = next.game.cards.find((card) => card.id === "fixture:other")!;
                  if (!card || card.zone !== "board") return;
                  event(next, { type: "returned", card: card.id, player: card.owner });
                  event(next, { type: "damage", card: other.id, amount: 1 });
                  card.zone = "hand";
                  card.location = undefined;
                  other.damage += 1;
                })
              }
            >
              Return unit, hit other
            </Button>
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === "fixture:other");
                  const unit = next.game.cards.find((card) => card.id === "fixture:unit")!;
                  if (!card || card.zone !== "board" || unit.zone !== "board") return;
                  event(next, { type: "returned", card: card.id, player: card.owner });
                  event(next, { type: "damage", card: unit.id, amount: 1 });
                  next.game.cards = next.game.cards.filter((item) => item.id !== card.id);
                  next.game.players.p2.handCount += 1;
                  unit.damage += 1;
                })
              }
            >
              Return opponent, hit unit
            </Button>
            <Button
              size="xs"
              onClick={() =>
                update((next) => {
                  const card = next.game.cards.find((card) => card.id === "fixture:other");
                  if (!card || card.zone !== "board") return;
                  event(next, { type: "returned", card: card.id, player: card.owner });
                  event(next, {
                    type: "played",
                    card: card.id,
                    player: card.controller,
                    location: "p2:base",
                    arrival: {
                      damage: 0,
                      buff: 0,
                      ready: false,
                      stunned: false,
                      empowered: 0,
                      might: getGameplayCard(card.cardId).might ?? 0,
                    },
                  });
                  event(next, { type: "damage", card: card.id, amount: 1 });
                  card.ready = false;
                  card.damage = 1;
                  card.buff = 0;
                })
              }
            >
              Return opponent, replay, hit
            </Button>
            <Button size="xs" onClick={() => update(() => {}, true)}>
              Silent resync
            </Button>
            <Button
              size="xs"
              onClick={() => {
                presentation.reset();
                setState(hostedPresentationFixture());
              }}
            >
              Reset fixture
            </Button>
          </Group>
          <details>
            <summary>Motion and audio trace</summary>
            <Button size="xs" onClick={() => setTrace([])}>
              Clear trace
            </Button>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 10 }}>
              {JSON.stringify(trace, null, 2)}
            </pre>
          </details>
        </Stack>
      </RiftboundDecisionLayout>
    </div>
  );
}
