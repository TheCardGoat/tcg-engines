import { useMemo } from "react";
import { Badge } from "@mantine/core";
import { useSceneTextures } from "@tcg/simulator-presentation/three";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { riftboundTextureUrl } from "./card-art";
import { createTokenArtworkFixture } from "./fixtures/tokenArtworkFixture";

export function TokenArtworkFixturePage() {
  const state = useMemo(createTokenArtworkFixture, []);
  const tokens = Object.values(state.cards)
    .filter((card) => card.token)
    .map((card) => {
      const definition = state.cardDefinitions[card.cardId]!;
      return {
        name: definition.name,
        url: definition.imageUrl && riftboundTextureUrl(definition.imageUrl),
      };
    });
  const textures = useSceneTextures(tokens.flatMap(({ url }) => (url ? [url] : [])));
  const loaded = tokens.filter(({ url }) => url && textures.get(url)?.texture).length;
  const failed = tokens.filter(({ url }) => !url || textures.get(url)?.failed);
  return (
    <RiftboundTabletop
      state={state}
      viewerId="p1"
      sessionKey="token-artwork-fixture"
      readOnly
      boardControls={
        <Badge
          role="status"
          color={failed.length ? "red" : "dark"}
          pos="absolute"
          top={8}
          left="50%"
          style={{ transform: "translateX(-50%)", zIndex: 2 }}
        >
          {loaded}/{tokens.length} token textures loaded
          {failed.length > 0 && ` · Failed: ${failed.map(({ name }) => name).join(", ")}`}
        </Badge>
      }
      readOnlyLabel="Token artwork fixture"
    />
  );
}
