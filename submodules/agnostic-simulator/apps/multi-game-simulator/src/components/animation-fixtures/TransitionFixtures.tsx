import { IconArrowUpRight } from "@tabler/icons-react";
import { cardMotionMs, type AnimationSpeed } from "@tcg/simulator-runtime/animation";
import { buildMountedHref } from "../../routes/router-paths";
import styles from "./GameFixtures.module.css";

const prompt = "/simulator-ui-fixtures/interaction-prompt?state=";
const shared = "/simulator-ui-fixtures/interactions/shared-prompts?case=";
export const TRANSITION_FIXTURES = [
  [
    "Prompt controls",
    prompt + "ready-action",
    "Open Prompt controls. Check the menu entrance, then dismiss it.",
  ],
  [
    "Target selection",
    shared + "multi-target",
    "Hover over a card. Select two targets and check the confirm button.",
  ],
  [
    "Target drawer",
    prompt + "drawer-target",
    "Select a valid card in the drawer and check the selected state.",
  ],
  ["Board targeting", shared + "spatial", "Select on the board, then clear the selection."],
  [
    "Card ordering",
    shared + "ordering",
    "Change the order. Check that the selected cards keep their places.",
  ],
  [
    "Effect choices",
    shared + "options",
    "Compare available and unavailable choices, then submit a choice.",
  ],
  [
    "Multi-step choice",
    shared + "conditional",
    "Continue through the prompt and check which controls remain active.",
  ],
  [
    "Input lock",
    "/simulator-ui-fixtures/interactions/motion-lock",
    "Start the transition. Check that target input returns after completion or skip.",
  ],
] as const;

export function TransitionFixtures({ speed }: { speed: AnimationSpeed }) {
  return (
    <section className={styles.cases}>
      <h2>Interface transitions</h2>
      <p>
        Open each fixture to check it at the selected speed. Controls use{" "}
        {cardMotionMs("control", speed)} ms and panels use {cardMotionMs("panel", speed)} ms.
      </p>
      <div className={styles.links}>
        {TRANSITION_FIXTURES.map(([name, path, detail]) => (
          <a
            target="_blank"
            rel="noopener"
            key={path}
            href={buildMountedHref(path + (path.includes("?") ? "&" : "?") + "speed=" + speed)}
          >
            <strong>
              {name} <IconArrowUpRight size={14} />
            </strong>
            <span>{detail}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
