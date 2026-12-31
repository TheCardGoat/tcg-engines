import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { entityFor } from "./riftbound-entity";
import { tabletopMarkers } from "./card-markers";
import {
  createManualBrowserFixture,
  manualBrowserFixtures,
} from "./fixtures/manual-action-fixtures";
import { useRiftboundPresentation } from "./card-localization";

afterEach(() => {
  cleanup();
  document.documentElement.lang = "en";
});
describe("viewer-local Riftbound card text", () => {
  it("translates public cards without changing match data or keyword markers", () => {
    const state = createManualBrowserFixture(manualBrowserFixtures[0]!);
    const before = structuredClone(state);
    const card = state.cards["p1-spell"]!;
    const markers = tabletopMarkers(card, state);
    const pt = entityFor(card, state, true, "pt");
    expect(pt.title).toBe("Talho");
    expect(pt.details?.rules?.[0]?.text).toContain("Conceda [Assalto 3]");
    expect(entityFor(card, state).title).toBe("Cleave");
    expect(entityFor(card, state).details?.rules?.[0]?.text).toContain("[Assault 3]");
    expect(entityFor(card, state).details?.rules?.[0]?.text).toContain(":rb_might:");
    expect(tabletopMarkers(card, state)).toEqual(markers);
    expect(state).toEqual(before);
    const hidden = entityFor(card, state, false, "pt");
    expect(hidden.title).toBe("Hidden card");
    expect(hidden.details).toBeUndefined();
    expect(hidden.imageUrl).toBeUndefined();
  });
  it("retains English keyword identifiers for board markers", () => {
    const state = createManualBrowserFixture(manualBrowserFixtures[0]!);
    const card = state.cards["p1-unit"]!;
    card.cardId = "ogn-003-298";
    state.cardDefinitions[card.cardId] = {
      name: "Chemtech Enforcer",
      cardType: "unit",
      domains: ["fury"],
      might: 5,
      rulesText: "[Assault 2] (+2 :rb_might: while I'm an attacker.)\nWhen you play me, discard 1.",
    };
    const before = structuredClone(state);
    expect(entityFor(card, state, true, "pt").details?.rules?.[0]?.text).toContain("[Assalto 2]");
    expect(tabletopMarkers(card, state)).toContainEqual(
      expect.objectContaining({ id: "assault", value: "2" }),
    );
    expect(state).toEqual(before);
  });
  it("updates mounted surfaces when the page language changes", async () => {
    const state = createManualBrowserFixture(manualBrowserFixtures[0]!);
    document.documentElement.lang = "en";
    const { result } = renderHook(useRiftboundPresentation);
    expect(result.current.cardName("ogn-004-298", state)).toBe("Cleave");
    act(() => {
      document.documentElement.lang = "pt-BR";
    });
    await waitFor(() => expect(result.current.cardName("ogn-004-298", state)).toBe("Talho"));
    act(() => {
      document.documentElement.lang = "de";
    });
    await waitFor(() => expect(result.current.cardName("ogn-004-298", state)).toBe("Cleave"));
  });
});
