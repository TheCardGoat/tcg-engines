import { settleFixturePriority } from "./fixtures/fixture-priority";
import { boardActionDrafts } from "./automated-board-interactions";
import {
  combatFormationFixtures,
  createCombatFormationFixture,
} from "./fixtures/combat-formation-fixtures";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { createPromptScene, promptScenes } from "./fixtures/prompt-scenes";
import { RiftboundBattlefieldSetup } from "./RiftboundBattlefieldSetup";
import { RiftboundMulliganScene, RiftboundDamageOrderScene } from "./RiftboundDecisionScenes";
import { HumanActionControls } from "./HumanActionControls";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, NativeSelect, Stack, Switch, Text } from "@mantine/core";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  applyPriorityActions,
  createGame,
  type GameConfig,
  RiftboundTestEngine,
  runeBoard,
  type Action,
  type GameState,
  type PlayerId,
} from "@tcg/riftbound-engine";
import { useDocumentVisibility } from "@mantine/hooks";
import { useBackgroundBot } from "../../simulator/bot/use-background-bot";
import { createModuleWorker } from "../../simulator/bot/module-worker";
import expertWorkerUrl from "./expert-decision.worker.ts?worker&url";
import suggestedWorkerUrl from "./bot-decision.worker.ts?worker&url";
import { timedExpertDecision } from "./timed-expert-decision";
import {
  RIFTBOUND_DEMO_DECK,
  createRiftboundDemo,
  decideRiftboundBot,
  riftboundDecider,
} from "./practice";
import { projectAutomatedBoardData } from "@tcg/riftbound-server-adapter/automated-presentation";
import { riftboundAutomatedViewerSchema } from "@tcg/riftbound-server-adapter/automated-view-contract";
import { projectRiftboundHosted } from "./hosted-projection";
import { useHostedPresentation } from "./use-hosted-presentation";
import { AutomatedSpellFocus } from "./AutomatedSpellFocus";
import { useAutomatedBoard } from "./use-automated-board";
import { useRiftboundOpening } from "./RiftboundMatchOpening";
import { RiftboundTabletop, type RiftboundTabletopProps } from "./RiftboundTabletop";
import { RiftboundDecisionLayout } from "./RiftboundDecisionLayout";

const setupDecks: GameConfig["players"] = [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK];
const passTimerScenes = [
  { value: "timer-response", label: "Pass timer · Extend a response", base: "chain" },
  { value: "timer-showdown", label: "Pass timer · Showdown countdown", base: "showdown" },
];
const setupCombatScenes = [
  { value: "setup-battlefields", label: "Setup · Choose practice battlefields", base: "mulligan" },
  { value: "setup-mulligan", label: "Setup · Review an opening hand", base: "mulligan" },
  { value: "combat-order", label: "Combat · Review damage order", base: "damage" },
];
const playerActionScenes = [
  {
    value: "action-hidden",
    label: "Player actions · Play or hide",
    base: "hidden",
    card: "ogn-135-298",
  },
  {
    value: "action-move",
    label: "Player actions · Choose a destination",
    base: "single-mover",
    card: "ogn-219-298",
  },
  {
    value: "action-target",
    label: "Player actions · Target a spell",
    base: "counter-targets",
    card: "ogn-064-298",
  },
  { value: "action-review", label: "Player actions · Review a unit move", base: "main" },
  { value: "action-priority", label: "Player actions · Respond or pass", base: "showdown" },
];
export const decisionScenes = [
  { value: "rune-owners", label: "Targon’s Peak · Choose runes from either player" },
  { value: "veiled-temple", label: "Veiled Temple · Ready equipment or skip" },
  { value: "aspiring-engineer", label: "Aspiring Engineer · Return gear from trash" },
  { value: "fox-fire-retain", label: "Fox-Fire · Keep targets after a reaction" },
  { value: "unforgiven-targets", label: "Unforgiven · Choose a unit to move" },
  { value: "equip-targets", label: "Sterak’s Gage · Pick a unit on either battlefield" },
  { value: "runes-full-hand", label: "Targon’s Peak · Paged hand and both rune banks" },
  { value: "payment-full-hand", label: "Clockwork Keeper · Paged hand and optional payment" },
  { value: "optional-cost", label: "Clockwork Keeper · Optional cost after a drop" },
  ...passTimerScenes,
  ...setupCombatScenes,
  ...combatFormationFixtures,
  { value: "caitlyn-copies", label: "Damage · buffed and equipped Caitlyns" },
  ...playerActionScenes,
  { value: "hidden", label: "Hidden: choose Play or Hide" },
  { value: "hidden-fields", label: "Hidden: choose a battlefield and payment" },
  { value: "hidden-waiting", label: "Hidden: inspect, full slot and opponent view" },
  { value: "hidden-reaction", label: "Hidden: respond on the opponent’s turn" },
  { value: "opponent-turn-focus", label: "Showdown · Your Focus on the opponent’s turn" },
  { value: "hidden-uncontrolled", label: "Hidden: no controlled battlefield" },
  { value: "hidden-only", label: "Hidden: enough Power to hide only" },
  { value: "hidden-unfunded", label: "Hidden: no resources" },
  { value: "spell-lab", label: "Spell lab: damage, draw, channel and Might" },
  { value: "additional-costs", label: "Additional costs: discard, exhaust and sacrifice" },
  { value: "mulligan", label: "Opening hand" },
  { value: "hirana-buff", label: "Monastery of Hirana: spend a buff to draw" },
  { value: "hirana-no-buff", label: "Monastery of Hirana: no buff to spend" },
  { value: "shaman-buff", label: "Wildclaw Shaman: spend a buff to ready" },
  { value: "placement", label: "Placement: two controlled battlefields" },
  { value: "main", label: "Main actions and movement" },
  { value: "mobilize-channel", label: "Mobilize: channel a rune" },
  { value: "mobilize-draw", label: "Mobilize: draw fallback" },
  { value: "get-excited", label: "Get Excited: discard before damage" },
  { value: "lunar-boon", label: "Lunar Boon: discard a spell, then draw" },
  { value: "play-trigger", label: "Play trigger: Pit Rookie picks a buff target" },
  { value: "hextech-ray", label: "Hextech Ray: battlefield target" },
  { value: "crowded-spell", label: "Crowded board: pending Hextech Ray" },
  { value: "gear-targets", label: "Detonate: select one of two attached Long Swords" },
  { value: "equipped-unit", label: "Equipped unit: Long Sword attached" },
  { value: "equipped-board", label: "Equipped board: both bases and battlefields with 1-2 gear" },
  { value: "equipped-showdown", label: "Equipped showdown: contested and one-sided battlefields" },
  { value: "equipped-base-row", label: "Equipped base: five units across the row" },
  { value: "equipped-base-overflow", label: "Equipped base: nine units with overflow" },
  { value: "equipped-runes-12", label: "Equipped attack: twelve-rune supply" },
  { value: "equipped-group-move", label: "Equipped attack: drag units, then confirm" },
  { value: "equipped-trigger-order", label: "Attack timing: order triggered abilities" },
  { value: "equipped-trigger-chain", label: "Attack timing: reactions before Focus" },
  { value: "combat-cleanup", label: "Combat timing: death, win, then conquer effects" },
  { value: "lost-sands", label: "Lost to the Sands: choose mode" },
  { value: "challenge", label: "Challenge: two-unit damage" },
  { value: "linked-targets", label: "Bedeviling Stranger: battlefield then linked unit" },
  { value: "linked-empty", label: "Bedeviling Stranger: empty optional unit step" },
  { value: "cost-paging", label: "Ruthless Strike: additional-cost paging" },
  { value: "nested-spell", label: "Blind Fury: play Falling Star with two targets" },
  { value: "remake-spell", label: "Mystic Reversal: change Falling Star targets" },
  { value: "nested-impossible", label: "Blind Fury: spell with no legal targets" },
  { value: "response-staging", label: "Response spell: stage Stupefy above Falling Star" },
  { value: "counter-targets", label: "Wind Wall: select a spell on the chain" },
  { value: "charm", label: "Charm: target then destination" },
  { value: "falling-star", label: "Falling Star: two target slots" },
  { value: "singularity", label: "Singularity: choose up to two targets" },
  { value: "bonds-strength", label: "Bonds of Strength: repeated target pairs" },
  { value: "showdown", label: "Showdown" },
  { value: "chain", label: "Response chain" },
  { value: "discipline-chain", label: "Showdown · Discipline on the chain" },
  { value: "spell-stack", label: "Spell stack: mixed-player responses" },
  { value: "long-spell-stack", label: "Spell stack: five spells" },
  { value: "deep-counter", label: "Spell stack: counter a duplicate among twelve" },
  { value: "counter-chain", label: "Counterspell response chain" },
  { value: "damage", label: "Combat damage order" },
  { value: "split", label: "Split damage" },
  { value: "captain-inspect", label: "Trifarian Captain: reveal and draw" },
  { value: "inspect", label: "Inspect deck" },
  { value: "order", label: "Play order" },
  { value: "order-payment", label: "Automatic Order spell payment" },
  { value: "combat-payment", label: "Automatic combat spell payment" },
  { value: "activation-payment", label: "Automatic activation payment" },
  { value: "payment", label: "Resolution payment" },
  ...promptScenes,
  { value: "finished", label: "Game over" },
];
const sceneValues = new Set(decisionScenes.map((entry) => entry.value));
const initialScene = () => {
  const requested = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search,
  ).get("scene");
  return requested && sceneValues.has(requested) ? requested : "mulligan";
};
const createExpertWorker = () => createModuleWorker(expertWorkerUrl);
const createSuggestedWorker = () => createModuleWorker(suggestedWorkerUrl);
type Opponent = "expert" | "suggested" | "manual";
const querySetting = (key: string) =>
  new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get(key);
function sceneSeat(scene: string): PlayerId {
  const seat = querySetting("seat");
  if (seat === "p1" || seat === "p2") return seat;
  return scene === "captain-inspect" ? "p2" : "p1";
}
const syncSceneQuery = (key: string, value: string) => {
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  window.history.replaceState(undefined, "", url);
};
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const resources = () => runes.flatMap((cardId) => Array.from({ length: 4 }, () => ({ cardId })));
const fields = ["ogn-280-298", "ogn-297-298"];
function fundAndPlay(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(game.state.cards[card]?.cardId ?? card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) {
    const domainRunes = {
      fury: runes[0],
      calm: runes[1],
      mind: runes[2],
      body: runes[3],
      chaos: runes[4],
      order: runes[5],
    };
    const rune = domainRunes[cost.domains[0]!];
    if (!rune) throw new Error("Missing fixture rune");
    game.asPlayer(player).power(rune, cost.power);
  }
  game.asPlayer(player).play(card, { targets });
}
/** Arrange through the harness, then reach each decision through public actions. */
export function createDecisionScene(scene: string): GameState {
  const formation = createCombatFormationFixture(scene);
  if (formation) return formation;
  if (scene === "veiled-temple") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-044-298", "ogn-043-298"],
          board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-051-221", ready: false }],
        },
        p2: { hand: ["ogn-043-298"] },
      },
      ["sfd-221-221", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  if (scene === "aspiring-engineer") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-189-221",
          hand: ["sfd-061-221", "ogn-043-298", "ogn-044-298"],
          trash: ["ven-058-166", "unl-078-219", "unl-078-219"],
          board: [...runeBoard(4, ["mind"]), { cardId: "ogn-081-298" }],
        },
        p2: { hand: ["ogn-043-298"] },
      },
      fields,
    );
    fundAndPlay(game, "sfd-061-221");
    game.resolveChain();
    return game.state;
  }
  if (scene === "fox-fire-retain") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298", "ogn-207-298"],
          board: [
            ...runeBoard(12),
            ...Array.from({ length: 5 }, () => ({
              cardId: "ogn-271-298",
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      fields,
    );
    const chosen = game.ids("p1", "ogn-271-298").slice(0, 4);
    fundAndPlay(game, "ogn-256-298", [chosen]);
    fundAndPlay(game, "ogn-207-298", [[chosen[0]!]]);
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  if (scene === "unforgiven-targets") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-259-298",
          board: [
            ...runeBoard(4),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    game.playerOne.energy(2);
    return game.state;
  }
  if (scene === "equip-targets") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-056-221", "ogn-044-298"],
          board: [
            ...runeBoard(5, ["calm"]),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    fundAndPlay(game, "sfd-056-221");
    return game.state;
  }
  const fullHand = scene === "runes-full-hand" || scene === "payment-full-hand";
  const readyRunes = scene === "rune-owners" || scene === "runes-full-hand";
  if (readyRunes || scene === "optional-cost" || fullHand) {
    const extraCards = fullHand
      ? Array.from(
          // The wider Open Edge hand fits 17 cards on the 844px phone. Exercise paging there too.
          { length: 21 },
          (_, i) => ["ogn-083-298", "ogn-136-298", "ogn-219-298", "ogn-095-298"][i % 4]!,
        )
      : [];
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-044-298", ...extraCards],
          board: [...runeBoard(4, ["calm", "mind"]), { cardId: "ogn-219-298" }],
        },
        p2: {
          hand: [...extraCards],
          board: [...runeBoard(3, ["calm", "chaos"]), ...runeBoard(1, ["mind"])],
        },
      },
      ["ogn-289-298", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    if (readyRunes) {
      game.playerOne.energy(2);
      game.playerOne.endTurn();
    }
    return game.state;
  }
  if (scene === "caitlyn-copies") return createShowdownFixture(scene);
  scene =
    passTimerScenes.find((entry) => entry.value === scene)?.base ??
    setupCombatScenes.find((entry) => entry.value === scene)?.base ??
    playerActionScenes.find((entry) => entry.value === scene)?.base ??
    scene;
  if (scene === "opponent-turn-focus") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-263-298",
          champion: "ogn-197-298",
          hand: [
            "ogn-135-298",
            "ogn-219-298",
            "ogn-057-298",
            "ogn-095-298",
            "ogn-088-298",
            "ogn-064-298",
            "ogn-034-298",
          ],
          board: [
            ...runeBoard(4, ["mind", "body"]),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
            { cardId: "ogn-067-298" },
            { cardId: "ogn-136-298" },
          ],
        },
        p2: {
          legend: "ogs-023-024",
          champion: "ogs-007-024",
          hand: ["ogn-095-298", "ogn-219-298", "ogn-057-298", "ogn-088-298"],
          board: [
            ...runeBoard(3, ["mind", "order"]),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "ogn-067-298" },
          ],
        },
      },
      fields,
    );
    game.playerOne.power(runes[2]!, 1);
    game.playerOne.hide(game.id("p1", "ogn-135-298", "hand"), "battlefield:0");
    game.playerOne.endTurn();
    game.resolveChain();
    game.playerTwo.move(
      [game.id("p2", "ogn-219-298", "board"), game.id("p2", "ogn-088-298", "board")],
      "battlefield:0",
    );
    game.playerTwo.pass();
    return game.state;
  }
  if (scene === "discipline-chain") {
    const unit = "ogn-219-298";
    const discipline = "ogn-058-298";
    const response = "ogn-095-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: unit }, ...runeBoard(1, ["mind"])],
          hand: [response],
          deck: [unit],
        },
        p2: {
          board: [
            ...Array.from({ length: 8 }, () => ({
              cardId: "ven-t04",
              location: "battlefield:0" as const,
            })),
            ...runeBoard(3, ["calm"]),
          ],
          hand: [discipline, response],
          deck: [unit],
        },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    game.playerOne.move([target], "battlefield:0");
    game.playerOne.pass();
    fundAndPlay(game, discipline, [[target]], "p2");
    game.playerTwo.pass();
    return game.state;
  }
  if (scene === "single-mover") {
    return new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } }, fields).state;
  }
  if (scene.startsWith("prompt-")) return createPromptScene(scene.slice(7));
  if (scene === "hidden" || scene.startsWith("hidden-")) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-083-298", "ogn-135-298"],
          ...(scene === "hidden-fields" ? { legend: "ogn-263-298" } : {}),
          champion: "ogn-197-298",
          board: [
            ...runeBoard(scene === "hidden-unfunded" ? 0 : scene === "hidden-only" ? 1 : 5, [
              "mind",
              "body",
            ]),
            ...(scene === "hidden-fields"
              ? [{ cardId: "ogn-219-298", location: "battlefield:1" as const }]
              : []),
            ...(scene === "hidden-uncontrolled"
              ? []
              : [{ cardId: "ogn-219-298", location: "battlefield:0" as const }]),
          ],
        },
        p2: {
          hand: ["ogn-029-298"],
          board:
            scene === "hidden-fields"
              ? []
              : [...runeBoard(5, ["fury"]), { cardId: "ogn-088-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    if (scene === "hidden-waiting" || scene === "hidden-reaction") {
      game.playerOne.power(runes[2]!, 1);
      game.playerOne.hide(game.id("p1", "ogn-135-298", "hand"), "battlefield:0");
    }
    if (scene === "hidden-reaction") {
      game.playerOne.endTurn();
      game.resolveChain();
      const target = game.id("p1", "ogn-219-298");
      fundAndPlay(game, "ogn-029-298", [[target], [target]], "p2");
      if (game.state.priority === "p2") game.playerTwo.pass();
    }
    return game.state;
  }
  if (scene === "hirana-buff" || scene === "hirana-no-buff") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-219-298", buff: scene === "hirana-buff" ? 1 : 0 }],
          deck: ["ogn-219-298"],
        },
      },
      ["ogn-282-298", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    return game.state;
  }
  if (scene === "shaman-buff") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-147-298"],
          board: [...runeBoard(4, ["body"]), { cardId: "ogn-078-298", buff: 1 }],
        },
      },
      fields,
    );
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", "ogn-147-298"));
    return game.state;
  }
  if (scene === "placement") {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-219-298", "ogn-219-298"],
          board: [
            ...resources(),
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    ).state;
  }
  if (scene === "counter-targets") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-029-298", "ogn-095-298", "ogn-064-298"], board: resources() },
        p2: {
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const target = game.id("p2", "ogn-088-298", "board");
    fundAndPlay(game, "ogn-029-298", [[target], [target]]);
    fundAndPlay(game, "ogn-095-298", [[target]]);
    return game.state;
  }
  if (scene === "gear-targets") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-005-221", "sfd-022-221", "sfd-022-221"],
          board: [...runeBoard(8, ["fury"]), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-142-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const host = game.id("p1", "ogn-219-298", "board");
    for (const sword of game.ids("p1", "sfd-022-221", "hand")) {
      fundAndPlay(game, sword);
      game.playerOne.chooseTargets([[host]]);
      game.resolveChain();
    }
    return game.state;
  }
  if (scene === "equipped-unit") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-022-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-142-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const host = game.id("p1", "ogn-219-298", "board");
    fundAndPlay(game, "sfd-022-221");
    game.playerOne.chooseTargets([[host]]);
    game.resolveChain();
    return game.state;
  }
  if (
    [
      "equipped-base-row",
      "equipped-base-overflow",
      "equipped-runes-12",
      "equipped-board",
      "equipped-showdown",
      "equipped-group-move",
      "equipped-trigger-order",
      "equipped-trigger-chain",
    ].includes(scene)
  ) {
    const groupMove = [
      "equipped-base-row",
      "equipped-base-overflow",
      "equipped-runes-12",
      "equipped-group-move",
      "equipped-trigger-order",
      "equipped-trigger-chain",
    ].includes(scene);
    const extraBaseUnits =
      scene === "equipped-base-row" ? 2 : scene === "equipped-base-overflow" ? 6 : 0;
    const standardRunes = scene === "equipped-runes-12" || extraBaseUnits > 0;
    // Both identities, one gear per base and two per battlefield. Sunlit Guardian shows
    // adjacent Tank/Shield icons so the status dock can be checked at actual size.
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogs-023-024",
          champion: "ogs-007-024",
          hand: [
            "sfd-022-221",
            "sfd-022-221",
            "sfd-022-221",
            ...(["equipped-showdown", "equipped-trigger-order", "equipped-trigger-chain"].includes(
              scene,
            )
              ? ["ogn-095-298"]
              : []),
          ],
          board: [
            ...(standardRunes ? runeBoard(6, ["fury", "order"]) : resources()),
            { cardId: "ogn-054-298" },
            {
              cardId: "ogn-216-298",
              ...(groupMove ? {} : { location: "battlefield:0" as const }),
            },
            ...(groupMove ? [{ cardId: "ogn-219-298" }] : []),
            ...Array.from({ length: extraBaseUnits }, () => ({ cardId: "ogn-219-298" })),
          ],
        },
        p2: {
          legend: "ogn-255-298",
          champion: "ogn-119-298",
          hand: ["sfd-022-221", "sfd-022-221", "sfd-022-221"],
          board: [
            ...(standardRunes ? runeBoard(6, ["fury", "mind"]) : resources()),
            { cardId: "ogn-142-298" },
            ...Array.from({ length: extraBaseUnits ? extraBaseUnits + 2 : 0 }, () => ({
              cardId: "ogn-219-298",
            })),
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const equip = (player: PlayerId, host: string) => {
      const sword = game.id(player, "sfd-022-221", "hand");
      fundAndPlay(game, sword, [], player);
      game.asPlayer(player).chooseTargets([[host]]);
      game.resolveChain();
    };
    const p1Base = game.id("p1", "ogn-054-298", "board");
    const p1Field = game.id("p1", "ogn-216-298", "board");
    equip("p1", p1Base);
    equip("p1", p1Field);
    equip("p1", p1Field);
    game.playerOne.endTurn();
    game.resolveChain();
    const p2Base = game.id("p2", "ogn-142-298", "board");
    const p2Field = game.id("p2", "ogn-088-298", "board");
    equip("p2", p2Base);
    equip("p2", p2Field);
    equip("p2", p2Field);
    game.playerTwo.endTurn();
    game.resolveChain();
    if (scene === "equipped-showdown") {
      // Start combat through a real move, keeping Scout alone on the other field.
      game.playerOne.move([p1Base], "battlefield:1");
      game.settle({ triggerOrder: "listed" });
    }
    if (scene === "equipped-trigger-order" || scene === "equipped-trigger-chain") {
      game.playerOne.move(
        [p1Base, p1Field, game.id("p1", "ogn-219-298", "board")],
        "battlefield:1",
      );
      if (scene === "equipped-trigger-chain") {
        const prompt = game.state.prompt;
        if (prompt?.type !== "orderTriggers") throw new Error("Expected attack trigger order");
        game.asPlayer(prompt.player).act({ type: "orderTriggers", ids: prompt.ids });
      }
    }
    return game.state;
  }
  if (scene === "combat-cleanup") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-185-221",
          board: [{ cardId: "ogn-088-298" }, { cardId: "unl-029-219" }],
          deck: ["ogn-219-298"],
        },
        p2: { board: [{ cardId: "ogn-216-298", location: "battlefield:0" }] },
      },
      fields,
    );
    game.playerOne.move(
      [game.id("p1", "ogn-088-298"), game.id("p1", "unl-029-219")],
      "battlefield:0",
    );
    game.playerOne.pass();
    game.playerTwo.pass();
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "damage") throw new Error("Expected combat assignment");
      game.asPlayer(prompt.player).assignDamage(prompt.targets);
    }
    return game.state;
  }
  if (scene === "response-staging") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-029-298", "ogn-095-298"], board: resources() },
        p2: {
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const target = game.id("p2", "ogn-088-298", "board");
    fundAndPlay(game, "ogn-029-298", [[target], [target]]);
    return game.state;
  }
  if (scene === "remake-spell") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-080-298"], board: [...resources(), { cardId: "ogn-088-298" }] },
        p2: {
          hand: ["ogn-029-298"],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.resolveChain();
    const target = game.id("p1", "ogn-088-298", "board");
    fundAndPlay(game, "ogn-029-298", [[target], [target]], "p2");
    game.pass();
    fundAndPlay(game, "ogn-080-298", [[game.id("p2", "ogn-029-298", "chain")]]);
    game.resolveChain();
    return game.state;
  }
  if (scene === "nested-spell" || scene === "nested-impossible") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298"], board: resources() },
        p2: {
          deck: ["ogn-029-298"],
          board:
            scene === "nested-impossible"
              ? []
              : [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    fundAndPlay(game, "ogn-025-298");
    game.resolveChain();
    return game.state;
  }
  if (scene === "cost-paging") {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: ["ven-008-166", ...Array.from({ length: 42 }, () => "ogn-083-298")],
          board: resources(),
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    ).state;
  }
  if (scene === "spell-lab" || scene === "additional-costs") {
    return new RiftboundTestEngine(
      {
        p1: {
          hand:
            scene === "additional-costs"
              ? ["ven-008-166", "ogn-048-298", "unl-173-219", "ogn-083-298"]
              : [
                  "ogn-134-298",
                  "ogn-009-298",
                  "ogn-008-298",
                  "ogn-083-298",
                  "ogn-095-298",
                  "ogn-154-298",
                ],
          board: [...resources(), { cardId: "ogn-219-298" }, { cardId: "ogn-088-298" }],
          runeDeck: ["ogn-126-298", "ogn-042-298"],
          deck: ["ogn-219-298", "ogn-049-298", "ogn-096-298", "ogn-013-298"],
        },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    ).state;
  }
  if (scene === "linked-targets" || scene === "linked-empty") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["rad-107-167"], board: resources() },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            ...(scene === "linked-targets"
              ? [{ cardId: "ogn-088-298", location: "battlefield:1" as const }]
              : []),
          ],
        },
      },
      fields,
    );
    fundAndPlay(game, "rad-107-167");
    game.resolveChain();
    return game.state;
  }
  const selectionSpells: Record<string, string> = {
    "lost-sands": "rad-013-167",
    challenge: "ogn-128-298",
    charm: "ogn-043-298",
    "falling-star": "ogn-029-298",
    singularity: "ogn-105-298",
    "bonds-strength": "sfd-151-221",
  };
  if (selectionSpells[scene]) {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: [selectionSpells[scene]],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            ...(scene === "bonds-strength" ? [{ cardId: "ogn-088-298" }] : []),
          ],
        },
        p2: {
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: "ogn-090-298" }],
        },
      },
      fields,
    ).state;
  }

  if (scene === "spell-stack" || scene === "long-spell-stack" || scene === "deep-counter") {
    const deep = scene === "deep-counter";
    const count = deep ? 10 : scene === "long-spell-stack" ? 3 : 1;
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [
            "ogn-008-298",
            "ogn-064-298",
            "ogn-229-298",
            "ogn-095-298",
            ...(deep ? ["ogn-064-298", "ogn-135-298"] : []),
          ],
          board: [
            ...resources(),
            ...Array.from({ length: deep ? 9 : 0 }, () => ({ cardId: "ogn-219-298" })),
            ...(deep ? [{ cardId: "ogn-219-298", location: "battlefield:1" as const }] : []),
          ],
        },
        p2: {
          hand: Array<string>(count).fill("ogn-095-298"),
          board: [
            ...resources(),
            ...Array.from({ length: deep ? 9 : 0 }, () => ({ cardId: "ogn-219-298" })),
            { cardId: "ogn-088-298", location: "battlefield:0" },
          ],
          deck: ["ogn-219-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const target = game.id("p2", "ogn-088-298", "board");
    if (deep) {
      game.playerOne.power(runes[2]!, 1);
      game.playerOne.hide(game.id("p1", "ogn-135-298", "hand"), "battlefield:1");
    }
    fundAndPlay(game, "ogn-008-298", [[target]]);
    game.pass();
    for (const reaction of game.ids("p2", "ogn-095-298", "hand")) {
      fundAndPlay(game, reaction, [[target]], "p2");
    }
    game.pass();
    fundAndPlay(game, game.ids("p1", "ogn-064-298", "hand")[0]!, [
      [game.state.chain.at(-1)!.spell!],
    ]);
    return game.state;
  }
  if (scene === "counter-chain") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-097-221", "ogn-064-298"], board: resources() },
        p2: { hand: ["sfd-045-221"], board: [...resources(), { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    fundAndPlay(game, "sfd-097-221", [[game.id("p2", "ogn-219-298")]]);
    game.pass();
    fundAndPlay(game, "sfd-045-221", [[game.state.chain[0]!.id]], "p2");
    return game.state;
  }
  if (scene === "crowded-spell") {
    const units = (battlefield: number) =>
      Array.from({ length: 12 }, (_, index) => ({
        cardId: "ogn-088-298",
        ...(index < 8 ? { location: `battlefield:${battlefield}` } : {}),
      }));
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-009-298", "ogn-095-298", ...Array(6).fill("ogn-219-298")],
          board: [...resources(), ...units(0)],
        },
        p2: { hand: Array(8).fill("ogn-219-298"), board: [...resources(), ...units(1)] },
      },
      fields,
    );
    const target = game
      .ids("p2", "ogn-088-298", "board")
      .find((id) => game.state.cards[id]!.location === "battlefield:1")!;
    fundAndPlay(game, "ogn-009-298", [[target]]);
    return game.state;
  }
  if (scene === "lunar-boon") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["unl-125-219", "ogn-083-298", "ogn-095-298"],
          board: resources(),
          deck: ["ogn-219-298", "ogn-049-298"],
        },
      },
      fields,
    );
    fundAndPlay(game, "unl-125-219");
    game.resolveChain();
    return game.state;
  }
  if (scene === "play-trigger") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-136-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    fundAndPlay(game, "ogn-136-298");
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  if (scene === "get-excited") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298", "ogn-229-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fundAndPlay(game, "ogn-008-298", [[game.id("p2", "ogn-088-298")]]);
    game.resolveChain();
    return game.state;
  }
  if (["mobilize-channel", "mobilize-draw", "hextech-ray"].includes(scene)) {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: [scene === "hextech-ray" ? "ogn-009-298" : "ogn-134-298"],
          board: resources(),
          runeDeck: scene === "mobilize-channel" ? ["ogn-126-298"] : [],
          deck: ["ogn-219-298"],
        },
        p2: {
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: "ogn-088-298" }],
        },
      },
      fields,
    ).state;
  }
  if (scene === "order-payment" || scene === "combat-payment") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [scene === "order-payment" ? "ogn-229-298" : "ogn-233-298"],
          board: [
            ...Array.from({ length: 6 }, () => ({
              cardId: "ogn-126-298",
              ready: scene !== "combat-payment",
            })),
            ...Array.from({ length: 6 }, () => ({ cardId: "ogn-214-298" })),
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    if (scene === "combat-payment")
      game.playerOne.move([game.id("p1", "ogn-219-298")], "battlefield:0");
    return game.state;
  }
  if (scene === "activation-payment") {
    return new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-219-298" },
            { cardId: "unl-096-219" },
            { cardId: "ogn-042-298", ready: false },
            { cardId: "ogn-126-298", ready: false },
          ],
        },
      },
      fields,
    ).state;
  }
  if (scene === "mulligan") return createRiftboundDemo(17);
  if (scene === "captain-inspect") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-129-167", "ogn-219-298", "ogn-095-298"],
          board: [...resources(), { cardId: "ogn-096-298" }],
          deck: ["ogn-204-298", "rad-128-167", "sfd-150-221", "ogn-150-298"],
        },
      },
      fields,
    );
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "rad-129-167", "hand"));
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  if (scene === "inspect") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: resources(),
          deck: ["ogn-219-298", "ogn-049-298", "ogn-096-298", "ogn-013-298"],
        },
      },
      fields,
    );
    fundAndPlay(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  if (scene === "order") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-135-167"],
          board: Array.from({ length: 16 }, () => ({ cardId: "ogn-214-298" })),
          trash: ["rad-131-167", "rad-131-167", "rad-123-167"],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    fundAndPlay(game, "rad-135-167", [
      [...game.ids("p1", "rad-131-167", "trash"), game.id("p1", "rad-123-167", "trash")],
    ]);
    game.settle();
    return game.state;
  }
  if (scene === "payment" || scene === "chain") {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-268-298"], legend: "ogn-247-298", board: resources() },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-041-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    fundAndPlay(game, "ogn-268-298", [["battlefield:0"]]);
    if (scene === "payment") {
      game.settle({ triggerOrder: "listed" });
      game.playerOne.power("ogn-042-298", 2);
    }
    return game.state;
  }
  if (scene === "split") {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-041-298" }] },
        p2: {
          board: Array.from({ length: 2 }, () => ({
            cardId: "ogn-088-298",
            location: "battlefield:0" as const,
          })),
        },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", "ogn-041-298")], "battlefield:0");
    game.playerOne.chooseTargets([game.ids("p2", "ogn-088-298", "board")]);
    game.settle({ triggerOrder: "listed" });
    return game.state;
  }
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: scene === "showdown" ? ["ogn-219-298", "ogn-095-298"] : ["ogn-219-298"],
        board: [...resources(), { cardId: "ogn-034-298" }, { cardId: "ogn-219-298" }],
      },
      p2: {
        board: [
          { cardId: "ogn-219-298", location: "battlefield:0" },
          { cardId: "ogn-088-298", location: "battlefield:0" },
        ],
      },
    },
    fields,
  );
  if (scene === "finished") game.act("p2", { type: "concede" });
  if (scene === "showdown" || scene === "damage") {
    game.playerOne.move([game.id("p1", "ogn-034-298")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    if (scene === "damage") {
      game.pass();
      game.pass();
    }
  }
  return game.state;
}

/** QA-only local command path. A batch commits only after every public action succeeds. */
export function applyDecisionSceneActions(
  state: GameState,
  viewerId: PlayerId,
  actions: readonly Action[],
): GameState {
  if (riftboundDecider(state) !== viewerId) throw new Error("The other seat has the decision.");
  const result = applyPriorityActions(state, viewerId, actions);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

export function DecisionScenesFixturePage() {
  const [scene, setScene] = useState(initialScene);
  const [viewerId, setViewerId] = useState(() => sceneSeat(scene));
  const [opponent, setOpponent] = useState<Opponent>(() => {
    const value = querySetting("bot");
    return value === "manual" || value === "suggested" ? value : "expert";
  });
  const [automatic, setAutomatic] = useState(() => querySetting("playback") !== "step");
  const visible = useDocumentVisibility() === "visible";
  const [state, setState] = useState(() => settleFixturePriority(createDecisionScene(scene)));
  const currentState = useRef(state);
  const [accepted, setAccepted] = useState<readonly Action[]>([]);
  const [revision, setRevision] = useState(0);
  const [openingFinished, setOpeningFinished] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [limit, setLimit] = useState(40);
  const [error, setError] = useState<string | null>(null);
  const presentation = useHostedPresentation(viewerId);
  const decider = riftboundDecider(state);
  const snapshot = useMemo(
    () => sceneSnapshot(state, viewerId, revision),
    [state, viewerId, revision],
  );
  const board = useMemo(() => projectRiftboundHosted(snapshot, viewerId), [snapshot, viewerId]);
  const options = useMemo(() => {
    const actions: Action[] = [];
    if (!state.winner && decider === viewerId)
      for (const action of boardActionDrafts(state, viewerId)) {
        if (actions.length >= limit) return { actions, more: true };
        actions.push(action);
      }
    return { actions, more: false };
  }, [state, decider, limit, viewerId]);
  const reset = (value: string, prepared?: GameState) => {
    try {
      presentation.reset();
      const next = settleFixturePriority(prepared ?? createDecisionScene(value));
      currentState.current = next;
      setState(next);
      setViewerId(sceneSeat(value));
      setScene(value);
      setOpeningFinished(false);
      setGeneration((n) => n + 1);
      setRevision(0);
      setAccepted([]);
      setError(null);
      setLimit(40);
      syncSceneQuery("scene", value);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const acceptActions = (actor: PlayerId, actions: readonly Action[]) => {
    try {
      if (currentState.current !== state) return false;
      const next = applyDecisionSceneActions(state, actor, actions);
      presentation.accept(
        snapshot,
        sceneSnapshot(next, viewerId, revision + actions.length),
        "state_update",
      );
      currentState.current = next;
      setState(next);
      setAccepted(actor === viewerId ? actions : []);
      setRevision((n) => n + actions.length);
      setLimit(40);
      setError(null);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    }
  };
  const commitPayment = (actions: readonly Action[]) => acceptActions(viewerId, actions);
  const commit = (action: Action) => commitPayment([action]);
  const opening = useRiftboundOpening({
    state,
    board,
    generation,
    viewerId,
    active: scene === "mulligan" && !openingFinished,
    busy: false,
    onMulligan: commit,
    captureDeal: () => presentation.captureTransitionRef.current?.(),
    onComplete: () => setOpeningFinished(true),
    error,
    onRetry: () => setError(null),
  });
  const workerKey = useMemo(
    () => ({ generation, opponent, viewerId }),
    [generation, opponent, viewerId],
  );
  const botTurn = opponent !== "manual" && decider !== viewerId && !state.winner;
  const canStep = botTurn && visible && !error && !presentation.effectsPending && opening.botReady;
  const changePlayback = (auto: boolean) => {
    setAutomatic(auto);
    syncSceneQuery("playback", auto ? "auto" : "step");
  };
  const step = useBackgroundBot<GameState, ReturnType<typeof timedExpertDecision> | Action, null>({
    identity: state,
    getIdentity: () => currentState.current,
    workerKey,
    scope: "riftbound-decision-fixture",
    enabled: canStep,
    auto: automatic,
    delayMs: 500,
    createWorker: opponent === "expert" ? createExpertWorker : createSuggestedWorker,
    context: () => null,
    input: () => state,
    decide: opponent === "expert" ? timedExpertDecision : decideRiftboundBot,
    commit: (decision) => {
      const action = "durationMs" in decision ? decision.action : decision;
      if (!acceptActions(decider, "type" in action ? [action] : action)) changePlayback(false);
    },
    onError: (message) => {
      setError(message);
      changePlayback(false);
    },
  });
  return (
    <RiftboundDecisionLayout
      setupOnly
      board={
        <DecisionSceneBoard
          key={`${generation}:${viewerId}`}
          onStartWithFields={(battlefields) =>
            reset(
              "setup-mulligan",
              createGame({ players: setupDecks, seed: 17, firstPlayer: "p1", battlefields }),
            )
          }
          scene={scene}
          board={board}
          generation={generation}
          opening={opening}
          presentation={presentation}
          error={error}
          interaction={{
            state,
            viewerId,
            disabled: !!state.winner || decider !== viewerId || presentation.effectsPending,
            actions: options.actions,
            more: options.more,
            onMore: () => setLimit((n) => n + 40),
            onAction: commit,
            onPayment: commitPayment,
          }}
          botPlayback={
            opponent !== "manual" && !state.winner
              ? { automatic, canStep, onStep: step, onAutomaticChange: changePlayback }
              : undefined
          }
        />
      }
    >
      <Stack gap="sm">
        <Text fw={700}>Scene setup</Text>
        <NativeSelect
          label="Scene"
          data={decisionScenes}
          value={scene}
          onChange={(event) => reset(event.currentTarget.value)}
        />
        <NativeSelect
          label="Human seat"
          value={viewerId}
          data={[
            { value: "p1", label: "Player 1" },
            { value: "p2", label: "Player 2" },
          ]}
          onChange={(event) => {
            const seat = event.currentTarget.value;
            if (seat === "p1" || seat === "p2") {
              presentation.reset();
              setViewerId(seat);
              setGeneration((n) => n + 1);
              setOpeningFinished(state.phase !== "mulligan");
              setAccepted([]);
              setLimit(40);
              setError(null);
              syncSceneQuery("seat", seat);
            }
          }}
        />
        <NativeSelect
          label="Opponent"
          value={opponent}
          data={[
            { value: "expert", label: "Expert (full information)" },
            { value: "suggested", label: "First suggested action" },
            { value: "manual", label: "Manual control" },
          ]}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value !== "expert" && value !== "suggested" && value !== "manual") return;
            setOpponent(value);
            setError(null);
            syncSceneQuery("bot", value);
          }}
        />
        {opponent !== "manual" && (
          <Switch
            label="Automatic play"
            checked={automatic}
            onChange={(event) => changePlayback(event.currentTarget.checked)}
          />
        )}
        <Button variant="subtle" onClick={() => reset(scene)}>
          Reset scene
        </Button>
        <Text size="xs" data-accepted-actions={JSON.stringify(accepted)}>
          Action {revision}
        </Text>
      </Stack>
    </RiftboundDecisionLayout>
  );
}

function DecisionSceneBoard({
  onStartWithFields,
  scene,
  board,
  generation,
  interaction,
  opening,
  presentation,
  botPlayback,
  error,
}: {
  onStartWithFields: (fields: GameConfig["battlefields"]) => void;
  scene: string;
  board: RiftboundTabletopProps["state"];
  generation: number;
  interaction: Parameters<typeof useAutomatedBoard>[0] & { viewerId: PlayerId };
  opening: ReturnType<typeof useRiftboundOpening>;
  presentation: ReturnType<typeof useHostedPresentation>;
  botPlayback: RiftboundTabletopProps["botPlayback"];
  error: string | null;
}) {
  const { state, viewerId } = interaction;
  const battlefieldSetup = scene === "setup-battlefields";
  const mulligan = scene === "setup-mulligan";
  const combatOrder = scene === "combat-order";
  const [battlefields, setBattlefields] = useState<GameConfig["battlefields"]>(() => [
    setupDecks[0].battlefields[0]!,
    setupDecks[1].battlefields[0]!,
  ]);
  const boardActions = useAutomatedBoard({
    ...interaction,
    preserveDamageChoice: combatOrder,
    autoPassTimer: botPlayback?.automatic || passTimerScenes.some((entry) => entry.value === scene),
  });
  const preset = playerActionScenes.find((entry) => entry.value === scene);
  const started = useRef(false);
  useEffect(() => {
    if (!preset?.card || started.current || interaction.disabled) return;
    const source = Object.values(state.cards).find(
      (card) =>
        card.cardId === preset.card &&
        card.owner === viewerId &&
        card.zone === (scene === "action-move" ? "board" : "hand"),
    );
    if (source) started.current = boardActions.interaction.onCard(source.id);
  }, [boardActions.interaction, interaction.disabled, preset, scene, state, viewerId]);
  const [initialState] = useState(state);
  const review = scene === "action-review";
  const reviewActions = useMemo((): Action[] => {
    if (!review) return [{ type: "pass" }];
    const moves: Action[] = [];
    for (const action of boardActionDrafts(initialState, viewerId)) {
      if (action.type === "move" && action.cards.length === 1) moves.push(action);
      if (moves.length === 2) break;
    }
    return moves;
  }, [initialState, review, viewerId]);
  const [draft, setDraft] = useState<Action | null>(() =>
    review ? (reviewActions[0] ?? null) : null,
  );
  const showControls =
    (review || scene === "action-priority" || mulligan || combatOrder) &&
    state === initialState &&
    !interaction.disabled;
  let controls = boardActions.controls;
  if (battlefieldSetup) {
    controls = (
      <section
        className="riftbound-card-action-surface riftbound-fixture-setup"
        aria-label="Practice battlefield setup"
      >
        <RiftboundBattlefieldSetup
          decks={setupDecks}
          value={battlefields}
          onChange={setBattlefields}
        />
        <Button onClick={() => onStartWithFields(battlefields)}>Deal opening hand</Button>
      </section>
    );
  } else if (showControls) {
    controls = (
      <section className="riftbound-card-action-surface" aria-label="Player action">
        {!draft && mulligan ? (
          <RiftboundMulliganScene state={state} viewerId={viewerId} onDraft={setDraft} />
        ) : !draft && combatOrder ? (
          <RiftboundDamageOrderScene
            state={state}
            viewerId={viewerId}
            actions={interaction.actions}
            onDraft={setDraft}
          />
        ) : (
          <HumanActionControls
            state={state}
            viewerId={viewerId}
            actions={combatOrder || mulligan ? interaction.actions : reviewActions}
            more={false}
            onMore={interaction.onMore}
            draft={draft}
            onDraftChange={setDraft}
            onAction={interaction.onAction}
          />
        )}
      </section>
    );
  }
  return (
    <div
      className={opening.stage ? "riftbound-bot-view" : undefined}
      data-opening-stage={opening.stage}
      style={{ position: "relative", height: "100%" }}
    >
      {error && (
        <Alert role="alert" className="riftbound-board-error" color="red">
          {error}
        </Alert>
      )}
      {opening.overlay}
      {presentation.overlay}
      <AutomatedSpellFocus
        draftStage={boardActions.staging}
        effectsPending={presentation.effectsPending}
        state={state}
        board={board}
        viewer={viewerId}
      />
      <RiftboundTabletop
        sessionKey={`decision-fixture:${generation}:${viewerId}`}
        state={opening.stage ? opening.board : (presentation.heldBoard ?? board)}
        openingSelection={opening.selection}
        openingStage={opening.stage}
        animateReadOnly={presentation.animate}
        captureTransitionRef={presentation.captureTransitionRef}
        feedbackCues={[]}
        viewerId={viewerId}
        readOnly
        boardInteraction={
          battlefieldSetup || (showControls && (combatOrder || mulligan))
            ? undefined
            : boardActions.interaction
        }
        botPlayback={botPlayback}
        gameSettings={boardActions.settings}
        boardControls={opening.stage ? undefined : controls}
      />
    </div>
  );
}

function sceneSnapshot(state: GameState, viewer: PlayerId, revision: number) {
  return riftboundAutomatedViewerSchema.parse({
    executionProfile: { id: "riftbound-automated", version: 1, authority: "rules-engine" },
    stateVersion: revision,
    actorIdsByPlayer: { p1: "p1", p2: "p2" },
    ...projectAutomatedBoardData(state, viewer),
  });
}
