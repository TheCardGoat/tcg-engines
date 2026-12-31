import type { Preview } from "@storybook/react-vite";

import { createSimulatorAnimationScope, type SimulatorEntityVisualProps } from "../src/animation";
import { CardFace } from "../src/components/CardFace";
import { entities, zones } from "../src/storybook/fixtures";
import "../src/storybook/preview.css";

// Stories use the neutral face. A running game provides its own renderer.
function StoryCardFace({ entity, density, className, faceProps }: SimulatorEntityVisualProps) {
  const face = <CardFace as="div" entity={entity} density={density} {...faceProps} />;
  return className ? <div className={className}>{face}</div> : face;
}

const StorybookAnimation = createSimulatorAnimationScope<{
  entities: typeof entities;
  zones: typeof zones;
}>();

const preview: Preview = {
  decorators: [
    (Story) => (
      <StorybookAnimation.Root
        sessionKey="simulator-ui-storybook"
        initialState={{ entities, zones }}
        initialVersion={1}
        projection={{
          getEntity: (state, entityId) =>
            state.entities.find((entity) => entity.id === entityId) ?? null,
          getZone: (state, ref) => state.zones.find((zone) => zone.id === ref.id) ?? null,
        }}
        entityRenderer={StoryCardFace}
        viewerSeatId={null}
        animationSpeed="off"
      >
        <Story />
      </StorybookAnimation.Root>
    ),
  ],
  parameters: {
    controls: { expanded: true },
    layout: "fullscreen",
  },
};

export default preview;
