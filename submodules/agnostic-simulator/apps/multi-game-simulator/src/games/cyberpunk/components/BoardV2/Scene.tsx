import {
  SleevedSceneCard,
  useSceneCardDrag,
  useSceneTextures,
  type SceneTextureStatus,
} from "@tcg/simulator-presentation/three";
import type { CardInteractionAppearance } from "../GameBoard/Card";
import type { DragMotion } from "@tcg/simulator-ui";
import type { CardDragSource } from "../../engine";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { TabletopCanvas } from "@tcg/simulator-presentation/tabletop";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type Texture,
  Group,
  Matrix4,
  Raycaster,
  Vector2,
  Vector3,
  Plane,
  SRGBColorSpace,
  DataTexture,
  RGBAFormat,
  LinearFilter,
  MirroredRepeatWrapping,
} from "three";
import { isPerspectiveCamera } from "./cameraType";
import { boardViewport, type BoardProjection } from "./viewport";
import { loadBoardTexture } from "./BoardTextureLoader";
import { tableSize, HAND_HOVER_LIFT, visibleGear, type WorldCard } from "./layout";

// One soft contact shadow is shared by every visible card. The real light still
// casts its directional shadow; this keeps each card grounded against the table.
const contactShadow = (() => {
  const side = 128;
  const pixels = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const dx = Math.max(Math.abs(x - side / 2) - 45, 0);
      const dy = Math.max(Math.abs(y - side / 2) - 45, 0);
      const distance = Math.hypot(dx, dy);
      const alpha = Math.round(138 * Math.exp(-(distance * distance) / 170));
      const offset = (y * side + x) * 4;
      pixels[offset + 3] = alpha;
    }
  const texture = new DataTexture(pixels, side, side, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();
function Camera({ onProjection }: { onProjection: (projection: BoardProjection) => void }) {
  const { width, height } = tableSize();
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!isPerspectiveCamera(camera)) return;
    const angle = (10 * Math.PI) / 180,
      distance = 2400;
    camera.position.set(0, -Math.sin(angle) * distance, Math.cos(angle) * distance);
    camera.lookAt(0, 0, 0);
    const fit = boardViewport(size.width, size.height);
    camera.fov =
      (2 * Math.atan(fit.worldHeight / 2 / (distance - (height / 2) * Math.sin(angle))) * 180) /
      Math.PI;
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // DOM coordinates use the same authored world units as the scene.
    const scale = 1;
    const toWorld = new Matrix4().set(
      1 / scale,
      0,
      0,
      -width / 2,
      0,
      -1 / scale,
      0,
      height / 2,
      0,
      0,
      1 / scale,
      12,
      0,
      0,
      0,
      1,
    );
    const toScreen = new Matrix4().set(
      size.width / 2,
      0,
      0,
      size.width / 2,
      0,
      -size.height / 2,
      0,
      size.height / 2,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    const projection = toScreen
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
      .multiply(toWorld);
    const divisor = projection.elements[15];
    const raycaster = new Raycaster();
    const plane = new Plane(new Vector3(0, 0, 1), -12);
    const boundary = (x: number, y: number) => {
      raycaster.setFromCamera(new Vector2(x, y), camera);
      const point = new Vector3();
      raycaster.ray.intersectPlane(plane, point);
      return point;
    };
    const topLeft = boundary(-0.97, 0.97);
    const bottomLeft = boundary(-0.97, -0.97);
    const top = Math.max(0, topLeft.y - height / 2);
    const bottom = Math.max(0, -bottomLeft.y - height / 2);
    // Same compact threshold as useFlatBoardLayout. On phones the frustum
    // bleeds far past the table, and the full shift buried the rival field row
    // under the tucked hand backs — compact keeps the shift near its baseline.
    const compact = Math.min(size.width / width, size.height / height) <= 0.55;
    onProjection({
      transform: `matrix3d(${projection.elements.map((value) => value / divisor).join(",")})`,
      hudScale: fit.hudScale,
      anchors: {
        x: Math.max(0, Math.min(-topLeft.x, -bottomLeft.x) - width / 2),
        top,
        bottom,
        field: -48 - Math.min(compact ? 16 : 80, (top + bottom) * 0.1),
      },
    });
    invalidate();
  }, [camera, size.width, size.height, invalidate, width, height, onProjection]);
  return null;
}
function Surface({ texture }: { texture: Texture }) {
  const ratio = Number(texture.image.width) / Number(texture.image.height);
  const height = 4500;
  const scenery = useMemo(() => {
    const map = texture.clone();
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = MirroredRepeatWrapping;
    map.repeat.set(5, 5);
    map.needsUpdate = true;
    return map;
  }, [texture]);
  useEffect(() => () => scenery.dispose(), [scenery]);
  return (
    <group>
      <mesh position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[height * ratio, height]} />
        <meshStandardMaterial map={scenery} roughness={0.97} color="#a7aeb2" />
      </mesh>
      <mesh position={[0, 0, -9]} receiveShadow>
        <planeGeometry args={[height * ratio, height]} />
        <meshStandardMaterial color="#252c30" roughness={1} transparent opacity={0.18} />
      </mesh>
      <mesh position={[0, 0, -8.9]}>
        <planeGeometry args={[height * ratio, height]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          toneMapped={false}
          vertexShader={`varying vec2 floorPosition; void main() { floorPosition = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
          fragmentShader={`varying vec2 floorPosition; void main() { float edge = max(abs(floorPosition.x) / 800.0, abs(floorPosition.y) / 450.0); gl_FragColor = vec4(0.025, 0.035, 0.040, smoothstep(0.9, 1.8, edge) * 0.78); }`}
        />
      </mesh>
    </group>
  );
}
/** Preserve printed detail as card faces recede and rotate across the table. */
function useCardTexture(texture: Texture) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const anisotropy = gl.capabilities.getMaxAnisotropy();
    // Multiple copies share one decoded face. Avoid a new GPU upload per copy.
    if (texture.anisotropy !== anisotropy) {
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
    // Hidden landing meshes load and upload during flight, before their first draw.
    gl.initTexture(texture);
    invalidate();
  }, [texture, gl, invalidate]);
}

function CardMesh({
  visible = true,
  motion = null,
  placed,
  hovered,
  appearance = "idle",
  reduced,
  texture,
  depth = 10,
}: {
  motion?: DragMotion<CardDragSource> | null;
  visible?: boolean;
  depth?: number;
  placed: WorldCard;
  hovered: boolean;
  appearance?: CardInteractionAppearance;
  reduced: boolean;
  texture: Texture;
}) {
  useCardTexture(texture);
  const root = useRef<Group>(null);
  const cardDrag = useSceneCardDrag(
    motion,
    (source) => source.cardId === placed.card.cardId,
    reduced,
  );
  const dragging = cardDrag.dragging;
  const invalidate = useThree((s) => s.invalidate);
  const [x, y, width, height] = placed.rect;
  const table = tableSize();
  const rimColor = placed.hidden
    ? "#30383d"
    : {
        blue: "#29464d",
        green: "#304638",
        red: "#512f33",
        yellow: "#514a2e",
      }[placed.card.color];
  const edgeColor =
    appearance === "selected"
      ? "#f5e642"
      : appearance === "attackTarget"
        ? "#ff2f92"
        : appearance === "target"
          ? "#f5e642"
          : appearance === "actionable"
            ? "#4ad9ff"
            : hovered
              ? "#aeeaf3"
              : rimColor;
  const edgeIntensity =
    appearance === "selected"
      ? 1.2
      : appearance === "attackTarget"
        ? 1.1
        : appearance === "target"
          ? 0.8
          : appearance === "actionable"
            ? 0.45
            : 0;
  const angle = (-placed.angle * Math.PI) / 180;
  const tiltX = placed.lane === "hand" ? 0 : -0.025;
  const tiltY = placed.lane === "hand" ? 0 : placed.angle * 0.003;
  useEffect(() => {
    invalidate();
  }, [hovered, appearance, reduced, visible, invalidate]);
  useFrame((_, delta) => {
    if (!root.current) return;
    root.current.rotation.set(tiltX, tiltY, angle);
    if (cardDrag.update(root.current, delta, tiltX, tiltY, angle)) return;
    root.current.position.x = x + width / 2 - table.width / 2;
    const target = hovered && placed.lane === "hand" && !placed.rival ? HAND_HOVER_LIFT : 0;
    const desiredY = table.height / 2 - y - height / 2 + target;
    const nextY = reduced
      ? desiredY
      : root.current.position.y + (desiredY - root.current.position.y) * (1 - Math.exp(-8 * delta));
    root.current.position.y = nextY;
    root.current.position.z =
      hovered && (placed.lane === "hand" || placed.lane === "field") ? 46 : depth;
    if (Math.abs(nextY - desiredY) > 0.05) invalidate();
  });
  return (
    <>
      {depth >= 10 && !dragging && (
        <mesh
          visible={visible}
          position={[
            x + width / 2 - table.width / 2 + 6,
            table.height / 2 - y - height / 2 - 8,
            -8.5,
          ]}
          rotation={[0, 0, angle]}
        >
          <planeGeometry args={[width + 34, height + 34]} />
          <meshBasicMaterial
            map={contactShadow}
            transparent
            opacity={hovered ? 0.48 : 0.68}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      <group
        visible={visible}
        ref={root}
        position={[x + width / 2 - table.width / 2, table.height / 2 - y - height / 2, depth]}
        rotation={[tiltX, tiltY, angle]}
      >
        <SleevedSceneCard
          width={width}
          height={height}
          texture={texture}
          border={2.5}
          edgeColor={edgeColor}
          glow={edgeIntensity}
          dimmed={!placed.hidden && placed.lane === "field" && placed.card.spent}
        />
      </group>
    </>
  );
}
type SceneProps = {
  motion: DragMotion<CardDragSource> | null;
  cards: WorldCard[];
  movingIds: ReadonlySet<string>;
  cardAppearances: Readonly<Record<string, CardInteractionAppearance>>;
  hovered: string | null;
  reduced: boolean;
  onAssets: (status: SceneTextureStatus) => void;
  onContextLost: () => void;
  onProjection: (projection: BoardProjection) => void;
  surfaceSrc: string;
  fallbackMessage?: string;
};

export default function Scene(props: SceneProps) {
  const {
    onContextLost,
    onProjection,
    fallbackMessage = "3D is unavailable. Open the Match menu to return to V1.",
  } = props;
  return (
    <TabletopCanvas
      aria-label="Live Cyberpunk 3D card components"
      shadows
      camera={{ position: [0, 0, 1000], near: 100, far: 4000 }}
      // Supersample the small printed faces even on DPR-1 landscape screens.
      dpr={2}
      gl={{ alpha: true, antialias: true }}
      onUnavailable={onContextLost}
      fallback={<div role="status">{fallbackMessage}</div>}
    >
      <Camera onProjection={onProjection} />
      <ambientLight intensity={1.6} />
      <directionalLight
        position={[-450, 850, 1400]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1200}
        shadow-camera-right={1200}
        shadow-camera-top={1000}
        shadow-camera-bottom={-1000}
        shadow-camera-near={100}
        shadow-camera-far={3000}
        shadow-bias={-0.00015}
        shadow-normalBias={0.6}
        shadow-radius={7}
      />
      <BoardObjects {...props} />
    </TabletopCanvas>
  );
}

function BoardObjects({
  cards,
  surfaceSrc,
  motion,
  movingIds,
  cardAppearances,
  hovered,
  reduced,
  onAssets,
}: SceneProps) {
  const textures = useSceneTextures(
    [
      surfaceSrc,
      ...cards.flatMap((card) =>
        card.url ? [card.url, ...visibleGear(card).map((gear) => gear.imageUrl)] : [],
      ),
    ],
    { loadTexture: loadBoardTexture, onStatus: onAssets },
  );
  const surface = textures.get(surfaceSrc)?.texture;
  return (
    <>
      {surface && <Surface texture={surface} />}
      {cards.map((p) => {
        const texture = textures.get(p.url)?.texture;
        // Transfer visual ownership only when the complete stack can replace the DOM.
        if (!texture) return null;
        const attachments = visibleGear(p);
        const gearMeshes = attachments.flatMap((gear, index) => {
          const gearTexture = textures.get(gear.imageUrl)?.texture;
          return gearTexture ? [{ gear, index, texture: gearTexture }] : [];
        });
        if (gearMeshes.length !== attachments.length) return null;
        return (
          <Fragment key={p.card.cardId}>
            {gearMeshes.map(({ gear, index, texture }) => (
              <CardMesh
                key={gear.cardId}
                texture={texture}
                visible={!movingIds.has(p.card.cardId) && !movingIds.has(gear.cardId)}
                reduced={reduced}
                hovered={false}
                depth={7 - index * 3}
                placed={{
                  ...p,
                  card: gear,
                  url: gear.imageUrl,
                  rect: [
                    p.rect[0],
                    p.rect[1] + p.rect[3] * 0.24 * (index + 1),
                    p.rect[2],
                    p.rect[3],
                  ],
                }}
              />
            ))}
            <CardMesh
              motion={motion}
              visible={!movingIds.has(p.card.cardId)}
              // Overlapping field rows stack leftmost-on-top so every Unit's
              // power badge stays readable; hovering pops a Unit to the front.
              depth={
                p.lane === "hand"
                  ? 14 + p.stackIndex * 4
                  : p.lane === "field"
                    ? 26 - Math.min(p.stackIndex, 15)
                    : 10
              }
              placed={p}
              appearance={p.hidden ? "idle" : (cardAppearances[p.card.cardId] ?? "idle")}
              hovered={hovered === p.card.cardId}
              reduced={reduced}
              texture={texture}
            />
          </Fragment>
        );
      })}
    </>
  );
}
