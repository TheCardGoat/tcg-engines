import { cardStateGroups, populateCardStatesFixture } from "./fixtures/cardStatesFixture";
import { riftboundCardsByPrintingId, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { environmentFixtureCards } from "./fixtures/environmentFixtureCards";
import { lazy, Suspense, useEffect, useState } from "react";

import {
  createPopulatedFixtureState,
  createRuneResourceFixture,
} from "./fixtures/manual-fixture-state";
export {
  createFixtureState,
  createPopulatedFixtureState,
  createRuneResourceFixture,
} from "./fixtures/manual-fixture-state";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import {
  manualBranch,
  manualRevision,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";

const BaronFixture = lazy(() =>
  import("./BaronFixture.page").then((m) => ({ default: m.BaronFixturePage })),
);
export function RiftboundFixturesPage() {
  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("fixture") === "baron"
  )
    return (
      <Suspense fallback={<p>Loading fixture…</p>}>
        <BaronFixture />
      </Suspense>
    );
  return <StandardRiftboundFixturesPage />;
}
function StandardRiftboundFixturesPage() {
  const [isClientReady, setIsClientReady] = useState(false);
  useEffect(() => setIsClientReady(true), []);
  const [state, setState] = useState<RiftboundClientMatchStateV1>(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("fixture") === "card-states"
      ? populateCardStatesFixture(withReadingData(createRuneResourceFixture("pool")))
      : createRuneResourceFixture("mixed"),
  );

  const [readOnly, setReadOnly] = useState(false);
  const [missingArt, setMissingArt] = useState(false);
  const [runeScenario, setRuneScenario] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("fixture") === "card-states"
      ? "pool"
      : "mixed",
  );
  const [viewerId, setViewerId] = useState("p1");
  const [replayStep, setReplayStep] = useState(1);
  const focusCard = state.cards[`fixture-${viewerId}-0`]!;
  const tabletop = (
    <RiftboundTabletop
      sessionKey={`riftbound:animation-fixtures:${viewerId}`}
      state={withReadingData(
        readOnly && replayStep === 0 ? createPopulatedFixtureState() : state,
        missingArt,
      )}
      viewerId={viewerId}
      readOnly={readOnly}
      replayControls={
        readOnly ? (
          <nav className="riftbound-replay-actions" aria-label="Replay fixture navigation">
            <button type="button" disabled={replayStep === 0} onClick={() => setReplayStep(0)}>
              Previous
            </button>
            <span>{replayStep + 1} / 2</span>
            <button type="button" disabled={replayStep === 1} onClick={() => setReplayStep(1)}>
              Next
            </button>
          </nav>
        ) : undefined
      }
      onAction={(action) =>
        setState((current) => reduceRiftboundClientMatchStateV1(current!, action))
      }
      renderActionControls={(dispatch) => (
        <div className="riftbound-actions" data-testid="riftbound-animation-controls">
          <strong>Playmat fixtures</strong>
          <button
            type="button"
            onClick={() => {
              setReadOnly(false);
              setMissingArt(false);
              setRuneScenario("pool");
              setState(
                populateCardStatesFixture(withReadingData(createRuneResourceFixture("pool"))),
              );
            }}
          >
            All card states · reset
          </button>
          <details>
            <summary>All card states guide</summary>
            <p>
              Examples are listed in zone order; dense rows wrap. Select a card and Inspect to read
              its example name or change its markers. Switch player to edit the other side.
            </p>
            {cardStateGroups.map((group) => (
              <div key={`${group.owner}:${group.zone}`}>
                <strong>{group.label}</strong>
                <ol>
                  {group.examples.map((example) => (
                    <li key={example.label}>{example.label}</li>
                  ))}
                </ol>
              </div>
            ))}
            <p>
              Battlefield II also has a Hidden card for each player. Use Artwork unavailable to
              compare the textual fallback. These are visual test cases, not a legal game setup.
            </p>
          </details>
          <a href="/riftbound/simulator/tests/manual-actions">
            Manual actions · board, motion and SFX fixtures
          </a>
          <label>
            Rune test setup
            <select
              aria-label="Rune test setup"
              value={runeScenario}
              onChange={(event) => {
                setRuneScenario(event.target.value);
                setState(createRuneResourceFixture(event.target.value));
              }}
            >
              <option value="mixed">Mixed domains · empty pool</option>
              <option value="pool">Unspent Energy, Power + Universal</option>
              <option value="exhausted">All runes exhausted</option>
              <option value="empty">Empty board · channel from deck</option>
              <option value="crowded">12 runes · all domains + full pool</option>
            </select>
          </label>
          <p>
            Choose a rune setup to reset resources for both players. Tap the widget above the runes
            to inspect capacity, spend from the pool, or add resources from an effect.
          </p>
          <label>
            Battlefield environment
            <select
              aria-label="Battlefield environment"
              defaultValue=""
              onChange={(event) => {
                const chosen = environmentFixtureCards.find(
                  (card) => card.id === event.target.value,
                );
                if (!chosen) return;
                setState((current) => {
                  const next = structuredClone(current);
                  next.cardDefinitions[chosen.id] = chosen.definition;
                  for (const card of Object.values(next.cards)) {
                    if (card.zone === "battlefields") card.cardId = chosen.id;
                  }
                  return next;
                });
              }}
            >
              <option value="" disabled>
                Choose scenery
              </option>
              {environmentFixtureCards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.definition.name}
                </option>
              ))}
            </select>
          </label>
          {([0, 3, 8] as const).map((count) => (
            <button
              type="button"
              key={count}
              onClick={() =>
                setState((current) => {
                  const next = structuredClone(current);
                  for (const player of next.players)
                    for (const zone of ["play", "battlefieldTwo"] as const) {
                      const template = Object.values(next.cards).find(
                        (card) =>
                          card.ownerId === player &&
                          next.cardDefinitions[card.cardId]?.cardType === "Unit",
                      )!;
                      for (const card of Object.values(next.cards))
                        if (card.ownerId === player && card.zone === zone) card.zone = "deck";
                      next.zoneOrder[`${player}:${zone}`] = [];
                      for (let i = 0; i < count; i++) {
                        const id = `environment-${player}-${zone}-${i}`;
                        next.cards[id] = { ...template, id, zone, face: "up", rotation: 0 };
                        next.zoneOrder[`${player}:${zone}`]!.push(id);
                      }
                    }
                  return next;
                })
              }
            >
              {count === 0
                ? "Empty battlefields"
                : count === 3
                  ? "Typical battlefields"
                  : "Crowded battlefields"}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setRuneScenario("mixed");
              setState(createRuneResourceFixture("mixed"));
            }}
          >
            Populated board
          </button>
          <button type="button" onClick={() => setState(createTabletopMarkersFixture())}>
            Buffs, gear & hidden
          </button>
          <button type="button" onClick={() => setState(createPopulatedFixtureState(10))}>
            Crowded bases
          </button>
          <button type="button" onClick={() => setMissingArt((value) => !value)}>
            {missingArt ? "Restore artwork" : "Artwork unavailable"}
          </button>
          <button type="button" onClick={() => setReadOnly((value) => !value)}>
            {readOnly ? "Exit read-only preview" : "Read-only preview"}
          </button>
          <button
            type="button"
            onClick={() => setViewerId((value) => (value === "p1" ? "p2" : "p1"))}
          >
            Switch player
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            onClick={() =>
              setState((current) => {
                const next = structuredClone(current);
                for (const player of next.players) {
                  const template = Object.values(next.cards).find(
                    (card) => card.ownerId === player && card.zone === "champion",
                  )!;
                  for (let i = 0; i < 9; i++) {
                    const id = `fan-preview-${player}-${i}`;
                    if (next.cards[id]) continue;
                    next.cards[id] = { ...template, id, zone: "hand", face: "up", counters: {} };
                    (next.zoneOrder[`${player}:hand`] ??= []).push(id);
                  }
                }
                return next;
              })
            }
          >
            Hand overflow
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            data-testid="riftbound-rotate"
            data-current-rotation={focusCard.rotation}
            onClick={() =>
              dispatch({
                type: "rotate",
                cardId: focusCard.id,
                rotation: focusCard.rotation === 90 ? 0 : 90,
              })
            }
          >
            Ready / rest
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            data-testid="riftbound-flip"
            onClick={() =>
              dispatch({
                type: "set_face",
                cardId: focusCard.id,
                face: focusCard.face === "up" ? "down" : "up",
              })
            }
          >
            Flip card
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            data-testid="riftbound-counter"
            onClick={() =>
              dispatch({
                type: "set_counter",
                cardId: focusCard.id,
                counter: "might",
                value: (focusCard.counters.might ?? 0) + 1,
              })
            }
          >
            Add might
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            data-testid="riftbound-shuffle"
            onClick={() =>
              dispatch({
                type: "tabletop",
                expectedRevision: manualRevision(state),
                branchId: manualBranch(state),
                operations: [
                  {
                    kind: "shuffle_pile",
                    zone: "deck",
                    order: [...state.zoneOrder[`${viewerId}:deck`]!].reverse(),
                    unrecycledOnly: false,
                  },
                ],
              })
            }
          >
            Shuffle deck
          </button>
          <button
            type="button"
            disabled={!isClientReady}
            data-testid="riftbound-result"
            onClick={() =>
              dispatch({ type: "end_game", winnerId: viewerId, reason: "fixture victory" })
            }
          >
            Win game
          </button>
        </div>
      )}
    />
  );
  return (
    <>
      {tabletop}
      {state.terminal && <RiftboundPostGameSummary state={state} viewerId={viewerId} local />}
    </>
  );
}

function withReadingData(
  state: RiftboundClientMatchStateV1,
  missingArt = false,
): RiftboundClientMatchStateV1 {
  return {
    ...state,
    cardDefinitions: Object.fromEntries(
      Object.entries(state.cardDefinitions).map(([id, definition]) => {
        const card = riftboundCardsByPrintingId.get(id) ?? riftboundCardsByCanonicalId.get(id);
        return [
          id,
          {
            ...definition,
            imageUrl: missingArt ? `/missing-card-art/${id}.png` : definition.imageUrl,
            cardType: card?.cardType ?? definition.cardType,
            tags: card ? [...card.tags] : definition.tags,
            keywords: card ? [...card.keywords] : definition.keywords,
            energy: card?.energy ?? definition.energy,
            power: card?.power ?? definition.power,
            mightBonus: card?.mightBonus ?? definition.mightBonus,
            effectText: card?.effectTextPlain ?? definition.effectText,
            rulesText: card?.rulesTextPlain ?? card?.effectTextPlain ?? definition.rulesText,
          },
        ];
      }),
    ),
  };
}

/** A playable fixture for public markers, attached gear, and owner-only hidden inspection. */
function createTabletopMarkersFixture(): RiftboundClientMatchStateV1 {
  let state = withReadingData(createRuneResourceFixture("mixed"), false);
  for (const player of state.players) {
    const host = Object.values(state.cards).find(
      (card) =>
        card.ownerId === player &&
        card.zone === "play" &&
        state.cardDefinitions[card.cardId]?.cardType.toLowerCase().endsWith("unit"),
    )!;
    host.counters = { buff: 1, damage: 2, might_turn: 2 };
    const other = Object.values(state.cards).find(
      (card) => card.ownerId === player && card.zone === "base",
    )!;
    other.counters = { empowered: 1, ganking: 1 };
    for (let index = 0; index < 2; index++) {
      const definition = [...riftboundCardsByCanonicalId.values()].find(
        (card) => card.name === "Protector's Shield",
      )!;
      const id = `gear-${player}-${index}`;
      state.cardDefinitions[definition.canonicalId] = {
        name: definition.name,
        cardType: definition.cardType,
        domains: [...definition.domains],
        energy: definition.energy,
        power: definition.power,
        mightBonus: definition.mightBonus,
        rulesText: definition.rulesTextPlain,
        effectText: definition.effectTextPlain,
        imageUrl: definition.printings[0]?.imageUrl,
      };
      state.cards[id] = {
        id,
        cardId: definition.canonicalId,
        ownerId: player,
        zone: "base",
        face: "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      };
      (state.zoneOrder[`${player}:base`] ??= []).push(id);
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "attach_card",
        actorId: player,
        actionId: id,
        at: 1,
        cardId: id,
        hostId: host.id,
      });
    }
    const definition = [...riftboundCardsByCanonicalId.values()].find(
      (card) => card.name === "Hidden Blade",
    )!;
    const id = `hidden-${player}`;
    state.cardDefinitions[definition.canonicalId] = {
      name: definition.name,
      cardType: definition.cardType,
      domains: [...definition.domains],
      rulesText: definition.rulesTextPlain,
      imageUrl: definition.printings[0]?.imageUrl,
    };
    state.cards[id] = {
      id,
      cardId: definition.canonicalId,
      ownerId: player,
      zone: "hand",
      face: "up",
      rotation: 0,
      position: { x: 0, y: 0 },
      counters: {},
    };
    (state.zoneOrder[`${player}:hand`] ??= []).push(id);
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "hide_card",
      actorId: player,
      actionId: id,
      at: 1,
      cardId: id,
      battlefield: "battlefieldTwo",
    });
  }
  return state;
}
