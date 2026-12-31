// @vitest-environment jsdom
import { useState } from "react";
import { grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import {
  favorableWinds,
  grayWolf,
  woodlandSquirrels,
  goldenPawn,
  fireball,
} from "@tcg/grand-archive-cards";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { projectGrandArchiveViewerSimulator } from "@tcg/grand-archive-server-adapter";
import { GrandArchiveSimulatorProviders } from "./App";
import { GrandArchiveTabletop } from "./GrandArchiveTabletop";
import { grandArchiveHarnessFixture } from "./fixtureProjection";
import { findGrandArchiveNativeFixture } from "./native-fixtures";
afterEach(cleanup);

it("lets the player restart an impossible dependent declaration without submitting it", async () => {
  const { server, submissions } = renderNativeFixture("native-dependent-trigger");
  const version = server.getStateID();
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "40" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Choose allies, then target one of those allies again.",
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Choose amount 40" }));
  await screen.findByText(/too few legal candidates/);
  expect(submissions).toHaveLength(0);
  expect(server.getStateID()).toBe(version);
  fireEvent.click(screen.getByRole("button", { name: "Restart choices" }));
  await screen.findByText("Choose X.");
  expect(screen.queryByText(/too few legal candidates/)).toBeNull();
  expect(submissions).toHaveLength(0);
});

it("previews dependent trigger choices and submits the final native declaration", async () => {
  const { server, submissions } = renderNativeFixture("native-dependent-trigger");
  const originalVersion = server.getStateID();
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "32" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Choose allies, then target one of those allies again.",
    }),
  );
  await screen.findByText("Choose Y.");
  expect(screen.getByRole("button", { name: "Choose amount 32" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Choose amount 34" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Choose amount 33" }));
  await screen.findByRole("status", { name: "Selection progress — 0 of 2 selected." });
  const allies = Object.values(server.runtime.state.objects).filter(
    (card) => card.controllerId === "p2" && card.definitionId === woodlandSquirrels.canonicalId,
  );
  const select = (id: string) =>
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
    );
  select(allies[1]!.id);
  select(allies[2]!.id);
  await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
  expect(submissions).toHaveLength(0);
  expect(server.getStateID()).toBe(originalVersion);
  select(allies[2]!.id);
  await waitFor(() => expect(submissions).toHaveLength(1));
  expect(server.runtime.state.decision).toBeNull();
  expect(server.runtime.state.stack.at(-1)).toMatchObject({
    variables: { X: 32, Y: 33 },
    targets: [
      { binding: "first", targetIds: [allies[1]!.id, allies[2]!.id] },
      { binding: "second", targetIds: [allies[2]!.id] },
    ],
  });
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const version = server.getStateID();
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
  }
  expect(server.runtime.state.objects[allies[2]!.id]!.counters["named:preview"]).toBe(33);
});

it.each([
  "ability",
  "card",
  "command",
  "prepare",
  "prepare-skip",
  "imbue",
  "imbue-skip",
  "ephemerate",
] as const)("completes native %s activation and sequential payment choices", async (kind) => {
  const { server, submissions } = renderNativeFixture(
    `native-${kind.endsWith("-skip") ? kind.replace("-skip", "") : kind}-payment`,
  );
  const version = server.getStateID();
  const action = server
    .getInteractionView("p1")
    .actions.find((entry) =>
      entry.id.startsWith(`grand-archive:${kind === "ability" ? "ability" : "card"}:`),
    );
  if (!action?.source) throw new Error("Expected native ability source");
  const select = (id: string) =>
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
    );
  const hand = Object.values(server.runtime.state.objects).filter(
    (card) =>
      card.zone === "hand" && card.ownerId === "p1" && card.id !== action.source!.instanceId,
  );
  const champion = Object.values(server.runtime.state.objects).find(
    (card) => card.zone === "field" && card.ownerId === "p2",
  )!;
  if (kind === "ephemerate") {
    fireEvent.click(screen.getByText("Your zones"));
    fireEvent.click(await screen.findByRole("button", { name: "Graveyard, 1 cards" }));
    fireEvent.click(await screen.findByRole("button", { name: /Ephemerate payment fixture/ }));
  } else select(action.source.instanceId);
  if (kind === "ability") {
    expect(await screen.findByRole("button", { name: "Attack with Payment fixture" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Activate Payment fixture/ }));
  } else {
    fireEvent.click(
      await screen.findByRole("button", {
        name:
          kind === "ephemerate"
            ? "Ephemerate Ephemerate payment fixture"
            : kind.startsWith("imbue")
              ? "Activate Imbue payment fixture"
              : kind.startsWith("prepare")
                ? "Activate Prepare payment fixture"
                : kind === "command"
                  ? "Activate Command payment fixture"
                  : "Activate Card payment fixture",
      }),
    );
  }
  if (kind === "prepare") {
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Select Prepare 2 — Remove 2 preparation counters",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Select Prepare 1 — Remove 1 preparation counter" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
  } else if (kind === "prepare-skip") {
    fireEvent.click(await screen.findByRole("button", { name: /^Skip$/ }));
  }
  if (kind.startsWith("imbue")) {
    fireEvent.click(
      await screen.findByRole("button", { name: kind === "imbue" ? "Reveal" : "Keep hidden" }),
    );
    if (kind === "imbue") {
      fireEvent.click(await screen.findByRole("button", { name: /^Giant Tortoise$/ }));
      fireEvent.click(screen.getByRole("button", { name: "Confirm selections" }));
    }
  }
  const commandUnit =
    kind === "command"
      ? Object.values(server.runtime.state.objects).filter(
          (card) =>
            card.controllerId === "p1" &&
            card.zone === "field" &&
            card.definitionId === goldenPawn.canonicalId,
        )[1]
      : undefined;
  if (commandUnit) {
    await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
    select(commandUnit.id);
  }
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "32" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
  select(champion.id);
  fireEvent.click(
    await screen.findByRole("button", {
      name: `Select ${kind === "ability" ? 1 : 2}. Move from hand to graveyard`,
    }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: `Select ${kind === "ability" ? 2 : 1}. Pay 1 reserve` }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
  select(hand[0]!.id);
  if (kind !== "imbue") {
    expect(await screen.findByRole("button", { name: "Choose Giant Tortoise" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Choose Woodland Squirrels" })).toBeNull();
    expect(submissions).toHaveLength(0);
    expect(server.getStateID()).toBe(version);
    fireEvent.click(screen.getByRole("button", { name: "Choose Giant Tortoise" }));
  }
  await waitFor(() => expect(submissions).toHaveLength(1));
  if (kind.startsWith("imbue"))
    expect(server.runtime.state.stack.at(-1)?.activationStates.includes("imbued") ?? false).toBe(
      kind === "imbue",
    );
  if (kind.startsWith("prepare")) {
    const ownChampion = Object.values(server.runtime.state.objects).find(
      (card) => card.controllerId === "p1" && card.zone === "field",
    )!;
    expect(ownChampion.counters.preparation).toBe(kind === "prepare" ? 0 : 3);
    expect(server.runtime.state.stack.at(-1)?.activationStates.includes("prepared") ?? false).toBe(
      kind === "prepare",
    );
  }
  expect(server.runtime.state.objects[hand[0]!.id]!.zone).toBe("graveyard");
  expect(server.runtime.state.objects[hand[2]!.id]!.zone).toBe("memory");
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const before = server.getStateID();
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.getStateID()).toBeGreaterThan(before));
  }
  expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
  if (kind === "ephemerate")
    expect(
      Object.values(server.runtime.state.objects).find(
        (card) => card.id === action.source?.instanceId,
      )?.zone,
    ).toBe("banishment");
  if (commandUnit) {
    expect(server.runtime.state.objects[commandUnit.id]!.states.has("rested")).toBe(true);
    expect(server.runtime.state.decision).toMatchObject({
      kind: "declare-resolved-attack",
      attackerCandidates: [commandUnit.id],
    });
  }
});

function renderNativeFixture(id: string) {
  const server = findGrandArchiveNativeFixture(id)!.createServer();
  const submissions: unknown[] = [];
  function NativeTable() {
    const [, update] = useState(0);
    const wait = server.runtime.waitState();
    const actor = "playerId" in wait ? wait.playerId : "p1";
    const interactionView = server.getInteractionView(actor);
    const resources = server.getViewerResources({ role: "player", actorId: actor });
    const fixture = grandArchiveHarnessFixture(
      id,
      "Glimpse",
      "Native Scry",
      projectGrandArchiveViewerSimulator(
        server.getViewerState({ role: "player", actorId: actor }),
        { ...resources, interactionView },
      ),
    );
    return (
      <GrandArchiveTabletop
        fixture={fixture}
        onPreviewProtocolInteraction={async (request) => server.previewInteraction(actor, request)}
        onSubmitProtocolInteraction={(submission) => {
          const result = server.submitInteraction(actor, submission, {
            gameId: "native-choice-ui",
            sourceAuthority: "client",
          });
          submissions.push(submission);
          if (result.success) update((version) => version + 1);
          return result.success;
        }}
      />
    );
  }
  render(
    <GrandArchiveSimulatorProviders>
      <NativeTable />
    </GrandArchiveSimulatorProviders>,
  );
  return { server, submissions };
}

it("submits a native Scry order directly from the serialized viewer UI", async () => {
  const { server, submissions } = renderNativeFixture("native-glimpse");
  const scryAction = server
    .getInteractionView("p1")
    .actions.find((action) => action.text.key.includes("Activate Scry"))!;
  const scryCard = document.querySelector<HTMLButtonElement>(
    `button[data-sim-entity-id="${scryAction.source!.instanceId}"]`,
  );
  if (!scryCard) throw new Error("Missing native Scry card control");
  fireEvent.click(scryCard);
  fireEvent.click(await screen.findByRole("button", { name: /Activate Scry/ }));
  for (let step = 0; step < 8 && !server.runtime.state.decision; step++) {
    const version = server.runtime.state.stateVersion;
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.runtime.state.stateVersion).toBeGreaterThan(version));
  }
  expect(server.runtime.state.decision?.kind).toBe("resolve-glimpse");
  const dialog = await screen.findByRole("dialog", { name: "Arrange your deck" });
  const pool = within(dialog).getByRole("region", { name: "Unplaced cards" });
  expect(within(pool).getAllByRole("button", { name: /^Pick up / })).toHaveLength(2);
  expect(within(pool).getByRole("button", { name: "Pick up Gray Wolf" })).toBeTruthy();
  expect(within(pool).getByRole("button", { name: "Pick up Favorable Winds" })).toBeTruthy();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Place Gray Wolf in Bottom of deck" }),
  );
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Place Favorable Winds in Top of deck" }),
  );
  const calls = submissions.length;
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm order" }));
  await waitFor(() => expect(submissions).toHaveLength(calls + 1));
  expect(server.runtime.state.decision).toBeNull();
  expect(submissions.at(-1)).toMatchObject({ values: { "glimpse-action": ["reorder"] } });
  const { objects, zones } = server.runtime.state;
  const player = zones[grandArchivePlayerId("p1")];
  // Scry draws the new top card into memory immediately after the reorder.
  expect(player.memory.map((id) => objects[id]!.definitionId)).toContain(
    favorableWinds.canonicalId,
  );
  expect(objects[player["main-deck"].at(-1)!]!.definitionId).toBe(grayWolf.canonicalId);
  expect(screen.queryByRole("button", { name: "Return cards to deck" })).toBeNull();
});

it.each([false, true])(
  "Starcalls a free card and spends Arisanna's replacement only when selected (%s)",
  async (replacement) => {
    const { server, submissions } = renderNativeFixture("native-starcall");
    const starcalledCard = Object.values(server.runtime.state.objects).find(
      (card) => card.definitionId === woodlandSquirrels.canonicalId && card.zone === "main-deck",
    )!;
    const scry = server
      .getInteractionView("p1")
      .actions.find((action) => action.text.key.includes("Activate Scry"))!;
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(
        `button[data-sim-entity-id="${scry.source!.instanceId}"]`,
      )!,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Activate Scry/ }));
    for (let step = 0; step < 8 && !server.runtime.state.decision; step++) {
      const version = server.runtime.state.stateVersion;
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.runtime.state.stateVersion).toBeGreaterThan(version));
    }
    expect(server.runtime.state.decision?.kind).toBe("resolve-glimpse");
    fireEvent.click(await screen.findByRole("button", { name: "Starcall" }));
    fireEvent.click(await screen.findByRole("button", { name: "Select Woodland Squirrels" }));
    const dialog = await screen.findByRole("dialog", { name: "Arrange your deck" });
    expect(screen.queryByRole("button", { name: "Skip payment" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: /in Top of deck/ })).toBeNull();
    expect(
      within(dialog)
        .getByRole("button", { name: "Place Woodland Squirrels in Bottom of deck" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(
      within(dialog)
        .getByRole("button", { name: "Place Gray Wolf in Starcall" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Place Woodland Squirrels in Starcall" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Place Favorable Winds in Bottom of deck" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Place Gray Wolf in Bottom of deck" }),
    );
    const calls = submissions.length;
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm order" }));
    const normal = await screen.findByRole("button", { name: "Pay 0 reserve — Starcalling cost" });
    const limited = screen.getByRole("button", {
      name: /Pay 0 reserve — Arisanna, Astral Zenith.*once per turn/,
    });
    expect(submissions).toHaveLength(calls);
    fireEvent.click(replacement ? limited : normal);
    await waitFor(() => expect(submissions).toHaveLength(calls + 1));
    expect(server.runtime.state.decision).toBeNull();
    expect(submissions.at(-1)).toMatchObject({
      values: { "glimpse-action": ["starcall"], "payment:option": [replacement ? "1" : "0"] },
    });
    expect(
      server.runtime.state.eventHistory.filter((event) => event.type === "replacement-limit-used"),
    ).toHaveLength(replacement ? 1 : 0);
    expect(submissions.at(-1)).not.toHaveProperty("values.reservePayment");
    for (let step = 0; step < 12 && server.runtime.state.stack.length > 0; step++) {
      expect(server.runtime.state.decision).toBeNull();
      const version = server.runtime.state.stateVersion;
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.runtime.state.stateVersion).toBeGreaterThan(version));
    }
    expect(server.runtime.state.stack).toHaveLength(0);
    expect(server.runtime.state.decision).toBeNull();
    expect(server.runtime.state.objects[starcalledCard.id]?.zone).toBe("field");
  },
);

it("reorders Starcall-eligible cards without exposing the Starcall destination", async () => {
  const { server, submissions } = renderNativeFixture("native-starcall");
  const scry = server
    .getInteractionView("p1")
    .actions.find((action) => action.text.key.includes("Activate Scry"))!;
  const card = document.querySelector<HTMLButtonElement>(
    `button[data-sim-entity-id="${scry.source!.instanceId}"]`,
  );
  if (!card) throw new Error("Missing native Scry card control");
  fireEvent.click(card);
  fireEvent.click(await screen.findByRole("button", { name: /Activate Scry/ }));
  for (let step = 0; step < 8 && !server.runtime.state.decision; step++) {
    const version = server.runtime.state.stateVersion;
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.runtime.state.stateVersion).toBeGreaterThan(version));
  }
  expect(server.runtime.state.decision?.kind).toBe("resolve-glimpse");
  fireEvent.click(await screen.findByRole("button", { name: "Return cards to deck" }));
  const dialog = await screen.findByRole("dialog", { name: "Arrange your deck" });
  expect(within(dialog).queryByRole("heading", { name: "Starcall" })).toBeNull();
  expect(within(dialog).queryByRole("button", { name: /in Starcall/ })).toBeNull();
  for (const [name, destination] of [
    ["Woodland Squirrels", "Top of deck"],
    ["Gray Wolf", "Bottom of deck"],
    ["Favorable Winds", "Bottom of deck"],
  ]) {
    fireEvent.click(
      within(dialog).getByRole("button", { name: `Place ${name} in ${destination}` }),
    );
  }
  const calls = submissions.length;
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm order" }));
  await waitFor(() => expect(submissions).toHaveLength(calls + 1));
  expect(server.runtime.state.decision).toBeNull();
  expect(submissions.at(-1)).toMatchObject({ values: { "glimpse-action": ["reorder"] } });
});

it("pays reserve with a Brew ingredient before sacrificing it through native player choices", async () => {
  const { server, submissions } = renderNativeFixture("native-brew-payment");
  const action = server
    .getInteractionView("p1")
    .actions.find((entry) => entry.text.key === "Brew Brew payment fixture");
  if (!action?.source) throw new Error("Expected Brew source");
  const select = (id: string) =>
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
    );
  const fuel = Object.values(server.runtime.state.objects).filter(
    (card) => card.zone === "field" && card.definitionId === "brew-fixture-fuel",
  );
  const champion = Object.values(server.runtime.state.objects).find(
    (card) => card.zone === "field" && card.ownerId === "p2",
  )!;
  select(action.source.instanceId);
  fireEvent.click(await screen.findByRole("button", { name: "Brew Brew payment fixture" }));
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "32" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
  select(champion.id);
  fireEvent.click(await screen.findByRole("button", { name: "Select 2. Pay 1 reserve" }));
  fireEvent.click(screen.getByRole("button", { name: "Select 1. Sacrifice Brew ingredients" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Choose Brew Fuel" }))[1]!);
  await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
  expect(submissions).toHaveLength(0);
  select(fuel[1]!.id);
  await waitFor(() => expect(submissions).toHaveLength(1));
  expect(server.runtime.state.stack.at(-1)?.activationStates).toContain("brewed");
  expect(server.runtime.state.objects[fuel[1]!.id]!.zone).toBe("graveyard");
  expect(server.runtime.state.objects[fuel[0]!.id]!.zone).toBe("field");
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const version = server.getStateID();
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
  }
  expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
});

it.each([true, false])(
  "completes optional Kindle payment (use Kindle=%s) after discarding its Fire source",
  async (useKindle) => {
    const { server, submissions } = renderNativeFixture("native-kindle-payment");
    const action = server
      .getInteractionView("p1")
      .actions.find((entry) => entry.text.key === "Activate Kindle payment fixture");
    if (!action?.source) throw new Error("Expected Kindle source");
    const select = (id: string) =>
      fireEvent.click(
        document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
      );
    const fire = Object.values(server.runtime.state.objects).find(
      (card) => card.zone === "hand" && card.definitionId === fireball.canonicalId,
    )!;
    if (!fire) throw new Error("Expected Fireball");
    const champion = Object.values(server.runtime.state.objects).find(
      (card) => card.zone === "field" && card.ownerId === "p2",
    )!;
    select(action.source.instanceId);
    fireEvent.click(await screen.findByRole("button", { name: "Activate Kindle payment fixture" }));
    fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
      target: { value: "32" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
    select(champion.id);
    fireEvent.click(
      await screen.findByRole("button", { name: "Select 2. Move from hand to graveyard" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Select 1. Pay 1 reserve (Kindle available)" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
    select(fire.id);
    await screen.findByRole("button", { name: "Choose none" });
    expect(submissions).toHaveLength(0);
    if (useKindle) {
      select(fire.id);
    } else {
      fireEvent.click(screen.getByRole("button", { name: "Choose none" }));
      fireEvent.click(await screen.findByRole("button", { name: "Choose Giant Tortoise" }));
    }
    await waitFor(() => expect(submissions).toHaveLength(1));
    expect(server.runtime.state.objects[fire.id]!.zone).toBe(
      useKindle ? "banishment" : "graveyard",
    );
    for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
      const version = server.getStateID();
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
    }
    expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
  },
);

it.each([true, false])(
  "completes native optional contribution (use contribution=%s)",
  async (useContribution) => {
    const { server, submissions } = renderNativeFixture("native-contribution-payment");
    const action = server
      .getInteractionView("p1")
      .actions.find((entry) => entry.text.key === "Activate Contribution payment fixture");
    if (!action?.source) throw new Error("Expected contribution source");
    const select = (id: string) =>
      fireEvent.click(
        document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
      );
    const ally = Object.values(server.runtime.state.objects).find(
      (card) =>
        card.zone === "field" &&
        card.ownerId === "p1" &&
        card.definitionId === woodlandSquirrels.canonicalId,
    )!;
    const discard = Object.values(server.runtime.state.objects).find(
      (card) => card.zone === "hand" && card.definitionId === woodlandSquirrels.canonicalId,
    )!;
    const champion = Object.values(server.runtime.state.objects).find(
      (card) => card.zone === "field" && card.ownerId === "p2",
    )!;
    select(action.source.instanceId);
    fireEvent.click(
      await screen.findByRole("button", { name: "Activate Contribution payment fixture" }),
    );
    fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
      target: { value: "32" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
    select(champion.id);
    if (useContribution) {
      fireEvent.click(
        await screen.findByRole("button", {
          name: "Contribution payment fixture: Sacrifice to pay reserve",
        }),
      );
      await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
      select(ally.id);
    } else {
      fireEvent.click(await screen.findByRole("button", { name: "Choose none" }));
    }
    fireEvent.click(
      await screen.findByRole("button", { name: "Select 2. Move from hand to graveyard" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: `Select 1. Pay ${useContribution ? 0 : 1} reserve` }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
    expect(submissions).toHaveLength(0);
    select(discard.id);
    if (!useContribution)
      fireEvent.click(await screen.findByRole("button", { name: "Choose Giant Tortoise" }));
    await waitFor(() => expect(submissions).toHaveLength(1));
    expect(server.runtime.state.objects[ally.id]!.zone).toBe(
      useContribution ? "graveyard" : "field",
    );
    expect(server.runtime.state.objects[discard.id]!.zone).toBe("graveyard");
    for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
      const version = server.getStateID();
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
    }
    expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
  },
);

it("allocates contribution counters through the shared controls and resolves the paid card", async () => {
  const { server, submissions } = renderNativeFixture("native-counter-contribution-payment");
  const action = server
    .getInteractionView("p1")
    .actions.find((entry) => entry.text.key === "Activate Counter contribution payment fixture");
  if (!action?.source) throw new Error("Expected contribution source");
  const select = (id: string) =>
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
    );
  const objects = Object.values(server.runtime.state.objects);
  const squirrel = objects.find(
    (card) =>
      card.zone === "field" &&
      card.ownerId === "p1" &&
      card.definitionId === woodlandSquirrels.canonicalId,
  )!;
  const wolf = objects.find(
    (card) => card.zone === "field" && card.ownerId === "p1" && card.counters.static === 3,
  )!;
  const discard = objects.find(
    (card) => card.zone === "hand" && card.definitionId === woodlandSquirrels.canonicalId,
  )!;
  const champion = objects.find((card) => card.zone === "field" && card.ownerId === "p2")!;
  select(action.source.instanceId);
  fireEvent.click(
    await screen.findByRole("button", { name: "Activate Counter contribution payment fixture" }),
  );
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "32" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
  select(champion.id);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Counter contribution payment fixture: Remove counters to pay reserve",
    }),
  );
  const increaseSquirrel = await screen.findByRole("button", {
    name: "Increase allocation for Woodland Squirrels",
  });
  expect(screen.getByRole("button", { name: "Confirm allocation" }).hasAttribute("disabled")).toBe(
    true,
  );
  fireEvent.click(increaseSquirrel);
  fireEvent.click(increaseSquirrel);
  expect(increaseSquirrel.hasAttribute("disabled")).toBe(true);
  const increaseWolf = screen.getByRole("button", { name: "Increase allocation for Gray Wolf" });
  fireEvent.click(increaseWolf);
  fireEvent.click(increaseWolf);
  expect(increaseWolf.hasAttribute("disabled")).toBe(true);
  expect(submissions).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Confirm allocation" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Select 2. Move from hand to graveyard" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Select 1. Pay 0 reserve" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm order" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
  select(discard.id);
  await waitFor(() => expect(submissions).toHaveLength(1));
  expect(server.runtime.state.objects[squirrel.id]!.counters.static ?? 0).toBe(0);
  expect(server.runtime.state.objects[wolf.id]!.counters.static).toBe(1);
  expect(server.runtime.state.objects[discard.id]!.zone).toBe("graveyard");
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const version = server.getStateID();
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
  }
  expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
});

it.each([true, false])(
  "materializes through native memory choices (use optional payments=%s)",
  async (useMethods) => {
    const { server, submissions } = renderNativeFixture("native-materialization-payment");
    const action = server
      .getInteractionView("p1")
      .actions.find((entry) => entry.text.key === "Materialize Materialization payment fixture");
    if (!action?.source) throw new Error("Expected materialization source");
    const select = (id: string) =>
      fireEvent.click(
        document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
      );
    const objects = Object.values(server.runtime.state.objects);
    const material = objects.find((object) => object.id === action.source!.instanceId)!;
    const floating = objects.find(
      (object) => object.zone === "graveyard" && object.ownerId === "p1",
    )!;
    const synchron = objects.find(
      (object) => object.zone === "field" && object.counters["named:refinement"] === 2,
    )!;
    const champion = objects.find((object) => object.zone === "field" && object.ownerId === "p2")!;
    fireEvent.click(screen.getByText("Your zones"));
    fireEvent.click(await screen.findByRole("button", { name: "Material, 1 cards" }));
    fireEvent.click(await screen.findByRole("button", { name: /Materialization payment fixture/ }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Materialize Materialization payment fixture",
      }),
    );
    fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
      target: { value: "32" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
    select(champion.id);
    if (useMethods) {
      await screen.findByRole("button", { name: "Choose none" });
      fireEvent.click(await screen.findByRole("button", { name: "Select Nipping Kicker" }));
      fireEvent.click(
        await screen.findByRole("button", {
          name: "Evaporation Synchron: Remove counters to pay memory",
        }),
      );
      fireEvent.click(
        await screen.findByRole("button", {
          name: "Increase allocation for Evaporation Synchron",
        }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Confirm allocation" }));
    } else {
      fireEvent.click(await screen.findByRole("button", { name: "Choose none" }));
      fireEvent.click(await screen.findByRole("button", { name: "Choose none" }));
    }
    expect(submissions).toHaveLength(0);
    fireEvent.click(
      await screen.findByRole("button", {
        name: `Pay ${useMethods ? 1 : 3} random memory`,
      }),
    );
    await waitFor(() => expect(submissions).toHaveLength(1));
    expect(server.runtime.state.objects[floating.id]!.zone).toBe(
      useMethods ? "banishment" : "graveyard",
    );
    expect(server.runtime.state.objects[synchron.id]!.counters["named:refinement"]).toBe(
      useMethods ? 1 : 2,
    );
    expect(server.runtime.state.zones[floating.ownerId].memory).toHaveLength(useMethods ? 2 : 0);
    for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
      const version = server.getStateID();
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
    }
    expect(server.runtime.state.objects[material.id]!.zone).toBe("field");
    expect(server.runtime.state.objects[champion.id]!.counters["named:materialized"]).toBe(32);
  },
);

it.each([
  { useFloating: true, noFloating: false, active: false },
  { useFloating: false, noFloating: false, active: false },
  { useFloating: false, noFloating: true, active: false },
  { useFloating: true, noFloating: false, active: true },
])(
  "pays a native ability memory cost ($useFloating, empty graveyard=$noFloating, active=$active)",
  async ({ useFloating, noFloating, active }) => {
    const { server, submissions } = renderNativeFixture(
      active
        ? "native-active-memory-payment"
        : noFloating
          ? "native-random-memory-ability-payment"
          : "native-memory-ability-payment",
    );
    const action = server
      .getInteractionView("p1")
      .actions.find((entry) => entry.id.startsWith("grand-archive:ability:"));
    if (!action?.source) throw new Error("Expected native source");
    const objects = Object.values(server.runtime.state.objects);
    const champion = objects.find((object) => object.ownerId === "p2" && object.zone === "field")!;
    const floating = objects.find(
      (object) => object.ownerId === "p1" && object.zone === "graveyard",
    )!;
    const select = (id: string) =>
      fireEvent.click(
        document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
      );
    select(action.source.instanceId);
    fireEvent.click(await screen.findByRole("button", { name: /Activate Memory ability fixture/ }));
    fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
      target: { value: "32" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
    await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
    select(champion.id);
    if (noFloating) {
      await screen.findByRole("button", { name: "Pay 2 random memory" });
      expect(submissions).toHaveLength(0);
      fireEvent.click(screen.getByRole("button", { name: "Pay 2 random memory" }));
    } else {
      await screen.findByRole("button", { name: "Choose none" });
      expect(
        screen.getByText(
          active
            ? /Sacrifice field objects with Active Memory/
            : "Pay 2 memory. Banish graveyard cards with Floating Memory. The remainder is paid with random memory cards.",
        ),
      ).toBeTruthy();
      expect(submissions).toHaveLength(0);
      if (active) {
        fireEvent.click(screen.getByRole("button", { name: "Select Active Memory fixture" }));
        expect(submissions).toHaveLength(0);
      }
      fireEvent.click(
        screen.getByRole("button", { name: useFloating ? "Select Fast Cure" : "Choose none" }),
      );
    }
    await waitFor(() => expect(submissions).toHaveLength(1));
    if (floating)
      expect(server.runtime.state.objects[floating.id]!.zone).toBe(
        useFloating ? "banishment" : "graveyard",
      );
    const source = objects.find((object) => object.id === action.source!.instanceId)!;
    if (active) {
      const payer = objects.find((o) => o.definitionId === "active-memory");
      if (!payer) throw new Error("Missing Active Memory payer");
      expect(server.runtime.state.objects[payer.id]?.zone).toBe("graveyard");
    }
    expect(server.runtime.state.zones[source.ownerId].memory).toHaveLength(
      active ? 3 : useFloating ? 2 : 1,
    );
    for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
      const version = server.getStateID();
      fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
      await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
    }
    expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
  },
);

it("pays a printed-memory card with Floating Memory before its independent discard", async () => {
  const { server, submissions } = renderNativeFixture("native-printed-memory-card-payment");
  const objects = Object.values(server.runtime.state.objects);
  const source = objects.find((card) => card.definitionId === "card-payment-fixture")!;
  const champion = objects.find((card) => card.ownerId === "p2" && card.zone === "field")!;
  const hand = objects.find(
    (card) =>
      card.ownerId === "p1" &&
      card.zone === "hand" &&
      card.definitionId === woodlandSquirrels.canonicalId,
  )!;
  const select = (id: string) =>
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
    );
  const before = structuredClone(server.runtime.state);
  select(source.id);
  fireEvent.click(
    await screen.findByRole("button", { name: "Activate Printed memory payment fixture" }),
  );
  fireEvent.change(await screen.findByRole("spinbutton", { name: "Amount" }), {
    target: { value: "32" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm amount" }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 target." });
  select(champion.id);
  const choices = await screen.findAllByRole("button", { name: "Select Fast Cure" });
  expect(choices).toHaveLength(2);
  fireEvent.click(choices[0]!);
  // Wait for the first click's preview response before completing the payment.
  await screen.findByText("Choose 2 · 1 selected · 2 available");
  expect(submissions).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Select Fast Cure", pressed: false }));
  await screen.findByRole("img", { name: "Required — choose exactly 1 card." });
  expect(submissions).toHaveLength(0);
  expect(server.runtime.state).toEqual(before);
  select(hand.id);
  await waitFor(() => expect(submissions).toHaveLength(1));
  expect(server.runtime.state.random).toEqual(before.random);
  expect(server.runtime.state.zones[source.ownerId].memory).toHaveLength(3);
  expect(server.runtime.state.objects[hand.id]!.zone).toBe("graveyard");
  expect(server.runtime.state.zones[source.ownerId].banishment).toHaveLength(2);
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const version = server.getStateID();
    fireEvent.click(await screen.findByRole("button", { name: "Pass Opportunity" }));
    await waitFor(() => expect(server.getStateID()).toBeGreaterThan(version));
  }
  expect(server.runtime.state.objects[champion.id]!.counters["named:paid"]).toBe(32);
  expect(server.runtime.state.objects[source.id]!.zone).toBe("banishment");
});

it.each([0, 1])(
  "explains the public reserve cost as each payer acts after an offer of %i",
  async (amount) => {
    const { server, submissions } = renderNativeFixture("native-shared-reserve");
    const objects = Object.values(server.runtime.state.objects);
    const spell = objects.find((o) => o.definitionId === "reserve-test")!;
    const cards = objects.filter(
      (o) => o.ownerId === "p1" && o.zone === "hand" && o.id !== spell.id,
    );
    const offer = objects.find((o) => o.ownerId === "p2" && o.zone === "hand")!;
    const select = (id: string) =>
      fireEvent.click(
        document.querySelector<HTMLButtonElement>(`button[data-sim-entity-id="${id}"]`)!,
      );
    select(spell.id);
    fireEvent.click(await screen.findByRole("button", { name: "Activate Reserve test" }));
    await screen.findByText("Contribute up to 2 reserve for Reserve test, or choose none.");
    if (amount) select(offer.id);
    fireEvent.click(
      await screen.findByRole("button", { name: amount ? "Use selected" : "Choose none" }),
    );
    await screen.findByText(`Pay the remaining ${2 - amount} reserve for Reserve test.`);
    expect(submissions).toHaveLength(2);
    expect(server.runtime.state.objects[offer.id]!.zone).toBe("hand");
    for (const card of cards.slice(0, 2 - amount)) select(card.id);
    await waitFor(() => expect(submissions).toHaveLength(3));
    expect(server.runtime.state.objects[offer.id]!.zone).toBe(amount ? "memory" : "hand");
    expect(server.runtime.state.zones[spell.ownerId].memory).toHaveLength(2 - amount);
    expect(server.runtime.state.objects[spell.id]?.zone).toBe("effects-stack");
  },
);
