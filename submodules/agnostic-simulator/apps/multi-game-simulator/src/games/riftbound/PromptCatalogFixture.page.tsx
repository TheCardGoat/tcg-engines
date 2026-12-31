import {
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { createManualOpeningFixture, createManualPracticeFixture } from "./manual-practice";
import { useState } from "react";
import { applyAction, tournamentDecks } from "@tcg/riftbound-engine";
import { createDecisionScene, decisionScenes } from "./DecisionScenesFixture.page";
import manualCases from "./fixtures/manual-action-cases.json";
import { RiftboundRecoveryPrompt, recoveryChoices } from "./RiftboundRecoveryPrompt";
import { RiftboundMatchActions } from "./RiftboundMatchActions";
import { RiftboundSideboard } from "./RiftboundSideboard";
import { RiftboundSeriesPreparation } from "./RiftboundSeriesPreparation";
import { RiftboundOpeningBattlefields } from "./RiftboundMatchOpening";
import { createBotSeries, chooseBotSeriesPreparation } from "./bot-series";
import { RiftboundStandardOpening } from "./RiftboundStandardOpening";
import { RIFTBOUND_DEMO_DECK } from "./practice";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundTabletop } from "./RiftboundTabletop";
import "./prompt-catalog.css";

const gallery = "?fixture=prompts";
const flowLink = (value: string) => gallery + "&flow=" + encodeURIComponent(value);
const scopes = ["last_move", "turn_start", "forward"] as const;
const matchFlows = [
  ["Battlefield selection", flowLink("battlefield")],
  ["First player and game start", flowLink("starter")],
  ["Sideboard and chosen champion", flowLink("sideboard")],
  ["Deck configuration and opening sequence", "?mode=bot"],
  ["Assisted opening setup", "?mode=manual&opening=1"],
  ["Standard opening hand", flowLink("standard-opening")],
  ["Waiting for an opening hand", flowLink("standard-wait")],
  ["Server-projected opening hand", "?fixture=projected-opening"],
  ["Concede or keep playing", flowLink("concede")],
  ["Board correction request and editor", flowLink("correction")],
  ["Board correction · waiting for consent", flowLink("correction-wait")],
  ["Game and series results", "?fixture=manual&case=post-game"],
  ...scopes.flatMap((key) => [
    [recoveryChoices[key].action() + " · opponent request", flowLink("receive-" + key)],
    [recoveryChoices[key].action() + " · waiting for consent", flowLink("send-" + key)],
  ]),
];
const scenes = (native: boolean) =>
  decisionScenes
    .filter((s) => s.value.startsWith("prompt-") === native)
    .map((s) => [
      s.label.replace(/^Prompt · /, ""),
      "?fixture=scenes&scene=" + encodeURIComponent(s.value),
    ]);
const groups = [
  { title: "Match setup, consent and results", links: matchFlows },
  { title: "Engine decisions", links: scenes(true) },
  { title: "Card plays and board situations", links: scenes(false) },
  {
    title: "Assisted tabletop",
    links: manualCases.map((c) => [c.title, "?fixture=manual&case=" + encodeURIComponent(c.id)]),
  },
];

export function PromptCatalogFixturePage({ practicePath = "" }: { practicePath?: string } = {}) {
  const flow = new URLSearchParams(location.search).get("flow");
  const [filter, setFilter] = useState("");
  if (flow && matchFlows.some(([, url]) => url === flowLink(flow)))
    return <MatchFlow flow={flow} />;
  const sections = groups.map((group) => ({
    ...group,
    links: group.links.filter(([label]) =>
      (group.title + " " + label).toLowerCase().includes(filter.trim().toLowerCase()),
    ),
  }));
  return (
    <main className="riftbound-prompt-catalog">
      <h1>Riftbound prompt fixtures</h1>
      <label>
        Find a decision
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.currentTarget.value)}
          placeholder="Card, action or prompt"
        />
      </label>
      {sections.every((g) => !g.links.length) && <p role="status">No matching fixtures.</p>}
      {sections
        .filter((g) => g.links.length)
        .map((g) => (
          <section key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.links.map(([label, url]) => (
                <li key={url}>
                  <a href={url.startsWith("?mode=") ? practicePath + url : url}>{label}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </main>
  );
}

function MatchFlow({ flow }: { flow: string }) {
  const [result, setResult] = useState("");
  const [field, setField] = useState<string>();
  const [game, setGame] = useState(() => createDecisionScene("main"));
  const [editing, setEditing] = useState(false);
  const [series, setSeries] = useState(() =>
    chooseBotSeriesPreparation(createBotSeries(17, [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK]), {
      type: "selectBattlefield",
      cardId: RIFTBOUND_DEMO_DECK.battlefields[0]!,
    }),
  );
  const board = projectRiftboundPractice(game);
  const scope = scopes.find((key) => flow === "send-" + key || flow === "receive-" + key);
  if (result)
    return (
      <main className="riftbound-prompt-catalog">
        <h1>Fixture result</h1>
        <p role="status">{result}</p>
        <a href={flowLink(flow)}>Replay decision</a> · <a href={gallery}>All prompt fixtures</a>
      </main>
    );
  if (flow.startsWith("standard-") || flow === "concede")
    return <ManualMatchFlow flow={flow} finish={setResult} />;
  if (scope)
    return (
      <RecoveryMatchFlow sending={flow.startsWith("send-")} scope={scope} finish={setResult} />
    );
  if (flow === "battlefield")
    return (
      <RiftboundOpeningBattlefields
        fields={RIFTBOUND_DEMO_DECK.battlefields}
        selected={field}
        onSelect={setField}
        onConfirm={() => setResult("Battlefield selected.")}
        onRandom={() => setResult("Random battlefield requested.")}
        match={false}
      />
    );
  if (flow === "starter")
    return (
      <RiftboundSeriesPreparation
        series={series}
        error={null}
        onPrepare={(action) => {
          const next = chooseBotSeriesPreparation(series, action);
          setSeries(next);
          if (next.phase === "playing")
            setResult(next.firstPlayer === "p1" ? "You play first." : "Your opponent plays first.");
          return true;
        }}
      />
    );
  if (flow === "sideboard")
    return (
      <RiftboundSideboard
        deck={tournamentDecks["gorica-akali"]!}
        error={null}
        onConfirm={(deck) =>
          setResult("Confirmed deck with " + deck.main.length + " main-deck cards.")
        }
      />
    );
  return (
    <RiftboundTabletop
      state={board}
      viewerId="p1"
      readOnly
      correction={{
        enabled: editing,
        incoming: flow === "correction",
        canRequest: true,
        disabled: false,
        proposal: editing
          ? null
          : {
              actionType: "enable_manual_mode",
              senderPlayerId: flow === "correction" ? "p2" : "p1",
              deadline: Date.now() + 60000,
            },
        request: () => setEditing(true),
        accept: () => setEditing(true),
        decline: () => setResult("Correction declined."),
        exit: () => setResult("Correction finished."),
        execute: (command) => {
          const next = applyAction(game, "p1", { type: "manualCorrection", command });
          if (next.ok) setGame(next.state);
          return next.ok;
        },
      }}
    />
  );
}

function RecoveryMatchFlow({
  sending,
  scope,
  finish,
}: {
  sending: boolean;
  scope: keyof typeof recoveryChoices;
  finish: (message: string) => void;
}) {
  const [table, setTable] = useState(createManualPracticeFixture);
  return (
    <RiftboundTabletop
      state={table}
      viewerId="p1"
      onAction={(action) =>
        setTable((current) => reduceRiftboundClientMatchStateV1(current, action))
      }
      recoveryPrompt={
        <RiftboundRecoveryPrompt
          senderId={sending ? "p1" : "p2"}
          viewerId="p1"
          scope={scope}
          onRespond={(response) =>
            finish(
              {
                approve: "Request approved.",
                decline: "Request declined.",
                cancel: "Request canceled.",
              }[response],
            )
          }
        />
      }
    />
  );
}

function ManualMatchFlow({ flow, finish }: { flow: string; finish: (message: string) => void }) {
  const [table, setTable] = useState(() =>
    reduceRiftboundClientMatchStateV1(createManualOpeningFixture(), {
      type: "draw",
      actorId: "p1",
      ownerId: "p1",
      count: 4,
      actionId: "opening-draw",
      at: 1,
    }),
  );
  function dispatch(action: RiftboundClientMatchActionInputV1) {
    const next = reduceRiftboundClientMatchStateV1(table, {
      ...action,
      actorId: "p1",
      actionId: crypto.randomUUID(),
      at: Date.now(),
    });
    setTable(next);
    if (next.terminal) finish("Concession confirmed.");
    else if (action.type !== "draw") finish("Opening hand confirmed.");
  }
  return (
    <RiftboundTabletop
      state={table}
      viewerId="p1"
      readOnly
      boardControls={
        flow === "concede" ? (
          <div className="riftbound-fixture-actions">
            <RiftboundMatchActions
              disabled={false}
              onDraw={() => dispatch({ type: "draw", ownerId: "p1", count: 1 })}
              onConcede={() => dispatch({ type: "end_game", winnerId: "p2", reason: "concession" })}
            />
          </div>
        ) : (
          <RiftboundStandardOpening
            state={{
              ...table,
              standardOpening: { pending: [flow === "standard-wait" ? "p2" : "p1"] },
            }}
            viewerId="p1"
            disabled={false}
            dispatch={dispatch}
          />
        )
      }
    />
  );
}
