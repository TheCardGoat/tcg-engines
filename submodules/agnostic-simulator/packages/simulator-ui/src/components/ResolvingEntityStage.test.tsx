import { renderToStaticMarkup } from "react-dom/server";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { describe, expect, it, vi } from "vite-plus/test";

import { ResolvingEntityStage } from "./ResolvingEntityStage.js";
import { createSimulatorAnimationScope } from "../animation/provider/createSimulatorAnimationScope.js";

const privateEntity: SimulatorEntity = {
  id: "secret-command",
  title: "Secret Command",
  subtitle: "Private rules",
  kind: "card",
  ownerId: "opponent",
  face: "hidden",
  states: [],
  imageUrl: "https://private.example/secret.png",
  stats: [{ label: "Cost", value: "9" }],
  traits: ["Classified"],
  dataAttributes: { "data-definition-id": "secret-command", title: "Classified tooltip" },
};

describe("ResolvingEntityStage", () => {
  it("keeps a landscape pending card at its source proportions", () => {
    const markup = renderToStaticMarkup(
      <ResolvingEntityStage
        entity={{
          ...privateEntity,
          id: "field",
          title: "Battlefield",
          face: "public",
          dataAttributes: { "data-zone-id": "field", zoneId: "field", canonicalId: "catalog" },
          imageAspectRatio: 1038 / 744,
        }}
        active
        elevated
        anchorId="resolution:field"
        label="Resolves next"
      />,
    );
    expect(markup).toContain(`aspect-ratio:${1038 / 744}`);
    expect(markup).toContain('data-zone-id="field"');
    expect(markup).not.toMatch(/ (canonicalId|zoneId)=/i);
  });
  it("never exposes hidden identity to its renderer or DOM", () => {
    const renderEntity = vi.fn((entity: SimulatorEntity) => <span>{entity.title}</span>);
    const Animation = createSimulatorAnimationScope<{ entity: SimulatorEntity }>();
    const markup = renderToStaticMarkup(
      <Animation.Root
        sessionKey="test"
        initialState={{ entity: privateEntity }}
        initialVersion={1}
        projection={{
          getEntity: (state) => state.entity,
          getZone: () => null,
        }}
        entityRenderer={({ entity }) => renderEntity(entity)}
        viewerSeatId="player"
        animationSpeed="off"
      >
        <ResolvingEntityStage
          entity={privateEntity}
          active
          anchorId="resolution:opponent"
          label="Resolving"
        />
      </Animation.Root>,
    );

    expect(renderEntity).toHaveBeenCalledWith(
      expect.objectContaining({ id: "hidden-card", title: "Hidden card", face: "hidden" }),
    );
    expect(markup).toContain("Resolving: Hidden card");
    expect(markup).not.toContain("secret-command");
    expect(markup).not.toContain("Secret Command");
    expect(markup).not.toContain("private.example");
    expect(markup).not.toContain("Classified");
  });
});
