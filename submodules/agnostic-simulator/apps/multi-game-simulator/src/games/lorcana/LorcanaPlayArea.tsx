import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { useSimulatorMotion } from "../../simulator/settings/useSimulatorMotion";
import { useResizeObserver } from "@mantine/hooks";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { TabletopCanvas } from "@tcg/simulator-presentation/tabletop";
import {
  CardInteractionRim,
  SceneCard,
  useCardPose,
  useSceneTextures,
} from "@tcg/simulator-presentation/three";
import {
  projectSimulatorEntityForFace,
  TabletopCounterBadge,
  type CardInteractionState,
  type CardInteractionStateResolver,
} from "@tcg/simulator-ui";
import { useState } from "react";
import { MoonStar, Shield, Wind, Swords, Hourglass, Zap, Eye, ShieldCheck } from "lucide-react";
import type { Texture } from "three";
import styles from "./LorcanaBoard.module.css";

const keywordIcons = {
  Bodyguard: Shield,
  Evasive: Wind,
  Challenger: Swords,
  Rush: Zap,
  Alert: Eye,
  Ward: ShieldCheck,
};
const aspect = 734 / 766;
export const squareBack =
  "https://new-cdn.lorcanito.com/public/lorcana/simulator/card-back/card-back-square.webp";

export function tableArtwork(card: SimulatorEntity) {
  return card.face === "hidden"
    ? squareBack
    : card.imageUrl?.replace(/\/([^/]+\.webp)$/, "/art_and_name/$1");
}

function PlayCardMesh({
  x,
  y,
  width,
  tilt,
  texture,
  state,
  reduced,
}: {
  x: number;
  y: number;
  width: number;
  tilt: number;
  texture: Texture;
  state: CardInteractionState["kind"];
  reduced: boolean;
}) {
  const ref = useCardPose(
    { x, y, z: 0, scale: width, turn: (-tilt * Math.PI) / 180 },
    { rotationX: 0, reduced },
  );
  return (
    <group ref={ref}>
      <SceneCard texture={texture} rounded aspect={aspect} edgeColor="#302c26" />
      {state !== "idle" && (
        <CardInteractionRim
          aspect={aspect}
          color={state === "actionable" ? "#ffc939" : "#6ce9ff"}
        />
      )}
    </group>
  );
}

export function LorcanaPlayArea({
  cards,
  upper,
  stateFor,
  activate,
}: {
  cards: SimulatorEntity[];
  upper: boolean;
  stateFor: CardInteractionStateResolver;
  activate: (card: SimulatorEntity) => void;
}) {
  const [ref, bounds] = useResizeObserver();
  const { speed, reducedMotion } = useSimulatorMotion();
  const [contextReady, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const textures = useSceneTextures(cards.flatMap((card) => tableArtwork(card) ?? []));
  const gap = Math.min(10, bounds.width * 0.025);
  // Three readable columns on a phone. Keep the printed card size on a wide board.
  const preferredWidth = Math.min(116, Math.max(72, (bounds.width - 30) / 3 - gap));
  const capacity = Math.floor((bounds.width - 20) / (preferredWidth + gap));
  const columns = Math.max(1, Math.min(cards.length, capacity));
  const width = Math.max(
    1,
    Math.min(116, bounds.height * 0.53, (bounds.width - 30) / columns - gap),
  );
  const rowHeight = width / aspect + gap + Math.min(38, bounds.height * 0.15);
  const rows = Math.ceil(cards.length / columns);
  const height = Math.max(bounds.height, rows * rowHeight + 48);
  const inset = Math.min(60, Math.max(25, bounds.height * 0.14));
  const entries = cards.map((source, index) => {
    const card = projectSimulatorEntityForFace(source);
    const row = Math.floor(index / columns);
    const count = Math.min(columns, cards.length - row * columns);
    const x = bounds.width / 2 + ((index % columns) - (count - 1) / 2) * (width + gap);
    const distance = inset + width / aspect / 2 + row * rowHeight;
    const y = upper ? height - distance : distance;
    const url = tableArtwork(card);
    return {
      source,
      card,
      x,
      y,
      url,
      texture: url ? textures.get(url)?.texture : undefined,
      state: stateFor(source).kind,
      tilt: source.states.includes("rested") ? 18 : 0,
    };
  });
  return (
    <div ref={ref} className={styles.play} role="region" aria-label="Play area">
      <div className={styles.playContent} style={{ height }}>
        {cards.length === 0 && <span className={styles.empty}>Empty</span>}
        {bounds.width > 0 && cards.length > 0 && !lost && (
          <div className={styles.scene}>
            <TabletopCanvas
              orthographic
              dpr={2}
              camera={{ position: [0, 0, 250], zoom: 1, near: 0.1, far: 600 }}
              onCreated={() => setReady(true)}
              onUnavailable={() => {
                setLost(true);
                setReady(false);
              }}
            >
              <ambientLight intensity={1.4} />
              <directionalLight position={[-30, 35, 55]} intensity={1.7} />
              {entries.map(
                ({ source, texture, state, x, y, tilt }) =>
                  texture && (
                    <PlayCardMesh
                      key={source.id}
                      x={x - bounds.width / 2}
                      y={height / 2 - y}
                      width={width}
                      tilt={tilt}
                      texture={texture}
                      state={state}
                      reduced={reducedMotion}
                    />
                  ),
              )}
            </TabletopCanvas>
          </div>
        )}
        {entries.map(({ card, source, x, y, url, texture, tilt, state }) => {
          const rendered = contextReady && !lost && !!texture;
          const damage = card.stats.find(
            (stat) => stat.label === "Damage" && Number(stat.value) > 0,
          );
          const drying = card.accessibilityDescription?.includes("Drying");
          return (
            <button
              key={source.id}
              type="button"
              className={styles.playCard}
              data-sim-entity-id={card.face === "public" ? card.id : undefined}
              data-renderer={rendered ? "three" : "html"}
              data-state={state}
              aria-label={[card.title, card.accessibilityDescription].filter(Boolean).join(", ")}
              title={card.title}
              onClick={() => activate(source)}
              style={{
                left: x,
                top: y,
                width,
                aspectRatio: aspect,
                transition:
                  rendered || reducedMotion
                    ? "none"
                    : `transform ${cardMotionMs("tap", speed)}ms ease-out`,
                transform: `translate(-50%,-50%) rotate(${tilt}deg)`,
              }}
            >
              {!rendered && (url ? <img src={url} alt={card.title} /> : card.title)}
              <span className={styles.markers}>
                {tilt > 0 && (
                  <span aria-label="Exerted" title="Exerted">
                    <MoonStar />
                  </span>
                )}
                {drying && (
                  <span aria-label="Drying" title="Drying">
                    <Hourglass />
                  </span>
                )}
                {Object.entries(keywordIcons).map(
                  ([keyword, Icon]) =>
                    card.traits.some((trait) => trait.toLowerCase() === keyword.toLowerCase()) && (
                      <span key={keyword} title={keyword} aria-label={keyword}>
                        <Icon />
                      </span>
                    ),
                )}
                {damage && (
                  <TabletopCounterBadge
                    variant="marker"
                    label="Damage"
                    value={damage.value}
                    data-damage
                    title={damage.value + " damage"}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
