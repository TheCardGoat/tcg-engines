// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyMove,
  chooseBotMove,
  cards,
  createGame,
  getLegalMoves,
  projectGame,
  starterDecks,
} from "@tcg/hubworld-aidalon-engine";
import { shouldYield, playMove, readSession, saveSession, type Session } from "./session";
import { planAutomaticMove, planMove } from "./motion";
import { needsPriority, showMove } from "./feedback";
import { CardMenu } from "./CardMenu";
import * as sessions from "./session";
import HubworldPractice from "./HubworldPractice";

const playCue = vi.hoisted(() => vi.fn());
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue }) }));

// The browser playthrough covers WebGL. These tests exercise the real DOM controls.
vi.mock("@tcg/simulator-presentation/tabletop", () => ({
  TabletopCanvas: () => <canvas />,
}));

afterEach(() => {
  cleanup();
  playCue.mockClear();
  sessionStorage.clear();
});

function openPractice() {
  render(
    <MantineProvider env="test">
      <HubworldPractice />
    </MantineProvider>,
  );
}

function opening(): Session {
  const decks: [string, string] = [starterDecks[0].id, starterDecks[1].id];
  const options = { decks, seed: 8412, firstPlayer: 0 as const };
  return { state: createGame(options), record: { ...options, moves: [] } };
}

it("restores the correct decision behind a handoff, including a partial mulligan", async () => {
  const session = opening();
  const first = session.state.players[0].council[0];
  const move = getLegalMoves(session.state, 0).find(
    (m) => m.kind === "mulliganToggle" && m.cardId === first.id,
  )!;
  const partial = playMove(session, move.id);
  expect(saveSession(partial)).toBe(true);
  expect(readSession()).toEqual(partial);
  openPractice();
  expect(await screen.findByText("Pass to Player 1")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
  expect(screen.queryByText(cards[first.def].name)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open Player 1 view" }));
  const hand = screen.getByRole("region", { name: "Your council" });
  expect(within(hand).getAllByRole("button", { pressed: true })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Replace 1 card" }));
  expect(screen.getByText("Pass to Player 2")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
  cleanup();
  openPractice();
  expect(await screen.findByRole("button", { name: "Open Player 2 view" })).toBeTruthy();
});

it("stages from the council into a labeled slot and conceals the face on handoff", async () => {
  let session = opening();
  const playKind = (kind: string) => {
    const move = getLegalMoves(session.state, session.state.actor).find((m) => m.kind === kind)!;
    session = playMove(session, move.id);
  };
  playKind("mulliganConfirm");
  playKind("mulliganConfirm");
  while (session.state.phase === "instant") playKind("pass");
  const actor = session.state.actor;
  const stage = getLegalMoves(session.state, actor).find(
    (m) => m.kind === "stage" && m.slot === 0,
  )!;
  const def = cards[session.state.players[actor].council.find((c) => c.id === stage.cardId)!.def];
  saveSession(session);
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: `Open Player ${actor + 1} view` }));
  expect(screen.queryByText(/delve into a rival district/i)).toBeNull();
  const hand = screen.getByRole("region", { name: "Your council" });
  fireEvent.click(within(hand).getAllByRole("button", { name: def.name })[0]);
  const stageMenu = screen.queryByRole("menuitem", { name: /Stage card/ });
  if (stageMenu) fireEvent.click(stageMenu);
  fireEvent.click(
    screen.getByRole("button", { name: `Player ${actor + 1}, Front archives, Empty` }),
  );
  expect(readSession()?.state.players[actor].grid[0]?.def).toBe(def.id);
  expect(playCue.mock.calls).toEqual([["card.play"]]);
  if (screen.queryByRole("button", { name: "Hide private view" })) {
    fireEvent.click(screen.getByRole("button", { name: "Hide private view" }));
  }
  const slot = screen.getByRole("button", {
    name: `Player ${actor + 1}, Front archives, Unforged card`,
  });
  expect(slot.textContent).not.toContain(def.name);
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
});

it("returns to setup when a local save cannot be replayed", async () => {
  saveSession(opening());
  const key = sessionStorage.key(0)!;
  const record = JSON.parse(sessionStorage.getItem(key)!);
  record.moves = ["unknown move"];
  sessionStorage.setItem(key, JSON.stringify(record));
  expect(readSession()).toBeNull();
  openPractice();
  expect(await screen.findByRole("button", { name: "Start match" })).toBeTruthy();
});

it("restores Raider and uses its opening policy after reload", async () => {
  const session = opening();
  session.record.mode = "bot";
  session.record.strategy = "raider";
  const botTurn = playMove(session, "mulliganConfirm");
  expect(botTurn.state.players[1].council.some((c) => cards[c.def].type === "agent")).toBe(true);
  saveSession(botTurn);
  openPractice();
  await waitFor(() => {
    expect(readSession()?.record.moves[botTurn.record.moves.length]).toBe("mulliganConfirm");
  });
  fireEvent.click(screen.getByRole("button", { name: "New match" }));
  expect(screen.getByRole("combobox", { name: "Computer strategy" })).toHaveProperty(
    "value",
    "Raider",
  );
  fireEvent.click(screen.getByRole("radio", { name: "Pass and play" }));
  expect(screen.queryByRole("combobox", { name: "Computer strategy" })).toBeNull();
});

it("keeps the human's council visible while the computer acts and resumes its turn after reload", async () => {
  openPractice();
  expect(
    (screen.getByRole("radio", { name: "Play against computer" }) as HTMLInputElement).checked,
  ).toBe(true);
  fireEvent.click(await screen.findByRole("button", { name: "Start match" }));
  const initial = readSession()!;
  expect(initial.record.mode).toBe("bot");
  expect(screen.queryByText("Private handoff")).toBeNull();
  const names = initial.state.players[0].council.map((c) => cards[c.def].name);
  fireEvent.click(screen.getByRole("button", { name: "Keep opening hand" }));
  expect(screen.getByRole("heading", { name: "Computer is playing" })).toBeTruthy();
  const botStart = readSession()!;
  expect(botStart.state.actor).toBe(1);
  cleanup();
  openPractice();
  expect(await screen.findByRole("heading", { name: "Computer is playing" })).toBeTruthy();
  const hand = screen.getByRole("region", { name: "Your council" });
  expect(
    within(hand)
      .getAllByRole("button")
      .filter((b) => b.hasAttribute("aria-pressed"))
      .map((b) => b.getAttribute("aria-label")),
  ).toEqual(names);
  await waitFor(() => expect(readSession()!.state.actor).toBe(0), { timeout: 5000 });
  expect(screen.queryByText("Private handoff")).toBeNull();
  expect(readSession()!.record.moves.length).toBeGreaterThan(botStart.record.moves.length);
  expect(screen.getByRole("region", { name: "Your council" })).toBeTruthy();
});

it("cancels the computer's pending decision when starting a pass-and-play match", async () => {
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Start match" }));
  fireEvent.click(screen.getByRole("button", { name: "Keep opening hand" }));
  expect(screen.getByRole("heading", { name: "Computer is playing" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "New match" }));
  fireEvent.click(screen.getByRole("radio", { name: "Pass and play" }));
  fireEvent.click(screen.getByRole("button", { name: "Start match" }));
  const next = readSession()!;
  expect(next.record.mode).toBe("hotseat");
  expect(next.record.moves).toEqual([]);
  expect(screen.getByRole("button", { name: "Open Player 1 view" })).toBeTruthy();
  await new Promise((resolve) => setTimeout(resolve, 450));
  expect(readSession()).toEqual(next);
});

it("pays Ulin Marr’s cipher by selecting the required card on the grid", async () => {
  const match = opening();
  const options = { ...match.record, seed: 2 };
  let state = createGame(options);
  const actions: string[] = [];
  function step(id: string) {
    actions.push(id);
    state = applyMove(state, state.actor, id);
  }
  function passPriority() {
    for (;;) {
      const pass = getLegalMoves(state, state.actor).find(
        (m) => m.kind === "passReaction" || m.kind === "pass",
      );
      if (!pass) return;
      step(pass.id);
    }
  }
  step("mulliganConfirm");
  step("mulliganConfirm");
  passPriority();
  const source = state.players[0].council.find((c) => cards[c.def].type !== "moment")!;
  step(`stage:${source.id}:0`);
  passPriority();
  const ulin = state.players[1].council.find((c) => cards[c.def].name === "Ulin Marr")!;
  step(`stage:${ulin.id}:0`);
  passPriority();
  step("delve:archives");
  passPriority();
  step("discover");
  const beforeCipher = state;
  const take = getLegalMoves(state, state.actor).find((m) => m.kind === "take")!;
  step("take");
  expect(planMove(beforeCipher, state, take, 0).label).toContain("Secure pending");
  const capture = vi.fn();
  expect(
    showMove(projectGame(beforeCipher, 0), projectGame(state, 0), take, true, capture),
  ).toContain("Secure pending");
  expect(capture).not.toHaveBeenCalled();
  expect(planMove(beforeCipher, state, take, 0).cue).toBe("choice.confirm");
  saveSession({ state, record: { ...options, moves: actions, mode: "bot" } });
  openPractice();
  expect(await screen.findByText(/Pay the cipher/)).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: `Player 1, Front archives, ${cards[source.def].name}` }),
  );
  const paid = readSession()!.state;
  expect(paid.players[0].grid[0]?.exhausted).toBe(true);
  expect(paid.players[0].score.map((c) => c.id)).toContain(ulin.id);
});

it("shifts a staged card by clicking its occupied slot and an adjacent destination", async () => {
  let session = opening();
  const use = (kind: string, slot?: number) => {
    const move = getLegalMoves(session.state, session.state.actor).find(
      (m) => m.kind === kind && (slot === undefined || m.slot === slot),
    )!;
    session = playMove(session, move.id);
  };
  const pass = () => {
    for (;;) {
      const choice = getLegalMoves(session.state, session.state.actor).find(
        (m) => m.kind === "passReaction" || m.kind === "pass",
      );
      if (!choice) return;
      session = playMove(session, choice.id);
    }
  };
  use("mulliganConfirm");
  use("mulliganConfirm");
  pass();
  use("stage", 0);
  pass();
  use("gain");
  pass();
  const staged = session.state.players[0].grid[0]!;
  saveSession(session);
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Open Player 1 view" }));
  fireEvent.click(
    screen.getByRole("button", { name: `Player 1, Front archives, ${cards[staged.def].name}` }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Player 1, Front council, Empty" }));
  const grid = readSession()!.state.players[0].grid;
  expect(grid[0]).toBeNull();
  expect(grid[1]?.id).toBe(staged.id);
});

function reachNetworkDiscovery() {
  const openingSession = opening();
  const record = { ...openingSession.record, mode: "bot" as const, moves: [] as string[] };
  let state = openingSession.state;
  for (let count = 0; count < 60 && !projectGame(state, 0).setAside.length; count++) {
    const legal = getLegalMoves(state, state.actor);
    const next =
      legal.find((m) => ["mulliganConfirm", "passReaction", "pass"].includes(m.kind)) ??
      legal.find((m) => m.kind === "delve" && m.district === "network" && state.actor === 0) ??
      legal.find((m) => ["continue", "heat", "gain"].includes(m.kind));
    if (!next) throw new Error("Unable to reach a Network discovery");
    state = applyMove(state, state.actor, next.id);
    record.moves.push(next.id);
  }
  return { state, record };
}

it("lets either player inspect a district discovery while it is set aside", async () => {
  const { state, record } = reachNetworkDiscovery();
  const revealed = projectGame(state, 0).setAside[0];
  expect(revealed.definition).toBeTruthy();
  saveSession({ record, state });
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: /^Set aside 1$/ }));
  const dialog = screen.getByRole("dialog", { name: "Set aside" });
  expect(within(dialog).getByRole("button", { name: revealed.definition!.name })).toBeTruthy();
});

it("names the public action before offering priority, with the staged face concealed", async () => {
  const match = opening();
  const record = { ...match.record, moves: [] as string[] };
  let state = match.state;
  const step = (id: string) => {
    record.moves.push(id);
    state = applyMove(state, state.actor, id);
  };
  step("mulliganConfirm");
  step("mulliganConfirm");
  while (state.phase === "instant") step("pass");
  const stage = getLegalMoves(state, 0).find((m) => m.kind === "stage" && m.slot === 0)!;
  step(stage.id);
  if (state.actor === 0) step("passReaction");
  const rival = projectGame(state, 1);
  expect(rival.windowContext?.text).toMatch(/facedown card in front archives/i);
  saveSession({ record, state });
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Open Player 2 view" }));
  expect(screen.getByText(rival.windowContext!.text)).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Player 1, Front archives, Unforged card" }),
  ).toBeTruthy();
});

it("inspects known and hidden Network cards without drawing or starting a delve", async () => {
  const discovery = reachNetworkDiscovery();
  let state = discovery.state;
  const record = { ...discovery.record, mode: "hotseat" as const };
  for (let count = 0; count < 60; count++) {
    if (
      state.actor === 0 &&
      state.phase === "action" &&
      projectGame(state, 0).players[1].knownNetwork?.length
    )
      break;
    const legal = getLegalMoves(state, state.actor);
    const move = legal.find((m) =>
      ["skipTrigger", "leave", "passReaction", "pass", "gain"].includes(m.kind),
    );
    if (!move) throw new Error("Cannot finish Network discovery");
    state = applyMove(state, state.actor, move.id);
    record.moves.push(move.id);
  }
  const rival = projectGame(state, 0).players[1];
  expect(rival.knownNetwork).toHaveLength(1);
  const own = projectGame(state, 0).players[0];
  expect(own.knownNetwork).toHaveLength(0);
  saveSession({ state, record });
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Open Player 1 view" }));
  const rivalPile = screen.getByRole("button", {
    name: `Player 2 network, ${rival.networkCount} cards`,
  });
  expect(rivalPile.dataset.command).toBe("delve");
  fireEvent.keyDown(rivalPile, { key: "F10", shiftKey: true });
  const modal = screen.getByRole("dialog", { name: "Player 2 Network" });
  const list = within(modal).getByRole("list", { name: "Known cards, top first" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  expect(within(list).getByRole("button", { name: rival.knownNetwork![0].name })).toBeTruthy();
  expect(within(modal).getByText(`${rival.networkCount} cards in the Network.`)).toBeTruthy();
  expect(within(modal).getByText(`${rival.networkCount - 1} hidden.`)).toBeTruthy();
  fireEvent.click(within(modal).getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "Inspect Player 1 Network" }));
  const hidden = screen.getByRole("dialog", { name: "Player 1 Network" });
  expect(within(hidden).queryByRole("list")).toBeNull();
  expect(within(hidden).getByText("The card faces are hidden.")).toBeTruthy();
  expect(readSession()!.record.moves).toEqual(record.moves);
  fireEvent.click(within(hidden).getByRole("button", { name: "Close" }));
  fireEvent.click(
    screen.getByRole("button", { name: `Player 1 network, ${own.networkCount} cards` }),
  );
  expect(readSession()!.state.players[0].network.length).toBe(own.networkCount - 1);
});

function openingPriority(seed: number, mode: "bot" | "hotseat"): Session {
  const record = { ...opening().record, seed, mode, moves: ["mulliganConfirm", "mulliganConfirm"] };
  let state = createGame(record);
  for (const id of record.moves) state = applyMove(state, state.actor, id);
  return { state, record };
}

it("highlights Pass only after the last optional action is spent", async () => {
  const session = openingPriority(1, "bot");
  session.record.priorityMode = "Manual";
  saveSession(session);
  openPractice();
  const pass = await screen.findByRole("button", { name: "Pass instant priority" });
  expect(pass.dataset.required).toBeUndefined();
  const grid = screen.getByRole("region", { name: "District grids" });
  fireEvent.click(within(grid).getByRole("button", { name: /Seeker Collect/i }));

  const finish = await screen.findByRole("button", { name: "Finish using instants" });
  expect(finish.dataset.required).toBe("true");
  fireEvent.click(finish);
  expect(screen.getByRole("button", { name: "Pass unavailable" }).dataset.required).toBeUndefined();
});

it("passes from the shared table without opening either Council", async () => {
  const session = openingPriority(1, "hotseat");
  saveSession(session);
  openPractice();
  const pass = await screen.findByRole("button", { name: "Pass instant priority" });
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Inspect council" })).toBeNull();
  fireEvent.click(pass);
  expect(readSession()).toEqual(playMove(session, "pass"));
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
});

it("honors each seat's round pass, stops for main actions, and replays the passes", async () => {
  const session = openingPriority(1, "hotseat");
  saveSession(session);
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Open Player 1 view" }));
  const hud = screen.getByRole("region", { name: "Player 1 status" });
  fireEvent.click(within(hud).getByRole("button", { name: "Inspect council" }));
  const council = screen.getByRole("dialog", { name: "Your council" });
  fireEvent.click(within(council).getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "Pass priority for this round" }));
  fireEvent.click(screen.getByRole("button", { name: "Open Player 2 view" }));
  fireEvent.click(screen.getByRole("button", { name: "Pass priority for this round" }));
  fireEvent.click(screen.getByRole("button", { name: "Open Player 1 view" }));
  expect(screen.getByRole("heading", { name: /Your move|Forge during/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Gain 1 shard" }));
  const next = readSession()!;
  expect(next.state.actor).toBe(1);
  expect(next.state.phase).toBe("action");
  expect(next.record.moves.slice(-3)).toEqual(["gain", "pass", "pass"]);
  fireEvent.click(screen.getByRole("button", { name: "Open Player 2 view" }));
  fireEvent.click(screen.getByRole("button", { name: "Resume manual priority" }));
  fireEvent.click(screen.getByRole("button", { name: "Gain 1 shard" }));
  expect(readSession()!.state.actor).toBe(1);
  expect(screen.getByRole("button", { name: "Pass instant priority" })).toBeTruthy();
});

it("offers keyboard inspection in the quick menu without executing a move", async () => {
  const view = projectGame(openingPriority(22, "bot").state, 0);
  const rush = view.moves.filter((move) => move.kind === "rush");
  const card = view.players[0].council.find((item) => item.id === rush[0].cardId)!;
  const onInspect = vi.fn();
  const onMove = vi.fn();
  const onPlace = vi.fn();
  render(
    <MantineProvider env="test">
      <CardMenu
        source={{ card, element: document.body }}
        moves={rush}
        onClose={vi.fn()}
        onInspect={onInspect}
        onMove={onMove}
        onPlace={onPlace}
      />
    </MantineProvider>,
  );
  expect(await screen.findByRole("menuitem", { name: /Rush card/ })).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("menuitem", { name: /Inspect card/ }), { key: "Enter" });
  expect(onInspect).toHaveBeenCalledOnce();
  expect(onMove).not.toHaveBeenCalled();
  expect(onPlace).not.toHaveBeenCalled();
});

it("uses shared fans for both hands and exposes only anonymous backs for the opponent", async () => {
  const session = openingPriority(22, "bot");
  saveSession(session);
  openPractice();
  const hand = await screen.findByRole("region", { name: "Your council" });
  const fan = within(hand).getByRole("list", { name: "Council cards" });
  expect(fan.dataset.activeFan).toBe("true");
  expect(within(fan).getAllByRole("listitem")).toHaveLength(
    session.state.players[0].council.length,
  );
  const opponent = screen.getByRole("button", { name: "Player 2 council, 5 cards" });
  const backs = opponent.parentElement!.querySelector('[aria-hidden="true"] [data-active-fan]');
  expect(backs?.querySelectorAll('[role="listitem"]')).toHaveLength(
    session.state.players[1].council.length,
  );
  expect(backs?.querySelector("button, img, [tabindex]")).toBeNull();
  expect(backs?.textContent).toBe("");
  for (const card of session.state.players[1].council) {
    expect(backs?.querySelector(`[data-entity-id="${card.id}"]`)).toBeNull();
  }
});

it("marks only the human's legal instant sources, then clears the marks on the computer's response", async () => {
  // Both seekers can collect and both hands can Rush Kryzar. Each hand still belongs to just one viewer.
  const session = openingPriority(22, "bot");
  const actor = projectGame(session.state, 0);
  const own = actor.players[0];
  const eligible = own.council
    .filter((c) => actor.moves.some((m) => m.cardId === c.id))
    .map((c) => c.definition!.name);
  expect(eligible).toEqual(["Kryzar the Rat"]);
  saveSession(session);
  openPractice();
  const self = await screen.findByRole("region", { name: "Player 1 status" });
  const rival = screen.getByRole("region", { name: "Player 2 status" });
  expect(within(self).getByText("Your response")).toBeTruthy();
  expect(within(self).getByRole("button", { name: /Abnus Orzo/ }).dataset.legal).toBe("true");
  expect(
    within(rival).getByRole("button", { name: /Chairman Bo Pax/ }).dataset.legal,
  ).toBeUndefined();
  const hand = screen.getByRole("region", { name: "Your council" });
  const marked = () =>
    within(hand)
      .getAllByRole("button")
      .filter((b) => b.dataset.playable === "true");
  expect(marked().map((b) => b.getAttribute("aria-label"))).toEqual(eligible);
  fireEvent.click(screen.getByRole("button", { name: "Pass instant priority" }));
  expect(within(rival).getByText("Computer acting")).toBeTruthy();
  expect(within(self).queryByText("Your response")).toBeNull();
  expect(
    within(rival).getByRole("button", { name: /Chairman Bo Pax/ }).dataset.legal,
  ).toBeUndefined();
  expect(marked()).toHaveLength(0);
});

it("shows a private reaction only after handoff and removes that cue when the player passes", async () => {
  const opening = openingPriority(1, "hotseat");
  let state = applyMove(opening.state, 0, "pass");
  state = applyMove(state, 1, "pass");
  const stage = projectGame(state, 0).moves.find((m) => m.kind === "stage")!;
  state = applyMove(state, 0, stage.id);
  const record = { ...opening.record, moves: [...opening.record.moves, "pass", "pass", stage.id] };
  saveSession({ state, record });
  openPractice();
  expect(await screen.findByRole("button", { name: "Open Player 1 view" })).toBeTruthy();
  expect(screen.queryByText("Your response")).toBeNull();
  expect(screen.queryByRole("button", { name: "Likely a Trap" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open Player 1 view" }));
  const self = screen.getByRole("region", { name: "Player 1 status" });
  expect(within(self).getByText("Your response")).toBeTruthy();
  const hand = screen.getByRole("region", { name: "Your council" });
  expect(within(hand).getByRole("button", { name: "Likely a Trap" }).dataset.playable).toBe("true");
  expect(within(self).getByRole("button", { name: /Abnus Orzo/ }).dataset.legal).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: "Pass reaction priority" }));
  // The opponent has a publicly forced reaction pass. The original viewer keeps
  // the device and receives instant priority without the reaction card's rim.
  expect(screen.getByRole("heading", { name: /Collect|Pass|Forge|Play/ })).toBeTruthy();
  expect(
    within(hand).getByRole("button", { name: "Likely a Trap" }).dataset.playable,
  ).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: "Hide private view" }));
  expect(screen.queryByRole("region", { name: "Your council" })).toBeNull();
  expect(screen.queryByText("Your response")).toBeNull();
});

it.each(["hotseat", "bot"] as const)(
  "shows both final scores after restoring a %s match",
  async (mode) => {
    let session = opening();
    session.record.mode = mode;
    for (let i = 0; i < 1000 && session.state.winner === null; i++) {
      const move = chooseBotMove(projectGame(session.state, session.state.actor));
      if (!move) throw new Error("No legal move before match end");
      session = playMove(session, move.id);
    }
    expect(session.state.winner).not.toBeNull();
    expect(saveSession(session)).toBe(true);
    openPractice();
    const [first, second] = session.state.players.map((player) => player.score.length);
    const result = await screen.findByRole("dialog", { name: "Match ended" });
    const scores = result.querySelectorAll(".hwa-standings > div");
    for (const [index, label] of (mode === "bot"
      ? ["You", "Computer"]
      : ["Player 1", "Player 2"]
    ).entries()) {
      expect(scores[index]?.querySelector("small")?.textContent).toBe(label);
      expect(scores[index]?.querySelector("b")?.textContent).toBe(String([first, second][index]));
    }
    fireEvent.click(within(result).getByRole("button", { name: "Match log" }));
    const log = screen.getByRole("dialog", { name: "Match log" });
    expect(screen.queryByRole("dialog", { name: "Match ended" })).toBeNull();
    expect(within(log).getAllByRole("listitem").length).toBeGreaterThan(0);
    fireEvent.click(within(log).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("dialog", { name: "Match ended" })).toBeTruthy();
  },
);

it("defaults to Smart, pauses for Collect and restores the selected match mode", async () => {
  const session = openingPriority(1, "bot");
  saveSession(session);
  openPractice();
  const toggle = await screen.findByRole("button", { name: "Priority: Smart" });
  expect(
    within(screen.getByRole("heading", { name: /Collect|Pass|Forge|Play/ })).getByText("Collect"),
  ).toBeTruthy();
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole("button", { name: /^Manual/ }));
  expect(readSession()?.record.moves).toEqual(session.record.moves);
  cleanup();
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Priority: Manual" }));
  fireEvent.click(screen.getByRole("button", { name: /^Full auto-pass/ }));
  await screen.findByRole("heading", { name: /Your move|Forge during/ }, { timeout: 5000 });
  expect(readSession()?.state.actor).toBe(0);
  expect(readSession()?.record.moves[session.record.moves.length]).toBe("pass");
  expect(readSession()?.record.priorityMode).toBe("Full auto-pass");
});
it("Smart yields only empty priority windows and Full never chooses a main action", () => {
  const pass = { kind: "pass", label: "Pass", id: "pass" };
  expect(shouldYield("Manual", [pass])).toBe(false);
  expect(shouldYield("Smart", [pass])).toBe(true);
  for (const kind of ["forge", "collect", "rush", "ability"]) {
    const action = { kind, label: kind, id: kind };
    const moves = [{ ...pass, kind: kind === "ability" ? "passReaction" : "pass" }, action];
    expect(shouldYield("Smart", moves)).toBe(false);
    expect(shouldYield("Full auto-pass", moves)).toBe(true);
    expect(shouldYield("Full auto-pass", [action])).toBe(false);
  }
});

it("enlarges the original hand art on mouse hover and dismisses it before dragging", async () => {
  saveSession(openingPriority(1, "bot"));
  openPractice();
  const hand = await screen.findByRole("region", { name: "Your council" });
  const card =
    within(hand)
      .getAllByRole("button")
      .find((b) => b.dataset.draggable === "true") ?? within(hand).getAllByRole("button")[0];
  const hover = Object.assign(new MouseEvent("pointerover", { bubbles: true, clientX: 20 }), {
    pointerType: "mouse",
  });
  fireEvent(card, hover);
  const preview = document.querySelector(".hwa-peek");
  expect(preview?.getAttribute("data-side")).toBe("right");
  expect(preview?.getAttribute("src")).toEqual(card.querySelector("img")?.getAttribute("src"));
  fireEvent.pointerDown(card);
  expect(document.querySelector(".hwa-peek")).toBeNull();
});

function mobileViewport() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 700px"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

it("previews an opening card on hold without marking it for replacement", async () => {
  mobileViewport();
  try {
    const session = opening();
    session.record.mode = "bot";
    saveSession(session);
    openPractice();
    const hand = await screen.findByRole("region", { name: "Your council" });
    const card = within(hand).getAllByRole("button")[0];
    vi.useFakeTimers();
    fireEvent.pointerDown(card);
    fireEvent.touchStart(card, { touches: [{ clientX: 60, clientY: 370 }] });
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(document.querySelector<HTMLImageElement>(".hwa-peek[data-touch]")?.src).toBe(
      card.querySelector("img")?.src,
    );
    fireEvent.touchEnd(card);
    fireEvent.click(card, { detail: 1 });
    expect(document.querySelector(".hwa-peek")).toBeNull();
    expect(readSession()?.record.moves).toEqual([]);
    fireEvent.pointerDown(card);
    fireEvent.click(card, { detail: 1 });
    expect(readSession()?.record.moves).toHaveLength(1);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it.each(["bot", "hotseat"] as const)(
  "retains mobile tabs and read-only controls for %s review",
  async (mode) => {
    mobileViewport();
    const session = opening();
    session.state.phase = "finished";
    session.state.winner = 1;
    session.record.mode = mode;
    const restore = vi.spyOn(sessions, "readSession").mockReturnValueOnce(session);
    try {
      openPractice();
      const dialog = await screen.findByRole("dialog", { name: "Match ended" });
      fireEvent.click(within(dialog).getByRole("button", { name: "View board" }));
      const rail = screen.getByRole("region", { name: "Match review" });
      expect(rail.lastElementChild?.hasAttribute("disabled")).toBe(true);
      expect(screen.getByRole("button", { name: "Your grid" })).toBeTruthy();
      expect(screen.queryByRole("region", { name: "Your council" }) !== null).toBe(mode === "bot");
      fireEvent.click(within(rail).getByRole("button", { name: "Show result" }));
      expect(await screen.findByRole("dialog", { name: "Match ended" })).toBeTruthy();
    } finally {
      restore.mockRestore();
      vi.unstubAllGlobals();
    }
  },
);

function openPopulatedMobilePractice() {
  mobileViewport();
  // Each player has staged two cards and forged one. Kryzar is second in hand.
  const session = openingPriority(5, "bot");
  session.record.priorityMode = "Manual";
  for (const id of [
    "pass",
    "pass",
    "stage:p0-18:0",
    "passReaction",
    "passReaction",
    "forge:p0-18",
    "pass",
    "pass",
    "pass",
    "stage:p1-32:0",
    "passReaction",
    "passReaction",
    "pass",
    "forge:p1-32",
    "passReaction",
    "passReaction",
    "pass",
    "pass",
    "pass",
    "stage:p0-29:1",
    "passReaction",
    "passReaction",
    "pass",
    "pass",
    "stage:p1-3:1",
    "passReaction",
    "passReaction",
    "pass",
    "pass",
    "draw",
    "pass",
    "pass",
    "draw",
    "pass",
    "pass",
    "pass",
  ]) {
    session.state = applyMove(session.state, session.state.actor, id);
    session.record.moves.push(id);
  }
  saveSession(session);
  openPractice();
}

it("previews visible hand and grid cards on hold without playing them or blocking taps", async () => {
  try {
    openPopulatedMobilePractice();
    const hand = await screen.findByRole("region", { name: "Your council" });
    const kryzar = within(hand).getByRole("button", { name: "Kryzar the Rat" });
    const board = screen.getByRole("button", { name: /Front archives, Flooding Thoroughfare/ });
    vi.useFakeTimers();
    const touches = [{ clientX: 100, clientY: 300 }];
    for (const card of [kryzar, board]) {
      fireEvent.pointerDown(card);
      fireEvent.touchStart(card, { touches });
      act(() => {
        vi.advanceTimersByTime(410);
      });
      const preview = document.querySelector<HTMLImageElement>(".hwa-peek[data-touch]");
      expect(preview?.src).toBe(card.querySelector("img")?.src);
      fireEvent.contextMenu(card);
      fireEvent.touchEnd(card);
      fireEvent.click(card, { detail: 1 });
      expect(document.querySelector(".hwa-peek")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(kryzar.getAttribute("aria-pressed")).toBe("false");
    }
    fireEvent.pointerDown(kryzar);
    fireEvent.touchStart(kryzar, { touches });
    fireEvent.touchMove(kryzar, { touches: [{ clientX: 100, clientY: 280 }] });
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(document.querySelector(".hwa-peek")).toBeNull();
    fireEvent.touchCancel(kryzar);
    // Let the touch sensor remove its post-drag click guard.
    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.pointerDown(kryzar);
    fireEvent.click(kryzar, { detail: 1 });
    expect(kryzar.getAttribute("aria-pressed")).toBe("true");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("keeps the printed mobile hand and Rush cost through selection on a populated grid", async () => {
  try {
    openPopulatedMobilePractice();
    const hand = await screen.findByRole("region", { name: "Your council" });
    const card = within(hand).getByRole("button", { name: "Kryzar the Rat" });
    const face = card.querySelector("img");
    expect(face?.getAttribute("src")).toContain("/art/PRC-029");
    expect(hand.querySelectorAll("img")).toHaveLength(5);
    expect(
      screen.getByRole("button", { name: /Front archives, Flooding Thoroughfare/ }),
    ).toBeTruthy();
    fireEvent(
      card,
      Object.assign(new MouseEvent("pointerover", { bubbles: true }), {
        pointerType: "mouse",
      }),
    );
    const preview = document.querySelector('.hwa-peek[data-side="board"]');
    expect(preview?.getAttribute("src")).toBe(face?.getAttribute("src"));
    fireEvent.pointerDown(card);
    expect(document.querySelector(".hwa-peek")).toBeNull();
    fireEvent.click(card);
    expect(card.getAttribute("aria-pressed")).toBe("true");
    expect(card.querySelector("img")).toBe(face);
    expect(within(card).getByText(/Rush · 4/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(card.getAttribute("aria-pressed")).toBe("false");
    expect(within(card).getByText(/Rush · 4/)).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("keeps the delve decision on screen while inspecting the other grid and stopping auto-advance", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 700px"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    const session = openingPriority(2, "bot");
    for (const id of [
      "pass",
      "pass",
      "stage:p0-28:0",
      "passReaction",
      "passReaction",
      "pass",
      "pass",
      "stage:p1-35:3",
      "passReaction",
      "passReaction",
      "pass",
      "pass",
      "delve:council",
      "pass",
      "pass",
    ]) {
      session.state = applyMove(session.state, session.state.actor, id);
      session.record.moves.push(id);
    }
    saveSession(session);
    openPractice();
    const rail = within(await screen.findByRole("region", { name: "Match decisions" }));
    const stop = await rail.findByRole("button", { name: "Stop auto-advance" });
    expect(stop.textContent).toContain("3s");
    fireEvent.click(screen.getByRole("button", { name: "Your grid" }));
    expect(rail.getByText("Their council · Front")).toBeTruthy();
    expect(rail.getByRole("button", { name: "Retreat" })).toBeTruthy();
    fireEvent.click(stop);
    expect(readSession()?.record.advanceEmpty).toBe(false);
    expect(rail.queryByRole("button", { name: "Stop auto-advance" })).toBeNull();
    fireEvent.click(rail.getByRole("button", { name: "Advance" }));
    expect(rail.getByText("Their council · Middle")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Opponent’s grid/ }).getAttribute("aria-pressed"),
    ).toBe("true");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("keeps a single mobile Pass button at the end of the rail when priority changes", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 700px"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    const session = openingPriority(1, "bot");
    session.record.priorityMode = "Manual";
    saveSession(session);
    openPractice();
    const rail = await screen.findByRole("region", { name: "Match decisions" });
    const pass = await within(rail).findByRole("button", { name: "Pass instant priority" });
    expect(rail.lastElementChild).toBe(pass);
    expect(within(rail).getAllByText("Pass")).toHaveLength(1);
    fireEvent.click(pass);
    expect(rail.lastElementChild).toBe(pass);
    expect(pass.hasAttribute("disabled")).toBe(true);
    expect(pass.textContent).toBe("Pass");
    expect(readSession()?.record.moves.at(-1)).toBe("pass");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("executes Collect from the highlighted decision strip", async () => {
  saveSession(openingPriority(1, "bot"));
  openPractice();
  const strip = await screen.findByRole("region", { name: "Match decisions" });
  const before = readSession()!.state.players[0].shards;
  fireEvent.click(within(strip).getByRole("button", { name: "Collect" }));
  expect(readSession()!.state.players[0].shards).toBe(before + 1);
  expect(playCue.mock.calls).toEqual([["resource.gain"]]);
});

it("keeps automatic passes silent and plays manual pass feedback", () => {
  const state = openingPriority(1, "bot").state;
  const pass = projectGame(state, 0).moves.find((m) => m.kind === "pass")!;
  const after = applyMove(state, state.actor, pass.id);
  expect(planAutomaticMove(state, after, pass)).toBeNull();
  expect(planMove(state, after, pass, 0).cue).toBe("phase.change");
});
it("routes a manual pass in bot practice to the shared cue service once", async () => {
  const session = openingPriority(1, "bot");
  session.record.priorityMode = "Manual";
  saveSession(session);
  openPractice();
  fireEvent.click(await screen.findByRole("button", { name: "Pass instant priority" }));
  expect(playCue.mock.calls).toEqual([["phase.change"]]);
});

it.each([
  ["bot", 0, "Victory"],
  ["bot", 1, "Defeat"],
  ["hotseat", 1, "Player 2 wins"],
  ["hotseat", "draw", "Draw"],
] as const)("reviews a finished %s match with winner %s", async (mode, winner, title) => {
  const session = opening();
  session.state.phase = "finished";
  session.state.winner = winner;
  session.record.mode = mode;
  const restore = vi.spyOn(sessions, "readSession").mockReturnValueOnce(session);
  try {
    openPractice();
    const result = await screen.findByRole("dialog", { name: "Match ended" });
    expect(within(result).getByRole("heading", { name: title })).toBeTruthy();
    fireEvent.click(within(result).getByRole("button", { name: "View board" }));
    const show = screen.getByRole("button", { name: "Show result" });
    expect(document.activeElement).toBe(show);
    fireEvent.click(show);
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    expect(screen.getByText("Choose your seekers")).toBeTruthy();
  } finally {
    restore.mockRestore();
  }
});

it("describes public bot resource changes without inventing a target", () => {
  const view = projectGame(openingPriority(1, "bot").state, 0);
  view.actor = 1;
  const next = structuredClone(view);
  next.players[1].shards++;
  next.players[1].heat++;
  const move = { kind: "effect", id: "choice", label: "Private choice" };
  expect(showMove(view, next, move, true, vi.fn())).toBe("Computer +1 shard · +1 heat");
  expect(showMove(view, view, move, true, vi.fn())).toBe("");
});

it("holds empty-row travel while the decision strip is being read", async () => {
  let session = openingPriority(1, "bot");
  for (let i = 0; i < 20 && session.state.phase !== "passSlot"; i++) {
    const moves = getLegalMoves(session.state, session.state.actor);
    const move =
      moves.find((m) => m.kind === "pass" || m.kind === "passReaction") ??
      moves.find(
        (m) => m.kind === "delve" && m.district === "network" && session.state.actor === 0,
      ) ??
      moves.find((m) => m.kind === "gain");
    if (!move) throw Error("Missing delve step");
    session = playMove(session, move.id);
  }
  expect(session.state.phase).toBe("passSlot");
  saveSession(session);
  vi.useFakeTimers();
  try {
    openPractice();
    const bar = screen.getByRole("region", { name: "Match decisions" });
    fireEvent.pointerEnter(bar);
    expect(within(bar).queryByText(/Paused/)).toBeNull();
    fireEvent(
      bar,
      Object.assign(new MouseEvent("pointermove", { bubbles: true }), {
        pointerType: "mouse",
        movementX: 5,
        movementY: 0,
      }),
    );
    expect(within(bar).getByText(/Paused/)).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(readSession()?.record.moves).toEqual(session.record.moves);
    fireEvent.pointerLeave(bar);
    act(() => {
      vi.advanceTimersByTime(2401);
    });
    expect(readSession()!.record.moves.length).toBeGreaterThan(session.record.moves.length);
  } finally {
    vi.useRealTimers();
  }
});
it("keeps the winning agent visible before the result and plays the capture effect", () => {
  const view = projectGame(openingPriority(1, "bot").state, 0);
  const agent = view.players[0].council.find((c) => c.definition?.image)!;
  const next = structuredClone(view);
  next.players[0].score.push(agent);
  next.winner = 0;
  render(
    <div className="hwa-hud" data-seat="0">
      <i />
      <i />
      <i />
      <i />
      <span className="hwa-token" />
    </div>,
  );
  const target = document.querySelector(".hwa-token")!;
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 30, 40, 40));
  const sound = vi.fn();
  vi.useFakeTimers();
  try {
    showMove(view, next, { kind: "take", id: "take", label: "Secure" }, false, sound);
    expect(sound).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1500);
    expect(document.querySelector(".hwa-capture img")).toBeTruthy();
    vi.advanceTimersByTime(300);
    expect(document.querySelector(".hwa-capture")).toBeNull();
  } finally {
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});

it("signals a playable response after an automatic pass without playing a pass sound", () => {
  const after = projectGame(openingPriority(1, "bot").state, 0);
  const before = { ...after, actor: 1 as const, moves: [] };
  const pass = { id: "pass", kind: "pass", label: "Pass" };
  const sound = vi.fn();
  expect(needsPriority(before, after)).toBe(true);
  expect(needsPriority(before, { ...after, moves: [pass] })).toBe(false);
  showMove(before, after, pass, false, sound);
  expect(sound).not.toHaveBeenCalled();
});
it("names the cache source and quantity instead of a generic ability", () => {
  const before = projectGame(openingPriority(1, "bot").state, 0);
  const after = structuredClone(before);
  const card = after.players[0].council[0];
  after.players[0].grid[0] = { ...card, tokens: 2 };
  const move = { id: "cache", kind: "ability", label: "Cache 2", cardId: card.id };
  const sound = vi.fn();
  expect(showMove(before, after, move, true, sound)).toContain("Cache 2");
  expect(sound).not.toHaveBeenCalled();
});

it("distinguishes a confrontation from a district discovery", () => {
  const before = projectGame(openingPriority(1, "bot").state, 0);
  const after = structuredClone(before);
  after.engaged = after.players[0].council[0];
  const sound = vi.fn();
  expect(
    showMove(before, after, { kind: "confront", id: "confront", label: "Confront" }, true, sound),
  ).toMatch(/^Confront · /);
  expect(sound).not.toHaveBeenCalled();
});

it("does not announce retained tokens when a card turns facedown or is revealed", () => {
  const visible = projectGame(openingPriority(1, "bot").state, 0);
  const card = { ...visible.players[0].council[0], forged: true, tokens: 2 };
  visible.players[1].grid[0] = card;
  const hidden = structuredClone(visible);
  hidden.players[1].grid[0] = { ...card, id: "hidden-1-slot-0", definition: null, forged: false };
  const move = { id: "recalibrate", kind: "ability", label: "Recalibrate" };
  for (const [before, after] of [
    [visible, hidden],
    [hidden, visible],
  ]) {
    expect(showMove(before, after, move, true, vi.fn())).not.toContain("Cache");
  }
});
